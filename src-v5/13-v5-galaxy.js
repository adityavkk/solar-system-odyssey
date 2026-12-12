// ============================================================================
// 13-v5-galaxy.js — Seamless Galaxy & Deep-Sky Explorer (Milestone 4)
//   4 interactive 3D views (dedicated THREE.Scene, full 360° orbit + zoom):
//     1. 'milkyway'       — 16,000-star GPU barred spiral Milky Way + waypoints
//     2. 'constellations' — 7 real Hipparcos 3D deformable constellations +
//                           Depth slider (0% sky dome -> 100% true 3D ly) +
//                           4 cultural sky-lore tabs
//     3. 'exoplanets'     — 10 flyable nearby star systems (Proxima, TRAPPIST-1 [7!],
//                           Sirius A+B, Betelgeuse + Sun/Mars orbit overlay,
//                           51 Pegasi b, Kepler-186f, Tau Ceti + debris belt,
//                           K2-18 Hycean ocean world, HR 8799 + icy halo,
//                           Lich Pulsar PSR B1257+12 with twin spinning beams!)
//     4. 'wonders'        — 6 volumetric deep-sky wonders: Orion Nebula M42,
//                           Pillars of Creation M16, Crab Nebula M1 + pulsar,
//                           Sagittarius A* GLSL black hole, Ring Nebula M57,
//                           Andromeda Galaxy M31 (9,000 stars + M32 & M110)!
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
    this.hemiL = new THREE.HemisphereLight(0xd4e8ff, 0x1e2c48, 1.15);
    this.scene.add(this.hemiL);
    this.keyL = new THREE.DirectionalLight(0xfff4e0, 2.35);
    this.keyL.position.set(22, 18, 28);
    this.scene.add(this.keyL);
    // Gentle cool opposite fill so night hemispheres of exoplanets stay vivid & readable up close
    this.fillL = new THREE.DirectionalLight(0x7cc4ff, 0.82);
    this.fillL.position.set(-24, -10, -22);
    this.scene.add(this.fillL);

    this.camAz = 0.45;
    this.camEl = 0.56;
    this.camDist = 148;
    this.camTarget = new THREE.Vector3();
    this.anims = [];
    this._scaledTags = [];
    this._mwPins = [];
    this._mwArmTags = [];
    this._mwUp = new THREE.Vector3(0, 1, 0);
    this._tmpTagPos = new THREE.Vector3();
    this._softCloudTex = null;
    this.deformNode = null;
    this.starCount = 0;
    this._bgStars = null;
    this.bgStars = null;
    this._bgMilkyWay = null;
    this.bgMilkyWay = null;
    this.exoConstLines = null;
    this._exoConstData = null;
    this._exoConstLabelGroup = null;
    this._exoConstLabelMap = null;
    this._exoDynConstLabel = null;
    this._exoDynConstCanvas = null;
    this._exoDynConstTex = null;
    this._exoDynConstName = '';
    this._solBeaconGroup = null;
    this._solReticle = null;
    this._solLabel = null;
    this._solLabelCanvas = null;
    this._solLabelTex = null;
    this._hasSolBeacon = false;
    this._solBeaconKey = '';
    this._lastObsRefreshKey = '';
    this._unsubTrueSkyObs = null;
    this._pulsarT = 0;
    this._pulsarAudio = false;

    // --- Flyable Exoplanet Star Systems state (v5.2) ---
    this.flyMode = false;
    this.flyCockpit = false;
    this.flyCamAz = 0.0;
    this.flyCamEl = 0.24;
    this.flyCamDist = 4.4;
    this._flyCamIdle = 0;
    this._flyGroup = null;
    this._flyShip = null;
    this._flyTrail = [];
    this._flyTrailIdx = 0;
    this._flyTrailT = 0;
    this._speedDust = null;
    this._autopilotRing = null;
    this._autopilot = null; // { kind: 'body'|'point', body?, pos: Vector3, stopDist }
    this._exoSys = null;
    this._exoStar = null;   // { mesh, r, name, fact }
    this._exoBodies = [];   // [{ id, p, pm, dist, speed, ang, r, name, fact }]
    this._visitedExo = new Set();
    this._flybyCooldown = new Map();
    this._flybyCard = null; // { key, title, badge, fact, bodyId, exoId, timer }
    this._nearLandableExo = null; // { exoId, name, body } when flying close to a landable exoplanet
    this._inlineTrivia = null;
    this._triviaIdx = {};
    this._shipPos = new THREE.Vector3(0, 3.2, 48);
    this._shipVel = new THREE.Vector3();
    this._shipHeading = Math.PI;
    this._shipSpeed = 0;
    this._shipBank = 0;
    this._shipPitch = 0;
    this._shipThrust = 0;
    this._shipBoost = false;
    this._starHeat = 0;
    this._keys = new Set();
    this._ray = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._tapPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();
    this._inputWired = false;
    this._tapDown = null;
    this.interstellarReturn = null;

    this._buildBackdrop();
    this.scene.onBeforeRender = (_r, _s, cam) => {
      if (!cam) return;
      if (cam.isPerspectiveCamera && cam.far < 2400) {
        cam.far = 2400;
        cam.updateProjectionMatrix();
      }
      this._syncExoSkyVisibility();
      this._followBackdrop(cam.position);
    };
    // Expose lightweight read/aim debug hook for testing & accessibility without leaking internals
    if (typeof window !== 'undefined') window.GalaxyExplorer = this;
  }

  _buildBackdrop() {
    const ts = typeof window !== 'undefined' ? window.TRUE_SKY : null;
    if (ts && typeof ts.createSharedStarPoints === 'function') {
      const stars = ts.createSharedStarPoints({ radius: 920, scene: 'exoplanet', sizeScale: 1.35, brightness: 1.45 });
      if (stars) {
        this._bgStars = stars;
        this.bgStars = stars;
        this.scene.add(stars);
      }
      if (typeof ts.createSharedMilkyWayDome === 'function') {
        const mw = ts.createSharedMilkyWayDome({ radius: 980 });
        if (mw) {
          this._bgMilkyWay = mw;
          this.bgMilkyWay = mw;
          this.scene.add(mw);
        }
      }
      if (typeof ts.onObserverChange === 'function' && !this._unsubTrueSkyObs) {
        this._unsubTrueSkyObs = ts.onObserverChange(() => {
          if (this.active && this.view === 'exoplanets') {
            this._ensureExoSkyOverlay();
            this._refreshExoSkyOverlay();
          }
        });
      }
      if (this._bgStars) return;
    }
    // Fallback only if window.TRUE_SKY is absent
    const rng = makeRng(314159);
    const n = 2200;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 920;
      pos[i * 3] = r * Math.cos(a); pos[i * 3 + 1] = u * 920; pos[i * 3 + 2] = r * Math.sin(a);
      const b = 0.28 + Math.pow(rng(), 2.5) * 0.72;
      col[i * 3] = b * 0.9; col[i * 3 + 1] = b * 0.95; col[i * 3 + 2] = b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this._bgStars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }));
    this.bgStars = this._bgStars;
    this.scene.add(this._bgStars);
  }

  _isConstellationsEnabled() {
    if (typeof SAVE !== 'undefined' && SAVE && SAVE.constellationsOn === true) return true;
    if (typeof constellationSky !== 'undefined' && constellationSky && constellationSky.visible === true) return true;
    return false;
  }

  _followBackdrop(camPos) {
    if (!camPos) return;
    if (this._bgStars) {
      this._bgStars.position.copy(camPos);
      this._bgStars.updateMatrixWorld(true);
    }
    if (this._bgMilkyWay) {
      this._bgMilkyWay.position.copy(camPos);
      this._bgMilkyWay.updateMatrixWorld(true);
    }
    if (this.exoConstLines) {
      this.exoConstLines.position.copy(camPos);
      this.exoConstLines.updateMatrixWorld(true);
    }
    if (this._exoConstLabelGroup) {
      this._exoConstLabelGroup.position.copy(camPos);
      this._exoConstLabelGroup.updateMatrixWorld(true);
    }
    if (this._solBeaconGroup) {
      this._solBeaconGroup.position.copy(camPos);
      this._solBeaconGroup.updateMatrixWorld(true);
    }
  }

  _syncExoSkyVisibility() {
    const isMw = this.view === 'milkyway';
    const isConstLab = this.view === 'constellations';
    const isExo = this.view === 'exoplanets';
    if (this._bgStars) {
      this._bgStars.visible = true;
      const u = this._bgStars.material?.uniforms;
      if (u?.uOpacity) u.uOpacity.value = isMw ? 0.55 : isConstLab ? 0.52 : 1.0;
    }
    if (this._bgMilkyWay) {
      this._bgMilkyWay.visible = true;
      const u = this._bgMilkyWay.material?.uniforms;
      if (u?.uOpacity) u.uOpacity.value = isMw ? 0.26 : isConstLab ? 0.55 : 1.0;
      if (u?.uNebulaGain) u.uNebulaGain.value = isExo ? 1.15 : isMw ? 0.45 : 0.72;
    }
    const constOn = this._isConstellationsEnabled();
    const showConst = this.active && isExo && constOn;
    if (this.exoConstLines) this.exoConstLines.visible = showConst;
    if (this._exoConstLabelGroup) this._exoConstLabelGroup.visible = showConst;
    if (this._solBeaconGroup) {
      this._solBeaconGroup.visible = this.active && isExo && this._hasSolBeacon && (constOn || !this.flyMode);
    }
  }

  _paintAtlasLabelCanvas(cv, text, tintHex) {
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    const c = new THREE.Color(tintHex);
    const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `rgba(${rgb},0.85)`;
    ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(232,245,255,0.96)';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(text || '').toUpperCase(), w * 0.5, h * 0.5);
  }

  _paintSolBeaconCanvas(cv, labelText) {
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    ctx.font = '700 25px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxTw = w - 44;
    const tw = Math.min(maxTw, ctx.measureText(labelText).width);
    const pillW = Math.min(w - 12, Math.max(190, tw + 36));
    const pillH = 48;
    const rx = (w - pillW) * 0.5;
    const ry = (h - pillH) * 0.5;
    const rad = pillH * 0.5;
    ctx.fillStyle = 'rgba(6, 12, 26, 0.80)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rx, ry, pillW, pillH, rad);
    else ctx.rect(rx, ry, pillW, pillH);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 112, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.shadowColor = 'rgba(255, 200, 80, 0.55)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#fff4cc';
    ctx.fillText(labelText, w * 0.5, h * 0.5 + 1, maxTw);
  }

  _ensureExoSkyOverlay() {
    if (this._exoConstData) return;
    const ts = typeof window !== 'undefined' ? window.TRUE_SKY : null;
    if (!ts || !Array.isArray(ts.constellations) || !ts.constellations.length) return;

    const list = ts.constellations;
    const DEG = Math.PI / 180;
    const RAD = 180 / Math.PI;
    const cat = typeof window !== 'undefined' ? window.TRUE_SKY_CATALOG : null;

    // Build 36 declination buckets (5° bands) of HYG catalog stars to match each IAU stick endpoint's true parsec distance
    let buckets = null, sx = null, sy = null, sz = null, sDist = null;
    if (cat && typeof cat.decodeStars === 'function') {
      const s = cat.decodeStars();
      buckets = Array.from({ length: 36 }, () => []);
      sx = new Float32Array(s.count);
      sy = new Float32Array(s.count);
      sz = new Float32Array(s.count);
      sDist = s.distPc;
      for (let i = 1; i < s.count; i++) {
        const cd = Math.cos(s.decRad[i]);
        sx[i] = cd * Math.cos(s.raRad[i]);
        sy[i] = cd * Math.sin(s.raRad[i]);
        sz[i] = Math.sin(s.decRad[i]);
        const bi = Math.max(0, Math.min(35, Math.floor((s.decRad[i] * RAD + 90) / 5)));
        buckets[bi].push(i);
      }
    }

    const lookupDistPc = (raDeg, decDeg) => {
      if (!buckets) return 150.0;
      const ra = raDeg * DEG, dec = decDeg * DEG;
      const cd = Math.cos(dec);
      const qx = cd * Math.cos(ra), qy = cd * Math.sin(ra), qz = Math.sin(dec);
      const b0 = Math.max(0, Math.min(35, Math.floor((decDeg + 90) / 5)));
      let bestDot = 0.9998;
      let bestI = -1;
      for (let b = Math.max(0, b0 - 1); b <= Math.min(35, b0 + 1); b++) {
        const arr = buckets[b];
        for (let m = 0; m < arr.length; m++) {
          const idx = arr[m];
          const dot = qx * sx[idx] + qy * sy[idx] + qz * sz[idx];
          if (dot > bestDot) { bestDot = dot; bestI = idx; }
        }
      }
      return bestI >= 0 ? sDist[bestI] : 150.0;
    };

    let totalSegs = 0;
    for (let i = 0; i < list.length; i++) totalSegs += (list[i].lines ? list[i].lines.length >> 2 : 0);
    if (!totalSegs) return;

    const segDirA = new Float32Array(totalSegs * 3);
    const segDistA = new Float32Array(totalSegs);
    const segDirB = new Float32Array(totalSegs * 3);
    const segDistB = new Float32Array(totalSegs);
    const segConstId = new Array(totalSegs);
    const constNameById = new Map();
    const tmpV = new THREE.Vector3();
    let si = 0;

    for (let ci = 0; ci < list.length; ci++) {
      const c = list[ci];
      constNameById.set(c.id, c.name);
      const lines = c.lines;
      if (!lines) continue;
      const nSeg = lines.length >> 2;
      for (let k = 0; k < nSeg; k++) {
        const ra0 = lines[k * 4], dec0 = lines[k * 4 + 1];
        const ra1 = lines[k * 4 + 2], dec1 = lines[k * 4 + 3];
        ts.raDecToEclScene(ra0 * DEG, dec0 * DEG, tmpV).normalize();
        segDirA[si * 3] = tmpV.x; segDirA[si * 3 + 1] = tmpV.y; segDirA[si * 3 + 2] = tmpV.z;
        segDistA[si] = lookupDistPc(ra0, dec0);
        ts.raDecToEclScene(ra1 * DEG, dec1 * DEG, tmpV).normalize();
        segDirB[si * 3] = tmpV.x; segDirB[si * 3 + 1] = tmpV.y; segDirB[si * 3 + 2] = tmpV.z;
        segDistB[si] = lookupDistPc(ra1, dec1);
        segConstId[si] = c.id;
        si++;
      }
    }

    const pos = new Float32Array(totalSegs * 4 * 3);
    const uv = new Float32Array(totalSegs * 4 * 2);
    const boost = new Float32Array(totalSegs * 4);
    const indices = new Uint16Array(totalSegs * 6);
    for (let i = 0; i < totalSegs; i++) {
      const v0 = i * 4;
      uv[v0 * 2] = 0; uv[v0 * 2 + 1] = 0;
      uv[(v0 + 1) * 2] = 0; uv[(v0 + 1) * 2 + 1] = 1;
      uv[(v0 + 2) * 2] = 1; uv[(v0 + 2) * 2 + 1] = 1;
      uv[(v0 + 3) * 2] = 1; uv[(v0 + 3) * 2 + 1] = 0;
      const ii = i * 6;
      indices[ii] = v0; indices[ii + 1] = v0 + 1; indices[ii + 2] = v0 + 2;
      indices[ii + 3] = v0; indices[ii + 4] = v0 + 2; indices[ii + 5] = v0 + 3;
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.Float32BufferAttribute(pos, 3);
    const boostAttr = new THREE.Float32BufferAttribute(boost, 1);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aBoost', boostAttr);
    geo.setIndex(new THREE.BufferAttribute(indices, 1));

    const uTimeRef = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x8bc8f8) },
        uBoostColor: { value: new THREE.Color(0xc4ecff) },
        uOpacity: { value: 0.44 },
        uTime: uTimeRef
      },
      vertexShader: `
        attribute float aBoost;
        varying vec2 vUv;
        varying float vBoost;
        void main() {
          vUv = uv;
          vBoost = aBoost;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uBoostColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying float vBoost;
        void main() {
          float d = abs(vUv.y * 2.0 - 1.0);
          float core = exp(-d * d * 26.0);
          float halo = exp(-d * d * 4.8) * 0.30;
          float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float pulse = 0.94 + 0.06 * sin(uTime * 0.85 + vUv.x * 3.14159);
          vec3 baseCol = mix(uColor, uBoostColor, vBoost);
          vec3 col = mix(baseCol, vec3(0.95, 0.98, 1.0), core * 0.58);
          float a = clamp((core + halo) * ends * uOpacity * mix(1.0, 1.55, vBoost) * pulse, 0.0, 0.95);
          if (a < 0.005) discard;
          gl_FragColor = vec4(col, a);
        }`
    });

    this.exoConstLines = new THREE.Mesh(geo, mat);
    this.exoConstLines.frustumCulled = false;
    this.exoConstLines.renderOrder = -9;
    this.exoConstLines.visible = false;
    this.scene.add(this.exoConstLines);

    // Classic atlas constellation labels (parallax-updated in-place!) + 1 reusable dynamic label for Sol's host constellation
    const majorIau = [
      ['Cas', 'Cassiopeia', 0xb9c8ff],
      ['Ori', 'Orion', 0x9cd8ff],
      ['UMa', 'Ursa Major', 0x9fdcff],
      ['Sco', 'Scorpius', 0xffc6a8],
      ['Cru', 'Crux', 0x9beee2],
      ['Cyg', 'Cygnus', 0xa2dcff],
      ['Leo', 'Leo', 0xffe0a8],
      ['Peg', 'Pegasus', 0xbce6ff],
      ['Tau', 'Taurus', 0xc2e6ff],
      ['CMa', 'Canis Major', 0xb8e6ff],
      ['Gem', 'Gemini', 0xc4e8ff],
      ['Boo', 'Boötes', 0xc6e8ff],
      ['Aql', 'Aquila', 0xbce6ff]
    ];
    this._exoConstLabelGroup = new THREE.Group();
    this._exoConstLabelGroup.visible = false;
    this._exoConstLabelMap = new Map();
    for (const [cid, name, tint] of majorIau) {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 64;
      this._paintAtlasLabelCanvas(cv, name, tint);
      const tex = new THREE.CanvasTexture(cv);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      const sm = new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0.48,
        blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, fog: false
      });
      const sp = new THREE.Sprite(sm);
      sp.scale.set(112, 28, 1);
      sp.frustumCulled = false;
      sp.renderOrder = -8;
      this._exoConstLabelGroup.add(sp);
      this._exoConstLabelMap.set(cid, { sp, mat: sm });
    }
    this._exoDynConstCanvas = document.createElement('canvas');
    this._exoDynConstCanvas.width = 256; this._exoDynConstCanvas.height = 64;
    this._exoDynConstTex = new THREE.CanvasTexture(this._exoDynConstCanvas);
    this._exoDynConstTex.minFilter = this._exoDynConstTex.magFilter = THREE.LinearFilter;
    this._exoDynConstLabel = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._exoDynConstTex, transparent: true, opacity: 0.84,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, fog: false
    }));
    this._exoDynConstLabel.scale.set(116, 29, 1);
    this._exoDynConstLabel.frustumCulled = false;
    this._exoDynConstLabel.renderOrder = -8;
    this._exoDynConstLabel.visible = false;
    this._exoConstLabelGroup.add(this._exoDynConstLabel);
    this.scene.add(this._exoConstLabelGroup);

    // Delicate diegetic Sol Beacon (open thin warm-gold reticle + crisp label pinned cleanly below Sol)
    this._solBeaconGroup = new THREE.Group();
    this._solBeaconGroup.visible = false;
    const retCv = document.createElement('canvas');
    retCv.width = 128; retCv.height = 128;
    const rCtx = retCv.getContext('2d');
    rCtx.strokeStyle = 'rgba(255, 218, 128, 0.78)';
    rCtx.lineWidth = 2.4;
    rCtx.beginPath();
    rCtx.arc(64, 64, 32, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.lineWidth = 2.0;
    rCtx.beginPath();
    rCtx.moveTo(64, 14); rCtx.lineTo(64, 24);
    rCtx.moveTo(64, 104); rCtx.lineTo(64, 114);
    rCtx.moveTo(14, 64); rCtx.lineTo(24, 64);
    rCtx.moveTo(104, 64); rCtx.lineTo(114, 64);
    rCtx.stroke();
    const retTex = new THREE.CanvasTexture(retCv);
    retTex.minFilter = retTex.magFilter = THREE.LinearFilter;
    this._solReticle = new THREE.Sprite(new THREE.SpriteMaterial({
      map: retTex, transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, fog: false
    }));
    this._solReticle.scale.set(34, 34, 1);
    this._solReticle.frustumCulled = false;
    this._solReticle.renderOrder = -7;

    this._solLabelCanvas = document.createElement('canvas');
    this._solLabelCanvas.width = 576; this._solLabelCanvas.height = 72;
    this._solLabelTex = new THREE.CanvasTexture(this._solLabelCanvas);
    this._solLabelTex.minFilter = this._solLabelTex.magFilter = THREE.LinearFilter;
    this._solLabel = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._solLabelTex, transparent: true, opacity: 0.96,
      depthTest: true, depthWrite: false, fog: false
    }));
    this._solLabel.center.set(0.5, 1.48);
    this._solLabel.scale.set(208, 26, 1);
    this._solLabel.frustumCulled = false;
    this._solLabel.renderOrder = -7;

    this._solBeaconGroup.add(this._solReticle, this._solLabel);
    this.scene.add(this._solBeaconGroup);

    this._exoConstData = {
      totalSegs,
      segDirA, segDistA, segDirB, segDistB,
      segConstId, constNameById,
      posAttr, boostAttr
    };
  }

  _refreshExoSkyOverlay() {
    const ts = typeof window !== 'undefined' ? window.TRUE_SKY : null;
    if (!ts || !this._exoConstData) return;

    const obs = ts.uObsPc?.value || { x: 0, y: 0, z: 0 };
    const obsKey = `${obs.x.toFixed(4)},${obs.y.toFixed(4)},${obs.z.toFixed(4)}`;
    if (obsKey === this._lastObsRefreshKey) {
      this._syncExoSkyVisibility();
      return;
    }
    this._lastObsRefreshKey = obsKey;

    const sol = typeof ts.queryStarFromObserver === 'function' ? ts.queryStarFromObserver('sol') : null;
    const hasSol = !!(sol && sol.distPc > 0.1 && sol.appMag <= 6.2);
    const solConstId = hasSol ? sol.constellationId : null;

    const { totalSegs, segDirA, segDistA, segDirB, segDistB, segConstId, constNameById, posAttr, boostAttr } = this._exoConstData;
    const pos = posAttr.array;
    const boost = boostAttr.array;
    const radius = 900;
    const trim = 7.5;
    const centroids = new Map();

    for (let i = 0; i < totalSegs; i++) {
      const dA0 = segDistA[i], dB0 = segDistB[i];
      const rxA = segDirA[i * 3] * dA0 - obs.x;
      const ryA = segDirA[i * 3 + 1] * dA0 - obs.y;
      const rzA = segDirA[i * 3 + 2] * dA0 - obs.z;
      const lenA = Math.hypot(rxA, ryA, rzA);

      const rxB = segDirB[i * 3] * dB0 - obs.x;
      const ryB = segDirB[i * 3 + 1] * dB0 - obs.y;
      const rzB = segDirB[i * 3 + 2] * dB0 - obs.z;
      const lenB = Math.hypot(rxB, ryB, rzB);

      const v0 = i * 4;
      const cid = segConstId[i];
      const isBoost = !!(solConstId && cid === solConstId);
      const bVal = isBoost ? 1.0 : 0.0;
      boost[v0] = bVal; boost[v0 + 1] = bVal; boost[v0 + 2] = bVal; boost[v0 + 3] = bVal;

      let valid = lenA >= 0.25 && lenB >= 0.25;
      let uxA = 0, uyA = 0, uzA = 0, uxB = 0, uyB = 0, uzB = 0;
      if (valid) {
        uxA = rxA / lenA; uyA = ryA / lenA; uzA = rzA / lenA;
        uxB = rxB / lenB; uyB = ryB / lenB; uzB = rzB / lenB;
        if (uxA * uxB + uyA * uyB + uzA * uzB < 0.60) valid = false;
      }
      if (!valid) {
        for (let k = 0; k < 12; k++) pos[v0 * 3 + k] = 0;
        continue;
      }

      const pax = uxA * radius, pay = uyA * radius, paz = uzA * radius;
      const pbx = uxB * radius, pby = uyB * radius, pbz = uzB * radius;
      const tx = pbx - pax, ty = pby - pay, tz = pbz - paz;
      const segLen = Math.hypot(tx, ty, tz);
      if (segLen < 1e-4) {
        for (let k = 0; k < 12; k++) pos[v0 * 3 + k] = 0;
        continue;
      }
      const invL = 1 / segLen;
      const dx = tx * invL, dy = ty * invL, dz = tz * invL;
      const cut = Math.min(trim, segLen * 0.22);
      const ax = pax + dx * cut, ay = pay + dy * cut, az = paz + dz * cut;
      const bx = pbx - dx * cut, by = pby - dy * cut, bz = pbz - dz * cut;

      let nx = pax + pbx, ny = pay + pby, nz = paz + pbz;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      let sx = dy * nz - dz * ny;
      let sy = dz * nx - dx * nz;
      let sz = dx * ny - dy * nx;
      const sLen = Math.hypot(sx, sy, sz);
      if (sLen < 1e-6) { sx = 0; sy = 1; sz = 0; }
      else { sx /= sLen; sy /= sLen; sz /= sLen; }

      const halfW = isBoost ? 2.0 : 1.55;
      sx *= halfW; sy *= halfW; sz *= halfW;

      const o = v0 * 3;
      pos[o]     = ax - sx; pos[o + 1]  = ay - sy; pos[o + 2]  = az - sz;
      pos[o + 3] = ax + sx; pos[o + 4]  = ay + sy; pos[o + 5]  = az + sz;
      pos[o + 6] = bx + sx; pos[o + 7]  = by + sy; pos[o + 8]  = bz + sz;
      pos[o + 9] = bx - sx; pos[o + 10] = by - sy; pos[o + 11] = bz - sz;

      let cAcc = centroids.get(cid);
      if (!cAcc) { cAcc = [0, 0, 0, 0]; centroids.set(cid, cAcc); }
      cAcc[0] += uxA + uxB; cAcc[1] += uyA + uyB; cAcc[2] += uzA + uzB; cAcc[3] += 2;
    }
    posAttr.needsUpdate = true;
    boostAttr.needsUpdate = true;

    // Position parallax-shifted constellation labels
    if (this._exoConstLabelMap) {
      for (const [cid, entry] of this._exoConstLabelMap) {
        const acc = centroids.get(cid);
        if (!acc || acc[3] === 0) {
          entry.sp.visible = false;
          continue;
        }
        const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
        entry.sp.position.set((acc[0] / len) * 890, (acc[1] / len) * 890 - 20, (acc[2] / len) * 890);
        entry.mat.opacity = (solConstId && cid === solConstId) ? 0.86 : 0.46;
        entry.sp.visible = true;
      }
    }
    if (this._exoDynConstLabel) {
      if (solConstId && !this._exoConstLabelMap?.has(solConstId)) {
        const acc = centroids.get(solConstId);
        const cName = constNameById.get(solConstId) || sol?.constellation || '';
        if (acc && acc[3] > 0 && cName) {
          if (this._exoDynConstName !== cName) {
            this._exoDynConstName = cName;
            this._paintAtlasLabelCanvas(this._exoDynConstCanvas, cName, 0xbce6ff);
            this._exoDynConstTex.needsUpdate = true;
          }
          const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
          this._exoDynConstLabel.position.set((acc[0] / len) * 890, (acc[1] / len) * 890 - 20, (acc[2] / len) * 890);
          this._exoDynConstLabel.visible = true;
        } else {
          this._exoDynConstLabel.visible = false;
        }
      } else {
        this._exoDynConstLabel.visible = false;
      }
    }

    // Update diegetic Sol Beacon right at Sol's real parallax direction
    this._hasSolBeacon = hasSol;
    if (hasSol && this._solBeaconGroup && sol?.dirEclScene) {
      const bx = sol.dirEclScene.x * 860;
      const by = sol.dirEclScene.y * 860;
      const bz = sol.dirEclScene.z * 860;
      this._solReticle.position.set(bx, by, bz);
      this._solLabel.position.set(bx, by, bz);
      const magStr = (sol.appMag >= 0 ? '+' : '') + sol.appMag.toFixed(1);
      const lbl = `☀ Sol (mag ${magStr} · ${sol.constellation})`;
      if (this._solBeaconKey !== lbl) {
        this._solBeaconKey = lbl;
        this._paintSolBeaconCanvas(this._solLabelCanvas, lbl);
        this._solLabelTex.needsUpdate = true;
      }
    }
    this._syncExoSkyVisibility();
  }

  _syncTrueSkyObserver(sysId) {
    const ts = typeof window !== 'undefined' ? window.TRUE_SKY : null;
    if (!ts || typeof ts.setObserverStar !== 'function') return;
    const skyKey = sysId === 'vega_system' ? 'vega' : sysId;
    ts.setObserverStar(skyKey);
    this._ensureExoSkyOverlay();
    this._refreshExoSkyOverlay();
  }

  _ensureFlyStyles() {
    if (document.getElementById('gx-fly-styles')) return;
    const st = document.createElement('style');
    st.id = 'gx-fly-styles';
    st.textContent = `
      .gx-fly-btn {
        padding: 5px 12px; border-radius: 99px; font-size: 11.5px; font-weight: 700; cursor: pointer;
        background: linear-gradient(135deg, rgba(16,185,129,0.28), rgba(56,189,248,0.34));
        border: 1px solid rgba(110,231,255,0.78); color: #eefaff;
        box-shadow: 0 0 14px rgba(56,189,248,0.38); transition: transform 0.12s, box-shadow 0.12s;
      }
      .gx-fly-btn:hover { transform: translateY(-1px); box-shadow: 0 0 18px rgba(110,231,255,0.62); }
      .gx-fly-btn.on {
        background: linear-gradient(135deg, rgba(245,158,11,0.35), rgba(56,189,248,0.38));
        border-color: #ffd166; color: #fff8dc; box-shadow: 0 0 16px rgba(255,209,102,0.45);
      }
      .gx-flyby-toast {
        pointer-events: auto; align-self: center; margin: 6px auto 0;
        max-width: min(440px, calc(100vw - 28px));
        background: rgba(5,13,28,0.92); backdrop-filter: blur(10px);
        border: 1px solid rgba(110,231,255,0.52); border-radius: 12px;
        padding: 9px 13px; color: #eef7ff; box-shadow: 0 12px 30px rgba(0,0,0,0.55);
      }
      .gx-fb-top { display: flex; align-items: center; gap: 7px; font-size: 12.5px; margin-bottom: 4px; }
      .gx-fb-badge { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 99px; background: rgba(74,214,154,0.2); color: #6ee7b7; border: 1px solid rgba(74,214,154,0.45); }
      .gx-fb-badge.hot { background: rgba(251,146,60,0.2); color: #fdba74; border-color: rgba(251,146,60,0.45); }
      .gx-fb-fact { margin: 0 0 7px; font-size: 11.5px; line-height: 1.35; color: #cfe6fa; }
      .gx-fb-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .gx-triv-btn {
        padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; cursor: pointer;
        background: linear-gradient(135deg, rgba(250,204,21,0.28), rgba(249,115,22,0.28));
        border: 1px solid rgba(255,209,102,0.7); color: #fff6d6;
      }
      .gx-world-pills { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
      .gx-wpill {
        padding: 3px 9px; border-radius: 99px; font-size: 10.5px; font-weight: 600; cursor: pointer;
        background: rgba(12,26,48,0.86); border: 1px solid rgba(110,231,255,0.34); color: #d5ecff;
      }
      .gx-wpill.hz { border-color: rgba(74,214,154,0.62); color: #a7f3d0; }
      .gx-wpill.vis { background: rgba(20,66,58,0.78); border-color: #4ad69a; }
      .gx-wpill.tgt { border-color: #ffd166; color: #fff3c4; box-shadow: 0 0 8px rgba(255,209,102,0.35); }
      .gx-vis-pill { font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 99px; background: rgba(52,211,153,0.18); border: 1px solid rgba(52,211,153,0.45); color: #6ee7b7; }
      .gx-inline-triv {
        pointer-events: auto; align-self: center; margin: 8px auto; max-width: min(420px, calc(100vw - 28px));
        background: rgba(6,14,32,0.96); border: 1px solid rgba(255,209,102,0.62); border-radius: 12px;
        padding: 12px 14px; color: #f2f8ff; box-shadow: 0 16px 36px rgba(0,0,0,0.65);
      }
      .gx-it-opts { display: grid; grid-template-columns: 1fr; gap: 5px; margin: 8px 0 6px; }
      .gx-it-opt {
        text-align: left; padding: 6px 10px; border-radius: 8px; font-size: 11.5px; cursor: pointer;
        background: rgba(255,255,255,0.07); border: 1px solid rgba(140,190,240,0.28); color: #e8f4ff;
      }
      .gx-it-opt:hover { border-color: #6ee7ff; background: rgba(56,189,248,0.18); }
      .gx-it-opt.ok { border-color: #4ad69a; background: rgba(52,211,153,0.26); color: #d1fae5; }
      .gx-it-opt.no { border-color: #f87171; background: rgba(248,113,113,0.22); color: #fee2e2; }
      .gx-top-acts { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .gx-home-jump {
        padding: 6px 14px; border-radius: 99px; font-size: 12px; font-weight: 700; cursor: pointer;
        letter-spacing: 0.3px;
        background: linear-gradient(135deg, rgba(255,209,102,0.26), rgba(110,231,255,0.22));
        border: 1px solid rgba(255,209,102,0.88); color: #fff6d4;
        box-shadow: 0 0 18px rgba(255,209,102,0.42), inset 0 0 10px rgba(255,209,102,0.16);
        transition: transform 0.12s, box-shadow 0.15s, background 0.15s;
      }
      .gx-home-jump:hover {
        transform: translateY(-1px);
        background: linear-gradient(135deg, rgba(255,209,102,0.38), rgba(110,231,255,0.32));
        box-shadow: 0 0 24px rgba(255,209,102,0.68), 0 0 10px rgba(110,231,255,0.35);
      }
      .gx-land-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        min-height: 44px; min-width: 44px; padding: 0 18px; border-radius: 999px;
        font-size: 13px; font-weight: 800; letter-spacing: 0.25px; cursor: pointer;
        touch-action: manipulation; white-space: nowrap;
        background: linear-gradient(135deg, rgba(16,185,129,0.92), rgba(14,165,233,0.92));
        border: 1.5px solid rgba(167,243,208,0.92); color: #ffffff;
        box-shadow: 0 0 18px rgba(16,185,129,0.48), 0 6px 18px rgba(0,0,0,0.42);
        transition: transform 0.12s, box-shadow 0.15s, filter 0.15s;
      }
      .gx-land-btn:hover {
        transform: translateY(-1px);
        filter: brightness(1.08);
        box-shadow: 0 0 26px rgba(52,211,153,0.72), 0 8px 22px rgba(0,0,0,0.48);
      }
      .gx-land-btn:active { transform: scale(0.97); }
      .gx-land-bar {
        pointer-events: auto; align-self: center; margin: 6px auto 0;
        display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
        background: rgba(5,14,30,0.90); backdrop-filter: blur(10px);
        border: 1px solid rgba(74,214,154,0.58); border-radius: 999px;
        padding: 5px 8px 5px 15px; color: #eefaf6;
        box-shadow: 0 12px 28px rgba(0,0,0,0.52);
      }
      .gx-land-bar-lbl { font-size: 12px; font-weight: 700; color: #bbf7d0; }
      .gx-inspect-land { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
      body.phase-galaxy #banner {
        top: calc(164px + var(--safe-t, 0px));
        z-index: 24;
        max-width: min(520px, calc(100vw - 28px));
      }
    `;
    document.head.appendChild(st);
  }

  _wireFlyInputs() {
    if (this._inputWired) return;
    this._inputWired = true;
    const normKey = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const FLY_KEYS = new Set(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'e', 'q', 'c', 'Shift']);
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.view !== 'exoplanets') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      if (typeof G !== 'undefined' && (G.challengeOpen || G.starChartOpen)) return;
      const k = normKey(e);
      if (k === 'f' && !e.repeat) {
        e.preventDefault();
        this.toggleFlyMode();
        return;
      }
      if (k === 'v' && !e.repeat && this.flyMode) {
        e.preventDefault();
        this.toggleFlyCockpit();
        return;
      }
      if (this.flyMode && FLY_KEYS.has(k)) {
        e.preventDefault();
        this._keys.add(k);
      }
    });
    window.addEventListener('keyup', (e) => {
      const k = normKey(e);
      this._keys.delete(k);
    });
    window.addEventListener('blur', () => { this._keys.clear(); });

    // Clean short-tap / click-to-fly on the 3D canvas while in exoplanets flyMode
    window.addEventListener('pointerdown', (e) => {
      if (!this.active || this.view !== 'exoplanets' || !this.flyMode) return;
      if (typeof renderer === 'undefined' || e.target !== renderer.domElement) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this._tapDown = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    }, { passive: true });
    window.addEventListener('pointerup', (e) => {
      const td = this._tapDown;
      if (!td || td.id !== e.pointerId) return;
      this._tapDown = null;
      if (!this.active || this.view !== 'exoplanets' || !this.flyMode) return;
      if (performance.now() - td.t > 320) return;
      if (Math.hypot(e.clientX - td.x, e.clientY - td.y) > 12) return;
      this._handleExoTap(e.clientX, e.clientY);
    }, { passive: true });
  }

  _hideInterstellarPrompt() {
    if (typeof InterstellarJump !== 'undefined' && typeof InterstellarJump._hidePrompt === 'function') {
      InterstellarJump._hidePrompt();
    } else if (typeof document !== 'undefined') {
      const ijp = document.getElementById('ij-prompt');
      if (ijp) {
        ijp.classList.remove('show');
        ijp.classList.add('hidden');
      }
    }
  }

  open(view = 'milkyway', subId = null) {
    if (G.state !== 'run') startVoyage(G.diff || 'medium');
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (typeof launchSim !== 'undefined' && launchSim.active) launchSim.exit(true);
    this._hideInterstellarPrompt();
    resetTransient();
    this._ensureFlyStyles();
    this._wireFlyInputs();
    // Restore previously visited exoplanets into live Set
    if (SAVE.exoVisited) {
      for (const k of Object.keys(SAVE.exoVisited)) {
        if (SAVE.exoVisited[k]) this._visitedExo.add(k);
      }
    }
    this.active = true;
    G.phase = 'galaxy';
    G.phaseT = 0;
    this.setView(view, subId);
    updateControlVisibility();
    show('galaxy-hud', true);
    if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.();
    audio?.tone(260, { type: 'sine', dur: 0.35, vol: 0.1, slide: 420, echo: true });
  }

  // Convenience entrypoint: open Galaxy Explorer straight into flying an exoplanet system
  startSystemFlight(sysId = 'trappist1', opts = null) {
    const id = EXOPLANET_SYSTEMS.some(e => e.id === sysId) ? sysId : 'trappist1';
    if (opts && opts.fromInterstellar) {
      this.interstellarReturn = { neighborId: opts.neighborId || id, sysId: id };
    }
    if (!this.active) {
      this.open('exoplanets', id);
    } else if (this.view !== 'exoplanets' || this.subId !== id) {
      this.setView('exoplanets', id);
    }
    const wasFly = this.flyMode;
    this.toggleFlyMode(true);
    if (wasFly && opts && opts.fromInterstellar) {
      this._initSystemFlight();
      this._renderHud();
    }
    return true;
  }

  _resolveCosmicSystemId(sysId) {
    const key = String(sysId || '').trim().toLowerCase();
    const aliasMap = {
      alpha_cen: 'proxima',
      alpha_centauri: 'proxima',
      proxima_centauri: 'proxima',
      barnard: 'barnards',
      barnards_star: 'barnards',
      sirius_ab: 'sirius',
      eps_eridani: 'eps_eri',
      epsilon_eridani: 'eps_eri',
      tau_ceti: 'tau_ceti',
      trappist: 'trappist1',
      trappist_1: 'trappist1',
      '51_pegasi': 'pegasi51',
      pegasi_51: 'pegasi51',
      kepler_186: 'kepler186',
      k218: 'k2_18',
      hr8799: 'hr_8799',
      lich: 'psr_b1257',
      vega: 'hr_8799',
      pleiades: 'hr_8799'
    };
    const mapped = aliasMap[key] || key;
    if (typeof EXOPLANET_SYSTEMS !== 'undefined' && Array.isArray(EXOPLANET_SYSTEMS)) {
      if (EXOPLANET_SYSTEMS.some(e => e.id === mapped)) return mapped;
      const fuzzy = EXOPLANET_SYSTEMS.find(e => e.name.toLowerCase().includes(mapped));
      if (fuzzy) return fuzzy.id;
    }
    return 'proxima';
  }

  // Cleanly exit SeamlessCosmicZoom and drop directly into flyable 3D flight inside an exoplanet star system
  enterSystemFromCosmicZoom(sysId, opts = null) {
    const resolvedId = this._resolveCosmicSystemId(sysId);
    if (typeof window !== 'undefined' && window.SeamlessCosmicZoom?.active) {
      if (typeof window.SeamlessCosmicZoom.exitToExternal === 'function') {
        window.SeamlessCosmicZoom.exitToExternal();
      } else {
        window.SeamlessCosmicZoom.close?.({ restoreShip: true, silent: true, preserveExternalPhase: true });
      }
    }
    if (typeof InterstellarJump !== 'undefined' && InterstellarJump?.active) {
      InterstellarJump.cancel();
    }
    const ok = this.startSystemFlight(resolvedId, {
      fromInterstellar: true,
      fromCosmicZoom: true,
      neighborId: opts?.neighborId || resolvedId
    });
    if (typeof show === 'function') show('galaxy-hud', true);
    if (typeof updateControlVisibility === 'function') updateControlVisibility();
    if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.(true);
    if (typeof composer !== 'undefined' && composer) {
      composer.flash = Math.max(composer.flash || 0, 0.36);
    }
    if (typeof audio !== 'undefined') audio?.warpExit?.();
    return { ok, sysId: resolvedId };
  }

  exit(silent = false) {
    if (!this.active) return;
    this.active = false;
    this.interstellarReturn = null;
    this._pulsarAudio = false;
    this._keys.clear();
    this._tapDown = null;
    this._clearView();
    if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.resetObserverToSol === 'function') {
      window.TRUE_SKY.resetObserverToSol();
    }
    if (this.exoConstLines) this.exoConstLines.visible = false;
    if (this._exoConstLabelGroup) this._exoConstLabelGroup.visible = false;
    if (this._solBeaconGroup) this._solBeaconGroup.visible = false;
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
    this._mwPins = [];
    this._mwArmTags = [];
    this.flyMode = false;
    this.flyCockpit = false;
    this._flyGroup = null;
    this._flyShip = null;
    this._flyTrail = [];
    this._flyTrailIdx = 0;
    this._speedDust = null;
    this._autopilotRing = null;
    this._autopilot = null;
    this._exoSys = null;
    this._exoStar = null;
    this._exoBodies = [];
    this._flybyCard = null;
    this._nearLandableExo = null;
    this._inlineTrivia = null;
    this._flybyCooldown.clear();
    this._keys.clear();
    if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.hide) {
      CockpitRide.rig.hide();
    }
    if (this.deformNode?.dispose) this.deformNode.dispose();
    this.deformNode = null;
    while (this.root.children.length) {
      const ch = this.root.children[0];
      this.root.remove(ch);
      disposeTree(ch);
    }
  }

  setView(view, subId = null) {
    this._hideInterstellarPrompt();
    this.view = view;
    this._pulsarAudio = false;
    this._clearView();
    if (view === 'milkyway') {
      if (typeof window !== 'undefined' && window.TRUE_SKY?.resetObserverToSol) window.TRUE_SKY.resetObserverToSol();
      this._buildMilkyWay();
      this.camAz = 0.55; this.camEl = 0.54; this.camDist = 148;
    } else if (view === 'constellations') {
      if (typeof window !== 'undefined' && window.TRUE_SKY?.resetObserverToSol) window.TRUE_SKY.resetObserverToSol();
      this.subId = subId || (CONSTELLATIONS.some(c => c.id === this.subId) ? this.subId : 'orion');
      this._buildConstellationLab(this.subId);
      this.camAz = 0.0; this.camEl = 0.06; this.camDist = 54;
    } else if (view === 'exoplanets') {
      this.subId = subId || (EXOPLANET_SYSTEMS.some(e => e.id === this.subId) ? this.subId : 'trappist1');
      this._buildExoplanetSystem(this.subId);
      this.camAz = 0.45; this.camEl = 0.36;
      const baseDist = this.subId === 'betelgeuse' ? 48 : this.subId === 'hr_8799' ? 52 : (this.subId === 'tau_ceti' || this.subId === 'eps_eri') ? 46 : 38;
      this.camDist = Math.round(baseDist * 1.85);
      SAVE.visitedStars = SAVE.visitedStars || {};
      SAVE.visitedStars[this.subId] = true;
      persistSave();
    } else if (view === 'wonders') {
      if (typeof window !== 'undefined' && window.TRUE_SKY?.resetObserverToSol) window.TRUE_SKY.resetObserverToSol();
      this.subId = subId || (DEEP_SKY_WONDERS.some(w => w.id === this.subId) ? this.subId : 'sgr_a');
      this._buildWonder(this.subId);
      this.camAz = this.subId === 'andromeda' ? 0.36 : this.subId === 'ring_nebula' ? 0.22 : 0.25;
      this.camEl = this.subId === 'sgr_a' ? 0.18 : this.subId === 'andromeda' ? 0.42 : this.subId === 'ring_nebula' ? 0.22 : 0.14;
      this.camDist = this.subId === 'sgr_a' ? 28 : this.subId === 'andromeda' ? 46 : this.subId === 'ring_nebula' ? 30 : 34;
    }
    this._syncExoSkyVisibility();
    this._renderHud();
  }

  toggleFlyMode(force) {
    if (this.view !== 'exoplanets' || !this._exoSys) return false;
    const next = typeof force === 'boolean' ? force : !this.flyMode;
    if (next === this.flyMode) return this.flyMode;
    this.flyMode = next;
    if (this.flyMode) {
      this._initSystemFlight();
      audio?.tone(380, { type: 'sine', dur: 0.24, vol: 0.09, slide: 660, echo: true });
    } else {
      this.toggleFlyCockpit(false);
      this._disposeFlyObjects();
      this._autopilot = null;
      this._flybyCard = null;
      this._nearLandableExo = null;
      this._inlineTrivia = null;
      this._keys.clear();
      this.camTarget.set(0, 0, 0);
      audio?.tick();
    }
    this._syncExoSkyVisibility();
    this._renderHud();
    if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.();
    return this.flyMode;
  }

  toggleFlyCockpit(force) {
    const next = typeof force === 'boolean' ? force : !this.flyCockpit;
    if (!this.flyMode && next) return false;
    this.flyCockpit = next;
    if (this._flyShip) this._flyShip.group.visible = !this.flyCockpit;
    if (this.flyCockpit) {
      if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig) {
        CockpitRide.rig.attachToScene?.(this.scene);
        CockpitRide.rig.centerLook?.();
      }
      audio?.tone(520, { type: 'sine', dur: 0.16, vol: 0.07, slide: 740 });
    } else {
      if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.hide) {
        CockpitRide.rig.hide();
      }
    }
    if (this.active && this.view === 'exoplanets') this._renderHud();
    return this.flyCockpit;
  }

  _disposeFlyObjects() {
    if (this._flyGroup) {
      this.root.remove(this._flyGroup);
      disposeTree(this._flyGroup);
      this._flyGroup = null;
    }
    this._flyShip = null;
    this._flyTrail = [];
    this._speedDust = null;
    this._autopilotRing = null;
  }

  _initSystemFlight() {
    this._disposeFlyObjects();
    this._flyGroup = new THREE.Group();
    this.root.add(this._flyGroup);

    const starR = this._exoStar ? this._exoStar.r : 5.5;
    const planetOrbits = this._exoBodies
      .filter(b => !b.p?.isStarCompanion)
      .map(b => b.dist);
    const maxPlanetOrbit = planetOrbits.length
      ? Math.max(...planetOrbits)
      : (this._exoSys?.id === 'betelgeuse' ? 36 : starR + 12);
    const spawnX = 7.0;
    const spawnY = 6.5;
    let spawnZ = Math.max(starR + 22, maxPlanetOrbit + 14);
    this._shipPos.set(spawnX, spawnY, spawnZ);
    // Guarantee zero overlap with any planet or companion star sphere on spawn
    for (let pass = 0; pass < 3; pass++) {
      let clear = true;
      for (const b of this._exoBodies) {
        const bp = b.pm?.position;
        if (!bp) continue;
        const safeD = (b.r || 1.5) + 8.0;
        if (this._shipPos.distanceTo(bp) < safeD) {
          spawnZ += safeD;
          this._shipPos.set(spawnX, spawnY, spawnZ);
          clear = false;
        }
      }
      if (clear) break;
    }
    this._shipVel.set(0, 0, 0);
    this._shipHeading = Math.atan2(-this._shipPos.x, -this._shipPos.z); // facing inward toward the star & inner worlds
    this._shipSpeed = 0;
    this._shipBank = 0;
    this._shipPitch = 0;
    this._shipThrust = 0;
    this._shipBoost = false;
    this._starHeat = 0;
    this.flyCamAz = Math.atan2(this._shipPos.x, this._shipPos.z); // behind ship looking inward toward the star & orbiting worlds
    this.flyCamEl = clamp(Math.atan2(this._shipPos.y, Math.hypot(this._shipPos.x, this._shipPos.z)) + 0.02, 0.13, 0.22);
    this.flyCamDist = 3.6;
    this._flySnap = true;
    this._flyCamIdle = 2.0;
    this._autopilot = null;

    this._flyShip = this._buildMiniShip();
    this._flyShip.group.scale.setScalar(0.32);
    this._flyShip.group.position.copy(this._shipPos);
    this._flyShip.group.rotation.y = this._shipHeading;
    this._flyGroup.add(this._flyShip.group);

    // Lightweight additive engine trail ring pool (zero per-frame allocations)
    this._flyTrail = [];
    this._flyTrailIdx = 0;
    this._flyTrailT = 0;
    const L = typeof resolveLook === 'function' ? resolveLook(SAVE.look) : null;
    const flameHex = L?.thruster?.colors?.[0] || 0x5be4ff;
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: flameHex, transparent: true, opacity: 0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.13, 18), mat);
      ring.visible = false;
      this._flyGroup.add(ring);
      this._flyTrail.push({ mesh: ring, mat, life: 0, maxLife: 0.45 });
    }

    // Subtle glowing autopilot destination ring
    const apRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    apRing.rotation.x = Math.PI / 2;
    apRing.visible = false;
    this._flyGroup.add(apRing);
    this._autopilotRing = apRing;

    // Subtle speed dust motes wrapping around the ship
    this._speedDust = this._buildSpeedDust();
    this._flyGroup.add(this._speedDust.points);
  }

  _buildMiniShip() {
    const L = typeof resolveLook === 'function' ? resolveLook(SAVE.look) : null;
    const hullHex = L?.hull?.color ?? 0xe4eef8;
    const wingHex = L?.wings?.color ?? 0x3b82f6;
    const visorHex = L?.visor?.color ?? 0x6ee7ff;
    const flameHex = L?.thruster?.colors?.[0] ?? 0x5be4ff;
    const flameCoreHex = L?.thruster?.colors?.[1] ?? 0xffffff;

    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const hullMat = sciFiMat(hullHex, { roughness: 0.34, metalness: 0.45, emissive: 0x0a1424 });
    const trimMat = sciFiMat(wingHex, { roughness: 0.42, metalness: 0.38, emissive: 0x091a30 });
    const canopyMat = sciFiMat(visorHex, { roughness: 0.15, metalness: 0.65, emissive: visorHex, emissiveIntensity: 0.55 });
    const coilMat = new THREE.MeshBasicMaterial({ color: flameHex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });

    // Sleek central fuselage (CapsuleGeometry along +Z)
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.35, 8, 16), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.scale.set(1.0, 0.68, 1.15);
    body.add(fuselage);

    // Sculpted prow sensor nose (SphereGeometry stretched forward)
    const prow = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), trimMat);
    prow.scale.set(0.85, 0.52, 2.1);
    prow.position.set(0, -0.02, 0.98);
    body.add(prow);

    // Glowing cockpit canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), canopyMat);
    canopy.scale.set(0.95, 0.55, 1.75);
    canopy.position.set(0, 0.14, 0.32);
    body.add(canopy);

    // Swept exploration wings (BoxGeometry angled cleanly)
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.055, 0.48), trimMat);
      wing.position.set(s * 0.68, -0.02, -0.14);
      wing.rotation.y = s * -0.34;
      wing.rotation.z = s * -0.08;
      body.add(wing);

      const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 6, 10), hullMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(s * 1.18, -0.05, -0.28);
      body.add(pod);

      // Port (red) / starboard (green-cyan) nav beacon
      const nav = this._makeCloudSprite(0.32, s < 0 ? 0xff5a6e : 0x4ad69a, 0.85);
      nav.position.set(s * 1.2, -0.04, -0.1);
      body.add(nav);
    }

    // Signature cantilevered annular warp ring + glowing inner plasma coil
    const warpRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.042, 8, 32), hullMat);
    warpRing.position.set(0, 0.02, -0.42);
    const warpCoil = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.018, 6, 32), coilMat);
    warpCoil.position.set(0, 0.02, -0.42);
    body.add(warpRing, warpCoil);

    // Twin shrouded ion nacelles + pulsing additive thruster plumes
    const plumes = [];
    for (const s of [-1, 1]) {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.52, 12), hullMat);
      nac.rotation.x = Math.PI / 2;
      nac.position.set(s * 0.25, -0.03, -0.82);
      body.add(nac);

      const plumeMat = new THREE.MeshBasicMaterial({
        color: flameHex, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.58, 6, 10), plumeMat);
      plume.rotation.x = Math.PI / 2;
      plume.position.set(s * 0.25, -0.03, -1.36);

      const coreMat = new THREE.MeshBasicMaterial({
        color: flameCoreHex, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), coreMat);
      core.scale.set(0.85, 0.85, 2.2);
      core.position.set(s * 0.25, -0.03, -1.16);

      body.add(plume, core);
      plumes.push({ plume, core, plumeMat, x: s * 0.25 });
    }

    // Subtle warm proximity aura sprite around ship when skimming close to a star
    const heatGlow = this._makeCloudSprite(2.6, 0xffaa44, 0.0);
    body.add(heatGlow);

    return { group, body, plumes, warpCoil, heatGlow, flameHex };
  }

  _buildSpeedDust() {
    const count = 220;
    const span = 68;
    const rng = makeRng(77411);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const cStar = new THREE.Color(this._exoSys?.id === 'proxima' ? 0xd83222 : (this._exoSys?.glowCol || 0x8be2ff));
    const cCool = new THREE.Color(0xdcf3ff);
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (rng() - 0.5) * span;
      pos[i * 3 + 1] = (rng() - 0.5) * span * 0.65;
      pos[i * 3 + 2] = (rng() - 0.5) * span;
      tmp.copy(cCool).lerp(cStar, rng() * 0.55);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.Float32BufferAttribute(pos, 3);
    geo.setAttribute('position', attr);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = this._softPointMat(0.65, 0.55);
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, attr, span, half: span * 0.5 };
  }

  _flyToBody(bodyOrStar) {
    if (!this.flyMode || !bodyOrStar) return;
    const isStar = bodyOrStar === this._exoStar;
    const stopDist = isStar
      ? bodyOrStar.r + (this._exoSys?.id === 'betelgeuse' ? 9.5 : 6.5)
      : bodyOrStar.r + 3.2;
    const pos = isStar ? new THREE.Vector3(0, 0, 0) : bodyOrStar.pm.position.clone();
    this._autopilot = { kind: isStar ? 'star' : 'body', body: bodyOrStar, pos, stopDist };
    audio?.tone(460, { type: 'sine', dur: 0.14, vol: 0.06, slide: 640 });
    this._renderHud();
  }

  _flyToOrbitPoint(rad, label) {
    if (!this.flyMode) return;
    const ang = Math.atan2(this._shipPos.z, this._shipPos.x);
    const pt = new THREE.Vector3(Math.cos(ang) * rad, 1.4, Math.sin(ang) * rad);
    this._autopilot = { kind: 'point', label, pos: pt, stopDist: 1.8 };
    audio?.tone(460, { type: 'sine', dur: 0.14, vol: 0.06, slide: 640 });
    this._renderHud();
  }

  _handleExoTap(clientX, clientY) {
    if (typeof camera === 'undefined') return;
    this._ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    this._ray.setFromCamera(this._ndc, camera);
    // Hit-test orbiting exoplanets first
    const planetMeshes = this._exoBodies.map(b => b.pm);
    if (planetMeshes.length) {
      const hits = this._ray.intersectObjects(planetMeshes, false);
      if (hits.length) {
        const hitBody = this._exoBodies.find(b => b.pm === hits[0].object);
        if (hitBody) { this._flyToBody(hitBody); return; }
      }
    }
    // Hit-test central star
    if (this._exoStar?.mesh && this._ray.intersectObject(this._exoStar.mesh, false).length) {
      this._flyToBody(this._exoStar);
      return;
    }
    // Otherwise tap open space -> smoothly fly toward that 3D point on ship's elevation plane
    this._tapPlane.constant = -this._shipPos.y;
    const pt = new THREE.Vector3();
    if (this._ray.ray.intersectPlane(this._tapPlane, pt)) {
      const r = Math.hypot(pt.x, pt.z);
      if (r > 200) { pt.x *= 200 / r; pt.z *= 200 / r; }
      this._autopilot = { kind: 'point', label: 'Waypoint', pos: pt, stopDist: 2.0 };
      audio?.tone(420, { type: 'sine', dur: 0.1, vol: 0.05, slide: 540 });
    }
  }

  _getLandableExoId(sysId, bodyName) {
    if (typeof resolveExoplanetSurfaceId === 'function') {
      const resolved = resolveExoplanetSurfaceId(bodyName);
      if (resolved) return resolved;
    }
    const s = String(sysId || '').toLowerCase();
    const n = String(bodyName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if ((s === 'trappist1' && n.includes('trappist1e')) || n === 'trappist1e') return 'exo_trappist1e';
    if ((s === 'proxima' && n.includes('proximab')) || n === 'proximab') return 'exo_proxima_b';
    if ((s === 'kepler186' && n.includes('kepler186f')) || n === 'kepler186f') return 'exo_kepler186f';
    return null;
  }

  _getSystemLandableExo(sysId) {
    if (sysId === 'trappist1') return { exoId: 'exo_trappist1e', name: 'TRAPPIST-1e' };
    if (sysId === 'proxima') return { exoId: 'exo_proxima_b', name: 'Proxima b' };
    if (sysId === 'kepler186') return { exoId: 'exo_kepler186f', name: 'Kepler-186f' };
    return null;
  }

  _landOnExoplanet(exoId) {
    if (!exoId) return;
    if (typeof audio !== 'undefined') {
      audio?.unlock?.();
      audio?.tone?.(523.25, { type: 'sine', dur: 0.24, vol: 0.1, slide: 783.99, echo: true });
    }
    if (typeof window !== 'undefined' && typeof window.__cosmicGame?.landOnExoplanet === 'function') {
      window.__cosmicGame.landOnExoplanet(exoId);
    }
  }

  _triggerFlyby(bodyObj, isStar = false) {
    const sys = this._exoSys;
    if (!sys) return;
    const key = `${sys.id}:${bodyObj.name}`;
    const now = performance.now();
    const last = this._flybyCooldown.get(key) || 0;
    if (now - last < 18000) return;
    this._flybyCooldown.set(key, now);

    const isFirst = !this._visitedExo.has(key);
    if (isFirst) {
      this._visitedExo.add(key);
      SAVE.exoVisited = SAVE.exoVisited || {};
      SAVE.exoVisited[key] = true;
      SAVE.crystals = (SAVE.crystals || 0) + 10;
      persistSave();
      updateHudReadouts?.();
      audio?.crystal?.(true);
    } else {
      audio?.tone(580, { type: 'sine', dur: 0.18, vol: 0.07, slide: 780 });
    }

    const fact = bodyObj.fact || bodyObj.p?.fact || bodyObj.p?.desc || sys.summary;
    const badge = isStar
      ? (sys.isPulsar ? 'MILLISECOND PULSAR' : 'STAR FLYBY')
      : bodyObj.p?.isStarCompanion ? (bodyObj.p.companionBadge || 'BINARY COMPANION STAR')
      : bodyObj.p?.isWhiteDwarf ? 'WHITE DWARF'
      : bodyObj.p?.isHycean ? '★ HYCEAN OCEAN'
      : bodyObj.p?.habitable ? '★ HABITABLE ZONE'
      : bodyObj.p?.isYoungGiant ? 'YOUNG SUPER-JUPITER'
      : bodyObj.p?.hot ? 'SCORCHING WORLD'
      : 'EXOPLANET';
    const landExoId = isStar ? null : this._getLandableExoId(sys.id, bodyObj.name);
    this._flybyCard = {
      key, sysId: sys.id, title: bodyObj.name, badge,
      hot: !!(bodyObj.p?.hot || isStar || bodyObj.p?.isStarCompanion),
      fact, isFirst, exoId: landExoId, timer: landExoId ? 14.0 : 10.0
    };
    if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
      window.CosmicJournal.record({
        kind: 'exoplanet',
        id: key,
        title: bodyObj.name,
        subtitle: `${sys.name} · ${sys.distLy} ly · ${badge}`
      });
    }
    speech?.say?.(fact, { pitch: 1.1 });
    this._renderHud();
  }

  _openExoTrivia(sysId, worldName, fact) {
    const pool = (typeof EXOPLANET_TRIVIA !== 'undefined' && EXOPLANET_TRIVIA[sysId]) || [];
    const idx = this._triviaIdx[sysId] || 0;
    const customQ = pool.length ? pool[idx % pool.length] : null;
    this._triviaIdx[sysId] = idx + 1;
    if (typeof window.__openQuickTrivia === 'function') {
      window.__openQuickTrivia({
        bodyId: sysId,
        worldName: worldName || this._exoSys?.name || 'Exoplanet',
        title: worldName || this._exoSys?.name || 'Exoplanet Trivia',
        fact: fact || this._exoSys?.summary || '',
        customQ
      });
      return;
    }
    // Lightweight fallback inline trivia card if __openQuickTrivia is not yet loaded
    if (customQ) {
      this._inlineTrivia = { title: worldName || this._exoSys?.name || 'Exoplanet Trivia', q: customQ, picked: -1 };
      speech?.say?.(customQ.q, { pitch: 1.08 });
      this._renderHud();
    }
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
    ctx.fillText(text, 128, 28, 224);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    sp.scale.set(scale, scale * 0.22, 1);
    return sp;
  }

  _makeArmTag(text, borderCol = '#7ec8ff', scale = 25.0) {
    const cv = document.createElement('canvas');
    cv.width = 640; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.font = '700 56px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = Math.min(560, ctx.measureText(text).width);
    const pillW = Math.min(620, Math.max(230, tw + 68));
    const pillH = 96;
    const rx = (640 - pillW) * 0.5;
    const ry = (128 - pillH) * 0.5;
    const rad = pillH * 0.5;
    ctx.fillStyle = 'rgba(8, 16, 36, 0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rx, ry, pillW, pillH, rad);
    else ctx.rect(rx, ry, pillW, pillH);
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.globalAlpha = 0.56;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = '#c9e4ff';
    ctx.fillText(text, 320, 65, 560);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0.92, depthWrite: false
    }));
    sp.scale.set(scale, scale * 0.20, 1);
    sp.renderOrder = 10;
    sp.userData.pillFrac = pillW / 640;
    sp.userData.aspect = 0.20;
    return sp;
  }

  _makeMilkyWayPinTag(text, colHex = '#6ee7ff', baseH = 4.6) {
    const cv = document.createElement('canvas');
    cv.width = 832; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.font = '700 58px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxTextW = 756;
    const tw = Math.min(maxTextW, ctx.measureText(text).width);
    const boxW = Math.min(812, Math.max(300, tw + 64));
    const boxH = 104;
    const rx = (832 - boxW) * 0.5;
    const ry = (128 - boxH) * 0.5;
    const rad = 18;
    ctx.fillStyle = 'rgba(3, 8, 22, 0.86)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rx, ry, boxW, boxH, rad);
    else ctx.rect(rx, ry, boxW, boxH);
    ctx.fill();
    ctx.strokeStyle = colHex;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = '#f6fbff';
    ctx.fillText(text, 416, 66, maxTextW);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false
    }));
    const aspect = 128 / 832;
    const baseW = baseH / aspect;
    sp.scale.set(baseW, baseH, 1);
    sp.renderOrder = 20;
    sp.frustumCulled = false;
    sp.userData.pillFrac = boxW / 832;
    sp.userData.boxHFrac = boxH / 128;
    sp.userData.fontFrac = 58 / 128;
    sp.userData.aspect = aspect;
    sp.userData.baseH = baseH;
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

  // --- VIEW 1: 22,000-Star GPU 4-Arm Logarithmic Barred Spiral Milky Way ---
  _buildMilkyWay() {
    const count = 22000;
    this.starCount = count;
    const rng = makeRng(202655);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    // Galactic scale: ~528 ly/unit -> Sol sits at [28, 0.8, 42] (r = 50.48 u = 26,653 ly on the Orion Spur!)
    const solX = 28, solZ = 42;
    const solR = Math.hypot(solX, solZ); // 50.48 u (~26,670 ly)
    const solAng = Math.atan2(solZ, solX); // 0.9828 rad
    const barAngle = solAng - 0.47; // ~27° galactic bar inclination relative to Sol-Core axis
    const cBar = Math.cos(barAngle), sBar = Math.sin(barAngle);

    // 4 true logarithmic spiral arms: theta(r) = phi + log(r / 12) * 3.15
    // Calibrated so Sagittarius Arm sweeps through Pillars M16 (inward of Sol) and Perseus Arm outside Sol near Crab M1!
    const armPhis = [-4.33, -2.76, -1.19, 0.38]; // Scutum-Centaurus, Sagittarius, Perseus, Outer
    const armWeights = [1.0, 0.82, 1.0, 0.78];   // Scutum-Centaurus & Perseus are primary dense arms
    const logTwist = (r) => Math.log(Math.max(r, 4) / 12.0) * 3.15;

    const cCore = new THREE.Color(0xfff4d4);
    const cGold = new THREE.Color(0xffbe68);
    const cAmber = new THREE.Color(0xe68b48);
    const cBlue = new THREE.Color(0x5ec6ff);
    const cIce = new THREE.Color(0xdcf2ff);
    const cHii = new THREE.Color(0xf462b6);
    const cOut = new THREE.Color(0x88a8dc);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      let x, y, z, s;
      if (i < 3800) {
        // Luminous golden-amber central bar bulge (angled 27 deg to Sol-Sgr A* line!)
        const isBulgeCore = i < 1600;
        const t = Math.pow(rng(), isBulgeCore ? 1.75 : 1.15);
        const r = t * (isBulgeCore ? 17.5 : 27.0);
        const a = rng() * Math.PI * 2;
        const lx = Math.cos(a) * r * (isBulgeCore ? 1.25 : 1.62);
        const lz = Math.sin(a) * r * (isBulgeCore ? 0.84 : 0.48);
        x = lx * cBar - lz * sBar;
        z = lx * sBar + lz * cBar;
        y = (rng() + rng() - 1) * (1 - t * 0.72) * (isBulgeCore ? 6.8 : 4.2);
        tmp.copy(cCore).lerp(cGold, clamp(t * 1.15, 0, 1)).lerp(cAmber, Math.max(0, t - 0.55) * 1.1);
        const br = 0.62 + Math.pow(rng(), 1.9) * 0.68;
        tmp.multiplyScalar(br);
        s = 1.45 + Math.pow(rng(), 2.2) * 3.2;
      } else if (i < 17600) {
        // 4 logarithmic spiral arms (dense blue young OB ridges + warm inner disk + pink H-II knots!)
        const pick = rng();
        const arm = pick < 0.29 ? 0 : pick < 0.51 ? 1 : pick < 0.80 ? 2 : 3;
        const wArm = armWeights[arm];
        const t = Math.pow(rng(), 0.76);
        const r = 13.0 + t * 86.0;
        const baseA = armPhis[arm] + logTwist(r);
        // Tight luminous spine + softer feathered skirt so arms read unmistakably at every zoom!
        const tight = rng() < 0.58;
        const spread = (rng() + rng() + rng() - 1.5) * (tight ? (0.14 + t * 0.16) : (0.34 + t * 0.36));
        const ang = baseA + spread;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rng() + rng() - 1) * (2.5 * (1 - t * 0.55));

        const roll = rng();
        if (roll < 0.095 && t > 0.12 && Math.abs(spread) < 0.22) {
          // Pink H-II star-forming nebular knots nestled along spiral arm ridges
          tmp.copy(cHii).lerp(cIce, rng() * 0.22);
          s = 1.8 + rng() * 3.1;
        } else if (tight && t > 0.10) {
          // Bright young blue-white OB arm stars
          tmp.copy(cGold).lerp(cBlue, clamp(t * 1.45, 0.25, 1.0)).lerp(cIce, rng() * 0.42);
          s = 1.15 + Math.pow(rng(), 2.4) * 3.5;
        } else {
          tmp.copy(cGold).lerp(cBlue, clamp(t * 1.05, 0, 1)).lerp(cOut, Math.max(0, t - 0.52) * 1.4);
          s = 0.95 + Math.pow(rng(), 3.0) * 2.8;
        }
        const bright = (0.44 + Math.pow(rng(), 2.0) * 0.88) * (0.85 + 0.25 * wArm);
        tmp.multiplyScalar(bright);
      } else if (i < 19200) {
        // Local Orion Spur (curving cleanly through Sol at r = 50.48 u between Sagittarius & Perseus Arms!)
        const t = rng();
        const r = 41.0 + t * 22.0;
        const baseA = solAng + Math.log(r / solR) * 3.15;
        const spread = (rng() + rng() - 1) * 0.15;
        x = Math.cos(baseA + spread) * r;
        z = Math.sin(baseA + spread) * r;
        y = (rng() + rng() - 1) * 1.4;
        if (rng() < 0.12) {
          tmp.copy(cHii).lerp(cIce, 0.2);
          s = 1.6 + rng() * 2.4;
        } else {
          tmp.copy(cBlue).lerp(cIce, 0.35 + rng() * 0.55);
          s = 1.1 + Math.pow(rng(), 2.4) * 3.0;
        }
        tmp.multiplyScalar(0.55 + Math.pow(rng(), 1.9) * 0.72);
      } else {
        // Diffuse galactic disk & faint outer globular halo (rich continuous glow, never sparse!)
        const r = 16.0 + Math.pow(rng(), 0.72) * 86.0;
        const a = rng() * Math.PI * 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        y = (rng() + rng() - 1) * (3.8 + (r / 100) * 5.2);
        tmp.copy(rng() < 0.45 ? cGold : cOut).lerp(cIce, rng() * 0.35).multiplyScalar(0.28 + rng() * 0.42);
        s = 0.85 + Math.pow(rng(), 2.8) * 2.0;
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
          gl_PointSize = clamp(aSize * uDpr * (155.0 / max(18.0, -mv.z)), 1.25, 13.5);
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

    // Volumetric soft luminous bar bulge & spiral-arm nebula clouds (zero hard rings!)
    const coreHot = this._makeCloudSprite(32, 0xfff4d6, 0.58);
    const coreBar = this._makeCloudSprite(58, 0xffbe68, 0.28);
    coreBar.scale.set(66, 38, 1);
    const coreHalo = this._makeCloudSprite(88, 0xd89c5a, 0.11);
    spiral.add(coreHalo, coreBar, coreHot);

    for (let arm = 0; arm < 4; arm++) {
      for (let k = 0; k < 7; k++) {
        const r = 22 + k * 10.5;
        const a = armPhis[arm] + logTwist(r);
        const isPink = (k + arm) % 3 === 1;
        const wCol = isPink ? 0xf264b6 : (k < 2 ? 0xffc67c : 0x5cc4ff);
        const wsp = this._makeCloudSprite(15 + (k % 3) * 4.5, wCol, isPink ? 0.052 : 0.048, rng() * Math.PI * 2);
        wsp.position.set(Math.cos(a) * r, (rng() - 0.5) * 1.4, Math.sin(a) * r);
        spiral.add(wsp);
      }
    }

    // Clean Spiral-Arm labels positioned smoothly along each logarithmic arm
    const armLabelDefs = [
      { label: 'SCUTUM–CENTAURUS', arm: 0, r: 54, col: '#9fd4ff', sc: 25.0 },
      { label: 'SAGITTARIUS ARM',  arm: 1, r: 74, col: '#9fd4ff', sc: 25.0 },
      { label: 'PERSEUS ARM',      arm: 2, r: 76, col: '#84d0ff', sc: 25.0 },
      { label: 'OUTER ARM',        arm: 3, r: 72, col: '#92b4e6', sc: 25.0 }
    ];
    this._mwArmTags = [];
    for (const al of armLabelDefs) {
      const ang = armPhis[al.arm] + logTwist(al.r);
      const sp = this._makeArmTag(al.label, al.col, al.sc);
      sp.position.set(Math.cos(ang) * al.r, 2.2, Math.sin(ang) * al.r);
      sp.material.opacity = 0.92;
      spiral.add(sp);
      this._mwArmTags.push({ tag: sp, sc: al.sc });
    }
    // Local Orion–Cygnus Spur label placed right on Sol's actual spiral filament (r = 55.5 u, ~16.5 u from Sol)
    const spurR = 55.5;
    const spurLblAng = solAng + Math.log(spurR / solR) * 3.15;
    const spurTag = this._makeArmTag('ORION SPUR', '#7de2ff', 22.5);
    spurTag.position.set(Math.cos(spurLblAng) * spurR, 1.4, Math.sin(spurLblAng) * spurR);
    spurTag.material.opacity = 0.94;
    spiral.add(spurTag);
    this._mwArmTags.push({ tag: spurTag, sc: 22.5 });

    // Real astronomical Deep-Sky Wonder coordinates at ~528 ly/unit relative to Sol [28, 0.8, 42]:
    //  - Sgr A* Core: [0, 0, 0] (~26,670 ly from Sol)
    //  - Orion Nebula M42: ~1,344 ly (closest deep-sky neighbor on outer Orion Spur [31.2, 0.78, 44.0], 3.77 u vs 12.29 u for M16/M1)
    //  - Pillars of Creation M16: ~6,500 ly (12.29 u) from Sol toward Sagittarius Arm / Core [18.5, 0.9, 34.2]
    //  - Crab Pulsar M1: ~6,500 ly (12.29 u) from Sol outward toward Perseus/Anticenter [35.8, 0.6, 51.5]
    const pins = [
      { id: 'sgra', pos: [0, 0, 0],          pref: 'top',   prio: 4, label: 'SGR A* · CORE',          col: '#ffae42', baseH: 4.6,  r: 2.55, tube: 0.13 },
      { id: 'sol',  pos: [28, 0.8, 42],      pref: 'left',  prio: 0, label: '☀ SOL SYSTEM (YOU)',     col: '#6ee7ff', baseH: 4.6,  r: 1.22, tube: 0.11 },
      { id: 'm42',  pos: [31.2, 0.78, 44.0], pref: 'right', prio: 1, label: 'ORION M42 · 1,344 ly',   col: '#f472b6', baseH: 4.25, r: 0.82, tube: 0.10 },
      { id: 'm16',  pos: [18.5, 0.9, 34.2],  pref: 'left',  prio: 2, label: 'PILLARS M16 · 6,500 ly', col: '#4ad69a', baseH: 4.25, r: 1.40, tube: 0.12 },
      { id: 'm1',   pos: [35.8, 0.6, 51.5],  pref: 'right', prio: 3, label: 'CRAB M1 · 6,500 ly',     col: '#60a5fa', baseH: 4.25, r: 1.40, tube: 0.12 }
    ];
    this._mwPins = [];
    for (const p of pins) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r, p.tube, 8, 28),
        new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.94 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.pos[0], p.pos[1], p.pos[2]);
      ring.renderOrder = 4;
      spiral.add(ring);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1.0, 6),
        new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false })
      );
      stem.renderOrder = 14;
      stem.frustumCulled = false;

      const tag = this._makeMilkyWayPinTag(p.label, p.col, p.baseH);
      tag.position.set(p.pos[0], p.pos[1] + 4.0, p.pos[2]);

      this.root.add(stem, tag);
      this._mwPins.push({
        id: p.id, pref: p.pref, prio: p.prio, r: p.r, tube: p.tube, baseH: p.baseH, sc: p.baseH / (128 / 832),
        ring, stem, tag,
        _ringW: new THREE.Vector3(),
        _w0: new THREE.Vector3(),
        _w1: new THREE.Vector3()
      });
    }
    this.anims.push((dt) => { spiral.rotation.y += dt * 0.026; });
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

  // --- VIEW 3: 10 Nearby Flyable Exoplanet Star Systems --------------------
  _buildExoplanetSystem(id) {
    const sys = EXOPLANET_SYSTEMS.find(e => e.id === id) || EXOPLANET_SYSTEMS[0];
    this._exoSys = sys;
    this._exoBodies = [];
    this._syncTrueSkyObserver(sys.id);
    const isBetel = sys.id === 'betelgeuse';
    const isProxima = sys.id === 'proxima';
    const isPulsar = !!sys.isPulsar;
    const starR = isProxima
      ? 2.1
      : (sys.starR || (isBetel ? 15.22 : clamp(2.8 + Math.log10(Math.max(0.1, sys.radiusSun) + 1) * 3.0, 2.2, 5.2) * 1.45));
    const starCol = isProxima ? 0xd83222 : sys.color;
    const starGlow = isProxima ? 0xe63c2a : (sys.glowCol || sys.color);
    // Animated boiling plasma GPU star shader (crimson M5.5Ve red dwarf for Proxima, violet-cyan neutron star for pulsars)
    const starMat = isPulsar
      ? new THREE.ShaderMaterial({
          uniforms: { uTime: GLOBAL_TIME, uCol: { value: new THREE.Color(starCol) }, uGlow: { value: new THREE.Color(sys.glowCol || 0x62e6ff) } },
          vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
          fragmentShader: `
            uniform float uTime; uniform vec3 uCol; uniform vec3 uGlow;
            varying vec3 vP; varying vec3 vN; varying vec3 vV;
            void main() {
              float crackle = 0.5 + 0.5 * sin(vP.x*11.0 + uTime*4.2) * cos(vP.y*9.0 - uTime*3.6) * sin(vP.z*11.0 + uTime*2.8);
              float pole = pow(max(0.0, abs(vP.y)), 2.4);
              float limb = pow(max(0.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0)), 1.6);
              vec3 core = mix(uCol * 1.12, vec3(0.96, 0.95, 1.0), 0.58 + crackle * 0.34);
              vec3 c = core + uGlow * (limb * 1.15 + pole * 0.65);
              gl_FragColor = vec4(c, 1.0);
            }`
        })
      : isProxima
        ? new THREE.ShaderMaterial({
            uniforms: { uTime: GLOBAL_TIME, uCol: { value: new THREE.Color(starCol) }, uGlow: { value: new THREE.Color(starGlow) } },
            vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
            fragmentShader: `
              uniform float uTime; uniform vec3 uCol; uniform vec3 uGlow;
              varying vec3 vP; varying vec3 vN; varying vec3 vV;
              float n3(vec3 p){ return sin(p.x*5.4+uTime*0.9)*cos(p.y*5.4-uTime*0.75)*sin(p.z*5.4+uTime*0.55); }
              void main() {
                float cells = 0.5 + 0.5 * (n3(vP*2.4)*0.6 + n3(vP*5.6)*0.4);
                float spots = smoothstep(0.18, 0.45, cells);
                float limb = pow(max(0.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0)), 1.9);
                vec3 deepCrimson = uCol * 0.52;
                vec3 c = mix(deepCrimson, uGlow * 1.16, spots) + uGlow * limb * 0.62;
                gl_FragColor = vec4(c, 1.0);
              }`
          })
        : new THREE.ShaderMaterial({
            uniforms: { uTime: GLOBAL_TIME, uCol: { value: new THREE.Color(starCol) }, uGlow: { value: new THREE.Color(starGlow) } },
            vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
            fragmentShader: `
              uniform float uTime; uniform vec3 uCol; uniform vec3 uGlow;
              varying vec3 vP; varying vec3 vN; varying vec3 vV;
              float n3(vec3 p){ return sin(p.x*5.0+uTime)*cos(p.y*5.0-uTime*0.8)*sin(p.z*5.0+uTime*0.6); }
              void main() {
                float cells = 0.5 + 0.5 * (n3(vP*2.2)*0.6 + n3(vP*5.1)*0.4);
                float limb = pow(max(0.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0)), 1.8);
                vec3 c = mix(uCol * 0.84, uGlow * 1.48, cells) + uGlow * limb * 0.82;
                gl_FragColor = vec4(c, 1.0);
              }`
          });
    const star = new THREE.Mesh(new THREE.SphereGeometry(starR, 40, 28), starMat);
    if (isPulsar) {
      // Soft center-bright Gaussian neutron-star halos (zero hollow corona ring)
      const haloOuter = this._makeCloudSprite(starR * 6.4, 0x8b5cf6, 0.38);
      const haloMid = this._makeCloudSprite(starR * 4.1, 0x62e6ff, 0.52);
      const haloHot = this._makeCloudSprite(starR * 2.25, 0xf6f3ff, 0.82);
      this.root.add(star, haloOuter, haloMid, haloHot);

      // Twin spinning outward-flaring additive Fresnel synchrotron pulsar beams (open-ended cylinder frustum)
      const pulsarSpin = new THREE.Group();
      const magTilt = new THREE.Group();
      magTilt.rotation.z = 0.64; // tilted magnetic dipole axis (~37 deg)
      const beamLen = 50;
      const poleOff = starR * 0.46;
      const beamGeo = new THREE.CylinderGeometry(5.2, 0.24, beamLen, 24, 1, true);
      const beamMat = this._makePulsarBeamMat(0x7c3aed, 0x38e8ff, 0xf8f4ff, 18.0);
      const b1 = new THREE.Mesh(beamGeo, beamMat);
      b1.position.y = beamLen * 0.5 + poleOff;
      const b2 = new THREE.Mesh(beamGeo, beamMat);
      b2.rotation.x = Math.PI;
      b2.position.y = -(beamLen * 0.5 + poleOff);
      // Glowing magnetic pole hotspots + delicate equatorial synchrotron plasma ring
      const cap1 = this._makeCloudSprite(starR * 1.95, 0x99f6ff, 0.72);
      cap1.position.y = starR * 0.92;
      const cap2 = this._makeCloudSprite(starR * 1.95, 0x99f6ff, 0.72);
      cap2.position.y = -starR * 0.92;
      const magRing = new THREE.Mesh(
        new THREE.TorusGeometry(starR * 1.75, 0.18, 12, 56),
        new THREE.MeshBasicMaterial({ color: 0x9b8cff, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      magRing.rotation.x = Math.PI / 2;
      magTilt.add(b1, b2, cap1, cap2, magRing);
      pulsarSpin.add(magTilt);
      this.root.add(pulsarSpin);
      this.anims.push((dt) => {
        pulsarSpin.rotation.y += dt * (this.flyMode ? 4.2 : 5.6);
        if (this._pulsarAudio) {
          this._pulsarT += dt;
          if (this._pulsarT >= 0.15) { this._pulsarT = 0; audio?.tone(260, { type: 'square', dur: 0.022, vol: 0.045 }); }
        }
      });
    } else {
      this.root.add(star, makeCoronaSprite(starR * (isProxima ? 4.1 : 4.7), isProxima ? 0xc8261a : starGlow, isProxima ? 0.66 : 0.84));
    }
    this._exoStar = {
      mesh: star, r: starR, name: sys.name,
      fact: sys.facts?.[0] || sys.summary
    };

    // Shimmering translucent outer debris / icy halo belt (Tau Ceti, HR 8799)
    if (sys.debrisBelt) {
      const beltSeed = sys.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17);
      const beltGrp = this._buildDebrisBelt(sys.debrisBelt, beltSeed);
      this.root.add(beltGrp);
      this.anims.push((dt) => {
        beltGrp.rotation.y += dt * (this.flyMode ? 0.032 : 0.058);
      });
    }

    // Betelgeuse: equatorial cutaway plane (y = 0) comparing Earth (1 AU), Mars (1.5 AU) & Jupiter (5.2 AU)
    if (isBetel && this.compareSun) {
      const cutDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.45, starR * 0.99, 72),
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
        new THREE.SphereGeometry(0.45, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfff6c4, depthTest: false, depthWrite: false })
      );
      sunDot.renderOrder = 5;
      this.root.add(sunDot);

      const orbDefs = [
        { rad: 7.2,  lbl: 'EARTH ORBIT (1 AU)',    col: '#38bdf8', ang: 0.0,  ly: 2.4, sc: 13.5, inner: true },
        { rad: 11.0, lbl: 'MARS ORBIT (1.5 AU)',   col: '#f97316', ang: 2.2,  ly: 4.8, sc: 13.5, inner: true },
        { rad: 36.0, lbl: 'JUPITER ORBIT (5.2 AU)', col: '#ffd166', ang: -0.7, ly: 2.8, sc: 15.8, inner: false }
      ];
      for (const od of orbDefs) {
        const ringMat = od.inner
          ? new THREE.ShaderMaterial({
              transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
              uniforms: { uCol: { value: new THREE.Color(od.col) }, uDash: { value: od.rad * 3.0 } },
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
        const rg = new THREE.Mesh(new THREE.TorusGeometry(od.rad, od.inner ? 0.20 : 0.19, 8, 96), ringMat);
        rg.rotation.x = Math.PI / 2;
        rg.position.y = 0;
        if (od.inner) rg.renderOrder = 4;

        const lx = Math.cos(od.ang) * od.rad;
        const lz = Math.sin(od.ang) * od.rad;
        // Subtle vertical tick connecting staggered label cleanly down to its equatorial orbit ring
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, Math.max(0.4, od.ly - 0.9), 6),
          new THREE.MeshBasicMaterial({ color: od.col, transparent: true, opacity: 0.72, depthTest: !od.inner, depthWrite: false })
        );
        stem.position.set(lx, (od.ly - 0.9) * 0.5, lz);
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
      const hzPad = Math.max(2.6, Math.max(...habs.map(p => p.r)) * 1.45);
      const rIn = Math.min(...habs.map(p => p.dist)) - hzPad;
      const rOut = Math.max(...habs.map(p => p.dist)) + hzPad;
      const hz = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(starR + 1.2, rIn), rOut, 72),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      hz.rotation.x = -Math.PI / 2;
      this.root.add(hz);
    }

    const orbs = [];
    (sys.planets || []).forEach((p, idx) => {
      const track = new THREE.Mesh(
        new THREE.TorusGeometry(p.dist, 0.085, 6, 96),
        new THREE.MeshBasicMaterial({ color: p.habitable ? 0x4ad69a : p.hot ? 0xfb923c : 0x7fb4dc, transparent: true, opacity: p.habitable ? 0.62 : 0.34 })
      );
      track.rotation.x = Math.PI / 2;
      this.root.add(track);
      // Brighter ambient/emissive bounce + rim glow so night hemispheres stay colorful during close flybys
      const baseCol = new THREE.Color(p.color);
      const emCol = p.isHycean
        ? baseCol.clone().multiplyScalar(0.46).add(new THREE.Color(0x062458))
        : p.isYoungGiant
          ? baseCol.clone().multiplyScalar(0.44).add(new THREE.Color(p.hot ? 0x421806 : 0x1a142c))
          : p.hot
            ? baseCol.clone().multiplyScalar(0.38).add(new THREE.Color(0x3a1404))
            : p.habitable
              ? baseCol.clone().multiplyScalar(0.30).add(new THREE.Color(0x0a2e28))
              : baseCol.clone().multiplyScalar(0.24).add(new THREE.Color(0x0e1828));
      const mat = p.isWhiteDwarf
        ? new THREE.MeshBasicMaterial({ color: 0xf0f8ff })
        : sciFiMat(p.color, {
            roughness: p.isHycean ? 0.28 : 0.52, metalness: p.isHycean ? 0.22 : 0.1,
            emissive: emCol.getHex(),
            rimColor: p.accent || (p.habitable ? 0x67e8f9 : p.hot ? 0xffa654 : 0x93c5fd),
            rimStrength: p.isHycean ? 0.68 : p.habitable ? 0.52 : p.isYoungGiant ? 0.48 : 0.36
          });
      const pm = new THREE.Mesh(new THREE.SphereGeometry(p.r, 28, 20), mat);
      if (p.isWhiteDwarf) {
        pm.add(makeCoronaSprite(p.r * 5.4, 0x99d8ff, 0.9));
      } else if (p.isHycean) {
        // Vivid deep-sapphire global ocean-haze double atmosphere halo for K2-18 b
        pm.add(
          this._makeCloudSprite(p.r * 2.85, 0x2563eb, 0.34),
          this._makeCloudSprite(p.r * 3.95, 0x38bdf8, 0.22)
        );
      } else if (p.isYoungGiant) {
        // Warm residual birth-heat infrared glow for directly-imaged HR 8799 super-Jupiters
        pm.add(this._makeCloudSprite(p.r * 3.25, p.accent || 0xffa258, p.hot ? 0.28 : 0.20));
      } else if (p.habitable || p.hot || isPulsar) {
        // Subtle glowing atmospheric limb / pulsar-aurora halo
        const halo = this._makeCloudSprite(p.r * 3.1, p.accent || (p.habitable ? 0x5eead4 : 0xff9a4a), p.habitable ? 0.24 : isPulsar ? 0.20 : 0.18);
        pm.add(halo);
      }
      const tag = this._makeTagSprite(p.name.replace(/ \(.*\)/, '') + (p.habitable ? ' ★HZ' : ''), p.habitable ? '#4ad69a' : '#cde8ff', 4.6);
      tag.position.y = p.r + (isProxima && p.habitable ? 1.85 : 1.55);
      tag.userData.baseY = tag.position.y;
      tag.frustumCulled = false;
      pm.add(tag);
      this._scaledTags.push(tag);
      this.root.add(pm);
      // Place Proxima b cleanly on the left/front flank (~0.65 rad off sightline) away from Proxima Centauri
      const ang = (isProxima && p.habitable)
        ? 1.74
        : (isProxima && idx === 0)
          ? -0.25
          : idx * 1.15;
      pm.position.set(Math.cos(ang) * p.dist, 0, Math.sin(ang) * p.dist);
      const bodyObj = { id: `${sys.id}:${p.name}`, p, pm, dist: p.dist, speed: p.speed, ang, r: p.r, name: p.name, fact: p.fact || p.desc };
      orbs.push(bodyObj);
      this._exoBodies.push(bodyObj);
    });

    // Iconic Alpha Centauri Triple-Star Binary Pair (Alpha Cen A golden G2V + Alpha Cen B warm orange K1V!)
    if (sys.id === 'proxima') {
      const makeCompanionStarMat = (colHex, glowHex) => new THREE.ShaderMaterial({
        uniforms: { uTime: GLOBAL_TIME, uCol: { value: new THREE.Color(colHex) }, uGlow: { value: new THREE.Color(glowHex) } },
        vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uCol; uniform vec3 uGlow;
          varying vec3 vP; varying vec3 vN; varying vec3 vV;
          float n3(vec3 p){ return sin(p.x*5.2+uTime*1.1)*cos(p.y*5.2-uTime*0.85)*sin(p.z*5.2+uTime*0.65); }
          void main() {
            float cells = 0.5 + 0.5 * (n3(vP*2.3)*0.6 + n3(vP*5.4)*0.4);
            float limb = pow(max(0.0, 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0)), 1.7);
            vec3 c = mix(uCol * 0.88, uGlow * 1.48, cells) + uGlow * limb * 0.85;
            gl_FragColor = vec4(c, 1.0);
          }`
      });

      const abBaryR = 58.0;
      const abBaryY = 4.8;
      let abSystemAng = -0.72;
      let abBinaryAng = 0.45;
      const abSemiA = 5.4;
      const abSemiB = 6.6;

      // Subtle mutual binary orbit track hovering around Alpha Cen A & B barycenter
      const abTrack = new THREE.Mesh(
        new THREE.TorusGeometry(abSemiA + abSemiB, 0.09, 8, 72),
        new THREE.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      abTrack.rotation.set(Math.PI / 2 - 0.22, 0, 0.16);
      this.root.add(abTrack);

      // Alpha Centauri A — luminous golden G2V sun (1.22x our Sun's radius)
      const rA = 4.4;
      const starA = new THREE.Mesh(new THREE.SphereGeometry(rA, 32, 24), makeCompanionStarMat(0xffe69c, 0xffcc5c));
      starA.add(makeCoronaSprite(rA * 5.2, 0xffda78, 0.88));
      const tagA = this._makeTagSprite('α CEN A · G2V', '#ffe494', 5.2);
      tagA.position.y = -(rA + 2.4);
      tagA.userData.baseY = tagA.position.y;
      tagA.userData.isCompanion = true;
      tagA.frustumCulled = false;
      starA.add(tagA);
      this._scaledTags.push(tagA);
      this.root.add(starA);

      // Alpha Centauri B — warm orange K1V companion (0.86x our Sun's radius)
      const rB = 3.35;
      const starB = new THREE.Mesh(new THREE.SphereGeometry(rB, 32, 24), makeCompanionStarMat(0xff9e48, 0xff7b32));
      starB.add(makeCoronaSprite(rB * 5.0, 0xff9a48, 0.84));
      const tagB = this._makeTagSprite('α CEN B · K1V', '#ffb36b', 5.0);
      tagB.position.y = -(rB + 2.2);
      tagB.userData.baseY = tagB.position.y;
      tagB.userData.isCompanion = true;
      tagB.frustumCulled = false;
      starB.add(tagB);
      this._scaledTags.push(tagB);
      this.root.add(starB);

      const syncBinaryAB = () => {
        const bx = Math.cos(abSystemAng) * abBaryR;
        const bz = Math.sin(abSystemAng) * abBaryR;
        abTrack.position.set(bx, abBaryY, bz);
        const ca = Math.cos(abBinaryAng), sa = Math.sin(abBinaryAng);
        starA.position.set(bx + ca * abSemiA, abBaryY + sa * 1.4, bz + sa * abSemiA);
        starB.position.set(bx - ca * abSemiB, abBaryY - sa * 1.7, bz - sa * abSemiB);
      };
      syncBinaryAB();

      this._exoBodies.push(
        {
          id: 'proxima:Alpha Centauri A',
          p: { name: 'Alpha Centauri A', r: rA, dist: abBaryR, isStarCompanion: true, companionBadge: '★ GOLDEN G2V SUN', hot: true },
          pm: starA, dist: abBaryR, speed: 0.04, ang: abSystemAng, r: rA,
          name: 'Alpha Centauri A',
          fact: 'Alpha Centauri A is a bright golden G2V star slightly larger and warmer than our Sun, locked in a graceful 80-year binary dance with Alpha Centauri B!'
        },
        {
          id: 'proxima:Alpha Centauri B',
          p: { name: 'Alpha Centauri B', r: rB, dist: abBaryR, isStarCompanion: true, companionBadge: '★ ORANGE K1V STAR', hot: true },
          pm: starB, dist: abBaryR, speed: 0.04, ang: abSystemAng, r: rB,
          name: 'Alpha Centauri B',
          fact: 'Alpha Centauri B is a warm orange K1V companion star orbiting Alpha Centauri A every 79.9 years — shining like a brilliant twin jewel in Proxima b’s sky!'
        }
      );

      this.anims.push((dt) => {
        const rate = this.flyMode ? 0.32 : 0.52;
        abBinaryAng += dt * rate;
        abSystemAng += dt * (this.flyMode ? 0.012 : 0.025);
        starA.rotation.y += dt * 0.16;
        starB.rotation.y += dt * 0.22;
        syncBinaryAB();
      });
    }

    this.anims.push((dt) => {
      star.rotation.y += dt * (isPulsar ? 1.8 : 0.14);
      const orbRate = this.flyMode ? 0.22 : 0.42; // gentler orbital motion while piloting ship so approaches feel intuitive
      for (const o of orbs) {
        o.ang += o.speed * dt * orbRate;
        o.pm.position.set(Math.cos(o.ang) * o.dist, 0, Math.sin(o.ang) * o.dist);
        o.pm.rotation.y += dt * 0.5;
      }
    });
  }

  _makePulsarBeamMat(outerHex = 0x47bdff, midHex = 0x7dd3fc, coreHex = 0xebfaff, pulseSpeed = 14.0) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {
        uTime: GLOBAL_TIME,
        uOuter: { value: new THREE.Color(outerHex) },
        uMid: { value: new THREE.Color(midHex) },
        uCore: { value: new THREE.Color(coreHex) },
        uSpeed: { value: pulseSpeed }
      },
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
        uniform float uTime; uniform vec3 uOuter; uniform vec3 uMid; uniform vec3 uCore; uniform float uSpeed;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float axial = smoothstep(0.0, 0.08, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 1.88);
          float ndv = max(0.0, abs(dot(normalize(vN), normalize(vV))));
          float outer = pow(max(0.0, ndv), 1.85) * 0.44;
          float spine = pow(max(0.0, ndv), 5.2) * 0.74;
          float pulse = 0.80 + 0.20 * sin(vUv.y * 16.0 - uTime * uSpeed);
          float alpha = clamp((outer + spine) * axial * pulse, 0.0, 0.88);
          if (alpha < 0.005) discard;
          vec3 base = mix(uOuter, uMid, clamp(ndv * 0.82 + (1.0 - vUv.y) * 0.34, 0.0, 1.0));
          vec3 col = mix(base, uCore, clamp(spine * 1.4 + (1.0 - vUv.y) * 0.45, 0.0, 1.0));
          gl_FragColor = vec4(col * alpha, alpha);
        }`
    });
  }

  _buildDebrisBelt(cfg, seed) {
    const grp = new THREE.Group();
    const rng = makeRng(seed);
    const { rIn, rOut, count = 1400, colorA = 0xdcb882, colorB = 0x9ab4cc, thick = 1.2, opacity = 0.56 } = cfg;
    const span = Math.max(0.5, rOut - rIn);

    // Subtle radial-feathered translucent equatorial dust band (zero hard ring edges)
    const bandMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: GLOBAL_TIME,
        uColA: { value: new THREE.Color(colorA) },
        uColB: { value: new THREE.Color(colorB) },
        uRIn: { value: rIn },
        uROut: { value: rOut }
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uRIn; uniform float uROut;
        varying vec3 vPos;
        void main() {
          float r = length(vPos.xy);
          float u = clamp((r - uRIn) / max(0.001, uROut - uRIn), 0.0, 1.0);
          float edge = smoothstep(0.0, 0.24, u) * smoothstep(1.0, 0.72, u);
          float ang = atan(vPos.y, vPos.x);
          float streak = 0.76 + 0.24 * sin(u * 22.0 + ang * 3.0 - uTime * 0.45);
          vec3 col = mix(uColA, uColB, u);
          float a = edge * streak * 0.11;
          if (a < 0.003) discard;
          gl_FragColor = vec4(col * a, a);
        }`
    });
    const band = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 96, 1), bandMat);
    band.rotation.x = -Math.PI / 2;
    grp.add(band);

    // Shimmering orbiting rock/ice dust motes
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const phase = new Float32Array(count);
    const ca = new THREE.Color(colorA), cb = new THREE.Color(colorB), glint = new THREE.Color(0xf6fbff), tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = clamp(0.5 * (rng() + rng()) + (rng() - 0.5) * 0.24, 0, 1);
      const r = rIn + u * span;
      const a = rng() * Math.PI * 2;
      const edgeFade = Math.sin(u * Math.PI);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rng() + rng() - 1) * thick * (0.45 + 0.55 * edgeFade);
      pos[i * 3 + 2] = Math.sin(a) * r;
      const isGlint = rng() < 0.14;
      tmp.copy(ca).lerp(cb, clamp(u + (rng() - 0.5) * 0.35, 0, 1));
      if (isGlint) tmp.lerp(glint, 0.65);
      const br = isGlint ? (0.85 + rng() * 0.35) : (0.42 + rng() * 0.52);
      col[i * 3] = tmp.r * br; col[i * 3 + 1] = tmp.g * br; col[i * 3 + 2] = tmp.b * br;
      sz[i] = isGlint ? (1.15 + rng() * 1.15) : (0.55 + Math.pow(rng(), 2.0) * 1.15);
      phase[i] = rng() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: GLOBAL_TIME,
        uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uOp: { value: opacity }
      },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aPhase;
        uniform float uTime; uniform float uDpr;
        varying vec3 vC; varying float vTw;
        void main() {
          vC = color;
          vTw = 0.72 + 0.28 * sin(uTime * 1.9 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uDpr * (105.0 / max(8.0, -mv.z)), 1.2, 8.5);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOp; varying vec3 vC; varying float vTw;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = exp(-r * r * 24.0) * uOp * vTw;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * a, clamp(a, 0.0, 1.0));
        }`
    });
    grp.add(new THREE.Points(geo, mat));
    return grp;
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
    if (w.kind === 'planetary-nebula') {
      // Ring Nebula M57: luminous nested turquoise inner oval + emerald mid-shell + fiery coral-amber outer torus
      // layered with soft center-bright Gaussian nebula puffs around a tiny blazing pinpoint white dwarf star!
      const tiltGrp = new THREE.Group();
      tiltGrp.rotation.set(0.28, -0.18, 0.14);
      const nebGrp = new THREE.Group();
      nebGrp.scale.set(1.16, 0.90, 1.0);
      tiltGrp.add(nebGrp);

      // Tiny blazing pinpoint central white dwarf (>120,000 K, Earth-sized)
      const wd = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xf8fcff })
      );
      const wdPin = this._makeCloudSprite(1.35, 0xffffff, 0.96);
      const wdAura = this._makeCloudSprite(2.95, 0x8ef7ff, 0.46);
      nebGrp.add(wd, wdPin, wdAura);

      // Helper: deterministic position-keyed displacement so torus UV seams stay 100% welded
      const displaceWelded = (geo, seed, amp, zAmp) => {
        const pa = geo.attributes.position;
        for (let vi = 0; vi < pa.count; vi++) {
          const vx = pa.getX(vi), vy = pa.getY(vi), vz = pa.getZ(vi);
          const w1 = Math.sin(vx * 0.68 + seed) * Math.cos(vy * 0.74 - seed * 0.6) * Math.sin(vz * 0.92 + seed * 1.2);
          const w2 = Math.sin((vx - vy) * 1.38 + vz * 1.15 + seed * 0.85);
          const sc = 1.0 + amp * w1 + amp * 0.48 * w2;
          pa.setXYZ(vi, vx * sc, vy * sc, vz * (1.0 + zAmp * w1));
        }
        geo.computeVertexNormals();
        return geo;
      };

      const makeVolShellMat = (colAHex, colBHex, opacity, rStart, rSpan, seed, softExp, cavity = false) =>
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: {
            uTime: GLOBAL_TIME,
            uColA: { value: new THREE.Color(colAHex) },
            uColB: { value: new THREE.Color(colBHex) },
            uOp: { value: opacity },
            uRStart: { value: rStart },
            uRSpan: { value: rSpan },
            uSeed: { value: seed },
            uExp: { value: softExp }
          },
          vertexShader: `
            varying vec3 vPos; varying vec3 vN; varying vec3 vV;
            void main() {
              vPos = position;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vN = normalize(mat3(modelMatrix) * normal);
              vV = normalize(cameraPosition - wp.xyz);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `
            uniform float uTime; uniform vec3 uColA; uniform vec3 uColB;
            uniform float uOp; uniform float uRStart; uniform float uRSpan; uniform float uSeed; uniform float uExp;
            varying vec3 vPos; varying vec3 vN; varying vec3 vV;
            float wave(vec3 p) {
              return sin(p.x * 1.12 + uSeed) * cos(p.y * 1.22 - uSeed * 0.7) * sin(p.z * 1.06 + uTime * 0.16);
            }
            void main() {
              float ndv = max(0.0, abs(dot(normalize(vN), normalize(vV))));
              float soft = ${cavity
                ? 'pow(max(0.0, smoothstep(0.0, 0.72, ndv)), 1.65) * (0.58 + 0.42 * (1.0 - ndv * 0.45))'
                : 'pow(max(0.0, ndv), uExp)'};
              float f1 = 0.5 + 0.5 * wave(vPos * 0.70);
              float f2 = 0.5 + 0.5 * wave(vPos * 1.55 + vec3(2.1, -1.6, 2.9));
              float fil = 0.56 + 0.44 * (f1 * 0.65 + f2 * 0.35);
              float r = length(vPos.xy);
              float grad = clamp((r - uRStart) / max(0.001, uRSpan) + (f1 - 0.5) * 0.34, 0.0, 1.0);
              vec3 col = mix(uColA, uColB, grad);
              float a = clamp(soft * fil * uOp, 0.0, 0.72);
              if (a < 0.004) discard;
              gl_FragColor = vec4(col * a, a);
            }`
        });

      // 1. Luminous turquoise inner oval ionized cavity (elongated barrel along Z)
      const innerGeo = displaceWelded(new THREE.SphereGeometry(4.4, 36, 24), 1.3, 0.05, 0.06);
      const innerMesh = new THREE.Mesh(innerGeo, makeVolShellMat(0x14c9e2, 0x62f8ff, 0.21, 0.5, 4.2, 1.3, 1.4, true));
      innerMesh.scale.set(1.0, 1.0, 1.32);
      nebGrp.add(innerMesh);

      // 2. Emerald mid-shell glowing ring
      const midGeo = displaceWelded(new THREE.TorusGeometry(5.85, 2.05, 28, 72), 4.7, 0.06, 0.08);
      const midMesh = new THREE.Mesh(midGeo, makeVolShellMat(0x20e6cf, 0x10d47e, 0.27, 4.0, 3.8, 4.7, 1.55, false));
      midMesh.scale.set(1.0, 1.0, 1.24);
      nebGrp.add(midMesh);

      // 3. Fiery coral-amber outer torus ring
      const outGeo = displaceWelded(new THREE.TorusGeometry(8.1, 2.28, 28, 80), 8.2, 0.07, 0.09);
      const outMesh = new THREE.Mesh(outGeo, makeVolShellMat(0xffba49, 0xff5236, 0.31, 6.2, 4.2, 8.2, 1.65, false));
      outMesh.scale.set(1.0, 1.0, 1.16);
      nebGrp.add(outMesh);

      // Layered soft center-bright Gaussian nebula puffs (turq -> emerald -> fiery coral-amber -> outer rose wisps)
      const puffRings = [
        { n: 10, rMin: 1.9, rMax: 3.9, zSpan: 2.2, szMin: 4.0, szMax: 6.2, opMin: 0.06, opMax: 0.10, cols: [0x1ed8ec, 0x5ef8ff] },
        { n: 16, rMin: 4.9, rMax: 6.8, zSpan: 2.6, szMin: 4.4, szMax: 7.0, opMin: 0.065, opMax: 0.11, cols: [0x14d88a, 0x2ae8c6, 0x52e57c] },
        { n: 24, rMin: 7.1, rMax: 9.4, zSpan: 2.5, szMin: 4.8, szMax: 7.8, opMin: 0.065, opMax: 0.115, cols: [0xffb347, 0xff6b3d, 0xff4e42] },
        { n: 10, rMin: 9.4, rMax: 11.4, zSpan: 2.8, szMin: 5.2, szMax: 8.6, opMin: 0.04, opMax: 0.075, cols: [0xe83b5c, 0xff7b54] }
      ];
      for (const pr of puffRings) {
        for (let i = 0; i < pr.n; i++) {
          const a = (i / pr.n) * Math.PI * 2 + (rng() - 0.5) * 0.35;
          const r = lerp(pr.rMin, pr.rMax, rng());
          const colHex = pr.cols[Math.floor(rng() * pr.cols.length)];
          const sp = this._makeCloudSprite(lerp(pr.szMin, pr.szMax, rng()), colHex, lerp(pr.opMin, pr.opMax, rng()), rng() * Math.PI * 2);
          sp.position.set(Math.cos(a) * r, Math.sin(a) * r, (rng() - 0.5) * pr.zSpan);
          nebGrp.add(sp);
        }
      }

      // 3,200 sparkling ionized filament & polar knot dust particles
      const pn = 3200;
      const pPos = new Float32Array(pn * 3), pCol = new Float32Array(pn * 3);
      const cTurq = new THREE.Color(0x28ebff), cEmer = new THREE.Color(0x16e088);
      const cAmb = new THREE.Color(0xffbe55), cCor = new THREE.Color(0xff5238), cRose = new THREE.Color(0xf04878);
      const tmp = new THREE.Color();
      for (let i = 0; i < pn; i++) {
        const pick = rng();
        const a = rng() * Math.PI * 2;
        const tubeA = rng() * Math.PI * 2;
        let x, y, z;
        if (pick < 0.22) {
          // Turquoise inner cavity + delicate barrel polar plumes along +/-Z
          const r = 0.9 + Math.pow(rng(), 0.72) * 3.8;
          x = Math.cos(a) * r; y = Math.sin(a) * r;
          z = (rng() + rng() - 1) * (pick < 0.07 ? 6.2 : 3.2);
          tmp.copy(cTurq).lerp(cEmer, rng() * 0.32);
        } else if (pick < 0.55) {
          // Emerald mid-shell filaments
          const tr = (0.35 + rng() * 0.65) * 2.15;
          const R = 5.85 + Math.cos(tubeA) * tr;
          x = Math.cos(a) * R; y = Math.sin(a) * R;
          z = Math.sin(tubeA) * tr * 1.28;
          tmp.copy(cTurq).lerp(cEmer, 0.4 + rng() * 0.6);
        } else if (pick < 0.92) {
          // Fiery coral-amber outer torus knots
          const tr = (0.28 + rng() * 0.72) * 2.45;
          const knot = 1 + 0.08 * Math.sin(a * 11.0 + tubeA * 3.0);
          const R = (8.1 + Math.cos(tubeA) * tr) * knot;
          x = Math.cos(a) * R; y = Math.sin(a) * R;
          z = Math.sin(tubeA) * tr * 1.18;
          tmp.copy(cAmb).lerp(cCor, clamp((R - 6.6) / 3.8 + (rng() - 0.5) * 0.3, 0, 1));
        } else {
          // Faint lacy outer halo petals
          const R = 9.8 + Math.pow(rng(), 0.85) * 4.2;
          x = Math.cos(a) * R; y = Math.sin(a) * R;
          z = (rng() - 0.5) * 3.4;
          tmp.copy(cCor).lerp(cRose, 0.35 + rng() * 0.65).multiplyScalar(0.68);
        }
        const br = 0.55 + Math.pow(rng(), 2.0) * 0.65;
        pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
        pCol[i * 3] = tmp.r * br; pCol[i * 3 + 1] = tmp.g * br; pCol[i * 3 + 2] = tmp.b * br;
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
      nebGrp.add(new THREE.Points(pg, this._softPointMat(1.08, 0.66)));

      this.root.add(tiltGrp);
      this.anims.push((dt) => {
        nebGrp.rotation.z += dt * 0.055;
        tiltGrp.rotation.y += dt * 0.032;
      });
      return;
    }

    if (w.kind === 'spiral-galaxy') {
      // Andromeda Galaxy (M31): sweeping tilted 9,000-star GPU two-arm grand-design spiral galaxy
      // + warm golden-cream bulge + soft Gaussian core glow + twin satellite dwarf galaxies M32 & M110!
      const m31Grp = new THREE.Group();
      m31Grp.rotation.set(0.46, 0.0, -0.28);
      const spinGrp = new THREE.Group();
      m31Grp.add(spinGrp);

      const count = 9000;
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const sz = new Float32Array(count);
      const cCore = new THREE.Color(0xfff6de), cGold = new THREE.Color(0xffcc7e), cWarm = new THREE.Color(0xe8a86a);
      const cBlue = new THREE.Color(0x6ebaff), cIce = new THREE.Color(0xdcf0ff), cHii = new THREE.Color(0xf276b8);
      const cOut = new THREE.Color(0x92add8), tmp = new THREE.Color();

      for (let i = 0; i < count; i++) {
        let x, y, z, s;
        if (i < 2100) {
          // Warm golden-cream elliptical central bulge
          const t = Math.pow(rng(), 1.88);
          const r = t * 7.8;
          const a = rng() * Math.PI * 2;
          const u = rng() * 2 - 1;
          const sr = Math.sqrt(Math.max(0, 1 - u * u)) * r;
          x = Math.cos(a) * sr * 1.24;
          z = Math.sin(a) * sr * 0.92;
          y = u * r * 0.40;
          tmp.copy(cCore).lerp(cGold, clamp(t * 1.15, 0, 1)).lerp(cWarm, Math.max(0, t - 0.55) * 1.4);
          const br = 0.62 + Math.pow(rng(), 2.0) * 0.65;
          tmp.multiplyScalar(br);
          s = 1.25 + Math.pow(rng(), 2.4) * 2.5;
        } else if (i < 8200) {
          // Two sweeping tightly-wound grand-design spiral arms + subtle dust-lane sharpness
          const arm = i % 2;
          const t = Math.pow(rng(), 0.78);
          const r = 3.2 + t * 23.6;
          const twist = Math.log(1 + r * 0.42) * 3.18;
          // Secondary tight parallel ridge offset gives classic grand-design Andromeda lanes
          const isSpur = rng() < 0.22;
          const baseA = arm * Math.PI + twist + (isSpur ? 0.36 : 0.0);
          const spread = (rng() + rng() - 1) * (0.20 + t * 0.34) * (isSpur ? 1.35 : 0.92);
          const ang = baseA + spread;
          x = Math.cos(ang) * r;
          z = Math.sin(ang) * r;
          y = (rng() + rng() - 1) * (0.95 * (1 - t * 0.55));
          const knotRoll = rng();
          if (knotRoll < 0.06 && t > 0.16) {
            tmp.copy(cHii).lerp(cIce, rng() * 0.25);
            s = 1.55 + rng() * 2.2;
          } else if (knotRoll < 0.22 && Math.abs(spread) < 0.18 && t > 0.12) {
            tmp.copy(cBlue).lerp(cIce, 0.35 + rng() * 0.65);
            s = 1.25 + Math.pow(rng(), 2.2) * 2.6;
          } else {
            tmp.copy(cGold).lerp(cBlue, clamp(t * 1.25, 0, 1)).lerp(cIce, rng() * 0.32).lerp(cOut, Math.max(0, t - 0.62) * 1.45);
            s = 0.8 + Math.pow(rng(), 3.0) * 2.4;
          }
          const br = 0.44 + Math.pow(rng(), 2.1) * 0.86;
          tmp.multiplyScalar(br);
        } else {
          // Faint diffuse outer galactic disk & globular-cluster halo
          const r = 10.5 + Math.pow(rng(), 0.75) * 19.2;
          const a = rng() * Math.PI * 2;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = (rng() + rng() - 1) * (1.8 + (r / 30) * 2.6);
          tmp.copy(rng() < 0.4 ? cWarm : cOut).lerp(cIce, rng() * 0.4).multiplyScalar(0.32 + rng() * 0.45);
          s = 0.75 + Math.pow(rng(), 2.8) * 1.7;
        }
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
        sz[i] = s;
      }

      const galGeo = new THREE.BufferGeometry();
      galGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      galGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      galGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
      const galMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
        vertexShader: `
          attribute vec3 color; attribute float aSize; uniform float uDpr; varying vec3 vC;
          void main() {
            vC = color;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * uDpr * (68.0 / max(10.0, -mv.z)), 1.2, 11.5);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vC;
          void main() {
            float r = length(gl_PointCoord - 0.5);
            float a = exp(-r * r * 28.0) + exp(-r * 6.8) * 0.24;
            if (a < 0.01) discard;
            gl_FragColor = vec4(vC * a, clamp(a, 0.0, 1.0));
          }`
      });
      spinGrp.add(new THREE.Points(galGeo, galMat));

      // Subtle soft center-bright Gaussian core glow (no hollow corona ring)
      const coreHot = this._makeCloudSprite(10.5, 0xfff6dc, 0.48);
      const coreBulge = this._makeCloudSprite(18.5, 0xffca7a, 0.24);
      coreBulge.scale.set(20.5, 13.5, 1);
      const coreVeil = this._makeCloudSprite(27.0, 0xd4c8b4, 0.08);
      coreVeil.scale.set(30.0, 19.0, 1);
      m31Grp.add(coreHot, coreBulge, coreVeil);

      // Soft translucent blue-white & faint rose Gaussian wisps tucked along the two spiral arms
      for (let i = 0; i < 16; i++) {
        const arm = i % 2;
        const u = (Math.floor(i / 2) + 0.5) / 8;
        const r = 6.2 + u * 18.2;
        const a = arm * Math.PI + Math.log(1 + r * 0.42) * 3.18;
        const wCol = i % 5 === 0 ? 0xf276b8 : i % 2 ? 0x70beff : 0xaed8ff;
        const wsp = this._makeCloudSprite(5.8 + rng() * 4.8, wCol, 0.042 + rng() * 0.028, rng() * Math.PI * 2);
        wsp.position.set(Math.cos(a) * r, (rng() - 0.5) * 0.45, Math.sin(a) * r);
        spinGrp.add(wsp);
      }

      // Twin glowing satellite dwarf elliptical galaxies: M32 (compact warm-gold) & M110 (larger pearly ivory)
      const buildDwarf = (label, starN, rx, ry, rz, cIn, cEdge, glowSz, glowOp, seedOff) => {
        const dg = new THREE.Group();
        const dr = makeRng(seedOff);
        const dp = new Float32Array(starN * 3), dc = new Float32Array(starN * 3);
        const ci = new THREE.Color(cIn), ce = new THREE.Color(cEdge), ct = new THREE.Color();
        for (let i = 0; i < starN; i++) {
          const rad = Math.pow(dr(), 1.9);
          const a = dr() * Math.PI * 2, u = dr() * 2 - 1;
          const sr = Math.sqrt(Math.max(0, 1 - u * u)) * rad;
          dp[i * 3] = Math.cos(a) * sr * rx;
          dp[i * 3 + 1] = u * rad * ry;
          dp[i * 3 + 2] = Math.sin(a) * sr * rz;
          ct.copy(ci).lerp(ce, rad).multiplyScalar(0.55 + dr() * 0.55);
          dc[i * 3] = ct.r; dc[i * 3 + 1] = ct.g; dc[i * 3 + 2] = ct.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
        dg.add(
          new THREE.Points(geo, this._softPointMat(0.88, 0.78)),
          this._makeCloudSprite(glowSz, cIn, glowOp),
          this._makeCloudSprite(glowSz * 1.75, cEdge, glowOp * 0.42)
        );
        const tag = this._makeTagSprite(label, '#ffe3a8', 4.6);
        tag.position.set(0, ry + 1.55, 0);
        tag.userData.baseY = tag.position.y;
        tag.frustumCulled = false;
        dg.add(tag);
        this._scaledTags.push(tag);
        return dg;
      };

      const m32Orbit = new THREE.Group();
      const m32 = buildDwarf('M32 · DWARF', 360, 2.3, 1.55, 1.9, 0xfff3d4, 0xffc67a, 4.4, 0.52, 32031);
      m32.position.set(10.2, 3.4, 8.8);
      m32Orbit.add(m32);

      const m110Orbit = new THREE.Group();
      const m110 = buildDwarf('M110 · DWARF', 480, 4.6, 2.1, 2.9, 0xf6f0e4, 0xb8cef0, 6.4, 0.36, 11031);
      m110.position.set(-17.8, -5.0, -11.4);
      m110.rotation.set(0.2, 0.55, -0.32);
      m110Orbit.add(m110);

      m31Grp.add(m32Orbit, m110Orbit);
      this.root.add(m31Grp);
      this.anims.push((dt) => {
        spinGrp.rotation.y += dt * 0.044;
        m32Orbit.rotation.y += dt * 0.018;
        m110Orbit.rotation.y += dt * 0.011;
      });
      return;
    }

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
      const beamMat = this._makePulsarBeamMat(0x47bdff, 0x7dd3fc, 0xebfaff, 14.0);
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

  _layoutMilkyWayPins(camera) {
    if (!this._mwPins || !this._mwPins.length || !camera) return;
    this.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const W = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
    const H = typeof window !== 'undefined' ? (window.innerHeight || 720) : 720;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((camera.fov || 50) * 0.5));
    const camFwd = this._tmpV2;
    camera.getWorldDirection(camFwd);
    const vNdc = this._tmpV1;
    const tmpDelta = this._tmpV3;

    // Keep spiral-arm labels a crisp 11–14 px tall across viewports & collect their pill boxes as obstacles
    const armBoxes = [];
    for (const a of (this._mwArmTags || [])) {
      a.tag.getWorldPosition(this._tmpTagPos);
      tmpDelta.subVectors(this._tmpTagPos, camera.position);
      const zEye = tmpDelta.dot(camFwd);
      if (zEye <= 1) continue;
      const aspect = a.tag.userData.aspect || 0.20;
      const distK = clamp(Math.pow(zEye / 148, 0.76), 0.60, 1.38);
      const effSc = a.sc * distK;
      a.tag.scale.set(effSc, effSc * aspect, 1);
      vNdc.copy(this._tmpTagPos).project(camera);
      if (vNdc.z < -1 || vNdc.z > 1) continue;
      const pxU = (H * 0.5) / Math.max(1, zEye * tanHalfFov);
      const pillFrac = a.tag.userData.pillFrac || 0.85;
      armBoxes.push({
        x: (vNdc.x * 0.5 + 0.5) * W,
        y: (-vNdc.y * 0.5 + 0.5) * H,
        w: clamp(effSc * pillFrac * pxU, 64, 240),
        h: clamp(effSc * aspect * 0.78 * pxU, 18, 48)
      });
    }

    const items = [];
    for (const p of this._mwPins) {
      p.ring.getWorldPosition(p._ringW);
      tmpDelta.subVectors(p._ringW, camera.position);
      const zEye = tmpDelta.dot(camFwd);
      vNdc.copy(p._ringW).project(camera);
      if (zEye <= 1 || vNdc.z < -1 || vNdc.z > 1) {
        p.tag.visible = false;
        p.stem.visible = false;
        continue;
      }
      p.tag.visible = true;
      const rx = (vNdc.x * 0.5 + 0.5) * W;
      const ry = (-vNdc.y * 0.5 + 0.5) * H;
      const pxU = (H * 0.5) / Math.max(1, zEye * tanHalfFov);
      const aspect = p.tag.userData.aspect || (128 / 832);
      const pillFrac = p.tag.userData.pillFrac || 0.88;
      const boxHFrac = p.tag.userData.boxHFrac || 0.8125;
      const distK = clamp(Math.pow(zEye / 148, 0.88), 0.60, 1.48);
      const vpK = H < 820 ? clamp(820 / Math.max(540, H), 1.0, 1.18) : 1.0;
      const effH = (p.baseH || 4.4) * distK * vpK;
      const effW = effH / aspect;
      p.tag.scale.set(effW, effH, 1);
      const ringPxR = clamp((p.r + (p.tube || 0.12)) * pxU + 3, 9, 44);
      const boxW = clamp(effW * pillFrac * pxU, 72, 260);
      const boxH = clamp(effH * boxHFrac * pxU, 20, 52);
      items.push({ p, rx, ry, ndcZ: vNdc.z, ringPxR, boxW, boxH, sx: rx, sy: ry });
    }
    if (!items.length) return;

    const circleHitsRect = (cx, cy, r, bx, by, bw, bh) => {
      const dx = Math.max(0, Math.abs(cx - bx) - bw * 0.5);
      const dy = Math.max(0, Math.abs(cy - by) - bh * 0.5);
      return dx * dx + dy * dy < r * r;
    };
    const rectsOverlap = (ax, ay, aw, ah, bx, by, bw, bh, padX = 10, padY = 8) =>
      Math.abs(ax - bx) < (aw + bw) * 0.5 + padX &&
      Math.abs(ay - by) < (ah + bh) * 0.5 + padY;

    const cardW = Math.min(486, W * 0.52);
    const cardTop = H - 122;
    const topSafe = 122;
    const ordered = items.slice().sort((a, b) => a.p.prio - b.p.prio);
    const placed = [];

    for (const it of ordered) {
      const hw = it.boxW * 0.5;
      const hh = it.boxH * 0.5;
      const rr = it.ringPxR;
      const gap = it.p.id === 'sol' ? 11 : 13;
      const minX = hw + 10;
      const maxX = Math.max(minX, W - hw - 10);
      const minY = Math.max(topSafe + hh, hh + 14);
      const maxY = Math.max(minY, H - hh - 14);

      const slots = {
        left:        [-(hw + rr + gap), -12],
        leftFlat:    [-(hw + rr + gap), 0],
        leftUp:      [-(hw + rr + gap), -(hh + 12)],
        leftDown:    [-(hw + rr + gap),  (hh + 12)],
        right:       [ (hw + rr + gap), 4],
        rightUp:     [ (hw + rr + gap), -(hh + 12)],
        rightDown:   [ (hw + rr + gap),  (hh + 14)],
        top:         [ 0, -(hh + rr + gap)],
        topLeft:     [-(hw * 0.68), -(hh + rr + gap)],
        topRight:    [ (hw * 0.68), -(hh + rr + gap)],
        bottom:      [ 0,  (hh + rr + gap)],
        bottomLeft:  [-(hw * 0.68),  (hh + rr + gap)],
        bottomRight: [ (hw * 0.68),  (hh + rr + gap)],
        farLeftUp:   [-(hw + rr + gap + 26), -(hh + 26)],
        farRightDown:[ (hw + rr + gap + 26),  (hh + 28)],
        farLeftDown: [-(hw + rr + gap + 26),  (hh + 28)],
        farRightUp:  [ (hw + rr + gap + 26), -(hh + 26)],
        farTop:      [ 0, -(hh + rr + gap + 28)],
        farBottom:   [ 0,  (hh + rr + gap + 28)],
        farTopLeft:  [-(hw * 0.9), -(hh + rr + gap + 28)],
        farTopRight: [ (hw * 0.9), -(hh + rr + gap + 28)],
        farBotLeft:  [-(hw * 0.9),  (hh + rr + gap + 28)],
        farBotRight: [ (hw * 0.9),  (hh + rr + gap + 28)],
        wideLeft:    [-(hw + rr + gap + 48), 0],
        wideRight:   [ (hw + rr + gap + 48), 0],
        wideLeftUp:  [-(hw + rr + gap + 52), -(hh + 34)],
        wideLeftDn:  [-(hw + rr + gap + 52),  (hh + 34)],
        wideRightUp: [ (hw + rr + gap + 52), -(hh + 34)],
        wideRightDn: [ (hw + rr + gap + 52),  (hh + 34)],
        wideTop:     [ 0, -(hh + rr + gap + 56)],
        wideBottom:  [ 0,  (hh + rr + gap + 56)]
      };
      const orderKeys = it.p.pref === 'left'
        ? ['left', 'leftFlat', 'leftUp', 'leftDown', 'topLeft', 'bottomLeft', 'top', 'bottom', 'right', 'rightUp', 'rightDown', 'topRight', 'bottomRight', 'farLeftUp', 'farLeftDown', 'farTopLeft', 'farBotLeft', 'farRightUp', 'farRightDown', 'farTop', 'farBottom', 'farTopRight', 'farBotRight', 'wideLeft', 'wideLeftUp', 'wideLeftDn', 'wideRight', 'wideRightUp', 'wideRightDn', 'wideTop', 'wideBottom']
        : it.p.pref === 'right'
          ? ['right', 'rightDown', 'rightUp', 'bottomRight', 'topRight', 'bottom', 'top', 'left', 'leftDown', 'leftUp', 'bottomLeft', 'topLeft', 'farRightDown', 'farRightUp', 'farBotRight', 'farTopRight', 'farLeftDown', 'farLeftUp', 'farBottom', 'farTop', 'farBotLeft', 'farTopLeft', 'wideRight', 'wideRightDn', 'wideRightUp', 'wideLeft', 'wideLeftDn', 'wideLeftUp', 'wideBottom', 'wideTop']
          : ['top', 'topLeft', 'topRight', 'leftUp', 'rightUp', 'left', 'right', 'bottom', 'bottomLeft', 'bottomRight', 'leftDown', 'rightDown', 'farTop', 'farTopLeft', 'farTopRight', 'farLeftUp', 'farRightUp', 'farBottom', 'farBotLeft', 'farBotRight', 'farLeftDown', 'farRightDown', 'wideTop', 'wideBottom', 'wideLeft', 'wideRight', 'wideLeftUp', 'wideRightUp', 'wideLeftDn', 'wideRightDn'];

      let bestX = clamp(it.rx + slots[orderKeys[0]][0], minX, maxX);
      let bestY = clamp(it.ry + slots[orderKeys[0]][1], minY, maxY);
      let bestScore = Infinity;

      for (let ci = 0; ci < orderKeys.length; ci++) {
        const [ox, oy] = slots[orderKeys[ci]];
        const sx = clamp(it.rx + ox, minX, maxX);
        const sy = clamp(it.ry + oy, minY, maxY);
        let score = ci * 2.5 + Math.hypot(sx - it.rx, sy - it.ry) * 0.06;

        // Hard penalty if label overlaps ANY Milky Way beacon ring
        for (const rIt of items) {
          if (circleHitsRect(rIt.rx, rIt.ry, rIt.ringPxR + 5, sx, sy, it.boxW + 6, it.boxH + 6)) {
            score += 2400;
          }
        }
        // Hard penalty if label overlaps ANY already-placed beacon label
        for (const pl of placed) {
          if (rectsOverlap(sx, sy, it.boxW, it.boxH, pl.sx, pl.sy, pl.boxW, pl.boxH, 10, 8)) {
            score += 1800;
          }
        }
        // Soft penalty for overlapping bottom-left Galaxy info card or top tab strip
        if ((sx - hw) < cardW && (sy + hh) > cardTop) score += 160;
        if ((sy - hh) < topSafe) score += 160;
        // Strong separation penalty so beacon tags stay cleanly clear of enlarged spiral-arm pills
        for (const ab of armBoxes) {
          if (rectsOverlap(sx, sy, it.boxW, it.boxH, ab.x, ab.y, ab.w, ab.h, 8, 6)) score += 1100;
        }
        if (score < bestScore) {
          bestScore = score;
          bestX = sx;
          bestY = sy;
          if (score < 12) break;
        }
      }
      it.sx = bestX;
      it.sy = bestY;
      it._minX = minX; it._maxX = maxX;
      it._minY = minY; it._maxY = maxY;
      placed.push(it);
    }

    // Final pairwise label de-overlap safety pass (beacon vs beacon, beacon vs spiral-arm pills, beacon vs rings)
    const anyRingHit = (nx, ny, bw, bh, pad = 2) => {
      for (const rIt of items) {
        if (circleHitsRect(rIt.rx, rIt.ry, rIt.ringPxR + pad, nx, ny, bw, bh)) return rIt;
      }
      return null;
    };
    for (let iter = 0; iter < 18; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) {
        const a = placed[i];
        for (let j = i + 1; j < placed.length; j++) {
          const b = placed[j];
          if (!rectsOverlap(a.sx, a.sy, a.boxW, a.boxH, b.sx, b.sy, b.boxW, b.boxH, 8, 6)) continue;
          moved = true;
          const ovX = (a.boxW + b.boxW) * 0.5 + 8 - Math.abs(a.sx - b.sx);
          const ovY = (a.boxH + b.boxH) * 0.5 + 6 - Math.abs(a.sy - b.sy);
          const aShare = a.p.id === 'sol' ? 0.2 : 0.5;
          const bShare = 1 - aShare;
          if (ovY <= ovX) {
            const dir = b.sy >= a.sy ? 1 : -1;
            a.sy = clamp(a.sy - dir * (ovY + 1) * aShare, a._minY, a._maxY);
            b.sy = clamp(b.sy + dir * (ovY + 1) * bShare, b._minY, b._maxY);
          } else {
            const dir = b.sx >= a.sx ? 1 : -1;
            a.sx = clamp(a.sx - dir * (ovX + 1) * aShare, a._minX, a._maxX);
            b.sx = clamp(b.sx + dir * (ovX + 1) * bShare, b._minX, b._maxX);
          }
        }
        for (const ab of armBoxes) {
          if (!rectsOverlap(a.sx, a.sy, a.boxW, a.boxH, ab.x, ab.y, ab.w, ab.h, 6, 4)) continue;
          const ovX = (a.boxW + ab.w) * 0.5 + 6 - Math.abs(a.sx - ab.x);
          const ovY = (a.boxH + ab.h) * 0.5 + 4 - Math.abs(a.sy - ab.y);
          const dirY = a.sy >= ab.y ? 1 : -1;
          const dirX = a.sx >= ab.x ? 1 : -1;
          const tries = ovY <= ovX
            ? [
                [a.sx, clamp(a.sy + dirY * (ovY + 1), a._minY, a._maxY)],
                [clamp(a.sx + dirX * (ovX + 1), a._minX, a._maxX), a.sy],
                [a.sx, clamp(ab.y - dirY * ((a.boxH + ab.h) * 0.5 + 7), a._minY, a._maxY)],
                [clamp(ab.x - dirX * ((a.boxW + ab.w) * 0.5 + 7), a._minX, a._maxX), a.sy]
              ]
            : [
                [clamp(a.sx + dirX * (ovX + 1), a._minX, a._maxX), a.sy],
                [a.sx, clamp(a.sy + dirY * (ovY + 1), a._minY, a._maxY)],
                [clamp(ab.x - dirX * ((a.boxW + ab.w) * 0.5 + 7), a._minX, a._maxX), a.sy],
                [a.sx, clamp(ab.y - dirY * ((a.boxH + ab.h) * 0.5 + 7), a._minY, a._maxY)]
              ];
          for (const [nx, ny] of tries) {
            if (!anyRingHit(nx, ny, a.boxW, a.boxH, 2)) {
              a.sx = nx;
              a.sy = ny;
              moved = true;
              break;
            }
          }
        }
        const hitR = anyRingHit(a.sx, a.sy, a.boxW, a.boxH, 2);
        if (hitR) {
          const padR = hitR.ringPxR + 4;
          const ovX = a.boxW * 0.5 + padR - Math.abs(a.sx - hitR.rx);
          const ovY = a.boxH * 0.5 + padR - Math.abs(a.sy - hitR.ry);
          if (ovY <= ovX) {
            const dir = a.sy >= hitR.ry ? 1 : -1;
            a.sy = clamp(a.sy + dir * (ovY + 1), a._minY, a._maxY);
          } else {
            const dir = a.sx >= hitR.rx ? 1 : -1;
            a.sx = clamp(a.sx + dir * (ovX + 1), a._minX, a._maxX);
          }
          moved = true;
        }
      }
      if (!moved) break;
    }

    // Apply unprojected world positions to each tag sprite and crisp edge-to-edge leader stem
    for (const it of placed) {
      vNdc.set((it.sx / W) * 2 - 1, -(it.sy / H) * 2 + 1, it.ndcZ);
      it.p.tag.position.copy(vNdc).unproject(camera);

      const vx = it.sx - it.rx;
      const vy = it.sy - it.ry;
      const distPx = Math.hypot(vx, vy);
      if (distPx > it.ringPxR + 3) {
        const ux = vx / distPx, uy = vy / distPx;
        const s0x = it.rx + ux * Math.max(4, it.ringPxR - 2);
        const s0y = it.ry + uy * Math.max(4, it.ringPxR - 2);
        const halfW = it.boxW * 0.5 + 1;
        const halfH = it.boxH * 0.5 + 1;
        const tBox = Math.min(
          Math.abs(vx) > 0.001 ? halfW / Math.abs(vx) : 1e9,
          Math.abs(vy) > 0.001 ? halfH / Math.abs(vy) : 1e9
        );
        const s1x = it.sx - vx * tBox;
        const s1y = it.sy - vy * tBox;
        if ((s1x - s0x) * ux + (s1y - s0y) * uy > 2) {
          vNdc.set((s0x / W) * 2 - 1, -(s0y / H) * 2 + 1, it.ndcZ);
          it.p._w0.copy(vNdc).unproject(camera);
          vNdc.set((s1x / W) * 2 - 1, -(s1y / H) * 2 + 1, it.ndcZ);
          it.p._w1.copy(vNdc).unproject(camera);
          tmpDelta.subVectors(it.p._w1, it.p._w0);
          const sLen = tmpDelta.length();
          if (sLen > 0.15) {
            it.p.stem.visible = true;
            it.p.stem.position.addVectors(it.p._w0, it.p._w1).multiplyScalar(0.5);
            it.p.stem.scale.set(1, sLen, 1);
            it.p.stem.quaternion.setFromUnitVectors(this._mwUp, tmpDelta.divideScalar(sLen));
          } else {
            it.p.stem.visible = false;
          }
        } else {
          it.p.stem.visible = false;
        }
      } else {
        it.p.stem.visible = false;
      }
    }
  }

  update(dt, t, camera) {
    if (!this.active) return;
    this._hideInterstellarPrompt();
    const look = pointer.consumeLook();
    const zoom = pointer.consumeZoom();

    // Run system animations (planet orbits, star spin, etc.) first so flyMode sees fresh positions
    for (const fn of this.anims) fn(dt, t, camera);

    if (this.view === 'exoplanets' && this.flyMode && this._flyShip) {
      this._updateSystemFlight(dt, t, camera, look, zoom);
    } else {
      if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
        this.camAz -= look.dx * 0.006;
        this.camEl = clamp(this.camEl + look.dy * 0.005, -1.25, 1.25);
      } else if (this.view === 'milkyway') {
        this.camAz += dt * 0.04;
      }
      if (zoom !== 1) this.camDist = clamp(this.camDist * zoom, 12, 240);
      const ce = Math.cos(this.camEl);
      camera.position.set(
        Math.sin(this.camAz) * ce * this.camDist,
        Math.sin(this.camEl) * this.camDist,
        Math.cos(this.camAz) * ce * this.camDist
      );
      camera.lookAt(this.camTarget);
    }

    if (camera && camera.isPerspectiveCamera && camera.far < 2400) {
      camera.far = 2400;
      camera.updateProjectionMatrix();
    }
    this._syncExoSkyVisibility();
    this._followBackdrop(camera?.position);

    if (this.view === 'milkyway' && this._mwPins?.length) {
      this._layoutMilkyWayPins(camera);
    }

    // Screen-space scale & HUD-safe Y/X clamp on exoplanet & companion-star label sprites
    if (this._scaledTags.length) {
      camera.updateMatrixWorld();
      const wp = this._tmpTagPos;
      const vNdc = this._tmpV1;
      const W = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
      const H = typeof window !== 'undefined' ? (window.innerHeight || 720) : 720;
      const minY = Math.max(96, 112);
      const maxY = Math.max(minY + 40, H - 96);
      const minX = 82;
      const maxX = Math.max(minX + 40, W - 82);
      const placed = [];

      // Project central star disc so planet labels NEVER sit on top of the star
      let starSx = -9999, starSy = -9999, starPadX = 0, starPadY = 0;
      if (this._exoStar) {
        const sPos = this._tmpV2.set(0, 0, 0);
        const starCamD = Math.max(1, camera.position.length());
        sPos.project(camera);
        if (sPos.z >= -1 && sPos.z <= 1) {
          starSx = (sPos.x * 0.5 + 0.5) * W;
          starSy = (-sPos.y * 0.5 + 0.5) * H;
          const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((camera.fov || 50) * 0.5));
          const starPxR = clamp((this._exoStar.r / (starCamD * tanHalfFov)) * (H * 0.5), 18, 120);
          starPadX = starPxR + 64;
          starPadY = starPxR + 24;
        }
      }

      for (const sp of this._scaledTags) {
        const baseY = sp.userData.baseY !== undefined ? sp.userData.baseY : (sp.userData.baseY = sp.position.y);
        sp.position.set(0, baseY, 0);
        sp.getWorldPosition(wp);
        const d = camera.position.distanceTo(wp);
        const sc = clamp(d * (this.flyMode ? 0.115 : 0.13), 1.8, 7.8);
        sp.scale.set(sc, sc * 0.22, 1);

        vNdc.copy(wp).project(camera);
        if (vNdc.z >= -1 && vNdc.z <= 1) {
          let sx = (vNdc.x * 0.5 + 0.5) * W;
          let sy = (-vNdc.y * 0.5 + 0.5) * H;
          if (sx >= -80 && sx <= W + 80 && sy >= -80 && sy <= H + 80) {
            const origX = sx;
            const origY = sy;
            // Offset companion star labels (Alpha Cen A / B) slightly below their star disc (+24px Y);
            // keep planet labels lifted cleanly above their disc and clear of the central star
            if (sp.userData.isCompanion) {
              sy += 24;
            } else {
              sy -= 10;
              if (starPadX > 0 && Math.abs(sx - starSx) < starPadX && Math.abs(sy - starSy) < starPadY) {
                const aboveY = starSy - starPadY - 6;
                const belowY = starSy + starPadY + 6;
                sy = aboveY >= minY ? aboveY : Math.min(maxY, belowY);
              }
            }
            sx = clamp(sx, minX, maxX);
            sy = clamp(sy, minY, maxY);
            // De-overlap sibling labels vertically so companion star badges never stack
            for (let j = 0; j < placed.length; j++) {
              const o = placed[j];
              if (Math.abs(sx - o.x) < 116 && Math.abs(sy - o.y) < 26) {
                sy = clamp(o.y + 28, minY, maxY);
              }
            }
            placed.push({ x: sx, y: sy });
            if (Math.abs(sx - origX) > 0.5 || Math.abs(sy - origY) > 0.5) {
              vNdc.x = (sx / W) * 2 - 1;
              vNdc.y = -(sy / H) * 2 + 1;
              wp.copy(vNdc).unproject(camera);
              if (sp.parent) {
                sp.parent.worldToLocal(wp);
                sp.position.copy(wp);
              } else {
                sp.position.copy(wp);
              }
              sp.updateMatrixWorld(true);
            }
          }
        }
      }
    }
  }

  // Format exoplanet system distances in realistic km / M km / AU (NEVER leak raw "u" units!)
  _fmtExoDist(sceneDist, bodyObj) {
    if (!isFinite(sceneDist) || sceneDist < 0) return '120 km';
    const sys = this._exoSys;
    const isStar = !bodyObj || bodyObj === this._exoStar || !!bodyObj.p?.isStarCompanion;
    const bodyR = Math.max(bodyObj?.r || 1.2, 0.4);
    const KM_AU = 149597870.7;

    // Realistic system orbital span in AU for each star system
    const sysAuRef = {
      proxima: 0.0485,
      trappist1: 0.0619,
      sirius: 20.0,
      betelgeuse: 5.2,
      pegasi51: 0.0527,
      kepler186: 0.432,
      tau_ceti: 1.35,
      k2_18: 0.159,
      hr_8799: 68.0,
      psr_b1257: 0.46,
      barnards: 0.032,
      eps_eri: 3.53
    };
    const maxSceneOrb = this._exoBodies.length
      ? Math.max(...this._exoBodies.filter(b => !b.p?.isStarCompanion).map(b => b.dist), 24)
      : 36;
    const auPerUnit = (sysAuRef[sys?.id] || 1.0) / Math.max(maxSceneOrb, 12);

    // Close body-anchored physical altitude in km when near a world or star
    let realBodyKm = 6371;
    if (isStar) {
      const rSun = bodyObj?.p?.isStarCompanion
        ? (bodyObj.name.includes('A') ? 1.22 : 0.86)
        : Math.max(0.08, sys?.radiusSun || 1.0);
      realBodyKm = sys?.isPulsar ? 12 : Math.round(696340 * Math.min(rSun, 800));
    } else if (bodyObj?.p?.isWhiteDwarf) {
      realBodyKm = 5840;
    } else if (bodyObj?.p?.isYoungGiant || bodyR >= 2.2) {
      realBodyKm = 69911;
    } else if (bodyObj?.p?.isHycean) {
      realBodyKm = 16500;
    } else {
      realBodyKm = Math.round(6371 * clamp(bodyR / 1.15, 0.55, 2.2));
    }

    const closeKm = Math.max(120, Math.round((sceneDist / bodyR) * realBodyKm));
    const farKm = Math.max(closeKm, sceneDist * auPerUnit * KM_AU);
    const km = sceneDist < bodyR * 10
      ? closeKm
      : sceneDist < bodyR * 22
        ? Math.round(lerp(closeKm, farKm, (sceneDist - bodyR * 10) / (bodyR * 12)))
        : farKm;

    if (typeof fmtKm === 'function') return fmtKm(km, { preferKm: km < 8e6 });
    if (km < 1e6) return `${Math.max(120, Math.round(km)).toLocaleString()} km`;
    if (km < 2.5e6) return `${(km / 1e6).toFixed(2)}M km`;
    const au = km / KM_AU;
    return `${au < 10 ? au.toFixed(2) : au.toFixed(1)} AU`;
  }

  _updateSystemFlight(dt, t, camera, look, zoom) {
    const k = this._keys;
    const kd = typeof keysDown !== 'undefined' ? keysDown : null;
    const has = (code) => k.has(code) || (kd ? kd.has(code) : false);

    // Combine keyboard + tablet/iPad touch pointer inputs
    const pm = (typeof pointer !== 'undefined' && (pointer.getMove?.() || pointer.move)) || { x: 0, y: 0, mag: 0 };
    const kbFwd = (has('w') || has('ArrowUp') ? 1 : 0) - (has('s') || has('ArrowDown') ? 1 : 0);
    const kbTurn = (has('d') || has('ArrowRight') ? 1 : 0) - (has('a') || has('ArrowLeft') ? 1 : 0);
    const kbClimb = (has(' ') || has('e') ? 1 : 0) - (has('q') || has('c') ? 1 : 0);
    const touchFwd = pm.mag > 0.06 ? pm.y : 0;
    const touchTurn = pm.mag > 0.06 ? pm.x : 0;
    const touchClimb = typeof pointer !== 'undefined' ? Number(pointer.climbInput || 0) : 0;

    const fwdIn = clamp(kbFwd + touchFwd, -1, 1);
    const turnIn = clamp(kbTurn + touchTurn, -1, 1);
    const climbIn = clamp(kbClimb + touchClimb, -1, 1);
    const boost = has('Shift') || (typeof pointer !== 'undefined' && !!pointer.boostHeld);
    const manualInput = Math.abs(fwdIn) > 0.08 || Math.abs(turnIn) > 0.08 || Math.abs(climbIn) > 0.08;

    // Any manual steering cleanly cancels autopilot
    if (manualInput && this._autopilot) {
      this._autopilot = null;
      if (this._autopilotRing) this._autopilotRing.visible = false;
    }

    let desiredThrust = 0;
    let desiredTurn = 0;
    let desiredClimb = 0;

    if (this._autopilot) {
      const ap = this._autopilot;
      if (ap.kind === 'body' && ap.body?.pm) ap.pos.copy(ap.body.pm.position);
      const toT = this._tmpV1.subVectors(ap.pos, this._shipPos);
      const dist = toT.length();
      if (this._autopilotRing) {
        this._autopilotRing.visible = true;
        this._autopilotRing.position.copy(ap.pos);
        const rs = ap.kind === 'body' ? Math.max(1.2, (ap.body?.r || 1) * 1.9) : ap.kind === 'star' ? (ap.body?.r || 4) * 1.25 : 1.0;
        this._autopilotRing.scale.setScalar(rs * (1 + Math.sin(t * 4.5) * 0.08));
        this._autopilotRing.rotation.z = t * 1.2;
      }
      if (dist <= ap.stopDist) {
        this._autopilot = null;
        if (this._autopilotRing) this._autopilotRing.visible = false;
      } else {
        const targetH = Math.atan2(toT.x, toT.z);
        let diff = targetH - this._shipHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        desiredTurn = clamp(-diff * 1.8, -1, 1);
        const speedFrac = clamp((dist - ap.stopDist) / 22, 0.25, 1.0);
        desiredThrust = Math.cos(clamp(diff, -Math.PI * 0.5, Math.PI * 0.5)) * speedFrac;
        desiredClimb = clamp((ap.pos.y - this._shipPos.y) * 0.35, -1, 1);
      }
    } else {
      if (this._autopilotRing) this._autopilotRing.visible = false;
      desiredThrust = fwdIn;
      desiredTurn = turnIn;
      desiredClimb = climbIn;
    }

    // Smooth starship steering & velocity physics (ship-relative camera below prevents lag)
    const turnRate = boost ? 1.55 : 1.85;
    this._shipYawVel = damp(this._shipYawVel || 0, desiredTurn * turnRate, 7.0, dt);
    this._shipHeading -= this._shipYawVel * dt;
    const maxSpd = boost ? 32 : 16;
    const targetSpd = desiredThrust >= 0 ? desiredThrust * maxSpd : desiredThrust * 9;
    this._shipSpeed = damp(this._shipSpeed, targetSpd, desiredThrust !== 0 ? 2.4 : 3.2, dt);

    const fx = Math.sin(this._shipHeading), fz = Math.cos(this._shipHeading);
    const vyTarget = desiredClimb * (boost ? 14 : 9.5);
    this._shipVel.x = damp(this._shipVel.x, fx * this._shipSpeed, 3.6, dt);
    this._shipVel.z = damp(this._shipVel.z, fz * this._shipSpeed, 3.6, dt);
    this._shipVel.y = damp(this._shipVel.y, vyTarget, 3.8, dt);
    this._shipPos.addScaledVector(this._shipVel, dt);

    // Safe central star collision push-out + warm star proximity glow
    const starR = this._exoStar ? this._exoStar.r : 5.0;
    const minStarD = starR + 2.8;
    const starDist = this._shipPos.length();
    if (starDist < minStarD) {
      if (starDist < 0.001) this._shipPos.set(0, 0, minStarD);
      else this._shipPos.multiplyScalar(minStarD / starDist);
      // Deflect inward radial velocity gently along tangent
      const nx = this._shipPos.x / minStarD, ny = this._shipPos.y / minStarD, nz = this._shipPos.z / minStarD;
      const vn = this._shipVel.x * nx + this._shipVel.y * ny + this._shipVel.z * nz;
      if (vn < 0) {
        this._shipVel.x -= nx * vn * 1.15;
        this._shipVel.y -= ny * vn * 1.15;
        this._shipVel.z -= nz * vn * 1.15;
      }
    }
    this._starHeat = clamp(1 - (starDist - minStarD) / (starR * 2.2 + 10), 0, 1);

    // Safe planet collision push-out + automatic close-flyby discovery + landable exoplanet proximity
    let nearestBody = this._exoStar;
    let nearestDist = Math.max(0, starDist - starR);
    let nearLandable = null;
    let nearLandDist = Infinity;
    for (const b of this._exoBodies) {
      const bp = b.pm.position;
      const dx = this._shipPos.x - bp.x, dy = this._shipPos.y - bp.y, dz = this._shipPos.z - bp.z;
      const d = Math.hypot(dx, dy, dz);
      const minD = b.r + 1.5;
      if (d < minD) {
        const inv = 1 / Math.max(0.001, d);
        this._shipPos.set(bp.x + dx * inv * minD, bp.y + dy * inv * minD, bp.z + dz * inv * minD);
      }
      const surfD = Math.max(0, d - b.r);
      if (surfD < nearestDist) { nearestDist = surfD; nearestBody = b; }
      const exoId = this._getLandableExoId(this._exoSys?.id, b.name);
      if (exoId && d <= b.r + 12.5 && d < nearLandDist) {
        nearLandDist = d;
        nearLandable = { exoId, name: b.name, body: b };
      }
      const flybyR = b.r + 4.5;
      if (d <= flybyR) this._triggerFlyby(b, false);
    }
    const prevLandId = this._nearLandableExo?.exoId || null;
    const nextLandId = nearLandable?.exoId || null;
    this._nearLandableExo = nearLandable;
    if (prevLandId !== nextLandId) this._renderHud();
    // Star flyby (especially exciting for Betelgeuse or skimming Sirius A / Proxima!)
    if (this._exoStar && starDist <= starR + (this._exoBodies.length ? 8.5 : 12.0)) {
      this._triggerFlyby(this._exoStar, true);
    }

    // Generous outer boundary (maxR = 210) & vertical bounds
    const horizR = Math.hypot(this._shipPos.x, this._shipPos.z);
    if (horizR > 210) {
      const pull = 210 / horizR;
      this._shipPos.x *= pull;
      this._shipPos.z *= pull;
    }
    this._shipPos.y = clamp(this._shipPos.y, -75, 75);

    // Animate mini frigate banking, pitching, pulsing thruster plumes & star heat aura
    this._shipBank = damp(this._shipBank, clamp(-desiredTurn * 0.52, -0.58, 0.58), 7.5, dt);
    this._shipPitch = damp(this._shipPitch, clamp(-desiredClimb * 0.34, -0.4, 0.4), 7.0, dt);
    this._shipThrust = clamp(Math.abs(this._shipSpeed) / 24 + (boost ? 0.35 : 0), 0.12, 1.35);
    this._shipBoost = boost && Math.abs(this._shipSpeed) > 3;

    const sh = this._flyShip;
    sh.group.position.copy(this._shipPos);
    sh.group.rotation.set(0, this._shipHeading, 0);
    sh.body.rotation.set(this._shipPitch, 0, this._shipBank);
    const pulse = 0.88 + 0.16 * Math.sin(t * 28);
    const pScale = (0.45 + this._shipThrust * 0.72) * (this._shipBoost ? 1.48 : 1.0) * pulse;
    for (const pl of sh.plumes) {
      pl.plume.scale.set(this._shipBoost ? 1.25 : 0.95, pScale, this._shipBoost ? 1.25 : 0.95);
      pl.plume.position.z = -1.06 - pScale * 0.30;
      pl.plumeMat.opacity = clamp(0.45 + this._shipThrust * 0.42 + (this._shipBoost ? 0.18 : 0), 0.3, 1.0);
      pl.core.scale.set(0.85, 0.85, 1.4 + pScale * 0.8);
    }
    if (sh.heatGlow) {
      sh.heatGlow.material.opacity = this._starHeat * 0.48;
      sh.heatGlow.scale.setScalar(2.4 + this._starHeat * 1.4);
    }

    // Lightweight additive engine trail rings
    this._flyTrailT -= dt;
    if (Math.abs(this._shipSpeed) > 2.5 && this._flyTrailT <= 0) {
      this._flyTrailT = this._shipBoost ? 0.045 : 0.09;
      const tr = this._flyTrail[this._flyTrailIdx % this._flyTrail.length];
      this._flyTrailIdx++;
      tr.life = tr.maxLife;
      tr.mesh.visible = true;
      tr.mesh.position.set(this._shipPos.x - fx * 0.45, this._shipPos.y, this._shipPos.z - fz * 0.45);
      tr.mesh.rotation.set(0, this._shipHeading, 0);
      tr.mesh.scale.setScalar(this._shipBoost ? 1.1 : 0.75);
    }
    for (const tr of this._flyTrail) {
      if (tr.life > 0) {
        tr.life -= dt;
        const u = clamp(tr.life / tr.maxLife, 0, 1);
        tr.mat.opacity = u * (this._shipBoost ? 0.52 : 0.30);
        tr.mesh.scale.addScalar(dt * 0.9);
        if (tr.life <= 0) tr.mesh.visible = false;
      }
    }

    // Wrap speed dust motes around the ship so motion feels exhilarating everywhere
    if (this._speedDust) {
      const { attr, span, half } = this._speedDust;
      const arr = attr.array;
      const sx = this._shipPos.x, sy = this._shipPos.y, sz = this._shipPos.z;
      const spY = span * 0.65, halfY = spY * 0.5;
      for (let i = 0; i < arr.length; i += 3) {
        let dx = arr[i] - sx;
        let dy = arr[i + 1] - sy;
        let dz = arr[i + 2] - sz;
        if (dx > half) arr[i] -= span; else if (dx < -half) arr[i] += span;
        if (dy > halfY) arr[i + 1] -= spY; else if (dy < -halfY) arr[i + 1] += spY;
        if (dz > half) arr[i + 2] -= span; else if (dz < -half) arr[i + 2] += span;
      }
      attr.needsUpdate = true;
    }

    // Flyby card auto-fade timer
    if (this._flybyCard && !this._inlineTrivia) {
      this._flybyCard.timer -= dt;
      if (this._flybyCard.timer <= 0) {
        this._flybyCard = null;
        this._renderHud();
      }
    }

    // Camera: 1st-person 3D Cockpit (CockpitRide.rig) OR smooth 3rd-person follow + drag orbit
    if (this.flyCockpit && typeof CockpitRide !== 'undefined' && CockpitRide?.rig) {
      if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
        CockpitRide.rig.addLook?.(look.dx, look.dy);
      }
      camera.position.set(this._shipPos.x + fx * 0.15, this._shipPos.y + 0.12, this._shipPos.z + fz * 0.15);
      camera.lookAt(this._shipPos.x + fx * 30, this._shipPos.y + 0.12 + this._shipPitch * 12, this._shipPos.z + fz * 30);
      CockpitRide.rig.attachToScene?.(this.scene);
      CockpitRide.rig.syncCamera?.(camera, dt, t, {
        pos: this._shipPos,
        heading: this._shipHeading,
        speed: this._shipSpeed,
        pitch: this._shipPitch,
        bank: this._shipBank,
        thrust: clamp(this._shipThrust / 1.35, 0, 1),
        boost: this._shipBoost,
        alt: this._shipPos.y,
        targetName: nearestBody?.name || this._exoSys?.name || 'Star System',
        targetKind: this._exoSys ? `${this._exoSys.spectral} · ${this._exoSys.distLy} ly` : 'Exoplanets',
        targetDist: this._fmtExoDist(nearestDist, nearestBody),
        targetSub: this._autopilot ? 'Autopilot Flyby Active' : 'WASD Fly · V Exit Cockpit'
      });
    } else {
      if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
        this.flyCamAz -= look.dx * 0.006;
        this.flyCamEl = clamp(this.flyCamEl + look.dy * 0.005, -0.75, 1.18);
        this._flyCamIdle = 0;
      } else {
        this._flyCamIdle += dt;
        // Gentle auto-follow behind the ship when thrusting
        if (this._flyCamIdle > 1.1 && (Math.abs(this._shipSpeed) > 1.5 || this._autopilot)) {
          const behindAz = this._shipHeading + Math.PI;
          let da = behindAz - this.flyCamAz;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          this.flyCamAz += da * clamp(dt * 2.8, 0, 1);
          this.flyCamEl = damp(this.flyCamEl, 0.24, 1.8, dt);
        }
      }
      if (zoom !== 1) this.flyCamDist = clamp(this.flyCamDist * zoom, 2.0, 14);
      const ce = Math.cos(this.flyCamEl);
      const pull = 1.0 + clamp(Math.abs(this._shipSpeed) / 48, 0, 0.14);
      const fd = this.flyCamDist * pull;
      const goalRx = Math.sin(this.flyCamAz) * ce * fd;
      const goalRy = Math.sin(this.flyCamEl) * fd + 0.30;
      const goalRz = Math.cos(this.flyCamAz) * ce * fd;
      if (!this._flyCamRel) this._flyCamRel = new THREE.Vector3(goalRx, goalRy, goalRz);
      if (this._flySnap) {
        this._flyCamRel.set(goalRx, goalRy, goalRz);
        this._flySnap = false;
      } else {
        this._flyCamRel.x = damp(this._flyCamRel.x, goalRx, 9.5, dt);
        this._flyCamRel.y = damp(this._flyCamRel.y, goalRy, 9.5, dt);
        this._flyCamRel.z = damp(this._flyCamRel.z, goalRz, 9.5, dt);
      }
      camera.position.copy(this._shipPos).add(this._flyCamRel);
      const lookAtPt = this._tmpV3.set(
        this._shipPos.x + fx * 1.1,
        this._shipPos.y + 0.16,
        this._shipPos.z + fz * 1.1
      );
      camera.lookAt(lookAtPt);
    }
  }

  _renderHud() {
    const el = $('galaxy-hud');
    if (!el) return;
    const tabs = [
      ['milkyway', 'Milky Way'],
      ['constellations', '3D Constellations'],
      ['exoplanets', `Exoplanets (${EXOPLANET_SYSTEMS.length})`],
      ['wonders', 'Deep-Sky Wonders']
    ];
    let subHtml = '', infoHtml = '', toastHtml = '', speakText = '';

    if (this.view === 'milkyway') {
      speakText = 'The Milky Way galaxy spans over 100,000 light-years. Our Solar System sits 26,670 light-years out on the Orion Spur.';
      infoHtml = `<div style="display:flex;align-items:center;gap:6px"><b>Milky Way</b> <span class="gx-dim" style="display:inline">100,000+ ly · 4 Spiral Arms &amp; Orion Spur</span>
        <button type="button" class="gx-mini" id="gx-speak" style="margin-left:auto" title="Read aloud">🔊</button></div>
        <p class="gx-p">22,000 GPU stars — drag 360° or tap a beacon to explore.</p>`;
      subHtml = `<button class="gx-chip" data-go="wonders:sgr_a">⚫ Sgr A*</button>
        <button class="gx-chip" data-go="exoplanets:trappist1">🪐 TRAPPIST-1</button>
        <button class="gx-chip" data-go="wonders:orion_neb">✨ Orion M42</button>
        <button class="gx-chip" data-go="constellations:orion">★ Orion 3D</button>`;
    } else if (this.view === 'constellations') {
      const c = CONSTELLATIONS.find(x => x.id === this.subId) || CONSTELLATIONS[0];
      subHtml = CONSTELLATIONS.map(x => `<button class="gx-chip ${x.id === c.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('');
      const lores = [['greek', 'Greek'], ['indian', 'Indian'], ['polynesian', 'Polynesian'], ['indigenous', 'Indigenous']];
      const loreTxt = c.lore?.[this.loreTab] || c.depthLesson || '';
      speakText = `${c.name}. ${loreTxt}`;
      infoHtml = `
        <div class="gx-depth-row">
          <span>3D Depth</span>
          <input type="range" id="gx-depth-rng" min="0" max="1" step="0.01" value="${this.depth}" />
          <b id="gx-depth-val">${Math.round(this.depth * 100)}%</b>
          <button type="button" class="gx-mini" id="gx-side-btn">Side Orbit</button>
          <button type="button" class="gx-mini" id="gx-speak" title="Read aloud">🔊</button>
        </div>
        <div class="gx-lore-tabs">${lores.map(([k, l]) => `<button class="gx-lt ${this.loreTab === k ? 'on' : ''}" data-lt="${k}">${l}</button>`).join('')}</div>
        <p class="gx-p">${esc(loreTxt)}</p>`;
    } else if (this.view === 'exoplanets') {
      const s = EXOPLANET_SYSTEMS.find(x => x.id === this.subId) || EXOPLANET_SYSTEMS[0];
      speakText = `${s.name}. ${s.summary}`;
      const visTotal = Math.max(1, this._exoBodies.length);
      const visCount = this._exoBodies.length
        ? this._exoBodies.filter(b => this._visitedExo.has(`${s.id}:${b.name}`)).length
        : (this._visitedExo.has(`${s.id}:${s.name}`) ? 1 : 0);

      subHtml = EXOPLANET_SYSTEMS.map(x => `<button class="gx-chip ${x.id === s.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('') +
        `<button type="button" class="gx-fly-btn ${this.flyMode ? 'on' : ''}" id="gx-fly-toggle">${this.flyMode ? '🛸 Orbit View [F]' : '🚀 Fly Ship [F]'}</button>` +
        (this.flyMode ? `<button type="button" class="gx-chip ${this.flyCockpit ? 'on' : ''}" id="gx-cockpit-toggle">🛩️ ${this.flyCockpit ? '3rd Person [V]' : 'Cockpit [V]'}</button>` : '') +
        (this.flyMode ? `<span class="gx-vis-pill">Visited ${visCount}/${visTotal}</span>` : '');

      if (this.flyMode) {
        // Compact bottom flight bar with tappable world pills
        const starLbl = s.id === 'tau_ceti' ? 'Tau Ceti' : s.id === 'hr_8799' ? 'HR 8799' : s.id === 'pegasi51' ? '51 Pegasi' : s.id === 'psr_b1257' ? 'Lich PSR' : s.id === 'eps_eri' ? 'Eps Eridani' : s.id === 'barnards' ? "Barnard's" : s.name.split(' ')[0];
        let pillsHtml = `<button type="button" class="gx-wpill ${this._autopilot?.kind === 'star' ? 'tgt' : ''}" data-fly-star="1">${s.isPulsar ? '⚡' : '⭐'} ${esc(starLbl)}</button>`;
        if (this._exoBodies.length) {
          const cleanSys = s.name.replace(/ \(.*\)/, '');
          pillsHtml += this._exoBodies.map((b, i) => {
            const shortN = b.p?.isStarCompanion
              ? b.name.replace('Alpha Centauri ', '⭐ α Cen ')
              : b.name.replace(s.name + ' ', '').replace(cleanSys + ' ', '').replace('TRAPPIST-', '').replace('Kepler-', '').replace('Proxima ', '').replace(/ \(.*\)/, '');
            const vis = this._visitedExo.has(`${s.id}:${b.name}`);
            const isTgt = this._autopilot?.body === b;
            const canLand = !!this._getLandableExoId(s.id, b.name);
            return `<button type="button" class="gx-wpill ${b.p?.habitable ? 'hz' : ''} ${vis ? 'vis' : ''} ${isTgt ? 'tgt' : ''}" data-fly-idx="${i}">${vis ? '✓ ' : ''}${esc(shortN)}${b.p?.habitable ? ' ★' : ''}${canLand ? ' ⬇' : ''}</button>`;
          }).join('');
          if (s.debrisBelt) {
            const midR = ((s.debrisBelt.rIn + s.debrisBelt.rOut) * 0.5).toFixed(1);
            const bLbl = s.debrisBelt.label || 'Debris Belt';
            pillsHtml += `<button type="button" class="gx-wpill" data-fly-orb="${midR}:${esc(bLbl)}">${(s.id === 'hr_8799' || s.id === 'eps_eri') ? '❄️' : '💫'} ${esc(bLbl)}</button>`;
          }
        } else if (s.id === 'betelgeuse') {
          pillsHtml += `<button type="button" class="gx-wpill" data-fly-orb="20.5:Earth/Mars Rim">🔥 Rim</button>` +
            `<button type="button" class="gx-wpill" data-fly-orb="36.0:Jupiter Orbit">♃ Jupiter Orbit</button>`;
        }
        const hintStr = (typeof pointer !== 'undefined' && pointer?.touchUI)
          ? 'Stick / Arrows · Tap world to fly'
          : 'WASD / Arrows · Space/Q climb · Shift boost';
        infoHtml = this.flyCockpit
          ? `<div class="gx-world-pills">${pillsHtml}<button type="button" class="gx-triv-btn" id="gx-sys-trivia" style="margin-left:4px">❓ Trivia</button></div>`
          : `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <b>🚀 ${esc(s.name)}</b> <span class="gx-dim" style="display:inline">${hintStr}</span>
            <button type="button" class="gx-mini" id="gx-speak" style="margin-left:auto" title="Read aloud">🔊</button>
            <button type="button" class="gx-triv-btn" id="gx-sys-trivia">❓ Trivia</button>
          </div>
          <div class="gx-world-pills">${pillsHtml}</div>`;
      } else {
        const sysLand = this._getSystemLandableExo(s.id);
        infoHtml = `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <b>${esc(s.name)}</b> <span class="gx-dim" style="display:inline">${s.distLy.toLocaleString()} ly · ${s.spectral} · ${s.tempK.toLocaleString()} K</span>
            <button type="button" class="gx-mini" id="gx-speak" style="margin-left:auto" title="Read aloud">🔊</button>
            ${s.isPulsar ? `<button type="button" class="gx-mini" id="gx-pulsar-snd">${this._pulsarAudio ? '🔇 Mute Pulsar' : '🔊 Pulsar Beat'}</button>` : ''}
            ${s.id === 'betelgeuse' ? `<button type="button" class="gx-mini" id="gx-cmp-sun">${this.compareSun ? 'Hide' : 'Show'} Sol Scale</button>` : ''}
          </div>
          <p class="gx-p">${esc(s.summary)}</p>
          ${sysLand ? `<div class="gx-inspect-land">
            <button type="button" class="gx-land-btn" data-land-exo="${sysLand.exoId}">⬇ Land on World</button>
            <span class="gx-dim" style="display:inline">Playable bespoke surface: <b>${esc(sysLand.name)}</b></span>
          </div>` : ''}`;
      }

      if (this._inlineTrivia) {
        const it = this._inlineTrivia;
        toastHtml = `<div class="gx-inline-triv">
          <div class="gx-fb-top"><b>❓ ${esc(it.title)} Trivia</b>
            <button type="button" class="gx-mini" id="gx-it-close" style="margin-left:auto">✕</button>
          </div>
          <p class="gx-fb-fact" style="color:#fff;font-weight:600">${esc(it.q.q)}</p>
          <div class="gx-it-opts">${it.q.options.map((op, oi) => {
            const cls = it.picked >= 0 ? (oi === it.q.ans ? 'ok' : oi === it.picked ? 'no' : '') : '';
            return `<button type="button" class="gx-it-opt ${cls}" data-it-ans="${oi}">${esc(op)}</button>`;
          }).join('')}</div>
          ${it.picked >= 0 ? `<p class="gx-fb-fact" style="margin-bottom:0">${it.picked === it.q.ans ? '✨ +15 ◆ · ' : ''}${esc(it.q.explain)}</p>` : ''}
        </div>`;
      } else if (this._flybyCard && this.flyMode) {
        const fb = this._flybyCard;
        const fbExoId = fb.exoId || (this._nearLandableExo?.name === fb.title ? this._nearLandableExo.exoId : null);
        toastHtml = `<div class="gx-flyby-toast">
          <div class="gx-fb-top">
            <b>${esc(fb.title)}</b>
            <span class="gx-fb-badge ${fb.hot ? 'hot' : ''}">${esc(fb.badge)}</span>
            ${fb.isFirst ? `<span class="gx-fb-badge">+10 ◆</span>` : ''}
            <button type="button" class="gx-mini" id="gx-fb-close" style="margin-left:auto">✕</button>
          </div>
          <p class="gx-fb-fact">${esc(fb.fact)}</p>
          <div class="gx-fb-acts">
            ${fbExoId ? `<button type="button" class="gx-land-btn" data-land-exo="${fbExoId}">⬇ Land on World</button>` : ''}
            <button type="button" class="gx-mini" id="gx-fb-speak">🔊 Speak</button>
            <button type="button" class="gx-triv-btn" id="gx-fb-trivia">❓ Quick Trivia (+15 ◆)</button>
          </div>
        </div>`;
      } else if (this._nearLandableExo && this.flyMode) {
        const nl = this._nearLandableExo;
        toastHtml = `<div class="gx-land-bar">
          <span class="gx-land-bar-lbl">🪐 ${esc(nl.name)} in Landing Range</span>
          <button type="button" class="gx-land-btn" data-land-exo="${nl.exoId}">⬇ Land on World</button>
        </div>`;
      }
    } else {
      const w = DEEP_SKY_WONDERS.find(x => x.id === this.subId) || DEEP_SKY_WONDERS[3];
      speakText = `${w.name}. ${w.summary}`;
      subHtml = DEEP_SKY_WONDERS.map(x => `<button class="gx-chip ${x.id === w.id ? 'on' : ''}" data-sub="${x.id}">${x.name}</button>`).join('');
      infoHtml = `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <b>${esc(w.name)} (${w.code})</b> <span class="gx-dim" style="display:inline">${w.distLy.toLocaleString()} ly</span>
          <button type="button" class="gx-mini" id="gx-speak" style="margin-left:auto" title="Read aloud">🔊</button>
          ${w.kind === 'pulsar-remnant' ? `<button type="button" class="gx-mini" id="gx-pulsar-snd">${this._pulsarAudio ? '🔇 Mute Pulsar' : '🔊 Pulsar Beat'}</button>` : ''}
        </div>
        <p class="gx-p">${esc(w.summary)}</p>`;
    }

    el.classList.toggle('gx-cockpit-mode', !!(this.flyMode && this.flyCockpit));
    el.classList.toggle('gx-fly-active', !!this.flyMode);
    if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.();
    el.innerHTML = `
      <div class="gx-top">
        <div class="gx-tabs">${tabs.map(([id, l]) => `<button class="gx-tab ${this.view === id ? 'on' : ''}" data-v="${id}">${l}</button>`).join('')}</div>
        <div class="gx-top-acts">
          ${this.interstellarReturn ? `<button type="button" class="gx-home-jump" id="gx-jump-sol">☀ Jump Home to Sol</button>` : ''}
          <button type="button" class="ap-btn land" id="gx-exit">← Return to Sol System</button>
        </div>
      </div>
      <div class="gx-sub">${subHtml}</div>
      ${toastHtml}
      <div class="gx-card">${infoHtml}</div>`;

    el.querySelectorAll('.gx-tab').forEach(b => b.onclick = () => this.setView(b.dataset.v));
    el.querySelectorAll('.gx-chip[data-sub]').forEach(b => b.onclick = () => this.setView(this.view, b.dataset.sub));
    el.querySelectorAll('.gx-chip[data-go]').forEach(b => b.onclick = () => { const [v, s] = b.dataset.go.split(':'); this.setView(v, s); });
    const jumpSol = $('gx-jump-sol');
    if (jumpSol) jumpSol.onclick = () => {
      if (typeof InterstellarJump !== 'undefined' && typeof InterstellarJump.returnToSol === 'function') InterstellarJump.returnToSol();
      else this.exit();
    };
    $('gx-exit').onclick = () => this.exit();
    const spk = $('gx-speak');
    if (spk) spk.onclick = () => { audio?.unlock?.(); speech?.say?.(speakText, { pitch: 1.1 }); };
    const flyBtn = $('gx-fly-toggle');
    if (flyBtn) flyBtn.onclick = () => this.toggleFlyMode();
    const cpBtn = $('gx-cockpit-toggle');
    if (cpBtn) cpBtn.onclick = () => this.toggleFlyCockpit();
    const sysTriv = $('gx-sys-trivia');
    if (sysTriv) sysTriv.onclick = () => this._openExoTrivia(this._exoSys?.id, this._exoSys?.name, this._exoSys?.summary);
    el.querySelectorAll('[data-fly-star]').forEach(b => b.onclick = () => this._flyToBody(this._exoStar));
    el.querySelectorAll('[data-fly-idx]').forEach(b => b.onclick = () => this._flyToBody(this._exoBodies[Number(b.dataset.flyIdx)]));
    el.querySelectorAll('[data-fly-orb]').forEach(b => b.onclick = () => {
      const [rStr, lbl] = b.dataset.flyOrb.split(':');
      this._flyToOrbitPoint(parseFloat(rStr), lbl);
    });
    el.querySelectorAll('[data-land-exo]').forEach(b => b.onclick = () => this._landOnExoplanet(b.dataset.landExo));
    const fbSpk = $('gx-fb-speak');
    if (fbSpk && this._flybyCard) fbSpk.onclick = () => { audio?.unlock?.(); speech?.say?.(this._flybyCard.fact, { pitch: 1.1 }); };
    const fbTriv = $('gx-fb-trivia');
    if (fbTriv && this._flybyCard) fbTriv.onclick = () => this._openExoTrivia(this._flybyCard.sysId, this._flybyCard.title, this._flybyCard.fact);
    const fbCls = $('gx-fb-close');
    if (fbCls) fbCls.onclick = () => { this._flybyCard = null; this._renderHud(); };
    const itCls = $('gx-it-close');
    if (itCls) itCls.onclick = () => { this._inlineTrivia = null; this._renderHud(); };
    el.querySelectorAll('[data-it-ans]').forEach(b => b.onclick = () => {
      if (!this._inlineTrivia || this._inlineTrivia.picked >= 0) return;
      const pick = Number(b.dataset.itAns);
      this._inlineTrivia.picked = pick;
      if (pick === this._inlineTrivia.q.ans) {
        SAVE.crystals = (SAVE.crystals || 0) + 15;
        persistSave();
        updateHudReadouts?.();
        audio?.crystal?.(true);
      } else {
        audio?.tone?.(220, { type: 'sawtooth', dur: 0.14, vol: 0.06 });
      }
      speech?.say?.(this._inlineTrivia.q.explain, { pitch: 1.08 });
      this._renderHud();
    });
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
