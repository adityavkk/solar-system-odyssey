// ============================================================================
// planets/neptune.js — Neptune Cloud-Deck Aerostat Surface Module
// Science foundation (Voyager 2 + Hubble + 2024 VLT/HST Irwin et al.):
// - Luminous azure-cerulean methane upper atmosphere deepening to cobalt-indigo
// - Supersonic 2,100 km/h (Mach 1.7) zonal jet streams powered by internal heat
// - High-altitude bright-white methane-ice cirrus ribbons & chevron "Scooter"
// - Churning Great Dark Spot anticyclonic eddy rimmed by bright companion clouds
// - Deep-mantle carbon diamond rain (7,000 km down) & faint dusky Adams Ring arcs
// - Captured retrograde cantaloupe-pink-ivory moon Triton with cryo-plume halo
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // Lazily initialized static shared geometries (auto-protected via markShared)
  let _sharedGeo = null;
  function getSharedGeo(markSharedFn) {
    if (_sharedGeo) return _sharedGeo;
    const ms = typeof markSharedFn === 'function'
      ? markSharedFn
      : (typeof markShared === 'function' ? markShared : (g => g));
    _sharedGeo = {
      plane: ms(new THREE.PlaneGeometry(1, 1)),
      gdsDisc: ms(new THREE.CircleGeometry(1, 64)),
      ventCone: ms(new THREE.CylinderGeometry(1.9, 0.72, 11.5, 24, 1, true)),
      shroud: ms(new THREE.TorusGeometry(0.95, 0.14, 12, 32)),
      tritonSphere: ms(new THREE.SphereGeometry(1, 36, 24)),
      adamsRing: ms(new THREE.RingGeometry(212, 234, 96, 1))
    };
    return _sharedGeo;
  }

  // Reusable scratch objects (ZERO per-frame allocations inside update!)
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  const _eul = new THREE.Euler();
  const _burstPos = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _WIND_PUFF_OPTS = { count: 8, speed: 5.2, size: 0.34, life: 0.52, colors: [0x6ef6ff, 0xffffff] };

  // Exact sky position matching Neptune's Triton vista (az +34 deg, el +28 deg, dist 240)
  const TRITON_POS = new THREE.Vector3(118.5, 112.7, -175.7);

  // --- Procedural Canvas Textures -------------------------------------------
  function _makeCirrusTex(makeCanvasTex) {
    return makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Multi-strand wind-sheared bright white methane-ice cirrus ribbon
      for (let s = 0; s < 5; s++) {
        const cy = h * (0.28 + s * 0.11);
        const rx = w * (0.36 + (s % 2) * 0.09);
        const ry = h * (0.14 + (s === 2 ? 0.12 : 0.05));
        const ox = w * (0.48 + (s - 2) * 0.045);
        const g = ctx.createRadialGradient(ox, cy, 2, ox, cy, rx);
        g.addColorStop(0.0, s === 2 ? 'rgba(255,255,255,0.92)' : 'rgba(232,248,255,0.62)');
        g.addColorStop(0.45, 'rgba(216,242,255,0.42)');
        g.addColorStop(0.82, 'rgba(155,214,255,0.12)');
        g.addColorStop(1.0, 'rgba(120,190,255,0.0)');
        ctx.save();
        ctx.translate(ox, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Crisp bright sunlit leading filament
      const lg = ctx.createLinearGradient(w * 0.12, 0, w * 0.92, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.35, 'rgba(255,255,255,0.55)');
      lg.addColorStop(0.7, 'rgba(255,255,255,0.75)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(w * 0.12, h * 0.44, w * 0.8, h * 0.11);
    });
  }

  function _makeScooterTex(makeCanvasTex) {
    return makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Voyager 2's fast-zipping bright white chevron/triangular "Scooter" plume
      ctx.save();
      const grad = ctx.createLinearGradient(w * 0.06, h * 0.5, w * 0.94, h * 0.5);
      grad.addColorStop(0.0, 'rgba(195,235,255,0.0)');
      grad.addColorStop(0.28, 'rgba(225,246,255,0.58)');
      grad.addColorStop(0.68, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.92, 'rgba(255,255,255,0.88)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.94, h * 0.5);
      ctx.quadraticCurveTo(w * 0.58, h * 0.22, w * 0.14, h * 0.12);
      ctx.quadraticCurveTo(w * 0.34, h * 0.5, w * 0.12, h * 0.88);
      ctx.quadraticCurveTo(w * 0.58, h * 0.78, w * 0.94, h * 0.5);
      ctx.closePath();
      ctx.fill();
      // Soft convective core burst near prow
      const cg = ctx.createRadialGradient(w * 0.72, h * 0.5, 4, w * 0.68, h * 0.5, w * 0.26);
      cg.addColorStop(0.0, 'rgba(255,255,255,0.96)');
      cg.addColorStop(0.55, 'rgba(235,250,255,0.45)');
      cg.addColorStop(1.0, 'rgba(200,238,255,0.0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    });
  }

  function _makeWindNeedleTex(makeCanvasTex) {
    return makeCanvasTex(128, 16, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
      g.addColorStop(0.0, 'rgba(130,230,255,0.0)');
      g.addColorStop(0.25, 'rgba(150,238,255,0.45)');
      g.addColorStop(0.72, 'rgba(240,252,255,0.95)');
      g.addColorStop(0.92, 'rgba(255,255,255,0.98)');
      g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.34, w, h * 0.32);
      const halo = ctx.createLinearGradient(0, 0, 0, h);
      halo.addColorStop(0.0, 'rgba(120,224,255,0.0)');
      halo.addColorStop(0.5, 'rgba(180,242,255,0.35)');
      halo.addColorStop(1.0, 'rgba(120,224,255,0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(w * 0.1, 0, w * 0.82, h);
    });
  }

  function _makeGlintTex(makeCanvasTex) {
    return makeCanvasTex(64, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.5;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
      g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.28, 'rgba(198,246,255,0.78)');
      g.addColorStop(0.65, 'rgba(110,210,255,0.22)');
      g.addColorStop(1.0, 'rgba(80,175,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Horizontal Mach-streak sparkle flare
      const sg = ctx.createLinearGradient(2, cy, w - 2, cy);
      sg.addColorStop(0.0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.92)');
      sg.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(2, cy - 2.2, w - 4, 4.4);
    });
  }

  function _makeCompanionCloudTex(makeCanvasTex) {
    return makeCanvasTex(128, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const puffs = [
        [0.28, 0.54, 0.24, 0.72],
        [0.48, 0.44, 0.30, 0.94],
        [0.68, 0.52, 0.26, 0.85],
        [0.82, 0.58, 0.16, 0.52]
      ];
      for (const [px, py, pr, a] of puffs) {
        const g = ctx.createRadialGradient(w * px, h * py, 2, w * px, h * py, w * pr);
        g.addColorStop(0.0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.55, `rgba(225,246,255,${(a * 0.55).toFixed(2)})`);
        g.addColorStop(1.0, 'rgba(180,224,255,0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    });
  }

  function _makeTritonTex(makeCanvasTex, makeRngFn) {
    const r = typeof makeRngFn === 'function' ? makeRngFn(890825) : Math.random;
    return makeCanvasTex(512, 256, (ctx, w, h) => {
      // Base cantaloupe-pink-ivory nitrogen-ice crust
      const baseG = ctx.createLinearGradient(0, 0, 0, h);
      baseG.addColorStop(0.0, '#d8b0a8');
      baseG.addColorStop(0.36, '#e7c3b8');
      baseG.addColorStop(0.56, '#f2d9d4');
      baseG.addColorStop(0.72, '#f7ecee');
      baseG.addColorStop(1.0, '#fbf5f7');
      ctx.fillStyle = baseG;
      ctx.fillRect(0, 0, w, h);

      // Northern/equatorial dimpled "cantaloupe terrain" cells & cryo-ridges
      for (let i = 0; i < 240; i++) {
        const x = r() * w;
        const y = r() * h * 0.62;
        const rad = 4 + r() * 11;
        const dg = ctx.createRadialGradient(x, y, rad * 0.15, x, y, rad);
        dg.addColorStop(0.0, 'rgba(176,120,118,0.34)');
        dg.addColorStop(0.72, 'rgba(214,166,158,0.16)');
        dg.addColorStop(1.0, 'rgba(248,224,218,0.0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,238,232,0.20)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(x, y, rad * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Bright pink-white South Polar Nitrogen-Ice Cap with wavy northern rim
      ctx.fillStyle = 'rgba(252,238,242,0.84)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) {
        const rimY = h * (0.58 + 0.055 * Math.sin(x * 0.032) + 0.025 * Math.cos(x * 0.075));
        ctx.lineTo(x, rimY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Voyager 2 dark wind-blown nitrogen geyser soot streaks across southern cap
      for (let i = 0; i < 22; i++) {
        const sx = r() * w;
        const sy = h * (0.62 + r() * 0.28);
        const len = 14 + r() * 26;
        const ang = -0.35 + (r() - 0.5) * 0.24;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        const sg = ctx.createLinearGradient(0, 0, len, 0);
        sg.addColorStop(0.0, 'rgba(72,54,68,0.48)');
        sg.addColorStop(0.6, 'rgba(98,74,90,0.22)');
        sg.addColorStop(1.0, 'rgba(120,96,112,0.0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, -3.5);
        ctx.lineTo(len, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });
  }

  function _makePlumeHaloTex(makeCanvasTex) {
    return makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.5;
      const g = ctx.createRadialGradient(cx, cy, w * 0.16, cx, cy, w * 0.5);
      g.addColorStop(0.0, 'rgba(255,228,238,0.0)');
      g.addColorStop(0.42, 'rgba(255,212,232,0.52)');
      g.addColorStop(0.66, 'rgba(182,226,255,0.26)');
      g.addColorStop(1.0, 'rgba(110,175,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  // --- Custom Shaders -------------------------------------------------------
  function _makeGreatDarkSpotMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uPhase: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPhase;
        varying vec2 vUv;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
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
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += n2(p) * a;
            p = p * 2.04 + vec2(5.2, 3.7);
            a *= 0.5;
          }
          return v;
        }
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);
          // Anticyclonic logarithmic spiral shear swirling around deep dark core
          float swirl = ang - uPhase * (0.95 - 0.52 * r) + 3.4 * exp(-r * 1.9);
          vec2 sp = vec2(cos(swirl), sin(swirl)) * (r * 3.2);
          float turb = fbm(sp + vec2(uPhase * 0.22, -uPhase * 0.14));
          float bands = sin(r * 15.0 - ang * 2.0 + turb * 4.5 + uPhase * 0.7) * 0.5 + 0.5;

          // Deep midnight-indigo interior window -> sapphire-cobalt rim -> bright cerulean shear
          vec3 abyss = vec3(0.015, 0.045, 0.18);
          vec3 indigo = vec3(0.045, 0.13, 0.44);
          vec3 cobalt = vec3(0.14, 0.36, 0.84);
          vec3 rimGlow = vec3(0.54, 0.84, 1.0);

          vec3 col = mix(abyss, indigo, smoothstep(0.14, 0.58, r + (turb - 0.5) * 0.16));
          col = mix(col, cobalt, smoothstep(0.48, 0.86, r) * (0.65 + 0.35 * bands));
          // Thin luminous sheared methane-ice collar right around the eye wall
          float collar = exp(-pow((r - 0.68) / 0.095, 2.0)) * smoothstep(0.32, 0.78, turb);
          col = mix(col, rimGlow, collar * 0.65);

          float edgeFade = smoothstep(1.0, 0.68, r);
          float alpha = edgeFade * (0.94 - 0.12 * (1.0 - smoothstep(0.0, 0.4, r)));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  function _makeTritonShaderMat(tex, sunDir) {
    return new THREE.ShaderMaterial({
      fog: false,
      depthWrite: true,
      depthTest: true,
      uniforms: {
        uMap: { value: tex },
        uSunDir: { value: sunDir.clone().normalize() },
        uGlowBoost: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uSunDir;
        uniform float uGlowBoost;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          vec3 alb = texture2D(uMap, vUv).rgb;
          float ndl = dot(N, L);
          // Crisp sunlit pink-ivory crescent + soft azure Neptune-shine on twilight side
          float lit = smoothstep(-0.18, 0.55, ndl) * 0.92 + 0.16;
          float limb = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.6);
          vec3 nepShine = vec3(0.24, 0.52, 0.95) * (0.28 + 0.34 * max(-ndl, 0.0));
          vec3 cryoRim = vec3(1.0, 0.82, 0.92) * limb * (0.48 + uGlowBoost * 0.72);
          vec3 col = alb * (lit * vec3(1.05, 0.98, 0.96) + nepShine) + cryoRim;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  function _makeAdamsRingMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uPhase: { value: 0.0 },
        uPulse: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPhase;
        uniform float uPulse;
        varying vec3 vLocal;
        float arcBump(float a, float center, float width) {
          float d = atan(sin(a - center), cos(a - center));
          return exp(-pow(d / width, 2.0));
        }
        void main() {
          float r = length(vLocal.xy);
          float u = clamp((r - 212.0) / 22.0, 0.0, 1.0);
          float ang = atan(vLocal.y, vLocal.x) - uPhase;
          // Thin Adams outer ring + fainter inner Le Verrier dust band
          float adamsBand = exp(-pow((u - 0.76) / 0.075, 2.0));
          float leverrierBand = exp(-pow((u - 0.24) / 0.09, 2.0)) * 0.42;
          // Four iconic Galatea-shepherded Adams Ring Arcs: Liberte, Egalite, Fraternite, Courage
          float arcs =
            arcBump(ang, 0.20, 0.11) * 0.95 +
            arcBump(ang, 0.52, 0.09) * 1.0 +
            arcBump(ang, 0.86, 0.14) * 1.1 +
            arcBump(ang, 1.24, 0.07) * 0.75 +
            arcBump(ang, -2.15, 0.13) * 0.85;
          float density = adamsBand * (0.14 + arcs * 0.82) + leverrierBand * 0.24;
          float fadeEdge = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
          float alpha = clamp(density * fadeEdge * (0.24 + uPulse * 0.34), 0.0, 0.68);
          vec3 col = mix(vec3(0.46, 0.74, 1.0), vec3(0.86, 0.95, 1.0), clamp(arcs * 0.75 + uPulse * 0.35, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  function _makeSlipstreamConeMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPhase: { value: 0.0 },
        uBoost: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPhase;
        uniform float uBoost;
        varying vec2 vUv;
        void main() {
          float helical = sin(vUv.x * 25.1327 - vUv.y * 16.0 + uPhase * 12.0) * 0.5 + 0.5;
          float rib = pow(max(helical, 0.0001), 2.4);
          float vertFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          vec3 col = mix(vec3(0.24, 0.86, 1.0), vec3(0.88, 0.99, 1.0), rib * 0.78);
          float alpha = vertFade * (0.20 + 0.68 * rib) * uBoost;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  function _makeFacetedDiamondInstMat(sunDir) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSunDir: { value: sunDir.clone().normalize() }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(1.0);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);
          float facet = 0.42 + 0.58 * abs(dot(N, L));
          float glint = pow(max(abs(dot(N, H)), 0.0001), 28.0);
          float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.0);
          vec3 col = vC * (facet * 0.72 + rim * 0.95) + vec3(1.0, 0.98, 1.0) * (glint * 1.45);
          gl_FragColor = vec4(col, clamp(0.55 + rim * 0.42 + glint * 0.5, 0.0, 1.0));
        }
      `
    });
  }

  // --- Audio Helpers --------------------------------------------------------
  function _playSupersonicWhoosh(audio) {
    if (!audio) return;
    audio.noise?.({ dur: 0.85, vol: 0.18, freq: 1150, type: 'bandpass', q: 1.4 });
    audio.noise?.({ dur: 0.55, vol: 0.13, freq: 2600, type: 'bandpass', q: 2.6, at: 0.12 });
    const notes = [293.66, 440.0, 587.33, 880.0];
    for (let i = 0; i < notes.length; i++) {
      audio.tone?.(notes[i], {
        type: i === 0 ? 'triangle' : 'sine',
        dur: 0.72,
        vol: 0.095,
        at: i * 0.065,
        slide: notes[i] * 1.26,
        lp: 3400,
        echo: true
      });
    }
  }

  function _playDiamondArpeggio(audio) {
    if (!audio) return;
    audio.tone?.(1320, { type: 'triangle', dur: 0.24, vol: 0.11, slide: 2640, lp: 4200, echo: true });
    const chime = [880.0, 1174.66, 1318.51, 1760.0, 2349.32, 2637.02];
    for (let i = 0; i < chime.length; i++) {
      audio.tone?.(chime[i], {
        type: 'sine',
        dur: 0.65,
        vol: 0.072,
        at: 0.06 + i * 0.085,
        lp: 4800,
        echo: true
      });
    }
  }

  function _playTritonChord(audio) {
    if (!audio) return;
    const notes = [329.63, 493.88, 659.25, 987.77];
    for (let i = 0; i < notes.length; i++) {
      audio.tone?.(notes[i], {
        type: 'sine',
        dur: 1.05,
        vol: 0.08,
        at: i * 0.10,
        lp: 3200,
        echo: true
      });
    }
  }

  // --- Register Planet Module: Neptune --------------------------------------
  registerPlanetModule('neptune', {
    onEnterSky(surface) {
      // Harmonize 2024 VLT/HST luminous cerulean scatter with iconic Voyager 2 deep azure-cobalt depth
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        u.uTop?.value?.setHex(0x0a1e5e);
        u.uMid?.value?.setHex(0x1d58c4);
        u.uHoriz?.value?.setHex(0x70c4ff);
        u.uGlowCol?.value?.setHex(0xaae6ff);
        if (u.uGlow) u.uGlow.value = 0.56;
        if (u.uClouds) u.uClouds.value = 0.48;
      }
      if (surface.seaMat?.uniforms) {
        const su = surface.seaMat.uniforms;
        su.uA?.value?.setHex(0x3888eb);
        su.uB?.value?.setHex(0x13338a);
        su.uFog?.value?.setHex(0x66b8fa);
      }
      if (surface.scene?.fog) {
        surface.scene.fog.color.setHex(0x3474d6);
        surface.scene.fog.near = 72;
        surface.scene.fog.far = 275;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0x8ad6ff);
        surface.hemi.groundColor.setHex(0x1c45a0);
      }
    },

    build(surface, group, helpers) {
      const { GEO, addPart, sciFiMat, makeCanvasTex, makeRng, rng, clamp } = helpers;
      const sGeo = getSharedGeo(helpers.markShared);
      const colTmp = new THREE.Color();

      // ======================================================================
      // 1. HIGH-SPEED METHANE-ICE CIRRUS RIBBONS (InstancedMesh, 72 ribbons)
      // ======================================================================
      const nCirrus = 72;
      const cirrusTex = _makeCirrusTex(makeCanvasTex);
      const cirrusMat = new THREE.MeshBasicMaterial({
        map: cirrusTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const cirrusInst = new THREE.InstancedMesh(sGeo.plane, cirrusMat, nCirrus);
      cirrusInst.frustumCulled = false;
      const cirrusData = [];
      for (let i = 0; i < nCirrus; i++) {
        const x = (rng() - 0.5) * 310;
        const z = -115 + rng() * 192;
        // Layer cirrus both below (-8..-2.2) and high above (+5.6..+22.5) the walkable decks
        const highLayer = i % 3 !== 0;
        const y = highLayer ? (5.6 + rng() * 16.9) : (-8.2 + rng() * 5.8);
        const len = 16 + rng() * 28;
        const wid = 2.0 + rng() * 3.8;
        const spd = 20 + rng() * 26; // Fast supersonic jet stream
        const tilt = (rng() - 0.5) * 0.14;
        const ph = rng() * Math.PI * 2;
        cirrusData.push({ x, y, z, len, wid, spd, tilt, ph });

        _pos.set(x, y, z);
        _eul.set(-Math.PI * 0.5 + tilt, 0, 0);
        _quat.setFromEuler(_eul);
        _scl.set(len, wid, 1);
        _m4.compose(_pos, _quat, _scl);
        cirrusInst.setMatrixAt(i, _m4);

        const bright = 0.86 + rng() * 0.14;
        colTmp.setRGB(bright * (highLayer ? 1.0 : 0.84), bright * (highLayer ? 0.99 : 0.94), 1.0);
        cirrusInst.setColorAt(i, colTmp);
      }
      cirrusInst.instanceMatrix.needsUpdate = true;
      if (cirrusInst.instanceColor) cirrusInst.instanceColor.needsUpdate = true;
      group.add(cirrusInst);

      // ======================================================================
      // 2. FAST-ZIPPING TRIANGULAR "SCOOTER" CLOUD FORMATION
      // ======================================================================
      const scooterGroup = new THREE.Group();
      scooterGroup.position.set(-40, 8.8, -24);
      const scooterTex = _makeScooterTex(makeCanvasTex);
      const scooterMat = new THREE.MeshBasicMaterial({
        map: scooterTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const scMain = new THREE.Mesh(sGeo.plane, scooterMat);
      scMain.rotation.x = -Math.PI * 0.5;
      scMain.scale.set(22, 10.5, 1);
      scooterGroup.add(scMain);

      const scooterTopTex = _makeScooterTex(makeCanvasTex);
      const scooterTopMat = new THREE.MeshBasicMaterial({
        map: scooterTopTex,
        color: 0xe6f8ff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const scCrest = new THREE.Mesh(sGeo.plane, scooterTopMat);
      scCrest.rotation.x = -Math.PI * 0.5;
      scCrest.position.set(1.4, 0.65, 0);
      scCrest.scale.set(16.5, 6.8, 1);
      scooterGroup.add(scCrest);

      const scUnder = new THREE.Mesh(sGeo.plane, scooterTopMat);
      scUnder.rotation.x = -Math.PI * 0.5;
      scUnder.position.set(-1.6, -0.55, 0);
      scUnder.scale.set(19, 8.4, 1);
      scooterGroup.add(scUnder);
      group.add(scooterGroup);

      // ======================================================================
      // 3. SUPERSONIC WIND-SHEAR NEEDLES (InstancedMesh) & ICE-MOTE DRIFT (Points)
      // ======================================================================
      const nNeedles = 54;
      const needleTex = _makeWindNeedleTex(makeCanvasTex);
      const needleMat = new THREE.MeshBasicMaterial({
        map: needleTex,
        color: 0xc2f6ff,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const needleInst = new THREE.InstancedMesh(sGeo.plane, needleMat, nNeedles);
      needleInst.frustumCulled = false;
      const needleData = [];
      for (let i = 0; i < nNeedles; i++) {
        const x = (rng() - 0.5) * 240;
        const z = -88 + rng() * 136;
        // Keep eye-level hub corridor breathable while framing platforms with Mach-1.7 shear streaks
        const y = i % 2 === 0 ? (4.4 + rng() * 14.5) : (-7.5 + rng() * 6.0);
        const len = 7.5 + rng() * 13.5;
        const wid = 0.14 + rng() * 0.20;
        const spd = 56 + rng() * 36;
        const roll = (rng() - 0.5) * 0.7;
        needleData.push({ x, y, z, len, wid, spd, roll });

        _pos.set(x, y, z);
        _eul.set(roll, 0, 0);
        _quat.setFromEuler(_eul);
        _scl.set(len, wid, 1);
        _m4.compose(_pos, _quat, _scl);
        needleInst.setMatrixAt(i, _m4);
      }
      needleInst.instanceMatrix.needsUpdate = true;
      group.add(needleInst);

      // Sparkling supersonic ice-crystal wind motes (Points)
      const nMotes = 260;
      const motePos = new Float32Array(nMotes * 3);
      const moteSpd = new Float32Array(nMotes);
      for (let i = 0; i < nMotes; i++) {
        motePos[i * 3] = (rng() - 0.5) * 170;
        motePos[i * 3 + 1] = -5.5 + rng() * 25.5;
        motePos[i * 3 + 2] = -68 + rng() * 108;
        moteSpd[i] = 34 + rng() * 38;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(motePos, 3));
      const glintTex = _makeGlintTex(makeCanvasTex);
      const moteMat = new THREE.PointsMaterial({
        color: 0xd8faff,
        size: 0.78,
        map: glintTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const motePts = new THREE.Points(moteGeo, moteMat);
      motePts.frustumCulled = false;
      group.add(motePts);

      // ======================================================================
      // 4. CHURNING GREAT DARK SPOT ANTICYCLONE EDDY AT (0, -11, -36)
      // ======================================================================
      const gdsGroup = new THREE.Group();
      gdsGroup.position.set(0, -11.1, -36);

      // Deep midnight-indigo swirling elliptical vortex shader disc
      const gdsMat = _makeGreatDarkSpotMat();
      const gdsMesh = new THREE.Mesh(sGeo.gdsDisc, gdsMat);
      gdsMesh.rotation.x = -Math.PI * 0.5;
      gdsMesh.scale.set(29.5, 17.5, 1);
      gdsGroup.add(gdsMesh);

      // Lower abyssal core layer for genuine vertical depth parallax under the north Overlook
      const gdsCoreMat = new THREE.MeshBasicMaterial({
        color: 0x050e36,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const gdsCore = new THREE.Mesh(sGeo.gdsDisc, gdsCoreMat);
      gdsCore.rotation.x = -Math.PI * 0.5;
      gdsCore.position.y = -1.65;
      gdsCore.scale.set(16.5, 9.8, 1);
      gdsGroup.add(gdsCore);

      // Bright-white orographic methane-ice companion clouds rimming the elliptical vortex
      const nComp = 20;
      const compTex = _makeCompanionCloudTex(makeCanvasTex);
      const compMat = new THREE.MeshBasicMaterial({
        map: compTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const compInst = new THREE.InstancedMesh(sGeo.plane, compMat, nComp);
      compInst.frustumCulled = false;
      const compData = [];
      for (let i = 0; i < nComp; i++) {
        // Cluster bright companion clouds along northern & southern flanks like Voyager 2 imagery
        const flank = i < 10 ? 0 : Math.PI;
        const a0 = flank + ((i % 10) / 9 - 0.5) * 1.85;
        const rx = 20.5 + (i % 3) * 3.1;
        const rz = 12.2 + (i % 3) * 1.9;
        const py = 0.85 + (i % 4) * 0.55;
        const sx = 8.5 + (i % 4) * 2.6;
        const sz = 4.2 + (i % 3) * 1.3;
        const angSpd = 0.14 + (i % 3) * 0.04;
        compData.push({ a0, rx, rz, py, sx, sz, angSpd, ph: i * 0.7 });

        const cx = Math.cos(a0) * rx;
        const cz = Math.sin(a0) * rz;
        _pos.set(cx, py, cz);
        _eul.set(-Math.PI * 0.5, 0, -a0 + Math.PI * 0.5);
        _quat.setFromEuler(_eul);
        _scl.set(sx, sz, 1);
        _m4.compose(_pos, _quat, _scl);
        compInst.setMatrixAt(i, _m4);
      }
      compInst.instanceMatrix.needsUpdate = true;
      gdsGroup.add(compInst);
      group.add(gdsGroup);

      // ======================================================================
      // 5. RETROGRADE MOON TRITON & FAINT DUSKY ADAMS RING ARCS IN 30-AU SKY
      // ======================================================================
      const tritonGroup = new THREE.Group();
      tritonGroup.position.copy(TRITON_POS);

      const tritonTex = _makeTritonTex(makeCanvasTex, makeRng);
      const sunDir = surface.sunDir ? surface.sunDir.clone().normalize() : new THREE.Vector3(-0.45, 0.44, -0.78).normalize();
      const tritonMat = _makeTritonShaderMat(tritonTex, sunDir);
      const tritonMesh = new THREE.Mesh(sGeo.tritonSphere, tritonMat);
      tritonMesh.scale.setScalar(16.8);
      tritonMesh.rotation.set(0.18, -0.9, -0.22);
      tritonGroup.add(tritonMesh);

      // Faint pearlescent cryo-plume atmospheric halo hugging Triton
      const haloTex = _makePlumeHaloTex(makeCanvasTex);
      const tritonHaloMat = new THREE.SpriteMaterial({
        map: haloTex,
        color: 0xffd8eb,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const tritonHalo = new THREE.Sprite(tritonHaloMat);
      tritonHalo.scale.set(49, 49, 1);
      tritonGroup.add(tritonHalo);

      // Delicate backlit nitrogen-geyser plume fans erupting off Triton's sunlit southern limb
      const plumeTex = _makeWindNeedleTex(makeCanvasTex);
      const plumeMat = new THREE.MeshBasicMaterial({
        map: plumeTex,
        color: 0xffcce6,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false
      });
      const plumeBoard = new THREE.Group();
      tritonGroup.add(plumeBoard);
      tritonGroup.updateMatrixWorld(true);
      plumeBoard.lookAt(0, 0, 14);
      const tritonPlumes = [];
      const plumeAngles = [-2.28, -1.78, -1.32];
      for (let i = 0; i < plumeAngles.length; i++) {
        const a = plumeAngles[i];
        const pm = new THREE.Mesh(sGeo.plane, plumeMat);
        pm.position.set(Math.cos(a) * 20.2, Math.sin(a) * 20.2, 1.6);
        pm.rotation.z = a;
        pm.scale.set(11.8 + i * 2.1, 3.0, 1);
        plumeBoard.add(pm);
        tritonPlumes.push(pm);
      }
      group.add(tritonGroup);

      // Faint dusky Adams Ring Arcs (Liberte, Egalite, Fraternite, Courage) arching overhead
      const adamsMat = _makeAdamsRingMat();
      const adamsMesh = new THREE.Mesh(sGeo.adamsRing, adamsMat);
      adamsMesh.position.set(0, -18, 0);
      adamsMesh.rotation.set(-1.12, 0.24, -0.34);
      adamsMesh.renderOrder = -6;
      group.add(adamsMesh);

      // ======================================================================
      // SHARED DECK MATERIALS FOR INTERACTIVE SCIENCE RIGS
      // ======================================================================
      const chromeM = sciFiMat(0xdcebf9, { roughness: 0.16, metalness: 0.88, env: 1, rimColor: 0x9cf2ff, rimStrength: 0.42 });
      const slateM = sciFiMat(0x1b2745, { roughness: 0.36, metalness: 0.72, env: 0.6, rimColor: 0x4caeff, rimStrength: 0.28 });
      const sapphireM = sciFiMat(0x1c52cc, { roughness: 0.14, metalness: 0.55, emissive: 0x1644a8, emissiveIntensity: 0.32, env: 1, rimColor: 0x86e8ff, rimStrength: 0.62 });
      const roseGoldM = sciFiMat(0xe8a8bc, { roughness: 0.20, metalness: 0.84, env: 1, rimColor: 0xffd2e8, rimStrength: 0.46 });
      const cyanGlowM = new THREE.MeshBasicMaterial({ color: 0x6ef6ff, transparent: true, opacity: 0.92 });
      const diamondHeroM = sciFiMat(0xffffff, {
        roughness: 0.04, metalness: 0.25, emissive: 0x88f2ff, emissiveIntensity: 0.58,
        env: 1, rimColor: 0xffffff, rimStrength: 0.95
      });

      // State object mutated cleanly inside update() & onTrigger()
      const state = {
        cirrusInst, cirrusData,
        scooterGroup,
        needleInst, needleData,
        moteGeo, motePos, moteSpd,
        gdsMat, compInst, compData,
        tritonMesh, tritonMat, tritonHalo, tritonHaloMat, plumeMat, tritonPlumes,
        adamsMat,
        // Interactive state timers
        windBoostT: 0,
        windPuffAcc: 0,
        diamondShowerT: 0,
        tritonPulseT: 0,
        // Rig animated references (filled below)
        turbineRotor: null,
        anemometerRotor: null,
        slipCone: null,
        slipConeMat: null,
        slipRings: [],
        slipRingMat: null,
        diaCrystal: null,
        diaRingA: null,
        diaRingB: null,
        diaBeamGroup: null,
        diaBeamMat: null,
        diaShowerInst: null,
        diaShowerData: [],
        tritonReticle: null,
        tritonBeam: null,
        tritonBeamMat: null
      };

      // ======================================================================
      // 6. INTERACTABLE 1: SUPERSONIC JET-STREAM WIND TUNNEL & ANEMOMETER RIG
      //    Located on Hub west rim: x: -11, z: 7, y: 0
      // ======================================================================
      const windItem = helpers.addInteractable({
        id: 'wind_tunnel',
        label: 'Mach-1.7 Wind Tunnel',
        badge: '🌪 Mach-1.7 Wind Tunnel',
        x: -11, z: 7, y: 0,
        color: 0x5ef4ff,
        ringRadius: 1.75,
        radius: 6.2,
        autoRadius: 2.55,
        cooldown: 7.5,
        badgeY: 4.35,
        onTrigger({ surface: surf, state: st, helpers: h, firstTime }) {
          st.windBoostT = 2.85;
          st.windPuffAcc = 0;
          // Thrilling vertical Mach-1.7 slipstream updraft (keeps player safely over the Hub deck!)
          surf.velY = Math.max(surf.velY || 0, 11.6);
          surf.grounded = false;
          _playSupersonicWhoosh(h.audio);
          if (surf.fx) {
            _burstPos.set(-11, 1.4, 7);
            surf.fx.burst(_burstPos, {
              count: 34, speed: 7.8, size: 0.44, life: 0.85,
              colors: [0x6ef6ff, 0xffffff, 0x3b9eff]
            });
          }
          if (firstTime) h.awardCrystals(6);
          const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
          h.showBanner(`🌪 <b>Mach-1.7 Slipstream Boost!</b> Neptune's internal heat powers 2,100 km/h supersonic winds — faster than a fighter jet!${reward}`, 4.2);
        }
      });

      const wRoot = windItem.root;
      // Sleek compact armored plinth + slipstream updraft grate
      addPart(wRoot, GEO.cyl, slateM, [0, 0.22, 0], { scale: [1.02, 0.44, 1.02] });
      addPart(wRoot, GEO.torusThin, cyanGlowM, [0, 0.44, 0], { scale: 0.96, rot: [Math.PI * 0.5, 0, 0] });
      // Twin aerodynamic airfoil pylons supporting the horizontal Venturi turbine shroud
      addPart(wRoot, GEO.box, chromeM, [0, 1.18, -0.58], { scale: [0.22, 1.55, 0.14], rot: [0.18, 0, 0] });
      addPart(wRoot, GEO.box, chromeM, [0, 1.18, 0.58], { scale: [0.22, 1.55, 0.14], rot: [-0.18, 0, 0] });

      // Venturi wind-tunnel shroud oriented facing into Neptune's +X zonal jet stream
      const shroud = new THREE.Mesh(sGeo.shroud, sapphireM);
      shroud.position.set(0, 1.92, 0);
      shroud.rotation.y = Math.PI * 0.5;
      wRoot.add(shroud);
      addPart(wRoot, GEO.torusThin, chromeM, [-0.18, 1.92, 0], { scale: 0.98, rot: [0, Math.PI * 0.5, 0] });
      addPart(wRoot, GEO.torusThin, cyanGlowM, [0.18, 1.92, 0], { scale: 0.96, rot: [0, Math.PI * 0.5, 0] });

      // Rapid 6-blade turbine-fin rotor inside Venturi cowling
      const turbineRotor = new THREE.Group();
      turbineRotor.position.set(0, 1.92, 0);
      addPart(turbineRotor, GEO.cone, chromeM, [0.24, 0, 0], { scale: [0.18, 0.42, 0.18], rot: [0, 0, -Math.PI * 0.5] });
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        addPart(turbineRotor, GEO.box, chromeM, [0, Math.cos(a) * 0.44, Math.sin(a) * 0.44], {
          scale: [0.10, 0.74, 0.16],
          rot: [a, 0.34, 0]
        });
      }
      wRoot.add(turbineRotor);
      state.turbineRotor = turbineRotor;

      // Top-mounted 3-cup supersonic anemometer mast
      addPart(wRoot, GEO.cyl, slateM, [0, 3.18, 0], { scale: [0.065, 0.72, 0.065] });
      const anemRotor = new THREE.Group();
      anemRotor.position.set(0, 3.56, 0);
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2;
        addPart(anemRotor, GEO.box, chromeM, [Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28], {
          scale: [0.56, 0.04, 0.04],
          rot: [0, -a, 0]
        });
        addPart(anemRotor, GEO.sphereLo, cyanGlowM, [Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56], { scale: 0.11 });
      }
      wRoot.add(anemRotor);
      state.anemometerRotor = anemRotor;

      // Mach-1.7 Slipstream Boost Vent updraft cone + 3 rising shock-diamond rings
      const slipConeMat = _makeSlipstreamConeMat();
      const slipCone = new THREE.Mesh(sGeo.ventCone, slipConeMat);
      slipCone.position.set(0, 6.0, 0);
      slipCone.visible = false;
      wRoot.add(slipCone);
      state.slipCone = slipCone;
      state.slipConeMat = slipConeMat;

      const slipRingMat = new THREE.MeshBasicMaterial({
        color: 0x9ef8ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      state.slipRingMat = slipRingMat;
      for (let i = 0; i < 3; i++) {
        const sr = addPart(wRoot, GEO.torusThin, slipRingMat, [0, 1.0 + i * 3.0, 0], {
          scale: 1.0 + i * 0.25,
          rot: [Math.PI * 0.5, 0, 0]
        });
        sr.visible = false;
        state.slipRings.push(sr);
      }

      // ======================================================================
      // 7. INTERACTABLE 2: DEEP-MANTLE DIAMOND-RAIN LASER INTERFEROMETER
      //    Located on Hub east rim: x: 11, z: 7, y: 0
      // ======================================================================
      const diaItem = helpers.addInteractable({
        id: 'diamond_interferometer',
        label: 'Diamond Interferometer',
        badge: '💎 Diamond Interferometer',
        x: 11, z: 7, y: 0,
        color: 0x9cf8ff,
        ringRadius: 1.9,
        radius: 6.6,
        autoRadius: 2.8,
        cooldown: 7.5,
        badgeY: 4.7,
        onTrigger({ surface: surf, state: st, helpers: h, firstTime }) {
          st.diamondShowerT = 4.2;
          // Reset all 36 faceted octahedral diamonds into a high sparkling cascade down into the containment ring
          const list = st.diaShowerData;
          for (let i = 0; i < list.length; i++) {
            const d = list[i];
            const ang = (i / list.length) * Math.PI * 2 + (i % 5) * 0.43;
            const rad = 0.22 + ((i * 37) % 100) / 100 * 1.48;
            d.x = Math.cos(ang) * rad;
            d.z = Math.sin(ang) * rad;
            d.y = 5.5 + ((i * 53) % 100) / 100 * 11.5;
            d.vy = -(3.8 + (i % 5) * 0.95);
            d.bounced = false;
          }
          _playDiamondArpeggio(h.audio);
          if (surf.fx) {
            _burstPos.set(11, 2.8, 7);
            surf.fx.burst(_burstPos, {
              count: 36, speed: 6.8, size: 0.42, life: 0.95,
              colors: [0xffffff, 0x8ef6ff, 0xc8b4ff]
            });
          }
          if (firstTime) h.awardCrystals(6);
          const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
          h.showBanner(`💎 <b>Diamond-Rain Prism Fired!</b> Under extreme pressure 7,000 km down, methane splits into hydrogen & solid diamonds raining toward Neptune's core!${reward}`, 4.4);
        }
      });

      const dRoot = diaItem.root;
      // Sapphire-and-chrome containment basin & glowing rim ring
      addPart(dRoot, GEO.cyl, slateM, [0, 0.2, 0], { scale: [1.65, 0.4, 1.65] });
      addPart(dRoot, GEO.cyl, sapphireM, [0, 0.44, 0], { scale: [1.32, 0.12, 1.32] });
      addPart(dRoot, GEO.torusThin, cyanGlowM, [0, 0.56, 0], { scale: 1.62, rot: [Math.PI * 0.5, 0, 0] });

      // 3 angled sapphire-and-chrome crystal prism emitter towers
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const px = Math.cos(a) * 1.24, pz = Math.sin(a) * 1.24;
        addPart(dRoot, GEO.cyl, chromeM, [px, 1.45, pz], {
          scale: [0.11, 2.25, 0.11],
          rot: [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18]
        });
        addPart(dRoot, GEO.octa, sapphireM, [Math.cos(a) * 1.05, 2.65, Math.sin(a) * 1.05], {
          scale: [0.18, 0.34, 0.18]
        });
      }

      // Levitating central faceted diamond prism + twin chrome interferometer gimbals
      const diaCrystal = addPart(dRoot, GEO.octa, diamondHeroM, [0, 2.55, 0], { scale: [0.42, 0.68, 0.42] });
      state.diaCrystal = diaCrystal;
      const diaRingA = addPart(dRoot, GEO.torusThin, chromeM, [0, 2.55, 0], { scale: 0.92, rot: [0.45, 0, 0] });
      const diaRingB = addPart(dRoot, GEO.torusThin, cyanGlowM, [0, 2.55, 0], { scale: 0.76, rot: [-0.45, 0.6, 0] });
      state.diaRingA = diaRingA;
      state.diaRingB = diaRingB;

      // Converging prism laser burst assembly (3 emitter beams + vertical interferometer spire beam)
      const diaBeamGroup = new THREE.Group();
      const diaBeamMat = new THREE.MeshBasicMaterial({
        color: 0xc2fcff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const vBeam = addPart(diaBeamGroup, GEO.cyl, diaBeamMat, [0, 10.2, 0], { scale: [0.14, 15.5, 0.14] });
      vBeam.frustumCulled = false;
      const vCore = addPart(diaBeamGroup, GEO.cyl, diaBeamMat, [0, 10.2, 0], { scale: [0.38, 15.5, 0.38] });
      vCore.frustumCulled = false;
      const centerPt = new THREE.Vector3(0, 2.55, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const fromPt = new THREE.Vector3(Math.cos(a) * 1.05, 2.65, Math.sin(a) * 1.05);
        const dirV = centerPt.clone().sub(fromPt);
        const bMesh = new THREE.Mesh(GEO.cyl, diaBeamMat);
        bMesh.position.copy(fromPt).lerp(centerPt, 0.5);
        bMesh.scale.set(0.045, dirV.length(), 0.045);
        bMesh.quaternion.setFromUnitVectors(_up, dirV.normalize());
        diaBeamGroup.add(bMesh);
      }
      diaBeamGroup.visible = false;
      dRoot.add(diaBeamGroup);
      state.diaBeamGroup = diaBeamGroup;
      state.diaBeamMat = diaBeamMat;

      // 36 sparkling faceted octahedral diamonds raining into the containment ring (InstancedMesh)
      const nDia = 36;
      const diaInstMat = _makeFacetedDiamondInstMat(sunDir);
      const diaShowerInst = new THREE.InstancedMesh(GEO.octa, diaInstMat, nDia);
      diaShowerInst.frustumCulled = false;
      const diaShowerData = [];
      for (let i = 0; i < nDia; i++) {
        const ang = (i / nDia) * Math.PI * 2;
        const rad = 0.45 + (i % 4) * 0.28;
        const idle = i < 8;
        const dd = {
          x: Math.cos(ang) * rad,
          y: idle ? (0.95 + (i % 4) * 0.42) : -50,
          z: Math.sin(ang) * rad,
          vy: -4.5,
          spin: 2.2 + (i % 5) * 0.85,
          sc: 0.10 + (i % 4) * 0.042,
          ph: i * 0.72,
          idle,
          bounced: false
        };
        diaShowerData.push(dd);
        _pos.set(dd.x, dd.y, dd.z);
        _eul.set(0, dd.ph, 0);
        _quat.setFromEuler(_eul);
        _scl.set(dd.sc * 0.82, dd.sc * 1.38, dd.sc * 0.82);
        _m4.compose(_pos, _quat, _scl);
        diaShowerInst.setMatrixAt(i, _m4);
        // Subtle diamond dispersion tints (pure ice white, sapphire cyan, faint prism violet)
        const tint = i % 3 === 0 ? 0xffffff : (i % 3 === 1 ? 0x8ef6ff : 0xd4c8ff);
        diaShowerInst.setColorAt(i, colTmp.setHex(tint));
      }
      diaShowerInst.instanceMatrix.needsUpdate = true;
      if (diaShowerInst.instanceColor) diaShowerInst.instanceColor.needsUpdate = true;
      dRoot.add(diaShowerInst);
      state.diaShowerInst = diaShowerInst;
      state.diaShowerData = diaShowerData;

      // ======================================================================
      // 8. INTERACTABLE 3: RETROGRADE TRITON CRYO-PLUME & ADAMS-RING PHOTOMETER
      //    Located on outer Triton Observatory deck: x: -38.5, z: -16.5, y: 0
      // ======================================================================
      const tritonItem = helpers.addInteractable({
        id: 'triton_photometer',
        label: 'Triton Cryo-Photometer',
        badge: '🔭 Triton Cryo-Photometer',
        x: -38.5, z: -16.5, y: 0,
        color: 0xffa6d0,
        ringRadius: 1.8,
        radius: 6.8,
        autoRadius: 2.8,
        cooldown: 8.0,
        badgeY: 4.2,
        onTrigger({ surface: surf, state: st, helpers: h, firstTime }) {
          st.tritonPulseT = 3.8;
          _playTritonChord(h.audio);
          if (surf.fx) {
            _burstPos.set(-38.5, 2.3, -16.5);
            surf.fx.burst(_burstPos, {
              count: 28, speed: 6.0, size: 0.40, life: 0.85,
              colors: [0xffa6d0, 0x8cf4ff, 0xffffff]
            });
          }
          if (firstTime) h.awardCrystals(6);
          const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
          h.showBanner(`🔭 <b>Triton Cryo-Plume Locked!</b> Triton orbits Neptune backwards & erupts 8-km nitrogen geysers — a captured Kuiper Belt world!${reward}`, 4.4);
        }
      });

      const tRoot = tritonItem.root;
      const roseGlowM = new THREE.MeshBasicMaterial({ color: 0xffa6d0, transparent: true, opacity: 0.90 });
      addPart(tRoot, GEO.cyl, slateM, [0, 0.24, 0], { scale: [1.18, 0.48, 1.18] });
      addPart(tRoot, GEO.cyl, chromeM, [0, 1.02, 0], { scale: [0.22, 1.15, 0.22] });
      addPart(tRoot, GEO.torusThin, roseGlowM, [0, 0.5, 0], { scale: 1.14, rot: [Math.PI * 0.5, 0, 0] });

      // Optical barrel assembly physically aimed toward Triton in the 30-AU sky
      const aimDir = TRITON_POS.clone().sub(new THREE.Vector3(-38.5, 1.85, -16.5)).normalize();
      const barrelGroup = new THREE.Group();
      barrelGroup.position.set(0, 1.85, 0);
      barrelGroup.quaternion.setFromUnitVectors(_up, aimDir);
      addPart(barrelGroup, GEO.cyl, roseGoldM, [0, 0.45, 0], { scale: [0.30, 1.48, 0.30] });
      addPart(barrelGroup, GEO.cyl, slateM, [0, 0.15, 0], { scale: [0.36, 0.42, 0.36] });
      addPart(barrelGroup, GEO.cyl, chromeM, [0.24, 0.35, 0], { scale: [0.10, 1.12, 0.10] });
      addPart(barrelGroup, GEO.disc, roseGlowM, [0, 1.21, 0], { scale: 0.26, rot: [-Math.PI * 0.5, 0, 0] });
      const tritonReticle = addPart(barrelGroup, GEO.torusThin, roseGlowM, [0, 1.48, 0], { scale: 0.48, rot: [Math.PI * 0.5, 0, 0] });
      tRoot.add(barrelGroup);
      state.tritonReticle = tritonReticle;

      // Skyward photometric calibration beam locked onto Triton
      const beamLen = 210;
      const tritonBeamMat = new THREE.MeshBasicMaterial({
        color: 0xffb8dc,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const tritonBeam = new THREE.Mesh(GEO.cyl, tritonBeamMat);
      tritonBeam.position.set(0, 1.85, 0).addScaledVector(aimDir, beamLen * 0.5 + 1.2);
      tritonBeam.scale.set(0.085, beamLen, 0.085);
      tritonBeam.quaternion.setFromUnitVectors(_up, aimDir);
      tritonBeam.visible = false;
      tritonBeam.frustumCulled = false;
      tRoot.add(tritonBeam);
      state.tritonBeam = tritonBeam;
      state.tritonBeamMat = tritonBeamMat;

      // Ensure clamp is referenced cleanly for linting/runtime use
      state.clamp = clamp;
      return state;
    },

    update(dt, t, ctx) {
      const { surface, state, helpers } = ctx;
      if (!state) return;

      const reduced = helpers.isReducedMotion();
      const motionK = reduced ? 0.12 : 1.0;
      const clamp = state.clamp;

      // 1. High-speed methane-ice cirrus ribbons racing eastward along the supersonic jet stream
      const cList = state.cirrusData;
      const cInst = state.cirrusInst;
      for (let i = 0; i < cList.length; i++) {
        const c = cList[i];
        c.x += c.spd * motionK * dt;
        if (c.x > 158) c.x -= 316;
        const bob = Math.sin(t * 0.85 + c.ph) * (reduced ? 0.08 : 0.42);
        _pos.set(c.x, c.y + bob, c.z);
        _eul.set(-Math.PI * 0.5 + c.tilt, 0, 0);
        _quat.setFromEuler(_eul);
        _scl.set(c.len, c.wid, 1);
        _m4.compose(_pos, _quat, _scl);
        cInst.setMatrixAt(i, _m4);
      }
      cInst.instanceMatrix.needsUpdate = true;

      // 2. Triangular "Scooter" cloud overtaking the main cirrus deck
      const sc = state.scooterGroup;
      sc.position.x += (reduced ? 5.5 : 56.0) * dt;
      if (sc.position.x > 148) sc.position.x = -148;
      sc.position.y = 8.8 + Math.sin(t * 1.15) * (reduced ? 0.15 : 0.75);
      sc.position.z = -24 + Math.cos(t * 0.42) * (reduced ? 0.6 : 4.5);

      // 3. Supersonic 2,100 km/h wind-shear needles & sparkling ice-crystal motes
      const nList = state.needleData;
      const nInst = state.needleInst;
      for (let i = 0; i < nList.length; i++) {
        const n = nList[i];
        n.x += n.spd * motionK * dt;
        if (n.x > 125) n.x -= 250;
        _pos.set(n.x, n.y, n.z);
        _eul.set(n.roll, 0, 0);
        _quat.setFromEuler(_eul);
        _scl.set(n.len, n.wid, 1);
        _m4.compose(_pos, _quat, _scl);
        nInst.setMatrixAt(i, _m4);
      }
      nInst.instanceMatrix.needsUpdate = true;

      const mPos = state.motePos;
      const mSpd = state.moteSpd;
      const mAttr = state.moteGeo.attributes.position;
      for (let i = 0; i < mSpd.length; i++) {
        let x = mPos[i * 3] + mSpd[i] * motionK * dt;
        if (x > 85) x -= 170;
        mPos[i * 3] = x;
      }
      mAttr.needsUpdate = true;

      // 4. Churning Great Dark Spot anticyclone & bright-white methane companion clouds
      state.gdsMat.uniforms.uPhase.value += dt * (reduced ? 0.15 : 0.95);
      const compList = state.compData;
      const compInst = state.compInst;
      for (let i = 0; i < compList.length; i++) {
        const cp = compList[i];
        const a = cp.a0 + t * cp.angSpd * motionK;
        const cx = Math.cos(a) * cp.rx;
        const cz = Math.sin(a) * cp.rz;
        const cy = cp.py + Math.sin(t * 1.4 + cp.ph) * (reduced ? 0.08 : 0.35);
        _pos.set(cx, cy, cz);
        _eul.set(-Math.PI * 0.5, 0, -a + Math.PI * 0.5);
        _quat.setFromEuler(_eul);
        _scl.set(cp.sx, cp.sz, 1);
        _m4.compose(_pos, _quat, _scl);
        compInst.setMatrixAt(i, _m4);
      }
      compInst.instanceMatrix.needsUpdate = true;

      // 5. Retrograde Triton spin, cryo-plume shimmer & dusky Adams Ring Arcs drift
      state.tritonMesh.rotation.y -= dt * (reduced ? 0.004 : 0.022); // Retrograde rotation!
      state.adamsMat.uniforms.uPhase.value += dt * (reduced ? 0.008 : 0.045);

      let tritonBoost = 0;
      if (state.tritonPulseT > 0) {
        state.tritonPulseT = Math.max(0, state.tritonPulseT - dt);
        const u = state.tritonPulseT / 3.8;
        tritonBoost = Math.sin(u * Math.PI);
        state.tritonBeam.visible = true;
        state.tritonBeamMat.opacity = tritonBoost * 0.62;
      } else if (state.tritonBeam.visible) {
        state.tritonBeam.visible = false;
      }
      state.tritonMat.uniforms.uGlowBoost.value = tritonBoost;
      state.tritonHaloMat.opacity = 0.52 + 0.08 * Math.sin(t * 1.6) + tritonBoost * 0.38;
      const haloSc = 48.5 + Math.sin(t * 1.4) * 1.4 + tritonBoost * 10.0;
      state.tritonHalo.scale.set(haloSc, haloSc, 1);
      state.plumeMat.opacity = 0.36 + 0.08 * Math.sin(t * 2.1) + tritonBoost * 0.45;
      state.adamsMat.uniforms.uPulse.value = tritonBoost;
      if (state.tritonReticle) {
        state.tritonReticle.rotation.z = t * (reduced ? 0.3 : (1.1 + tritonBoost * 3.5));
      }

      // 6. Supersonic Jet-Stream Wind Tunnel & Mach-1.7 Slipstream Boost Vent
      const boostActive = state.windBoostT > 0;
      const boostSpin = boostActive ? 2.6 : 1.0;
      const spinBase = reduced ? 1.8 : 9.5;
      state.turbineRotor.rotation.x += dt * spinBase * boostSpin;
      state.anemometerRotor.rotation.y += dt * (spinBase * 0.92) * boostSpin;

      if (boostActive) {
        state.windBoostT = Math.max(0, state.windBoostT - dt);
        const u = state.windBoostT / 2.85;
        const env = clamp(Math.sin(u * Math.PI) * 1.35, 0, 1);
        state.slipCone.visible = true;
        state.slipConeMat.uniforms.uPhase.value += dt * (reduced ? 0.5 : 2.8);
        state.slipConeMat.uniforms.uBoost.value = env * 0.88;
        state.slipRingMat.opacity = env * 0.85;

        for (let i = 0; i < state.slipRings.length; i++) {
          const sr = state.slipRings[i];
          sr.visible = true;
          const phase = ((t * (reduced ? 0.45 : 2.2) + i / 3) % 1);
          sr.position.y = 0.8 + phase * 10.2;
          sr.scale.setScalar(0.85 + phase * 1.25);
        }

        // Apply buoyant vertical slipstream updraft while astronaut is near the vent & over Hub deck
        if (state.windBoostT > 0.45 && surface.pos) {
          const dVent = Math.hypot(surface.pos.x - (-11), surface.pos.z - 7);
          const onHub = Math.hypot(surface.pos.x, surface.pos.z - 14) < 16.0;
          if (dVent < 6.8 && onHub) {
            const hTaper = clamp(1 - Math.max(0, surface.pos.y - 2.2) / 7.2, 0.0, 1.0);
            const distK = clamp(1 - dVent / 7.5, 0.35, 1.0);
            const lift = ((reduced ? 6.8 : 10.6) * hTaper + 1.9) * distK * env;
            surface.updraft = Math.max(surface.updraft || 0, lift);
          }
        }

        state.windPuffAcc += dt;
        if (state.windPuffAcc > 0.24 && surface.fx) {
          state.windPuffAcc = 0;
          _burstPos.set(-11, 1.2 + (1 - u) * 3.5, 7);
          surface.fx.burst(_burstPos, _WIND_PUFF_OPTS);
        }
      } else if (state.slipCone.visible) {
        state.slipCone.visible = false;
        for (let i = 0; i < state.slipRings.length; i++) {
          state.slipRings[i].visible = false;
        }
      }

      // 7. Deep-Mantle Diamond-Rain Laser Interferometer & 36-Diamond Octahedral Shower
      const diaActive = state.diamondShowerT > 0;
      const diaK = diaActive ? 2.5 : 1.0;
      state.diaCrystal.rotation.y += dt * (reduced ? 0.35 : 1.6) * diaK;
      state.diaCrystal.position.y = 2.55 + Math.sin(t * 2.4) * (reduced ? 0.04 : 0.14);
      state.diaRingA.rotation.z += dt * (reduced ? 0.25 : 1.35) * diaK;
      state.diaRingB.rotation.y -= dt * (reduced ? 0.3 : 1.75) * diaK;

      if (diaActive) {
        state.diamondShowerT = Math.max(0, state.diamondShowerT - dt);
        const u = state.diamondShowerT / 4.2;
        const beamEnv = u > 0.62 ? clamp((u - 0.62) / 0.38, 0, 1) : clamp(u * 0.45, 0, 0.25);
        state.diaBeamGroup.visible = beamEnv > 0.02;
        state.diaBeamMat.opacity = beamEnv * 0.85;
      } else if (state.diaBeamGroup.visible) {
        state.diaBeamGroup.visible = false;
      }

      const dList = state.diaShowerData;
      const dInst = state.diaShowerInst;
      for (let i = 0; i < dList.length; i++) {
        const d = dList[i];
        let sx = d.sc * 0.82, sy = d.sc * 1.38, sz = d.sc * 0.82;
        if (diaActive) {
          d.y += d.vy * (reduced ? 0.35 : 1.0) * dt;
          if (d.y < 0.64) {
            if (!d.bounced) {
              d.bounced = true;
              d.y = 0.64;
              d.vy = Math.abs(d.vy) * 0.32;
            } else {
              d.y = 0.64;
              d.vy = 0;
            }
          } else if (d.bounced) {
            d.vy -= 9.5 * dt;
          }
          // Fade scale gently out at end of shower
          const fade = clamp(state.diamondShowerT / 0.85, 0, 1);
          const scK = d.idle ? Math.max(fade, 0.72) : fade;
          sx *= scK; sy *= scK; sz *= scK;
        } else if (d.idle) {
          d.y = 0.95 + (i % 4) * 0.42 + Math.sin(t * 2.2 + d.ph) * 0.16;
          sx *= 0.72; sy *= 0.72; sz *= 0.72;
        } else {
          d.y = -50;
          sx = 0.0001; sy = 0.0001; sz = 0.0001;
        }
        _pos.set(d.x, d.y, d.z);
        _eul.set(t * d.spin * 0.4 + d.ph, t * d.spin + d.ph, d.ph * 0.5);
        _quat.setFromEuler(_eul);
        _scl.set(sx, sy, sz);
        _m4.compose(_pos, _quat, _scl);
        dInst.setMatrixAt(i, _m4);
      }
      dInst.instanceMatrix.needsUpdate = true;
    }
  });
})();
