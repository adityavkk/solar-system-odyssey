// ============================================================================
// 10g-eve-orbit-tactical.js — OrbitPilot automated flyby + optional Tactical Overlay (O)
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// --- Automated Orbital Flyby Pilot -----------------------------------------
class OrbitPilot {
  constructor() {
    this.active = false;
    this.target = null; // { kind: 'world'|'sig', id }
    this.radius = 12;
    this._orbitR3D = 12;
    this.angle = 0;
    this.incline = 0.1;
    this.baseY = 0;
    this.dir = 1;       // CCW (+1) or CW (-1)
    this.angularSpeed = 0.18;
    this._center = new THREE.Vector3();
    this._goal = new THREE.Vector3();
    this._lastCenter = new THREE.Vector3();
    this._lastDelta = new THREE.Vector3();
    this._lastTargetKey = '';
    this._hasLastCenter = false;
    this._rel = new THREE.Vector3();
    this._curDir = new THREE.Vector3();
    this._goalDir = new THREE.Vector3();
  }

  engage(ref, shipPos, world, sigs) {
    const arr = computeArrivalPose(world, sigs, ref);
    if (!arr) return false;
    this.active = true;
    this.target = { kind: ref.kind, id: ref.id };
    this.radius = arr.orbitR;
    this.incline = arr.incline;
    this.baseY = arr.elev * 0.55;
    // Exact constant 3D orbital radius matching arrival pose (keeps Moon altitude steady at ~2,034 km over 360°!)
    this._orbitR3D = Math.hypot(arr.orbitR, arr.elev);
    this.angle = Math.atan2(shipPos.z - arr.center.z, shipPos.x - arr.center.x);
    this.angularSpeed = clamp(14 / Math.max(5.0, this.radius), 0.045, 0.34);
    this.dir = 1;
    this._lastCenter.copy(arr.center);
    this._lastDelta.set(0, 0, 0);
    this._lastTargetKey = this.target ? `${this.target.kind || 'world'}:${this.target.id}` : '';
    this._hasLastCenter = true;
    return arr;
  }

  stop() {
    this.active = false;
    this.target = null;
    this._lastTargetKey = '';
    this._lastDelta.set(0, 0, 0);
    this._hasLastCenter = false;
  }

  getCenter(world, sigs, out) {
    if (!this.target) return false;
    if (this.target.kind === 'sig') {
      const it = sigs.get(this.target.id);
      if (!it) return false;
      out.copy(it.worldPos);
      return true;
    }
    const rec = world.bodies.get(this.target.id);
    if (!rec) return false;
    world.getBodyWorldPos(this.target.id, out);
    return true;
  }

  // Post-world.update() & post-signatures.update() co-moving lock so moving moons, planets, Halley,
  // and live two-finger time scrubs / epoch jumps NEVER pull the orbiting ship off its host body!
  syncPostWorld(world, sigs, pos) {
    this._lastDelta.set(0, 0, 0);
    if (!this.active || !this._hasLastCenter || !this.getCenter(world, sigs, this._center)) return false;
    const key = this.target ? `${this.target.kind || 'world'}:${this.target.id}` : '';
    const dcx = this._center.x - this._lastCenter.x;
    const dcy = this._center.y - this._lastCenter.y;
    const dcz = this._center.z - this._lastCenter.z;
    const d2 = dcx * dcx + dcy * dcy + dcz * dcz;
    if (key && key === this._lastTargetKey && d2 > 1e-12 && Number.isFinite(d2)) {
      pos.x += dcx;
      pos.y += dcy;
      pos.z += dcz;
      this._lastDelta.set(dcx, dcy, dcz);
    }
    this._lastTargetKey = key;
    this._lastCenter.copy(this._center);
    return true;
  }

  update(dt, world, sigs, out) {
    if (!this.active || !this.getCenter(world, sigs, this._center)) return false;
    const c = this._center;
    const key = this.target ? `${this.target.kind || 'world'}:${this.target.id}` : '';
    // Co-moving frame translation: carry ship along with moving moon/planet/comet (including epoch jumps/scrubs)
    if (this._hasLastCenter && key && key === this._lastTargetKey) {
      const dcx = c.x - this._lastCenter.x;
      const dcy = c.y - this._lastCenter.y;
      const dcz = c.z - this._lastCenter.z;
      const d2 = dcx * dcx + dcy * dcy + dcz * dcz;
      if (d2 > 1e-12 && Number.isFinite(d2)) {
        out.pos.x += dcx;
        out.pos.y += dcy;
        out.pos.z += dcz;
      }
    }
    this._lastTargetKey = key;
    this._lastCenter.copy(c);
    this._hasLastCenter = true;

    this._rel.subVectors(out.pos, c);
    const curR3D = this._rel.length();
    const targetR = this._orbitR3D || this.radius;
    const spdMul = out.boost ? 1.85 : 1.0;

    // Smoothly advance angle once within capture zone; approach radially if outside
    if (curR3D < targetR * 1.9) {
      this.angle += this.dir * this.angularSpeed * spdMul * dt;
    } else {
      this.angle = Math.atan2(this._rel.z, this._rel.x);
    }

    // Constant-3D-radius inclined orbital unit direction so altitude never oscillates across inclination
    const yRaw = (this.baseY + Math.sin(this.angle + 0.4) * this.radius * this.incline) / Math.max(0.5, targetR);
    const yFrac = clamp(yRaw, -0.75, 0.75);
    const xzFrac = Math.sqrt(Math.max(0.01, 1 - yFrac * yFrac));
    this._goalDir.set(Math.cos(this.angle) * xzFrac, yFrac, Math.sin(this.angle) * xzFrac);
    this._goal.copy(c).addScaledVector(this._goalDir, targetR);

    const prevRelX = this._rel.x, prevRelZ = this._rel.z;
    if (curR3D > 1e-4) {
      this._curDir.copy(this._rel).divideScalar(curR3D);
      // Damp radius and orbital direction separately in spherical coordinates (zero chord-cutting drift!)
      const kR = curR3D > targetR * 1.6 ? 2.2 : 5.5;
      const kDir = curR3D > targetR * 1.6 ? 2.4 : 6.5;
      const nextR = damp(curR3D, targetR, kR, dt);
      this._curDir.x = damp(this._curDir.x, this._goalDir.x, kDir, dt);
      this._curDir.y = damp(this._curDir.y, this._goalDir.y, kDir, dt);
      this._curDir.z = damp(this._curDir.z, this._goalDir.z, kDir, dt);
      const dLen = this._curDir.length();
      if (dLen > 1e-4) this._curDir.divideScalar(dLen);
      else this._curDir.copy(this._goalDir);
      this._rel.copy(this._curDir).multiplyScalar(nextR);
    } else {
      this._rel.copy(this._goalDir).multiplyScalar(targetR);
    }
    out.pos.copy(c).add(this._rel);

    const vx = (this._rel.x - prevRelX) / Math.max(dt, 0.001);
    const vz = (this._rel.z - prevRelZ) / Math.max(dt, 0.001);
    const realSpd = Math.hypot(vx, vz);
    out.speed = damp(out.speed, Math.max(realSpd, this.radius * this.angularSpeed * spdMul), 5, dt);

    // Face tangent cleanly
    const tx = -Math.sin(this.angle) * this.dir;
    const tz = Math.cos(this.angle) * this.dir;
    const wantH = curR3D > targetR * 1.6
      ? Math.atan2(this._goal.x - out.pos.x, this._goal.z - out.pos.z)
      : Math.atan2(tx, tz);
    let diff = wantH - out.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    out.heading += diff * clamp(dt * 4.5, 0, 1);
    out.bank = damp(out.bank, -0.22 * this.dir, 4, dt);
    out.pitch = damp(out.pitch, 0, 4, dt);
    return true;
  }
}

// --- Optional 3D EVE Tactical Overlay (O key, OFF by default) ----------------
class TacticalOverlay {
  constructor(scene) {
    this.enabled = false;
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);

    // Crisp GPU-antialiased concentric range rings & degree compass disc centered on ship
    const size = 260;
    const discGeo = new THREE.PlaneGeometry(size * 2, size * 2);
    discGeo.rotateX(-Math.PI / 2);
    this.discMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz / ${size.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uTime;
        float FW;
        float ring(float r, float at, float w) { float d = abs(r - at) / FW; return 1.0 - smoothstep(0.6, 1.6, d); }
        void main() {
          float r = length(vP);
          FW = max(fwidth(r), 1e-5);
          if (r > 1.0 || r < 0.03) discard;
          float ang = atan(vP.y, vP.x);
          float lines = 0.0;
          lines += ring(r, 0.14, 0.0038) * 0.55;
          lines += ring(r, 0.32, 0.0034) * 0.45;
          lines += ring(r, 0.56, 0.0032) * 0.42;
          lines += ring(r, 0.82, 0.0030) * 0.35;
          lines += ring(r, 0.99, 0.0032) * 0.25;
          // 12 radial azimuth spokes (30 deg) + fine ticks along outer rings
          float spoke = (1.0 - smoothstep(0.6, 1.6, abs(sin(ang * 6.0)) * r / FW)) * smoothstep(1.0, 0.14, r) * 0.16;
          float card = (1.0 - smoothstep(0.6, 1.6, abs(sin(ang * 2.0)) * r / FW)) * smoothstep(1.0, 0.1, r) * 0.24;
          float tick = smoothstep(0.96, 0.995, abs(cos(ang * 36.0))) * (smoothstep(0.014, 0.0, abs(r - 0.56)) + smoothstep(0.014, 0.0, abs(r - 0.82))) * 0.38;
          // Subtle radar sweep shimmer
          float sweep = pow(fract((ang / 6.283185) + 0.5 - uTime * 0.08), 10.0) * 0.08 * smoothstep(1.0, 0.2, r);
          float a = (lines + spoke + card + tick + sweep) * 0.62;
          vec3 col = vec3(0.42, 0.85, 1.0);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.85));
        }`
    });
    this.disc = new THREE.Mesh(discGeo, this.discMat);
    this.root.add(this.disc);

    // Forward velocity / heading vector strip
    const vecGeo = new THREE.PlaneGeometry(0.6, 1);
    vecGeo.rotateX(-Math.PI / 2);
    vecGeo.translate(0, 0, 0.5);
    this.velMat = hairlineMat(0x6ee7ff, 0.85, 'strip', 1.4);
    this.velVec = new THREE.Mesh(vecGeo, this.velMat);
    this.root.add(this.velVec);

    // Active target orbital bearing vector strip (amber hairline)
    this.tgtMat = hairlineMat(0xe9b44c, 0.7, 'strip', 1.2);
    this.tgtVec = new THREE.Mesh(vecGeo, this.tgtMat);
    this.tgtVec.visible = false;
    this.root.add(this.tgtVec);

    // Shared ring geometry reused across orbital preview & planetary Roche limit rings (0 GPU leaks)
    const sharedRingGeo = new THREE.RingGeometry(0.9, 1.1, 128, 1);
    if (typeof markShared === 'function') markShared(sharedRingGeo);

    // Dashed orbit-preview ring around target when orbiting
    this.orbRing = new THREE.Mesh(sharedRingGeo, hairlineMat(0x6ee7ff, 0.55));
    this.orbRing.rotation.x = -Math.PI / 2;
    this.orbRing.visible = false;
    scene.add(this.orbRing);

    // Diegetic 3D Goldilocks Habitable Zone band (0.95–1.37 AU mapped via REAL_AU_TABLE / Earth orbit)
    const rGoldIn = this._auToSceneR(0.95);
    const rGoldOut = Math.max(rGoldIn + 8, this._auToSceneR(1.37));
    const goldInnerFrac = clamp(rGoldIn / Math.max(1, rGoldOut), 0.15, 0.98);
    const goldGeo = new THREE.RingGeometry(goldInnerFrac, 1.0, 160, 1);
    if (typeof markShared === 'function') markShared(goldGeo);
    this.goldilocksMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uInner: { value: goldInnerFrac } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP;
        uniform float uTime;
        uniform float uInner;
        void main() {
          float r = length(vP);
          if (r < uInner || r > 1.0) discard;
          float span = max(1.0 - uInner, 1e-4);
          float u = (r - uInner) / span;
          float fw = max(fwidth(r), 1e-5);
          // Soft translucent emerald fill peaking gently across the habitable belt
          float fill = sin(u * 3.14159265);
          fill = fill * fill * 0.14;
          // Crisp AA emerald borders at 0.95 AU (inner) and 1.37 AU (outer)
          float innerLine = 1.0 - smoothstep(0.6, 1.7, abs(r - uInner) / fw);
          float outerLine = 1.0 - smoothstep(0.6, 1.7, abs(r - 1.0) / fw);
          float ang = atan(vP.y, vP.x);
          float pulse = 0.86 + 0.14 * sin(ang * 10.0 - uTime * 0.35);
          float a = clamp((fill + (innerLine + outerLine) * 0.32) * pulse, 0.0, 0.55);
          if (a <= 0.003) discard;
          vec3 col = mix(vec3(0.16, 0.88, 0.58), vec3(0.45, 1.0, 0.78), innerLine + outerLine);
          gl_FragColor = vec4(col * a, a);
        }`
    });
    this.goldilocksRing = new THREE.Mesh(goldGeo, this.goldilocksMat);
    this.goldilocksRing.rotation.x = -Math.PI / 2;
    this.goldilocksRing.position.set(0, -0.25, 0);
    this.goldilocksRing.scale.setScalar(rGoldOut);
    this.goldilocksRing.visible = false;
    scene.add(this.goldilocksRing);

    // Delicate coral-gold dashed Planetary Roche Limit ring (~2.44 × rec.radius) sharing sharedRingGeo
    this.rocheMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: GLOBAL_TIME,
        uColor: { value: new THREE.Color(0xffb066) },
        uOpacity: { value: 0.74 }
      },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP;
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          float d = length(vP) - 1.0;
          float w = max(fwidth(d), 1e-5);
          float distPx = abs(d) / w;
          float core = 1.0 - smoothstep(0.75, 1.85, distPx);
          float glow = exp(-distPx * 0.48) * 0.28;
          float ang = atan(vP.y, vP.x);
          float dash = smoothstep(-0.18, 0.16, cos(ang * 44.0 - uTime * 0.45));
          float a = clamp((core + glow) * (0.18 + 0.82 * dash), 0.0, 1.0) * uOpacity;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(uColor * a, a);
        }`
    });
    this.rocheRing = new THREE.Mesh(sharedRingGeo, this.rocheMat);
    this.rocheRing.rotation.order = 'ZXY';
    this.rocheRing.rotation.set(-Math.PI / 2, 0, 0);
    this.rocheRing.visible = false;
    scene.add(this.rocheRing);

    // Pre-allocated Roche tracking state (zero per-frame allocations)
    this._rochePlanets = ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
    this._rochePos = new THREE.Vector3();
    this._rocheRad = 0;
    this._rocheTilt = 0;
    this._rocheTrackedId = null;
    this._rocheHasPos = false;
  }

  _auToSceneR(au) {
    if (typeof realAUToSceneRadius === 'function') {
      const r = realAUToSceneRadius(au);
      if (Number.isFinite(r) && r > 0) return r;
    }
    if (typeof REAL_AU_TABLE !== 'undefined' && Array.isArray(REAL_AU_TABLE) && REAL_AU_TABLE.length >= 2) {
      for (let i = 1; i < REAL_AU_TABLE.length; i++) {
        const [r0, a0] = REAL_AU_TABLE[i - 1];
        const [r1, a1] = REAL_AU_TABLE[i];
        if (au <= a1 && a1 > a0) {
          const u = (au - a0) / (a1 - a0);
          return r0 + (r1 - r0) * u;
        }
      }
    }
    const earthR = (typeof world !== 'undefined' && world?.bodies?.get?.('earth')?.orbitR)
      || (typeof AU_UNITS !== 'undefined' ? AU_UNITS : 814);
    return au * earthR;
  }

  _pickRochePlanet(shipPos) {
    if (typeof world === 'undefined' || !world?.bodies) return null;
    const list = this._rochePlanets;
    // 1. Prefer currently selected Roche-eligible planet (or parent planet of a selected moon)
    if (typeof eveHud !== 'undefined' && eveHud?.selected?.kind === 'world') {
      const sid = eveHud.selected.id;
      if (list.includes(sid)) {
        const sRec = world.bodies.get(sid);
        if (sRec && sRec.worldPos) return sRec;
      } else {
        const mRec = world.bodies.get(sid);
        if (mRec?.parentId && list.includes(mRec.parentId)) {
          const pRec = world.bodies.get(mRec.parentId);
          if (pRec && pRec.worldPos) return pRec;
        }
      }
    }
    // 2. Otherwise track the nearest major planet to the ship
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < list.length; i++) {
      const rec = world.bodies.get(list[i]);
      if (!rec || !rec.worldPos) continue;
      const dx = rec.worldPos.x - shipPos.x;
      const dy = rec.worldPos.y - shipPos.y;
      const dz = rec.worldPos.z - shipPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = rec;
      }
    }
    return best;
  }

  setEnabled(on, world) {
    this.enabled = !!on;
    this.root.visible = this.enabled;
    if (!this.enabled) {
      this.orbRing.visible = false;
      this.goldilocksRing.visible = false;
      this.rocheRing.visible = false;
      this._rocheHasPos = false;
    }
    world?.setOrbitVisibility(this.enabled);
  }

  update(shipPos, heading, speed, targetWorldPos, orbitCenter, orbitRadius) {
    if (!this.enabled) {
      this.root.visible = false;
      this.orbRing.visible = false;
      this.goldilocksRing.visible = false;
      this.rocheRing.visible = false;
      return;
    }
    this.root.visible = true;
    this.root.position.set(shipPos.x, shipPos.y - 0.15, shipPos.z);

    // Velocity vector length scales smoothly with speed
    const vLen = clamp(6 + speed * 0.36, 6, 84);
    this.velVec.rotation.y = heading;
    this.velVec.scale.set(1, 1, vLen);

    if (targetWorldPos) {
      const dx = targetWorldPos.x - shipPos.x;
      const dz = targetWorldPos.z - shipPos.z;
      const d = Math.hypot(dx, dz);
      this.tgtVec.visible = d > 4;
      if (this.tgtVec.visible) {
        this.tgtVec.rotation.y = Math.atan2(dx, dz);
        this.tgtVec.scale.set(1, 1, Math.min(d, 258));
      }
    } else {
      this.tgtVec.visible = false;
    }

    if (orbitCenter && orbitRadius > 0) {
      this.orbRing.visible = true;
      this.orbRing.position.set(orbitCenter.x, orbitCenter.y, orbitCenter.z);
      this.orbRing.scale.setScalar(orbitRadius);
    } else {
      this.orbRing.visible = false;
    }

    // Show Goldilocks Habitable Zone band while inside Sol System
    this.goldilocksRing.visible = shipPos.lengthSq() < 14000 * 14000;

    // Smoothly track Planetary Roche Limit ring (~2.44 × rec.radius) on selected/nearest planet
    const rocheRec = this._pickRochePlanet(shipPos);
    if (rocheRec && rocheRec.radius > 0) {
      const sVis = rocheRec.tiltPivot ? rocheRec.tiltPivot.scale.x : 1.0;
      const goalR = rocheRec.radius * 2.44 * sVis;
      const goalTilt = rocheRec.tiltPivot ? rocheRec.tiltPivot.rotation.z : 0;
      const dt = (typeof G !== 'undefined' && G.frameDt) ? clamp(G.frameDt, 0.001, 0.1) : 0.016;
      const jumpDistSq = this._rocheHasPos ? this._rochePos.distanceToSquared(rocheRec.worldPos) : Infinity;
      if (!this._rocheHasPos || (this._rocheTrackedId !== rocheRec.id && jumpDistSq > 40000)) {
        this._rochePos.copy(rocheRec.worldPos);
        this._rocheRad = goalR;
        this._rocheTilt = goalTilt;
        this._rocheHasPos = true;
      } else {
        const k = this._rocheTrackedId === rocheRec.id ? 18 : 9;
        this._rochePos.x = damp(this._rochePos.x, rocheRec.worldPos.x, k, dt);
        this._rochePos.y = damp(this._rochePos.y, rocheRec.worldPos.y, k, dt);
        this._rochePos.z = damp(this._rochePos.z, rocheRec.worldPos.z, k, dt);
        this._rocheRad = damp(this._rocheRad, goalR, 10, dt);
        this._rocheTilt = damp(this._rocheTilt, goalTilt, 10, dt);
      }
      this._rocheTrackedId = rocheRec.id;
      this.rocheRing.position.copy(this._rochePos);
      this.rocheRing.scale.setScalar(this._rocheRad);
      this.rocheRing.rotation.set(-Math.PI / 2, 0, this._rocheTilt);
      this.rocheRing.visible = true;
    } else {
      this.rocheRing.visible = false;
    }
  }
}
