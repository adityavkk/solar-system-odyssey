// ============================================================================
// 02-textures-and-models.js — Sleek Modern 3D Sci-Fi Shaders, High-Res Planet
// Textures, Deep-Space Nebula Skybox, Artemis Astronaut, Starship & Companions
// ============================================================================

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

function makeRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Global shared light direction uniform (updated smoothly between Space & Surface worlds!)
const GLOBAL_LIGHT_DIR = { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() };
const GLOBAL_SKY_COL = { value: new THREE.Color(0x9ecbff) };
const GLOBAL_GROUND_COL = { value: new THREE.Color(0x1f2440) };
const GLOBAL_TIME = { value: 0 };

// ============================================================================
// Custom GLSL Sleek PBR-Inspired Sci-Fi Material (Smooth Lighting + Specular + Rim!)
// Replaces flat 3-step cartoon cel shading & chunky black outlines!
// ============================================================================
const SCIFI_MAT_CACHE = new Map();

function sciFiMat(color, opts = {}) {
  const {
    roughness = 0.42,
    metalness = 0.15,
    emissive = 0x000000,
    emissiveIntensity = 0,
    rimColor = 0x7acbff,
    rimStrength = 0.22,
    opacity = 1,
    transparent = false,
    side = THREE.FrontSide,
    unique = false
  } = opts;

  const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${rimStrength}_${opacity}_${side}`;
  if (!unique && SCIFI_MAT_CACHE.has(key)) return SCIFI_MAT_CACHE.get(key);

  const mat = new THREE.ShaderMaterial({
    transparent: transparent || opacity < 1,
    side,
    depthWrite: !(transparent && opacity < 0.75),
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uEmissive: { value: new THREE.Color(emissive).multiplyScalar(emissiveIntensity) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimStrength: { value: rimStrength },
      uRoughness: { value: roughness },
      uMetalness: { value: metalness },
      uOpacity: { value: opacity },
      uLightDir: GLOBAL_LIGHT_DIR,
      uSkyCol: GLOBAL_SKY_COL,
      uGroundCol: GLOBAL_GROUND_COL
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uEmissive;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uRoughness;
      uniform float uMetalness;
      uniform float uOpacity;
      uniform vec3 uLightDir;
      uniform vec3 uSkyCol;
      uniform vec3 uGroundCol;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);
        float ndl = max(dot(N, L), 0.0);
        float wrap = max((dot(N, L) + 0.35) / 1.35, 0.0);
        vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * 0.55;
        vec3 H = normalize(L + V);
        float shininess = mix(96.0, 10.0, uRoughness);
        float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.28, 0.95, 1.0 - uRoughness);
        vec3 specCol = mix(vec3(1.0, 0.98, 0.95), uColor, uMetalness);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = uColor * (hemi + wrap * 0.92) + specCol * spec * (0.4 + 0.6 * ndl) + uRimColor * fresnel * uRimStrength + uEmissive;
        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });

  if (!unique) { SCIFI_MAT_CACHE.set(key, mat); markShared(mat); }
  return mat;
}

// Keep toonMat alias mapped to sleek sciFiMat so any existing callers automatically get upgraded graphics!
function toonMat(color, opts = {}) {
  const p = opts.params || {};
  return sciFiMat(color, {
    roughness: p.roughness ?? 0.45,
    metalness: p.metalness ?? 0.14,
    opacity: p.opacity ?? 1,
    transparent: !!p.transparent,
    unique: !!opts.unique
  });
}

// No-op outline stub (removes chunky cartoon black outlines!)
function addOutline(mesh) { return mesh; }

// ============================================================================
// Custom GLSL True Sun-Lit Planetary Shader (Day/Night Terminator + Fresnel Atmosphere!)
// ============================================================================
function planetLitMat(tex, atmoColor = 0x55aaff, { atmoStrength = 0.55, specStrength = 0.18, isSun = false, nightTex = null } = {}) {
  if (isSun) {
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uTime;
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec2 uvAnim = vec2(vUv.x + uTime * 0.008, vUv.y + sin(vUv.x * 12.0 + uTime * 0.5) * 0.005);
          vec3 texCol = texture2D(uMap, uvAnim).rgb;
          float fres = pow(1.0 - max(dot(N, V), 0.0), 2.1);
          // Push luminance >1.0 so selective bloom wraps the Sun in a genuine radiant corona!
          vec3 col = texCol * 1.45 + vec3(1.2, 0.78, 0.25) * fres * 1.2;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uNightMap: { value: nightTex || tex },
      uHasNight: { value: nightTex ? 1.0 : 0.0 },
      uAtmoColor: { value: new THREE.Color(atmoColor) },
      uAtmoStrength: { value: atmoStrength },
      uSpecStrength: { value: specStrength }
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
      uniform sampler2D uNightMap;
      uniform float uHasNight;
      uniform vec3 uAtmoColor;
      uniform float uAtmoStrength;
      uniform float uSpecStrength;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(-vWorldPos + vec3(0.0, 6.0, 0.0));
        float ndl = dot(N, L);
        float diff = smoothstep(-0.18, 0.82, ndl);
        float nightAmbient = 0.14;
        vec3 texCol = texture2D(uMap, vUv).rgb;
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 34.0) * uSpecStrength * max(ndl, 0.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float daySide = smoothstep(-0.25, 0.4, ndl);
        // Beer-Lambert warm sunset terminator band!
        float term = exp(-pow((ndl + 0.03) * 6.5, 2.0)) * 0.24 * uAtmoStrength;
        vec3 sunsetTint = vec3(1.0, 0.48, 0.22) * term;
        vec3 nightLights = uHasNight * texture2D(uNightMap, vUv).rgb * smoothstep(0.08, -0.28, ndl) * 1.15;
        vec3 col = texCol * (nightAmbient + diff * 1.05) + vec3(spec) + uAtmoColor * (fresnel * uAtmoStrength * (0.28 + 0.72 * daySide)) + sunsetTint + nightLights;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// Volumetric Rayleigh-style Outer Atmosphere Scattering Halo Shell!
function createAtmosphereShell(radius, color, strength = 0.75) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: `
      varying vec3 vNormalW; varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uStrength;
      varying vec3 vNormalW; varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(-vWorldPos + vec3(0.0, 6.0, 0.0));
        float rim = pow(clamp(0.78 - dot(-N, V), 0.0, 1.0), 3.2);
        float sunLit = smoothstep(-0.35, 0.55, dot(N, L));
        float term = exp(-pow((dot(N, L) + 0.05) * 4.5, 2.0)) * 0.45;
        vec3 col = mix(uColor, vec3(1.0, 0.52, 0.22), term * 0.65) * rim * uStrength * (0.18 + 0.82 * sunLit);
        gl_FragColor = vec4(col, rim * uStrength);
      }
    `
  });
  const m = new THREE.Mesh(GEO.sphereHi, mat);
  m.scale.setScalar(radius * 1.13);
  return m;
}

// Earth Night-Side Golden City Lights + Independent 3D Cloud Layer Textures!
function getEarthNightTexture() {
  const rng = makeRng(7711);
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const hubs = [
      [105, 82], [118, 92], [134, 148], [262, 74], [278, 86], [286, 134],
      [345, 86], [372, 92], [402, 102], [418, 168], [390, 122]
    ];
    for (const [cx, cy] of hubs) {
      for (let i = 0; i < 34; i++) {
        const x = cx + (rng() - 0.5) * 34;
        const y = cy + (rng() - 0.5) * 20;
        const r = 0.7 + rng() * 1.7;
        ctx.fillStyle = rng() < 0.7 ? 'rgba(255,208,110,0.9)' : 'rgba(255,244,200,0.85)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
}

function getEarthCloudsTexture() {
  const rng = makeRng(4419);
  return makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) {
      const cx = rng() * w, cy = 22 + rng() * (h - 44);
      const rx = 14 + rng() * 42, ry = 4 + rng() * 11;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
      g.addColorStop(0, 'rgba(255,255,255,0.62)');
      g.addColorStop(0.6, 'rgba(240,248,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 0.45, 0, Math.PI * 2); ctx.fill();
    }
  });
}

// ============================================================================
// Deep-Space Procedural Nebula Sky Dome Shader (Replaces flat dark background!)
// ============================================================================
function createNebulaSkyDome(radius = 880) {
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: GLOBAL_TIME },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
              mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
              mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        // Tilted Milky Way galactic band
        float galCoord = d.y * 0.82 + d.z * 0.57;
        float mw = exp(-galCoord * galCoord * 9.5);
        float n1 = fbm(d * 3.4 + vec3(1.2, 0.4, 2.1));
        float n2 = fbm(d * 6.5 + vec3(4.1, 1.7, 0.8));
        vec3 base = vec3(0.014, 0.020, 0.055);
        vec3 dustBlue = vec3(0.05, 0.14, 0.28) * mw * smoothstep(0.32, 0.78, n1);
        vec3 dustViolet = vec3(0.16, 0.06, 0.24) * mw * smoothstep(0.45, 0.85, n2) * 0.85;
        vec3 dustGold = vec3(0.22, 0.15, 0.08) * mw * smoothstep(0.56, 0.88, n1 * n2 * 1.8) * 0.7;
        gl_FragColor = vec4(base + dustBlue + dustViolet + dustGold, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

// Shared primitive geometries
const GEO = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  sphereHi: new THREE.SphereGeometry(1, 40, 28),
  sphereLo: new THREE.SphereGeometry(1, 12, 10),
  cone: new THREE.ConeGeometry(1, 1, 16),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  capsule: new THREE.CapsuleGeometry(1, 1, 8, 16),
  octa: new THREE.OctahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.18, 10, 28),
  torusThin: new THREE.TorusGeometry(1, 0.06, 10, 36),
  disc: new THREE.CircleGeometry(1, 28)
};
markShared(...Object.values(GEO));

function addPart(parent, geo, mat, pos = [0, 0, 0], opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (opts.scale !== undefined) {
    if (Array.isArray(opts.scale)) m.scale.set(...opts.scale);
    else m.scale.setScalar(opts.scale);
  }
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.name) m.name = opts.name;
  parent.add(m);
  return m;
}

function addCuteEye(parent, pos, size = 0.095, irisColor = 0x38e8ff) {
  const g = new THREE.Group();
  g.position.set(...pos);
  addPart(g, GEO.sphere, sciFiMat(0x0b1024, { roughness: 0.15, metalness: 0.4 }), [0, 0, 0], { scale: size });
  addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: irisColor }), [0, 0, size * 0.58], { scale: size * 0.52 });
  addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffffff }), [size * 0.2, size * 0.22, size * 0.95], { scale: size * 0.2 });
  parent.add(g);
  return g;
}

function makeCanvasTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// High-Resolution Procedural Planetary Textures (768x384 detailed maps!)
// ============================================================================
const PLANET_TEX_CACHE = new Map();

function getPlanetTexture(id) {
  if (PLANET_TEX_CACHE.has(id)) return PLANET_TEX_CACHE.get(id);
  const rng = makeRng(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const tex = makeCanvasTex(768, 384, (ctx, w, h) => {
    if (id === 'sun') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ff7700'); grad.addColorStop(0.5, '#ffd042'); grad.addColorStop(1, '#ff6a00');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        ctx.fillStyle = rng() < 0.55 ? 'rgba(255,250,195,0.28)' : 'rgba(255,85,0,0.24)';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 4 + rng() * 22, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = 'rgba(145,35,0,0.58)';
        ctx.beginPath(); ctx.arc(rng() * w, h * 0.22 + rng() * h * 0.56, 5 + rng() * 9, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'mercury' || id === 'moon' || id === 'ceres' || id === 'charon' || id === 'ganymede' || id === 'titania') {
      const base = id === 'mercury' ? '#8f8b85' : id === 'moon' ? '#c2c7d1' : id === 'ceres' ? '#70747d' : id === 'ganymede' ? '#92887e' : '#aeb5bf';
      const dark = id === 'moon' ? '#6d7485' : '#4a4d54';
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 34; i++) {
        ctx.fillStyle = dark; ctx.globalAlpha = 0.36;
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 24 + rng() * 68, 16 + rng() * 40, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 180; i++) {
        const cx = rng() * w, cy = rng() * h, r = 3 + rng() * 20;
        ctx.fillStyle = 'rgba(26,28,36,0.34)';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.96, 0, Math.PI * 2); ctx.stroke();
      }
      if (id === 'ceres') {
        // Occator Crater bright white salt spots (Cerealia Facula!)
        ctx.fillStyle = 'rgba(50,54,64,0.65)';
        ctx.beginPath(); ctx.arc(w * 0.52, h * 0.44, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2feff';
        ctx.beginPath(); ctx.arc(w * 0.52, h * 0.44, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w * 0.55, h * 0.46, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'venus' || id === 'titan') {
      const c1 = id === 'venus' ? '#e6c072' : '#db9132';
      const c2 = id === 'venus' ? '#c98e3c' : '#b86818';
      ctx.fillStyle = c1; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 6) {
        ctx.fillStyle = (Math.floor(y / 14) % 2 === 0) ? c2 : '#fae09e';
        ctx.globalAlpha = 0.26 + rng() * 0.2;
        ctx.beginPath(); ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 36) ctx.lineTo(x, y + Math.sin(x * 0.02 + y * 0.06) * 9);
        ctx.lineTo(w, y + 14); ctx.lineTo(0, y + 14); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (id === 'earth') {
      const og = ctx.createLinearGradient(0, 0, 0, h);
      og.addColorStop(0, '#104999'); og.addColorStop(0.5, '#1968cc'); og.addColorStop(1, '#104999');
      ctx.fillStyle = og; ctx.fillRect(0, 0, w, h);
      const lands = [
        [140, 140, 62, 48], [188, 232, 42, 62],
        [395, 128, 72, 42], [412, 218, 54, 62],
        [540, 132, 104, 54], [608, 255, 48, 34]
      ];
      for (const [lx, ly, rx, ry] of lands) {
        ctx.fillStyle = '#2d9e58';
        ctx.beginPath(); ctx.ellipse(lx, ly, rx, ry, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c4a862';
        ctx.beginPath(); ctx.ellipse(lx + rx * 0.14, ly + ry * 0.1, rx * 0.42, ry * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#edf6ff';
      ctx.fillRect(0, 0, w, 24); ctx.fillRect(0, h - 24, w, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      for (let i = 0; i < 65; i++) {
        ctx.beginPath(); ctx.ellipse(rng() * w, 30 + rng() * (h - 60), 22 + rng() * 52, 5 + rng() * 12, (rng() - 0.5) * 0.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'mars') {
      ctx.fillStyle = '#c4512a'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(112,35,14,0.44)' : 'rgba(225,116,66,0.36)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 28 + rng() * 76, 16 + rng() * 42, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#5c1a0a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w * 0.36, h * 0.54); ctx.quadraticCurveTo(w * 0.5, h * 0.59, w * 0.64, h * 0.52); ctx.stroke();
      ctx.fillStyle = '#e67d4c'; ctx.beginPath(); ctx.arc(w * 0.25, h * 0.38, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#73250e'; ctx.beginPath(); ctx.arc(w * 0.25, h * 0.38, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2f6fc'; ctx.fillRect(0, 0, w, 18); ctx.fillRect(0, h - 16, w, 16);
    } else if (id === 'jupiter') {
      const bands = ['#cfb086', '#b35c36', '#ebd6b7', '#bd7042', '#e3cca8', '#a64d2b', '#dbb98c', '#bd6f42', '#cfb086'];
      const bh = h / bands.length;
      bands.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(0, i * bh - 2, w, bh + 4); });
      for (let i = 0; i < 95; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255,244,225,0.28)' : 'rgba(135,55,24,0.26)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 26 + rng() * 48, 3 + rng() * 8, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c43e21';
      ctx.beginPath(); ctx.ellipse(w * 0.62, h * 0.65, 48, 26, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff996b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(w * 0.62, h * 0.65, 32, 16, -0.08, 0, Math.PI * 2); ctx.stroke();
    } else if (id === 'saturn') {
      const bands = ['#ccb57e', '#e3d09b', '#bda066', '#ede0b5', '#d1b57d', '#b3945b', '#e0cb94', '#c4a872'];
      const bh = h / bands.length;
      bands.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(0, i * bh - 1, w, bh + 2); });
    } else if (id === 'uranus') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#96ebf5'); grad.addColorStop(0.5, '#62ccd9'); grad.addColorStop(1, '#4ab5c7');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, i * 62 + 16, w, 16);
    } else if (id === 'neptune') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#224ad6'); grad.addColorStop(0.5, '#3064f0'); grad.addColorStop(1, '#1833a3');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(195,230,255,0.42)';
      for (let i = 0; i < 28; i++) {
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 36 + rng() * 54, 3 + rng() * 4, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#10216e';
      ctx.beginPath(); ctx.ellipse(w * 0.45, h * 0.62, 38, 22, 0, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'pluto') {
      ctx.fillStyle = '#c4a795'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#6b3e32';
      ctx.beginPath(); ctx.ellipse(w * 0.3, h * 0.58, 140, 54, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5ece6';
      const hx = w * 0.64, hy = h * 0.48;
      ctx.beginPath(); ctx.moveTo(hx, hy + 46);
      ctx.bezierCurveTo(hx - 72, hy + 4, hx - 58, hy - 50, hx, hy - 18);
      ctx.bezierCurveTo(hx + 58, hy - 50, hx + 72, hy + 4, hx, hy + 46); ctx.fill();
    } else if (id === 'io') {
      ctx.fillStyle = '#ebd452'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = rng() < 0.5 ? '#d9721e' : rng() < 0.7 ? '#331d0f' : '#f5f0c1';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 5 + rng() * 18, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'europa' || id === 'enceladus') {
      ctx.fillStyle = '#e0f2fc'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = id === 'europa' ? 'rgba(166,94,64,0.68)' : 'rgba(85,178,240,0.72)';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 48; i++) {
        ctx.beginPath();
        const x1 = rng() * w, y1 = rng() * h;
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(x1 + (rng() - 0.5) * 190, y1 + (rng() - 0.5) * 120, x1 + (rng() - 0.5) * 260, y1 + (rng() - 0.5) * 140);
        ctx.stroke();
      }
    } else if (id === 'haumea') {
      ctx.fillStyle = '#e2effa'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 55; i++) {
        ctx.fillStyle = 'rgba(180,214,238,0.34)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 24 + rng() * 48, 10 + rng() * 20, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#a84234';
      ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.48, 62, 38, 0.15, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'makemake') {
      ctx.fillStyle = '#ba6947'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(122,54,30,0.4)' : 'rgba(235,176,136,0.34)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 24 + rng() * 62, 14 + rng() * 32, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'eris') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.5, '#e6f0fc'); grad.addColorStop(1, '#ceddf2');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const cx = rng() * w, cy = rng() * h, r = 4 + rng() * 18;
        ctx.fillStyle = 'rgba(145,168,200,0.28)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx - 1.5, cy - 1.5, r, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#bdaec0'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = 'rgba(100,82,110,0.3)';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 6 + rng() * 18, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  PLANET_TEX_CACHE.set(id, tex);
  markShared(tex);
  return tex;
}

function makeRingTexture(faint = false) {
  return makeCanvasTex(512, 32, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      let alpha = 0;
      let col = faint ? '160,235,245' : '235,214,172';
      if (faint) {
        alpha = (t > 0.15 && t < 0.25) || (t > 0.55 && t < 0.72) || (t > 0.85 && t < 0.92) ? 0.42 : 0.05;
      } else {
        if (t < 0.14) { alpha = 0.2; col = '190,170,140'; }
        else if (t < 0.54) { alpha = 0.84 + Math.sin(t * 95) * 0.12; col = '242,224,184'; }
        else if (t < 0.62) { alpha = 0.05; col = '70,60,55'; } // Cassini Division!
        else if (t < 0.86) { alpha = 0.68 + Math.sin(t * 110) * 0.1; col = '222,200,160'; }
        else if (t < 0.89) { alpha = 0.07; }
        else if (t < 0.96) { alpha = 0.5; col = '230,215,180'; }
      }
      ctx.fillStyle = `rgba(${col},${alpha.toFixed(2)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
}

// ============================================================================
// Particle FX System
// ============================================================================
const TEX_STAR = makeCanvasTex(64, 64, ctx => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});
const TEX_DOT = TEX_STAR;
const TEX_CORONA = makeCanvasTex(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,248,200,0.95)');
  g.addColorStop(0.32, 'rgba(255,175,55,0.52)');
  g.addColorStop(0.68, 'rgba(255,105,25,0.14)');
  g.addColorStop(1, 'rgba(255,80,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});

// Soft contact-shadow blob (grounds the astronaut & ship on every surface).
const TEX_SHADOW = makeCanvasTex(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
markShared(TEX_STAR, TEX_CORONA, TEX_SHADOW);

const FX_SHAPES = { star: TEX_STAR, dot: TEX_DOT };
const RAINBOW_COSMIC = [0x55d8ff, 0xffd24a, 0x9b87ff, 0x52de97, 0xff8866];

class ParticleSystem {
  constructor(scene, count = 480) {
    this.pool = [];
    this.live = [];
    this.bolts = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: TEX_STAR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 12;
      scene.add(sp);
      this.pool.push(sp);
    }
  }

  spawn(pos, opts = {}) {
    const sp = this.pool.pop();
    if (!sp) return null;
    sp.visible = true;
    sp.position.copy(pos);
    sp.material.map = FX_SHAPES[opts.shape || 'dot'] || TEX_DOT;
    sp.material.blending = opts.normal ? THREE.NormalBlending : THREE.AdditiveBlending;
    sp.material.color.set(opts.color ?? 0xffffff);
    sp.material.opacity = opts.opacity ?? 0.9;
    const sz = opts.size ?? 0.35;
    sp.scale.setScalar(sz);
    sp.userData = {
      vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(),
      life: opts.life ?? 0.75, max: opts.life ?? 0.75, size: sz, drag: opts.drag ?? 1.6
    };
    this.live.push(sp);
    return sp;
  }

  burst(pos, opts = {}) {
    const n = opts.count ?? 24;
    const cols = opts.colors ?? RAINBOW_COSMIC;
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize();
      this.spawn(pos, {
        ...opts, color: cols[i % cols.length],
        vel: dir.multiplyScalar((opts.speed ?? 5) * (0.45 + Math.random() * 0.75)),
        size: (opts.size ?? 0.42) * (0.6 + Math.random() * 0.8),
        life: (opts.life ?? 0.85) * (0.65 + Math.random() * 0.55)
      });
    }
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const sp = this.live[i], d = sp.userData;
      d.life -= dt;
      if (d.life <= 0) {
        sp.visible = false;
        this.live.splice(i, 1);
        this.pool.push(sp);
        continue;
      }
      d.vel.multiplyScalar(Math.exp(-d.drag * dt));
      sp.position.addScaledVector(d.vel, dt);
      const r = d.life / d.max;
      sp.material.opacity = Math.min(1, r * 1.8);
      sp.scale.setScalar(d.size * (0.3 + 0.7 * r));
    }
  }
}

