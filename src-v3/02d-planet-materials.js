// ============================================================================
// 02d-planet-materials.js — v3 per-world planet parameters and material
// factories (planet surface, Earth clouds, atmosphere shell, shadowed rings,
// streamer corona) built on the shaders in 02c.
// ============================================================================

// --- Per-world parameters ------------------------------------------------------
const latLonDir = (lat, lon) => new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
const PLANET_PARAMS = {
  sun: { style: 'SUN' },
  mercury: { style: 'ROCKY', a: 0x8f8a84, b: 0x5e5a56, maria: 0.35, crater: 1.3, atmo: 0x999999, atmoStr: 0.05 },
  venus: { style: 'VENUS', atmo: 0xffd890, atmoStr: 0.9 },
  earth: { style: 'EARTH', atmo: 0x5aa8ff, atmoStr: 0.85, clouds: true },
  moon: { style: 'ROCKY', a: 0xb4b6ba, b: 0x45474d, maria: 1.0, crater: 1.2, atmo: 0x9aa0aa, atmoStr: 0.03 },
  mars: { style: 'MARS', atmo: 0xf09a6a, atmoStr: 0.45 },
  ceres: { style: 'ROCKY', a: 0x6e7076, b: 0x4c4e54, maria: 0.2, crater: 1.1, spot: [0.35, 0.4, 0.05], spotCol: 0xf6fbff, atmo: 0x9fb4c8, atmoStr: 0.04 },
  jupiter: { style: 'JUPITER', atmo: 0xf0c08a, atmoStr: 0.5 },
  saturn: { style: 'SATURN', atmo: 0xf2d9a0, atmoStr: 0.45 },
  uranus: { style: 'ICEGIANT', a: 0xa8eef4, b: 0x6ccbd8, band: 5.0, spot: 0, atmo: 0x9af4ff, atmoStr: 0.7 },
  neptune: { style: 'ICEGIANT', a: 0x4a7bff, b: 0x1d3cb8, band: 7.0, spot: 1, atmo: 0x5f8cff, atmoStr: 0.75 },
  pluto: { style: 'PLUTO', atmo: 0x9cc4ff, atmoStr: 0.3 },
  haumea: { style: 'ROCKY', a: 0xe6eef6, b: 0xc8d6e4, maria: 0.2, crater: 0.6, spot: [0.0, 0.5, 0.32], spotCol: 0x8c3428, ice: 0.35, atmo: 0xcfe8ff, atmoStr: 0.12 },
  makemake: { style: 'ROCKY', a: 0xc07a54, b: 0x8a4a30, maria: 0.6, crater: 0.5, atmo: 0xe0a080, atmoStr: 0.1 },
  eris: { style: 'ROCKY', a: 0xf2f6fc, b: 0xd2dcea, maria: 0.3, crater: 0.5, ice: 0.5, atmo: 0xe6f2ff, atmoStr: 0.15 },
  io: { style: 'IO', atmo: 0xffe890, atmoStr: 0.08 },
  europa: { style: 'EUROPA', a: 0xe4ddd2, b: 0x7a3e22, spot: 1, atmo: 0xcfe6ff, atmoStr: 0.12 },
  enceladus: { style: 'EUROPA', a: 0xf4f8ff, b: 0x8cbcd8, spot: 0, atmo: 0xdff2ff, atmoStr: 0.15 },
  triton: { style: 'EUROPA', a: 0xe0cfc8, b: 0x9a7a78, spot: 1, atmo: 0xffe0ec, atmoStr: 0.12 },
  ganymede: { style: 'ROCKY', a: 0x9c9286, b: 0x5a5249, maria: 0.7, crater: 0.9, atmo: 0xaaaaaa, atmoStr: 0.04 },
  titan: { style: 'TITAN', atmo: 0xffb04a, atmoStr: 1.0 },
  titania: { style: 'ROCKY', a: 0xb4bcc2, b: 0x7c858c, maria: 0.3, crater: 1.0, atmo: 0xbbccdd, atmoStr: 0.04 },
  charon: { style: 'ROCKY', a: 0x9e9894, b: 0x6a625e, maria: 0.4, crater: 0.9, spot: [1.35, 0.0, 0.45], spotCol: 0x5a3026, atmo: 0xaaaaaa, atmoStr: 0.03 },
  hiiaka: { style: 'ROCKY', a: 0xe8f2fa, b: 0xbccbd8, maria: 0.2, crater: 0.6, ice: 0.3 },
  namaka: { style: 'ROCKY', a: 0xd4e4f0, b: 0xa2b6c6, maria: 0.2, crater: 0.7 },
  dysnomia: { style: 'ROCKY', a: 0x9aa2b0, b: 0x6a7280, maria: 0.3, crater: 0.9 },
  mk2: { style: 'ROCKY', a: 0x524b48, b: 0x302a28, maria: 0.4, crater: 0.9 }
};

function planetOctaves() {
  // Mirrors QualityManager's start tier (quality itself is declared later in 05-game).
  const forced = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
  const id = forced || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
  return id === 'low' ? 4 : id === 'medium' ? 5 : 6;
}

const PLANET_MAT_CACHE = new Map();
// sun: PLANET_SUN (space) or a { value: Vector4 } for surface skies. Cached
// only for the shared space light; surface copies are disposed with the world.
function makePlanetMaterial(id, { sun = PLANET_SUN, radius = 1, ringTex = null, ringR = null } = {}) {
  const shared = sun === PLANET_SUN;
  const key = id + ':' + radius;
  if (shared && PLANET_MAT_CACHE.has(key)) return PLANET_MAT_CACHE.get(key);
  const P = PLANET_PARAMS[id] || { style: 'ROCKY', a: 0xa8a8b0, b: 0x6c6c74, maria: 0.4, crater: 0.9 };
  let mat;
  if (P.style === 'SUN') {
    mat = new THREE.ShaderMaterial({ uniforms: { uTime: GLOBAL_TIME }, vertexShader: PLANET_VERT, fragmentShader: SUN_FRAG });
  } else {
    const sp = P.spot ? (Array.isArray(P.spot) ? P.spot : null) : null;
    const defines = { ['S_' + P.style]: '', OCT: planetOctaves() };
    const uniforms = {
      uSun: sun, uTime: GLOBAL_TIME,
      uAtmo: { value: new THREE.Color(P.atmo ?? 0x8899aa) }, uAtmoStr: { value: P.atmoStr ?? 0.2 },
      uRadius: { value: radius },
      uColA: { value: new THREE.Color(P.a ?? 0xaaaaaa) }, uColB: { value: new THREE.Color(P.b ?? 0x666666) },
      uBandK: { value: P.band ?? 6 }, uSpot: { value: typeof P.spot === 'number' ? P.spot : 0 },
      uMaria: { value: P.maria ?? 0 }, uCrater: { value: P.crater ?? 1 },
      uSeed: { value: (id.charCodeAt(0) % 17) * 1.37 }, uIceSpec: { value: P.ice ?? 0 },
      uSpotDir: { value: sp ? latLonDir(sp[0], sp[1]) : new THREE.Vector3(0, 1, 0) },
      uSpotCol: { value: new THREE.Color(P.spotCol ?? 0xffffff) }, uSpotSize: { value: sp ? sp[2] : 0.0001 }
    };
    if (P.style === 'SATURN') {
      uniforms.uRingTex = { value: ringTex };
      uniforms.uRingR = { value: new THREE.Vector2(ringR ? ringR[0] : 1.5, ringR ? ringR[1] : 2.5) };
    }
    mat = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG });
  }
  if (shared) { PLANET_MAT_CACHE.set(key, mat); markShared(mat); }
  return mat;
}

// Swirling cloud shell (Earth): animated domain-warped fbm, lit by the sun.
function makeCloudMaterial(sun = PLANET_SUN) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    defines: { OCT: planetOctaves() - 1 },
    uniforms: { uSun: sun, uTime: GLOBAL_TIME },
    vertexShader: PLANET_VERT,
    fragmentShader: `
      uniform vec4 uSun; uniform float uTime;
      varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
      ${GLSL_NOISE}
      void main() {
        vec3 p = normalize(vObj);
        vec3 N = normalize(vNormalW);
        vec3 L = sunDirAt(uSun, vWorldPos);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float t = uTime * 0.008;
        vec3 w = vec3(fbm(p * 1.6 + vec3(t, 0.0, 0.0), 3), fbm(p * 1.6 + 5.2, 3), fbm(p * 1.6 + 9.4 - vec3(0.0, 0.0, t), 3));
        float lat = abs(p.y);
        float belt = 0.55 + 0.45 * (smoothstep(0.35, 0.0, abs(lat - 0.05)) * 0.4 + smoothstep(0.25, 0.0, abs(lat - 0.62)));
        float c = fbm(p * 3.2 + w * 1.4 + vec3(t * 2.0, 0.0, 0.0), OCT) * belt + 0.04;
        float a = smoothstep(0.05, 0.42, c);
        float ndl = dot(N, L);
        float lit = smoothstep(-0.12, 0.3, ndl);
        vec3 col = vec3(1.0) * (0.03 + 1.15 * lit * max(ndl, 0.0) + 0.05);
        col += vec3(1.0, 0.5, 0.25) * exp(-pow(ndl * 6.0, 2.0)) * 0.25;
        float edge = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        gl_FragColor = vec4(col, a * (0.92 - edge * 0.5));
      }`
  });
}

// Volumetric-looking scattering halo (BackSide shell just outside the planet).
function createAtmosphereShell(radius, color, strength = 0.75, sun = PLANET_SUN) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uSun: sun },
    vertexShader: `
      varying vec3 vNormalW; varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uStrength; uniform vec4 uSun;
      varying vec3 vNormalW; varying vec3 vWorldPos;
      vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = sunDirAt(uSun, vWorldPos);
        float rim = pow(clamp(0.8 - dot(-N, V), 0.0, 1.0), 3.4);
        float ndl = dot(N, L);
        float sunLit = smoothstep(-0.3, 0.5, ndl);
        float term = exp(-pow((ndl + 0.05) * 4.0, 2.0));
        float fwd = pow(max(dot(-V, L), 0.0), 6.0);
        vec3 col = mix(uColor, vec3(1.0, 0.5, 0.22), term * 0.55) * rim * uStrength * (0.12 + 0.88 * sunLit);
        col += uColor * fwd * rim * 0.6 * uStrength;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(GEO.sphereHi, mat);
  m.scale.setScalar(radius * 1.1);
  return m;
}

// Rings: radial color/density texture, lit by the sun, darkened where the
// planet's shadow falls across them.
function makeRingMaterial(tex, planetRadius, sun = PLANET_SUN, opacity = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { uTex: { value: tex }, uSun: sun, uR: { value: planetRadius }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vWorldPos; varying vec3 vCenterW;
      void main() {
        vUv = uv;
        vCenterW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform vec4 uSun; uniform float uR; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vWorldPos; varying vec3 vCenterW;
      vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
      float h1(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        vec4 t = texture2D(uTex, vec2(vUv.x, 0.5));
        float fine = 0.82 + 0.18 * h1(floor(vUv.x * 900.0));
        vec3 C = vCenterW;
        vec3 L = sunDirAt(uSun, vWorldPos);
        vec3 oc = vWorldPos - C;
        float b = dot(oc, L);
        float c = dot(oc, oc) - uR * uR;
        float disc = b * b - c;
        float shadow = (disc > 0.0 && -b - sqrt(disc) > 0.0) ? 0.12 : 1.0;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fwd = pow(max(dot(-V, L), 0.0), 4.0);
        vec3 col = t.rgb * (0.25 + 0.95 * shadow) * fine + t.rgb * fwd * 0.4 * shadow;
        gl_FragColor = vec4(col, t.a * uOpacity * fine);
      }`
  });
}

// Solar corona: radial falloff + slowly rotating streamers (additive billboard).
function makeCoronaSprite(radius, color = 0xffc860, strength = 1) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: GLOBAL_TIME, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv - 0.5;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
        mv.xy += position.xy * sc;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform float uStrength;
      varying vec2 vUv;
      float h1(float x){ return fract(sin(x) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      void main() {
        float r = length(vUv) * 2.0;
        float a = atan(vUv.y, vUv.x);
        // Radiate outward from the Sun's physical limb (~0.38 on a 5.2x plane) and mask
        // out the interior disc so additive corona glare never blows out the photosphere.
        float core = 0.37;
        float k = max(r - core, 0.0);
        float limbMask = smoothstep(0.26, 0.39, r);
        float streak = n1(a * 5.0 + uTime * 0.05) * 0.6 + n1(a * 13.0 - uTime * 0.08) * 0.4;
        float glow = (exp(-k * 9.5) * 0.72 + exp(-k * 3.2) * (0.16 + 0.38 * streak)) * limbMask;
        glow *= smoothstep(1.0, 0.74, r);
        vec3 col = mix(uColor, vec3(1.0, 0.88, 0.68), exp(-k * 12.0)) * glow * uStrength;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.scale.setScalar(radius);
  m.frustumCulled = false;
  return m;
}
