// ============================================================================
// planets/pluto.js — Pluto Surface Research & Interactive Experience Module
// Authentic NASA New Horizons (2015) geology, palette & atmosphere:
//   • Sputnik Planitia polygonal nitrogen-ice convection cells & sublimation pits
//   • Al-Idrisi & Norgay Montes floating crystalline water-ice berg blocks
//   • Cthulhu Macula dark crimson-mahogany tholin organic boulders & berms
//   • Tartarus Dorsa sun-tilted bladed methane-ice penitentes
//   • Backlit layered blue nitrogen-methane horizon haze bands (20+ strata)
//   • Interactive Experiences:
//       1) Sputnik Planitia Nitrogen Convection Core & Sublimation Vent (16, -2)
//       2) New Horizons Flyby Monument & Blue-Haze Spectrometer (-16, 2)
//       3) Tartarus Dorsa Methane Penitente Resonator (28, 14)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Astronomical Directions for Pluto's Sky (matching 06f-surface-vista.js) ---
  // Distant 40-AU Sun: az = 30 deg, el = 24 deg
  const SUN_AZ_RAD = (30 * Math.PI) / 180;
  const SUN_EL_RAD = (24 * Math.PI) / 180;
  const SUN_DIR_X = Math.sin(SUN_AZ_RAD) * Math.cos(SUN_EL_RAD);
  const SUN_DIR_Y = Math.sin(SUN_EL_RAD);
  const SUN_DIR_Z = -Math.cos(SUN_AZ_RAD) * Math.cos(SUN_EL_RAD);

  // Tidally locked Charon hanging motionless in Pluto's sky: az = -28 deg, el = 14 deg, dist = 230
  const CHARON_AZ_RAD = (-28 * Math.PI) / 180;
  const CHARON_EL_RAD = (14 * Math.PI) / 180;
  const CHARON_DIST = 230;
  const CHARON_POS_X = Math.sin(CHARON_AZ_RAD) * Math.cos(CHARON_EL_RAD) * CHARON_DIST;
  const CHARON_POS_Y = Math.sin(CHARON_EL_RAD) * CHARON_DIST;
  const CHARON_POS_Z = -Math.cos(CHARON_AZ_RAD) * Math.cos(CHARON_EL_RAD) * CHARON_DIST;

  // Existing landmark centers (read-only clearance references)
  const LM_TOMBAUGH_X = 0, LM_TOMBAUGH_Z = -36, LM_TOMBAUGH_R = 22;
  const LM_NORGAY_X = -34, LM_NORGAY_Z = -16, LM_NORGAY_R = 16;
  const LM_WRIGHT_X = 34, LM_WRIGHT_Z = -16, LM_WRIGHT_R = 18;

  // --- Deterministic Math Helpers (zero allocations) ---
  function _clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function _smoothstep(e0, e1, x) {
    const t = _clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function _hash2(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function _hash2b(ix, iz) {
    const n = Math.sin(ix * 269.5 + iz * 183.3) * 43758.5453123;
    return n - Math.floor(n);
  }

  // Fast 2D Voronoi polygonal edge distance (returns d2 - d1 in cell units; 0 at trough seam)
  function _voronoiEdge(x, z, cellSize) {
    const ux = x / cellSize;
    const uz = z / cellSize;
    const ix = Math.floor(ux);
    const iz = Math.floor(uz);
    let d1 = 9e9;
    let d2 = 9e9;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const cz = iz + dz;
        const px = cx + 0.16 + _hash2(cx, cz) * 0.68;
        const pz = cz + 0.16 + _hash2b(cx, cz) * 0.68;
        const rx = ux - px;
        const rz = uz - pz;
        const dist = Math.sqrt(rx * rx + rz * rz);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
    return d2 - d1;
  }

  // --- Shared Static Procedural Geometries (marked shared to prevent premature disposal) ---
  const STATIC_GEOS = {
    iceBerg: null,
    tholinBoulder: null,
    penitenteBlade: null,
    frostRidge: null,
    sublimationPit: null,
    nhDish: null
  };

  function _getStaticGeos(markSharedFn) {
    const protect = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    if (!STATIC_GEOS.iceBerg) {
      // Jagged Al-Idrisi Montes crystalline water-ice berg block (cleaved tabular granite-hard ice)
      const base = new THREE.DodecahedronGeometry(1.0, 1);
      const pos = base.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);
        const ang = Math.atan2(vz, vx);
        const cleave = 0.78 + 0.28 * Math.abs(Math.sin(ang * 2.5 + 0.7)) + 0.18 * Math.cos(vy * 3.1 + ang * 1.5);
        vx *= cleave * 1.05;
        vz *= cleave * 0.92;
        if (vy > 0.25) {
          // Sharp cleaved ridge crest with stepped ice shoulder
          const crest = 0.85 + 0.45 * Math.max(0, Math.cos(ang - 0.6));
          vy = 0.25 + (vy - 0.25) * 1.38 * crest;
        } else if (vy < -0.35) {
          // Broad grounded keel seated deep in nitrogen glacier
          vy = -0.35 + (vy + 0.35) * 0.42;
          vx *= 1.12;
          vz *= 1.12;
        }
        pos.setXYZ(i, vx, vy + 0.32, vz);
      }
      const flat = base.toNonIndexed();
      base.dispose();
      flat.computeVertexNormals();
      STATIC_GEOS.iceBerg = protect(flat);
    }

    if (!STATIC_GEOS.tholinBoulder) {
      // Craggy dark crimson-mahogany Cthulhu Macula tholin crust boulder
      const base = new THREE.DodecahedronGeometry(1.0, 1);
      const pos = base.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);
        const n = 0.82 + 0.24 * Math.sin(vx * 3.7 + vz * 2.9) * Math.cos(vy * 4.1 - vx * 1.9);
        vx *= n * 1.16;
        vz *= n * 1.04;
        vy = vy < -0.25 ? (-0.25 + (vy + 0.25) * 0.38) : (vy * n * 0.78);
        pos.setXYZ(i, vx, vy + 0.24, vz);
      }
      const flat = base.toNonIndexed();
      base.dispose();
      flat.computeVertexNormals();
      STATIC_GEOS.tholinBoulder = protect(flat);
    }

    if (!STATIC_GEOS.penitenteBlade) {
      // Tartarus Dorsa razor-edged fluted methane-ice penitente blade spire
      // Thin along X, wide sweeping serrated fin along Z, tapering to a sharp backlit tip
      const rings = [
        { y: -0.22, rx: 0.32, rzF: 1.05, rzB: -0.95, shiftZ: 0.00 },
        { y: 0.55,  rx: 0.26, rzF: 0.96, rzB: -0.82, shiftZ: 0.04 },
        { y: 1.45,  rx: 0.20, rzF: 0.72, rzB: -0.68, shiftZ: 0.08 },
        { y: 2.35,  rx: 0.14, rzF: 0.56, rzB: -0.44, shiftZ: 0.11 },
        { y: 3.30,  rx: 0.08, rzF: 0.28, rzB: -0.22, shiftZ: 0.15 },
        { y: 4.25,  rx: 0.015, rzF: 0.03, rzB: -0.02, shiftZ: 0.19 }
      ];
      // 6-vertex lenticular blade cross section per ring
      const verts = [];
      const pushTri = (a, b, c) => {
        verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      };
      const ringPts = rings.map(r => [
        [0, r.y, r.rzF + r.shiftZ],                         // 0: razor leading edge (+Z)
        [r.rx * 0.85, r.y, r.rzF * 0.34 + r.shiftZ],        // 1: right shoulder front
        [r.rx, r.y, r.rzB * 0.28 + r.shiftZ],               // 2: right shoulder back
        [0, r.y, r.rzB + r.shiftZ],                         // 3: razor trailing edge (-Z)
        [-r.rx, r.y, r.rzB * 0.28 + r.shiftZ],              // 4: left shoulder back
        [-r.rx * 0.85, r.y, r.rzF * 0.34 + r.shiftZ]        // 5: left shoulder front
      ]);
      for (let r = 0; r < ringPts.length - 1; r++) {
        const cur = ringPts[r];
        const nxt = ringPts[r + 1];
        for (let s = 0; s < 6; s++) {
          const s2 = (s + 1) % 6;
          pushTri(cur[s], cur[s2], nxt[s2]);
          pushTri(cur[s], nxt[s2], nxt[s]);
        }
      }
      // Cap razor peak
      const top = ringPts[ringPts.length - 1];
      const apex = [0, 4.48, 0.21];
      for (let s = 0; s < 6; s++) {
        pushTri(top[s], top[(s + 1) % 6], apex);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      STATIC_GEOS.penitenteBlade = protect(geo);
    }

    if (!STATIC_GEOS.frostRidge) {
      // Chamfered polygonal nitrogen-ice convection rim berm (unit length along Z)
      const hwB = 0.42, hwT = 0.16, yB = -0.14, yT = 0.20, hlB = 0.54, hlT = 0.46;
      const p = [
        [-hwB, yB, -hlB], [hwB, yB, -hlB], [hwB, yB, hlB], [-hwB, yB, hlB],
        [-hwT, yT, -hlT], [hwT, yT, -hlT], [hwT, yT, hlT], [-hwT, yT, hlT]
      ];
      const v = [];
      const q = (a, b, c, d) => {
        v.push(...p[a], ...p[b], ...p[c], ...p[a], ...p[c], ...p[d]);
      };
      q(4, 7, 6, 5); // top frost crest
      q(0, 3, 7, 4); // left bevel slope
      q(1, 5, 6, 2); // right bevel slope
      q(0, 4, 5, 1); // rear taper
      q(3, 2, 6, 7); // front taper
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      geo.computeVertexNormals();
      STATIC_GEOS.frostRidge = protect(geo);
    }

    if (!STATIC_GEOS.sublimationPit) {
      // Sunken dark-rimmed Sputnik Planitia sublimation pit dimple
      const pts = [
        new THREE.Vector3(0.01, -0.07, 0),
        new THREE.Vector3(0.42, -0.06, 0),
        new THREE.Vector3(0.62, 0.04, 0),
        new THREE.Vector3(0.76, 0.15, 0),
        new THREE.Vector3(0.92, 0.06, 0),
        new THREE.Vector3(1.12, -0.06, 0)
      ];
      const geo = new THREE.LatheGeometry(pts, 12);
      geo.computeVertexNormals();
      STATIC_GEOS.sublimationPit = protect(geo);
    }

    if (!STATIC_GEOS.nhDish) {
      // Iconic 2.1m Cassegrain parabolic High-Gain Dish Antenna for New Horizons
      const pts = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const r = 0.04 + f * 1.24;
        const y = 0.28 * f * f;
        pts.push(new THREE.Vector3(r, y, 0));
      }
      const geo = new THREE.LatheGeometry(pts, 28);
      geo.computeVertexNormals();
      STATIC_GEOS.nhDish = protect(geo);
    }

    return STATIC_GEOS;
  }

  // --- Terrain Surface Slope Alignment Helper (zero per-call allocation) ---
  function _alignToTerrain(surface, x, z, yaw, tiltScale, outQuat, tmpUp, tmpN, tmpTiltQ, tmpYawQ, tmpEuler) {
    const eps = 0.7;
    const hL = surface.getHeight(x - eps, z);
    const hR = surface.getHeight(x + eps, z);
    const hD = surface.getHeight(x, z - eps);
    const hU = surface.getHeight(x, z + eps);
    tmpN.set((hL - hR) * tiltScale, 2 * eps, (hD - hU) * tiltScale).normalize();
    tmpTiltQ.setFromUnitVectors(tmpUp, tmpN);
    tmpEuler.set(0, yaw, 0);
    tmpYawQ.setFromEuler(tmpEuler);
    outQuat.copy(tmpTiltQ).multiply(tmpYawQ);
  }

  // --- Soft Radial Glow Sprite Texture (auto-disposed with material in group) ---
  function _makeSoftGlowTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(225,245,255,0.82)');
    g.addColorStop(0.65, 'rgba(150,210,255,0.22)');
    g.addColorStop(1, 'rgba(100,180,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- Custom Instanced Crystalline Water-Ice Berg Shader ---
  function _makeWaterIceBergMat(sunDir, fogColorHex, fogNear, fogFar) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: { value: sunDir.clone() },
        uSkyCol: typeof GLOBAL_SKY_COL !== 'undefined' ? GLOBAL_SKY_COL : { value: new THREE.Color(0x5b82ba) },
        uGroundCol: typeof GLOBAL_GROUND_COL !== 'undefined' ? GLOBAL_GROUND_COL : { value: new THREE.Color(0x4a383a) },
        uFogColor: { value: new THREE.Color(fogColorHex) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        varying float vLocalY;
        void main() {
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vLocalY = position.y;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(0.84, 0.94, 1.0);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir;
        uniform vec3 uSkyCol;
        uniform vec3 uGroundCol;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        varying float vLocalY;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          float ndl = max(dot(N, L), 0.0);
          float wrap = max((dot(N, L) + 0.35) / 1.35, 0.0);
          // Subtle tholin dust clinging near base, pure granite-hard blue-white water ice higher up
          vec3 baseDust = vec3(0.56, 0.36, 0.33);
          float iceMask = smoothstep(-0.08, 0.46, vLocalY);
          vec3 alb = mix(baseDust, vC, iceMask);
          // Subsurface glacial sapphire scatter in shadow troughs
          vec3 hemi = mix(max(uGroundCol, vec3(0.18, 0.24, 0.34)), max(uSkyCol, vec3(0.45, 0.64, 0.88)), N.y * 0.5 + 0.5) * 0.64;
          vec3 subBlue = vec3(0.16, 0.38, 0.64) * (1.0 - ndl) * 0.36 * iceMask;
          // Crisp crystalline ice specular + rim glint
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 44.0) * 0.72 * iceMask;
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
          vec3 rim = vec3(0.62, 0.88, 1.0) * fres * 0.48;
          vec3 col = alb * (hemi + wrap * 1.12 + vec3(0.08, 0.11, 0.16)) + subBlue + vec3(0.92, 0.98, 1.0) * spec + rim;
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), 1.0);
        }
      `
    });
  }

  // --- Custom Instanced Tartarus Dorsa Methane-Ice Penitente Shader ---
  function _makePenitenteMat(sunDir, fogColorHex, fogNear, fogFar) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: { value: sunDir.clone() },
        uSkyCol: typeof GLOBAL_SKY_COL !== 'undefined' ? GLOBAL_SKY_COL : { value: new THREE.Color(0x5b82ba) },
        uGroundCol: typeof GLOBAL_GROUND_COL !== 'undefined' ? GLOBAL_GROUND_COL : { value: new THREE.Color(0x523834) },
        uFogColor: { value: new THREE.Color(fogColorHex) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar },
        uTime: { value: 0 },
        uGlint: { value: 0 },
        uGlintOrigin: { value: new THREE.Vector3(28, 0, 14) }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        varying float vH;
        void main() {
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vH = clamp(position.y / 4.4, 0.0, 1.0);
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(0.96, 0.86, 0.84);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir;
        uniform vec3 uSkyCol;
        uniform vec3 uGroundCol;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uTime;
        uniform float uGlint;
        uniform vec3 uGlintOrigin;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        varying float vH;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          float ndl = max(dot(N, L), 0.0);
          float wrap = max((dot(N, L) + 0.36) / 1.36, 0.0);
          // Tholin-dusted warm rose base transitioning to bright pale-ivory methane frost crest
          vec3 rootCol = vec3(0.62, 0.36, 0.34);
          vec3 crestCol = mix(vC, vec3(0.99, 0.94, 0.92), smoothstep(0.55, 0.96, vH));
          vec3 alb = mix(rootCol, crestCol, smoothstep(0.02, 0.34, vH));
          vec3 hemi = mix(max(uGroundCol, vec3(0.20, 0.21, 0.28)), max(uSkyCol, vec3(0.46, 0.62, 0.86)), N.y * 0.5 + 0.5) * 0.60;
          // Backlit methane-blade translucency along razor tips
          float backlit = pow(max(dot(-V, L), 0.0), 3.0) * smoothstep(0.35, 0.95, vH);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 36.0) * (0.45 + 0.45 * vH);
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.8);
          vec3 rim = mix(vec3(0.65, 0.84, 1.0), vec3(1.0, 0.82, 0.88), vH) * fres * 0.44;
          vec3 col = alb * (hemi + wrap * 1.08 + vec3(0.08, 0.09, 0.12))
            + vec3(1.0, 0.86, 0.90) * backlit * 0.42
            + vec3(1.0, 0.95, 0.94) * spec
            + rim;
          // Shimmering solar-sublimation wave triggered by Tartarus Dorsa Resonator
          if (uGlint > 0.005) {
            float d = length(vW.xz - uGlintOrigin.xz);
            float wave = exp(-pow((d - (1.0 - uGlint) * 95.0) / 10.0, 2.0));
            float sparkle = 0.65 + 0.35 * sin(vW.x * 2.1 + vW.z * 1.9 - uTime * 9.0);
            col += mix(vec3(0.62, 0.92, 1.0), vec3(1.0, 0.78, 0.92), vH) * wave * uGlint * sparkle * 1.25;
          }
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), 1.0);
        }
      `
    });
  }

  // --- Layered Backlit Blue Atmospheric Haze Shader (New Horizons 2015 iconic halo) ---
  function _makeBlueHazeBandMat(sunDir, layerSeed, baseOpacity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir.clone() },
        uSeed: { value: layerSeed },
        uBaseOpacity: { value: baseOpacity },
        uSweepAz: { value: 0 },
        uSweepBoost: { value: 0 }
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
        uniform vec3 uSunDir;
        uniform float uSeed;
        uniform float uBaseOpacity;
        uniform float uSweepAz;
        uniform float uSweepBoost;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          float y = vUv.y;
          // Seamless feathered top & bottom envelope (no hard cylinder rim)
          float env = smoothstep(0.0, 0.18, y) * smoothstep(1.0, 0.62, y);
          if (env < 0.002) discard;

          vec3 dir = normalize(vW);
          float az = atan(dir.x, -dir.z);
          float drift = uTime * (0.018 + uSeed * 0.006);

          // 20+ delicate concentric stratospheric methane-nitrogen haze layers
          float w1 = sin(y * 56.0 + uSeed * 4.3 + sin(az * 3.0 + drift) * 0.8);
          float w2 = sin(y * 112.0 - uSeed * 2.7 + cos(az * 5.0 - drift * 1.4) * 0.6);
          float w3 = sin(y * 28.0 + uSeed * 1.9 + sin(az * 2.0 - drift * 0.7) * 0.5);
          float fineStrata = 0.42 + 0.30 * smoothstep(-0.35, 0.85, w1)
                                  + 0.18 * smoothstep(-0.2, 0.9, w2)
                                  + 0.14 * smoothstep(-0.4, 0.8, w3);

          // Stronger backlit forward scatter toward Pluto's 40-AU Sun
          float sunAlign = max(dot(normalize(vec3(dir.x, 0.12, dir.z)), normalize(vec3(uSunDir.x, 0.12, uSunDir.z))), 0.0);
          float backlit = 0.52 + 0.48 * pow(sunAlign, 2.2) + 0.34 * pow(sunAlign, 7.0);

          // New Horizons Blue-Haze Spectrometer harmonic sweep highlight
          float dAz = atan(sin(az - uSweepAz), cos(az - uSweepAz));
          float scanBand = exp(-pow(dAz / 0.28, 2.0)) * uSweepBoost;
          float scanStrata = 0.55 + 0.45 * smoothstep(-0.1, 0.9, sin(y * 138.0 - uTime * 3.2));

          vec3 deepSapphire = vec3(0.18, 0.46, 0.92);
          vec3 iceCerulean = vec3(0.46, 0.79, 1.0);
          vec3 pearlBacklit = vec3(0.76, 0.93, 1.0);
          vec3 col = mix(deepSapphire, iceCerulean, clamp(fineStrata * 0.72 + (1.0 - y) * 0.28, 0.0, 1.0));
          col = mix(col, pearlBacklit, pow(sunAlign, 5.0) * 0.48);
          col += vec3(0.42, 0.88, 1.0) * scanBand * scanStrata * 1.15;

          float a = env * fineStrata * backlit * uBaseOpacity + env * scanBand * scanStrata * 0.42;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.82));
        }
      `
    });
  }

  // --- Sputnik Planitia Polygonal Convection Seam Apron Shader ---
  function _makeConvectionApronMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uPhase: { value: 0 },
        uSurge: { value: 0 }
      },
      vertexShader: `
        varying vec2 vP;
        void main() {
          vP = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uPhase;
        uniform float uSurge;
        varying vec2 vP;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float ang = atan(vP.y, vP.x);
          // Hexagonal distance metric for authentic polygonal Sputnik Planitia cell geometry
          float sector = mod(ang + 3.14159265, 1.04719755) - 0.52359878;
          float hexR = r * cos(sector) / 0.8660254;
          // Concentric polygonal frost seams + 6 radial cell boundary cracks
          float outerHex = exp(-pow((hexR - 0.84) / 0.055, 2.0));
          float innerHex = exp(-pow((hexR - 0.46) / 0.048, 2.0));
          float radialSeam = exp(-pow(abs(sin(ang * 3.0)) * r / 0.042, 2.0)) * smoothstep(0.16, 0.34, r) * smoothstep(0.96, 0.82, hexR);
          // Smoothly integrated outward pulsing convection ripple wave
          float ripple = 0.5 + 0.5 * sin(hexR * 14.0 - uPhase * 6.2831853);
          float pulseRing = exp(-pow((hexR - fract(uPhase)) / 0.09, 2.0)) * (0.28 + uSurge * 0.95);

          float coreGlow = exp(-r * r * 9.5) * (0.45 + uSurge * 0.85);
          float seams = (outerHex * 0.85 + innerHex * 0.70 + radialSeam * 0.72) * (0.42 + 0.58 * ripple + uSurge * 0.75);
          float edgeFade = smoothstep(1.0, 0.82, r);
          float intensity = (seams + pulseRing + coreGlow) * edgeFade;

          vec3 roseIce = vec3(1.0, 0.62, 0.82);
          vec3 cryoCyan = vec3(0.42, 0.90, 1.0);
          vec3 col = mix(cryoCyan, roseIce, clamp(coreGlow * 0.9 + (1.0 - hexR) * 0.55 + uSurge * 0.25, 0.0, 1.0));
          float a = clamp(intensity * (0.44 + uSurge * 0.46), 0.0, 0.92);
          if (a < 0.005) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
  }

  // --- Sublimation Plume Volumetric Mist Shader ---
  function _makeSublimationPlumeMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uScroll: { value: 0 },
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
        uniform float uScroll;
        uniform float uSurge;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          float y = vUv.y;
          float env = smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.18, y);
          vec3 V = normalize(cameraPosition - vW);
          float edgeSoft = pow(abs(dot(normalize(vN), V)), 0.72);
          float scroll = y * 6.5 - uScroll;
          float wisp = 0.52
            + 0.28 * sin(scroll + vUv.x * 18.85)
            + 0.20 * cos(scroll * 1.7 - vUv.x * 12.56 + y * 4.0);
          vec3 warmPink = vec3(1.0, 0.65, 0.84);
          vec3 iceCyan = vec3(0.45, 0.90, 1.0);
          vec3 col = mix(warmPink, iceCyan, smoothstep(0.12, 0.86, y));
          float alpha = env * edgeSoft * clamp(wisp, 0.15, 1.0) * (0.14 + uSurge * 0.56);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        }
      `
    });
  }

  // --- New Horizons Cerulean Spectrometer Horizon Sweep Fan Shader ---
  function _makeSpectrometerFanMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0 }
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
        uniform float uPower;
        varying vec2 vUv;
        void main() {
          if (uPower < 0.005) discard;
          // vUv.y = distance along beam (0 at probe -> 1 toward horizon haze)
          // vUv.x = fan width (0..1, peak along 0.5)
          float lateral = 1.0 - abs(vUv.x * 2.0 - 1.0);
          float core = pow(clamp(lateral, 0.0, 1.0), 2.0);
          float distFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float pulses = 0.68 + 0.32 * sin(vUv.y * 38.0 - uTime * 11.0);
          float fineGrid = 0.78 + 0.22 * sin(vUv.x * 48.0);
          vec3 col = mix(vec3(0.24, 0.72, 1.0), vec3(0.74, 0.96, 1.0), core * 0.7 + (1.0 - vUv.y) * 0.3);
          float a = core * distFade * pulses * fineGrid * uPower * 0.62;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.78));
        }
      `
    });
  }

  // --- Helper: Check Pluto landmark & pad clearances cleanly ---
  function _isClearOfPlutoCore(x, z, helpers, padR, opts) {
    if (!helpers.isClear(x, z, padR)) return false;
    if (Math.hypot(x, z - 13) < 15.5) return false;
    const dTom = Math.hypot(x - LM_TOMBAUGH_X, z - LM_TOMBAUGH_Z);
    const dNor = Math.hypot(x - LM_NORGAY_X, z - LM_NORGAY_Z);
    const dWri = Math.hypot(x - LM_WRIGHT_X, z - LM_WRIGHT_Z);
    if (dTom < (opts.minTombaugh ?? LM_TOMBAUGH_R)) return false;
    if (dNor < (opts.minNorgay ?? LM_NORGAY_R)) return false;
    if (dWri < (opts.minWright ?? LM_WRIGHT_R)) return false;
    return true;
  }

  // ============================================================================
  // Register Pluto Surface Module
  // ============================================================================
  registerPlanetModule('pluto', {
    // 1) Geological Sculpting:
    //    - Sputnik Planitia polygonal nitrogen-ice convection domes & sunken seams
    //    - Cthulhu Macula dark crimson tholin shoreline berms
    //    - Tartarus Dorsa sharp-crested bladed methane-ice ridge ripples
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // A. Sputnik Planitia polygonal nitrogen-ice convection cells (north-central basin & apron)
      const dTom = Math.hypot(x - LM_TOMBAUGH_X, z - LM_TOMBAUGH_Z);
      const spRegion = _smoothstep(46, 20, dTom) * _smoothstep(4, -10, z);
      // Keep the central Tombaugh crystal landmark crisp & calm, and keep interactable pad smooth
      const dCore = Math.hypot(x - 16, z + 2);
      const spMask = spRegion * _smoothstep(4.5, 10.5, dTom) * _smoothstep(2.8, 7.2, dCore);
      if (spMask > 0.002) {
        const edge = _voronoiEdge(x, z, 11.5);
        const dome = _smoothstep(0.04, 0.34, edge);
        const trough = (1.0 - _smoothstep(0.0, 0.12, edge));
        const rimLip = Math.exp(-Math.pow((edge - 0.14) / 0.06, 2)) * 0.14;
        delta += (dome * 0.36 - trough * 0.30 + rimLip) * spMask;
      }

      // B. Cthulhu Macula crimson tholin shoreline berms (western / southwestern fractured flanks)
      const dNor = Math.hypot(x - LM_NORGAY_X, z - LM_NORGAY_Z);
      const dNH = Math.hypot(x + 16, z - 2);
      const cthulhuBand = _smoothstep(-10, -34, x) * _smoothstep(-16, 16, z)
        * _smoothstep(17, 25, dNor)
        * _smoothstep(5.5, 11.5, dNH)
        * _smoothstep(145, 95, Math.hypot(x, z));
      if (cthulhuBand > 0.002) {
        const ridgeN = typeof fbm2 === 'function' ? fbm2(x * 0.045 + 3.1, z * 0.045 - 2.4, 3) : 0;
        const berm = (1.0 - Math.abs(ridgeN)) * 1.45 + Math.sin(x * 0.11 - z * 0.07) * 0.35;
        delta += berm * cthulhuBand;
      }

      // C. Tartarus Dorsa sharp-crested bladed methane-ice ridge ripples (eastern/SE clear pockets)
      const dWri = Math.hypot(x - LM_WRIGHT_X, z - LM_WRIGHT_Z);
      const dRes = Math.hypot(x - 28, z - 14);
      const tartarusPocket = _smoothstep(16, 36, x) * _smoothstep(-6, 16, z)
        * _smoothstep(19, 27, dWri)
        * _smoothstep(4.2, 9.5, dRes)
        * _smoothstep(146, 98, Math.hypot(x, z));
      if (tartarusPocket > 0.002) {
        // Align ridge ripples perpendicular to Pluto's NE Sun azimuth (30 deg)
        const sunProj = x * SUN_DIR_X + z * SUN_DIR_Z;
        const crossProj = -x * SUN_DIR_Z + z * SUN_DIR_X;
        const warp = Math.sin(crossProj * 0.09) * 1.45;
        const bladeWave = Math.pow(1.0 - Math.abs(Math.sin(sunProj * 0.36 + warp)), 1.75);
        delta += (bladeWave * 1.85 - 0.38) * tartarusPocket;
      }

      return delta;
    },

    // 2) Authentic Backlit Twilight Sky Tuning on Pluto Arrival
    onEnterSky(surface, helpers) {
      if (surface && surface.skyMat && surface.skyMat.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop && u.uTop.value) u.uTop.value.setHex(0x070d26);
        if (u.uMid && u.uMid.value) u.uMid.value.setHex(0x1b3369);
        if (u.uHoriz && u.uHoriz.value) u.uHoriz.value.setHex(0x6ca2df);
        if (u.uGlowCol && u.uGlowCol.value) u.uGlowCol.value.setHex(0xa8d6ff);
        if (u.uHaze) u.uHaze.value = 7.2;
      }
      if (surface && surface.scene && surface.scene.fog) {
        surface.scene.fog.color.setHex(0x3a568a);
        surface.scene.fog.near = 86;
        surface.scene.fog.far = 325;
      }
    },

    // 3) Build Authentic Pluto Surface Props, Instanced Geology, Blue Haze & Interactables
    build(surface, group, helpers) {
      const rng = helpers.makeRng(20150714); // July 14, 2015 — New Horizons Pluto flyby!
      const geos = _getStaticGeos(helpers.markShared);
      const sunDir = surface.sunDir ? surface.sunDir.clone().normalize() : new THREE.Vector3(SUN_DIR_X, SUN_DIR_Y, SUN_DIR_Z).normalize();
      const fogColorHex = surface.scene?.fog?.color?.getHex?.() ?? surface.spec?.fogColor ?? 0x3a568a;
      const fogNear = surface.scene?.fog?.near ?? 86;
      const fogFar = surface.scene?.fog?.far ?? 325;
      const fogCfg = { color: fogColorHex, near: fogNear, far: fogFar };

      // Pre-allocated scratch math objects (zero allocations in loops or update())
      const tmpPos = new THREE.Vector3();
      const tmpScale = new THREE.Vector3();
      const tmpEuler = new THREE.Euler();
      const tmpQuat = new THREE.Quaternion();
      const tmpTiltQ = new THREE.Quaternion();
      const tmpYawQ = new THREE.Quaternion();
      const tmpUp = new THREE.Vector3(0, 1, 0);
      const tmpN = new THREE.Vector3();
      const tmpMat = new THREE.Matrix4();
      const tmpCol = new THREE.Color();

      const state = {
        hazeMats: [],
        hazeMeshes: [],
        motesPoints: null,
        motesData: null,
        convection: null,
        newHorizons: null,
        tartarus: null,
        penitenteMat: null,
        fxScratch: new THREE.Vector3()
      };

      // ======================================================================
      // A. INTERACTABLE 1: Sputnik Planitia Nitrogen Convection Core (16, -2)
      // ======================================================================
      const convItem = helpers.addInteractable({
        id: 'pluto_convection_core',
        label: 'Pulse Convection Core',
        badge: 'Sputnik Convection Core',
        x: 16,
        z: -2,
        badgeY: 5.0,
        ringRadius: 2.35,
        radius: 7.6,
        autoRadius: 3.3,
        cooldown: 8.5,
        color: 0xffa6d0,
        onTrigger: ({ surface: s, state: st, helpers: h, item, firstTime }) => {
          if (st.convection) {
            st.convection.surge = 1.0;
          }
          // Ethereal cryo-plume shimmer chime
          if (h.audio && typeof h.audio.tone === 'function') {
            h.audio.tone(174.61, { type: 'sine', dur: 1.15, vol: 0.14, slide: 349.23, attack: 0.04, lp: 1200, echo: true });
            h.audio.tone(523.25, { type: 'triangle', dur: 0.9, vol: 0.09, at: 0.08, slide: 783.99, lp: 2600, echo: true });
            h.audio.tone(1046.5, { type: 'sine', dur: 1.1, vol: 0.06, at: 0.18, lp: 3200, echo: true });
          }
          if (s.fx) {
            st.fxScratch.set(item.x, item.y + 1.8, item.z);
            s.fx.burst(st.fxScratch, {
              count: 30, speed: 6.2, size: 0.48, life: 1.05,
              colors: [0xffa6d0, 0x7eeeff, 0xfbf5ef]
            });
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner('<b>Sputnik Planitia Convection Core:</b> Sputnik Planitia slowly churns like a frozen lava lamp — renewing Pluto’s heart every 500,000 years! <b>+6 ◆</b>', 4.6);
          } else {
            h.showBanner('<b>Sublimation Vent Active:</b> Warm buoyant nitrogen ice pulses outward along Sputnik Planitia’s polygonal glacier seams!', 3.2);
          }
        }
      });

      {
        const root = convItem.root;
        // Glowing polygonal convection-cell glacier seam apron flush on ground
        const apronMat = _makeConvectionApronMat();
        const apronGeo = new THREE.CircleGeometry(5.8, 36);
        const apron = new THREE.Mesh(apronGeo, apronMat);
        apron.rotation.x = -Math.PI * 0.5;
        apron.position.y = 0.07;
        root.add(apron);

        // Raised hexagonal nitrogen-frost rim chunks framing the cell
        const frostMat = helpers.sciFiMat(0xf4ebe6, { roughness: 0.42, metalness: 0.08, rimColor: 0xffc8e2, rimStrength: 0.34 });
        const rimIceMat = helpers.sciFiMat(0xcdeaff, { roughness: 0.20, metalness: 0.16, rimColor: 0x80e8ff, rimStrength: 0.52 });
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const bx = Math.cos(ang) * 4.55;
          const bz = Math.sin(ang) * 4.55;
          const berm = new THREE.Mesh(geos.frostRidge, frostMat);
          berm.position.set(bx, 0.05, bz);
          berm.rotation.set(0, -ang, 0);
          berm.scale.set(1.15, 1.05, 4.35);
          root.add(berm);
          if (i % 2 === 0) {
            const chip = new THREE.Mesh(geos.iceBerg, rimIceMat);
            chip.position.set(Math.cos(ang + 0.45) * 4.2, 0.04, Math.sin(ang + 0.45) * 4.2);
            chip.rotation.set(0.12, ang * 1.7, -0.08);
            chip.scale.set(0.62, 0.72, 0.58);
            root.add(chip);
          }
        }

        // Central dark-rimmed sublimation vent throat
        const ventDarkMat = helpers.sciFiMat(0x202d44, { roughness: 0.55, metalness: 0.3, rimColor: 0x70d8ff, rimStrength: 0.3 });
        const ventGlowMat = new THREE.MeshBasicMaterial({
          color: 0xffa6d0, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
        });
        helpers.addPart(root, helpers.GEO.cyl, ventDarkMat, [0, 0.12, 0], { scale: [1.18, 0.26, 1.18] });
        helpers.addPart(root, helpers.GEO.torus, frostMat, [0, 0.24, 0], { scale: [1.12, 1.12, 0.75], rot: [Math.PI * 0.5, 0, 0] });
        const throatDisc = helpers.addPart(root, helpers.GEO.disc, ventGlowMat, [0, 0.26, 0], { scale: 0.92, rot: [-Math.PI * 0.5, 0, 0] });

        // Crystalline Thermal Convection Probe planted cleanly over the vent
        const tiMat = helpers.sciFiMat(0x9fb5cc, { roughness: 0.28, metalness: 0.72, env: 0.65, rimColor: 0xc8ebff, rimStrength: 0.32 });
        const darkAlloy = helpers.sciFiMat(0x28364c, { roughness: 0.38, metalness: 0.58, rimColor: 0x72d4ff, rimStrength: 0.28 });
        const crystalCoreMat = helpers.sciFiMat(0x9cf2ff, {
          roughness: 0.12, metalness: 0.18, emissive: 0xff8ec8, emissiveIntensity: 0.62,
          rimColor: 0xffffff, rimStrength: 0.58, opacity: 0.88, transparent: true, unique: true
        });
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb2dc });

        // 3 Tripod Ice-Anchor Legs
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.35;
          const fx = Math.cos(a) * 1.48;
          const fz = Math.sin(a) * 1.48;
          helpers.addPart(root, helpers.GEO.cyl, darkAlloy, [fx, 0.12, fz], { scale: [0.24, 0.18, 0.24] });
          const leg = new THREE.Mesh(helpers.GEO.cyl, tiMat);
          leg.position.set(fx * 0.56, 0.92, fz * 0.56);
          leg.scale.set(0.085, 2.02, 0.085);
          leg.rotation.set(Math.sin(a) * 0.44, 0, -Math.cos(a) * 0.44);
          root.add(leg);
        }

        // Central Thermal Cryo-Probe Column & Crystalline Nitrogen Sample Core
        helpers.addPart(root, helpers.GEO.cyl, darkAlloy, [0, 1.38, 0], { scale: [0.46, 0.44, 0.46] });
        const coreTube = helpers.addPart(root, helpers.GEO.cyl, crystalCoreMat, [0, 2.25, 0], { scale: [0.32, 1.36, 0.32] });
        helpers.addPart(root, helpers.GEO.torusThin, tiMat, [0, 1.72, 0], { scale: 0.44, rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(root, helpers.GEO.torusThin, tiMat, [0, 2.78, 0], { scale: 0.44, rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(root, helpers.GEO.cyl, darkAlloy, [0, 3.08, 0], { scale: [0.38, 0.34, 0.38] });
        const beaconCrystal = helpers.addPart(root, helpers.GEO.octa, beaconMat, [0, 3.68, 0], { scale: [0.28, 0.44, 0.28] });

        // Rotating Cryo-Thermocouple Vane Carousel
        const vaneHub = new THREE.Group();
        vaneHub.position.set(0, 3.08, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const arm = new THREE.Group();
          arm.rotation.y = a;
          helpers.addPart(arm, helpers.GEO.box, tiMat, [0.58, 0, 0], { scale: [0.95, 0.06, 0.14] });
          helpers.addPart(arm, helpers.GEO.box, rimIceMat, [1.05, 0.16, 0], { scale: [0.22, 0.48, 0.06], rot: [0.28, 0, 0] });
          vaneHub.add(arm);
        }
        root.add(vaneHub);

        // Volumetric Nitrogen-Ice Sublimation Plume Cones (inner warm-pink + outer blue-mist veil)
        const plumeMat = _makeSublimationPlumeMat();
        const plumeGeo = new THREE.CylinderGeometry(2.1, 0.34, 12.2, 20, 1, true);
        const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
        plumeMesh.position.y = 6.35;
        root.add(plumeMesh);

        // Rising Nitrogen-Ice Sublimation Particles (96 pre-allocated points)
        const pCount = 96;
        const pPositions = new Float32Array(pCount * 3);
        const pColors = new Float32Array(pCount * 3);
        const pMeta = new Float32Array(pCount * 4); // [phase, speed, angle, radiusSpread]
        const cPink = new THREE.Color(0xffaad4);
        const cCyan = new THREE.Color(0x7eeeff);
        const cIvory = new THREE.Color(0xf8f3f0);
        for (let i = 0; i < pCount; i++) {
          const ph = rng();
          const spd = 0.24 + rng() * 0.22;
          const ang = rng() * Math.PI * 2;
          const spr = 0.25 + rng() * 0.75;
          pMeta[i * 4] = ph;
          pMeta[i * 4 + 1] = spd;
          pMeta[i * 4 + 2] = ang;
          pMeta[i * 4 + 3] = spr;
          const pick = i % 3 === 0 ? cPink : (i % 3 === 1 ? cCyan : cIvory);
          pColors[i * 3] = pick.r;
          pColors[i * 3 + 1] = pick.g;
          pColors[i * 3 + 2] = pick.b;
          const h = ph * 11.5;
          const rad = (0.28 + ph * 2.15) * spr;
          pPositions[i * 3] = Math.cos(ang) * rad;
          pPositions[i * 3 + 1] = 0.4 + h;
          pPositions[i * 3 + 2] = Math.sin(ang) * rad;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPositions, 3));
        pGeo.setAttribute('color', new THREE.Float32BufferAttribute(pColors, 3));
        const pMat = new THREE.PointsMaterial({
          size: 0.78,
          map: _makeSoftGlowTex(),
          vertexColors: true,
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const plumePts = new THREE.Points(pGeo, pMat);
        root.add(plumePts);

        state.convection = {
          apronMat,
          plumeMat,
          plumeMesh,
          plumePts,
          plumePosAttr: pGeo.attributes.position,
          plumePosArr: pPositions,
          plumeMeta: pMeta,
          plumeMatPts: pMat,
          vaneHub,
          beaconCrystal,
          throatDisc,
          coreTube,
          crystalCoreMat,
          surge: 0,
          pulsePhase: 0,
          plumeScroll: 0,
          swirl: 0
        };
      }

      // ======================================================================
      // B. INTERACTABLE 2: New Horizons Flyby Monument & Blue-Haze Spectrometer (-16, 2)
      // ======================================================================
      const nhItem = helpers.addInteractable({
        id: 'pluto_new_horizons',
        label: 'Sweep Blue Haze',
        badge: 'New Horizons Probe',
        x: -16,
        z: 2,
        badgeY: 5.1,
        ringRadius: 2.35,
        radius: 7.6,
        autoRadius: 3.3,
        cooldown: 8.5,
        color: 0x6ce0ff,
        onTrigger: ({ surface: s, state: st, helpers: h, item, firstTime }) => {
          if (st.newHorizons) {
            st.newHorizons.sweepTimer = 6.8;
            st.newHorizons.sweepAngle = -1.65;
          }
          // Ethereal crystalline New Horizons flyby telemetry melody (D-Lydian bell harmonics)
          if (h.audio && typeof h.audio.tone === 'function') {
            const notes = [587.33, 739.99, 880.0, 1108.73, 1318.51, 1479.98];
            for (let i = 0; i < notes.length; i++) {
              h.audio.tone(notes[i], {
                type: i % 2 === 0 ? 'sine' : 'triangle',
                dur: 1.25,
                vol: i === 0 ? 0.11 : 0.08,
                at: i * 0.11,
                attack: 0.025,
                lp: 3400,
                echo: true
              });
            }
          }
          if (s.fx) {
            st.fxScratch.set(item.x, item.y + 2.4, item.z);
            s.fx.burst(st.fxScratch, {
              count: 28, speed: 5.8, size: 0.44, life: 0.95,
              colors: [0x6ce0ff, 0xffd770, 0xd4f4ff]
            });
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner('<b>New Horizons Spectrometer:</b> New Horizons flew 12,500 km past Pluto in 2015, revealing 20+ delicate blue methane-haze layers! <b>+6 ◆</b>', 4.6);
          } else {
            h.showBanner('<b>Alice & Ralph Spectrometer Sweep:</b> Scanning Pluto’s backlit layered blue nitrogen-methane horizon haze!', 3.2);
          }
        }
      });

      {
        const root = nhItem.root;
        const goldFoil = helpers.sciFiMat(0xe8b944, {
          roughness: 0.24, metalness: 0.84, env: 0.92, rimColor: 0xffe9a6, rimStrength: 0.44
        });
        const dishWhite = helpers.sciFiMat(0xf4f8ff, {
          roughness: 0.34, metalness: 0.12, env: 0.45, rimColor: 0x9cd8ff, rimStrength: 0.32, side: THREE.DoubleSide
        });
        const rtgCarbon = helpers.sciFiMat(0x1f242e, {
          roughness: 0.46, metalness: 0.56, rimColor: 0x80a8d4, rimStrength: 0.25
        });
        const silverMat = helpers.sciFiMat(0xb8cde0, {
          roughness: 0.26, metalness: 0.78, env: 0.7, rimColor: 0xd8f0ff, rimStrength: 0.3
        });
        const pedDark = helpers.sciFiMat(0x243148, {
          roughness: 0.42, metalness: 0.52, rimColor: 0x6cc8ff, rimStrength: 0.34
        });
        const lensGlow = new THREE.MeshBasicMaterial({ color: 0x6eeeff });
        const rtgWarmGlow = new THREE.MeshBasicMaterial({ color: 0xff8a3d });

        // Stepped Cryogenic Flyby Monument Pedestal
        const baseOctGeo = new THREE.CylinderGeometry(1.75, 2.15, 0.42, 8);
        const baseOct = new THREE.Mesh(baseOctGeo, pedDark);
        baseOct.position.y = 0.21;
        root.add(baseOct);
        helpers.addPart(root, helpers.GEO.torusThin, new THREE.MeshBasicMaterial({
          color: 0x6ce0ff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false
        }), [0, 0.45, 0], { scale: 1.82, rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(root, helpers.GEO.cyl, silverMat, [0, 1.18, 0], { scale: [0.22, 1.56, 0.22] });
        helpers.addPart(root, helpers.GEO.torusThin, goldFoil, [0, 1.72, 0], { scale: 0.42, rot: [Math.PI * 0.5, 0, 0] });

        // Gleaming Miniature NASA New Horizons Spacecraft Assembly
        const probePivot = new THREE.Group();
        probePivot.position.set(0, 2.38, 0);
        // Orient +Z of probePivot directly toward Charon hanging locked in Pluto's sky!
        const dxC = CHARON_POS_X - nhItem.x;
        const dyC = CHARON_POS_Y - (nhItem.y + 2.38);
        const dzC = CHARON_POS_Z - nhItem.z;
        const yawToCharon = Math.atan2(dxC, dzC);
        const pitchToCharon = -Math.atan2(dyC, Math.hypot(dxC, dzC));
        probePivot.rotation.set(0, yawToCharon, 0);
        root.add(probePivot);

        // Tilted Spacecraft Craft Frame
        const craft = new THREE.Group();
        craft.rotation.set(pitchToCharon * 0.55, 0, 0.08);
        probePivot.add(craft);

        // 1) Signature Gold-Foil Triangular Piano-Shaped Main Bus
        const busTriGeo = new THREE.CylinderGeometry(0.96, 1.02, 0.54, 3);
        const busTri = new THREE.Mesh(busTriGeo, goldFoil);
        busTri.rotation.y = Math.PI / 3;
        craft.add(busTri);
        // Secondary gold MLI electronics deck box extending toward the instrument face
        helpers.addPart(craft, helpers.GEO.box, goldFoil, [0, -0.02, 0.54], { scale: [0.84, 0.48, 0.72] });
        // Rear gold thruster collar
        helpers.addPart(craft, helpers.GEO.cyl, silverMat, [0, -0.34, -0.18], { scale: [0.34, 0.16, 0.34] });

        // 2) Iconic 2.1m White Cassegrain High-Gain Dish Antenna mounted atop bus
        const dishGrp = new THREE.Group();
        dishGrp.position.set(0, 0.38, -0.06);
        dishGrp.rotation.set(-0.22, 0, 0.05); // Tilted skyward toward Earth
        const dishMesh = new THREE.Mesh(geos.nhDish, dishWhite);
        dishGrp.add(dishMesh);
        // Crisp rim ring + central feed horn + 3 tripod feed struts
        helpers.addPart(dishGrp, helpers.GEO.torusThin, silverMat, [0, 0.28, 0], { scale: 1.28, rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(dishGrp, helpers.GEO.cyl, dishWhite, [0, 0.62, 0], { scale: [0.16, 0.26, 0.16] }); // Cassegrain sub-reflector
        helpers.addPart(dishGrp, helpers.GEO.cone, silverMat, [0, 0.86, 0], { scale: [0.12, 0.24, 0.12] }); // Medium-gain top horn
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const strut = new THREE.Mesh(helpers.GEO.cyl, silverMat);
          strut.position.set(Math.cos(a) * 0.38, 0.38, Math.sin(a) * 0.38);
          strut.scale.set(0.026, 0.78, 0.026);
          strut.rotation.set(-Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58);
          dishGrp.add(strut);
        }
        craft.add(dishGrp);

        // 3) Iconic Protruding Black Finned RTG Plutonium Power Boom
        const rtgGrp = new THREE.Group();
        rtgGrp.position.set(-0.82, -0.04, -0.42);
        rtgGrp.rotation.set(0.18, -0.45, 1.24);
        helpers.addPart(rtgGrp, helpers.GEO.cyl, silverMat, [0, 0.18, 0], { scale: [0.14, 0.36, 0.14] });
        helpers.addPart(rtgGrp, helpers.GEO.torusThin, rtgWarmGlow, [0, 0.34, 0], { scale: 0.17, rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(rtgGrp, helpers.GEO.cyl, rtgCarbon, [0, 0.94, 0], { scale: [0.16, 1.18, 0.16] });
        // 4 longitudinal radiator fin pairs (8 radial cooling vanes)
        for (let i = 0; i < 4; i++) {
          helpers.addPart(rtgGrp, helpers.GEO.box, rtgCarbon, [0, 0.94, 0], {
            scale: [0.52, 1.06, 0.03],
            rot: [0, (i / 4) * Math.PI, 0]
          });
        }
        craft.add(rtgGrp);

        // 4) LORRI Telescopic Camera Barrel + Ralph/Alice Spectrometer Deck aimed straight at Charon!
        const lorriGrp = new THREE.Group();
        lorriGrp.position.set(0.32, 0.02, 0.88);
        lorriGrp.rotation.set(pitchToCharon * 0.45, 0, 0);
        // Main LORRI optical barrel
        helpers.addPart(lorriGrp, helpers.GEO.cyl, rtgCarbon, [0, 0, 0.28], { scale: [0.18, 0.72, 0.18], rot: [Math.PI * 0.5, 0, 0] });
        helpers.addPart(lorriGrp, helpers.GEO.torusThin, silverMat, [0, 0, 0.64], { scale: 0.18 });
        helpers.addPart(lorriGrp, helpers.GEO.disc, lensGlow, [0, 0, 0.65], { scale: 0.14 });
        // Ralph multispectral imager & Alice UV blue-haze spectrometer hood beside LORRI
        helpers.addPart(lorriGrp, helpers.GEO.box, silverMat, [-0.46, 0.05, 0.14], { scale: [0.34, 0.24, 0.44] });
        helpers.addPart(lorriGrp, helpers.GEO.box, rtgCarbon, [-0.46, 0.05, 0.38], { scale: [0.22, 0.14, 0.16] });
        helpers.addPart(lorriGrp, helpers.GEO.disc, lensGlow, [-0.46, 0.05, 0.47], { scale: 0.065 });
        // SWAP / PEPSSI plasma sensor dome on opposite wing
        helpers.addPart(craft, helpers.GEO.sphere, silverMat, [0.76, -0.06, -0.22], { scale: 0.18 });
        craft.add(lorriGrp);

        // 5) Sweeping Cerulean Blue-Haze Spectrometer Fan Beam (extends smoothly toward horizon haze)
        const specPivot = new THREE.Group();
        specPivot.position.set(0, 2.52, 0);
        const fanMat = _makeSpectrometerFanMat();
        // Trapezoidal wide horizon-sweeping light fan (narrow at probe, wide at distant haze)
        const fanGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
        const fPos = fanGeo.attributes.position;
        // PlaneGeometry default vertices: (-0.5, 0.5), (0.5, 0.5), (-0.5, -0.5), (0.5, -0.5)
        // Map bottom (uv.y = 0) to probe origin, top (uv.y = 1) to wide horizon fan 138m out and 18m up!
        fPos.setXYZ(0, -18.0, 17.5, 136.0); // top-left
        fPos.setXYZ(1, 18.0, 17.5, 136.0);  // top-right
        fPos.setXYZ(2, -0.22, 0.0, 0.8);    // bottom-left
        fPos.setXYZ(3, 0.22, 0.0, 0.8);     // bottom-right
        fPos.needsUpdate = true;
        fanGeo.computeBoundingSphere();
        const fanMesh = new THREE.Mesh(fanGeo, fanMat);
        fanMesh.frustumCulled = false;
        specPivot.add(fanMesh);
        // Crossed vertical spectral curtain sheet for volumetric parallax
        const fanVertGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
        const fvPos = fanVertGeo.attributes.position;
        fvPos.setXYZ(0, 0.0, 28.0, 136.0);
        fvPos.setXYZ(1, 0.0, 6.0, 136.0);
        fvPos.setXYZ(2, 0.0, 0.22, 0.8);
        fvPos.setXYZ(3, 0.0, -0.22, 0.8);
        fvPos.needsUpdate = true;
        fanVertGeo.computeBoundingSphere();
        const fanVertMesh = new THREE.Mesh(fanVertGeo, fanMat);
        fanVertMesh.frustumCulled = false;
        specPivot.add(fanVertMesh);
        root.add(specPivot);

        state.newHorizons = {
          craft,
          dishGrp,
          specPivot,
          fanMat,
          yawBase: yawToCharon,
          pitchBase: pitchToCharon * 0.55,
          sweepTimer: 0,
          sweepAngle: yawToCharon
        };
      }

      // ======================================================================
      // C. INTERACTABLE 3: Tartarus Dorsa Methane Penitente Resonator (28, 14)
      // ======================================================================
      const tartItem = helpers.addInteractable({
        id: 'pluto_tartarus_blades',
        label: 'Resonate Ice Blades',
        badge: 'Tartarus Dorsa Blades',
        x: 28,
        z: 14,
        badgeY: 5.2,
        ringRadius: 2.3,
        radius: 7.4,
        autoRadius: 3.3,
        cooldown: 8.0,
        color: 0xf7b8d4,
        onTrigger: ({ surface: s, state: st, helpers: h, item, firstTime }) => {
          if (st.tartarus) {
            st.tartarus.glint = 1.0;
          }
          // Crystalline wind-harp harmonics across frozen methane spires
          if (h.audio && typeof h.audio.tone === 'function') {
            const harp = [440.0, 659.25, 880.0, 987.77, 1318.51];
            for (let i = 0; i < harp.length; i++) {
              h.audio.tone(harp[i], {
                type: 'sine', dur: 1.35, vol: 0.085, at: i * 0.085, attack: 0.02, lp: 3600, echo: true
              });
            }
          }
          if (s.fx) {
            st.fxScratch.set(item.x, item.y + 2.2, item.z);
            s.fx.burst(st.fxScratch, {
              count: 26, speed: 6.0, size: 0.44, life: 0.95,
              colors: [0xf7b8d4, 0xfff0ea, 0x8ae6ff]
            });
          }
          if (firstTime) {
            h.awardCrystals(5);
            h.showBanner('<b>Tartarus Dorsa Bladed Terrain:</b> Sunlight carves methane ice into jagged penitente spires hundreds of meters tall — sculpted by sublimation! <b>+5 ◆</b>', 4.6);
          } else {
            h.showBanner('<b>Methane Penitente Resonance:</b> Sublimation frost glints ripple across the sun-tilted blades of Tartarus Dorsa!', 3.1);
          }
        }
      });

      {
        const root = tartItem.root;
        const heroBladeMat = helpers.sciFiMat(0xf5dcd9, {
          roughness: 0.24, metalness: 0.14, env: 0.55, rimColor: 0xffcce2, rimStrength: 0.52
        });
        const tiMat = helpers.sciFiMat(0xa6bdd4, { roughness: 0.28, metalness: 0.72, rimColor: 0xd0efff, rimStrength: 0.34 });
        const prismMat = helpers.sciFiMat(0xffc6e0, {
          roughness: 0.10, metalness: 0.22, emissive: 0x86e8ff, emissiveIntensity: 0.65,
          rimColor: 0xffffff, rimStrength: 0.62, unique: true
        });
        // 7 towering sun-leaning hero penitente spires forming a natural amphitheater
        const sunYaw = Math.atan2(SUN_DIR_X, SUN_DIR_Z);
        for (let i = 0; i < 7; i++) {
          const arcA = -0.95 + (i / 6) * 3.85;
          const dist = 3.2 + (i % 2) * 0.95;
          const bx = Math.cos(arcA) * dist;
          const bz = Math.sin(arcA) * dist;
          const hS = 0.85 + (i === 3 ? 0.65 : (i % 3) * 0.22);
          const sp = new THREE.Mesh(geos.penitenteBlade, heroBladeMat);
          sp.position.set(bx, -0.08, bz);
          sp.rotation.set(0.20, sunYaw + (i - 3) * 0.04, 0);
          sp.scale.set(0.95, hS, 0.95);
          root.add(sp);
        }
        // Central Cryo-Prism Sublimation Resonator
        helpers.addPart(root, helpers.GEO.cyl, tiMat, [0, 0.82, 0], { scale: [0.16, 1.64, 0.16] });
        helpers.addPart(root, helpers.GEO.cyl, tiMat, [0, 0.14, 0], { scale: [0.85, 0.28, 0.85] });
        const ringA = helpers.addPart(root, helpers.GEO.torusThin, tiMat, [0, 2.25, 0], { scale: 0.78 });
        const ringB = helpers.addPart(root, helpers.GEO.torusThin, new THREE.MeshBasicMaterial({
          color: 0xffc6e0, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
        }), [0, 2.25, 0], { scale: 0.60, rot: [Math.PI * 0.5, 0, 0] });
        const prism = helpers.addPart(root, helpers.GEO.octa, prismMat, [0, 2.25, 0], { scale: [0.34, 0.56, 0.34] });
        state.tartarus = { ringA, ringB, prism, prismMat, glint: 0 };
      }

      // ======================================================================
      // D. INSTANCED GEOLOGY 1: Sputnik Planitia Interlocking Polygonal Frost Cells
      //    & Sublimation Pits (true honeycomb lattice hugging glacier apron)
      // ======================================================================
      {
        const ridgePlacements = [];
        const pitPlacements = [];
        const hexR = 6.4; // Radius of each interlocking polygonal frost cell
        const rowStep = hexR * 1.5;
        const colStep = hexR * Math.sqrt(3);
        const edgeMap = Object.create(null);

        // Tile an interlocking hexagonal convection lattice around Sputnik Planitia
        for (let row = -6; row <= 5; row++) {
          for (let col = -5; col <= 5; col++) {
            const cx = col * colStep + ((row & 1) ? colStep * 0.5 : 0);
            const cz = -34 + row * rowStep;
            const dTom = Math.hypot(cx - LM_TOMBAUGH_X, cz - LM_TOMBAUGH_Z);
            if (dTom < 9.5 || dTom > 37.5) continue;
            if (cz > 6.5) continue;

            // Scatter 1-2 dark-rimmed sublimation pits inside clear glacier cells
            if (_isClearOfPlutoCore(cx, cz, helpers, 4.8, { minTombaugh: 9.0, minNorgay: 14.5, minWright: 16.5 })) {
              const pCount = rng() < 0.65 ? 2 : 1;
              for (let p = 0; p < pCount; p++) {
                const px = cx + (rng() - 0.5) * 4.4;
                const pz = cz + (rng() - 0.5) * 4.4;
                if (_isClearOfPlutoCore(px, pz, helpers, 4.2, { minTombaugh: 8.5, minNorgay: 14.5, minWright: 16.5 })) {
                  pitPlacements.push({ x: px, z: pz, s: 0.72 + rng() * 0.85, yaw: rng() * Math.PI * 2 });
                }
              }
            }

            // Emit the 6 polygon edges, deduplicating shared cell borders
            for (let e = 0; e < 6; e++) {
              const a1 = (e / 6) * Math.PI * 2 + Math.PI / 6;
              const a2 = ((e + 1) / 6) * Math.PI * 2 + Math.PI / 6;
              const x1 = cx + Math.cos(a1) * hexR;
              const z1 = cz + Math.sin(a1) * hexR;
              const x2 = cx + Math.cos(a2) * hexR;
              const z2 = cz + Math.sin(a2) * hexR;
              const mx = (x1 + x2) * 0.5;
              const mz = (z1 + z2) * 0.5;
              const key = `${Math.round(mx * 2)}_${Math.round(mz * 2)}`;
              if (edgeMap[key]) continue;
              edgeMap[key] = true;
              if (mz > -14 || Math.hypot(mx - LM_TOMBAUGH_X, mz - LM_TOMBAUGH_Z) > 25) continue;
              if (!_isClearOfPlutoCore(mx, mz, helpers, 4.8, { minTombaugh: 8.8, minNorgay: 15.0, minWright: 16.5 })) continue;
              const y1 = helpers.getGroundY(x1, z1);
              const y2 = helpers.getGroundY(x2, z2);
              const ym = helpers.getGroundY(mx, mz);
              // Keep polygonal frost ridges strictly on smooth glacier floor (never bridge hills/rises!)
              if (Math.abs(ym - (y1 + y2) * 0.5) > 0.26 || Math.abs(y2 - y1) > 0.85) continue;
              const segLen = Math.hypot(x2 - x1, z2 - z1);
              const segYaw = Math.atan2(x2 - x1, z2 - z1);
              const segPitch = -Math.atan2(y2 - y1, Math.max(0.5, segLen));
              ridgePlacements.push({
                x: mx, z: mz,
                y: Math.min(ym, (y1 + y2) * 0.5) + 0.02,
                len: Math.min(segLen * 0.92, 7.2),
                w: 0.62 + rng() * 0.34,
                h: 0.45 + rng() * 0.32,
                yaw: segYaw,
                pitch: segPitch
              });
            }
          }
        }

        if (ridgePlacements.length > 0) {
          const ridgeMat = helpers.rockInstancedMat(0xf5ece5, { fog: fogCfg });
          const ridgeInst = new THREE.InstancedMesh(geos.frostRidge, ridgeMat, ridgePlacements.length);
          for (let i = 0; i < ridgePlacements.length; i++) {
            const rp = ridgePlacements[i];
            tmpEuler.set(rp.pitch, rp.yaw, 0, 'YXZ');
            tmpQuat.setFromEuler(tmpEuler);
            tmpPos.set(rp.x, rp.y, rp.z);
            tmpScale.set(rp.w, rp.h, rp.len);
            tmpMat.compose(tmpPos, tmpQuat, tmpScale);
            ridgeInst.setMatrixAt(i, tmpMat);
            const tint = rng();
            if (tint < 0.45) tmpCol.setRGB(0.99, 0.95, 0.91);      // Pale ivory nitrogen frost
            else if (tint < 0.78) tmpCol.setRGB(0.96, 0.88, 0.90); // Soft blush-pink frost seam
            else tmpCol.setRGB(0.87, 0.94, 1.00);                  // Pale glacier ice highlight
            ridgeInst.setColorAt(i, tmpCol);
          }
          ridgeInst.instanceMatrix.needsUpdate = true;
          if (ridgeInst.instanceColor) ridgeInst.instanceColor.needsUpdate = true;
          ridgeInst.computeBoundingSphere();
          group.add(ridgeInst);
        }

        if (pitPlacements.length > 0) {
          const pitMat = helpers.rockInstancedMat(0x8fa4bc, { fog: fogCfg });
          const pitInst = new THREE.InstancedMesh(geos.sublimationPit, pitMat, pitPlacements.length);
          for (let i = 0; i < pitPlacements.length; i++) {
            const pp = pitPlacements[i];
            const gy = helpers.getGroundY(pp.x, pp.z);
            _alignToTerrain(surface, pp.x, pp.z, pp.yaw, 0.85, tmpQuat, tmpUp, tmpN, tmpTiltQ, tmpYawQ, tmpEuler);
            tmpPos.set(pp.x, gy + 0.03, pp.z);
            tmpScale.set(pp.s, 0.85 + rng() * 0.4, pp.s * (0.85 + rng() * 0.3));
            tmpMat.compose(tmpPos, tmpQuat, tmpScale);
            pitInst.setMatrixAt(i, tmpMat);
            const sh = 0.76 + rng() * 0.24;
            tmpCol.setRGB(sh * 0.92, sh * 0.95, sh * 1.05);
            pitInst.setColorAt(i, tmpCol);
          }
          pitInst.instanceMatrix.needsUpdate = true;
          if (pitInst.instanceColor) pitInst.instanceColor.needsUpdate = true;
          pitInst.computeBoundingSphere();
          group.add(pitInst);
        }
      }

      // ======================================================================
      // E. INSTANCED GEOLOGY 2: Al-Idrisi & Norgay Floating Water-Ice Bergs
      // ======================================================================
      {
        const bergs = [];
        // Shoreline arc jamming along Sputnik Planitia's western/northern/eastern ice margin
        for (let attempt = 0; attempt < 240 && bergs.length < 58; attempt++) {
          let x, z;
          if (attempt < 150) {
            // Clustered along Sputnik Planitia shoreline (Al-Idrisi Montes iceberg belt)
            const a = -Math.PI * 0.95 + rng() * Math.PI * 1.9;
            const r = 17.5 + rng() * 19.5;
            x = LM_TOMBAUGH_X + Math.cos(a) * r * 1.18;
            z = LM_TOMBAUGH_Z + Math.sin(a) * r;
          } else {
            // Scattered outer glacial water-ice blocks
            const a = rng() * Math.PI * 2;
            const r = 34 + rng() * 68;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r - 12;
          }
          if (Math.abs(x) < 11.5 && z > -24 && z < 10) continue;
          if (!_isClearOfPlutoCore(x, z, helpers, 5.8, { minTombaugh: 14.0, minNorgay: 15.5, minWright: 17.5 })) continue;
          bergs.push({
            x, z,
            sx: 1.05 + Math.pow(rng(), 1.6) * 2.4,
            sy: 1.25 + Math.pow(rng(), 1.5) * 3.1,
            sz: 0.95 + Math.pow(rng(), 1.6) * 2.2,
            yaw: rng() * Math.PI * 2,
            tiltX: (rng() - 0.5) * 0.24,
            tiltZ: (rng() - 0.5) * 0.24
          });
        }

        if (bergs.length > 0) {
          const bergMat = _makeWaterIceBergMat(sunDir, fogColorHex, fogNear, fogFar);
          const bergInst = new THREE.InstancedMesh(geos.iceBerg, bergMat, bergs.length);
          for (let i = 0; i < bergs.length; i++) {
            const b = bergs[i];
            const gy = helpers.getGroundY(b.x, b.z);
            tmpEuler.set(b.tiltX, b.yaw, b.tiltZ);
            tmpQuat.setFromEuler(tmpEuler);
            tmpPos.set(b.x, gy - 0.16, b.z);
            tmpScale.set(b.sx, b.sy, b.sz);
            tmpMat.compose(tmpPos, tmpQuat, tmpScale);
            bergInst.setMatrixAt(i, tmpMat);
            const t = rng();
            if (t < 0.45) tmpCol.setRGB(0.84, 0.95, 1.00);      // Crystalline glacier blue-white
            else if (t < 0.80) tmpCol.setRGB(0.72, 0.88, 0.99); // Deep compressed water-ice cyan
            else tmpCol.setRGB(0.93, 0.97, 1.00);               // Bright snow-frosted berg crest
            bergInst.setColorAt(i, tmpCol);
          }
          bergInst.instanceMatrix.needsUpdate = true;
          if (bergInst.instanceColor) bergInst.instanceColor.needsUpdate = true;
          bergInst.computeBoundingSphere();
          group.add(bergInst);
        }
      }

      // ======================================================================
      // F. INSTANCED GEOLOGY 3: Cthulhu Macula Dark Crimson-Mahogany Tholin Boulders
      // ======================================================================
      {
        const boulders = [];
        for (let attempt = 0; attempt < 280 && boulders.length < 78; attempt++) {
          let x, z;
          if (attempt < 170) {
            // Concentrated across dark southwestern / western Cthulhu Macula plains
            x = -12 - rng() * 88;
            z = -24 + rng() * 96;
          } else {
            // Scattered dark tholin-dusted rim boulders across outer southern highlands
            const a = 0.25 + rng() * (Math.PI * 0.85);
            const r = 24 + rng() * 76;
            x = Math.cos(a) * r;
            z = Math.sin(a) * r + 8;
          }
          if (!_isClearOfPlutoCore(x, z, helpers, 5.6, { minTombaugh: 24.0, minNorgay: 16.5, minWright: 18.5 })) continue;
          const sc = 0.65 + Math.pow(rng(), 1.8) * 2.15;
          boulders.push({
            x, z,
            sx: sc * (0.85 + rng() * 0.45),
            sy: sc * (0.62 + rng() * 0.50),
            sz: sc * (0.85 + rng() * 0.45),
            yaw: rng() * Math.PI * 2
          });
        }

        if (boulders.length > 0) {
          const tholinMat = helpers.rockInstancedMat(0x7c2c24, { fog: fogCfg });
          const tholinInst = new THREE.InstancedMesh(geos.tholinBoulder, tholinMat, boulders.length);
          for (let i = 0; i < boulders.length; i++) {
            const b = boulders[i];
            const gy = helpers.getGroundY(b.x, b.z);
            _alignToTerrain(surface, b.x, b.z, b.yaw, 0.65, tmpQuat, tmpUp, tmpN, tmpTiltQ, tmpYawQ, tmpEuler);
            tmpPos.set(b.x, gy - 0.10, b.z);
            tmpScale.set(b.sx, b.sy, b.sz);
            tmpMat.compose(tmpPos, tmpQuat, tmpScale);
            tholinInst.setMatrixAt(i, tmpMat);
            const tone = rng();
            if (tone < 0.42) tmpCol.setRGB(0.86, 0.56, 0.50);      // Deep crimson-mahogany tholin tar
            else if (tone < 0.78) tmpCol.setRGB(1.06, 0.68, 0.58); // Sunlit rust-ochre organic crust
            else tmpCol.setRGB(0.62, 0.42, 0.44);                  // Charcoal-burgundy dark Cthulhu rock
            tholinInst.setColorAt(i, tmpCol);
          }
          tholinInst.instanceMatrix.needsUpdate = true;
          if (tholinInst.instanceColor) tholinInst.instanceColor.needsUpdate = true;
          tholinInst.computeBoundingSphere();
          group.add(tholinInst);
        }
      }

      // ======================================================================
      // G. INSTANCED GEOLOGY 4: Tartarus Dorsa Bladed Methane-Ice Penitentes
      //    (Sun-tilted pale-pink/ivory razor spires in clear eastern & outer pockets)
      // ======================================================================
      {
        const blades = [];
        const sunYaw = Math.atan2(SUN_DIR_X, SUN_DIR_Z);
        // 8 natural Tartarus Dorsa cluster centers in clear eastern/SE/outer-north pockets
        const clusterCenters = [
          { x: 36, z: 22, r: 16, n: 20 },
          { x: 54, z: 6,  r: 18, n: 18 },
          { x: 24, z: 44, r: 16, n: 16 },
          { x: 64, z: 36, r: 20, n: 16 },
          { x: 56, z: -38, r: 18, n: 15 },
          { x: -56, z: -48, r: 18, n: 13 },
          { x: -16, z: 48, r: 16, n: 12 },
          { x: 8, z: -76, r: 22, n: 14 }
        ];
        for (let c = 0; c < clusterCenters.length; c++) {
          const cl = clusterCenters[c];
          let placed = 0;
          for (let attempt = 0; attempt < cl.n * 3 && placed < cl.n; attempt++) {
            // Arrange in jagged parallel sublimation rows perpendicular to sunlight
            const row = (rng() - 0.5) * 2.0 * cl.r;
            const col = (Math.floor((rng() - 0.5) * 6) + (rng() - 0.5) * 0.45) * (cl.r * 0.34);
            const x = cl.x + row * Math.cos(sunYaw) - col * Math.sin(sunYaw);
            const z = cl.z + row * Math.sin(sunYaw) + col * Math.cos(sunYaw);
            if (!_isClearOfPlutoCore(x, z, helpers, 5.8, { minTombaugh: 24.5, minNorgay: 17.5, minWright: 19.5 })) continue;
            const hScale = 0.72 + Math.pow(rng(), 1.35) * 1.65;
            blades.push({
              x, z,
              sx: 0.78 + rng() * 0.65,
              sy: hScale,
              sz: 0.85 + rng() * 0.85,
              yaw: sunYaw + (rng() - 0.5) * 0.22,
              sunLean: 0.16 + rng() * 0.14
            });
            placed++;
          }
        }

        if (blades.length > 0) {
          const penMat = _makePenitenteMat(sunDir, fogColorHex, fogNear, fogFar);
          state.penitenteMat = penMat;
          const penInst = new THREE.InstancedMesh(geos.penitenteBlade, penMat, blades.length);
          for (let i = 0; i < blades.length; i++) {
            const b = blades[i];
            const gy = helpers.getGroundY(b.x, b.z);
            // Tilt razor spire gracefully toward the distant 40-AU Sun!
            tmpEuler.set(b.sunLean, b.yaw, (rng() - 0.5) * 0.08);
            tmpQuat.setFromEuler(tmpEuler);
            tmpPos.set(b.x, gy - 0.12, b.z);
            tmpScale.set(b.sx, b.sy, b.sz);
            tmpMat.compose(tmpPos, tmpQuat, tmpScale);
            penInst.setMatrixAt(i, tmpMat);
            const k = rng();
            if (k < 0.46) tmpCol.setRGB(0.98, 0.86, 0.85);      // Pale rose-pink methane frost
            else if (k < 0.80) tmpCol.setRGB(0.97, 0.93, 0.89); // Ivory-cream sunlit penitente
            else tmpCol.setRGB(0.86, 0.92, 0.99);               // Frosted blue-white razor crest
            penInst.setColorAt(i, tmpCol);
          }
          penInst.instanceMatrix.needsUpdate = true;
          if (penInst.instanceColor) penInst.instanceColor.needsUpdate = true;
          penInst.computeBoundingSphere();
          group.add(penInst);
        }
      }

      // ======================================================================
      // H. BACKLIT LAYERED BLUE ATMOSPHERIC HAZE BANDS (y = 6..26, r = 125–150)
      //    Honoring New Horizons' iconic backlit sapphire blue-ring photograph!
      // ======================================================================
      {
        const hazeLayers = [
          { r: 126, y: 12.5, h: 13.5, seed: 1.0, opacity: 0.24, speed: 0.0045 },
          { r: 138, y: 16.5, h: 17.5, seed: 2.4, opacity: 0.22, speed: -0.0032 },
          { r: 150, y: 20.5, h: 20.0, seed: 4.1, opacity: 0.18, speed: 0.0022 }
        ];
        for (let i = 0; i < hazeLayers.length; i++) {
          const hl = hazeLayers[i];
          const cylGeo = new THREE.CylinderGeometry(hl.r, hl.r, hl.h, 72, 1, true);
          const hMat = _makeBlueHazeBandMat(sunDir, hl.seed, hl.opacity);
          const hMesh = new THREE.Mesh(cylGeo, hMat);
          hMesh.position.y = hl.y;
          hMesh.renderOrder = -2;
          group.add(hMesh);
          state.hazeMats.push(hMat);
          state.hazeMeshes.push({ mesh: hMesh, speed: hl.speed });
        }

        // Delicate high-altitude blue-twilight nitrogen frost crystals drifting in thin air
        const mCount = 170;
        const mPos = new Float32Array(mCount * 3);
        const mMeta = new Float32Array(mCount * 4); // [ang, rad, baseY, speed]
        for (let i = 0; i < mCount; i++) {
          const ang = rng() * Math.PI * 2;
          const rad = 22 + rng() * 98;
          const by = 4.5 + rng() * 21.0;
          const spd = 0.014 + rng() * 0.022;
          mMeta[i * 4] = ang;
          mMeta[i * 4 + 1] = rad;
          mMeta[i * 4 + 2] = by;
          mMeta[i * 4 + 3] = spd;
          mPos[i * 3] = Math.cos(ang) * rad;
          mPos[i * 3 + 1] = by;
          mPos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        const mGeo = new THREE.BufferGeometry();
        mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
        const mMat = new THREE.PointsMaterial({
          color: 0x9ad8ff,
          size: 0.85,
          map: _makeSoftGlowTex(),
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false
        });
        const mPts = new THREE.Points(mGeo, mMat);
        group.add(mPts);
        state.motesPoints = mPts;
        state.motesData = { posArr: mPos, posAttr: mGeo.attributes.position, meta: mMeta, count: mCount };
      }

      return state;
    },

    // 4) Per-Frame Animations (ZERO allocations!)
    update(dt, t, ctx) {
      const state = ctx.state;
      if (!state) return;
      const reduced = ctx.helpers && ctx.helpers.isReducedMotion ? ctx.helpers.isReducedMotion() : false;
      const motionK = reduced ? 0.25 : 1.0;

      // 1. Sputnik Planitia Convection Core & Nitrogen Sublimation Plume
      const cv = state.convection;
      if (cv) {
        if (cv.surge > 0) {
          cv.surge = Math.max(0, cv.surge - dt * 0.145);
        }
        const sg = cv.surge;
        cv.pulsePhase += dt * (0.48 + sg * 1.25) * motionK;
        cv.plumeScroll += dt * (1.8 + sg * 3.6) * motionK;
        cv.swirl += dt * (0.28 + sg * 0.55) * motionK;
        cv.apronMat.uniforms.uPhase.value = cv.pulsePhase;
        cv.apronMat.uniforms.uSurge.value = sg;
        cv.plumeMat.uniforms.uScroll.value = cv.plumeScroll;
        cv.plumeMat.uniforms.uSurge.value = sg;

        // Plume expands tall and luminous during a convection surge
        const hScale = 0.72 + sg * 0.68 + Math.sin(t * 2.1) * 0.03 * motionK;
        const wScale = 0.78 + sg * 0.48;
        cv.plumeMesh.scale.set(wScale, hScale, wScale);
        cv.plumeMesh.position.y = 0.35 + 6.1 * hScale;

        // Spin cryo-thermocouple vanes & gently pulse beacon crystal
        cv.vaneHub.rotation.y += dt * (0.45 + sg * 2.6) * motionK;
        cv.beaconCrystal.rotation.y = t * 1.2 * motionK;
        cv.beaconCrystal.position.y = 3.68 + Math.sin(t * 2.6) * 0.08 * motionK;
        cv.throatDisc.scale.setScalar(0.88 + sg * 0.28 + Math.sin(t * 3.4) * 0.05);
        cv.crystalCoreMat.uniforms.uEmissive.value.setRGB(
          0.62 + sg * 0.38,
          0.35 + sg * 0.45,
          0.52 + sg * 0.48
        );

        // Update 96 rising nitrogen-ice sublimation crystal particles in-place
        const arr = cv.plumePosArr;
        const meta = cv.plumeMeta;
        const count = arr.length / 3;
        const speedMul = (0.45 + sg * 1.45) * motionK;
        const maxH = 8.2 + sg * 8.4;
        cv.plumeMatPts.opacity = 0.38 + sg * 0.52;
        cv.plumeMatPts.size = 0.65 + sg * 0.55;
        for (let i = 0; i < count; i++) {
          let ph = meta[i * 4] + dt * meta[i * 4 + 1] * speedMul;
          if (ph >= 1.0) ph -= 1.0;
          meta[i * 4] = ph;
          const ang = meta[i * 4 + 2] + cv.swirl;
          const spr = meta[i * 4 + 3];
          const rad = (0.24 + Math.pow(ph, 0.85) * (1.85 + sg * 1.55)) * spr;
          // Slight sunlit drift into Pluto's thin blue haze near plume top
          const drift = ph * ph * (0.9 + sg * 1.4);
          arr[i * 3] = Math.cos(ang) * rad - SUN_DIR_X * drift;
          arr[i * 3 + 1] = 0.45 + ph * maxH;
          arr[i * 3 + 2] = Math.sin(ang) * rad - SUN_DIR_Z * drift;
        }
        cv.plumePosAttr.needsUpdate = true;
      }

      // 2. New Horizons Flyby Monument & Blue-Haze Spectrometer Sweep
      const nh = state.newHorizons;
      let sweepBoost = 0;
      let sweepAz = 0;
      if (nh) {
        nh.craft.rotation.x = nh.pitchBase + Math.sin(t * 0.85) * 0.025 * motionK;
        nh.craft.rotation.z = 0.08 + Math.cos(t * 0.62) * 0.02 * motionK;
        nh.fanMat.uniforms.uTime.value = t;
        if (nh.sweepTimer > 0) {
          nh.sweepTimer = Math.max(0, nh.sweepTimer - dt);
          const p = 1.0 - nh.sweepTimer / 6.8;
          // Smoothly ramp up, sweep gracefully across Pluto's blue horizon, then fade out
          const env = _smoothstep(0.0, 0.14, p) * _smoothstep(1.0, 0.78, p);
          nh.sweepAngle = nh.yawBase - 1.9 + p * 3.8;
          nh.specPivot.rotation.y = nh.sweepAngle;
          nh.fanMat.uniforms.uPower.value = env;
          sweepBoost = env;
          // Convert local +Z fan azimuth into world horizon atan(x, -z) convention
          sweepAz = Math.atan2(Math.sin(nh.sweepAngle), -Math.cos(nh.sweepAngle));
        } else {
          nh.fanMat.uniforms.uPower.value = 0;
        }
      }

      // 3. Layered Blue Atmospheric Haze Bands (backlit glow + spectrometer sync)
      for (let i = 0; i < state.hazeMats.length; i++) {
        const hm = state.hazeMats[i];
        hm.uniforms.uTime.value = t * motionK;
        hm.uniforms.uSweepAz.value = sweepAz;
        hm.uniforms.uSweepBoost.value = sweepBoost;
        state.hazeMeshes[i].mesh.rotation.y += dt * state.hazeMeshes[i].speed * motionK;
      }

      // 4. Drifting High-Altitude Twilight Blue-Haze Frost Motes
      const md = state.motesData;
      if (md) {
        const arr = md.posArr;
        const meta = md.meta;
        for (let i = 0; i < md.count; i++) {
          const ang = meta[i * 4] + t * meta[i * 4 + 3] * motionK;
          const rad = meta[i * 4 + 1];
          const by = meta[i * 4 + 2];
          arr[i * 3] = Math.cos(ang) * rad;
          arr[i * 3 + 1] = by + Math.sin(t * 0.55 + i * 0.7) * 0.55 * motionK;
          arr[i * 3 + 2] = Math.sin(ang) * rad;
        }
        md.posAttr.needsUpdate = true;
      }

      // 5. Tartarus Dorsa Methane Penitente Resonator & Blade Glint Cascade
      const tt = state.tartarus;
      if (tt) {
        if (tt.glint > 0) {
          tt.glint = Math.max(0, tt.glint - dt * 0.24);
        }
        const g = tt.glint;
        tt.ringA.rotation.y = t * (0.65 + g * 2.8) * motionK;
        tt.ringA.rotation.x = Math.sin(t * 0.9) * 0.35;
        tt.ringB.rotation.z = -t * (0.95 + g * 3.4) * motionK;
        tt.prism.rotation.y = t * (0.9 + g * 2.4) * motionK;
        tt.prism.position.y = 2.25 + Math.sin(t * 2.2) * 0.12 * motionK;
        if (state.penitenteMat) {
          state.penitenteMat.uniforms.uTime.value = t;
          state.penitenteMat.uniforms.uGlint.value = g;
        }
      }
    }
  });
})();
