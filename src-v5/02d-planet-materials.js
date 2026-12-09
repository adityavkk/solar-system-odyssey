// ============================================================================
// 02d-planet-materials.js — v3 per-world planet parameters and material
// factories (planet surface, Earth clouds, atmosphere shell, shadowed rings,
// streamer corona) built on the shaders in 02c.
// ============================================================================

// --- Per-world parameters ------------------------------------------------------
const latLonDir = (lat, lon) => new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
const PLANET_PARAMS = {
  sun: { style: 'SUN' },
  mercury: { style: 'ROCKY', a: 0xb2ada6, b: 0x7a7570, maria: 0.35, crater: 1.3, atmo: 0x999999, atmoStr: 0.05 },
  venus: { style: 'VENUS', atmo: 0xffd890, atmoStr: 0.9 },
  earth: { style: 'EARTH', atmo: 0x5aa8ff, atmoStr: 0.85, clouds: true },
  moon: { style: 'MOON', a: 0xd0d2d6, b: 0x565a62, maria: 1.0, crater: 1.25, atmo: 0x9aa0aa, atmoStr: 0.03 },
  mars: { style: 'MARS', atmo: 0xf4a878, atmoStr: 0.45 },
  ceres: { style: 'CERES', a: 0x524d48, b: 0x2b2928, maria: 0.15, crater: 0.45, atmo: 0x8ea4b8, atmoStr: 0.03 },
  jupiter: { style: 'JUPITER', atmo: 0xf0c08a, atmoStr: 0.5 },
  saturn: { style: 'SATURN', atmo: 0xf2d9a0, atmoStr: 0.45 },
  uranus: { style: 'ICEGIANT', a: 0xbaf4fa, b: 0x82dae6, band: 5.0, spot: 0, atmo: 0x9af4ff, atmoStr: 0.7 },
  neptune: { style: 'ICEGIANT', a: 0x6294ff, b: 0x2f54d4, band: 7.0, spot: 1, atmo: 0x6c9cff, atmoStr: 0.75 },
  pluto: { style: 'PLUTO', atmo: 0x9cc4ff, atmoStr: 0.3 },
  haumea: { style: 'ROCKY', a: 0xeaf2fa, b: 0xcfdce8, maria: 0.2, crater: 0.6, spot: [0.0, 0.5, 0.32], spotCol: 0x9e4436, ice: 0.35, atmo: 0xcfe8ff, atmoStr: 0.12 },
  makemake: { style: 'ROCKY', a: 0xd48e66, b: 0x9e5c3e, maria: 0.6, crater: 0.5, atmo: 0xe0a080, atmoStr: 0.1 },
  eris: { style: 'ROCKY', a: 0xf4f8fc, b: 0xd8e2ee, maria: 0.3, crater: 0.5, ice: 0.5, atmo: 0xe6f2ff, atmoStr: 0.15 },
  io: { style: 'IO', atmo: 0xffe890, atmoStr: 0.08 },
  europa: { style: 'EUROPA', a: 0xeee8de, b: 0x945232, spot: 1, atmo: 0xcfe6ff, atmoStr: 0.12 },
  enceladus: { style: 'EUROPA', a: 0xf4f8ff, b: 0x8cbcd8, spot: 0, atmo: 0xdff2ff, atmoStr: 0.15 },
  triton: { style: 'EUROPA', a: 0xe8dad4, b: 0xac8d8a, spot: 1, atmo: 0xffe0ec, atmoStr: 0.12 },
  ganymede: { style: 'ROCKY', a: 0xb4aa9e, b: 0x72695f, maria: 0.7, crater: 0.9, atmo: 0xaaaaaa, atmoStr: 0.04 },
  titan: { style: 'TITAN', atmo: 0xffb858, atmoStr: 0.95 },
  titania: { style: 'ROCKY', a: 0xc6ced4, b: 0x909aa2, maria: 0.3, crater: 1.0, atmo: 0xbbccdd, atmoStr: 0.04 },
  charon: { style: 'ROCKY', a: 0xb4aeaa, b: 0x807874, maria: 0.4, crater: 0.9, spot: [1.35, 0.0, 0.45], spotCol: 0x6e3c30, atmo: 0xaaaaaa, atmoStr: 0.03 },
  hiiaka: { style: 'ROCKY', a: 0xe8f2fa, b: 0xbccbd8, maria: 0.2, crater: 0.6, ice: 0.3 },
  namaka: { style: 'ROCKY', a: 0xd4e4f0, b: 0xa2b6c6, maria: 0.2, crater: 0.7 },
  dysnomia: { style: 'ROCKY', a: 0xb0b8c6, b: 0x808896, maria: 0.3, crater: 0.9 },
  mk2: { style: 'ROCKY', a: 0x726a66, b: 0x4a4440, maria: 0.4, crater: 0.9 },
  vesta: { style: 'ROCKY', a: 0xc4bdb4, b: 0x767068, maria: 0.35, crater: 1.45, spot: [-1.25, 0.4, 0.52], spotCol: 0x999289, atmo: 0xa8a49c, atmoStr: 0.03 },
  phobos: { style: 'ROCKY', a: 0x968579, b: 0x5c4f46, maria: 0.45, crater: 1.5, spot: [0.15, -0.5, 0.48], spotCol: 0x4b4039, atmo: 0x887c72, atmoStr: 0.02 },
  deimos: { style: 'ROCKY', a: 0xa89b8f, b: 0x72665c, maria: 0.3, crater: 0.85, atmo: 0x94897f, atmoStr: 0.02 },
  callisto: { style: 'ROCKY', a: 0x6f6860, b: 0x3f3a35, maria: 0.55, crater: 1.6, spot: [0.26, -0.95, 0.34], spotCol: 0xb6afa4, ice: 0.12, atmo: 0x8c8a86, atmoStr: 0.03 },
  mimas: { style: 'ROCKY', a: 0xd6dce4, b: 0x9da5b0, maria: 0.18, crater: 1.35, spot: [0.05, 0.3, 0.46], spotCol: 0x7c838e, ice: 0.25, atmo: 0xc2d0e0, atmoStr: 0.04 },
  iapetus: { style: 'ROCKY', a: 0xe2e7ee, b: 0x2c201b, maria: 0.42, crater: 1.0, spot: [0.0, 0.0, 1.52], spotCol: 0x2e211b, ice: 0.3, atmo: 0xbac4cf, atmoStr: 0.04 },
  miranda: { style: 'EUROPA', a: 0xc6cfd6, b: 0x737e88, spot: 1, atmo: 0xacc4d4, atmoStr: 0.05 },
  sedna: { style: 'ROCKY', a: 0xc44c36, b: 0x6b1f16, maria: 0.55, crater: 0.65, ice: 0.18, atmo: 0xd96850, atmoStr: 0.08 },
  pallas: { style: 'ROCKY', a: 0xa6a8b0, b: 0x676972, maria: 0.32, crater: 1.65, spot: [0.22, -0.7, 0.36], spotCol: 0x82858e, atmo: 0x999ca6, atmoStr: 0.02 },
  chariklo: { style: 'ROCKY', a: 0x8a837e, b: 0x4d4845, maria: 0.48, crater: 1.15, ice: 0.14, atmo: 0xaec2d0, atmoStr: 0.03 },
  orcus: { style: 'ROCKY', a: 0xc8d2dc, b: 0x7e8a98, maria: 0.35, crater: 1.05, ice: 0.36, atmo: 0xb8cce0, atmoStr: 0.06 },
  vanth: { style: 'ROCKY', a: 0x9e897c, b: 0x5c4c43, maria: 0.45, crater: 1.1, atmo: 0x8a7c74, atmoStr: 0.02 },
  quaoar: { style: 'ROCKY', a: 0xc28e78, b: 0x764c3d, maria: 0.52, crater: 0.85, ice: 0.24, spot: [0.4, 0.9, 0.28], spotCol: 0xdccac0, atmo: 0xd0a896, atmoStr: 0.08 },
  weywot: { style: 'ROCKY', a: 0xad988e, b: 0x66564e, maria: 0.35, crater: 0.95 },
  gonggong: { style: 'ROCKY', a: 0xb85844, b: 0x61241a, maria: 0.58, crater: 0.72, ice: 0.22, spot: [-0.35, 1.2, 0.32], spotCol: 0xe2b4a6, atmo: 0xd47460, atmoStr: 0.09 },
  xiangliu: { style: 'ROCKY', a: 0x826a62, b: 0x473732, maria: 0.4, crater: 0.95 },
  planet_nine: { style: 'ICEGIANT', a: 0x82b0ff, b: 0x26438c, band: 6.2, spot: 0.65, atmo: 0x78a8ff, atmoStr: 0.68 },
  ariel: { style: 'EUROPA', a: 0xe0e9f0, b: 0x8e9da9, spot: 0, atmo: 0xc6dae8, atmoStr: 0.05 },
  oberon: { style: 'ROCKY', a: 0xb0a5a2, b: 0x615653, maria: 0.48, crater: 1.35, spot: [-0.45, 0.8, 0.34], spotCol: 0x3b312f, ice: 0.15, atmo: 0x9c9492, atmoStr: 0.03 },
  proteus: { style: 'ROCKY', a: 0x747880, b: 0x404349, maria: 0.42, crater: 1.55, spot: [-0.25, 0.6, 0.56], spotCol: 0x32353b, atmo: 0x6c727c, atmoStr: 0.02 },
  // v5.5 new bodies (lifted natural brightness, distinct surface contrast)
  tethys: { style: 'ROCKY', a: 0xeaf1f8, b: 0xb6c4d4, maria: 0.22, crater: 1.35, spot: [0.24, -0.55, 0.56], spotCol: 0xc2d0de, ice: 0.42, atmo: 0xd4e8fa, atmoStr: 0.06 },
  dione: { style: 'EUROPA', a: 0xe4ecf4, b: 0xa4b2c2, spot: 0.85, atmo: 0xcce2f5, atmoStr: 0.06 },
  rhea: { style: 'ROCKY', a: 0xdde4ec, b: 0x9aa4b0, maria: 0.28, crater: 1.45, spot: [0.58, 0.85, 0.36], spotCol: 0xf4f9ff, ice: 0.34, atmo: 0xc8daf0, atmoStr: 0.05 },
  hyperion: { style: 'ROCKY', a: 0xd8c8ae, b: 0x7b674f, maria: 0.48, crater: 1.95, spot: [-0.15, 0.45, 0.34], spotCol: 0x5d4c38, atmo: 0xc4b299, atmoStr: 0.03 },
  umbriel: { style: 'ROCKY', a: 0x7e8591, b: 0x545b66, maria: 0.38, crater: 1.35, spot: [-0.12, 0.38, 0.22], spotCol: 0xe6eef8, ice: 0.12, atmo: 0x8692a6, atmoStr: 0.04 },
  nereid: { style: 'ROCKY', a: 0xb2b7c2, b: 0x7a808c, maria: 0.32, crater: 1.2, ice: 0.18, atmo: 0x9ea8ba, atmoStr: 0.03 },
  hygiea: { style: 'ROCKY', a: 0x7a7b82, b: 0x525359, maria: 0.30, crater: 0.95, spot: [0.32, -0.8, 0.24], spotCol: 0x9698a0, atmo: 0x84868f, atmoStr: 0.03 },
  chiron: { style: 'ROCKY', a: 0x8ca0b4, b: 0x58687a, maria: 0.42, crater: 1.15, ice: 0.28, spot: [-0.28, 0.65, 0.26], spotCol: 0xd4e8f6, atmo: 0x9ec8e8, atmoStr: 0.14 }
};

function planetOctaves() {
  // Mirrors QualityManager's start tier (quality itself is declared later in 05-game).
  const forced = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
  const id = forced || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
  return id === 'low' ? 4 : id === 'medium' ? 5 : 6;
}

const PLANET_MAT_CACHE = new Map();

// Lazy cached 2K NASA Blue Marble (day) + Black Marble (night) equirectangular maps.
// Starts with a valid 1x1 DataTexture and uHasEarthMaps = 0.0 for zero WebGL warnings before decode.
let _earthMaps = null;
function getEarthMaps() {
  if (_earthMaps) return _earthMaps;
  const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  dummy.needsUpdate = true;
  markShared(dummy);

  const dayUniform = { value: dummy };
  const nightUniform = { value: dummy };
  const hasUniform = { value: 0.0 };
  _earthMaps = { dayUniform, nightUniform, hasUniform, earthDayTex: null, earthNightTex: null };

  const daySrc = typeof window !== 'undefined' ? window.EARTH_TEX_DAY : null;
  const nightSrc = typeof window !== 'undefined' ? window.EARTH_TEX_NIGHT : null;
  if (!daySrc || typeof Image === 'undefined') return _earthMaps;

  let dayReady = false;
  let nightReady = !nightSrc;
  const configureTex = (img) => {
    const tex = new THREE.Texture(img);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    markShared(tex);
    return tex;
  };
  const activateIfReady = () => {
    if (dayReady && nightReady) {
      if (_earthMaps.earthDayTex) dayUniform.value = _earthMaps.earthDayTex;
      if (_earthMaps.earthNightTex) nightUniform.value = _earthMaps.earthNightTex;
      hasUniform.value = 1.0;
    }
  };

  const dayImg = new Image();
  const onDayLoad = () => {
    if (dayReady || !dayImg.naturalWidth) return;
    dayReady = true;
    _earthMaps.earthDayTex = configureTex(dayImg);
    activateIfReady();
  };
  dayImg.onload = onDayLoad;
  dayImg.src = daySrc;
  if (dayImg.complete && dayImg.naturalWidth > 0) onDayLoad();

  if (nightSrc) {
    const nightImg = new Image();
    const onNightLoad = () => {
      if (nightReady || !nightImg.naturalWidth) return;
      nightReady = true;
      _earthMaps.earthNightTex = configureTex(nightImg);
      activateIfReady();
    };
    nightImg.onload = onNightLoad;
    nightImg.src = nightSrc;
    if (nightImg.complete && nightImg.naturalWidth > 0) onNightLoad();
  }

  return _earthMaps;
}

// sun: PLANET_SUN (space) or a { value: Vector4 } for surface skies. Cached
// only for the shared space light; surface copies are disposed with the world.
function makePlanetMaterial(id, { sun = PLANET_SUN, radius = 1, ringTex = null, ringR = null } = {}) {
  const shared = sun === PLANET_SUN;
  const key = id + ':' + radius;
  if (shared && PLANET_MAT_CACHE.has(key)) return PLANET_MAT_CACHE.get(key);
  const P = PLANET_PARAMS[id] || { style: 'ROCKY', a: 0xa8a8b0, b: 0x6c6c74, maria: 0.4, crater: 0.9 };
  let mat;
  if (P.style === 'SUN') {
    mat = new THREE.ShaderMaterial({ depthTest: true, depthWrite: true, uniforms: { uTime: GLOBAL_TIME }, vertexShader: PLANET_VERT, fragmentShader: SUN_FRAG });
  } else {
    const sp = P.spot ? (Array.isArray(P.spot) ? P.spot : null) : null;
    const defines = { ['S_' + P.style]: '', OCT: planetOctaves() };
    const uniforms = {
      uSun: sun, uEclipse: { value: new THREE.Vector4(0, 0, 0, 0) }, uTime: GLOBAL_TIME,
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
    if (P.style === 'EARTH') {
      const maps = getEarthMaps();
      uniforms.uEarthDayMap = maps.dayUniform;
      uniforms.uEarthNightMap = maps.nightUniform;
      uniforms.uHasEarthMaps = maps.hasUniform;
    }
    mat = new THREE.ShaderMaterial({ depthTest: true, depthWrite: true, defines, uniforms, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG });
  }
  if (shared) { PLANET_MAT_CACHE.set(key, mat); markShared(mat); }
  return mat;
}

// Swirling cloud shell (Earth): animated domain-warped fbm, lit by the sun.
function makeCloudMaterial(sun = PLANET_SUN) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    defines: { OCT: planetOctaves() - 1 },
    uniforms: { uSun: sun, uEclipse: { value: new THREE.Vector4(0, 0, 0, 0) }, uTime: GLOBAL_TIME },
    vertexShader: PLANET_VERT,
    fragmentShader: `
      uniform vec4 uSun; uniform vec4 uEclipse; uniform float uTime;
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
        float a = smoothstep(0.09, 0.46, c);
        float ndl = dot(N, L);
        float lit = smoothstep(-0.14, 0.26, ndl);
        float eShadow = 1.0;
        if (uEclipse.w > 0.01) {
          vec3 em = uEclipse.xyz - vWorldPos;
          float proj = dot(em, L);
          if (proj > 0.0) {
            float rShadow = uEclipse.w;
            float dPerp = length(em - L * proj);
            // Crisp tight totality umbra spot surrounded by a delicate soft penumbra ring
            float umbCore = smoothstep(rShadow * 0.14, rShadow * 0.28, dPerp);
            float penumbra = smoothstep(rShadow * 0.24, rShadow * 0.56, dPerp);
            eShadow = mix(0.05, mix(0.65, 1.0, penumbra), umbCore);
          }
        }
        // Deep earthshine shading on night-side clouds so real NASA Blue/Black Marble shines cleanly
        vec3 nightCloud = vec3(0.028, 0.044, 0.085) * (1.0 - lit * 0.8);
        vec3 col = nightCloud + vec3(0.97, 0.99, 1.0) * (1.02 * lit * max(ndl, 0.0) * eShadow);
        float ctm = ndl * 5.8;
        col += vec3(1.0, 0.64, 0.34) * exp(-ctm * ctm * 6.0) * 0.055 * eShadow;
        float edge = pow(max(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 0.0001), 3.0);
        float cloudAlpha = a * (mix(0.24, 0.80, lit) - edge * 0.42);
        gl_FragColor = vec4(col, clamp(cloudAlpha, 0.0, 1.0));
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
        float rim = pow(max(clamp(0.78 - dot(-N, V), 0.0, 1.0), 0.0001), 3.5);
        float ndl = dot(N, L);
        float sunLit = smoothstep(-0.3, 0.5, ndl);
        float tm = (ndl + 0.05) * 4.0;
        float term = exp(-tm * tm);
        float fwd = pow(max(dot(-V, L), 0.0001), 6.0);
        // Warm terminator tint only on warm/dusty worlds (Mars, Venus, gas giants); keep ice giants & blue limbs pure azure
        float warmAtmo = smoothstep(0.68, 0.94, uColor.r);
        vec3 termCol = mix(uColor * 1.08, vec3(1.0, 0.72, 0.42), warmAtmo * 0.42);
        vec3 col = mix(uColor, termCol, term * 0.55) * rim * uStrength * (0.09 + 0.91 * sunLit);
        col += uColor * fwd * rim * 0.52 * uStrength;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(GEO.sphereHi, mat);
  m.scale.setScalar(radius * 1.08);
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
        float shadow = (disc > 0.0 && -b - sqrt(disc) > 0.0) ? 0.24 : 1.0;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fwd = pow(max(dot(-V, L), 0.0001), 4.0);
        vec3 col = t.rgb * (0.36 + 0.92 * shadow) * fine + t.rgb * fwd * 0.4 * shadow;
        gl_FragColor = vec4(col, t.a * uOpacity * fine);
      }`
  });
}

// Solar corona: radial falloff + slowly rotating streamers (additive billboard).
function makeCoronaSprite(radius, color = 0xffc860, strength = 1, coreFrac = 0.37) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: GLOBAL_TIME, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uCore: { value: coreFrac } },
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
      uniform float uTime; uniform vec3 uColor; uniform float uStrength; uniform float uCore;
      varying vec2 vUv;
      float h1(float x){ return fract(sin(x) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      void main() {
        float r = length(vUv) * 2.0;
        float a = atan(vUv.y, vUv.x);
        // Radiate outward from the Sun's physical limb (uCore adapts cleanly to tightened corona scale)
        float core = uCore;
        float k = max(r - core, 0.0);
        float limbMask = smoothstep(max(core - 0.11, 0.0), core + 0.02, r);
        float streak = n1(a * 5.0 + uTime * 0.05) * 0.6 + n1(a * 13.0 - uTime * 0.08) * 0.4;
        float glow = (exp(-k * 9.5) * 0.72 + exp(-k * 3.2) * (0.16 + 0.38 * streak)) * limbMask;
        glow *= smoothstep(1.0, max(0.74, core + 0.06), r);
        vec3 col = mix(uColor, vec3(1.0, 0.88, 0.68), exp(-k * 12.0)) * glow * uStrength;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.scale.setScalar(radius);
  m.frustumCulled = false;
  return m;
}
