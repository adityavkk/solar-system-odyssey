// ============================================================================
// 13c-v5-solar-extras.js — Solar System Immersion Upgrades (Milestone 4)
//   - Dense instanced 3D Saturn Ring Ice Field (960 tumbling sunlit ice chunks
//     orbiting inside Saturn's ring plane, fading cleanly by proximity)
//   - Science Overlays: Sun-Earth Lagrange L1–L5 markers & JWST tag (off by
//     default; planetary magnetic field shells removed for a cleaner space view)
//   - Orbital Era / Time Scrubber: Live · 1977 Grand Tour · 2061 Halley · 20×
// ============================================================================

const SOLAR_ERAS = [
  {
    id: 'live', label: 'Live Orbit', year: 'LIVE', speedMul: 1,
    desc: 'Standard real-time scenic planetary motion across Sol System.'
  },
  {
    id: '1977', label: '1977 Grand Tour', year: '1977', speedMul: 0.25,
    desc: 'Once-in-176-year outer-planet alignment that allowed Voyager 2 to slingshot past Jupiter, Saturn, Uranus, and Neptune!',
    angles: { mercury: 1.9, venus: 1.1, earth: -0.5, mars: 0.4, ceres: 0.85, jupiter: 1.15, saturn: 1.48, uranus: 1.82, neptune: 2.18, pluto: 2.55 }
  },
  {
    id: '2061', label: '2061 Halley Return', year: '2061', speedMul: 0.35,
    desc: 'Halley’s Comet swings back to perihelion inside Venus’s orbit in July 2061, blazing across Earth’s summer sky!',
    angles: { mercury: -0.9, venus: -0.35, earth: -0.22, mars: 0.65, jupiter: 2.9, saturn: -1.1, uranus: 0.4, neptune: -2.4, pluto: 1.1 }
  },
  {
    id: 'fast', label: 'Fast Orrery 20×', year: '20×', speedMul: 20,
    desc: 'Kepler’s Third Law in action — watch inner rocky worlds race past majestic outer giants!'
  }
];

class SolarExtras {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.era = 'live';
    this.timeRate = 1;
    this.dateLabel = 'LIVE';
    this.scienceOn = false;
    if (typeof SAVE !== 'undefined') SAVE.scienceOverlay = false;
    this.ringIce = null;
    this.ringData = [];
    this.ringMat = null;
    this.ringActive = false;
    this.ringCount = 0;
    this.magGroup = new THREE.Group();
    this.magGroup.visible = false;
    this.magMeshes = [];
    this.lagGroup = new THREE.Group();
    this.lagGroup.visible = false;
    this.lagMarkers = [];
    this._dummy = new THREE.Object3D();
    this._col = new THREE.Color();
    this._tmpPos = new THREE.Vector3();
    this._tmpVel = new THREE.Vector3();

    // Saturn Ice-Ring Slipstream & pooled Cassini Division Resonance Gates (zero GPU leaks)
    this.ringSlipstreamMul = 1.0;
    this.inSaturnSlipstream = false;
    this._slipFxT = 0;
    this._gateGroup = null;
    this._gates = [];
    this._gatesActive = false;
    this._gatesPassedCount = 0;
    this._gateCooldown = 0;

    // Static proximity lists for zero-allocation NASA magnetosphere radio soundscapes
    this._magBodies = ['jupiter', 'saturn', 'earth', 'uranus', 'neptune'];
    this._magSigs = ['voyager1', 'voyager2'];

    this._buildSaturnRingIce();
    this._buildCassiniGates();
    this._buildLagrangePoints();
    this.setScienceOverlay(false, true);
  }

  _buildSaturnRingIce() {
    const sat = this.world.bodies.get('saturn');
    if (!sat?.tiltPivot) return;
    const count = 960;
    this.ringCount = count;
    const geo = new THREE.DodecahedronGeometry(1, 0);
    // Subtle faceted vertex jitter so ice boulders look authentic, not identical spheres
    const pa = geo.attributes.position;
    const vrng = makeRng(9123);
    for (let i = 0; i < pa.count; i++) {
      const k = 0.78 + vrng() * 0.44;
      pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * (0.62 + vrng() * 0.45), pa.getZ(i) * k);
    }
    geo.computeVertexNormals();

    this.ringMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: {
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        uAlpha: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vNrm;
        varying vec3 vWPos;
        varying vec3 vCol;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          vNrm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #else
            vCol = vec3(0.92, 0.89, 0.82);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uSunPos;
        uniform float uAlpha;
        varying vec3 vNrm;
        varying vec3 vWPos;
        varying vec3 vCol;
        void main() {
          if (uAlpha < 0.02) discard;
          vec3 L = normalize(uSunPos - vWPos);
          vec3 V = normalize(cameraPosition - vWPos);
          vec3 N = normalize(vNrm);
          float ndl = max(dot(N, L), 0.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.65;
          float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.5) * 0.28;
          vec3 col = vCol * (0.28 + ndl * 1.02) + vec3(0.95, 0.98, 1.0) * (spec + rim);
          gl_FragColor = vec4(col, uAlpha);
        }`
    });

    const mesh = new THREE.InstancedMesh(geo, this.ringMat, count);
    mesh.frustumCulled = false;
    const rIn = sat.def?.rings?.inner || 56.1;
    const rOut = sat.def?.rings?.outer || 106.0;
    const rSpan = Math.max(1, rOut - rIn);
    const rRef = rIn + rSpan * 0.25;
    this.ringInner = rIn;
    this.ringOuter = rOut;
    const rng = makeRng(77419);
    const palette = [0xf5f2ea, 0xe8dec8, 0xd8ecf7, 0xcebda0, 0xffffff, 0xc4d4e0];
    for (let i = 0; i < count; i++) {
      // Match makeRingTexture Cassini Division gap (0.52 .. 0.60 of rSpan) accurately!
      let u = 0.03 + rng() * 0.94;
      if (u > 0.52 && u < 0.60) u = rng() < 0.5 ? (0.44 + rng() * 0.075) : (0.605 + rng() * 0.09);
      const r = rIn + u * rSpan;
      const a = rng() * Math.PI * 2;
      const y = (rng() - 0.5) * (0.45 + (u > 0.73 ? 0.22 : 0));
      const sx = (0.045 + Math.pow(rng(), 2.6) * 0.26) * 1.6;
      const sy = sx * (0.55 + rng() * 0.65);
      const sz = sx * (0.7 + rng() * 0.7);
      const spd = 0.055 * Math.pow(rRef / r, 1.5); // Keplerian angular velocity!
      this.ringData.push({ r, a, y, sx, sy, sz, spd, rx: rng() * 6.28, ry: rng() * 6.28, spin: (rng() - 0.5) * 0.9 });
      this._col.setHex(palette[Math.floor(rng() * palette.length)]);
      mesh.setColorAt(i, this._col);
    }
    mesh.instanceColor.needsUpdate = true;
    mesh.visible = false;
    sat.tiltPivot.add(mesh);
    this.ringIce = mesh;
  }

  _buildCassiniGates() {
    const sat = this.world.bodies.get('saturn');
    if (!sat?.tiltPivot) return;
    const outerGeo = new THREE.TorusGeometry(6.8, 0.24, 12, 48);
    const innerGeo = new THREE.TorusGeometry(5.6, 0.085, 8, 36);
    if (typeof markShared === 'function') markShared(outerGeo, innerGeo);

    this._gateMatGold = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - abs(dot(normalize(vN), V)), 1.6);
          float pulse = 0.65 + 0.35 * sin(vUv.x * 18.8495 - uTime * 3.8);
          float chevron = smoothstep(0.35, 0.92, sin(vUv.x * 37.6991 - uTime * 5.2));
          vec3 col = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.96, 0.78), chevron * 0.65 + fres * 0.45);
          float a = clamp((0.46 + fres * 0.42 + chevron * 0.22) * pulse, 0.0, 0.92);
          gl_FragColor = vec4(col * a * 1.15, a);
        }`
    });
    this._gateMatHalo = new THREE.MeshBasicMaterial({
      color: 0x9ef0ff, transparent: true, opacity: 0.46,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });

    const grp = new THREE.Group();
    grp.visible = false;
    this._gates = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(outerGeo, this._gateMatGold);
      const inner = new THREE.Mesh(innerGeo, this._gateMatHalo);
      g.add(outer, inner);
      g.visible = false;
      grp.add(g);
      this._gates.push({ grp: g, outer, inner, gx: 0, gz: 0, rad: 84, ang: 0, passed: false });
    }
    sat.tiltPivot.add(grp);
    this._gateGroup = grp;
  }

  _updateSaturnSlipstream(dt, t, sat) {
    if (!sat || !sat.worldPos || typeof G === 'undefined' || !G.pos) {
      this.ringSlipstreamMul = 1.0;
      this.inSaturnSlipstream = false;
      if (this._gateGroup) this._gateGroup.visible = false;
      return;
    }
    if (this._gateCooldown > 0) this._gateCooldown = Math.max(0, this._gateCooldown - dt);

    const manualRoam = G.state === 'run' && G.phase === 'roam'
      && !(typeof warpDrive !== 'undefined' && warpDrive.active)
      && !(typeof orbitPilot !== 'undefined' && orbitPilot.active);

    const tilt = sat.tiltPivot ? sat.tiltPivot.rotation.z : 0;
    const cosT = Math.cos(-tilt);
    const sinT = Math.sin(-tilt);
    const dx = G.pos.x - sat.worldPos.x;
    const dy = G.pos.y - sat.worldPos.y;
    const dz = G.pos.z - sat.worldPos.z;
    const lx = dx * cosT - dy * sinT;
    const ly = dx * sinT + dy * cosT;
    const lz = dz;
    const rPlane = Math.hypot(lx, lz);
    const rIn = this.ringInner || sat.def?.rings?.inner || 56.1;
    const rOut = this.ringOuter || sat.def?.rings?.outer || 106.0;

    const inZone = manualRoam && Math.abs(ly) <= 14 && rPlane >= rIn && rPlane <= rOut;
    const spd = G.speed || 0;
    const moving = Math.abs(spd) > 0.4;
    const goalMul = (inZone && moving) ? 1.32 : 1.0;
    this.ringSlipstreamMul = damp(this.ringSlipstreamMul, goalMul, inZone ? 4.5 : 6.0, dt);
    this.inSaturnSlipstream = inZone;

    // Gentle forward ice-ring tailwind momentum boost (non-conflicting with 05m-flight-roam.js)
    if (inZone && spd > 0.8 && this.ringSlipstreamMul > 1.02) {
      const fhx = Math.sin(G.heading || 0);
      const fhz = Math.cos(G.heading || 0);
      const extraU = (this.ringSlipstreamMul - 1.0) * clamp(spd, 0, 120) * 0.46 * dt;
      G.pos.x += fhx * extraU;
      G.pos.z += fhz * extraU;
    }

    // Sparkling crystalline ice particles kicked up along Saturn's ring highway (zero alloc)
    if (inZone && moving && typeof fx !== 'undefined' && fx && typeof fx.spawn === 'function') {
      this._slipFxT -= dt;
      if (this._slipFxT <= 0) {
        this._slipFxT = 0.065;
        const fhx = Math.sin(G.heading || 0);
        const fhz = Math.cos(G.heading || 0);
        const rpx = fhz;
        const rpz = -fhx;
        const side = (Math.random() - 0.5) * 4.0;
        const vert = (Math.random() - 0.5) * 1.9;
        this._tmpPos.set(
          G.pos.x + rpx * side - fhx * 1.2,
          G.pos.y + vert,
          G.pos.z + rpz * side - fhz * 1.2
        );
        const jet = 3.2 + Math.random() * 3.8;
        this._tmpVel.set(
          -fhx * jet + rpx * side * 0.55,
          (Math.random() - 0.5) * 1.1,
          -fhz * jet + rpz * side * 0.55
        );
        fx.spawn(this._tmpPos, {
          shape: 'star',
          color: Math.random() < 0.45 ? 0xffe49a : 0xcdf4ff,
          vel: this._tmpVel,
          size: 0.26 + Math.random() * 0.24,
          life: 0.52,
          opacity: 0.88,
          drag: 1.35
        });
      }
    }

    // 3 pooled holographic golden Cassini Division Resonance Gates (hidden unless inside ring zone)
    if (!this._gateGroup || this._gates.length < 3) return;
    const inKeepZone = manualRoam && Math.abs(ly) <= 22 && rPlane >= rIn - 12 && rPlane <= rOut + 18;
    if (!inKeepZone) {
      if (this._gatesActive || this._gateGroup.visible) {
        this._gatesActive = false;
        this._gatesPassedCount = 0;
        this._gateGroup.visible = false;
        for (let i = 0; i < 3; i++) this._gates[i].grp.visible = false;
      }
      return;
    }

    if (inZone && !this._gatesActive && this._gateCooldown <= 0) {
      const ringAng = Math.atan2(lz, lx);
      const fhx = Math.sin(G.heading || 0);
      const fhz = Math.cos(G.heading || 0);
      const lfx = fhx * cosT;
      const lfz = fhz;
      const ccwDot = lfx * (-Math.sin(ringAng)) + lfz * Math.cos(ringAng);
      const dir = ccwDot >= 0 ? 1 : -1;
      const rCassini = rIn + (rOut - rIn) * 0.56;
      for (let i = 0; i < 3; i++) {
        const g = this._gates[i];
        const blend = i === 0 ? 0.45 : i === 1 ? 0.80 : 1.0;
        const r = clamp(rPlane + (rCassini - rPlane) * blend, rIn + 4, rOut - 4);
        const a = ringAng + dir * (0.22 + i * 0.23);
        g.rad = r;
        g.ang = a;
        g.gx = Math.cos(a) * r;
        g.gz = Math.sin(a) * r;
        g.passed = false;
        g.grp.position.set(g.gx, 0, g.gz);
        g.grp.rotation.set(0, -a, 0);
        g.grp.scale.setScalar(1);
        g.grp.visible = true;
      }
      this._gatesActive = true;
      this._gatesPassedCount = 0;
      this._gateGroup.visible = true;
    }

    if (this._gatesActive && this._gateGroup.visible) {
      for (let i = 0; i < 3; i++) {
        const g = this._gates[i];
        if (g.passed || !g.grp.visible) continue;
        g.inner.rotation.z = t * 1.45 + i * 1.1;
        const pulse = 1.0 + 0.045 * Math.sin(t * 3.4 + i * 1.4);
        g.grp.scale.setScalar(pulse);
        const gdx = lx - g.gx;
        const gdz = lz - g.gz;
        if (gdx * gdx + ly * ly + gdz * gdz < 9.5 * 9.5) {
          g.passed = true;
          g.grp.visible = false;
          this._gatesPassedCount++;
          if (typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
            fx.burst(G.pos, {
              count: this._gatesPassedCount >= 3 ? 36 : 20,
              speed: this._gatesPassedCount >= 3 ? 8.5 : 5.8,
              size: this._gatesPassedCount >= 3 ? 0.44 : 0.34,
              life: this._gatesPassedCount >= 3 ? 0.88 : 0.65,
              colors: [0xffd166, 0xfff5cc, 0x8ef2ff]
            });
          }
          if (this._gatesPassedCount < 3) {
            if (typeof audio !== 'undefined' && audio) {
              audio.crystal?.(true);
              audio.tone?.(587.33 + this._gatesPassedCount * 147, { type: 'sine', dur: 0.36, vol: 0.09, echo: true });
            }
            if (typeof showBanner === 'function') {
              showBanner(`💍 <b>Cassini Resonance Gate ${this._gatesPassedCount}/3</b> · Ride Saturn's ice slipstream!`, 1.8);
            }
          } else {
            this._gatesActive = false;
            this._gateGroup.visible = false;
            this._gateCooldown = 14.0;
            if (typeof SAVE !== 'undefined' && SAVE) {
              SAVE.crystals = (SAVE.crystals || 0) + 20;
              if (typeof persistSave === 'function') persistSave();
            }
            if (typeof updateHudReadouts === 'function') updateHudReadouts();
            const rm = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
            if (!rm && typeof composer !== 'undefined' && composer) {
              composer.flash = Math.max(composer.flash || 0, 0.38);
            }
            if (typeof audio !== 'undefined' && audio) {
              audio.oberthSlingshot?.();
              audio.crystal?.(true);
            }
            if (typeof showBanner === 'function') {
              showBanner("💍 <b>Cassini Ring-Runner!</b> Threaded Saturn's ice highway (+20 ◆)", 4.2);
            }
          }
        }
      }
    }
  }

  _updateMagnetosphereRadio() {
    if (typeof audio === 'undefined' || !audio || typeof audio.updateMagnetosphereRadio !== 'function') return;
    if (typeof G === 'undefined' || !G.pos || G.state !== 'run' || G.phase !== 'roam'
      || (typeof warpDrive !== 'undefined' && warpDrive.active)) {
      audio.updateMagnetosphereRadio(null, 0);
      return;
    }
    let bestId = null;
    let bestIntensity = 0;

    // 1. Giant planets + Earth Van Allen magnetospheres
    const bodies = this._magBodies;
    for (let i = 0; i < bodies.length; i++) {
      const id = bodies[i];
      const rec = this.world.bodies.get(id);
      if (!rec || !rec.worldPos) continue;
      const d = G.pos.distanceTo(rec.worldPos);
      const rOuter = id === 'jupiter' ? 320 : id === 'saturn' ? 280 : id === 'earth' ? 118 : 200;
      const rInner = (rec.radius || 10) * 1.45 + 10;
      if (d < rOuter) {
        const u = clamp(1 - (d - rInner) / Math.max(1, rOuter - rInner), 0, 1);
        const k = u * u * (3 - 2 * u);
        if (k > bestIntensity) {
          bestIntensity = k;
          bestId = id;
        }
      }
    }

    // 2. Voyager interstellar probes plasma-wave signature
    if (typeof signatures !== 'undefined' && signatures && typeof signatures.get === 'function') {
      const sigIds = this._magSigs;
      for (let i = 0; i < sigIds.length; i++) {
        const it = signatures.get(sigIds[i]);
        if (!it || !it.worldPos) continue;
        const d = G.pos.distanceTo(it.worldPos);
        if (d < 120) {
          const u = clamp(1 - d / 120, 0, 1);
          const k = u * u;
          if (k > bestIntensity) {
            bestIntensity = k;
            bestId = 'voyager';
          }
        }
      }
    }

    // 3. Subtle deep-interstellar pulsar / plasma tone beyond the Oort edge
    if (bestIntensity < 0.02) {
      const r3Sq = G.pos.lengthSq();
      if (r3Sq > 7600 * 7600) {
        const r3 = Math.sqrt(r3Sq);
        bestIntensity = clamp((r3 - 7600) / 3200, 0, 0.65);
        bestId = 'pulsar';
      }
    }

    audio.updateMagnetosphereRadio(bestId, bestIntensity);
  }

  // Planetary magnetic fields removed in v5.2 to keep space clean and uncluttered.
  _buildMagnetospheres() {}

  _buildLagrangePoints() {
    const defs = [
      { id: 'L1', label: 'L1 · SOHO',   col: 0xffd166 },
      { id: 'L2', label: 'L2 · JWST',   col: 0x6ee7ff },
      { id: 'L3', label: 'L3',          col: 0x94a3b8 },
      { id: 'L4', label: 'L4 · Trojan', col: 0x4ad69a },
      { id: 'L5', label: 'L5 · Trojan', col: 0x4ad69a }
    ];
    for (const d of defs) {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.09, 8, 28),
        new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.78 })
      );
      ring.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshBasicMaterial({ color: d.col })
      );
      // Crisp floating label sprite
      const cv = document.createElement('canvas');
      cv.width = 160; cv.height = 44;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(4,10,22,0.78)';
      ctx.fillRect(4, 6, 152, 32);
      ctx.strokeStyle = '#' + d.col.toString(16).padStart(6, '0');
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 6, 152, 32);
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillStyle = '#f0f8ff';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, 80, 28);
      const tex = new THREE.CanvasTexture(cv);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      spr.scale.set(7.5, 2.1, 1);
      spr.position.y = 2.4;
      grp.add(ring, core, spr);
      this.lagGroup.add(grp);
      this.lagMarkers.push({ ...d, grp, core, ring, spr });
    }
    this.scene.add(this.lagGroup);
  }

  syncScienceVisibility() {
    const showSci = this.scienceOn && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam';
    this.lagGroup.visible = showSci;
    return showSci;
  }

  setScienceOverlay(on, silent = false) {
    this.scienceOn = on === true;
    if (typeof SAVE !== 'undefined') SAVE.scienceOverlay = this.scienceOn;
    if (!silent) persistSave();
    this.syncScienceVisibility();
    $('btn-science')?.classList.toggle('on', this.scienceOn);
    if (!silent) {
      audio?.tick();
      showBanner(this.scienceOn
        ? '<b>Science Overlays ON</b> · Sun–Earth Lagrange L1–L5 points'
        : 'Science Overlays OFF', 2.4);
    }
  }

  toggleScienceOverlay() { this.setScienceOverlay(!this.scienceOn); }

  speedMul() {
    return (typeof this.timeRate === 'number' && Number.isFinite(this.timeRate)) ? this.timeRate : 1;
  }

  setTimeRate(rate, silent = false) {
    const r = Number(rate);
    const clamped = Number.isFinite(r) ? clamp(r, 0, 10000) : 1;
    this.timeRate = clamped;
    const liveDate = (typeof LivingCosmos !== 'undefined' && LivingCosmos.isRealDate && LivingCosmos.currentDateStr)
      ? LivingCosmos.currentDateStr : 'LIVE';
    if (clamped === 0) this.dateLabel = 'PAUSED';
    else if (clamped === 1) this.dateLabel = liveDate;
    else this.dateLabel = `${clamped}×`;
    if (clamped === 20) this.era = 'fast';
    else if (clamped === 1 && this.era === 'fast') this.era = 'live';
    this._syncEraUi();
    if (!silent) {
      audio?.tick?.();
      const lbl = clamped === 0 ? 'Paused (0×)' : clamped === 1 ? 'Live Orbit (1×)' : `${clamped}× Orrery`;
      showBanner(`<b>Orrery Time Rate: ${lbl}</b>`, 2.2);
    }
    return this.timeRate;
  }

  setEra(eraId) {
    const def = SOLAR_ERAS.find(e => e.id === eraId) || SOLAR_ERAS[0];
    this.era = def.id;
    this.timeRate = typeof def.speedMul === 'number' ? def.speedMul : 1;
    this.dateLabel = def.year || 'LIVE';
    if (typeof LivingCosmos !== 'undefined') LivingCosmos.isRealDate = false;
    if (def.angles) {
      for (const [id, ang] of Object.entries(def.angles)) {
        const rec = this.world.bodies.get(id);
        if (rec && rec.orbitR > 0) {
          rec.angle = ang;
          rec.group.position.set(Math.cos(ang) * rec.orbitR, 0, Math.sin(ang) * rec.orbitR);
          rec.worldPos.copy(rec.group.position);
        }
      }
      // Keep moons, Trojan swarms, and orbital bases aligned to moved parent planets
      for (const m of (this.world.moons || [])) {
        const par = this.world.bodies.get(m.parentId);
        if (par) m.worldPos.set(par.worldPos.x + m.group.position.x, par.worldPos.y + m.group.position.y, par.worldPos.z + m.group.position.z);
      }
      const jup = this.world.bodies.get('jupiter');
      if (jup && this.world.trojanL4 && this.world.trojanL5) {
        this.world.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
        this.world.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
      }
      const nep = this.world.bodies.get('neptune');
      if (nep && this.world.nepTrojanL4 && this.world.nepTrojanL5) {
        this.world.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
        this.world.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
      }
      for (const b of (typeof G !== 'undefined' && G.bases ? G.bases : [])) {
        const p = this.world.getBasePositionForBody(b.bodyId, 0);
        b.root.position.copy(p);
      }
    }
    audio?.tick?.();
    this._syncEraUi();
    showBanner(`<b>Era: ${def.label}</b> · ${def.desc}`, 3.8);
    return def;
  }

  cycleEra() {
    const idx = SOLAR_ERAS.findIndex(e => e.id === this.era);
    return this.setEra(SOLAR_ERAS[(idx + 1) % SOLAR_ERAS.length].id);
  }

  _syncEraUi() {
    const def = SOLAR_ERAS.find(e => e.id === this.era) || SOLAR_ERAS[0];
    const lbl = $('era-pill-lbl');
    if (lbl) lbl.textContent = this.dateLabel || def.year;
    document.querySelectorAll('.era-chip').forEach(b => {
      if (b.dataset.era !== undefined) b.classList.toggle('on', b.dataset.era === this.era);
      if (b.dataset.timeRate !== undefined) b.classList.toggle('on', Number(b.dataset.timeRate) === this.timeRate);
    });
  }

  update(dt, t, camPos) {
    // Smooth Orrery time-speed multiplier (0× Pause, 1× Live, 20×, 250×, 2000× & historical eras)
    const mul = this.speedMul();
    if (mul !== 1 && G.phase === 'roam' && !warpDrive.active) {
      // world.update() already advanced planets by orbitSpeed * dt * 0.22 and moons by orbitSpeed * dt * 0.45
      const extraPlanet = (mul - 1) * 0.22;
      for (const rec of this.world.bodies.values()) {
        if (rec.orbitR > 0 && !rec.parentId && rec.def?.orbitSpeed && rec.id !== 'comet') {
          rec.angle += rec.def.orbitSpeed * extraPlanet * dt;
          rec.group.position.set(Math.cos(rec.angle) * rec.orbitR, 0, Math.sin(rec.angle) * rec.orbitR);
          rec.worldPos.copy(rec.group.position);
        }
      }
      const moonMul = mul <= 1 ? mul : Math.min(mul, 50);
      const extraMoon = (moonMul - 1) * 0.45;
      for (const m of (this.world.moons || [])) {
        m.angle += m.orbitSpeed * extraMoon * dt;
        m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
        const par = this.world.bodies.get(m.parentId);
        if (par) m.worldPos.set(par.worldPos.x + m.group.position.x, par.worldPos.y + m.group.position.y, par.worldPos.z + m.group.position.z);
      }
      if (this.world.updateCometPos) this.world.updateCometPos((mul - 1) * dt * 0.35);
      const jup = this.world.bodies.get('jupiter');
      if (jup && this.world.trojanL4 && this.world.trojanL5) {
        this.world.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
        this.world.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
      }
      const nep = this.world.bodies.get('neptune');
      if (nep && this.world.nepTrojanL4 && this.world.nepTrojanL5) {
        this.world.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
        this.world.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
      }
    }

    // Saturn dense 3D ice ring chunks (activated smoothly as camera approaches Saturn's rings)
    const sat = this.world.bodies.get('saturn');
    if (this.ringIce && sat && camPos) {
      const rOut = this.ringOuter || sat.def?.rings?.outer || 106.0;
      const dist = camPos.distanceTo(sat.worldPos);
      const alpha = clamp(1 - (dist - (rOut + 25)) / 55, 0, 1);
      const showIce = typeof window === 'undefined' || window.EngineConfig?.v?.showRingsIce !== false;
      this.ringMat.uniforms.uAlpha.value = alpha;
      this.ringIce.visible = showIce && alpha > 0.02;
      this.ringActive = this.ringIce.visible;
      if (this.ringIce.visible) {
        const d = this._dummy;
        for (let i = 0; i < this.ringCount; i++) {
          const it = this.ringData[i];
          const ang = it.a + t * it.spd;
          d.position.set(Math.cos(ang) * it.r, it.y, Math.sin(ang) * it.r);
          d.rotation.set(it.rx + t * it.spin, it.ry + t * it.spin * 0.7, 0);
          d.scale.set(it.sx, it.sy, it.sz);
          d.updateMatrix();
          this.ringIce.setMatrixAt(i, d.matrix);
        }
        this.ringIce.instanceMatrix.needsUpdate = true;
      }
    }

    // Playable Saturn Ice-Ring Slipstream & Cassini Division Resonance Gates
    this._updateSaturnSlipstream(dt, t, sat);

    // Procedural NASA Magnetosphere & Plasma-Wave Radio Soundscapes (zero allocations)
    this._updateMagnetosphereRadio();

    // Suppress science overlays outside active spaceflight (keeps Title Screen & Hangar spotless)
    const showSci = this.scienceOn && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam';
    this.lagGroup.visible = showSci;

    // Update Sun-Earth Lagrange L1–L5 positions live along Earth's orbit with proximity fade & scale cap
    if (showSci) {
      const earth = this.world.bodies.get('earth');
      if (earth) {
        const R = earth.orbitR, a = earth.angle;
        const posOf = (rad, ang) => [Math.cos(ang) * rad, 0.3, Math.sin(ang) * rad];
        const coords = {
          L1: posOf(R * 0.86, a),
          L2: posOf(R * 1.15, a),
          L3: posOf(R, a + Math.PI),
          L4: posOf(R, a + Math.PI / 3),
          L5: posOf(R, a - Math.PI / 3)
        };
        for (const m of this.lagMarkers) {
          const [x, y, z] = coords[m.id];
          m.grp.position.set(x, y, z);
          m.core.rotation.y = t * 1.6;
          if (camPos) {
            const d = camPos.distanceTo(m.grp.position);
            const sc = clamp(d * 0.085, 1.4, 7.2);
            const op = clamp((d - 8) / 14, 0.0, 0.92);
            if (m.spr) {
              m.spr.scale.set(sc, sc * 0.28, 1);
              m.spr.position.y = Math.max(1.5, sc * 0.34);
              m.spr.material.opacity = op;
              m.spr.visible = op > 0.01;
            }
            if (m.ring) {
              const rOp = clamp((d - 6) / 12, 0.0, 0.78);
              m.ring.material.opacity = rOp;
              m.ring.visible = rOp > 0.01;
            }
          }
        }
      }
    }
  }
}
