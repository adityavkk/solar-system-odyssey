// ============================================================================
// 35-v12-cosmic-events.js — Solar System Odyssey v12.0 Cosmic Events Engine
//   A. Real-Time Solar Eclipse Volumetric Umbral Cone, Amber-Penumbra Earth
//      Shadow Decal & One-Tap Eclipse Alignment (jumpToSolarEclipse / restore)
//   B. Atmospheric Entry & Aerobraking Plasma Bow-Shock Heat-Shield FX,
//      Ionization Spark Trail, Diegetic Thermal Pill & Procedural Plasma Roar
//   C. Live Flyable & Microgravity-Landable Bilobed Comet Nucleus
//      (67P / Churyumov–Gerasimenko & Halley) with Animated Sun-Facing
//      Cryo-Jets, Glowing Cyan Coma & Strictly Anti-Solar Twin Ion/Dust Tails
//
// Zero new persistent HUD buttons · Zero WebGL geometry/texture leaks
// Exposes window.CosmicEvents
// ============================================================================

const CosmicEvents = (() => {
  const DEG2RAD = Math.PI / 180;
  const TWO_PI = Math.PI * 2;
  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const _lerp = (a, b, t) => a + (b - a) * t;
  const _smoothstep = (e0, e1, x) => {
    const t = _clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const _markShared = obj => (typeof markShared === 'function' ? markShared(obj) : obj);
  const _esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  ));

  // Shared local time uniform fallback if GLOBAL_TIME is not yet defined
  const _localTime = { value: 0 };
  function _timeUniform() {
    return typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : _localTime;
  }
  function _sunUniform() {
    return typeof PLANET_SUN !== 'undefined' ? PLANET_SUN : { value: new THREE.Vector4(0, 0, 0, 1) };
  }

  // Pre-allocated zero-GC scratch math objects
  const _vSun = new THREE.Vector3();
  const _vMoon = new THREE.Vector3();
  const _vEarth = new THREE.Vector3();
  const _vSE = new THREE.Vector3();
  const _vSM = new THREE.Vector3();
  const _vME = new THREE.Vector3();
  const _vPerp = new THREE.Vector3();
  const _vHit = new THREE.Vector3();
  const _vHitNorm = new THREE.Vector3();
  const _vMid = new THREE.Vector3();
  const _vNear = new THREE.Vector3();
  const _vSide = new THREE.Vector3();
  const _vToSun = new THREE.Vector3();
  const _vAway = new THREE.Vector3();
  const _vAim = new THREE.Vector3();
  const _vCamP = new THREE.Vector3();
  const _vCamL = new THREE.Vector3();
  const _vUp = new THREE.Vector3(0, 1, 0);
  const _vZ = new THREE.Vector3(0, 0, 1);
  const _qTmp = new THREE.Quaternion();

  // Per-world atmospheric aerobraking thermal & plasma chemistry profiles
  const ENTRY_ATMO_CONFIG = {
    earth:      { name: 'Earth',       peakC: 1640, hot: 0xfff7dc, mid: 0xff8a24, rim: 0x38e4ff, sparkA: 0xffc857, sparkB: 0x5be8ff },
    mars:       { name: 'Mars',        peakC: 1480, hot: 0xffe8cc, mid: 0xff5a28, rim: 0x62d8ff, sparkA: 0xff8844, sparkB: 0x72e4ff },
    venus:      { name: 'Venus',       peakC: 2180, hot: 0xfff8d6, mid: 0xff9d1c, rim: 0xff5418, sparkA: 0xffe070, sparkB: 0xff7728 },
    titan:      { name: 'Titan',       peakC: 1220, hot: 0xfff2c2, mid: 0xf59e28, rim: 0x2de8e0, sparkA: 0xffcf5c, sparkB: 0x45f0e8 },
    trappist1e: { name: 'TRAPPIST-1e', peakC: 1590, hot: 0xfff4da, mid: 0xff7c2e, rim: 0x42d4ff, sparkA: 0xffbe62, sparkB: 0x5ce0ff },
    proxima_b:  { name: 'Proxima b',   peakC: 1760, hot: 0xfff5d8, mid: 0xff6e24, rim: 0x54ecff, sparkA: 0xffaa4c, sparkB: 0x6ef0ff },
    kepler186f: { name: 'Kepler-186f', peakC: 1510, hot: 0xfff0d4, mid: 0xe87a2c, rim: 0x5ad8f8, sparkA: 0xffb868, sparkB: 0x6ee4ff },
    jupiter:    { name: 'Jupiter',     peakC: 2450, hot: 0xfff9e6, mid: 0xff8822, rim: 0x66e0ff, sparkA: 0xffd272, sparkB: 0x7ae8ff },
    saturn:     { name: 'Saturn',      peakC: 1940, hot: 0xfff6dc, mid: 0xff9a36, rim: 0x62dcff, sparkA: 0xffd47a, sparkB: 0x76e4ff },
    uranus:     { name: 'Uranus',      peakC: 1420, hot: 0xeefcff, mid: 0xff9c3b, rim: 0x38bdf8, sparkA: 0xa6f2ff, sparkB: 0xffb85c },
    neptune:    { name: 'Neptune',     peakC: 1560, hot: 0xeefcff, mid: 0xff9438, rim: 0x42c4ff, sparkA: 0x9eeeff, sparkB: 0xffad52 }
  };

  // Lightweight microgravity comet surface spec (shared with SURFACE_SPECS.comet hook)
  const COMET_SURFACE_SPEC = {
    comet_67p: {
      id: 'comet_67p',
      name: '67P / Churyumov–Gerasimenko',
      mode: 'solid',
      gravity: 1.85,
      jumpVel: 7.4,
      skyTop: 0x050c1d,
      skyMid: 0x102448,
      skyHoriz: 0x265484,
      fogColor: 0x142c52,
      fogNear: 75,
      fogFar: 280,
      groundA: 0x3b414d,
      groundB: 0x232730,
      rockCol: 0x4c5464,
      skyProp: 'cometIonSky',
      weather: 'sparkle',
      features: [
        {
          id: 'hathor_neck', name: 'Hathor Cliff & Bilobed Neck', kind: 'cliff',
          x: -32, z: -14, r: 15, h: 10.5, len: 42, w: 11, dir: -0.32, ringR: 4.6,
          col: 0x454d5c, glow: 0x72ecff,
          fact: 'Comet 67P is a "contact binary" shaped like a cosmic rubber duck — two icy lobes joined by the steep 900-meter Hathor cliff!'
        },
        {
          id: 'imhotep_jet', name: 'Imhotep Active Cryo-Jet Vent', kind: 'icedome',
          x: 0, z: -34, r: 14, h: 9.2, geyserVent: true, ringR: 4.6,
          col: 0x78f4ff, glow: 0x55e2ff,
          fact: 'When sunlight warms dark porous pits on 67P, buried water and CO₂ ice sublimate explosively, launching glowing cryo-jets straight into space!'
        },
        {
          id: 'agilkia_philae', name: 'Philae Agilkia Anchor Site', kind: 'lander',
          x: 30, z: -12, r: 10, h: 0, ringR: 4.6,
          col: 0x70f0ff, glow: 0x52ff9b,
          fact: 'In November 2014 ESA’s Philae lander touched down on 67P — gravity is ~100,000× weaker than Earth, so a gentle hop would soar hundreds of meters!'
        }
      ]
    },
    comet: {
      id: 'comet',
      name: "Halley's Comet",
      mode: 'solid',
      gravity: 2.15,
      jumpVel: 7.8
    }
  };

  // Register dedicated Comet 67P surface spec alongside Halley's Comet (zero mutation of SURFACE_SPECS.comet)
  if (typeof SURFACE_SPECS !== 'undefined' && !SURFACE_SPECS.comet_67p) {
    SURFACE_SPECS.comet_67p = Object.assign({}, SURFACE_SPECS.comet || {}, COMET_SURFACE_SPEC.comet_67p);
  }

  // Safe context resolvers
  function _getWorld(ctx) {
    return ctx?.world || (typeof world !== 'undefined' ? world : null);
  }
  function _getScene(ctx, w) {
    return ctx?.scene || w?.scene || (typeof scene !== 'undefined' ? scene : null);
  }
  function _getShip(ctx) {
    return ctx?.ship || (typeof ship !== 'undefined' ? ship : null);
  }
  function _getCamera(ctx) {
    return ctx?.camera || (typeof camera !== 'undefined' ? camera : null);
  }
  function _getGame(ctx) {
    return ctx?.G || (typeof G !== 'undefined' ? G : null);
  }
  function _getAudio(ctx) {
    return ctx?.audio || (typeof audio !== 'undefined' ? audio : null);
  }

  // ==========================================================================
  // Scoped Diegetic CSS Injection (zero persistent HUD buttons!)
  // ==========================================================================
  let _cssInjected = false;
  let _eclipseToastEl = null;
  let _entryPillEl = null;
  let _cometPromptEl = null;

  function _injectCss() {
    if (_cssInjected || typeof document === 'undefined') return;
    _cssInjected = true;
    if (document.getElementById('v12-cosmic-events-css')) return;
    const st = document.createElement('style');
    st.id = 'v12-cosmic-events-css';
    st.textContent = `
      #v12-eclipse-toast {
        position: fixed; left: 50%; bottom: calc(96px + var(--safe-b, 0px));
        transform: translateX(-50%) translateY(10px); z-index: 30;
        display: inline-flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center;
        padding: 8px 12px 8px 14px; border-radius: 999px;
        background: rgba(6, 11, 26, 0.94);
        border: 1px solid rgba(245, 178, 72, 0.72); color: #fff6e5;
        font: 600 13px/1.25 system-ui, -apple-system, sans-serif;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.62), 0 0 24px rgba(245, 166, 56, 0.28);
        opacity: 0; pointer-events: none; max-width: calc(100vw - 24px);
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      #v12-eclipse-toast.compact { padding: 4px 6px; gap: 0; border-color: rgba(110, 231, 255, 0.45); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55); }
      #v12-eclipse-toast.compact #v12-eclipse-msg { display: none; }
      #v12-eclipse-toast.show { opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0); }
      #v12-eclipse-toast.hidden { display: none !important; }
      #v12-eclipse-restore {
        min-height: 36px; padding: 6px 13px; border-radius: 999px; cursor: pointer;
        border: 1px solid rgba(110, 231, 255, 0.72);
        background: rgba(18, 48, 82, 0.88); color: #e8f8ff;
        font: 700 12px/1 var(--font-mono, ui-monospace, monospace); letter-spacing: 0.2px;
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
      }
      #v12-eclipse-restore:hover { background: rgba(34, 88, 138, 0.96); border-color: #ffd166; color: #fff; }
      #v12-eclipse-restore:active { transform: scale(0.96); }
      body.touch-ui #v12-eclipse-restore { min-height: 44px; padding: 10px 16px; font-size: 13px; }

      #v12-entry-pill {
        position: fixed; left: 50%; top: calc(132px + var(--safe-t, 0px));
        transform: translateX(-50%); z-index: 27; pointer-events: none;
        display: inline-flex; align-items: center; gap: 10px;
        padding: 7px 16px; border-radius: 999px;
        background: rgba(24, 9, 4, 0.86); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1.5px solid rgba(255, 144, 48, 0.82); color: #fff1d6;
        font: 700 12px/1.2 var(--font-mono, ui-monospace, monospace); letter-spacing: 0.45px;
        box-shadow: 0 0 24px rgba(255, 120, 32, 0.44), 0 8px 20px rgba(0, 0, 0, 0.52);
        white-space: nowrap; max-width: calc(100vw - 24px);
        transition: border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease, color 0.25s ease;
      }
      #v12-entry-pill.chute {
        background: rgba(6, 24, 34, 0.88);
        border-color: rgba(74, 214, 154, 0.84);
        color: #dcfef0;
        box-shadow: 0 0 22px rgba(74, 214, 154, 0.36), 0 8px 20px rgba(0, 0, 0, 0.52);
      }
      #v12-entry-pill .v12-heat-bar {
        width: 48px; height: 6px; border-radius: 99px; background: rgba(255,255,255,0.16); overflow: hidden;
      }
      #v12-entry-pill .v12-heat-bar i {
        display: block; height: 100%; width: 0%; border-radius: 99px;
        background: linear-gradient(90deg, #ffd166, #ff7a1c, #ff3b1c);
      }
      #v12-entry-pill.chute .v12-heat-bar i {
        background: linear-gradient(90deg, #38bdf8, #4ad69a);
      }
      #v12-entry-pill.hidden { display: none !important; }

      #v12-comet-prompt {
        position: fixed; left: 50%; bottom: calc(162px + var(--safe-b, 0px));
        transform: translateX(-50%); z-index: 22;
        min-height: 44px; padding: 9px 18px; border-radius: 999px; cursor: pointer;
        background: rgba(6, 18, 36, 0.88); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1.5px solid rgba(110, 231, 255, 0.78); color: #eaf9ff;
        font: 700 13px/1.2 system-ui, -apple-system, sans-serif; letter-spacing: 0.2px;
        box-shadow: 0 0 22px rgba(110, 231, 255, 0.34), 0 8px 22px rgba(0, 0, 0, 0.55);
        white-space: nowrap; max-width: calc(100vw - 24px);
      }
      #v12-comet-prompt:hover { border-color: #ffd166; color: #fff; }
      #v12-comet-prompt.hidden { display: none !important; }
    `;
    document.head.appendChild(st);
  }

  function _ensureEclipseToast() {
    if (typeof document === 'undefined') return null;
    _injectCss();
    if (_eclipseToastEl && _eclipseToastEl.isConnected) return _eclipseToastEl;
    const div = document.createElement('div');
    div.id = 'v12-eclipse-toast';
    div.className = 'hidden';
    div.setAttribute('role', 'status');
    div.setAttribute('aria-live', 'polite');
    div.innerHTML = `<span id="v12-eclipse-msg">🌑 Total Solar Eclipse in Progress — Moon umbra crossing Earth!</span>`
      + `<button type="button" id="v12-eclipse-restore">↺ Return to Live Date</button>`;
    document.body.appendChild(div);
    const btn = div.querySelector('#v12-eclipse-restore');
    if (btn) {
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        api.restoreLiveDate();
      });
    }
    _eclipseToastEl = div;
    return div;
  }

  function _ensureEntryPill() {
    if (typeof document === 'undefined') return null;
    _injectCss();
    if (_entryPillEl && _entryPillEl.isConnected) return _entryPillEl;
    const div = document.createElement('div');
    div.id = 'v12-entry-pill';
    div.className = 'hidden';
    div.setAttribute('aria-live', 'polite');
    div.innerHTML = `<span id="v12-entry-txt">🔥 AEROBRAKING · 1,640°C · HEAT SHIELD NOMINAL</span>`
      + `<span class="v12-heat-bar"><i id="v12-entry-fill"></i></span>`;
    document.body.appendChild(div);
    _entryPillEl = div;
    return div;
  }

  function _ensureCometPrompt() {
    if (typeof document === 'undefined') return null;
    _injectCss();
    if (_cometPromptEl && _cometPromptEl.isConnected) return _cometPromptEl;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'v12-comet-prompt';
    btn.className = 'hidden';
    btn.textContent = '☄ Land on 67P Nucleus · Microgravity (0.00001g)';
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      api.landOnComet('comet_67p');
    });
    document.body.appendChild(btn);
    _cometPromptEl = btn;
    return btn;
  }

  // ==========================================================================
  // A. Real-Time Solar Eclipse Volumetric Umbral Cone & Shadow Decal
  // ==========================================================================
  const _eclipse = {
    scene: null,
    group: null,
    umbraCone: null,
    umbraMat: null,
    penumbraCone: null,
    penumbraMat: null,
    shadowDecal: null,
    decalMat: null,
    alignK: 0,
    totality: false,
    glide: null,       // { startAng, endAng, elapsed, duration }
    savedEpochMs: null,
    savedMoonAngle: null,
    savedTimeRate: null,
    inEclipseJump: false,
    directorFraming: false,
    toastVisible: false
  };

  function _ensureEclipseMeshes(sc) {
    if (!sc) return null;
    if (_eclipse.group) {
      if (_eclipse.group.parent !== sc) sc.add(_eclipse.group);
      return _eclipse.group;
    }

    const grp = new THREE.Group();
    grp.name = 'v12_solar_eclipse_fx';
    grp.visible = false;

    // Reusable unit open cylinder along +Z (z in [0, 1]) tapered in vertex shader (uNearR -> uFarR)
    const coneGeo = _markShared(new THREE.CylinderGeometry(1, 1, 1, 44, 14, true));
    coneGeo.rotateX(Math.PI * 0.5);
    coneGeo.translate(0, 0, 0.5);

    // 1. Soft-edged Dark Volumetric Umbral Shadow Cone
    const umbraMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      fog: false,
      uniforms: {
        uNearR: { value: 5.4 },
        uFarR: { value: 1.9 },
        uLength: { value: 12.0 },
        uAlign: { value: 0.0 },
        uTime: _timeUniform()
      },
      vertexShader: `
        uniform float uNearR;
        uniform float uFarR;
        uniform float uLength;
        varying float vAlong;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          // position.z goes 0 (Moon) -> 1 (Earth) after rotateX(+PI/2) + translateZ(0.5)
          float z = clamp(position.z, 0.0, 1.0);
          vAlong = z;
          float rad = mix(uNearR, uFarR, z);
          vec3 p = vec3(position.x * rad, position.y * rad, z * uLength);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          // Exact tapered cone normal in local space
          float slope = (uNearR - uFarR) / max(uLength, 0.01);
          vec3 nLocal = normalize(vec3(position.x, position.y, slope));
          vNormalW = normalize(mat3(modelMatrix) * nLocal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uAlign;
        uniform float uTime;
        varying float vAlong;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uAlign <= 0.002) discard;
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = abs(dot(N, V));
          // Volumetric thickness peaks through core, feathers softly to zero at grazing silhouette edges
          float vol = pow(ndv, 0.82);
          float startFade = smoothstep(0.0, 0.09, vAlong);
          float endFade = smoothstep(1.0, 0.86, vAlong);
          float dustShimmer = 0.94 + 0.06 * sin(vAlong * 18.0 - uTime * 1.4);
          float alpha = vol * startFade * endFade * uAlign * 0.56 * dustShimmer;
          if (alpha < 0.004) discard;
          // Velvety dark umbral indigo-black core with warm twilight amber edge tint
          float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.2);
          vec3 col = mix(vec3(0.012, 0.018, 0.048), vec3(0.38, 0.20, 0.08), rim * 0.48);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
        }`
    }));
    const umbraCone = new THREE.Mesh(coneGeo, umbraMat);
    umbraCone.frustumCulled = false;
    umbraCone.renderOrder = 3;
    grp.add(umbraCone);

    // 2. Subtle Amber-Gold Penumbral Cone Sheath (soft atmospheric light-bending halo)
    const penumbraMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uNearR: { value: 5.8 },
        uFarR: { value: 4.8 },
        uLength: { value: 12.0 },
        uAlign: { value: 0.0 }
      },
      vertexShader: `
        uniform float uNearR;
        uniform float uFarR;
        uniform float uLength;
        varying float vAlong;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          float z = clamp(position.z, 0.0, 1.0);
          vAlong = z;
          float rad = mix(uNearR, uFarR, z);
          vec3 p = vec3(position.x * rad, position.y * rad, z * uLength);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          float slope = (uNearR - uFarR) / max(uLength, 0.01);
          vec3 nLocal = normalize(vec3(position.x, position.y, slope));
          vNormalW = normalize(mat3(modelMatrix) * nLocal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uAlign;
        varying float vAlong;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uAlign <= 0.002) discard;
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = abs(dot(N, V));
          float edgeBand = smoothstep(0.05, 0.42, ndv) * smoothstep(0.95, 0.35, ndv);
          float axial = smoothstep(0.0, 0.14, vAlong) * smoothstep(1.0, 0.78, vAlong);
          float a = edgeBand * axial * uAlign * 0.16;
          if (a < 0.002) discard;
          vec3 amber = mix(vec3(0.96, 0.64, 0.24), vec3(0.45, 0.56, 0.82), vAlong * 0.35);
          gl_FragColor = vec4(amber * a, a);
        }`
    }));
    const penumbraCone = new THREE.Mesh(coneGeo, penumbraMat);
    penumbraCone.frustumCulled = false;
    penumbraCone.renderOrder = 3;
    grp.add(penumbraCone);

    // 3. Curved Earth-Hemisphere Projected Dark-Umbra / Amber-Penumbra Shadow Decal
    const decalGeo = _markShared(new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.46));
    const decalMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      fog: false,
      uniforms: {
        uMoonPos: { value: new THREE.Vector3() },
        uShadowDir: { value: new THREE.Vector3(0, 0, 1) },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        uUmbraR: { value: 1.9 },
        uPenumbraR: { value: 4.9 },
        uAlign: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uMoonPos;
        uniform vec3 uShadowDir;
        uniform vec3 uSunPos;
        uniform float uUmbraR;
        uniform float uPenumbraR;
        uniform float uAlign;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          if (uAlign <= 0.002) discard;
          vec3 N = normalize(vNormalW);
          vec3 toSun = uSunPos - vWorldPos;
          vec3 L = length(toSun) > 0.001 ? normalize(toSun) : vec3(0.0, 1.0, 0.0);
          // Strictly confine projected shadow decal onto Earth's sunlit hemisphere
          float sunlit = smoothstep(-0.04, 0.16, dot(N, L));
          if (sunlit <= 0.002) discard;

          vec3 rel = vWorldPos - uMoonPos;
          float proj = dot(rel, uShadowDir);
          if (proj <= 0.0) discard;
          vec3 perp = rel - uShadowDir * proj;
          float d = length(perp);

          // Crisp deep-black totality umbra core + warm golden-amber twilight penumbra halo
          float umbraMask = 1.0 - smoothstep(uUmbraR * 0.72, uUmbraR * 1.18, d);
          float penMask = (1.0 - smoothstep(uUmbraR * 0.85, uPenumbraR, d)) * (1.0 - umbraMask * 0.75);
          float amberRing = smoothstep(uUmbraR * 0.65, uUmbraR * 1.18, d) * (1.0 - smoothstep(uUmbraR * 1.22, uPenumbraR * 0.96, d));

          float alpha = clamp((umbraMask * 0.90 + penMask * 0.50) * sunlit * uAlign, 0.0, 0.92);
          if (alpha < 0.004) discard;

          vec3 umbraCol = vec3(0.010, 0.016, 0.042);
          vec3 penDarkCol = vec3(0.075, 0.045, 0.028);
          vec3 amberGlow = vec3(0.86, 0.46, 0.14);
          vec3 col = mix(penDarkCol, umbraCol, umbraMask);
          col = mix(col, amberGlow, clamp(amberRing * 0.68, 0.0, 0.72));
          gl_FragColor = vec4(col, alpha);
        }`
    }));
    const shadowDecal = new THREE.Mesh(decalGeo, decalMat);
    shadowDecal.frustumCulled = false;
    shadowDecal.renderOrder = 2;
    grp.add(shadowDecal);

    sc.add(grp);
    _eclipse.scene = sc;
    _eclipse.group = grp;
    _eclipse.umbraCone = umbraCone;
    _eclipse.umbraMat = umbraMat;
    _eclipse.penumbraCone = penumbraCone;
    _eclipse.penumbraMat = penumbraMat;
    _eclipse.shadowDecal = shadowDecal;
    _eclipse.decalMat = decalMat;
    return grp;
  }

  function _updateEclipse(dt, w, sc) {
    if (!w || !w.bodies || !sc) return;
    const earth = w.bodies.get('earth');
    const moon = w.bodies.get('moon');
    const sun = w.bodies.get('sun');
    if (!earth || !moon) return;

    // 1. Advance optional real-clock eclipse window (zero hand-teleporting of Moon onto ecliptic!)
    if (_eclipse.glide) {
      const gl = _eclipse.glide;
      gl.elapsed += dt;
      const u = _clamp(gl.elapsed / gl.duration, 0, 1);
      const ease = u * u * (3 - 2 * u);
      if (typeof ODYSSEY_CLOCK !== 'undefined' && typeof gl.startUtcMs === 'number' && typeof gl.endUtcMs === 'number') {
        const curUtcMs = _lerp(gl.startUtcMs, gl.endUtcMs, ease);
        ODYSSEY_CLOCK.setUtcMs(curUtcMs);
      }
      if (typeof LivingCosmos !== 'undefined' && LivingCosmos && LivingCosmos._eclipseWatch) {
        LivingCosmos._eclipseWatch.timer = Math.max(LivingCosmos._eclipseWatch.timer || 0, 2.0);
      }
      if (u >= 1) {
        // Hold gracefully right at real totality peak until viewer restores live date or scrubs time
        gl.elapsed = gl.duration * 0.5;
        gl.startUtcMs = gl.peakUtcMs - 4 * 60000;
        gl.endUtcMs = gl.peakUtcMs + 4 * 60000;
      }
    }

    // Read live world positions (zero allocations)
    if (sun?.worldPos) _vSun.copy(sun.worldPos);
    else _vSun.set(0, 0, 0);
    _vEarth.copy(earth.worldPos);
    if (typeof w._syncMoonWorldPos === 'function') {
      w._syncMoonWorldPos(earth, moon);
      _vMoon.copy(moon.worldPos);
    } else {
      _vMoon.set(
        earth.worldPos.x + moon.group.position.x,
        earth.worldPos.y + moon.group.position.y,
        earth.worldPos.z + moon.group.position.z
      );
      moon.worldPos.copy(_vMoon);
    }

    const earthVisScale = earth.tiltPivot?.scale?.x || 1;
    const earthR = (earth.radius || 12.07) * earthVisScale;
    const moonR = (moon.radius || 5.66) * (moon.mesh?.parent?.scale?.x || 1);

    // Honor real 5.145° lunar orbital inclination: solar eclipses only emerge near lunar nodes (|lat| <= 1.65°)
    let trueEclipseNode = true;
    if (typeof ODYSSEY_CLOCK !== 'undefined' && typeof ODYSSEY_CLOCK.moonEclipticPos === 'function') {
      const mp = ODYSSEY_CLOCK.moonEclipticPos(ODYSSEY_CLOCK.jd);
      if (Math.abs(mp.latDeg) > 1.65) trueEclipseNode = false;
    }

    // Sync built-in Earth shader eclipse uniform so surface + clouds stay 100% consistent
    const uE = earth.mesh?.material?.uniforms?.uEclipse;
    const uC = earth.cloudMesh?.material?.uniforms?.uEclipse;
    if (trueEclipseNode) {
      if (uE) uE.value.set(_vMoon.x, _vMoon.y, _vMoon.z, moonR);
      if (uC) uC.value.set(_vMoon.x, _vMoon.y, _vMoon.z, moonR);
    } else {
      if (uE) uE.value.set(0, 0, 0, 0);
      if (uC) uC.value.set(0, 0, 0, 0);
      if (_eclipse.group) _eclipse.group.visible = false;
      _eclipse.alignK = 0;
      _eclipse.totality = false;
      return;
    }

    // Compute live Sun -> Moon -> Earth 3D alignment
    _vSM.subVectors(_vMoon, _vSun);
    const dSM = _vSM.length();
    if (dSM < 1e-3) {
      if (_eclipse.group) _eclipse.group.visible = false;
      _eclipse.alignK = 0;
      _eclipse.totality = false;
      return;
    }
    _vSM.multiplyScalar(1 / dSM); // unit shadow direction Sun -> Moon

    _vME.subVectors(_vEarth, _vMoon);
    const projME = _vME.dot(_vSM); // positive when Moon is strictly between Sun and Earth
    _vSE.subVectors(_vEarth, _vSun);
    const projSE = _vSE.dot(_vSM);
    _vPerp.copy(_vSE).addScaledVector(_vSM, -projSE);
    const perpDist = _vPerp.length();

    const maxAlignDist = earthR + moonR * 1.15;
    const aligned = projME > moonR * 0.25 && perpDist < maxAlignDist;

    if (!aligned) {
      if (_eclipse.group) _eclipse.group.visible = false;
      _eclipse.alignK = 0;
      _eclipse.totality = false;
      return;
    }

    const alignK = 1.0 - _smoothstep(earthR * 0.72, maxAlignDist, perpDist);
    _eclipse.alignK = alignK;
    _eclipse.totality = perpDist < earthR * 0.88;

    if (alignK <= 0.002) {
      if (_eclipse.group) _eclipse.group.visible = false;
      return;
    }

    const grp = _ensureEclipseMeshes(sc);
    if (!grp) return;
    grp.visible = true;

    // Exact ray-sphere intersection of shadow axis onto Earth's outer cloud radius (1.024 * earthR)
    const surfR = earthR * 1.024;
    const ocDotD = -projME; // dot(moon - earth, uSM)
    const disc = ocDotD * ocDotD - (_vME.lengthSq() - surfR * surfR);
    let hitT;
    if (disc >= 0) {
      hitT = Math.max(moonR * 0.5, -ocDotD - Math.sqrt(disc));
      _vHit.copy(_vMoon).addScaledVector(_vSM, hitT);
      _vHitNorm.subVectors(_vHit, _vEarth).normalize();
    } else {
      // Grazing penumbral eclipse on Earth's limb
      _vHitNorm.copy(_vPerp).negate();
      if (_vHitNorm.lengthSq() < 1e-6) _vHitNorm.copy(_vSM).negate();
      else _vHitNorm.normalize();
      _vHit.copy(_vEarth).addScaledVector(_vHitNorm, surfR);
      hitT = Math.max(moonR * 0.5, _vHit.distanceTo(_vMoon));
    }

    // Position volumetric umbral & penumbral cones cleanly from Moon's night limb -> Earth's cloud tops
    const startOff = moonR * 0.52;
    const coneLen = Math.max(1.5, hitT - startOff + earthR * 0.06);
    _vNear.copy(_vMoon).addScaledVector(_vSM, startOff);
    _qTmp.setFromUnitVectors(_vZ, _vSM);

    const umbraFarR = Math.max(1.15, moonR * 0.34);
    const penFarR = Math.max(2.6, moonR * 0.84);

    _eclipse.umbraCone.position.copy(_vNear);
    _eclipse.umbraCone.quaternion.copy(_qTmp);
    _eclipse.umbraMat.uniforms.uNearR.value = moonR * 0.94;
    _eclipse.umbraMat.uniforms.uFarR.value = umbraFarR;
    _eclipse.umbraMat.uniforms.uLength.value = coneLen;
    _eclipse.umbraMat.uniforms.uAlign.value = alignK;

    _eclipse.penumbraCone.position.copy(_vNear);
    _eclipse.penumbraCone.quaternion.copy(_qTmp);
    _eclipse.penumbraMat.uniforms.uNearR.value = moonR * 1.04;
    _eclipse.penumbraMat.uniforms.uFarR.value = penFarR;
    _eclipse.penumbraMat.uniforms.uLength.value = coneLen;
    _eclipse.penumbraMat.uniforms.uAlign.value = alignK;

    // Position spherical-cap projected decal onto Earth's sunlit hemisphere
    _eclipse.shadowDecal.position.copy(_vEarth);
    _eclipse.shadowDecal.scale.setScalar(surfR);
    _eclipse.shadowDecal.quaternion.setFromUnitVectors(_vUp, _vHitNorm);
    _eclipse.decalMat.uniforms.uMoonPos.value.copy(_vMoon);
    _eclipse.decalMat.uniforms.uShadowDir.value.copy(_vSM);
    _eclipse.decalMat.uniforms.uSunPos.value.copy(_vSun);
    _eclipse.decalMat.uniforms.uUmbraR.value = umbraFarR;
    _eclipse.decalMat.uniforms.uPenumbraR.value = penFarR;
    _eclipse.decalMat.uniforms.uAlign.value = alignK;
  }

  const REAL_ECLIPSES = {
    '2027': {
      iso: '2027-08-02T10:07:00Z',
      dateStr: '2027-08-02',
      title: '2 Aug 2027 · Luxor Total Solar Eclipse',
      sub: '6m 23s totality · Moon naturally aligned at the lunar node',
      toast: '🌑 2 Aug 2027 · Luxor Total Solar Eclipse (6m 23s) — Moon umbra crossing Egypt!'
    },
    '2024': {
      iso: '2024-04-08T18:17:00Z',
      dateStr: '2024-04-08',
      title: '8 Apr 2024 · Great North American Eclipse',
      sub: 'Natural 5.145° lunar node crossing across North America',
      toast: '🌑 8 Apr 2024 · Total Solar Eclipse — Moon umbra crossing North America!'
    }
  };

  function jumpToSolarEclipse(ctx = null) {
    const optsObj = (typeof ctx === 'string') ? { eclipse: ctx } : (ctx || null);
    const w = _getWorld(optsObj);
    const sc = _getScene(optsObj, w);
    const g = _getGame(optsObj);
    const sh = _getShip(optsObj);
    const aud = _getAudio(optsObj);
    if (!w || !w.bodies) return false;

    const earth = w.bodies.get('earth');
    const moon = w.bodies.get('moon');
    if (!earth || !moon) return false;

    const reqKey = String(optsObj?.eclipse || optsObj?.date || '').includes('2024') ? '2024' : '2027';
    const ecDef = REAL_ECLIPSES[reqKey];
    const peakUtcMs = Date.parse(ecDef.iso);

    // Save current live ephemeris state once so "Return to Live Date" restores cleanly
    if (!_eclipse.inEclipseJump) {
      _eclipse.savedEpochMs = (typeof ODYSSEY_CLOCK !== 'undefined' && Number.isFinite(ODYSSEY_CLOCK.utcMs))
        ? ODYSSEY_CLOCK.utcMs
        : ((typeof w.simUtcMs === 'number' && Number.isFinite(w.simUtcMs))
          ? w.simUtcMs
          : (w.epochDate instanceof Date ? w.epochDate.getTime() : Date.now()));
      _eclipse.savedMoonAngle = moon.angle;
      _eclipse.savedTimeRate = (typeof solarExtras !== 'undefined' && solarExtras) ? solarExtras.timeRate : 1;
      _eclipse.inEclipseJump = true;
    }

    // Ensure clean spaceflight roam view (exit modals / surface / launch sim / warp / orbit)
    if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit?.(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(true);
    _eclipse.glide = null;
    _eclipse.directorFraming = false;
    if (typeof window !== 'undefined') {
      if (window.CameraDirector?.busy) window.CameraDirector.release?.({ reason: 'replaced', silent: true });
      if (window.ObjectTracker?.active) window.ObjectTracker.release?.({ reason: 'eclipse', silent: true });
      if (window.PlanetariumTour?.active) window.PlanetariumTour.stop?.({ silent: true });
    }
    if (g) {
      if (g.state !== 'run' && typeof startVoyage === 'function') startVoyage(g.diff || 'medium');
      if (g.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
      if (g.phase !== 'roam') { g.phase = 'roam'; g.phaseT = 0; }
      if (g.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
      if (typeof clearAutopilot === 'function') clearAutopilot();
      if (typeof clearTapFly === 'function') clearTapFly();
      if (typeof warpDrive !== 'undefined') warpDrive.cancel?.();
      if (typeof stopOrbit === 'function') stopOrbit(true);
      else if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true);
      if (typeof window !== 'undefined' && window.ObjectTracker?.active) {
        window.ObjectTracker.release?.({ reason: 'eclipse', silent: true });
      }
    }

    // Snap ODYSSEY_CLOCK to the real astronomical eclipse window (starts 24 min before peak totality,
    // gliding naturally through exact totality via Meeus Ch. 47 ELP — ZERO hand-teleporting!)
    const startUtcMs = peakUtcMs - 24 * 60000;
    const endUtcMs = peakUtcMs + 36 * 60000;
    if (typeof ODYSSEY_CLOCK !== 'undefined') {
      ODYSSEY_CLOCK.setUtcMs(startUtcMs);
    }
    if (typeof w.setEpochDate === 'function') {
      w.setEpochDate(new Date(startUtcMs));
    }
    if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
      LivingCosmos.currentDateStr = ecDef.dateStr;
      LivingCosmos.isRealDate = true;
      LivingCosmos._eclipseWatch = { bodyId: 'earth', moonId: 'moon', timer: 14.0, useClock: true };
    }
    if (typeof solarExtras !== 'undefined' && solarExtras) {
      if (solarExtras.timeRate === 0 || solarExtras.timeRate > 5) solarExtras.setTimeRate?.(1, true);
      solarExtras.dateLabel = ecDef.dateStr;
      solarExtras._syncEraUi?.();
    }

    // Smooth real-time clock progression across the actual 60-minute totality passage
    _eclipse.glide = { startUtcMs, endUtcMs, peakUtcMs, elapsed: 0, duration: 14.0 };
    const px = earth.worldPos.x, py = earth.worldPos.y, pz = earth.worldPos.z;

    if (typeof signatures !== 'undefined' && signatures?.update) {
      signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
    }

    // Build & refresh volumetric umbral cone + Earth shadow decal immediately for frame 0
    _updateEclipse(0, w, sc);

    // Frame dramatic 3/4 sunlit vantage showing Moon, volumetric umbral cone, AND Earth's umbra unblocked!
    _vToSun.set(-px, 0, -pz);
    if (_vToSun.lengthSq() < 1e-4) _vToSun.set(1, 0, 0);
    else _vToSun.normalize();
    _vSide.set(-_vToSun.z, 0, _vToSun.x);

    const sunOff = (moon.dist || 17.5) + 28;
    const sideOff = 36;
    const upOff = 11.5;

    if (g && g.pos) {
      g.pos.set(
        px + _vToSun.x * (sunOff + 6) + _vSide.x * (sideOff + 4),
        py + upOff + 1.5,
        pz + _vToSun.z * (sunOff + 6) + _vSide.z * (sideOff + 4)
      );
      g.alt = g.pos.y;
      g.speed = 0;
      g.yawVel = 0;
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
        V5Flight._wThrottle = 0;
        V5Flight._orbitSeedU = 0;
        V5Flight._orbitSeedKmS = 0;
      }
      _vAim.set(
        _lerp(px, moon.worldPos.x, 0.22),
        _lerp(py, moon.worldPos.y, 0.22),
        _lerp(pz, moon.worldPos.z, 0.22)
      );
      g.heading = Math.atan2(px - g.pos.x, pz - g.pos.z);
      const dx = g.pos.x - _vAim.x, dy = g.pos.y - _vAim.y, dz = g.pos.z - _vAim.z;
      const horiz = Math.max(1, Math.hypot(dx, dz));
      g.camAz = Math.atan2(dx, dz);
      g.camEl = _clamp(Math.atan2(dy, horiz), -0.5, 0.5);
      g.camDist = 5.4;
      g.camAzVel = 0;
      g.camElVel = 0;
      g.camFollowSoft = false;
      g.camReady = false;
      if (sh?.root) {
        sh.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
        sh.setPilotVisible?.(true);
        sh.root.position.copy(g.pos);
        sh.root.rotation.set(0, g.heading, 0);
      }
      if (typeof astronaut !== 'undefined' && astronaut?.root) astronaut.root.visible = false;
      if (typeof selectTarget === 'function') selectTarget('world', 'earth', true);
      if (typeof updateControlVisibility === 'function') updateControlVisibility();
    }

    if (typeof window !== 'undefined' && window.CameraDirector && typeof window.CameraDirector.frame === 'function') {
      const rE = earth.radius || 12.07;
      _eclipse.directorFraming = true;
      window.CameraDirector.frame({
        shipAlpha: 0,
        duration: 11.0,
        fov: 44,
        caption: ecDef.title,
        sub: ecDef.sub,
        camPos: elapsed => {
          const p = earth.worldPos;
          _vToSun.set(-p.x, 0, -p.z);
          if (_vToSun.lengthSq() < 1e-4) _vToSun.set(1, 0, 0);
          else _vToSun.normalize();
          _vSide.set(-_vToSun.z, 0, _vToSun.x);
          const sway = Math.sin(elapsed * 0.32) * 3.2;
          return _vCamP.set(
            p.x + _vToSun.x * sunOff + _vSide.x * (sideOff + sway),
            p.y + upOff + Math.sin(elapsed * 0.24) * 1.4,
            p.z + _vToSun.z * sunOff + _vSide.z * (sideOff + sway)
          );
        },
        lookAt: () => {
          const p = earth.worldPos;
          const m = moon.worldPos;
          return _vCamL.set(
            _lerp(p.x, m.x, 0.22),
            _lerp(p.y, m.y, 0.22),
            _lerp(p.z, m.z, 0.22)
          );
        },
        onRelease: relOpts => {
          _eclipse.directorFraming = false;
          if (_eclipseToastEl && _eclipse.toastVisible) {
            _eclipseToastEl.classList.remove('compact');
          }
          if (relOpts?.reason === 'phase' || relOpts?.reason === 'powers10' || relOpts?.reason === 'replaced' || relOpts?.reason === 'comet') return;
          if (!g || g.state !== 'run' || g.phase !== 'roam') return;
          const p = earth.worldPos;
          _vToSun.set(-p.x, 0, -p.z);
          if (_vToSun.lengthSq() < 1e-4) _vToSun.set(1, 0, 0);
          else _vToSun.normalize();
          _vSide.set(-_vToSun.z, 0, _vToSun.x);
          const orbD = rE * 3.0;
          g.pos.set(
            p.x + (_vToSun.x * 0.65 + _vSide.x * 0.76) * orbD,
            p.y + rE * 0.65,
            p.z + (_vToSun.z * 0.65 + _vSide.z * 0.76) * orbD
          );
          g.alt = g.pos.y;
          g.speed = 0;
          g.heading = Math.atan2(p.x - g.pos.x, p.z - g.pos.z);
          if (sh?.root) { sh.root.position.copy(g.pos); sh.root.rotation.set(0, g.heading, 0); }
          if (typeof orbitPilot !== 'undefined' && orbitPilot?.engage) {
            orbitPilot.engage({ kind: 'world', id: 'earth' }, g.pos, w, typeof signatures !== 'undefined' ? signatures : null);
          }
          if (typeof frameSpaceCameraOn === 'function') frameSpaceCameraOn(p, 5.8, 0.22);
          g.camReady = false;
        }
      });
    }

    // Show subtle toast with "↺ Return to Live Date" restore button
    // While CameraDirector's bottom caption bar is active, render compact action-only pill (zero duplicate titles!)
    const toast = _ensureEclipseToast();
    if (toast) {
      const msgEl = toast.querySelector('#v12-eclipse-msg');
      if (msgEl) msgEl.textContent = ecDef.toast;
      toast.classList.toggle('compact', !!_eclipse.directorFraming);
      toast.classList.remove('hidden');
      // Force transition frame
      void toast.offsetWidth;
      toast.classList.add('show');
      _eclipse.toastVisible = true;
    }

    try {
      window.CosmicJournal?.record?.({
        kind: 'eclipse',
        id: 'v12_solar_eclipse',
        title: 'Total Solar Eclipse · Earth–Moon Umbra',
        subtitle: 'Aligned Moon umbra & golden penumbra across Earth',
        worldId: 'earth'
      });
    } catch {}

    aud?.orbitEngage?.();
    if (typeof composer !== 'undefined' && composer) composer.flash = Math.max(composer.flash || 0, 0.14);
    return true;
  }

  function restoreLiveDate(ctx = null) {
    const w = _getWorld(ctx);
    const sc = _getScene(ctx, w);
    const aud = _getAudio(ctx);
    _eclipse.glide = null;
    _eclipse.inEclipseJump = false;
    _eclipse.directorFraming = false;
    _eclipse.toastVisible = false;

    if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
      LivingCosmos._eclipseWatch = null;
    }

    const liveDate = new Date();
    if (typeof ODYSSEY_CLOCK !== 'undefined') {
      ODYSSEY_CLOCK.resetToNow();
    }
    if (w && typeof w.setEpochDate === 'function') {
      w.setEpochDate(liveDate);
    }
    if (typeof LivingCosmos !== 'undefined' && LivingCosmos && typeof LivingCosmos.setRealDate === 'function') {
      LivingCosmos.setRealDate(liveDate, { silent: true, isToday: true });
    }
    if (typeof solarExtras !== 'undefined' && solarExtras && typeof _eclipse.savedTimeRate === 'number') {
      solarExtras.setTimeRate?.(_eclipse.savedTimeRate, true);
    }
    if (typeof signatures !== 'undefined' && signatures?.update) {
      signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
    }
    if (w && sc) _updateEclipse(0, w, sc);

    if (_eclipseToastEl) {
      _eclipseToastEl.classList.remove('show');
      _eclipseToastEl.classList.add('hidden');
    }
    if (typeof window !== 'undefined' && window.CameraDirector?.busy) {
      window.CameraDirector.release?.({ reason: 'restore_date' });
    }
    aud?.tick?.();
    if (typeof showBanner === 'function') {
      showBanner('↺ Restored to Live Real-Time Solar System Ephemeris', 2.8);
    }
    return true;
  }

  // ==========================================================================
  // B. Atmospheric Entry & Aerobraking Heat-Shield FX (Zero Leaks)
  // ==========================================================================
  const _entry = {
    root: null,
    hullAnchor: null,
    bowShock: null,
    bowMat: null,
    machShell: null,
    machMat: null,
    sparks: null,
    sparkMat: null,
    active: false,
    manual: false,
    bodyId: null,
    progress: 0,
    lastManualMs: 0,
    audioRig: null,
    lastNoisePulse: 0
  };

  function _ensureEntryMeshes() {
    if (_entry.root) return _entry.root;
    const root = new THREE.Group();
    root.name = 'v12_aerobraking_fx';
    root.visible = false;

    const hullAnchor = new THREE.Group();
    root.add(hullAnchor);

    // 1. Volumetric Orange-Gold / Cyan Plasma Bow-Shock Shield hugging ship's nose (+Z)
    const bowGeo = _markShared(new THREE.SphereGeometry(2.58, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54));
    const bowMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: _timeUniform(),
        uIntensity: { value: 0.0 },
        uHotCol: { value: new THREE.Color(0xfff7dc) },
        uMidCol: { value: new THREE.Color(0xff8a24) },
        uRimCol: { value: new THREE.Color(0x38e4ff) }
      },
      vertexShader: `
        varying vec3 vLocalDir;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vLocalDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uHotCol;
        uniform vec3 uMidCol;
        uniform vec3 uRimCol;
        varying vec3 vLocalDir;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uIntensity <= 0.004) discard;
          vec3 d = normalize(vLocalDir);
          float nose = clamp(d.y, 0.0, 1.0);
          float ang = atan(d.z, d.x);
          float flow = (1.0 - nose) * 10.5 - uTime * 19.0;
          float s1 = sin(ang * 7.0 + flow + sin(ang * 3.0 - uTime * 7.5) * 1.4) * 0.5 + 0.5;
          float s2 = sin(ang * 13.0 + flow * 1.5 - uTime * 5.2) * 0.5 + 0.5;
          float streaks = 0.50 + 0.50 * (s1 * 0.60 + s2 * 0.40);
          float stag = pow(max(nose, 0.0), 2.5);
          float tailFade = smoothstep(0.02, 0.40, nose);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(clamp(1.0 - abs(dot(normalize(vNormalW), V)), 0.0, 1.0), 1.7);
          float flick = 0.88 + 0.12 * sin(uTime * 42.0 + ang * 5.0);
          float energy = (stag * 1.45 + streaks * tailFade * (0.56 + fres * 0.85)) * uIntensity * flick;

          // Orange-gold incandescent plasma core transitioning into ionized cyan bow-shock rim
          vec3 col = mix(uMidCol, uHotCol, clamp(stag * 1.2 + streaks * stag * 0.35, 0.0, 1.0));
          float ionMask = clamp(fres * 0.72 + smoothstep(0.55, 0.08, nose) * 0.45, 0.0, 1.0);
          col = mix(col, uRimCol, ionMask * 0.58);
          float alpha = clamp(energy * tailFade, 0.0, 0.96);
          gl_FragColor = vec4(col * energy * 1.32, alpha);
        }`
    }));
    const bowShock = new THREE.Mesh(bowGeo, bowMat);
    bowShock.rotation.x = Math.PI * 0.5; // dome apex along ship nose (+Z)
    bowShock.position.set(0, 0.54, 0.82);
    bowShock.scale.set(0.88, 1.08, 0.80);
    bowShock.frustumCulled = false;
    bowShock.renderOrder = 4;
    hullAnchor.add(bowShock);

    // 2. Detached Luminous Ionized Mach Bow-Shock Outer Shell
    const machGeo = _markShared(new THREE.SphereGeometry(2.95, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const machMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: _timeUniform(),
        uIntensity: { value: 0.0 },
        uRimCol: { value: new THREE.Color(0x38e4ff) },
        uMidCol: { value: new THREE.Color(0xff9436) }
      },
      vertexShader: `
        varying vec3 vLocalDir;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vLocalDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uRimCol;
        uniform vec3 uMidCol;
        varying vec3 vLocalDir;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uIntensity <= 0.004) discard;
          vec3 d = normalize(vLocalDir);
          float nose = clamp(d.y, 0.0, 1.0);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(clamp(1.0 - abs(dot(normalize(vNormalW), V)), 0.0, 1.0), 2.1);
          float wave = 0.80 + 0.20 * sin(uTime * 28.0 - nose * 14.0);
          float fade = smoothstep(0.02, 0.36, nose);
          float a = (0.18 + fres * 0.82) * fade * wave * uIntensity * 0.52;
          if (a < 0.003) discard;
          vec3 col = mix(uRimCol, uMidCol, smoothstep(0.35, 0.92, nose) * 0.65);
          gl_FragColor = vec4(col * a * 1.45, a);
        }`
    }));
    const machShell = new THREE.Mesh(machGeo, machMat);
    machShell.rotation.x = Math.PI * 0.5;
    machShell.position.set(0, 0.54, 0.96);
    machShell.scale.set(0.96, 1.18, 0.88);
    machShell.frustumCulled = false;
    machShell.renderOrder = 4;
    hullAnchor.add(machShell);

    // 3. GPU-Animated Trailing Ionization Spark Particles (140 sparks, 0 per-frame allocations!)
    const sparkCount = 140;
    const sPos = new Float32Array(sparkCount * 3);
    const sSeed = new Float32Array(sparkCount * 4);
    for (let i = 0; i < sparkCount; i++) {
      sSeed[i * 4]     = Math.random();                  // lifecycle phase
      sSeed[i * 4 + 1] = Math.random() * TWO_PI;         // azimuthal angle around heat shield
      sSeed[i * 4 + 2] = 0.55 + Math.random() * 0.65;    // radial dispersion
      sSeed[i * 4 + 3] = 0.70 + Math.random() * 0.85;    // speed & color mix
    }
    const sparkGeo = _markShared(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
    const sparkMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: _timeUniform(),
        uIntensity: { value: 0.0 },
        uScale: { value: (typeof window !== 'undefined' ? window.innerHeight : 800) * 0.5 },
        uColA: { value: new THREE.Color(0xffc857) },
        uColB: { value: new THREE.Color(0x5be8ff) }
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uIntensity;
        uniform float uScale;
        varying float vAlpha;
        varying float vMix;
        void main() {
          float life = fract(aSeed.x + uTime * (1.8 + aSeed.w * 1.4));
          // Stream aft along -Z from heat-shield rim, flaring gently in turbulent wake
          float r = (1.15 + life * 1.75) * aSeed.z;
          float ang = aSeed.y + sin(uTime * 6.0 + life * 8.0 + aSeed.y) * 0.22 * life;
          float z = 1.65 - life * 9.8;
          vec3 p = vec3(cos(ang) * r, 0.54 + sin(ang) * r * 0.82, z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vAlpha = smoothstep(0.0, 0.10, life) * pow(max(1.0 - life, 0.0), 1.35) * uIntensity;
          vMix = fract(aSeed.w * 3.7);
          float sz = (0.45 + (1.0 - life) * 0.95) * (0.65 + 0.35 * uIntensity);
          gl_PointSize = clamp(sz * uScale / max(-mv.z, 0.5), 1.5, 42.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying float vAlpha;
        varying float vMix;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          float core = exp(-r2 * 28.0);
          float a = core * vAlpha;
          if (a < 0.006) discard;
          vec3 col = mix(uColA, uColB, smoothstep(0.55, 0.92, vMix));
          col = mix(col, vec3(1.0, 0.98, 0.92), core * 0.55);
          gl_FragColor = vec4(col * a * 1.6, clamp(a, 0.0, 1.0));
        }`
    }));
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    sparks.renderOrder = 4;
    hullAnchor.add(sparks);

    _entry.root = root;
    _entry.hullAnchor = hullAnchor;
    _entry.bowShock = bowShock;
    _entry.bowMat = bowMat;
    _entry.machShell = machShell;
    _entry.machMat = machMat;
    _entry.sparks = sparks;
    _entry.sparkMat = sparkMat;
    return root;
  }

  function _updateEntryAudio(intensity, chutePhase, aud) {
    if (!aud || aud.muted || !aud.running) {
      if (_entry.audioRig && _entry.audioRig.gain && _entry.audioRig.ctx) {
        try {
          _entry.audioRig.gain.gain.setTargetAtTime(0.0001, _entry.audioRig.ctx.currentTime, 0.08);
        } catch {}
      }
      return;
    }
    const targetGain = intensity > 0.02 ? _clamp(intensity * 0.17, 0.0001, 0.20) : 0.0001;
    // Prefer a single persistent zero-leak looping noise + rumble graph on audio.ctx
    if (aud.ctx && aud.noiseBuf && aud.master) {
      try {
        if (!_entry.audioRig) {
          const ctxA = aud.ctx;
          const src = ctxA.createBufferSource();
          src.buffer = aud.noiseBuf;
          src.loop = true;
          const bp = ctxA.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 340;
          bp.Q.value = 0.75;
          const lp = ctxA.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1100;
          const gain = ctxA.createGain();
          gain.gain.value = 0.0001;
          src.connect(bp);
          bp.connect(lp);
          lp.connect(gain);
          gain.connect(aud.master);
          src.start();
          _entry.audioRig = { ctx: ctxA, src, bp, lp, gain };
        }
        const rig = _entry.audioRig;
        const now = rig.ctx.currentTime;
        rig.bp.frequency.setTargetAtTime(chutePhase ? 260 : (280 + intensity * 520), now, 0.12);
        rig.lp.frequency.setTargetAtTime(chutePhase ? 680 : (750 + intensity * 1400), now, 0.12);
        rig.gain.gain.setTargetAtTime(targetGain, now, 0.09);
        return;
      } catch {}
    }
    // Lightweight throttled fallback via audio.noise if raw ctx isn't exposed
    if (intensity > 0.12 && typeof aud.noise === 'function') {
      const nowMs = performance.now();
      if (nowMs - _entry.lastNoisePulse > 340) {
        _entry.lastNoisePulse = nowMs;
        aud.noise({ dur: 0.36, vol: 0.08 * intensity, freq: 380 + intensity * 460, type: 'bandpass', q: 0.8 });
      }
    }
  }

  function updateEntryFX(bodyId, progress, shipGroup = null, cam = null) {
    const id = String(bodyId || '').toLowerCase();
    const cfg = ENTRY_ATMO_CONFIG[id];
    const p = Number(progress);
    const gNow = _getGame(null);
    if (!_entry.manual && gNow && (gNow.state !== 'run' || gNow.phase !== 'descent')) {
      clearEntryFX();
      return false;
    }
    if (!cfg || !Number.isFinite(p) || p < 0 || p >= 1.0) {
      clearEntryFX();
      return false;
    }

    const sh = _getShip(null);
    const parentObj = shipGroup || sh?.root || null;
    const root = _ensureEntryMeshes();
    if (parentObj && root.parent !== parentObj) {
      parentObj.add(root);
    }
    if (sh?.shipBody && (!shipGroup || shipGroup === sh.root)) {
      _entry.hullAnchor.position.copy(sh.shipBody.position);
      _entry.hullAnchor.rotation.copy(sh.shipBody.rotation);
    } else {
      _entry.hullAnchor.position.set(0, 0, 0);
      _entry.hullAnchor.rotation.set(0, 0, 0);
    }

    // Smooth aerobraking thermal curve:
    //   0.00 -> 0.75: fiery plasma bow-shock heat shield (peaking around 0.40)
    //   0.75 -> 0.99: rapid cooling into chutes / powered retro-burn
    const inChutePhase = p >= 0.75;
    const heatIn = _smoothstep(0.02, 0.18, p);
    const heatOut = 1.0 - _smoothstep(0.56, 0.78, p);
    const intensity = _clamp(heatIn * heatOut, 0, 1);

    root.visible = intensity > 0.004;
    if (root.visible) {
      _entry.bowMat.uniforms.uIntensity.value = intensity;
      _entry.bowMat.uniforms.uHotCol.value.setHex(cfg.hot);
      _entry.bowMat.uniforms.uMidCol.value.setHex(cfg.mid);
      _entry.bowMat.uniforms.uRimCol.value.setHex(cfg.rim);

      _entry.machMat.uniforms.uIntensity.value = intensity * 0.95;
      _entry.machMat.uniforms.uRimCol.value.setHex(cfg.rim);
      _entry.machMat.uniforms.uMidCol.value.setHex(cfg.mid);

      _entry.sparkMat.uniforms.uIntensity.value = intensity;
      _entry.sparkMat.uniforms.uColA.value.setHex(cfg.sparkA);
      _entry.sparkMat.uniforms.uColB.value.setHex(cfg.sparkB);
      if (typeof window !== 'undefined') {
        _entry.sparkMat.uniforms.uScale.value = (window.innerHeight || 800) * 0.5;
      }
    }

    // Diegetic thermal telemetry pill (only visible while entering atmosphere)
    const pill = _ensureEntryPill();
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.toggle('chute', inChutePhase);
      const txtEl = pill.querySelector('#v12-entry-txt');
      const fillEl = pill.querySelector('#v12-entry-fill');
      if (inChutePhase) {
        if (txtEl) txtEl.textContent = '🪂 CHUTES / RETRO-BURN · TERMINAL DESCENT';
        if (fillEl) fillEl.style.width = `${Math.round(_clamp((1 - (p - 0.75) / 0.25) * 100, 12, 100))}%`;
      } else {
        const tempC = Math.round(280 + (cfg.peakC - 280) * Math.pow(intensity, 0.78));
        if (txtEl) txtEl.textContent = `🔥 AEROBRAKING · ${tempC.toLocaleString()}°C · HEAT SHIELD NOMINAL`;
        if (fillEl) fillEl.style.width = `${Math.round(_clamp(intensity * 100, 8, 100))}%`;
      }
    }

    // Smooth procedural plasma roar via audio
    _updateEntryAudio(intensity, inChutePhase, _getAudio(null));

    _entry.active = true;
    _entry.bodyId = id;
    _entry.progress = p;
    return true;
  }

  function triggerEntryFX(bodyId, progress, shipGroup = null, cam = null) {
    _entry.manual = true;
    _entry.lastManualMs = performance.now();
    return updateEntryFX(bodyId, progress, shipGroup, cam);
  }

  function clearEntryFX() {
    if (_entry.root) {
      _entry.root.visible = false;
      if (_entry.bowMat) _entry.bowMat.uniforms.uIntensity.value = 0;
      if (_entry.machMat) _entry.machMat.uniforms.uIntensity.value = 0;
      if (_entry.sparkMat) _entry.sparkMat.uniforms.uIntensity.value = 0;
    }
    if (_entryPillEl) {
      _entryPillEl.classList.add('hidden');
      _entryPillEl.classList.remove('chute');
    }
    _updateEntryAudio(0, false, _getAudio(null));
    _entry.active = false;
    _entry.manual = false;
    _entry.bodyId = null;
    _entry.progress = 0;
    return true;
  }

  // ==========================================================================
  // C. Live Flyable & Microgravity-Landable Bilobed Comet 67P/C–G & Halley
  // ==========================================================================
  const _comet67P = {
    built: false,
    scene: null,
    world: null,
    group: null,
    nucleus: null,
    coma: null,
    tailPivot: null,
    ionBeam: null,
    dustVeil: null,
    ionPts: null,
    dustPts: null,
    jetPivot: null,
    jetMat: null,
    jetPts: null,
    orbitTrack: null,
    worldPos: new THREE.Vector3(),
    prevWorldPos: new THREE.Vector3(),
    radius: 1.68,
    activity: 0.90,
    helioAU: 1.38,
    orbitPhase: 0.42, // active inner-system perihelion flank (~1.38 AU between Earth & Mars!)
    def: {
      id: 'comet_67p',
      name: '67P / Churyumov–Gerasimenko',
      shortName: '67P/C–G',
      kind: 'Active Bilobed Comet',
      au: '1.24 – 5.68 AU',
      diameter: '4.3 × 4.1 km bilobed nucleus',
      gravity: '0.0001g',
      temp: '-70 to -20 °C',
      fact: 'Visited by ESA’s Rosetta & Philae lander, 67P is a sculpted rubber-duck contact binary venting active cryo-jets!'
    }
  };

  // Sculpted ESA Rosetta 67P/C–G bilobed "rubber duck" nucleus geometry (48x32 welded seamless sphere)
  function _buildComet67PGeo() {
    const segW = 48, segH = 32;
    const geo = new THREE.SphereGeometry(1, segW, segH);
    const pos = geo.attributes.position;
    const count = pos.count;
    const ventAttr = new Float32Array(count);

    const hash3 = (ix, iy, iz) => {
      const s = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
      return s - Math.floor(s);
    };
    const noise3 = (x, y, z) => {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      let fx = x - ix, fy = y - iy, fz = z - iz;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      fz = fz * fz * (3 - 2 * fz);
      const n000 = hash3(ix, iy, iz),         n100 = hash3(ix + 1, iy, iz);
      const n010 = hash3(ix, iy + 1, iz),     n110 = hash3(ix + 1, iy + 1, iz);
      const n001 = hash3(ix, iy, iz + 1),     n101 = hash3(ix + 1, iy, iz + 1);
      const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
      const nx00 = n000 + (n100 - n000) * fx, nx10 = n010 + (n110 - n010) * fx;
      const nx01 = n001 + (n101 - n001) * fx, nx11 = n011 + (n111 - n011) * fx;
      const nxy0 = nx00 + (nx10 - nx00) * fy, nxy1 = nx01 + (nx11 - nx01) * fy;
      return nxy0 + (nxy1 - nxy0) * fz;
    };
    const fbm3 = (x, y, z) =>
      (noise3(x * 2.5, y * 2.5, z * 2.5) - 0.5) * 0.55 +
      (noise3(x * 5.4 + 9.2, y * 5.4 + 3.1, z * 5.4 + 7.4) - 0.5) * 0.29 +
      (noise3(x * 11.2 + 21.3, y * 11.2 + 14.8, z * 11.2 + 5.6) - 0.5) * 0.16;

    // Sculpted active pits & Rosetta cliff depressions (Imhotep, Hathor, Seth)
    const pits = [
      { dir: [ 0.52,  0.40,  0.75], r: 0.34, depth: 0.17, rim: 0.036 },
      { dir: [-0.58,  0.30,  0.75], r: 0.28, depth: 0.14, rim: 0.030 },
      { dir: [ 0.16, -0.68, -0.71], r: 0.36, depth: 0.15, rim: 0.032 },
      { dir: [-0.42,  0.74, -0.52], r: 0.26, depth: 0.13, rim: 0.025 }
    ].map(c => {
      const l = Math.hypot(c.dir[0], c.dir[1], c.dir[2]) || 1;
      return { x: c.dir[0] / l, y: c.dir[1] / l, z: c.dir[2] / l, r: c.r, depth: c.depth, rim: c.rim };
    });

    const evalDuck = (nx, ny, nz) => {
      // Iconic 67P contact-binary rubber duck profile along Z:
      //   - Large chunky body lobe (nz < -0.05)
      //   - Deep pinched Hathor neck (nz around +0.16)
      //   - Distinct angled smaller duck-head lobe (nz > +0.34)
      const neck = Math.exp(-Math.pow((nz - 0.16) / 0.23, 2));
      const bodyBulge = Math.exp(-Math.pow((nz + 0.52) / 0.48, 2));
      const headBulge = Math.exp(-Math.pow((nz - 0.66) / 0.36, 2));

      const radScale = (0.56 + 0.56 * bodyBulge + 0.32 * headBulge) * (1.0 - 0.54 * neck);
      // Slight upward duck-head tilt & flat Imhotep terrace facet on the body lobe
      const headLiftY = 0.28 * headBulge - 0.06 * bodyBulge;
      const headShiftX = 0.12 * Math.sin(nz * 2.2) + 0.09 * headBulge;

      const fbm = fbm3(nx, ny, nz);
      const terrace = Math.sin((ny * 4.5 + nz * 3.0) + fbm * 2.2) * 0.028;
      let disp = 1.0 + fbm * 0.26 + terrace;

      let ventMask = neck * 0.82; // Hathor neck is famous for concentrated active jets!
      for (let k = 0; k < pits.length; k++) {
        const c = pits[k];
        const dot = _clamp(nx * c.x + ny * c.y + nz * c.z, -1, 1);
        const q = Math.acos(dot) / c.r;
        if (q < 1.0) {
          disp -= c.depth * Math.pow(1.0 - q * q, 1.55);
          ventMask = Math.max(ventMask, Math.sin(q * Math.PI) * 0.95);
        } else if (q < 1.45) {
          const rimB = Math.exp(-Math.pow((q - 1.03) / 0.20, 2));
          disp += c.rim * rimB;
          ventMask = Math.max(ventMask, rimB * 0.65);
        }
      }

      const vx = (nx * 0.96 * radScale + headShiftX) * disp;
      const vy = (ny * 0.84 * radScale + headLiftY) * disp;
      const vz = (nz * 1.42) * disp;
      return [vx, vy, vz, _clamp(ventMask, 0, 1)];
    };

    for (let i = 0; i < count; i++) {
      const ox = pos.getX(i), oy = pos.getY(i), oz = pos.getZ(i);
      const len = Math.hypot(ox, oy, oz) || 1;
      const [vx, vy, vz, vm] = evalDuck(ox / len, oy / len, oz / len);
      pos.setXYZ(i, vx, vy, vz);
      ventAttr[i] = vm;
    }

    // Weld UV seam & poles for 100% seamless silhouette & normal shading
    const stride = segW + 1;
    for (let iy = 0; iy <= segH; iy++) {
      const i0 = iy * stride, iL = i0 + segW;
      pos.setXYZ(iL, pos.getX(i0), pos.getY(i0), pos.getZ(i0));
      ventAttr[iL] = ventAttr[i0];
    }
    const [npx, npy, npz, npv] = evalDuck(0, 1, 0);
    const [spx, spy, spz, spv] = evalDuck(0, -1, 0);
    const southOff = segH * stride;
    for (let ix = 0; ix <= segW; ix++) {
      pos.setXYZ(ix, npx, npy, npz);
      ventAttr[ix] = npv;
      pos.setXYZ(southOff + ix, spx, spy, spz);
      ventAttr[southOff + ix] = spv;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    for (let iy = 1; iy < segH; iy++) {
      const i0 = iy * stride, iL = i0 + segW;
      const nx = norm.getX(i0) + norm.getX(iL);
      const ny = norm.getY(i0) + norm.getY(iL);
      const nz = norm.getZ(i0) + norm.getZ(iL);
      const nl = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i0, nx / nl, ny / nl, nz / nl);
      norm.setXYZ(iL, nx / nl, ny / nl, nz / nl);
    }
    norm.needsUpdate = true;
    geo.setAttribute('aVent', new THREE.Float32BufferAttribute(ventAttr, 1));
    return _markShared(geo);
  }

  function _makeComet67PMat() {
    return _markShared(new THREE.ShaderMaterial({
      uniforms: {
        uSunPos: _sunUniform(),
        uActivity: { value: 0.90 },
        uTime: _timeUniform()
      },
      vertexShader: `
        attribute float aVent;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vVent;
        void main() {
          vLocalPos = position;
          vVent = aVent;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec4 uSunPos;
        uniform float uActivity;
        uniform float uTime;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vVent;

        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
          float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
          return mix(a, b, f.z);
        }

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 toSun = uSunPos.w > 0.5 ? (uSunPos.xyz - vWorldPos) : uSunPos.xyz;
          vec3 L = length(toSun) > 0.001 ? normalize(toSun) : normalize(vec3(0.6, 0.4, 0.7));

          vec3 p = vLocalPos;
          float grit = n3(p * 6.0) * 0.52 + n3(p * 15.0 + 4.2) * 0.30 + n3(p * 30.0 + 11.7) * 0.18;
          float seam = 1.0 - abs(n3(p * 5.6 + vec3(1.8, 4.9, 2.3)) * 2.0 - 1.0);
          float frost = clamp(pow(clamp(seam, 0.0, 1.0), 8.0) * (0.35 + 0.65 * vVent), 0.0, 1.0);

          float ndl = dot(N, L);
          float diff = max(ndl, 0.0);
          float sunFace = smoothstep(-0.08, 0.42, ndl);
          vec3 dustCrust = vec3(0.18, 0.19, 0.22) * (0.52 + grit * 0.68);
          vec3 frostCol = vec3(0.76, 0.94, 1.0);
          vec3 albedo = mix(dustCrust, frostCol, frost * (0.28 + 0.52 * uActivity) * (0.25 + 0.75 * sunFace));

          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 54.0) * frost * (0.25 + 0.55 * uActivity) * sunFace;
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
          vec3 hemi = mix(vec3(0.035, 0.048, 0.072), vec3(0.11, 0.14, 0.20), N.y * 0.5 + 0.5);
          float pulse = 0.88 + 0.12 * sin(uTime * 3.2 + p.z * 5.0);
          vec3 cryoGlow = vec3(0.45, 0.92, 1.0) * frost * uActivity * sunFace * 0.45 * pulse;

          vec3 lit = albedo * (hemi + max((ndl + 0.18) / 1.18, 0.0) * 1.02 + diff * 0.38)
                   + vec3(0.88, 0.97, 1.0) * spec
                   + vec3(0.68, 0.92, 1.0) * fres * (0.22 + 0.34 * uActivity) * (0.28 + 0.72 * sunFace)
                   + cryoGlow;
          gl_FragColor = vec4(lit, 1.0);
        }`
    }));
  }

  function _evalComet67PPos(out, phaseRad) {
    // Inclined active inner-system Keplerian orbit (a = 3.46 AU, e = 0.641, i = 7.04 deg)
    // Kept near perihelion approach (~1.38 AU, cleanly clear of Earth at 1.0 AU & Mars at 1.52 AU!)
    const aAU = 3.462;
    const e = 0.641;
    const nu = phaseRad;
    const rAU = (aAU * (1 - e * e)) / Math.max(0.2, 1 + e * Math.cos(nu));
    const oScale = typeof ORBIT_SCALE !== 'undefined' ? ORBIT_SCALE : 11;
    const rScene = typeof realAUToSceneRadius === 'function'
      ? realAUToSceneRadius(rAU)
      : (74 * oScale * Math.pow(Math.max(0.1, rAU), 0.45));
    const inc = 7.04 * DEG2RAD;
    const node = 50.14 * DEG2RAD;
    const u = 12.78 * DEG2RAD + nu;
    const cosOm = Math.cos(node), sinOm = Math.sin(node);
    const cosU = Math.cos(u), sinU = Math.sin(u);
    const cosI = Math.cos(inc), sinI = Math.sin(inc);
    const xEcl = cosOm * cosU - sinOm * sinU * cosI;
    const yEcl = sinOm * cosU + cosOm * sinU * cosI;
    const zEcl = sinU * sinI;
    if (typeof eclToScene === 'function') {
      eclToScene(xEcl * rScene, yEcl * rScene, zEcl * rScene, out);
    } else {
      out.set(xEcl * rScene, zEcl * rScene, -yEcl * rScene);
    }
    return rAU;
  }

  function _ensureComet67P(w, sc) {
    if (_comet67P.built || !sc) return _comet67P.group;
    _comet67P.built = true;
    _comet67P.scene = sc;
    _comet67P.world = w;

    const group = new THREE.Group();
    group.name = 'v12_comet_67p';
    sc.add(group);

    // 1. Bilobed Rubber-Duck Nucleus Mesh
    const nucGeo = _buildComet67PGeo();
    const nucMat = _makeComet67PMat();
    const nucleus = new THREE.Mesh(nucGeo, nucMat);
    nucleus.userData.bodyId = 'comet_67p';
    nucleus.userData.isComet67P = true;
    group.add(nucleus);

    // 2. Center-Bright Glowing Cyan Coma Halo Billboard
    const comaGeo = _markShared(new THREE.PlaneGeometry(1, 1));
    const comaMat = _markShared(new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: _timeUniform(),
        uActivity: { value: 0.90 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv - 0.5;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
          mv.xy += position.xy * sc;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uActivity;
        varying vec2 vUv;
        void main() {
          float r = length(vUv) * 2.0;
          if (r > 1.0) discard;
          float edge = smoothstep(1.0, 0.20, r);
          float breathe = 0.95 + 0.05 * sin(uTime * 1.8);
          float core = exp(-r * r * 26.0);
          float inner = exp(-r * r * 6.5) * 0.56;
          float halo = exp(-r * 3.4) * 0.34 * edge;
          float a = clamp((core + inner + halo) * uActivity, 0.0, 0.92);
          vec3 col = (vec3(0.84, 0.98, 1.0) * (core * 1.15 + inner * 0.48)
                    + vec3(0.32, 0.86, 1.0) * (inner * 0.58 + halo)) * uActivity * breathe;
          gl_FragColor = vec4(col, a);
        }`
    }));
    const coma = new THREE.Mesh(comaGeo, comaMat);
    coma.scale.setScalar(11.5);
    coma.frustumCulled = false;
    coma.renderOrder = 1;
    group.add(coma);

    // 3. Strictly Anti-Solar Twin Ion + Dust Tails (+Z = strictly away from Sun)
    const tailPivot = new THREE.Group();
    group.add(tailPivot);

    // Volumetric razor-straight Blue Ion Tail cone
    const ionGeo = _markShared(new THREE.CylinderGeometry(3.8, 0.34, 1, 24, 16, true));
    ionGeo.rotateX(Math.PI * 0.5);
    ionGeo.translate(0, 0, 0.5);
    const ionBeamMat = _markShared(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: _timeUniform(), uActivity: { value: 0.90 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uActivity;
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edge = pow(abs(dot(N, V)), 1.3);
          float fade = smoothstep(0.0, 0.05, along) * pow(max(1.0 - along, 0.0), 1.6);
          float ray = (0.64 + 0.36 * sin(vUv.x * 25.1327 + uTime * 2.1 - along * 12.0))
                    * (0.74 + 0.26 * sin(vUv.x * 50.2654 - uTime * 3.1 - along * 19.0));
          float a = fade * edge * ray * uActivity * 0.46;
          if (a < 0.003) discard;
          vec3 col = mix(vec3(0.18, 0.66, 1.0), vec3(0.72, 0.96, 1.0), smoothstep(0.55, 0.02, along));
          gl_FragColor = vec4(col * a * 1.5, clamp(a, 0.0, 0.85));
        }`
    }));
    const ionBeam = new THREE.Mesh(ionGeo, ionBeamMat);
    ionBeam.scale.set(1, 1, 62);
    ionBeam.frustumCulled = false;
    ionBeam.renderOrder = 1;
    tailPivot.add(ionBeam);

    // Volumetric broader curved Golden-White Dust Tail veil
    const dustGeo = _markShared(new THREE.CylinderGeometry(7.6, 0.46, 1, 24, 18, true));
    dustGeo.rotateX(Math.PI * 0.5);
    dustGeo.translate(0, 0, 0.5);
    const dAttr = dustGeo.attributes.position;
    for (let i = 0; i < dAttr.count; i++) {
      const z = dAttr.getZ(i);
      dAttr.setX(i, dAttr.getX(i) + z * z * 9.0);
      dAttr.setY(i, dAttr.getY(i) * 0.72);
    }
    dAttr.needsUpdate = true;
    dustGeo.computeVertexNormals();
    const dustVeilMat = _markShared(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: _timeUniform(), uActivity: { value: 0.90 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uActivity;
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edge = pow(abs(dot(N, V)), 1.45);
          float fade = smoothstep(0.0, 0.07, along) * pow(max(1.0 - along, 0.0), 1.85);
          float wisp = 0.75 + 0.25 * sin(vUv.x * 18.8495 - along * 8.5 - uTime * 1.2);
          float a = fade * edge * wisp * uActivity * 0.30;
          if (a < 0.003) discard;
          vec3 col = mix(vec3(0.95, 0.72, 0.42), vec3(1.0, 0.95, 0.84), smoothstep(0.65, 0.04, along));
          gl_FragColor = vec4(col * a * 1.3, clamp(a, 0.0, 0.65));
        }`
    }));
    const dustVeil = new THREE.Mesh(dustGeo, dustVeilMat);
    dustVeil.scale.set(1, 1, 54);
    dustVeil.frustumCulled = false;
    dustVeil.renderOrder = 1;
    tailPivot.add(dustVeil);

    // GPU Particle Streams for Twin Ion & Dust Tails (reuses buildCometTail if loaded!)
    if (typeof buildCometTail === 'function') {
      const ionPts = buildCometTail('ion', 850);
      const dustPts = buildCometTail('dust', 700);
      if (ionPts.material?.uniforms?.uLen) ionPts.material.uniforms.uLen.value = 64;
      if (dustPts.material?.uniforms?.uLen) dustPts.material.uniforms.uLen.value = 56;
      tailPivot.add(ionPts, dustPts);
      _comet67P.ionPts = ionPts;
      _comet67P.dustPts = dustPts;
    }

    // 4. Animated Sun-Facing Outgassing Cryo-Jets (5 localized sublimation vents + ice-crystal plume particles!)
    const jetPivot = new THREE.Group();
    group.add(jetPivot);

    const jetGeo = _markShared(new THREE.CylinderGeometry(0.76, 0.06, 1.0, 14, 6, true));
    jetGeo.rotateX(Math.PI * 0.5);
    jetGeo.translate(0, 0, 0.5);
    const jetMat = _markShared(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: _timeUniform(), uActivity: { value: 0.90 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform float uActivity;
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float soft = pow(abs(dot(N, V)), 1.1);
          float gush = 0.68 + 0.32 * sin(uTime * 6.5 - along * 14.0 + vUv.x * 12.566);
          float fade = smoothstep(0.0, 0.08, along) * pow(max(1.0 - along, 0.0), 1.65);
          float a = fade * soft * gush * uActivity * 0.65;
          if (a < 0.004) discard;
          vec3 col = mix(vec3(0.46, 0.92, 1.0), vec3(0.95, 0.99, 1.0), smoothstep(0.45, 0.0, along));
          gl_FragColor = vec4(col * a * 1.45, clamp(a, 0.0, 0.90));
        }`
    }));

    const jetSpecs = [
      { pos: [ 0.06,  0.18, 0.78], rot: [ 0.12,  0.08, 0], len: 4.4, rad: 0.92 }, // Hathor neck primary jet
      { pos: [-0.36,  0.26, 0.68], rot: [ 0.22, -0.46, 0], len: 3.4, rad: 0.78 }, // Duck head lobe jet
      { pos: [ 0.34, -0.22, 0.72], rot: [-0.26,  0.42, 0], len: 3.2, rad: 0.74 }, // Imhotep basin jet
      { pos: [ 0.14,  0.48, 0.56], rot: [ 0.44,  0.16, 0], len: 2.8, rad: 0.65 }, // Upper cliff vent
      { pos: [-0.22, -0.34, 0.66], rot: [-0.36, -0.28, 0], len: 2.6, rad: 0.62 }  // Lower scarp vent
    ];
    for (let i = 0; i < jetSpecs.length; i++) {
      const sp = jetSpecs[i];
      const jm = new THREE.Mesh(jetGeo, jetMat);
      jm.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      jm.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
      jm.scale.set(sp.rad, sp.rad, sp.len);
      jm.frustumCulled = false;
      jm.renderOrder = 2;
      jetPivot.add(jm);
    }

    // GPU Cryo-Ice Sublimation Spray Particles streaming sunward from the active vents
    const jCount = 96;
    const jPos = new Float32Array(jCount * 3);
    const jSeed = new Float32Array(jCount * 4);
    for (let i = 0; i < jCount; i++) {
      jSeed[i * 4]     = Math.random();
      jSeed[i * 4 + 1] = Math.random() * TWO_PI;
      jSeed[i * 4 + 2] = 0.18 + Math.random() * 0.82;
      jSeed[i * 4 + 3] = 0.65 + Math.random() * 0.85;
    }
    const jpGeo = _markShared(new THREE.BufferGeometry());
    jpGeo.setAttribute('position', new THREE.BufferAttribute(jPos, 3));
    jpGeo.setAttribute('aSeed', new THREE.BufferAttribute(jSeed, 4));
    const jpMat = _markShared(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: _timeUniform(),
        uActivity: { value: 0.90 },
        uScale: { value: (typeof window !== 'undefined' ? window.innerHeight : 800) * 0.5 }
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime; uniform float uActivity; uniform float uScale;
        varying float vA;
        void main() {
          float life = fract(aSeed.x + uTime * (0.48 * aSeed.w));
          float z = 0.65 + life * 4.8;
          float r = (0.14 + life * 1.45) * aSeed.z;
          vec3 p = vec3(cos(aSeed.y) * r, sin(aSeed.y) * r, z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = smoothstep(0.0, 0.12, life) * (1.0 - life) * uActivity;
          gl_PointSize = clamp((0.35 + life * 0.75) * uScale / max(-mv.z, 0.5), 1.2, 26.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          if (vA <= 0.005) discard;
          float r2 = dot(gl_PointCoord - 0.5, gl_PointCoord - 0.5);
          float a = exp(-r2 * 24.0) * vA * 0.78;
          if (a < 0.005) discard;
          gl_FragColor = vec4(vec3(0.74, 0.97, 1.0) * a * 1.4, a);
        }`
    }));
    const jetPts = new THREE.Points(jpGeo, jpMat);
    jetPts.frustumCulled = false;
    jetPts.renderOrder = 2;
    jetPivot.add(jetPts);

    _comet67P.group = group;
    _comet67P.nucleus = nucleus;
    _comet67P.coma = coma;
    _comet67P.tailPivot = tailPivot;
    _comet67P.ionBeam = ionBeam;
    _comet67P.dustVeil = dustVeil;
    _comet67P.jetPivot = jetPivot;
    _comet67P.jetMat = jetMat;
    _comet67P.jetPts = jetPts;

    // Initialize position & anti-solar tail orientation immediately
    _comet67P.helioAU = _evalComet67PPos(_comet67P.worldPos, _comet67P.orbitPhase);
    _comet67P.prevWorldPos.copy(_comet67P.worldPos);
    group.position.copy(_comet67P.worldPos);
    if (w) w.comet67PRec = _comet67P;
    _orientComet67P();
    return group;
  }

  function _orientComet67P() {
    if (!_comet67P.group || _comet67P.worldPos.lengthSq() <= 1e-4) return;
    _vAway.copy(_comet67P.worldPos).normalize();
    if (_comet67P.tailPivot) {
      _comet67P.tailPivot.quaternion.setFromUnitVectors(_vZ, _vAway);
    }
    if (_comet67P.jetPivot) {
      _vToSun.copy(_vAway).negate();
      _comet67P.jetPivot.quaternion.setFromUnitVectors(_vZ, _vToSun);
    }
  }

  let _cometSteppedFrameT = -999;

  function syncComet67POrbit(dt, w, sc) {
    const _w = w || _getWorld(null);
    const _sc = sc || _getScene(null, _w);
    if (!_sc) return;
    _ensureComet67P(_w, _sc);
    const ft = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
    if (ft >= 0 && ft === _cometSteppedFrameT) return;
    _cometSteppedFrameT = ft;
    // Gentle authentic orbital motion along 67P's inner-system perihelion arc (stepped in lockstep with world.update)
    _comet67P.prevWorldPos.copy(_comet67P.worldPos);
    const rateMul = (typeof solarExtras !== 'undefined' && solarExtras?.speedMul) ? solarExtras.speedMul() : 1;
    if (rateMul > 0 && dt > 0) {
      // Very gentle angular advance so ship approach feels silky smooth while alive
      _comet67P.orbitPhase += dt * 0.00028 * Math.min(rateMul, 40);
      if (_comet67P.orbitPhase > 1.35) _comet67P.orbitPhase = -1.15;
    }
    _comet67P.helioAU = _evalComet67PPos(_comet67P.worldPos, _comet67P.orbitPhase);
    if (_comet67P.group) _comet67P.group.position.copy(_comet67P.worldPos);
  }

  function _updateComet67P(dt, w, sc, g) {
    if (!sc) return;
    _ensureComet67P(w, sc);
    const showComet = !(typeof window !== 'undefined' && window.EngineConfig?.v?.showComet === false);
    if (_comet67P.group) _comet67P.group.visible = showComet;
    if (!showComet) {
      if (_cometPromptEl) _cometPromptEl.classList.add('hidden');
      return;
    }

    syncComet67POrbit(dt, w, sc);
    const rateMul = (typeof solarExtras !== 'undefined' && solarExtras?.speedMul) ? solarExtras.speedMul() : 1;

    // Slow realistic 12.4-hour bilobed nucleus tumble
    if (_comet67P.nucleus && rateMul > 0) {
      _comet67P.nucleus.rotation.y += dt * 0.16;
      _comet67P.nucleus.rotation.x += dt * 0.05;
    }

    // Solar-distance activity (peaks strongly near 1.24..2.0 AU perihelion!)
    const act = _clamp((4.2 - _comet67P.helioAU) / 2.8, 0.35, 1.0);
    _comet67P.activity = act;
    if (_comet67P.nucleus?.material?.uniforms?.uActivity) _comet67P.nucleus.material.uniforms.uActivity.value = act;
    if (_comet67P.coma?.material?.uniforms?.uActivity) _comet67P.coma.material.uniforms.uActivity.value = act;
    if (_comet67P.ionBeam?.material?.uniforms?.uActivity) _comet67P.ionBeam.material.uniforms.uActivity.value = act;
    if (_comet67P.dustVeil?.material?.uniforms?.uActivity) _comet67P.dustVeil.material.uniforms.uActivity.value = act;
    if (_comet67P.jetMat?.uniforms?.uActivity) _comet67P.jetMat.uniforms.uActivity.value = act;
    if (_comet67P.jetPts?.material?.uniforms?.uActivity) _comet67P.jetPts.material.uniforms.uActivity.value = act;

    _orientComet67P();

    // Diegetic proximity microgravity landing prompt ONLY when player flies right up next to 67P!
    const qcOpen = typeof document !== 'undefined'
      && !!document.getElementById('v52-quick-card')
      && !document.getElementById('v52-quick-card').classList.contains('hidden');
    const showProx = !!(g && g.state === 'run' && g.phase === 'roam' && g.pos
      && !g.starChartOpen && !g.challengeOpen && !qcOpen
      && !(typeof launchSim !== 'undefined' && launchSim?.active)
      && !(typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active)
      && g.pos.distanceTo(_comet67P.worldPos) < 24);
    if (showProx) {
      const pr = _ensureCometPrompt();
      if (pr) {
        pr.classList.remove('hidden');
        // Guarantee 0 px^2 collision against #v7-target-chip, #v7-caption-bar & any overlapping bottom pills on Desktop & iPad
        if (typeof window !== 'undefined' && typeof document !== 'undefined') {
          const vw = window.innerWidth || 1440;
          const vh = window.innerHeight || 900;
          let minBottom = 162;
          const halfW = (pr.offsetWidth || 364) * 0.5;
          const pL = vw * 0.5 - halfW - 6;
          const pR = vw * 0.5 + halfW + 6;
          for (const sel of ['#v7-target-chip', '#v7-caption-bar.show', '#space-trivia-pill', '#v9-mystery-toast.on']) {
            const el = document.querySelector(sel);
            if (!el || el.classList.contains('hidden')) continue;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.right > pL && r.left < pR) {
              minBottom = Math.max(minBottom, Math.ceil(vh - r.top + 12));
            }
          }
          const nextB = `calc(${minBottom}px + var(--safe-b, 0px))`;
          if (pr._lastBottom !== nextB) {
            pr._lastBottom = nextB;
            pr.style.bottom = nextB;
          }
        }
      }
    } else if (_cometPromptEl) {
      _cometPromptEl.classList.add('hidden');
    }
  }

  // Cached target descriptors updated in-place so per-frame comet proximity queries allocate zero objects
  const _targetDescHalley = {
    id: 'comet',
    name: "Halley's Comet",
    shortName: 'Halley',
    kind: 'Periodic Comet',
    group: null,
    mesh: null,
    worldPos: null,
    radius: 1.35,
    activity: 0,
    helioAU: 34.9,
    landable: true,
    gravity: '0.0001g',
    surfaceSpec: COMET_SURFACE_SPEC.comet,
    flyTo: () => flyToComet('comet'),
    land: () => landOnComet('comet')
  };
  const _targetDesc67P = {
    id: 'comet_67p',
    name: _comet67P.def.name,
    shortName: _comet67P.def.shortName,
    kind: _comet67P.def.kind,
    group: null,
    mesh: null,
    worldPos: _comet67P.worldPos,
    radius: _comet67P.radius,
    activity: _comet67P.activity,
    helioAU: _comet67P.helioAU,
    landable: true,
    gravity: _comet67P.def.gravity,
    jetsCount: 5,
    surfaceSpec: COMET_SURFACE_SPEC.comet_67p,
    flyTo: () => flyToComet('comet_67p'),
    land: () => landOnComet('comet_67p')
  };

  function _formatTargetDescriptor(which, w) {
    if (which === 'comet' || which === 'halley') {
      const h = w?.cometRec;
      if (!h) return null;
      _targetDescHalley.name = h.def?.name || "Halley's Comet";
      _targetDescHalley.group = h.group;
      _targetDescHalley.mesh = h.mesh;
      _targetDescHalley.worldPos = h.worldPos;
      _targetDescHalley.radius = h.radius || 1.35;
      _targetDescHalley.activity = h.cometaryActivity ?? 0;
      _targetDescHalley.helioAU = h.trueHelioAU ?? 34.9;
      return _targetDescHalley;
    }
    if (!_comet67P.built && w?.scene) _ensureComet67P(w, w.scene);
    if (!_comet67P.group) return null;
    _targetDesc67P.group = _comet67P.group;
    _targetDesc67P.mesh = _comet67P.nucleus;
    _targetDesc67P.worldPos = _comet67P.worldPos;
    _targetDesc67P.radius = _comet67P.radius;
    _targetDesc67P.activity = _comet67P.activity;
    _targetDesc67P.helioAU = _comet67P.helioAU;
    return _targetDesc67P;
  }

  function getCometTarget(preferredId = null, ctx = null) {
    const w = _getWorld(ctx);
    const sc = _getScene(ctx, w);
    if (!_comet67P.built && sc) _ensureComet67P(w, sc);
    if (preferredId === 'comet' || preferredId === 'halley') {
      return _formatTargetDescriptor('comet', w);
    }
    if (preferredId === 'comet_67p' || preferredId === '67p') {
      return _formatTargetDescriptor('comet_67p', w);
    }
    // Default: return 67P/C-G unless ship is currently closer to Halley's Comet
    const g = _getGame(ctx);
    const t67 = _formatTargetDescriptor('comet_67p', w);
    const tHalley = _formatTargetDescriptor('comet', w);
    if (g?.pos && t67?.worldPos && tHalley?.worldPos) {
      const d67 = g.pos.distanceTo(t67.worldPos);
      const dH = g.pos.distanceTo(tHalley.worldPos);
      if (dH < d67 && dH < 60) return tHalley;
    }
    return t67 || tHalley || null;
  }

  function getCometTargets(ctx = null) {
    const w = _getWorld(ctx);
    const sc = _getScene(ctx, w);
    if (!_comet67P.built && sc) _ensureComet67P(w, sc);
    const list = [];
    const t67 = _formatTargetDescriptor('comet_67p', w);
    const tH = _formatTargetDescriptor('comet', w);
    if (t67) list.push(t67);
    if (tH) list.push(tH);
    return list;
  }

  function flyToComet(cometId = 'comet_67p', ctx = null) {
    const w = _getWorld(ctx);
    const sc = _getScene(ctx, w);
    const g = _getGame(ctx);
    const sh = _getShip(ctx);
    const aud = _getAudio(ctx);
    const tgt = getCometTarget(cometId, ctx);
    if (!tgt || !tgt.worldPos) return false;

    if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit?.(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(true);
    _eclipse.glide = null;
    _eclipse.directorFraming = false;
    if (typeof window !== 'undefined') {
      if (window.CameraDirector?.busy) window.CameraDirector.release?.({ reason: 'comet', silent: true });
      if (window.ObjectTracker?.active) window.ObjectTracker.release?.({ reason: 'comet', silent: true });
      if (window.PlanetariumTour?.active) window.PlanetariumTour.stop?.({ silent: true });
    }
    if (g) {
      if (g.state !== 'run' && typeof startVoyage === 'function') startVoyage(g.diff || 'medium');
      if (g.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
      if (g.phase !== 'roam') { g.phase = 'roam'; g.phaseT = 0; }
      if (g.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
      if (typeof clearAutopilot === 'function') clearAutopilot();
      if (typeof clearTapFly === 'function') clearTapFly();
      if (typeof warpDrive !== 'undefined') warpDrive.cancel?.();
      if (typeof stopOrbit === 'function') stopOrbit(true);
      else if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();

      // Park ship cleanly on the sunlit 3/4 flank framing the entire bilobed nucleus, cryo-jets & twin anti-solar tails
      // completely unobstructed by the frigate on both Desktop (clean side separation) & iPad Portrait (clean vertical separation)!
      _vToSun.copy(tgt.worldPos).negate();
      if (_vToSun.lengthSq() < 1e-4) _vToSun.set(1, 0, 0);
      else _vToSun.normalize();
      _vSide.set(-_vToSun.z, 0, _vToSun.x);

      const isPortrait = typeof window !== 'undefined' && window.innerWidth < window.innerHeight;
      const standOff = Math.max(isPortrait ? 10.2 : 9.4, (tgt.radius || 1.65) * (isPortrait ? 6.2 : 5.8));
      const yOffset = isPortrait ? -3.45 : standOff * 0.06;
      g.pos.set(
        tgt.worldPos.x + _vToSun.x * (standOff * 0.52) + _vSide.x * (standOff * 0.85),
        tgt.worldPos.y + yOffset,
        tgt.worldPos.z + _vToSun.z * (standOff * 0.52) + _vSide.z * (standOff * 0.85)
      );
      g.alt = g.pos.y;
      g.speed = 0;
      g.yawVel = 0;
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
        V5Flight._wThrottle = 0;
        V5Flight._orbitSeedU = 0;
        V5Flight._orbitSeedKmS = 0;
      }
      // Angle heading along a graceful sunlit flyby pass (+0.54 rad -> ~5.0 u miss on desktop, ~5.9 u on iPad)
      // so holding W sweeps smoothly past the active cryo-jets well outside both the head-on brake cone & solid nucleus!
      g.heading = Math.atan2(tgt.worldPos.x - g.pos.x, tgt.worldPos.z - g.pos.z) + 0.54;
      if (sh?.root) {
        sh.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
        sh.setPilotVisible?.(true);
        sh.root.position.copy(g.pos);
        sh.root.rotation.set(0, g.heading, 0);
      }
      if (typeof astronaut !== 'undefined' && astronaut?.root) astronaut.root.visible = false;
      if (typeof document !== 'undefined') {
        document.getElementById('v52-quick-card')?.classList.add('hidden');
      }
      if (typeof frameSpaceCameraOn === 'function') {
        frameSpaceCameraOn(tgt.worldPos, isPortrait ? 5.6 : 5.4, isPortrait ? 0.01 : 0.16, isPortrait ? -0.06 : -0.60);
      }
      g.camReady = false;
      if (tgt.id === 'comet_67p') {
        _comet67P.prevWorldPos.copy(_comet67P.worldPos);
        _cometSteppedFrameT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
      }
      g._soiStepX = 0; g._soiStepY = 0; g._soiStepZ = 0; g._soiStepT = -1;
      if (typeof eveHud !== 'undefined' && eveHud) {
        if (eveHud._prevShipPos) eveHud._prevShipPos.copy(g.pos);
        if (eveHud._adjPrevPos) eveHud._adjPrevPos.copy(g.pos);
        eveHud._hasPrevShipPos = true;
        eveHud._emaSpeedKms = 0;
        eveHud._lastTrueSpeedKms = 0;
        eveHud._lastSpeedFrameT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
        eveHud._captureEaseT = 0;
        const slBox = typeof document !== 'undefined' ? document.getElementById('hud-scale-lens-box') : null;
        if (slBox) slBox.classList.add('hidden');
        eveHud.updateShipHud?.();
      }
      if (typeof updateControlVisibility === 'function') updateControlVisibility();
    }
    if (sc && tgt.id === 'comet_67p') _orientComet67P();
    _syncEclipseToast(w, g, _getCamera(ctx));
    aud?.warpExit?.();
    if (typeof showBanner === 'function') {
      showBanner(`☄ <b>${_esc(tgt.name)}</b> · Inspecting active sun-facing cryo-jets &amp; anti-solar tails!`, 4.4);
    }
    return true;
  }

  function landOnComet(cometId = null, ctx = null) {
    const w = _getWorld(ctx);
    const g = _getGame(ctx);
    const aud = _getAudio(ctx);
    const tgt = getCometTarget(cometId, ctx);
    const is67P = !tgt || tgt.id === 'comet_67p';
    const specCfg = is67P ? COMET_SURFACE_SPEC.comet_67p : COMET_SURFACE_SPEC.comet;

    if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit?.(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(true);
    if (_cometPromptEl) _cometPromptEl.classList.add('hidden');
    if (g && g.state !== 'run' && typeof startVoyage === 'function') {
      startVoyage(g.diff || 'medium');
    }

    // Ensure Comet 67P has its own dedicated SURFACE_SPECS entry (Hathor Cliff, Imhotep Vent, Philae Agilkia)
    if (typeof SURFACE_SPECS !== 'undefined' && !SURFACE_SPECS.comet_67p) {
      SURFACE_SPECS.comet_67p = Object.assign({}, SURFACE_SPECS.comet || {}, COMET_SURFACE_SPEC.comet_67p);
    }

    // Resolve comet base: 67P uses bodyId 'comet_67p' so getBodyMeta, Kokoro touchdown narration,
    // SURFACE_SPECS.comet_67p landmarks, and NasaMediaArchive all match Comet 67P cleanly!
    const halleyBase = typeof findBaseByBody === 'function' ? findBaseByBody('comet') : null;
    const targetBodyId = is67P ? 'comet_67p' : 'comet';
    let base = is67P
      ? {
          bodyId: 'comet_67p',
          mission: Object.assign(
            {},
            halleyBase?.mission || { word: 'comet', species: 'cometcat', questions: [] },
            {
              bodyId: 'comet_67p',
              friendName: 'Philae-Bot',
              title: '67P / Churyumov–Gerasimenko',
              landmark: 'Active Outgassing Cryo-Jets'
            }
          )
        }
      : halleyBase;
    if (!base) {
      base = {
        bodyId: targetBodyId,
        mission: {
          bodyId: targetBodyId,
          word: 'comet',
          friendName: is67P ? 'Philae-Bot' : 'Tail-Kit',
          species: 'cometcat',
          title: is67P ? '67P / Churyumov–Gerasimenko' : "Halley's Comet",
          landmark: is67P ? 'Active Outgassing Cryo-Jets' : 'Anti-Sunward Ion & Dust Tails',
          questions: []
        }
      };
    }

    if (typeof enterPlanetSurface === 'function') {
      enterPlanetSurface(base);
    } else if (typeof surface !== 'undefined' && surface?.enter) {
      surface.enter(targetBodyId, base.mission, typeof SAVE !== 'undefined' ? SAVE.look : null);
    } else {
      return false;
    }

    // Keep surface HUD world name consistent with getBodyMeta('comet_67p') ("Comet 67P", zero truncation or mid-visit rename)
    if (typeof showBanner === 'function') {
      const nm = is67P ? 'Comet 67P / Churyumov–Gerasimenko' : "Halley's Comet";
      showBanner(`☄ <b>${nm}</b> · Microgravity Touchdown (0.00001g) — Anchors Locked! Leap across active cryo-jets!`, 4.6);
    }
    try {
      window.CosmicJournal?.record?.({
        kind: 'discover',
        id: is67P ? 'v12_comet_67p_landing' : 'v12_halley_landing',
        title: is67P ? 'Touchdown on Comet 67P/C–G' : "Touchdown on Halley's Comet",
        subtitle: 'Microgravity comet nucleus expedition (0.00001g)',
        worldId: targetBodyId
      });
    } catch {}
    aud?.land?.();
    return true;
  }

  function _syncEclipseToast(w, g, cam) {
    if (!_eclipseToastEl || !_eclipse.inEclipseJump) return;
    const inRoam = !!(g && g.state === 'run' && g.phase === 'roam'
      && !(typeof launchSim !== 'undefined' && launchSim?.active)
      && !(typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active));
    let nearEarth = false;
    if (inRoam) {
      const framingEclipse = !!(_eclipse.directorFraming && typeof window !== 'undefined' && window.CameraDirector?.busy);
      if (framingEclipse) {
        nearEarth = true;
      } else {
        const earthPos = w?.bodies?.get?.('earth')?.worldPos || null;
        const refPos = g?.pos || cam?.position || null;
        if (earthPos && refPos) {
          const dx = refPos.x - earthPos.x;
          const dy = refPos.y - earthPos.y;
          const dz = refPos.z - earthPos.z;
          nearEarth = (dx * dx + dy * dy + dz * dz) <= (220 * 220);
        }
      }
    }
    const shouldShow = inRoam && nearEarth;
    if (shouldShow) {
      if (!_eclipse.toastVisible || _eclipseToastEl.classList.contains('hidden')) {
        _eclipseToastEl.classList.remove('hidden');
        void _eclipseToastEl.offsetWidth;
        _eclipseToastEl.classList.add('show');
        _eclipse.toastVisible = true;
      }
    } else if (_eclipse.toastVisible || !_eclipseToastEl.classList.contains('hidden')) {
      _eclipseToastEl.classList.remove('show');
      _eclipseToastEl.classList.add('hidden');
      _eclipse.toastVisible = false;
    }
  }

  // ==========================================================================
  // Main Per-Frame Coordinator Update Hook: CosmicEvents.update(dt, ctx)
  // ==========================================================================
  function update(dt, ctx = null) {
    const safeDt = (typeof dt === 'number' && Number.isFinite(dt) && dt > 0) ? Math.min(dt, 0.1) : 0;
    _localTime.value += safeDt;

    const w = _getWorld(ctx);
    const sc = _getScene(ctx, w);
    const g = _getGame(ctx);
    const sh = _getShip(ctx);
    const cam = _getCamera(ctx);

    // 1. Live Sun -> Moon -> Earth eclipse shadow cone & Earth decal (0 GPU cost when idle!)
    if (w && sc) {
      _updateEclipse(safeDt, w, sc);
    }

    // 2. Live bilobed Comet 67P/C-G + active cryo-jets + strictly anti-solar twin tails
    if (sc) {
      _updateComet67P(safeDt, w, sc, g);
    }

    // 3. Auto-sync Atmospheric Entry Heat-Shield FX during real planetary descents
    //    (respects explicit triggerEntryFX calls and auto-clears cleanly on touchdown/abort!)
    if (g && g.state === 'run' && g.phase === 'descent' && g.curBase?.bodyId) {
      const bId = g.curBase.bodyId;
      if (ENTRY_ATMO_CONFIG[bId]) {
        const dur = Math.max(typeof DESCENT_TIME !== 'undefined' ? DESCENT_TIME : 2.25, 2.75);
        const prog = _clamp((g.phaseT || 0) / dur, 0, 0.995);
        _entry.manual = false;
        updateEntryFX(bId, prog, sh?.root || null, cam);
      } else if (_entry.active && !_entry.manual) {
        clearEntryFX();
      }
    } else if (_entry.active) {
      // Auto-clear non-manual entry FX immediately on touchdown/abort; keep manual triggers unless cleared
      if (!_entry.manual) {
        clearEntryFX();
      }
    }

    // Context-aware eclipse toast: visible in roam within 220 u of Earth (or while CameraDirector frames eclipse);
    // cleanly hidden if player flies far away (e.g. Comet 67P / outer planets) or enters surface/launch/title.
    _syncEclipseToast(w, g, cam);
  }

  function onHalleyEpochUpdate(w, rec) {
    if (w && rec && typeof w._orientCometTails === 'function') {
      w._orientCometTails(rec);
    }
  }

  function getState() {
    return {
      eclipseAligned: _eclipse.alignK > 0.002,
      eclipseAlignK: _eclipse.alignK,
      eclipseTotality: _eclipse.totality,
      inEclipseJump: _eclipse.inEclipseJump,
      entryActive: _entry.active,
      entryBodyId: _entry.bodyId,
      entryProgress: _entry.progress,
      comet67PBuilt: _comet67P.built,
      comet67PPos: _comet67P.worldPos.clone(),
      comet67PActivity: _comet67P.activity
    };
  }

  const api = {
    COMET_SURFACE_SPEC,
    ENTRY_ATMO_CONFIG,
    update,
    jumpToSolarEclipse,
    restoreLiveDate,
    returnToLiveDate: restoreLiveDate,
    updateEntryFX,
    triggerEntryFX,
    clearEntryFX,
    getCometTarget,
    getCometTargets,
    flyToComet,
    landOnComet,
    syncComet67POrbit,
    onHalleyEpochUpdate,
    getState
  };

  if (typeof window !== 'undefined') {
    window.CosmicEvents = api;
  }
  return api;
})();
