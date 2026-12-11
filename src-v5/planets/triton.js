// ============================================================================
// planets/triton.js — Dedicated Bespoke Triton Cryovolcanic Moon Module (v13.0)
// Authentic NASA Voyager 2 (August 25, 1989) Triton geology, plumes & vista:
//   • Sculpted pink-cream nitrogen-ice "Cantaloupe Terrain" (Bubembe Regio) —
//     cellular dimpled cryotectonic domes & double-walled ridges
//   • Smooth terraced frozen ammonia-water cryolava plains (Monad Regio)
//   • 3 iconic bespoke landmarks (Fog-of-War compliant, rich Voyager 2 facts):
//       1) Mahilani Geyser Plume (0, -38) — active dark-streaked nitrogen-ice
//          cryogeyser jetting a towering column + downwind soot fallout fan
//          draped across the pink nitrogen frost + gentle cryo-updraft lift!
//       2) Bubembe Cantaloupe Ridges (-35, -16) — double-walled cellular
//          cryotectonic domes, dimpled basins & rose-frost diapir crests
//       3) Leviathan Patera Caldera (26, -38) — terraced frozen ammonia-water
//          cryovolcanic caldera with subtle iridescent pearlescent sheen
//   • Monumental Sky Vista: huge deep-azure Neptune with subtle crescent limb
//     lighting + faint clumpy Adams ring arc in Triton's crisp pale-sapphire
//     twilight sky
//   • Smooth walkable terrain + flat safe pad around landing zone & outpost
//   • 100% automatic GPU disposal via worldGroup (ZERO WebGL leaks!)
// ============================================================================
(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Spatial Anchors (100% clear of Spawn (0,13), Ship (11,15), Base (-12,12),
  //     World Station (7.2, 4.2), Toys [0,-26],[10,-18],[-16,-6],[-16,6] & Landmarks) ---
  const POS_MAHILANI   = { x: 0,   z: -38, r: 15, height: 34, plumeR: 5.4 };
  const POS_TUONELA    = { x: 34,  z: -12, r: 20 };
  const POS_BUBEMBE    = { x: -35, z: -16, r: 17 };
  const POS_LEVIATHAN  = { x: 26,  z: -38, r: 13.5 };

  // 3 Fog-of-War Compliant Interactive Field Sites (Voyager 2 Science Stations)
  const POS_ACT_MAHILANI  = { x: 7.2,   z: -29.5 };
  const POS_ACT_BUBEMBE   = { x: -22.5, z: -17.5 };
  const POS_ACT_LEVIATHAN = { x: 17.5,  z: -31.0 };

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

  function _hash2(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function _hash2b(ix, iz) {
    const n = Math.sin(ix * 269.5 + iz * 183.3) * 43758.5453123;
    return n - Math.floor(n);
  }

  // Fast 2D cellular Voronoi metrics for Bubembe Regio cantaloupe terrain
  // Returns { d1: distance to cell center, edge: d2 - d1 (0 along double-walled ridges) }
  function _cantaloupeCell(x, z, cellSize) {
    const ux = x / cellSize;
    const uz = z / cellSize;
    const ix = Math.floor(ux);
    const iz = Math.floor(uz);
    let d1 = 9e9, d2 = 9e9;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cz = iz + dz;
        const px = cx + 0.18 + _hash2(cx, cz) * 0.64;
        const pz = cz + 0.18 + _hash2b(cx, cz) * 0.64;
        const dist = Math.hypot(ux - px, uz - pz);
        if (dist < d1) { d2 = d1; d1 = dist; }
        else if (dist < d2) { d2 = dist; }
      }
    }
    return { d1, edge: d2 - d1 };
  }

  // --- Shared Static Procedural Geometries (marked shared -> ZERO GPU leaks) ---
  let _SHARED = null;
  function _getShared(markSharedFn) {
    if (_SHARED) return _SHARED;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    // Sculpted cantaloupe double-walled cryotectonic dome rim (dimpled basin + twin crest)
    const domePts = [
      new THREE.Vector3(0.01, -0.05, 0),
      new THREE.Vector3(0.44, -0.10, 0),
      new THREE.Vector3(0.72,  0.14, 0),
      new THREE.Vector3(0.92,  0.34, 0),
      new THREE.Vector3(1.06,  0.18, 0),
      new THREE.Vector3(1.22,  0.30, 0),
      new THREE.Vector3(1.42,  0.04, 0),
      new THREE.Vector3(1.56, -0.08, 0)
    ];
    const cantaloupeDome = new THREE.LatheGeometry(domePts, 16);
    cantaloupeDome.computeVertexNormals();

    // Faceted rose-cream nitrogen-ice frost boulder / diapir clast
    const iceBase = new THREE.DodecahedronGeometry(1.0, 1);
    const ip = iceBase.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      let vx = ip.getX(i), vy = ip.getY(i), vz = ip.getZ(i);
      const n = 0.84 + 0.22 * Math.sin(vx * 3.1 + vz * 2.9) * Math.cos(vy * 3.5);
      vx *= n * 1.18;
      vz *= n * 1.04;
      vy = vy < -0.22 ? (-0.22 + (vy + 0.22) * 0.36) : (vy * n * 0.78);
      ip.setXYZ(i, vx, vy + 0.24, vz);
    }
    const frostClast = iceBase.toNonIndexed();
    iceBase.dispose();
    frostClast.computeVertexNormals();

    // Tall tapered Mahilani vertical dark-nitrogen cryogeyser column (flares slightly at top)
    const geyserPts = [
      new THREE.Vector3(0.36, 0.00, 0),
      new THREE.Vector3(0.54, 0.22, 0),
      new THREE.Vector3(0.78, 0.52, 0),
      new THREE.Vector3(1.28, 0.78, 0),
      new THREE.Vector3(2.45, 0.94, 0),
      new THREE.Vector3(3.40, 1.00, 0)
    ];
    const geyserColumn = new THREE.LatheGeometry(geyserPts, 24);
    geyserColumn.computeVertexNormals();

    // Terraced stepped wall slab for Leviathan Patera caldera ledges
    const terracePts = [
      new THREE.Vector3(1.38, -0.10, 0),
      new THREE.Vector3(1.18,  0.22, 0),
      new THREE.Vector3(1.02,  0.25, 0),
      new THREE.Vector3(0.86,  0.54, 0),
      new THREE.Vector3(0.68,  0.57, 0),
      new THREE.Vector3(0.54,  0.80, 0),
      new THREE.Vector3(0.01,  0.82, 0)
    ];
    const calderaTerrace = new THREE.LatheGeometry(terracePts, 10);
    calderaTerrace.computeVertexNormals();

    // Parabolic Voyager-2 style telemetry dish
    const dPts = [];
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      dPts.push(new THREE.Vector3(0.04 + f * 0.88, 0.22 * f * f, 0));
    }
    const voyagerDish = new THREE.LatheGeometry(dPts, 18);
    voyagerDish.computeVertexNormals();

    const flatRing = new THREE.RingGeometry(0.76, 1.0, 42);
    const flatDisc = new THREE.CircleGeometry(1.0, 40);

    _SHARED = {
      cantaloupeDome: ms(cantaloupeDome),
      frostClast: ms(frostClast),
      geyserColumn: ms(geyserColumn),
      calderaTerrace: ms(calderaTerrace),
      voyagerDish: ms(voyagerDish),
      flatRing: ms(flatRing),
      flatDisc: ms(flatDisc)
    };
    return _SHARED;
  }

  function _makeGeyserPuffTex(makeCanvasTexFn) {
    return makeCanvasTexFn(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0.0, 'rgba(235, 224, 245, 0.96)');
      g.addColorStop(0.35, 'rgba(130, 120, 148, 0.72)');
      g.addColorStop(0.70, 'rgba(54, 48, 66, 0.32)');
      g.addColorStop(1.0, 'rgba(22, 18, 30, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  // --- Mahilani Dark-Streaked Nitrogen-Ice Cryogeyser Column Shader ---
  function _makeDarkGeyserMat() {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0 },
        uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.5, 0.5, -0.5).normalize() }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          // Subtle high-altitude crosswind shear bending the top of the dark plume downwind (+X, +Z)
          float shear = smoothstep(0.55, 1.0, uv.y);
          wp.x += shear * shear * 8.5;
          wp.z += shear * shear * 3.8;
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSurge;
        uniform vec3 uLightDir;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          float y = vUv.y;
          float env = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.14, y);
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float soft = pow(max(abs(dot(N, V)), 0.0001), 0.58);
          float rise = y * 12.0 - uTime * (4.8 + uSurge * 3.2);
          float streaks = 0.50
            + 0.30 * sin(rise + vUv.x * 18.85)
            + 0.20 * cos(rise * 1.65 - vUv.x * 12.56 + y * 5.0);
          // Dark carbon-soot core filament wrapped in silver-lavender sunlit N2 ice mist!
          float sunEdge = smoothstep(-0.15, 0.65, dot(N, normalize(uLightDir)));
          float rim = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.0);
          vec3 darkSoot = vec3(0.10, 0.09, 0.13);
          vec3 charcoalIce = vec3(0.26, 0.24, 0.32);
          vec3 frostRim = vec3(0.76, 0.82, 0.96);
          vec3 col = mix(darkSoot, charcoalIce, clamp(streaks * 0.65 + y * 0.45, 0.0, 1.0));
          col = mix(col, frostRim, clamp(rim * 0.55 + sunEdge * 0.28 + uSurge * 0.22, 0.0, 0.72));
          float alpha = env * (0.28 + soft * 0.72) * clamp(streaks, 0.22, 1.0) * (0.58 + uSurge * 0.26);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
        }
      `
    });
  }

  // --- Mahilani Downwind Dark Carbon-Soot Plume Fallout Fan Draped on Pink Frost ---
  function _makeFalloutFanMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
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
          // vUv.x runs downwind (0 at vent -> 1 far fan), vUv.y runs across fan (-0.5..0.5)
          float along = vUv.x;
          float across = (vUv.y - 0.5) * 2.0;
          float fanHalfW = mix(0.14, 0.92, pow(max(along, 0.0001), 0.68));
          float lat = abs(across) / max(fanHalfW, 0.02);
          float windNoise = n2(vec2(along * 8.0, across * 12.0 + 3.1)) * 0.55 + n2(vec2(along * 18.0 - uTime * 0.08, across * 24.0)) * 0.45;
          float streak = smoothstep(1.0, 0.12, lat + (windNoise - 0.5) * 0.34);
          float lenFade = smoothstep(0.0, 0.08, along) * smoothstep(1.0, 0.18, along);
          float alpha = streak * lenFade * (0.64 + uSurge * 0.16) * (0.72 + 0.28 * windNoise);
          if (alpha < 0.01) discard;

          vec3 sootCore = vec3(0.14, 0.12, 0.16);
          vec3 duskyDust = vec3(0.32, 0.25, 0.30);
          vec3 col = mix(duskyDust, sootCore, smoothstep(0.65, 0.10, lat) * (1.0 - along * 0.45));
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), clamp(alpha, 0.0, 0.78));
        }
      `
    });
  }

  // --- Leviathan Patera Pearlescent Frozen Ammonia-Water Cryolava Floor Shader ---
  function _makePearlescentCalderaMat(fogCfg) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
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
          float rMod = 0.88 + 0.07 * sin(ang * 3.0 + 0.8) + 0.05 * cos(ang * 5.0 - 0.6);
          float r = length(p) / rMod;
          if (r > 1.0) discard;

          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          float nA = n2(vW.xz * 0.28);
          float nB = n2(vW.xz * 0.82 + vec2(nA * 1.4, -nA * 1.1));
          // Concentric frozen viscous ammonia-water flow terraces
          float flowRip = sin(r * 18.0 + nA * 4.2) * 0.5 + 0.5;
          vec3 N = normalize(vec3((nB - 0.5) * 0.14, 1.0, (flowRip - 0.5) * 0.12));

          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fres = pow(max(1.0 - ndv, 0.0001), 2.8);
          float spec = pow(max(dot(N, normalize(L + V)), 0.0001), 46.0);
          float crack = 1.0 - smoothstep(0.02, 0.11, abs(nB - 0.50));

          // Subtle mother-of-pearl ammonia-water sheen (pale ice-cyan, rose-pearl & silver)
          vec3 cryoBase = vec3(0.64, 0.72, 0.82);
          vec3 rosePearl = vec3(0.92, 0.78, 0.88);
          vec3 aquaPearl = vec3(0.66, 0.92, 0.99);
          vec3 irid = mix(rosePearl, aquaPearl, 0.5 + 0.5 * sin(ndv * 6.5 + r * 4.0 + uTime * 0.35));

          vec3 col = mix(cryoBase, irid, clamp(0.28 + fres * 0.62 + flowRip * 0.16, 0.0, 1.0));
          col += vec3(0.96, 0.98, 1.0) * spec * 0.68;
          col = mix(col, vec3(0.42, 0.82, 0.98), crack * (0.28 + uPulse * 0.55));

          // Expanding pearlescent sonar ripple when probed!
          if (uPulse > 0.01) {
            float waveR = 1.0 - uPulse;
            float dr = (r - waveR) / 0.09;
            float ring = exp(-(dr * dr)) * uPulse;
            col += vec3(0.75, 0.95, 1.0) * ring * 0.95;
          }

          float edge = smoothstep(1.0, 0.84, r);
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogColor, fogF), edge * 0.95);
        }
      `
    });
  }

  // --- Faint Clumpy Neptunian Adams Ring Arc Framing Neptune in Triton's Sky ---
  function _makeAdamsRingArcMat() {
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
          // Radial bands: faint Le Verrier inner ring + prominent clumpy Adams ring arc (Liberté/Égalité/Fraternité)
          float r = vUv.y;
          float ang = vUv.x;
          float lv = (r - 0.30) / 0.045;
          float ad = (r - 0.72) / 0.036;
          float leVerrier = exp(-(lv * lv)) * 0.32;
          float adams = exp(-(ad * ad)) * 0.88;
          // Authentic Neptunian clumpy arcs along Adams ring!
          float d1 = (ang - 0.34) / 0.085;
          float d2 = (ang - 0.52) / 0.072;
          float d3 = (ang - 0.68) / 0.095;
          float arc1 = exp(-(d1 * d1));
          float arc2 = exp(-(d2 * d2));
          float arc3 = exp(-(d3 * d3));
          float clumps = 0.28 + 0.72 * clamp(arc1 + arc2 + arc3, 0.0, 1.0);
          float shimmer = 0.90 + 0.10 * sin(ang * 42.0 - uTime * 0.4);
          float horizFade = smoothstep(-0.02, 0.14, normalize(vW).y);
          float a = (leVerrier + adams * clumps) * horizFade * shimmer * 0.30;
          if (a < 0.004) discard;
          vec3 col = mix(vec3(0.48, 0.74, 1.0), vec3(0.84, 0.93, 1.0), clamp(adams * clumps, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.44));
        }
      `
    });
  }

  function _playTritonAudio(audio, kind) {
    if (!audio || typeof audio.tone !== 'function') return;
    if (kind === 'geyser') {
      if (typeof audio.noise === 'function') {
        audio.noise({ dur: 1.5, vol: 0.075, freq: 920, type: 'bandpass', q: 1.9 });
      }
      audio.tone(220, { type: 'sine', dur: 0.9, vol: 0.09, slide: 440, echo: true });
      audio.tone(659.25, { type: 'triangle', dur: 0.55, vol: 0.075, at: 0.18, echo: true });
    } else if (kind === 'cantaloupe') {
      const notes = [293.66, 369.99, 440.0, 587.33];
      for (let i = 0; i < notes.length; i++) {
        audio.tone(notes[i], { type: 'triangle', dur: 0.42, vol: 0.08, at: i * 0.09, echo: true });
      }
    } else {
      audio.tone(329.63, { type: 'sine', dur: 1.0, vol: 0.095, slide: 493.88, echo: true });
      audio.tone(783.99, { type: 'sine', dur: 0.65, vol: 0.075, at: 0.20, echo: true });
    }
  }

  registerPlanetModule('triton', {
    // Refine Triton's terrain & sky palette to authentic pink-cream nitrogen ice & pale-sapphire twilight
    specPatch: {
      groundA: 0xe5cdd3,
      groundB: 0xb1919c,
      rockCol: 0x8d7480,
      skyTop: 0x050b24,
      skyMid: 0x162a5a,
      skyHoriz: 0x6285bc,
      fogColor: 0x334770,
      fogNear: 96,
      fogFar: 355
    },

    // 1. Geological Sculpting:
    //    • Bubembe Regio pink-cream cantaloupe cellular dimpled ridges (west/NW)
    //    • Monad Regio smooth terraced cryolava plains + Leviathan Patera caldera (east/NE)
    //    • Safe flat landing pad around (0,13), ship, outpost dome & all interactables
    heightOffset(x, z, baseH, spec) {
      let delta = 0;

      // Keep landing pad, ship, base, features & field sites cleanly walkable
      let clear = _clearMask(x, z, 0, 13, 14.0, 21.0);
      clear *= _clearMask(x, z, 11, 15, 7.5, 12.5);
      clear *= _clearMask(x, z, -12, 12, 7.5, 12.5);
      clear *= _clearMask(x, z, POS_MAHILANI.x, POS_MAHILANI.z, 14.5, 20.5);
      clear *= _clearMask(x, z, POS_TUONELA.x, POS_TUONELA.z, 21.0, 27.0);
      clear *= _clearMask(x, z, POS_BUBEMBE.x, POS_BUBEMBE.z, 12.0, 18.0);
      clear *= _clearMask(x, z, POS_ACT_MAHILANI.x, POS_ACT_MAHILANI.z, 4.2, 8.2);
      clear *= _clearMask(x, z, POS_ACT_BUBEMBE.x, POS_ACT_BUBEMBE.z, 4.2, 8.2);
      clear *= _clearMask(x, z, POS_ACT_LEVIATHAN.x, POS_ACT_LEVIATHAN.z, 4.2, 8.2);

      // A) Leviathan Patera Terraced Cryovolcanic Caldera at (26, -38)
      const dLev = Math.hypot(x - POS_LEVIATHAN.x, z - POS_LEVIATHAN.z);
      if (dLev < POS_LEVIATHAN.r * 1.65) {
        const ang = Math.atan2(z - POS_LEVIATHAN.z, x - POS_LEVIATHAN.x);
        const rMod = 0.88 + 0.07 * Math.sin(ang * 3.0 + 0.8) + 0.05 * Math.cos(ang * 5.0 - 0.6);
        const u = dLev / (POS_LEVIATHAN.r * rMod);
        // Gentle southern overlook ramp facing player & field site
        const rampOpen = 1.0 - 0.65 * Math.exp(-Math.pow((ang - 2.35) / 0.62, 2));
        const outerRim = Math.exp(-Math.pow((u - 1.06) / 0.18, 2)) * 2.4 * rampOpen;
        const innerStep = Math.exp(-Math.pow((u - 0.78) / 0.11, 2)) * 1.05 * rampOpen;
        const bowl = u < 0.82 ? -2.25 * Math.pow(Math.cos((u / 0.82) * Math.PI * 0.5), 0.72) : 0;
        delta += (outerRim + innerStep + bowl) * _clearMask(x, z, POS_ACT_LEVIATHAN.x, POS_ACT_LEVIATHAN.z, 3.8, 7.2);
      }

      // B) Bubembe Regio Cellular "Cantaloupe Terrain" (dimpled basins + double-walled ridges)
      const rOrig = Math.hypot(x, z);
      if (clear > 0.002 && rOrig < 112) {
        const cantaloupeRegion = _smoothstep(10, -14, x) * (1.0 - _smoothstep(78, 110, rOrig));
        if (cantaloupeRegion > 0.004) {
          const cell = _cantaloupeCell(x, z, 11.2);
          // Double-walled cryotectonic crest along cell boundaries + gentle central dimple!
          const doubleWall = (
            Math.exp(-Math.pow((cell.edge - 0.11) / 0.055, 2)) +
            Math.exp(-Math.pow((cell.edge - 0.25) / 0.060, 2)) * 0.72
          ) * 1.18;
          const seamGroove = -Math.exp(-Math.pow(cell.edge / 0.045, 2)) * 0.42;
          const dimplePit = -Math.exp(-Math.pow(cell.d1 / 0.24, 2)) * 0.55;
          delta += (doubleWall + seamGroove + dimplePit) * cantaloupeRegion * clear;
        }

        // C) Monad Regio Smooth Frozen Cryolava Plains (eastern side: gently flattened steps)
        const monadRegion = _smoothstep(4, 24, x) * _clearMask(x, z, POS_LEVIATHAN.x, POS_LEVIATHAN.z, 16.0, 22.0) * (1.0 - _smoothstep(75, 108, rOrig));
        if (monadRegion > 0.004 && typeof fbm2 === 'function') {
          const n = fbm2(x * 0.036 + 1.8, z * 0.036 - 2.3, 2);
          // Flatten rough base bumps subtly into broad frozen cryolava benches
          const bench = Math.round(n * 3.0) * 0.18 - baseH * 0.24;
          delta += bench * monadRegion * clear;
        }
      }

      return delta;
    },

    // 2. Crisp Pale-Sapphire Twilight Sky & Delicate Neptune-Shine Fill
    onEnterSky(surface, helpers) {
      if (surface.skyMat?.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop?.value) u.uTop.value.setHex(0x050b24);
        if (u.uMid?.value) u.uMid.value.setHex(0x162a5a);
        if (u.uHoriz?.value) u.uHoriz.value.setHex(0x6285bc);
        if (u.uGlowCol?.value) u.uGlowCol.value.setHex(0xa8d4ff);
        if (u.uHaze) u.uHaze.value = 6.2;
      }
      if (surface.scene?.fog) {
        surface.scene.fog.color.setHex(0x334770);
        surface.scene.fog.near = 96;
        surface.scene.fog.far = 355;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0xa6ccf6);
        surface.hemi.groundColor.setHex(0x8a707c);
        surface.hemi.intensity = 1.62;
        surface._baseHemiInt = 1.62;
      }
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0xa2c8f4);
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x8c707e);
    },

    // 3. Build Bespoke Triton Geology, Adams Ring Arc, Active Mahilani Plume & 3 Field Sites
    build(surface, group, helpers) {
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.makeRng ? helpers.makeRng(19890825) : helpers.rng; // Voyager 2 Triton flyby!
      const S = _getShared(helpers.markShared);
      const isTouch = typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS);
      const fogCfg = {
        color: surface.scene?.fog?.color?.getHex?.() ?? surface.spec?.fogColor ?? 0x334770,
        near: surface.scene?.fog?.near ?? 96,
        far: surface.scene?.fog?.far ?? 355
      };

      const steelM = sciFiMat(0xdce8f8, { roughness: 0.20, metalness: 0.84, env: 1, rimColor: 0x9ce2ff, rimStrength: 0.40 });
      const goldM  = sciFiMat(0xf4c44e, { roughness: 0.18, metalness: 0.92, env: 1 });
      const darkM  = sciFiMat(0x21293a, { roughness: 0.42, metalness: 0.72 });
      const puffTex = _makeGeyserPuffTex(helpers.makeCanvasTex);

      const state = {
        adamsRingMat: null,
        geyserMat: null,
        falloutMat: null,
        calderaMat: null,
        geyserSurgeT: 0,
        cantaloupePulseT: 0,
        calderaPulseT: 0,
        plumeRideCd: 0,
        plumeBannerShown: false,
        geyserBaseY: 0,
        geyserColMesh: null,
        geyserPosAttr: null,
        geyserSeed: null,
        geyserCount: 0,
        tomoRings: []
      };

      // ======================================================================
      // A) FAINT CLUMPY ADAMS RING ARC FRAMING NEPTUNE IN TRITON'S SKY
      // ======================================================================
      const adamsRingMat = _makeAdamsRingArcMat();
      const ringInner = 132, ringOuter = 196;
      const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 128, 1, -0.35, Math.PI * 1.35);
      const rp = ringGeo.attributes.position;
      const ruv = ringGeo.attributes.uv;
      for (let i = 0; i < rp.count; i++) {
        const rx = rp.getX(i), ry = rp.getY(i);
        const rad = Math.hypot(rx, ry);
        const ang = Math.atan2(ry, rx);
        ruv.setXY(i, _clamp((ang + 0.35) / (Math.PI * 1.35), 0, 1), _clamp((rad - ringInner) / (ringOuter - ringInner), 0, 1));
      }
      const adamsArc = new THREE.Mesh(ringGeo, adamsRingMat);
      // Centered near Neptune's sky position (az=-12, el=13.5, dist=335) tilted along its equatorial plane
      const nAz = THREE.MathUtils.degToRad(-12), nEl = THREE.MathUtils.degToRad(13.5);
      adamsArc.position.set(Math.sin(nAz) * Math.cos(nEl) * 335, Math.sin(nEl) * 335, -Math.cos(nAz) * Math.cos(nEl) * 335);
      adamsArc.rotation.set(1.18, 0.22, -0.30);
      adamsArc.renderOrder = -6;
      group.add(adamsArc);
      state.adamsRingMat = adamsRingMat;

      // ======================================================================
      // B) LANDMARK 1: MAHILANI GEYSER PLUME (0, -38) + DOWNWIND FALLOUT FAN
      // ======================================================================
      const mahY = surface.getHeight(POS_MAHILANI.x, POS_MAHILANI.z);
      state.geyserBaseY = mahY;
      const mahRoot = new THREE.Group();
      mahRoot.position.set(POS_MAHILANI.x, mahY, POS_MAHILANI.z);
      group.add(mahRoot);

      // Dark carbon-soot cryogeyser throat collar on top of Mahilani dome
      const throatMat = new THREE.MeshBasicMaterial({
        color: 0x262230, transparent: true, opacity: 0.90,
        depthWrite: false, side: THREE.DoubleSide
      });
      const throat = new THREE.Mesh(S.flatDisc, throatMat);
      throat.rotation.x = -Math.PI * 0.5;
      throat.position.y = 3.18;
      throat.scale.setScalar(1.45);
      mahRoot.add(throat);

      // Towering dark-streaked nitrogen-ice vertical cryogeyser column
      const geyserMat = _makeDarkGeyserMat();
      const geyserColMesh = new THREE.Mesh(S.geyserColumn, geyserMat);
      geyserColMesh.position.y = 3.1;
      geyserColMesh.scale.set(1.1, POS_MAHILANI.height, 1.1);
      geyserColMesh.renderOrder = 4;
      mahRoot.add(geyserColMesh);
      state.geyserMat = geyserMat;
      state.geyserColMesh = geyserColMesh;

      // Rising dark-soot & frost-crystal ballistic plume particles bending downwind
      const gCount = isTouch ? 62 : 104;
      const gArr = new Float32Array(gCount * 3);
      const gCols = new Float32Array(gCount * 3);
      const gSeed = new Float32Array(gCount * 4); // [u, ang, spd, radBias]
      for (let k = 0; k < gCount; k++) {
        gSeed[k * 4] = rng();
        gSeed[k * 4 + 1] = rng() * Math.PI * 2;
        gSeed[k * 4 + 2] = 0.22 + rng() * 0.20;
        gSeed[k * 4 + 3] = 0.35 + rng() * 0.78;
        gArr[k * 3 + 1] = 3.2 + gSeed[k * 4] * POS_MAHILANI.height;
        const darkGrain = k % 3 !== 0;
        gCols[k * 3]     = darkGrain ? 0.28 : 0.88;
        gCols[k * 3 + 1] = darkGrain ? 0.25 : 0.84;
        gCols[k * 3 + 2] = darkGrain ? 0.34 : 0.98;
      }
      const gGeo = new THREE.BufferGeometry();
      const gPosAttr = new THREE.Float32BufferAttribute(gArr, 3);
      gGeo.setAttribute('position', gPosAttr);
      gGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCols, 3));
      const gPts = new THREE.Points(gGeo, new THREE.PointsMaterial({
        size: isTouch ? 1.15 : 1.0,
        map: puffTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      }));
      gPts.frustumCulled = false;
      mahRoot.add(gPts);
      state.geyserPosAttr = gPosAttr;
      state.geyserSeed = gSeed;
      state.geyserCount = gCount;

      // Sweeping dark-streaked downwind plume fallout fan draped smoothly across the pink nitrogen frost!
      const falloutMat = _makeFalloutFanMat(fogCfg);
      const fanLen = 38, fanW = 19;
      const fanAng = 0.42; // downwind toward (+X, +Z) across pink frost plains
      const fanGeo = new THREE.PlaneGeometry(fanLen, fanW, 24, 10);
      fanGeo.rotateX(-Math.PI * 0.5);
      const fPos = fanGeo.attributes.position;
      const caF = Math.cos(fanAng), saF = Math.sin(fanAng);
      for (let i = 0; i < fPos.count; i++) {
        const lx = fPos.getX(i) + fanLen * 0.5; // shift so u=0 starts right at Mahilani vent
        const lz = fPos.getZ(i);
        const wx = POS_MAHILANI.x + lx * caF - lz * saF;
        const wz = POS_MAHILANI.z + lx * saF + lz * caF;
        const wy = surface.getHeight(wx, wz) + 0.14;
        fPos.setXYZ(i, wx, wy, wz);
      }
      fanGeo.computeVertexNormals();
      const fanMesh = new THREE.Mesh(fanGeo, falloutMat);
      fanMesh.renderOrder = 2;
      group.add(fanMesh);
      state.falloutMat = falloutMat;

      if (typeof helpers.makeBadge === 'function') {
        const mb = helpers.makeBadge('Mahilani Geyser Plume', 0x9ce2ff);
        mb.position.set(0, 7.6, 0);
        mahRoot.add(mb);
      }

      // ======================================================================
      // C) LANDMARK 2: BUBEMBE CANTALOUPE RIDGES (-35, -16) — CELLULAR DOMES
      // ======================================================================
      const nDomes = isTouch ? 24 : 38;
      const domeInst = new THREE.InstancedMesh(S.cantaloupeDome, rockInstancedMat(0xd9bcc5, { fog: fogCfg }), nDomes);
      for (let i = 0; i < nDomes; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 6 + rng() * 34;
        const x = POS_BUBEMBE.x + Math.cos(a) * rr * 0.92 + 6;
        const z = POS_BUBEMBE.z + Math.sin(a) * rr * 1.05;
        const clear = helpers.isClear(x, z, 5.2)
          && x < 4
          && Math.hypot(x - POS_ACT_BUBEMBE.x, z - POS_ACT_BUBEMBE.z) > 4.6
          && Math.hypot(x - POS_ACT_MAHILANI.x, z - POS_ACT_MAHILANI.z) > 4.6
          && Math.hypot(x + 16, z + 6) > 5.0
          && Math.hypot(x + 16, z - 6) > 6.5;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 1.65 + rng() * 2.15;
          _v1.set(x, y - 0.08, z);
          _e.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
          _q.setFromEuler(_e);
          _v2.set(sc * (0.95 + rng() * 0.35), sc * (0.58 + rng() * 0.42), sc * (0.9 + rng() * 0.35));
        }
        _m4.compose(_v1, _q, _v2);
        domeInst.setMatrixAt(i, _m4);
        const shade = 0.88 + rng() * 0.18;
        domeInst.setColorAt(i, _col.setRGB(Math.min(1.12, shade * 1.05), shade * 0.92, shade * 0.96));
      }
      domeInst.instanceMatrix.needsUpdate = true;
      domeInst.instanceColor.needsUpdate = true;
      domeInst.computeBoundingSphere();
      group.add(domeInst);

      // Pink-cream frosted cryotectonic diapir clasts scattered along Bubembe ridges
      const nClast = isTouch ? 34 : 56;
      const clastInst = new THREE.InstancedMesh(S.frostClast, rockInstancedMat(0xdfc6ce, { fog: fogCfg }), nClast);
      for (let i = 0; i < nClast; i++) {
        const a = rng() * Math.PI * 2;
        const rr = 16 + rng() * 64;
        const x = Math.cos(a) * rr - 6;
        const z = Math.sin(a) * rr - 10;
        const clear = helpers.isClear(x, z, 4.8)
          && Math.hypot(x - POS_LEVIATHAN.x, z - POS_LEVIATHAN.z) > POS_LEVIATHAN.r + 1.5
          && Math.hypot(x - POS_ACT_MAHILANI.x, z - POS_ACT_MAHILANI.z) > 4.4
          && Math.hypot(x - POS_ACT_BUBEMBE.x, z - POS_ACT_BUBEMBE.z) > 4.4
          && Math.hypot(x - POS_ACT_LEVIATHAN.x, z - POS_ACT_LEVIATHAN.z) > 4.4;
        if (!clear) {
          _v1.set(0, -500, 0); _q.identity(); _v2.setScalar(0.001);
        } else {
          const y = surface.getHeight(x, z);
          const sc = 0.45 + Math.pow(rng(), 2.0) * 1.35;
          _v1.set(x, y - 0.08, z);
          _e.set((rng() - 0.5) * 0.3, rng() * Math.PI * 2, (rng() - 0.5) * 0.3);
          _q.setFromEuler(_e);
          _v2.set(sc * (1.1 + rng() * 0.4), sc * (0.55 + rng() * 0.45), sc * (0.95 + rng() * 0.4));
        }
        _m4.compose(_v1, _q, _v2);
        clastInst.setMatrixAt(i, _m4);
        const br = 0.86 + rng() * 0.22;
        clastInst.setColorAt(i, _col.setRGB(Math.min(1.12, br * 1.06), br * 0.94, br * 0.98));
      }
      clastInst.instanceMatrix.needsUpdate = true;
      clastInst.instanceColor.needsUpdate = true;
      clastInst.computeBoundingSphere();
      group.add(clastInst);

      // Ambient badge crowning Bubembe Cantaloupe Ridges
      if (typeof helpers.makeBadge === 'function') {
        const bubY = surface.getHeight(POS_BUBEMBE.x + 8, POS_BUBEMBE.z - 2);
        const bb = helpers.makeBadge('Bubembe Cantaloupe Ridges', 0xf7b8d4);
        bb.position.set(POS_BUBEMBE.x + 8, bubY + 5.2, POS_BUBEMBE.z - 2);
        group.add(bb);
      }

      // ======================================================================
      // D) LANDMARK 3: LEVIATHAN PATERA CALDERA (26, -38) — PEARLESCENT SHEEN
      // ======================================================================
      const levY = surface.getHeight(POS_LEVIATHAN.x, POS_LEVIATHAN.z);
      const levRoot = new THREE.Group();
      levRoot.position.set(POS_LEVIATHAN.x, levY, POS_LEVIATHAN.z);
      group.add(levRoot);

      // Glassy frozen ammonia-water cryolava caldera floor with pearlescent iridescence
      const calderaMat = _makePearlescentCalderaMat(fogCfg);
      const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(POS_LEVIATHAN.r * 1.65, POS_LEVIATHAN.r * 1.65, 32, 32), calderaMat);
      floorMesh.rotation.x = -Math.PI * 0.5;
      floorMesh.position.y = 0.72;
      floorMesh.renderOrder = 3;
      levRoot.add(floorMesh);
      state.calderaMat = calderaMat;

      // Concentric terraced frozen cryovolcanic caldera rim ledges (leaving SW overlook clear)
      const nTerr = 14;
      const terrInst = new THREE.InstancedMesh(S.calderaTerrace, rockInstancedMat(0xc8bac8, { fog: fogCfg }), nTerr);
      for (let i = 0; i < nTerr; i++) {
        const a = -0.8 + (i / nTerr) * 4.75; // leaves open approach toward (17.5, -31)
        const rMod = 0.88 + 0.07 * Math.sin(a * 3.0 + 0.8) + 0.05 * Math.cos(a * 5.0 - 0.6);
        const rr = POS_LEVIATHAN.r * rMod * (0.98 + (i % 2) * 0.14);
        const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr;
        const wy = surface.getHeight(POS_LEVIATHAN.x + lx, POS_LEVIATHAN.z + lz) - levY;
        const sc = 1.45 + (i % 3) * 0.52;
        _v1.set(lx, wy - 0.12, lz);
        _e.set(0, -a + Math.PI * 0.5, 0);
        _q.setFromEuler(_e);
        _v2.set(sc * 1.35, sc * (0.85 + (i % 2) * 0.35), sc * 0.92);
        _m4.compose(_v1, _q, _v2);
        terrInst.setMatrixAt(i, _m4);
        const sh = 0.88 + (i % 3) * 0.08;
        terrInst.setColorAt(i, _col.setRGB(sh * 1.0, sh * 0.95, Math.min(1.1, sh * 1.06)));
      }
      terrInst.instanceMatrix.needsUpdate = true;
      terrInst.instanceColor.needsUpdate = true;
      terrInst.computeBoundingSphere();
      levRoot.add(terrInst);

      if (typeof helpers.makeBadge === 'function') {
        const lb = helpers.makeBadge('Leviathan Patera Caldera', 0xb6e8ff);
        lb.position.set(0, 5.4, 0);
        levRoot.add(lb);
      }

      // ======================================================================
      // E) 3 FOG-OF-WAR COMPLIANT INTERACTIVE VOYAGER 2 FIELD SITES
      // ======================================================================
      // 1) Mahilani Geyser Plume Monitor (7.2, -29.5)
      const mahItem = helpers.addInteractable({
        id: 'triton_mahilani_plume',
        label: 'Sample Mahilani Geyser Plume',
        badge: 'Mahilani Geyser Plume',
        x: POS_ACT_MAHILANI.x,
        z: POS_ACT_MAHILANI.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 10.0,
        color: 0x9ce2ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.geyserSurgeT = 12.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`💨 <b>Mahilani Nitrogen Geyser!</b> Voyager 2 spotted dark carbon-soot plumes jetting 8 km straight up into Triton’s winds before trailing 150 km downwind!${bonus}`, 5.4);
          _playTritonAudio(h.audio, 'geyser');
        }
      });
      addPart(mahItem.root, GEO.cyl, darkM, [0, 0.24, 0], { scale: [0.68, 0.42, 0.68] });
      addPart(mahItem.root, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.11, 2.05, 0.11] });
      const vDish = new THREE.Mesh(S.voyagerDish, steelM);
      vDish.position.set(0, 2.38, 0);
      vDish.rotation.set(-0.42, -0.35, 0);
      vDish.scale.setScalar(0.72);
      mahItem.root.add(vDish);

      // 2) Bubembe Cantaloupe Ridges Diapir Array (-22.5, -17.5)
      const bubItem = helpers.addInteractable({
        id: 'triton_bubembe_ridges',
        label: 'Scan Bubembe Cantaloupe Ridges',
        badge: 'Bubembe Cantaloupe Ridges',
        x: POS_ACT_BUBEMBE.x,
        z: POS_ACT_BUBEMBE.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 9.0,
        color: 0xf7b8d4,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.cantaloupePulseT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🍈 <b>Bubembe Cantaloupe Terrain:</b> Double-walled dimpled cells unique to Triton — sculpted as warm rising ice diapirs slowly overturn the ancient crust!${bonus}`, 5.4);
          _playTritonAudio(h.audio, 'cantaloupe');
        }
      });
      addPart(bubItem.root, GEO.cyl, darkM, [0, 0.22, 0], { scale: [0.64, 0.40, 0.64] });
      addPart(bubItem.root, GEO.cyl, goldM, [0, 1.25, 0], { scale: [0.12, 1.85, 0.12] });
      addPart(bubItem.root, GEO.octa, new THREE.MeshBasicMaterial({ color: 0xf7b8d4 }), [0, 2.32, 0], { scale: 0.28 });
      for (let i = 0; i < 3; i++) {
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xf7b8d4, transparent: true, opacity: 0.0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const rMesh = new THREE.Mesh(S.flatRing, rMat);
        rMesh.rotation.x = -Math.PI * 0.5;
        rMesh.position.y = 0.22;
        rMesh.visible = false;
        bubItem.root.add(rMesh);
        state.tomoRings.push({ mesh: rMesh, mat: rMat });
      }

      // 3) Leviathan Patera Caldera Cryovolcanic Spectrometer (17.5, -31.0)
      const levItem = helpers.addInteractable({
        id: 'triton_leviathan_caldera',
        label: 'Probe Leviathan Patera Caldera',
        badge: 'Leviathan Patera Caldera',
        x: POS_ACT_LEVIATHAN.x,
        z: POS_ACT_LEVIATHAN.z,
        badgeY: 3.8,
        ringRadius: 2.1,
        radius: 7.8,
        autoRadius: 3.2,
        cooldown: 9.0,
        color: 0xb6e8ff,
        onTrigger: ({ state: st, helpers: h, firstTime }) => {
          st.calderaPulseT = 1.0;
          if (firstTime) h.awardCrystals(6);
          const bonus = firstTime ? ' <b>+6 ◆</b>' : '';
          h.showBanner(`🧊 <b>Leviathan Patera Caldera:</b> Terraced ammonia-water cryolava plains forged by intense tidal heating after Neptune captured Triton into its retrograde orbit!${bonus}`, 5.4);
          _playTritonAudio(h.audio, 'caldera');
        }
      });
      addPart(levItem.root, GEO.cyl, goldM, [0, 0.24, 0], { scale: [0.66, 0.42, 0.66] });
      addPart(levItem.root, GEO.cyl, steelM, [0, 1.32, 0], { scale: [0.14, 1.9, 0.14] });
      addPart(levItem.root, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xb6e8ff }), [0, 2.38, 0], { scale: 0.60, rot: [Math.PI * 0.5, 0, 0] });

      return state;
    },

    // 4. Per-Frame Animations: Dark Geyser Column + Updraft, Pearlescent Caldera & Adams Ring
    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motion = reduced ? 0.25 : 1.0;

      if (state.geyserSurgeT > 0) state.geyserSurgeT = Math.max(0, state.geyserSurgeT - dt);
      if (state.plumeRideCd > 0) state.plumeRideCd = Math.max(0, state.plumeRideCd - dt);
      if (state.calderaPulseT > 0) state.calderaPulseT = Math.max(0, state.calderaPulseT - dt * 0.28);
      if (state.cantaloupePulseT > 0) state.cantaloupePulseT = Math.max(0, state.cantaloupePulseT - dt * 0.34);

      const surgeK = state.geyserSurgeT > 0 ? Math.min(1.0, state.geyserSurgeT / 2.2) : 0.0;

      if (state.adamsRingMat) state.adamsRingMat.uniforms.uTime.value = t * motion;
      if (state.falloutMat) {
        state.falloutMat.uniforms.uTime.value = t * motion;
        state.falloutMat.uniforms.uSurge.value = surgeK;
      }
      if (state.calderaMat) {
        state.calderaMat.uniforms.uTime.value = t * motion;
        state.calderaMat.uniforms.uPulse.value = state.calderaPulseT;
      }

      // Animate Mahilani dark-streaked cryogeyser column & downwind particle plume
      const curH = POS_MAHILANI.height * (0.94 + surgeK * 0.28);
      if (state.geyserMat) {
        state.geyserMat.uniforms.uTime.value = t * motion;
        state.geyserMat.uniforms.uSurge.value = surgeK;
      }
      if (state.geyserColMesh) {
        state.geyserColMesh.scale.set(1.1 + surgeK * 0.22, curH, 1.1 + surgeK * 0.22);
      }
      if (state.geyserPosAttr && state.geyserSeed) {
        const arr = state.geyserPosAttr.array;
        const seed = state.geyserSeed;
        const spdMul = (1.0 + surgeK * 0.60) * motion;
        for (let k = 0; k < state.geyserCount; k++) {
          let u = seed[k * 4] + seed[k * 4 + 2] * dt * spdMul;
          if (u >= 1.0) u -= Math.floor(u);
          seed[k * 4] = u;
          const ang = seed[k * 4 + 1] + u * 0.9;
          const rr = (0.38 + Math.pow(u, 1.75) * 3.4) * seed[k * 4 + 3] * (1.0 + surgeK * 0.16);
          const wind = Math.pow(_smoothstep(0.45, 1.0, u), 2.0);
          arr[k * 3]     = Math.cos(ang) * rr + wind * 9.5;
          arr[k * 3 + 1] = 3.2 + u * curH;
          arr[k * 3 + 2] = Math.sin(ang) * rr + wind * 4.2;
        }
        state.geyserPosAttr.needsUpdate = true;
      }

      // Gentle nitrogen-geyser updraft lift when astronaut jumps into Mahilani plume
      if (!surface.drone?.active) {
        const distXZ = Math.hypot(surface.pos.x - POS_MAHILANI.x, surface.pos.z - POS_MAHILANI.z);
        const altRel = surface.pos.y - state.geyserBaseY;
        if (distXZ < POS_MAHILANI.plumeR && altRel > -1.0 && altRel < curH * 0.88) {
          const radial = 1.0 - distXZ / (POS_MAHILANI.plumeR * 1.38);
          const lift = (10.2 + surgeK * 3.0) * radial;
          surface.updraft = Math.max(surface.updraft || 0, lift);
          if (surface.fx && Math.random() < 0.36) {
            _v1.set(surface.pos.x + (Math.random() - 0.5) * 1.2, surface.pos.y + 0.5, surface.pos.z + (Math.random() - 0.5) * 1.2);
            _v2.set(0.8, 7.6 + surgeK * 2.2, 0.35);
            surface.fx.spawn(_v1, { color: 0xc2b8dc, size: 0.44, life: 0.58, vel: _v2 });
          }
          if (state.plumeRideCd <= 0) {
            state.plumeRideCd = 6.5;
            helpers.audio?.tone?.(440, { type: 'sine', dur: 0.34, vol: 0.075, slide: 659.25, echo: true });
            if (!state.plumeBannerShown) {
              state.plumeBannerShown = true;
              helpers.showBanner('💨 <b>Mahilani Cryo-Updraft!</b> Rising on Triton’s sublimating nitrogen-ice geyser!', 3.2);
            }
          }
        }
      }

      // Expanding rose-ice tomography rings for Bubembe Cantaloupe Ridges
      for (let i = 0; i < state.tomoRings.length; i++) {
        const tr = state.tomoRings[i];
        if (state.cantaloupePulseT > 0.01) {
          const u = ((1.0 - state.cantaloupePulseT) * 1.45 - i * 0.24);
          if (u > 0 && u < 1) {
            tr.mesh.visible = true;
            tr.mesh.scale.setScalar(1.8 + u * 24.0);
            tr.mat.opacity = Math.sin(u * Math.PI) * 0.62;
          } else {
            tr.mesh.visible = false;
          }
        } else if (tr.mesh.visible) {
          tr.mesh.visible = false;
        }
      }
    }
  });
})();
