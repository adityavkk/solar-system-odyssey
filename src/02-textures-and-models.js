// ============================================================================
// 02-textures-and-models.js — Sleek Modern 3D Sci-Fi Shaders, High-Res Planet
// Textures, Deep-Space Nebula Skybox, Artemis Astronaut, Starship & Companions
// ============================================================================

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const easeOutBack = t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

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

  if (!unique) SCIFI_MAT_CACHE.set(key, mat);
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
  torusThin: new THREE.TorusGeometry(1, 0.06, 10, 36)
};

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

function resolveLook(look = DEFAULT_LOOK) {
  const get = cat => CATALOG[cat].items.find(x => x.id === (look[cat] ?? DEFAULT_LOOK[cat])) || CATALOG[cat].items[0];
  return { suit: get('suit'), visor: get('visor'), hull: get('hull'), wings: get('wings'), hat: get('hat'), thruster: get('thruster') };
}

// ============================================================================
// Sleek Modern 3D Artemis-Style Astronaut Model (Zero Cartoon Outlines!)
// ============================================================================
class AstronautModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);
    this.parts = {};
    this.build(look);
  }

  build(look) {
    this.bodyPivot.clear();
    const L = resolveLook(look);
    const suitM = sciFiMat(L.suit.color, { roughness: 0.46, metalness: 0.12, rimStrength: 0.28 });
    const trimM = sciFiMat(L.suit.trim ?? L.hull.accent ?? 0x4f9cff, { roughness: 0.3, metalness: 0.45 });
    const jointM = sciFiMat(0x252c44, { roughness: 0.55, metalness: 0.35 });
    const visorM = sciFiMat(L.visor.color, {
      roughness: 0.1, metalness: 0.85,
      emissive: L.visor.color, emissiveIntensity: 0.22,
      rimColor: 0xffffff, rimStrength: 0.55, unique: true
    });
    this.visorMat = visorM;
    this.isPrism = !!L.visor.prism;

    // Legs
    for (const [side, key] of [[-0.18, 'legL'], [0.18, 'legR']]) {
      const lg = new THREE.Group(); lg.position.set(side, 0.52, 0);
      addPart(lg, GEO.capsule, suitM, [0, -0.22, 0], { scale: [0.13, 0.19, 0.13] });
      addPart(lg, GEO.cyl, jointM, [0, -0.24, 0], { scale: [0.135, 0.08, 0.135] });
      addPart(lg, GEO.box, jointM, [0, -0.46, 0.05], { scale: [0.19, 0.14, 0.29] });
      this.bodyPivot.add(lg);
      this.parts[key] = lg;
    }

    // Torso & Chest Telemetry Display
    addPart(this.bodyPivot, GEO.capsule, suitM, [0, 0.94, 0], { scale: [0.32, 0.26, 0.26] });
    addPart(this.bodyPivot, GEO.box, jointM, [0, 0.96, 0.24], { scale: [0.28, 0.2, 0.08] });
    addPart(this.bodyPivot, GEO.box, new THREE.MeshBasicMaterial({ color: 0x55e2ff }), [0, 0.98, 0.285], { scale: [0.2, 0.06, 0.01] });
    addPart(this.bodyPivot, GEO.cyl, jointM, [0, 0.62, 0], { scale: [0.33, 0.1, 0.27] });

    // Sculpted PLSS Life-Support Jetpack
    const pack = new THREE.Group(); pack.position.set(0, 0.98, -0.29);
    addPart(pack, GEO.box, suitM, [0, 0, 0], { scale: [0.42, 0.5, 0.2] });
    addPart(pack, GEO.cyl, trimM, [-0.13, -0.24, -0.02], { scale: [0.065, 0.16, 0.065] });
    addPart(pack, GEO.cyl, trimM, [0.13, -0.24, -0.02], { scale: [0.065, 0.16, 0.065] });
    const flameM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0], transparent: true, opacity: 0.9 });
    this.parts.jetFlameL = addPart(pack, GEO.cone, flameM, [-0.13, -0.45, -0.02], { scale: [0.075, 0.28, 0.075], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameR = addPart(pack, GEO.cone, flameM, [0.13, -0.45, -0.02], { scale: [0.075, 0.28, 0.075], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameL.visible = false; this.parts.jetFlameR.visible = false;
    this.bodyPivot.add(pack);

    // Arms & Wrist Scanner
    for (const [side, key] of [[-0.4, 'armL'], [0.4, 'armR']]) {
      const ag = new THREE.Group(); ag.position.set(side, 1.14, 0);
      addPart(ag, GEO.capsule, suitM, [0, -0.2, 0], { scale: [0.1, 0.17, 0.1] });
      addPart(ag, GEO.sphere, jointM, [0, -0.39, 0], { scale: 0.1 });
      if (key === 'armR') {
        this.parts.scanner = addPart(ag, GEO.box, sciFiMat(0x55e2ff, { emissive: 0x55e2ff, emissiveIntensity: 0.5 }), [0, -0.34, 0.08], { scale: [0.09, 0.12, 0.08] });
      }
      this.bodyPivot.add(ag);
      this.parts[key] = ag;
    }

    // Sleek Helmet & Gold/Holo Reflective Visor
    this.parts.head = new THREE.Group(); this.parts.head.position.set(0, 1.54, 0);
    addPart(this.parts.head, GEO.sphere, suitM, [0, 0, 0], { scale: 0.38 });
    addPart(this.parts.head, GEO.torus, trimM, [0, -0.29, 0], { scale: 0.3, rot: [Math.PI / 2, 0, 0] });
    addPart(this.parts.head, GEO.sphere, visorM, [0, 0.02, 0.16], { scale: [0.3, 0.24, 0.25] });
    for (const s of [-1, 1]) addPart(this.parts.head, GEO.cyl, jointM, [s * 0.37, 0, 0], { scale: [0.08, 0.1, 0.08], rot: [0, 0, Math.PI / 2] });

    // Helmet Gear
    const hatId = L.hat.id;
    if (hatId === 'antenna') {
      addPart(this.parts.head, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.7 }), [0.22, 0.36, -0.04], { scale: [0.018, 0.34, 0.018], rot: [0, 0, -0.18] });
      addPart(this.parts.head, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x55f0ff }), [0.25, 0.54, -0.04], { scale: 0.045 });
    } else if (hatId === 'catears') {
      for (const s of [-1, 1]) addPart(this.parts.head, GEO.cone, trimM, [s * 0.22, 0.38, 0], { scale: [0.12, 0.24, 0.1], rot: [0, 0, -s * 0.28] });
    } else if (hatId === 'crown') {
      addPart(this.parts.head, GEO.torusThin, sciFiMat(0xffd24a, { metalness: 0.85, roughness: 0.18, emissive: 0xffb830, emissiveIntensity: 0.25 }), [0, 0.38, 0], { scale: 0.24, rot: [Math.PI / 2, 0, 0] });
    } else if (hatId === 'halo') {
      addPart(this.parts.head, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f0ff }), [0, 0.48, 0], { scale: 0.42, rot: [Math.PI / 2 - 0.18, 0, 0.12] });
    } else if (hatId === 'radar') {
      addPart(this.parts.head, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.6 }), [0, 0.4, 0], { scale: [0.03, 0.2, 0.03] });
      addPart(this.parts.head, GEO.sphere, sciFiMat(0x55d8ff, { metalness: 0.5 }), [0, 0.52, 0.04], { scale: [0.22, 0.06, 0.22], rot: [0.5, 0, 0] });
    }

    this.bodyPivot.add(this.parts.head);
    this.look = look;
  }

  update(t, mode = 'idle') {
    if (this.isPrism && this.visorMat) {
      const c = new THREE.Color().setHSL((t * 0.22) % 1, 0.82, 0.62);
      this.visorMat.uniforms.uColor.value.copy(c);
    }
    const jet = mode === 'jet' || mode === 'happy';
    if (this.parts.jetFlameL) {
      this.parts.jetFlameL.visible = jet;
      this.parts.jetFlameR.visible = jet;
      if (jet) {
        const s = 0.85 + Math.sin(t * 32) * 0.3;
        this.parts.jetFlameL.scale.set(0.075, 0.34 * s, 0.075);
        this.parts.jetFlameR.scale.set(0.075, 0.34 * s, 0.075);
      }
    }
    if (mode === 'walk') {
      const f = t * 9.5;
      this.parts.legL.rotation.x = Math.sin(f) * 0.62;
      this.parts.legR.rotation.x = -Math.sin(f) * 0.62;
      this.parts.armL.rotation.x = -Math.sin(f) * 0.5;
      this.parts.armR.rotation.x = Math.sin(f) * 0.5;
      this.parts.armL.rotation.z = -0.1; this.parts.armR.rotation.z = 0.1;
      this.bodyPivot.position.y = Math.abs(Math.sin(f)) * 0.14;
    } else if (mode === 'jet') {
      this.parts.legL.rotation.x = 0.25 + Math.sin(t * 4) * 0.08;
      this.parts.legR.rotation.x = -0.18 + Math.sin(t * 4) * 0.08;
      this.parts.armL.rotation.z = -0.45; this.parts.armR.rotation.z = 0.45;
      this.parts.armL.rotation.x = 0; this.parts.armR.rotation.x = 0;
      this.bodyPivot.position.y = Math.sin(t * 4) * 0.08;
    } else if (mode === 'happy') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.42;
      this.parts.armL.rotation.z = -2.3 + Math.sin(t * 14) * 0.25;
      this.parts.armR.rotation.z = 2.3 - Math.sin(t * 14) * 0.25;
    } else {
      this.bodyPivot.position.y = Math.sin(t * 2.2) * 0.04;
      this.parts.legL.rotation.x = 0; this.parts.legR.rotation.x = 0;
      this.parts.armL.rotation.x = 0; this.parts.armR.rotation.x = 0;
      this.parts.armL.rotation.z = -0.12; this.parts.armR.rotation.z = 0.12;
      this.parts.head.rotation.y = Math.sin(t * 0.9) * 0.14;
    }
  }
}

// ============================================================================
// Sleek Modern 3D Exploration Spaceship (Metallic-Ceramic Sci-Fi Hull!)
// ============================================================================
class SpaceshipModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.shipBody = new THREE.Group();
    this.root.add(this.shipBody);
    this.flames = [];
    this.legs = [];
    this.build(look);
  }

  build(look) {
    this.shipBody.clear();
    this.flames = [];
    this.legs = [];
    const L = resolveLook(look);
    const hullM = sciFiMat(L.hull.color, { roughness: 0.28, metalness: 0.35, rimStrength: 0.32 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.25, metalness: 0.5 });
    const darkM = sciFiMat(0x1f273d, { roughness: 0.42, metalness: 0.65 });
    const glowM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0] });
    const glassM = sciFiMat(0x55c8ff, { roughness: 0.08, metalness: 0.9, opacity: 0.52, transparent: true, rimColor: 0xffffff, rimStrength: 0.65 });
    const flameM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0], transparent: true, opacity: 0.88 });
    const flameCoreM = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Aerodynamic fuselage
    addPart(this.shipBody, GEO.capsule, hullM, [0, 0.56, 0], { scale: [0.64, 1.05, 0.5], rot: [Math.PI / 2, 0, 0] });
    addPart(this.shipBody, GEO.cone, accM, [0, 0.56, 1.65], { scale: [0.58, 1.25, 0.46], rot: [Math.PI / 2, 0, 0] });
    addPart(this.shipBody, GEO.box, darkM, [0, 0.86, 0.5], { scale: [0.2, 0.1, 1.1] });
    // Glowing side ion intake strips
    for (const s of [-1, 1]) {
      addPart(this.shipBody, GEO.box, glowM, [s * 0.64, 0.56, 0.2], { scale: [0.04, 0.08, 1.1] });
    }

    // Sleek Cockpit Canopy + Mini Pilot
    const cockpit = new THREE.Group(); cockpit.position.set(0, 0.96, 0.35);
    addPart(cockpit, GEO.sphere, darkM, [0, -0.05, 0], { scale: [0.46, 0.14, 0.62] });
    this.pilotGroup = new THREE.Group();
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.suit.color), [0, 0.2, 0], { scale: 0.2 });
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.visor.color, { roughness: 0.1, metalness: 0.85 }), [0, 0.21, 0.09], { scale: [0.16, 0.12, 0.13] });
    cockpit.add(this.pilotGroup);
    addPart(cockpit, GEO.sphere, glassM, [0, 0.1, 0], { scale: [0.44, 0.34, 0.64] });
    this.shipBody.add(cockpit);

    // Customizable Wings
    const wId = L.wings.id;
    if (wId === 'delta') {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.15, 0.46, -0.35], { scale: [1.45, 0.08, 1.0], rot: [0, s * 0.42, -s * 0.08] });
        addPart(this.shipBody, GEO.cyl, darkM, [s * 1.78, 0.48, -0.58], { scale: [0.09, 0.95, 0.09], rot: [Math.PI / 2, 0, 0] });
      }
      addPart(this.shipBody, GEO.box, accM, [0, 1.12, -0.9], { scale: [0.08, 0.72, 0.62], rot: [-0.32, 0, 0] });
    } else if (wId === 'dart') {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.32, 0.48, -0.45], { scale: [1.9, 0.07, 0.56], rot: [0, s * 0.64, -s * 0.06] });
        addPart(this.shipBody, GEO.cone, hullM, [s * 2.0, 0.46, -0.08], { scale: [0.13, 0.9, 0.13], rot: [Math.PI / 2, 0, 0] });
      }
    } else if (wId === 'solar') {
      const panelM = sciFiMat(0x1f52b8, { roughness: 0.2, metalness: 0.75 });
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.cyl, darkM, [s * 0.9, 0.55, -0.25], { scale: [0.05, 0.9, 0.05], rot: [0, 0, Math.PI / 2] });
        addPart(this.shipBody, GEO.box, panelM, [s * 1.72, 0.55, -0.25], { scale: [1.45, 0.05, 0.92] });
      }
    } else if (wId === 'ring') {
      addPart(this.shipBody, GEO.torusThin, accM, [0, 0.56, -0.45], { scale: [1.55, 1.55, 1.1] });
      for (const s of [-1, 1]) addPart(this.shipBody, GEO.box, hullM, [s * 0.95, 0.56, -0.45], { scale: [0.9, 0.08, 0.28] });
    } else {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.2, 0.7, -0.32], { scale: [1.55, 0.07, 0.74], rot: [0, s * 0.28, s * 0.2] });
        addPart(this.shipBody, GEO.box, hullM, [s * 1.2, 0.34, -0.32], { scale: [1.55, 0.07, 0.74], rot: [0, s * 0.28, -s * 0.2] });
      }
    }

    // Twin Engine Nacelles & Plasma Plumes
    for (const s of [-0.36, 0.36]) {
      addPart(this.shipBody, GEO.cyl, darkM, [s, 0.48, -1.32], { scale: [0.2, 0.46, 0.2], rot: [Math.PI / 2, 0, 0] });
      const fg = new THREE.Group(); fg.position.set(s, 0.48, -1.58);
      addPart(fg, GEO.cone, flameM, [0, 0, -0.46], { scale: [0.18, 1.05, 0.18], rot: [-Math.PI / 2, 0, 0] });
      addPart(fg, GEO.cone, flameCoreM, [0, 0, -0.26], { scale: [0.09, 0.56, 0.09], rot: [-Math.PI / 2, 0, 0] });
      this.shipBody.add(fg);
      this.flames.push(fg);
    }

    // Retractable Landing Struts
    for (const [lx, lz] of [[-0.55, 0.45], [0.55, 0.45], [0, -0.75]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.18, lz);
      addPart(leg, GEO.cyl, darkM, [0, -0.22, 0], { scale: [0.045, 0.44, 0.045] });
      addPart(leg, GEO.cyl, accM, [0, -0.44, 0], { scale: [0.16, 0.04, 0.16] });
      this.shipBody.add(leg);
      this.legs.push(leg);
    }
    this.look = look;
  }

  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.48, -1.65).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, bank = 0, pitch = 0, landed = false, boost = false } = {}) {
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, 0.18);
      leg.visible = leg.scale.y > 0.05;
    }
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, 0.14);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch, 0.14);
    this.shipBody.position.y = landed ? 0.28 : Math.sin(t * 2.8) * 0.1;
    const flameLen = landed ? 0.001 : (0.35 + thrust * 1.15 + (boost ? 1.25 : 0)) * (0.88 + Math.sin(t * 36) * 0.14);
    for (const f of this.flames) {
      f.visible = !landed;
      f.scale.set(boost ? 1.35 : 1, boost ? 1.35 : 1, flameLen);
    }
  }
}

// ============================================================================
// Sleek Sci-Fi Companion / Field Science Droid Builder (Replaces blocky cartoon toys)
// ============================================================================
function buildCosmicFriend(entry) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const col = entry.color || 0x55d8ff;
  const mainM = sciFiMat(col, { roughness: 0.28, metalness: 0.45 });
  const ceramicM = sciFiMat(0xeef4fc, { roughness: 0.35, metalness: 0.15 });
  const darkM = sciFiMat(0x1b2238, { roughness: 0.25, metalness: 0.7 });
  const glowM = new THREE.MeshBasicMaterial({ color: col });

  // Sleek hovering field-science companion droid with expressive glowing optics & orbital halo!
  addPart(body, GEO.sphere, ceramicM, [0, 0.86, 0], { scale: [0.46, 0.42, 0.44] });
  addPart(body, GEO.sphere, mainM, [0, 0.94, -0.02], { scale: [0.47, 0.24, 0.45] });
  addPart(body, GEO.box, darkM, [0, 0.86, 0.34], { scale: [0.46, 0.22, 0.14] });
  addCuteEye(body, [-0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  addCuteEye(body, [0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  // Subtle gyroscopic telemetry ring
  const ring = addPart(body, GEO.torusThin, glowM, [0, 0.86, 0], { scale: 0.68, rot: [1.1, 0.2, 0.3] });
  // Lower hover thruster pod
  addPart(body, GEO.cone, darkM, [0, 0.36, 0], { scale: [0.22, 0.3, 0.22], rot: [Math.PI, 0, 0] });
  addPart(body, GEO.sphere, glowM, [0, 0.2, 0], { scale: 0.09 });
  // Antenna spire
  addPart(body, GEO.cyl, darkM, [0.24, 1.32, -0.05], { scale: [0.02, 0.34, 0.02] });
  addPart(body, GEO.sphere, glowM, [0.24, 1.5, -0.05], { scale: 0.055 });

  root.userData = {
    height: 1.6,
    update(t, mood = 'idle') {
      const happy = mood === 'happy';
      body.position.y = happy ? Math.abs(Math.sin(t * 7)) * 0.36 : Math.sin(t * 2.2) * 0.1;
      ring.rotation.z = t * (happy ? 3.5 : 1.2);
      ring.rotation.x = 1.1 + Math.sin(t * 1.5) * 0.2;
    }
  };
  return root;
}

// Sleek Minimal Sci-Fi World Label Sprite (no cartoon thick borders or emoji clutter!)
function makeBadgeSprite(text, bg = 'rgba(10,16,38,0.72)', accent = '#55d8ff') {
  const tex = makeCanvasTex(320, 64, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(8, 10, w - 16, h - 20, 22); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eef5ff';
    ctx.font = '600 24px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(4.8, 0.96, 1);
  return sp;
}

// ============================================================================
// Sleek 3D Orbital Research Beacon / Space Base (Zero chunky cartoon blocks!)
// ============================================================================
class SpaceBaseEncounter {
  constructor(entry) {
    this.entry = entry;
    this.state = 'waiting';
    this.freed = false;
    this.t = Math.random() * 10;
    this.root = new THREE.Group();

    const col = entry.color || 0x55d8ff;
    const metalM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.68 });
    const whiteM = sciFiMat(0xdce6f5, { roughness: 0.32, metalness: 0.25 });
    const glassM = sciFiMat(0x70d8ff, { roughness: 0.1, metalness: 0.8, opacity: 0.32, transparent: true });
    const glowM = new THREE.MeshBasicMaterial({ color: col });

    // Sleek octagonal orbital docking platform
    addPart(this.root, GEO.cyl, metalM, [0, -0.2, 0], { scale: [3.6, 0.36, 3.6] });
    addPart(this.root, GEO.cyl, whiteM, [0, 0.02, 0], { scale: [3.15, 0.08, 3.15] });
    this.padRing = addPart(this.root, GEO.torusThin, glowM, [0, 0.12, 1.35], { scale: 1.4, rot: [Math.PI / 2, 0, 0] });

    // Illuminated Geodesic Research Dome
    addPart(this.root, GEO.sphere, glassM, [-1.35, 0.15, -1.2], { scale: [1.15, 0.9, 1.15] });
    addPart(this.root, GEO.cyl, metalM, [-1.35, 0.08, -1.2], { scale: [1.2, 0.16, 1.2] });
    addPart(this.root, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [-1.35, 0.35, -1.2], { scale: 0.38 });

    // Comms Array & Solar Wings
    addPart(this.root, GEO.cyl, whiteM, [1.55, 0.72, -1.2], { scale: [0.1, 1.45, 0.1] });
    this.dish = addPart(this.root, GEO.sphere, metalM, [1.55, 1.54, -1.2], { scale: [0.48, 0.12, 0.48], rot: [0.55, 0, 0] });
    const panelM = sciFiMat(0x1f4db5, { roughness: 0.22, metalness: 0.75 });
    for (const s of [-1, 1]) addPart(this.root, GEO.box, panelM, [s * 4.2, 0.05, -0.75], { scale: [1.8, 0.05, 0.95] });

    // Companion Droid
    this.friend = buildCosmicFriend(entry);
    this.friend.position.set(0, 0.15, -0.5);
    this.root.add(this.friend);

    // Subtle vertical holographic landing beacon
    this.beamMat = new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1.6, 22, 12, 1, true), this.beamMat);
    this.beam.position.set(0, 11, 0);
    this.root.add(this.beam);

    this.label = makeBadgeSprite(entry.baseName, 'rgba(10,16,38,0.8)', '#' + col.toString(16).padStart(6, '0'));
    this.label.position.set(0, 3.8, 0);
    this.root.add(this.label);

    this.bubble = { visible: false }; // compat stub
  }

  reveal() {
    this.state = 'freed';
    this.freed = true;
  }

  getFriendWorldPos(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return this.friend.getWorldPosition(out).add(new THREE.Vector3(0, 0.9, 0));
  }

  update(dt, t) {
    this.t += dt;
    this.dish.rotation.y = t * 0.9;
    this.padRing.scale.setScalar(1.38 + Math.sin(t * 2.8) * 0.06);
    this.beamMat.opacity = this.freed ? 0.06 : 0.18 + Math.sin(t * 2.2) * 0.06;
    this.friend.userData.update(t, this.freed ? 'happy' : 'idle');
  }
}
