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
const GLOBAL_SKY_COL = { value: new THREE.Color(0xb8dcff) };
const GLOBAL_GROUND_COL = { value: new THREE.Color(0x3a4668) };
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
    unique = false,
    env = 0
  } = opts;

  const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${rimStrength}_${opacity}_${side}_${env}_${rimColor}`;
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
      uEnv: { value: env },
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
      uniform float uEnv;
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
        float wrap = max((dot(N, L) + 0.48) / 1.48, 0.0);
        vec3 gndBounce = max(uGroundCol, vec3(0.18, 0.21, 0.28));
        vec3 skyFill = max(uSkyCol, vec3(0.45, 0.56, 0.72));
        vec3 hemi = mix(gndBounce, skyFill, N.y * 0.5 + 0.5) * 0.68 + vec3(0.08, 0.09, 0.11);
        float backFill = max(dot(N, -L), 0.0) * 0.14;
        vec3 H = normalize(L + V);
        float shininess = mix(96.0, 10.0, uRoughness);
        float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.28, 0.95, 1.0 - uRoughness);
        vec3 specCol = mix(vec3(1.0, 0.98, 0.95), uColor, uMetalness);
        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
        vec3 col = uColor * (hemi + wrap * 1.02 + backFill) + specCol * spec * (0.45 + 0.55 * ndl) + uRimColor * fresnel * (uRimStrength + 0.06) + uEmissive;
        if (uEnv > 0.0) {
          // Procedural studio environment: bright sky dome, lifted ground bounce, hot horizon band, sun glint.
          vec3 R = reflect(-V, N);
          vec3 envC = mix(gndBounce * 0.55, skyFill * 1.2, smoothstep(-0.25, 0.35, R.y));
          float ry9 = R.y * 9.0;
          envC += vec3(1.0, 0.92, 0.8) * exp(-ry9 * ry9) * 0.55;
          envC += vec3(1.6, 1.45, 1.2) * pow(max(dot(R, L), 0.0), mix(400.0, 30.0, uRoughness));
          col = mix(col, envC * mix(vec3(1.0), uColor, uMetalness), uEnv * (0.35 + 0.65 * fresnel));
        }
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
// Deep-Space Procedural EVE-Style Nebula Sky Dome (Dark, moody, high-contrast
// obsidian void with tilted galactic dust rift, dark absorption lanes, subtle
// deep teal-cyan, slate-indigo and burnt-amber volumetric nebular wisps!)
// ============================================================================
function createNebulaSkyDome(radius = 1280) {
  const geo = new THREE.SphereGeometry(radius, 40, 28);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: GLOBAL_TIME, uNebulaGain: { value: 1.0 } },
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
      uniform float uNebulaGain;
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
        for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.07; a *= 0.48; }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        // Deep obsidian void base (rich space contrast with subtle depth)
        vec3 base = vec3(0.007, 0.011, 0.022);

        // Tilted galactic plane matching the Milky Way star river
        float galY = d.y * 0.82 - d.z * 0.57;
        float galBroad = exp(-galY * galY * 7.2);
        float galCore = exp(-galY * galY * 26.0);
        // Domain-warped volumetric dust clouds
        vec3 warp = vec3(
          fbm(d * 2.1 + vec3(1.4, 0.2, 3.1)),
          fbm(d * 2.1 + vec3(5.2, 2.7, 0.9)),
          fbm(d * 2.1 + vec3(2.8, 6.1, 4.4))
        );
        float c1 = fbm(d * 2.9 + warp * 1.15);
        float c2 = fbm(d * 6.2 - warp * 0.85 + vec3(3.1, 1.4, 2.2));
        float riftNoise = fbm(d * 5.4 + warp * 1.4 + vec3(0.7, 4.3, 1.9));

        // Dark molecular dust lane bisecting the Milky Way (authentic EVE/Hubble contrast)
        float rb = (galY + (c1 - 0.5) * 0.16) * 8.5;
        float riftBand = exp(-rb * rb);
        float absorption = 1.0 - riftBand * smoothstep(0.36, 0.72, riftNoise) * 0.72;

        // Directional galactic core warmth vs distant Caldari-style cold teal region
        float coreDir = smoothstep(-0.2, 0.92, dot(d, normalize(vec3(-0.62, 0.28, -0.73))));
        float tealRegion = smoothstep(0.05, 0.95, dot(d, normalize(vec3(0.74, -0.22, 0.63))));
        float amberRegion = smoothstep(0.2, 0.95, dot(d, normalize(vec3(0.18, 0.44, -0.88))));

        // Subtle volumetric nebular layers (lifted slightly for crisp Milky Way depth)
        vec3 slateBlue = vec3(0.024, 0.056, 0.112) * galBroad * smoothstep(0.28, 0.78, c1);
        vec3 coldTeal = vec3(0.022, 0.102, 0.145) * (galBroad * 0.65 + tealRegion * 0.55) * smoothstep(0.42, 0.84, c1 * 0.6 + c2 * 0.55);
        vec3 deepCore = vec3(0.132, 0.092, 0.058) * galCore * (0.35 + 0.95 * coreDir) * smoothstep(0.32, 0.82, c1);
        vec3 warmFil = vec3(0.118, 0.062, 0.036) * amberRegion * galBroad * smoothstep(0.50, 0.88, c2) * 0.78;
        vec3 faintViolet = vec3(0.048, 0.030, 0.088) * galBroad * smoothstep(0.52, 0.88, c1 * c2 * 2.05) * 0.68;

        // Delicate high-latitude cosmic haze so polar orbits never feel empty
        float hiDust = fbm(d * 3.8 + warp * 0.7);
        vec3 halo = vec3(0.011, 0.022, 0.038) * smoothstep(0.48, 0.88, hiDust) * 0.60;

        vec3 neb = halo + (slateBlue + coldTeal + deepCore + warmFil + faintViolet) * absorption;
        // Faint glowing rim where starlight scatters along the dark dust lane edges
        float rimGlow = riftBand * smoothstep(0.32, 0.52, riftNoise) * (1.0 - smoothstep(0.52, 0.74, riftNoise));
        neb += mix(vec3(0.026, 0.075, 0.115), vec3(0.10, 0.07, 0.045), coreDir) * rimGlow * galCore * 0.95;

        // Subtle micro unresolved star dust inside the galactic plane
        float sd = hash(floor(d * 420.0));
        neb += vec3(0.08, 0.105, 0.14) * step(0.985, sd) * galCore * absorption * (0.4 + 0.6 * c2);

        vec3 col = base + neb * uNebulaGain;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.userData.nebulaMat = mat;
  return dome;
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

function makeRingTexture(faint = false) {
  const rng = makeRng(faint ? 311 : 977);
  const lines = Array.from({ length: 1024 }, () => rng());
  return makeCanvasTex(1024, 4, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const ringlet = 0.78 + 0.22 * Math.sin(t * 420 + lines[x] * 2) * lines[(x * 7) % w];
      let alpha = 0, col = [235, 214, 172];
      if (faint) {
        alpha = ((t > 0.15 && t < 0.22) || (t > 0.55 && t < 0.62) || (t > 0.86 && t < 0.9)) ? 0.55 : 0.04;
        col = [175, 225, 235];
      } else if (t < 0.13) { alpha = 0.12 + t; col = [150, 135, 115]; }          // C ring (faint, darker)
      else if (t < 0.52) { alpha = 0.78 + Math.sin(t * 60) * 0.1; col = [240, 222, 182]; } // B ring (bright)
      else if (t < 0.6) { alpha = 0.06; col = [90, 80, 70]; }                    // Cassini Division
      else if (t < 0.85) { alpha = 0.6 + Math.sin(t * 90) * 0.08; col = [222, 202, 162]; } // A ring
      else if (t < 0.875) { alpha = 0.05; }                                      // Encke gap
      else if (t < 0.95) { alpha = 0.5; col = [228, 212, 178]; }
      else alpha = Math.max(0, (1 - t) * 4) * 0.3;
      alpha *= ringlet;
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${clamp(alpha, 0, 1).toFixed(3)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
}

// Lit instanced rock shader (asteroid belts, surface boulders). v2 fed
// InstancedMesh a sciFiMat that ignored instanceMatrix, so every surface
// boulder rendered stacked at the origin.
function rockInstancedMat(color = 0xffffff, { sunPos = null, fog = null } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uLightDir: GLOBAL_LIGHT_DIR, uSkyCol: GLOBAL_SKY_COL, uGroundCol: GLOBAL_GROUND_COL,
      uSun: sunPos || { value: new THREE.Vector4(0, 0, 0, 0) },
      uFogColor: { value: new THREE.Color(fog ? fog.color : 0x000000) },
      uFog: { value: new THREE.Vector2(fog ? fog.near : 1e6, fog ? fog.far : 2e6) }
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec3 vObj;
      void main() {
        mat4 im = instanceMatrix;
        vec4 wp = modelMatrix * im * vec4(position, 1.0);
        vW = wp.xyz; vObj = position;
        vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uLightDir, uSkyCol, uGroundCol, uFogColor; uniform vec4 uSun; uniform vec2 uFog;
      varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec3 vObj;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 N = normalize(vN);
        vec3 L = uSun.w > 0.5 ? normalize(uSun.xyz - vW) : normalize(uLightDir);
        float grain = 0.86 + 0.28 * h3(floor(vObj * 7.0));
        vec3 alb = uColor * vC * grain;
        float d = max((dot(N, L) + 0.28) / 1.28, 0.0);
        vec3 gndBounce = max(uGroundCol, vec3(0.16, 0.19, 0.25));
        vec3 hemi = mix(gndBounce, uSkyCol, N.y * 0.5 + 0.5) * 0.62 + vec3(0.08, 0.09, 0.11);
        vec3 V = normalize(cameraPosition - vW);
        float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0) * 0.32;
        vec3 col = alb * (hemi + d * 1.18 + rim);
        float fogF = smoothstep(uFog.x, uFog.y, length(cameraPosition - vW));
        gl_FragColor = vec4(mix(col, uFogColor, fogF), 1.0);
      }`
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


// ============================================================================
// v4 constant-width hairlines (EVE tactical look). Screen-space AA via fwidth,
// so a line stays ~1.2 px whether it passes beside the hull or 400 units away.
//   ring:  geometry is a RingGeometry band around radius 1 (scale the mesh);
//   strip: geometry is a unit plane strip along +z, line runs down x = 0.
// Opacity lives in uniforms.uOpacity.
// ============================================================================
function hairlineMat(color, opacity, mode = 'ring', px = 1.35) {
  const coord = mode === 'ring' ? 'length(vP) - 1.0' : 'vP.x';
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vP;
      void main() {
        if (uOpacity <= 0.002) discard;
        float d = ${coord};
        float w = max(fwidth(d), 1e-5);
        float distPx = abs(d) / w;
        float core = 1.0 - smoothstep(${(px * 0.5).toFixed(2)}, ${(px * 0.5 + 1.05).toFixed(2)}, distPx);
        float glow = exp(-distPx * 0.52) * 0.26;
        float a = clamp(core + glow, 0.0, 1.0);
        if (a <= 0.004) discard;
        gl_FragColor = vec4(uColor * a * uOpacity, a * uOpacity);
      }`
  });
}
// Band ring (inner..outer around radius 1) wide enough to prevent grazing-angle subpixel dropout at any distance.
function hairlineRingGeo(radius, band, segs = 256) {
  const frac = Math.min(0.45, band / Math.max(1, radius));
  return new THREE.RingGeometry(1 - frac, 1 + frac, segs, 1);
}
