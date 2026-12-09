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

    this._buildSaturnRingIce();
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
      this.ringMat.uniforms.uAlpha.value = alpha;
      this.ringIce.visible = alpha > 0.02;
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
