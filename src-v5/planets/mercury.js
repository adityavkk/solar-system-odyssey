// ============================================================================
// planets/mercury.js — Dedicated Rich Surface Module for Mercury
// Grounded in NASA MESSENGER & ESA/JAXA BepiColombo scientific observations:
//   • Primordial graphite-rich dark regolith, micro-craters & Caloris shock-melt
//   • Flat-floored bright pale-cyan "Mercury Hollows" (volatile sulfide sublimation)
//   • Blazing ~3× oversized Sun corona glare + anti-solar 589 nm sodium exosphere
//   • BepiColombo / MESSENGER ceramic-shielded probe diorama + BELA altimeter
//   • Interactive Terminator Thermal-Gradient Scanner (+430 °C ↔ −180 °C)
//   • Interactive Mercury Hollows Volatile Sublimation Spectrometer Lab
//   • Passive Active Thermal Suit Telemetry when entering permanent polar shadow
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Geological Layout Constants (verified clear of spawn, base, ship, ----
  //     Caloris Basin (0,-40), Discovery Rupes (-34,-14), Polar Ice (34,-12),
  //     existing Solar Flux Station (7.2, 4.2), thermal vents & jump arc) ----
  const POLAR_ICE = { x: 34, z: -12, r: 14 };
  const CALORIS = { x: 0, z: -40, r: 23 };

  // 5 clustered flat-floored Mercury Hollows (bright pale-blue sublimation pits)
  const HOLLOWS = [
    { x: -26, z: 4,  r: 5.8, depth: 1.35, phase: 0.25, primary: true },
    { x: -32, z: 18, r: 7.2, depth: 1.62, phase: 1.45, primary: false },
    { x: -19, z: 26, r: 5.6, depth: 1.32, phase: 2.75, primary: false },
    { x: -44, z: 24, r: 5.4, depth: 1.24, phase: 4.10, primary: false },
    { x: 26,  z: 18, r: 6.4, depth: 1.44, phase: 5.05, primary: false }
  ];

  // Crisp secondary graphite-crust micro-crater dimples in clear outer plains
  const MICRO_CRATERS = [
    { x: 14,  z: -20, r: 3.6, depth: 0.62 },
    { x: -12, z: -20, r: 4.1, depth: 0.72 },
    { x: 26,  z: 4,   r: 3.4, depth: 0.56 },
    { x: 40,  z: 8,   r: 4.5, depth: 0.78 },
    { x: -12, z: 32,  r: 3.9, depth: 0.66 },
    { x: 12,  z: 34,  r: 4.2, depth: 0.70 },
    { x: 38,  z: 28,  r: 4.8, depth: 0.82 },
    { x: -46, z: 14,  r: 3.5, depth: 0.58 },
    { x: 22,  z: -32, r: 4.4, depth: 0.74 },
    { x: -24, z: -32, r: 4.0, depth: 0.68 }
  ];

  // Existing Mercury thermal vents (from 06e-surface-toys.js) kept clear
  const VENTS = [[16, -14], [-18, -6], [10, -28]];

  // Interactive station coordinates
  const THERMAL_POS = { x: 20, z: -2 };
  const HOLLOW_LAB_POS = { x: -20, z: 2 };
  const BEPI_POS = { x: 3, z: -9 };

  // Module-level shared geometries (initialized lazily & protected with markShared)
  let _sharedGeos = null;
  function _getSharedGeos(markSharedFn) {
    if (_sharedGeos) return _sharedGeos;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);
    // Thermal scanner sweeping laser fan wedge extending along +Z
    const fanGeo = new THREE.BufferGeometry();
    const fanPos = new Float32Array([
      0, 0, 0,   -1.8, -3.4, 16.5,    1.8, -3.4, 16.5,
      0, 0, 0,    1.8, -3.4, 16.5,    0.9,  1.2, 16.5,
      0, 0, 0,    0.9,  1.2, 16.5,   -0.9,  1.2, 16.5,
      0, 0, 0,   -0.9,  1.2, 16.5,   -1.8, -3.4, 16.5
    ]);
    const fanUv = new Float32Array([
      0.5, 0,   0, 1,   1, 1,
      0.5, 0,   1, 1,   1, 1,
      0.5, 0,   1, 1,   0, 1,
      0.5, 0,   0, 1,   0, 1
    ]);
    fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(fanPos, 3));
    fanGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fanUv, 2));
    fanGeo.computeVertexNormals();

    _sharedGeos = {
      fan: ms(fanGeo),
      ringThin: ms(new THREE.RingGeometry(0.84, 1.0, 44)),
      ringWide: ms(new THREE.RingGeometry(0.68, 1.0, 40)),
      dishCap: ms(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42)),
      solarWing: ms(new THREE.BoxGeometry(1, 0.05, 0.56)),
      shieldPlate: ms(new THREE.BoxGeometry(1, 1, 0.08))
    };
    return _sharedGeos;
  }

  function _hollowRadiusMod(ang, phase) {
    return 1.0 + 0.08 * Math.sin(ang * 3.0 + phase) + 0.05 * Math.cos(ang * 5.0 - phase * 1.3);
  }

  // Smooth step utility (avoid allocations, inline math)
  function _smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // ==========================================================================
  // 1. Geological Sculpting: Hollows, Caloris Shock-Melt & Graphite Dimples
  // ==========================================================================
  function heightOffset(x, z, baseH, spec) {
    let delta = 0;

    // A) Flat-floored terraced Mercury Hollow depressions with bright raised rim lips
    for (let i = 0; i < HOLLOWS.length; i++) {
      const h = HOLLOWS[i];
      const dx = x - h.x;
      const dz = z - h.z;
      const d = Math.hypot(dx, dz);
      const maxR = h.r * 1.45;
      if (d < maxR) {
        const ang = Math.atan2(dz, dx);
        const effR = h.r * _hollowRadiusMod(ang, h.phase);
        const u = d / effR;
        if (u < 1.35) {
          // Flat floor inside u < 0.72, steep terraced scarp wall 0.72..0.95
          const floorMask = 1.0 - _smoothstep(0.66, 0.94, u);
          // Subtle inner bench terrace around u ~ 0.78
          const bench = Math.exp(-Math.pow((u - 0.79) / 0.07, 2)) * 0.16 * h.depth;
          // Delicate raised halo scarp rim around u ~ 1.04
          const rim = Math.exp(-Math.pow((u - 1.04) / 0.14, 2)) * 0.30 * h.depth;
          delta += -h.depth * floorMask + bench + rim;
        }
      }
    }

    // B) Jagged concentric shock-melt ridges along Caloris Basin outer apron
    const dCal = Math.hypot(x - CALORIS.x, z - CALORIS.z);
    if (dCal > 23.5 && dCal < 45.0) {
      const env = _smoothstep(23.5, 27.0, dCal) * (1.0 - _smoothstep(38.0, 45.0, dCal));
      // Fade cleanly away from Polar Ice Crater, Discovery Rupes & BepiColombo perch
      const dPol = Math.hypot(x - POLAR_ICE.x, z - POLAR_ICE.z);
      const dBepi = Math.hypot(x - BEPI_POS.x, z - BEPI_POS.z);
      const safeMask = _smoothstep(16.0, 22.0, dPol) * _smoothstep(4.5, 9.0, dBepi);
      const angC = Math.atan2(z - CALORIS.z, x - CALORIS.x);
      const nFn = typeof fbm2 === 'function' ? fbm2(x * 0.11, z * 0.11, 2) : 0;
      const wave = Math.sin((dCal - 24.0) * 0.85 + nFn * 2.4);
      const jagged = Math.abs(wave) * (0.65 + 0.35 * Math.sin(angC * 11.0 + dCal * 0.25));
      delta += (jagged * 0.82 - 0.22) * env * safeMask;
    }

    // C) Crisp graphite-crust micro-crater dimples in clear outer regolith
    for (let i = 0; i < MICRO_CRATERS.length; i++) {
      const c = MICRO_CRATERS[i];
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.r * 1.45) {
        const u = d / c.r;
        const bowl = u < 0.92 ? -c.depth * Math.pow(Math.cos((u / 0.92) * Math.PI * 0.5), 0.85) : 0;
        const rim = Math.exp(-Math.pow((u - 0.98) / 0.18, 2)) * (c.depth * 0.34);
        delta += bowl + rim;
      }
    }

    // D) Subtle fine graphite-regolith micro-roughness outside landing zone
    if (typeof noise2 === 'function') {
      const micro = noise2(x * 0.26, z * 0.26) * 0.14;
      delta += micro;
    }

    return delta;
  }

  // ==========================================================================
  // 2. Sky & Lighting Calibration (Harsh Vacuum Sun vs Graphite Bounce)
  // ==========================================================================
  function onEnterSky(surface, helpers) {
    // Authentic low-albedo charcoal-graphite ground bounce contrasted against blazing Sun
    if (typeof GLOBAL_GROUND_COL !== 'undefined' && GLOBAL_GROUND_COL.value) {
      GLOBAL_GROUND_COL.value.setHex(0x6c6966);
    }
    if (surface.sunL) {
      surface.sunL.color.setHex(0xfff9ee);
      surface.sunL.intensity = 2.90;
    }
    if (surface.hemi) {
      surface.hemi.color.setHex(0x161d2e);
      surface.hemi.groundColor.setHex(0x686562);
      surface.hemi.intensity = 1.58;
    }
  }

  // ==========================================================================
  // Helper: Terrain-Conforming Organic Hollow Floor & Bright-Cyan Halo Mesh
  // ==========================================================================
  function _buildHollowMesh(h, helpers, isPrimary) {
    const radialSegs = 32;
    const ringFracs = [0.0, 0.38, 0.68, 0.84, 0.98, 1.15];
    const verts = [];
    const uvs = [];
    const indices = [];

    // Ring 0 is single center vertex; outer rings have radialSegs vertices each
    const cy = helpers.getGroundY(h.x, h.z) + 0.085;
    verts.push(h.x, cy, h.z);
    uvs.push(0.0, 0.0);

    for (let ri = 1; ri < ringFracs.length; ri++) {
      const u = ringFracs[ri];
      for (let si = 0; si < radialSegs; si++) {
        const ang = (si / radialSegs) * Math.PI * 2;
        const r = h.r * _hollowRadiusMod(ang, h.phase) * u;
        const vx = h.x + Math.cos(ang) * r;
        const vz = h.z + Math.sin(ang) * r;
        const lift = u < 0.72 ? 0.085 : (u < 0.96 ? 0.11 : 0.06);
        const vy = helpers.getGroundY(vx, vz) + lift;
        verts.push(vx, vy, vz);
        uvs.push(u, ang / (Math.PI * 2));
      }
    }

    // Center fan triangles
    for (let si = 0; si < radialSegs; si++) {
      const next = (si + 1) % radialSegs;
      indices.push(0, 1 + next, 1 + si);
    }
    // Concentric quads
    for (let ri = 1; ri < ringFracs.length - 1; ri++) {
      const baseA = 1 + (ri - 1) * radialSegs;
      const baseB = 1 + ri * radialSegs;
      for (let si = 0; si < radialSegs; si++) {
        const next = (si + 1) % radialSegs;
        indices.push(baseA + si, baseA + next, baseB + next);
        indices.push(baseA + si, baseB + next, baseB + si);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPhase: { value: h.phase },
        uPrimary: { value: isPrimary ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPulse;
        uniform float uPhase;
        uniform float uPrimary;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float h21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = h21(i);
          float b = h21(i + vec2(1.0, 0.0));
          float c = h21(i + vec2(0.0, 1.0));
          float d = h21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          float u = vUv.x;
          float ang = vUv.y * 6.2831853;
          vec2 wp = vWorldPos.xz * 0.55;
          float n1 = vnoise(wp + vec2(uPhase, -uPhase * 0.7));
          float n2 = vnoise(wp * 2.7 - vec2(uTime * 0.04, uPhase));
          float veins = smoothstep(0.46, 0.72, abs(n1 - n2) * 2.1);

          // Authentic MESSENGER enhanced-color Mercury Hollow palette:
          // high-reflectance pale-blue/white flat floor + intense cyan etched rim halo
          vec3 floorCol = mix(vec3(0.76, 0.93, 0.99), vec3(0.92, 0.98, 1.0), n1 * 0.65 + 0.35);
          vec3 rimCol = vec3(0.42, 0.88, 1.0);
          vec3 sulfideCol = vec3(0.55, 0.97, 1.0);

          float floorMask = 1.0 - smoothstep(0.68, 0.88, u);
          float scarpBand = exp(-pow((u - 0.86) / 0.10, 2.0));
          float outerHalo = exp(-pow((u - 1.02) / 0.11, 2.0)) * 0.55;

          // Subtle crystalline sublimation shimmer across floor
          float shimmer = 0.88 + 0.12 * sin(uTime * 2.2 + ang * 4.0 + n1 * 6.0);
          // Radial spectrometer fluorescence ripple when Hollows Lab triggers
          float wave = 0.5 + 0.5 * sin(u * 18.0 - uTime * 7.5);
          float pulseBoost = uPulse * (0.45 + 0.55 * wave);

          vec3 col = mix(rimCol, floorCol, floorMask);
          col = mix(col, sulfideCol, veins * 0.34 * floorMask);
          col += vec3(0.35, 0.85, 1.0) * scarpBand * (0.42 + pulseBoost * 0.95);
          col += vec3(0.45, 0.92, 1.0) * pulseBoost * (0.55 + 0.45 * uPrimary);
          col *= shimmer;

          float alpha = clamp(floorMask * 0.86 + scarpBand * 0.72 + outerHalo, 0.0, 0.96);
          alpha *= (1.0 - smoothstep(0.98, 1.15, u));
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    return { mesh, mat };
  }

  // ==========================================================================
  // Helper: Consolidated Volatile-Sublimation Vapor Motes across all Hollows
  // ==========================================================================
  function _buildHollowVaporPoints(helpers) {
    const rng = helpers.makeRng(7719);
    const perHollow = 48;
    const total = HOLLOWS.length * perHollow;
    const pos = new Float32Array(total * 3);
    const seed = new Float32Array(total * 4); // x: phase, y: speed, z: height, w: isPrimary

    let idx = 0;
    for (let hi = 0; hi < HOLLOWS.length; hi++) {
      const h = HOLLOWS[hi];
      for (let i = 0; i < perHollow; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * h.r * 0.78 * _hollowRadiusMod(ang, h.phase);
        const px = h.x + Math.cos(ang) * rad;
        const pz = h.z + Math.sin(ang) * rad;
        const py = helpers.getGroundY(px, pz) + 0.14;
        pos[idx * 3] = px;
        pos[idx * 3 + 1] = py;
        pos[idx * 3 + 2] = pz;
        seed[idx * 4] = rng();
        seed[idx * 4 + 1] = 0.22 + rng() * 0.28;
        seed[idx * 4 + 2] = 2.0 + rng() * 2.6;
        seed[idx * 4 + 3] = h.primary ? 1.0 : 0.0;
        idx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0 },
        uMotion: { value: 1.0 }
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uBoost;
        uniform float uMotion;
        varying float vAlpha;
        varying float vPrimary;
        void main() {
          float isPrim = aSeed.w;
          float boost = isPrim * uBoost;
          float rate = aSeed.y * (1.0 + boost * 1.45) * uMotion;
          float u = fract(aSeed.x + uTime * rate);
          float h = u * aSeed.z * (1.0 + boost * 1.65);
          float swirl = uTime * (0.9 + boost * 1.6) * uMotion + aSeed.x * 6.2831;
          float drift = (0.18 + u * 0.48) * (1.0 + boost * 0.4);
          vec3 p = position + vec3(cos(swirl) * drift, h, sin(swirl) * drift);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = (12.0 + 10.0 * (1.0 - u)) * (1.0 + boost * 0.65);
          gl_PointSize = clamp(sz * (18.0 / max(-mv.z, 1.5)), 2.0, 26.0);
          vAlpha = sin(u * 3.14159) * (0.48 + boost * 0.48);
          vPrimary = boost;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vPrimary;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = pow(1.0 - d * 2.0, 1.85);
          vec3 col = mix(vec3(0.58, 0.93, 1.0), vec3(0.88, 0.99, 1.0), soft * 0.6 + vPrimary * 0.35);
          gl_FragColor = vec4(col, soft * vAlpha);
        }
      `
    });

    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 4;
    return { pts, mat };
  }

  // ==========================================================================
  // Helper: Blazing 3× Oversized Sun Corona & Anti-Solar Sodium Exosphere Glow
  // ==========================================================================
  function _buildSunAndSodiumExosphere(surface, group, helpers) {
    const sunDir = surface.sunDir ? surface.sunDir.clone().normalize() : new THREE.Vector3(0.44, 0.47, -0.76).normalize();

    // 1) Anti-solar golden-amber 589 nm Sodium Exosphere horizon luminescence
    const exoGeo = new THREE.CylinderGeometry(246, 246, 74, 56, 1, true);
    const exoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uAntiSunXZ: { value: new THREE.Vector3(-sunDir.x, 0, -sunDir.z).normalize() },
        uTime: { value: 0 }
      },
      vertexShader: `
        varying vec3 vDir;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uAntiSunXZ;
        uniform float uTime;
        varying vec3 vDir;
        varying vec2 vUv;
        void main() {
          vec3 horizDir = normalize(vec3(vDir.x, 0.0, vDir.z));
          // Concentrated along the anti-solar horizon (sodium tail pushed by solar radiation pressure)
          float antiAlign = max(dot(horizDir, uAntiSunXZ), 0.0);
          float tailArc = pow(antiAlign, 2.2);
          // Delicate vertical feathering from horizon upward into deep obsidian sky
          float yFade = smoothstep(0.02, 0.28, vUv.y) * (1.0 - smoothstep(0.28, 0.96, vUv.y));
          // Subtle sodium-tail streaming striations
          float stream = 0.84 + 0.16 * sin(vUv.x * 38.0 - uTime * 0.45 + vUv.y * 5.0);
          float alpha = tailArc * yFade * stream * 0.26;
          if (alpha < 0.003) discard;
          // Authentic 589 nm sodium D-line golden-amber glow fading to warm copper aloft
          vec3 col = mix(vec3(1.0, 0.68, 0.24), vec3(1.0, 0.46, 0.14), vUv.y * 0.75);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const exoBand = new THREE.Mesh(exoGeo, exoMat);
    exoBand.position.y = 14;
    exoBand.renderOrder = -6;
    group.add(exoBand);

    // 2) Blazing 3× Sun extra inner photosphere bloom & anamorphic solar glare streak
    const flareTex = helpers.makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.5;
      // Intense inner photosphere halo
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 124);
      rg.addColorStop(0.0, 'rgba(255,255,248,1.0)');
      rg.addColorStop(0.18, 'rgba(255,242,200,0.88)');
      rg.addColorStop(0.45, 'rgba(255,198,96,0.34)');
      rg.addColorStop(0.76, 'rgba(255,146,44,0.09)');
      rg.addColorStop(1.0, 'rgba(255,120,20,0.0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
      // Subtle crisp horizontal solar flare streak
      const lg = ctx.createLinearGradient(0, cy, w, cy);
      lg.addColorStop(0.0, 'rgba(255,230,175,0.0)');
      lg.addColorStop(0.35, 'rgba(255,238,195,0.28)');
      lg.addColorStop(0.5, 'rgba(255,255,245,0.68)');
      lg.addColorStop(0.65, 'rgba(255,238,195,0.28)');
      lg.addColorStop(1.0, 'rgba(255,230,175,0.0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, cy - 6, w, 12);
    });
    const sunFlareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const sunFlare = new THREE.Sprite(sunFlareMat);
    sunFlare.position.copy(sunDir).multiplyScalar(230);
    sunFlare.scale.set(168, 92, 1);
    sunFlare.renderOrder = -4;
    group.add(sunFlare);

    return { exoMat, sunFlare, sunFlareMat };
  }

  // ==========================================================================
  // Helper: Merged Sunlit Heat-Haze Shimmer Planes (1 draw call!)
  // ==========================================================================
  function _buildHeatHazeMesh(helpers) {
    const spots = [
      { x: -8,  z: -2,  w: 10.5, h: 3.4, rot: 0.35 },
      { x: 12,  z: -8,  w: 11.0, h: 3.6, rot: -0.45 },
      { x: -4,  z: -18, w: 12.0, h: 3.8, rot: 0.15 },
      { x: 14,  z: 10,  w: 9.5,  h: 3.2, rot: 0.72 },
      { x: -16, z: -15, w: 10.0, h: 3.5, rot: -0.25 },
      { x: 6,   z: -24, w: 12.5, h: 4.0, rot: 0.55 },
      { x: -12, z: 20,  w: 10.5, h: 3.3, rot: -0.62 },
      { x: 24,  z: 10,  w: 10.0, h: 3.4, rot: 0.22 },
      { x: -24, z: -12, w: 9.8,  h: 3.2, rot: 0.85 },
      { x: 16,  z: -24, w: 11.2, h: 3.6, rot: -0.35 }
    ];

    const pos = [];
    const uv = [];
    const phase = [];
    const idx = [];

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const gy = helpers.getGroundY(s.x, s.z);
      const ca = Math.cos(s.rot);
      const sa = Math.sin(s.rot);
      const hw = s.w * 0.5;
      const baseV = i * 4;

      // 4 corners of vertical shimmer plane standing just above sunlit graphite ground
      pos.push(
        s.x - ca * hw, gy + 0.15,        s.z - sa * hw,
        s.x + ca * hw, gy + 0.15,        s.z + sa * hw,
        s.x + ca * hw, gy + 0.15 + s.h,  s.z + sa * hw,
        s.x - ca * hw, gy + 0.15 + s.h,  s.z - sa * hw
      );
      uv.push(0, 0,  1, 0,  1, 1,  0, 1);
      const ph = i * 1.37;
      phase.push(ph, ph, ph, ph);
      idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    geo.setIndex(idx);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMotion: { value: 1.0 }
      },
      vertexShader: `
        attribute float aPhase;
        varying vec2 vUv;
        varying float vPhase;
        void main() {
          vUv = uv;
          vPhase = aPhase;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMotion;
        varying vec2 vUv;
        varying float vPhase;
        void main() {
          float edgeX = sin(vUv.x * 3.14159);
          float edgeY = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
          float t = uTime * uMotion;
          float w1 = sin(vUv.x * 16.0 + vUv.y * 9.0 - t * 2.6 + vPhase);
          float w2 = cos(vUv.x * 23.0 - vUv.y * 13.0 - t * 3.4 - vPhase * 1.4);
          float ripple = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
          float alpha = edgeX * edgeY * pow(ripple, 2.2) * 0.085;
          if (alpha < 0.003) discard;
          vec3 col = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.96, 0.86), vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    return { mesh, mat };
  }

  // ==========================================================================
  // Helper: Instanced Graphite-Rich Breccia & Shock-Melt Ejecta Clasts
  // ==========================================================================
  function _buildInstancedMercuryRocks(surface, group, helpers) {
    const rng = helpers.makeRng(4093);
    const fogCfg = {
      color: surface.spec?.fogColor ?? 0x050712,
      near: surface.spec?.fogNear ?? 130,
      far: surface.spec?.fogFar ?? 410
    };

    const isSafeRockSpot = (x, z) => {
      if (!helpers.isClear(x, z, 6.2)) return false;
      // Keep clear of station spots and jump arc
      if (Math.hypot(x - THERMAL_POS.x, z - THERMAL_POS.z) < 9.5) return false;
      if (Math.hypot(x - HOLLOW_LAB_POS.x, z - HOLLOW_LAB_POS.z) < 5.5) return false;
      if (Math.hypot(x - BEPI_POS.x, z - BEPI_POS.z) < 5.8) return false;
      if (Math.hypot(x - (-13.1), z - (-1.1)) < 7.5) return false; // gravity jump arc corridor
      for (let i = 0; i < VENTS.length; i++) {
        if (Math.hypot(x - VENTS[i][0], z - VENTS[i][1]) < 4.5) return false;
      }
      // Keep flat Hollow floors uncluttered (allow rocks right outside rims)
      for (let i = 0; i < HOLLOWS.length; i++) {
        if (Math.hypot(x - HOLLOWS[i].x, z - HOLLOWS[i].z) < HOLLOWS[i].r * 0.98) return false;
      }
      return true;
    };

    const posV = new THREE.Vector3();
    const sclV = new THREE.Vector3();
    const rotE = new THREE.Euler();
    const quat = new THREE.Quaternion();
    const mat4 = new THREE.Matrix4();
    const col = new THREE.Color();

    // 1) Dark charcoal-graphite impact breccia boulders
    const brecciaTarget = 84;
    const brecciaMat = helpers.rockInstancedMat(0x504e52, { fog: fogCfg });
    const breccia = new THREE.InstancedMesh(helpers.GEO.dodeca, brecciaMat, brecciaTarget);
    let bCount = 0;
    for (let tries = 0; tries < 420 && bCount < brecciaTarget; tries++) {
      const ang = rng() * Math.PI * 2;
      const rad = 16 + Math.sqrt(rng()) * 56;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad - 8;
      if (!isSafeRockSpot(x, z)) continue;
      const y = helpers.getGroundY(x, z);
      const sx = 0.36 + rng() * 0.88;
      const sy = sx * (0.45 + rng() * 0.42);
      const sz = sx * (0.72 + rng() * 0.52);
      posV.set(x, y + sy * 0.32 - 0.12, z);
      rotE.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
      quat.setFromEuler(rotE);
      sclV.set(sx, sy, sz);
      mat4.compose(posV, quat, sclV);
      breccia.setMatrixAt(bCount, mat4);
      const shade = 0.64 + rng() * 0.48;
      col.setRGB(shade * 0.96, shade * 0.95, shade * 1.02);
      breccia.setColorAt(bCount, col);
      bCount++;
    }
    breccia.count = bCount;
    breccia.instanceMatrix.needsUpdate = true;
    if (breccia.instanceColor) breccia.instanceColor.needsUpdate = true;
    breccia.computeBoundingSphere();
    group.add(breccia);

    // 2) Pale shock-melt slabs & bright ray-ejecta crystalline clasts (clustered near Caloris apron & Hollows)
    const meltTarget = 62;
    const meltMat = helpers.rockInstancedMat(0xbdb9b2, { fog: fogCfg });
    const melt = new THREE.InstancedMesh(helpers.GEO.octa, meltMat, meltTarget);
    let mCount = 0;
    for (let tries = 0; tries < 420 && mCount < meltTarget; tries++) {
      let x, z;
      if (mCount < 34) {
        // Caloris outer shock-melt ejecta apron
        const a = rng() * Math.PI * 2;
        const r = 24.5 + rng() * 19.0;
        x = CALORIS.x + Math.cos(a) * r;
        z = CALORIS.z + Math.sin(a) * r;
      } else {
        // Bright excavated rim clasts around Hollows field
        const h = HOLLOWS[mCount % HOLLOWS.length];
        const a = rng() * Math.PI * 2;
        const r = h.r * (1.06 + rng() * 0.42);
        x = h.x + Math.cos(a) * r;
        z = h.z + Math.sin(a) * r;
      }
      if (!isSafeRockSpot(x, z)) continue;
      const y = helpers.getGroundY(x, z);
      const sx = 0.28 + rng() * 0.68;
      const sy = sx * (0.28 + rng() * 0.30);
      const sz = sx * (0.65 + rng() * 0.65);
      posV.set(x, y + sy * 0.28 - 0.08, z);
      rotE.set((rng() - 0.5) * 0.6, rng() * 6.28, (rng() - 0.5) * 0.6);
      quat.setFromEuler(rotE);
      sclV.set(sx, sy, sz);
      mat4.compose(posV, quat, sclV);
      melt.setMatrixAt(mCount, mat4);
      const nearHollow = mCount >= 34;
      const lum = 0.84 + rng() * 0.28;
      if (nearHollow) col.setRGB(lum * 0.84, lum * 0.98, Math.min(1.18, lum * 1.12));
      else col.setRGB(lum * 1.02, lum * 0.99, lum * 0.94);
      melt.setColorAt(mCount, col);
      mCount++;
    }
    melt.count = mCount;
    melt.instanceMatrix.needsUpdate = true;
    if (melt.instanceColor) melt.instanceColor.needsUpdate = true;
    melt.computeBoundingSphere();
    group.add(melt);
  }

  // ==========================================================================
  // Helper: BepiColombo / MESSENGER Thermal-Shielded Probe Diorama (Interactable)
  // ==========================================================================
  function _buildBepiColomboProbe(surface, helpers, geos, state) {
    const sunDir = surface.sunDir ? surface.sunDir.clone().normalize() : new THREE.Vector3(0.44, 0.47, -0.76).normalize();
    const sunYaw = Math.atan2(sunDir.x, sunDir.z);

    // Custom high-temp photovoltaic solar wing texture (dark sapphire-blue cells + gold busbars)
    const solarTex = helpers.makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#0c1b3a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9a848';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      const cols = 8, rows = 4;
      const cw = (w - 12) / cols, ch = (h - 12) / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#11295c' : '#16336d';
          ctx.fillRect(6 + c * cw + 2, 6 + r * ch + 2, cw - 4, ch - 4);
          // Fine silver-gold cell gridlines
          ctx.strokeStyle = 'rgba(245, 206, 110, 0.48)';
          ctx.lineWidth = 1;
          ctx.strokeRect(6 + c * cw + 2, 6 + r * ch + 2, cw - 4, ch - 4);
        }
      }
      // White ceramic thermal reflection strips (BepiColombo OSR mirror rows)
      ctx.fillStyle = 'rgba(220, 236, 255, 0.55)';
      ctx.fillRect(6, h * 0.5 - 3, w - 12, 6);
    });

    const ceramicM = helpers.sciFiMat(0xf4f6fb, { roughness: 0.28, metalness: 0.14, rimColor: 0xffe4aa, rimStrength: 0.42 });
    const dishCeramicM = helpers.sciFiMat(0xf4f6fb, { roughness: 0.26, metalness: 0.16, rimColor: 0xffe4aa, rimStrength: 0.42, side: THREE.DoubleSide });
    const goldMliM = helpers.sciFiMat(0xe8b43e, { roughness: 0.20, metalness: 0.90, env: 1, rimColor: 0xffeaa2, rimStrength: 0.52 });
    const darkTiM = helpers.sciFiMat(0x283042, { roughness: 0.36, metalness: 0.74, env: 0.8 });
    const radiatorM = helpers.sciFiMat(0xbcc9dc, { roughness: 0.18, metalness: 0.85, env: 1 });
    const solarM = new THREE.MeshBasicMaterial({ map: solarTex, color: 0xdceaff });
    const beaconM = new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.92 });
    const laserLensM = new THREE.MeshBasicMaterial({ color: 0x6ef4ff, transparent: true, opacity: 0.94 });

    const item = helpers.addInteractable({
      id: 'merc_bepi_probe',
      label: 'BepiColombo BELA Probe',
      badge: '🛰 BepiColombo BELA Probe',
      x: BEPI_POS.x,
      z: BEPI_POS.z,
      badgeY: 4.4,
      ringRadius: 2.3,
      color: 0xffd25a,
      cooldown: 6.5,
      onTrigger: ({ surface: s, helpers: hlp, firstTime }) => {
        state.bepiPulseT = 4.6;
        if (firstTime) hlp.awardCrystals(6);
        const bonus = firstTime ? ' · <b>+6 ◆</b>' : '';
        if (hlp.audio?.tone) {
          hlp.audio.tone(540, { type: 'sine', dur: 0.24, vol: 0.11, slide: 1080, echo: true });
          hlp.audio.tone(810, { type: 'triangle', dur: 0.36, vol: 0.09, at: 0.14, slide: 1320, echo: true });
          hlp.audio.tone(1080, { type: 'sine', dur: 0.28, vol: 0.07, at: 0.32, slide: 1620, echo: true });
        }
        const facts = [
          `🛰 <b>BepiColombo BELA Altimeter:</b> 85% metallic iron core · 1% Earth dipole field · Nextel sunshield holding 450 °C!${bonus}`,
          `🛰 <b>MESSENGER & BepiColombo:</b> Feathered solar wings tilt 70° from the 3× Sun to survive 9,100 W/m² thermal flux!`,
          `🛰 <b>Mercury 3:2 Spin-Orbit Resonance:</b> Mercury spins 3 times every 2 orbits — one solar day lasts 176 Earth days!`
        ];
        const msg = firstTime ? facts[0] : facts[(item.triggeredCount - 1) % facts.length];
        hlp.showBanner(msg, 4.0);
        if (s.fx) {
          state._fxPos.set(BEPI_POS.x, item.y + 2.4, BEPI_POS.z);
          s.fx.burst(state._fxPos, {
            count: firstTime ? 26 : 16, speed: 5.4, size: 0.38, life: 0.78,
            colors: [0x6ef4ff, 0xffd25a, 0xffffff]
          });
        }
      }
    });

    const root = item.root;

    // Grounded titanium survey tripod mount
    helpers.addPart(root, helpers.GEO.cyl, darkTiM, [0, 0.16, 0], { scale: [1.15, 0.32, 1.15] });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      helpers.addPart(root, helpers.GEO.cyl, darkTiM, [Math.cos(a) * 0.85, 0.65, Math.sin(a) * 0.85], {
        scale: [0.06, 1.35, 0.06],
        rot: [Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42]
      });
    }

    // Spacecraft upper assembly oriented so its ceramic Nextel sunshield faces the blazing Sun
    const craft = new THREE.Group();
    craft.position.set(0, 1.85, 0);
    craft.rotation.y = sunYaw;
    root.add(craft);

    // MPO/MMO octagonal gold-MLI spacecraft core bus
    helpers.addPart(craft, helpers.GEO.cyl, goldMliM, [0, 0, 0], { scale: [0.76, 1.15, 0.76] });
    helpers.addPart(craft, helpers.GEO.box, ceramicM, [0, 0.05, 0.25], { scale: [1.05, 0.86, 0.62] });

    // Multi-layer Ceramic-White 3M Nextel Thermal Sunshield (facing +Z toward sunDir)
    const shieldGrp = new THREE.Group();
    shieldGrp.position.set(0, 0.12, 0.86);
    shieldGrp.rotation.x = -0.34; // tilted cleanly toward elevated Sun
    craft.add(shieldGrp);
    // Center bright ceramic heat plate + angled side baffles (iconic MESSENGER/BepiColombo shield silhouette)
    helpers.addPart(shieldGrp, geos.shieldPlate, ceramicM, [0, 0, 0], { scale: [1.75, 1.85, 1.0] });
    helpers.addPart(shieldGrp, geos.shieldPlate, ceramicM, [-1.02, 0, -0.18], { scale: [0.58, 1.72, 1.0], rot: [0, 0.46, 0] });
    helpers.addPart(shieldGrp, geos.shieldPlate, ceramicM, [1.02, 0, -0.18], { scale: [0.58, 1.72, 1.0], rot: [0, -0.46, 0] });
    // Golden titanium thermal frame edge trim
    helpers.addPart(shieldGrp, helpers.GEO.box, goldMliM, [0, 0.94, 0.02], { scale: [1.80, 0.07, 0.12] });
    helpers.addPart(shieldGrp, helpers.GEO.box, goldMliM, [0, -0.94, 0.02], { scale: [1.80, 0.07, 0.12] });

    // Anti-solar radiator louver fin dumping heat into deep space (-Z shadow flank)
    helpers.addPart(craft, helpers.GEO.box, radiatorM, [0, -0.05, -0.78], { scale: [1.18, 0.88, 0.12], rot: [0.22, 0, 0] });

    // Twin Feathered Solar Wings (angled ~65° for Mercury thermal load control)
    for (let side = -1; side <= 1; side += 2) {
      const wg = new THREE.Group();
      wg.position.set(side * 0.92, 0.08, -0.18);
      helpers.addPart(wg, helpers.GEO.cyl, darkTiM, [side * 0.35, 0, 0], { scale: [0.04, 0.72, 0.04], rot: [0, 0, Math.PI * 0.5] });
      const wingTilt = new THREE.Group();
      wingTilt.position.set(side * 1.48, 0, 0);
      wingTilt.rotation.x = 0.95;
      helpers.addPart(wingTilt, geos.solarWing, solarM, [0, 0, 0], { scale: [1.85, 1.0, 1.45] });
      helpers.addPart(wingTilt, helpers.GEO.box, goldMliM, [0, -0.045, 0], { scale: [1.88, 0.03, 0.84] });
      wg.add(wingTilt);
      craft.add(wg);
    }

    // Extended Magnetometer Boom (shadowed side) + glowing fluxgate tip
    const magBoom = new THREE.Group();
    magBoom.position.set(-0.55, 0.42, -0.52);
    magBoom.rotation.set(-0.42, -0.45, 0.25);
    helpers.addPart(magBoom, helpers.GEO.cyl, darkTiM, [0, 0.95, 0], { scale: [0.032, 1.9, 0.032] });
    const magSensor = helpers.addPart(magBoom, helpers.GEO.octa, goldMliM, [0, 1.96, 0], { scale: 0.15 });
    const magTip = helpers.addPart(magBoom, helpers.GEO.sphereLo, beaconM, [0, 1.96, 0], { scale: 0.08 });
    craft.add(magBoom);

    // High-Gain Parabolic Dish on upper deck (concave bowl opening cleanly upward)
    const dishGrp = new THREE.Group();
    dishGrp.position.set(0.38, 0.78, -0.25);
    dishGrp.rotation.set(-0.55, 0.4, 0);
    helpers.addPart(dishGrp, helpers.GEO.cyl, darkTiM, [0, -0.16, 0], { scale: [0.05, 0.34, 0.05] });
    helpers.addPart(dishGrp, geos.dishCap, dishCeramicM, [0, 0.34, 0], { scale: [0.56, 0.34, 0.56] });
    helpers.addPart(dishGrp, helpers.GEO.cyl, goldMliM, [0, 0.14, 0], { scale: [0.03, 0.28, 0.03] });
    craft.add(dishGrp);

    // BELA Laser Altimeter Turret & Animated Pulse Beam
    helpers.addPart(craft, helpers.GEO.cyl, darkTiM, [0, 0.72, 0.18], { scale: [0.16, 0.34, 0.16] });
    helpers.addPart(craft, helpers.GEO.sphereLo, laserLensM, [0, 0.92, 0.18], { scale: 0.11 });

    const belaBeamMat = new THREE.MeshBasicMaterial({
      color: 0x6ef4ff, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const belaBeam = new THREE.Mesh(helpers.GEO.cyl, belaBeamMat);
    belaBeam.position.set(0, 14.0, 0.18);
    belaBeam.scale.set(0.055, 26.0, 0.055);
    belaBeam.visible = false;
    craft.add(belaBeam);

    // Expanding Magnetosphere Dipole Pulse Rings (reused, zero allocations)
    const magRings = [];
    for (let i = 0; i < 2; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffd25a : 0x6ef4ff,
        transparent: true, opacity: 0.0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const rMesh = new THREE.Mesh(geos.ringThin, rm);
      rMesh.rotation.x = Math.PI * 0.5;
      rMesh.position.set(0, 1.95, 0);
      rMesh.visible = false;
      root.add(rMesh);
      magRings.push({ mesh: rMesh, mat: rm });
    }

    state.bepi = { dishGrp, magSensor, magTip, belaBeam, belaBeamMat, magRings, beaconM };
  }

  // ==========================================================================
  // Helper: Interactive #1 — Terminator Thermal-Gradient Station (20, -2)
  // ==========================================================================
  function _buildThermalGradientStation(helpers, geos, state) {
    const dxPol = POLAR_ICE.x - THERMAL_POS.x;
    const dzPol = POLAR_ICE.z - THERMAL_POS.z;
    const baseAimYaw = Math.atan2(dxPol, dzPol);

    const ceramicM = helpers.sciFiMat(0xf1f4fa, { roughness: 0.28, metalness: 0.18, rimColor: 0xffb366, rimStrength: 0.35 });
    const darkM = helpers.sciFiMat(0x232a3c, { roughness: 0.42, metalness: 0.72 });
    const goldM = helpers.sciFiMat(0xf0b844, { roughness: 0.22, metalness: 0.88, env: 1 });
    const hotRingMat = new THREE.MeshBasicMaterial({ color: 0xff6e24, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const coldRingMat = new THREE.MeshBasicMaterial({ color: 0x3ce8ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });

    const item = helpers.addInteractable({
      id: 'merc_thermal_grad',
      label: 'Terminator Thermal Scanner',
      badge: '🌡 Thermal-Gradient Scanner',
      x: THERMAL_POS.x,
      z: THERMAL_POS.z,
      badgeY: 4.1,
      ringRadius: 2.1,
      color: 0xff9a3c,
      cooldown: 6.5,
      onTrigger: ({ surface: s, helpers: hlp, firstTime }) => {
        state.thermalSweepT = 4.8;
        if (firstTime) hlp.awardCrystals(6);
        const bonus = firstTime ? ' · <b>+6 ◆</b>' : '';
        if (hlp.audio?.tone) {
          // Dramatic thermal-gradient audio sweep: scorching high -> cryogenic low -> lock chime
          hlp.audio.tone(920, { type: 'sawtooth', dur: 0.65, vol: 0.08, slide: 210, lp: 1800, echo: true });
          hlp.audio.tone(240, { type: 'sine', dur: 0.45, vol: 0.11, at: 0.48, slide: 480, echo: true });
          hlp.audio.tone(720, { type: 'triangle', dur: 0.32, vol: 0.09, at: 0.82, slide: 1080, echo: true });
        }
        hlp.showBanner(
          `🌡 <b>Terminator Thermal Gradient:</b> +430 °C sunlit basalt → −180 °C permanently shadowed polar ice (610 °C cliff)!${bonus}`,
          4.2
        );
        if (s.fx) {
          state._fxPos.set(THERMAL_POS.x, item.y + 2.1, THERMAL_POS.z);
          s.fx.burst(state._fxPos, {
            count: firstTime ? 28 : 18, speed: 5.8, size: 0.40, life: 0.82,
            colors: [0xff6e24, 0xffd25a, 0x3ce8ff, 0xffffff]
          });
        }
      }
    });

    const root = item.root;

    // Thermal-baffled plinth + mast
    helpers.addPart(root, helpers.GEO.cyl, darkM, [0, 0.24, 0], { scale: [1.18, 0.48, 1.18] });
    helpers.addPart(root, helpers.GEO.cyl, goldM, [0, 0.95, 0], { scale: [0.36, 1.05, 0.36] });
    // Ceramic heat shield collar fins around mid-mast
    helpers.addPart(root, helpers.GEO.cyl, ceramicM, [0, 1.48, 0], { scale: [0.68, 0.10, 0.68] });
    helpers.addPart(root, helpers.GEO.cyl, darkM, [0, 1.78, 0], { scale: [0.16, 0.52, 0.16] });

    // Dual-zone thermal indicator rings (top: scorching +430 °C, lower: icy −180 °C)
    const hotRing = helpers.addPart(root, helpers.GEO.torusThin, hotRingMat, [0, 1.24, 0], {
      scale: 0.52, rot: [Math.PI * 0.5, 0, 0]
    });
    const coldRing = helpers.addPart(root, helpers.GEO.torusThin, coldRingMat, [0, 0.72, 0], {
      scale: 0.52, rot: [Math.PI * 0.5, 0, 0]
    });

    // Pivoting Infrared Thermal Scanner Turret aimed toward Polar Ice Crater (34, -12)
    const turret = new THREE.Group();
    turret.position.set(0, 2.15, 0);
    turret.rotation.y = baseAimYaw;
    root.add(turret);

    helpers.addPart(turret, helpers.GEO.box, ceramicM, [0, 0, 0], { scale: [0.56, 0.36, 0.72] });
    helpers.addPart(turret, helpers.GEO.cyl, goldM, [0, 0, 0.40], { scale: [0.14, 0.22, 0.14], rot: [Math.PI * 0.5, 0, 0] });
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xff8a30 });
    helpers.addPart(turret, helpers.GEO.sphereLo, lensMat, [0, 0, 0.52], { scale: 0.11 });

    // Visible Sweeping Infrared Thermal Laser Fan (blazing orange-gold <-> cryo-cyan)
    const fanMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uTempMix: { value: 0.5 },
        uIntensity: { value: 0.16 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uTempMix;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float distFade = pow(1.0 - vUv.y, 1.15);
          float edgeFade = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159);
          float scanBands = 0.65 + 0.35 * sin(vUv.y * 34.0 - uTime * 9.0);
          vec3 coldCol = vec3(0.22, 0.90, 1.0);
          vec3 hotCol = vec3(1.0, 0.42, 0.12);
          vec3 col = mix(coldCol, hotCol, uTempMix);
          col += vec3(0.35) * (1.0 - vUv.y);
          float alpha = distFade * (0.35 + 0.65 * edgeFade) * scanBands * uIntensity;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const fanMesh = new THREE.Mesh(geos.fan, fanMat);
    fanMesh.position.set(0, 0, 0.48);
    fanMesh.renderOrder = 5;
    turret.add(fanMesh);

    // Core thermal laser line cylinder (oriented along +Z, sloping gently into crater rim)
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xff9a3c, transparent: true, opacity: 0.18,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const coreBeam = new THREE.Mesh(helpers.GEO.cyl, coreMat);
    coreBeam.position.set(0, -0.75, 8.6);
    coreBeam.rotation.x = Math.PI * 0.5 + 0.095;
    coreBeam.scale.set(0.045, 16.4, 0.045);
    turret.add(coreBeam);

    state.thermal = {
      turret, baseAimYaw, fanMat, coreMat, lensMat,
      hotRing, coldRing, hotRingMat, coldRingMat
    };
  }

  // ==========================================================================
  // Helper: Interactive #2 — Mercury Hollows Volatile Sublimation Lab (-20, 2)
  // ==========================================================================
  function _buildHollowsSublimationLab(helpers, geos, state) {
    const primaryH = HOLLOWS[0];
    const labY = helpers.getGroundY(HOLLOW_LAB_POS.x, HOLLOW_LAB_POS.z);
    const hollowY = helpers.getGroundY(primaryH.x, primaryH.z) + 0.15;

    const ceramicM = helpers.sciFiMat(0xf2f6fc, { roughness: 0.25, metalness: 0.16, rimColor: 0x6ef4ff, rimStrength: 0.44 });
    const darkM = helpers.sciFiMat(0x1f2a3e, { roughness: 0.38, metalness: 0.72 });
    const goldM = helpers.sciFiMat(0xeab542, { roughness: 0.20, metalness: 0.90, env: 1 });
    const cyanGlowM = new THREE.MeshBasicMaterial({ color: 0x6ef4ff, transparent: true, opacity: 0.92 });

    const item = helpers.addInteractable({
      id: 'merc_hollows_lab',
      label: 'Hollows Sublimation Lab',
      badge: '💎 Hollows Sublimation Lab',
      x: HOLLOW_LAB_POS.x,
      z: HOLLOW_LAB_POS.z,
      badgeY: 4.0,
      ringRadius: 2.1,
      color: 0x6ef4ff,
      cooldown: 6.5,
      onTrigger: ({ surface: s, helpers: hlp, firstTime }) => {
        state.hollowPulseT = 5.0;
        if (firstTime) hlp.awardCrystals(6);
        const bonus = firstTime ? ' · <b>+6 ◆</b>' : '';
        if (hlp.audio?.tone) {
          // Crystalline ascending volatile-spectrometer arpeggio
          hlp.audio.tone(440, { type: 'sine', dur: 0.24, vol: 0.10, slide: 660, echo: true });
          hlp.audio.tone(660, { type: 'triangle', dur: 0.28, vol: 0.10, at: 0.12, slide: 990, echo: true });
          hlp.audio.tone(990, { type: 'sine', dur: 0.42, vol: 0.10, at: 0.26, slide: 1480, echo: true });
        }
        hlp.showBanner(
          `💎 <b>Mercury Hollows Spectrometer:</b> Magnesium sulfides & chlorides vaporizing under 6.6× solar flux!${bonus}`,
          4.2
        );
        if (s.fx) {
          state._fxPos.set(primaryH.x, hollowY + 0.6, primaryH.z);
          s.fx.burst(state._fxPos, {
            count: firstTime ? 32 : 20, speed: 6.0, size: 0.44, life: 0.95,
            colors: [0x6ef4ff, 0xc9f8ff, 0xffffff, 0x55d8ff]
          });
        }
      }
    });

    const root = item.root;

    // MESSENGER MASCS/XRS-inspired surface spectrometer station
    helpers.addPart(root, helpers.GEO.cyl, darkM, [0, 0.22, 0], { scale: [1.12, 0.44, 1.12] });
    helpers.addPart(root, helpers.GEO.cyl, goldM, [0, 0.95, 0], { scale: [0.30, 1.12, 0.30] });
    // White ceramic sun-hood protecting optical bench
    helpers.addPart(root, helpers.GEO.box, ceramicM, [0, 1.72, 0], { scale: [0.84, 0.48, 0.64] });
    helpers.addPart(root, helpers.GEO.box, ceramicM, [0, 2.08, 0.10], { scale: [1.08, 0.08, 0.92], rot: [-0.24, 0, 0] });
    // Dual volatile-mass-spectrometer whisker antennas
    helpers.addPart(root, helpers.GEO.cyl, goldM, [-0.34, 2.38, -0.14], { scale: [0.025, 0.72, 0.025], rot: [0, 0, 0.24] });
    helpers.addPart(root, helpers.GEO.cyl, goldM, [0.34, 2.38, -0.14], { scale: [0.025, 0.72, 0.025], rot: [0, 0, -0.24] });

    // Local vector from spectrometer lens (0, 1.72, 0) to Primary Hollow center
    const localTarget = new THREE.Vector3(
      primaryH.x - HOLLOW_LAB_POS.x,
      hollowY - labY,
      primaryH.z - HOLLOW_LAB_POS.z
    );
    const lensOrigin = new THREE.Vector3(0, 1.72, 0);
    const beamVec = localTarget.clone().sub(lensOrigin);
    const beamLen = beamVec.length();
    const beamDir = beamVec.clone().normalize();
    const upY = new THREE.Vector3(0, 1, 0);

    // Optical aperture aimed directly down into the Primary Hollow floor
    const opticHead = new THREE.Group();
    opticHead.position.copy(lensOrigin);
    opticHead.quaternion.setFromUnitVectors(upY, beamDir);
    helpers.addPart(opticHead, helpers.GEO.cyl, darkM, [0, 0.36, 0], { scale: [0.16, 0.34, 0.16] });
    helpers.addPart(opticHead, helpers.GEO.sphereLo, cyanGlowM, [0, 0.52, 0], { scale: 0.11 });
    root.add(opticHead);

    // Spectrometer laser pulse beam spanning from aperture straight onto Hollow center
    const specBeamMat = new THREE.MeshBasicMaterial({
      color: 0x7ef6ff, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const specBeam = new THREE.Mesh(helpers.GEO.cyl, specBeamMat);
    specBeam.position.copy(lensOrigin).lerp(localTarget, 0.5);
    specBeam.scale.set(0.055, beamLen, 0.055);
    specBeam.quaternion.setFromUnitVectors(upY, beamDir);
    specBeam.visible = false;
    root.add(specBeam);

    // 2 expanding cyan spectral diffraction rings on the flat Primary Hollow floor
    const floorRings = [];
    for (let i = 0; i < 2; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0x7ef6ff : 0xd8fcff,
        transparent: true, opacity: 0.0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const rMesh = new THREE.Mesh(geos.ringWide, rm);
      rMesh.rotation.x = -Math.PI * 0.5;
      rMesh.position.set(localTarget.x, localTarget.y + 0.18, localTarget.z);
      rMesh.visible = false;
      root.add(rMesh);
      floorRings.push({ mesh: rMesh, mat: rm });
    }

    state.hollowLab = { specBeam, specBeamMat, floorRings, cyanGlowM };
  }

  // ==========================================================================
  // 3. Build Mercury Surface Enhancements & Interactive Stations
  // ==========================================================================
  function build(surface, group, helpers) {
    const geos = _getSharedGeos(helpers.markShared);
    const state = {
      hollowMats: [],
      primaryHollowMat: null,
      vaporMat: null,
      exoMat: null,
      sunFlare: null,
      sunFlareMat: null,
      hazeMat: null,
      bepi: null,
      thermal: null,
      hollowLab: null,
      bepiPulseT: 0,
      thermalSweepT: 0,
      hollowPulseT: 0,
      // Passive Thermal Suit Telemetry state (hysteresis + once-per-entry toast)
      inPolarShadow: false,
      suitToastCd: 0,
      // Reusable scratch vector for event-only particle bursts (zero per-frame alloc)
      _fxPos: new THREE.Vector3()
    };

    // 1) Mercury Hollows Field: 5 terrain-conforming luminous pale-cyan flat floors
    for (let i = 0; i < HOLLOWS.length; i++) {
      const h = HOLLOWS[i];
      const hm = _buildHollowMesh(h, helpers, h.primary);
      group.add(hm.mesh);
      state.hollowMats.push(hm.mat);
      if (h.primary) state.primaryHollowMat = hm.mat;
    }

    // 2) Consolidated volatile-sublimation vapor motes rising from all Hollows
    const vapor = _buildHollowVaporPoints(helpers);
    group.add(vapor.pts);
    state.vaporMat = vapor.mat;

    // 3) Blazing 3× Sun corona flare + Anti-solar golden-amber sodium exosphere glow
    const skyFx = _buildSunAndSodiumExosphere(surface, group, helpers);
    state.exoMat = skyFx.exoMat;
    state.sunFlare = skyFx.sunFlare;
    state.sunFlareMat = skyFx.sunFlareMat;

    // 4) Merged sunlit directional heat-haze shimmer planes (single draw call)
    const haze = _buildHeatHazeMesh(helpers);
    group.add(haze.mesh);
    state.hazeMat = haze.mat;

    // 5) Instanced graphite-rich breccia boulders & pale shock-melt ejecta shards
    _buildInstancedMercuryRocks(surface, group, helpers);

    // 6) Interactive Planetary Stations & BepiColombo / MESSENGER Diorama
    _buildBepiColomboProbe(surface, helpers, geos, state);
    _buildThermalGradientStation(helpers, geos, state);
    _buildHollowsSublimationLab(helpers, geos, state);

    return state;
  }

  // ==========================================================================
  // 4. Per-Frame Update (ZERO allocations, respects Reduced Motion)
  // ==========================================================================
  function update(dt, t, ctx) {
    const { surface, state, helpers } = ctx;
    if (!state) return;

    const reduced = helpers.isReducedMotion();
    const motion = reduced ? 0.28 : 1.0;

    // --- Hollows subtle sublimation shimmer + lab pulse decay ---
    if (state.hollowPulseT > 0) state.hollowPulseT = Math.max(0, state.hollowPulseT - dt);
    const hollowBoost = state.hollowPulseT > 0 ? Math.sin(Math.min(1, state.hollowPulseT / 5.0) * Math.PI) : 0;

    for (let i = 0; i < state.hollowMats.length; i++) {
      const m = state.hollowMats[i];
      m.uniforms.uTime.value = t * motion;
      m.uniforms.uPulse.value = m === state.primaryHollowMat ? hollowBoost : 0;
    }

    if (state.vaporMat) {
      state.vaporMat.uniforms.uTime.value = t;
      state.vaporMat.uniforms.uBoost.value = hollowBoost;
      state.vaporMat.uniforms.uMotion.value = motion;
    }

    // --- Anti-solar Sodium Exosphere & blazing 3× Sun subtle solar-flux pulse ---
    if (state.exoMat) state.exoMat.uniforms.uTime.value = t * motion;
    if (state.sunFlare && state.sunFlareMat) {
      const flux = 1.0 + 0.045 * Math.sin(t * 1.4 * motion);
      state.sunFlare.scale.set(168 * flux, 92 * flux, 1);
      state.sunFlareMat.opacity = 0.68 + 0.08 * Math.sin(t * 2.1 * motion);
    }

    // --- Sunlit graphite heat-haze shimmer ---
    if (state.hazeMat) {
      state.hazeMat.uniforms.uTime.value = t;
      state.hazeMat.uniforms.uMotion.value = motion;
    }

    // --- BepiColombo / MESSENGER BELA Probe animation ---
    if (state.bepi) {
      const b = state.bepi;
      b.dishGrp.rotation.y = 0.4 + Math.sin(t * 0.55 * motion) * 0.35;
      b.magSensor.rotation.y = t * 1.1 * motion;
      b.beaconM.opacity = 0.55 + 0.45 * Math.sin(t * 4.2 * motion);

      if (state.bepiPulseT > 0) {
        state.bepiPulseT = Math.max(0, state.bepiPulseT - dt);
        const u = 1.0 - state.bepiPulseT / 4.6;
        const env = Math.sin(u * Math.PI);
        b.belaBeam.visible = true;
        b.belaBeamMat.opacity = env * (0.62 + 0.28 * Math.sin(t * 24.0));
        const bw = 0.055 + 0.045 * env;
        b.belaBeam.scale.set(bw, 26.0, bw);
        for (let i = 0; i < b.magRings.length; i++) {
          const r = b.magRings[i];
          const ru = (u * 2.2 + i * 0.5) % 1.0;
          r.mesh.visible = true;
          r.mesh.scale.setScalar(1.2 + ru * 7.8);
          r.mat.opacity = (1.0 - ru) * env * 0.72;
        }
      } else {
        b.belaBeam.visible = false;
        for (let i = 0; i < b.magRings.length; i++) b.magRings[i].mesh.visible = false;
      }
    }

    // --- Terminator Thermal-Gradient Scanner sweep (+430 °C ↔ −180 °C) ---
    if (state.thermal) {
      const th = state.thermal;
      const active = state.thermalSweepT > 0;
      if (active) state.thermalSweepT = Math.max(0, state.thermalSweepT - dt);

      const sweepPhase = active
        ? (1.0 - state.thermalSweepT / 4.8) * Math.PI * 2.0
        : t * 0.65 * motion;
      const sweepSin = Math.sin(sweepPhase);
      const sweepSpan = active ? 0.52 : 0.24;
      th.turret.rotation.y = th.baseAimYaw + sweepSin * sweepSpan;

      // tempMix: 1.0 = blazing +430 °C northern sunlit plain, 0.0 = −180 °C shadowed polar crater
      const tempMix = 0.5 + 0.5 * sweepSin;
      const activeEnv = active ? Math.sin((1.0 - state.thermalSweepT / 4.8) * Math.PI) : 0;

      th.fanMat.uniforms.uTime.value = t * motion;
      th.fanMat.uniforms.uTempMix.value = tempMix;
      th.fanMat.uniforms.uIntensity.value = 0.14 + activeEnv * 0.62;

      th.coreMat.opacity = 0.16 + activeEnv * 0.76;
      th.coreMat.color.setRGB(
        0.22 + 0.78 * tempMix,
        0.90 - 0.46 * tempMix,
        1.00 - 0.88 * tempMix
      );
      th.lensMat.color.copy(th.coreMat.color);

      th.hotRing.rotation.z = t * 1.2 * motion;
      th.coldRing.rotation.z = -t * 1.2 * motion;
      th.hotRingMat.opacity = 0.42 + 0.52 * tempMix;
      th.coldRingMat.opacity = 0.42 + 0.52 * (1.0 - tempMix);
    }

    // --- Mercury Hollows Volatile Sublimation Lab spectrometer pulse ---
    if (state.hollowLab) {
      const hl = state.hollowLab;
      hl.cyanGlowM.opacity = 0.68 + 0.30 * Math.sin(t * 3.4 * motion);
      if (state.hollowPulseT > 0) {
        const u = 1.0 - state.hollowPulseT / 5.0;
        const env = Math.sin(u * Math.PI);
        hl.specBeam.visible = true;
        hl.specBeamMat.opacity = env * (0.66 + 0.26 * Math.sin(t * 20.0));
        for (let i = 0; i < hl.floorRings.length; i++) {
          const fr = hl.floorRings[i];
          const ru = (u * 2.4 + i * 0.5) % 1.0;
          fr.mesh.visible = true;
          fr.mesh.scale.setScalar(0.8 + ru * (HOLLOWS[0].r * 0.86));
          fr.mat.opacity = (1.0 - ru) * env * 0.74;
        }
      } else {
        hl.specBeam.visible = false;
        for (let i = 0; i < hl.floorRings.length; i++) hl.floorRings[i].mesh.visible = false;
      }
    }

    // --- Passive Active Thermal Suit Telemetry (Polar Shadow entry/exit) ---
    if (state.suitToastCd > 0) state.suitToastCd = Math.max(0, state.suitToastCd - dt);
    if (!surface.drone?.active && surface.pos) {
      const dPolar = Math.hypot(surface.pos.x - POLAR_ICE.x, surface.pos.z - POLAR_ICE.z);
      if (!state.inPolarShadow && dPolar < 15.2) {
        state.inPolarShadow = true;
        if (state.suitToastCd <= 0) {
          state.suitToastCd = 14.0;
          helpers.showBanner(
            '❄ <b>Suit Hull:</b> +427 °C → −178 °C entering permanent polar shadow!',
            3.8
          );
          if (helpers.audio?.tone) {
            helpers.audio.tone(620, { type: 'sine', dur: 0.34, vol: 0.08, slide: 280, echo: true });
          }
        }
      } else if (state.inPolarShadow && dPolar > 19.8) {
        state.inPolarShadow = false;
        if (state.suitToastCd <= 0) {
          state.suitToastCd = 12.0;
          helpers.showBanner(
            '☀ <b>Suit Hull:</b> −178 °C → +427 °C returning to blazing 6.6× sunlight!',
            3.2
          );
        }
      }
    }
  }

  registerPlanetModule('mercury', {
    heightOffset,
    onEnterSky,
    build,
    update
  });
})();
