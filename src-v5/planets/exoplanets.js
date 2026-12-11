// ============================================================================
// planets/exoplanets.js — 3 Bespoke Playable Exoplanet Surface Worlds (v12.0)
// Canonical Registered IDs (synced 100% with 06-surface-specs.js & 13-v5-galaxy.js):
//   1) 'exo_trappist1e' — TRAPPIST-1e: Temperate ocean-archipelago twilight
//      world beneath a huge crimson M-dwarf star & 5 giant sibling crescent
//      planets arcing across the sky!
//   2) 'exo_proxima_b'  — Proxima Centauri b: Tidally locked crimson-aurora
//      terminator ridge with iridescent crystalline rock formations, glowing
//      red-purple aurora ribbons & twin golden stars Alpha Centauri A & B!
//   3) 'exo_kepler186f' — Kepler-186f: Warm amber-red sunlit stepped basalt
//      plateaus with shimmering rusty-crimson mineral "red-edge" crystal gardens!
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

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
  function _skyPos(azDeg, elDeg, dist) {
    const a = THREE.MathUtils.degToRad(azDeg);
    const e = THREE.MathUtils.degToRad(elDeg);
    return new THREE.Vector3(
      Math.sin(a) * Math.cos(e) * dist,
      Math.sin(e) * dist,
      -Math.cos(a) * Math.cos(e) * dist
    );
  }

  // --- Shared Static Geometries (marked shared -> ZERO GPU leaks) ---
  let _SHARED = null;
  function _getShared(markSharedFn) {
    if (_SHARED) return _SHARED;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    // Tall prismatic hexagonal crystal pillar (Proxima b iridescent formations & Kepler-186f red-edge spires)
    const cryPts = [
      new THREE.Vector3(0.55, -0.15, 0),
      new THREE.Vector3(0.62, 0.35, 0),
      new THREE.Vector3(0.52, 1.45, 0),
      new THREE.Vector3(0.36, 2.25, 0),
      new THREE.Vector3(0.01, 2.85, 0)
    ];
    const crystalPillar = new THREE.LatheGeometry(cryPts, 6);
    const flatCrystal = crystalPillar.toNonIndexed();
    crystalPillar.dispose();
    flatCrystal.computeVertexNormals();

    // Faceted coastal basalt sea-stack / hexagonal plateau column
    const basaltCol = new THREE.CylinderGeometry(0.62, 0.78, 2.2, 6);
    basaltCol.translate(0, 1.0, 0);

    // Radiating red-edge crystalline frond / mineral fan blade
    const frondBase = new THREE.ConeGeometry(0.58, 2.4, 4);
    frondBase.scale(0.45, 1.0, 1.15);
    frondBase.translate(0, 1.15, 0);

    // Dome-shaped twilight tidal stromatolite mound
    const domePts = [
      new THREE.Vector3(1.15, -0.05, 0),
      new THREE.Vector3(1.05, 0.25, 0),
      new THREE.Vector3(0.78, 0.55, 0),
      new THREE.Vector3(0.42, 0.72, 0),
      new THREE.Vector3(0.01, 0.76, 0)
    ];
    const tidalDome = new THREE.LatheGeometry(domePts, 12);
    tidalDome.computeVertexNormals();

    const flatDisc = new THREE.CircleGeometry(1.0, 44);
    const flatRing = new THREE.RingGeometry(0.78, 1.0, 42);
    const skySphere = new THREE.SphereGeometry(1.0, 32, 24);

    _SHARED = {
      crystalPillar: ms(flatCrystal),
      basaltCol: ms(basaltCol),
      redFrond: ms(frondBase),
      tidalDome: ms(tidalDome),
      flatDisc: ms(flatDisc),
      flatRing: ms(flatRing),
      skySphere: ms(skySphere)
    };
    return _SHARED;
  }

  // --- Shared Atmospheric & Terrain Lighting Synchronizer for Exoplanets ---
  // Overrides the default Moon fallback in 06f-surface-vista.js so every exoplanet
  // gets rich custom alien twilight skies, matching fog, terrain shading & horizon!
  function _applyExoSkyPalette(surface, cfg) {
    const sunDir = _skyPos(cfg.sunAz, cfg.sunEl, 1.0).normalize();
    if (surface.sunDir) surface.sunDir.copy(sunDir);
    if (typeof GLOBAL_LIGHT_DIR !== 'undefined') GLOBAL_LIGHT_DIR.value.copy(sunDir);
    if (surface.skySun?.value) surface.skySun.value.set(sunDir.x, sunDir.y, sunDir.z, 0);

    if (surface.skyMat?.uniforms) {
      const u = surface.skyMat.uniforms;
      if (u.uTop?.value) u.uTop.value.setHex(cfg.skyTop);
      if (u.uMid?.value) u.uMid.value.setHex(cfg.skyMid);
      if (u.uHoriz?.value) u.uHoriz.value.setHex(cfg.skyHoriz);
      if (u.uSunDir?.value) u.uSunDir.value.copy(sunDir);
      if (u.uSunCol?.value) u.uSunCol.value.setHex(cfg.sunCol);
      if (u.uGlowCol?.value) u.uGlowCol.value.setHex(cfg.glowCol);
      if (u.uGlow) u.uGlow.value = cfg.glow;
      if (u.uSize) u.uSize.value = cfg.skySunSize ?? 0.0;
      if (u.uHaze) u.uHaze.value = cfg.haze ?? 4.2;
      if (u.uAirless) u.uAirless.value = 0.0;
    }
    if (surface.scene) {
      if (surface.scene.background) surface.scene.background.setHex(cfg.skyTop);
      if (surface.scene.fog) {
        surface.scene.fog.color.setHex(cfg.fogColor);
        surface.scene.fog.near = cfg.fogNear;
        surface.scene.fog.far = cfg.fogFar;
      }
    }
    if (surface.spec) {
      surface.spec.skyTop = cfg.skyTop;
      surface.spec.skyMid = cfg.skyMid;
      surface.spec.skyHoriz = cfg.skyHoriz;
      surface.spec.fogColor = cfg.fogColor;
      surface.spec.fogNear = cfg.fogNear;
      surface.spec.fogFar = cfg.fogFar;
    }
    if (surface._skyBase) {
      surface._skyBase.az = cfg.sunAz;
      surface._skyBase.el = cfg.sunEl;
      surface._skyBase.sunCol = cfg.sunCol;
      surface._skyBase.glowCol = cfg.glowCol;
      surface._skyBase.glow = cfg.glow;
      surface._skyBase.size = cfg.skySunSize ?? 0.0;
      surface._skyBase.haze = cfg.haze ?? 4.2;
      surface._skyBase.skyTop = cfg.skyTop;
      surface._skyBase.skyMid = cfg.skyMid;
      surface._skyBase.skyHoriz = cfg.skyHoriz;
      surface._skyBase.fogColor = cfg.fogColor;
    }
    if (surface.sunL) {
      surface.sunL.position.copy(sunDir).multiplyScalar(100);
      surface.sunL.color.setHex(cfg.sunCol);
      surface.sunL.intensity = cfg.sunInt ?? 2.55;
      surface._baseSunInt = surface.sunL.intensity;
    }
    if (surface.hemi) {
      surface.hemi.color.setHex(cfg.hemiSky);
      surface.hemi.groundColor.setHex(cfg.hemiGround);
      surface.hemi.intensity = cfg.hemiInt ?? 1.85;
      surface._baseHemiInt = surface.hemi.intensity;
    }
    if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(cfg.hemiSky);
    if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(cfg.hemiGround);

    // Sync already-built terrain & horizon shader uniforms so fog & tint match seamlessly!
    if (surface.terrainMesh?.material?.uniforms) {
      const tu = surface.terrainMesh.material.uniforms;
      if (tu.uSunCol?.value) tu.uSunCol.value.setHex(cfg.sunCol);
      if (tu.uGlowCol?.value) tu.uGlowCol.value.setHex(cfg.glowCol);
      if (tu.uFogColor?.value) tu.uFogColor.value.setHex(cfg.fogColor);
      if (tu.uFogNear) tu.uFogNear.value = cfg.fogNear;
      if (tu.uFogFar) tu.uFogFar.value = cfg.fogFar;
      if (tu.uSpec && cfg.terrainSpec !== undefined) tu.uSpec.value = cfg.terrainSpec;
    }
    if (surface.horizonMat?.uniforms) {
      const hu = surface.horizonMat.uniforms;
      if (hu.uFog?.value) hu.uFog.value.setHex(cfg.skyHoriz);
      if (hu.uGlow?.value) hu.uGlow.value.setHex(cfg.glowCol);
      if (hu.uGlowK) hu.uGlowK.value = cfg.glow;
    }
    if (surface.skyStars?.material) {
      surface.skyStars.material.opacity = cfg.starOp ?? 0.65;
      surface.skyStars.visible = (cfg.starOp ?? 0.65) > 0.02;
    }
    return sunDir;
  }

  // --- Reusable Procedural Star Glow & Diffraction Flare Texture ---
  function _makeStarFlareTex(makeCanvasTexFn, coreRgba, midRgba, outerRgba, spikes = true) {
    return makeCanvasTexFn(128, 128, (ctx, w, h) => {
      const cx = w * 0.5, cy = h * 0.5;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.48);
      g.addColorStop(0.0, coreRgba);
      g.addColorStop(0.24, midRgba);
      g.addColorStop(0.62, outerRgba);
      g.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      if (spikes) {
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 2; i++) {
          const sg = ctx.createLinearGradient(-w * 0.48, 0, w * 0.48, 0);
          sg.addColorStop(0.0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.45, midRgba);
          sg.addColorStop(0.5, coreRgba);
          sg.addColorStop(0.55, midRgba);
          sg.addColorStop(1.0, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(-w * 0.48, -2.5, w * 0.96, 5);
          ctx.rotate(Math.PI * 0.5);
        }
        ctx.restore();
      }
    });
  }

  // --- Animated Boiling Crimson/Amber M-Dwarf Star Sphere ShaderMaterial ---
  function _makeMDwarfStarMat(coreHex, limbHex, spotHex) {
    return new THREE.ShaderMaterial({
      fog: false,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 },
        uCore: { value: new THREE.Color(coreHex) },
        uLimb: { value: new THREE.Color(limbHex) },
        uSpot: { value: new THREE.Color(spotHex) },
        uFlare: { value: 0 }
      },
      vertexShader: `
        varying vec3 vP;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vP = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCore;
        uniform vec3 uLimb;
        uniform vec3 uSpot;
        uniform float uFlare;
        varying vec3 vP;
        varying vec3 vN;
        varying vec3 vW;
        float n3(vec3 p) {
          return sin(p.x * 5.2 + uTime * 0.45) * cos(p.y * 4.8 - uTime * 0.35) * sin(p.z * 5.6 + uTime * 0.28);
        }
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float gran = 0.5 + 0.5 * (n3(vP * 2.4) * 0.62 + n3(vP * 5.8) * 0.38);
          float spots = smoothstep(0.22, 0.58, gran);
          float mu = clamp(dot(N, V), 0.0, 1.0);
          float limb = pow(1.0 - mu, 1.75);
          vec3 col = mix(uSpot, uCore, spots);
          col = mix(col, uLimb, limb * 0.68);
          col += uLimb * (0.28 + uFlare * 0.85) * (0.4 + 0.6 * limb);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  // --- Giant Crescent Sibling Planet ShaderMaterial (TRAPPIST-1 Sky!) ---
  function _makeSiblingCrescentMat(colA, colB, atmoHex, starDir) {
    return new THREE.ShaderMaterial({
      fog: false,
      transparent: true,
      depthWrite: true,
      uniforms: {
        uStarDir: { value: starDir.clone().normalize() },
        uColA: { value: new THREE.Color(colA) },
        uColB: { value: new THREE.Color(colB) },
        uAtmo: { value: new THREE.Color(atmoHex) },
        uResonance: { value: 0 },
        uTime: { value: 0 }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vP;
        void main() {
          vP = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uStarDir;
        uniform vec3 uColA;
        uniform vec3 uColB;
        uniform vec3 uAtmo;
        uniform float uResonance;
        uniform float uTime;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vP;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uStarDir);
          float bands = 0.5 + 0.5 * sin(vP.y * 8.5 + sin(vP.x * 4.2 + vP.z * 3.8 + uTime * 0.08) * 1.4);
          vec3 surf = mix(uColA, uColB, bands);
          float ndl = dot(N, L);
          // Crisp illuminated crescent / gibbous terminator + subtle atmospheric scatter wrap!
          float lit = smoothstep(-0.18, 0.34, ndl);
          float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.8);
          float atmoArc = rim * smoothstep(-0.42, 0.25, ndl);
          vec3 nightShadow = surf * 0.08 + vec3(0.06, 0.03, 0.08);
          vec3 dayCol = surf * (0.42 + 0.92 * lit) + vec3(1.0, 0.52, 0.36) * pow(max(ndl, 0.0), 2.5) * 0.34;
          vec3 col = mix(nightShadow, dayCol, lit) + uAtmo * atmoArc * (0.95 + uResonance * 0.85);
          col += uAtmo * rim * uResonance * 0.65;
          gl_FragColor = vec4(col, 0.98);
        }
      `
    });
  }

  // --- Shared Mesa Sculpting Utility (for Kepler-186f Stepped Basalt Plateaus) ---
  function _evalBasaltMesa(x, z, cx, cz, rad, h, phase) {
    const dx = x - cx, dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d > rad * 1.35) return 0;
    const ang = Math.atan2(dz, dx);
    const rMod = 1.0 + 0.14 * Math.sin(ang * 3.0 + phase) + 0.08 * Math.cos(ang * 5.0 - phase);
    const u = d / (rad * rMod);
    if (u >= 1.15) return 0;
    if (u < 0.50) return h + 0.08 * Math.sin(x * 0.7) * Math.cos(z * 0.7);
    if (u < 0.88) {
      const k = 1.0 - (u - 0.50) / 0.38;
      const sm = k * k * (3 - 2 * k);
      const bench = Math.sin(k * Math.PI * 6.0) * 0.06;
      return Math.max(0, (sm * 0.86 + 0.14 + bench) * h);
    }
    const t = 1.0 - (u - 0.88) / 0.27;
    return t * t * (3 - 2 * t) * h * 0.14;
  }

  // ==========================================================================
  // 1) TRAPPIST-1e — Temperate Ocean-Archipelago Twilight World
  // ==========================================================================
  registerPlanetModule('exo_trappist1e', {
    heightOffset(x, z, baseH, spec) {
      let delta = 0;
      const clear = _clearMask(x, z, 0, 13, 13.5, 20.0)
        * _clearMask(x, z, 0, -34, 21.0, 27.0)
        * _clearMask(x, z, -34, -14, 15.0, 21.0)
        * _clearMask(x, z, 32, -12, 12.0, 18.0)
        * _clearMask(x, z, 16, 4, 4.5, 8.5)
        * _clearMask(x, z, -16, -8, 4.5, 8.5);
      if (clear > 0.002) {
        // Volcanic archipelago coastal sea-stack islets & tidal basalt causeways
        delta += _evalBasaltMesa(x, z, -20, -28, 5.2, 3.8, 0.6) * clear;
        delta += _evalBasaltMesa(x, z, 22, -26, 4.6, 3.2, 2.1) * clear;
        if (typeof fbm2 === 'function') {
          const rOrig = Math.hypot(x, z);
          const fade = 1.0 - _smoothstep(72, 100, rOrig);
          delta += Math.sin(x * 0.14 + fbm2(x * 0.04, z * 0.04, 2) * 2.2) * 0.45 * fade * clear;
        }
      }
      return delta;
    },

    onEnterSky(surface, helpers) {
      _applyExoSkyPalette(surface, {
        sunAz: 16, sunEl: 13.5,
        skyTop: 0x13071d, skyMid: 0x5c1a30, skyHoriz: 0xd95a42,
        fogColor: 0x7d2c36, fogNear: 68, fogFar: 300,
        sunCol: 0xff8c66, glowCol: 0xff6248, glow: 0.95, skySunSize: 0.0, haze: 3.6,
        sunInt: 2.55, hemiSky: 0xd4766c, hemiGround: 0x264456, hemiInt: 1.85,
        terrainSpec: 0.24, starOp: 0.62
      });
    },

    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20170222) : helpers.rng; // TRAPPIST-1 announcement date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = { color: 0x7d2c36, near: 68, far: 300 };

      const starDir = _skyPos(16, 13.5, 1.0).normalize();
      const state = {
        starMat: null,
        siblingMats: [],
        siblingMeshes: [],
        oceanMat: null,
        resonanceT: 0,
        tidePulse: 0
      };

      // A) HUGE CRIMSON M8V RED DWARF STAR (TRAPPIST-1) LOW OVER THE HORIZON
      const starPos = _skyPos(16, 13.5, 252);
      const starMat = _makeMDwarfStarMat(0xff4a26, 0xff9858, 0x7c120d);
      const starMesh = new THREE.Mesh(S.skySphere, starMat);
      starMesh.position.copy(starPos);
      starMesh.scale.setScalar(34);
      starMesh.renderOrder = -5;
      group.add(starMesh);
      state.starMat = starMat;

      const coronaTex = _makeStarFlareTex(helpers.makeCanvasTex, 'rgba(255,210,165,0.95)', 'rgba(255,92,48,0.55)', 'rgba(180,26,32,0.18)', false);
      const coronaSp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: coronaTex, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      coronaSp.position.copy(starPos);
      coronaSp.scale.set(148, 148, 1);
      coronaSp.renderOrder = -6;
      group.add(coronaSp);

      // B) 5 GLOWING SIBLING TRAPPIST PLANETS VISIBLE AS GIANT CRESCENTS ACROSS THE SKY!
      const siblingDefs = [
        { name: 'TRAPPIST-1f', az: -18, el: 22, dist: 235, r: 21.0, colA: 0x3b7496, colB: 0xcbe8f8, atmo: 0x74e8ff, phaseOff: 0.2 },
        { name: 'TRAPPIST-1d', az: 46,  el: 20, dist: 238, r: 16.5, colA: 0x9c6448, colB: 0xd9a87e, atmo: 0xffa878, phaseOff: 0.9 },
        { name: 'TRAPPIST-1g', az: -44, el: 31, dist: 244, r: 14.5, colA: 0x4c6e8a, colB: 0xaad0e6, atmo: 0x86c8ff, phaseOff: 1.7 },
        { name: 'TRAPPIST-1c', az: 33,  el: 11, dist: 242, r: 10.2, colA: 0xa66642, colB: 0xdca06a, atmo: 0xffb26b, phaseOff: 2.4 },
        { name: 'TRAPPIST-1b', az: -3,  el: 26, dist: 248, r: 7.4,  colA: 0x8a3826, colB: 0xd96838, atmo: 0xff7848, phaseOff: 3.1 }
      ];
      for (let i = 0; i < siblingDefs.length; i++) {
        const sd = siblingDefs[i];
        const pPos = _skyPos(sd.az, sd.el, sd.dist);
        // Compute authentic crescent phase vector pointing from sibling planet toward the huge red star!
        const toStar = starPos.clone().sub(pPos).normalize();
        // Mix slight front-side illumination so every crescent gleams dramatically in the twilight sky
        const toViewer = pPos.clone().normalize().negate();
        const litDir = toStar.multiplyScalar(0.82).addScaledVector(toViewer, 0.22).normalize();
        const pMat = _makeSiblingCrescentMat(sd.colA, sd.colB, sd.atmo, litDir);
        const pMesh = new THREE.Mesh(S.skySphere, pMat);
        pMesh.position.copy(pPos);
        pMesh.scale.setScalar(sd.r);
        pMesh.renderOrder = -4;
        group.add(pMesh);
        state.siblingMats.push(pMat);
        state.siblingMeshes.push({ mesh: pMesh, basePos: pPos, phase: sd.phaseOff });
      }

      // C) ANIMATED TWILIGHT OCEAN-ARCHIPELAGO LAGOON SHADER (0, -34)
      const oceanMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: {
          uTime: { value: 0 },
          uPulse: { value: 0 },
          uStarDir: { value: starDir.clone() },
          uFogColor: { value: new THREE.Color(fogCfg.color) },
          uFogNear: { value: fogCfg.near },
          uFogFar: { value: fogCfg.far }
        },
        vertexShader: `
          varying vec2 vUv; varying vec3 vW;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime; uniform float uPulse; uniform vec3 uStarDir;
          uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
          varying vec2 vUv; varying vec3 vW;
          void main() {
            vec2 c = vUv * 2.0 - 1.0;
            float ang = atan(c.y, c.x);
            float rMod = 0.88 + 0.09 * sin(ang * 3.0 + 0.5) + 0.06 * cos(ang * 5.0 - 1.1);
            float r = length(c) / rMod;
            if (r > 1.0) discard;
            float w1 = sin(vW.x * 0.72 + vW.z * 0.55 + uTime * 1.8);
            float w2 = cos(vW.x * 0.48 - vW.z * 0.84 - uTime * 1.4);
            float shore = sin((1.0 - r) * 34.0 + uTime * 2.4) * exp(-(1.0 - r) * 5.0);
            vec3 N = normalize(vec3(w1 * 0.08 + shore * 0.08, 1.0, w2 * 0.08));
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(uStarDir);
            float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 38.0);
            vec3 deepTeal = vec3(0.05, 0.24, 0.34);
            vec3 crimsonRefl = vec3(0.86, 0.32, 0.24);
            vec3 bioCyan = vec3(0.24, 0.94, 0.88);
            vec3 col = mix(deepTeal, crimsonRefl, clamp(0.18 + fres * 0.78, 0.0, 1.0));
            col += vec3(1.0, 0.54, 0.36) * spec * 1.15;
            col += bioCyan * (max(shore, 0.0) * 0.45 + uPulse * (0.45 + 0.35 * sin(r * 18.0 - uTime * 5.0)));
            float alpha = smoothstep(1.0, 0.86, r) * (0.78 + fres * 0.18);
            float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
            gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(alpha, 0.0, 0.95));
          }
        `
      });
      const bayY = surface.getHeight(0, -34);
      const bayMesh = new THREE.Mesh(new THREE.PlaneGeometry(43, 43, 1, 1), oceanMat);
      bayMesh.rotation.x = -Math.PI * 0.5;
      bayMesh.position.set(0, bayY + 0.92, -34);
      bayMesh.renderOrder = 3;
      group.add(bayMesh);
      state.oceanMat = oceanMat;

      // D) COASTAL BASALT SEA-STACKS & RED-LIGHT TIDEPOOL STROMATOLITE DOMES
      const nStacks = isTouch ? 26 : 42;
      const stackInst = new THREE.InstancedMesh(S.basaltCol, rockInstancedMat(0x364454, { fog: fogCfg }), nStacks);
      for (let i = 0; i < nStacks; i++) {
        const a = rng() * Math.PI * 2;
        const rr = i < nStacks * 0.5 ? (21 + rng() * 14) : (26 + rng() * 52);
        const x = (i < nStacks * 0.5 ? 0 : 0) + Math.cos(a) * rr;
        const z = (i < nStacks * 0.5 ? -34 : -8) + Math.sin(a) * rr;
        const clear = helpers.isClear(x, z, 5.2) && Math.hypot(x, z + 34) > 20.5;
        if (!clear) { _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001); }
        else {
          const y = surface.getHeight(x, z);
          const sc = 0.85 + rng() * 1.85;
          _v1.set(x, y - 0.15, z);
          _e.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
          _q.setFromEuler(_e);
          _v2.set(sc * 0.95, sc * (1.1 + rng() * 1.3), sc * 0.95);
        }
        _m4.compose(_v1, _q, _v2);
        stackInst.setMatrixAt(i, _m4);
        const sh = 0.78 + rng() * 0.34;
        stackInst.setColorAt(i, _col.setRGB(sh * 1.05, sh * 0.88, sh * 0.92));
      }
      stackInst.instanceMatrix.needsUpdate = true;
      stackInst.instanceColor.needsUpdate = true;
      stackInst.computeBoundingSphere();
      group.add(stackInst);

      // Tidal crimson-teal stromatolite reef domes along the archipelago rim
      const nDomes = isTouch ? 24 : 40;
      const domeInst = new THREE.InstancedMesh(S.tidalDome, rockInstancedMat(0x7a3444, { fog: fogCfg }), nDomes);
      for (let i = 0; i < nDomes; i++) {
        const a = (i / nDomes) * Math.PI * 2 + rng() * 0.2;
        const rMod = 0.88 + 0.09 * Math.sin(a * 3.0 + 0.5) + 0.06 * Math.cos(a * 5.0 - 1.1);
        const rr = 22 * rMod * (0.94 + rng() * 0.24);
        const x = Math.cos(a) * rr, z = -34 + Math.sin(a) * rr;
        const clear = Math.hypot(x, z - 13) > 13 && Math.hypot(x + 16, z + 8) > 3.5;
        if (!clear) { _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001); }
        else {
          const y = surface.getHeight(x, z);
          const sc = 0.45 + rng() * 0.75;
          _v1.set(x, y - 0.04, z);
          _q.identity();
          _v2.set(sc * 1.1, sc * 0.75, sc * 1.05);
        }
        _m4.compose(_v1, _q, _v2);
        domeInst.setMatrixAt(i, _m4);
        domeInst.setColorAt(i, _col.setRGB(0.95 + rng() * 0.18, 0.46 + rng() * 0.35, 0.55 + rng() * 0.35));
      }
      domeInst.instanceMatrix.needsUpdate = true;
      domeInst.instanceColor.needsUpdate = true;
      domeInst.computeBoundingSphere();
      group.add(domeInst);

      // E) 2 FOG-OF-WAR COMPLIANT INTERACTIVE SITES
      const steelM = sciFiMat(0xdce8f4, { roughness: 0.20, metalness: 0.82, env: 0.9 });
      const goldM = sciFiMat(0xf4be42, { roughness: 0.18, metalness: 0.90, env: 1 });

      const resItem = helpers.addInteractable({
        id: 'exo_t1e_resonance',
        label: 'Play 7-World Orbital Resonance',
        badge: 'TRAPPIST-1 Resonance Harp',
        x: 16, z: 4, badgeY: 3.8, ringRadius: 2.1, radius: 7.8, autoRadius: 3.1, cooldown: 9.0, color: 0x5ef2e6,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.resonanceT = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`🎵 <b>TRAPPIST-1 Harmonic Chain!</b> All 7 sibling worlds orbit in a musical 24:15:9:6:4:3:2 rhythm!${bonus}`, 5.2);
          // Real harmonic orbital resonance intervals!
          const freqs = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
          if (h.audio?.tone) {
            for (let k = 0; k < freqs.length; k++) {
              h.audio.tone(freqs[k], { type: 'sine', dur: 0.72, vol: 0.08, at: k * 0.11, echo: true });
            }
          }
        }
      });
      addPart(resItem.root, GEO.cyl, steelM, [0, 0.25, 0], { scale: [0.68, 0.44, 0.68] });
      addPart(resItem.root, GEO.cyl, goldM, [0, 1.45, 0], { scale: [0.10, 2.2, 0.10] });
      addPart(resItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x5ef2e6 }), [0, 2.45, 0], { scale: 0.72, rot: [0.5, 0.4, 0] });

      const tideItem = helpers.addInteractable({
        id: 'exo_t1e_tidepool',
        label: 'Sample Twilight Ocean Lagoon',
        badge: 'Twilight Ocean Sensor',
        x: -16, z: -8, badgeY: 3.6, ringRadius: 2.0, radius: 7.6, autoRadius: 3.1, cooldown: 9.0, color: 0xff8a65,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.tidePulse = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`🌊 <b>Habitable Eyeball Ocean:</b> Temperate liquid water warms under TRAPPIST-1’s eternal crimson twilight!${bonus}`, 5.2);
          if (h.audio?.tone) {
            h.audio.tone(174.61, { type: 'sine', dur: 1.1, vol: 0.10, slide: 261.63, echo: true });
            h.audio.tone(523.25, { type: 'triangle', dur: 0.6, vol: 0.075, at: 0.18, echo: true });
          }
        }
      });
      addPart(tideItem.root, GEO.cyl, steelM, [0, 0.22, 0], { scale: [0.58, 0.36, 0.58] });
      addPart(tideItem.root, GEO.cyl, steelM, [0, 1.15, 0], { scale: [0.12, 1.65, 0.12] });
      addPart(tideItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0xff8a65 }), [0, 2.25, 0], { scale: 0.26 });

      return state;
    },

    update(dt, t, { state, helpers }) {
      if (!state) return;
      const motion = helpers.isReducedMotion() ? 0.25 : 1.0;
      if (state.resonanceT > 0) state.resonanceT = Math.max(0, state.resonanceT - dt * 0.20);
      if (state.tidePulse > 0) state.tidePulse = Math.max(0, state.tidePulse - dt * 0.22);
      if (state.starMat) state.starMat.uniforms.uTime.value = t * motion;
      if (state.oceanMat) {
        state.oceanMat.uniforms.uTime.value = t * motion;
        state.oceanMat.uniforms.uPulse.value = state.tidePulse;
      }
      for (let i = 0; i < state.siblingMats.length; i++) {
        state.siblingMats[i].uniforms.uTime.value = t * motion;
        state.siblingMats[i].uniforms.uResonance.value = state.resonanceT;
        const sm = state.siblingMeshes[i];
        sm.mesh.rotation.y += dt * (0.04 + i * 0.01) * motion;
      }
    }
  });

  // ==========================================================================
  // 2) PROXIMA CENTAURI b — Tidally Locked Crimson-Aurora Terminator Ridge
  // ==========================================================================
  registerPlanetModule('exo_proxima_b', {
    heightOffset(x, z, baseH, spec) {
      let delta = 0;
      const clear = _clearMask(x, z, 0, 13, 13.5, 20.0)
        * _clearMask(x, z, 0, -38, 17.0, 23.0)
        * _clearMask(x, z, -34, -14, 14.0, 20.0)
        * _clearMask(x, z, 33, -10, 15.0, 21.0)
        * _clearMask(x, z, -17, 2, 4.5, 8.5)
        * _clearMask(x, z, 17, 2, 4.5, 8.5);
      if (clear > 0.002) {
        // Dramatic sharp terminator spine ridges splitting sunlit crimson rock from twilight basins
        const spine = Math.exp(-Math.pow((x + z * 0.22 + 12) / 14.0, 2)) * 2.2;
        const ripples = Math.abs(Math.sin(x * 0.16 - z * 0.12)) * 0.72;
        const fade = 1.0 - _smoothstep(70, 98, Math.hypot(x, z));
        delta += (spine + ripples) * fade * clear;
      }
      return delta;
    },

    onEnterSky(surface, helpers) {
      _applyExoSkyPalette(surface, {
        sunAz: -26, sunEl: 9.5,
        skyTop: 0x0a0416, skyMid: 0x3b0d2f, skyHoriz: 0xad2d3e,
        fogColor: 0x58182c, fogNear: 68, fogFar: 295,
        sunCol: 0xff6e62, glowCol: 0xff4264, glow: 0.92, skySunSize: 0.0, haze: 4.0,
        sunInt: 2.50, hemiSky: 0xc2689a, hemiGround: 0x361c34, hemiInt: 1.80,
        terrainSpec: 0.34, starOp: 0.88
      });
    },

    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rng = helpers.makeRng ? helpers.makeRng(20160824) : helpers.rng; // Proxima b discovery date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = { color: 0x58182c, near: 68, far: 295 };

      const state = {
        starMat: null,
        auroraMats: [],
        crystalMat: null,
        flareT: 0,
        beamMesh: null,
        beamMat: null,
        beamT: 0,
        moteAttr: null,
        moteSeed: null,
        moteCount: 0
      };

      // A) FLARING CRIMSON M5.5Ve STAR (PROXIMA CENTAURI) LOW ON THE DAYSIDE HORIZON
      const proxPos = _skyPos(-26, 9.5, 250);
      const starMat = _makeMDwarfStarMat(0xff3828, 0xff8268, 0x620c14);
      const proxMesh = new THREE.Mesh(S.skySphere, starMat);
      proxMesh.position.copy(proxPos);
      proxMesh.scale.setScalar(28);
      proxMesh.renderOrder = -5;
      group.add(proxMesh);
      state.starMat = starMat;

      const redCoronaTex = _makeStarFlareTex(helpers.makeCanvasTex, 'rgba(255,210,190,0.95)', 'rgba(255,68,78,0.58)', 'rgba(170,18,52,0.18)', false);
      const proxCorona = new THREE.Sprite(new THREE.SpriteMaterial({
        map: redCoronaTex, transparent: true, opacity: 0.86,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      proxCorona.position.copy(proxPos);
      proxCorona.scale.set(126, 126, 1);
      proxCorona.renderOrder = -6;
      group.add(proxCorona);

      // B) ALPHA CENTAURI A & B GLEAMING AS TWIN GOLDEN STARS IN THE TWILIGHT SKY!
      const goldFlareTex = _makeStarFlareTex(helpers.makeCanvasTex, 'rgba(255,254,235,1.0)', 'rgba(255,214,104,0.78)', 'rgba(255,152,48,0.18)', true);
      const ambFlareTex = _makeStarFlareTex(helpers.makeCanvasTex, 'rgba(255,244,210,1.0)', 'rgba(255,168,74,0.78)', 'rgba(240,98,36,0.18)', true);

      const posCenA = _skyPos(33, 28.5, 245);
      const posCenB = _skyPos(38.5, 25.5, 245);
      const spCenA = new THREE.Sprite(new THREE.SpriteMaterial({
        map: goldFlareTex, transparent: true, opacity: 0.98,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      spCenA.position.copy(posCenA);
      spCenA.scale.set(34, 34, 1);
      spCenA.renderOrder = -4;

      const spCenB = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ambFlareTex, transparent: true, opacity: 0.94,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      spCenB.position.copy(posCenB);
      spCenB.scale.set(25, 25, 1);
      spCenB.renderOrder = -4;
      group.add(spCenA, spCenB);

      // C) 3 SWEEPING GLOWING RED-PURPLE ATMOSPHERIC AURORA RIBBONS OVERHEAD!
      for (let ai = 0; ai < 3; ai++) {
        const aMat = new THREE.ShaderMaterial({
          transparent: true,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          uniforms: {
            uTime: { value: 0 },
            uFlare: { value: 0 },
            uSeed: { value: ai * 2.1 + 0.5 }
          },
          vertexShader: `
            uniform float uTime;
            uniform float uSeed;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec3 p = position;
              float wave = sin(uv.x * 12.566 + uTime * 0.72 + uSeed) * 8.5 + cos(uv.x * 6.283 - uTime * 0.48) * 5.0;
              p.z += wave;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uFlare;
            uniform float uSeed;
            varying vec2 vUv;
            void main() {
              float y = vUv.y;
              float xFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
              float vEnv = smoothstep(0.0, 0.18, y) * smoothstep(1.0, 0.14, y);
              float curtain = 0.45 + 0.35 * sin(vUv.x * 38.0 + uTime * 1.8 + uSeed) + 0.20 * cos(vUv.x * 74.0 - uTime * 2.6);
              float rays = pow(clamp(curtain, 0.0, 1.0), 1.6);
              vec3 crimson = vec3(1.0, 0.18, 0.42);
              vec3 magenta = vec3(0.86, 0.28, 0.98);
              vec3 violet = vec3(0.48, 0.24, 1.0);
              vec3 col = mix(crimson, magenta, smoothstep(0.10, 0.58, y));
              col = mix(col, violet, smoothstep(0.55, 0.95, y));
              col += vec3(1.0, 0.62, 0.82) * uFlare * 0.55;
              float a = xFade * vEnv * rays * (0.34 + uFlare * 0.36);
              if (a < 0.005) discard;
              gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
            }
          `
        });
        const ribbonGeo = new THREE.PlaneGeometry(240, 42, 48, 4);
        const ribbon = new THREE.Mesh(ribbonGeo, aMat);
        ribbon.position.set(-10 + ai * 18, 66 + ai * 14, -108 - ai * 28);
        ribbon.rotation.set(0.18, (ai - 1) * 0.34, (ai - 1) * 0.06);
        ribbon.renderOrder = -4;
        group.add(ribbon);
        state.auroraMats.push(aMat);
      }

      // D) IRIDESCENT CRYSTALLINE ROCK FORMATIONS (Instanced Thin-Film Fresnel Shader!)
      const crystalMat = new THREE.ShaderMaterial({
        uniforms: {
          uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(-0.4, 0.2, -0.8).normalize() },
          uTime: { value: 0 },
          uFlare: { value: 0 },
          uFogColor: { value: new THREE.Color(fogCfg.color) },
          uFogNear: { value: fogCfg.near },
          uFogFar: { value: fogCfg.far }
        },
        vertexShader: `
          varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vH;
          void main() {
            mat4 im = instanceMatrix;
            vec4 wp = modelMatrix * im * vec4(position, 1.0);
            vW = wp.xyz;
            vH = clamp(position.y / 2.85, 0.0, 1.0);
            vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
            #ifdef USE_INSTANCING_COLOR
              vC = instanceColor;
            #else
              vC = vec3(0.85, 0.62, 0.95);
            #endif
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uLightDir; uniform float uTime; uniform float uFlare;
          uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
          varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vH;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(uLightDir);
            float ndv = clamp(dot(N, V), 0.0, 1.0);
            float fres = pow(1.0 - ndv, 2.2);
            float ndl = max((dot(N, L) + 0.35) / 1.35, 0.0);
            // Thin-film iridescent phase shift (ruby -> magenta -> violet -> gold-cyan!)
            float phase = ndv * 5.2 + vH * 2.4 + sin(vW.x * 0.2 + vW.z * 0.2) * 0.8;
            vec3 irid = 0.54 + 0.46 * cos(phase + vec3(0.0, 2.1, 4.2));
            vec3 base = mix(vec3(0.24, 0.12, 0.28), vC * irid, 0.55 + 0.45 * vH);
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 54.0);
            vec3 col = base * (0.42 + ndl * 0.95) + irid * fres * (0.78 + uFlare * 0.65) + vec3(1.0, 0.86, 0.94) * spec * 0.85;
            col += vec3(0.95, 0.32, 0.72) * vH * uFlare * 0.42;
            float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
            gl_FragColor = vec4(mix(col, uFogColor, fogF), 1.0);
          }
        `
      });
      state.crystalMat = crystalMat;

      const nClusters = isTouch ? 14 : 22;
      const perCl = 4;
      const nCry = nClusters * perCl;
      const cryInst = new THREE.InstancedMesh(S.crystalPillar, crystalMat, nCry);
      let ci = 0;
      for (let cl = 0; cl < nClusters; cl++) {
        let cx = 0, cz = 0, ok = false;
        for (let tries = 0; tries < 8; tries++) {
          const a = rng() * Math.PI * 2;
          const rr = 17 + rng() * 56;
          const tx = Math.cos(a) * rr, tz = Math.sin(a) * rr - 8;
          if (helpers.isClear(tx, tz, 5.2) && Math.hypot(tx + 17, tz - 2) > 5.0 && Math.hypot(tx - 17, tz - 2) > 5.0) {
            cx = tx; cz = tz; ok = true; break;
          }
        }
        for (let j = 0; j < perCl; j++, ci++) {
          if (!ok) { _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001); }
          else {
            const ca = (j / perCl) * Math.PI * 2 + rng() * 0.6;
            const cr = j === 0 ? 0 : (0.55 + rng() * 0.95);
            const x = cx + Math.cos(ca) * cr, z = cz + Math.sin(ca) * cr;
            const y = surface.getHeight(x, z);
            const sc = (j === 0 ? 1.15 : 0.62 + rng() * 0.72) * (0.85 + rng() * 0.6);
            _v1.set(x, y - 0.14, z);
            _e.set((rng() - 0.5) * 0.36, rng() * Math.PI * 2, (rng() - 0.5) * 0.36);
            _q.setFromEuler(_e);
            _v2.set(sc * 0.82, sc * (1.0 + rng() * 0.7), sc * 0.82);
          }
          _m4.compose(_v1, _q, _v2);
          cryInst.setMatrixAt(ci, _m4);
          cryInst.setColorAt(ci, _col.setRGB(0.95 + rng() * 0.15, 0.55 + rng() * 0.35, 0.92 + rng() * 0.15));
        }
      }
      cryInst.instanceMatrix.needsUpdate = true;
      cryInst.instanceColor.needsUpdate = true;
      cryInst.computeBoundingSphere();
      group.add(cryInst);

      // E) 2 FOG-OF-WAR COMPLIANT INTERACTIVE SITES
      const steelM = sciFiMat(0xdce8f4, { roughness: 0.20, metalness: 0.82, env: 0.9 });
      const goldM = sciFiMat(0xf4c246, { roughness: 0.18, metalness: 0.92, env: 1 });

      const flareItem = helpers.addInteractable({
        id: 'exo_proxb_superflare',
        label: 'Track M-Dwarf Superflare Aurora',
        badge: 'Superflare Aurora Array',
        x: -17, z: 2, badgeY: 3.8, ringRadius: 2.1, radius: 7.8, autoRadius: 3.1, cooldown: 9.0, color: 0xff5286,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.flareT = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`🌌 <b>Proxima Superflare Surge!</b> Magnetic plasma paints the terminator sky in blazing crimson-violet auroras!${bonus}`, 5.2);
          if (h.audio?.tone) {
            h.audio.tone(220, { type: 'sine', dur: 1.2, vol: 0.10, slide: 440, echo: true });
            h.audio.tone(659.25, { type: 'triangle', dur: 0.8, vol: 0.08, at: 0.16, slide: 880, echo: true });
          }
        }
      });
      addPart(flareItem.root, GEO.cyl, steelM, [0, 0.25, 0], { scale: [0.68, 0.44, 0.68] });
      addPart(flareItem.root, GEO.cyl, steelM, [0, 1.4, 0], { scale: [0.10, 2.1, 0.10] });
      addPart(flareItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xff5286 }), [0, 2.45, 0], { scale: 0.65, rot: [0.6, 0.2, 0] });

      const cenItem = helpers.addInteractable({
        id: 'exo_proxb_alphacen',
        label: 'Lock Twin Stars Alpha Cen A & B',
        badge: 'Alpha Centauri Astrometer',
        x: 17, z: 2, badgeY: 3.8, ringRadius: 2.1, radius: 7.8, autoRadius: 3.1, cooldown: 9.0, color: 0xffd260,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.beamT = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`✨ <b>Alpha Centauri A & B Locked!</b> Twin golden stars gleaming 0.21 ly from Proxima — just 4.24 ly from Earth!${bonus}`, 5.2);
          if (h.audio?.tone) {
            h.audio.tone(523.25, { type: 'sine', dur: 0.35, vol: 0.085, echo: true });
            h.audio.tone(783.99, { type: 'sine', dur: 0.48, vol: 0.085, at: 0.14, echo: true });
          }
        }
      });
      addPart(cenItem.root, GEO.cyl, goldM, [0, 0.25, 0], { scale: [0.68, 0.44, 0.68] });
      addPart(cenItem.root, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.12, 1.95, 0.12] });
      addPart(cenItem.root, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffd260 }), [0, 2.4, 0], { scale: 0.22 });

      // Golden optical astrometry beam aiming straight at Alpha Centauri A & B!
      const bOrigin = new THREE.Vector3(17, surface.getHeight(17, 2) + 2.4, 2);
      const bDir = posCenA.clone().sub(bOrigin).normalize();
      const bLen = 190;
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffd86b, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const beamMesh = new THREE.Mesh(GEO.cyl, beamMat);
      beamMesh.position.copy(bOrigin).addScaledVector(bDir, bLen * 0.5);
      beamMesh.scale.set(0.11, bLen, 0.11);
      beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir);
      beamMesh.visible = false;
      group.add(beamMesh);
      state.beamMesh = beamMesh;
      state.beamMat = beamMat;

      return state;
    },

    update(dt, t, { state, helpers }) {
      if (!state) return;
      const motion = helpers.isReducedMotion() ? 0.25 : 1.0;
      if (state.flareT > 0) state.flareT = Math.max(0, state.flareT - dt * 0.18);
      if (state.starMat) {
        state.starMat.uniforms.uTime.value = t * motion;
        state.starMat.uniforms.uFlare.value = state.flareT;
      }
      for (let i = 0; i < state.auroraMats.length; i++) {
        state.auroraMats[i].uniforms.uTime.value = t * motion;
        state.auroraMats[i].uniforms.uFlare.value = state.flareT;
      }
      if (state.crystalMat) {
        state.crystalMat.uniforms.uTime.value = t * motion;
        state.crystalMat.uniforms.uFlare.value = state.flareT;
      }
      if (state.beamT > 0 && state.beamMesh && state.beamMat) {
        state.beamT = Math.max(0, state.beamT - dt * 0.24);
        state.beamMesh.visible = state.beamT > 0.01;
        state.beamMat.opacity = Math.sin(state.beamT * Math.PI) * 0.72;
      } else if (state.beamMesh) {
        state.beamMesh.visible = false;
      }
    }
  });

  // ==========================================================================
  // 3) KEPLER-186f — Warm Amber-Red Basalt Plateaus & "Red-Edge" Crystal Gardens
  // ==========================================================================
  registerPlanetModule('exo_kepler186f', {
    heightOffset(x, z, baseH, spec) {
      let delta = 0;
      const clear = _clearMask(x, z, 0, 13, 13.5, 20.0)
        * _clearMask(x, z, 0, -38, 17.0, 23.0)
        * _clearMask(x, z, -34, -14, 15.0, 21.0)
        * _clearMask(x, z, 32, -12, 15.0, 21.0)
        * _clearMask(x, z, -17, 2, 4.5, 8.5)
        * _clearMask(x, z, 17, 2, 4.5, 8.5);
      if (clear > 0.002) {
        // Three stepped amber-lit flat-topped basalt mesas framing the skyline!
        delta += _evalBasaltMesa(x, z, -20, -24, 6.2, 5.2, 0.5) * clear;
        delta += _evalBasaltMesa(x, z, 18, -24, 5.8, 4.8, 1.9) * clear;
        delta += _evalBasaltMesa(x, z, 28, 14, 5.4, 4.2, 3.2) * clear;
      }
      return delta;
    },

    onEnterSky(surface, helpers) {
      _applyExoSkyPalette(surface, {
        sunAz: 24, sunEl: 20,
        skyTop: 0x361412, skyMid: 0x993c20, skyHoriz: 0xee8d48,
        fogColor: 0xb2542b, fogNear: 68, fogFar: 295,
        sunCol: 0xffa65e, glowCol: 0xff8040, glow: 0.96, skySunSize: 0.0, haze: 3.4,
        sunInt: 2.65, hemiSky: 0xe8925a, hemiGround: 0x5c2618, hemiInt: 1.92,
        terrainSpec: 0.22, starOp: 0.24
      });
    },

    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20140417) : helpers.rng; // Kepler-186f announcement date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = { color: 0xb2542b, near: 68, far: 295 };

      const state = {
        starMat: null,
        gardenMat: null,
        scanWave: 0,
        beamMesh: null,
        beamMat: null,
        beamT: 0
      };

      // A) WARM ORANGE-RED M1V STAR (KEPLER-186) IN THE AMBER CYGNUS SKY
      const starPos = _skyPos(24, 20, 254);
      const starMat = _makeMDwarfStarMat(0xff6b2e, 0xffc070, 0x8f2210);
      const starMesh = new THREE.Mesh(S.skySphere, starMat);
      starMesh.position.copy(starPos);
      starMesh.scale.setScalar(22);
      starMesh.renderOrder = -5;
      group.add(starMesh);
      state.starMat = starMat;

      const ambCoronaTex = _makeStarFlareTex(helpers.makeCanvasTex, 'rgba(255,232,190,0.95)', 'rgba(255,134,62,0.58)', 'rgba(210,64,26,0.16)', false);
      const coronaSp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ambCoronaTex, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      coronaSp.position.copy(starPos);
      coronaSp.scale.set(112, 112, 1);
      coronaSp.renderOrder = -6;
      group.add(coronaSp);

      // B) STEPPED COLUMNAR BASALT PLATEAU CLIFFS
      const nCols = isTouch ? 34 : 56;
      const colInst = new THREE.InstancedMesh(S.basaltCol, rockInstancedMat(0x542c22, { fog: fogCfg }), nCols);
      const mesas = [[-20, -24, 6.2], [18, -24, 5.8], [28, 14, 5.4]];
      for (let i = 0; i < nCols; i++) {
        const m = mesas[i % mesas.length];
        const a = rng() * Math.PI * 2;
        const rr = m[2] * (0.72 + rng() * 0.45);
        const x = m[0] + Math.cos(a) * rr, z = m[1] + Math.sin(a) * rr;
        const clear = helpers.isClear(x, z, 4.6) && Math.hypot(x + 17, z - 2) > 4.6 && Math.hypot(x - 17, z - 2) > 4.6;
        if (!clear) { _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001); }
        else {
          const y = surface.getHeight(x, z);
          const sc = 0.72 + rng() * 1.35;
          _v1.set(x, y - 0.15, z);
          _e.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
          _q.setFromEuler(_e);
          _v2.set(sc * 0.9, sc * (1.1 + rng() * 1.25), sc * 0.9);
        }
        _m4.compose(_v1, _q, _v2);
        colInst.setMatrixAt(i, _m4);
        const sh = 0.78 + rng() * 0.32;
        colInst.setColorAt(i, _col.setRGB(sh * 1.12, sh * 0.80, sh * 0.68));
      }
      colInst.instanceMatrix.needsUpdate = true;
      colInst.instanceColor.needsUpdate = true;
      colInst.computeBoundingSphere();
      group.add(colInst);

      // C) SHIMMERING RUSTY-CRIMSON MINERAL "RED-EDGE" CRYSTAL GARDENS!
      const gardenMat = new THREE.ShaderMaterial({
        uniforms: {
          uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.4, 0.34, -0.85).normalize() },
          uTime: { value: 0 },
          uWave: { value: 0 },
          uFogColor: { value: new THREE.Color(fogCfg.color) },
          uFogNear: { value: fogCfg.near },
          uFogFar: { value: fogCfg.far }
        },
        vertexShader: `
          varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vH;
          void main() {
            mat4 im = instanceMatrix;
            vec4 wp = modelMatrix * im * vec4(position, 1.0);
            vW = wp.xyz;
            vH = clamp(position.y / 2.4, 0.0, 1.0);
            vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
            #ifdef USE_INSTANCING_COLOR
              vC = instanceColor;
            #else
              vC = vec3(0.95, 0.34, 0.24);
            #endif
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uLightDir; uniform float uTime; uniform float uWave;
          uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
          varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vH;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(uLightDir);
            float ndl = max((dot(N, L) + 0.38) / 1.38, 0.0);
            float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.4);
            float backlit = pow(max(dot(-V, L), 0.0), 2.5) * vH;
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 42.0);
            vec3 rootCol = vec3(0.42, 0.14, 0.12);
            vec3 tipCol = mix(vC, vec3(1.0, 0.62, 0.28), smoothstep(0.45, 0.98, vH));
            vec3 alb = mix(rootCol, tipCol, smoothstep(0.04, 0.42, vH));
            float shimmer = 0.72 + 0.28 * sin(vW.x * 1.4 + vW.z * 1.2 - uTime * 2.4);
            vec3 col = alb * (0.48 + ndl * 0.98)
              + vec3(1.0, 0.42, 0.22) * (backlit * 0.65 + fres * 0.56) * shimmer
              + vec3(1.0, 0.88, 0.66) * spec * 0.72;
            if (uWave > 0.005) {
              float d = length(vW.xz - vec2(-17.0, 2.0));
              float pulse = exp(-pow((d - (1.0 - uWave) * 78.0) / 8.5, 2.0));
              col += vec3(1.0, 0.76, 0.34) * pulse * uWave * 1.35;
            }
            float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
            gl_FragColor = vec4(mix(col, uFogColor, fogF), 1.0);
          }
        `
      });
      state.gardenMat = gardenMat;

      const nGroves = isTouch ? 18 : 28;
      const perGrove = 5;
      const nFronds = nGroves * perGrove;
      const gardenInst = new THREE.InstancedMesh(S.redFrond, gardenMat, nFronds);
      let gi = 0;
      for (let g = 0; g < nGroves; g++) {
        let gx = 0, gz = 0, ok = false;
        for (let tries = 0; tries < 8; tries++) {
          const a = rng() * Math.PI * 2;
          const rr = 16 + rng() * 54;
          const tx = Math.cos(a) * rr, tz = Math.sin(a) * rr - 6;
          if (helpers.isClear(tx, tz, 4.8) && Math.hypot(tx + 17, tz - 2) > 4.6 && Math.hypot(tx - 17, tz - 2) > 4.6) {
            gx = tx; gz = tz; ok = true; break;
          }
        }
        for (let j = 0; j < perGrove; j++, gi++) {
          if (!ok) { _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001); }
          else {
            const fa = (j / perGrove) * Math.PI * 2 + rng() * 0.5;
            const fr = j === 0 ? 0 : (0.45 + rng() * 1.15);
            const x = gx + Math.cos(fa) * fr, z = gz + Math.sin(fa) * fr;
            const y = surface.getHeight(x, z);
            const sc = (j === 0 ? 1.15 : 0.65 + rng() * 0.72) * (0.8 + rng() * 0.65);
            _v1.set(x, y - 0.1, z);
            _e.set((rng() - 0.5) * 0.42, fa, (rng() - 0.5) * 0.42);
            _q.setFromEuler(_e);
            _v2.set(sc * 0.9, sc * (0.95 + rng() * 0.8), sc * 0.95);
          }
          _m4.compose(_v1, _q, _v2);
          gardenInst.setMatrixAt(gi, _m4);
          const pick = gi % 3;
          if (pick === 0) _col.setRGB(1.06, 0.28, 0.22);       // Deep ruby red-edge crimson
          else if (pick === 1) _col.setRGB(1.08, 0.52, 0.20);  // Rusty burnt-copper amber
          else _col.setRGB(0.96, 0.24, 0.34);                  // Burgundy mineral rose
          gardenInst.setColorAt(gi, _col);
        }
      }
      gardenInst.instanceMatrix.needsUpdate = true;
      gardenInst.instanceColor.needsUpdate = true;
      gardenInst.computeBoundingSphere();
      group.add(gardenInst);

      // D) 2 FOG-OF-WAR COMPLIANT INTERACTIVE SITES
      const steelM = sciFiMat(0xdce8f4, { roughness: 0.20, metalness: 0.82, env: 0.9 });
      const goldM = sciFiMat(0xf4be42, { roughness: 0.18, metalness: 0.92, env: 1 });

      const redItem = helpers.addInteractable({
        id: 'exo_k186f_rededge_scan',
        label: 'Scan Red-Edge Crystal Gardens',
        badge: 'Red-Edge Spectrometer',
        x: -17, z: 2, badgeY: 3.8, ringRadius: 2.1, radius: 7.8, autoRadius: 3.1, cooldown: 9.0, color: 0xff7043,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.scanWave = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`🍁 <b>Red-Edge Spectrum:</b> Under Kepler-186’s sunset-red M1V light, photosynthetic pigments shift crimson & amber!${bonus}`, 5.2);
          if (h.audio?.tone) {
            const notes = [329.63, 440, 554.37, 659.25];
            for (let k = 0; k < notes.length; k++) {
              h.audio.tone(notes[k], { type: 'triangle', dur: 0.45, vol: 0.08, at: k * 0.1, echo: true });
            }
          }
        }
      });
      addPart(redItem.root, GEO.cyl, goldM, [0, 0.25, 0], { scale: [0.68, 0.44, 0.68] });
      addPart(redItem.root, GEO.cyl, steelM, [0, 1.38, 0], { scale: [0.10, 2.05, 0.10] });
      addPart(redItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0xff7043 }), [0, 2.48, 0], { scale: 0.26 });

      const cygItem = helpers.addInteractable({
        id: 'exo_k186f_cygnus_beacon',
        label: 'Ping Earth (582 Light-Years)',
        badge: 'Cygnus Deep-Space Beacon',
        x: 17, z: 2, badgeY: 3.8, ringRadius: 2.1, radius: 7.8, autoRadius: 3.1, cooldown: 9.0, color: 0xffb74d,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.beamT = 1.0;
          if (firstTime) h.awardCrystals(8);
          const bonus = firstTime ? ' <b>+8 ◆</b>' : '';
          h.showBanner(`📡 <b>Signal Sent Toward Sol!</b> At light speed, this beacon will reach Earth in 582 years!${bonus}`, 5.2);
          if (h.audio?.tone) {
            h.audio.tone(440, { type: 'sine', dur: 0.36, vol: 0.085, slide: 880, echo: true });
            h.audio.tone(1174.66, { type: 'sine', dur: 0.55, vol: 0.075, at: 0.18, echo: true });
          }
        }
      });
      addPart(cygItem.root, GEO.cyl, steelM, [0, 0.25, 0], { scale: [0.68, 0.44, 0.68] });
      addPart(cygItem.root, GEO.cyl, goldM, [0, 1.35, 0], { scale: [0.12, 1.95, 0.12] });
      addPart(cygItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xffb74d }), [0, 2.42, 0], { scale: 0.62, rot: [Math.PI * 0.5, 0, 0] });

      const bMat = new THREE.MeshBasicMaterial({
        color: 0xffc864, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const bMesh = new THREE.Mesh(GEO.cyl, bMat);
      bMesh.position.set(17, surface.getHeight(17, 2) + 82, 2);
      bMesh.scale.set(0.14, 160, 0.14);
      bMesh.visible = false;
      group.add(bMesh);
      state.beamMesh = bMesh;
      state.beamMat = bMat;

      return state;
    },

    update(dt, t, { state, helpers }) {
      if (!state) return;
      const motion = helpers.isReducedMotion() ? 0.25 : 1.0;
      if (state.scanWave > 0) state.scanWave = Math.max(0, state.scanWave - dt * 0.24);
      if (state.starMat) state.starMat.uniforms.uTime.value = t * motion;
      if (state.gardenMat) {
        state.gardenMat.uniforms.uTime.value = t * motion;
        state.gardenMat.uniforms.uWave.value = state.scanWave;
      }
      if (state.beamT > 0 && state.beamMesh && state.beamMat) {
        state.beamT = Math.max(0, state.beamT - dt * 0.24);
        state.beamMesh.visible = state.beamT > 0.01;
        state.beamMat.opacity = Math.sin(state.beamT * Math.PI) * 0.72;
      } else if (state.beamMesh) {
        state.beamMesh.visible = false;
      }
    }
  });
})();
