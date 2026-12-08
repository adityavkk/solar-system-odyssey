// ============================================================================
// 10e-eve-sig-scanner.js — D-Scan wave + SignatureSystem manager
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// --- Directional Scanner (D-Scan) expanding holographic wave + Signature Manager ---
class SignatureSystem {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.items = []; // { def, group, worldPos, discovered, scanned }
    this.pulse = { active: false, t: 0, dur: 2.35, origin: new THREE.Vector3() };
    this.cooldown = 0;
    this.scanState = null; // { item, t, dur }
    this._tmp = new THREE.Vector3();

    this._buildPulseMesh();
    this._buildSignatures();
  }

  _buildPulseMesh() {
    // Sleek expanding equatorial interferometry ring + faint spherical dome
    this.pulseGroup = new THREE.Group();
    this.pulseGroup.visible = false;

    const ringGeo = new THREE.PlaneGeometry(2, 2);
    ringGeo.rotateX(-Math.PI / 2);
    this.pulseDiscMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 }, uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uProg, uTime;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float ang = atan(vP.y, vP.x);
          float lead = smoothstep(0.91, 0.992, r) * (1.0 - smoothstep(0.992, 1.0, r));
          float trail = smoothstep(0.62, 0.99, r) * 0.26;
          float ticks = smoothstep(0.92, 0.98, abs(cos(ang * 24.0))) * smoothstep(0.84, 0.99, r) * 0.45;
          float innerRing = smoothstep(0.018, 0.0, abs(r - 0.74)) * 0.28;
          float fade = (1.0 - smoothstep(0.55, 1.0, uProg)) * smoothstep(0.0, 0.05, uProg);
          float a = (lead * 1.45 + trail + ticks + innerRing) * fade;
          vec3 col = mix(vec3(0.28, 0.78, 1.0), vec3(0.82, 0.98, 1.0), lead);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 1.0));
        }`
    });
    this.pulseDisc = new THREE.Mesh(ringGeo, this.pulseDiscMat);
    this.pulseGroup.add(this.pulseDisc);

    this.pulseDomeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 } },
      vertexShader: `
        varying vec3 vN; varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vW; uniform float uProg;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.8);
          float fade = (1.0 - smoothstep(0.45, 1.0, uProg)) * smoothstep(0.0, 0.06, uProg);
          float bands = 0.65 + 0.35 * smoothstep(0.6, 1.0, abs(sin(vW.y * 0.9 - uProg * 30.0)));
          float a = (fres * 0.85 + 0.05) * bands * fade;
          gl_FragColor = vec4(vec3(0.38, 0.86, 1.0) * a, a);
        }`
    });
    this.pulseDome = new THREE.Mesh(GEO.sphereHi, this.pulseDomeMat);
    this.pulseGroup.add(this.pulseDome);
    this.scene.add(this.pulseGroup);
  }

  _buildSignatures() {
    for (const def of COSMIC_SIGNATURES) {
      const group = new THREE.Group();
      let model = null;
      if (def.id === 'jwst') model = buildJWSTModel();
      else if (def.id === 'parker') model = buildParkerModel();
      else if (def.id === 'voyager1') { model = buildVoyagerModel(0xffe082); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'voyager2') { model = buildVoyagerModel(0x76f0c8); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'occator') model = buildDawnRelayModel();
      else if (def.id === 'psyche') model = buildPsycheModel();
      else if (def.id === 'enceladus_plume') model = buildEnceladusPlumeFX();
      else if (def.id === 'halley_core') {
        model = new THREE.Group();
        const r = addPart(model, GEO.torusThin, holoRingMat(0x6ee7ff), [0, 0, 0], { scale: 2.0, rot: [Math.PI / 2, 0, 0] });
        r.material.uniforms.uAlpha.value = 0.28;
        model.userData.anim = t => { r.rotation.z = t * 0.4; };
      }
      if (model) {
        model.userData.sigId = def.id;
        group.add(model);
      }
      this.scene.add(group);

      const rec = {
        id: def.id,
        def,
        group,
        model,
        worldPos: new THREE.Vector3(),
        angle: def.id === 'parker' ? 0.55 : def.id === 'psyche' ? -0.92 : 0,
        justPinged: 0
      };
      this.items.push(rec);
    }
    this.update(0, 0, false);
  }

  isDiscovered(id) { return !!(SAVE.discoveredSigs && SAVE.discoveredSigs[id]); }
  isScanned(id) { return !!(SAVE.scannedSigs && SAVE.scannedSigs[id]); }
  discoveredCount() { return this.items.filter(it => this.isDiscovered(it.id)).length; }
  scannedCount() { return this.items.filter(it => this.isScanned(it.id)).length; }
  get(id) { return this.items.find(it => it.id === id) || null; }

  update(dt, t, freezeOrbits = false) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Update signature positions anchored to authentic Solar System regions
    const earth = this.world.bodies.get('earth');
    const ceres = this.world.bodies.get('ceres');
    const enceladus = this.world.bodies.get('enceladus');
    const comet = this.world.bodies.get('comet');

    for (const it of this.items) {
      if (it.justPinged > 0) it.justPinged = Math.max(0, it.justPinged - dt);
      const a = it.def.anchor;
      if (a === 'earth_l2' && earth) {
        // Strictly aligned outward from Sun through Earth (Sun-Earth L2!)
        const dir = this._tmp.copy(earth.worldPos).normalize();
        it.worldPos.copy(earth.worldPos).addScaledVector(dir, 16.5);
        it.worldPos.y = 1.4;
        it.group.position.copy(it.worldPos);
        // Sunshield faces the Sun (0,0,0) while gold mirror faces deep space!
        it.group.lookAt(dir.clone().multiplyScalar(500));
        it.group.rotateX(Math.PI * 0.14);
      } else if (a === 'sun_corona') {
        if (!freezeOrbits) it.angle += dt * 0.08;
        const r = 25.5;
        it.worldPos.set(Math.cos(it.angle) * r, Math.sin(it.angle * 1.5) * 4.5 + 2.2, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // TPS carbon heat shield ALWAYS faces the Sun!
      } else if (a === 'comet' && comet) {
        it.worldPos.copy(comet.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'ceres' && ceres) {
        const ca = t * 0.14 + 2.1;
        it.worldPos.set(ceres.worldPos.x + Math.cos(ca) * 5.2, ceres.worldPos.y + 1.4, ceres.worldPos.z + Math.sin(ca) * 5.2);
        it.group.position.copy(it.worldPos);
      } else if (a === 'belt_psyche') {
        if (!freezeOrbits) it.angle += dt * 0.0055;
        const r = 121 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 2.6, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'enceladus' && enceladus) {
        it.worldPos.copy(enceladus.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'outer_v1') {
        // Outer heliosphere north-northeast trajectory
        const r = 438 * ORBIT_SCALE;
        const ang = -0.48;
        it.worldPos.set(Math.cos(ang) * r, 22, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // High-gain dish pointed faithfully back toward Earth/Sun!
      } else if (a === 'outer_v2') {
        // Outer heliosphere southern Grand Tour trajectory
        const r = 424 * ORBIT_SCALE;
        const ang = -2.18;
        it.worldPos.set(Math.cos(ang) * r, -16, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
      }
      // EVE rule: a signature stays invisible until D-Scan resolves it, so the
      // sky is never cluttered with props the pilot hasn't earned yet.
      it.group.visible = this.isDiscovered(it.id);
      if (it.group.visible && it.model?.userData?.anim) it.model.userData.anim(t);
    }

    // Expanding 3D holographic D-Scan radar wave
    if (this.pulse.active) {
      this.pulse.t += dt;
      const u = clamp(this.pulse.t / this.pulse.dur, 0, 1);
      const radius = 3.5 + Math.pow(u, 1.55) * 195;
      this.pulseGroup.position.copy(this.pulse.origin);
      this.pulseDisc.scale.setScalar(radius);
      this.pulseDome.scale.setScalar(radius);
      this.pulseDiscMat.uniforms.uProg.value = u;
      this.pulseDomeMat.uniforms.uProg.value = u;
      if (u >= 1) {
        this.pulse.active = false;
        this.pulseGroup.visible = false;
      }
    }
  }

  // Trigger Directional Scanner pulse from shipPos. Returns newly discovered items!
  triggerDScan(shipPos) {
    if (this.cooldown > 0) return { ready: false, newly: [], allPinged: [] };
    this.cooldown = 2.4;
    this.pulse.active = true;
    this.pulse.t = 0;
    this.pulse.origin.copy(shipPos);
    this.pulseGroup.position.copy(shipPos);
    this.pulseGroup.visible = true;

    SAVE.discoveredSigs = SAVE.discoveredSigs || {};
    const newly = [];
    const unresolved = this.items
      .filter(it => !this.isDiscovered(it.id))
      .map(it => ({ it, d: it.worldPos.distanceTo(shipPos) }))
      .sort((a, b) => a.d - b.d);

    // Detect everything within short-mid D-Scan sweep (260 u) AND lock deep-space
    // triangulation bearings on at least the closest 4 unresolved signatures so every
    // pulse feels exhilarating and rewarding (2 pulses unlock the entire heliosphere!).
    let lockedCount = 0;
    for (const entry of unresolved) {
      if (entry.d <= 265 || lockedCount < 4) {
        SAVE.discoveredSigs[entry.it.id] = Date.now();
        entry.it.justPinged = 4.5;
        newly.push(entry.it);
        lockedCount++;
      }
    }
    // Also refresh visual ping ring on already-discovered nearby signatures
    const allPinged = [];
    for (const it of this.items) {
      if (this.isDiscovered(it.id)) {
        it.justPinged = Math.max(it.justPinged, 2.8);
        allPinged.push(it);
      }
    }
    if (newly.length) persistSave();
    return { ready: true, newly, allPinged };
  }

  findInScanRange(shipPos, preferId = null) {
    if (preferId) {
      const p = this.get(preferId);
      if (p && shipPos.distanceTo(p.worldPos) <= p.def.scanRange) return p;
    }
    let best = null, bestD = Infinity;
    for (const it of this.items) {
      const d = shipPos.distanceTo(it.worldPos);
      if (d <= it.def.scanRange && d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  beginScan(item) {
    if (!item || this.scanState) return false;
    this.scanState = { item, t: 0, dur: 1.15 * gearTuning().scopeHold };
    return true;
  }

  cancelScan() { this.scanState = null; }

  updateScan(dt, shipPos) {
    if (!this.scanState) return null;
    const { item, dur } = this.scanState;
    if (shipPos.distanceTo(item.worldPos) > item.def.scanRange * 1.45) {
      this.scanState = null;
      return { event: 'lost', item };
    }
    this.scanState.t += dt;
    if (this.scanState.t >= dur) {
      this.scanState = null;
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      SAVE.scannedSigs = SAVE.scannedSigs || {};
      SAVE.discoveredSigs[item.id] = SAVE.discoveredSigs[item.id] || Date.now();
      const isNew = !SAVE.scannedSigs[item.id];
      if (isNew) {
        SAVE.scannedSigs[item.id] = Date.now();
        persistSave();
      }
      return { event: 'done', item, isNew };
    }
    return { event: 'progress', item, progress: clamp(this.scanState.t / dur, 0, 1) };
  }
}
