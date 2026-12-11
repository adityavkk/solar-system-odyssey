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
// 3D Euclidean Voronoi: returns vec2(f1, f2 - f1) for convective granulation & ice polygons.
vec2 voronoi3(vec3 p){
  vec3 n = floor(p), f = fract(p);
  float md1 = 8.0, md2 = 8.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = hash33(n + g);
    vec3 r = g + o * 0.85 - f;
    float d = dot(r, r);
    if (d < md1) { md2 = md1; md1 = d; }
    else if (d < md2) { md2 = d; }
  }
  float d1 = sqrt(max(md1, 0.0));
  float d2 = sqrt(max(md2, 0.0));
  return vec2(d1, d2 - d1);
}
// Seamless 3D rayed impact crater: returns vec3(heightDelta, rimEjecta, rayIntensity).
vec3 rayedCrater(vec3 p, vec3 dir, float rad, float rayLen, float seed){
  float dp = dot(p, dir);
  if (dp < 0.0) return vec3(0.0);
  float d = length(p - dir);
  if (d > rayLen) return vec3(0.0);
  vec3 up = abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, dir));
  vec3 t2 = cross(dir, t1);
  vec2 lp = vec2(dot(p, t1), dot(p, t2));
  float lLen = length(lp);
  vec2 rdir = lp / max(lLen, 0.0001);
  float rimWob = 1.0 + snoise(vec3(rdir * 3.5, seed)) * 0.07;
  float rn = d / max(rad * rimWob, 0.0001);
  float bowl = smoothstep(1.0, 0.0, rn);
  float rimOff = (rn - 1.0) * 5.2;
  float rim = exp(-rimOff * rimOff);
  float peak = exp(-(rn * rn) * 32.0) * 0.32;
  float dh = -bowl * bowl * 0.95 + rim * 0.48 + peak;
  float ejecta = exp(-max(rn - 0.85, 0.0) * 2.2) * smoothstep(0.15, 0.92, rn);
  float rayBase = snoise(vec3(rdir * 5.5, seed + 1.7)) * 0.5 + 0.5;
  float rayFine = snoise(vec3(rdir * 13.5, seed + 8.3)) * 0.5 + 0.5;
  float rayStreaks = smoothstep(0.46, 0.86, rayBase * 0.62 + rayFine * 0.38);
  float radBreak = 0.65 + 0.35 * snoise(p * 18.0 + seed);
  float rayFalloff = smoothstep(rayLen, rad * 1.05, d) * smoothstep(rad * 0.72, rad * 1.15, d);
  float rays = rayStreaks * rayFalloff * radBreak;
  return vec3(dh, clamp(ejecta + rim * 0.45, 0.0, 1.0), clamp(rays, 0.0, 1.0));
}
// Fast height-only variant of rayedCrater for silky 3-tap tangent-space normal gradients.
float rayedCraterH(vec3 p, vec3 dir, float rad, float seed){
  float dp = dot(p, dir);
  if (dp < 0.0) return 0.0;
  float d = length(p - dir);
  if (d > rad * 1.95) return 0.0;
  vec3 up = abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(up, dir));
  vec3 t2 = cross(dir, t1);
  vec2 lp = vec2(dot(p, t1), dot(p, t2));
  vec2 rdir = lp / max(length(lp), 0.0001);
  float rimWob = 1.0 + snoise(vec3(rdir * 3.5, seed)) * 0.07;
  float rn = d / max(rad * rimWob, 0.0001);
  float bowl = smoothstep(1.0, 0.0, rn);
  float rimOff = (rn - 1.0) * 5.2;
  float rim = exp(-rimOff * rimOff);
  float peak = exp(-(rn * rn) * 32.0) * 0.32;
  return (-bowl * bowl * 0.95 + rim * 0.48 + peak) * smoothstep(1.95, 1.55, rn);
}
// Analytical 3D bowl-and-rim impact craters: returns vec4(height, dh/dx, dh/dy, dh/dz).
// Sub-pixel continuous gradient eliminates 2x2 screen-space quad aliasing completely.
vec4 cratersGrad(vec3 p, float density){
  vec3 i = floor(p), f = fract(p);
  float h = 0.0;
  vec3 gAcc = vec3(0.0);
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = hash33(i + g);
    if (o.y > density) continue;
    float r = 0.14 + 0.30 * o.x * o.x;
    float age = 0.45 + 0.55 * o.z;
    vec3 delta = f - (g + o * 0.7 + 0.15);
    float dist = length(delta);
    float d = dist / r;
    if (d > 1.85) continue;
    float t = clamp(1.0 - d, 0.0, 1.0);
    float bowl = t * t * (3.0 - 2.0 * t);
    float dbowl_dd = -6.0 * t * (1.0 - t);
    float crRim = (d - 1.0) * 3.4;
    float rim = exp(-crRim * crRim);
    float win = smoothstep(1.85, 1.55, d);
    h += (-bowl * bowl * 0.9 + rim * 0.36) * win * age;
    if (dist > 1e-4) {
      float dh_dd = (-1.8 * bowl * dbowl_dd - 2.448 * crRim * rim) * win * age;
      gAcc += (dh_dd / (r * dist)) * delta;
    }
  }
  return vec4(h, gAcc);
}
// Smooth analytical / tangent-space normal perturbation (zero dFdx/dFdy quad stepping).
vec3 applyGradBump(vec3 N, vec3 pRef, vec3 gradObj, vec3 bX, vec3 bY, vec3 bZ, float k){
  gradObj -= pRef * dot(gradObj, pRef);
  vec3 gradW = bX * gradObj.x + bY * gradObj.y + bZ * gradObj.z;
  gradW -= N * dot(gradW, N);
  vec3 delta = gradW * k;
  float dLen = length(delta);
  if (dLen > 0.72) delta *= 0.72 / dLen;
  return normalize(N - delta);
}
vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
`;

const PLANET_VERT = `
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
varying vec3 vCenterW; varying vec3 vAxisW; varying vec3 vRightW; varying float vScaleW; // modelMatrix is vertex-only in three.js
void main() {
  vObj = position;
  vCenterW = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vAxisW = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  vRightW = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
  vScaleW = length(modelMatrix[0].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Per-style analytical / 3-tap tangent-space relief helpers (compiled per world style).
const PLANET_RELIEF_GLSL = `
#ifdef S_EARTH
vec2 earthEqUv(vec3 q){
  // Longitude offset frames sunlit Africa/Europe/Mediterranean + glittering Middle East & India Black Marble cities across the leading twilight terminator
  return vec2(fract(atan(q.z, -q.x) / 6.2831853 + 0.36), asin(clamp(q.y, -1.0, 1.0)) / 3.14159265 + 0.5);
}
float earthMapRelief(vec3 q, float aaFine){
  vec3 rawDay = texture2D(uEarthDayMap, earthEqUv(q)).rgb;
  vec3 dayCol = pow(max(rawDay, vec3(0.0001)), vec3(0.60));
  float om = smoothstep(0.03, 0.16, dayCol.b - max(dayCol.r, dayCol.g) * 0.85)
           * smoothstep(0.55, 0.25, dayCol.r + dayCol.g);
  float dl = dot(dayCol, vec3(0.2126, 0.7152, 0.0722));
  float mt = (snoise(q * 34.0) * 0.032 + snoise(q * 74.0) * 0.014) * aaFine;
  return (1.0 - om) * (dl * 0.22 + mt);
}
float earthProcRelief(vec3 q){
  vec3 qq = q * 1.55;
  vec3 w = vec3(fbm(qq * 1.1 + 3.1, 3), fbm(qq * 1.1 + 7.7, 3), fbm(qq * 1.1 + 1.3, 3));
  float c = fbm(qq + w * 0.6, 4) + 0.04;
  return smoothstep(0.0, 0.012, c) * (max(c, 0.0) * 0.72 + (snoise(q * 26.0) * 0.5 + 0.5) * 0.02);
}
#endif

#ifdef S_MARS
float marsMacroRelief(vec3 q){
  float n1 = fbm(q * 2.2, 4);
  vec3 vmCenter = normalize(vec3(cos(-0.14) * cos(0.55), sin(-0.14), cos(-0.14) * sin(0.55)));
  vec3 vmEast = normalize(vec3(-sin(0.55), 0.0, cos(0.55)));
  vec3 vmNorth = normalize(cross(vmEast, vmCenter));
  float vmFront = smoothstep(0.0, 0.25, dot(q, vmCenter));
  float vx = dot(q, vmEast);
  float vy = dot(q, vmNorth) + snoise(q * 8.5) * 0.024 + snoise(q * 20.0) * 0.007;
  float vmSpan = smoothstep(0.52, 0.34, abs(vx)) * vmFront;
  float vmWidth = 0.017 + 0.015 * exp(-(vx * vx) * 12.0);
  float vmt = vy / vmWidth;
  float vmMain = exp(-vmt * vmt) * vmSpan;
  float vmt2 = (vy - 0.025) / 0.011;
  float vmBranch = exp(-vmt2 * vmt2) * smoothstep(0.18, 0.06, abs(vx + 0.06)) * vmFront * 0.72;
  float vm = max(vmMain, vmBranch);
  vec3 om = normalize(vec3(cos(0.32) * cos(-1.25), sin(0.32), cos(0.32) * sin(-1.25)));
  float omh = smoothstep(0.17, 0.0, length(q - om));
  vec3 hellas = normalize(vec3(-0.62, -0.66, -0.42));
  float hel = smoothstep(0.28, 0.10, length(q - hellas));
  return n1 * 0.25 - vm * 0.92 - hel * 0.28 + omh * omh * 1.4;
}
#endif

#ifdef S_JUPITER
float jupiterRelief(vec3 q, float t){
  vec3 grsDir = normalize(vec3(cos(-0.37) * cos(0.6), sin(-0.37), cos(-0.37) * sin(0.6)));
  vec3 grsE = normalize(vec3(-sin(0.6), 0.0, cos(0.6)));
  vec3 grsN = normalize(cross(grsE, grsDir));
  float grsFront = dot(q, grsDir);
  vec2 ge = vec2(dot(q, grsE) / 0.24, dot(q, grsN) / 0.13);
  float er = grsFront > 0.0 ? length(ge) : 10.0;
  float grsH = smoothstep(1.04, 0.74, er) * (0.28 + 0.08 * (sin(er * 13.5) * 0.5 + 0.5));
  float bandN = snoise(vec3(q.x * 5.2 + t * 1.4, q.y * 18.0, q.z * 5.2 - t * 1.1)) * 0.18;
  return bandN + grsH;
}
#endif

#ifdef S_PLUTO
float plutoHeartSDF(vec3 q){
  vec2 hp = vec2(q.x, q.y) / 0.60;
  hp.y += 0.56;
  vec2 hWarp = vec2(snoise(q * 6.0 + 1.2), snoise(q * 6.0 + 7.4)) * 0.030
             + vec2(snoise(q * 14.0 + 2.5), snoise(q * 14.0 - 3.1)) * 0.010;
  vec2 hw = hp + hWarp;
  float asymY = hw.y + (hw.x < 0.0 ? 0.025 : -0.020);
  vec2 hq = vec2(abs(hw.x) * 0.96, asymY);
  if (hq.y + hq.x > 1.0) {
    return length(hq - vec2(0.25, 0.75)) - 0.35355339;
  }
  vec2 dA = hq - vec2(0.0, 1.0);
  vec2 dB = hq - vec2(0.5 * max(hq.x + hq.y, 0.0));
  return sqrt(max(min(dot(dA, dA), dot(dB, dB)), 0.0)) * sign(hq.x - hq.y);
}
float plutoRelief(vec3 q, float aaFine){
  float hd = plutoHeartSDF(q);
  float front = smoothstep(0.05, 0.25, q.z);
  float heart = smoothstep(0.042, -0.032, hd) * front;
  float sputnik = heart * smoothstep(0.09, -0.10, q.x / 0.60);
  // Silky smooth macro topography (no harsh high-frequency creases or faceted bumps)
  float baseN = fbm(q * 2.2, 3);
  float ws = hd * 10.0;
  float westShore = exp(-ws * ws) * smoothstep(0.05, -0.18, q.x) * front;
  float montes = westShore * 0.065;
  vec3 spW = vec3(snoise(q * 6.5 + 1.4), snoise(q * 6.5 - 3.2), snoise(q * 6.5 + 5.1)) * 0.055;
  vec2 spV = voronoi3((q + spW) * 16.5 + vec3(1.2, -2.4, 3.1));
  float poly = smoothstep(0.115, 0.018, spV.y) * (0.45 + 0.55 * aaFine);
  float smoothH = baseN * 0.14 * (1.0 - sputnik * 0.96) + montes;
  return smoothH - sputnik * (0.06 + poly * 0.018);
}
#endif

#ifdef S_MOON
float moonMacroRelief(vec3 q, float aaFine, float mareM, float hScale, vec3 mw){
  float topo = fbm(q * 2.8 + mw * 0.45, 3) * 0.32 * hScale;
  float dorsa = (1.0 - abs(snoise(q * 15.0 + mw * 1.4))) * mareM * 0.13;
  float rayH = rayedCraterH(q, normalize(vec3(0.18, -0.68, 0.71)), 0.052, 1.3) * 0.78
             + rayedCraterH(q, normalize(vec3(0.58, 0.17, 0.80)), 0.058, 4.7) * 0.72
             + rayedCraterH(q, normalize(vec3(-0.62, 0.42, -0.66)), 0.048, 9.2) * 0.66;
  float micro = aaFine > 0.02 ? snoise(q * 68.0) * 0.032 * aaFine * 0.40 : 0.0;
  return topo + dorsa + rayH + micro;
}
#endif

#ifdef S_CERES
float ceresMacroRelief(vec3 q, float aaFine, float cScale){
  float n = fbm(q * 2.2 + 1.9, 3) * 0.26 * cScale;
  vec3 occDir = normalize(vec3(-0.08, 0.18, 0.98));
  vec3 hauDir = normalize(vec3(0.46, -0.14, 0.88));
  vec3 oxoDir = normalize(vec3(-0.64, 0.44, -0.62));
  vec3 ahunaDir = normalize(vec3(-0.50, -0.22, 0.84));
  float occH = rayedCraterH(q, occDir, 0.165, 3.7) * 0.74
             + smoothstep(0.052, 0.018, length(q - occDir)) * 0.14;
  float hauH = rayedCraterH(q, hauDir, 0.088, 6.2) * 0.48;
  float oxoH = rayedCraterH(q, oxoDir, 0.070, 8.9) * 0.42;
  float ahuna = smoothstep(0.068, 0.0, length(q - ahunaDir)) * 0.32;
  float micro = aaFine > 0.02 ? snoise(q * 52.0) * 0.020 * aaFine * 0.35 : 0.0;
  return n + occH + hauH + oxoH + ahuna + micro;
}
#endif

#ifdef S_EUROPA
float europaRelief(vec3 q){
  float n = fbm(q * 3.0, 3);
  float l1 = 1.0 - abs(snoise(q * vec3(2.5, 5.0, 2.5) + 1.0));
  float l2 = 1.0 - abs(snoise(q * vec3(5.0, 2.5, 4.0) + 7.0));
  float l3 = 1.0 - abs(snoise(q * 9.0 + 13.0));
  float lines = max(max(smoothstep(0.975, 0.995, l1), smoothstep(0.98, 0.996, l2)), smoothstep(0.985, 0.998, l3) * 0.7);
  return -lines * 0.25 + n * 0.08;
}
#endif

#ifdef S_ROCKY
float rockyMacroRelief(vec3 q, float seed, float rScale){
  return fbm(q * 2.4 + seed, 3) * 0.35 * rScale;
}
#endif
`;

// Per-style surface functions. Each sets albedo, bumpGrad (analytical/3-tap 3D gradient), bumpK, specMask, emissive.
const PLANET_STYLE_GLSL = `
#ifdef S_EARTH
  float oceanMask = 0.0;
  if (uHasEarthMaps > 0.5) {
    // Seamless equirectangular mapping from unit sphere local position p
    vec2 eqUv = earthEqUv(p);
    // Hardware sRGB->linear sample tone-lifted to match engine's display-ACES working space
    vec3 rawDay = texture2D(uEarthDayMap, eqUv).rgb;
    vec3 dayCol = pow(max(rawDay, vec3(0.0001)), vec3(0.60));
    // Accurate ocean mask from blue dominance so real oceans get silky Sun glint while continents stay matte
    oceanMask = smoothstep(0.03, 0.16, dayCol.b - max(dayCol.r, dayCol.g) * 0.85)
              * smoothstep(0.55, 0.25, dayCol.r + dayCol.g);
    float dayLum = dot(dayCol, vec3(0.2126, 0.7152, 0.0722));
    vec3 satCol = mix(vec3(dayLum), dayCol, mix(1.18, 1.24, oceanMask));
    vec3 oceanTuned = satCol * vec3(0.84, 0.96, 1.14);
    albedo = clamp(mix(satCol * 1.04, oceanTuned, oceanMask), 0.0, 1.0);
    specMask = oceanMask;
    float landMaskM = 1.0 - oceanMask;
    float microTopo = (snoise(p * 34.0) * 0.032 + snoise(p * 74.0) * 0.014) * aaFine;
    float h0 = landMaskM * (dayLum * 0.22 + microTopo);
    if (landMaskM > 0.02) {
      float h1 = earthMapRelief(p1, aaFine);
      float h2 = earthMapRelief(p2, aaFine);
      bumpGrad = t1 * ((h1 - h0) / eps) + t2 * ((h2 - h0) / eps);
    }
    bumpK = 0.24 * landMaskM;

    // Real 2K NASA Black Marble night city lights (vivid ISS-style golden-amber constellations + sparkling white hubs, zero ocean/Antarctica bleed)
    vec3 nightTex = texture2D(uEarthNightMap, eqUv).rgb;
    vec3 nLift = pow(max(nightTex, vec3(0.0001)), vec3(0.55));
    float cityWarm = max(0.0, nLift.r - nLift.b * 0.56);
    float cityMask = smoothstep(0.05, 0.36, cityWarm);
    float cityCurve = pow(max(cityMask, 0.0001), 0.72) * smoothstep(0.0, 0.02, cityMask);
    float hubMask = smoothstep(0.24, 0.62, cityWarm) * smoothstep(0.32, 0.72, nLift.r);
    float landCityGate = smoothstep(0.72, 0.18, oceanMask) * smoothstep(-0.88, -0.80, p.y);
    vec3 warmCity = mix(vec3(1.0, 0.816, 0.471), vec3(1.0, 0.957, 0.831), hubMask);
    emissive = warmCity * cityCurve * 3.4 * landCityGate;
  } else {
    vec3 q = p * 1.55;
    vec3 w = vec3(fbm(q * 1.1 + 3.1, 3), fbm(q * 1.1 + 7.7, 3), fbm(q * 1.1 + 1.3, 3));
    float c = fbm(q + w * 0.6, OCT) + 0.04;
    float lat = abs(p.y);
    float land = smoothstep(0.0, 0.012, c);
    float hgt = max(c, 0.0);
    float landMask = clamp(c * 1.4, 0.0, 1.0);
    float n2 = snoise(p * 9.0) * 0.5 + 0.5;
    float nDetail = snoise(p * 26.0) * 0.5 + 0.5;
    float desert = smoothstep(0.17, 0.02, abs(lat - 0.36 + snoise(p * 3.0) * 0.08)) * smoothstep(0.25, 0.6, n2);
    vec3 lc = mix(vec3(0.06, 0.19, 0.05), vec3(0.19, 0.31, 0.09), smoothstep(0.22, 0.78, n2 * 0.75 + nDetail * 0.25));
    lc = mix(lc, vec3(0.64, 0.48, 0.26), desert);
    lc = mix(lc, vec3(0.28, 0.27, 0.22), smoothstep(0.52, 0.72, lat));
    lc = mix(lc, vec3(0.38, 0.32, 0.25), smoothstep(0.14, 0.30, hgt));
    lc = mix(lc, vec3(0.84, 0.87, 0.91), smoothstep(0.26, 0.38, hgt) * (1.0 - desert * 0.7));
    float ice = smoothstep(0.80, 0.86, lat + snoise(p * 6.0) * 0.05);
    vec3 oc = mix(vec3(0.014, 0.085, 0.28), vec3(0.045, 0.29, 0.52), smoothstep(-0.15, 0.0, c));
    oc = mix(oc, vec3(0.07, 0.42, 0.58), smoothstep(-0.035, 0.0, c) * 0.45);
    albedo = mix(oc, lc, land);
    albedo = mix(albedo, vec3(0.88, 0.92, 0.97), ice);
    oceanMask = (1.0 - land) * (1.0 - ice);
    specMask = oceanMask;
    if (land > 0.02) {
      float h0 = earthProcRelief(p);
      float h1 = earthProcRelief(p1);
      float h2 = earthProcRelief(p2);
      bumpGrad = t1 * ((h1 - h0) / eps) + t2 * ((h2 - h0) / eps);
    }
    bumpK = 0.36;
    // Razor-sharp coastal & metropolitan pinpoint city-light filaments (fallback before 2K decode)
    float coastBand = smoothstep(0.0, 0.08, landMask) * smoothstep(0.28, 0.04, landMask);
    float habLat = smoothstep(0.74, 0.48, lat);
    float riverBasin = pow(max(1.0 - abs(snoise(p * 11.5 + w * 0.75)), 0.0001), 10.0) * land * smoothstep(0.42, 0.06, landMask);
    float popRegion = smoothstep(0.30, 0.76, snoise(p * 4.8 + vec3(2.3, -1.1, 4.7)) * 0.5 + 0.5);
    float urbanZone = clamp(coastBand * 1.25 + riverBasin * 0.85, 0.0, 1.0) * habLat * (1.0 - ice) * (1.0 - desert * 0.85) * (0.28 + 0.72 * popRegion);
    float n92 = snoise(p * 92.0 + vec3(1.4, 2.7, -3.1)) * 0.5 + 0.5;
    float n175 = snoise(p * 175.0 + vec3(-4.2, 5.8, 1.9)) * 0.5 + 0.5;
    float mc = smoothstep(0.68, 0.94, n92);
    float metroCore = mc * mc * mc;
    float ms = smoothstep(0.62, 0.92, n175);
    float microSparkle = ms * ms * ms * sqrt(max(ms, 0.0));
    float roadWeb = pow(max(1.0 - abs(snoise(p * 58.0 + vec3(3.1, -2.2, 1.7))), 0.0001), 14.0);
    float filaments = roadWeb * smoothstep(0.42, 0.82, n175) * 0.72;
    float shoreNecklace = smoothstep(0.0, 0.035, landMask) * smoothstep(0.095, 0.015, landMask)
                        * pow(max(smoothstep(0.56, 0.90, n175), 0.0001), 2.8)
                        * habLat * (1.0 - ice) * (1.0 - desert * 0.75) * (0.35 + 0.65 * popRegion);
    float city = (metroCore * (0.45 + 0.55 * smoothstep(0.35, 0.88, n175)) * 1.45 + microSparkle * 1.0 + filaments) * urbanZone + shoreNecklace * 1.25;
    float notAnt = smoothstep(-0.88, -0.80, p.y);
    vec3 cityCol = mix(vec3(1.0, 0.816, 0.471), vec3(1.0, 0.957, 0.831), clamp(metroCore * 1.15, 0.0, 1.0));
    emissive = cityCol * city * 3.4 * notAnt * (1.0 - oceanMask);
  }
#endif

#ifdef S_MARS
  // 100% seamless 3D unit-sphere coordinates (zero 2D equirectangular seam)
  float n1 = fbm(p * 2.2, OCT);
  float n2 = fbm(p * 6.0 + 4.0, 3);
  float nFine = snoise(p * 24.0) * 0.5 + 0.5;
  albedo = mix(vec3(0.58, 0.23, 0.09), vec3(0.82, 0.44, 0.20), smoothstep(-0.22, 0.52, n2 * 0.8 + (nFine - 0.5) * 0.25));
  float darkReg = smoothstep(0.02, 0.32, fbm(p * 1.25 + 11.0, 5)) * smoothstep(0.75, 0.25, abs(p.y));
  albedo = mix(albedo, vec3(0.26, 0.12, 0.07), darkReg * 0.68);
  // Valles Marineris: pure 3D tangent-frame canyon rift (zero atan/asin seam)
  vec3 vmCenter = normalize(vec3(cos(-0.14) * cos(0.55), sin(-0.14), cos(-0.14) * sin(0.55)));
  vec3 vmEast = normalize(vec3(-sin(0.55), 0.0, cos(0.55)));
  vec3 vmNorth = normalize(cross(vmEast, vmCenter));
  float vmFront = smoothstep(0.0, 0.25, dot(p, vmCenter));
  float vx = dot(p, vmEast);
  float vy = dot(p, vmNorth) + snoise(p * 8.5) * 0.024 + snoise(p * 20.0) * 0.007;
  float vmSpan = smoothstep(0.52, 0.34, abs(vx)) * vmFront;
  float vmWidth = 0.017 + 0.015 * exp(-(vx * vx) * 12.0);
  float vmt = vy / vmWidth;
  float vmMain = exp(-vmt * vmt) * vmSpan;
  float vmt2 = (vy - 0.025) / 0.011;
  float vmBranch = exp(-vmt2 * vmt2) * smoothstep(0.18, 0.06, abs(vx + 0.06)) * vmFront * 0.72;
  float vm = max(vmMain, vmBranch);
  albedo = mix(albedo, vec3(0.20, 0.085, 0.048), vm * 0.80);
  // Olympus Mons: seamless 3D chord distance (zero acos derivative singularity)
  vec3 om = normalize(vec3(cos(0.32) * cos(-1.25), sin(0.32), cos(0.32) * sin(-1.25)));
  float od = length(p - om);
  float omh = smoothstep(0.17, 0.0, od);
  albedo = mix(albedo, vec3(0.74, 0.40, 0.19), omh * 0.45);
  albedo = mix(albedo, vec3(0.28, 0.12, 0.07), smoothstep(0.024, 0.008, od));
  // Subtle bright dust-filled Hellas Basin on southern far side
  vec3 hellas = normalize(vec3(-0.62, -0.66, -0.42));
  float hel = smoothstep(0.28, 0.10, length(p - hellas));
  albedo = mix(albedo, vec3(0.84, 0.56, 0.34), hel * 0.35);
  // Polar CO2 & water-ice caps with subtle 3D spiral trough modulation
  float capTrough = snoise(p * 14.0 + vec3(0.0, 2.5, 0.0)) * 0.015;
  float cap = smoothstep(0.865, 0.905, abs(p.y) + snoise(p * 7.0) * 0.03 + capTrough + (p.y > 0.0 ? 0.0 : 0.025));
  albedo = mix(albedo, vec3(0.92, 0.90, 0.88), cap);
  // Analytical crater gradients + silky 3-tap tangent-space canyon/volcano relief
  vec4 cm1 = cratersGrad(p * 8.0, 0.4);
  vec4 cm2 = cratersGrad(p * 19.0, 0.35);
  float mh0 = marsMacroRelief(p);
  float mh1 = marsMacroRelief(p1);
  float mh2 = marsMacroRelief(p2);
  bumpGrad = t1 * ((mh1 - mh0) / eps) + t2 * ((mh2 - mh0) / eps)
           + cm1.yzw * (8.0 * 0.30) + cm2.yzw * (19.0 * 0.14 * aaMed);
  bumpK = 0.46;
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
  float t = uTime * 0.014;
  // Seamless 3D tangent frame for Great Red Spot on the southern tropical belt (-22 deg)
  vec3 grsDir = normalize(vec3(cos(-0.37) * cos(0.6), sin(-0.37), cos(-0.37) * sin(0.6)));
  vec3 grsE = normalize(vec3(-sin(0.6), 0.0, cos(0.6)));
  vec3 grsN = normalize(cross(grsE, grsDir));
  float grsFront = dot(p, grsDir);
  float gx = dot(p, grsE);
  float gy = dot(p, grsN);
  vec2 ge = vec2(gx / 0.24, gy / 0.13);
  float er = grsFront > 0.0 ? length(ge) : 10.0;

  // 2-stage 3D domain-warped zonal curl turbulence (zero uniform white dot speckles)
  float jet = sin(p.y * 19.0) * 0.22 + cos(p.y * 11.0 + 0.7) * 0.14;
  vec3 jp = vec3(p.x * 2.6, p.y * 7.5, p.z * 2.6);
  vec3 curl1 = vec3(
    fbm(jp + vec3(t + jet, 1.3, -t), 3),
    fbm(jp * 1.15 + vec3(5.2, -t * 0.4, 3.7), 3),
    fbm(jp + vec3(-3.1, 7.4, t - jet), 3)
  );
  vec3 jp2 = vec3(p.x * 5.2, p.y * 18.0, p.z * 5.2) + curl1 * vec3(1.15, 0.72, 1.15);
  float turbFine = fbm(jp2 + vec3(t * 1.6, 0.0, -t * 1.2), OCT);
  float turbMicro = snoise(jp2 * 2.4 + vec3(curl1.y * 2.0, turbFine * 1.8, -curl1.x * 2.0));

  // Belt deflection around the Red Spot Hollow + swirling turbulent wake west of the GRS
  float grsDeflect = exp(-(er * er) * 0.45) * smoothstep(0.0, 0.28, grsFront) * 0.055 * (ge.y >= 0.0 ? 1.0 : -0.6);
  float wakeMask = smoothstep(0.0, -0.14, gx) * smoothstep(-0.92, -0.24, gx)
                 * smoothstep(0.22, 0.04, abs(gy - 0.02)) * smoothstep(0.0, 0.22, grsFront);
  float yw = p.y + curl1.y * 0.042 + turbFine * 0.025 + grsDeflect + wakeMask * turbMicro * 0.048;

  // Authentic asymmetric Jovian belt & zone architecture
  vec3 cream = vec3(0.92, 0.85, 0.73);
  vec3 paleGold = vec3(0.83, 0.71, 0.53);
  vec3 ochre = vec3(0.68, 0.44, 0.24);
  vec3 sienna = vec3(0.50, 0.23, 0.12);
  vec3 umber = vec3(0.32, 0.16, 0.09);
  vec3 slateBlue = vec3(0.28, 0.35, 0.45);

  float subBand = 0.5 + 0.28 * sin(yw * 28.0 + turbFine * 1.45) + 0.18 * sin(yw * 52.0 - turbMicro * 1.15) + 0.14 * cos(yw * 15.0 + 0.9);
  albedo = mix(ochre, cream, smoothstep(0.18, 0.84, subBand));
  albedo = mix(albedo, paleGold, smoothstep(-0.25, 0.45, turbFine) * 0.34);

  float dNEB = (yw - 0.185) / 0.082;
  float neb = exp(-(dNEB * dNEB));
  float dSEB = (yw + 0.225) / 0.098;
  float seb = exp(-(dSEB * dSEB));
  float dEZ = (yw + 0.015) / 0.088;
  float ez = exp(-(dEZ * dEZ));
  float dNTrZ = (yw - 0.34) / 0.062;
  float ntrz = exp(-(dNTrZ * dNTrZ));
  float dSTrZ = (yw + 0.39) / 0.068;
  float strz = exp(-(dSTrZ * dSTrZ));
  float dNTB = (yw - 0.465) / 0.052;
  float ntb = exp(-(dNTB * dNTB));
  float dSTB = (yw + 0.525) / 0.056;
  float stb = exp(-(dSTB * dSTB));

  // Luminous creamy-ivory zones
  albedo = mix(albedo, cream, clamp(ez * 0.78 + ntrz * 0.72 + strz * 0.68, 0.0, 0.88));
  // Rich burnt-sienna & ochre major equatorial and temperate belts
  vec3 beltCol = mix(sienna, ochre, smoothstep(-0.25, 0.45, turbFine));
  beltCol = mix(beltCol, umber, smoothstep(0.25, 0.75, turbMicro) * 0.42);
  albedo = mix(albedo, beltCol, clamp(neb * 0.92 + seb * 0.88 + ntb * 0.55 + stb * 0.52, 0.0, 0.95));

  // Dark bluish-slate equatorial festoons curling off the southern NEB boundary into the EZ
  float dFest = (yw - 0.095) / 0.044;
  float festZone = exp(-(dFest * dFest));
  float festWave = smoothstep(0.32, 0.78, fbm(vec3(p.x * 7.5 + curl1.x * 0.9, p.y * 16.0 + curl1.y * 1.4, p.z * 7.5 + curl1.z * 0.9), 4) * 0.5 + 0.5);
  albedo = mix(albedo, slateBlue, festZone * festWave * 0.76);

  // Swirling turbulent wake west of the Great Red Spot
  float wakeFil = smoothstep(-0.15, 0.55, turbFine) * 0.6 + smoothstep(0.1, 0.75, abs(turbMicro)) * 0.4;
  albedo = mix(albedo, mix(cream, ochre, smoothstep(-0.3, 0.4, turbMicro)), wakeMask * wakeFil * 0.62);

  // Juno-style dusty blue-slate polar hoods with cyclonic mottling
  float polarMask = smoothstep(0.68, 0.95, abs(p.y) + curl1.y * 0.04);
  vec3 polarCol = mix(vec3(0.34, 0.37, 0.43), vec3(0.49, 0.46, 0.43), smoothstep(-0.3, 0.45, turbFine));
  albedo = mix(albedo, polarCol, polarMask * 0.86);

  // Prominent, persistent, sculpted Great Red Spot anticyclone + cream collar
  float grsMask = 0.0;
  float grsRings = 0.0;
  if (er < 1.55) {
    float swirlAng = (1.55 - er) * 4.2 + t * 1.4;
    float ca = cos(swirlAng), sa = sin(swirlAng);
    vec2 rotE = vec2(ge.x * ca - ge.y * sa, ge.x * sa + ge.y * ca);
    float vortexN = fbm(vec3(rotE * 2.8, er * 3.4 + t * 0.35), 4);
    float rings = sin(er * 13.5 + vortexN * 2.6) * 0.5 + 0.5;
    float spiral = snoise(vec3(rotE * 5.2, er * 2.0)) * 0.5 + 0.5;
    // Luminous cream-ivory Red Spot Hollow collar
    float collar = smoothstep(1.44, 1.06, er) * smoothstep(0.84, 1.04, er);
    albedo = mix(albedo, vec3(0.94, 0.88, 0.76), collar * 0.74);
    // Concentric warm terracotta, salmon & burnt-sienna anticyclone rings
    vec3 outerTerra = vec3(0.68, 0.22, 0.11);
    vec3 midSalmon = vec3(0.89, 0.43, 0.23);
    vec3 brightPeach = vec3(0.95, 0.62, 0.39);
    vec3 deepEye = vec3(0.54, 0.15, 0.08);
    vec3 grsCol = mix(outerTerra, midSalmon, smoothstep(0.18, 0.82, rings));
    grsCol = mix(grsCol, brightPeach, smoothstep(0.52, 0.90, spiral * rings) * 0.48);
    grsCol = mix(grsCol, deepEye, smoothstep(0.36, 0.05, er) * 0.65);
    grsMask = smoothstep(1.04, 0.74, er);
    grsRings = rings * grsMask;
    albedo = mix(albedo, grsCol, grsMask);
  }
  float jh0 = jupiterRelief(p, t);
  float jh1 = jupiterRelief(p1, t);
  float jh2 = jupiterRelief(p2, t);
  bumpGrad = t1 * ((jh1 - jh0) / eps) + t2 * ((jh2 - jh0) / eps);
  bumpK = 0.18;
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
  // Iconic NASA New Horizons Pluto aligned directly onto Pluto's sunlit arrival face:
  // unmistakable smooth cream-ivory Tombaugh Regio / Sputnik Planitia heart + deep dark
  // rust-maroon Cthulhu Macula tholins, ZERO cartoon white bullseye craters!
  vec3 plutoSunW = sunDirAt(uSun, vCenterW);
  vec3 plutoUpRef = abs(plutoSunW.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 plutoSideW = normalize(cross(plutoSunW, plutoUpRef));
  // Centered squarely & slightly higher on Pluto's leading sunlit arrival hemisphere
  vec3 heartDirW = normalize(plutoSunW * 0.95 - plutoSideW * 0.18 + plutoUpRef * 0.16);
  vec3 hEastW = normalize(cross(plutoUpRef, heartDirW));
  vec3 hNorthW = cross(heartDirW, hEastW);
  vec3 pp = normalize(vec3(dot(N, hEastW), dot(N, hNorthW), dot(N, heartDirW)));

  // Warm tan-ochre / dusty butterscotch frozen water-ice & methane plains
  float n = fbm(pp * 3.0, OCT);
  float n2 = fbm(pp * 7.5 + 4.2, 3);
  float ridge = 1.0 - abs(snoise(pp * 6.5 + 2.1));
  albedo = mix(vec3(0.49, 0.37, 0.28), vec3(0.71, 0.60, 0.49), smoothstep(-0.32, 0.45, n));
  albedo = mix(albedo, vec3(0.60, 0.49, 0.39), smoothstep(0.75, 0.96, ridge) * 0.24);

  // Sculpted two-lobed Tombaugh Regio heart (west lobe = smooth young Sputnik Planitia nitrogen glacier)
  float hd = plutoHeartSDF(pp);
  float frontFace = smoothstep(0.05, 0.25, pp.z);
  float heart = smoothstep(0.042, -0.032, hd) * frontFace;
  float sputnikLobe = heart * smoothstep(0.09, -0.10, pp.x / 0.60);
  float eastLobe = heart * (1.0 - sputnikLobe);

  // Deep dark rust-maroon Cthulhu Macula ("The Whale") + Krun Macula flanking south & west of the heart
  vec3 cthWarp = vec3(snoise(pp * 3.6 + 2.1), snoise(pp * 3.6 - 4.3), snoise(pp * 3.6 + 6.7)) * 0.095;
  vec3 pc = normalize(pp + cthWarp);
  float whaleY = pc.y + 0.27 - pc.x * 0.16;
  float cthWhale = smoothstep(0.34, 0.06, abs(whaleY)) * smoothstep(0.32, -0.10, pc.x) * smoothstep(-0.45, 0.15, pc.z);
  float cthBelt = smoothstep(0.32, 0.06, abs(pc.y + 0.18)) * smoothstep(-0.04, 0.32, fbm(pc * 2.4 + vec3(5.3, -1.7, 2.9), 4));
  float krun = smoothstep(0.28, 0.08, length(pc - normalize(vec3(0.46, -0.34, 0.82))));
  float cthulhu = clamp(max(cthWhale * 0.98, max(cthBelt * 0.72, krun * 0.85)), 0.0, 1.0) * (1.0 - heart);
  vec3 cthCol = mix(vec3(0.15, 0.052, 0.036), vec3(0.34, 0.12, 0.068), smoothstep(-0.30, 0.45, n2));
  albedo = mix(albedo, cthCol, cthulhu * 0.94);

  // Subtle Lowell Regio northern methane frost mantle (zero bright bullseye crater rings)
  float northFrost = smoothstep(0.56, 0.90, pp.y + n * 0.14) * (1.0 - heart) * (1.0 - cthulhu * 0.8) * 0.36;
  albedo = mix(albedo, vec3(0.74, 0.68, 0.60), northFrost);

  // Left lobe (Sputnik Planitia): pale cream-ivory nitrogen glacier with delicate dusky convection polygon troughs & southern wind streaks
  vec3 spWarp = vec3(snoise(pp * 6.5 + 1.4), snoise(pp * 6.5 - 3.2), snoise(pp * 6.5 + 5.1)) * 0.055;
  vec2 spV = voronoi3((pp + spWarp) * 16.5 + vec3(1.2, -2.4, 3.1));
  float cellTrough = smoothstep(0.125, 0.018, spV.y) * (0.58 + 0.42 * aaMed);
  float innerCore = smoothstep(-0.02, -0.24, hd);
  float flowMod = snoise(pp * 5.2 + vec3(2.1, -1.4, 0.8)) * 0.5 + 0.5;
  vec3 spCol = mix(vec3(0.76, 0.72, 0.66), vec3(0.84, 0.80, 0.73), clamp(innerCore * 0.68 + flowMod * 0.32, 0.0, 1.0));
  spCol = mix(spCol, spCol * vec3(0.84, 0.81, 0.78), cellTrough * 0.45);
  // Subtle dark wind streaks drifting from Cthulhu Macula onto Sputnik Planitia's southern rim
  float southRim = smoothstep(0.05, -0.34, pp.y) * smoothstep(-0.28, -0.02, hd);
  float streakN = snoise(vec3(pp.x * 16.0 + pp.y * 10.0, pp.y * 34.0 - pp.x * 14.0, pp.z * 7.0)) * 0.5 + 0.5;
  float windStreak = smoothstep(0.46, 0.86, streakN) * southRim;
  spCol = mix(spCol, vec3(0.48, 0.39, 0.31), windStreak * 0.38);

  // Right lobe (eastern Tombaugh Regio): warmer duskier buff-tan highland frost mottled with crisp eroded crater texture
  vec4 eastCr = cratersGrad(pp * 13.5 + vec3(2.3, -1.1, 0.7), 0.44);
  float eastFine = snoise(pp * 24.0 + vec3(-1.3, 2.7, 0.9)) * 0.5 + 0.5;
  vec3 eastHeartCol = mix(vec3(0.58, 0.50, 0.41), vec3(0.70, 0.63, 0.54), smoothstep(-0.28, 0.46, n * 0.62 + (eastFine - 0.5) * 0.56));
  eastHeartCol = mix(eastHeartCol, vec3(0.66, 0.59, 0.50), 0.25);
  eastHeartCol *= clamp(1.0 + eastCr.x * 0.34, 0.72, 1.24);
  albedo = mix(albedo, eastHeartCol, eastLobe);
  albedo = mix(albedo, spCol, sputnikLobe);

  // Silky 3-tap tangent-space relief + subtle eroded highland crater relief on eastern Tombaugh Regio
  vec3 pUp = abs(pp.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 pt1 = normalize(cross(pUp, pp));
  vec3 pt2 = cross(pp, pt1);
  float ph0 = plutoRelief(pp, aaFine);
  float ph1 = plutoRelief(normalize(pp + pt1 * eps), aaFine);
  float ph2 = plutoRelief(normalize(pp + pt2 * eps), aaFine);
  bumpGrad = pt1 * ((ph1 - ph0) / eps) + pt2 * ((ph2 - ph0) / eps)
           + eastCr.yzw * (13.5 * 0.16 * aaMed * (eastLobe + (1.0 - heart) * 0.28));
  bumpBasisX = hEastW;
  bumpBasisY = hNorthW;
  bumpBasisZ = heartDirW;
  bumpPRef = pp;
  bumpK = mix(0.11, 0.05, sputnikLobe);
  specMask = sputnikLobe * 0.10;
#endif

#ifdef S_MOON
  // Authentic multi-basin NASA LRO lunar Maria (Imbrium, Serenitatis, Tranquillitatis, Procellarum, Crisium)
  // with broad fractal highland ejecta feathering, interior volcanic wrinkle ridges & bold orbital craters
  vec3 mw = vec3(fbm(p * 2.8 + 1.4, 4), fbm(p * 2.8 + 6.8, 4), fbm(p * 2.8 - 3.2, 4));
  vec3 pw = normalize(p + mw * 0.28);
  float b1 = smoothstep(0.58, 0.22, length(pw - normalize(vec3(0.42, 0.44, 0.79))));
  float b2 = smoothstep(0.62, 0.24, length(pw - normalize(vec3(0.86, 0.08, 0.50))));
  float b3 = smoothstep(0.46, 0.18, length(pw - normalize(vec3(0.08, 0.36, 0.93))));
  float b4 = smoothstep(0.48, 0.20, length(pw - normalize(vec3(-0.36, 0.04, 0.93))));
  float b5 = smoothstep(0.40, 0.16, length(pw - normalize(vec3(-0.68, 0.32, 0.66))));
  float b6 = smoothstep(0.54, 0.22, length(pw - normalize(vec3(-0.74, -0.28, -0.60)))) * 0.85;
  float b7 = smoothstep(0.48, 0.18, length(pw - normalize(vec3(0.42, 0.22, -0.88)))) * 0.78;
  float b8 = smoothstep(0.44, 0.16, length(pw - normalize(vec3(0.18, -0.32, -0.93)))) * 0.74;
  float basinRaw = max(max(max(b1, b2), max(b3, b4)), max(max(b5, b6), max(b7, b8)));
  float topo = fbm(p * 3.1 + mw * 0.48, OCT);
  float ridgeBreak = fbm(p * 5.8 - 1.9, 4) * 0.20 + snoise(p * 11.5 + mw * 0.85) * 0.08;
  float mareMask = smoothstep(0.14, 0.78, basinRaw + topo * 0.34 + ridgeBreak);

  // Realistic NASA LRO basaltic lava plains with wrinkle ridges (dorsa) & highland ejecta dusting vs anorthosite highlands
  float lavaVar = fbm(p * 6.5 + 2.3, 4) * 0.5 + 0.5;
  float ejectaDust = smoothstep(0.24, 0.80, fbm(p * 9.6 - 3.4, 3) * 0.5 + 0.5);
  float dorsaRidge = smoothstep(0.62, 0.94, 1.0 - abs(snoise(p * 15.0 + mw * 1.4)));
  float microGrain = (snoise(p * 82.0) * 0.042 + snoise(p * 165.0) * 0.022) * aaFine;
  vec3 highlandCol = mix(vec3(0.59, 0.58, 0.56), vec3(0.79, 0.78, 0.75), smoothstep(-0.36, 0.46, topo));
  vec3 mareCol = mix(vec3(0.23, 0.24, 0.26), vec3(0.40, 0.41, 0.43), lavaVar * 0.70 + ejectaDust * 0.30);
  mareCol = mix(mareCol, vec3(0.48, 0.48, 0.49), dorsaRidge * 0.26);
  albedo = mix(highlandCol, mareCol, mareMask);
  // Subtle feathered ejecta mottling across basin margins (no painted cutout outline)
  albedo = mix(albedo, vec3(0.66, 0.65, 0.63), mareMask * (1.0 - mareMask) * ejectaDust * 0.28);

  // Bold, unmistakable multi-scale lunar craters visible from orbit (Maria keep Plato/Copernicus/Archimedes basins!)
  float mareAtten = 1.0 - mareMask * 0.42;
  vec3 cWarp = vec3(fbm(p * 3.1, 3), fbm(p * 3.1 + 7.3, 3), fbm(p * 3.1 - 5.1, 3)) * 0.045;
  vec3 pc = p + cWarp;
  mat3 mRot1 = mat3(0.80, 0.60, 0.0, -0.48, 0.64, 0.60, 0.36, -0.48, 0.80);
  mat3 mRot2 = mat3(0.36, -0.80, 0.48, 0.80, 0.0, -0.60, 0.48, 0.60, 0.64);
  float crFresh = 0.58 + 0.42 * snoise(p * 3.6 + 2.1);
  vec4 cgMacro = cratersGrad(pc * 3.0 + vec3(1.3, -0.7, 2.1), 0.36);
  vec4 cgMed = cratersGrad(mRot1 * pc * 8.4 + vec3(4.1, -2.3, 1.7), 0.48);
  vec4 cgMicro = aaFine > 0.02 ? cratersGrad(mRot2 * pc * 22.0 + vec3(9.7, 3.1, -5.2), 0.44) : vec4(0.0);
  float crAll = (cgMacro.x * 0.52 + cgMed.x * 0.38 * crFresh + cgMicro.x * aaFine * 0.14) * mareAtten;

  // Iconic bright highland rayed impact craters (Tycho, Copernicus, Giordano Bruno)
  vec3 rTycho = rayedCrater(p, normalize(vec3(0.18, -0.68, 0.71)), 0.052, 0.96, 1.3);
  vec3 rCop = rayedCrater(p, normalize(vec3(0.58, 0.17, 0.80)), 0.058, 0.74, 4.7);
  vec3 rBruno = rayedCrater(p, normalize(vec3(-0.62, 0.42, -0.66)), 0.048, 0.76, 9.2);
  float rayEjecta = clamp(rTycho.y + rCop.y + rBruno.y, 0.0, 1.0);
  float rayStreak = clamp(rTycho.z * 0.95 + rCop.z * 0.82 + rBruno.z * 0.84, 0.0, 1.0);

  albedo *= clamp(1.0 + crAll * 0.42 + microGrain, 0.46, 1.34);
  albedo = mix(albedo, vec3(0.87, 0.87, 0.84), rayEjecta * 0.78);
  albedo = mix(albedo, vec3(0.84, 0.84, 0.81), rayStreak * (0.36 + 0.34 * mareMask));

  float hScale = 1.0 - mareMask * 0.32;
  vec3 crGrad = (cgMacro.yzw * (3.0 * 0.74)
               + (cgMed.yzw * mRot1) * (8.4 * 0.46 * crFresh * aaMed)
               + (cgMicro.yzw * mRot2) * (22.0 * 0.14 * aaFine)) * (1.28 * mareAtten * hScale);
  float mm0 = moonMacroRelief(p, aaFine, mareMask, hScale, mw);
  float mm1 = moonMacroRelief(p1, aaFine, mareMask, hScale, mw);
  float mm2 = moonMacroRelief(p2, aaFine, mareMask, hScale, mw);
  bumpGrad = crGrad + t1 * ((mm1 - mm0) / eps) + t2 * ((mm2 - mm0) / eps);
  bumpK = 0.82;
#endif

#ifdef S_CERES
  // NASA Dawn Ceres anchored to the sunlit arrival hemisphere: authentic dark charcoal carbonaceous
  // graphite-umber regolith, broad eroded ancient basins, subtle hydrated clay mottling,
  // and crisp sub-bloom white Occator Crater sodium-carbonate faculae (Cerealia & Vinalia Faculae).
  vec3 ceresSunW = sunDirAt(uSun, vCenterW);
  vec3 ceresUpRef = abs(ceresSunW.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 ceresSideW = normalize(cross(ceresSunW, ceresUpRef));
  vec3 cFrontW = normalize(ceresSunW * 0.94 - ceresSideW * 0.30 + ceresUpRef * 0.08);
  vec3 cEastW = normalize(cross(ceresUpRef, cFrontW));
  vec3 cNorthW = cross(cFrontW, cEastW);
  vec3 cp = normalize(vec3(dot(N, cEastW), dot(N, cNorthW), dot(N, cFrontW)));

  float n = fbm(cp * 2.4 + 1.9, OCT);
  float darkBasin = smoothstep(0.04, 0.36, fbm(cp * 1.35 + 6.4, 4));
  float claySlate = smoothstep(0.14, 0.58, fbm(cp * 3.4 + vec3(4.1, -2.8, 1.5), 4));
  float warmUmber = smoothstep(0.18, 0.62, fbm(cp * 4.0 + vec3(-3.3, 2.2, 5.1), 3));
  float microGrain = snoise(cp * 64.0) * 0.024 * aaFine;
  albedo = mix(vec3(0.10, 0.098, 0.096), vec3(0.22, 0.21, 0.195), smoothstep(-0.38, 0.48, n));
  albedo = mix(albedo, vec3(0.072, 0.070, 0.068), darkBasin * 0.56);
  albedo = mix(albedo, vec3(0.14, 0.152, 0.168), claySlate * 0.34);
  albedo = mix(albedo, vec3(0.185, 0.152, 0.128), warmUmber * 0.28);

  // Broad eroded ancient basins (< half Moon's crater density, zero circular stamp grid!)
  vec3 cWarp = vec3(fbm(cp * 2.8 + 1.5, 3), fbm(cp * 2.8 - 4.2, 3), fbm(cp * 2.8 + 6.1, 3)) * 0.06;
  vec3 cpc = cp + cWarp;
  mat3 cRot = mat3(0.80, -0.48, 0.36, 0.60, 0.64, -0.48, 0.0, 0.60, 0.80);
  vec4 cc1 = cratersGrad(cpc * 3.1 + vec3(2.4, -1.3, 3.1), 0.22);
  vec4 cc2 = cratersGrad(cRot * cpc * 8.2 + vec3(-1.9, 3.2, -2.2), 0.24);
  float cr = cc1.x * 0.46 + cc2.x * 0.22 * aaMed;
  albedo *= clamp(1.0 + cr * 0.28 + microGrain, 0.52, 1.28);

  // Seamless 3D tangent frame for Occator Crater prominently placed on the sunlit arrival face!
  vec3 occDir = normalize(vec3(-0.08, 0.18, 0.98));
  vec3 oEast = normalize(vec3(-occDir.z, 0.0, occDir.x));
  vec3 oNorth = normalize(cross(oEast, occDir));
  float occFront = dot(cp, occDir);
  float occSpec = 0.0;
  if (occFront > 0.2) {
    vec2 op = vec2(dot(cp, oEast), dot(cp, oNorth));
    float dOcc = length(op);
    float rOcc = 0.165;
    float rn = dOcc / rOcc;
    // Sculpted Occator Crater bowl, soft rim & subtle pale ejecta apron
    vec3 occRay = rayedCrater(cp, occDir, rOcc, 0.42, 3.7);
    albedo = mix(albedo, vec3(0.32, 0.34, 0.37), occRay.y * 0.28 + occRay.z * 0.20);
    // Darkened smooth floor inside Occator rim for dramatic NASA Dawn contrast
    float floorMask = smoothstep(0.95, 0.70, rn);
    albedo = mix(albedo, vec3(0.065, 0.064, 0.068), floorMask * 0.68);
    // Cerealia Facula: crisp bright sodium-carbonate dome (sub-bloom-threshold -> zero blurry halo!)
    float saltWob = snoise(cp * 40.0) * 0.011 + snoise(cp * 82.0) * 0.004 * aaFine;
    float cerealia = smoothstep(0.052, 0.020, dOcc + saltWob);
    float cerealiaHalo = smoothstep(0.080, 0.028, dOcc + saltWob) * 0.26;
    // Vinalia Faculae: scattered crisp carbonate salt pools on the eastern crater floor
    float v1 = smoothstep(0.030, 0.010, length(op - vec2(0.064, -0.016)) + saltWob * 0.8);
    float v2 = smoothstep(0.024, 0.009, length(op - vec2(0.088, 0.026)) + saltWob * 0.8);
    float v3 = smoothstep(0.021, 0.008, length(op - vec2(0.044, -0.054)) + saltWob * 0.8);
    float vinalia = clamp(v1 + v2 + v3, 0.0, 1.0) * floorMask;
    float saltBright = clamp(cerealia + vinalia * 0.92, 0.0, 1.0);
    albedo = mix(albedo, vec3(0.44, 0.47, 0.50), cerealiaHalo * floorMask);
    albedo = mix(albedo, vec3(0.76, 0.78, 0.80), saltBright);
    occSpec = saltBright * 0.10;
  }
  // Haulani Crater: subtle young bluish-white Dawn carbonate rays on the eastern flank
  vec3 hauDir = normalize(vec3(0.46, -0.14, 0.88));
  vec3 hauRay = rayedCrater(cp, hauDir, 0.088, 0.30, 6.2);
  float dHau = length(cp - hauDir);
  float hauSpot = smoothstep(0.034, 0.012, dHau + snoise(cp * 44.0) * 0.007);
  albedo = mix(albedo, vec3(0.36, 0.42, 0.48), clamp(hauRay.y * 0.38 + hauRay.z * 0.26, 0.0, 0.55));
  albedo = mix(albedo, vec3(0.68, 0.72, 0.76), hauSpot);
  occSpec = max(occSpec, hauSpot * 0.08);

  // Oxo Crater on far flank: bright carbonate rim accent
  vec3 oxoDir = normalize(vec3(-0.64, 0.44, -0.62));
  vec3 oxoRay = rayedCrater(cp, oxoDir, 0.070, 0.24, 8.9);
  float oxoSpot = smoothstep(0.030, 0.010, length(cp - oxoDir) + snoise(cp * 48.0) * 0.006);
  albedo = mix(albedo, vec3(0.36, 0.40, 0.46), clamp(oxoRay.y * 0.36 + oxoRay.z * 0.24, 0.0, 0.52));
  albedo = mix(albedo, vec3(0.66, 0.70, 0.74), oxoSpot);
  occSpec = max(occSpec, oxoSpot * 0.07);

  // Subtle Ahuna Mons cryovolcanic dome with pale salt-streaked flanks
  vec3 ahunaDir = normalize(vec3(-0.50, -0.22, 0.84));
  float dAhuna = length(cp - ahunaDir);
  float ahuna = smoothstep(0.068, 0.0, dAhuna);
  float ahunaStreak = ahuna * smoothstep(0.016, 0.050, dAhuna) * smoothstep(0.38, 0.78, snoise(cp * 48.0) * 0.5 + 0.5);
  albedo = mix(albedo, vec3(0.46, 0.50, 0.54), ahunaStreak * 0.54);

  float cScale = 1.0 - darkBasin * 0.30;
  vec3 cUp = abs(cp.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 ct1 = normalize(cross(cUp, cp));
  vec3 ct2 = cross(cp, ct1);
  vec3 cCrGrad = (cc1.yzw * (3.1 * 0.54) + (cc2.yzw * cRot) * (8.2 * 0.24 * aaMed)) * (0.94 * cScale);
  float cm0 = ceresMacroRelief(cp, aaFine, cScale);
  float cm1 = ceresMacroRelief(normalize(cp + ct1 * eps), aaFine, cScale);
  float cm2 = ceresMacroRelief(normalize(cp + ct2 * eps), aaFine, cScale);
  bumpGrad = cCrGrad + ct1 * ((cm1 - cm0) / eps) + ct2 * ((cm2 - cm0) / eps);
  bumpBasisX = cEastW;
  bumpBasisY = cNorthW;
  bumpBasisZ = cFrontW;
  bumpPRef = cp;
  bumpK = 0.36;
  specMask = occSpec;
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
  float eh0 = europaRelief(p);
  float eh1 = europaRelief(p1);
  float eh2 = europaRelief(p2);
  bumpGrad = t1 * ((eh1 - eh0) / eps) + t2 * ((eh2 - eh0) / eps);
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
  vec4 rc1 = cratersGrad(p * 6.0 + uSeed, 0.55);
  vec4 rc2 = cratersGrad(p * 14.0 + uSeed, 0.5);
  vec4 rc3 = aaFine > 0.02 ? cratersGrad(p * 30.0, 0.45) : vec4(0.0);
  float cr = rc1.x * 0.55 + rc2.x * 0.3 + rc3.x * 0.14 * aaFine;
  albedo *= 1.0 + cr * 0.18 * uCrater;
  float spot = smoothstep(uSpotSize, uSpotSize * 0.45, acos(clamp(dot(p, uSpotDir), -1.0, 1.0)));
  albedo = mix(albedo, uSpotCol, spot);
  float rScale = 1.0 - maria * 0.6;
  vec3 rCrGrad = (rc1.yzw * (6.0 * 0.55) + rc2.yzw * (14.0 * 0.3 * aaMed) + rc3.yzw * (30.0 * 0.14 * aaFine)) * (uCrater * rScale);
  float rm0 = rockyMacroRelief(p, uSeed, rScale);
  float rm1 = rockyMacroRelief(p1, uSeed, rScale);
  float rm2 = rockyMacroRelief(p2, uSeed, rScale);
  bumpGrad = rCrGrad + t1 * ((rm1 - rm0) / eps) + t2 * ((rm2 - rm0) / eps);
  bumpK = 0.40;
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
#ifdef S_EARTH
uniform sampler2D uEarthDayMap; uniform sampler2D uEarthNightMap; uniform float uHasEarthMaps;
#endif
varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vCenterW; varying vec3 vAxisW; varying vec3 vRightW; varying float vScaleW;
${GLSL_NOISE}
${PLANET_RELIEF_GLSL}
void main() {
  vec3 p = normalize(vObj);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = sunDirAt(uSun, vWorldPos);
  float ndv = max(dot(N, V), 0.0);
  float pFoot = length(fwidth(p));
  float aaFine = smoothstep(0.095, 0.022, pFoot);
  float aaMed = smoothstep(0.18, 0.045, pFoot);
  // Local tangent-space frame on unit sphere for sub-pixel 3-tap finite-difference relief
  vec3 refUp = abs(p.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(refUp, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  vec3 p1 = normalize(p + t1 * eps);
  vec3 p2 = normalize(p + t2 * eps);
  vec3 bumpBasisX = normalize(vRightW);
  vec3 bumpBasisY = normalize(vAxisW);
  vec3 bumpBasisZ = cross(bumpBasisX, bumpBasisY);
  vec3 bumpPRef = p;
  vec3 albedo = vec3(0.5);
  vec3 bumpGrad = vec3(0.0);
  float bumpK = 0.0, specMask = 0.0;
  vec3 emissive = vec3(0.0);
  ${PLANET_STYLE_GLSL}
  // Smoothly attenuate analytical/tangent-space normal perturbation toward grazing limb angles
  float limbFade = smoothstep(0.10, 0.48, ndv);
  float bumpScale = bumpK * 0.082 * limbFade;
  vec3 Nb = bumpScale > 0.0001 ? applyGradBump(N, bumpPRef, bumpGrad, bumpBasisX, bumpBasisY, bumpBasisZ, bumpScale) : N;
  float ndlG = dot(N, L);
  float day = smoothstep(-0.14, 0.24, ndlG);
  float diffWrap = max((dot(Nb, L) + 0.16) / 1.16, 0.0);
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
      float rShadow = uEclipse.w;
      float dPerp = length(em - L * proj);
#ifdef S_EARTH
      // Crisp tight totality umbra spot surrounded by a delicate soft penumbra ring
      float umbCore = smoothstep(rShadow * 0.14, rShadow * 0.28, dPerp);
      float penumbra = smoothstep(rShadow * 0.24, rShadow * 0.56, dPerp);
      shadow *= mix(0.05, mix(0.65, 1.0, penumbra), umbCore);
#else
      // Crisp dramatic Galilean moon transit umbra on Jupiter (tiny solar disc at 5.2 AU)
      float umbCore = smoothstep(rShadow * 0.55, rShadow * 0.78, dPerp);
      float penumbra = smoothstep(rShadow * 0.72, rShadow * 0.96, dPerp);
      shadow *= mix(0.04, mix(0.62, 1.0, penumbra), umbCore);
#endif
    }
  }
  // Realistic earthshine/starlight night fill: deep indigo on Earth (~0.045), modest ~0.052 on other worlds
#ifdef S_EARTH
  vec3 nightFill = albedo * vec3(0.32, 0.48, 0.90) * 0.045 * (1.0 - day);
  vec3 col = albedo * (0.008 + diff * 1.36 * shadow) + nightFill;
#else
  vec3 nightFill = albedo * vec3(0.56, 0.68, 0.96) * 0.052 * (1.0 - day * 0.85);
  vec3 col = albedo * (0.012 + diff * 1.35 * shadow) + nightFill;
#endif
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0001);
#ifdef S_EARTH
  // Subtle sunlit ocean solar specular glint masked strictly to water areas
  vec3 R = reflect(-L, N);
  float rv = max(dot(R, V), 0.0001);
  float oceanGlint = pow(rv, 28.0) * smoothstep(0.0, 0.04, dot(R, V));
  float glintFres = 0.68 + 0.52 * pow(clamp(1.0 - ndv, 0.0, 1.0), 2.5);
  vec3 glintCol = mix(vec3(1.0, 0.96, 0.89), vec3(1.0, 0.76, 0.52), smoothstep(0.30, 0.03, ndlG));
  float oceanSun = oceanMask * smoothstep(0.01, 0.24, ndlG) * shadow;
  col += oceanSun * (oceanGlint * 0.78 * glintFres + pow(nh, 14.0) * 0.06) * glintCol;
#else
  col += specMask * (pow(nh, 70.0) * 1.35 + pow(nh, 12.0) * 0.10) * day * shadow * vec3(1.0, 0.95, 0.85);
#endif
  float fBase = clamp(1.0 - ndv, 0.0, 1.0);
  float fres = fBase * fBase * fBase;
  float lit = smoothstep(-0.36, 0.34, ndlG);
  col = mix(col, uAtmo * (0.18 + 0.82 * day), clamp(fres * uAtmoStr * 0.80 * lit, 0.0, 1.0));
  // Thin night-side atmospheric airglow / crisp starlight limb silhouette
  float nightRim = pow(max(fBase, 0.0001), 4.2) * (1.0 - day);
#ifdef S_EARTH
  col += uAtmo * nightRim * 0.15 * uAtmoStr;
#else
  col += (uAtmo * 0.14 * uAtmoStr + vec3(0.06, 0.08, 0.13)) * nightRim;
#endif
  float tm = ndlG * 5.8;
  // Physically motivated Rayleigh twilight envelope across the solar day/night transition [-0.12, +0.22]
  float twBand = smoothstep(-0.12, 0.03, ndlG) * smoothstep(0.22, 0.04, ndlG);
  float twPhase = smoothstep(-0.08, 0.14, ndlG);
  float twLimb = 0.58 + 0.62 * fBase;
#ifdef S_EARTH
  // Warm amber-rose Rayleigh twilight scattering along Earth's terminator (keeps daylight & night city lights crisp)
  vec3 earthTw = mix(vec3(0.92, 0.36, 0.42), vec3(1.0, 0.66, 0.34), twPhase);
  col += earthTw * twBand * twLimb * (0.58 + 0.42 * (1.0 - oceanMask)) * 0.105 * uAtmoStr * shadow;
  col += vec3(1.0, 0.56, 0.36) * exp(-tm * tm * 14.0) * fBase * 0.055 * uAtmoStr * shadow;
  // Strictly gate Earth city lights across golden twilight into the night side
  col += emissive * smoothstep(0.14, -0.18, ndlG);
#elif defined(S_MARS)
  // Dusty peach-ochre Rayleigh/aerosol scattering across Mars's twilight terminator
  vec3 marsTw = mix(vec3(0.88, 0.44, 0.30), vec3(0.98, 0.68, 0.42), twPhase);
  col += marsTw * twBand * twLimb * 0.19 * uAtmoStr * shadow;
  col += vec3(0.96, 0.56, 0.32) * exp(-tm * tm * 2.4) * 0.065 * uAtmoStr * shadow;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#elif defined(S_TITAN)
  // Dense organic-haze golden-amber twilight glow across Titan's terminator
  float tTw = smoothstep(-0.14, 0.03, ndlG) * smoothstep(0.23, 0.04, ndlG);
  vec3 titanTw = mix(vec3(0.94, 0.48, 0.16), vec3(1.0, 0.74, 0.32), twPhase);
  col += titanTw * tTw * twLimb * 0.13 * uAtmoStr * shadow;
  col += vec3(1.0, 0.58, 0.22) * exp(-tm * tm * 1.6) * 0.055 * uAtmoStr * shadow;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#elif defined(S_ICEGIANT)
  // Pure cool deep-sapphire / cyan atmospheric wrap on Neptune & Uranus — ZERO reddish-magenta terminator stripe!
  vec3 iceTermCol = mix(uColB * 0.72, uAtmo, 0.55);
  col += iceTermCol * exp(-tm * tm * 1.8) * 0.085 * uAtmoStr;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#elif defined(S_JUPITER) || defined(S_SATURN)
  // Soft warm ivory atmospheric wrap on gas giants (never reddish-magenta)
  col += vec3(0.95, 0.88, 0.74) * exp(-tm * tm * 2.2) * 0.065 * uAtmoStr;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#elif defined(S_VENUS)
  // Super-dense sulfuric cloud golden-amber twilight refraction across Venus's terminator
  float vTw = smoothstep(-0.14, 0.03, ndlG) * smoothstep(0.23, 0.04, ndlG);
  vec3 venusTw = mix(vec3(0.96, 0.60, 0.24), vec3(1.0, 0.84, 0.48), twPhase);
  col += venusTw * vTw * twLimb * 0.115 * uAtmoStr * shadow;
  col += vec3(1.0, 0.80, 0.46) * exp(-tm * tm * 1.8) * 0.045 * uAtmoStr * shadow;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#else
  col += uAtmo * exp(-tm * tm * 2.5) * 0.04 * uAtmoStr;
  col += emissive * smoothstep(0.12, -0.20, ndlG);
#endif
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
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float t = uTime;
  // Gentle spacecraft solar-visor auto-exposure up close so photosphere convection & sunspots stay crisp
  float camD = length(cameraPosition - vWorldPos);
  float closeFilter = smoothstep(140.0, 460.0, camD);

  // Authentic NASA SDO boiling convective photosphere plasma (multi-octave domain-warped 3D fBm — zero grid/wire lines!)
  vec3 warp = vec3(
    fbm(p * 4.2 + vec3(t * 0.022, 1.7, -t * 0.018), 3),
    fbm(p * 4.2 + vec3(4.3, -t * 0.020, 2.1), 3),
    fbm(p * 4.2 + vec3(-2.9, 1.4, t * 0.024), 3)
  ) * 0.28;
  float macroPlasma = fbm(p * 6.5 + warp + vec3(0.0, t * 0.025, 0.0), 5);
  float midConvect = fbm(p * 14.5 + warp * 1.4 - vec3(t * 0.035, 0.0, t * 0.028), 3);
  float fineMottle = snoise(p * 26.0 + warp * 1.8 + vec3(0.0, t * 0.045, 0.0)) * 0.14
                   + snoise(p * 54.0 - vec3(t * 0.06, -t * 0.04, 0.0)) * 0.06;
  float superGran = fbm(p * 3.4 + vec3(t * 0.01, -t * 0.008, 2.3), 3) * 0.5 + 0.5;
  float convect = clamp(0.50 + macroPlasma * 0.42 + midConvect * 0.24 + fineMottle, 0.0, 1.0);
  // Crisp NASA SDO convective granulation cells & dark intergranular lanes visible right across disk center
  vec2 granV = voronoi3(p * 22.0 + warp * 1.45 + vec3(t * 0.016, -t * 0.012, t * 0.010));
  float granCell = smoothstep(0.02, 0.24, granV.y);
  float tShift = smoothstep(0.14, 0.86, convect);
  float cellBright = clamp(granCell * 0.58 + tShift * 0.42, 0.0, 1.0);
  float laneScale = mix(0.76, 1.0, cellBright);

  // Non-clipped warm solar center (capped around vec3(0.96, 0.87, 0.66)) -> Eddington limb darkening
  float limb = pow(max(clamp(ndv, 0.0, 1.0), 0.0001), 0.60);
  vec3 limbCrimson = vec3(0.66, 0.17, 0.025);
  vec3 midAmber = vec3(0.94, 0.52, 0.14);
  vec3 centerCol = vec3(0.96, 0.87, 0.66);
  vec3 baseDisk = mix(limbCrimson, midAmber, smoothstep(0.08, 0.58, limb));
  baseDisk = mix(baseDisk, centerCol, smoothstep(0.46, 0.96, limb));

  float eddIntensity = mix(0.52, 1.0, pow(max(ndv, 0.0001), 0.44));
  vec3 granMod = vec3(
    laneScale,
    mix(0.68, 1.0, cellBright),
    mix(0.50, 0.98, cellBright)
  );
  vec3 col = baseDisk * granMod * eddIntensity;

  // Sparse, realistic active-region sunspot umbra/penumbra clusters (+-35 deg latitude) with bright faculae halos
  float activeLat = smoothstep(0.58, 0.34, abs(p.y)) * smoothstep(0.04, 0.14, abs(p.y));
  float activeZone = smoothstep(0.44, 0.74, snoise(p * 2.2 + vec3(1.3, 4.7, -2.2))) * activeLat;
  float spotField = fbm(p * 10.5 + warp * 1.6 + vec3(7.1, -3.4, 2.8), 4) * 0.5 + 0.5;
  float spotVal = activeZone * smoothstep(0.52, 0.84, spotField);
  float penumbra = smoothstep(0.18, 0.44, spotVal);
  float umbra = smoothstep(0.44, 0.68, spotVal);
  float faculae = smoothstep(0.20, 0.64, activeZone) * smoothstep(0.30, 0.62, spotField) * (1.0 - penumbra * 0.85);

  col += vec3(0.24, 0.20, 0.11) * faculae * (0.45 + 0.55 * (1.0 - ndv));
  col = min(col, vec3(0.97, 0.89, 0.69));
  vec3 penCol = mix(vec3(0.42, 0.14, 0.02), vec3(0.64, 0.26, 0.05), tShift);
  col = mix(col, penCol * mix(0.62, 1.0, limb), penumbra * 0.82);
  col = mix(col, vec3(0.10, 0.025, 0.005), umbra * 0.94);

  // Subtle fiery chromospheric glow right along the solar limb
  float rimGlow = pow(max(clamp(1.0 - ndv, 0.0, 1.0), 0.0001), 4.2);
  col += vec3(0.88, 0.24, 0.04) * rimGlow * (0.28 + 0.24 * superGran);

  col *= mix(0.92, 1.0, closeFilter);
  gl_FragColor = vec4(col, 1.0);
}`;
