// ============================================================================
// planets/ceres.js — Dedicated Bespoke Ceres Dwarf Planet Module (Odyssey v13.0)
// Authentic NASA Dawn mission (2015–2018) Ceres geology, brine domes & belt sky:
//   • Dark carbonaceous asteroid-belt regolith sculpted around terraced Occator
//     Crater rim, slump benches & central fracture pit (with walkable approach)
//   • 3 iconic bespoke landmarks (Fog-of-War compliant, rich NASA Dawn facts):
//       1) Cerealia Facula (Bright Salt Dome) (0, -36) — gleaming white
//          sodium-carbonate briny cryo-salt dome & fractured bright floor
//       2) Ahuna Mons (Cryovolcano) (34, -14) — steep-sided solitary 4-km-scale
//          ice-mountain dome draped with bright downslope salt streaks
//       3) Vinalia Faculae Brine Vents (-32, -14) — shimmering crystalline
//          evaporite cluster with continuous sublimating ice-crystal sparkle
//   • Sky Vista: razor-sharp deep-space sky with a subtle glowing Main Asteroid
//     Belt zodiacal dust band, tumbling distant sunlit asteroid boulder
//     silhouettes & miniature animated NASA Dawn xenon-ion orbiter overhead
//   • Smooth walkable terrain + flat safe landing pad + ZERO WebGL leaks!
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Anchors (100% clear of Spawn (0,13), Ship (11,15), Base (-12,12),
  //     World Station (7.2, 4.2), Toys [24,-4],[10,-8],[-15,5] & Landmarks) ---
  const POS_OCCATOR = { x: 0,   z: -36, r: 19 };
  const POS_AHUNA   = { x: 34,  z: -14, r: 14 };
  const POS_VINALIA = { x: -32, z: -14, r: 13 };

  // 3 Fog-of-War Compliant Interactive NASA Dawn Field Sites
  const POS_ACT_CEREALIA = { x: 0,    z: -18.5 };
  const POS_ACT_AHUNA    = { x: 19.5, z: -14.5 };
  const POS_ACT_VINALIA  = { x: -19,  z: -15.5 };

  // Pre-allocated scratch math objects (ZERO per-frame allocations inside update!)
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  const _q  = new THREE.Quaternion();
  const _e  = new THREE.Euler();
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

    // Craggy dark carbonaceous chondrite asteroid boulder
    const rockBase = new THREE.DodecahedronGeometry(1.0, 1);
    const rp = rockBase.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      let vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i);
      const rough = 0.80 + 0.24 * Math.sin(vx * 3.8 + vz * 2.7) * Math.cos(vy * 3.3 - vx * 1.4);
      vx *= rough * 1.12;
      vz *= rough * 0.96;
      vy = vy < -0.25 ? (-0.25 + (vy + 0.25) * 0.40) : (vy * rough * 0.82);
      rp.setXYZ(i, vx, vy + 0.24, vz);
    }
    const carbBoulder = rockBase.toNonIndexed();
    rockBase.dispose();
    carbBoulder.computeVertexNormals();

    // Sculpted irregular Main Asteroid Belt sky boulder silhouette
    const beltBase = new THREE.DodecahedronGeometry(1.0, 1);
    const bp = beltBase.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
      const k = 0.78 + 0.28 * Math.sin(vx * 2.9 + vy * 3.4) * Math.cos(vz * 2.6);
      bp.setXYZ(i, vx * k * 1.24, vy * k * 0.84, vz * k * 0.98);
    }
    const skyAsteroid = beltBase.toNonIndexed();
    beltBase.dispose();
    skyAsteroid.computeVertexNormals();

    // Faceted crystalline sodium-carbonate evaporite spire
    const saltCrystal = new THREE.ConeGeometry(0.55, 1.85, 6);
    saltCrystal.translate(0, 0.85, 0);

    // Steep truncated skirt shell wrapping Ahuna Mons flanks for vertical downslope salt streaks
    const ahunaPts = [
      new THREE.Vector3(12.2, 0.0, 0),
      new THREE.Vector3(10.6, 2.4, 0),
      new THREE.Vector3(8.9,  5.5, 0),
      new THREE.Vector3(7.6,  8.6, 0),
      new THREE.Vector3(6.6,  10.3, 0)
    ];
    const ahunaFlank = new THREE.LatheGeometry(ahunaPts, 40);
    ahunaFlank.computeVertexNormals();

    // Dawn parabolic high-gain antenna dish
    const dPts = [];
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      dPts.push(new THREE.Vector3(0.04 + f * 0.84, 0.22 * f * f, 0));
    }
    const dawnDish = new THREE.LatheGeometry(dPts, 18);
    dawnDish.computeVertexNormals();

    const flatRing = new THREE.RingGeometry(0.76, 1.0, 42);
    const flatDisc = new THREE.CircleGeometry(1.0, 44);
    const unitPlane = new THREE.PlaneGeometry(1, 1);

    _SHARED = {
      carbBoulder: ms(carbBoulder),
      skyAsteroid: ms(skyAsteroid),
      saltCrystal: ms(saltCrystal),
      ahunaFlank: ms(ahunaFlank),
      dawnDish: ms(dawnDish),
      flatRing: ms(flatRing),
      flatDisc: ms(flatDisc),
      unitPlane: ms(unitPlane)
    };
    return _SHARED;
  }

  function _makeIceSparkleTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 0.5, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      g.addColorStop(0.28, 'rgba(205, 248, 255, 0.88)');
      g.addColorStop(0.66, 'rgba(110, 224, 255, 0.26)');
      g.addColorStop(1.0, 'rgba(70, 180, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function _makeDawnSolarTex(makeCanvasTexFn) {
    return makeCanvasTexFn(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#0d1e42';
      ctx.fillRect(0, 0, w, h);
      const gr = ctx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(72, 160, 255, 0.34)');
      gr.addColorStop(0.5, 'rgba(18, 56, 130, 0.14)');
      gr.addColorStop(1, 'rgba(110, 220, 255, 0.36)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(195, 232, 255, 0.62)';
      ctx.lineWidth = 1.4;
      for (let x = 16; x < w; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, 3); ctx.lineTo(x, h - 3); ctx.stroke();
      }
      ctx.strokeStyle = '#e5bc54';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    });
  }

  // --- Cerealia Facula & Vinalia Faculae Fractured Bright Sodium-Carbonate Floor Shader ---
  function _makeSaltFaculaMat(fogCfg, variant = 0) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uVariant: { value: variant },
        uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.5, 0.5, -0.5).normalize() },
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
        uniform float uPulse;
        uniform float uVariant;
        uniform vec3 uLightDir;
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
          vec2 p = vUv * 2.0 - 1.0;
          float ang = atan(p.y, p.x);
          float rMod = 0.84 + 0.10 * sin(ang * 4.0 + uVariant * 1.4) + 0.06 * cos(ang * 7.0 - 0.8);
          float r = length(p) / rMod;
          if (r > 1.0) discard;

          float nA = n2(vW.xz * 0.42);
          float nB = n2(vW.xz * 1.25 + vec2(nA * 1.6, -nA * 1.2));
          // Polygonal sodium-carbonate cryo-fracture network across the gleaming salt crust
          float crack = 1.0 - smoothstep(0.02, 0.11, abs(nB - 0.50));
          float fineCrack = 1.0 - smoothstep(0.015, 0.07, abs(n2(vW.xz * 2.8) - 0.50));
          float sparkle = pow(max(n2(vW.xz * 3.8 + vec2(uTime * 0.25, -uTime * 0.18)), 0.0001), 4.0);

          // Bright radial brine-ejection rays radiating outward onto dark carbonaceous floor
          float rays = pow(max(0.5 + 0.5 * sin(ang * 9.0 + nA * 2.4), 0.0001), 2.5);
          float core = smoothstep(0.95, 0.18, r) + rays * smoothstep(1.0, 0.42, r) * 0.32;
          float mask = clamp(core * smoothstep(1.0, 0.72, r), 0.0, 1.0);
          if (mask < 0.02) discard;

          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), normalize(L + V)), 0.0001), 36.0);

          vec3 pureSalt = vec3(0.96, 0.99, 1.0);
          vec3 brineIce = vec3(0.54, 0.90, 1.0);
          vec3 crackTint = mix(vec3(0.30, 0.46, 0.58), brineIce, 0.45 + uPulse * 0.55);

          vec3 col = mix(vec3(0.76, 0.84, 0.90), pureSalt, smoothstep(0.25, 0.85, core));
          col = mix(col, crackTint, clamp(crack * 0.58 + fineCrack * 0.34, 0.0, 0.75));
          col += vec3(0.85, 0.98, 1.0) * (sparkle * 0.55 + spec * 0.42);

          if (uPulse > 0.01) {
            float dr = (r - (1.0 - uPulse)) / 0.11;
            float wave = exp(-(dr * dr)) * uPulse;
            col += vec3(0.58, 0.96, 1.0) * wave * 1.1;
          }

          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(mask * 0.92, 0.0, 0.96));
        }
      `
    });
  }

  // --- Ahuna Mons Steep Downslope Bright Salt Streaks Shader ---
  function _makeAhunaStreakMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uPulse: { value: 0 },
        uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.5, 0.5, -0.5).normalize() },
        uFogColor: { value: new THREE.Color(fogCfg.color) },
        uFogNear: { value: fogCfg.near },
        uFogFar: { value: fogCfg.far }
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
        uniform float uPulse;
        uniform vec3 uLightDir;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          float a = vUv.x * 6.2831853;
          float h = vUv.y;
          // Distinct vertical bright downslope carbonate-salt avalanche chutes on Ahuna Mons!
          float s1 = pow(max(0.0001, sin(a * 11.0 + sin(h * 4.5) * 0.35)), 5.0);
          float s2 = pow(max(0.0001, cos(a * 19.0 - h * 1.4)), 7.0) * 0.72;
          float s3 = pow(max(0.0001, sin(a * 7.0 + 1.2)), 4.0) * 0.55;
          float chute = clamp(s1 + s2 + s3, 0.0, 1.0);
          float vEnv = smoothstep(0.0, 0.14, h) * smoothstep(1.0, 0.88, h);
          float alpha = chute * vEnv * (0.78 + uPulse * 0.18);
          if (alpha < 0.03) discard;

          vec3 N = normalize(vN);
          float ndl = max(dot(N, normalize(uLightDir)), 0.0);
          vec3 col = mix(vec3(0.68, 0.80, 0.90), vec3(0.96, 0.99, 1.0), 0.45 + 0.55 * ndl);
          col += vec3(0.55, 0.92, 1.0) * uPulse * 0.55;
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(alpha, 0.0, 0.90));
        }
      `
    });
  }

  // --- Main Asteroid Belt Subtle Glowing Zodiacal Band Shader ---
  function _makeZodiacalBeltMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vD;
        void main() {
          vD = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vD;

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
          vec3 d = normalize(vD);
          float horiz = smoothstep(-0.02, 0.10, d.y);
          if (horiz <= 0.002) discard;

          // Tilted ecliptic plane of the Main Asteroid Belt sweeping cleanly across Ceres's sky
          vec3 bN = normalize(vec3(-0.22, 0.90, 0.38));
          vec3 bU = normalize(cross(vec3(0.0, 1.0, 0.0), bN));
          vec3 bV = cross(bN, bU);
          float lat = dot(d, bN);
          float lon = atan(dot(d, bV), dot(d, bU));

          float dust = n2(vec2(lon * 4.5 + uTime * 0.008, lat * 12.0 + 2.3)) * 0.6
                     + n2(vec2(lon * 11.0 - 1.7, lat * 26.0)) * 0.4;
          float lc = lat / 0.055;
          float lh = lat / 0.16;
          float core = exp(-(lc * lc)) * (0.58 + 0.42 * dust);
          float halo = exp(-(lh * lh)) * (0.48 + 0.52 * dust);

          vec3 warmDust = vec3(0.84, 0.78, 0.68);
          vec3 coolZodiac = vec3(0.56, 0.70, 0.92);
          vec3 col = mix(coolZodiac, warmDust, clamp(core * 0.8 + dust * 0.25, 0.0, 1.0)) * (core * 0.22 + halo * 0.12);
          gl_FragColor = vec4(col * horiz, 1.0);
        }
      `
    });
  }

  // --- Sunlit Crescent Silhouette Shader for Distant Tumbling Asteroid Belt Boulders ---
  function _makeSkyBoulderMat() {
    return new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.5, 0.45, -0.7).normalize() }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(0.55, 0.54, 0.52);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          float ndl = max(dot(N, L), 0.0);
          float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.5) * smoothstep(-0.15, 0.45, dot(N, L));
          // Crisp dark carbonaceous silhouette on unlit face + sharp sunlit asteroid limb!
          vec3 col = vC * (0.04 + ndl * 1.15) + vec3(0.95, 0.90, 0.80) * rim * 0.52;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  // --- Miniature Animated NASA Dawn Ion-Drive Orbiter Tribute ---
  function _buildDawnCraft(GEO, addPart, sciFiMat, S, makeCanvasTexFn) {
    const root = new THREE.Group();
    const goldM  = sciFiMat(0xf2be42, { roughness: 0.20, metalness: 0.90, env: 1 });
    const whiteM = sciFiMat(0xf0f6ff, { roughness: 0.28, metalness: 0.22, rimColor: 0x9ef0ff, rimStrength: 0.35 });
    const darkM  = sciFiMat(0x202838, { roughness: 0.42, metalness: 0.72 });
    const solarM = new THREE.MeshBasicMaterial({ map: _makeDawnSolarTex(makeCanvasTexFn), side: THREE.DoubleSide });

    addPart(root, GEO.box, goldM, [0, 0, 0], { scale: [1.0, 0.9, 1.1] });
    const dish = new THREE.Mesh(S.dawnDish, whiteM);
    dish.position.set(0, 0.46, 0);
    dish.scale.setScalar(0.75);
    root.add(dish);
    // Iconic 19.7m wide twin Dawn solar wings!
    for (const s of [-1, 1]) {
      addPart(root, GEO.box, darkM, [s * 3.1, 0, 0], { scale: [5.1, 0.05, 0.14] });
      const panel = new THREE.Mesh(S.unitPlane, solarM);
      panel.rotation.x = -Math.PI * 0.5;
      panel.position.set(s * 3.15, 0.04, 0);
      panel.scale.set(4.9, 1.22, 1);
      root.add(panel);
    }
    // Iconic blue-glowing NSTAR Xenon Ion Thruster plume!
    const ionMat = new THREE.MeshBasicMaterial({
      color: 0x52dcff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const ionCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 12, 1, true), ionMat);
    ionCone.rotation.x = Math.PI * 0.5;
    ionCone.position.set(0, 0, -1.65);
    root.add(ionCone);
    return { root, ionMat, ionCone };
  }

  function _playCeresAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'cerealia') {
      const notes = [587.33, 739.99, 880.0, 1174.66];
      for (let i = 0; i < notes.length; i++) {
        audio.tone(notes[i], { type: 'sine', dur: 0.36, vol: 0.08, at: i * 0.08, echo: true });
      }
    } else if (kind === 'ahuna') {
      audio.tone(146.83, { type: 'triangle', dur: 1.05, vol: 0.10, slide: 220.0, echo: true });
      audio.tone(440.0, { type: 'sine', dur: 0.55, vol: 0.075, at: 0.18, echo: true });
    } else {
      audio.tone(659.25, { type: 'sine', dur: 0.42, vol: 0.08, slide: 987.77, echo: true });
      audio.tone(1318.5, { type: 'sine', dur: 0.48, vol: 0.065, at: 0.15, echo: true });
    }
  }

  registerPlanetModule('ceres', {
    // Authentic dark carbonaceous asteroid-belt regolith so bright Na2CO3 salt domes gleam dramatically!
    specPatch: {
      groundA: 0x5f636e,
      groundB: 0x3c4049,
      rockCol: 0x4c505a,
      skyTop: 0x010308,
      skyMid: 0x02040b,
      skyHoriz: 0x040712,
      fogColor: 0x040712,
      fogNear: 120,
      fogFar: 390
    },

    // 1. Geological Sculpting:
    //    • Terraced Occator Crater rim, inner slump benches & central Cerealia fracture pit
    //    • Radial fluted cryovolcanic ribs around Ahuna Mons
    //    • Subtle ancient carbonaceous craterlet dimples across outer regolith
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // A) Terraced Occator Crater Rim & Central Cerealia Pit (0, -36)
      const dOcc = Math.hypot(x - POS_OCCATOR.x, z - POS_OCCATOR.z);
      if (dOcc < POS_OCCATOR.r * 1.65) {
        const ang = Math.atan2(z - POS_OCCATOR.z, x - POS_OCCATOR.x);
        const u = dOcc / POS_OCCATOR.r;
        // Walkable south overlook notch facing spawn (0, 13) & Cerealia station (0, -18.5)
        const southPass = 1.0 - 0.68 * Math.exp(-Math.pow((ang - Math.PI * 0.5) / 0.46, 2));
        const rimCrest = Math.exp(-Math.pow((u - 1.04) / 0.16, 2)) * 2.6 * southPass;
        const innerTerrace = Math.exp(-Math.pow((u - 0.78) / 0.09, 2)) * 1.15 * southPass;
        // Central Cerealia Facula fracture pit surrounding the gleaming central salt dome
        const pitMoat = Math.exp(-Math.pow((u - 0.28) / 0.12, 2)) * -0.95;
        const domeRise = u < 0.22 ? Math.pow(1.0 - u / 0.22, 1.3) * 1.35 : 0;
        delta += (rimCrest + innerTerrace + pitMoat + domeRise) * _clearMask(x, z, POS_ACT_CEREALIA.x, POS_ACT_CEREALIA.z, 3.6, 7.0);
      }

      // B) Ahuna Mons Steep Solitary Cryovolcanic Dome Fluted Shoulder Ribs (34, -14)
      const dAh = Math.hypot(x - POS_AHUNA.x, z - POS_AHUNA.z);
      if (dAh > 5.5 && dAh < POS_AHUNA.r * 1.35) {
        const ang = Math.atan2(z - POS_AHUNA.z, x - POS_AHUNA.x);
        const u = dAh / POS_AHUNA.r;
        const flankEnv = Math.exp(-Math.pow((u - 0.78) / 0.24, 2));
        const ribs = Math.pow(0.5 + 0.5 * Math.sin(ang * 11.0 + 0.4), 2.0) * 1.15;
        delta += ribs * flankEnv * _clearMask(x, z, POS_ACT_AHUNA.x, POS_ACT_AHUNA.z, 3.8, 7.2);
      }

      // C) Crisp Ancient Micro-Crater Dimples across the Outer Carbonaceous Plains
      const rOrig = Math.hypot(x, z);
      if (rOrig < 108) {
        let clear = _clearMask(x, z, 0, 13, 14.0, 21.0);
        clear *= _clearMask(x, z, 11, 15, 7.5, 12.0);
        clear *= _clearMask(x, z, -12, 12, 7.5, 12.0);
        clear *= _clearMask(x, z, POS_OCCATOR.x, POS_OCCATOR.z, 24.0, 30.0);
        clear *= _clearMask(x, z, POS_AHUNA.x, POS_AHUNA.z, 17.0, 23.0);
        clear *= _clearMask(x, z, POS_VINALIA.x, POS_VINALIA.z, 15.0, 21.0);
        clear *= _clearMask(x, z, POS_ACT_CEREALIA.x, POS_ACT_CEREALIA.z, 4.2, 8.2);
        clear *= _clearMask(x, z, POS_ACT_AHUNA.x, POS_ACT_AHUNA.z, 4.2, 8.2);
        clear *= _clearMask(x, z, POS_ACT_VINALIA.x, POS_ACT_VINALIA.z, 4.2, 8.2);
        if (clear > 0.004 && typeof fbm2 === 'function') {
          const fade = 1.0 - _smoothstep(74, 106, rOrig);
          const n = fbm2(x * 0.065 + 4.3, z * 0.065 - 2.9, 2);
          delta += n * 0.48 * fade * clear;
        }
      }

      return delta;
    },

    // 2. Razor-Sharp Deep-Space Airless Sky + Readable Starlight Fill over Dark Regolith
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x010308);
        if (u.uMid?.value) u.uMid.value.setHex(0x02040b);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0x040712);
        if (u.uAirless) u.uAirless.value = 1.0;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0x8894a6);
        surface.hemi.groundColor.setHex(0x4c525c);
        surface.hemi.intensity = 1.24;
        surface._baseHemiInt = 1.24;
      }
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0x8490a4);
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x4a505a);
    },

    // 3. Build Zodiacal Belt Sky, Sunlit Tumbling Asteroids, 3 Bespoke Landmarks & Dawn Orbiter
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20150306) : helpers.rng; // NASA Dawn Ceres orbit insertion!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0x040712,
        near: surface.spec?.fogNear ?? 120,
        far: surface.spec?.fogFar ?? 390
      };

      const steelM = sciFiMat(0xdce6f4, { roughness: 0.22, metalness: 0.82, env: 1, rimColor: 0x70f0ff, rimStrength: 0.36 });
      const goldM  = sciFiMat(0xf4c246, { roughness: 0.18, metalness: 0.92, env: 1 });
      const darkM  = sciFiMat(0x212838, { roughness: 0.42, metalness: 0.72 });
      const sparkleTex = _makeIceSparkleTex(helpers.makeCanvasTex);

      const state = {
        zodiacMat: null,
        cerealiaMat: null,
        vinaliaMat: null,
        ahunaMat: null,
        cerealiaPulseT: 0,
        ahunaPulseT: 0,
        vinaliaPulseT: 0,
        skyBeltInst: null,
        skyBeltData: [],
        vinaliaPosAttr: null,
        vinaliaSeed: null,
        vinaliaCount: 0,
        vinaliaBaseY: 0,
        cerealiaPosAttr: null,
        cerealiaSeed: null,
        cerealiaCount: 0,
        cerealiaBaseY: 0,
        dawnCraft: null,
        dawnAng: -0.9,
        dawnPassT: 0
      };

      // ======================================================================
      // A) MAIN ASTEROID BELT ZODIACAL BAND & TUMBLING SUNLIT BOULDER SILHOUETTES
      // ======================================================================
      const zodiacMat = _makeZodiacalBeltMat();
      const zodiacDome = new THREE.Mesh(new THREE.SphereGeometry(268, 36, 20), zodiacMat);
      zodiacDome.renderOrder = -8;
      group.add(zodiacDome);
      state.zodiacMat = zodiacMat;

      // Delicate belt-plane sunlit dust glints tracing the zodiacal band
      const nDust = isTouch ? 180 : 280;
      const dPos = new Float32Array(nDust * 3);
      for (let i = 0; i < nDust; i++) {
        const az = -140 + rng() * 280;
        const el = 18 + Math.sin(THREE.MathUtils.degToRad(az + 24)) * 13 + (rng() + rng() - 1) * 7.5;
        const aRad = THREE.MathUtils.degToRad(az);
        const eRad = THREE.MathUtils.degToRad(_clamp(el, 6, 58));
        const dist = 248 + rng() * 14;
        dPos[i * 3]     = Math.sin(aRad) * Math.cos(eRad) * dist;
        dPos[i * 3 + 1] = Math.sin(eRad) * dist;
        dPos[i * 3 + 2] = -Math.cos(aRad) * Math.cos(eRad) * dist;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      const dPts = new THREE.Points(dGeo, new THREE.PointsMaterial({
        color: 0xf4e8d2, size: 1.55, map: sparkleTex,
        transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      dPts.renderOrder = -7;
      group.add(dPts);

      // 14 tumbling distant sunlit asteroid boulder silhouettes along the Main Asteroid Belt!
      const nBeltRocks = 14;
      const skyBoulderMat = _makeSkyBoulderMat();
      const skyBeltInst = new THREE.InstancedMesh(S.skyAsteroid, skyBoulderMat, nBeltRocks);
      skyBeltInst.renderOrder = -6;
      skyBeltInst.frustumCulled = false;
      for (let i = 0; i < nBeltRocks; i++) {
        const azDeg = -84 + (i / (nBeltRocks - 1)) * 168 + (rng() - 0.5) * 9;
        const elDeg = 16 + Math.sin(THREE.MathUtils.degToRad(azDeg + 20)) * 12 + (rng() - 0.5) * 10;
        const aRad = THREE.MathUtils.degToRad(azDeg);
        const eRad = THREE.MathUtils.degToRad(_clamp(elDeg, 9, 44));
        const dist = 212 + (i % 4) * 14 + rng() * 10;
        const px = Math.sin(aRad) * Math.cos(eRad) * dist;
        const py = Math.sin(eRad) * dist;
        const pz = -Math.cos(aRad) * Math.cos(eRad) * dist;
        const sc = 1.65 + (i % 3) * 0.85 + rng() * 0.7;
        state.skyBeltData.push({
          x: px, y: py, z: pz,
          sx: sc * (0.9 + rng() * 0.4),
          sy: sc * (0.68 + rng() * 0.35),
          sz: sc * (0.85 + rng() * 0.35),
          rx: rng() * 6.28, ry: rng() * 6.28, rz: rng() * 6.28,
          vx: (0.06 + rng() * 0.10) * (i % 2 ? 1 : -1),
          vy: (0.12 + rng() * 0.14) * (i % 3 ? 1 : -1),
          vz: 0.05 + rng() * 0.08
        });
        const sh = 0.52 + rng() * 0.28;
        skyBeltInst.setColorAt(i, _col.setRGB(sh * 1.04, sh * 1.0, sh * 0.96));
      }
      skyBeltInst.instanceColor.needsUpdate = true;
      group.add(skyBeltInst);
      state.skyBeltInst = skyBeltInst;

      // ======================================================================
      // B) LANDMARK 1: CEREALIA FACULA BRIGHT SALT DOME INSIDE OCCATOR (0, -36)
      // ======================================================================
      const occY = surface.getHeight(POS_OCCATOR.x, POS_OCCATOR.z);
      state.cerealiaBaseY = occY;
      const cerealiaMat = _makeSaltFaculaMat(fogCfg, 0.0);
      const occFloorGeo = new THREE.PlaneGeometry(POS_OCCATOR.r * 1.48, POS_OCCATOR.r * 1.48, 28, 28);
      occFloorGeo.rotateX(-Math.PI * 0.5);
      const ofPos = occFloorGeo.attributes.position;
      for (let i = 0; i < ofPos.count; i++) {
        const wx = POS_OCCATOR.x + ofPos.getX(i);
        const wz = POS_OCCATOR.z + ofPos.getZ(i);
        ofPos.setXYZ(i, wx, surface.getHeight(wx, wz) + 0.14, wz);
      }
      occFloorGeo.computeVertexNormals();
      const occFloor = new THREE.Mesh(occFloorGeo, cerealiaMat);
      occFloor.renderOrder = 3;
      group.add(occFloor);
      state.cerealiaMat = cerealiaMat;

      // Faint sublimating cryo-brine vapor glints rising gently from Cerealia Facula's dome!
      const cSparkCount = isTouch ? 36 : 60;
      const cArr = new Float32Array(cSparkCount * 3);
      const cSeed = new Float32Array(cSparkCount * 4);
      for (let i = 0; i < cSparkCount; i++) {
        cSeed[i * 4]     = rng();
        cSeed[i * 4 + 1] = rng() * Math.PI * 2;
        cSeed[i * 4 + 2] = 0.12 + rng() * 0.14;
        cSeed[i * 4 + 3] = 1.2 + rng() * 7.8;
        cArr[i * 3 + 1]  = occY + cSeed[i * 4] * 7.5;
      }
      const cGeo = new THREE.BufferGeometry();
      const cPosAttr = new THREE.Float32BufferAttribute(cArr, 3);
      cGeo.setAttribute('position', cPosAttr);
      const cPts = new THREE.Points(cGeo, new THREE.PointsMaterial({
        size: isTouch ? 0.56 : 0.48,
        color: 0xe6fbff,
        map: sparkleTex,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      cPts.frustumCulled = false;
      group.add(cPts);
      state.cerealiaPosAttr = cPosAttr;
      state.cerealiaSeed = cSeed;
      state.cerealiaCount = cSparkCount;

      if (typeof helpers.makeBadge === 'function') {
        const cb = helpers.makeBadge('Cerealia Facula Salt Dome', 0x70f0ff);
        cb.position.set(POS_OCCATOR.x, occY + 6.4, POS_OCCATOR.z);
        group.add(cb);
      }

      // ======================================================================
      // C) LANDMARK 2: AHUNA MONS CRYOVOLCANO (34, -14) + BRIGHT SALT STREAKS
      // ======================================================================
      const ahBaseY = surface.getHeight(POS_AHUNA.x, POS_AHUNA.z - POS_AHUNA.r * 1.15);
      const ahunaMat = _makeAhunaStreakMat(fogCfg);
      const ahunaShell = new THREE.Mesh(S.ahunaFlank, ahunaMat);
      ahunaShell.position.set(POS_AHUNA.x, ahBaseY + 0.12, POS_AHUNA.z);
      ahunaShell.renderOrder = 3;
      group.add(ahunaShell);
      state.ahunaMat = ahunaMat;

      if (typeof helpers.makeBadge === 'function') {
        const ahTopY = surface.getHeight(POS_AHUNA.x, POS_AHUNA.z);
        const ab = helpers.makeBadge('Ahuna Mons Cryovolcano', 0x80dfff);
        ab.position.set(POS_AHUNA.x, ahTopY + 6.6, POS_AHUNA.z);
        group.add(ab);
      }

      // ======================================================================
      // D) LANDMARK 3: VINALIA FACULAE BRINE VENTS (-32, -14) + ICE SPARKLE
      // ======================================================================
      const vinY = surface.getHeight(POS_VINALIA.x, POS_VINALIA.z);
      state.vinaliaBaseY = vinY;
      const vinaliaMat = _makeSaltFaculaMat(fogCfg, 1.0);
      const vinGeo = new THREE.PlaneGeometry(POS_VINALIA.r * 1.52, POS_VINALIA.r * 1.52, 22, 22);
      vinGeo.rotateX(-Math.PI * 0.5);
      const vp = vinGeo.attributes.position;
      for (let i = 0; i < vp.count; i++) {
        const wx = POS_VINALIA.x + vp.getX(i);
        const wz = POS_VINALIA.z + vp.getZ(i);
        vp.setXYZ(i, wx, surface.getHeight(wx, wz) + 0.14, wz);
      }
      vinGeo.computeVertexNormals();
      const vinFloor = new THREE.Mesh(vinGeo, vinaliaMat);
      vinFloor.renderOrder = 3;
      group.add(vinFloor);
      state.vinaliaMat = vinaliaMat;

      // Shimmering crystalline evaporite salt spires ringing Vinalia Faculae & Occator!
      const nSaltSpires = isTouch ? 26 : 42;
      const saltInst = new THREE.InstancedMesh(S.saltCrystal, rockInstancedMat(0xf2fcff, { fog: fogCfg }), nSaltSpires);
      for (let i = 0; i < nSaltSpires; i++) {
        const atVinalia = i < Math.floor(nSaltSpires * 0.62);
        const cx = atVinalia ? POS_VINALIA.x : POS_OCCATOR.x;
        const cz = atVinalia ? POS_VINALIA.z : POS_OCCATOR.z;
        const a = rng() * Math.PI * 2;
        const rr = atVinalia ? (1.8 + rng() * 7.8) : (4.8 + rng() * 7.5);
        const x = cx + Math.cos(a) * rr;
        const z = cz + Math.sin(a) * rr;
        const y = surface.getHeight(x, z);
        const sc = 0.42 + rng() * 0.85;
        _v1.set(x, y - 0.08, z);
        _e.set((rng() - 0.5) * 0.34, rng() * Math.PI * 2, (rng() - 0.5) * 0.34);
        _q.setFromEuler(_e);
        _v2.set(sc * (0.7 + rng() * 0.4), sc * (0.9 + rng() * 0.9), sc * (0.7 + rng() * 0.4));
        _m4.compose(_v1, _q, _v2);
        saltInst.setMatrixAt(i, _m4);
        const br = 0.94 + rng() * 0.12;
        saltInst.setColorAt(i, _col.setRGB(br * 0.94, br * 0.99, Math.min(1.12, br * 1.05)));
      }
      saltInst.instanceMatrix.needsUpdate = true;
      saltInst.instanceColor.needsUpdate = true;
      saltInst.computeBoundingSphere();
      group.add(saltInst);

      // Continuous sublimating ice-crystal sparkle drifting above Vinalia Faculae Brine Vents!
      const vSparkCount = isTouch ? 48 : 84;
      const vArr = new Float32Array(vSparkCount * 3);
      const vSeed = new Float32Array(vSparkCount * 4);
      for (let i = 0; i < vSparkCount; i++) {
        vSeed[i * 4]     = rng();
        vSeed[i * 4 + 1] = rng() * Math.PI * 2;
        vSeed[i * 4 + 2] = 0.14 + rng() * 0.16;
        vSeed[i * 4 + 3] = 0.8 + rng() * 8.6;
        vArr[i * 3 + 1]  = vinY + vSeed[i * 4] * 8.5;
      }
      const vGeo = new THREE.BufferGeometry();
      const vPosAttr = new THREE.Float32BufferAttribute(vArr, 3);
      vGeo.setAttribute('position', vPosAttr);
      const vPts = new THREE.Points(vGeo, new THREE.PointsMaterial({
        size: isTouch ? 0.62 : 0.54,
        color: 0xbef6ff,
        map: sparkleTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      vPts.frustumCulled = false;
      group.add(vPts);
      state.vinaliaPosAttr = vPosAttr;
      state.vinaliaSeed = vSeed;
      state.vinaliaCount = vSparkCount;

      if (typeof helpers.makeBadge === 'function') {
        const vb = helpers.makeBadge('Vinalia Faculae Brine Vents', 0x55e2ff);
        vb.position.set(POS_VINALIA.x, vinY + 5.6, POS_VINALIA.z);
        group.add(vb);
      }

      // ======================================================================
      // E) DARK CARBONACEOUS CHONDRITE BOULDERS ALONG OCCATOR RIM & PLAINS
      // ======================================================================
      const nCarb = isTouch ? 34 : 56;
      const carbInst = new THREE.InstancedMesh(S.carbBoulder, rockInstancedMat(0x454952, { fog: fogCfg }), nCarb);
      for (let i = 0; i < nCarb; i++) {
        let x, z, sc;
        if (i < Math.floor(nCarb * 0.5)) {
          // Rim boulders around Occator Crater (leaving south overlook pass open!)
          const a = -0.9 + (i / (nCarb * 0.5)) * 4.4 + rng() * 0.16;
          const rr = POS_OCCATOR.r * (1.02 + rng() * 0.28);
          x = POS_OCCATOR.x + Math.cos(a) * rr;
          z = POS_OCCATOR.z + Math.sin(a) * rr;
          sc = 0.8 + rng() * 1.65;
        } else {
          const a = rng() * Math.PI * 2;
          const rr = 19 + rng() * 64;
          x = Math.cos(a) * rr;
          z = Math.sin(a) * rr - 10;
          sc = 0.55 + rng() * 1.4;
        }
        const clear = helpers.isClear(x, z, 5.0)
          && Math.hypot(x - POS_ACT_CEREALIA.x, z - POS_ACT_CEREALIA.z) > 4.6
          && Math.hypot(x - POS_ACT_AHUNA.x, z - POS_ACT_AHUNA.z) > 4.6
          && Math.hypot(x - POS_ACT_VINALIA.x, z - POS_ACT_VINALIA.z) > 4.6
          && Math.hypot(x - POS_OCCATOR.x, z - POS_OCCATOR.z) > POS_OCCATOR.r * 0.92;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          _v1.set(x, y - 0.10, z);
          _e.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.0 + rng() * 0.45), sc * (0.58 + rng() * 0.42), sc * (0.92 + rng() * 0.4));
        }
        _m4.compose(_v1, _q, _v2);
        carbInst.setMatrixAt(i, _m4);
        const sh = 0.78 + rng() * 0.36;
        carbInst.setColorAt(i, _col.setRGB(sh * 0.98, sh * 1.0, sh * 1.05));
      }
      carbInst.instanceMatrix.needsUpdate = true;
      carbInst.instanceColor.needsUpdate = true;
      carbInst.computeBoundingSphere();
      group.add(carbInst);

      // ======================================================================
      // F) ANIMATED NASA DAWN ION-DRIVE ORBITER OVERHEAD
      // ======================================================================
      const dawnCraft = _buildDawnCraft(GEO, addPart, sciFiMat, S, helpers.makeCanvasTex);
      dawnCraft.root.scale.setScalar(1.25);
      dawnCraft.root.position.set(-22, 34, -32);
      group.add(dawnCraft.root);
      state.dawnCraft = dawnCraft;
      if (typeof helpers.makeBadge === 'function') {
        const db = helpers.makeBadge('NASA Dawn Ion Orbiter', 0x70f0ff);
        db.position.set(0, 2.5, 0);
        dawnCraft.root.add(db);
      }

      // ======================================================================
      // G) 3 FOG-OF-WAR COMPLIANT INTERACTIVE NASA DAWN FIELD SITES
      // ======================================================================
      // 1) Cerealia Facula Bright Salt Dome Analyzer (0, -18.5)
      const cerItem = helpers.addInteractable({
        id: 'ceres_cerealia_facula',
        label: 'Analyze Cerealia Facula Salt',
        badge: 'Cerealia Facula Salt Dome',
        x: POS_ACT_CEREALIA.x,
        z: POS_ACT_CEREALIA.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 9.0,
        color: 0x70f0ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.cerealiaPulseT = 1.0;
          st.dawnPassT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`✨ <b>Cerealia Facula (Occator Crater):</b> NASA’s Dawn revealed gleaming sodium-carbonate salt left behind when deep subsurface brine erupted less than 2 million years ago!${bonus}`, 5.4);
          _playCeresAudio(h.audio, 'cerealia');
        }
      });
      addPart(cerItem.root, GEO.cyl, darkM, [0, 0.24, 0], { scale: [0.68, 0.42, 0.68] });
      addPart(cerItem.root, GEO.cyl, steelM, [0, 1.32, 0], { scale: [0.11, 2.0, 0.11] });
      const cDish = new THREE.Mesh(S.dawnDish, steelM);
      cDish.position.set(0, 2.34, 0);
      cDish.rotation.set(-0.42, 0.25, 0);
      cDish.scale.setScalar(0.72);
      cerItem.root.add(cDish);

      // 2) Ahuna Mons Cryovolcano Scanner (19.5, -14.5)
      const ahItem = helpers.addInteractable({
        id: 'ceres_ahuna_mons',
        label: 'Scan Ahuna Mons Cryovolcano',
        badge: 'Ahuna Mons Cryovolcano',
        x: POS_ACT_AHUNA.x,
        z: POS_ACT_AHUNA.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 9.0,
        color: 0x80dfff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.ahunaPulseT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🏔️ <b>Ahuna Mons Cryovolcano:</b> A steep 4-km solitary ice mountain extruded like viscous salty mud from Ceres’s mantle — streaked with bright downslope carbonate salt!${bonus}`, 5.4);
          _playCeresAudio(h.audio, 'ahuna');
        }
      });
      addPart(ahItem.root, GEO.cyl, goldM, [0, 0.24, 0], { scale: [0.66, 0.42, 0.66] });
      addPart(ahItem.root, GEO.cyl, steelM, [0, 1.28, 0], { scale: [0.13, 1.85, 0.13] });
      addPart(ahItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x80dfff }), [0, 2.34, 0], { scale: 0.62, rot: [Math.PI * 0.5, 0, 0] });

      // 3) Vinalia Faculae Brine Vent Sampler (-19, -15.5)
      const vinItem = helpers.addInteractable({
        id: 'ceres_vinalia_vents',
        label: 'Sample Vinalia Brine Vents',
        badge: 'Vinalia Faculae Brine Vents',
        x: POS_ACT_VINALIA.x,
        z: POS_ACT_VINALIA.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 9.0,
        color: 0x55e2ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.vinaliaPulseT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`💎 <b>Vinalia Faculae Brine Vents:</b> Dawn’s spectrometer detected hydrated hydrohalite salt crystals shimmering as trace brine ice slowly sublimates into space!${bonus}`, 5.4);
          _playCeresAudio(h.audio, 'vinalia');
        }
      });
      addPart(vinItem.root, GEO.cyl, darkM, [0, 0.24, 0], { scale: [0.64, 0.40, 0.64] });
      addPart(vinItem.root, GEO.cyl, steelM, [0, 1.25, 0], { scale: [0.12, 1.8, 0.12] });
      addPart(vinItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0x55e2ff }), [0, 2.30, 0], { scale: 0.28 });

      return state;
    },

    // 4. Per-Frame Animations: Belt Asteroids, Sublimating Brine Sparkles & Dawn Orbiter
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      if (state.cerealiaPulseT > 0) state.cerealiaPulseT = Math.max(0, state.cerealiaPulseT - dt * 0.30);
      if (state.ahunaPulseT > 0) state.ahunaPulseT = Math.max(0, state.ahunaPulseT - dt * 0.30);
      if (state.vinaliaPulseT > 0) state.vinaliaPulseT = Math.max(0, state.vinaliaPulseT - dt * 0.30);
      if (state.dawnPassT > 0) state.dawnPassT = Math.max(0, state.dawnPassT - dt * 0.16);

      if (state.zodiacMat) state.zodiacMat.uniforms.uTime.value = t * motion;
      if (state.cerealiaMat) {
        state.cerealiaMat.uniforms.uTime.value = t * motion;
        state.cerealiaMat.uniforms.uPulse.value = state.cerealiaPulseT;
      }
      if (state.vinaliaMat) {
        state.vinaliaMat.uniforms.uTime.value = t * motion;
        state.vinaliaMat.uniforms.uPulse.value = state.vinaliaPulseT;
      }
      if (state.ahunaMat) {
        state.ahunaMat.uniforms.uPulse.value = state.ahunaPulseT;
      }

      // Slowly tumble distant sunlit Main Asteroid Belt boulder silhouettes
      if (state.skyBeltInst && state.skyBeltData.length) {
        const list = state.skyBeltData;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          b.rx += b.vx * dt * motion;
          b.ry += b.vy * dt * motion;
          b.rz += b.vz * dt * motion;
          _v1.set(b.x, b.y, b.z);
          _e.set(b.rx, b.ry, b.rz);
          _q.setFromEuler(_e);
          _v2.set(b.sx, b.sy, b.sz);
          _m4.compose(_v1, _q, _v2);
          state.skyBeltInst.setMatrixAt(i, _m4);
        }
        state.skyBeltInst.instanceMatrix.needsUpdate = true;
      }

      // Sublimating ice-crystal sparkles gently lifting above Vinalia Faculae Brine Vents
      if (state.vinaliaPosAttr && state.vinaliaSeed) {
        const arr = state.vinaliaPosAttr.array;
        const seed = state.vinaliaSeed;
        const baseY = state.vinaliaBaseY;
        const boost = 1.0 + state.vinaliaPulseT * 1.4;
        for (let i = 0; i < state.vinaliaCount; i++) {
          let u = seed[i * 4] + seed[i * 4 + 2] * dt * boost * motion;
          if (u >= 1.0) u -= Math.floor(u);
          seed[i * 4] = u;
          const ang = seed[i * 4 + 1] + u * 1.2;
          const rr = seed[i * 4 + 3] * (0.85 + u * 0.25);
          arr[i * 3]     = POS_VINALIA.x + Math.cos(ang) * rr;
          arr[i * 3 + 1] = baseY + 0.35 + u * (7.8 + state.vinaliaPulseT * 4.5);
          arr[i * 3 + 2] = POS_VINALIA.z + Math.sin(ang) * rr;
        }
        state.vinaliaPosAttr.needsUpdate = true;
      }

      // Faint sparkling brine vapor glints rising over Cerealia Facula inside Occator Crater
      if (state.cerealiaPosAttr && state.cerealiaSeed) {
        const arr = state.cerealiaPosAttr.array;
        const seed = state.cerealiaSeed;
        const baseY = state.cerealiaBaseY;
        const boost = 1.0 + state.cerealiaPulseT * 1.4;
        for (let i = 0; i < state.cerealiaCount; i++) {
          let u = seed[i * 4] + seed[i * 4 + 2] * dt * boost * motion;
          if (u >= 1.0) u -= Math.floor(u);
          seed[i * 4] = u;
          const ang = seed[i * 4 + 1] + u * 0.8;
          const rr = seed[i * 4 + 3] * (0.75 + u * 0.35);
          arr[i * 3]     = POS_OCCATOR.x + Math.cos(ang) * rr;
          arr[i * 3 + 1] = baseY + 0.6 + u * (7.2 + state.cerealiaPulseT * 4.0);
          arr[i * 3 + 2] = POS_OCCATOR.z + Math.sin(ang) * rr;
        }
        state.cerealiaPosAttr.needsUpdate = true;
      }

      // Animate NASA Dawn Ion-Drive Orbiter gliding overhead with glowing cyan xenon thrust
      if (state.dawnCraft) {
        state.dawnAng += dt * (0.12 + state.dawnPassT * 0.18) * motion;
        const a = state.dawnAng;
        const rx = 50 - state.dawnPassT * 12;
        const rz = 32 - state.dawnPassT * 8;
        const cx = Math.cos(a) * rx;
        const cz = -24 + Math.sin(a) * rz;
        const cy = 32 - state.dawnPassT * 8 + Math.sin(a * 2.0) * 2.2;
        state.dawnCraft.root.position.set(cx, cy, cz);
        const vx = -Math.sin(a) * rx;
        const vz = Math.cos(a) * rz;
        state.dawnCraft.root.rotation.set(0.05 * Math.sin(a * 2.0), Math.atan2(vx, vz), -0.10);
        state.dawnCraft.ionMat.opacity = 0.48 + 0.18 * Math.sin(t * 9.0) + state.dawnPassT * 0.30;
        const pLen = 1.0 + 0.18 * Math.sin(t * 14.0) + state.dawnPassT * 0.45;
        state.dawnCraft.ionCone.scale.set(1, pLen, 1);
      }
    }
  });
})();
