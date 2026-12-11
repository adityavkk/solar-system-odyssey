// ============================================================================
// planets/europa.js — Dedicated Rich Europa Ocean-Moon Module (Odyssey v12.0)
// Authentic NASA Galileo / Europa Clipper cryosphere & ocean science:
//   • Gleaming fractured cyan-white water-ice plains & tilted chaos rafts
//   • Crisscrossing reddish-brown hydrated-salt lineae ridges
//   • Translucent fractured ice fissures with glowing blue subsurface ocean
//     caustic shimmer visible underneath (custom GLSL parallax depth shader!)
//   • Active water-vapor cryo-vent plume with gentle thermal/cryo updraft lift
//   • Animated overhead NASA Europa Clipper spacecraft flyby tribute sweeping
//     a cyan REASON ice-penetrating radar fan across the frozen shell
//   • 3 Fog-of-War compliant interactive field sites:
//       1) Europa Clipper REASON Radar Relay (16, 4)
//       2) Subsurface Brine Fissure Sampler (-18, -14)
//       3) Active Cryo-Vent Plume Monitor (22, -21.5)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Constants (clear of Spawn (0,13), Ship (11,15), Base (-12,12) & Landmarks) ---
  const POS_BOREHOLE = { x: 0, z: -34, r: 16 };
  const POS_LINEAE = { x: -34, z: -14, r: 16 };
  const POS_PLUME = { x: 32, z: -12, r: 13 };

  // Bespoke active cryo-vent (clear of existing toys [24,-4], [18,-22], [-14,-4])
  const POS_VENT = { x: 22, z: -27, height: 24, plumeR: 4.6 };

  // Interactive Sites
  const POS_ACT_CLIPPER = { x: 16, z: 4 };
  const POS_ACT_FISSURE = { x: -18, z: -14 };
  const POS_ACT_VENT = { x: 22, z: -22.2 };

  // 5 crisscrossing translucent ocean-shimmer fissure trenches & flanking reddish lineae
  const FISSURE_DEFS = [
    { x: -16, z: -18, len: 36, w: 2.3, ang: 0.48 },
    { x: 14,  z: -14, len: 32, w: 2.1, ang: -0.62 },
    { x: -24, z: 4,   len: 28, w: 1.9, ang: -0.35 },
    { x: 20,  z: -32, len: 30, w: 2.0, ang: 0.82 },
    { x: -6,  z: -20, len: 24, w: 1.8, ang: 1.18 }
  ];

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

    // Fractured tilted reddish-brown salt-crust lineae ridge block
    const ridgeBase = new THREE.DodecahedronGeometry(1.0, 1);
    const rPos = ridgeBase.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      let vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
      const rough = 0.82 + 0.24 * Math.sin(vx * 4.2 + vz * 3.1) * Math.cos(vy * 3.7);
      vx *= rough * 0.85;
      vz *= rough * 1.45;
      vy = vy < -0.25 ? (-0.25 + (vy + 0.25) * 0.35) : (vy * rough * 0.92);
      rPos.setXYZ(i, vx, vy + 0.28, vz);
    }
    const lineaeBlock = ridgeBase.toNonIndexed();
    ridgeBase.dispose();
    lineaeBlock.computeVertexNormals();

    // Gleaming faceted glacial crystal spire
    const iceSpire = new THREE.ConeGeometry(0.65, 2.2, 5);
    iceSpire.translate(0, 1.0, 0);

    // Open parabolic Europa Clipper High-Gain Dish
    const dishPts = [];
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      dishPts.push(new THREE.Vector3(0.05 + f * 0.95, 0.24 * f * f, 0));
    }
    const clipperDish = new THREE.LatheGeometry(dishPts, 20);
    clipperDish.computeVertexNormals();

    // Open tapered water-vapor cryo-plume cone
    const ventPlume = new THREE.CylinderGeometry(2.6, 0.42, 1.0, 20, 1, true);
    ventPlume.translate(0, 0.5, 0);

    // Sweeping radar fan beam (unit cone open-ended)
    const radarCone = new THREE.ConeGeometry(1.0, 1.0, 20, 1, true);
    const unitPlane = new THREE.PlaneGeometry(1, 1);
    const flatDisc = new THREE.CircleGeometry(1.0, 32);

    _SHARED = {
      lineaeBlock: ms(lineaeBlock),
      iceSpire: ms(iceSpire),
      clipperDish: ms(clipperDish),
      ventPlume: ms(ventPlume),
      radarCone: ms(radarCone),
      unitPlane: ms(unitPlane),
      flatDisc: ms(flatDisc)
    };
    return _SHARED;
  }

  // --- Procedural Canvas Textures ---
  function _makeFrostSparkleTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      g.addColorStop(0.32, 'rgba(165, 240, 255, 0.85)');
      g.addColorStop(0.70, 'rgba(65, 196, 255, 0.28)');
      g.addColorStop(1.0, 'rgba(30, 140, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function _makeClipperSolarTex(makeCanvasTexFn) {
    return makeCanvasTexFn(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#0c1c3e';
      ctx.fillRect(0, 0, w, h);
      const gr = ctx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(46, 134, 240, 0.35)');
      gr.addColorStop(0.5, 'rgba(18, 62, 142, 0.12)');
      gr.addColorStop(1, 'rgba(90, 198, 255, 0.38)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(180, 224, 255, 0.65)';
      ctx.lineWidth = 1.5;
      for (let x = 16; x < w; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, 3); ctx.lineTo(x, h - 3); ctx.stroke();
      }
      ctx.strokeStyle = '#e5b94c';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    });
  }

  // --- Translucent Ice Fissure with Glowing Subsurface Ocean Shimmer Shader ---
  function _makeOceanFissureMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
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
          // Jagged crack profile along length (vUv.x) and across width (vUv.y)
          float jitter = (n2(vec2(vUv.x * 16.0, 2.3)) - 0.5) * 0.24;
          float across = abs((vUv.y - 0.5) * 2.0 + jitter);
          float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float crackMask = (1.0 - smoothstep(0.45, 0.98, across)) * endFade;
          if (crackMask < 0.01) discard;

          // Parallax-shifted subsurface ocean caustics shimmering beneath translucent ice!
          vec3 V = normalize(cameraPosition - vW);
          vec2 deepUv = vW.xz * 0.34 - V.xz * 0.65;
          float c1 = sin(deepUv.x * 3.8 + uTime * 1.4 + n2(deepUv * 1.5) * 3.2);
          float c2 = cos(deepUv.y * 4.2 - uTime * 1.1 + n2(deepUv * 2.1 + 4.0) * 2.8);
          float caustic = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 2.4);

          // Reddish-brown salt-stained fracture lip framing the glowing azure ocean abyss
          float lip = smoothstep(0.48, 0.82, across);
          vec3 abyssBlue = vec3(0.04, 0.26, 0.58);
          vec3 oceanGlow = vec3(0.18, 0.84, 1.0);
          vec3 saltLip = vec3(0.58, 0.30, 0.20);

          vec3 col = mix(abyssBlue, oceanGlow, clamp(caustic * (0.85 + uPulse * 0.9) + (1.0 - across) * 0.42 + uPulse * 0.45, 0.0, 1.0));
          // Translucent frozen ice specular glaze on top
          float glaze = pow(clamp(1.0 - max(V.y, 0.0), 0.0, 1.0), 2.2) * 0.48;
          col += vec3(0.76, 0.96, 1.0) * glaze;
          col = mix(col, saltLip, lip * 0.72);

          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), crackMask * (0.86 + uPulse * 0.12));
        }
      `
    });
  }

  // --- Volumetric Water-Vapor Cryo-Vent Plume Shader ---
  function _makeCryoVentMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0 }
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
        uniform float uSurge;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          float y = vUv.y;
          float env = smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.12, y);
          vec3 V = normalize(cameraPosition - vW);
          float soft = pow(clamp(abs(dot(normalize(vN), V)), 0.0, 1.0), 0.7);
          float scroll = y * 8.0 - uTime * (4.0 + uSurge * 2.5);
          float wisp = 0.54 + 0.28 * sin(scroll + vUv.x * 18.85) + 0.18 * cos(scroll * 1.5 - vUv.x * 12.56);
          vec3 col = mix(vec3(0.32, 0.84, 1.0), vec3(0.92, 0.99, 1.0), smoothstep(0.15, 0.85, y));
          float a = env * (0.28 + soft * 0.72) * clamp(wisp, 0.2, 1.0) * (0.30 + uSurge * 0.34);
          if (a < 0.005) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.82));
        }
      `
    });
  }

  // --- Build Miniature NASA Europa Clipper Spacecraft Tribute ---
  function _buildEuropaClipper(GEO, addPart, sciFiMat, S, makeCanvasTexFn) {
    const root = new THREE.Group();
    const goldM = sciFiMat(0xf4be3c, { roughness: 0.18, metalness: 0.92, env: 1, rimColor: 0xffe696, rimStrength: 0.45 });
    const whiteM = sciFiMat(0xf0f6ff, { roughness: 0.28, metalness: 0.22, rimColor: 0xa6e8ff, rimStrength: 0.35 });
    const darkM = sciFiMat(0x202938, { roughness: 0.40, metalness: 0.72 });
    const solarMat = new THREE.MeshBasicMaterial({ map: _makeClipperSolarTex(makeCanvasTexFn), side: THREE.DoubleSide });

    // Central gold-foil radiation vault + propulsion module
    addPart(root, GEO.cyl, goldM, [0, 0, 0], { scale: [0.62, 1.45, 0.62], rot: [Math.PI * 0.5, 0, 0] });
    addPart(root, GEO.box, darkM, [0, -0.34, 0.1], { scale: [0.76, 0.26, 0.95] });

    // Iconic 3-meter white parabolic High-Gain Dish mounted on top
    const dish = new THREE.Mesh(S.clipperDish, whiteM);
    dish.position.set(0, 0.62, -0.15);
    dish.scale.setScalar(0.92);
    root.add(dish);
    addPart(root, GEO.cyl, darkM, [0, 0.95, -0.15], { scale: [0.05, 0.55, 0.05] });

    // Signature massive twin Europa Clipper solar arrays (spanning ~14 units tip-to-tip!) + REASON dipole booms
    for (const s of [-1, 1]) {
      addPart(root, GEO.box, darkM, [s * 3.8, 0, 0], { scale: [6.4, 0.06, 0.14] });
      const panel = new THREE.Mesh(S.unitPlane, solarMat);
      panel.rotation.x = -Math.PI * 0.5;
      panel.position.set(s * 3.9, 0.04, 0);
      panel.scale.set(6.1, 1.55, 1);
      root.add(panel);
      // Perpendicular REASON HF/VHF ice-penetrating radar antenna booms
      addPart(root, GEO.cyl, whiteM, [s * 4.8, -0.08, 0], { scale: [0.03, 4.2, 0.03], rot: [Math.PI * 0.5, 0, 0] });
    }

    // Glowing cyan REASON ice-penetrating radar sweep cone pointing downward
    const radarMat = new THREE.MeshBasicMaterial({
      color: 0x58ecff, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const radarCone = new THREE.Mesh(S.radarCone, radarMat);
    radarCone.position.set(0, -14.0, 0);
    radarCone.scale.set(8.5, 28.0, 8.5);
    root.add(radarCone);

    // Subtle glowing nav beacon
    const navM = new THREE.MeshBasicMaterial({ color: 0x62f5ff });
    addPart(root, GEO.sphereLo, navM, [0, -0.52, 0.6], { scale: 0.14 });

    return { root, radarMat, radarCone };
  }

  function _playEuropaAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'radar') {
      const notes = [440, 587.33, 880, 1174.66];
      for (let i = 0; i < notes.length; i++) {
        audio.tone(notes[i], { type: 'sine', dur: 0.35, vol: 0.08, at: i * 0.11, echo: true });
      }
    } else if (kind === 'ocean') {
      audio.tone(146.83, { type: 'sine', dur: 1.25, vol: 0.11, slide: 220, attack: 0.06, lp: 1200, echo: true });
      audio.tone(587.33, { type: 'triangle', dur: 0.7, vol: 0.075, at: 0.16, slide: 783.99, echo: true });
    } else {
      if (typeof audio.noise === 'function') {
        audio.noise({ dur: 1.2, vol: 0.065, freq: 920, type: 'bandpass', q: 2.0 });
      }
      audio.tone(523.25, { type: 'sine', dur: 0.65, vol: 0.085, slide: 1046.5, echo: true });
    }
  }

  registerPlanetModule('europa', {
    // 1. Geological Sculpting: Crisscrossing double-ridge lineae scars & shallow ocean-fissure rifts
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // Keep spawn, ship, base, landmarks & interactable pads smooth
      let clear = _clearMask(x, z, 0, 13, 13.5, 20.0);
      clear *= _clearMask(x, z, POS_BOREHOLE.x, POS_BOREHOLE.z, 17.0, 23.0);
      clear *= _clearMask(x, z, POS_LINEAE.x, POS_LINEAE.z, 15.0, 21.0);
      clear *= _clearMask(x, z, POS_PLUME.x, POS_PLUME.z, 13.0, 19.0);
      clear *= _clearMask(x, z, POS_ACT_CLIPPER.x, POS_ACT_CLIPPER.z, 4.2, 8.2);
      clear *= _clearMask(x, z, POS_ACT_FISSURE.x, POS_ACT_FISSURE.z, 4.2, 8.2);
      clear *= _clearMask(x, z, POS_ACT_VENT.x, POS_ACT_VENT.z, 4.2, 8.2);

      if (clear > 0.002) {
        // Crisscrossing Europa double-ridge lineae flanking our translucent fissures
        for (let i = 0; i < FISSURE_DEFS.length; i++) {
          const fd = FISSURE_DEFS[i];
          const ca = Math.cos(fd.ang), sa = Math.sin(fd.ang);
          const dx = x - fd.x, dz = z - fd.z;
          const along = dx * ca + dz * sa;
          const across = -dx * sa + dz * ca;
          const halfL = fd.len * 0.5;
          if (Math.abs(along) > halfL * 1.15 || Math.abs(across) > 7.5) continue;
          const endM = 1.0 - _smoothstep(halfL * 0.72, halfL * 1.12, Math.abs(along));
          const groove = -Math.exp(-Math.pow(across / (fd.w * 0.52), 2)) * 0.45;
          const twinRidge = (
            Math.exp(-Math.pow((across - fd.w * 0.92) / 1.15, 2)) +
            Math.exp(-Math.pow((across + fd.w * 0.92) / 1.15, 2))
          ) * 0.78;
          delta += (groove + twinRidge) * endM * clear;
        }
      }

      // Sculpted icy cryo-vent rim mound at (22, -27)
      const dV = Math.hypot(x - POS_VENT.x, z - POS_VENT.z);
      if (dV < 7.5) {
        const u = dV / 5.5;
        const rim = Math.exp(-Math.pow((u - 0.45) / 0.26, 2)) * 1.65;
        const pit = u < 0.34 ? -(1.0 - u / 0.34) * 0.65 : 0;
        delta += rim + pit;
      }

      return delta;
    },

    // 2. Crisp Airless Jovian Sky + Luminous Glacial Cyan Bounce
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x010308);
        if (u.uMid?.value) u.uMid.value.setHex(0x02050d);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0x040712);
        if (u.uAirless) u.uAirless.value = 1.0;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0x98c2e8);
        surface.hemi.groundColor.setHex(0x527a9c);
      }
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0x92bee6);
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x4c789c);
    },

    // 3. Build Translucent Ocean Fissures, Reddish Lineae, Active Cryo-Vent & Europa Clipper Flyby
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20241014) : helpers.rng; // Europa Clipper launch date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0x040712,
        near: surface.spec?.fogNear ?? 130,
        far: surface.spec?.fogFar ?? 410
      };

      const steelM = sciFiMat(0xdce8f5, { roughness: 0.20, metalness: 0.84, env: 1, rimColor: 0x86e8ff, rimStrength: 0.35 });
      const goldM = sciFiMat(0xf4be3c, { roughness: 0.18, metalness: 0.92, env: 1 });
      const darkM = sciFiMat(0x202a3b, { roughness: 0.42, metalness: 0.72 });
      const frostTex = _makeFrostSparkleTex(helpers.makeCanvasTex);

      const state = {
        fissureMat: null,
        fissurePulse: 0,
        ventMat: null,
        ventSurge: 0,
        ventPosAttr: null,
        ventSeed: null,
        ventCount: 0,
        ventBaseY: 0,
        ventRideCd: 0,
        clipper: null,
        clipperPassT: 0,
        clipperOrbitAng: 0.4
      };

      // ======================================================================
      // A) TRANSLUCENT ICE FISSURES WITH GLOWING BLUE SUBSURFACE OCEAN SHIMMER
      // ======================================================================
      const fissureMat = _makeOceanFissureMat(fogCfg);
      state.fissureMat = fissureMat;

      for (let fi = 0; fi < FISSURE_DEFS.length; fi++) {
        const fd = FISSURE_DEFS[fi];
        const segs = 20;
        const geo = new THREE.PlaneGeometry(fd.len, fd.w * 1.45, segs, 2);
        geo.rotateX(-Math.PI * 0.5);
        const pos = geo.attributes.position;
        const ca = Math.cos(fd.ang), sa = Math.sin(fd.ang);
        for (let k = 0; k < pos.count; k++) {
          const lx = pos.getX(k), lz = pos.getZ(k);
          const wx = fd.x + lx * ca - lz * sa;
          const wz = fd.z + lx * sa + lz * ca;
          const wy = surface.getHeight(wx, wz) + 0.12;
          pos.setXYZ(k, wx, wy, wz);
        }
        geo.computeVertexNormals();
        const fMesh = new THREE.Mesh(geo, fissureMat);
        fMesh.renderOrder = 3;
        group.add(fMesh);
      }

      // ======================================================================
      // B) CRISSCROSSING REDDISH-BROWN LINEAE RIDGES & GLEAMING CYAN ICE SPIRES
      // ======================================================================
      const nLineae = isTouch ? 48 : 80;
      const lineaeMat = rockInstancedMat(0xa85d44, { fog: fogCfg });
      const lineaeInst = new THREE.InstancedMesh(S.lineaeBlock, lineaeMat, nLineae);
      for (let i = 0; i < nLineae; i++) {
        const fd = FISSURE_DEFS[i % FISSURE_DEFS.length];
        const side = (i % 2 === 0) ? 1 : -1;
        const u = (rng() - 0.5) * fd.len * 0.92;
        const off = side * (fd.w * 0.85 + rng() * 1.35);
        const ca = Math.cos(fd.ang), sa = Math.sin(fd.ang);
        const x = fd.x + u * ca - off * sa;
        const z = fd.z + u * sa + off * ca;
        const clear = helpers.isClear(x, z, 4.5)
          && Math.hypot(x - POS_ACT_CLIPPER.x, z - POS_ACT_CLIPPER.z) > 4.2
          && Math.hypot(x - POS_ACT_FISSURE.x, z - POS_ACT_FISSURE.z) > 4.2
          && Math.hypot(x - POS_ACT_VENT.x, z - POS_ACT_VENT.z) > 4.2;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 0.55 + rng() * 0.95;
          _v1.set(x, y - 0.06, z);
          _e.set((rng() - 0.5) * 0.25, -fd.ang + (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.25);
          _q.setFromEuler(_e);
          _v2.set(sc * 0.72, sc * (0.48 + rng() * 0.45), sc * (1.2 + rng() * 0.7));
        }
        _m4.compose(_v1, _q, _v2);
        lineaeInst.setMatrixAt(i, _m4);
        const sh = 0.76 + rng() * 0.34;
        lineaeInst.setColorAt(i, _col.setRGB(sh * 1.12, sh * 0.72, sh * 0.58)); // Authentic reddish-ochre hydrated salts
      }
      lineaeInst.instanceMatrix.needsUpdate = true;
      lineaeInst.instanceColor.needsUpdate = true;
      lineaeInst.computeBoundingSphere();
      group.add(lineaeInst);

      // Gleaming cyan-white glacial crystal spires across the fractured plains
      const nSpire = isTouch ? 24 : 40;
      const spireMat = rockInstancedMat(0xcaf2ff, { fog: fogCfg });
      const spireInst = new THREE.InstancedMesh(S.iceSpire, spireMat, nSpire);
      for (let i = 0; i < nSpire; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 19 + rng() * 62;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr - 8;
        const clear = helpers.isClear(x, z, 5.2)
          && Math.hypot(x - POS_VENT.x, z - POS_VENT.z) > 5.0
          && Math.hypot(x - POS_ACT_CLIPPER.x, z - POS_ACT_CLIPPER.z) > 4.5
          && Math.hypot(x - POS_ACT_FISSURE.x, z - POS_ACT_FISSURE.z) > 4.5
          && Math.hypot(x - POS_ACT_VENT.x, z - POS_ACT_VENT.z) > 4.5;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 0.65 + rng() * 1.35;
          _v1.set(x, y - 0.12, z);
          _e.set((rng() - 0.5) * 0.32, rng() * Math.PI * 2, (rng() - 0.5) * 0.32);
          _q.setFromEuler(_e);
          _v2.set(sc * 0.85, sc * (0.9 + rng() * 0.9), sc * 0.85);
        }
        _m4.compose(_v1, _q, _v2);
        spireInst.setMatrixAt(i, _m4);
        const sh = 0.88 + rng() * 0.20;
        spireInst.setColorAt(i, _col.setRGB(sh * 0.86, sh * 0.98, Math.min(1.12, sh * 1.08)));
      }
      spireInst.instanceMatrix.needsUpdate = true;
      spireInst.instanceColor.needsUpdate = true;
      spireInst.computeBoundingSphere();
      group.add(spireInst);

      // ======================================================================
      // C) ACTIVE WATER-VAPOR CRYO-VENT PLUME AT (22, -27)
      // ======================================================================
      const vy = surface.getHeight(POS_VENT.x, POS_VENT.z);
      state.ventBaseY = vy;
      const ventRoot = new THREE.Group();
      ventRoot.position.set(POS_VENT.x, vy, POS_VENT.z);
      group.add(ventRoot);

      // Luminous sub-ice cyan vent fissure disc + crystalline frost collar
      const vCoreMat = new THREE.MeshBasicMaterial({
        color: 0x52e8ff, transparent: true, opacity: 0.84,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const vCore = new THREE.Mesh(S.flatDisc, vCoreMat);
      vCore.rotation.x = -Math.PI * 0.5;
      vCore.position.y = 0.25;
      vCore.scale.setScalar(1.9);
      ventRoot.add(vCore);

      const ventMat = _makeCryoVentMat();
      const ventCone = new THREE.Mesh(S.ventPlume, ventMat);
      ventCone.position.y = 0.2;
      ventCone.scale.set(1.0, POS_VENT.height, 1.0);
      ventRoot.add(ventCone);
      state.ventMat = ventMat;
      state.ventCone = ventCone;

      // Rising sparkling ice-crystal spray
      const vCount = isTouch ? 56 : 92;
      const vArr = new Float32Array(vCount * 3);
      const vSeed = new Float32Array(vCount * 4);
      for (let i = 0; i < vCount; i++) {
        vSeed[i * 4] = rng();
        vSeed[i * 4 + 1] = rng() * Math.PI * 2;
        vSeed[i * 4 + 2] = 0.24 + rng() * 0.22;
        vSeed[i * 4 + 3] = 0.35 + rng() * 0.75;
        vArr[i * 3 + 1] = vSeed[i * 4] * POS_VENT.height;
      }
      const vGeo = new THREE.BufferGeometry();
      const vPosAttr = new THREE.Float32BufferAttribute(vArr, 3);
      vGeo.setAttribute('position', vPosAttr);
      const vPts = new THREE.Points(vGeo, new THREE.PointsMaterial({
        size: isTouch ? 0.88 : 0.76,
        color: 0xd4f8ff,
        map: frostTex,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      vPts.frustumCulled = false;
      ventRoot.add(vPts);
      state.ventPosAttr = vPosAttr;
      state.ventSeed = vSeed;
      state.ventCount = vCount;

      if (typeof helpers.makeBadge === 'function') {
        const vb = helpers.makeBadge('Europa Ocean Cryo-Vent', 0x62f5ff);
        vb.position.set(0, 4.8, 0);
        ventRoot.add(vb);
      }

      // ======================================================================
      // D) ANIMATED OVERHEAD NASA EUROPA CLIPPER FLYBY TRIBUTE
      // ======================================================================
      const clipper = _buildEuropaClipper(GEO, addPart, sciFiMat, S, helpers.makeCanvasTex);
      clipper.root.scale.setScalar(1.35);
      clipper.root.position.set(-28, 34, -36);
      group.add(clipper.root);
      state.clipper = clipper;

      if (typeof helpers.makeBadge === 'function') {
        const cb = helpers.makeBadge('NASA Europa Clipper Flyby', 0x62f5ff);
        cb.position.set(0, 2.8, 0);
        clipper.root.add(cb);
      }

      // ======================================================================
      // E) 3 FOG-OF-WAR COMPLIANT INTERACTIVE FIELD SITES
      // ======================================================================
      // 1) Europa Clipper REASON Radar Relay (16, 4)
      const clipItem = helpers.addInteractable({
        id: 'europa_clipper_relay',
        label: 'Link Europa Clipper Radar',
        badge: 'Europa Clipper Radar Link',
        x: POS_ACT_CLIPPER.x,
        z: POS_ACT_CLIPPER.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 10.0,
        color: 0x62f5ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.clipperPassT = 1.0;
          st.fissurePulse = Math.max(st.fissurePulse, 0.85);
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🛰️ <b>Europa Clipper REASON Radar:</b> Ice shell 18 km thick over a 100-km global salty ocean!${bonus}`, 5.0);
          _playEuropaAudio(h.audio, 'radar');
        }
      });
      addPart(clipItem.root, GEO.cyl, darkM, [0, 0.25, 0], { scale: [0.68, 0.45, 0.68] });
      addPart(clipItem.root, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.10, 2.1, 0.10] });
      const groundDish = new THREE.Mesh(S.clipperDish, steelM);
      groundDish.position.set(0, 2.35, 0);
      groundDish.rotation.set(-0.45, 0.35, 0);
      groundDish.scale.setScalar(0.75);
      clipItem.root.add(groundDish);
      addPart(clipItem.root, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x62f5ff }), [0, 2.75, 0], { scale: 0.12 });

      // 2) Subsurface Brine Fissure Sampler (-18, -14)
      const fisItem = helpers.addInteractable({
        id: 'europa_ocean_fissure',
        label: 'Scan Subsurface Ocean Fissure',
        badge: 'Ocean Fissure Sampler',
        x: POS_ACT_FISSURE.x,
        z: POS_ACT_FISSURE.z,
        badgeY: 3.6,
        ringRadius: 2.1,
        radius: 7.6,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0x38d8ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.fissurePulse = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🌊 <b>Subsurface Ocean Shimmer:</b> Europa holds twice as much liquid saltwater as all of Earth’s oceans!${bonus}`, 5.0);
          _playEuropaAudio(h.audio, 'ocean');
        }
      });
      addPart(fisItem.root, GEO.cyl, goldM, [0, 0.22, 0], { scale: [0.65, 0.38, 0.65] });
      addPart(fisItem.root, GEO.cyl, steelM, [0, 1.2, 0], { scale: [0.16, 1.8, 0.16] });
      addPart(fisItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x38d8ff }), [0, 1.85, 0], { scale: 0.62, rot: [Math.PI * 0.5, 0, 0] });

      // 3) Active Cryo-Vent Plume Monitor (22, -22.2)
      const ventItem = helpers.addInteractable({
        id: 'europa_cryo_vent',
        label: 'Boost Cryo-Vent Plume',
        badge: 'Cryo-Vent Plume Monitor',
        x: POS_ACT_VENT.x,
        z: POS_ACT_VENT.z,
        badgeY: 3.6,
        ringRadius: 2.0,
        radius: 7.4,
        autoRadius: 3.1,
        cooldown: 10.0,
        color: 0x9ef4ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.ventSurge = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`❄️ <b>Water-Vapor Cryo-Vent Surge!</b> Fly through the sparkling plume for a gentle cryo-updraft!${bonus}`, 4.8);
          _playEuropaAudio(h.audio, 'vent');
        }
      });
      addPart(ventItem.root, GEO.cyl, darkM, [0, 0.22, 0], { scale: [0.58, 0.38, 0.58] });
      addPart(ventItem.root, GEO.cyl, steelM, [0, 1.15, 0], { scale: [0.10, 1.75, 0.10] });
      addPart(ventItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0x9ef4ff }), [0, 2.2, 0], { scale: 0.24 });

      return state;
    },

    // 4. Per-Frame Animations: Ocean Fissure Caustics, Cryo-Vent Updraft & Clipper Orbital Flyby
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      if (state.fissurePulse > 0) state.fissurePulse = Math.max(0, state.fissurePulse - dt * 0.24);
      if (state.fissureMat) {
        state.fissureMat.uniforms.uTime.value = t * motion;
        state.fissureMat.uniforms.uPulse.value = state.fissurePulse;
      }

      if (state.ventSurge > 0) state.ventSurge = Math.max(0, state.ventSurge - dt * 0.18);
      if (state.ventRideCd > 0) state.ventRideCd = Math.max(0, state.ventRideCd - dt);

      // Animate cryo-vent plume & particle fountain
      const surge = state.ventSurge;
      const curH = POS_VENT.height * (0.94 + surge * 0.34);
      if (state.ventMat) {
        state.ventMat.uniforms.uTime.value = t * motion;
        state.ventMat.uniforms.uSurge.value = surge;
      }
      if (state.ventCone) {
        state.ventCone.scale.set(1.0 + surge * 0.22, curH, 1.0 + surge * 0.22);
      }
      if (state.ventPosAttr && state.ventSeed) {
        const arr = state.ventPosAttr.array;
        const seed = state.ventSeed;
        const spdMul = (1.0 + surge * 0.5) * motion;
        for (let i = 0; i < state.ventCount; i++) {
          let u = seed[i * 4] + seed[i * 4 + 2] * dt * spdMul;
          if (u >= 1.0) u -= Math.floor(u);
          seed[i * 4] = u;
          const ang = seed[i * 4 + 1] + u * 0.8;
          const rr = (0.35 + Math.pow(u, 1.75) * 3.8) * seed[i * 4 + 3];
          arr[i * 3] = Math.cos(ang) * rr;
          arr[i * 3 + 1] = 0.4 + u * curH;
          arr[i * 3 + 2] = Math.sin(ang) * rr;
        }
        state.ventPosAttr.needsUpdate = true;
      }

      // Gentle cryo-vent updraft when astronaut enters the active vent plume
      if (!surface.drone?.active) {
        const distXZ = Math.hypot(surface.pos.x - POS_VENT.x, surface.pos.z - POS_VENT.z);
        const altRel = surface.pos.y - state.ventBaseY;
        if (distXZ < POS_VENT.plumeR && altRel > -1.0 && altRel < curH * 0.85) {
          const lift = (10.5 + surge * 3.0) * (1.0 - distXZ / (POS_VENT.plumeR * 1.4));
          surface.updraft = Math.max(surface.updraft || 0, lift);
          if (surface.fx && Math.random() < 0.35) {
            _v1.set(surface.pos.x + (Math.random() - 0.5) * 1.2, surface.pos.y + 0.4, surface.pos.z + (Math.random() - 0.5) * 1.2);
            _v2.set(0, 7.2, 0);
            surface.fx.spawn(_v1, { color: 0x9ef4ff, size: 0.42, life: 0.5, vel: _v2 });
          }
          if (state.ventRideCd <= 0) {
            state.ventRideCd = 6.5;
            helpers.audio?.tone?.(440, { type: 'sine', dur: 0.32, vol: 0.075, slide: 660, echo: true });
          }
        }
      }

      // Animate NASA Europa Clipper spacecraft gliding overhead in front of Jupiter
      if (state.clipperPassT > 0) state.clipperPassT = Math.max(0, state.clipperPassT - dt * 0.16);
      if (state.clipper) {
        state.clipperOrbitAng += dt * (0.14 + state.clipperPassT * 0.20) * motion;
        const a = state.clipperOrbitAng;
        const rx = 52 - state.clipperPassT * 14;
        const rz = 34 - state.clipperPassT * 8;
        const cx = Math.cos(a) * rx;
        const cz = -22 + Math.sin(a) * rz;
        const cy = 32 - state.clipperPassT * 10 + Math.sin(a * 2.0) * 2.4;
        state.clipper.root.position.set(cx, cy, cz);
        // Orient spacecraft smoothly along tangent flight path
        const vx = -Math.sin(a) * rx;
        const vz = Math.cos(a) * rz;
        state.clipper.root.rotation.set(0.06 * Math.sin(a * 2.0), Math.atan2(vx, vz), -0.14);
        state.clipper.radarMat.opacity = 0.08 + 0.06 * Math.sin(t * 3.4) + state.clipperPassT * 0.24;
      }
    }
  });
})();
