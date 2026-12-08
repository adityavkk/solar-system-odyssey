// ============================================================================
// 13-v5-galaxy.js — Seamless Galaxy & Deep-Sky Explorer (Milestone 4)
//   4 interactive 3D views (dedicated THREE.Scene, full 360° orbit + zoom):
//     1. 'milkyway'       — 16,000-star GPU barred spiral Milky Way + waypoints
//     2. 'constellations' — 7 real Hipparcos 3D deformable constellations +
//                           Depth slider (0% sky dome -> 100% true 3D ly) +
//                           4 cultural sky-lore tabs
//     3. 'exoplanets'     — 6 nearby star systems (Proxima, TRAPPIST-1 [7!],
//                           Sirius A+B, Betelgeuse + Sun/Mars orbit overlay,
//                           51 Pegasi b, Kepler-186f)
//     4. 'wonders'        — Orion Nebula M42, Pillars of Creation M16,
//                           Crab Nebula M1 + spinning pulsar + pulse audio,
//                           Sagittarius A* GLSL gravitational-lensing black hole!
// ============================================================================

class GalaxyExplorer {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020309);
    this.active = false;
    this.view = 'milkyway';
    this.subId = 'orion';
    this.loreTab = 'greek';
    this.depth = 0.0;
    this.compareSun = true;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.scene.add(new THREE.HemisphereLight(0xc2dcff, 0x10182b, 0.9));
    this.keyL = new THREE.DirectionalLight(0xfff4e0, 2.1);
    this.keyL.position.set(22, 18, 28);
    this.scene.add(this.keyL);

    this.camAz = 0.45;
    this.camEl = 0.56;
    this.camDist = 148;
    this.camTarget = new THREE.Vector3();
    this.anims = [];
    this._scaledTags = [];
    this._tmpTagPos = new THREE.Vector3();
    this._softCloudTex = null;
    this.deformNode = null;
    this.starCount = 0;
    this._bgStars = null;
    this._pulsarT = 0;
    this._pulsarAudio = false;
    this._buildBackdrop();
  }

  _buildBackdrop() {
    const rng = makeRng(314159);
    const n = 2200;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 520;
      pos[i * 3] = r * Math.cos(a); pos[i * 3 + 1] = u * 520; pos[i * 3 + 2] = r * Math.sin(a);
      const b = 0.28 + Math.pow(rng(), 2.5) * 0.72;
      col[i * 3] = b * 0.9; col[i * 3 + 1] = b * 0.95; col[i * 3 + 2] = b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this._bgStars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }));
    this.scene.add(this._bgStars);
  }

  open(view = 'milkyway', subId = null) {
    if (G.state !== 'run') startVoyage(G.diff || 'medium');
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (typeof launchSim !== 'undefined' && launchSim.active) launchSim.exit(true);
    resetTransient();
    this.active = true;
    G.phase = 'galaxy';
    G.phaseT = 0;
    this.setView(view, subId);
    updateControlVisibility();
    show('galaxy-hud', true);
    audio?.tone(260, { type: 'sine', dur: 0.35, vol: 0.1, slide: 420, echo: true });
  }

  exit(silent = false) {
    if (!this.active) return;
    this.active = false;
    this._pulsarAudio = false;
    this._clearView();
    show('galaxy-hud', false);
    if (!silent) {
      G.phase = 'roam';
      G.camReady = false;
      updateControlVisibility();
      audio?.tick();
    }
  }

  _clearView() {
    this.anims = [];
    this._scaledTags = [];
    if (this.deformNode?.dispose) this.deformNode.dispose();
    this.deformNode = null;
    while (this.root.children.length) {
      const ch = this.root.children[0];
      this.root.remove(ch);
      disposeTree(ch);
    }
  }

  setView(view, subId = null) {
    this.view = view;
    this._pulsarAudio = false;
    this._clearView();
    if (view === 'milkyway') {
      this._buildMilkyWay();
      this.camAz = 0.55; this.camEl = 0.54; this.camDist = 148;
    } else if (view === 'constellations') {
      this.subId = subId || (CONSTELLATIONS.some(c => c.id === this.subId) ? this.subId : 'orion');
      this._buildConstellationLab(this.subId);
      this.camAz = 0.0; this.camEl = 0.06; this.camDist = 54;
    } else if (view === 'exoplanets') {
      this.subId = subId || (EXOPLANET_SYSTEMS.some(e => e.id === this.subId) ? this.subId : 'trappist1');
      this._buildExoplanetSystem(this.subId);
      this.camAz = 0.45; this.camEl = 0.36; this.camDist = this.subId === 'betelgeuse' ? 48 : 38;
      SAVE.visitedStars = SAVE.visitedStars || {};
      SAVE.visitedStars[this.subId] = true;
      persistSave();
    } else if (view === 'wonders') {
      this.subId = subId || (DEEP_SKY_WONDERS.some(w => w.id === this.subId) ? this.subId : 'sgr_a');
      this._buildWonder(this.subId);
      this.camAz = 0.25; this.camEl = this.subId === 'sgr_a' ? 0.18 : 0.14; this.camDist = this.subId === 'sgr_a' ? 28 : 34;
    }
    this._renderHud();
  }

  setDepth(val) {
    this.depth = clamp(val, 0, 1);
    this.deformNode?.setDepth?.(this.depth);
    const lbl = $('gx-depth-val');
    if (lbl) lbl.textContent = `${Math.round(this.depth * 100)}%`;
  }

  _makeTagSprite(text, colHex = '#6ee7ff', scale = 12) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 56;
    const ctx = cv.getContext('2d');
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(3,8,20,0.72)';
    ctx.fillRect(10, 8, 236, 40);
    ctx.strokeStyle = colHex; ctx.lineWidth = 2;
    ctx.strokeRect(10, 8, 236, 40);
    ctx.fillStyle = '#f4f9ff';
    ctx.fillText(text, 128, 28);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    sp.scale.set(scale, scale * 0.22, 1);
    return sp;
  }

  _getSoftCloudTex() {
    if (this._softCloudTex) return this._softCloudTex;
    const S = 128;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const h2 = (ix, iy) => {
      const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };
    const vNoise = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), e = h2(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
    };
    const fbm = (x, y) => vNoise(x, y) * 0.56 + vNoise(x * 2.07 + 5.2, y * 2.07 - 3.1) * 0.29 + vNoise(x * 4.19 - 2.4, y * 4.19 + 7.7) * 0.15;
    const smstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
    const lobes = [
      [0.0, 0.0, 4.4, 0.78],
      [0.18, -0.11, 6.2, 0.28],
      [-0.17, 0.14, 6.4, 0.26],
      [0.05, 0.21, 7.0, 0.20],
      [-0.14, -0.17, 7.2, 0.18]
    ];
    for (let y = 0; y < S; y++) {
      const ny = (y / (S - 1)) * 2 - 1;
      for (let x = 0; x < S; x++) {
        const nx = (x / (S - 1)) * 2 - 1;
        const r = Math.hypot(nx, ny);
        const idx = (y * S + x) * 4;
        if (r >= 1.0) {
          d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255; d[idx + 3] = 0;
          continue;
        }
        let dens = 0;
        for (let k = 0; k < lobes.length; k++) {
          const [lx, ly, fall, w] = lobes[k];
          const dx = nx - lx, dy = ny - ly;
          dens += Math.exp(-(dx * dx + dy * dy) * fall) * w;
        }
        const n = fbm(nx * 2.6 + 3.4, ny * 2.6 + 1.9);
        const coreBoost = Math.exp(-r * r * 6.5) * 0.34;
        const edge = 1.0 - smstep(0.46, 0.98, r);
        const val = clamp((dens * (0.68 + 0.44 * n) + coreBoost) * edge, 0, 1);
        d[idx] = 255;
        d[idx + 1] = 255;
        d[idx + 2] = 255;
        d[idx + 3] = Math.round(val * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    this._softCloudTex = typeof markShared === 'function' ? markShared(tex) : tex;
    return this._softCloudTex;
  }

  _makeCloudSprite(size, colHex, opacity, rot = 0) {
    const mat = new THREE.SpriteMaterial({
      map: this._getSoftCloudTex(),
      color: colHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    mat.rotation = rot;
    const sp = new THREE.Sprite(mat);
    sp.scale.set(size, size, 1);
    return sp;
  }

  // --- VIEW 1: 16,000-Star GPU Barred Spiral Milky Way ---------------------
  _buildMilkyWay() {
    const count = 16000;
    this.starCount = count;
    const rng = makeRng(202655);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const arms = 4;
    const cCore = new THREE.Color(0xfff0c8), cInner = new THREE.Color(0xffb86c);
    const cArm = new THREE.Color(0x66c4ff), cNeb = new THREE.Color(0xe868b8), cOut = new THREE.Color(0x8ba6d9);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      let x, y, z, s;
      if (i < 2400) {
        // Golden galactic bulge & central bar
        const r = Math.pow(rng(), 1.6) * 20;
        const a = rng() * Math.PI * 2;
        x = Math.cos(a) * r * 1.45;
        z = Math.sin(a) * r * 0.72;
        y = (rng() - 0.5) * (1 - r / 24) * 9.5;
        tmp.copy(cCore).lerp(cInner, r / 20);
        s = 1.6 + rng() * 3.4;
      } else {
        const arm = i % arms;
        const t = Math.pow(rng(), 0.78);
        const r = 10 + t * 88;
        const twist = r * 0.068;
        const baseA = (arm / arms) * Math.PI * 2 + twist;
        const spread = (rng() + rng() - 1) * (0.28 + t * 0.42);
        x = Math.cos(baseA + spread) * r;
        z = Math.sin(baseA + spread) * r;
        y = (rng() + rng() - 1) * (2.6 * (1 - t * 0.55));
        if (rng() < 0.09) tmp.copy(cNeb);
        else tmp.copy(cInner).lerp(cArm, clamp(t * 1.1, 0, 1)).lerp(cOut, Math.max(0, t - 0.55) * 1.5);
        const bright = 0.45 + Math.pow(rng(), 2.2) * 0.9;
        tmp.multiplyScalar(bright);
        s = 1.1 + Math.pow(rng(), 3.2) * 4.4;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      sz[i] = s;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; uniform float uDpr; varying vec3 vC;
        void main() {
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uDpr * (150.0 / max(18.0, -mv.z)), 1.2, 14.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vC;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = exp(-r * r * 26.0) + exp(-r * 6.5) * 0.28;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * a, clamp(a, 0.0, 1.0));
        }`
    });
    const spiral = new THREE.Points(geo, mat);
    this.root.add(spiral);

    // Soft solid golden galactic core bulge sprite
    const coreCv = document.createElement('canvas'); coreCv.width = 128; coreCv.height = 128;
    const cctx = coreCv.getContext('2d');
    const cg = cctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    cg.addColorStop(0, 'rgba(255,248,224,0.95)');
    cg.addColorStop(0.22, 'rgba(255,212,138,0.62)');
    cg.addColorStop(0.55, 'rgba(255,168,88,0.18)');
    cg.addColorStop(1, 'rgba(255,140,60,0)');
    cctx.fillStyle = cg; cctx.fillRect(0, 0, 128, 128);
    const coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(coreCv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coreHalo.scale.set(58, 42, 1);
    this.root.add(coreHalo);

    // Waypoint beacons: Sol System (Orion Spur ~26,670 ly from core) + Sgr A* + wonders
    const pins = [
      { pos: [0, 0, 0], label: 'SGR A* · CORE', col: '#ffae42', sc: 17 },
      { pos: [28, 1.2, 42], label: '☀ SOL SYSTEM (YOU)', col: '#6ee7ff', sc: 18 },
      { pos: [-46, 0.8, 36], label: 'ORION NEBULA M42', col: '#f472b6', sc: 15 },
      { pos: [52, 1.0, -34], label: 'PILLARS M16', col: '#4ad69a', sc: 14 },
      { pos: [-54, 0.5, -28], label: 'CRAB PULSAR M1', col: '#60a5fa', sc: 14 }
    ];
    for (const p of pins) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.16, 8, 28),
        new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(...p.pos);
      const tag = this._makeTagSprite(p.label, p.col, p.sc);
      tag.position.set(p.pos[0], p.pos[1] + 5.2, p.pos[2]);
      spiral.add(ring, tag);
    }
    this.anims.push((dt) => { spiral.rotation.y += dt * 0.028; });
  }

  // --- VIEW 2: 3D Hipparcos Deformable Constellation Lab ---------------------
  _buildConstellationLab(id) {
    const node = buildDeformableConstellation(id, 26);
    if (!node) return;
    node.setDepth(this.depth);
    this.root.add(node);
    this.deformNode = node;
    // Subtle reference Earth-eye direction ring placed low so it never covers Orion's Belt at 0% depth
    const eyeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.55 })
    );
    eyeRing.position.set(0, -6.5, 24);
    const eyeTag = this._makeTagSprite('🌍 EARTH VIEW', '#6ee7ff', 5.8);
    eyeTag.position.set(0, -8.0, 24);
    this.root.add(eyeRing, eyeTag);
  }

  // --- VIEW 3: 6 Nearby Exoplanet Star Systems -----------------------------
  _buildExoplanetSystem(id) {
    const sys = EXOPLANET_SYSTEMS.find(e => e.id === id) || EXOPLANET_SYSTEMS[0];
    const isBetel = sys.id === 'betelgeuse';
    const starR = isBetel ? 10.5 : clamp(2.8 + Math.log10(Math.max(0.1, sys.radiusSun) + 1) * 3.0, 2.2, 5.2);
    // Animated boiling plasma GPU star shader
    const starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: GLOBAL_TIME, uCol: { value: new THREE.Color(sys.color) }, uGlow: { value: new THREE.Color(sys.glowCol || sys.color) } },
      vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uCol; uniform vec3 uGlow;
        varying vec3 vP; varying vec3 vN; varying vec3 vV;
        float n3(vec3 p){ return sin(p.x*5.0+uTime)*cos(p.y*5.0-uTime*0.8)*sin(p.z*5.0+uTime*0.6); }
        void main() {
          float cells = 0.5 + 0.5 * (n3(vP*2.2)*0.6 + n3(vP*5.1)*0.4);
          float limb = pow(1.0 - max(dot(vN, vV), 0.0), 1.8);
          vec3 c = mix(uCol * 0.72, uGlow * 1.35, cells) + uGlow * limb * 0.75;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const star = new THREE.Mesh(new THREE.SphereGeometry(starR, 40, 28), starMat);
    this.root.add(star, makeCoronaSprite(starR * 4.4, sys.glowCol || sys.color, 0.75));

    // Betelgeuse: equatorial cutaway plane (y = 0) comparing Earth (1 AU), Mars (1.5 AU) & Jupiter (5.2 AU)
    if (isBetel && this.compareSun) {
      const cutDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.25, starR * 0.99, 72),
        new THREE.MeshBasicMaterial({
          color: 0xffc68a, transparent: true, opacity: 0.07,
          side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending
        })
      );
      cutDisc.rotation.x = -Math.PI / 2;
      cutDisc.renderOrder = 3;
      this.root.add(cutDisc);

      // Tiny reference Sun dot right at the center of the cutaway scale diagram
      const sunDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfff6c4, depthTest: false, depthWrite: false })
      );
      sunDot.renderOrder = 5;
      this.root.add(sunDot);

      const orbDefs = [
        { rad: 3.2,  lbl: 'EARTH ORBIT (1 AU)',    col: '#38bdf8', ang: 0.0,  ly: 1.2, sc: 7.4, inner: true },
        { rad: 4.9,  lbl: 'MARS ORBIT (1.5 AU)',   col: '#f97316', ang: 2.2,  ly: 2.6, sc: 7.4, inner: true },
        { rad: 16.0, lbl: 'JUPITER ORBIT (5.2 AU)', col: '#ffd166', ang: -0.7, ly: 1.4, sc: 8.6, inner: false }
      ];
      for (const od of orbDefs) {
        const ringMat = od.inner
          ? new THREE.ShaderMaterial({
              transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
              uniforms: { uCol: { value: new THREE.Color(od.col) }, uDash: { value: od.rad * 5.5 } },
              vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
              fragmentShader: `
                uniform vec3 uCol; uniform float uDash; varying vec2 vUv;
                void main() {
                  float d = 0.5 + 0.5 * sin(vUv.x * 6.2831853 * uDash);
                  float mask = smoothstep(0.18, 0.42, d);
                  gl_FragColor = vec4(uCol * 1.15, (0.36 + 0.54 * mask) * 0.88);
                }`
            })
          : new THREE.MeshBasicMaterial({ color: od.col, transparent: true, opacity: 0.88, depthWrite: false });
        const rg = new THREE.Mesh(new THREE.TorusGeometry(od.rad, od.inner ? 0.11 : 0.1, 8, 96), ringMat);
        rg.rotation.x = Math.PI / 2;
        rg.position.y = 0;
        if (od.inner) rg.renderOrder = 4;

        const lx = Math.cos(od.ang) * od.rad;
        const lz = Math.sin(od.ang) * od.rad;
        // Subtle vertical tick connecting staggered label cleanly down to its equatorial orbit ring
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, Math.max(0.2, od.ly - 0.5), 6),
          new THREE.MeshBasicMaterial({ color: od.col, transparent: true, opacity: 0.72, depthTest: !od.inner, depthWrite: false })
        );
        stem.position.set(lx, (od.ly - 0.5) * 0.5, lz);
        if (od.inner) stem.renderOrder = 5;

        const tg = this._makeTagSprite(od.lbl, od.col, od.sc);
        tg.position.set(lx, od.ly, lz);
        if (od.inner) {
          tg.material.depthTest = false;
          tg.renderOrder = 6;
        }
        this.root.add(rg, stem, tg);
      }
    }

    // Habitable zone translucent emerald annulus if any habitable world present
    const habs = (sys.planets || []).filter(p => p.habitable);
    if (habs.length) {
      const rIn = Math.min(...habs.map(p => p.dist)) - 1.3;
      const rOut = Math.max(...habs.map(p => p.dist)) + 1.3;
      const hz = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(starR + 0.6, rIn), rOut, 72),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
      );
      hz.rotation.x = -Math.PI / 2;
      this.root.add(hz);
    }

    const orbs = [];
    (sys.planets || []).forEach((p, idx) => {
      const track = new THREE.Mesh(
        new THREE.TorusGeometry(p.dist, 0.045, 6, 80),
        new THREE.MeshBasicMaterial({ color: p.habitable ? 0x4ad69a : p.hot ? 0xfb923c : 0x7fb4dc, transparent: true, opacity: p.habitable ? 0.55 : 0.28 })
      );
      track.rotation.x = Math.PI / 2;
      this.root.add(track);
      const mat = p.isWhiteDwarf
        ? new THREE.MeshBasicMaterial({ color: 0xe6f4ff })
        : sciFiMat(p.color, { roughness: 0.55, metalness: 0.12, emissive: p.hot ? 0x4a1604 : p.habitable ? 0x062922 : 0x060a14 });
      const pm = new THREE.Mesh(new THREE.SphereGeometry(p.r, 24, 18), mat);
      if (p.isWhiteDwarf) pm.add(makeCoronaSprite(p.r * 5, 0x99d8ff, 0.85));
      const tag = this._makeTagSprite(p.name.replace(/ \(.*\)/, '') + (p.habitable ? ' ★HZ' : ''), p.habitable ? '#4ad69a' : '#cde8ff', 4.6);
      tag.position.y = p.r + 1.25;
      pm.add(tag);
      this._scaledTags.push(tag);
      this.root.add(pm);
      orbs.push({ pm, dist: p.dist, speed: p.speed, ang: idx * 1.15 });
    });
    this.anims.push((dt) => {
      star.rotation.y += dt * 0.14;
      for (const o of orbs) {
        o.ang += o.speed * dt * 0.42;
        o.pm.position.set(Math.cos(o.ang) * o.dist, 0, Math.sin(o.ang) * o.dist);
        o.pm.rotation.y += dt * 0.5;
      }
    });
  }

  // --- VIEW 4: Volumetric Deep-Sky Wonders + GLSL Black Hole ---------------
  _buildWonder(id) {
    const w = DEEP_SKY_WONDERS.find(x => x.id === id) || DEEP_SKY_WONDERS[3];
    if (w.kind === 'black-hole') {
      // Custom GLSL Sagittarius A*: event horizon shadow + continuous Doppler-boosted lensed accretion disc
      const bhMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.4;
            float r = length(p);
            float ang = atan(p.y, p.x);
            // Smooth obsidian event horizon shadow & sharp glowing photon ring
            float shadow = smoothstep(0.61, 0.68, r);
            float pr = (r - 0.685) * 19.0;
            float photon = exp(-pr * pr) * 1.72;
            // Relativistically warped upper & lower gravitationally lensed halo arches
            float archCurve = sqrt(max(0.0, 0.74 - p.x * p.x * 0.50)) * 0.92;
            float archY = abs(p.y) - archCurve;
            float arch = exp(-abs(archY) * 5.6) * smoothstep(1.92, 0.65, r) * (0.58 + 0.42 * sin(ang * 4.0 - uTime * 2.2));
            // Rear / outer swirling equatorial accretion disc with strong relativistic Doppler beaming
            float swirl = 0.64 + 0.36 * sin(r * 15.5 - uTime * 4.2 + ang * 3.0);
            float fineStreak = 0.78 + 0.22 * sin(r * 28.0 + uTime * 5.4 - p.x * 4.2);
            float discY = p.y * 4.2 + sin(p.x * 2.8 - uTime * 2.4) * 0.06;
            float outerDisc = exp(-discY * discY * 3.0) * smoothstep(2.26, 0.70, r) * smoothstep(0.56, 0.72, r) * swirl * 1.32;
            float doppler = 0.68 + 0.64 * clamp(-p.x * 0.72, -0.46, 0.95);
            vec3 hot = vec3(1.0, 0.95, 0.80);
            vec3 mid = vec3(1.0, 0.56, 0.14);
            vec3 cool = vec3(0.72, 0.16, 0.06);

            float bgInt = (photon + arch * 0.80 + outerDisc) * (0.85 + 0.28 * doppler);
            vec3 col = mix(cool, mid, clamp(bgInt * 0.64, 0.0, 1.0));
            col = mix(col, hot, clamp((bgInt - 0.85) * 0.92, 0.0, 1.0));

            // Continuous foreground equatorial accretion disc band curving smoothly across lower-center shadow (zero equator seam!)
            float frontY = p.y + 0.055 + p.x * p.x * 0.032 + sin(p.x * 3.0 - uTime * 2.4) * 0.025;
            float bandCore = exp(-frontY * frontY * 46.0);
            float bandHalo = exp(-frontY * frontY * 14.5) * 0.36;
            float bandFadeY = smoothstep(0.26, -0.02, p.y);
            float bandFadeX = smoothstep(2.26, 0.72, abs(p.x));
            float frontSwirl = (0.68 + 0.32 * sin(p.x * 8.5 - uTime * 4.6 + frontY * 18.0)) * fineStreak;
            float frontBand = (bandCore + bandHalo) * bandFadeY * bandFadeX * frontSwirl * doppler * 1.28;
            vec3 discCol = mix(cool, mid, clamp(frontBand * 0.72, 0.0, 1.0));
            discCol = mix(discCol, hot, clamp((frontBand - 0.74) * 0.96, 0.0, 1.0));

            vec3 finalCol = mix(col * shadow, max(col * shadow, discCol), clamp(frontBand, 0.0, 1.0));
            float alpha = clamp(max(bgInt * shadow, frontBand) * 0.95 + (1.0 - shadow), 0.0, 1.0);
            if (r > 2.28 && alpha < 0.02) discard;
            gl_FragColor = vec4(finalCol, alpha * smoothstep(2.38, 1.95, r));
          }`
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), bhMat);
      this.root.add(quad);
      // Orbiting 3D plasma dust spiral with exact event-horizon shadow occlusion (zero orange bleed over core!)
      const rng = makeRng(8842);
      const pn = 1200, pos = new Float32Array(pn * 3), col = new Float32Array(pn * 3);
      for (let i = 0; i < pn; i++) {
        const rr = 5.0 + Math.pow(rng(), 0.72) * 10.2, a = rng() * Math.PI * 2;
        pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = (rng() - 0.5) * 0.85; pos[i * 3 + 2] = Math.sin(a) * rr;
        const t = 1 - (rr - 5.0) / 10.2;
        col[i * 3] = 1.0; col[i * 3 + 1] = 0.36 + t * 0.54; col[i * 3 + 2] = 0.1 + t * 0.44;
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const dustMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uSz: { value: 0.92 * Math.min(window.devicePixelRatio || 1, 2) },
          uOp: { value: 0.80 },
          uCamDist: { value: 28.0 }
        },
        vertexShader: `
          attribute vec3 color;
          uniform float uSz;
          uniform float uCamDist;
          varying vec3 vC;
          varying float vMask;
          void main() {
            vC = color;
            vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
            vec3 camToBH = -cameraPosition;
            float cd = max(uCamDist, length(camToBH));
            vec3 viewAxis = camToBH / max(cd, 0.001);
            vec3 toP = wp - cameraPosition;
            float projD = dot(toP, viewAxis);
            // Perspective-exact normalized shadow-plane radius (matching bhMat where r < 0.61 is black shadow)
            vec3 perp = toP * (cd / max(projD, 0.1)) - camToBH;
            float bhR = (length(perp) / 14.0) * 2.4;
            // Occlude all dust projecting across the event horizon shadow (rear + off-band foreground)
            vMask = smoothstep(0.61, 0.74, bhR);
            vec4 mv = viewMatrix * vec4(wp, 1.0);
            gl_PointSize = vMask > 0.01 ? clamp(uSz * (95.0 / max(8.0, -mv.z)), 1.4, 10.0) : 0.0;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uOp;
          varying vec3 vC;
          varying float vMask;
          void main() {
            if (vMask < 0.02) discard;
            float r = length(gl_PointCoord - 0.5);
            float a = exp(-r * r * 24.0) * uOp * vMask;
            if (a < 0.01) discard;
            gl_FragColor = vec4(vC * a, clamp(a, 0.0, 1.0));
          }`
      });
      const pts = new THREE.Points(pg, dustMat);
      this.root.add(pts);
      this.anims.push((dt, t, cam) => {
        quad.lookAt(cam.position);
        dustMat.uniforms.uCamDist.value = cam.position.length();
        pts.rotation.y -= dt * 0.45;
      });
      return;
    }

    const rng = makeRng(w.id.charCodeAt(0) * 997);
    if (w.kind === 'pillars') {
      // Sculpted Eagle Nebula M16 Pillars of Creation: matte jagged dust columns + soft rim puffs + newborn stars
      const specs = [
        [-5.4, -0.2, 0.0, 16.0, 2.25, -0.06],
        [ 0.4, -1.7, 1.1, 12.6, 1.85,  0.04],
        [ 5.1, -3.1, -0.8, 9.8, 1.52,  0.09]
      ];
      const starPos = [], starCol = [];
      for (const [x, y, z, h, r, tilt] of specs) {
        const colGrp = new THREE.Group();
        colGrp.position.set(x, y, z);
        colGrp.rotation.z = tilt;
        for (let k = 0; k < 16; k++) {
          const u = k / 15;
          const rad = r * (1.22 - u * 0.52) * (0.78 + rng() * 0.42);
          const geo = new THREE.DodecahedronGeometry(rad, 1);
          const pa = geo.attributes.position;
          const seed = k * 2.13 + x * 0.71;
          for (let vi = 0; vi < pa.count; vi++) {
            // Deterministic function of position so shared vertices of non-indexed Dodecahedron stay welded!
            const vx = pa.getX(vi), vy = pa.getY(vi), vz = pa.getZ(vi);
            const invR = 1 / Math.max(0.001, Math.hypot(vx, vy, vz));
            const nx = vx * invR, ny = vy * invR, nz = vz * invR;
            const n1 = Math.sin(nx * 3.8 + seed) * Math.cos(ny * 4.2 - seed * 0.6) * Math.sin(nz * 3.5 + seed * 1.1);
            const n2 = Math.sin((nx - nz) * 6.5 + ny * 5.2 + seed * 1.7);
            const jag = 0.84 + 0.24 * n1 + 0.11 * n2;
            const yStretch = 1.08 + 0.16 * Math.cos(nx * 3.1 + nz * 3.1 + seed);
            pa.setXYZ(vi, vx * jag, vy * yStretch, vz * jag);
          }
          geo.computeVertexNormals();
          const colHex = u > 0.84 ? 0xd99b52 : u > 0.6 ? 0x8a5831 : u > 0.3 ? 0x523929 : 0x203235;
          const emHex = u > 0.84 ? 0x3b2109 : u > 0.6 ? 0x1a0e06 : 0x061618;
          const mat = sciFiMat(colHex, {
            roughness: 0.96, metalness: 0.02, emissive: emHex,
            rimColor: u > 0.65 ? 0x5eead4 : 0xd9924c, rimStrength: u > 0.7 ? 0.34 : 0.18
          });
          const chunk = new THREE.Mesh(geo, mat);
          const ox = (rng() - 0.5) * r * (0.55 - u * 0.18);
          const oz = (rng() - 0.5) * r * (0.55 - u * 0.18);
          chunk.position.set(ox, -h * 0.44 + u * h, oz);
          chunk.scale.set(0.82 + rng() * 0.38, 1.15 + rng() * 0.48, 0.78 + rng() * 0.40);
          chunk.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
          colGrp.add(chunk);

          // Layered matte bronze & ionized teal rim wisps hugging column shoulders
          if (k % 3 === 1 || u > 0.78) {
            const wispCol = u > 0.72 ? 0x44e0c8 : 0xd9924c;
            const wisp = this._makeCloudSprite(rad * (3.1 + rng() * 1.5), wispCol, 0.12 + rng() * 0.09, rng() * Math.PI * 2);
            wisp.position.set(ox + (rng() - 0.5) * rad * 0.9, chunk.position.y + rad * 0.25, oz + (rng() - 0.5) * rad * 0.9);
            colGrp.add(wisp);
          }
        }
        // Soft center-bright ionized photoevaporation glows at pillar tips (no hollow corona ring!)
        const tipTeal = this._makeCloudSprite(r * 5.2, 0x44e0c8, 0.22, rng() * Math.PI * 2);
        tipTeal.position.set(0, h * 0.58, 0);
        const tipGold = this._makeCloudSprite(r * 3.4, 0xffc478, 0.20, rng() * Math.PI * 2);
        tipGold.position.set(0, h * 0.51, 0.2);
        colGrp.add(tipTeal, tipGold);
        this.root.add(colGrp);

        // Embedded newborn pinpoint stars (EGGs) gleaming along tips & flanks
        for (let s = 0; s < 14; s++) {
          const su = 0.22 + Math.pow(rng(), 0.65) * 0.82;
          const sa = rng() * Math.PI * 2;
          const sr = r * (1.18 - su * 0.46) * (0.95 + rng() * 0.45);
          const sy = y - h * 0.42 + su * h;
          const sx = x + Math.cos(sa) * sr - (sy - y) * Math.sin(tilt);
          const sz = z + Math.sin(sa) * sr;
          starPos.push(sx, sy, sz);
          if (s < 5) starCol.push(1.0, 0.95, 0.82);
          else starCol.push(0.76, 0.94, 1.0);
        }
        const crestStar = this._makeCloudSprite(1.75, 0xfff4d6, 0.68, rng() * Math.PI);
        crestStar.position.set(x - h * 0.55 * Math.sin(tilt) + (rng() - 0.5) * 0.7, y + h * 0.57, z + 0.5);
        this.root.add(crestStar);
      }
      const esg = new THREE.BufferGeometry();
      esg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
      esg.setAttribute('color', new THREE.Float32BufferAttribute(starCol, 3));
      this.root.add(new THREE.Points(esg, this._softPointMat(0.95, 0.96)));
      this._addNebulaCloud(w.color, w.accent, 22, 1800, rng);
      return;
    }

    // Orion Nebula M42 & Crab Nebula M1 layered emission cloud
    this._addNebulaCloud(w.color, w.accent, 20, 2600, rng);
    if (w.kind === 'pulsar-remnant') {
      const pulsar = new THREE.Group();
      const ns = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf2fbff }));
      // Soft axial + radial Fresnel-faded additive synchrotron jet shader (zero hard cylinder edges!)
      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vN = normalize(mat3(modelMatrix) * normal);
            vV = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float axial = smoothstep(0.0, 0.08, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 1.9);
            float ndv = abs(dot(normalize(vN), normalize(vV)));
            float outer = pow(ndv, 1.85) * 0.42;
            float spine = pow(ndv, 5.2) * 0.72;
            float pulse = 0.80 + 0.20 * sin(vUv.y * 16.0 - uTime * 14.0);
            float alpha = clamp((outer + spine) * axial * pulse, 0.0, 0.88);
            if (alpha < 0.005) discard;
            vec3 col = mix(vec3(0.28, 0.74, 1.0), vec3(0.92, 0.98, 1.0), clamp(spine * 1.4 + (1.0 - vUv.y) * 0.45, 0.0, 1.0));
            gl_FragColor = vec4(col * alpha, alpha);
          }`
      });
      const beamGeo = new THREE.CylinderGeometry(1.95, 0.08, 24, 24, 1, true);
      const b1 = new THREE.Mesh(beamGeo, beamMat);
      b1.position.y = 12;
      const b2 = new THREE.Mesh(beamGeo, beamMat);
      b2.rotation.x = Math.PI;
      b2.position.y = -12;
      const coreGlow = this._makeCloudSprite(5.8, 0x7dd3fc, 0.52);
      const coreHot = this._makeCloudSprite(2.6, 0xf0fbff, 0.75);
      pulsar.add(ns, b1, b2, coreGlow, coreHot);
      pulsar.rotation.z = 0.68;
      this.root.add(pulsar);
      this.anims.push((dt) => {
        pulsar.rotation.y += dt * 9.5;
        if (this._pulsarAudio) {
          this._pulsarT += dt;
          if (this._pulsarT >= 0.22) { this._pulsarT = 0; audio?.tone(190, { type: 'square', dur: 0.03, vol: 0.06 }); }
        }
      });
    } else {
      // Orion Trapezium newborn O-type star quartet in core (center-bright soft halos, zero hollow rings!)
      for (const [x, y, z] of [[-1.1,0.5,0.4],[1.2,-0.4,-0.3],[0.2,1.3,-0.6],[-0.3,-1.0,0.8]]) {
        const sp = this._makeCloudSprite(4.2, 0x99d6ff, 0.36);
        sp.position.set(x, y, z);
        const pin = this._makeCloudSprite(1.5, 0xf6fbff, 0.85);
        pin.position.set(x, y, z);
        this.root.add(sp, pin);
      }
    }
  }

  _addNebulaCloud(c1Hex, c2Hex, spread, count, rng) {
    // Rich center-bright multi-lobe soft cloud sprites (low additive peak opacity avoids flat white clipping)
    const ca = new THREE.Color(c1Hex), cb = new THREE.Color(c2Hex), cc = new THREE.Color(0xfff0d4), tmp = new THREE.Color();
    for (let i = 0; i < 24; i++) {
      tmp.copy(i % 2 ? ca : cb).lerp(i % 2 ? cb : ca, rng() * 0.35);
      const op = 0.12 + rng() * 0.11;
      const sz = 9 + rng() * 14;
      const sp = this._makeCloudSprite(sz, tmp.getHex(), op, rng() * Math.PI * 2);
      const k = 0.35 + rng() * 0.65;
      sp.position.set((rng() - 0.5) * spread * k, (rng() - 0.5) * spread * 0.70 * k, (rng() - 0.5) * spread * k);
      this.root.add(sp);
    }
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = Math.pow(rng(), 0.7) * spread * 0.75, a = rng() * Math.PI * 2, u = rng() * 2 - 1;
      const sr = Math.sqrt(1 - u * u) * r;
      pos[i * 3] = Math.cos(a) * sr; pos[i * 3 + 1] = u * r * 0.75; pos[i * 3 + 2] = Math.sin(a) * sr;
      tmp.copy(ca).lerp(cb, rng()).lerp(cc, rng() < 0.15 ? 0.7 : 0);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const cloud = new THREE.Points(g, this._softPointMat(1.25, 0.72));
    this.root.add(cloud);
    this.anims.push((dt) => { cloud.rotation.y += dt * 0.06; });
  }

  _softPointMat(size, opacity) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSz: { value: size * Math.min(window.devicePixelRatio || 1, 2) }, uOp: { value: opacity } },
      vertexShader: `
        attribute vec3 color; uniform float uSz; varying vec3 vC;
        void main() {
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(uSz * (95.0 / max(8.0, -mv.z)), 1.5, 11.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOp; varying vec3 vC;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = exp(-r * r * 24.0) * uOp;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * a, clamp(a, 0.0, 1.0));
        }`
    });
  }

  update(dt, t, camera) {
    if (!this.active) return;
    const look = pointer.consumeLook();
    const zoom = pointer.consumeZoom();
    if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
      this.camAz -= look.dx * 0.006;
      this.camEl = clamp(this.camEl + look.dy * 0.005, -1.25, 1.25);
    } else if (this.view === 'milkyway') {
      this.camAz += dt * 0.04;
    }
    if (zoom !== 1) this.camDist = clamp(this.camDist * zoom, 12, 240);
    const ce = Math.cos(this.camEl);
    camera.position.set(Math.sin(this.camAz) * ce * this.camDist, Math.sin(this.camEl) * this.camDist, Math.cos(this.camAz) * ce * this.camDist);
    camera.lookAt(this.camTarget);
    for (const fn of this.anims) fn(dt, t, camera);
    // Screen-space scale clamp on exoplanet label sprites for crisp uniform readability near & far
    if (this._scaledTags.length) {
      const wp = this._tmpTagPos;
      for (const sp of this._scaledTags) {
        sp.getWorldPosition(wp);
        const d = camera.position.distanceTo(wp);
        const sc = clamp(d * 0.145, 2.2, 6.2);
        sp.scale.set(sc, sc * 0.22, 1);
      }
    }
  }

  _renderHud() {
    const el = $('galaxy-hud');
    if (!el) return;
    const tabs = [
      ['milkyway', 'Milky Way'],
      ['constellations', '3D Constellations'],
      ['exoplanets', 'Exoplanets (6)'],
      ['wonders', 'Deep-Sky Wonders']
    ];
    let subHtml = '', infoHtml = '';
    if (this.view === 'milkyway') {
      infoHtml = `<b>Milky Way Galaxy</b> · 100,000+ ly wide · 16,000 GPU stars · Drag to orbit 360°, scroll to zoom. Sol sits 26,670 ly out on the Orion Spur!`;
      subHtml = `<button class="gx-chip" data-go="wonders:sgr_a">⚫ Visit Sgr A*</button>
        <button class="gx-chip" data-go="exoplanets:trappist1">🪐 TRAPPIST-1</button>
        <button class="gx-chip" data-go="wonders:orion_neb">✨ Orion M42</button>
        <button class="gx-chip" data-go="constellations:orion">★ Orion 3D</button>`;
    } else if (this.view === 'constellations') {
      const c = CONSTELLATIONS.find(x => x.id === this.subId) || CONSTELLATIONS[0];
      subHtml = CONSTELLATIONS.map(x => `<button class="gx-chip ${x.id === c.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('');
      const lores = [['greek', 'Greek'], ['indian', 'Indian'], ['polynesian', 'Polynesian'], ['indigenous', 'Indigenous']];
      infoHtml = `
        <div class="gx-depth-row">
          <span>3D Hipparcos Depth</span>
          <input type="range" id="gx-depth-rng" min="0" max="1" step="0.01" value="${this.depth}" />
          <b id="gx-depth-val">${Math.round(this.depth * 100)}%</b>
          <button type="button" class="gx-mini" id="gx-side-btn">Side Orbit</button>
        </div>
        <div class="gx-lore-tabs">${lores.map(([k, l]) => `<button class="gx-lt ${this.loreTab === k ? 'on' : ''}" data-lt="${k}">${l}</button>`).join('')}</div>
        <p class="gx-p">${esc(c.lore?.[this.loreTab] || c.depthLesson || '')}</p>
        <small class="gx-dim">${esc(c.depthLesson || '')}</small>`;
    } else if (this.view === 'exoplanets') {
      const s = EXOPLANET_SYSTEMS.find(x => x.id === this.subId) || EXOPLANET_SYSTEMS[0];
      subHtml = EXOPLANET_SYSTEMS.map(x => `<button class="gx-chip ${x.id === s.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('');
      infoHtml = `<b>${esc(s.name)}</b> · ${s.distLy} ly · ${s.spectral} · ${s.tempK} K · ${s.planets.length} orbiting world${s.planets.length === 1 ? '' : 's'}
        <p class="gx-p">${esc(s.summary)}</p>
        ${s.id === 'betelgeuse' ? `<button type="button" class="gx-mini" id="gx-cmp-sun">${this.compareSun ? 'Hide' : 'Show'} Sol Orbit Scale</button>` : ''}`;
    } else {
      const w = DEEP_SKY_WONDERS.find(x => x.id === this.subId) || DEEP_SKY_WONDERS[3];
      subHtml = DEEP_SKY_WONDERS.map(x => `<button class="gx-chip ${x.id === w.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('');
      infoHtml = `<b>${esc(w.name)} (${w.code})</b> · ${w.distLy.toLocaleString()} ly
        <p class="gx-p">${esc(w.summary)}</p>
        ${w.kind === 'pulsar-remnant' ? `<button type="button" class="gx-mini" id="gx-pulsar-snd">${this._pulsarAudio ? '🔇 Mute Pulsar' : '🔊 Hear Pulsar Beat'}</button>` : ''}`;
    }

    el.innerHTML = `
      <div class="gx-top">
        <div class="gx-tabs">${tabs.map(([id, l]) => `<button class="gx-tab ${this.view === id ? 'on' : ''}" data-v="${id}">${l}</button>`).join('')}</div>
        <button type="button" class="ap-btn land" id="gx-exit">← Return to Sol System</button>
      </div>
      <div class="gx-sub">${subHtml}</div>
      <div class="gx-card">${infoHtml}</div>`;
    el.querySelectorAll('.gx-tab').forEach(b => b.onclick = () => this.setView(b.dataset.v));
    el.querySelectorAll('.gx-chip[data-sub]').forEach(b => b.onclick = () => this.setView(this.view, b.dataset.sub));
    el.querySelectorAll('.gx-chip[data-go]').forEach(b => b.onclick = () => { const [v, s] = b.dataset.go.split(':'); this.setView(v, s); });
    $('gx-exit').onclick = () => this.exit();
    const rng = $('gx-depth-rng');
    if (rng) rng.oninput = () => this.setDepth(parseFloat(rng.value));
    const sb = $('gx-side-btn');
    if (sb) sb.onclick = () => { this.setDepth(1); if (rng) rng.value = '1'; this.camAz = 1.18; this.camEl = 0.24; this.camDist = 52; };
    el.querySelectorAll('.gx-lt').forEach(b => b.onclick = () => { this.loreTab = b.dataset.lt; this._renderHud(); });
    const cs = $('gx-cmp-sun');
    if (cs) cs.onclick = () => { this.compareSun = !this.compareSun; this.setView('exoplanets', 'betelgeuse'); };
    const ps = $('gx-pulsar-snd');
    if (ps) ps.onclick = () => { audio?.unlock(); this._pulsarAudio = !this._pulsarAudio; this._renderHud(); };
  }
}
