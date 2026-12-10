// ============================================================================
// planets/mars.js — Dedicated Rich Mars Surface Module (Solar System Odyssey v5)
// Authentic Perseverance (Jezero Crater), Curiosity (Gale Crater) & Ingenuity
// Martian geology, atmospheric optics, environmental storytelling & interactive
// planetary science experiences:
//   • Geological Sculpting: Wind-carved asymmetric Martian megaripple dunes +
//     iconic flat-topped stratified Kodiak Butte & Jezero Delta Outlier mesas
//   • Sky & Optics: Dusty butterscotch midday haze + pale steel-blue Mie glow
//   • Environmental Art: Stratified sedimentary outcrops, dark wind-faceted
//     basalt ventifacts, hematite "blueberry" concretions, low-skimming red
//     dust streamers & Valles Marineris Rim MEDA Wind-Sock / Anemometer Mast
//   • Interactive Experiences (walk-up + E key + iPad Tap):
//       1) Ingenuity Mars Helicopter ("Wright Brothers Field", x:-18, z:2)
//       2) MOXIE Oxygen-from-CO₂ Generator (x:16, z:2)
//       3) Three Forks Titanium Sample-Tube Cache Depot (x:-26, z:5)
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Constants (100% clear of Spawn, Base, Ship, SuperCam & 3 Hero Features) ---
  const WIND_AZ = 0.42; // Prevailing Martian wind azimuth (aligned with yardangs)
  const WIND_COS = Math.cos(WIND_AZ);
  const WIND_SIN = Math.sin(WIND_AZ);

  const POS_INGENUITY = { x: -18, z: 2 };   // Wright Brothers Field
  const POS_MOXIE = { x: 16, z: 2 };        // MOXIE CO2 -> O2 ISRU unit
  const POS_THREE_FORKS = { x: -26, z: 5 }; // Three Forks Sample-Tube Cache Depot
  const POS_WIND_MAST = { x: 20, z: -10 };  // Valles Marineris Rim Meteorological Mast
  const POS_KODIAK = { x: 9, z: -13 };      // Iconic flat-topped Kodiak Butte remnant
  const POS_OUTLIER = { x: -42, z: 6 };     // Secondary Jezero delta mesa remnant

  // Pre-allocated scratch math objects (ZERO per-frame allocations inside update!)
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  // Lazily-built shared static geometries (registered via markShared -> ZERO GPU leaks)
  let _SHARED = null;
  function _getShared(markSharedFn) {
    if (_SHARED) return _SHARED;
    const ms = typeof markSharedFn === 'function'
      ? markSharedFn
      : (typeof markShared === 'function' ? markShared : (x => x));

    function mkLathe(pairs, segs) {
      const pts = [];
      for (let i = 0; i < pairs.length; i++) {
        pts.push(new THREE.Vector3(pairs[i][0], pairs[i][1], 0));
      }
      const g = new THREE.LatheGeometry(pts, segs);
      g.computeVertexNormals();
      return ms(g);
    }

    // Flat-topped stepped horizontal-strata sedimentary outcrop slab
    const strataSlab = mkLathe([
      [1.35, 0.0], [1.22, 0.22], [1.05, 0.26], [1.02, 0.50],
      [0.84, 0.55], [0.80, 0.78], [0.68, 0.84], [0.001, 0.85]
    ], 11);

    // Wind-polished angular basalt ventifact (sharp 5-faceted volcanic stone)
    const ventifact = mkLathe([
      [0.92, 0.0], [0.98, 0.18], [0.76, 0.52], [0.42, 0.78], [0.001, 0.92]
    ], 5);

    // Sculpted 3-tier stratified caprock ledge ring for Kodiak Butte & Delta Outlier
    const butteLedge = mkLathe([
      [1.12, 0.0], [1.06, 0.24], [0.94, 0.28], [0.90, 0.56],
      [0.78, 0.62], [0.75, 0.92], [0.001, 0.94]
    ], 12);

    // Open-ended tapered meteorological wind-sock cone
    const sockCone = ms(new THREE.CylinderGeometry(0.11, 0.27, 1.38, 14, 4, true));
    // Hemispherical anemometer sensor cup
    const cupHemi = ms(new THREE.SphereGeometry(0.105, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
    // Open-ended terrain-scan laser cone for Ingenuity aerial scouting
    const scanCone = ms(new THREE.ConeGeometry(1.0, 1.0, 20, 1, true));
    // Subtle flat ground contact shadow disc
    const flatDisc = ms(new THREE.CircleGeometry(1.0, 24));
    // Thin flat ring for airfield markings & telemetry pings
    const flatRing = ms(new THREE.RingGeometry(0.82, 1.0, 36));
    // Compact vertical plane for instrument nameplates & fiducial signs
    const unitPlane = ms(new THREE.PlaneGeometry(1, 1));

    _SHARED = {
      strataSlab,
      ventifact,
      butteLedge,
      sockCone,
      cupHemi,
      scanCone,
      flatDisc,
      flatRing,
      unitPlane
    };
    return _SHARED;
  }

  // Smooth step utility (avoid depending on globals in hot paths)
  function _smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function _clearMask(x, z, cx, cz, innerR, outerR) {
    const d = Math.hypot(x - cx, z - cz);
    return _smoothstep(innerR, outerR, d);
  }

  // Sculpt a flat-topped stepped stratified mesa remnant (Kodiak Butte style)
  function _evalMesaDelta(x, z, cx, cz, radius, height, seedPhase) {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d > radius * 1.35) return 0;

    const ang = Math.atan2(dz, dx);
    // Natural wind-eroded polygonal mesa outline
    const rMod = 1.0
      + 0.13 * Math.sin(ang * 3.0 + seedPhase)
      + 0.08 * Math.cos(ang * 5.0 - seedPhase * 0.7)
      + 0.04 * Math.sin(ang * 7.0 + 1.1);
    const u = d / (radius * rMod);
    if (u >= 1.16) return 0;

    if (u < 0.46) {
      // Flat wind-scoured topset sandstone cap plateau
      const micro = 0.06 * Math.sin(x * 0.9 + z * 0.7) * Math.cos(x * 0.5 - z * 0.8);
      return height + micro;
    }
    if (u < 0.86) {
      // Steep stratified cliff wall with 3 distinct horizontal delta benches
      const k = 1.0 - (u - 0.46) / 0.40; // 1 at rim -> 0 at base of cliff
      const smooth = k * k * (3.0 - 2.0 * k);
      const strataStep = Math.sin(k * Math.PI * 6.0) * 0.055 * (1.0 - Math.abs(k * 2.0 - 1.0));
      return Math.max(0, (smooth * 0.86 + 0.14 + strataStep) * height);
    }
    // Gentle eroded talus / scree apron merging cleanly into the sand plain
    const t = 1.0 - (u - 0.86) / 0.30;
    return t * t * (3.0 - 2.0 * t) * height * 0.14;
  }

  // --- Procedural Canvas Textures (auto-disposed with group on planet exit) ---
  function _makeDustPuffTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const gr = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.48);
      gr.addColorStop(0.0, 'rgba(255, 232, 206, 0.95)');
      gr.addColorStop(0.4, 'rgba(235, 168, 118, 0.52)');
      gr.addColorStop(0.75, 'rgba(196, 114, 68, 0.16)');
      gr.addColorStop(1.0, 'rgba(180, 96, 54, 0.0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function _makeBubbleTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const gr = ctx.createRadialGradient(w * 0.44, h * 0.42, 2, w * 0.5, h * 0.5, w * 0.46);
      gr.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      gr.addColorStop(0.32, 'rgba(170, 245, 255, 0.85)');
      gr.addColorStop(0.72, 'rgba(72, 215, 255, 0.42)');
      gr.addColorStop(0.92, 'rgba(190, 252, 255, 0.58)');
      gr.addColorStop(1.0, 'rgba(80, 205, 255, 0.0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function _makeSolarPanelTex(makeCanvasTexFn) {
    return makeCanvasTexFn(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0d1c3d';
      ctx.fillRect(0, 0, w, h);
      // Subtle photovoltaic silicon sheen gradient
      const gr = ctx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(42, 112, 224, 0.34)');
      gr.addColorStop(0.5, 'rgba(18, 52, 128, 0.12)');
      gr.addColorStop(1, 'rgba(72, 162, 255, 0.30)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      // Crisp solar cell grid & silver busbars
      ctx.strokeStyle = 'rgba(185, 218, 255, 0.72)';
      ctx.lineWidth = 2;
      for (let x = 16; x < w; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, h - 4); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(130, 178, 240, 0.48)';
      ctx.lineWidth = 1.5;
      for (let y = 16; y < h; y += 24) {
        ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke();
      }
      // Gold Kapton perimeter frame
      ctx.strokeStyle = '#e8b642';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });
  }

  function _makeWindSockTex(makeCanvasTexFn) {
    return makeCanvasTexFn(128, 256, (ctx, w, h) => {
      const bands = 6;
      const bh = h / bands;
      for (let i = 0; i < bands; i++) {
        ctx.fillStyle = (i % 2 === 0) ? '#ff5a1f' : '#f4f1ea';
        ctx.fillRect(0, i * bh, w, bh + 1);
      }
      // Subtle fabric seam ribs
      ctx.fillStyle = 'rgba(35, 18, 12, 0.14)';
      for (let i = 1; i < bands; i++) {
        ctx.fillRect(0, i * bh - 2, w, 4);
      }
    });
  }

  function _makeMoxiePlateTex(makeCanvasTexFn) {
    return makeCanvasTexFn(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#1b202b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2bd41';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const moxKnown = !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered('mars', 'mars_moxie');
      const fitDraw = (txt, maxPx, y, col) => {
        let px = maxPx;
        ctx.font = `700 ${px}px system-ui, -apple-system, sans-serif`;
        while (ctx.measureText(txt).width > w - 48 && px > 18) {
          px -= 2;
          ctx.font = `700 ${px}px system-ui, -apple-system, sans-serif`;
        }
        ctx.fillStyle = col;
        ctx.fillText(txt, w * 0.5, y, w - 48);
      };
      fitDraw(moxKnown ? 'NASA · MOXIE' : 'NASA · ISRU UNIT', 52, 88, '#ffd566');
      fitDraw(moxKnown ? 'CO₂ → O₂  800°C SOXE' : 'THERMAL FIELD MODULE', 32, 174, '#62f5ff');
    });
  }

  function _makeAirfieldDecalTex(makeCanvasTexFn) {
    return makeCanvasTexFn(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.5;
      // Dust-scoured subtle pad circle
      const gr = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
      gr.addColorStop(0.0, 'rgba(138, 86, 56, 0.45)');
      gr.addColorStop(0.75, 'rgba(162, 102, 66, 0.28)');
      gr.addColorStop(1.0, 'rgba(162, 102, 66, 0.0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, 120, 0, Math.PI * 2); ctx.fill();
      // Dashed NASA airfield ring & H-crosshair
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(cx, cy, 94, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255, 232, 178, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy); ctx.lineTo(cx + 28, cy);
      ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 28);
      ctx.stroke();
    });
  }

  function _makeFiducialTex(makeCanvasTexFn) {
    return makeCanvasTexFn(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff6229';
      ctx.fillRect(0, 0, w * 0.5, h * 0.5);
      ctx.fillRect(w * 0.5, h * 0.5, w * 0.5, h * 0.5);
      ctx.strokeStyle = '#1d2433';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#18e09e';
      ctx.fill();
    });
  }

  // --- Synthesized Martian Science Audio Cues (via helpers.audio) ---
  function _playIngenuityAudio(audio) {
    if (!audio || typeof audio.tone !== 'function') return;
    // Coaxial rotor spool-up whir: rising harmonic pair + thin-air aerodynamic buzz
    audio.tone(72, { type: 'sawtooth', dur: 1.9, vol: 0.085, slide: 218, attack: 0.22, lp: 580 });
    audio.tone(144, { type: 'triangle', dur: 2.1, vol: 0.065, at: 0.12, slide: 436, attack: 0.25, lp: 1100 });
    audio.tone(216, { type: 'sine', dur: 1.6, vol: 0.045, at: 0.65, slide: 460, attack: 0.18, lp: 1500 });
    // Telemetry lock-on chirp
    audio.tone(880, { type: 'sine', dur: 0.16, vol: 0.09, at: 0.05, lp: 2800 });
    audio.tone(1174.66, { type: 'sine', dur: 0.22, vol: 0.09, at: 0.18, lp: 3200, echo: true });
    if (typeof audio.noise === 'function') {
      audio.noise({ dur: 1.8, vol: 0.075, freq: 520, type: 'bandpass', at: 0.25, q: 1.8 });
    }
  }

  function _playMoxieAudio(audio) {
    if (!audio || typeof audio.tone !== 'function') return;
    // Scroll compressor warm intake hum
    audio.tone(110, { type: 'triangle', dur: 1.4, vol: 0.09, slide: 148, attack: 0.15, lp: 650 });
    if (typeof audio.noise === 'function') {
      audio.noise({ dur: 1.1, vol: 0.06, freq: 780, type: 'bandpass', at: 0.05, q: 2.2 });
    }
    // Crystalline O2 electrolysis chime arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (let i = 0; i < notes.length; i++) {
      audio.tone(notes[i], {
        type: 'sine', dur: 0.55, vol: 0.085, at: 0.28 + i * 0.14, attack: 0.015, lp: 3400, echo: true
      });
    }
  }

  function _playThreeForksAudio(audio) {
    if (!audio || typeof audio.tone !== 'function') return;
    // 6-tube orbital sample verification pings
    const base = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    for (let i = 0; i < base.length; i++) {
      audio.tone(base[i], {
        type: 'sine', dur: 0.28, vol: 0.08, at: i * 0.34, attack: 0.01, lp: 3200, echo: true
      });
    }
  }

  // --- Register Mars Planetary Surface Module ---
  registerPlanetModule('mars', {
    // 1. Geological Sculpting: Wind-sculpted Martian megaripple dunes + flat-topped Kodiak Butte
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // A) Flat-topped stratified Kodiak Butte (Jezero ancient river-delta mesa remnant)
      delta += _evalMesaDelta(x, z, POS_KODIAK.x, POS_KODIAK.z, 5.4, 4.6, 0.7);
      // B) Secondary Jezero Delta Outlier Mesa on the western rim
      delta += _evalMesaDelta(x, z, POS_OUTLIER.x, POS_OUTLIER.z, 3.8, 3.1, 2.3);

      // C) Wind-sculpted Martian megaripple sand-dune ridges sweeping the mid-plain
      const rOrigin = Math.hypot(x, z);
      if (rOrigin < 105) {
        let mask = 1.0 - _smoothstep(74, 104, rOrigin);
        // Keep spawn, base, ship, SuperCam, 3 hero landmarks, mesas & interactable pads level!
        mask *= _clearMask(x, z, 0, 13, 14.5, 21.5);
        mask *= _clearMask(x, z, -12, 12, 7.5, 13.0);
        mask *= _clearMask(x, z, 11, 15, 7.5, 13.0);
        mask *= _clearMask(x, z, 7.2, 4.2, 5.5, 9.5);
        mask *= _clearMask(x, z, POS_INGENUITY.x, POS_INGENUITY.z, 5.5, 10.5);
        mask *= _clearMask(x, z, POS_MOXIE.x, POS_MOXIE.z, 5.0, 9.5);
        mask *= _clearMask(x, z, POS_THREE_FORKS.x, POS_THREE_FORKS.z, 5.0, 9.5);
        mask *= _clearMask(x, z, POS_WIND_MAST.x, POS_WIND_MAST.z, 3.8, 7.5);
        mask *= _clearMask(x, z, POS_KODIAK.x, POS_KODIAK.z, 6.2, 10.5);
        mask *= _clearMask(x, z, POS_OUTLIER.x, POS_OUTLIER.z, 4.6, 8.2);
        // Protect Olympus Mons, Valles Marineris & Jezero Crater footprints
        mask *= _clearMask(x, z, -6, -60, 41.0, 49.0);
        mask *= _clearMask(x, z, 33, -10, 13.0, 20.0);
        mask *= _clearMask(x, z, 47, -12, 16.0, 24.0);
        mask *= _clearMask(x, z, -32, -12, 14.0, 19.5);

        if (mask > 0.002) {
          const u = x * WIND_COS + z * WIND_SIN;
          const v = -x * WIND_SIN + z * WIND_COS;
          const warp = typeof fbm2 === 'function' ? fbm2(x * 0.036, z * 0.036, 2) * 1.15 : 0;
          const patch = typeof fbm2 === 'function'
            ? Math.max(0.35, Math.min(1.0, fbm2(x * 0.026 + 3.1, z * 0.026 - 1.7, 2) + 0.62))
            : 0.72;
          const phase = u * 0.42 + Math.sin(v * 0.088) * 1.4 + warp;
          // Asymmetric aeolian megaripple profile (gentle windward stoss + steeper leeward slip-face)
          const ripple = Math.sin(phase) + 0.25 * Math.sin(2.0 * phase - 0.38);
          const fine = 0.11 * Math.sin(u * 1.18 + Math.cos(v * 0.22) * 0.8);
          delta += (ripple * 0.38 + fine) * patch * mask;
        }
      }

      return delta;
    },

    // 2. Authentic Martian Butterscotch Day Sky + Delicate Steel-Blue Forward-Scatter Aura
    onEnterSky(surface, helpers) {
      if (surface.skyMat && surface.skyMat.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop && u.uTop.value) u.uTop.value.setHex(0x8e563a);       // Dusty burnt-butterscotch zenith
        if (u.uMid && u.uMid.value) u.uMid.value.setHex(0xcf8358);       // Warm Perseverance ochre mid-sky
        if (u.uHoriz && u.uHoriz.value) u.uHoriz.value.setHex(0xe8ad80); // Luminous iron-dust peach horizon
        if (u.uGlowCol && u.uGlowCol.value) u.uGlowCol.value.setHex(0xffd6ae);
        if (u.uHaze) u.uHaze.value = 4.6;
        // Subtle pale steel-blue Mie forward-scatter tint near the Martian Sun even by day
        if (u.uBlueSunset) u.uBlueSunset.value = 0.16;
      }
      if (surface.scene && surface.scene.fog && surface.scene.fog.color) {
        surface.scene.fog.color.setHex(0xdc986d);
      }
      if (surface._skyBase) {
        surface._skyBase.skyTop = 0x8e563a;
        surface._skyBase.skyMid = 0xcf8358;
        surface._skyBase.skyHoriz = 0xe8ad80;
        surface._skyBase.fogColor = 0xdc986d;
        surface._skyBase.haze = 4.6;
      }
    },

    // 3. Build Authentic Martian Geology, Craft & 3 Interactive Experiences
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(20210218) : helpers.rng; // Perseverance landing date seed!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.spec?.fogColor ?? 0xdc986d,
        near: surface.spec?.fogNear ?? 78,
        far: surface.spec?.fogFar ?? 340
      };

      // Shared sci-fi craft materials
      const goldFoilM = sciFiMat(0xf4be3c, { roughness: 0.20, metalness: 0.92, env: 1, rimColor: 0xffe896, rimStrength: 0.42 });
      const carbonM = sciFiMat(0x20242e, { roughness: 0.36, metalness: 0.58, env: 0.5, rimColor: 0x8ba2c4, rimStrength: 0.18 });
      const titaniumM = sciFiMat(0xdce5f2, { roughness: 0.16, metalness: 0.88, env: 1, rimColor: 0xffd7b0, rimStrength: 0.28 });
      const darkMetalM = sciFiMat(0x2a3142, { roughness: 0.42, metalness: 0.72, env: 0.6 });
      const brightTubeM = sciFiMat(0xf0f6ff, { roughness: 0.10, metalness: 0.96, env: 1, rimColor: 0xffe2a8, rimStrength: 0.52 });
      const orangePaintM = sciFiMat(0xe85a24, { roughness: 0.38, metalness: 0.22, rimColor: 0xffba80, rimStrength: 0.25 });

      const dustPuffTex = _makeDustPuffTex(helpers.makeCanvasTex);
      const bubbleTex = _makeBubbleTex(helpers.makeCanvasTex);

      // ======================================================================
      // A) KODIAK BUTTE & JEZERO DELTA OUTLIER — STRATIFIED SEDIMENTARY LEDGES
      // ======================================================================
      const strataBandCols = [
        sciFiMat(0x5c3629, { roughness: 0.86, metalness: 0.08, rimColor: 0xc27954, rimStrength: 0.12 }), // Dark basal mudstone
        sciFiMat(0xb65d38, { roughness: 0.82, metalness: 0.05, rimColor: 0xe8a472, rimStrength: 0.16 }), // Iron-oxide foreset sandstone
        sciFiMat(0xd49c70, { roughness: 0.78, metalness: 0.04, rimColor: 0xf7cfa4, rimStrength: 0.18 })  // Pale buff sulfate/silt caprock
      ];

      function dressMesa(cx, cz, rad, hTop, labelText) {
        const mg = new THREE.Group();
        const baseY = surface.getHeight(cx, cz);
        mg.position.set(cx, baseY, cz);

        // 3 exposed horizontal sedimentary caprock ledge bands protruding cleanly along the cliff tiers
        addPart(mg, S.butteLedge, strataBandCols[0], [0, -hTop * 0.58, 0], { scale: [rad * 0.74, hTop * 0.28, rad * 0.68], rot: [0, 0.4, 0] });
        addPart(mg, S.butteLedge, strataBandCols[1], [0.16, -hTop * 0.32, -0.10], { scale: [rad * 0.62, hTop * 0.24, rad * 0.56], rot: [0, 1.2, 0] });
        addPart(mg, S.butteLedge, strataBandCols[2], [-0.08, -hTop * 0.08, 0.06], { scale: [rad * 0.48, hTop * 0.14, rad * 0.44], rot: [0, 2.1, 0] });

        // Eroded sedimentary talus blocks & slab boulders ringing the cliff foot
        const nTalus = isTouch ? 8 : 14;
        for (let i = 0; i < nTalus; i++) {
          const a = (i / nTalus) * Math.PI * 2 + rng() * 0.35;
          const r = rad * (0.76 + rng() * 0.34);
          const tx = cx + Math.cos(a) * r;
          const tz = cz + Math.sin(a) * r;
          const ty = surface.getHeight(tx, tz) - baseY;
          const s = 0.42 + rng() * 0.68;
          const mat = strataBandCols[i % strataBandCols.length];
          addPart(mg, i % 3 === 0 ? S.ventifact : S.strataSlab, mat, [tx - cx, ty + s * 0.14, tz - cz], {
            scale: [s * (1.1 + rng() * 0.45), s * (0.48 + rng() * 0.38), s * (0.95 + rng() * 0.4)],
            rot: [(rng() - 0.5) * 0.25, a + rng(), (rng() - 0.5) * 0.25]
          });
        }

        if (labelText && typeof helpers.makeBadge === 'function') {
          const badge = helpers.makeBadge(labelText, 0xe89b58);
          badge.position.set(0, 2.4, 0);
          badge.scale.set(4.6, 0.86, 1);
          mg.add(badge);
        }
        group.add(mg);
      }

      dressMesa(POS_KODIAK.x, POS_KODIAK.z, 5.4, 4.6, 'Kodiak Butte · Delta Strata');
      dressMesa(POS_OUTLIER.x, POS_OUTLIER.z, 3.8, 3.1, null);

      // Helper for scattering scenery safely clear of ALL landmarks & Mars module sites
      function isRockClear(x, z, padR) {
        if (!helpers.isClear(x, z, padR)) return false;
        if (Math.hypot(x - POS_INGENUITY.x, z - POS_INGENUITY.z) < 6.8) return false;
        if (Math.hypot(x - POS_MOXIE.x, z - POS_MOXIE.z) < 6.2) return false;
        if (Math.hypot(x - POS_THREE_FORKS.x, z - POS_THREE_FORKS.z) < 6.2) return false;
        if (Math.hypot(x - POS_WIND_MAST.x, z - POS_WIND_MAST.z) < 5.0) return false;
        if (Math.hypot(x - POS_KODIAK.x, z - POS_KODIAK.z) < 7.0) return false;
        if (Math.hypot(x - POS_OUTLIER.x, z - POS_OUTLIER.z) < 5.4) return false;
        if (Math.hypot(x + 6, z + 60) < 42) return false;   // Olympus Mons
        if (Math.hypot(x - 33, z + 10) < 15) return false;  // Valles Overlook
        if (Math.hypot(x - 47, z + 12) < 17) return false;  // Valles Chasm
        if (Math.hypot(x + 32, z + 12) < 14) return false;  // Jezero Rover
        return true;
      }

      // ======================================================================
      // B) STRATIFIED SEDIMENTARY OUTCROPS, DARK BASALT VENTIFACTS & HEMATITE
      // ======================================================================
      // 1) Flat-topped layered ochre/rust/sienna sedimentary rock ledges
      const nOutcrops = isTouch ? 24 : 38;
      const outcropMat = rockInstancedMat(0xc47348, { fog: fogCfg });
      const outcropInst = new THREE.InstancedMesh(S.strataSlab, outcropMat, nOutcrops);
      for (let i = 0; i < nOutcrops; i++) {
        let placed = false;
        for (let tries = 0; tries < 10; tries++) {
          const a = rng() * Math.PI * 2;
          const r = 18 + rng() * 68;
          const x = Math.cos(a) * r;
          const z = Math.sin(a) * r - 4;
          if (!isRockClear(x, z, 6.0)) continue;
          const y = surface.getHeight(x, z);
          const sc = 0.72 + Math.pow(rng(), 1.5) * 1.45;
          _v1.set(x, y - 0.08, z);
          _e.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.05 + rng() * 0.55), sc * (0.42 + rng() * 0.45), sc * (0.85 + rng() * 0.5));
          _m4.compose(_v1, _q, _v2);
          outcropInst.setMatrixAt(i, _m4);
          const band = i % 3;
          const sh = 0.86 + rng() * 0.24;
          if (band === 0) _col.setRGB(sh * 1.12, sh * 0.90, sh * 0.76);      // Warm ochre-tan
          else if (band === 1) _col.setRGB(sh * 1.04, sh * 0.78, sh * 0.64); // Burnt sienna rust
          else _col.setRGB(sh * 1.16, sh * 0.98, sh * 0.86);                 // Pale buff siltstone
          outcropInst.setColorAt(i, _col);
          placed = true;
          break;
        }
        if (!placed) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
          _m4.compose(_v1, _q, _v2);
          outcropInst.setMatrixAt(i, _m4);
          outcropInst.setColorAt(i, _col.setScalar(1));
        }
      }
      outcropInst.instanceMatrix.needsUpdate = true;
      outcropInst.instanceColor.needsUpdate = true;
      outcropInst.computeBoundingSphere();
      group.add(outcropInst);

      // 2) Dark wind-carved basalt ventifacts (Máaz/Séítah dark volcanic floor contrast!)
      const nVent = isTouch ? 36 : 60;
      const ventMat = rockInstancedMat(0x474a54, { fog: fogCfg });
      const ventInst = new THREE.InstancedMesh(S.ventifact, ventMat, nVent);
      for (let i = 0; i < nVent; i++) {
        let placed = false;
        for (let tries = 0; tries < 10; tries++) {
          const x = (rng() - 0.5) * 128;
          const z = (rng() - 0.5) * 120 - 4;
          if (!isRockClear(x, z, 5.2)) continue;
          const y = surface.getHeight(x, z);
          const sc = 0.26 + Math.pow(rng(), 1.9) * 0.72;
          _v1.set(x, y - 0.04, z);
          _e.set((rng() - 0.5) * 0.22, WIND_AZ + (rng() - 0.5) * 0.45, (rng() - 0.5) * 0.20);
          _q.setFromEuler(_e);
          _v2.set(sc * (0.85 + rng() * 0.45), sc * (0.58 + rng() * 0.42), sc * (1.25 + rng() * 0.65));
          _m4.compose(_v1, _q, _v2);
          ventInst.setMatrixAt(i, _m4);
          const sh = 0.72 + rng() * 0.42;
          _col.setRGB(sh * 0.94, sh * 0.96, sh * 1.06); // Subtle cool dark blue-gray basalt sheen
          ventInst.setColorAt(i, _col);
          placed = true;
          break;
        }
        if (!placed) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
          _m4.compose(_v1, _q, _v2);
          ventInst.setMatrixAt(i, _m4);
          ventInst.setColorAt(i, _col.setScalar(1));
        }
      }
      ventInst.instanceMatrix.needsUpdate = true;
      ventInst.instanceColor.needsUpdate = true;
      ventInst.computeBoundingSphere();
      group.add(ventInst);

      // 3) Hematite "Blueberry" Concretion Field (clustered metallic iron-oxide spherules)
      const nHemaClusters = isTouch ? 9 : 15;
      const perCluster = 8;
      const nHema = nHemaClusters * perCluster;
      const hemaMat = rockInstancedMat(0x524c5c, { fog: fogCfg });
      const hemaInst = new THREE.InstancedMesh(GEO.sphereLo, hemaMat, nHema);
      let hIdx = 0;
      for (let cl = 0; cl < nHemaClusters; cl++) {
        let cx = 0, cz = 0, ok = false;
        for (let tries = 0; tries < 10; tries++) {
          const a = rng() * Math.PI * 2;
          const r = 16 + rng() * 34;
          const tx = Math.cos(a) * r;
          const tz = Math.sin(a) * r + 2;
          if (isRockClear(tx, tz, 4.5)) { cx = tx; cz = tz; ok = true; break; }
        }
        for (let j = 0; j < perCluster; j++, hIdx++) {
          if (!ok) {
            _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
            _m4.compose(_v1, _q, _v2);
            hemaInst.setMatrixAt(hIdx, _m4);
            hemaInst.setColorAt(hIdx, _col.setScalar(1));
            continue;
          }
          const a2 = rng() * Math.PI * 2;
          const r2 = 0.22 + rng() * 1.95;
          const hx = cx + Math.cos(a2) * r2;
          const hz = cz + Math.sin(a2) * r2;
          const hy = surface.getHeight(hx, hz);
          const sc = 0.075 + rng() * 0.085;
          _v1.set(hx, hy + sc * 0.48, hz);
          _q.identity();
          _v2.set(sc * (0.95 + rng() * 0.14), sc * (0.88 + rng() * 0.14), sc * (0.95 + rng() * 0.14));
          _m4.compose(_v1, _q, _v2);
          hemaInst.setMatrixAt(hIdx, _m4);
          const sh = 0.78 + rng() * 0.36;
          _col.setRGB(sh * 0.92, sh * 0.90, sh * 1.08); // Metallic slate-blueberry hematite
          hemaInst.setColorAt(hIdx, _col);
        }
      }
      hemaInst.instanceMatrix.needsUpdate = true;
      hemaInst.instanceColor.needsUpdate = true;
      hemaInst.computeBoundingSphere();
      group.add(hemaInst);

      // ======================================================================
      // C) WIND-BLOWN LOW-SKIMMING RED DUST STREAMERS (Points)
      // ======================================================================
      const nDust = isTouch ? 150 : 250;
      const dustPos = new Float32Array(nDust * 3);
      const dustCol = new Float32Array(nDust * 3);
      const dustSeed = new Float32Array(nDust * 4); // [altOff, speed, phase, ribbonOffset]
      for (let i = 0; i < nDust; i++) {
        // Group motes into coherent wind-skimming ribbons
        const ribbon = Math.floor(i / 10);
        const rx = ((ribbon * 19.3) % 86) - 43 + (rng() - 0.5) * 4.5;
        const rz = ((ribbon * 29.7) % 82) - 40 + (rng() - 0.5) * 4.5;
        const alt = 0.16 + Math.pow(rng(), 1.6) * 1.45;
        const gy = surface.getHeight(rx, rz);
        dustPos[i * 3] = rx;
        dustPos[i * 3 + 1] = gy + alt;
        dustPos[i * 3 + 2] = rz;
        // Warm butterscotch-ochre to rust-salmon dust hues
        const tint = rng();
        dustCol[i * 3] = 0.88 + tint * 0.12;
        dustCol[i * 3 + 1] = 0.54 + tint * 0.22;
        dustCol[i * 3 + 2] = 0.34 + tint * 0.16;
        dustSeed[i * 4] = alt;
        dustSeed[i * 4 + 1] = 3.2 + rng() * 3.4;
        dustSeed[i * 4 + 2] = rng() * Math.PI * 2;
        dustSeed[i * 4 + 3] = (rng() - 0.5) * 0.65;
      }
      const dustGeo = new THREE.BufferGeometry();
      const dustPosAttr = new THREE.Float32BufferAttribute(dustPos, 3);
      dustGeo.setAttribute('position', dustPosAttr);
      dustGeo.setAttribute('color', new THREE.Float32BufferAttribute(dustCol, 3));
      const dustMat = new THREE.PointsMaterial({
        size: isTouch ? 0.62 : 0.56,
        map: dustPuffTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        depthWrite: false
      });
      const dustStreamers = new THREE.Points(dustGeo, dustMat);
      dustStreamers.frustumCulled = false;
      group.add(dustStreamers);

      // ======================================================================
      // D) VALLES MARINERIS RIM WIND-SOCK & ATMOSPHERIC SENSOR MAST (20, -10)
      // ======================================================================
      const mastRoot = new THREE.Group();
      helpers.placeOnGround(mastRoot, POS_WIND_MAST.x, POS_WIND_MAST.z, 0);
      group.add(mastRoot);

      // Tripod base & basalt ballast footpads
      addPart(mastRoot, GEO.cyl, darkMetalM, [0, 0.14, 0], { scale: [0.46, 0.22, 0.46] });
      for (let li = 0; li < 3; li++) {
        const a = (li / 3) * Math.PI * 2 + 0.4;
        const sx = Math.cos(a) * 0.68, sz = Math.sin(a) * 0.68;
        addPart(mastRoot, GEO.cyl, titaniumM, [sx * 0.52, 0.46, sz * 0.52], {
          scale: [0.036, 1.05, 0.036],
          rot: [Math.sin(a) * 0.58, 0, -Math.cos(a) * 0.58]
        });
        addPart(mastRoot, GEO.cyl, darkMetalM, [sx, 0.06, sz], { scale: [0.16, 0.10, 0.16] });
      }
      // Vertical brushed-titanium sensor mast
      addPart(mastRoot, GEO.cyl, titaniumM, [0, 1.95, 0], { scale: [0.065, 3.7, 0.065] });
      // Gold Kapton MEDA avionics housing + angled mini solar panel (grouped for coplanar alignment)
      addPart(mastRoot, GEO.box, goldFoilM, [0, 1.38, 0.14], { scale: [0.42, 0.46, 0.32] });
      const mastSolarMat = new THREE.MeshBasicMaterial({ map: _makeSolarPanelTex(helpers.makeCanvasTex) });
      const mastSolarGrp = new THREE.Group();
      mastSolarGrp.position.set(-0.34, 1.92, -0.06);
      mastSolarGrp.rotation.set(0.42, 0.3, -0.35);
      addPart(mastSolarGrp, GEO.box, darkMetalM, [0, 0, 0], { scale: [0.68, 0.05, 0.42] });
      const mastSolarFace = new THREE.Mesh(S.unitPlane, mastSolarMat);
      mastSolarFace.position.set(0, 0.028, 0);
      mastSolarFace.rotation.x = -Math.PI * 0.5;
      mastSolarFace.scale.set(0.62, 0.38, 1);
      mastSolarGrp.add(mastSolarFace);
      mastRoot.add(mastSolarGrp);
      // Twin MEDA temperature/wind boom needles
      addPart(mastRoot, GEO.cyl, titaniumM, [0.36, 2.38, 0], { scale: [0.02, 0.65, 0.02], rot: [0, 0, Math.PI * 0.5] });
      addPart(mastRoot, GEO.sphereLo, orangePaintM, [0.70, 2.38, 0], { scale: 0.055 });
      // Blinking cyan/amber rim aviation beacon on top
      const mastLedMat = new THREE.MeshBasicMaterial({ color: 0xff9b38, transparent: true, opacity: 0.92 });
      addPart(mastRoot, GEO.sphereLo, mastLedMat, [0, 3.86, 0], { scale: 0.095 });

      // Animated Spinning 3-Cup Anemometer (upper side-arm)
      addPart(mastRoot, GEO.cyl, titaniumM, [0.38, 3.12, 0], { scale: [0.028, 0.72, 0.028], rot: [0, 0, Math.PI * 0.5] });
      const anemoHub = new THREE.Group();
      anemoHub.position.set(0.74, 3.22, 0);
      addPart(anemoHub, GEO.cyl, darkMetalM, [0, -0.06, 0], { scale: [0.045, 0.16, 0.045] });
      for (let ci = 0; ci < 3; ci++) {
        const ca = (ci / 3) * Math.PI * 2;
        const arm = new THREE.Group();
        arm.rotation.y = ca;
        addPart(arm, GEO.cyl, titaniumM, [0.19, 0.02, 0], { scale: [0.015, 0.38, 0.015], rot: [0, 0, Math.PI * 0.5] });
        const cup = new THREE.Mesh(S.cupHemi, orangePaintM);
        cup.position.set(0.39, 0.02, 0);
        cup.rotation.x = Math.PI * 0.5;
        arm.add(cup);
        anemoHub.add(arm);
      }
      mastRoot.add(anemoHub);

      // Animated Pivoting Wind Vane & Fluttering Orange-White Striped Wind-Sock
      const vanePivot = new THREE.Group();
      vanePivot.position.set(0, 3.45, 0);
      addPart(vanePivot, GEO.cyl, darkMetalM, [0, 0, 0], { scale: [0.08, 0.14, 0.08] });
      // Counterweight arrow fin pointing into wind
      addPart(vanePivot, GEO.cyl, titaniumM, [-0.36, 0.14, 0], { scale: [0.018, 0.85, 0.018], rot: [0, 0, Math.PI * 0.5] });
      addPart(vanePivot, GEO.cone, orangePaintM, [-0.80, 0.14, 0], { scale: [0.075, 0.22, 0.075], rot: [0, 0, Math.PI * 0.5] });
      // Metal hoop ring + fluttering wind-sock tube trailing downwind (+x local)
      addPart(vanePivot, GEO.torusThin, titaniumM, [0.22, -0.04, 0], { scale: 0.28, rot: [0, Math.PI * 0.5, 0] });
      const sockPivot = new THREE.Group();
      sockPivot.position.set(0.24, -0.04, 0);
      const sockMat = new THREE.MeshBasicMaterial({
        map: _makeWindSockTex(helpers.makeCanvasTex),
        side: THREE.DoubleSide
      });
      const sockMesh = new THREE.Mesh(S.sockCone, sockMat);
      sockMesh.rotation.z = -Math.PI * 0.5;
      sockMesh.position.x = 0.69;
      sockPivot.add(sockMesh);
      vanePivot.add(sockPivot);
      mastRoot.add(vanePivot);

      // Subtle rim station badge
      if (typeof helpers.makeBadge === 'function') {
        const mastBadge = helpers.makeBadge('Valles Rim Wind Station', 0xff9b44);
        mastBadge.position.set(0, 4.75, 0);
        mastBadge.scale.set(4.5, 0.84, 1);
        mastRoot.add(mastBadge);
      }

      // ======================================================================
      // E) INTERACTABLE 1: INGENUITY MARS HELICOPTER ("Wright Brothers Field")
      // ======================================================================
      const ingItem = helpers.addInteractable({
        id: 'mars_ingenuity',
        label: 'Launch Ingenuity Helicopter',
        badge: 'Wright Brothers Field · Ingenuity',
        x: POS_INGENUITY.x,
        z: POS_INGENUITY.z,
        badgeY: 3.4,
        ringRadius: 2.3,
        radius: 8.0,
        autoRadius: 3.2,
        cooldown: 16.0,
        color: 0xffcf48,
        onTrigger: ({ state, helpers: h, firstTime }) => {
          if (state.ing.flightT > 0 && state.ing.flightT < state.ing.flightDur) return;
          state.ing.flightT = 0.001;
          state.ing.lastPingStep = -1;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🚁 <b>Flight 72 Telemetry</b>: Thin 0.6% CO₂ air requires 2,537 RPM blades!${bonus}`, 5.4);
          _playIngenuityAudio(h.audio);
        }
      });

      // Dust-scoured Wright Brothers Field ground decal & corner calibration markers
      const airfieldDecalMat = new THREE.MeshBasicMaterial({
        map: _makeAirfieldDecalTex(helpers.makeCanvasTex),
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const airfieldDecal = new THREE.Mesh(S.flatDisc, airfieldDecalMat);
      airfieldDecal.rotation.x = -Math.PI * 0.5;
      airfieldDecal.position.y = 0.05;
      airfieldDecal.scale.setScalar(2.85);
      ingItem.root.add(airfieldDecal);

      for (let mi = 0; mi < 4; mi++) {
        const ma = (mi / 4) * Math.PI * 2 + Math.PI * 0.25;
        addPart(ingItem.root, GEO.cyl, titaniumM, [Math.cos(ma) * 2.55, 0.18, Math.sin(ma) * 2.55], { scale: [0.035, 0.34, 0.035] });
        addPart(ingItem.root, GEO.sphereLo, orangePaintM, [Math.cos(ma) * 2.55, 0.36, Math.sin(ma) * 2.55], { scale: 0.055 });
      }

      // Soft ground contact shadow that follows Ingenuity's horizontal position
      const ingShadowMat = new THREE.MeshBasicMaterial({
        color: 0x26120a,
        transparent: true,
        opacity: 0.48,
        depthWrite: false
      });
      const ingShadow = new THREE.Mesh(S.flatDisc, ingShadowMat);
      ingShadow.rotation.x = -Math.PI * 0.5;
      ingShadow.position.set(POS_INGENUITY.x, ingItem.y + 0.06, POS_INGENUITY.z);
      ingShadow.scale.setScalar(1.05);
      group.add(ingShadow);

      // Lovingly Detailed 3D Ingenuity Helicopter (hero scale 1.55x so every detail gleams!)
      const heliGroup = new THREE.Group();
      const heliBaseY = ingItem.y;
      heliGroup.position.set(POS_INGENUITY.x, heliBaseY, POS_INGENUITY.z);
      group.add(heliGroup);

      const heliBody = new THREE.Group();
      heliBody.scale.setScalar(1.55);
      heliGroup.add(heliBody);

      // 1) Gold-foil avionics cube fuselage (MLI thermal blanket)
      addPart(heliBody, GEO.box, goldFoilM, [0, 0.56, 0], { scale: [0.30, 0.28, 0.30] });
      // Side dark thermal louver trim & belly navigation camera / altimeter sensor pod
      addPart(heliBody, GEO.box, carbonM, [0, 0.56, 0.155], { scale: [0.16, 0.12, 0.02] });
      addPart(heliBody, GEO.box, carbonM, [0, 0.56, -0.155], { scale: [0.16, 0.12, 0.02] });
      addPart(heliBody, GEO.cyl, darkMetalM, [0, 0.40, 0.05], { scale: [0.05, 0.06, 0.05] });
      const navLensMat = new THREE.MeshBasicMaterial({ color: 0x3ef5ff });
      addPart(heliBody, GEO.sphereLo, navLensMat, [0, 0.37, 0.05], { scale: 0.032 });

      // 2) 4 spindly angled carbon-fiber landing legs + delicate cross-bracing & footpads
      for (let li = 0; li < 4; li++) {
        const la = (li / 4) * Math.PI * 2 + Math.PI * 0.25;
        const legPivot = new THREE.Group();
        legPivot.rotation.y = la;
        // Main splayed carbon-fiber strut
        addPart(legPivot, GEO.cyl, carbonM, [0.24, 0.26, 0], { scale: [0.016, 0.62, 0.016], rot: [0, 0, 0.56] });
        // Upper cross-brace stabilizer rod
        addPart(legPivot, GEO.cyl, carbonM, [0.16, 0.44, 0], { scale: [0.011, 0.28, 0.011], rot: [0, 0, -0.45] });
        // Cushioned titanium footpad resting neatly on y = 0
        addPart(legPivot, GEO.cyl, titaniumM, [0.40, 0.02, 0], { scale: [0.05, 0.035, 0.05] });
        heliBody.add(legPivot);
      }

      // 3) Central coaxial titanium rotor mast + upper & lower swashplate actuator hubs
      addPart(heliBody, GEO.cyl, titaniumM, [0, 0.94, 0], { scale: [0.026, 0.56, 0.026] });
      addPart(heliBody, GEO.cyl, darkMetalM, [0, 0.84, 0], { scale: [0.068, 0.05, 0.068] });
      addPart(heliBody, GEO.cyl, darkMetalM, [0, 1.00, 0], { scale: [0.062, 0.05, 0.062] });

      // 4) Twin counter-rotating 1.2 m carbon-fiber rotor assemblies + motion-blur spin discs
      function buildRotorPair(yHeight, pitchSign) {
        const rGrp = new THREE.Group();
        rGrp.position.y = yHeight;
        addPart(rGrp, GEO.cyl, titaniumM, [0, 0, 0], { scale: [0.048, 0.04, 0.048] });
        for (const side of [-1, 1]) {
          // Root cuff
          addPart(rGrp, GEO.cyl, darkMetalM, [side * 0.11, 0, 0], {
            scale: [0.018, 0.14, 0.018], rot: [0, 0, Math.PI * 0.5]
          });
          // Aerodynamic tapered carbon-fiber blade (total span ~1.22 m in local unit scale!)
          addPart(rGrp, GEO.box, carbonM, [side * 0.38, 0, 0], {
            scale: [0.46, 0.011, 0.072], rot: [pitchSign * side * 0.18, 0, 0]
          });
          // High-visibility white/silver tip stripe so spin reads crisply
          addPart(rGrp, GEO.box, titaniumM, [side * 0.59, 0, 0], {
            scale: [0.06, 0.012, 0.058], rot: [pitchSign * side * 0.18, 0, 0]
          });
        }
        heliBody.add(rGrp);
        return rGrp;
      }
      const lowerRotor = buildRotorPair(0.86, 1);
      const upperRotor = buildRotorPair(1.02, -1);
      upperRotor.rotation.y = Math.PI * 0.5;

      // Translucent motion-blur rotor discs (fade in smoothly as RPM climbs toward 2,537 RPM!)
      const blurDiscMat = new THREE.MeshBasicMaterial({
        color: 0xd8d2c8,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const blurDiscLo = new THREE.Mesh(S.flatDisc, blurDiscMat);
      blurDiscLo.rotation.x = -Math.PI * 0.5;
      blurDiscLo.position.y = 0.86;
      blurDiscLo.scale.setScalar(0.62);
      heliBody.add(blurDiscLo);
      const blurDiscHi = new THREE.Mesh(S.flatDisc, blurDiscMat);
      blurDiscHi.rotation.x = -Math.PI * 0.5;
      blurDiscHi.position.y = 1.02;
      blurDiscHi.scale.setScalar(0.62);
      heliBody.add(blurDiscHi);

      // 5) Solar panel crown above the coaxial rotor mast + tiny UHF antenna
      const heliSolarTex = _makeSolarPanelTex(helpers.makeCanvasTex);
      const heliSolarMat = new THREE.MeshBasicMaterial({ map: heliSolarTex });
      addPart(heliBody, GEO.box, goldFoilM, [0, 1.22, 0], { scale: [0.44, 0.028, 0.24] });
      const heliSolarTop = new THREE.Mesh(S.unitPlane, heliSolarMat);
      heliSolarTop.rotation.x = -Math.PI * 0.5;
      heliSolarTop.position.set(0, 1.238, 0);
      heliSolarTop.scale.set(0.41, 0.21, 1);
      heliBody.add(heliSolarTop);
      // UHF monopole whip antenna rising from solar crown
      addPart(heliBody, GEO.cyl, titaniumM, [0.16, 1.32, 0], { scale: [0.008, 0.18, 0.008] });
      const heliBeaconMat = new THREE.MeshBasicMaterial({ color: 0x52ff9b, transparent: true, opacity: 0.9 });
      addPart(heliBody, GEO.sphereLo, heliBeaconMat, [0.16, 1.42, 0], { scale: 0.022 });

      // 6) Downward green terrain-scan laser cone + ground target ring (active during scouting loop!)
      const scanConeMat = new THREE.MeshBasicMaterial({
        color: 0x38ff8c,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const scanConeMesh = new THREE.Mesh(S.scanCone, scanConeMat);
      scanConeMesh.visible = false;
      group.add(scanConeMesh);

      const scanGroundRingMat = new THREE.MeshBasicMaterial({
        color: 0x52ff9b,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const scanGroundRing = new THREE.Mesh(S.flatRing, scanGroundRingMat);
      scanGroundRing.rotation.x = -Math.PI * 0.5;
      scanGroundRing.visible = false;
      group.add(scanGroundRing);

      // 7) Rotorwash golden-rust dust ring (Points kicked up on takeoff & touchdown!)
      const nWash = 44;
      const washPos = new Float32Array(nWash * 3);
      const washAng = new Float32Array(nWash);
      const washRadOff = new Float32Array(nWash);
      for (let i = 0; i < nWash; i++) {
        washAng[i] = (i / nWash) * Math.PI * 2 + rng() * 0.25;
        washRadOff[i] = rng();
        washPos[i * 3] = 0; washPos[i * 3 + 1] = -20; washPos[i * 3 + 2] = 0;
      }
      const washGeo = new THREE.BufferGeometry();
      const washPosAttr = new THREE.Float32BufferAttribute(washPos, 3);
      washGeo.setAttribute('position', washPosAttr);
      const washMat = new THREE.PointsMaterial({
        color: 0xeaa164,
        size: 0.95,
        map: dustPuffTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const washPts = new THREE.Points(washGeo, washMat);
      washPts.visible = false;
      washPts.frustumCulled = false;
      ingItem.root.add(washPts);

      // ======================================================================
      // F) INTERACTABLE 2: MOXIE OXYGEN-FROM-CO2 GENERATOR (x: 16, z: 2)
      // ======================================================================
      const moxieItem = helpers.addInteractable({
        id: 'mars_moxie',
        label: 'Activate MOXIE O₂ Generator',
        badge: 'MOXIE · CO₂ → O₂ Generator',
        x: POS_MOXIE.x,
        z: POS_MOXIE.z,
        badgeY: 3.5,
        ringRadius: 2.15,
        radius: 7.8,
        autoRadius: 3.1,
        cooldown: 9.0,
        color: 0x52f2ff,
        onTrigger: ({ state, helpers: h, firstTime }) => {
          state.moxie.activeT = 7.6;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🫧 <b>MOXIE O₂ Synthesis</b>: MOXIE split Martian CO₂ into 122 g of pure breathable O₂ — paving the way for human explorers!${bonus}`, 5.4);
          _playMoxieAudio(h.audio);
        }
      });

      const mg = moxieItem.root;
      // ISRU heavy test skid & 4 leveling footpads
      addPart(mg, GEO.box, darkMetalM, [0, 0.16, 0], { scale: [2.1, 0.24, 1.65] });
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-0.72, 0.72]) {
          addPart(mg, GEO.cyl, titaniumM, [sx, 0.06, sz], { scale: [0.16, 0.12, 0.16] });
        }
      }
      // Gold-plated NASA MOXIE thermal housing
      addPart(mg, GEO.box, goldFoilM, [0, 0.88, 0], { scale: [1.56, 1.18, 1.24] });
      // Crisp custom NASA MOXIE front instrument nameplate (dynamically updates on discovery / Reveal All!)
      const moxiePlateMat = new THREE.MeshBasicMaterial({ map: _makeMoxiePlateTex(helpers.makeCanvasTex) });
      const moxiePlate = new THREE.Mesh(S.unitPlane, moxiePlateMat);
      moxiePlate.position.set(0, 1.18, 0.635);
      moxiePlate.scale.set(1.18, 0.44, 1);
      mg.add(moxiePlate);
      surface._propPlates = surface._propPlates || [];
      surface._propPlates.push({
        bodyId: 'mars',
        expId: 'mars_moxie',
        shownKnown: !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered('mars', 'mars_moxie'),
        redraw: (known) => {
          const oldMap = moxiePlateMat.map;
          moxiePlateMat.map = _makeMoxiePlateTex(helpers.makeCanvasTex);
          moxiePlateMat.needsUpdate = true;
          if (oldMap && oldMap !== moxiePlateMat.map && typeof oldMap.dispose === 'function') oldMap.dispose();
        }
      });

      // Slatted Martian CO2 intake louver hood (-x side) + animated scroll compressor impeller
      addPart(mg, GEO.box, darkMetalM, [-0.92, 0.86, 0], { scale: [0.34, 0.72, 0.78] });
      for (let lv = -2; lv <= 2; lv++) {
        addPart(mg, GEO.box, titaniumM, [-1.10, 0.86 + lv * 0.12, 0], { scale: [0.05, 0.035, 0.68], rot: [0, 0, 0.32] });
      }
      const intakeRotor = new THREE.Group();
      intakeRotor.position.set(-1.12, 0.86, 0);
      const intakeRingMat = new THREE.MeshBasicMaterial({
        color: 0xffa654, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
      });
      addPart(intakeRotor, GEO.torusThin, intakeRingMat, [0, 0, 0], { scale: 0.28, rot: [0, Math.PI * 0.5, 0] });
      mg.add(intakeRotor);

      // Recessed Glowing Blue-Emerald Solid-Oxide Electrolyzer (SOXE) Coils (front window + side)
      addPart(mg, GEO.box, carbonM, [0, 0.62, 0.61], { scale: [1.14, 0.46, 0.08] });
      const soxeCoilMat = sciFiMat(0x1ee8c4, {
        roughness: 0.14, metalness: 0.35,
        emissive: 0x1ee8c4, emissiveIntensity: 0.85,
        rimColor: 0x8efcff, rimStrength: 0.65,
        unique: true
      });
      const soxePlates = [];
      for (let pi = 0; pi < 5; pi++) {
        const px = -0.44 + pi * 0.22;
        const pMesh = addPart(mg, GEO.cyl, soxeCoilMat, [px, 0.62, 0.65], { scale: [0.068, 0.34, 0.068] });
        soxePlates.push(pMesh);
      }
      // Twin coiled emerald-cyan electrolyzer heat-exchanger rings on top deck
      addPart(mg, GEO.torus, soxeCoilMat, [-0.36, 1.54, 0], { scale: 0.22, rot: [Math.PI * 0.5, 0, 0] });
      addPart(mg, GEO.torus, soxeCoilMat, [0.36, 1.54, 0], { scale: 0.22, rot: [Math.PI * 0.5, 0, 0] });

      // Twin pressurized brushed-titanium O2 accumulator spheres (+x side)
      addPart(mg, GEO.sphere, titaniumM, [0.98, 0.68, -0.28], { scale: 0.26 });
      addPart(mg, GEO.sphere, titaniumM, [0.98, 0.68, 0.28], { scale: 0.26 });
      addPart(mg, GEO.cyl, goldFoilM, [0.84, 0.92, 0], { scale: [0.055, 0.62, 0.055], rot: [Math.PI * 0.5, 0, 0] });

      // Pure O2 vertical cryo-vent stack & glowing sky-blue indicator collar
      addPart(mg, GEO.cyl, titaniumM, [0, 1.78, 0], { scale: [0.16, 0.66, 0.16] });
      addPart(mg, GEO.cyl, darkMetalM, [0, 2.12, 0], { scale: [0.21, 0.08, 0.21] });
      const ventGlowMat = new THREE.MeshBasicMaterial({
        color: 0x7ef8ff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
      });
      addPart(mg, GEO.torus, ventGlowMat, [0, 2.04, 0], { scale: 0.20, rot: [Math.PI * 0.5, 0, 0] });

      // Swirling Orange Martian CO2 Intake Mist (Points spiraling into -x intake louver)
      const nCo2 = 42;
      const co2Pos = new Float32Array(nCo2 * 3);
      const co2Seed = new Float32Array(nCo2 * 3); // [phase, radius, heightOff]
      for (let i = 0; i < nCo2; i++) {
        co2Seed[i * 3] = rng();
        co2Seed[i * 3 + 1] = 0.8 + rng() * 1.8;
        co2Seed[i * 3 + 2] = (rng() - 0.5) * 0.95;
        co2Pos[i * 3] = -2.2; co2Pos[i * 3 + 1] = 0.86; co2Pos[i * 3 + 2] = 0;
      }
      const co2Geo = new THREE.BufferGeometry();
      const co2PosAttr = new THREE.Float32BufferAttribute(co2Pos, 3);
      co2Geo.setAttribute('position', co2PosAttr);
      const co2Mat = new THREE.PointsMaterial({
        color: 0xff8d47,
        size: 0.54,
        map: dustPuffTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const co2Pts = new THREE.Points(co2Geo, co2Mat);
      co2Pts.visible = false;
      mg.add(co2Pts);

      // Glowing Blue-White Pure O2 Bubbles venting upward from top stack!
      const nO2 = 46;
      const o2Pos = new Float32Array(nO2 * 3);
      const o2Seed = new Float32Array(nO2 * 3); // [phase, driftAng, driftRad]
      for (let i = 0; i < nO2; i++) {
        o2Seed[i * 3] = rng();
        o2Seed[i * 3 + 1] = rng() * Math.PI * 2;
        o2Seed[i * 3 + 2] = 0.14 + rng() * 0.58;
        o2Pos[i * 3] = 0; o2Pos[i * 3 + 1] = 2.15; o2Pos[i * 3 + 2] = 0;
      }
      const o2Geo = new THREE.BufferGeometry();
      const o2PosAttr = new THREE.Float32BufferAttribute(o2Pos, 3);
      o2Geo.setAttribute('position', o2PosAttr);
      const o2Mat = new THREE.PointsMaterial({
        color: 0xaef8ff,
        size: 0.44,
        map: bubbleTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const o2Pts = new THREE.Points(o2Geo, o2Mat);
      o2Pts.visible = false;
      mg.add(o2Pts);

      // ======================================================================
      // G) INTERACTABLE 3: THREE FORKS TITANIUM SAMPLE-TUBE CACHE DEPOT
      // ======================================================================
      const forksItem = helpers.addInteractable({
        id: 'mars_three_forks',
        label: 'Scan Three Forks Sample Cache',
        badge: 'Three Forks · Sample Depot',
        x: POS_THREE_FORKS.x,
        z: POS_THREE_FORKS.z,
        badgeY: 3.1,
        ringRadius: 2.35,
        radius: 8.0,
        autoRadius: 3.2,
        cooldown: 8.5,
        color: 0x52ff9b,
        onTrigger: ({ state, helpers: h, firstTime }) => {
          state.forks.scanT = 4.4;
          if (firstTime) h.awardCrystals(5);
          const bonus = firstTime ? ' <b>+5 ◆</b>' : '';
          h.showBanner(`🧪 <b>Three Forks Sample Depot</b>: 6 sealed titanium Jezero mudstone & basalt cores logged for Mars Sample Return!${bonus}`, 5.0);
          _playThreeForksAudio(h.audio);
        }
      });

      const fg = forksItem.root;
      const forksBaseY = forksItem.y;

      // Gleaming row of 6 real titanium core-sample tubes (Perseverance zigzag pattern!)
      const tubeLayout = [
        [-1.95, -0.62,  0.34],
        [-1.18,  0.48, -0.22],
        [-0.38, -0.45,  0.52],
        [ 0.44,  0.54, -0.40],
        [ 1.24, -0.36,  0.26],
        [ 2.02,  0.44, -0.18]
      ];
      const tubeGlints = [];
      const tubeRings = [];
      for (let ti = 0; ti < tubeLayout.length; ti++) {
        const [lx, lz, yaw] = tubeLayout[ti];
        const wy = surface.getHeight(POS_THREE_FORKS.x + lx, POS_THREE_FORKS.z + lz) - forksBaseY;
        const tg = new THREE.Group();
        tg.position.set(lx, wy + 0.085, lz);
        tg.rotation.y = yaw;
        // Machined titanium sample-tube sleeve
        addPart(tg, GEO.cyl, brightTubeM, [0, 0, 0], { scale: [0.068, 0.56, 0.068], rot: [Math.PI * 0.5, 0, 0] });
        // Hermetic gold-anodized seal endcap + dark glove collar
        addPart(tg, GEO.cyl, goldFoilM, [0, 0, 0.27], { scale: [0.076, 0.10, 0.076], rot: [Math.PI * 0.5, 0, 0] });
        addPart(tg, GEO.cyl, darkMetalM, [0, 0, -0.24], { scale: [0.072, 0.09, 0.072], rot: [Math.PI * 0.5, 0, 0] });
        // Solar glint sparkle on tube body
        const glMat = new THREE.SpriteMaterial({
          map: bubbleTex, color: 0xfff0c8, transparent: true, opacity: 0.48,
          blending: THREE.AdditiveBlending, depthWrite: false
        });
        const glSp = new THREE.Sprite(glMat);
        glSp.position.set(0, 0.10, 0.06);
        glSp.scale.setScalar(0.32);
        tg.add(glSp);
        tubeGlints.push({ sp: glSp, mat: glMat, phase: ti * 1.15 });
        // Sequential holographic scan verification ring
        const rMat = new THREE.MeshBasicMaterial({
          color: 0x52ff9b, transparent: true, opacity: 0.0,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
        });
        const rMesh = new THREE.Mesh(S.flatRing, rMat);
        rMesh.rotation.x = -Math.PI * 0.5;
        rMesh.position.set(0, 0.02, 0);
        rMesh.scale.setScalar(0.45);
        tg.add(rMesh);
        tubeRings.push({ mesh: rMesh, mat: rMat });
        fg.add(tg);
      }

      // Retroreflector & NASA Fiducial Marker Stake beside the sample-tube row
      const stakeX = -2.45, stakeZ = 0.72;
      const stakeY = surface.getHeight(POS_THREE_FORKS.x + stakeX, POS_THREE_FORKS.z + stakeZ) - forksBaseY;
      const stakeGrp = new THREE.Group();
      stakeGrp.position.set(stakeX, stakeY, stakeZ);
      addPart(stakeGrp, GEO.cyl, titaniumM, [0, 0.68, 0], { scale: [0.036, 1.36, 0.036] });
      addPart(stakeGrp, GEO.cyl, darkMetalM, [0, 0.08, 0], { scale: [0.14, 0.14, 0.14] });
      // Angled high-contrast orange-white NASA fiducial marker plate (grouped for flush face alignment)
      const fidGrp = new THREE.Group();
      fidGrp.position.set(0, 1.18, 0);
      fidGrp.rotation.set(-0.24, 0.35, 0);
      addPart(fidGrp, GEO.box, darkMetalM, [0, 0, 0], { scale: [0.46, 0.46, 0.04] });
      const fidMat = new THREE.MeshBasicMaterial({ map: _makeFiducialTex(helpers.makeCanvasTex) });
      const fidFace = new THREE.Mesh(S.unitPlane, fidMat);
      fidFace.position.set(0, 0, 0.023);
      fidFace.scale.set(0.41, 0.41, 1);
      fidGrp.add(fidFace);
      stakeGrp.add(fidGrp);
      // Emerald corner-cube retroreflector prism jewel + orbital-pickup uplink ping beam
      const retroMat = sciFiMat(0x52ff9b, {
        roughness: 0.06, metalness: 0.92, emissive: 0x38ff8c, emissiveIntensity: 0.7,
        rimColor: 0xb8ffda, rimStrength: 0.7, unique: true
      });
      addPart(stakeGrp, GEO.octa, retroMat, [0, 1.54, 0], { scale: 0.12 });
      const uplinkBeamMat = new THREE.MeshBasicMaterial({
        color: 0x52ff9b, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const uplinkBeam = new THREE.Mesh(GEO.cyl, uplinkBeamMat);
      uplinkBeam.position.set(0, 10.6, 0);
      uplinkBeam.scale.set(0.055, 18.0, 0.055);
      uplinkBeam.visible = false;
      stakeGrp.add(uplinkBeam);
      fg.add(stakeGrp);

      // Return compact animation state for zero-allocation update()
      return {
        dust: {
          pos: dustPos,
          attr: dustPosAttr,
          seed: dustSeed,
          count: nDust,
          yCursor: 0
        },
        mast: {
          anemoHub,
          vanePivot,
          sockPivot,
          sockMesh,
          ledMat: mastLedMat
        },
        ing: {
          heliGroup,
          heliBody,
          lowerRotor,
          upperRotor,
          blurDiscMat,
          beaconMat: heliBeaconMat,
          shadow: ingShadow,
          shadowMat: ingShadowMat,
          scanCone: scanConeMesh,
          scanConeMat,
          scanRing: scanGroundRing,
          scanRingMat: scanGroundRingMat,
          washPts,
          washPos,
          washPosAttr,
          washAng,
          washRadOff,
          washMat,
          baseX: POS_INGENUITY.x,
          baseZ: POS_INGENUITY.z,
          baseY: heliBaseY,
          flightT: 0,
          flightDur: 14.5,
          rpmFactor: 0,
          lastPingStep: -1
        },
        moxie: {
          activeT: 0,
          soxeCoilMat,
          soxePlates,
          intakeRotor,
          intakeRingMat,
          ventGlowMat,
          co2Pts,
          co2Pos,
          co2PosAttr,
          co2Seed,
          co2Mat,
          o2Pts,
          o2Pos,
          o2PosAttr,
          o2Seed,
          o2Mat
        },
        forks: {
          scanT: 0,
          tubeGlints,
          tubeRings,
          retroMat,
          uplinkBeam,
          uplinkBeamMat
        }
      };
    },

    // 4. Per-Frame Martian Environmental & Interactive Choreography (ZERO allocations!)
    update(dt, t, ctx) {
      const st = ctx.state;
      if (!st) return;
      const surface = ctx.surface;
      const helpers = ctx.helpers;
      const reduced = helpers.isReducedMotion();
      const motionK = reduced ? 0.35 : 1.0;

      // ----------------------------------------------------------------------
      // 1) Low-Skimming Wind-Blown Red Dust Streamers
      // ----------------------------------------------------------------------
      const ds = st.dust;
      const gust = 1.0 + 0.36 * Math.sin(t * 0.55) + 0.18 * Math.cos(t * 1.28);
      const vxBase = WIND_COS * gust * motionK;
      const vzBase = WIND_SIN * gust * motionK;
      // Stagger ground-height re-sampling (1/5 of particles per frame -> smooth 60fps on iPad)
      const batchStart = ds.yCursor;
      const batchStep = Math.ceil(ds.count / 5);
      const batchEnd = Math.min(ds.count, batchStart + batchStep);
      ds.yCursor = batchEnd >= ds.count ? 0 : batchEnd;

      const dPos = ds.pos;
      const dSeed = ds.seed;
      for (let i = 0; i < ds.count; i++) {
        const i3 = i * 3;
        const i4 = i * 4;
        const spd = dSeed[i4 + 1];
        const ph = dSeed[i4 + 2];
        const cross = dSeed[i4 + 3];
        let px = dPos[i3] + (vxBase * spd - WIND_SIN * Math.sin(t * 1.4 + ph) * cross) * dt;
        let pz = dPos[i3 + 2] + (vzBase * spd + WIND_COS * Math.sin(t * 1.4 + ph) * cross) * dt;
        let wrapped = false;
        if (px > 46) { px -= 92; wrapped = true; }
        else if (px < -46) { px += 92; wrapped = true; }
        if (pz > 42) { pz -= 88; wrapped = true; }
        else if (pz < -46) { pz += 88; wrapped = true; }
        dPos[i3] = px;
        dPos[i3 + 2] = pz;
        if (wrapped || (i >= batchStart && i < batchEnd)) {
          const gy = surface.getHeight(px, pz);
          dPos[i3 + 1] = gy + dSeed[i4] + 0.14 * Math.sin(t * 1.9 + ph) * motionK;
        }
      }
      ds.attr.needsUpdate = true;

      // ----------------------------------------------------------------------
      // 2) Valles Marineris Rim Wind-Sock & Cup Anemometer Mast
      // ----------------------------------------------------------------------
      const ms = st.mast;
      const windGust = 0.72 + 0.42 * Math.sin(t * 0.85) + 0.22 * Math.sin(t * 2.15);
      ms.anemoHub.rotation.y += dt * (4.8 + windGust * 5.2) * motionK;
      ms.vanePivot.rotation.y = -WIND_AZ + Math.sin(t * 0.65) * 0.22 * motionK;
      // Billowing & fluttering high-visibility wind-sock
      ms.sockPivot.rotation.z = (-0.28 + windGust * 0.22 + Math.sin(t * 7.8) * 0.055 * motionK);
      ms.sockPivot.rotation.y = Math.sin(t * 5.4) * 0.11 * motionK;
      const flutter = 1.0 + Math.sin(t * 11.2) * 0.05 * motionK;
      ms.sockMesh.scale.set(flutter, 1.0, 1.0 / flutter);
      ms.ledMat.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4.2));

      // ----------------------------------------------------------------------
      // 3) Ingenuity Mars Helicopter Autonomous Flight Choreography
      // ----------------------------------------------------------------------
      const ing = st.ing;
      ing.beaconMat.opacity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5.2));
      let washStrength = 0;

      if (ing.flightT > 0) {
        ing.flightT += dt;
        const ft = ing.flightT;
        let hx = ing.baseX;
        let hz = ing.baseZ;
        let alt = 0;
        let pitch = 0;
        let roll = 0;
        let yaw = 0;
        let scanning = false;

        if (ft < 2.2) {
          // Phase 1: Spool up twin counter-rotating rotors to 2,537 RPM
          const k = ft / 2.2;
          ing.rpmFactor = k * k;
          washStrength = _smoothstep(0.35, 1.0, k);
          // Subtle high-RPM chassis vibration right before liftoff
          if (!reduced) {
            roll = Math.sin(t * 46.0) * 0.025 * k;
            pitch = Math.cos(t * 39.0) * 0.020 * k;
          }
        } else if (ft < 4.2) {
          // Phase 2: Vertical liftoff to y + 11 m
          const k = (ft - 2.2) / 2.0;
          const sm = k * k * (3.0 - 2.0 * k);
          ing.rpmFactor = 1.0;
          alt = sm * 11.0;
          washStrength = 1.0 - _smoothstep(0.15, 0.85, k);
          yaw = sm * 0.65;
        } else if (ft < 11.2) {
          // Phase 3: Autonomous scouting loop over Jezero rim & past astronaut
          const u = (ft - 4.2) / 7.0; // 0 -> 1 full closed scouting loop
          const ang = u * Math.PI * 2.0;
          // Smooth closed loop soaring over Jezero Crater (-32,-12) & curving right overhead the astronaut!
          const loopR = Math.sin(u * Math.PI); // 0 at start & end -> seamless join at pad!
          const ox = -Math.sin(ang) * 8.5 - (1.0 - Math.cos(ang)) * 5.0;
          const oz = -(1.0 - Math.cos(ang)) * 7.5 - Math.sin(ang) * 3.5;
          hx = ing.baseX + ox * (0.4 + 0.6 * loopR);
          hz = ing.baseZ + oz * (0.4 + 0.6 * loopR);
          alt = 11.0 + Math.sin(ang * 2.0) * 0.75;
          // Compute instantaneous tangent heading for banking into turns
          const eps = 0.02;
          const ang2 = Math.min(Math.PI * 2.0, (u + eps) * Math.PI * 2.0);
          const loopR2 = Math.sin(Math.min(1.0, u + eps) * Math.PI);
          const ox2 = -Math.sin(ang2) * 8.5 - (1.0 - Math.cos(ang2)) * 5.0;
          const oz2 = -(1.0 - Math.cos(ang2)) * 7.5 - Math.sin(ang2) * 3.5;
          const dx = (ox2 * (0.4 + 0.6 * loopR2)) - (ox * (0.4 + 0.6 * loopR));
          const dz = (oz2 * (0.4 + 0.6 * loopR2)) - (oz * (0.4 + 0.6 * loopR));
          yaw = Math.atan2(dx, dz);
          pitch = 0.16 * loopR;
          roll = -0.22 * Math.sin(ang) * loopR;
          ing.rpmFactor = 1.0;
          scanning = true;

          // Periodic subtle aerial scan telemetry sonar ping
          const pingStep = Math.floor((ft - 4.2) / 1.75);
          if (pingStep !== ing.lastPingStep && pingStep >= 0 && pingStep <= 3) {
            ing.lastPingStep = pingStep;
            helpers.audio?.tone?.(1046.5 + pingStep * 110, { type: 'sine', dur: 0.16, vol: 0.055, lp: 2800 });
          }
        } else if (ft < 13.6) {
          // Phase 4: Smooth vertical touchdown back onto Wright Brothers Field
          const k = (ft - 11.2) / 2.4;
          const sm = k * k * (3.0 - 2.0 * k);
          alt = (1.0 - sm) * 11.0;
          ing.rpmFactor = 1.0 - sm * 0.25;
          washStrength = _smoothstep(0.45, 0.96, k);
        } else if (ft < ing.flightDur) {
          // Phase 5: Rotor spool-down on pad
          const k = (ft - 13.6) / (ing.flightDur - 13.6);
          ing.rpmFactor = (1.0 - k) * 0.75;
          washStrength = (1.0 - k) * 0.55;
        } else {
          // Back at rest on Wright Brothers Field
          ing.flightT = 0;
          ing.rpmFactor = 0;
        }

        const groundBelow = surface.getHeight(hx, hz);
        const hy = (alt > 0.01) ? Math.max(ing.baseY + alt, groundBelow + 1.5) : ing.baseY;
        ing.heliGroup.position.set(hx, hy, hz);
        ing.heliBody.rotation.set(pitch, yaw, roll);

        // Contact shadow tracks directly underneath Ingenuity and softens with altitude
        ing.shadow.position.set(hx, groundBelow + 0.06, hz);
        const altAboveGround = Math.max(0, hy - groundBelow);
        const shScale = 1.05 + Math.min(altAboveGround * 0.14, 1.8);
        ing.shadow.scale.setScalar(shScale);
        ing.shadowMat.opacity = Math.max(0.08, 0.48 * (1.0 - altAboveGround / 16.5));

        // Downward green terrain-scan laser cone & ground scan target ring
        if (scanning && altAboveGround > 1.0) {
          const beamTop = hy + 0.55;
          const beamH = Math.max(1.0, beamTop - groundBelow);
          const beamRad = 1.2 + beamH * 0.18;
          ing.scanCone.visible = true;
          ing.scanCone.position.set(hx, groundBelow + beamH * 0.5, hz);
          ing.scanCone.scale.set(beamRad, beamH, beamRad);
          ing.scanConeMat.opacity = 0.18 + 0.08 * Math.sin(t * 10.0);

          ing.scanRing.visible = true;
          ing.scanRing.position.set(hx, groundBelow + 0.12, hz);
          ing.scanRing.scale.setScalar(beamRad * (0.88 + 0.12 * Math.sin(t * 8.5)));
          ing.scanRingMat.opacity = 0.55 + 0.32 * Math.sin(t * 10.0);
        } else {
          ing.scanCone.visible = false;
          ing.scanRing.visible = false;
        }
      } else {
        // Gentle idle solar-charging stand-by
        ing.rpmFactor = Math.max(0, ing.rpmFactor - dt * 1.4);
        ing.heliGroup.position.set(ing.baseX, ing.baseY, ing.baseZ);
        ing.heliBody.rotation.set(0, Math.sin(t * 0.25) * 0.05, 0);
        ing.shadow.position.set(ing.baseX, ing.baseY + 0.06, ing.baseZ);
        ing.shadow.scale.setScalar(1.05);
        ing.shadowMat.opacity = 0.48;
        ing.scanCone.visible = false;
        ing.scanRing.visible = false;
      }

      // Counter-rotating coaxial blades (upper CW, lower CCW) + motion-blur spin discs
      const spinRate = (0.45 + ing.rpmFactor * 46.0) * (reduced ? 0.5 : 1.0);
      ing.upperRotor.rotation.y += dt * spinRate;
      ing.lowerRotor.rotation.y -= dt * spinRate;
      ing.blurDiscMat.opacity = Math.max(0, (ing.rpmFactor - 0.28) * 0.34);

      // Swirling golden-rust rotorwash dust ring on spool-up/liftoff & touchdown
      if (washStrength > 0.02) {
        ing.washPts.visible = true;
        ing.washMat.opacity = washStrength * 0.68;
        const wPos = ing.washPos;
        const wAng = ing.washAng;
        const wOff = ing.washRadOff;
        for (let i = 0; i < wAng.length; i++) {
          const cycle = (t * 1.45 + wOff[i]) % 1.0;
          const r = 0.65 + cycle * 3.8 * (0.65 + washStrength * 0.55);
          const a = wAng[i] + t * 2.4 * motionK;
          wPos[i * 3] = Math.cos(a) * r;
          wPos[i * 3 + 1] = 0.14 + Math.sin(cycle * Math.PI) * (0.75 + washStrength * 0.55);
          wPos[i * 3 + 2] = Math.sin(a) * r;
        }
        ing.washPosAttr.needsUpdate = true;
      } else {
        ing.washPts.visible = false;
      }

      // ----------------------------------------------------------------------
      // 4) MOXIE Oxygen-from-CO2 Generator Synthesis Animation
      // ----------------------------------------------------------------------
      const mx = st.moxie;
      if (mx.activeT > 0) mx.activeT = Math.max(0, mx.activeT - dt);
      const mActive = mx.activeT > 0;
      const mAmp = mActive ? Math.min(1.0, mx.activeT * 0.65) : 0.0;

      // Solid-oxide electrolyzer coils pulse from calm emerald to radiant electric blue-emerald
      const pulse = 0.5 + 0.5 * Math.sin(t * (mActive ? 9.5 : 2.6));
      const emBoost = 0.65 + pulse * 0.35 + mAmp * (1.35 + pulse * 0.65);
      _col.setHex(mActive ? 0x3ef8ff : 0x1ee8c4).multiplyScalar(emBoost);
      mx.soxeCoilMat.uniforms.uEmissive.value.copy(_col);
      mx.intakeRotor.rotation.x += dt * (1.2 + mAmp * 11.5) * motionK;
      mx.intakeRingMat.opacity = 0.22 + mAmp * (0.55 + 0.2 * pulse);
      mx.ventGlowMat.opacity = 0.38 + mAmp * (0.52 + 0.1 * pulse);

      if (mAmp > 0.01) {
        // Swirling orange Martian CO2 mist drawn INTO the -x intake louver
        mx.co2Pts.visible = true;
        mx.co2Mat.opacity = mAmp * 0.72;
        const cp = mx.co2Pos;
        const cs = mx.co2Seed;
        for (let i = 0; i < cs.length / 3; i++) {
          const u = (t * 0.85 * motionK + cs[i * 3]) % 1.0; // 0 (far ambient) -> 1 (drawn into louver)
          const inv = 1.0 - u;
          const r = 0.18 + inv * cs[i * 3 + 1];
          const swirlA = t * 3.8 + i * 0.9 + u * 4.5;
          cp[i * 3] = -1.12 - inv * 2.15;
          cp[i * 3 + 1] = 0.86 + cs[i * 3 + 2] * inv + Math.sin(swirlA) * r * 0.36;
          cp[i * 3 + 2] = Math.cos(swirlA) * r * 0.58;
        }
        mx.co2PosAttr.needsUpdate = true;

        // Glowing blue-white pure O2 bubbles rising & sparkling from top cryo-vent stack!
        mx.o2Pts.visible = true;
        mx.o2Mat.opacity = mAmp * 0.92;
        const op = mx.o2Pos;
        const os = mx.o2Seed;
        for (let i = 0; i < os.length / 3; i++) {
          const u = (t * 0.72 * motionK + os[i * 3]) % 1.0;
          const ang = os[i * 3 + 1] + t * 1.4;
          const spread = (0.12 + u * os[i * 3 + 2]) * 1.35;
          op[i * 3] = Math.cos(ang) * spread + WIND_COS * u * 0.65;
          op[i * 3 + 1] = 2.16 + u * 3.6;
          op[i * 3 + 2] = Math.sin(ang) * spread + WIND_SIN * u * 0.65;
        }
        mx.o2PosAttr.needsUpdate = true;
      } else {
        mx.co2Pts.visible = false;
        mx.o2Pts.visible = false;
      }

      // ----------------------------------------------------------------------
      // 5) Three Forks Sample-Tube Glints & Sequential Orbital Verification Scan
      // ----------------------------------------------------------------------
      const fk = st.forks;
      if (fk.scanT > 0) fk.scanT = Math.max(0, fk.scanT - dt);
      const fActive = fk.scanT > 0;
      const elapsed = 4.4 - fk.scanT;

      // Subtle sun-glint twinkle on all 6 titanium core tubes
      for (let i = 0; i < fk.tubeGlints.length; i++) {
        const g = fk.tubeGlints[i];
        const tw = 0.5 + 0.5 * Math.sin(t * 2.8 + g.phase);
        g.mat.opacity = 0.25 + tw * 0.55;
        g.sp.scale.setScalar(0.24 + tw * 0.16);
      }

      // Sequential holographic verification rings over each titanium tube during scan
      for (let i = 0; i < fk.tubeRings.length; i++) {
        const tr = fk.tubeRings[i];
        if (!fActive) {
          tr.mat.opacity = 0.0;
          continue;
        }
        const localT = elapsed - i * 0.36;
        if (localT > 0 && localT < 1.65) {
          const k = localT / 1.65;
          const env = Math.sin(k * Math.PI);
          tr.mat.opacity = env * 0.85;
          tr.mesh.scale.setScalar(0.35 + k * 0.65);
          tr.mesh.position.y = 0.04 + k * 0.52;
        } else {
          tr.mat.opacity = 0.0;
        }
      }

      // Retroreflector emerald jewel pulse & vertical orbital-relay uplink beam
      const rBoost = fActive ? (1.8 + 0.8 * Math.sin(t * 14.0)) : (0.55 + 0.35 * Math.sin(t * 3.0));
      _col.setHex(0x38ff8c).multiplyScalar(rBoost);
      fk.retroMat.uniforms.uEmissive.value.copy(_col);

      if (fActive && fk.scanT > 0.35) {
        fk.uplinkBeam.visible = true;
        fk.uplinkBeamMat.opacity = Math.min(1.0, fk.scanT * 0.5) * (0.35 + 0.25 * Math.sin(t * 16.0));
      } else {
        fk.uplinkBeam.visible = false;
      }
    }
  });
})();
