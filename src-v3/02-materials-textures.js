// ============================================================================
// 02-materials-textures.js — v3 High-Craft PBR-Inspired Sci-Fi Shaders,
// NASA-Grade Procedural Planet Textures, Real-Time Ring/Planet Shadows,
// Animated Solar Photosphere & Corona, Earth Clouds/City-Lights/Ocean-Glint,
// Deep-Space Nebula Skybox & Particle System.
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

// Fast deterministic periodic 2D value noise for seamless equirectangular textures
function pHash2(ix, iy, px) {
  const wx = ((ix % px) + px) % px;
  let n = wx * 374761393 + iy * 668265263;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function pNoise2(x, y, px) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = pHash2(ix, iy, px), b = pHash2(ix + 1, iy, px);
  const c = pHash2(ix, iy + 1, px), d = pHash2(ix + 1, iy + 1, px);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pFbm2(u, v, baseFreq, oct = 4) {
  let sum = 0, amp = 0.5, norm = 0, f = baseFreq;
  for (let i = 0; i < oct; i++) {
    sum += pNoise2(u * f, v * f * 0.5, f) * amp;
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

// Global shared light & time uniforms (smoothly driven per scene/world)
const GLOBAL_LIGHT_DIR = { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() };
const GLOBAL_SKY_COL = { value: new THREE.Color(0x9ecbff) };
const GLOBAL_GROUND_COL = { value: new THREE.Color(0x1f2440) };
const GLOBAL_TIME = { value: 0 };

// ============================================================================
// Sleek PBR-Inspired Sci-Fi Material (GGX-ish Specular + Hemisphere + Dual Rim)
// ============================================================================
const SCIFI_MAT_CACHE = new Map();

function sciFiMat(color, opts = {}) {
  const {
    roughness = 0.42,
    metalness = 0.15,
    emissive = 0x000000,
    emissiveIntensity = 0,
    rimColor = 0x7acbff,
    rimStrength = 0.24,
    opacity = 1,
    transparent = false,
    side = THREE.FrontSide,
    depthWrite = null,
    unique = false
  } = opts;

  const dw = depthWrite !== null ? depthWrite : !(transparent && opacity < 0.75);
  const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${rimColor}_${rimStrength}_${opacity}_${side}_${dw}`;
  if (!unique && SCIFI_MAT_CACHE.has(key)) return SCIFI_MAT_CACHE.get(key);

  const mat = new THREE.ShaderMaterial({
    transparent: transparent || opacity < 1,
    side,
    depthWrite: dw,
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
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 wp = modelMatrix * lp;
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * ln);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor, uEmissive, uRimColor, uLightDir, uSkyCol, uGroundCol;
      uniform float uRimStrength, uRoughness, uMetalness, uOpacity;
      varying vec3 vNormalW, vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);
        float ndl = max(dot(N, L), 0.0);
        float wrap = max((dot(N, L) + 0.28) / 1.28, 0.0);
        float ndv = max(dot(N, V), 0.0);
        vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * mix(0.50, 0.26, uMetalness);
        // Fake environment sky reflection band for brushed titanium & gold visors
        vec3 R = reflect(-V, N);
        float envBand = smoothstep(-0.25, 0.65, R.y);
        vec3 envRefl = mix(uGroundCol * 0.9, uSkyCol * 1.15 + vec3(0.18, 0.16, 0.12), envBand);
        float specRefl = uMetalness * (1.0 - uRoughness * 0.72) * 0.52;

        vec3 H = normalize(L + V);
        float shininess = mix(140.0, 12.0, uRoughness);
        float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.24, 1.25, 1.0 - uRoughness);
        vec3 specCol = mix(vec3(1.0, 0.98, 0.95), uColor * 1.15, uMetalness);
        float fresnel = pow(1.0 - ndv, 3.0);
        vec3 warmRim = vec3(1.0, 0.9, 0.76) * pow(1.0 - ndv, 3.6) * smoothstep(-0.2, 0.7, dot(-V, L)) * 0.22;
        vec3 diffuse = uColor * (1.0 - uMetalness * 0.35) * (hemi + wrap * 0.96);
        vec3 col = diffuse + envRefl * mix(vec3(1.0), uColor, uMetalness) * specRefl
                 + specCol * spec * (0.35 + 0.65 * ndl)
                 + uRimColor * fresnel * uRimStrength + warmRim + uEmissive;
        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });

  if (!unique) { SCIFI_MAT_CACHE.set(key, mat); markShared(mat); }
  return mat;
}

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

function addOutline(mesh) { return mesh; }

// ============================================================================
// Volumetric Holographic & Plasma Shaders (Docking Rings, Thruster Plumes)
// ============================================================================
function holoRingMat(color, opacity = 0.85, segments = 6.0, speed = 1.6) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uSegs: { value: segments },
      uSpeed: { value: speed },
      uTime: GLOBAL_TIME
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vLocal;
      void main() { vUv = uv; vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity, uSegs, uSpeed, uTime;
      varying vec2 vUv; varying vec3 vLocal;
      void main() {
        float ang = atan(vLocal.y, vLocal.x);
        float seg = smoothstep(-0.15, 0.35, sin(ang * uSegs + uTime * uSpeed));
        float sweep = 0.65 + 0.35 * sin(ang * 2.0 - uTime * (uSpeed * 1.7));
        float a = uOpacity * (0.28 + 0.72 * seg) * sweep;
        vec3 col = mix(uColor, vec3(1.0), seg * 0.28) * 1.25;
        gl_FragColor = vec4(col, a);
      }
    `
  });
}

function plasmaPlumeMat(colorA, colorB = 0xffffff) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: {
      uColA: { value: new THREE.Color(colorA) },
      uColB: { value: new THREE.Color(colorB) },
      uTime: GLOBAL_TIME,
      uBoost: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColA, uColB; uniform float uTime, uBoost;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        // ConeGeometry: vUv.y = 0 at base (exhaust nozzle), 1 at tip
        float ax = 1.0 - vUv.y;
        float coreFade = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 0.75);
        float mach = 0.78 + 0.22 * sin(vUv.y * 26.0 - uTime * 42.0);
        float flicker = 0.9 + 0.1 * sin(uTime * 58.0 + vUv.x * 12.0);
        float alpha = pow(ax, 1.45) * coreFade * mach * flicker * (0.82 + uBoost * 0.35);
        vec3 col = mix(uColA, uColB, pow(ax, 2.2) * 0.8 + uBoost * 0.2) * (1.35 + uBoost * 0.55);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `
  });
}

// ============================================================================
// True Sun-Lit Planetary Shader (Bump Relief, Ocean Spec Mask, Ring Shadows,
// Animated Gas Shear, Rayleigh Sunset Terminator, Earth Night City Lights!)
// ============================================================================
function planetLitMat(tex, atmoColor = 0x55aaff, opts = {}) {
  const {
    atmoStrength = 0.55,
    specStrength = 0.16,
    isSun = false,
    nightTex = null,
    specTex = null,
    bumpStrength = 0.0,
    shearSpeed = 0.0,
    ringShadow = null,       // { tex, inner, outer, planetPos, ringNormal }
    lightDirOverride = null, // THREE.Vector3 for sky-prop planets inside surface scenes!
    sunsetCol = 0xff7838,
    nightAmbient = 0.085
  } = opts;

  if (isSun) {
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vObjPos;
        void main() {
          vUv = uv;
          vObjPos = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uTime;
        varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vObjPos;
        float h3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1); p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float n3(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
            mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * n3(p); p *= 2.08; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          vec3 p = vObjPos * 5.2;
          float t = uTime * 0.14;
          vec3 warp = vec3(fbm(p + vec3(t, -t*0.6, 0.0)), fbm(p + vec3(3.1, t*0.8, -t)), fbm(p + vec3(-t, 1.7, t*0.5)));
          float gran = fbm(p * 2.1 + warp * 1.9);
          float fine = n3(vObjPos * 32.0 + warp * 3.0);
          float cells = smoothstep(0.24, 0.82, gran * 0.78 + fine * 0.22);
          float spots = smoothstep(0.13, 0.21, fbm(vObjPos * 6.8 + vec3(0.0, t * 0.12, 1.2)));
          float microSpots = smoothstep(0.14, 0.22, fbm(vObjPos * 14.0 + warp * 0.8));
          vec3 base = texture2D(uMap, vec2(vUv.x + uTime * 0.004, vUv.y)).rgb;
          vec3 darkPlasma = vec3(0.76, 0.21, 0.02);
          vec3 midPlasma = vec3(1.18, 0.58, 0.10);
          vec3 hotPlasma = vec3(1.56, 1.30, 0.68);
          vec3 col = mix(darkPlasma, midPlasma, smoothstep(0.0, 0.50, cells));
          col = mix(col, hotPlasma, smoothstep(0.48, 0.96, cells));
          col = mix(col, base * 1.25, 0.22);
          // Realistic fine active sunspot umbra/penumbra groups with bright faculae
          float spotMask = mix(0.42, 1.0, spots) * mix(0.68, 1.0, microSpots);
          col *= spotMask;
          float fac = exp(-pow((spots - 0.52) * 5.2, 2.0)) * 0.30;
          col += vec3(1.42, 1.18, 0.62) * fac;
          // Authentic solar limb darkening + fiery chromosphere rim
          float limb = pow(ndv, 0.42);
          float rim = pow(1.0 - ndv, 2.6);
          col = col * (0.58 + 0.52 * limb) + vec3(1.55, 0.82, 0.24) * rim * 1.35;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uNightMap: { value: nightTex || tex },
      uSpecMap: { value: specTex || tex },
      uHasNight: { value: nightTex ? 1.0 : 0.0 },
      uHasSpecMap: { value: specTex ? 1.0 : 0.0 },
      uAtmoColor: { value: new THREE.Color(atmoColor) },
      uSunsetCol: { value: new THREE.Color(sunsetCol) },
      uAtmoStrength: { value: atmoStrength },
      uSpecStrength: { value: specStrength },
      uBumpStrength: { value: bumpStrength },
      uShearSpeed: { value: shearSpeed },
      uNightAmb: { value: nightAmbient },
      uTime: GLOBAL_TIME,
      uHasRingShadow: { value: ringShadow ? 1.0 : 0.0 },
      uRingMap: { value: ringShadow ? ringShadow.tex : tex },
      uRingRadii: { value: ringShadow ? new THREE.Vector2(ringShadow.inner, ringShadow.outer) : new THREE.Vector2(1, 2) },
      uPlanetPos: { value: ringShadow ? ringShadow.planetPos : new THREE.Vector3() },
      uRingNormal: { value: ringShadow ? ringShadow.ringNormal : new THREE.Vector3(0, 1, 0) },
      uHasLightOverride: { value: lightDirOverride ? 1.0 : 0.0 },
      uLightOverride: { value: lightDirOverride ? lightDirOverride.clone().normalize() : new THREE.Vector3(0.6, 0.4, 0.7).normalize() }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vObjPos;
      void main() {
        vUv = uv;
        vObjPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap, uNightMap, uSpecMap, uRingMap;
      uniform float uHasNight, uHasSpecMap, uAtmoStrength, uSpecStrength, uBumpStrength, uShearSpeed, uNightAmb, uTime;
      uniform float uHasRingShadow, uHasLightOverride;
      uniform vec3 uAtmoColor, uSunsetCol, uPlanetPos, uRingNormal, uLightOverride;
      uniform vec2 uRingRadii;
      varying vec2 vUv;
      varying vec3 vNormalW, vWorldPos, vObjPos;

      float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = uHasLightOverride > 0.5
          ? normalize(uLightOverride)
          : normalize(-vWorldPos + vec3(0.0, 4.5, 0.0));

        vec2 uv = vUv;
        if (uShearSpeed > 0.0001) {
          // Subtle opposing zonal jet stream shear on Jupiter / Neptune (no fract() -> seamless hardware RepeatWrapping!)
          float latBand = sin(vUv.y * 28.0) * 0.6 + cos(vUv.y * 14.0) * 0.4;
          uv.x += latBand * sin(uTime * 0.25) * uShearSpeed;
        }

        vec3 texCol = texture2D(uMap, uv).rgb;

        // Crisp finite-difference micro-bump relief along terminator!
        vec3 Nb = N;
        if (uBumpStrength > 0.001) {
          vec2 e = vec2(1.0 / 1024.0, 1.0 / 512.0);
          float hC = lum(texCol);
          float hX = lum(texture2D(uMap, uv + vec2(e.x, 0.0)).rgb) - hC;
          float hY = lum(texture2D(uMap, uv + vec2(0.0, e.y)).rgb) - hC;
          vec3 up = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(up, N));
          vec3 B = cross(N, T);
          float mask = uHasSpecMap > 0.5 ? (1.0 - texture2D(uSpecMap, uv).r) : 1.0;
          Nb = normalize(N - (T * hX + B * hY) * uBumpStrength * mask);
        }

        // Real-time curved ring shadow projected onto Saturn / Uranus sphere!
        float ringVis = 1.0;
        if (uHasRingShadow > 0.5) {
          vec3 rn = normalize(uRingNormal);
          float denom = dot(L, rn);
          if (abs(denom) > 0.001) {
            float tHit = dot(uPlanetPos - vWorldPos, rn) / denom;
            if (tHit > 0.05) {
              vec3 hitP = vWorldPos + L * tHit;
              float r = length(hitP - uPlanetPos);
              if (r >= uRingRadii.x && r <= uRingRadii.y) {
                float ru = (r - uRingRadii.x) / (uRingRadii.y - uRingRadii.x);
                float ra = texture2D(uRingMap, vec2(ru, 0.5)).a;
                ringVis = 1.0 - ra * 0.84;
              }
            }
          }
        }

        float ndlGeo = dot(N, L);
        float ndl = dot(Nb, L);
        float diff = smoothstep(-0.10, 0.88, ndl) * smoothstep(-0.22, 0.14, ndlGeo) * ringVis;

        float specMask = uHasSpecMap > 0.5 ? texture2D(uSpecMap, uv).r : 1.0;
        vec3 H = normalize(L + V);
        float shin = uHasSpecMap > 0.5 ? 58.0 : 28.0;
        float spec = pow(max(dot(Nb, H), 0.0), shin) * uSpecStrength * specMask * max(ndlGeo, 0.0) * ringVis;
        vec3 specTint = uHasSpecMap > 0.5 ? vec3(1.0, 0.96, 0.88) : vec3(1.0);

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.1);
        float daySide = smoothstep(-0.26, 0.42, ndlGeo);
        // Subtle Rayleigh blue scatter across limb + gentle realistic sunset terminator
        float term = exp(-pow((ndlGeo + 0.02) * 8.5, 2.0)) * 0.13 * uAtmoStrength * ringVis;
        vec3 sunset = uSunsetCol * term;
        vec3 nightLights = uHasNight * texture2D(uNightMap, uv).rgb * smoothstep(0.06, -0.24, ndlGeo) * 1.45;

        // Subtle cool starlight ambient on the night hemisphere so shapes stay readable
        vec3 amb = mix(vec3(0.75, 0.85, 1.0), vec3(1.0), 0.35) * uNightAmb;
        vec3 col = texCol * (amb + diff * 1.08)
                 + specTint * spec
                 + uAtmoColor * (fresnel * uAtmoStrength * (0.14 + 0.86 * daySide))
                 + sunset + nightLights;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// Sun-lit independent 3D Earth Cloud Layer shader (bright white sunlit, warm terminator, fades on night side)
function earthCloudMat(cloudTex, lightDirOverride = null) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uMap: { value: cloudTex },
      uHasLightOverride: { value: lightDirOverride ? 1.0 : 0.0 },
      uLightOverride: { value: lightDirOverride ? lightDirOverride.clone().normalize() : new THREE.Vector3(0.6, 0.4, 0.7).normalize() }
    },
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
      uniform sampler2D uMap; uniform float uHasLightOverride; uniform vec3 uLightOverride;
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vWorldPos;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.02) discard;
        vec3 N = normalize(vNormalW);
        vec3 L = uHasLightOverride > 0.5 ? normalize(uLightOverride) : normalize(-vWorldPos + vec3(0.0, 4.5, 0.0));
        float ndl = dot(N, L);
        float lit = smoothstep(-0.14, 0.42, ndl);
        float term = exp(-pow((ndl + 0.02) * 8.2, 2.0));
        vec3 col = mix(vec3(0.08, 0.12, 0.22), vec3(1.0, 0.99, 0.98), lit);
        col = mix(col, vec3(1.0, 0.78, 0.58), term * 0.18);
        gl_FragColor = vec4(col, c.a * (0.20 + 0.80 * lit) * 0.82);
      }
    `
  });
}

// Real-Time Planet-Shadowed Ring Shader (Saturn casts a sharp curved shadow across its rings!)
function createPlanetaryRingMat(ringTex, planetPos, planetRadius, { opacity = 0.96, lightDirOverride = null } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: {
      uMap: { value: ringTex },
      uPlanetPos: { value: planetPos },
      uPlanetR: { value: planetRadius },
      uOpacity: { value: opacity },
      uHasLightOverride: { value: lightDirOverride ? 1.0 : 0.0 },
      uLightOverride: { value: lightDirOverride ? lightDirOverride.clone().normalize() : new THREE.Vector3(0.6, 0.4, 0.7).normalize() }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uPlanetPos, uLightOverride;
      uniform float uPlanetR, uOpacity, uHasLightOverride;
      varying vec2 vUv; varying vec3 vWorldPos;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;
        vec3 L = uHasLightOverride > 0.5 ? normalize(uLightOverride) : normalize(-vWorldPos + vec3(0.0, 4.5, 0.0));
        // Ray-sphere intersection from ring fragment toward the Sun
        vec3 oc = vWorldPos - uPlanetPos;
        float b = dot(oc, L);
        float shadow = 1.0;
        if (b < 0.0) {
          float perp2 = dot(oc, oc) - b * b;
          float r2 = uPlanetR * uPlanetR;
          float edge = (sqrt(max(perp2, 0.0)) - uPlanetR * 0.985) / (uPlanetR * 0.055);
          shadow = mix(0.11, 1.0, clamp(edge, 0.0, 1.0));
        }
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Subtle icy opposition / backscatter brilliance
        float scatter = 0.88 + 0.26 * pow(max(dot(V, L), 0.0), 2.0);
        vec3 col = tex.rgb * shadow * scatter;
        gl_FragColor = vec4(col, tex.a * uOpacity);
      }
    `
  });
}

// Volumetric Rayleigh-style Outer Atmosphere Scattering Halo Shell
function createAtmosphereShell(radius, color, strength = 0.75, lightDirOverride = null, scaleMult = 1.12) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
      uHasLightOverride: { value: lightDirOverride ? 1.0 : 0.0 },
      uLightOverride: { value: lightDirOverride ? lightDirOverride.clone().normalize() : new THREE.Vector3(0.6, 0.4, 0.7).normalize() }
    },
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
      uniform vec3 uColor, uLightOverride; uniform float uStrength, uHasLightOverride;
      varying vec3 vNormalW; varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = uHasLightOverride > 0.5 ? normalize(uLightOverride) : normalize(-vWorldPos + vec3(0.0, 4.5, 0.0));
        float rim = pow(clamp(0.76 - dot(-N, V), 0.0, 1.0), 3.3);
        float sunLit = smoothstep(-0.38, 0.52, dot(N, L));
        float term = exp(-pow((dot(N, L) + 0.06) * 4.5, 2.0)) * 0.4;
        vec3 col = mix(uColor, vec3(1.0, 0.56, 0.24), term * 0.5) * rim * uStrength * (0.14 + 0.86 * sunLit);
        gl_FragColor = vec4(col, rim * uStrength);
      }
    `
  });
  const m = new THREE.Mesh(GEO.sphereHi, mat);
  m.scale.setScalar(radius * scaleMult);
  return m;
}

// Animated Radial Streamer Solar Corona Billboard Shader
function createSunCoronaMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: GLOBAL_TIME },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // True camera-facing billboard matrix
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sx = length(vec3(modelMatrix[0].xyz));
        float sy = length(vec3(modelMatrix[1].xyz));
        mvCenter.xy += position.xy * vec2(sx, sy);
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        // Sculpted magnetic coronal streamer rays
        float rays1 = 0.65 + 0.35 * sin(ang * 9.0 + uTime * 0.35 + sin(r * 6.0 - uTime * 0.8) * 0.5);
        float rays2 = 0.72 + 0.28 * cos(ang * 15.0 - uTime * 0.22);
        float eqStream = 1.0 + 0.32 * pow(abs(cos(ang - 0.14)), 4.0);
        float inner = exp(-max(r - 0.22, 0.0) * 6.8) * 1.15;
        float outer = pow(max(0.0, 1.0 - r), 2.9) * 0.58 * rays1 * rays2 * eqStream;
        float a = clamp((inner + outer) * smoothstep(1.0, 0.76, r), 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.38, 0.06), vec3(1.0, 0.78, 0.32), clamp(inner * 1.1, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.97, 0.84), smoothstep(0.38, 0.20, r));
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
}

// ============================================================================
// Deep-Space Procedural Nebula Sky Dome Shader
// ============================================================================
function createNebulaSkyDome(radius = 880) {
  const geo = new THREE.SphereGeometry(radius, 36, 26);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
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
        p = fract(p * 0.3183099 + 0.1); p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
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
        float galCoord = d.y * 0.80 + d.z * 0.56 - d.x * 0.21;
        float mw = exp(-galCoord * galCoord * 11.0);
        float n1 = fbm(d * 3.8 + vec3(1.2, 0.4, 2.1));
        float n2 = fbm(d * 7.8 + vec3(4.1, 1.7, 0.8));
        // Dark galactic dust rift lane (realistic Milky Way!)
        float rift = 1.0 - exp(-galCoord * galCoord * 95.0) * smoothstep(0.38, 0.72, n2) * 0.68;
        vec3 base = vec3(0.008, 0.013, 0.036);
        vec3 dustBlue = vec3(0.045, 0.115, 0.25) * mw * smoothstep(0.28, 0.78, n1);
        vec3 dustViolet = vec3(0.11, 0.055, 0.20) * mw * smoothstep(0.46, 0.86, n2) * 0.78;
        vec3 dustGold = vec3(0.24, 0.16, 0.09) * mw * smoothstep(0.54, 0.88, n1 * n2 * 1.9) * 0.85;
        vec3 core = vec3(0.26, 0.20, 0.14) * pow(max(0.0, dot(d, normalize(vec3(-0.6, 0.28, -0.74)))), 6.0) * mw * 0.9;
        gl_FragColor = vec4(base + (dustBlue + dustViolet + dustGold + core) * rift, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

// Shared primitive geometries
const GEO = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  sphereHi: new THREE.SphereGeometry(1, 56, 38),
  sphereLo: new THREE.SphereGeometry(1, 12, 10),
  cone: new THREE.ConeGeometry(1, 1, 16),
  coneOpen: new THREE.ConeGeometry(1, 1, 18, 1, true),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  capsule: new THREE.CapsuleGeometry(1, 1, 8, 16),
  octa: new THREE.OctahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.18, 12, 32),
  torusThin: new THREE.TorusGeometry(1, 0.055, 10, 44),
  torusUltraThin: new THREE.TorusGeometry(1, 0.025, 8, 52),
  disc: new THREE.CircleGeometry(1, 32)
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

function makeCanvasTex(w, h, drawFn, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// Recognizable Earth Continent Polygons (normalized equirectangular [0..1, 0..1])
// Draws fractal-jittered natural coastlines, continental shelves, biomes & cities!
// ============================================================================
const EARTH_POLYS = [
  // North America + Alaska + Mexico + Central America
  [[0.04,0.20],[0.09,0.16],[0.16,0.17],[0.21,0.15],[0.25,0.20],[0.24,0.25],[0.28,0.23],[0.32,0.27],[0.30,0.32],[0.27,0.35],[0.26,0.39],[0.23,0.37],[0.21,0.40],[0.24,0.45],[0.26,0.47],[0.24,0.48],[0.19,0.43],[0.16,0.37],[0.14,0.31],[0.11,0.25],[0.06,0.23]],
  // Greenland
  [[0.33,0.10],[0.41,0.09],[0.43,0.16],[0.39,0.22],[0.35,0.20],[0.33,0.14]],
  // Cuba / Hispaniola
  [[0.26,0.41],[0.295,0.42],[0.29,0.435],[0.255,0.425]],
  // South America
  [[0.26,0.48],[0.31,0.48],[0.36,0.53],[0.39,0.58],[0.37,0.66],[0.33,0.73],[0.30,0.81],[0.28,0.81],[0.27,0.72],[0.26,0.62],[0.24,0.54]],
  // UK & Ireland
  [[0.468,0.22],[0.482,0.22],[0.486,0.265],[0.466,0.268]],
  // Europe + Scandinavia
  [[0.46,0.33],[0.47,0.28],[0.50,0.26],[0.50,0.18],[0.54,0.14],[0.58,0.16],[0.56,0.22],[0.59,0.24],[0.58,0.31],[0.54,0.34],[0.51,0.32],[0.49,0.35],[0.46,0.35]],
  // Africa
  [[0.46,0.36],[0.52,0.35],[0.57,0.37],[0.60,0.43],[0.64,0.46],[0.62,0.54],[0.59,0.63],[0.56,0.70],[0.52,0.71],[0.50,0.61],[0.48,0.52],[0.44,0.48],[0.43,0.42]],
  // Madagascar
  [[0.615,0.61],[0.632,0.60],[0.628,0.67],[0.612,0.66]],
  // Arabia
  [[0.58,0.36],[0.64,0.38],[0.66,0.44],[0.61,0.46],[0.58,0.41]],
  // Eurasia (Russia, Siberia, Middle East, India, China, SE Asia)
  [[0.57,0.20],[0.64,0.15],[0.74,0.14],[0.86,0.16],[0.95,0.20],[0.91,0.26],[0.86,0.27],[0.84,0.34],[0.81,0.41],[0.78,0.47],[0.75,0.44],[0.72,0.48],[0.69,0.42],[0.65,0.39],[0.58,0.35],[0.57,0.28]],
  // Japan
  [[0.865,0.31],[0.888,0.28],[0.895,0.33],[0.870,0.36]],
  // Indonesia / Borneo / Sumatra / New Guinea
  [[0.75,0.50],[0.81,0.51],[0.82,0.54],[0.76,0.53]],
  [[0.84,0.52],[0.89,0.53],[0.89,0.56],[0.84,0.55]],
  // Australia
  [[0.79,0.61],[0.86,0.59],[0.91,0.63],[0.91,0.71],[0.86,0.74],[0.80,0.71],[0.78,0.66]],
  // New Zealand
  [[0.94,0.73],[0.96,0.71],[0.965,0.76],[0.945,0.77]]
];

function drawFractalPoly(ctx, pts, w, h, jitterAmp = 0.0085, seed = 1) {
  const subdiv = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const mx = lerp(a[0], b[0], t), my = lerp(a[1], b[1], t);
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 0.001;
      const env = Math.sin(t * Math.PI);
      const n = (pFbm2(mx * 3.1 + seed * 0.13, my * 3.1, 16, 3) - 0.5) * 2.0;
      const j = n * jitterAmp * env * clamp(len * 18, 0.35, 1.35);
      subdiv.push([(mx - (dy / len) * j) * w, (my + (dx / len) * j) * h]);
    }
  }
  ctx.beginPath();
  ctx.moveTo(subdiv[0][0], subdiv[0][1]);
  for (let i = 1; i < subdiv.length; i++) ctx.lineTo(subdiv[i][0], subdiv[i][1]);
  ctx.closePath();
}

let _earthMaps = null;
function getEarthMaps() {
  if (_earthMaps) return _earthMaps;
  const W = 1024, H = 512;
  const rng = makeRng(19721207); // Apollo 17 Blue Marble date!

  // 1. Land mask canvas (white = land, black = ocean)
  const maskC = document.createElement('canvas');
  maskC.width = W; maskC.height = H;
  const mctx = maskC.getContext('2d');
  mctx.fillStyle = '#000'; mctx.fillRect(0, 0, W, H);
  mctx.fillStyle = '#fff';
  EARTH_POLYS.forEach((poly, idx) => {
    drawFractalPoly(mctx, poly, W, H, 0.009, idx + 3);
    mctx.fill();
  });
  // Antarctica jagged coastline along bottom
  mctx.beginPath();
  mctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const u = x / W;
    const coast = 0.875 + (pFbm2(u, 0.9, 16, 3) - 0.5) * 0.065 - Math.exp(-Math.pow((u - 0.30) * 14, 2)) * 0.05;
    mctx.lineTo(x, coast * H);
  }
  mctx.lineTo(W, H); mctx.closePath(); mctx.fill();
  const maskData = mctx.getImageData(0, 0, W, H).data;

  // 2. Color albedo canvas
  const albedoTex = makeCanvasTex(W, H, (ctx) => {
    // Rich deep-ocean bathymetry gradient
    const og = ctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#0b2c5e');
    og.addColorStop(0.22, '#0a3a7a');
    og.addColorStop(0.5, '#0c4d9c');
    og.addColorStop(0.78, '#093875');
    og.addColorStop(1, '#0b2c5e');
    ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);

    // Subtle deep-sea trenches & ridges
    for (let i = 0; i < 90; i++) {
      const x = rng() * W, y = rng() * H, r = 20 + rng() * 90;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, rng() < 0.5 ? 'rgba(6,28,66,0.22)' : 'rgba(20,98,168,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    // Turquoise shallow continental shelves hugging every coastline!
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 172, 198, 0.34)';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    EARTH_POLYS.forEach((poly, idx) => { drawFractalPoly(ctx, poly, W, H, 0.009, idx + 3); ctx.stroke(); });
    ctx.strokeStyle = 'rgba(58, 212, 224, 0.28)';
    ctx.lineWidth = 5;
    EARTH_POLYS.forEach((poly, idx) => { drawFractalPoly(ctx, poly, W, H, 0.009, idx + 3); ctx.stroke(); });
    ctx.restore();

    // Paint continents clipped to crisp fractal land polygons
    ctx.save();
    ctx.beginPath();
    EARTH_POLYS.forEach((poly, idx) => {
      const subdiv = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        for (let s = 0; s < 5; s++) {
          const t = s / 5;
          const mx = lerp(a[0], b[0], t), my = lerp(a[1], b[1], t);
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 0.001;
          const n = (pFbm2(mx * 3.1 + (idx + 3) * 0.13, my * 3.1, 16, 3) - 0.5) * 2.0;
          const j = n * 0.009 * Math.sin(t * Math.PI) * clamp(len * 18, 0.35, 1.35);
          subdiv.push([(mx - (dy / len) * j) * W, (my + (dx / len) * j) * H]);
        }
      }
      ctx.moveTo(subdiv[0][0], subdiv[0][1]);
      for (let i = 1; i < subdiv.length; i++) ctx.lineTo(subdiv[i][0], subdiv[i][1]);
      ctx.closePath();
    });
    ctx.clip();

    // Base latitude biome gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.08, '#dfe9f2'); // High Arctic snow
    bg.addColorStop(0.18, '#536b58'); // Boreal tundra
    bg.addColorStop(0.28, '#2f6a3b'); // Temperate forest
    bg.addColorStop(0.40, '#8d8c52'); // Subtropical savanna
    bg.addColorStop(0.50, '#1e5c2c'); // Equatorial rainforest
    bg.addColorStop(0.62, '#6f7e44'); // Southern savanna
    bg.addColorStop(0.76, '#3e6341'); // Southern temperate
    bg.addColorStop(0.86, '#dce6f0');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Real iconic deserts (Sahara, Arabia, Gobi, SW USA, Australian Outback, Kalahari, Atacama)
    const deserts = [
      [0.52, 0.39, 0.11, 0.055, '#c8a66e'], // Sahara
      [0.62, 0.41, 0.055, 0.042, '#cfa96e'], // Arabia
      [0.74, 0.31, 0.075, 0.036, '#b89a6a'], // Gobi / Central Asia
      [0.19, 0.35, 0.045, 0.038, '#b58d5e'], // US Southwest / Sonora
      [0.84, 0.67, 0.06, 0.042, '#b96d42'],  // Australian Red Outback
      [0.54, 0.65, 0.035, 0.04, '#b89864'],  // Kalahari
      [0.66, 0.36, 0.04, 0.03, '#c4a472']    // Iranian Plateau
    ];
    for (const [cx, cy, rx, ry, col] of deserts) {
      const g = ctx.createRadialGradient(cx * W, cy * H, 2, cx * W, cy * H, rx * W);
      g.addColorStop(0, col); g.addColorStop(0.65, col + 'bb'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.translate(cx * W, cy * H); ctx.scale(1, (ry * H) / (rx * W));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx * W, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Lush deep emerald rainforests (Amazon, Congo, SE Asia)
    const forests = [
      [0.31, 0.54, 0.065, 0.055, '#154d24'],
      [0.54, 0.52, 0.052, 0.048, '#174f26'],
      [0.78, 0.46, 0.06, 0.05, '#1a562a']
    ];
    for (const [cx, cy, rx, ry, col] of forests) {
      const g = ctx.createRadialGradient(cx * W, cy * H, 2, cx * W, cy * H, rx * W);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx * W, cy * H, rx * W, ry * H, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Greenland ice sheet
    const gl = ctx.createRadialGradient(0.38 * W, 0.145 * H, 6, 0.38 * W, 0.145 * H, 65);
    gl.addColorStop(0, '#eef5fc'); gl.addColorStop(0.75, '#dce7f2'); gl.addColorStop(1, 'rgba(220,231,242,0)');
    ctx.fillStyle = gl; ctx.fillRect(0.30 * W, 0.06 * H, 0.16 * W, 0.18 * H);

    // Organic terrain texture mottling + snow-capped mountain chains (Rockies, Andes, Himalayas, Alps)
    for (let i = 0; i < 650; i++) {
      const x = rng() * W, y = rng() * H, r = 4 + rng() * 20;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(20,42,18,0.16)' : 'rgba(182,158,112,0.14)';
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.4, r * 0.7, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    const drawRange = (pts, width, snow) => {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(116,102,86,0.24)'; ctx.lineWidth = width * 2.1;
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke();
      ctx.strokeStyle = 'rgba(98,86,72,0.26)'; ctx.lineWidth = width;
      ctx.stroke();
      if (snow) {
        ctx.strokeStyle = 'rgba(242,248,255,0.28)'; ctx.lineWidth = width * 0.45;
        ctx.stroke();
      }
      ctx.restore();
    };
    drawRange([[0.12,0.22],[0.17,0.30],[0.20,0.38]], 7, true);  // Rockies
    drawRange([[0.255,0.50],[0.27,0.62],[0.285,0.78]], 6, true); // Andes
    drawRange([[0.67,0.34],[0.73,0.36],[0.78,0.35]], 9, true);   // Himalayas / Tibet
    drawRange([[0.50,0.28],[0.54,0.29]], 5, true);               // Alps
    ctx.restore();

    // Sculpted Antarctica & subtle Arctic sea-ice pack (ragged, natural — zero flat bars!)
    ctx.fillStyle = '#eaf2fb';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) {
      const u = x / W;
      const coast = 0.875 + (pFbm2(u, 0.9, 16, 3) - 0.5) * 0.065 - Math.exp(-Math.pow((u - 0.30) * 14, 2)) * 0.05;
      ctx.lineTo(x, coast * H);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(175,205,232,0.32)';
    for (let i = 0; i < 45; i++) {
      ctx.beginPath(); ctx.ellipse(rng() * W, H * (0.90 + rng() * 0.09), 18 + rng() * 44, 4 + rng() * 8, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Delicate feathered Arctic sea ice cap
    ctx.fillStyle = 'rgba(232,244,255,0.84)';
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let x = 0; x <= W; x += 8) {
      const u = x / W;
      const ice = 0.048 + (pFbm2(u, 0.1, 14, 3) - 0.5) * 0.042;
      ctx.lineTo(x, ice * H);
    }
    ctx.lineTo(W, 0); ctx.closePath(); ctx.fill();
  });
  albedoTex.wrapS = THREE.RepeatWrapping;

  // 3. Ocean Specular Mask (white = water glint, black = matte land/ice)
  const specTex = makeCanvasTex(W / 2, H / 2, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const isPolarIce = y < h * 0.055;
      for (let x = 0; x < w; x++) {
        const mi = ((y * 2) * W + (x * 2)) * 4;
        const isLand = maskData[mi] > 128 || isPolarIce;
        const v = isLand ? 16 : 255;
        const i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { srgb: false });
  specTex.wrapS = THREE.RepeatWrapping;

  // 4. Night-Side Golden City Lights (aligned accurately inside continents!)
  const nightTex = makeCanvasTex(W, H, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const hubs = [
      [0.27, 0.30, 32, 34], [0.23, 0.31, 24, 22], [0.16, 0.32, 18, 22], // US East, Midwest, West
      [0.21, 0.40, 14, 14], [0.36, 0.64, 20, 20], [0.33, 0.71, 14, 14], // Mexico, Sao Paulo/Rio, Buenos Aires
      [0.48, 0.25, 16, 22], [0.51, 0.28, 30, 38], [0.55, 0.26, 24, 24], // UK, W. Europe, E. Europe/Moscow
      [0.57, 0.38, 12, 18], [0.50, 0.48, 12, 10], [0.55, 0.69, 14, 12], // Cairo/Nile, Lagos, Johannesburg
      [0.62, 0.39, 16, 14], [0.71, 0.39, 26, 36], [0.72, 0.44, 18, 22], // Gulf, N. India, S. India
      [0.82, 0.34, 26, 36], [0.81, 0.39, 22, 26], [0.88, 0.32, 16, 30], // Beijing, Shanghai/Pearl, Tokyo
      [0.78, 0.51, 16, 14], [0.90, 0.69, 14, 14]                        // Java, Sydney/Melbourne
    ];
    for (const [ux, uy, spread, cnt] of hubs) {
      const cx = ux * W, cy = uy * H;
      for (let i = 0; i < cnt; i++) {
        const x = Math.round(cx + (rng() - 0.5) * spread * 1.9);
        const y = Math.round(cy + (rng() - 0.5) * spread * 1.1);
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        if (maskData[(y * W + x) * 4] < 100) continue; // Only on real land!
        const r = 0.8 + Math.pow(rng(), 2) * 2.2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
        g.addColorStop(0, rng() < 0.7 ? 'rgba(255,218,125,0.98)' : 'rgba(255,246,210,0.95)');
        g.addColorStop(0.45, 'rgba(255,172,64,0.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  nightTex.wrapS = THREE.RepeatWrapping;

  // 5. Domain-Warped Swirling Cyclonic Cloud Layer (512x256 smooth filtered — zero ovals!)
  const cloudsTex = makeCanvasTex(512, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const cyclones = [
      [0.24, 0.34, 0.085, 1],
      [0.62, 0.27, 0.095, -1],
      [0.44, 0.68, 0.11, -1],
      [0.84, 0.58, 0.09, 1]
    ];
    for (let y = 0; y < h; y++) {
      const v = y / h;
      // Realistic ITCZ equatorial cloud belt + mid-latitude storm tracks
      const itcz = Math.exp(-Math.pow((v - 0.49) * 11, 2)) * 0.22;
      const midN = Math.exp(-Math.pow((v - 0.24) * 8, 2)) * 0.24;
      const midS = Math.exp(-Math.pow((v - 0.74) * 7, 2)) * 0.28;
      const drySub = -Math.exp(-Math.pow((v - 0.37) * 12, 2)) * 0.14 - Math.exp(-Math.pow((v - 0.63) * 12, 2)) * 0.10;
      const latBias = itcz + midN + midS + drySub;
      for (let x = 0; x < w; x++) {
        let u = x / w;
        let vv = v;
        for (const [cx, cy, cr, dir] of cyclones) {
          let du = u - cx;
          if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
          const dv = (vv - cy) * 0.6;
          const dist = Math.hypot(du, dv);
          if (dist < cr) {
            const k = Math.pow(1 - dist / cr, 1.8) * 2.8 * dir;
            const cs = Math.cos(k), sn = Math.sin(k);
            u = cx + du * cs - dv * sn;
            vv = cy + (du * sn + dv * cs) / 0.6;
          }
        }
        const wx = (pFbm2(u + 0.17, vv + 0.31, 6, 3) - 0.5) * 0.18;
        const wy = (pFbm2(u + 0.63, vv + 0.11, 6, 3) - 0.5) * 0.14;
        const n = pFbm2(u + wx, clamp(vv + wy, 0.01, 0.99), 10, 4) + latBias;
        const a = clamp((n - 0.56) / 0.25, 0, 1);
        const soft = a * a * (3 - 2 * a);
        const i = (y * w + x) * 4;
        d[i] = 248; d[i + 1] = 251; d[i + 2] = 255; d[i + 3] = Math.round(soft * 228);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  cloudsTex.wrapS = THREE.RepeatWrapping;

  markShared(albedoTex, specTex, nightTex, cloudsTex);
  _earthMaps = { albedoTex, specTex, nightTex, cloudsTex };
  return _earthMaps;
}

function getEarthNightTexture() { return getEarthMaps().nightTex; }
function getEarthCloudsTexture() { return getEarthMaps().cloudsTex; }
function getEarthSpecTexture() { return getEarthMaps().specTex; }

// ============================================================================
// High-Resolution Procedural Planetary Textures (NASA/ESA Photography Inspired!)
// ============================================================================
const PLANET_TEX_CACHE = new Map();

function paintCraters(ctx, w, h, rng, count, { minR = 2, maxR = 24, dark = 'rgba(20,18,22,0.34)', rim = 'rgba(255,252,246,0.28)', rays = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const cx = rng() * w, cy = h * 0.06 + rng() * h * 0.88;
    const r = minR + Math.pow(rng(), 2.3) * (maxR - minR);
    // Subtle dark ejecta apron / inner bowl shadow
    const g = ctx.createRadialGradient(cx + r * 0.18, cy + r * 0.18, r * 0.1, cx, cy, r);
    g.addColorStop(0, dark); g.addColorStop(0.75, 'rgba(0,0,0,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    // Crisp lit outer rim arc
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(0.8, r * 0.12);
    ctx.beginPath(); ctx.arc(cx - r * 0.07, cy - r * 0.07, r * 0.94, Math.PI * 0.85, Math.PI * 1.9); ctx.stroke();
    // Shadow arc on opposite side
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.7, r * 0.1);
    ctx.beginPath(); ctx.arc(cx + r * 0.05, cy + r * 0.05, r * 0.92, -0.1, Math.PI * 0.85); ctx.stroke();
    if (r > 13) {
      // Central rebound peak
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, r * 0.14, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let k = 0; k < rays; k++) {
    const cx = w * (0.2 + rng() * 0.65), cy = h * (0.25 + rng() * 0.55);
    const rr = 5 + rng() * 8;
    ctx.save();
    ctx.strokeStyle = 'rgba(240,244,252,0.22)';
    for (let j = 0; j < 18; j++) {
      const a = (j / 18) * Math.PI * 2 + rng() * 0.25;
      const len = 26 + rng() * 85;
      ctx.lineWidth = 0.8 + rng() * 1.8;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(248,250,255,0.65)';
    ctx.beginPath(); ctx.arc(cx, cy, rr * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function getPlanetTexture(id) {
  if (id === 'earth') return getEarthMaps().albedoTex;
  if (PLANET_TEX_CACHE.has(id)) return PLANET_TEX_CACHE.get(id);
  const rng = makeRng(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 17));
  const hi = ['mars', 'jupiter', 'saturn', 'pluto', 'venus', 'neptune', 'moon', 'mercury', 'europa'].includes(id);
  const W = hi ? 1024 : 512, H = hi ? 512 : 256;

  const tex = makeCanvasTex(W, H, (ctx, w, h) => {
    if (id === 'sun') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ff7700'); grad.addColorStop(0.5, '#ffcf48'); grad.addColorStop(1, '#ff6800');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() < 0.55 ? 'rgba(255,250,198,0.26)' : 'rgba(255,82,0,0.24)';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 3 + rng() * 16, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'mars') {
      // Viking/MRO realistic rust, ochre, butterscotch & dark basaltic highlands
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const northCap = v < 0.055 + (pFbm2(y * 0.01, 0.1, 8, 2) - 0.5) * 0.01;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const n1 = pFbm2(u, v, 6, 4);
          const n2 = pFbm2(u + 0.37, v + 0.19, 16, 3);
          const darkBelt = Math.exp(-Math.pow((v - 0.56) * 5.2, 2)) * smoothstepJS(0.42, 0.72, n1);
          // Acidalia dark plain (north), Syrtis Major wedge
          const syrtis = Math.exp(-Math.pow((u - 0.68) * 14, 2) - Math.pow((v - 0.44) * 8, 2));
          const acidalia = Math.exp(-Math.pow((u - 0.36) * 9, 2) - Math.pow((v - 0.24) * 10, 2));
          const tharsis = Math.exp(-Math.pow((u - 0.22) * 7, 2) - Math.pow((v - 0.48) * 6, 2));
          const darkK = clamp(darkBelt * 0.58 + syrtis * 0.55 + acidalia * 0.42, 0, 0.85);
          const dust = clamp(n1 * 0.6 + n2 * 0.4 + tharsis * 0.25, 0, 1);
          let r = lerp(198, 224, dust), g = lerp(96, 134, dust), b = lerp(52, 78, dust);
          r = lerp(r, 98, darkK); g = lerp(g, 46, darkK); b = lerp(b, 30, darkK);
          // Ragged sculpted polar ice caps with spiral troughs
          const capN = 0.052 + (n1 - 0.5) * 0.036 + Math.sin(u * 38 + v * 90) * 0.008;
          const capS = 0.954 + (n2 - 0.5) * 0.028;
          if (v < capN || v > capS) {
            const ic = v < capN ? clamp((capN - v) * 90, 0, 1) : clamp((v - capS) * 90, 0, 1);
            r = lerp(r, 244, ic * 0.92); g = lerp(g, 242, ic * 0.92); b = lerp(b, 240, ic * 0.92);
          }
          const i = (y * w + x) * 4;
          d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      // Iconic jagged Valles Marineris canyon rift (4,000 km scar!)
      ctx.save();
      const canyonPts = [[0.33,0.52],[0.38,0.51],[0.43,0.535],[0.48,0.545],[0.54,0.55],[0.59,0.525],[0.63,0.51]];
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(235,148,96,0.45)'; ctx.lineWidth = 18;
      ctx.beginPath(); canyonPts.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h)); ctx.stroke();
      ctx.strokeStyle = 'rgba(72,24,12,0.88)'; ctx.lineWidth = 9.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(38,11,5,0.85)'; ctx.lineWidth = 3.8; ctx.stroke();
      // Branching chasmata cracks
      for (const [bx, by, ex, ey] of [[0.42,0.53,0.45,0.495],[0.47,0.54,0.51,0.575],[0.53,0.55,0.56,0.515]]) {
        ctx.strokeStyle = 'rgba(62,20,10,0.75)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(bx*w, by*h); ctx.lineTo(ex*w, ey*h); ctx.stroke();
      }
      // Olympus Mons shield volcano + Tharsis Montes trio
      for (const [vx, vy, vr] of [[0.18,0.38,28],[0.24,0.42,13],[0.265,0.47,13],[0.29,0.52,14]]) {
        const g = ctx.createRadialGradient(vx*w, vy*h, vr*0.15, vx*w, vy*h, vr);
        g.addColorStop(0, 'rgba(92,32,16,0.88)');
        g.addColorStop(0.28, 'rgba(222,134,86,0.82)');
        g.addColorStop(0.85, 'rgba(176,82,46,0.55)');
        g.addColorStop(1, 'rgba(90,32,16,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(vx*w, vy*h, vr, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = 'rgba(84,28,14,0.5)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(vx*w, vy*h, vr * 0.88, 0, Math.PI*2); ctx.stroke();
      }
      // Hellas Basin bright pale dust floor
      const hg = ctx.createRadialGradient(0.75*w, 0.72*h, 4, 0.75*w, 0.72*h, 46);
      hg.addColorStop(0, 'rgba(228,158,112,0.55)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0.75*w, 0.72*h, 46, 0, Math.PI*2); ctx.fill();
      ctx.restore();
      paintCraters(ctx, w, h, rng, 190, { minR: 1.5, maxR: 14, dark: 'rgba(65,24,12,0.32)', rim: 'rgba(242,164,116,0.24)' });
    } else if (id === 'jupiter') {
      // Turbulent Juno/Hubble banded gas giant + swirling Great Red Spot + Oval BA
      const palette = [
        [0.00, [82, 92, 112]],   // North polar Juno blue-slate cyclones
        [0.10, [138, 128, 118]],
        [0.18, [186, 152, 118]],
        [0.24, [156, 98, 66]],   // N. Temperate Belt
        [0.31, [232, 214, 186]], // N. Tropical Zone
        [0.38, [168, 86, 48]],   // North Equatorial Belt (deep rust)
        [0.44, [202, 128, 82]],
        [0.50, [242, 229, 206]], // Bright creamy Equatorial Zone
        [0.57, [176, 82, 46]],   // South Equatorial Belt
        [0.64, [204, 124, 78]],
        [0.71, [234, 216, 188]], // S. Tropical Zone
        [0.78, [156, 110, 78]],  // S. Temperate Belt
        [0.86, [196, 174, 146]],
        [0.93, [120, 122, 134]],
        [1.00, [76, 88, 110]]    // South polar slate-blue
      ];
      const samplePal = t => {
        const c = clamp(t, 0, 1);
        for (let i = 0; i < palette.length - 1; i++) {
          const [t0, c0] = palette[i], [t1, c1] = palette[i + 1];
          if (c <= t1) {
            const k = (c - t0) / (t1 - t0);
            const s = k * k * (3 - 2 * k);
            return [lerp(c0[0], c1[0], s), lerp(c0[1], c1[1], s), lerp(c0[2], c1[2], s)];
          }
        }
        return palette[palette.length - 1][1];
      };
      const img = ctx.createImageData(w, h);
      const d = img.data;
      const gx = 0.62, gy = 0.635; // Great Red Spot center
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const turb1 = (pFbm2(u * 2.0, v * 5.0, 8, 4) - 0.5) * 0.048;
          const festoon = Math.sin(u * Math.PI * 26 + pNoise2(u * 12, v * 12, 12) * 4.5) * 0.011 * Math.exp(-Math.pow((v - 0.44) * 16, 2));
          // Deflect South Equatorial Belt bands around the Great Red Spot!
          let du = u - gx; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
          const dv = v - gy;
          const spotR = Math.hypot(du / 0.068, dv / 0.056);
          const deflect = Math.exp(-spotR * spotR * 0.7) * (dv >= 0 ? 0.035 : -0.035);
          const streak = (pFbm2(u * 4.0 + turb1 * 4.0, v * 14.0, 16, 3) - 0.5) * 0.14;
          let [r, g, b] = samplePal(v + turb1 + festoon + deflect);
          r += streak * 55; g += streak * 45; b += streak * 32;

          // Swirling Great Red Spot
          if (spotR < 1.25) {
            const ang = Math.atan2(dv / 0.056, du / 0.068) + (1.25 - spotR) * 4.6;
            const sw = 0.5 + 0.5 * Math.sin(ang * 3.0 + spotR * 12.0);
            if (spotR > 0.96) {
              // Pale cream collar hollow
              const ck = clamp(1 - (spotR - 0.96) / 0.29, 0, 1);
              r = lerp(r, 242, ck * 0.68); g = lerp(g, 224, ck * 0.68); b = lerp(b, 198, ck * 0.68);
            } else {
              const sk = smoothstepJS(0.98, 0.72, spotR);
              const sr = lerp(182, 224, sw) - (1 - spotR) * 28;
              const sg = lerp(62, 114, sw) - (1 - spotR) * 18;
              const sb = lerp(36, 68, sw) - (1 - spotR) * 12;
              r = lerp(r, sr, sk); g = lerp(g, sg, sk); b = lerp(b, sb, sk);
            }
          }
          // Subtle bluish-grey equatorial festoon plumes
          const fPlume = Math.exp(-Math.pow((v - 0.435) * 26, 2)) * clamp(Math.sin(u * Math.PI * 22 + turb1 * 40) - 0.55, 0, 1);
          r = lerp(r, 118, fPlume * 0.65); g = lerp(g, 134, fPlume * 0.65); b = lerp(b, 152, fPlume * 0.65);

          const i = (y * w + x) * 4;
          d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      // White anticyclonic storms & Oval BA
      for (const [ox, oy, rx, ry, col] of [
        [0.42, 0.73, 18, 10, '#f4e6d2'], [0.22, 0.74, 13, 7, '#f8efe2'],
        [0.78, 0.72, 12, 7, '#f5e8d6'], [0.34, 0.27, 14, 7, '#f0e2cc'],
        [0.52, 0.65, 11, 6, '#e6b892']
      ]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(ox*w, oy*h, rx, ry, 0, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = 'rgba(130,68,40,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      }
    } else if (id === 'saturn') {
      // Silky Cassini golden-champagne, honey, pale butterscotch & polar olive-teal hexagon tint
      const pal = [
        [0.00, [104, 122, 118]], [0.09, [142, 138, 118]], [0.18, [184, 162, 120]],
        [0.28, [212, 188, 140]], [0.38, [196, 168, 118]], [0.48, [242, 226, 186]],
        [0.56, [232, 212, 166]], [0.66, [198, 170, 120]], [0.78, [176, 152, 112]],
        [0.90, [138, 132, 114]], [1.00, [102, 116, 114]]
      ];
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const fineBand = Math.sin(v * 95) * 6 + Math.sin(v * 210) * 3;
        let c = [210, 188, 142];
        for (let i = 0; i < pal.length - 1; i++) {
          if (v <= pal[i + 1][0]) {
            const k = (v - pal[i][0]) / (pal[i + 1][0] - pal[i][0]);
            const s = k * k * (3 - 2 * k);
            c = [lerp(pal[i][1][0], pal[i + 1][1][0], s), lerp(pal[i][1][1], pal[i + 1][1][1], s), lerp(pal[i][1][2], pal[i + 1][1][2], s)];
            break;
          }
        }
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const n = (pFbm2(u * 2, v * 10, 8, 3) - 0.5) * 14;
          // North pole hexagon subtle banding near v < 0.09
          const hex = v < 0.09 ? Math.sin(u * Math.PI * 12) * 0.012 : 0;
          const hexTint = (v + hex < 0.068) ? 0.35 : 0;
          const i = (y * w + x) * 4;
          d[i] = clamp(lerp(c[0] + fineBand + n, 92, hexTint), 0, 255);
          d[i + 1] = clamp(lerp(c[1] + fineBand * 0.9 + n * 0.9, 130, hexTint), 0, 255);
          d[i + 2] = clamp(lerp(c[2] + fineBand * 0.7 + n * 0.7, 136, hexTint), 0, 255);
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    } else if (id === 'uranus') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#c2f7fc'); grad.addColorStop(0.22, '#92e8f2');
      grad.addColorStop(0.55, '#68cfde'); grad.addColorStop(0.85, '#52b9cc'); grad.addColorStop(1, '#79d4e3');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(225,252,255,0.09)' : 'rgba(35,120,145,0.07)';
        ctx.fillRect(0, (i / 16) * h, w, h / 22);
      }
    } else if (id === 'neptune') {
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const band = Math.sin(v * 34) * 14 + Math.cos(v * 14) * 18;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const turb = (pFbm2(u * 2, v * 8, 8, 3) - 0.5) * 26;
          let r = 34 + band * 0.45 + turb * 0.35;
          let g = 82 + band * 0.9 + turb * 0.65;
          let b = 212 + band * 1.1 + turb * 0.6;
          // Great Dark Spot
          let du = u - 0.46; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
          const sr = Math.hypot(du / 0.065, (v - 0.60) / 0.052);
          if (sr < 1.0) {
            const k = smoothstepJS(1.0, 0.35, sr);
            r = lerp(r, 14, k * 0.8); g = lerp(g, 34, k * 0.78); b = lerp(b, 128, k * 0.72);
          }
          const i = (y * w + x) * 4;
          d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      // Bright high-altitude methane cirrus streaks + GDS companion cloud
      ctx.fillStyle = 'rgba(218,242,255,0.72)';
      ctx.beginPath(); ctx.ellipse(0.47 * w, 0.648 * h, 42, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 38; i++) {
        const cx = rng() * w, cy = h * 0.14 + rng() * h * 0.72;
        const rx = 22 + rng() * 88, ry = 1.6 + rng() * 3.8;
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
        g.addColorStop(0, 'rgba(220,244,255,0.52)'); g.addColorStop(1, 'rgba(220,244,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'pluto') {
      // New Horizons accurate true-color palette: Cthulhu Macula dark whale + creamy Tombaugh Regio heart!
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const n1 = pFbm2(u, v, 8, 4);
          const n2 = pFbm2(u + 0.41, v + 0.27, 20, 3);
          let r = lerp(172, 218, n1), g = lerp(146, 188, n1), b = lerp(128, 166, n1);
          // Warm ochre Lowell Regio north pole
          const north = smoothstepJS(0.28, 0.04, v);
          r = lerp(r, 214, north * 0.45); g = lerp(g, 184, north * 0.42); b = lerp(b, 148, north * 0.45);
          // Cthulhu Macula rich dark reddish-maroon equatorial belt
          const whale = Math.exp(-Math.pow((v - 0.58 + (n1 - 0.5) * 0.12) * 6.8, 2)) *
                        smoothstepJS(0.06, 0.18, u) * smoothstepJS(0.56, 0.44, u);
          const whaleK = clamp(whale * (0.7 + n2 * 0.55), 0, 0.94);
          r = lerp(r, 92, whaleK); g = lerp(g, 44, whaleK); b = lerp(b, 36, whaleK);
          // Krun Macula east dark patch
          const krun = Math.exp(-Math.pow((u - 0.82) * 10, 2) - Math.pow((v - 0.59) * 9, 2));
          r = lerp(r, 108, krun * 0.65); g = lerp(g, 58, krun * 0.65); b = lerp(b, 48, krun * 0.65);
          const i = (y * w + x) * 4;
          d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      // Iconic Tombaugh Regio Heart Glacier (Sputnik Planitia left smooth lobe + textured east lobe)
      const hx = w * 0.64, hy = h * 0.49;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy + 86);
      ctx.bezierCurveTo(hx - 118, hy + 14, hx - 92, hy - 86, hx - 4, hy - 34);
      ctx.bezierCurveTo(hx + 84, hy - 82, hx + 112, hy + 8, hx - 6, hy + 86);
      ctx.closePath();
      const hg = ctx.createRadialGradient(hx - 24, hy, 12, hx, hy, 110);
      hg.addColorStop(0, '#fcf7f2'); hg.addColorStop(0.58, '#f0e4d8'); hg.addColorStop(1, '#d8c4b4');
      ctx.fillStyle = hg; ctx.fill();
      ctx.clip();
      // Subtle polygonal nitrogen-ice convection cells inside Sputnik Planitia
      ctx.strokeStyle = 'rgba(186,168,154,0.34)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 42; i++) {
        const px = hx - 85 + rng() * 110, py = hy - 55 + rng() * 125;
        ctx.beginPath(); ctx.ellipse(px, py, 9 + rng() * 12, 7 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      paintCraters(ctx, w, h, rng, 110, { minR: 2, maxR: 12, dark: 'rgba(55,28,22,0.28)', rim: 'rgba(244,232,222,0.25)' });
    } else if (id === 'venus' || id === 'titan') {
      const img = ctx.createImageData(w, h);
      const d = img.data;
      const isTitan = id === 'titan';
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const eq = 1 - Math.abs(v - 0.5) * 2;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          // Iconic Mariner 10 / Akatsuki Y-shaped chevron cloud wave on Venus!
          const chevron = isTitan ? 0 : Math.cos((u * 2.0 + Math.abs(v - 0.5) * 1.45) * Math.PI * 2) * 0.22 * eq;
          const n1 = pFbm2(u + Math.abs(v - 0.5) * 0.28, v * 3.0, 6, 4);
          const n2 = pFbm2(u * 2.0, v * 6.0, 12, 3);
          const k = clamp(n1 * 0.65 + n2 * 0.35 + chevron, 0, 1);
          let r, g, b;
          if (isTitan) {
            const poleHood = smoothstepJS(0.18, 0.0, v) * 0.42;
            r = lerp(lerp(186, 228, k), 118, poleHood);
            g = lerp(lerp(116, 162, k), 78, poleHood);
            b = lerp(lerp(36, 72, k), 42, poleHood);
          } else {
            r = lerp(208, 248, k); g = lerp(164, 224, k); b = lerp(96, 162, k);
          }
          const i = (y * w + x) * 4;
          d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    } else if (id === 'europa' || id === 'enceladus') {
      const isEur = id === 'europa';
      ctx.fillStyle = isEur ? '#e6eff5' : '#edf7ff';
      ctx.fillRect(0, 0, w, h);
      // Subtle mottled icy plains & reddish chaos terrain (Conamara Chaos on Europa)
      for (let i = 0; i < 65; i++) {
        const cx = rng() * w, cy = rng() * h, r = 18 + rng() * 68;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        g.addColorStop(0, isEur
          ? (rng() < 0.45 ? 'rgba(176,120,86,0.34)' : 'rgba(205,222,235,0.35)')
          : 'rgba(142,204,242,0.28)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
      // Crisp crisscrossing double-ridge tectonic lineae fractures!
      for (let i = 0; i < (isEur ? 92 : 42); i++) {
        const x1 = rng() * w, y1 = rng() * h;
        const ang = rng() * Math.PI * 2;
        const len = 80 + rng() * 280;
        const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
        const mx = (x1 + x2) * 0.5 + (rng() - 0.5) * 65, my = (y1 + y2) * 0.5 + (rng() - 0.5) * 45;
        ctx.strokeStyle = isEur ? 'rgba(148,76,48,0.62)' : 'rgba(68,164,232,0.68)';
        ctx.lineWidth = 1.4 + rng() * 2.6;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        ctx.strokeStyle = 'rgba(244,250,255,0.52)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    } else if (id === 'mercury' || id === 'moon' || id === 'ceres' || id === 'charon' || id === 'ganymede' || id === 'titania') {
      const baseMap = {
        mercury: [148, 141, 132], moon: [194, 198, 206], ceres: [108, 112, 120],
        charon: [158, 152, 148], ganymede: [152, 142, 130], titania: [168, 174, 184]
      };
      const darkMap = {
        mercury: [88, 84, 80], moon: [88, 94, 108], ceres: [64, 68, 74],
        charon: [96, 62, 54], ganymede: [88, 78, 68], titania: [112, 118, 128]
      };
      const bc = baseMap[id] || [168, 172, 180], dc = darkMap[id] || [95, 98, 108];
      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const n = pFbm2(u, v, 7, 4);
          const fine = pFbm2(u + 0.5, v + 0.2, 24, 2);
          let k = smoothstepJS(0.36, 0.72, n);
          if (id === 'charon' && v < 0.24) k = clamp(k - (0.24 - v) * 3.8, 0, 1); // Mordor Macula reddish north pole!
          const g = (fine - 0.5) * 28;
          const i = (y * w + x) * 4;
          d[i] = clamp(lerp(dc[0], bc[0], k) + g, 0, 255);
          d[i + 1] = clamp(lerp(dc[1], bc[1], k) + g, 0, 255);
          d[i + 2] = clamp(lerp(dc[2], bc[2], k) + g, 0, 255);
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      if (id === 'moon') {
        // Recognizable lunar basalt maria (Imbrium, Serenitatis, Tranquillitatis, Procellarum, Crisium)
        for (const [mx, my, rx, ry] of [[0.42,0.34,74,56],[0.54,0.36,52,44],[0.59,0.48,58,42],[0.34,0.46,78,84],[0.67,0.42,26,22]]) {
          const g = ctx.createRadialGradient(mx*w, my*h, 8, mx*w, my*h, rx);
          g.addColorStop(0, 'rgba(66,72,84,0.72)'); g.addColorStop(0.75, 'rgba(76,82,94,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(mx*w, my*h, rx, ry, 0.15, 0, Math.PI*2); ctx.fill();
        }
      }
      if (id === 'mercury') {
        // Caloris Basin warm tan interior
        const cg = ctx.createRadialGradient(0.45*w, 0.36*h, 6, 0.45*w, 0.36*h, 68);
        cg.addColorStop(0, 'rgba(188,166,136,0.58)'); cg.addColorStop(0.85, 'rgba(130,118,104,0.28)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0.45*w, 0.36*h, 68, 0, Math.PI*2); ctx.fill();
      }
      paintCraters(ctx, w, h, rng, hi ? 260 : 120, { minR: 1.5, maxR: hi ? 22 : 14, rays: (id === 'moon' || id === 'mercury') ? 4 : 0 });
      if (id === 'ceres') {
        // Dazzling Occator Crater sodium-carbonate salt faculae!
        ctx.fillStyle = 'rgba(36,40,48,0.72)'; ctx.beginPath(); ctx.arc(w * 0.52, h * 0.44, 22, 0, Math.PI * 2); ctx.fill();
        const sg = ctx.createRadialGradient(w * 0.52, h * 0.44, 1, w * 0.52, h * 0.44, 14);
        sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#d8fbff'); sg.addColorStop(1, 'rgba(216,251,255,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(w * 0.52, h * 0.44, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2feff'; ctx.beginPath(); ctx.arc(w * 0.555, h * 0.46, 3.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'io') {
      ctx.fillStyle = '#ebd44e'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 85; i++) {
        ctx.fillStyle = rng() < 0.4 ? 'rgba(217,114,30,0.65)' : rng() < 0.72 ? 'rgba(168,186,58,0.5)' : 'rgba(250,244,200,0.6)';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 6 + rng() * 24, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 18; i++) {
        const cx = rng() * w, cy = rng() * h, r = 3 + rng() * 6;
        ctx.fillStyle = '#24140a'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,140,40,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      }
    } else if (id === 'haumea') {
      ctx.fillStyle = '#e6f1fa'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = 'rgba(176,208,236,0.32)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 18 + rng() * 44, 8 + rng() * 16, 0, 0, Math.PI * 2); ctx.fill();
      }
      const rg = ctx.createRadialGradient(w * 0.54, h * 0.48, 4, w * 0.54, h * 0.48, 48);
      rg.addColorStop(0, '#9e382b'); rg.addColorStop(0.7, 'rgba(164,66,52,0.75)'); rg.addColorStop(1, 'rgba(164,66,52,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.48, 52, 32, 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'makemake') {
      ctx.fillStyle = '#b45e3e'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 75; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(110,44,24,0.42)' : 'rgba(234,174,132,0.34)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 16 + rng() * 46, 10 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      paintCraters(ctx, w, h, rng, 65, { minR: 2, maxR: 11, dark: 'rgba(65,24,14,0.3)', rim: 'rgba(244,196,158,0.25)' });
    } else if (id === 'eris') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.5, '#e8f1fc'); grad.addColorStop(1, '#cfddf0');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      paintCraters(ctx, w, h, rng, 85, { minR: 2, maxR: 13, dark: 'rgba(130,152,186,0.26)', rim: 'rgba(255,255,255,0.78)' });
    } else {
      // Triton & other icy moons (cantaloupe terrain!)
      ctx.fillStyle = '#cbbdc9'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(116,96,120,0.28)' : 'rgba(244,234,236,0.32)';
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 4 + rng() * 14, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  PLANET_TEX_CACHE.set(id, tex);
  markShared(tex);
  return tex;
}

function smoothstepJS(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

const RING_TEX_CACHE = new Map();
function makeRingTexture(faint = false) {
  const key = faint ? 'faint' : 'saturn';
  if (RING_TEX_CACHE.has(key)) return RING_TEX_CACHE.get(key);
  const tex = makeCanvasTex(1024, 16, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      let alpha = 0;
      let r = 236, g = 216, b = 176;
      if (faint) {
        const fine = 0.7 + 0.3 * Math.sin(t * 240);
        if ((t > 0.12 && t < 0.19) || (t > 0.42 && t < 0.50) || (t > 0.66 && t < 0.78) || (t > 0.88 && t < 0.94)) {
          alpha = 0.42 * fine;
        } else {
          alpha = 0.04;
        }
        r = 172; g = 236; b = 248;
      } else {
        const rills = Math.sin(t * 190) * 0.06 + Math.sin(t * 470) * 0.04 + Math.cos(t * 95) * 0.05;
        if (t < 0.04) { alpha = 0; }
        else if (t < 0.18) {
          // C (Crepe) dusky inner ring
          alpha = lerp(0.06, 0.28, (t - 0.04) / 0.14) + rills * 0.4;
          r = 166; g = 152; b = 134;
        } else if (t < 0.545) {
          // Bright dense B ring with delicate icy ringlets
          const bProfile = 0.72 + 0.24 * Math.sin(((t - 0.18) / 0.365) * Math.PI);
          alpha = clamp(bProfile + rills, 0.45, 0.97);
          const warm = 0.5 + 0.5 * Math.sin(t * 140);
          r = lerp(228, 250, warm); g = lerp(206, 232, warm); b = lerp(164, 196, warm);
        } else if (t < 0.615) {
          // Crisp dark Cassini Division!
          alpha = 0.035; r = 80; g = 72; b = 64;
        } else if (t < 0.865) {
          // A Ring with Encke Gap at ~0.815
          if (t > 0.808 && t < 0.824) { alpha = 0.03; }
          else {
            alpha = clamp(0.66 + rills * 0.85, 0.42, 0.82);
            r = 216; g = 198; b = 168;
          }
        } else if (t < 0.905) {
          alpha = 0.015; // Roche Division
        } else if (t < 0.935) {
          alpha = 0.44; r = 238; g = 228; b = 208; // Narrow F Ring
        }
      }
      ctx.fillStyle = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${clamp(alpha, 0, 1).toFixed(3)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
  RING_TEX_CACHE.set(key, tex);
  markShared(tex);
  return tex;
}

// ============================================================================
// Particle FX Textures & Optical Flare Assets
// ============================================================================
const TEX_STAR = makeCanvasTex(64, 64, ctx => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.88)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});
const TEX_DOT = TEX_STAR;
const TEX_SPARK = makeCanvasTex(64, 64, ctx => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 26);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(210,242,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  // Delicate 4-point star diffraction spike
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(32, 32, 28, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(32, 32, 1.8, 28, 0, 0, Math.PI * 2); ctx.fill();
});
const TEX_CORONA = makeCanvasTex(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,252,224,0.96)');
  g.addColorStop(0.28, 'rgba(255,186,68,0.52)');
  g.addColorStop(0.65, 'rgba(255,108,28,0.14)');
  g.addColorStop(1, 'rgba(255,80,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
const TEX_SHADOW = makeCanvasTex(128, 128, ctx => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.66)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
const TEX_FLARE_STREAK = makeCanvasTex(256, 32, ctx => {
  const g = ctx.createLinearGradient(0, 16, 256, 16);
  g.addColorStop(0, 'rgba(255,210,120,0)');
  g.addColorStop(0.35, 'rgba(255,222,155,0.22)');
  g.addColorStop(0.5, 'rgba(255,248,225,0.95)');
  g.addColorStop(0.65, 'rgba(255,222,155,0.22)');
  g.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 10, 256, 12);
});
markShared(TEX_STAR, TEX_SPARK, TEX_CORONA, TEX_SHADOW, TEX_FLARE_STREAK);

const FX_SHAPES = { star: TEX_SPARK, dot: TEX_DOT };
const RAINBOW_COSMIC = [0x8ee8ff, 0xffe49e, 0xc8d8ff, 0xa8f5dc, 0xffd0b0];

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
