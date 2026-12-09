// ============================================================================
// 02c-planet-shaders.js — v3 procedural planet rendering.
// Every world is shaded per pixel from 3D simplex noise sampled on the unit
// sphere (no texture seams, crisp at any distance): Earth continents with
// specular oceans, night-side city lights and a swirling cloud shell; Mars
// canyons, Olympus Mons and polar caps; turbulent Jupiter bands with a
// swirling Great Red Spot; golden Saturn with its hexagon and the ring shadow;
// Pluto's heart; Europa's lineae; a granulated Sun with a streamer corona.
// Rings receive the planet's shadow. One program per world style.
// ============================================================================

// Shared sun light for space bodies: xyz = position (w = 1) or direction (w = 0).
const PLANET_SUN = { value: new THREE.Vector4(0, 0, 0, 1) };

const GLSL_NOISE = `
vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p, int oct){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    v += a * snoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return v;
}
vec3 hash33(vec3 p){
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// Bowl-and-rim impact craters from a jittered 3D cell grid.
float craters(vec3 p, float density){
  vec3 i = floor(p), f = fract(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = hash33(i + g);
    if (o.y > density) continue;
    float r = 0.22 + 0.22 * o.x;
    float d = length(g + o * 0.7 + 0.15 - f) / r;
    if (d > 1.6) continue;
    float bowl = smoothstep(1.0, 0.0, d);
    float crRim = (d - 1.0) * 4.5;
    h += -bowl * bowl * 0.9 + exp(-crRim * crRim) * 0.4;
  }
  return h;
}
vec3 perturbN(vec3 pos, vec3 N, float h, float k){
  vec3 dpx = dFdx(pos), dpy = dFdy(pos);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * N - k * grad);
}
vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
`;

const PLANET_VERT = `
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
varying vec3 vCenterW; varying vec3 vAxisW; varying float vScaleW; // modelMatrix is vertex-only in three.js
void main() {
  vObj = position;
  vCenterW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vAxisW = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  vScaleW = length(modelMatrix[0].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Per-style surface functions. Each sets albedo, h (relief), bumpK, specMask, emissive.
const PLANET_STYLE_GLSL = `
#ifdef S_EARTH
  vec3 q = p * 1.55;
  vec3 w = vec3(fbm(q * 1.1 + 3.1, 3), fbm(q * 1.1 + 7.7, 3), fbm(q * 1.1 + 1.3, 3));
  float c = fbm(q + w * 0.6, OCT) + 0.04;
  float lat = abs(p.y);
  float land = smoothstep(0.0, 0.012, c);
  float hgt = max(c, 0.0);
  float n2 = snoise(p * 9.0) * 0.5 + 0.5;
  float desert = smoothstep(0.17, 0.02, abs(lat - 0.36 + snoise(p * 3.0) * 0.08)) * smoothstep(0.25, 0.6, n2);
  vec3 lc = mix(vec3(0.07, 0.20, 0.06), vec3(0.18, 0.30, 0.09), smoothstep(0.25, 0.75, n2));
  lc = mix(lc, vec3(0.62, 0.46, 0.24), desert);
  lc = mix(lc, vec3(0.28, 0.27, 0.21), smoothstep(0.52, 0.7, lat));
  lc = mix(lc, vec3(0.36, 0.30, 0.23), smoothstep(0.14, 0.32, hgt));
  float ice = smoothstep(0.80, 0.86, lat + snoise(p * 6.0) * 0.05);
  vec3 oc = mix(vec3(0.02, 0.11, 0.34), vec3(0.06, 0.32, 0.56), smoothstep(-0.16, 0.0, c));
  albedo = mix(oc, lc, land);
  albedo = mix(albedo, vec3(0.86, 0.9, 0.96), ice);
  specMask = (1.0 - land) * (1.0 - ice);
  h = land * hgt * 0.7;
  bumpK = 0.35;
  float city = smoothstep(0.55, 0.9, snoise(p * 42.0) * 0.5 + 0.5) * smoothstep(0.45, 0.8, snoise(p * 6.0 + 2.0) * 0.5 + 0.5);
  emissive = vec3(1.0, 0.6, 0.22) * city * land * (1.0 - ice) * (1.0 - desert * 0.8) * 2.2;
#endif

#ifdef S_MARS
  float n1 = fbm(p * 2.2, OCT);
  float n2 = fbm(p * 6.0 + 4.0, 3);
  albedo = mix(vec3(0.58, 0.23, 0.09), vec3(0.80, 0.42, 0.19), smoothstep(-0.2, 0.5, n2));
  float darkReg = smoothstep(0.02, 0.32, fbm(p * 1.25 + 11.0, 5)) * smoothstep(0.75, 0.25, abs(p.y));
  albedo = mix(albedo, vec3(0.28, 0.13, 0.07), darkReg * 0.65);
  float lon = atan(p.z, p.x);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float vmt = (lat + 0.14 + snoise(p * 9.0) * 0.025) / 0.022;
  float vm = exp(-vmt * vmt) * smoothstep(1.0, 0.55, abs(lon - 0.55));
  albedo = mix(albedo, vec3(0.22, 0.09, 0.05), vm * 0.78);
  vec3 om = normalize(vec3(cos(0.32) * cos(-1.25), sin(0.32), cos(0.32) * sin(-1.25)));
  float od = acos(clamp(dot(p, om), -1.0, 1.0));
  float omh = smoothstep(0.17, 0.0, od);
  albedo = mix(albedo, vec3(0.72, 0.38, 0.18), omh * 0.45);
  albedo = mix(albedo, vec3(0.28, 0.12, 0.07), smoothstep(0.022, 0.008, od));
  float cap = smoothstep(0.87, 0.905, abs(p.y) + snoise(p * 7.0) * 0.03 + (p.y > 0.0 ? 0.0 : 0.025));
  albedo = mix(albedo, vec3(0.92, 0.9, 0.88), cap);
  h = n1 * 0.25 - vm * 0.9 + omh * omh * 1.4 + craters(p * 8.0, 0.4) * 0.3 + craters(p * 19.0, 0.35) * 0.14;
  bumpK = 0.45;
#endif

#ifdef S_VENUS
  float t = uTime * 0.012;
  vec3 q = p * vec3(2.2, 4.5, 2.2);
  float sw = fbm(q + vec3(t, 0.0, 0.0) + fbm(q * 1.4 + 3.0, 3) * 0.8, OCT);
  float y = abs(p.y);
  float vee = smoothstep(0.35, 0.0, abs(y * 1.6 - (p.x * 0.5 + 0.5) * 0.6 - sw * 0.25));
  albedo = mix(vec3(0.62, 0.45, 0.22), vec3(0.86, 0.74, 0.50), smoothstep(-0.35, 0.45, sw));
  albedo = mix(albedo, vec3(0.48, 0.34, 0.17), vee * 0.35);
#endif

#ifdef S_JUPITER
  float t = uTime;
  float lon = atan(p.z, p.x);
  vec2 e = vec2((lon - 0.6) / 0.22, (p.y + 0.37) / 0.095);
  float er = length(e);
  vec3 sp = p;
  if (er < 1.8) {
    float a = (1.8 - er) * 2.6 + t * 0.15;
    float ca = cos(a), sa = sin(a);
    vec2 r = vec2(e.x * ca - e.y * sa, e.x * sa + e.y * ca);
    sp = vec3(r.x * 0.22, r.y * 0.095 - 0.37, 0.0) + p * 0.15;
  }
  float flow = t * 0.02 * sin(p.y * 22.0);
  float turb = fbm(vec3(sp.x * 3.2 + flow, sp.y * 15.0, sp.z * 3.2 - flow) , OCT);
  float band = p.y * 9.5 + turb * 0.42 + snoise(p * vec3(2.0, 32.0, 2.0)) * 0.05;
  float b = sin(band * 3.14159) * 0.5 + 0.5;
  float b2 = sin(band * 1.73 + 1.3) * 0.5 + 0.5;
  albedo = mix(vec3(0.42, 0.23, 0.12), vec3(0.88, 0.78, 0.62), smoothstep(0.15, 0.85, b));
  albedo = mix(albedo, vec3(0.72, 0.38, 0.18), b2 * 0.38 * (1.0 - b));
  float eddy = smoothstep(0.62, 0.8, snoise(vec3(sp.x * 9.0, sp.y * 30.0, sp.z * 9.0)));
  albedo = mix(albedo, vec3(0.95, 0.92, 0.87), eddy * 0.55);
  albedo = mix(albedo, vec3(0.46, 0.43, 0.42), smoothstep(0.72, 0.96, abs(p.y)));
  float grs = smoothstep(1.05, 0.7, er);
  vec3 grsCol = mix(vec3(0.66, 0.21, 0.09), vec3(0.88, 0.46, 0.24), turb * 0.8 + 0.5);
  albedo = mix(albedo, grsCol, grs);
  albedo = mix(albedo, vec3(0.88, 0.80, 0.66), smoothstep(1.45, 1.1, er) * smoothstep(0.9, 1.12, er) * 0.55);
  h = turb * 0.2;
  bumpK = 0.15;
#endif

#ifdef S_SATURN
  float t = uTime;
  float turb = fbm(vec3(p.x * 2.5 + t * 0.01, p.y * 12.0, p.z * 2.5), OCT);
  float band = p.y * 7.5 + turb * 0.22;
  float b = sin(band * 3.14159) * 0.5 + 0.5;
  albedo = mix(vec3(0.64, 0.51, 0.30), vec3(0.92, 0.83, 0.60), smoothstep(0.1, 0.9, b));
  albedo = mix(albedo, vec3(0.78, 0.64, 0.40), (sin(band * 0.9) * 0.5 + 0.5) * 0.3);
  float r = length(p.xz);
  float ang = atan(p.z, p.x);
  float hx = 0.36 / cos(mod(ang + t * 0.01, 1.0472) - 0.5236);
  float hexEdge = smoothstep(0.035, 0.0, abs(r - hx * 0.82)) * step(0.0, p.y);
  albedo = mix(albedo, vec3(0.36, 0.40, 0.42), smoothstep(0.86, 0.97, p.y) * 0.8);
  albedo = mix(albedo, vec3(0.30, 0.28, 0.22), hexEdge * 0.7);
#endif

#ifdef S_ICEGIANT
  float t = uTime;
  float turb = fbm(vec3(p.x * 2.2 + t * 0.015, p.y * 9.0, p.z * 2.2), OCT);
  float band = p.y * uBandK + turb * 0.3;
  float b = sin(band * 3.14159) * 0.5 + 0.5;
  albedo = mix(uColB, uColA, smoothstep(0.05, 0.95, b));
  albedo = mix(albedo, uColA * 1.25, smoothstep(0.7, 0.98, abs(p.y)) * 0.6);
  float lon = atan(p.z, p.x);
  vec2 e = vec2((lon + 1.0) / 0.2, (p.y + 0.36) / 0.1);
  float er = length(e);
  albedo = mix(albedo, uColB * 0.35, smoothstep(1.0, 0.6, er) * uSpot);
  float streak = smoothstep(0.6, 0.85, snoise(vec3(p.x * 4.0 + t * 0.03, p.y * 40.0, p.z * 4.0))) * smoothstep(0.55, 0.2, abs(p.y + 0.15));
  albedo = mix(albedo, vec3(0.92, 0.96, 1.0), streak * uSpot * 0.8);
  albedo = mix(albedo, vec3(0.9, 0.95, 1.0), smoothstep(1.6, 1.2, length(e - vec2(0.0, -1.9))) * uSpot * 0.6);
#endif

#ifdef S_PLUTO
  float n = fbm(p * 3.0, OCT);
  albedo = mix(vec3(0.52, 0.41, 0.32), vec3(0.74, 0.62, 0.51), smoothstep(-0.3, 0.4, n));
  float lon = atan(p.z, p.x);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float cth = smoothstep(0.15, -0.05, abs(lat + 0.12 + snoise(p * 4.0) * 0.08) - 0.12) * smoothstep(1.6, 0.4, abs(lon + 1.35));
  albedo = mix(albedo, vec3(0.24, 0.11, 0.07), cth * 0.85);
  vec2 hp = vec2((lon - 0.25) * cos(lat), lat - 0.05) / 0.5;
  hp.y = -hp.y + 0.85;
  hp.x += snoise(p * 5.0) * 0.04;
  vec2 hq = vec2(abs(hp.x), hp.y);
  float hd;
  if (hq.y + hq.x > 1.0) hd = length(hq - vec2(0.25, 0.75)) - 0.35355;
  else hd = sqrt(min(dot(hq - vec2(0.0, 1.0), hq - vec2(0.0, 1.0)), dot(hq - 0.5 * max(hq.x + hq.y, 0.0), hq - 0.5 * max(hq.x + hq.y, 0.0)))) * sign(hq.x - hq.y);
  float heart = smoothstep(0.04, -0.03, hd);
  float cells = smoothstep(0.9, 0.97, 1.0 - abs(snoise(p * 14.0))) * step(hp.x, 0.0);
  albedo = mix(albedo, vec3(0.93, 0.88, 0.82) - cells * 0.12, heart);
  h = n * 0.3 * (1.0 - heart) + craters(p * 9.0, 0.3) * 0.2 * (1.0 - heart);
  bumpK = 0.35;
#endif

#ifdef S_EUROPA
  float n = fbm(p * 3.0, OCT);
  albedo = mix(uColA * 0.85, uColA, smoothstep(-0.4, 0.4, n));
  float chaos = smoothstep(0.15, 0.45, fbm(p * 2.0 + 5.0, 4));
  albedo = mix(albedo, uColB * 1.4, chaos * 0.45);
  float l1 = 1.0 - abs(snoise(p * vec3(2.5, 5.0, 2.5) + 1.0));
  float l2 = 1.0 - abs(snoise(p * vec3(5.0, 2.5, 4.0) + 7.0));
  float l3 = 1.0 - abs(snoise(p * 9.0 + 13.0));
  float lines = max(max(smoothstep(0.975, 0.995, l1), smoothstep(0.98, 0.996, l2)), smoothstep(0.985, 0.998, l3) * 0.7);
  albedo = mix(albedo, uColB, lines * uSpot);
  float tiger = (1.0 - uSpot) * smoothstep(-0.55, -0.8, p.y) * smoothstep(0.9, 0.99, 1.0 - abs(sin(p.x * 18.0 + snoise(p * 4.0) * 1.5)));
  albedo = mix(albedo, vec3(0.25, 0.55, 0.75), tiger);
  h = -lines * 0.25 + n * 0.08;
  bumpK = 0.3;
  specMask = 0.25;
#endif

#ifdef S_IO
  float n = fbm(p * 3.0, OCT);
  albedo = mix(vec3(0.62, 0.52, 0.12), vec3(0.85, 0.78, 0.36), smoothstep(-0.3, 0.4, n));
  albedo = mix(albedo, vec3(0.70, 0.32, 0.08), smoothstep(0.25, 0.55, fbm(p * 2.0 + 9.0, 4)) * 0.6);
  float v = snoise(p * 7.0);
  albedo = mix(albedo, vec3(0.05, 0.03, 0.02), smoothstep(0.72, 0.8, v));
  albedo = mix(albedo, vec3(0.65, 0.18, 0.06), smoothstep(0.55, 0.62, v) * smoothstep(0.82, 0.7, v) * 0.7);
  emissive = vec3(1.4, 0.4, 0.08) * smoothstep(0.83, 0.88, v);
  albedo = mix(albedo, vec3(0.75, 0.75, 0.65), smoothstep(0.8, 0.95, abs(p.y)) * 0.5);
#endif

#ifdef S_TITAN
  float n = fbm(vec3(p.x * 2.0, p.y * 6.0, p.z * 2.0) + uTime * 0.004, OCT);
  albedo = mix(vec3(0.64, 0.38, 0.12), vec3(0.84, 0.56, 0.22), smoothstep(-0.4, 0.4, n));
  albedo = mix(albedo, vec3(0.40, 0.22, 0.07), smoothstep(0.3, 0.0, abs(p.y)) * 0.25);
#endif

#ifdef S_ROCKY
  float n = fbm(p * 2.4 + uSeed, OCT);
  float maria = smoothstep(0.08, 0.28, fbm(p * 1.2 + uSeed * 1.7, 4)) * uMaria;
  albedo = mix(uColA * (0.85 + n * 0.3), uColB, maria);
  float cr = craters(p * 6.0 + uSeed, 0.55) * 0.55 + craters(p * 14.0 + uSeed, 0.5) * 0.3 + craters(p * 30.0, 0.45) * 0.14;
  albedo *= 1.0 + cr * 0.18 * uCrater;
  float spot = smoothstep(uSpotSize, uSpotSize * 0.45, acos(clamp(dot(p, uSpotDir), -1.0, 1.0)));
  albedo = mix(albedo, uSpotCol, spot);
  h = (cr * uCrater + n * 0.35) * (1.0 - maria * 0.6);
  bumpK = 0.42;
  specMask = uIceSpec;
#endif
`;

const PLANET_FRAG = `
uniform vec4 uSun;
uniform vec4 uEclipse;
uniform float uTime;
uniform vec3 uAtmo; uniform float uAtmoStr; uniform float uRadius;
uniform vec3 uColA; uniform vec3 uColB; uniform float uBandK; uniform float uSpot;
uniform float uMaria; uniform float uCrater; uniform float uSeed; uniform float uIceSpec;
uniform vec3 uSpotDir; uniform vec3 uSpotCol; uniform float uSpotSize;
#ifdef S_SATURN
uniform sampler2D uRingTex; uniform vec2 uRingR;
#endif
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vCenterW; varying vec3 vAxisW; varying float vScaleW;
${GLSL_NOISE}
void main() {
  vec3 p = normalize(vObj);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = sunDirAt(uSun, vWorldPos);
  vec3 albedo = vec3(0.5);
  float h = 0.0, bumpK = 0.0, specMask = 0.0;
  vec3 emissive = vec3(0.0);
  ${PLANET_STYLE_GLSL}
  vec3 Nb = bumpK > 0.0 ? perturbN(vWorldPos, N, h, bumpK * uRadius * 0.12) : N;
  float ndlG = dot(N, L);
  float day = smoothstep(-0.18, 0.26, ndlG);
  float diffWrap = max((dot(Nb, L) + 0.18) / 1.18, 0.0);
  float diff = diffWrap * day;
  float shadow = 1.0;
#ifdef S_SATURN
  vec3 C = vCenterW;
  vec3 rn = normalize(vAxisW);
  float R = vScaleW;
  float dn = dot(L, rn);
  if (abs(dn) > 0.001) {
    float tt = dot(C - vWorldPos, rn) / dn;
    if (tt > 0.0) {
      float rr = length(vWorldPos + L * tt - C) / R;
      float u = (rr - uRingR.x) / (uRingR.y - uRingR.x);
      if (u > 0.0 && u < 1.0) shadow = 1.0 - texture2D(uRingTex, vec2(u, 0.5)).a * 0.78;
    }
  }
#endif
  if (uEclipse.w > 0.01) {
    vec3 em = uEclipse.xyz - vWorldPos;
    float proj = dot(em, L);
    if (proj > 0.0) {
      float perp = length(em - L * proj);
      float umb = smoothstep(uEclipse.w * 0.42, uEclipse.w * 1.18, perp);
      shadow *= mix(0.08, 1.0, umb);
    }
  }
  // Soft cool starlight night-side fill (~0.19) keeps dark limbs readable while Earth city lights glow warmly
  vec3 nightFill = albedo * vec3(0.70, 0.80, 1.0) * 0.19 * (1.0 - day * 0.72);
  vec3 col = albedo * (0.06 + diff * 1.32 * shadow) + nightFill;
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  col += specMask * (pow(nh, 70.0) * 1.35 + pow(nh, 12.0) * 0.10) * day * shadow * vec3(1.0, 0.95, 0.85);
  float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.6);
  float lit = smoothstep(-0.40, 0.35, ndlG);
  col = mix(col, uAtmo * (0.22 + 0.78 * day), clamp(fres * uAtmoStr * 0.82 * lit, 0.0, 1.0));
  float tm = ndlG * 5.8;
  col += vec3(1.0, 0.48, 0.22) * exp(-tm * tm) * 0.16 * uAtmoStr;
  col += emissive * smoothstep(0.12, -0.2, ndlG);
  gl_FragColor = vec4(col, 1.0);
}`;

const SUN_FRAG = `
uniform float uTime;
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
${GLSL_NOISE}
void main() {
  vec3 p = normalize(vObj);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float mu = max(dot(N, V), 0.0);
  float t = uTime;
  // Spacecraft solar-visor auto-exposure: dial glare down smoothly when flying close
  // so boiling granulation, dark sunspots and active filaments stay crisp at full scale.
  float camD = length(cameraPosition - vWorldPos);
  float closeFilter = smoothstep(140.0, 460.0, camD);
  float gran = fbm(p * 22.0 + vec3(0.0, t * 0.08, 0.0), 3);
  float cells = 1.0 - abs(snoise(p * 42.0 + t * 0.12));
  float act = smoothstep(0.08, 0.48, fbm(p * 3.2 + t * 0.012, 4));
  float spotN = snoise(p * 6.0 + 3.0);
  float penumbra = smoothstep(0.60, 0.72, spotN) * smoothstep(0.58, 0.15, abs(p.y));
  float umbra = smoothstep(0.70, 0.78, spotN) * smoothstep(0.55, 0.15, abs(p.y));
  vec3 deepOrange = vec3(0.72, 0.20, 0.025);
  vec3 warm = vec3(1.05, 0.48, 0.08);
  vec3 hot = vec3(1.28, 0.94, 0.44);
  float gMix = clamp(gran * 0.55 + 0.45 + (cells - 0.5) * 0.28, 0.0, 1.0);
  vec3 col = mix(deepOrange, warm, smoothstep(0.05, 0.65, gMix));
  col = mix(col, hot, smoothstep(0.52, 0.96, gMix));
  col += vec3(0.32, 0.18, 0.04) * act * 0.55;
  col = mix(col, vec3(0.34, 0.11, 0.02), penumbra * 0.68);
  col = mix(col, vec3(0.09, 0.02, 0.004), umbra * 0.92);
  // Real solar limb darkening + fiery crimson-gold chromosphere rim
  float limb = 0.34 + 0.66 * pow(max(mu, 0.0001), 0.52);
  col *= limb;
  col += vec3(1.05, 0.34, 0.06) * pow(clamp(1.0 - mu, 0.0, 1.0), 3.2) * (0.48 + 0.42 * act);
  // Slightly brighter when seen from afar as a star, balanced & crisp up close
  col *= mix(0.70, 1.02, closeFilter);
  gl_FragColor = vec4(col, 1.0);
}`;
