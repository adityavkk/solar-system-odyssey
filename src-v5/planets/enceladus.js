// ============================================================================
// planets/enceladus.js — Dedicated Rich Enceladus Cryosphere Module (v12.0)
// Authentic NASA Cassini Enceladus geology, plumes & Saturnian vista:
//   • Brilliant 99%-albedo snow-white cryosphere & glittering diamond-dust drifts
//   • Glowing electric-blue Tiger Stripe sulci canyons (Damascus & Baghdad Sulcus)
//   • 3 active towering supersonic cryovolcano ice plumes with volumetric jets +
//     sparkling snow-crystal fountains delivering a genuine gentle jetpack
//     updraft boost whenever the explorer rides the plumes!
//   • Dramatic Saturn + luminous translucent icy ring arch overhead
//   • Miniature animated Cassini plume-dive spacecraft flythrough tribute
//   • 3 Fog-of-War compliant interactive field sites:
//       1) Tiger Stripe Cryo-Plume Booster (-20, 4.5)
//       2) Cassini Plume-Dive Beacon (16, 4)
//       3) Hydrothermal Vent Sonar (12, -18)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Constants (clear of Spawn (0,13), Ship (11,15), Base (-12,12) & Landmarks) ---
  const POS_BAGHDAD = { x: 33, z: -12 };
  const POS_DAMASCUS = { x: 0, z: -38 };
  const POS_SAMARKAND = { x: -35, z: -14 };

  // 3 Parallel Glowing Electric-Blue Tiger Stripe Sulci Canyons
  const STRIPE_DEFS = [
    { name: 'Damascus Sulcus Rift', x: -14, z: -22, len: 34, w: 3.0, ang: 0.28 },
    { name: 'Baghdad Sulcus Rift',  x: 18,  z: -22, len: 36, w: 3.1, ang: 0.28 },
    { name: 'Cairo Sulcus Branch',  x: -24, z: 2,   len: 24, w: 2.6, ang: 0.28 }
  ];

  // 3 Towering Cryovolcano Ice Plumes anchored along the Tiger Stripes
  // (clear of existing toys [0,-28], [18,-14], [-18,-8])
  const PLUMES = [
    { id: 'damascus_jet', name: 'Damascus Cryo-Jet', x: -14, z: -22, height: 32, plumeR: 5.2, phase: 0.0 },
    { id: 'baghdad_jet',  name: 'Baghdad Cryo-Jet',  x: 18,  z: -22, height: 34, plumeR: 5.4, phase: 1.8 },
    { id: 'cairo_jet',    name: 'Cairo Rim Cryo-Jet', x: -24, z: 2,  height: 28, plumeR: 5.0, phase: 3.6 }
  ];

  // Interactive Field Sites
  const POS_ACT_PLUME = { x: -19.5, z: 5.2 };
  const POS_ACT_CASSINI = { x: 16, z: 4 };
  const POS_ACT_HYDRO = { x: 12, z: -18 };

  // Pre-allocated scratch math objects (ZERO per-frame allocations inside update!)
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  function _clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function _smoothstep(e0, e1, x) {
    const t = _clamp((x - e0) / (e1 - e0 || 1e-5), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function _clearMask(x, z, cx, cz, innerR, outerR) {
    return _smoothstep(innerR, outerR, Math.hypot(x - cx, z - cz));
  }

  // --- Shared Static Geometries (marked shared -> ZERO GPU leaks) ---
  let _SHARED = null;
  function _getShared(markSharedFn) {
    if (_SHARED) return _SHARED;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    // Tall flared supersonic cryo-plume curtain
    const jetPts = [
      new THREE.Vector3(0.45, 0.0, 0),
      new THREE.Vector3(0.75, 0.20, 0),
      new THREE.Vector3(1.25, 0.48, 0),
      new THREE.Vector3(2.15, 0.78, 0),
      new THREE.Vector3(3.35, 1.00, 0)
    ];
    const jetShell = new THREE.LatheGeometry(jetPts, 22);
    jetShell.computeVertexNormals();

    // Sculpted faceted snow-ice ridge block
    const blockBase = new THREE.DodecahedronGeometry(1.0, 1);
    const bp = blockBase.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
      const n = 0.84 + 0.22 * Math.sin(vx * 3.4 + vz * 2.8);
      vx *= n * 1.15;
      vz *= n * 1.05;
      vy = vy < -0.25 ? (-0.25 + (vy + 0.25) * 0.35) : (vy * n * 0.85);
      bp.setXYZ(i, vx, vy + 0.26, vz);
    }
    const snowBoulder = blockBase.toNonIndexed();
    blockBase.dispose();
    snowBoulder.computeVertexNormals();

    // Cassini white parabolic high-gain antenna dish
    const dPts = [];
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      dPts.push(new THREE.Vector3(0.05 + f * 0.9, 0.24 * f * f, 0));
    }
    const cassiniDish = new THREE.LatheGeometry(dPts, 20);
    cassiniDish.computeVertexNormals();

    const flatRing = new THREE.RingGeometry(0.78, 1.0, 40);
    const flatDisc = new THREE.CircleGeometry(1.0, 36);

    _SHARED = {
      jetShell: ms(jetShell),
      snowBoulder: ms(snowBoulder),
      cassiniDish: ms(cassiniDish),
      flatRing: ms(flatRing),
      flatDisc: ms(flatDisc)
    };
    return _SHARED;
  }

  function _makeIceSnowTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      g.addColorStop(0.32, 'rgba(180, 246, 255, 0.90)');
      g.addColorStop(0.68, 'rgba(56, 204, 255, 0.34)');
      g.addColorStop(1.0, 'rgba(30, 145, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  // --- Electric-Blue Tiger Stripe Sulcus Canyon Rift ShaderMaterial ---
  function _makeTigerStripeMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0 },
        uFogColor: { value: new THREE.Color(fogCfg.color) },
        uFogNear: { value: fogCfg.near },
        uFogFar: { value: fogCfg.far }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSurge;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec2 vUv;
        varying vec3 vW;

        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
            mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float wig = (n2(vec2(vUv.x * 14.0, 3.7)) - 0.5) * 0.22;
          float across = abs((vUv.y - 0.5) * 2.0 + wig);
          float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float mask = (1.0 - smoothstep(0.45, 1.0, across)) * endFade;
          if (mask < 0.01) discard;

          // Pulsing electric-blue hydrothermal core inside snow-white sulcus banks
          float ventWave = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 3.4);
          float core = exp(-across * across * 6.5);
          float iceSparkle = pow(n2(vW.xz * 2.2 + vec2(uTime * 0.15, 0.0)), 3.0);

          vec3 snowBank = vec3(0.84, 0.95, 1.0);
          vec3 elecBlue = vec3(0.08, 0.68, 1.0);
          vec3 coreCyan = vec3(0.58, 0.98, 1.0);

          vec3 col = mix(snowBank, elecBlue, smoothstep(0.85, 0.25, across));
          col = mix(col, coreCyan, clamp(core * (0.72 + 0.28 * ventWave + uSurge * 0.65), 0.0, 1.0));
          col += vec3(0.75, 0.96, 1.0) * iceSparkle * 0.45 + elecBlue * uSurge * 0.55;

          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(mask * (0.88 + uSurge * 0.12), 0.0, 0.98));
        }
      `
    });
  }

  // --- Volumetric Supersonic Cryo-Plume Jet ShaderMaterial ---
  function _makeCryoPlumeMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0 }
      },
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
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          float y = vUv.y;
          float env = smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.14, y);
          vec3 V = normalize(cameraPosition - vW);
          float soft = pow(clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 0.68);
          float rise = y * 11.0 - uTime * (5.6 + uBoost * 2.8);
          float jet = 0.50 + 0.30 * sin(rise + vUv.x * 18.85) + 0.20 * cos(rise * 1.6 - vUv.x * 12.56);
          vec3 elecBase = vec3(0.18, 0.82, 1.0);
          vec3 snowMist = vec3(0.94, 0.99, 1.0);
          vec3 col = mix(elecBase, snowMist, smoothstep(0.06, 0.68, y));
          float alpha = env * (0.26 + soft * 0.74) * clamp(jet, 0.20, 1.0) * (0.34 + uBoost * 0.30);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        }
      `
    });
  }

  // --- Luminous Translucent Saturnian Ring Arch Canopy Shader (Overhead Sky Framing) ---
  function _makeSaturnRingArchMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          // Graceful backlit multi-band Saturn translucent icy ring arch across the black sky
          float radial = vUv.y;
          float b1 = exp(-pow((radial - 0.30) / 0.075, 2.0)) * 0.85;
          float b2 = exp(-pow((radial - 0.50) / 0.10, 2.0)) * 1.0;
          float cassiniGap = 1.0 - 0.82 * exp(-pow((radial - 0.65) / 0.032, 2.0));
          float b3 = exp(-pow((radial - 0.78) / 0.085, 2.0)) * 0.72;
          float eRing = exp(-pow((radial - 0.90) / 0.09, 2.0)) * 0.38;
          float bands = (b1 + b2 + b3) * cassiniGap + eRing;
          // Fade softly near horizons so the luminous arch floats seamlessly over Saturn
          float horizFade = smoothstep(-0.02, 0.16, normalize(vW).y);
          float shimmer = 0.88 + 0.12 * sin(vUv.x * 24.0 + uTime * 0.45);
          vec3 ivoryGold = vec3(0.98, 0.90, 0.74);
          vec3 iceBlue = vec3(0.62, 0.88, 1.0);
          vec3 col = mix(ivoryGold, iceBlue, smoothstep(0.66, 0.95, radial));
          float a = bands * horizFade * shimmer * 0.24;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.42));
        }
      `
    });
  }

  // --- Miniature Animated Cassini Spacecraft Tribute ---
  function _buildCassiniCraft(GEO, addPart, sciFiMat, S) {
    const g = new THREE.Group();
    const goldM = sciFiMat(0xf4c246, { roughness: 0.18, metalness: 0.92, env: 1 });
    const whiteM = sciFiMat(0xf4f9ff, { roughness: 0.25, metalness: 0.20, rimColor: 0x9ef0ff, rimStrength: 0.38 });
    const darkM = sciFiMat(0x222c3c, { roughness: 0.42, metalness: 0.72 });

    addPart(g, GEO.cyl, goldM, [0, 0, 0], { scale: [0.52, 1.4, 0.52] });
    const dish = new THREE.Mesh(S.cassiniDish, whiteM);
    dish.position.set(0, 0.82, 0);
    dish.scale.setScalar(0.95);
    g.add(dish);
    // Iconic 11-meter magnetometer boom + 3 RPWS plasma whip antennas
    addPart(g, GEO.cyl, whiteM, [1.85, 0.15, 0], { scale: [0.03, 3.6, 0.03], rot: [0, 0, Math.PI * 0.5] });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      addPart(g, GEO.cyl, darkM, [Math.cos(a) * 1.15, -0.35, Math.sin(a) * 1.15], {
        scale: [0.02, 2.2, 0.02],
        rot: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]
      });
    }
    const scanMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const scanRing = new THREE.Mesh(S.flatRing, scanMat);
    scanRing.rotation.x = -Math.PI * 0.5;
    scanRing.position.y = -0.8;
    scanRing.scale.setScalar(2.4);
    g.add(scanRing);
    return { root: g, scanMat, scanRing };
  }

  function _playEnceladusAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'plume') {
      if (typeof audio.noise === 'function') {
        audio.noise({ dur: 1.6, vol: 0.075, freq: 1150, type: 'bandpass', q: 1.8 });
      }
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        audio.tone(notes[i], { type: 'sine', dur: 0.42, vol: 0.085, at: i * 0.08, echo: true });
      }
    } else if (kind === 'cassini') {
      audio.tone(659.25, { type: 'triangle', dur: 0.32, vol: 0.085, slide: 987.77, echo: true });
      audio.tone(1318.5, { type: 'sine', dur: 0.55, vol: 0.075, at: 0.18, echo: true });
    } else {
      audio.tone(196, { type: 'sine', dur: 1.1, vol: 0.11, slide: 293.66, echo: true });
      audio.tone(587.33, { type: 'sine', dur: 0.6, vol: 0.08, at: 0.2, echo: true });
    }
  }

  registerPlanetModule('enceladus', {
    // 1. Geological Sculpting: Parallel Tiger Stripe sulcus trenches + high-albedo fresh snow drifts
    heightOffset(x, z, baseH, spec) {
      let delta = 0;
      let clear = _clearMask(x, z, 0, 13, 13.5, 20.0);
      clear *= _clearMask(x, z, POS_BAGHDAD.x, POS_BAGHDAD.z, 14.0, 20.0);
      clear *= _clearMask(x, z, POS_DAMASCUS.x, POS_DAMASCUS.z, 14.0, 20.0);
      clear *= _clearMask(x, z, POS_SAMARKAND.x, POS_SAMARKAND.z, 15.0, 21.0);
      clear *= _clearMask(x, z, POS_ACT_PLUME.x, POS_ACT_PLUME.z, 4.0, 8.0);
      clear *= _clearMask(x, z, POS_ACT_CASSINI.x, POS_ACT_CASSINI.z, 4.0, 8.0);
      clear *= _clearMask(x, z, POS_ACT_HYDRO.x, POS_ACT_HYDRO.z, 4.0, 8.0);

      if (clear > 0.002) {
        // Carve crisp Tiger Stripe sulci canyons with twin frosty levees
        for (let i = 0; i < STRIPE_DEFS.length; i++) {
          const st = STRIPE_DEFS[i];
          const ca = Math.cos(st.ang), sa = Math.sin(st.ang);
          const dx = x - st.x, dz = z - st.z;
          const along = dx * ca + dz * sa;
          const across = -dx * sa + dz * ca;
          const halfL = st.len * 0.5;
          if (Math.abs(along) > halfL * 1.15 || Math.abs(across) > 8.5) continue;
          const endM = 1.0 - _smoothstep(halfL * 0.72, halfL * 1.12, Math.abs(along));
          const canyon = -Math.exp(-Math.pow(across / (st.w * 0.56), 2)) * 1.65;
          const banks = (
            Math.exp(-Math.pow((across - st.w * 0.98) / 1.45, 2)) +
            Math.exp(-Math.pow((across + st.w * 0.98) / 1.45, 2))
          ) * 1.12;
          delta += (canyon + banks) * endM * clear;
        }

        // Soft 99%-albedo snow-drift billows across the cryosphere
        const rOrig = Math.hypot(x, z);
        if (rOrig < 100 && typeof fbm2 === 'function') {
          const fade = 1.0 - _smoothstep(70, 98, rOrig);
          delta += fbm2(x * 0.042 + 2.1, z * 0.042 - 1.3, 2) * 0.55 * fade * clear;
        }
      }
      return delta;
    },

    // 2. Brilliant High-Albedo Snow Bounce Under Jet-Black Saturnian Space Sky
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x010308);
        if (u.uMid?.value) u.uMid.value.setHex(0x02050d);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0x040712);
        if (u.uAirless) u.uAirless.value = 1.0;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0xc2e6ff);
        surface.hemi.groundColor.setHex(0x7ca6c4);
        surface.hemi.intensity = 1.32;
        surface._baseHemiInt = 1.32;
      }
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0xbbe4ff);
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x7aa8c8);
    },

    // 3. Build Tiger Stripe Canyons, 3 Active Cryovolcano Plumes, Saturn Ring Arch & 3 Interactables
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20050714) : helpers.rng; // Cassini Enceladus plume discovery!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0x040712,
        near: surface.spec?.fogNear ?? 125,
        far: surface.spec?.fogFar ?? 400
      };

      const steelM = sciFiMat(0xe2eef9, { roughness: 0.18, metalness: 0.84, env: 1, rimColor: 0x70f4ff, rimStrength: 0.42 });
      const goldM = sciFiMat(0xf4c246, { roughness: 0.18, metalness: 0.92, env: 1 });
      const darkM = sciFiMat(0x1f2a3c, { roughness: 0.42, metalness: 0.72 });
      const snowTex = _makeIceSnowTex(helpers.makeCanvasTex);

      const state = {
        stripeMat: null,
        ringArchMat: null,
        plumeBoostT: 0,
        hydroPulse: 0,
        plumeRideCd: 0,
        plumeBannerShown: false,
        plumes: [],
        cassini: null,
        cassiniAng: -0.7,
        cassiniBoostT: 0,
        sonarRings: [],
        sonarT: 0
      };

      // ======================================================================
      // A) LUMINOUS TRANSLUCENT SATURNIAN RING ARCH FRAMING SATURN IN THE SKY
      // ======================================================================
      const ringArchMat = _makeSaturnRingArchMat();
      const ringArchGeo = new THREE.RingGeometry(198, 258, 96, 1, 0, Math.PI * 1.15);
      // Map radial distance into vUv.y so shader bands run cleanly across the arch!
      const rp = ringArchGeo.attributes.position;
      const ruv = ringArchGeo.attributes.uv;
      for (let i = 0; i < rp.count; i++) {
        const rx = rp.getX(i), ry = rp.getY(i);
        const rad = Math.hypot(rx, ry);
        const ang = Math.atan2(ry, rx);
        ruv.setXY(i, ang / (Math.PI * 1.15), _clamp((rad - 198) / 60, 0, 1));
      }
      const ringArch = new THREE.Mesh(ringArchGeo, ringArchMat);
      ringArch.position.set(18, -14, -42);
      ringArch.rotation.set(0.32, -0.14, -0.18);
      ringArch.renderOrder = -6;
      group.add(ringArch);
      state.ringArchMat = ringArchMat;

      // ======================================================================
      // B) GLOWING ELECTRIC-BLUE TIGER STRIPE SULCI CANYONS
      // ======================================================================
      const stripeMat = _makeTigerStripeMat(fogCfg);
      state.stripeMat = stripeMat;

      for (let si = 0; si < STRIPE_DEFS.length; si++) {
        const st = STRIPE_DEFS[si];
        const geo = new THREE.PlaneGeometry(st.len, st.w * 1.75, 24, 3);
        geo.rotateX(-Math.PI * 0.5);
        const pos = geo.attributes.position;
        const ca = Math.cos(st.ang), sa = Math.sin(st.ang);
        for (let k = 0; k < pos.count; k++) {
          const lx = pos.getX(k), lz = pos.getZ(k);
          const wx = st.x + lx * ca - lz * sa;
          const wz = st.z + lx * sa + lz * ca;
          const wy = surface.getHeight(wx, wz) + 0.14;
          pos.setXYZ(k, wx, wy, wz);
        }
        geo.computeVertexNormals();
        const sMesh = new THREE.Mesh(geo, stripeMat);
        sMesh.renderOrder = 3;
        group.add(sMesh);
      }

      // High-albedo snow-white crystalline frost boulders lining the Tiger Stripe levees
      const nBoulders = isTouch ? 42 : 68;
      const snowInst = new THREE.InstancedMesh(S.snowBoulder, rockInstancedMat(0xf0f8ff, { fog: fogCfg }), nBoulders);
      for (let i = 0; i < nBoulders; i++) {
        let x, z, sc;
        if (i < Math.floor(nBoulders * 0.6)) {
          const st = STRIPE_DEFS[i % STRIPE_DEFS.length];
          const side = (i % 2 === 0) ? 1 : -1;
          const u = (rng() - 0.5) * st.len * 0.9;
          const off = side * (st.w * 0.95 + rng() * 1.9);
          const ca = Math.cos(st.ang), sa = Math.sin(st.ang);
          x = st.x + u * ca - off * sa;
          z = st.z + u * sa + off * ca;
          sc = 0.55 + rng() * 1.15;
        } else {
          const a = rng() * Math.PI * 2;
          const rr = 18 + rng() * 60;
          x = Math.cos(a) * rr;
          z = Math.sin(a) * rr - 8;
          sc = 0.65 + rng() * 1.35;
        }
        const clear = helpers.isClear(x, z, 4.6)
          && Math.hypot(x - POS_ACT_PLUME.x, z - POS_ACT_PLUME.z) > 4.2
          && Math.hypot(x - POS_ACT_CASSINI.x, z - POS_ACT_CASSINI.z) > 4.2
          && Math.hypot(x - POS_ACT_HYDRO.x, z - POS_ACT_HYDRO.z) > 4.2;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          _v1.set(x, y - 0.08, z);
          _e.set((rng() - 0.5) * 0.28, rng() * Math.PI * 2, (rng() - 0.5) * 0.28);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.0 + rng() * 0.45), sc * (0.55 + rng() * 0.55), sc * (0.9 + rng() * 0.4));
        }
        _m4.compose(_v1, _q, _v2);
        snowInst.setMatrixAt(i, _m4);
        const br = 0.92 + rng() * 0.14;
        snowInst.setColorAt(i, _col.setRGB(br * 0.94, br * 0.99, Math.min(1.12, br * 1.06)));
      }
      snowInst.instanceMatrix.needsUpdate = true;
      snowInst.instanceColor.needsUpdate = true;
      snowInst.computeBoundingSphere();
      group.add(snowInst);

      // ======================================================================
      // C) 3 TOWERING CRYOVOLCANO ICE PLUMES (WITH JETPACK UPDRAFT BOOST!)
      // ======================================================================
      const ptsPerPlume = isTouch ? 58 : 96;
      for (let pi = 0; pi < PLUMES.length; pi++) {
        const pd = PLUMES[pi];
        const py = surface.getHeight(pd.x, pd.z);
        const pRoot = new THREE.Group();
        pRoot.position.set(pd.x, py, pd.z);
        group.add(pRoot);

        // Glowing electric-blue fissure vent throat disc
        const throatMat = new THREE.MeshBasicMaterial({
          color: 0x38d8ff, transparent: true, opacity: 0.90,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const throat = new THREE.Mesh(S.flatDisc, throatMat);
        throat.rotation.x = -Math.PI * 0.5;
        throat.position.y = 0.22;
        throat.scale.setScalar(1.85);
        pRoot.add(throat);

        // Tall animated volumetric cryo-plume shell
        const plumeMat = _makeCryoPlumeMat();
        const plumeMesh = new THREE.Mesh(S.jetShell, plumeMat);
        plumeMesh.position.y = 0.18;
        plumeMesh.scale.set(1.0, pd.height, 1.0);
        pRoot.add(plumeMesh);

        // Sparkling ice-crystal supersonic fountain particles
        const arr = new Float32Array(ptsPerPlume * 3);
        const cols = new Float32Array(ptsPerPlume * 3);
        const seed = new Float32Array(ptsPerPlume * 4);
        for (let k = 0; k < ptsPerPlume; k++) {
          seed[k * 4] = rng();
          seed[k * 4 + 1] = rng() * Math.PI * 2;
          seed[k * 4 + 2] = 0.24 + rng() * 0.24;
          seed[k * 4 + 3] = 0.35 + rng() * 0.78;
          arr[k * 3 + 1] = seed[k * 4] * pd.height;
          const cyan = k % 3 === 0;
          cols[k * 3] = cyan ? 0.45 : 0.94;
          cols[k * 3 + 1] = cyan ? 0.92 : 0.98;
          cols[k * 3 + 2] = 1.0;
        }
        const pGeo = new THREE.BufferGeometry();
        const posAttr = new THREE.Float32BufferAttribute(arr, 3);
        pGeo.setAttribute('position', posAttr);
        pGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        const pPts = new THREE.Points(pGeo, new THREE.PointsMaterial({
          size: isTouch ? 0.96 : 0.84,
          map: snowTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        pPts.frustumCulled = false;
        pRoot.add(pPts);

        // Fog-of-war compliant ambient badge (zero spoilers on fresh landings!)
        if (typeof helpers.makeBadge === 'function') {
          const b = helpers.makeBadge(pd.name, 0x62f5ff);
          b.position.set(0, 5.0, 0);
          pRoot.add(b);
        }

        state.plumes.push({
          def: pd,
          baseY: py,
          root: pRoot,
          plumeMesh,
          plumeMat,
          throatMat,
          posAttr,
          seed,
          count: ptsPerPlume
        });
      }

      // ======================================================================
      // D) ANIMATED CASSINI PLUME-DIVE SPACECRAFT OVERHEAD
      // ======================================================================
      const cassini = _buildCassiniCraft(GEO, addPart, sciFiMat, S);
      cassini.root.scale.setScalar(1.25);
      cassini.root.position.set(20, 34, -26);
      group.add(cassini.root);
      state.cassini = cassini;
      if (typeof helpers.makeBadge === 'function') {
        const cb = helpers.makeBadge('Cassini Plume Flythrough', 0xffd268);
        cb.position.set(0, 2.5, 0);
        cassini.root.add(cb);
      }

      // ======================================================================
      // E) 3 FOG-OF-WAR COMPLIANT INTERACTIVE FIELD SITES
      // ======================================================================
      // 1) Tiger Stripe Cryo-Plume Booster (-19.5, 5.2)
      const plumeItem = helpers.addInteractable({
        id: 'enceladus_tiger_plume',
        label: 'Boost Tiger-Stripe Plumes',
        badge: 'Tiger Stripe Plume Array',
        x: POS_ACT_PLUME.x,
        z: POS_ACT_PLUME.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 11.0,
        color: 0x62f5ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.plumeBoostT = 14.0;
          st.hydroPulse = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`❄️ <b>Tiger Stripe Eruption!</b> Supersonic water-ice & H₂ plumes surge — ride any jet for a gentle cryo-updraft!${bonus}`, 5.2);
          _playEnceladusAudio(h.audio, 'plume');
        }
      });
      addPart(plumeItem.root, GEO.cyl, darkM, [0, 0.24, 0], { scale: [0.68, 0.42, 0.68] });
      addPart(plumeItem.root, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.12, 2.0, 0.12] });
      addPart(plumeItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f5ff }), [0, 2.42, 0], { scale: 0.64, rot: [Math.PI * 0.5, 0, 0] });

      // 2) Cassini Plume-Dive Beacon (16, 4)
      const casItem = helpers.addInteractable({
        id: 'enceladus_cassini_flythrough',
        label: 'Call Cassini Plume Dive',
        badge: 'Cassini Plume-Dive Beacon',
        x: POS_ACT_CASSINI.x,
        z: POS_ACT_CASSINI.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 10.0,
        color: 0xffd268,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.cassiniBoostT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🛰️ <b>Cassini INMS Flythrough:</b> Tasted salty water, hydrogen gas & complex organics spraying straight into Saturn’s E Ring!${bonus}`, 5.2);
          _playEnceladusAudio(h.audio, 'cassini');
        }
      });
      addPart(casItem.root, GEO.cyl, goldM, [0, 0.24, 0], { scale: [0.68, 0.42, 0.68] });
      addPart(casItem.root, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.10, 2.05, 0.10] });
      const relayDish = new THREE.Mesh(S.cassiniDish, steelM);
      relayDish.position.set(0, 2.38, 0);
      relayDish.rotation.set(-0.4, 0.25, 0);
      relayDish.scale.setScalar(0.74);
      casItem.root.add(relayDish);

      // 3) Hydrothermal Vent Sonar (12, -18)
      const hydroItem = helpers.addInteractable({
        id: 'enceladus_hydrothermal_sonar',
        label: 'Ping Sub-Ice Hydrothermal Vents',
        badge: 'Hydrothermal Vent Sonar',
        x: POS_ACT_HYDRO.x,
        z: POS_ACT_HYDRO.z,
        badgeY: 3.6,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0x38d8ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.sonarT = 1.0;
          st.hydroPulse = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🌊 <b>Seafloor Hydrothermal Vents:</b> Silica nanoparticles prove 90 °C+ hot springs simmer on Enceladus’s hidden ocean floor!${bonus}`, 5.2);
          _playEnceladusAudio(h.audio, 'hydro');
        }
      });
      addPart(hydroItem.root, GEO.cyl, darkM, [0, 0.24, 0], { scale: [0.62, 0.40, 0.62] });
      addPart(hydroItem.root, GEO.cyl, steelM, [0, 1.25, 0], { scale: [0.16, 1.8, 0.16] });
      addPart(hydroItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0x38d8ff }), [0, 2.35, 0], { scale: 0.28 });
      for (let i = 0; i < 3; i++) {
        const rMat = new THREE.MeshBasicMaterial({
          color: 0x62f5ff, transparent: true, opacity: 0.0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const rMesh = new THREE.Mesh(S.flatRing, rMat);
        rMesh.rotation.x = -Math.PI * 0.5;
        rMesh.position.y = 0.22;
        rMesh.visible = false;
        hydroItem.root.add(rMesh);
        state.sonarRings.push({ mesh: rMesh, mat: rMat });
      }

      return state;
    },

    // 4. Per-Frame Animations & Genuine Cryo-Plume Jetpack Updraft Boost
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      if (state.plumeBoostT > 0) state.plumeBoostT = Math.max(0, state.plumeBoostT - dt);
      if (state.hydroPulse > 0) state.hydroPulse = Math.max(0, state.hydroPulse - dt * 0.22);
      if (state.plumeRideCd > 0) state.plumeRideCd = Math.max(0, state.plumeRideCd - dt);
      const boostK = state.plumeBoostT > 0 ? Math.min(1.0, state.plumeBoostT / 2.2) : 0.0;

      if (state.stripeMat) {
        state.stripeMat.uniforms.uTime.value = t * motion;
        state.stripeMat.uniforms.uSurge.value = Math.max(state.hydroPulse, boostK * 0.75);
      }
      if (state.ringArchMat) {
        state.ringArchMat.uniforms.uTime.value = t * motion;
      }

      // Animate all 3 Tiger Stripe cryo-plumes & apply genuine buoyant updraft lift!
      const inDrone = !!surface.drone?.active;
      const px = surface.pos.x, py = surface.pos.y, pz = surface.pos.z;
      const isAirborne = !surface.grounded;

      for (let pi = 0; pi < state.plumes.length; pi++) {
        const p = state.plumes[pi];
        const pulse = 0.88 + 0.12 * Math.sin(t * 2.2 + p.def.phase) + boostK * 0.30;
        const curH = p.def.height * (0.94 + boostK * 0.26);
        p.plumeMesh.scale.set(1.0 + boostK * 0.20, curH, 1.0 + boostK * 0.20);
        p.plumeMat.uniforms.uTime.value = t * motion;
        p.plumeMat.uniforms.uBoost.value = boostK;
        p.throatMat.opacity = 0.72 + 0.22 * Math.sin(t * 4.2 + p.def.phase) + boostK * 0.14;

        const arr = p.posAttr.array;
        const seed = p.seed;
        const spdMul = (1.0 + boostK * 0.55) * motion;
        for (let k = 0; k < p.count; k++) {
          let u = seed[k * 4] + seed[k * 4 + 2] * dt * spdMul;
          if (u >= 1.0) u -= Math.floor(u);
          seed[k * 4] = u;
          const ang = seed[k * 4 + 1] + u * 0.7;
          const rr = (0.38 + Math.pow(u, 1.85) * 4.2) * seed[k * 4 + 3] * (1.0 + boostK * 0.16);
          arr[k * 3] = Math.cos(ang) * rr;
          arr[k * 3 + 1] = 0.4 + u * curH;
          arr[k * 3 + 2] = Math.sin(ang) * rr;
        }
        p.posAttr.needsUpdate = true;

        // Genuine gentle cryo-plume jetpack updraft boost (calibrated for Enceladus 0.011g!)
        if (!inDrone) {
          const distXZ = Math.hypot(px - p.def.x, pz - p.def.z);
          const altRel = py - p.baseY;
          if (distXZ < p.def.plumeR && altRel > -1.0 && altRel < curH * 0.88) {
            const radial = 1.0 - distXZ / (p.def.plumeR * 1.38);
            const hFade = _smoothstep(curH * 0.90, curH * 0.32, altRel);
            const jetBonus = isAirborne ? 1.18 : 1.0;
            const lift = (9.8 + boostK * 3.2) * pulse * radial * (0.48 + 0.52 * hFade) * jetBonus;
            surface.updraft = Math.max(surface.updraft || 0, lift);
            if (surface.fx && Math.random() < 0.42) {
              _v1.set(px + (Math.random() - 0.5) * 1.4, py + 0.4, pz + (Math.random() - 0.5) * 1.4);
              _v2.set(0, 8.2 + boostK * 2.5, 0);
              surface.fx.spawn(_v1, { color: 0x8ef6ff, size: 0.45, life: 0.62, vel: _v2 });
            }
            if (state.plumeRideCd <= 0) {
              state.plumeRideCd = 6.5;
              helpers.audio?.tone?.(523.25, { type: 'sine', dur: 0.34, vol: 0.075, slide: 783.99, echo: true });
              if (!state.plumeBannerShown) {
                state.plumeBannerShown = true;
                helpers.showBanner('❄️ <b>Cryo-Plume Updraft!</b> Soaring on Enceladus’s supersonic Tiger Stripe ice jet!', 3.4);
              }
            }
          }
        }
      }

      // Animate Cassini Plume-Dive spacecraft overhead
      if (state.cassiniBoostT > 0) state.cassiniBoostT = Math.max(0, state.cassiniBoostT - dt * 0.16);
      if (state.cassini) {
        state.cassiniAng += dt * (0.16 + state.cassiniBoostT * 0.22) * motion;
        const a = state.cassiniAng;
        const cx = Math.cos(a) * 34;
        const cz = -22 + Math.sin(a) * 16;
        const cy = 28 - state.cassiniBoostT * 9 + Math.sin(a * 2.0) * 2.2;
        state.cassini.root.position.set(cx, cy, cz);
        state.cassini.root.rotation.set(0.08, Math.atan2(-Math.sin(a) * 34, Math.cos(a) * 16), -0.15);
        state.cassini.scanRing.scale.setScalar(2.0 + Math.sin(t * 5.0) * 0.35 + state.cassiniBoostT * 1.4);
        state.cassini.scanMat.opacity = 0.14 + state.cassiniBoostT * 0.36;
      }

      // Expanding hydrothermal sonar rings
      if (state.sonarT > 0) {
        state.sonarT = Math.max(0, state.sonarT - dt * 0.34);
        const prog = 1.0 - state.sonarT;
        for (let i = 0; i < state.sonarRings.length; i++) {
          const sr = state.sonarRings[i];
          const u = (prog + i * 0.30) % 1.0;
          sr.mesh.visible = state.sonarT > 0.02;
          sr.mesh.scale.setScalar(1.2 + u * 16.5);
          sr.mat.opacity = Math.sin(u * Math.PI) * state.sonarT * 0.72;
        }
      } else {
        for (let i = 0; i < state.sonarRings.length; i++) state.sonarRings[i].mesh.visible = false;
      }
    }
  });
})();
