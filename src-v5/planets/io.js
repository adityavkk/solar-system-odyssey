// ============================================================================
// planets/io.js — Dedicated Rich Io Volcanic Surface Module (Odyssey v12.0)
// Authentic NASA Galileo / Juno Ionian volcanism, optics & gameplay:
//   • Volcanic sulfur plains & jagged dark obsidian caldera rim amphitheaters
//   • Glowing animated Loki Patera molten silicate lava lake (custom GLSL
//     convection crust ShaderMaterial with thermal overturn surges!)
//   • 2 active towering vertical sulfur plume geysers (Prometheus & Tvashtar)
//     with volumetric umbrella plumes + rising particle streams that deliver
//     a genuine gentle upward thermal lift to the astronaut & jetpack!
//   • Airless jet-black Jovian sky framing huge Jupiter + faint Io Plasma Torus
//   • 3 Fog-of-War compliant interactive field experiments:
//       1) Loki Patera Thermal Probe (20, -2)
//       2) Prometheus Sulfur Plume Sampler (-18, 6.2)
//       3) Jovian Tidal Flex Seismometer (-22, -20)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Constants (100% clear of Spawn (0,13), Ship (11,15), Base (-12,12) & Landmarks) ---
  const POS_LOKI = { x: 33, z: -12, r: 20 };        // Existing Loki Patera lava lake basin
  const POS_PELE = { x: -4, z: -44, r: 26 };        // Existing Pele Caldera
  const POS_BOOSAULE = { x: -36, z: -16, r: 18 };   // Existing Boosaule Montes

  // 2 Towering Active Sulfur Plume Geysers (clear of toys [8,-16], [-16,-8], [14,0], [-10,-28])
  const GEYSERS = [
    { id: 'prometheus', name: 'Prometheus Sulfur Plume', x: -18, z: 2,   height: 28, plumeR: 4.9, phase: 0.0 },
    { id: 'tvashtar',   name: 'Tvashtar Magma Plume',    x: 16,  z: -24, height: 32, plumeR: 5.2, phase: 2.3 }
  ];

  // Interactive Sites
  const POS_ACT_LOKI = { x: 20, z: -2 };
  const POS_ACT_PLUME = { x: -18, z: 6.4 };
  const POS_ACT_TIDAL = { x: -22, z: -20 };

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

  // --- Shared Static Procedural Geometries (marked shared -> ZERO GPU leaks) ---
  let _SHARED = null;
  function _getShared(markSharedFn) {
    if (_SHARED) return _SHARED;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    // Jagged dark obsidian volcanic crag / caldera spire
    const cragBase = new THREE.DodecahedronGeometry(1.0, 1);
    const cPos = cragBase.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      let vx = cPos.getX(i), vy = cPos.getY(i), vz = cPos.getZ(i);
      const a = Math.atan2(vz, vx);
      const facet = 0.76 + 0.30 * Math.abs(Math.sin(a * 3.0 + 0.4)) + 0.14 * Math.cos(vy * 3.6 - a * 2.0);
      vx *= facet * 1.05;
      vz *= facet * 0.92;
      if (vy > 0.15) vy = 0.15 + (vy - 0.15) * 1.55;
      else if (vy < -0.3) vy = -0.3 + (vy + 0.3) * 0.4;
      cPos.setXYZ(i, vx, vy + 0.32, vz);
    }
    const obsidianCrag = cragBase.toNonIndexed();
    cragBase.dispose();
    obsidianCrag.computeVertexNormals();

    // Sculpted volcanic fumarole vent chimney cone (hollow throat lip)
    const ventPts = [
      new THREE.Vector3(2.85, -0.15, 0),
      new THREE.Vector3(2.35, 0.38, 0),
      new THREE.Vector3(1.75, 1.05, 0),
      new THREE.Vector3(1.38, 1.85, 0),
      new THREE.Vector3(1.18, 2.25, 0),
      new THREE.Vector3(0.92, 2.18, 0),
      new THREE.Vector3(0.76, 1.45, 0)
    ];
    const ventChimney = new THREE.LatheGeometry(ventPts, 14);
    ventChimney.computeVertexNormals();

    // Classic Ionian tall ballistic umbrella sulfur plume funnel (open lathe profile)
    const plumePts = [
      new THREE.Vector3(0.55, 0.0, 0),
      new THREE.Vector3(0.72, 0.18, 0),
      new THREE.Vector3(1.05, 0.42, 0),
      new THREE.Vector3(1.62, 0.68, 0),
      new THREE.Vector3(2.85, 0.86, 0),
      new THREE.Vector3(4.35, 0.96, 0),
      new THREE.Vector3(5.20, 1.00, 0)
    ];
    const plumeShell = new THREE.LatheGeometry(plumePts, 24);
    plumeShell.computeVertexNormals();

    // Stepped sulfur-crust terrace mound
    const sulfPts = [
      new THREE.Vector3(1.45, -0.05, 0),
      new THREE.Vector3(1.18, 0.18, 0),
      new THREE.Vector3(0.92, 0.28, 0),
      new THREE.Vector3(0.66, 0.44, 0),
      new THREE.Vector3(0.32, 0.50, 0),
      new THREE.Vector3(0.01, 0.46, 0)
    ];
    const sulfurMound = new THREE.LatheGeometry(sulfPts, 12);
    sulfurMound.computeVertexNormals();

    // Flat ring for seismic ripples & vent throat glow
    const flatRing = new THREE.RingGeometry(0.76, 1.0, 42);
    const flatDisc = new THREE.CircleGeometry(1.0, 48);

    _SHARED = {
      obsidianCrag: ms(obsidianCrag),
      ventChimney: ms(ventChimney),
      plumeShell: ms(plumeShell),
      sulfurMound: ms(sulfurMound),
      flatRing: ms(flatRing),
      flatDisc: ms(flatDisc)
    };
    return _SHARED;
  }

  // --- Soft Glowing Sulfur-Ember Particle Texture ---
  function _makeSulfurPuffTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(255, 252, 220, 1.0)');
      g.addColorStop(0.28, 'rgba(255, 212, 86, 0.88)');
      g.addColorStop(0.62, 'rgba(255, 118, 28, 0.36)');
      g.addColorStop(1.0, 'rgba(200, 62, 12, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  // --- Custom Animated Molten Loki Patera Lava Lake ShaderMaterial ---
  function _makeLokiLavaMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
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
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;
        varying vec3 vW;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float r = length(uv * 2.0 - 1.0);
          float swell = sin(p.x * 0.42 + uTime * 1.15) * cos(p.y * 0.38 - uTime * 0.92);
          float ripple = sin(r * 14.0 - uTime * 2.4) * (0.04 + uSurge * 0.08);
          float h = (swell * 0.14 + ripple) * smoothstep(1.0, 0.2, r);
          p.z += h;
          vWave = h;
          vec4 wp = modelMatrix * vec4(p, 1.0);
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
        varying float vWave;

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
        float fbm(vec2 p) {
          return n2(p) * 0.54 + n2(p * 2.07 + 4.1) * 0.28 + n2(p * 4.21 - 1.7) * 0.18;
        }

        void main() {
          vec2 uvC = vUv * 2.0 - 1.0;
          float ang = atan(uvC.y, uvC.x);
          float rMod = 0.88 + 0.08 * sin(ang * 3.0 + 0.5) + 0.05 * cos(ang * 5.0 - 1.1);
          float r = length(uvC) / rMod;
          if (r > 1.0) discard;

          // Slowly drifting fractured dark obsidian crust plates over incandescent 1,300 K magma
          vec2 flow = vW.xz * 0.14 + vec2(uTime * 0.045, -uTime * 0.032);
          float nA = fbm(flow);
          float nB = fbm(flow * 1.9 - vec2(nA * 1.4, uTime * 0.08));
          // Sharp glowing magma fissures between crust slabs
          float crack = 1.0 - smoothstep(0.03, 0.22 + uSurge * 0.18, abs(nB - 0.50));
          float fineCrack = 1.0 - smoothstep(0.015, 0.09 + uSurge * 0.09, abs(n2(flow * 4.6 + nA * 2.2) - 0.50));
          // Bright molten shoreline overturn trench (real Loki Patera lava wave!)
          float rimMolten = smoothstep(0.68, 0.96, r) * (0.72 + 0.28 * sin(ang * 7.0 - uTime * 1.8));
          float hotspot = pow(clamp(fbm(flow * 0.75 + uTime * 0.04), 0.0, 1.0), 3.0) * (0.65 + uSurge * 1.15);

          float heat = clamp(crack * 0.92 + fineCrack * 0.58 + rimMolten * 0.85 + hotspot + uSurge * 0.35, 0.0, 1.35);

          vec3 obsidianCrust = vec3(0.09, 0.06, 0.055) + vec3(0.06, 0.03, 0.015) * nA;
          vec3 deepMagma = vec3(0.86, 0.17, 0.02);
          vec3 orangeMagma = vec3(1.0, 0.52, 0.08);
          vec3 whiteHot = vec3(1.0, 0.94, 0.56);

          vec3 col = mix(obsidianCrust, deepMagma, smoothstep(0.08, 0.38, heat));
          col = mix(col, orangeMagma, smoothstep(0.35, 0.78, heat));
          col = mix(col, whiteHot, smoothstep(0.78, 1.22, heat));
          col += vec3(0.18, 0.08, 0.02) * max(vWave * 3.5, 0.0);

          float edgeAlpha = smoothstep(1.0, 0.88, r);
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), edgeAlpha * 0.97);
        }
      `
    });
  }

  // --- Volumetric Ionian Sulfur Plume Umbrella ShaderMaterial ---
  function _makeSulfurPlumeMat() {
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
          float env = smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.16, y);
          vec3 V = normalize(cameraPosition - vW);
          float soft = pow(clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 0.65);
          float rise = y * 9.0 - uTime * (4.6 + uBoost * 2.4);
          float streaks = 0.52
            + 0.28 * sin(rise + vUv.x * 18.85)
            + 0.20 * cos(rise * 1.65 - vUv.x * 12.56 + y * 5.0);
          // Incandescent magma-orange throat -> bright sulfur-gold column -> pale ivory umbrella veil
          vec3 baseHot = vec3(1.0, 0.44, 0.08);
          vec3 midSulfur = vec3(1.0, 0.84, 0.28);
          vec3 topMist = vec3(1.0, 0.96, 0.76);
          vec3 col = mix(baseHot, midSulfur, smoothstep(0.05, 0.42, y));
          col = mix(col, topMist, smoothstep(0.55, 0.95, y));
          float alpha = env * (0.28 + soft * 0.72) * clamp(streaks, 0.18, 1.0) * (0.34 + uBoost * 0.28);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        }
      `
    });
  }

  // --- Subtle Sky Io Plasma Torus Band Framing Jupiter ---
  function _makePlasmaTorusMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float lat = abs(vUv.y * 2.0 - 1.0);
          float band = exp(-lat * lat * 10.0);
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 25.13 + uTime * 0.65) * cos(vUv.x * 12.56 - uTime * 0.42);
          vec3 col = mix(vec3(0.45, 0.28, 0.95), vec3(1.0, 0.68, 0.26), smoothstep(0.15, 0.85, sin(vUv.x * 6.28318 + 0.8) * 0.5 + 0.5));
          float a = band * shimmer * 0.20;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
  }

  // --- Synthesized Ionian Science Audio ---
  function _playVolcanicAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'lava') {
      audio.tone(68, { type: 'sawtooth', dur: 1.4, vol: 0.11, slide: 46, attack: 0.1, lp: 320 });
      audio.tone(330, { type: 'sine', dur: 0.45, vol: 0.08, at: 0.15, slide: 494, echo: true });
      audio.tone(659.25, { type: 'triangle', dur: 0.55, vol: 0.075, at: 0.32, echo: true });
    } else if (kind === 'plume') {
      if (typeof audio.noise === 'function') {
        audio.noise({ dur: 1.8, vol: 0.08, freq: 620, type: 'bandpass', q: 1.5 });
      }
      audio.tone(196, { type: 'triangle', dur: 1.1, vol: 0.09, slide: 587.33, attack: 0.08, lp: 1800, echo: true });
      audio.tone(783.99, { type: 'sine', dur: 0.55, vol: 0.07, at: 0.25, echo: true });
    } else {
      // Seismic tidal flex pulse
      audio.tone(82.41, { type: 'sine', dur: 1.3, vol: 0.12, slide: 55, attack: 0.04, lp: 400 });
      audio.tone(246.94, { type: 'triangle', dur: 0.6, vol: 0.08, at: 0.12, slide: 369.99, echo: true });
      audio.tone(554.37, { type: 'sine', dur: 0.5, vol: 0.07, at: 0.28, echo: true });
    }
  }

  registerPlanetModule('io', {
    // 1. Geological Sculpting: Obsidian caldera rim walls + two sulfur geyser cones + flow benches
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // A) Raised jagged obsidian caldera rim amphitheater wrapping Loki Patera (33, -12)
      const dLoki = Math.hypot(x - POS_LOKI.x, z - POS_LOKI.z);
      if (dLoki > 15.5 && dLoki < 34.0) {
        const ang = Math.atan2(z - POS_LOKI.z, x - POS_LOKI.x);
        const rMod = 0.88 + 0.08 * Math.sin(ang * 3.0 + 0.5) + 0.05 * Math.cos(ang * 5.0 - 1.1);
        const u = dLoki / (POS_LOKI.r * rMod);
        // Leave an open scenic overlook breach on the west/SW side facing spawn & Loki probe
        const overlookOpen = 1.0 - 0.72 * Math.exp(-Math.pow((ang - 2.45) / 0.65, 2));
        const rimWave = Math.exp(-Math.pow((u - 1.16) / 0.16, 2));
        const crag = 0.72 + 0.34 * Math.abs(Math.sin(ang * 11.0 + 0.9));
        delta += rimWave * crag * overlookOpen * 4.2;
      }

      // B) Two raised volcanic sulfur-geyser chimney mounds
      for (let i = 0; i < GEYSERS.length; i++) {
        const g = GEYSERS[i];
        const d = Math.hypot(x - g.x, z - g.z);
        if (d < 9.0) {
          const u = d / 6.2;
          const cone = u < 1.0 ? Math.pow(Math.cos(u * Math.PI * 0.5), 1.45) * 2.1 : 0;
          const throat = u < 0.28 ? (1.0 - u / 0.28) * 0.9 : 0;
          delta += cone - throat;
        }
      }

      // C) Terraced yellow-ochre sulfur lava-flow aprons across the mid-plains
      const rOrig = Math.hypot(x, z);
      if (rOrig < 105) {
        let mask = 1.0 - _smoothstep(74, 104, rOrig);
        mask *= _clearMask(x, z, 0, 13, 14.0, 21.0);
        mask *= _clearMask(x, z, POS_LOKI.x, POS_LOKI.z, 23.0, 30.0);
        mask *= _clearMask(x, z, POS_PELE.x, POS_PELE.z, 25.0, 32.0);
        mask *= _clearMask(x, z, POS_BOOSAULE.x, POS_BOOSAULE.z, 19.0, 26.0);
        mask *= _clearMask(x, z, POS_ACT_LOKI.x, POS_ACT_LOKI.z, 4.5, 9.0);
        mask *= _clearMask(x, z, POS_ACT_PLUME.x, POS_ACT_PLUME.z, 4.5, 9.0);
        mask *= _clearMask(x, z, POS_ACT_TIDAL.x, POS_ACT_TIDAL.z, 4.5, 9.0);
        if (mask > 0.002 && typeof fbm2 === 'function') {
          const flowN = fbm2(x * 0.048 + 1.4, z * 0.048 - 2.1, 3);
          const steps = Math.floor(flowN * 3.5) * 0.26 + (flowN * 3.5 - Math.floor(flowN * 3.5)) * 0.14;
          delta += steps * mask;
        }
      }

      return delta;
    },

    // 2. Authentic Jet-Black Airless Jovian Sky + Warm Sulfurous Rim Bounce
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x010308);
        if (u.uMid?.value) u.uMid.value.setHex(0x02040b);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0x040712);
        if (u.uAirless) u.uAirless.value = 1.0;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0xb89c78);
        surface.hemi.groundColor.setHex(0x7c4a1c);
      }
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x8a521f);
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0x9e886e);
    },

    // 3. Build Loki Patera Lava Lake, Obsidian Calderas, 2 Active Thermal Sulfur Plumes & 3 Interactables
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(19790305) : helpers.rng; // Voyager 1 Io flyby date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0x040712,
        near: surface.spec?.fogNear ?? 125,
        far: surface.spec?.fogFar ?? 400
      };

      const obsidianM = sciFiMat(0x1f1c1e, { roughness: 0.34, metalness: 0.42, rimColor: 0xff7b28, rimStrength: 0.36 });
      const sulfurRockM = sciFiMat(0xdcb436, { roughness: 0.78, metalness: 0.06, rimColor: 0xffe484, rimStrength: 0.24 });
      const titaniumM = sciFiMat(0xd6dfea, { roughness: 0.22, metalness: 0.82, env: 0.85 });
      const goldM = sciFiMat(0xf4be3c, { roughness: 0.18, metalness: 0.92, env: 1, rimColor: 0xffd978, rimStrength: 0.45 });
      const darkMetalM = sciFiMat(0x232936, { roughness: 0.42, metalness: 0.72 });
      const puffTex = _makeSulfurPuffTex(helpers.makeCanvasTex);

      const state = {
        lokiMat: null,
        lokiSurge: 0,
        plumeBoostT: 0,
        plumeRideCd: 0,
        plumeBannerShown: false,
        torusMat: null,
        geysers: [],
        seismicRings: [],
        seismicT: 0
      };

      // ======================================================================
      // A) SUBTLE IO PLASMA TORUS ARC IN THE BLACK SKY FRAMING JUPITER
      // ======================================================================
      const torusMat = _makePlasmaTorusMat();
      const torusArc = new THREE.Mesh(
        new THREE.CylinderGeometry(246, 246, 42, 64, 1, true),
        torusMat
      );
      torusArc.position.set(0, 56, 0);
      torusArc.rotation.set(0.24, 0.32, -0.18);
      torusArc.renderOrder = -6;
      group.add(torusArc);
      state.torusMat = torusMat;

      // ======================================================================
      // B) GLOWING ANIMATED LOKI PATERA MOLTEN LAVA LAKE (33, -12)
      // ======================================================================
      const lokiMat = _makeLokiLavaMat(fogCfg);
      const lokiBaseY = surface.getHeight(POS_LOKI.x, POS_LOKI.z);
      const lokiMesh = new THREE.Mesh(new THREE.PlaneGeometry(POS_LOKI.r * 1.92, POS_LOKI.r * 1.92, 44, 44), lokiMat);
      lokiMesh.rotation.x = -Math.PI * 0.5;
      lokiMesh.position.set(POS_LOKI.x, lokiBaseY + 0.92, POS_LOKI.z);
      lokiMesh.renderOrder = 4;
      group.add(lokiMesh);
      state.lokiMat = lokiMat;

      // Soft warm incandescent haze halo hovering over Loki Patera
      const lokiGlowMat = new THREE.MeshBasicMaterial({
        color: 0xff6e1a, transparent: true, opacity: 0.22,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const lokiGlow = new THREE.Mesh(S.flatDisc, lokiGlowMat);
      lokiGlow.rotation.x = -Math.PI * 0.5;
      lokiGlow.position.set(POS_LOKI.x, lokiBaseY + 1.18, POS_LOKI.z);
      lokiGlow.scale.setScalar(POS_LOKI.r * 0.96);
      group.add(lokiGlow);
      state.lokiGlowMat = lokiGlowMat;

      // ======================================================================
      // C) JAGGED OBSIDIAN CALDERA RIM CRAGS & SULFUR FUMAROLE FIELDS
      // ======================================================================
      const nObs = isTouch ? 34 : 54;
      const obsInst = new THREE.InstancedMesh(S.obsidianCrag, rockInstancedMat(0x262124, { fog: fogCfg }), nObs);
      for (let i = 0; i < nObs; i++) {
        let x, z, sc;
        if (i < Math.floor(nObs * 0.55)) {
          // Ring Loki Patera's dramatic caldera walls (leaving SW overlook clear)
          const a = -1.2 + (i / (nObs * 0.55)) * 4.5 + rng() * 0.2;
          const rMod = 0.88 + 0.08 * Math.sin(a * 3.0 + 0.5) + 0.05 * Math.cos(a * 5.0 - 1.1);
          const rr = POS_LOKI.r * rMod * (1.06 + rng() * 0.22);
          x = POS_LOKI.x + Math.cos(a) * rr;
          z = POS_LOKI.z + Math.sin(a) * rr;
          sc = 1.15 + rng() * 2.05;
        } else {
          // Scatter obsidian caldera outcrops near Pele Caldera & plains
          const a = rng() * Math.PI * 2;
          const rr = 22 + rng() * 58;
          x = Math.cos(a) * rr;
          z = Math.sin(a) * rr - 10;
          sc = 0.8 + rng() * 1.6;
        }
        const clear = helpers.isClear(x, z, 5.5)
          && Math.hypot(x - POS_LOKI.x, z - POS_LOKI.z) > POS_LOKI.r * 0.96
          && Math.hypot(x - POS_ACT_LOKI.x, z - POS_ACT_LOKI.z) > 4.8
          && Math.hypot(x - POS_ACT_PLUME.x, z - POS_ACT_PLUME.z) > 4.8
          && Math.hypot(x - POS_ACT_TIDAL.x, z - POS_ACT_TIDAL.z) > 4.8
          && Math.hypot(x - GEYSERS[0].x, z - GEYSERS[0].z) > 5.2
          && Math.hypot(x - GEYSERS[1].x, z - GEYSERS[1].z) > 5.2;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          _v1.set(x, y - 0.15, z);
          _e.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
          _q.setFromEuler(_e);
          _v2.set(sc * (0.9 + rng() * 0.5), sc * (1.1 + rng() * 0.85), sc * (0.85 + rng() * 0.45));
        }
        _m4.compose(_v1, _q, _v2);
        obsInst.setMatrixAt(i, _m4);
        const sh = 0.72 + rng() * 0.36;
        obsInst.setColorAt(i, _col.setRGB(sh * 1.12, sh * 0.88, sh * 0.82));
      }
      obsInst.instanceMatrix.needsUpdate = true;
      obsInst.instanceColor.needsUpdate = true;
      obsInst.computeBoundingSphere();
      group.add(obsInst);

      // Vibrant yellow-ochre / rusty-orange sulfur deposit mounds across the plains
      const nSulf = isTouch ? 26 : 42;
      const sulfInst = new THREE.InstancedMesh(S.sulfurMound, rockInstancedMat(0xe8be34, { fog: fogCfg }), nSulf);
      for (let i = 0; i < nSulf; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 18 + rng() * 68;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr - 6;
        const clear = helpers.isClear(x, z, 5.2)
          && Math.hypot(x - POS_LOKI.x, z - POS_LOKI.z) > POS_LOKI.r + 3.5
          && Math.hypot(x - GEYSERS[0].x, z - GEYSERS[0].z) > 5.0
          && Math.hypot(x - GEYSERS[1].x, z - GEYSERS[1].z) > 5.0;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 0.85 + rng() * 1.75;
          _v1.set(x, y - 0.04, z);
          _e.set(0, rng() * Math.PI * 2, 0);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.0 + rng() * 0.4), sc * (0.65 + rng() * 0.7), sc * (0.95 + rng() * 0.4));
        }
        _m4.compose(_v1, _q, _v2);
        sulfInst.setMatrixAt(i, _m4);
        const palette = i % 3;
        if (palette === 0) _col.setRGB(1.12, 0.96, 0.34);       // Bright yellow sulfur frost
        else if (palette === 1) _col.setRGB(1.08, 0.56, 0.22);  // Pyroclastic red-orange sulfur
        else _col.setRGB(1.15, 1.06, 0.72);                     // Pale SO2 frost halo
        sulfInst.setColorAt(i, _col);
      }
      sulfInst.instanceMatrix.needsUpdate = true;
      sulfInst.instanceColor.needsUpdate = true;
      sulfInst.computeBoundingSphere();
      group.add(sulfInst);

      // ======================================================================
      // D) 2 ACTIVE TOWERING VERTICAL SULFUR PLUME GEYSERS (WITH THERMAL LIFT!)
      // ======================================================================
      const ptsPerGeyser = isTouch ? 64 : 108;
      for (let gi = 0; gi < GEYSERS.length; gi++) {
        const gd = GEYSERS[gi];
        const gy = surface.getHeight(gd.x, gd.z);
        const gRoot = new THREE.Group();
        gRoot.position.set(gd.x, gy, gd.z);
        group.add(gRoot);

        // Dark obsidian chimney vent + incandescent molten sulfur throat disc
        const chimney = new THREE.Mesh(S.ventChimney, obsidianM);
        chimney.scale.set(1.08, 1.05, 1.08);
        gRoot.add(chimney);

        const throatMat = new THREE.MeshBasicMaterial({
          color: 0xff8c1a, transparent: true, opacity: 0.92,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const throat = new THREE.Mesh(S.flatDisc, throatMat);
        throat.rotation.x = -Math.PI * 0.5;
        throat.position.y = 1.65;
        throat.scale.setScalar(1.02);
        gRoot.add(throat);

        // Glowing sulfur deposit apron ring around the vent base
        const apronMat = new THREE.MeshBasicMaterial({
          color: 0xffcf40, transparent: true, opacity: 0.24,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const apron = new THREE.Mesh(S.flatDisc, apronMat);
        apron.rotation.x = -Math.PI * 0.5;
        apron.position.y = 0.08;
        apron.scale.setScalar(4.4);
        gRoot.add(apron);

        // Tall animated volumetric sulfur plume umbrella shell
        const plumeMat = _makeSulfurPlumeMat();
        const plumeMesh = new THREE.Mesh(S.plumeShell, plumeMat);
        plumeMesh.position.y = 1.6;
        plumeMesh.scale.set(1.0, gd.height, 1.0);
        gRoot.add(plumeMesh);

        // Rising sulfur-crystal & orange ember particle stream
        const pArr = new Float32Array(ptsPerGeyser * 3);
        const cArr = new Float32Array(ptsPerGeyser * 3);
        const pSeed = new Float32Array(ptsPerGeyser * 4); // [u, ang, speed, radBias]
        for (let k = 0; k < ptsPerGeyser; k++) {
          const u = rng();
          const ang = rng() * Math.PI * 2;
          const spd = 0.26 + rng() * 0.20;
          const rBias = 0.35 + rng() * 0.75;
          pSeed[k * 4] = u;
          pSeed[k * 4 + 1] = ang;
          pSeed[k * 4 + 2] = spd;
          pSeed[k * 4 + 3] = rBias;
          pArr[k * 3] = 0; pArr[k * 3 + 1] = 1.8 + u * gd.height; pArr[k * 3 + 2] = 0;
          const isEmber = k % 4 === 0;
          cArr[k * 3] = 1.0;
          cArr[k * 3 + 1] = isEmber ? 0.48 : (0.82 + rng() * 0.16);
          cArr[k * 3 + 2] = isEmber ? 0.12 : (0.28 + rng() * 0.35);
        }
        const pGeo = new THREE.BufferGeometry();
        const posAttr = new THREE.Float32BufferAttribute(pArr, 3);
        pGeo.setAttribute('position', posAttr);
        pGeo.setAttribute('color', new THREE.Float32BufferAttribute(cArr, 3));
        const pMat = new THREE.PointsMaterial({
          size: isTouch ? 1.05 : 0.92,
          map: puffTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const pts = new THREE.Points(pGeo, pMat);
        pts.frustumCulled = false;
        gRoot.add(pts);

        // Fog-of-war compliant ambient feature badge (masked until discovery!)
        if (typeof helpers.makeBadge === 'function') {
          const b = helpers.makeBadge(gd.name, 0xffaa30);
          b.position.set(0, 5.2, 0);
          gRoot.add(b);
        }

        state.geysers.push({
          def: gd,
          baseY: gy,
          root: gRoot,
          plumeMesh,
          plumeMat,
          throatMat,
          posAttr,
          pSeed,
          count: ptsPerGeyser
        });
      }

      // ======================================================================
      // E) 3 FOG-OF-WAR COMPLIANT INTERACTIVE FIELD SITES
      // ======================================================================
      // 1) Loki Patera Thermal Probe (20, -2)
      const lokiItem = helpers.addInteractable({
        id: 'io_loki_spectrometer',
        label: 'Probe Loki Patera Magma',
        badge: 'Loki Patera Thermal Probe',
        x: POS_ACT_LOKI.x,
        z: POS_ACT_LOKI.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0xff7c24,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.lokiSurge = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🌋 <b>Loki Patera Overturn:</b> 1,320 K silicate magma wells up along a 200-km lava lake!${bonus}`, 4.8);
          _playVolcanicAudio(h.audio, 'lava');
        }
      });
      addPart(lokiItem.root, GEO.cyl, darkMetalM, [0, 0.25, 0], { scale: [0.65, 0.45, 0.65] });
      addPart(lokiItem.root, GEO.cyl, goldM, [0, 1.35, 0], { scale: [0.14, 1.9, 0.14] });
      addPart(lokiItem.root, GEO.box, goldM, [0, 2.25, 0], { scale: [0.68, 0.46, 0.54], rot: [0, 0.4, 0] });
      addPart(lokiItem.root, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0xff7c24 }), [0.36, 2.25, 0.15], { scale: 0.14 });

      // 2) Prometheus Sulfur Plume Sampler (-18, 6.4)
      const plumeItem = helpers.addInteractable({
        id: 'io_prometheus_plume',
        label: 'Boost & Sample Sulfur Plume',
        badge: 'Prometheus Plume Sampler',
        x: POS_ACT_PLUME.x,
        z: POS_ACT_PLUME.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 11.0,
        color: 0xffd24a,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.plumeBoostT = 12.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🔥 <b>Sulfur Plume Surge!</b> SO₂ gas blasts 300 km into vacuum — jump or jetpack into the geyser for thermal lift!${bonus}`, 5.2);
          _playVolcanicAudio(h.audio, 'plume');
        }
      });
      addPart(plumeItem.root, GEO.cyl, titaniumM, [0, 0.22, 0], { scale: [0.72, 0.36, 0.72] });
      addPart(plumeItem.root, GEO.cyl, titaniumM, [0, 1.35, 0], { scale: [0.10, 2.1, 0.10] });
      addPart(plumeItem.root, GEO.cone, goldM, [0, 2.45, 0], { scale: [0.55, 0.45, 0.55], rot: [Math.PI, 0, 0] });
      addPart(plumeItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xffd24a }), [0, 2.68, 0], { scale: 0.62, rot: [Math.PI * 0.5, 0, 0] });

      // 3) Jovian Tidal Flex Seismometer (-22, -20)
      const tidalItem = helpers.addInteractable({
        id: 'io_tidal_seismometer',
        label: 'Measure Jovian Tidal Flex',
        badge: 'Jovian Tidal Seismometer',
        x: POS_ACT_TIDAL.x,
        z: POS_ACT_TIDAL.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0xff9f48,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.seismicT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`📡 <b>Jovian Tidal Heating:</b> Jupiter bends Io’s solid rock crust up and down by 100 meters every orbit!${bonus}`, 5.0);
          _playVolcanicAudio(h.audio, 'tidal');
        }
      });
      addPart(tidalItem.root, GEO.octa, sulfurRockM, [0, 0.32, 0], { scale: [0.85, 0.42, 0.85] });
      addPart(tidalItem.root, GEO.cyl, darkMetalM, [0, 1.1, 0], { scale: [0.22, 1.35, 0.22] });
      addPart(tidalItem.root, GEO.sphere, goldM, [0, 1.95, 0], { scale: [0.46, 0.46, 0.46] });
      for (let si = 0; si < 3; si++) {
        const sMat = new THREE.MeshBasicMaterial({
          color: 0xff9f48, transparent: true, opacity: 0.0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const sMesh = new THREE.Mesh(S.flatRing, sMat);
        sMesh.rotation.x = -Math.PI * 0.5;
        sMesh.position.y = 0.22;
        sMesh.visible = false;
        tidalItem.root.add(sMesh);
        state.seismicRings.push({ mesh: sMesh, mat: sMat });
      }

      return state;
    },

    // 4. Per-Frame Animations & Genuine Thermal Updraft Physics
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      // Animate Loki Patera lava lake convection & surge
      if (state.lokiSurge > 0) state.lokiSurge = Math.max(0, state.lokiSurge - dt * 0.22);
      if (state.lokiMat) {
        state.lokiMat.uniforms.uTime.value = t * motion;
        state.lokiMat.uniforms.uSurge.value = state.lokiSurge;
      }
      if (state.lokiGlowMat) {
        state.lokiGlowMat.opacity = 0.18 + 0.06 * Math.sin(t * 2.1) + state.lokiSurge * 0.24;
      }
      if (state.torusMat) {
        state.torusMat.uniforms.uTime.value = t * motion;
      }

      // Plume boost countdown & ride banner cooldown
      if (state.plumeBoostT > 0) state.plumeBoostT = Math.max(0, state.plumeBoostT - dt);
      if (state.plumeRideCd > 0) state.plumeRideCd = Math.max(0, state.plumeRideCd - dt);
      const boostK = state.plumeBoostT > 0 ? Math.min(1.0, state.plumeBoostT / 2.0) : 0.0;

      // Animate both active vertical sulfur plume geysers + apply gentle thermal updraft!
      const inDrone = !!surface.drone?.active;
      const px = surface.pos.x, py = surface.pos.y, pz = surface.pos.z;

      for (let gi = 0; gi < state.geysers.length; gi++) {
        const g = state.geysers[gi];
        const pulse = 0.86 + 0.14 * Math.sin(t * 1.9 + g.def.phase) + boostK * 0.28;
        const curH = g.def.height * (0.94 + boostK * 0.24);
        g.plumeMesh.scale.set(1.0 + boostK * 0.18, curH, 1.0 + boostK * 0.18);
        g.plumeMat.uniforms.uTime.value = t * motion;
        g.plumeMat.uniforms.uBoost.value = boostK;
        g.throatMat.opacity = 0.72 + 0.24 * Math.sin(t * 4.5 + g.def.phase) + boostK * 0.15;

        // Rising ballistic umbrella particle stream (zero per-frame allocation)
        const arr = g.posAttr.array;
        const seed = g.pSeed;
        const speedMul = (1.0 + boostK * 0.55) * motion;
        for (let k = 0; k < g.count; k++) {
          let u = seed[k * 4] + seed[k * 4 + 2] * dt * speedMul;
          if (u >= 1.0) u -= Math.floor(u);
          seed[k * 4] = u;
          const ang = seed[k * 4 + 1] + u * 0.65;
          // Narrow jet climbing rapidly, then fanning into a classic Ionian umbrella arc near top!
          const rFlare = (0.42 + Math.pow(u, 2.35) * 5.2) * seed[k * 4 + 3] * (1.0 + boostK * 0.15);
          const umbrellaDrop = u > 0.78 ? -Math.pow((u - 0.78) / 0.22, 2.0) * 3.8 : 0;
          arr[k * 3] = Math.cos(ang) * rFlare;
          arr[k * 3 + 1] = 1.8 + u * curH + umbrellaDrop;
          arr[k * 3 + 2] = Math.sin(ang) * rFlare;
        }
        g.posAttr.needsUpdate = true;

        // Genuine gentle upward thermal lift when astronaut / jetpack flies through the plume!
        if (!inDrone) {
          const distXZ = Math.hypot(px - g.def.x, pz - g.def.z);
          const altRel = py - g.baseY;
          if (distXZ < g.def.plumeR && altRel > -1.0 && altRel < curH * 0.86) {
            const radialFalloff = 1.0 - (distXZ / (g.def.plumeR * 1.35));
            const heightFalloff = _smoothstep(curH * 0.88, curH * 0.35, altRel);
            const lift = (11.2 + boostK * 3.4) * pulse * radialFalloff * (0.45 + 0.55 * heightFalloff);
            surface.updraft = Math.max(surface.updraft || 0, lift);
            if (surface.fx && Math.random() < 0.38) {
              _v1.set(px + (Math.random() - 0.5) * 1.4, py + 0.4, pz + (Math.random() - 0.5) * 1.4);
              _v2.set(0, 7.5 + boostK * 2.5, 0);
              surface.fx.spawn(_v1, { color: 0xffcc44, size: 0.44, life: 0.55, vel: _v2 });
            }
            if (state.plumeRideCd <= 0) {
              state.plumeRideCd = 6.5;
              if (helpers.audio && typeof helpers.audio.tone === 'function') {
                helpers.audio.tone(260, { type: 'sine', dur: 0.38, vol: 0.08, slide: 480, echo: true });
              }
              if (!state.plumeBannerShown) {
                state.plumeBannerShown = true;
                helpers.showBanner('🌋 <b>Thermal Updraft!</b> Riding Io’s rising sulfur plume jet!', 3.2);
              }
            }
          }
        }
      }

      // Expanding tidal-flex seismic rings
      if (state.seismicT > 0) {
        state.seismicT = Math.max(0, state.seismicT - dt * 0.35);
        const prog = 1.0 - state.seismicT;
        for (let i = 0; i < state.seismicRings.length; i++) {
          const sr = state.seismicRings[i];
          const p = (prog + i * 0.28) % 1.0;
          sr.mesh.visible = state.seismicT > 0.02;
          sr.mesh.scale.setScalar(1.2 + p * 16.0);
          sr.mat.opacity = Math.sin(p * Math.PI) * state.seismicT * 0.72;
        }
      } else {
        for (let i = 0; i < state.seismicRings.length; i++) state.seismicRings[i].mesh.visible = false;
      }
    }
  });
})();
