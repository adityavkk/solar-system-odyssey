// ============================================================================
// planets/titan.js — Dedicated Rich Titan Hydrocarbon World Module (v12.0)
// Authentic ESA Huygens (2005) & NASA Dragonfly (2028) Titan surface science:
//   • Dense golden-amber nitrogen/methane atmospheric haze & drifting shoreline mist
//   • Reflective Kraken Mare liquid-methane lake with animated concentric
//     shoreline ripples & mirror-like Fresnel amber twilight sheen
//   • Smooth rounded water-ice river pebbles lining Kraken Mare's beach & channels
//   • Detailed ESA Huygens probe shoreline tribute (with fog-gated plaque!)
//   • Animated orbiting NASA Dragonfly octocopter rotorcraft companion cruising
//     overhead with 8 fast-spinning counter-rotating coaxial rotors & LiDAR scan
//   • 3 Fog-of-War compliant interactive field sites:
//       1) Dragonfly Octocopter Summon Pad (18, -4)
//       2) Huygens Shoreline Descent Tribute (-14.5, -13.5)
//       3) Kraken Mare Methane Ripple Launcher (-4, -10.5)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Constants (clear of Spawn (0,13), Ship (11,15), Base (-12,12), Sonar Buoy & Landmarks) ---
  const POS_KRAKEN = { x: 0, z: -34, r: 21 };        // Kraken Mare liquid-methane sea
  const POS_HUYGENS_LM = { x: -30, z: -14, r: 11 };  // Existing Huygens landmark
  const POS_DRAGON_LM = { x: 32, z: -12, r: 11 };    // Existing Dragonfly beacon landmark

  // Shoreline Huygens tribute & interactive sites (strictly outside Kraken Mare shore!)
  const POS_HUYGENS_SHORE = { x: -16.2, z: -16.0 };
  const POS_ACT_DRAGONFLY = { x: 18, z: -4 };
  const POS_ACT_HUYGENS = { x: -15.5, z: -12.2 };
  const POS_ACT_KRAKEN = { x: -4.5, z: -10.2 };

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

    // Smooth river-tumbled rounded water-ice pebble cobble
    const cobBase = new THREE.SphereGeometry(1.0, 12, 9);
    const cp = cobBase.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      let vx = cp.getX(i), vy = cp.getY(i), vz = cp.getZ(i);
      const lump = 0.92 + 0.12 * Math.sin(vx * 3.1 + vz * 2.4) * Math.cos(vy * 2.6);
      cp.setXYZ(i, vx * lump * 1.18, vy * lump * 0.56, vz * lump * 0.96);
    }
    cobBase.computeVertexNormals();

    // Huygens conical aeroshell shroud
    const huygensShell = new THREE.CylinderGeometry(0.48, 1.52, 0.72, 22);
    // Dragonfly high-gain parabolic dish
    const dPts = [];
    for (let i = 0; i <= 7; i++) {
      const f = i / 7;
      dPts.push(new THREE.Vector3(0.03 + f * 0.65, 0.16 * f * f, 0));
    }
    const dfDish = new THREE.LatheGeometry(dPts, 18);
    dfDish.computeVertexNormals();

    const flatDisc = new THREE.CircleGeometry(1.0, 48);
    const flatRing = new THREE.RingGeometry(0.80, 1.0, 48);
    const scanCone = new THREE.ConeGeometry(1.0, 1.0, 20, 1, true);
    const unitPlane = new THREE.PlaneGeometry(1, 1);

    _SHARED = {
      icePebble: ms(cobBase),
      huygensShell: ms(huygensShell),
      dfDish: ms(dfDish),
      flatDisc: ms(flatDisc),
      flatRing: ms(flatRing),
      scanCone: ms(scanCone),
      unitPlane: ms(unitPlane)
    };
    return _SHARED;
  }

  function _makeAmberMistTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(255, 210, 130, 0.75)');
      g.addColorStop(0.45, 'rgba(218, 138, 56, 0.36)');
      g.addColorStop(1.0, 'rgba(150, 82, 24, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function _makeHuygensPlaqueTex(makeCanvasTexFn, known) {
    return makeCanvasTexFn(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#1f160e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2b84b';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd67a';
      ctx.font = '700 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(known ? 'ESA · HUYGENS PROBE' : 'SURFACE PROBE SITE', w * 0.5, 90, w - 48);
      ctx.fillStyle = '#f5b258';
      ctx.font = '700 30px system-ui, -apple-system, sans-serif';
      ctx.fillText(known ? 'JAN 14 2005 · −179 °C CH₄' : 'ATMOSPHERIC TELEMETRY', w * 0.5, 170, w - 48);
    });
  }

  // --- Reflective Kraken Mare Liquid-Methane Surface with Animated Shoreline Ripples ---
  function _makeKrakenMethaneMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uRipplePulse: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.36, 0.50, -0.78).normalize() },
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
        uniform float uRipplePulse;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec2 vUv;
        varying vec3 vW;

        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float ang = atan(c.y, c.x);
          // Match Kraken Mare's exact organic coastline contour from 06b-surface-world.js!
          float rMod = 0.94 + 0.05 * sin(ang * 3.0 + 0.5) + 0.03 * cos(ang * 5.0 - 1.1);
          float r = length(c) / rMod;
          if (r > 0.985) discard;

          // Gentle capillary breeze ripples + concentric shoreline lapping rings!
          float shoreDist = max(0.0, 0.96 - r);
          float shoreLap = sin(shoreDist * 48.0 + uTime * 2.6) * exp(-shoreDist * 6.5);
          float waveA = sin(vW.x * 0.85 + vW.z * 0.62 + uTime * 1.45);
          float waveB = cos(vW.x * 0.52 - vW.z * 0.94 - uTime * 1.18);
          float pulseWave = sin(r * 24.0 - uTime * 5.2) * uRipplePulse * (1.0 - r);

          vec3 N = normalize(vec3(
            (waveA * 0.045 + shoreLap * 0.09 * cos(ang) + pulseWave * 0.14),
            1.0,
            (waveB * 0.045 + shoreLap * 0.09 * sin(ang) + pulseWave * 0.14)
          ));
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uSunDir);

          // Mirror-like golden-amber Fresnel sky reflection over obsidian liquid methane
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 48.0);

          vec3 deepMethane = vec3(0.07, 0.045, 0.025);
          vec3 amberSky = vec3(0.84, 0.48, 0.16);
          vec3 goldGlint = vec3(1.0, 0.82, 0.42);

          vec3 col = mix(deepMethane, amberSky, clamp(0.22 + fres * 0.78, 0.0, 1.0));
          col += goldGlint * (spec * 0.95 + max(shoreLap, 0.0) * 0.28 + max(pulseWave, 0.0) * 0.52);

          // Subtle shimmering amber shoreline foam/meniscus ring
          float rimLine = exp(-pow((r - 0.91) / 0.032, 2.0)) * (0.55 + 0.45 * sin(ang * 14.0 + uTime * 1.6));
          col += vec3(0.95, 0.66, 0.30) * rimLine * 0.48;

          float alpha = smoothstep(0.985, 0.89, r) * (0.64 + fres * 0.28 + rimLine * 0.20 + uRipplePulse * 0.12);
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(alpha, 0.0, 0.94));
        }
      `
    });
  }

  // --- Build Animated NASA Dragonfly Octocopter Rotorcraft Companion ---
  function _buildDragonflyOctocopter(GEO, addPart, sciFiMat, S) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const whiteM = sciFiMat(0xf4efe6, { roughness: 0.26, metalness: 0.25, rimColor: 0xffd282, rimStrength: 0.42 });
    const goldM = sciFiMat(0xf4be3c, { roughness: 0.18, metalness: 0.92, env: 1, rimColor: 0xffe494, rimStrength: 0.45 });
    const carbonM = sciFiMat(0x1f242e, { roughness: 0.36, metalness: 0.65 });
    const darkM = sciFiMat(0x2a3140, { roughness: 0.42, metalness: 0.72 });

    // Sleek Mars-rover-sized aerodynamic Dragonfly fuselage + rear MMRTG nuclear thermal fins
    addPart(body, GEO.capsule, whiteM, [0, 0.28, 0.05], { scale: [0.62, 0.92, 0.54], rot: [Math.PI * 0.5, 0, 0] });
    addPart(body, GEO.box, goldM, [0, 0.22, -0.82], { scale: [0.58, 0.46, 0.62] });
    for (let f = -1; f <= 1; f++) {
      addPart(body, GEO.box, darkM, [f * 0.22, 0.22, -1.16], { scale: [0.05, 0.44, 0.26] });
    }
    // Forward DragonCam optical mast & warm floodlights
    addPart(body, GEO.box, darkM, [0, 0.26, 1.02], { scale: [0.42, 0.24, 0.22] });
    addPart(body, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffdf80 }), [-0.12, 0.26, 1.14], { scale: 0.075 });
    addPart(body, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x62f5ff }), [0.12, 0.26, 1.14], { scale: 0.075 });

    // Dorsal stowed/tilted parabolic Earth High-Gain Dish
    const dish = new THREE.Mesh(S.dfDish, whiteM);
    dish.position.set(0, 0.72, -0.10);
    dish.rotation.set(0.35, 0, 0);
    dish.scale.setScalar(0.88);
    body.add(dish);

    // Twin heavy-duty titanium landing skids
    for (const s of [-1, 1]) {
      addPart(body, GEO.cyl, darkM, [s * 0.68, -0.32, 0.05], { scale: [0.055, 2.25, 0.055], rot: [Math.PI * 0.5, 0, 0] });
      addPart(body, GEO.cyl, darkM, [s * 0.52, -0.06, 0.58], { scale: [0.04, 0.62, 0.04], rot: [0, 0, s * -0.45] });
      addPart(body, GEO.cyl, darkM, [s * 0.52, -0.06, -0.48], { scale: [0.04, 0.62, 0.04], rot: [0, 0, s * -0.45] });
    }

    // Iconic 4 Coaxial Twin-Rotor Outrigger Arms (= 8 spinning rotors -> Octocopter!)
    const rotorBlurMat = new THREE.MeshBasicMaterial({
      color: 0xffde94, transparent: true, opacity: 0.26,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const rotors = [];
    const armCoords = [
      [-1.38, 0.36, 0.96], [1.38, 0.36, 0.96],
      [-1.38, 0.36, -0.82], [1.38, 0.36, -0.82]
    ];
    for (let ai = 0; ai < armCoords.length; ai++) {
      const [ax, ay, az] = armCoords[ai];
      const side = ax < 0 ? -1 : 1;
      // Strut arm connecting fuselage to coaxial motor nacelle
      addPart(body, GEO.box, carbonM, [ax * 0.52, ay, az * 0.84], {
        scale: [1.38, 0.075, 0.11],
        rot: [0, side * (az > 0 ? -0.18 : 0.18), 0]
      });
      // Coaxial motor pod
      addPart(body, GEO.cyl, goldM, [ax, ay, az], { scale: [0.14, 0.34, 0.14] });
      // Upper + lower counter-rotating rotor blades + translucent spin-blur disc
      for (let tier = 0; tier < 2; tier++) {
        const ry = ay + (tier === 0 ? 0.20 : -0.18);
        const hub = new THREE.Group();
        hub.position.set(ax, ry, az);
        addPart(hub, GEO.box, carbonM, [0, 0, 0], { scale: [1.32, 0.025, 0.095] });
        addPart(hub, GEO.box, carbonM, [0, 0, 0], { scale: [0.095, 0.025, 1.32] });
        const disc = new THREE.Mesh(S.flatDisc, rotorBlurMat);
        disc.rotation.x = -Math.PI * 0.5;
        disc.scale.setScalar(0.68);
        hub.add(disc);
        body.add(hub);
        rotors.push({ hub, dir: (tier === 0 ? 1 : -1) * (ai % 2 === 0 ? 1 : -1) });
      }
      // Subtle amber-emerald aviation strobe under each motor pod
      const ledCol = side < 0 ? 0xff7c38 : 0x52ff9b;
      addPart(body, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: ledCol }), [ax, ay - 0.24, az], { scale: 0.065 });
    }

    // Subtle downward golden-green organic-chemistry LiDAR scan cone
    const scanMat = new THREE.MeshBasicMaterial({
      color: 0x62f5a8, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const scanCone = new THREE.Mesh(S.scanCone, scanMat);
    scanCone.position.set(0, -6.4, 0.3);
    scanCone.scale.set(3.2, 12.2, 3.2);
    body.add(scanCone);

    return { root, body, rotors, scanMat, scanCone };
  }

  function _playTitanAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'dragonfly') {
      // Thick-air 1.5-bar octocopter rotor hum + telemetry chime
      audio.tone(92, { type: 'sawtooth', dur: 1.7, vol: 0.085, slide: 158, attack: 0.18, lp: 460 });
      audio.tone(184, { type: 'triangle', dur: 1.7, vol: 0.06, at: 0.08, slide: 316, lp: 920 });
      if (typeof audio.noise === 'function') {
        audio.noise({ dur: 1.4, vol: 0.065, freq: 380, type: 'bandpass', q: 1.6 });
      }
      audio.tone(659.25, { type: 'sine', dur: 0.24, vol: 0.085, at: 0.12, echo: true });
      audio.tone(987.77, { type: 'sine', dur: 0.32, vol: 0.085, at: 0.28, echo: true });
    } else if (kind === 'huygens') {
      const notes = [392, 493.88, 587.33, 783.99];
      for (let i = 0; i < notes.length; i++) {
        audio.tone(notes[i], { type: 'sine', dur: 0.4, vol: 0.08, at: i * 0.12, echo: true });
      }
    } else {
      // Liquid methane wave ripple chord
      audio.tone(130.81, { type: 'sine', dur: 1.35, vol: 0.11, slide: 196, attack: 0.06, lp: 900, echo: true });
      audio.tone(392, { type: 'triangle', dur: 0.8, vol: 0.075, at: 0.18, slide: 523.25, echo: true });
    }
  }

  registerPlanetModule('titan', {
    // 1. Geological Sculpting: Longitudinal organic tholin dunes strictly outside Kraken Mare!
    heightOffset(x, z, baseH, spec) {
      // Strictly protect Kraken Mare basin & shoreline rim!
      const dSea = Math.hypot(x - POS_KRAKEN.x, z - POS_KRAKEN.z);
      if (dSea < POS_KRAKEN.r * 1.36) return 0;

      let mask = _smoothstep(POS_KRAKEN.r * 1.36, POS_KRAKEN.r * 1.65, dSea);
      mask *= _clearMask(x, z, 0, 13, 14.0, 21.0);
      mask *= _clearMask(x, z, POS_HUYGENS_LM.x, POS_HUYGENS_LM.z, 11.0, 17.0);
      mask *= _clearMask(x, z, POS_DRAGON_LM.x, POS_DRAGON_LM.z, 11.0, 17.0);
      mask *= _clearMask(x, z, POS_HUYGENS_SHORE.x, POS_HUYGENS_SHORE.z, 5.0, 9.0);
      mask *= _clearMask(x, z, POS_ACT_DRAGONFLY.x, POS_ACT_DRAGONFLY.z, 5.0, 9.5);
      mask *= _clearMask(x, z, POS_ACT_HUYGENS.x, POS_ACT_HUYGENS.z, 4.5, 8.5);
      mask *= _clearMask(x, z, POS_ACT_KRAKEN.x, POS_ACT_KRAKEN.z, 4.5, 8.5);
      mask *= 1.0 - _smoothstep(74, 102, Math.hypot(x, z));

      if (mask <= 0.002) return 0;
      // Shangri-La longitudinal organic hydrocarbon dunes swept by equatorial Titan winds
      const u = x * 0.34 + z * 0.94;
      const v = -x * 0.94 + z * 0.34;
      const warp = Math.sin(v * 0.065) * 1.8;
      const dune = Math.sin(u * 0.32 + warp) * 0.62 + 0.16 * Math.sin(u * 0.64 + warp * 2.0);
      return dune * mask;
    },

    // 2. Dense Golden-Amber Nitrogen/Methane Atmospheric Haze
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x3b1e08);
        if (u.uMid?.value) u.uMid.value.setHex(0x844715);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0xc6782a);
        if (u.uGlowCol?.value) u.uGlowCol.value.setHex(0xffb454);
        if (u.uHaze) u.uHaze.value = 2.4;
      }
      if (surface.scene?.fog) {
        surface.scene.fog.color.setHex(0x945520);
        surface.scene.fog.near = 25;
        surface.scene.fog.far = 138;
      }
      if (surface._skyBase) {
        surface._skyBase.skyTop = 0x3b1e08;
        surface._skyBase.skyMid = 0x844715;
        surface._skyBase.skyHoriz = 0xc6782a;
        surface._skyBase.fogColor = 0x945520;
        surface._skyBase.haze = 2.4;
      }
    },

    // 3. Build Reflective Kraken Mare, Rounded Ice Pebbles, Shoreline Huygens & Orbiting Dragonfly!
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20050114) : helpers.rng; // Huygens Titan landing date!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0x945520,
        near: surface.spec?.fogNear ?? 25,
        far: surface.spec?.fogFar ?? 138
      };

      const goldM = sciFiMat(0xf2ba42, { roughness: 0.20, metalness: 0.90, env: 0.9, rimColor: 0xffe090, rimStrength: 0.35 });
      const steelM = sciFiMat(0xd4dde8, { roughness: 0.26, metalness: 0.78, env: 0.8 });
      const darkM = sciFiMat(0x232a36, { roughness: 0.42, metalness: 0.70 });
      const mistTex = _makeAmberMistTex(helpers.makeCanvasTex);

      const state = {
        krakenMat: null,
        ripplePulse: 0,
        dragonfly: null,
        dfAng: 0.35,
        dfVisitT: 0,
        huygensBeaconMat: null,
        huygensPingT: 0,
        mistPosAttr: null,
        mistSeed: null,
        mistCount: 0
      };

      // ======================================================================
      // A) REFLECTIVE KRAKEN MARE LIQUID-METHANE LAKE WITH SHORELINE RIPPLES
      // ======================================================================
      const krakenFeat = (surface.spec?.features || []).find(f => f.id === 'kraken') || POS_KRAKEN;
      const lakeMetrics = typeof surface._lakeMetrics === 'function'
        ? surface._lakeMetrics(krakenFeat)
        : { waterY: -0.10, poolR: POS_KRAKEN.r * 1.06 };
      const krakenMat = _makeKrakenMethaneMat(fogCfg);
      if (surface.sunDir) krakenMat.uniforms.uSunDir.value.copy(surface.sunDir).normalize();
      const krakenSurf = new THREE.Mesh(
        new THREE.PlaneGeometry(lakeMetrics.poolR * 2.02, lakeMetrics.poolR * 2.02, 1, 1),
        krakenMat
      );
      krakenSurf.rotation.x = -Math.PI * 0.5;
      krakenSurf.position.set(POS_KRAKEN.x, lakeMetrics.waterY + 0.045, POS_KRAKEN.z);
      krakenSurf.renderOrder = 3;
      group.add(krakenSurf);
      state.krakenMat = krakenMat;

      // ======================================================================
      // B) ROUNDED WATER-ICE PEBBLE SHINGLE BEDS ALONG KRAKEN MARE SHORE
      // ======================================================================
      const nPebbles = isTouch ? 120 : 210;
      const pebbleMat = rockInstancedMat(0x9ca6ad, { fog: fogCfg });
      const pebbleInst = new THREE.InstancedMesh(S.icePebble, pebbleMat, nPebbles);
      for (let i = 0; i < nPebbles; i++) {
        const a = rng() * Math.PI * 2;
        const rMod = 0.94 + 0.05 * Math.sin(a * 3.0 + 0.5) + 0.03 * Math.cos(a * 5.0 - 1.1);
        const band = i < Math.floor(nPebbles * 0.72)
          ? (0.945 + rng() * 0.22)  // Glistening wet pebble beach rim
          : (1.18 + rng() * 0.65);  // Dry braided shoreline shingle bars
        const rr = POS_KRAKEN.r * rMod * band;
        const x = POS_KRAKEN.x + Math.cos(a) * rr;
        const z = POS_KRAKEN.z + Math.sin(a) * rr;
        const clear = Math.hypot(x, z - 13) > 12.5
          && Math.hypot(x - POS_ACT_KRAKEN.x, z - POS_ACT_KRAKEN.z) > 2.2
          && Math.hypot(x - POS_HUYGENS_SHORE.x, z - POS_HUYGENS_SHORE.z) > 2.4;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 0.14 + Math.pow(rng(), 1.9) * 0.26;
          _v1.set(x, y + sc * 0.24, z);
          _e.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.05 + rng() * 0.35), sc * (0.72 + rng() * 0.32), sc * (0.95 + rng() * 0.3));
        }
        _m4.compose(_v1, _q, _v2);
        pebbleInst.setMatrixAt(i, _m4);
        const shade = 0.78 + rng() * 0.30;
        pebbleInst.setColorAt(i, _col.setRGB(shade * 1.04, shade * 0.96, shade * 0.88)); // Amber-dusted water ice cobbles
      }
      pebbleInst.instanceMatrix.needsUpdate = true;
      pebbleInst.instanceColor.needsUpdate = true;
      pebbleInst.computeBoundingSphere();
      group.add(pebbleInst);

      // ======================================================================
      // C) DRIFTING GOLDEN-AMBER METHANE HAZE PLUME SHEET ALONG THE SHORE
      // ======================================================================
      const mCount = isTouch ? 64 : 110;
      const mArr = new Float32Array(mCount * 3);
      const mSeed = new Float32Array(mCount * 4);
      for (let i = 0; i < mCount; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 14 + rng() * 38;
        const mx = POS_KRAKEN.x + Math.cos(a) * rr;
        const mz = POS_KRAKEN.z + Math.sin(a) * rr + 6;
        const my = surface.getHeight(mx, mz) + 0.9 + rng() * 3.4;
        mArr[i * 3] = mx; mArr[i * 3 + 1] = my; mArr[i * 3 + 2] = mz;
        mSeed[i * 4] = mx;
        mSeed[i * 4 + 1] = my;
        mSeed[i * 4 + 2] = mz;
        mSeed[i * 4 + 3] = rng() * Math.PI * 2;
      }
      const mGeo = new THREE.BufferGeometry();
      const mPosAttr = new THREE.Float32BufferAttribute(mArr, 3);
      mGeo.setAttribute('position', mPosAttr);
      const mPts = new THREE.Points(mGeo, new THREE.PointsMaterial({
        size: isTouch ? 4.2 : 3.6,
        color: 0xf4ae52,
        map: mistTex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false
      }));
      mPts.frustumCulled = false;
      group.add(mPts);
      state.mistPosAttr = mPosAttr;
      state.mistSeed = mSeed;
      state.mistCount = mCount;

      // ======================================================================
      // D) TRIBUTE ESA HUYGENS PROBE ON THE KRAKEN MARE SHORE (-16.2, -16.0)
      // ======================================================================
      const hRoot = new THREE.Group();
      helpers.placeOnGround(hRoot, POS_HUYGENS_SHORE.x, POS_HUYGENS_SHORE.z, 0);
      hRoot.rotation.y = 0.55;
      group.add(hRoot);

      const shell = new THREE.Mesh(S.huygensShell, steelM);
      shell.position.y = 0.42;
      hRoot.add(shell);
      addPart(hRoot, GEO.cyl, goldM, [0, 0.86, 0], { scale: [0.84, 0.30, 0.84] });
      addPart(hRoot, GEO.box, darkM, [0, 0.82, 0.72], { scale: [0.32, 0.22, 0.26] }); // DISR camera port
      addPart(hRoot, GEO.cyl, steelM, [0.88, 0.92, 0], { scale: [0.025, 0.82, 0.025], rot: [0, 0, -1.15] }); // HASI sensor boom
      addPart(hRoot, GEO.cyl, steelM, [-0.88, 0.92, 0], { scale: [0.025, 0.82, 0.025], rot: [0, 0, 1.15] });
      const hBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffc852, transparent: true, opacity: 0.9 });
      addPart(hRoot, GEO.sphereLo, hBeaconMat, [0, 1.14, 0], { scale: 0.14 });
      state.huygensBeaconMat = hBeaconMat;

      // Fog-gated commemorative hardware nameplate (NEVER leaks before discovery!)
      const huyKnown = !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered('titan', 'titan_huygens_shore');
      const plaqueMat = new THREE.MeshBasicMaterial({ map: _makeHuygensPlaqueTex(helpers.makeCanvasTex, huyKnown) });
      addPart(hRoot, GEO.cyl, darkM, [1.55, 0.42, 0.85], { scale: [0.04, 0.85, 0.04] });
      const plaqueMesh = new THREE.Mesh(S.unitPlane, plaqueMat);
      plaqueMesh.position.set(1.55, 0.86, 0.85);
      plaqueMesh.rotation.set(-0.22, -0.35, 0);
      plaqueMesh.scale.set(0.96, 0.48, 1);
      hRoot.add(plaqueMesh);
      surface._propPlates = surface._propPlates || [];
      surface._propPlates.push({
        bodyId: 'titan',
        expId: 'titan_huygens_shore',
        shownKnown: huyKnown,
        redraw: (knownNow) => {
          const oldMap = plaqueMat.map;
          plaqueMat.map = _makeHuygensPlaqueTex(helpers.makeCanvasTex, knownNow);
          plaqueMat.needsUpdate = true;
          if (oldMap && typeof oldMap.dispose === 'function') oldMap.dispose();
        }
      });

      if (typeof helpers.makeBadge === 'function') {
        const hb = helpers.makeBadge('Huygens Shoreline Tribute', 0xffc858);
        hb.position.set(0, 2.55, 0);
        hRoot.add(hb);
      }

      // ======================================================================
      // E) ANIMATED ORBITING NASA DRAGONFLY OCTOCOPTER COMPANION OVERHEAD!
      // ======================================================================
      const dragonfly = _buildDragonflyOctocopter(GEO, addPart, sciFiMat, S);
      dragonfly.root.scale.setScalar(1.38);
      dragonfly.root.position.set(16, 13.5, -18);
      group.add(dragonfly.root);
      state.dragonfly = dragonfly;

      if (typeof helpers.makeBadge === 'function') {
        const db = helpers.makeBadge('NASA Dragonfly Octocopter', 0x52ff9b);
        db.position.set(0, 2.1, 0);
        dragonfly.root.add(db);
      }

      // ======================================================================
      // F) 3 FOG-OF-WAR COMPLIANT INTERACTIVE FIELD SITES
      // ======================================================================
      // 1) Dragonfly Octocopter Summon Pad (18, -4)
      const dfItem = helpers.addInteractable({
        id: 'titan_dragonfly_flight',
        label: 'Summon Dragonfly Octocopter',
        badge: 'Dragonfly Flight Beacon',
        x: POS_ACT_DRAGONFLY.x,
        z: POS_ACT_DRAGONFLY.z,
        badgeY: 3.6,
        ringRadius: 2.3,
        radius: 8.0,
        autoRadius: 3.3,
        cooldown: 13.0,
        color: 0x52ff9b,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.dfVisitT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🚁 <b>NASA Dragonfly Incoming!</b> In Titan’s 1.5-bar air & 0.14g gravity, 8 rotors fly effortlessly over organic dunes!${bonus}`, 5.2);
          _playTitanAudio(h.audio, 'dragonfly');
        }
      });
      addPart(dfItem.root, GEO.cyl, darkM, [0, 0.12, 0], { scale: [2.2, 0.18, 2.2] });
      addPart(dfItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x52ff9b }), [0, 0.24, 0], { scale: 1.9, rot: [Math.PI * 0.5, 0, 0] });
      addPart(dfItem.root, GEO.cyl, goldM, [2.1, 1.0, 0], { scale: [0.06, 2.0, 0.06] });
      addPart(dfItem.root, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x52ff9b }), [2.1, 2.05, 0], { scale: 0.14 });

      // 2) Huygens Shoreline Descent Data Replay (-15.5, -12.2)
      const huyItem = helpers.addInteractable({
        id: 'titan_huygens_shore',
        label: 'Replay Huygens Touchdown Log',
        badge: 'Huygens Shoreline Probe',
        x: POS_ACT_HUYGENS.x,
        z: POS_ACT_HUYGENS.z,
        badgeY: 3.5,
        ringRadius: 2.0,
        radius: 7.4,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0xffc852,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.huygensPingT = 1.0;
          st.ripplePulse = Math.max(st.ripplePulse, 0.65);
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🪂 <b>ESA Huygens (2005):</b> Furthest landing in history! Photographed smooth water-ice pebbles hardened like granite at −179 °C!${bonus}`, 5.2);
          _playTitanAudio(h.audio, 'huygens');
        }
      });
      addPart(huyItem.root, GEO.cyl, darkM, [0, 0.22, 0], { scale: [0.55, 0.36, 0.55] });
      addPart(huyItem.root, GEO.cyl, goldM, [0, 1.05, 0], { scale: [0.08, 1.6, 0.08] });
      addPart(huyItem.root, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffc852 }), [0, 1.92, 0], { scale: 0.14 });

      // 3) Kraken Mare Methane Ripple Launcher (-4.5, -10.2)
      const krkItem = helpers.addInteractable({
        id: 'titan_kraken_bathymetry',
        label: 'Pulse Kraken Mare Ripples',
        badge: 'Kraken Mare Wave Sensor',
        x: POS_ACT_KRAKEN.x,
        z: POS_ACT_KRAKEN.z,
        badgeY: 3.5,
        ringRadius: 2.0,
        radius: 7.4,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0xffa838,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.ripplePulse = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🌊 <b>Kraken Mare Hydrocarbon Sea:</b> Larger than Earth’s Caspian Sea — mirror-smooth liquid methane & ethane at −179 °C!${bonus}`, 5.2);
          _playTitanAudio(h.audio, 'kraken');
        }
      });
      addPart(krkItem.root, GEO.cyl, steelM, [0, 0.22, 0], { scale: [0.58, 0.38, 0.58] });
      addPart(krkItem.root, GEO.cyl, goldM, [0, 1.1, 0], { scale: [0.12, 1.65, 0.12] });
      addPart(krkItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xffa838 }), [0, 1.98, 0], { scale: 0.52, rot: [Math.PI * 0.5, 0, 0] });

      return state;
    },

    // 4. Per-Frame Animations: Kraken Mare Ripples, Drifting Amber Mist & Dragonfly Octocopter Patrol!
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      // Animate Kraken Mare reflective methane ripples
      if (state.ripplePulse > 0) state.ripplePulse = Math.max(0, state.ripplePulse - dt * 0.22);
      if (state.krakenMat) {
        state.krakenMat.uniforms.uTime.value = t * motion;
        state.krakenMat.uniforms.uRipplePulse.value = state.ripplePulse;
      }

      // Animate Huygens amber beacon strobe
      if (state.huygensPingT > 0) state.huygensPingT = Math.max(0, state.huygensPingT - dt * 0.25);
      if (state.huygensBeaconMat) {
        state.huygensBeaconMat.opacity = 0.55 + 0.45 * Math.sin(t * (3.2 + state.huygensPingT * 8.0));
      }

      // Gently drift golden-amber shoreline methane haze motes
      if (state.mistPosAttr && state.mistSeed) {
        const arr = state.mistPosAttr.array;
        const seed = state.mistSeed;
        for (let i = 0; i < state.mistCount; i++) {
          const ph = seed[i * 4 + 3];
          arr[i * 3] = seed[i * 4] + Math.sin(t * 0.22 * motion + ph) * 2.4;
          arr[i * 3 + 1] = seed[i * 4 + 1] + Math.sin(t * 0.55 * motion + ph * 1.7) * 0.45;
          arr[i * 3 + 2] = seed[i * 4 + 2] + Math.cos(t * 0.18 * motion + ph) * 2.0;
        }
        state.mistPosAttr.needsUpdate = true;
      }

      // Animate orbiting NASA Dragonfly Octocopter companion overhead!
      if (state.dfVisitT > 0) state.dfVisitT = Math.max(0, state.dfVisitT - dt * 0.095);
      if (state.dragonfly) {
        const df = state.dragonfly;
        // Spin all 8 counter-rotating coaxial carbon rotors fast!
        const rpm = (reduced ? 10 : 28) * (1.0 + state.dfVisitT * 0.45);
        for (let i = 0; i < df.rotors.length; i++) {
          df.rotors[i].hub.rotation.y += dt * rpm * df.rotors[i].dir;
        }

        // Patrol loop gracefully over Kraken Mare shoreline, Huygens & Dragonfly pad
        state.dfAng += dt * 0.26 * motion;
        const a = state.dfAng;
        const patX = Math.cos(a) * 26;
        const patZ = -18 + Math.sin(a * 2.0) * 14; // Scenic figure-8 reconnaissance flight!
        const patY = 12.8 + Math.sin(a * 3.0) * 1.6;
        const patVx = -Math.sin(a) * 26;
        const patVz = Math.cos(a * 2.0) * 28;

        // Smoothly swoop down to hover over Dragonfly pad when summoned!
        const visitK = Math.sin(state.dfVisitT * Math.PI);
        const padY = surface.getHeight(POS_ACT_DRAGONFLY.x, POS_ACT_DRAGONFLY.z) + 4.4 + Math.sin(t * 2.4) * 0.28;
        const tx = patX + (POS_ACT_DRAGONFLY.x - patX) * visitK;
        const ty = patY + (padY - patY) * visitK;
        const tz = patZ + (POS_ACT_DRAGONFLY.z - patZ) * visitK;

        df.root.position.set(tx, ty, tz);
        const hdg = Math.atan2(patVx, patVz);
        df.root.rotation.y = hdg;
        // Authentic forward pitch & graceful banking into turns (levels out while hovering)
        df.body.rotation.set(0.11 * (1.0 - visitK), 0, -Math.cos(a * 2.0) * 0.16 * (1.0 - visitK));
        df.scanMat.opacity = 0.09 + 0.06 * Math.sin(t * 3.8) + visitK * 0.26;
        df.scanCone.scale.set(2.6 + visitK * 1.4, Math.max(4.0, ty - 0.5), 2.6 + visitK * 1.4);
        df.scanCone.position.y = -Math.max(4.0, ty - 0.5) * 0.5;
      }
    }
  });
})();
