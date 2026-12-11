// ============================================================================
// 03-solar-world.js — Spacious 3D Solar System, belts, comet, collectibles & radar
// ============================================================================

const ORBIT_TRACK_OPACITY = { quiet: 0.34, tactical: 0.72, moonQuiet: 0.26, moonTactical: 0.58 };
// Silky 64x48 high-segment sphere for all planets, dwarf planets (Pluto, Ceres, Eris, Makemake, Haumea) & hero moons
const PLANET_SPHERE_ULTRA = markShared(new THREE.SphereGeometry(1, 64, 48));
const HERO_MOON_IDS = new Set(['moon', 'io', 'europa', 'ganymede', 'callisto', 'titan', 'enceladus', 'triton', 'charon']);
const OUTER_GIANT_IDS = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);
const INNER_TERRESTRIAL_IDS = new Set(['mercury', 'venus', 'mars']);

// True NASA JPL J2000.0 (2000-01-01 12:00 TT) heliocentric orbital elements:
// a = semi-major axis (AU), L0 = mean longitude at J2000 (deg),
// n = mean motion (deg/day), wbar = longitude of perihelion (deg), e = orbital eccentricity.
const WORLD_J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const WORLD_J2000_ELEMENTS = {
  mercury:  { a:   0.3871, L0: 252.2509, n: 4.09233445, wbar:  77.4561, e: 0.2056 },
  venus:    { a:   0.7233, L0: 181.9798, n: 1.60213034, wbar: 131.5637, e: 0.0068 },
  earth:    { a:   1.0000, L0: 100.4664, n: 0.98560911, wbar: 102.9373, e: 0.0167 },
  mars:     { a:   1.5237, L0: 355.4330, n: 0.52403295, wbar: 336.0602, e: 0.0934 },
  vesta:    { a:   2.3615, L0: 235.1500, n: 0.27154400, wbar: 255.0490, e: 0.0887 },
  ceres:    { a:   2.7656, L0: 158.6436, n: 0.21431123, wbar: 153.5430, e: 0.0797 },
  pallas:   { a:   2.7730, L0:   6.9300, n: 0.21347500, wbar: 123.1300, e: 0.2309 },
  hygiea:   { a:   3.1390, L0: 247.5000, n: 0.17694000, wbar: 236.2000, e: 0.1125 },
  jupiter:  { a:   5.2034, L0:  34.3515, n: 0.08309121, wbar:  14.3312, e: 0.0489 },
  saturn:   { a:   9.5371, L0:  50.0774, n: 0.03345965, wbar:  93.0572, e: 0.0565 },
  chiron:   { a:  13.7000, L0: 234.6000, n: 0.01944000, wbar: 188.9000, e: 0.3790 },
  chariklo: { a:  15.8000, L0: 193.2000, n: 0.01564000, wbar: 182.6000, e: 0.1720 },
  uranus:   { a:  19.1913, L0: 314.0550, n: 0.01173129, wbar: 173.0052, e: 0.0457 },
  neptune:  { a:  30.0690, L0: 304.3487, n: 0.00598106, wbar:  48.1203, e: 0.0113 },
  pluto:    { a:  39.4820, L0: 238.9288, n: 0.00397557, wbar: 224.0668, e: 0.2488, incDeg: 17.16, nodeDeg: 110.30, argPeriDeg: 113.83 },
  orcus:    { a:  39.4200, L0: 147.8000, n: 0.00401900, wbar: 141.7000, e: 0.2270 },
  haumea:   { a:  43.1300, L0: 196.4000, n: 0.00348130, wbar:   1.1000, e: 0.1950 },
  quaoar:   { a:  43.6900, L0: 249.4000, n: 0.00342200, wbar: 344.2000, e: 0.0390 },
  makemake: { a:  45.7900, L0: 174.5000, n: 0.00321870, wbar:  14.4000, e: 0.1610 },
  eris:     { a:  67.8600, L0:  20.5000, n: 0.00176300, wbar: 187.5900, e: 0.4360 },
  gonggong: { a:  67.4900, L0: 318.2000, n: 0.00177900, wbar: 304.1000, e: 0.5030 },
  sedna:    { a: 506.0000, L0:  93.2830, n: 0.00008646, wbar:  95.7000, e: 0.8496 },
  // 1P/Halley: exact JPL J2000 3D retrograde elements (Ω=58.42008°, i=162.26269°, ω=111.33249°),
  // q=0.586 AU, Q=35.08 AU, T_peri=1986-02-09 11:00 UTC -> 2061-07-28 17:00 UTC
  comet:    { a:  17.834144, e: 0.967143, incDeg: 162.26269, nodeDeg: 58.42008, argPeriDeg: 111.33249, TperiMs: Date.UTC(1986, 1, 9, 11, 0, 0), periodDays: 27563.25 }
};

function _formatUtcDateStr(utcMs) {
  const dt = new Date(Number.isFinite(utcMs) ? utcMs : Date.now());
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  const pad4 = n => (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(4, '0');
  const pad2 = n => String(n).padStart(2, '0');
  return `${pad4(y)}-${pad2(m)}-${pad2(day)}`;
}

// Unified Keplerian simulation clock mapping:
//   0x      -> 0 days/sec (Paused)
//   1x      -> 1 real sec/sec = 1/86400 days/sec (true live real-time J2000, zero drift!)
//   20x     -> 10 days/sec
//   250x    -> 60 days/sec (10s = 600 days)
//   2000x   -> 365.25 days/sec (1 Earth year / sec)
function _keplerSimDaysPerSec(eraMul) {
  if (!Number.isFinite(eraMul) || eraMul <= 0) return 0;
  if (eraMul <= 1) return eraMul / 86400;
  if (eraMul === 20) return 10;
  if (eraMul === 250) return 60;
  if (eraMul === 2000) return 365.25;
  if (eraMul < 20) {
    const f = (eraMul - 1) / 19;
    return (1 / 86400) * (1 - f) + 10 * f;
  }
  if (eraMul < 250) {
    return 10 * Math.pow(60 / 10, Math.log(eraMul / 20) / Math.log(250 / 20));
  }
  if (eraMul < 2000) {
    return 60 * Math.pow(365.25 / 60, Math.log(eraMul / 250) / Math.log(2000 / 250));
  }
  return 365.25 * (eraMul / 2000);
}

function _j2000ToDate(dateInput) {
  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) return dateInput;
  if (typeof dateInput === 'number' && Number.isFinite(dateInput)) {
    const d = new Date(dateInput);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (typeof dateInput === 'string' && dateInput.trim()) {
    const raw = dateInput.trim();
    const m = raw.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
      const dt = new Date(Date.UTC(2000, parseInt(m[2], 10) - 1, parseInt(m[3], 10), 12, 0, 0));
      dt.setUTCFullYear(parseInt(m[1], 10));
      if (!Number.isNaN(dt.getTime())) return dt;
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

// Exact 3D perifocal-to-ecliptic rotation from JPL elements (Ω, i, ω) & true anomaly nu.
// u = ω + nu; for retrograde orbits (i > 90°, e.g. Halley i = 162.26269°), cos(i) < 0
// automatically produces exact retrograde ecliptic longitude motion without negating M or nu!
function _j2000PerifocalToEcliptic(el, trueAnomaly) {
  const d2r = Math.PI / 180;
  const tau = Math.PI * 2;
  const Om = (el.nodeDeg || 0) * d2r;
  const inc = (el.incDeg || 0) * d2r;
  const u = (el.argPeriDeg || 0) * d2r + trueAnomaly;
  const cosOm = Math.cos(Om), sinOm = Math.sin(Om);
  const cosU = Math.cos(u), sinU = Math.sin(u);
  const cosI = Math.cos(inc), sinI = Math.sin(inc);
  const xEcl = cosOm * cosU - sinOm * sinU * cosI;
  const yEcl = sinOm * cosU + cosOm * sinU * cosI;
  const zEcl = sinU * sinI;
  let lon = Math.atan2(yEcl, xEcl);
  if (lon < 0) lon += tau;
  const lat = Math.asin(Math.max(-1, Math.min(1, zEcl)));
  return { xEcl, yEcl, zEcl, lon, lat };
}

// Exact Keplerian heliocentric longitude (rad) and true elliptical radius (AU) via
// 3rd-order Halley solver (converges to 1e-12 even at Halley's Comet e = 0.967143).
function _j2000State(id, date = new Date()) {
  const el = WORLD_J2000_ELEMENTS[id];
  if (!el) return null;
  const dt = _j2000ToDate(date);
  const utcMs = dt.getTime();
  const d2r = Math.PI / 180;
  const tau = Math.PI * 2;
  const wbarRad = (el.wbar || 0) * d2r;
  let M;
  if (typeof el.TperiMs === 'number' && el.periodDays > 0) {
    const dtDays = (utcMs - el.TperiMs) / 86400000;
    M = ((dtDays / el.periodDays) * tau) % tau;
    if (M > Math.PI) M -= tau;
    else if (M < -Math.PI) M += tau;
  } else {
    const d = (utcMs - WORLD_J2000_MS) / 86400000;
    const Ldeg = el.L0 + el.n * d;
    M = ((Ldeg - el.wbar) * d2r + Math.PI) % tau;
    if (M < 0) M += tau;
    M -= Math.PI;
  }
  const e = el.e;
  let E;
  if (e > 0.8 && Math.abs(M) < 0.25) {
    E = M < 0 ? -Math.cbrt(-6 * M) : Math.cbrt(6 * M);
  } else {
    E = M + e * Math.sin(M);
  }
  for (let i = 0; i < 16; i++) {
    const sinE = Math.sin(E);
    const cosE = Math.cos(E);
    const f = E - e * sinE - M;
    const fp = 1 - e * cosE;
    const fpp = e * sinE;
    const denom = fp - (0.5 * f * fpp) / Math.max(fp, 1e-9);
    const dE = f / Math.max(denom, 1e-9);
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E * 0.5), Math.sqrt(1 - e) * Math.cos(E * 0.5));
  const a = el.a || (typeof REAL_PLANET_AU !== 'undefined' ? REAL_PLANET_AU[id] : 0) || 0;
  const rAU = a > 0 ? a * (1 - e * Math.cos(E)) : 0;
  if (el.incDeg !== undefined) {
    const ecl = _j2000PerifocalToEcliptic(el, v);
    return {
      angle: ecl.lon, lon: ecl.lon, lat: ecl.lat,
      rAU, trueAnomaly: v,
      xEcl: ecl.xEcl, yEcl: ecl.yEcl, zEcl: ecl.zEcl
    };
  }
  let nu = (wbarRad + v) % tau;
  if (nu < 0) nu += tau;
  return { angle: nu, lon: nu, lat: 0, rAU, trueAnomaly: v };
}

function _j2000Angle(id, date = new Date()) {
  const st = _j2000State(id, date);
  return st ? st.angle : null;
}

function _j2000RadiusAU(id, date = new Date()) {
  const st = _j2000State(id, date);
  return st ? st.rAU : null;
}

function _j2000LunarElongation(date = new Date()) {
  const dt = _j2000ToDate(date);
  const d = (dt.getTime() - WORLD_J2000_MS) / 86400000;
  const d2r = Math.PI / 180;
  const Ddeg = 297.8501921 + 12.19074912 * d;
  const Mm = (134.9633964 + 13.06499295 * d) * d2r;
  const tau = Math.PI * 2;
  let a = ((Ddeg + 6.289 * Math.sin(Mm)) * d2r) % tau;
  if (a < 0) a += tau;
  return a;
}

// 3D orbital inclinations (rad): Pluto (true 17.16°) & Halley (true 162.26° retrograde) use exact 3D perifocal rotation;
// distant dwarfs use gentle inclination so high-inclination worlds tilt cleanly out of the ecliptic.
const WORLD_ORBIT_INCLINATION = {
  pluto:    { inc: 17.16 * (Math.PI / 180), nodeDeg: 110.30 },
  eris:     { inc: 0.090, nodeDeg:  35.9 },
  pallas:   { inc: 0.065, nodeDeg: 173.1 },
  gonggong: { inc: 0.065, nodeDeg: 336.9 },
  sedna:    { inc: 0.045, nodeDeg: 144.5 },
  comet:    { inc: 162.26269 * (Math.PI / 180), nodeDeg: 58.42008 }
};

// Map true heliocentric elliptical radius (AU) to exact 3D scene radius (u),
// keeping sceneRadiusToRealAU(pos.length()) === rAU identically for every body!
function _j2000OrbitRadius3D(id, rAU, baseOrbitR = 0) {
  if (rAU > 0 && typeof realAUToSceneRadius === 'function') {
    return Math.max(180, realAUToSceneRadius(rAU));
  }
  const el = WORLD_J2000_ELEMENTS[id];
  if (el && el.a > 0 && rAU > 0 && baseOrbitR > 0) {
    return Math.max(180, baseOrbitR * (rAU / el.a));
  }
  return baseOrbitR || 0;
}

// Compute exact 3D heliocentric position on a body's true off-center Keplerian ellipse (Sun at focus).
// Guarantees Math.hypot(x, y, z) === rScene so sceneRadiusToRealAU(|pos|) === trueHelioAU!
function _j2000OrbitPos3D(id, lon, rAU, baseOrbitR, out, stateOpt) {
  const dst = out || new THREE.Vector3();
  const el = WORLD_J2000_ELEMENTS[id];
  if (el && el.incDeg !== undefined) {
    const d2r = Math.PI / 180;
    let xEcl, yEcl, zEcl, useAU = rAU;
    if (stateOpt && typeof stateOpt.xEcl === 'number') {
      xEcl = stateOpt.xEcl;
      yEcl = stateOpt.yEcl;
      zEcl = stateOpt.zEcl;
      if (!(useAU > 0) && stateOpt.rAU > 0) useAU = stateOpt.rAU;
    } else {
      const Om = (el.nodeDeg || 0) * d2r;
      const inc = el.incDeg * d2r;
      const cosI = Math.cos(inc);
      const sinI = Math.sin(inc);
      const dlon = lon - Om;
      const u = Math.atan2(Math.sin(dlon) / cosI, Math.cos(dlon));
      const cosOm = Math.cos(Om), sinOm = Math.sin(Om);
      const cosU = Math.cos(u), sinU = Math.sin(u);
      xEcl = cosOm * cosU - sinOm * sinU * cosI;
      yEcl = sinOm * cosU + cosOm * sinU * cosI;
      zEcl = sinU * sinI;
      if (!(useAU > 0) && el.a > 0) {
        const nu = u - (el.argPeriDeg || 0) * d2r;
        const e = el.e || 0;
        useAU = (el.a * (1 - e * e)) / Math.max(0.01, 1 + e * Math.cos(nu));
      }
    }
    const rScene = _j2000OrbitRadius3D(id, useAU, baseOrbitR);
    return dst.set(xEcl * rScene, zEcl * rScene, yEcl * rScene);
  }
  let useAU = rAU;
  if (!(useAU > 0) && el && el.a > 0) {
    const wbarRad = (el.wbar || 0) * (Math.PI / 180);
    const e = el.e || 0;
    useAU = (el.a * (1 - e * e)) / Math.max(0.01, 1 + e * Math.cos(lon - wbarRad));
  }
  const rScene = el ? _j2000OrbitRadius3D(id, useAU, baseOrbitR) : (baseOrbitR || 0);
  const incDef = WORLD_ORBIT_INCLINATION[id];
  if (incDef && incDef.inc > 0) {
    const nodeRad = incDef.nodeDeg * (Math.PI / 180);
    const sinLat = Math.sin(lon - nodeRad) * Math.sin(incDef.inc);
    const cosLat = Math.sqrt(Math.max(0, 1 - sinLat * sinLat));
    return dst.set(Math.cos(lon) * cosLat * rScene, sinLat * rScene, Math.sin(lon) * cosLat * rScene);
  }
  return dst.set(Math.cos(lon) * rScene, 0, Math.sin(lon) * rScene);
}

// Evaluate exact 3D orbital curve point from true anomaly nu (rad) for both 3D inclined & planar ellipses.
function _j2000OrbitPosFromTrueAnomaly(id, trueAnomaly, baseOrbitR, out) {
  const dst = out || new THREE.Vector3();
  const el = WORLD_J2000_ELEMENTS[id];
  if (!el) return dst.set(Math.cos(trueAnomaly) * (baseOrbitR || 0), 0, Math.sin(trueAnomaly) * (baseOrbitR || 0));
  const e = el.e || 0;
  const rAU = el.a > 0 ? (el.a * (1 - e * e)) / Math.max(0.01, 1 + e * Math.cos(trueAnomaly)) : 0;
  if (el.incDeg !== undefined) {
    const ecl = _j2000PerifocalToEcliptic(el, trueAnomaly);
    const rScene = _j2000OrbitRadius3D(id, rAU, baseOrbitR);
    return dst.set(ecl.xEcl * rScene, ecl.zEcl * rScene, ecl.yEcl * rScene);
  }
  const lon = (el.wbar || 0) * (Math.PI / 180) + trueAnomaly;
  return _j2000OrbitPos3D(id, lon, rAU, baseOrbitR, dst);
}

// Pure indexed BufferGeometry ribbon tracing a body's exact 3D off-center Keplerian ellipse
// (zero LineBasicMaterial/LineSegments; works seamlessly with fwidth anti-aliased hairline shader!).
function makeEllipticalOrbitGeo(id, baseOrbitR, halfBand, segs = 320) {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx = new Uint16Array(segs * 6);
  const tau = Math.PI * 2;
  const el = WORLD_J2000_ELEMENTS[id];
  // Orbital plane normal in Three.js (x, y, z) = (xEcl, zEcl, yEcl) so ribbon stays uniform-width even at e = 0.967!
  let nx = 0, ny = 1, nz = 0;
  if (el && el.incDeg !== undefined) {
    const d2r = Math.PI / 180;
    const Om = (el.nodeDeg || 0) * d2r;
    const inc = el.incDeg * d2r;
    nx = Math.sin(Om) * Math.sin(inc);
    ny = Math.cos(inc);
    nz = -Math.cos(Om) * Math.sin(inc);
  }
  const pts = new Array(segs);
  for (let i = 0; i < segs; i++) {
    const nu = (i / segs) * tau;
    pts[i] = _j2000OrbitPosFromTrueAnomaly(id, nu, baseOrbitR, new THREE.Vector3());
  }
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const cur = pts[i % segs];
    const prev = pts[(i - 1 + segs) % segs];
    const next = pts[(i + 1) % segs];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    // In-plane ribbon side vector = tangent x orbitNormal
    let sx = ty * nz - tz * ny;
    let sy = tz * nx - tx * nz;
    let sz = tx * ny - ty * nx;
    const sLen = Math.hypot(sx, sy, sz);
    if (sLen > 1e-5) {
      const k = halfBand / sLen;
      sx *= k; sy *= k; sz *= k;
    } else {
      sx = halfBand; sy = 0; sz = 0;
    }
    const vBase = i * 2;
    pos[vBase * 3]     = cur.x - sx;
    pos[vBase * 3 + 1] = cur.y - sy;
    pos[vBase * 3 + 2] = cur.z - sz;
    pos[(vBase + 1) * 3]     = cur.x + sx;
    pos[(vBase + 1) * 3 + 1] = cur.y + sy;
    pos[(vBase + 1) * 3 + 2] = cur.z + sz;
    uvs[vBase * 2]     = u;
    uvs[vBase * 2 + 1] = 0;
    uvs[(vBase + 1) * 2]     = u;
    uvs[(vBase + 1) * 2 + 1] = 1;
    if (i < segs) {
      const i0 = vBase;
      const i1 = vBase + 1;
      const i2 = vBase + 2;
      const i3 = vBase + 3;
      const o = i * 6;
      idx[o] = i0; idx[o + 1] = i1; idx[o + 2] = i2;
      idx[o + 3] = i1; idx[o + 4] = i3; idx[o + 5] = i2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

// Depth-tested, screen-space anti-aliased orbital hairline that cleanly fades
// around its host body's sphere & foreground disc so orbit tracks never slice
// harshly across a planet's face when viewing from near the ecliptic.
function makeOrbitTrackMat(color, opacity, px = 1.35, bodyRadius = 1, moonRadius = 0, isRibbon = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uBodyPos: { value: new THREE.Vector3() },
      uBodyRadius: { value: bodyRadius },
      uMoonPos: { value: new THREE.Vector3() },
      uMoonRadius: { value: moonRadius },
      uIsRibbon: { value: isRibbon ? 1.0 : 0.0 }
    },
    vertexShader: `
      varying vec2 vP;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vP = position.xy;
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uBodyPos;
      uniform float uBodyRadius;
      uniform vec3 uMoonPos;
      uniform float uMoonRadius;
      uniform float uIsRibbon;
      varying vec2 vP;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      float discAtten(vec3 center, float rad, vec3 seg, float segLen, vec3 rd) {
        vec3 camToBody = center - cameraPosition;
        float bodyDist = length(camToBody);
        float proj = dot(camToBody, rd);
        if (proj <= 0.0 || segLen >= proj) return 1.0;
        float perpDist = length(camToBody - rd * proj);
        float closeView = smoothstep(rad * 9.5, rad * 4.5, bodyDist);
        float inDisc = 1.0 - smoothstep(rad * 0.96, rad * 1.24, perpDist);
        return 1.0 - inDisc * closeView * 0.94;
      }
      void main() {
        if (uOpacity <= 0.002) discard;
        float d = uIsRibbon > 0.5 ? ((vUv.y - 0.5) * 2.0) : (length(vP) - 1.0);
        float w = max(fwidth(d), 1e-5);
        float distPx = abs(d) / w;
        float core = 1.0 - smoothstep(${(px * 0.5).toFixed(2)}, ${(px * 0.5 + 1.05).toFixed(2)}, distPx);
        float glow = exp(-distPx * 0.52) * 0.26;
        float a = clamp(core + glow, 0.0, 1.0);
        if (a <= 0.004) discard;
        // Softly fade orbit hairline where its own orbiting body sits on the track
        float bodyFade = uMoonRadius > 0.01
          ? smoothstep(uMoonRadius * 1.15, uMoonRadius * 2.45, length(vWorldPos - uMoonPos))
          : smoothstep(uBodyRadius * 1.15, uBodyRadius * 2.45, length(vWorldPos - uBodyPos));
        // Softly fade foreground orbit arcs projecting straight across the host planet's disc up close
        vec3 seg = vWorldPos - cameraPosition;
        float segLen = length(seg);
        vec3 rd = seg / max(segLen, 0.0001);
        float discFade = discAtten(uBodyPos, uBodyRadius, seg, segLen, rd);
        if (uMoonRadius > 0.01) {
          discFade *= discAtten(uMoonPos, uMoonRadius, seg, segLen, rd);
        }
        float finalA = a * uOpacity * bodyFade * discFade;
        if (finalA <= 0.003) discard;
        gl_FragColor = vec4(uColor * finalA, finalA);
      }`
  });
}

class SolarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map(); // id -> { def, group, mesh, worldPos, radius, orbitR, angle, parentId }
    this.moons = [];
    this.auroras = [];
    this.orbitRings = [];
    this.moonOrbitRings = [];
    this.orbitsEnabled = typeof SAVE === 'undefined' || SAVE.orbitsOn !== false;
    this._tacticalOrbits = false;
    this.crystals = [];
    this.debris = [];
    this.dynamicGroup = new THREE.Group();
    scene.add(this.dynamicGroup);
    this.crystalField = new CrystalField(scene, 1); // retained stub; v4 removes scattered space crystals
    this._tmpV = new THREE.Vector3();
    this.epochDate = new Date();
    this.simUtcMs = this.epochDate.getTime();
    this._lastSimDateStr = _formatUtcDateStr(this.simUtcMs);

    this.buildStarfield();
    this.nebulaDome = createNebulaSkyDome(125000);
    scene.add(this.nebulaDome);
    this.buildSolarSystem();
    this.buildAsteroidBelts();
    this.buildNeighborSystems();
    this.buildHalleyComet();
    this._upgradeCometComa();
    this.updateCometFromEpoch?.(this.epochDate);
  }

  getSimDateStr() {
    return _formatUtcDateStr(this.simUtcMs);
  }

  // Replace Halley's hollow-core solar-corona sprite with a soft center-bright
  // icy-cyan radial coma glow peaking at r=0 (zero dark "black hole" interior)
  // plus a subtle frosted icy sheen on the nucleus.
  _upgradeCometComa() {
    const rec = this.cometRec;
    if (!rec || !rec.group) return;
    const grp = rec.group;
    for (let i = grp.children.length - 1; i >= 0; i--) {
      const ch = grp.children[i];
      if (ch !== rec.mesh && ch.isMesh && ch.material?.uniforms?.uCore !== undefined) {
        grp.remove(ch);
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material) ch.material.dispose();
      }
    }
    if (rec.mesh && !rec.mesh.userData?.isSculptedNucleus && typeof sciFiMat === 'function') {
      rec.mesh.material = sciFiMat(0x4a4e58, {
        roughness: 0.78, metalness: 0.05,
        emissive: 0x7ce6ff, emissiveIntensity: 0.03,
        rimColor: 0xdcf6ff, rimStrength: 0.30,
        unique: true
      });
    }
    this._cometDormantCol = new THREE.Color(rec.mesh?.userData?.isSculptedNucleus ? 0x262930 : 0x4a4e58);
    this._cometActiveCol = new THREE.Color(rec.mesh?.userData?.isSculptedNucleus ? 0x5c7284 : 0xbcecff);
    this._cometEmissiveCol = new THREE.Color(0x7ce6ff);
    const comaMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: GLOBAL_TIME,
        uCoreCol: { value: new THREE.Color(0xdcf6ff) },
        uHaloCol: { value: new THREE.Color(0x6fe6ff) },
        uStrength: { value: 0.92 }
      },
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
        uniform float uTime; uniform vec3 uCoreCol; uniform vec3 uHaloCol; uniform float uStrength;
        varying vec2 vUv;
        void main() {
          float r = length(vUv) * 2.0;
          if (r > 1.0) discard;
          float edge = smoothstep(1.0, 0.22, r);
          float breathe = 0.96 + 0.04 * sin(uTime * 1.4);
          // Strictly monotonically decreasing center-bright icy coma (peaks softly at r = 0)
          float core = exp(-r * r * 30.0);
          float inner = exp(-r * r * 7.0) * 0.58;
          float halo = exp(-r * 3.6) * 0.34 * edge;
          float a = clamp(core + inner + halo, 0.0, 1.0);
          vec3 col = (uCoreCol * (core * 1.15 + inner * 0.45) + uHaloCol * (inner * 0.60 + halo)) * uStrength * breathe;
          gl_FragColor = vec4(col, a);
        }`
    });
    const comaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), comaMat);
    comaMesh.scale.setScalar(10.8);
    comaMesh.frustumCulled = false;
    comaMesh.renderOrder = 1;
    grp.add(comaMesh);
    this.cometComa = comaMesh;
  }

  // Starfield + nebula are a sky backdrop: keep them centered on the camera so
  // the spacious system can never fly past them.
  followSky(pos) {
    this.stars.position.copy(pos);
    this.nebulaDome.position.copy(pos);
  }

  // Razor-sharp Hertzsprung-Russell spectral GPU starfield (continuous O/B/A/F/G/K/M
  // blackbody tinting with restrained saturation, realistic power-law apparent magnitude,
  // dense tilted Milky Way river, crisp deep-field astrophotograph optical PSF)
  buildStarfield() {
    const rng = makeRng(42077);
    const total = 3900;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const sz = new Float32Array(total);
    const phase = new Float32Array(total);
    const tmpCol = new THREE.Color();
    const fallbackPalette = [
      new THREE.Color(0x9ac2ff), // O/B blue-white
      new THREE.Color(0xbfd8ff), // B/A crisp ice-white
      new THREE.Color(0xf4f7ff), // A/F pure white
      new THREE.Color(0xfff0d1), // G warm cream
      new THREE.Color(0xffd6a0), // K pale gold
      new THREE.Color(0xffaf86)  // M soft coral-amber
    ];

    const tiltC = Math.cos(0.61), tiltS = Math.sin(0.61); // matches nebula galactic plane
    for (let i = 0; i < total; i++) {
      let x, y, z;
      const inMilkyWay = i < 1650;
      const dist = 108000 + rng() * 10000;
      if (inMilkyWay) {
        const theta = rng() * Math.PI * 2;
        const spread = (rng() - 0.5) * 0.24 + (rng() - 0.5) * 0.14;
        const gx = Math.cos(theta) * Math.cos(spread) * dist;
        const gy = Math.sin(spread) * dist;
        const gz = Math.sin(theta) * Math.cos(spread) * dist;
        x = gx;
        y = gy * tiltC - gz * tiltS;
        z = gy * tiltS + gz * tiltC;
      } else {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u) * dist;
        x = r * Math.cos(theta);
        y = u * dist;
        z = r * Math.sin(theta);
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      // Realistic magnitude distribution: thousands of faint pinpoints, select crisp hero stars
      const mag = Math.pow(rng(), 4.2);
      const isHero = i >= total - 95;
      const bright = isHero ? (0.95 + rng() * 0.48) : (0.32 + mag * 0.95);
      // Authentic H-R spectral distribution: young O/B/A enriched slightly in Milky Way, balanced K/M giants across sky
      const specT = isHero
        ? rng()
        : (inMilkyWay ? Math.pow(rng(), 1.12) : Math.pow(rng(), 0.94));
      const satScale = isHero ? 1.08 : lerp(0.84, 1.06, mag);
      const sc = typeof sampleHRStarColor === 'function'
        ? sampleHRStarColor(specT, tmpCol, satScale)
        : fallbackPalette[Math.min(fallbackPalette.length - 1, Math.floor(specT * fallbackPalette.length))];
      col[i * 3] = sc.r * bright;
      col[i * 3 + 1] = sc.g * bright;
      col[i * 3 + 2] = sc.b * bright;
      sz[i] = isHero ? (4.0 + rng() * 3.2) : (1.15 + mag * 2.9);
      phase[i] = rng() * 6.283;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: GLOBAL_TIME,
        uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uStarBright: { value: 1.0 },
        uTwinkle: { value: 1.0 }
      },
      vertexShader: `
        attribute vec3 color;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uDpr;
        uniform float uStarBright;
        uniform float uTwinkle;
        varying vec3 vCol;
        varying float vHero;
        void main() {
          float twAmp = 0.10 * uTwinkle;
          float tw = clamp((1.0 - twAmp) + twAmp * sin(uTime * (1.2 + fract(aPhase) * 2.2) + aPhase * 11.0), 0.25, 1.35);
          vCol = color * tw * uStarBright;
          vHero = smoothstep(3.6, 5.8, aSize);
          gl_PointSize = clamp(aSize * uDpr, 1.0, 12.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uStarBright;
        varying vec3 vCol;
        varying float vHero;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float core = exp(-r * r * 54.0);
          float halo = exp(-r * 7.8) * 0.30;
          float spike = (exp(-abs(d.x) * 38.0) * exp(-abs(d.y) * 6.5) + exp(-abs(d.y) * 38.0) * exp(-abs(d.x) * 6.5)) * vHero * 0.42;
          float a = core + halo + spike;
          if (a < 0.01) discard;
          // Deep-field astrophotograph PSF: crisp luminous pinpoint core + delicate spectrally tinted halo & spikes
          vec3 coreTint = mix(vCol, vec3(1.0, 0.99, 0.97) * max(vCol.r, max(vCol.g, vCol.b)), 0.28 + 0.24 * vHero);
          vec3 c = coreTint * core + vCol * (halo * 1.12 + spike) + vec3(1.0, 0.99, 0.97) * core * core * vHero * 0.36 * uStarBright;
          gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
        }`
    });
    this.stars = new THREE.Points(geo, mat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  setOrbitVisibility(tactical) {
    this._tacticalOrbits = !!tactical;
    const O = ORBIT_TRACK_OPACITY;
    const show = this.orbitsEnabled || this._tacticalOrbits;
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const opScale = (ec && typeof ec.orbitOpacity === 'number') ? ec.orbitOpacity : 1;
    const showComet = !(ec && ec.showComet === false);
    for (const tr of this.orbitRings) {
      const mul = tr.userData.opMul || 1.0;
      const op = show ? (this._tacticalOrbits ? O.tactical : O.quiet) * mul * opScale : 0;
      const allow = tr === this.cometTrack ? showComet : true;
      tr.visible = show && allow && op > 0.01;
      tr.material.uniforms.uOpacity.value = op;
    }
    for (const tr of this.moonOrbitRings) {
      const op = show ? (this._tacticalOrbits ? O.moonTactical : O.moonQuiet) * opScale : 0;
      tr.visible = show && op > 0.01;
      tr.material.uniforms.uOpacity.value = op;
    }
  }

  setOrbitsEnabled(on) {
    this.orbitsEnabled = !!on;
    this.setOrbitVisibility(this._tacticalOrbits);
  }

  buildSolarSystem() {
    for (const def of SOLAR_BODIES) {
      const group = new THREE.Group();
      this.scene.add(group);

      // Subtle, crisp anti-aliased true off-center Keplerian elliptical orbital track (Sun at focus!)
      let track = null;
      if (def.orbitR > 0) {
        const isMajor = def.category === 'planet';
        const band = clamp(def.orbitR * 0.032, 24, 180);
        const col = isMajor ? 0x8acaf8 : 0x7d9ec8;
        const opMul = isMajor ? 1.0 : 0.72;
        const hasEllipse = !!WORLD_J2000_ELEMENTS[def.id];
        track = new THREE.Mesh(
          hasEllipse ? makeEllipticalOrbitGeo(def.id, def.orbitR, band * 0.5, 320) : hairlineRingGeo(def.orbitR, band, 360),
          makeOrbitTrackMat(col, ORBIT_TRACK_OPACITY.quiet * opMul, isMajor ? 1.4 : 1.15, def.radius, 0, hasEllipse)
        );
        track.renderOrder = 0;
        track.frustumCulled = false;
        track.userData.opMul = opMul;
        track.userData.bodyId = def.id;
        track.visible = this.orbitsEnabled;
        if (!hasEllipse) {
          track.scale.setScalar(def.orbitR);
          track.rotation.x = -Math.PI / 2;
        }
        this.scene.add(track);
        this.orbitRings.push(track);
      }

      // Tilt pivot (accurate axial obliquity!)
      const tiltPivot = new THREE.Group();
      tiltPivot.rotation.z = THREE.MathUtils.degToRad(def.tilt || 0);
      group.add(tiltPivot);

      const atmoMap = {
        venus: 0xffd890, earth: 0x5aa8ff, mars: 0xf09a6a, jupiter: 0xf0c08a, saturn: 0xf2d9a0,
        uranus: 0x9af4ff, neptune: 0x5f8cff, pluto: 0x9cc4ff, planet_nine: 0x6ea0ff
      };
      const atmoStrMap = { venus: 0.95, earth: 0.85, mars: 0.5, jupiter: 0.5, saturn: 0.45, uranus: 0.7, neptune: 0.75, pluto: 0.35, planet_nine: 0.62 };
      const ringTex = def.rings ? makeRingTexture(!!def.rings.faint) : null;
      if (ringTex) markShared(ringTex);
      const mat = makePlanetMaterial(def.id, {
        radius: def.radius, ringTex,
        ringR: def.rings ? [def.rings.inner / def.radius, def.rings.outer / def.radius] : null
      });
      mat.depthTest = true;
      mat.depthWrite = true;
      const mesh = new THREE.Mesh(PLANET_SPHERE_ULTRA, mat);
      mesh.renderOrder = 0;
      if (def.ellipsoid) {
        mesh.scale.set(def.radius * def.ellipsoid[0], def.radius * def.ellipsoid[1], def.radius * def.ellipsoid[2]);
      } else {
        mesh.scale.setScalar(def.radius);
      }
      mesh.userData.bodyId = def.id;
      tiltPivot.add(mesh);

      // v3: swirling procedural cloud shell (crisp, animated, sun-lit)
      let cloudMesh = null;
      if (def.id === 'earth') {
        cloudMesh = new THREE.Mesh(GEO.sphereHi, markShared(makeCloudMaterial()));
        cloudMesh.scale.setScalar(def.radius * 1.018);
        tiltPivot.add(cloudMesh);
      }

      // Sun: crisp tightened streamer corona & outer halo (never a 25°-wide orange wall from Earth orbit!)
      if (def.id === 'sun') {
        const corona = makeCoronaSprite(def.radius * 2.25, 0xffb84a, 0.95, 0.76);
        group.add(corona);
        this.sunCorona = corona;
        const halo = makeCoronaSprite(def.radius * 3.4, 0xff7a20, 0.34, 0.52);
        group.add(halo);
        this.sunHalo = halo;
      }

      let atmoMesh = null;
      const twilightMap = { earth: 0xf48c68, mars: 0xf0925c, venus: 0xffc060 };
      if (atmoMap[def.id]) {
        atmoMesh = createAtmosphereShell(def.radius, atmoMap[def.id], atmoStrMap[def.id] * 0.95, PLANET_SUN, twilightMap[def.id] ?? null);
        group.add(atmoMesh);
      }

      // Volumetric polar auroras (Earth, Jupiter, Saturn, Uranus, Neptune) sharing 1 lightweight cylinder geometry
      let auroraRec = null;
      if (typeof createPlanetAuroras === 'function') {
        auroraRec = createPlanetAuroras(def.id, def.radius, PLANET_SUN);
        if (auroraRec) {
          tiltPivot.add(auroraRec.group);
          this.auroras.push(auroraRec);
        }
      }

      // Planetary ring systems: lit by the sun, with the planet's shadow across them
      let ringMesh = null;
      const ringBaseR = def.radius * (def.ellipsoid ? def.ellipsoid[1] : 1);
      if (def.rings) {
        const rGeo = new THREE.RingGeometry(def.rings.inner, def.rings.outer, 160, 2);
        const posAttr = rGeo.attributes.position;
        const uvAttr = rGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const dist = Math.hypot(posAttr.getX(i), posAttr.getY(i));
          uvAttr.setXY(i, clamp((dist - def.rings.inner) / (def.rings.outer - def.rings.inner), 0, 1), 0.5);
        }
        ringMesh = new THREE.Mesh(rGeo, makeRingMaterial(ringTex, ringBaseR, PLANET_SUN, def.rings.faint ? 0.75 : 1));
        ringMesh.rotation.x = -Math.PI / 2;
        tiltPivot.add(ringMesh);
      }

      // v4: No floating 3D name pills cluttering deep space — diegetic EVE hairline brackets handle target readout!

      const j2k = def.orbitR > 0 ? _j2000State(def.id, this.epochDate) : null;
      const angle = j2k ? j2k.angle : (def.startAngle || 0);
      if (j2k) {
        _j2000OrbitPos3D(def.id, angle, j2k.rAU, def.orbitR, group.position, j2k);
      } else {
        group.position.set(Math.cos(angle) * def.orbitR, 0, Math.sin(angle) * def.orbitR);
      }
      if (track && track.material.uniforms?.uBodyPos) {
        track.material.uniforms.uBodyPos.value.copy(group.position);
      }

      const rec = {
        id: def.id, def, group, mesh, cloudMesh, tiltPivot, atmoMesh, aurora: auroraRec,
        _atmoBaseScale: atmoMesh ? atmoMesh.scale.x : 1,
        ringMesh, _ringBaseR: ringBaseR,
        angle,
        trueHelioAU: j2k ? j2k.rAU : 0,
        orbitR: def.orbitR, radius: def.radius,
        worldPos: group.position.clone(),
        _prevWorldPos: group.position.clone()
      };
      this.bodies.set(def.id, rec);

      // Build Moons orbiting this planet!
      if (def.moons) {
        for (const mdef of def.moons) {
          const mGroup = new THREE.Group();
          group.add(mGroup);

          // Crisp subtle depth-tested moon orbit hairline (fades cleanly across host planet disc up close)
          const moBand = clamp(mdef.dist * 0.06, 3.0, 22);
          const moTrack = new THREE.Mesh(
            hairlineRingGeo(mdef.dist, moBand, 128),
            makeOrbitTrackMat(0x90c8f0, ORBIT_TRACK_OPACITY.moonQuiet, 1.2, def.radius, mdef.radius)
          );
          moTrack.renderOrder = 0;
          moTrack.userData.parentId = def.id;
          moTrack.userData.moonId = mdef.id;
          moTrack.visible = this.orbitsEnabled;
          moTrack.scale.setScalar(mdef.dist);
          moTrack.rotation.x = -Math.PI / 2;
          group.add(moTrack);
          this.moonOrbitRings.push(moTrack);

          const usePlanetShader = !!PLANET_PARAMS[mdef.id] || !mdef.potato;
          const mGeo = (mdef.potato && !PLANET_PARAMS[mdef.id])
            ? GEO.dodeca
            : (HERO_MOON_IDS.has(mdef.id) ? PLANET_SPHERE_ULTRA : GEO.sphereHi);
          const mMat = usePlanetShader
            ? makePlanetMaterial(mdef.id, { radius: mdef.radius })
            : sciFiMat(mdef.color, { roughness: 0.75, metalness: 0.08 });
          mMat.depthTest = true;
          mMat.depthWrite = true;
          const mMesh = new THREE.Mesh(mGeo, mMat);
          mMesh.renderOrder = 0;
          if (mdef.potato) mMesh.scale.set(mdef.radius * 1.25, mdef.radius * 0.85, mdef.radius * 0.96);
          else mMesh.scale.setScalar(mdef.radius);
          mMesh.userData.bodyId = mdef.id;
          mGroup.add(mMesh);

          const ma = mdef.id === 'moon'
            ? ((angle + Math.PI + _j2000LunarElongation(this.epochDate)) % (Math.PI * 2))
            : (mdef.startAngle || 0);
          mGroup.position.set(Math.cos(ma) * mdef.dist, 0, Math.sin(ma) * mdef.dist);

          const mWorldPos = group.position.clone().add(mGroup.position);
          const mRec = {
            id: mdef.id, def: mdef, group: mGroup, mesh: mMesh, parentId: def.id,
            dist: mdef.dist, angle: ma, orbitSpeed: mdef.orbitSpeed, radius: mdef.radius,
            worldPos: mWorldPos,
            _prevWorldPos: mWorldPos.clone()
          };
          moTrack.material.uniforms.uBodyPos.value.copy(group.position);
          moTrack.material.uniforms.uMoonPos.value.copy(mRec.worldPos);
          this.moons.push(mRec);
          this.bodies.set(mdef.id, mRec);
        }
      }
    }
  }

  // Main Asteroid Belt (between Mars & Jupiter), Kuiper Belt (beyond Neptune),
  // Jupiter & Neptune L4/L5 Trojan Swarms (±60° ahead/behind), and Inner Oort Cloud halo
  buildAsteroidBelts() {
    const rng = makeRng(9091);
    const beltMat = markShared(rockInstancedMat(0xffffff, { sunPos: PLANET_SUN }));
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    this._beltInsts = [];
    this._beltBands = [];

    // Realistic power-law size distribution so belt rocks are genuinely visible yet smaller than Hygiea/Vesta/Ceres!
    const makeBelt = (count, rMin, rMax, ySpread, colArr, minS, maxS, sphericalBand = false, power = 2.35) => {
      const inst = new THREE.InstancedMesh(GEO.dodeca, beltMat, count);
      inst.frustumCulled = false;
      inst.userData.maxCount = count;
      this._beltInsts.push(inst);
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const r = rMin + rng() * (rMax - rMin);
        const y = sphericalBand
          ? Math.sin((rng() - 0.5) * Math.PI) * (ySpread * 0.5)
          : (rng() - 0.5) * ySpread;
        const rHoriz = sphericalBand ? Math.sqrt(Math.max(0, r * r - y * y)) : r;
        const s = minS + Math.pow(rng(), power) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(angle) * rHoriz, y, Math.sin(angle) * rHoriz);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return { inst };
    };

    // Volumetric shimmering zodiacal dust & distant-asteroid band (gives the Asteroid & Kuiper Belts unmistakable presence!)
    const makeDustBand = (rIn, rOut, colWarm, colCool, peakAlpha, kirkwood = false) => {
      const geo = new THREE.RingGeometry(rIn, rOut, 256, 2);
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i), y = posAttr.getY(i);
        const rad = Math.hypot(x, y);
        const u = clamp((rad - rIn) / Math.max(1, rOut - rIn), 0, 1);
        const ang = (Math.atan2(y, x) / (Math.PI * 2)) + 0.5;
        uvAttr.setXY(i, u, ang);
      }
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: {
          uTime: GLOBAL_TIME,
          uWarm: { value: new THREE.Color(colWarm) },
          uCool: { value: new THREE.Color(colCool) },
          uAlpha: { value: peakAlpha },
          uKirk: { value: kirkwood ? 1.0 : 0.0 }
        },
        vertexShader: `
          varying vec2 vUv; varying vec3 vW;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime, uAlpha, uKirk; uniform vec3 uWarm, uCool;
          varying vec2 vUv; varying vec3 vW;
          float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float n2(vec2 p){
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            float u = vUv.x;
            float env = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.82, u);
            float dc = (u - 0.48) * 2.35;
            float core = exp(-(dc * dc));
            // Authentic Jupiter Kirkwood resonance gaps (3:1 & 5:2) in the Main Asteroid Belt
            float g1 = (u - 0.30) * 30.0;
            float g2 = (u - 0.62) * 32.0;
            float gap = 1.0 - uKirk * (0.48 * exp(-(g1 * g1)) + 0.38 * exp(-(g2 * g2)));
            float ang = vUv.y * 6.2831853;
            vec2 flow = vec2(u * 14.0, ang * 9.0 + uTime * 0.015);
            float wisps = 0.55 + 0.45 * n2(flow) * (0.7 + 0.3 * n2(flow * 2.4 + 4.1));
            float camD = length(cameraPosition - vW);
            // Smooth circular micro-motes (never flat square tiles!) that fade out up close where real 3D rocks shine
            vec2 g1p = vec2(u * 120.0, vUv.y * 1800.0);
            vec2 c1 = floor(g1p);
            vec2 f1 = fract(g1p) - vec2(0.25 + 0.5 * h2(c1 + 1.3), 0.25 + 0.5 * h2(c1 + 9.7));
            float d1 = dot(f1, f1);
            float sp1 = exp(-d1 * 42.0) * step(0.84, h2(c1 + 3.7));
            vec2 g2p = vec2(u * 72.0 + 7.3, vUv.y * 1050.0);
            vec2 c2 = floor(g2p);
            vec2 f2 = fract(g2p) - vec2(0.25 + 0.5 * h2(c2 + 5.1), 0.25 + 0.5 * h2(c2 + 2.9));
            float d2 = dot(f2, f2);
            float sp2 = exp(-d2 * 38.0) * step(0.88, h2(c2 + 11.4));
            float farSpark = smoothstep(130.0, 380.0, camD);
            float sparkle = (sp1 * 0.85 + sp2 * 0.55) * env * farSpark;
            // Smooth volumetric dust sheen softens gracefully inside the belt so 3D tumbling rocks take center stage
            float dustFade = mix(0.18, 1.0, smoothstep(55.0, 260.0, camD));
            float a = (env * (0.28 + 0.72 * core) * wisps * gap * uAlpha * dustFade) + sparkle * uAlpha * 1.85;
            if (a < 0.002) discard;
            vec3 col = mix(uCool, uWarm, clamp(0.35 + 0.65 * wisps, 0.0, 1.0)) + vec3(0.95, 0.92, 0.84) * sparkle * 0.75;
            gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.58));
          }`
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.frustumCulled = false;
      mesh.userData.baseAlpha = peakAlpha;
      this._beltBands.push(mesh);
      this.scene.add(mesh);
      return mesh;
    };

    // Main Asteroid Belt between Mars (1023 u) & Jupiter (1892 u):
    // 3,600 tumbling silicate/metallic asteroids (0.38..1.85 u — smaller than 10 Hygiea/Vesta/Ceres!)
    // + a shimmering volumetric zodiacal dust band with Kirkwood resonance gaps.
    const beltCols = [0xaba296, 0xc4b9ab, 0x8f877f, 0xd4c8b8, 0x9aa4b0];
    this.mainBelt = makeBelt(2200, 106 * ORBIT_SCALE, 150 * ORBIT_SCALE, 46, beltCols, 0.38, 1.68, false, 2.25);
    this.mainBeltCore = makeBelt(1400, 114 * ORBIT_SCALE, 141 * ORBIT_SCALE, 20, beltCols, 0.45, 1.85, false, 2.05);
    this.mainBeltBand = makeDustBand(104 * ORBIT_SCALE, 152 * ORBIT_SCALE, 0xd8c3a2, 0x9fb0c8, 0.21, true);

    // Icy Kuiper Belt & Scattered Disc beyond Neptune (3,800 frosted KBOs in outer + classical core + icy dust band)
    const kuiperCols = [0xa8d4f0, 0xdcf0ff, 0x89b4d6, 0xd8c0bc, 0xc4b8d8];
    this.kuiperBelt = makeBelt(2200, 364 * ORBIT_SCALE, 560 * ORBIT_SCALE, 105, kuiperCols, 0.55, 2.25, false, 2.25);
    this.kuiperCore = makeBelt(1600, 395 * ORBIT_SCALE, 520 * ORBIT_SCALE, 42, kuiperCols, 0.62, 2.45, false, 2.05);
    this.kuiperBand = makeDustBand(360 * ORBIT_SCALE, 568 * ORBIT_SCALE, 0xa8d8ff, 0x8b98d8, 0.22, false);

    // L4 (+60°) & L5 (-60°) Trojan Asteroid Swarms sharing beltMat (zero leak)
    const makeTrojan = (count, orbitR, colArr, rSpread = 26, ySpread = 18, minS = 0.11, maxS = 0.40) => {
      const inst = new THREE.InstancedMesh(GEO.dodeca, beltMat, count);
      inst.frustumCulled = false;
      inst.userData.maxCount = count;
      this._beltInsts.push(inst);
      for (let i = 0; i < count; i++) {
        // Triangular distribution clusters rocks densely around the Lagrange point with tapered tadpole wings
        const dAng = (rng() + rng() - 1) * 0.28; // ±16° arc along host planet's orbit
        const r = orbitR + (rng() + rng() - 1) * rSpread;
        const y = (rng() + rng() - 1) * ySpread;
        const s = minS + Math.pow(rng(), 2.8) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(dAng) * r, y, Math.sin(dAng) * r);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return inst;
    };

    // Jupiter Trojans: 160 dusty dark-carbonaceous rocks each at L4 (+60°) & L5 (-60°)
    const trojanCols = [0x786e65, 0x8a7f74, 0x665e57, 0x94877b, 0x706760];
    const jup = this.bodies.get('jupiter');
    const jupOrbitR = jup?.orbitR || 172 * ORBIT_SCALE;
    this.trojanL4 = makeTrojan(160, jupOrbitR, trojanCols, 55, 36);
    this.trojanL5 = makeTrojan(160, jupOrbitR, trojanCols, 55, 36);
    if (jup) {
      // Three.js +Y rotation sends (cos a, 0, sin a) -> (cos(a - rotY), 0, sin(a - rotY))
      this.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
      this.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
    }

    // Neptune Trojans: 80 pale icy rocks each locked at L4 (+60°) & L5 (-60°) along Neptune's orbit
    const nepTrojanCols = [0xb6d4e8, 0xd8ebf7, 0x96b8d2, 0xc9dce8, 0xa8c6dc];
    const nep = this.bodies.get('neptune');
    const nepOrbitR = nep?.orbitR || 348 * ORBIT_SCALE;
    this.nepTrojanL4 = makeTrojan(80, nepOrbitR, nepTrojanCols, 75, 48, 0.12, 0.42);
    this.nepTrojanL5 = makeTrojan(80, nepOrbitR, nepTrojanCols, 75, 48, 0.12, 0.42);
    if (nep) {
      this.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
      this.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
    }

    // 3D Spherical Oort Cloud & Inner Hills Cloud enclosing the entire Solar System:
    // 1) 1,400 frosted 3D comet nuclei across a true spherical shell + 700 Hills-Cloud bodies near Sedna/Planet Nine
    const oortCols = [0xdcf4ff, 0xf2faff, 0xb8e0fc, 0xe8dcff, 0x9ed4f5];
    this.oortCloud = makeBelt(1400, 572 * ORBIT_SCALE, 670 * ORBIT_SCALE, 1050 * ORBIT_SCALE, oortCols, 0.65, 2.35, true, 2.1);
    this.oortHills = makeBelt(700, 585 * ORBIT_SCALE, 655 * ORBIT_SCALE, 180, oortCols, 0.62, 2.30, false, 2.05);

    // 2) 2,400 twinkling frozen Oort comet-nuclei glints wrapping the full 3D sphere
    const oCount = 2400;
    const oPos = new Float32Array(oCount * 3);
    const oCol = new Float32Array(oCount * 3);
    const oSz = new Float32Array(oCount);
    const oPh = new Float32Array(oCount);
    const oPal = [new THREE.Color(0x9be2ff), new THREE.Color(0xdcf6ff), new THREE.Color(0xc4b8ff), new THREE.Color(0x7fc4f5)];
    for (let i = 0; i < oCount; i++) {
      const r = (568 + rng() * 104) * ORBIT_SCALE;
      // Blend full-sphere distribution with gentle Hills-cloud equatorial enrichment
      const eqBias = i < 900 ? (rng() - 0.5) * 0.42 : (rng() * 2 - 1) * 0.96;
      const sinLat = clamp(eqBias, -0.96, 0.96);
      const cosLat = Math.sqrt(Math.max(0, 1 - sinLat * sinLat));
      const ang = rng() * Math.PI * 2;
      oPos[i * 3] = Math.cos(ang) * cosLat * r;
      oPos[i * 3 + 1] = sinLat * r;
      oPos[i * 3 + 2] = Math.sin(ang) * cosLat * r;
      const sc = oPal[Math.floor(rng() * oPal.length)];
      const br = 0.42 + Math.pow(rng(), 2.2) * 0.78;
      oCol[i * 3] = sc.r * br; oCol[i * 3 + 1] = sc.g * br; oCol[i * 3 + 2] = sc.b * br;
      oSz[i] = 1.6 + Math.pow(rng(), 2.6) * 3.2;
      oPh[i] = rng() * 6.283;
    }
    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
    oGeo.setAttribute('color', new THREE.Float32BufferAttribute(oCol, 3));
    oGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(oSz, 1));
    oGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(oPh, 1));
    const oMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aPhase;
        uniform float uTime, uDpr;
        varying vec3 vCol; varying float vFade;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float camR = length(cameraPosition);
          // Subtly luminous inside Sol, blooming crisply at the Oort frontier & when viewed from outside Sol!
          float innerBoost = mix(0.46, 0.96, smoothstep(2600.0, 5600.0, camR));
          float outerBoost = smoothstep(7200.0, 12000.0, camR) * 0.25;
          vFade = clamp(innerBoost + outerBoost, 0.0, 1.0);
          float tw = 0.80 + 0.20 * sin(uTime * (0.9 + fract(aPhase) * 1.8) + aPhase * 9.0);
          vCol = color * tw;
          gl_PointSize = clamp(aSize * uDpr * mix(0.85, 1.45, smoothstep(3200.0, 9500.0, camR)), 1.3, 9.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vFade;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          float core = exp(-r2 * 44.0);
          float halo = exp(-sqrt(r2) * 7.5) * 0.34;
          float a = (core + halo) * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCol * a, clamp(a, 0.0, 0.9));
        }`
    });
    this.oortGlints = new THREE.Points(oGeo, oMat);
    this.oortGlints.frustumCulled = false;
    this.oortGlints.userData.maxCount = oCount;
    this.scene.add(this.oortGlints);

    // 3) Ethereal 3D Spherical Volumetric Oort Cloud Veil enclosing the Solar System (seamless 3D noise)
    const shellR = 648 * ORBIT_SCALE;
    const shellGeo = new THREE.SphereGeometry(shellR, 56, 36);
    const shellMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec3 vDir; varying vec3 vW;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vDir; varying vec3 vW;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
          float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
          return mix(a, b, f.z);
        }
        void main() {
          vec3 d = normalize(vDir);
          float lat = abs(d.y);
          // Denser frosted Hills Cloud belt near the ecliptic + wispy 3D spherical dome across the poles
          float hills = exp(-lat * lat * 7.5);
          float dome = 0.34 + 0.66 * hills;
          vec3 q = d * 5.2 + vec3(uTime * 0.004, 0.0, -uTime * 0.003);
          float w1 = n3(q);
          float w2 = n3(q * 2.15 + vec3(4.2, 1.7, 6.3));
          float wisp = smoothstep(0.20, 0.86, w1 * 0.62 + w2 * 0.38);
          float camR = length(cameraPosition);
          float camDist = length(cameraPosition - vW);
          vec3 V = normalize(cameraPosition - vW);
          // Outside-view feathery 3D spherical cloud halo (soft outer edge — cosmic cloud, never a hard soap bubble!)
          float outside = smoothstep(6600.0, 10200.0, camR);
          float ndv = abs(dot(d, V));
          float softEdge = smoothstep(0.0, 0.24, ndv);
          float limb = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.45) * softEdge;
          float insideA = dome * wisp * mix(0.055, 0.175, smoothstep(2600.0, 5800.0, camR));
          float outsideA = (0.075 * dome * (0.45 + 0.55 * wisp) + 0.36 * limb * (0.50 + 0.50 * wisp)) * (0.72 + 0.28 * hills) * smoothstep(0.0, 0.12, ndv);
          float nearSoft = smoothstep(140.0, 750.0, camDist);
          float a = mix(insideA, outsideA, outside) * nearSoft;
          if (a < 0.002) discard;
          vec3 col = mix(vec3(0.46, 0.65, 0.98), vec3(0.70, 0.90, 1.0), clamp(hills * 0.55 + limb * outside * 0.55 + w2 * 0.35, 0.0, 1.0));
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.52));
        }`
    });
    this.oortShell = new THREE.Mesh(shellGeo, shellMat);
    this.oortShell.frustumCulled = false;
    this.scene.add(this.oortShell);
  }

  // Distant Neighboring Star Systems & their faint 3D Spherical Oort Clouds visible when flying outside Sol!
  buildNeighborSystems() {
    const rng = makeRng(77419);
    const defs = [
      {
        id: 'alpha_cen', name: 'Alpha Centauri', distLabel: '4.37 ly',
        pos: [33500, 4200, -19500], oortR: 6600,
        starColor: 0xffeec2, oortColA: 0x8cc8f8, oortColB: 0xf4d8a4,
        starScale: 2400, glints: 460,
        companions: [
          { offset: [620, 180, 260], color: 0xffc67c, scale: 1650 },   // Alpha Cen B
          { offset: [-1750, -680, 920], color: 0xff7e58, scale: 980 }  // Proxima Centauri
        ]
      },
      {
        id: 'barnards', name: "Barnard's Star", distLabel: '5.96 ly',
        pos: [8500, -2500, -40500], oortR: 4800,
        starColor: 0xff8d5c, oortColA: 0xb68cf0, oortColB: 0xe8a88a,
        starScale: 1650, glints: 280
      },
      {
        id: 'sirius', name: 'Sirius A & B', distLabel: '8.60 ly',
        pos: [-34000, -8200, 32500], oortR: 7800,
        starColor: 0xb0e2ff, oortColA: 0x7bc8ff, oortColB: 0xd4f0ff,
        starScale: 3100, glints: 460,
        companions: [
          { offset: [680, -220, -340], color: 0xe8f6ff, scale: 880 }   // Sirius B white dwarf
        ]
      },
      {
        id: 'eps_eri', name: 'Epsilon Eridani', distLabel: '10.5 ly',
        pos: [36500, 10800, 33000], oortR: 5600,
        starColor: 0xffcc78, oortColA: 0x98c2e8, oortColB: 0xf0c988,
        starScale: 1950, glints: 280
      },
      {
        id: 'tau_ceti', name: 'Tau Ceti', distLabel: '11.9 ly',
        pos: [-36500, 11800, -26000], oortR: 5800,
        starColor: 0xffe4aa, oortColA: 0x84d2e0, oortColB: 0xd0e4ff,
        starScale: 1850, glints: 280
      }
    ];

    this.neighborSystems = [];
    this.neighborShells = [];
    const shellGeo = new THREE.SphereGeometry(1, 36, 24);
    const starPlaneGeo = new THREE.PlaneGeometry(1, 1);
    markShared(shellGeo, starPlaneGeo);

    // Blazing solid-core distant star billboard (white-hot photosphere core + colored halo + subtle diffraction spikes)
    const makeDistantStar = (scale, colorHex, strength = 1.0) => {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uColor: { value: new THREE.Color(colorHex) }, uStr: { value: strength } },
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
          uniform vec3 uColor; uniform float uStr;
          varying vec2 vUv;
          void main() {
            float r = length(vUv) * 2.0;
            if (r > 1.0) discard;
            float core = exp(-r * r * 72.0);
            float inner = exp(-r * r * 14.0) * 0.72;
            float halo = exp(-r * 4.6) * 0.42 * smoothstep(1.0, 0.45, r);
            float spike = (exp(-abs(vUv.x) * 46.0) * exp(-abs(vUv.y) * 7.0) + exp(-abs(vUv.y) * 46.0) * exp(-abs(vUv.x) * 7.0)) * 0.48 * smoothstep(1.0, 0.35, r);
            vec3 col = (uColor * (inner + halo + spike) + vec3(1.0, 0.99, 0.96) * (core * 1.45 + inner * 0.35)) * uStr;
            float a = clamp(core + inner + halo + spike, 0.0, 1.0);
            gl_FragColor = vec4(col, a);
          }`
      });
      const mesh = new THREE.Mesh(starPlaneGeo, m);
      mesh.scale.setScalar(scale);
      mesh.frustumCulled = false;
      return mesh;
    };

    const totalGlints = defs.reduce((s, d) => s + d.glints, 0);
    const gPos = new Float32Array(totalGlints * 3);
    const gCol = new Float32Array(totalGlints * 3);
    const gSz = new Float32Array(totalGlints);
    const gPh = new Float32Array(totalGlints);
    let gi = 0;

    for (const def of defs) {
      const grp = new THREE.Group();
      grp.position.set(def.pos[0], def.pos[1], def.pos[2]);
      this.scene.add(grp);

      // Luminous solid-core central star + companion stars
      grp.add(makeDistantStar(def.starScale * 1.35, def.starColor, 1.05));
      for (const comp of def.companions || []) {
        const cs = makeDistantStar(comp.scale * 1.25, comp.color, 0.95);
        cs.position.set(comp.offset[0], comp.offset[1], comp.offset[2]);
        grp.add(cs);
      }

      // Faint feathery 3D Spherical Oort Cloud shell (blooms gently once you fly out toward interstellar space!)
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: {
          uTime: GLOBAL_TIME,
          uColA: { value: new THREE.Color(def.oortColA) },
          uColB: { value: new THREE.Color(def.oortColB) }
        },
        vertexShader: `
          varying vec3 vDir; varying vec3 vW;
          void main() {
            vDir = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uColA, uColB;
          varying vec3 vDir; varying vec3 vW;
          float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float n3(vec3 p) {
            vec3 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
            float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
            return mix(a, b, f.z);
          }
          void main() {
            vec3 d = normalize(vDir);
            vec3 V = normalize(cameraPosition - vW);
            float camR = length(cameraPosition);
            // Only faintly reveals itself once you leave the inner Solar System
            float reveal = smoothstep(5200.0, 10800.0, camR);
            if (reveal < 0.005) discard;
            float ndv = abs(dot(d, V));
            float softEdge = smoothstep(0.0, 0.28, ndv);
            float limb = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.45) * softEdge;
            float lat = abs(d.y);
            float hills = exp(-lat * lat * 5.0);
            vec3 q = d * 4.4 + vec3(uTime * 0.003, 0.0, -uTime * 0.0025);
            float wisp = smoothstep(0.20, 0.88, n3(q) * 0.65 + n3(q * 2.2 + 3.1) * 0.35);
            float a = (0.048 * (0.45 + 0.55 * wisp) * smoothstep(0.0, 0.14, ndv) + 0.25 * limb * (0.50 + 0.50 * wisp)) * (0.70 + 0.30 * hills) * reveal;
            if (a < 0.002) discard;
            vec3 col = mix(uColA, uColB, clamp(hills * 0.55 + limb * 0.45, 0.0, 1.0));
            gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.34));
          }`
      });
      const sh = new THREE.Mesh(shellGeo, mat);
      sh.scale.setScalar(def.oortR);
      sh.frustumCulled = false;
      grp.add(sh);
      this.neighborShells.push(sh);

      // Populate twinkling frozen comet glints in this neighbor's faint spherical Oort Cloud
      const cA = new THREE.Color(def.oortColA);
      const cB = new THREE.Color(def.oortColB);
      for (let i = 0; i < def.glints; i++) {
        const rr = def.oortR * (0.76 + rng() * 0.28);
        const sinL = (rng() * 2 - 1) * 0.95;
        const cosL = Math.sqrt(Math.max(0, 1 - sinL * sinL));
        const ang = rng() * Math.PI * 2;
        gPos[gi * 3] = def.pos[0] + Math.cos(ang) * cosL * rr;
        gPos[gi * 3 + 1] = def.pos[1] + sinL * rr;
        gPos[gi * 3 + 2] = def.pos[2] + Math.sin(ang) * cosL * rr;
        const mixT = rng();
        const br = 0.38 + Math.pow(rng(), 2.2) * 0.62;
        gCol[gi * 3] = lerp(cA.r, cB.r, mixT) * br;
        gCol[gi * 3 + 1] = lerp(cA.g, cB.g, mixT) * br;
        gCol[gi * 3 + 2] = lerp(cA.b, cB.b, mixT) * br;
        gSz[gi] = 1.4 + Math.pow(rng(), 2.4) * 2.6;
        gPh[gi] = rng() * 6.283;
        gi++;
      }

      this.neighborSystems.push({
        id: def.id, name: def.name, distLabel: def.distLabel,
        pos: new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]),
        oortR: def.oortR, color: def.starColor, group: grp
      });
    }

    const ngGeo = new THREE.BufferGeometry();
    ngGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    ngGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));
    ngGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(gSz, 1));
    ngGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(gPh, 1));
    const ngMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aPhase;
        uniform float uTime, uDpr;
        varying vec3 vCol; varying float vFade;
        void main() {
          float camR = length(cameraPosition);
          vFade = smoothstep(5500.0, 11200.0, camR) * 0.72;
          float tw = 0.80 + 0.20 * sin(uTime * (0.8 + fract(aPhase) * 1.6) + aPhase * 8.0);
          vCol = color * tw;
          gl_PointSize = clamp(aSize * uDpr, 1.2, 6.5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vFade;
        void main() {
          if (vFade < 0.005) discard;
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          float a = (exp(-r2 * 44.0) + exp(-sqrt(r2) * 7.5) * 0.28) * vFade;
          if (a < 0.008) discard;
          gl_FragColor = vec4(vCol * a, clamp(a, 0.0, 0.78));
        }`
    });
    this.neighborGlints = new THREE.Points(ngGeo, ngMat);
    this.neighborGlints.frustumCulled = false;
    this.scene.add(this.neighborGlints);
  }

  getBodyWorldPos(id, out = new THREE.Vector3()) {
    const b = this.bodies.get(id);
    if (!b) return out.set(74 * ORBIT_SCALE, 0, 0);
    b.group.updateMatrixWorld(true);
    return b.group.getWorldPosition(out);
  }

  // Compute safe, sleek orbital beacon offset beside a celestial body (placed
  // near the sunlit flank so arriving frigates enjoy dramatic terminator vistas)
  getBasePositionForBody(bodyId, slotIdx = 0) {
    const b = this.bodies.get(bodyId) || this.bodies.get('earth');
    const center = this.getBodyWorldPos(bodyId);
    const r = b.radius || 4;
    const maxR = b.def?.potato ? r * 1.25 : r;
    const padDist = b.def?.rings
      ? b.def.rings.outer + clamp(r * 0.16, 3.8, 8.0)
      : maxR + clamp(r * 0.42, 3.6, 15.0);
    const sunAngle = Math.atan2(-center.z, -center.x);
    const a = (bodyId === 'sun' ? 0.65 : (bodyId === 'earth' ? sunAngle + 0.95 : sunAngle + 0.62)) + slotIdx * 1.6;
    return new THREE.Vector3(
      center.x + Math.cos(a) * padDist,
      center.y + (bodyId === 'comet' ? 1.8 : 0.4),
      center.z + Math.sin(a) * padDist
    );
  }

  // Mission-run collectibles: star crystal trails and smashable debris. v1's
  // floating number-puzzle rings and slingshot pads are gone: space stays clean,
  // puzzles live in the planetary bases, and speed boosts come from real
  // gravity assists (see 09-space-gameplay.js).
  clearRunObjects() {
    disposeChildren(this.dynamicGroup);
    this.crystalField.clear();
    this.crystals = [];
    this.debris = [];
  }

  addCrystal(pos, highOrbit = false) {
    const c = this.crystalField.add(pos, highOrbit);
    if (c) this.crystals.push(c);
  }

  addDebrisCluster(pos) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const rocks = [];
    // Realistic small tumbling meteoroid fragments (0.18..0.38) instead of giant planet-sized boulders!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.3;
      const dist = 0.7 + (i % 3) * 0.75;
      const sz = 0.18 + ((i * 7) % 5) * 0.05;
      const r = addPart(g, GEO.dodeca, sciFiMat(i % 2 ? 0x8e837c : 0x6e6660, { roughness: 0.85, metalness: 0.05, rimStrength: 0.08 }), [
        Math.cos(a) * dist, ((i % 3) - 1) * 0.55, Math.sin(a) * dist
      ], { scale: [sz * 1.15, sz * 0.85, sz] });
      rocks.push(r);
    }
    this.dynamicGroup.add(g);
    this.debris.push({ g, pos: pos.clone(), rocks, smashed: false, vel: [] });
  }

  // v4: Quiet, monumental deep space — scattered floating crystal trails and
  // floating meteoroid debris clusters are removed completely. Rewards now come
  // from real astronomical exploration: D-Scan Cosmic Signatures, Telescope
  // photography, Gravity Assists, Halley's Comet tail-surfing ice shards,
  // Planetary Surface Landmarks, Drop-Probes, and Challenges!
  populateMissionSpace() {
    this.clearRunObjects();
  }

  // Align all Solar System planets, dwarfs, Moon, Halley's Comet, orbit hairlines & Trojan swarms
  // to true NASA JPL J2000 Keplerian heliocentric longitudes for any calendar date.
  setEpochDate(date = new Date()) {
    const d = _j2000ToDate(date);
    this.epochDate = d;
    this.simUtcMs = d.getTime();
    this._lastSimDateStr = _formatUtcDateStr(this.simUtcMs);
    for (const rec of this.bodies.values()) {
      if (!rec || rec.parentId || !rec.orbitR || rec.id === 'comet') continue;
      const j2k = _j2000State(rec.id, d);
      if (!j2k) continue;
      const ang = j2k.angle;
      rec.angle = ang;
      rec.trueHelioAU = j2k.rAU;
      _j2000OrbitPos3D(rec.id, ang, j2k.rAU, rec.orbitR, rec.group.position, j2k);
      rec.worldPos.copy(rec.group.position);
      if (!rec._prevWorldPos) rec._prevWorldPos = rec.worldPos.clone();
      else rec._prevWorldPos.copy(rec.worldPos);
    }
    const earth = this.bodies.get('earth');
    const moon = this.bodies.get('moon');
    if (earth && moon) {
      const lunarAng = (earth.angle + Math.PI + _j2000LunarElongation(d)) % (Math.PI * 2);
      moon.angle = lunarAng;
      moon.group.position.set(Math.cos(lunarAng) * moon.dist, 0, Math.sin(lunarAng) * moon.dist);
    }
    for (const m of this.moons) {
      const par = this.bodies.get(m.parentId);
      if (par) {
        m.worldPos.set(
          par.worldPos.x + m.group.position.x,
          par.worldPos.y + m.group.position.y,
          par.worldPos.z + m.group.position.z
        );
        if (!m._prevWorldPos) m._prevWorldPos = m.worldPos.clone();
        else m._prevWorldPos.copy(m.worldPos);
      }
    }
    if (this.updateCometFromEpoch) {
      this.updateCometFromEpoch(d);
      if (this.cometRec?.worldPos) {
        if (!this.cometRec._prevWorldPos) this.cometRec._prevWorldPos = this.cometRec.worldPos.clone();
        else this.cometRec._prevWorldPos.copy(this.cometRec.worldPos);
      }
    }
    for (const tr of this.orbitRings) {
      const b = this.bodies.get(tr.userData.bodyId);
      if (b && tr.material.uniforms?.uBodyPos) tr.material.uniforms.uBodyPos.value.copy(b.worldPos);
    }
    for (const tr of this.moonOrbitRings) {
      const p = this.bodies.get(tr.userData.parentId);
      const m = this.bodies.get(tr.userData.moonId);
      if (p && tr.material.uniforms?.uBodyPos) tr.material.uniforms.uBodyPos.value.copy(p.worldPos);
      if (m && tr.material.uniforms?.uMoonPos) tr.material.uniforms.uMoonPos.value.copy(m.worldPos);
    }
    const jup = this.bodies.get('jupiter');
    if (jup && this.trojanL4 && this.trojanL5) {
      this.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
      this.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
    }
    const nep = this.bodies.get('neptune');
    if (nep && this.nepTrojanL4 && this.nepTrojanL5) {
      this.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
      this.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
    }
    return this.epochDate;
  }

  update(dt, t, shipState, callbacks) {
    // 1. Unified Keplerian Simulation Clock:
    //    - 0x / freezeOrbits: paused (0 drift)
    //    - 1x: true live real-time J2000 (1 real sec = 1 sim sec; zero planetary drift from date!)
    //    - 20x / 250x / 2000x: exact Keplerian days/sec with true orbital period ratios & live date ticking
    const realDt = (typeof dt === 'number' && dt > 0) ? dt : 0;
    const eraMul = (shipState && typeof shipState.eraMul === 'number' && Number.isFinite(shipState.eraMul))
      ? shipState.eraMul
      : (typeof solarExtras !== 'undefined' && solarExtras && typeof solarExtras.speedMul === 'function')
        ? solarExtras.speedMul()
        : 1;
    const frozen = !!(shipState && shipState.freezeOrbits) || eraMul <= 0;
    const simDeltaDays = frozen ? 0 : _keplerSimDaysPerSec(eraMul) * realDt;
    const simDeltaMs = simDeltaDays * 86400000;
    const spinMul = eraMul <= 0 ? 0 : 1;

    if (simDeltaMs > 0) {
      this.simUtcMs += simDeltaMs;
      this.epochDate = new Date(this.simUtcMs);
      const dayStr = _formatUtcDateStr(this.simUtcMs);
      if (dayStr !== this._lastSimDateStr) {
        this._lastSimDateStr = dayStr;
        if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
          LivingCosmos.currentDateStr = dayStr;
          LivingCosmos.isRealDate = true;
        }
        if (typeof solarExtras !== 'undefined' && solarExtras && solarExtras.timeRate === 1) {
          solarExtras.dateLabel = dayStr;
          solarExtras._syncEraUi?.();
        }
        if (typeof document !== 'undefined') {
          const inp = document.getElementById('sc-date-pick');
          if (inp && document.activeElement !== inp && inp.value !== dayStr) {
            inp.value = dayStr;
          }
        }
      }
    }

    const viewPos = shipState?.pos || (typeof camera !== 'undefined' && camera?.position) || null;
    const ecPScale = typeof window !== 'undefined' && typeof window.EngineConfig?.v?.planetScale === 'number'
      ? window.EngineConfig.v.planetScale : 1;
    for (const rec of this.bodies.values()) {
      if (rec.id === 'comet') continue;
      if (rec.parentId) continue; // moons handled below
      if (!rec._prevWorldPos) rec._prevWorldPos = rec.worldPos.clone();
      else rec._prevWorldPos.copy(rec.worldPos);
      if (rec.orbitR > 0 && simDeltaMs > 0) {
        const j2k = _j2000State(rec.id, this.epochDate);
        if (j2k) {
          rec.angle = j2k.angle;
          rec.trueHelioAU = j2k.rAU;
          _j2000OrbitPos3D(rec.id, j2k.angle, j2k.rAU, rec.orbitR, rec.group.position, j2k);
        } else {
          const periodDays = rec.def?.periodDays || (rec.id === 'planet_nine' ? 1711306 : 36525);
          const tau = Math.PI * 2;
          rec.angle = (rec.angle + (tau / periodDays) * simDeltaDays) % tau;
          if (rec.angle < 0) rec.angle += tau;
          rec.group.position.set(Math.cos(rec.angle) * rec.orbitR, 0, Math.sin(rec.angle) * rec.orbitR);
        }
      }
      if (spinMul > 0) {
        rec.mesh.rotation.y += (rec.def.rotSpeed || 0.3) * realDt;
        if (rec.cloudMesh) rec.cloudMesh.rotation.y += (rec.def.rotSpeed || 0.3) * 0.25 * realDt;
      }
      rec.worldPos.copy(rec.group.position);

      // Smooth distant visual moderation + live visual-only planetScale (clamped safely near ship/camera
      // so neither ship nor camera can ever clip inside an enlarged planet — rec.radius & physics untouched!).
      if (rec.tiltPivot && viewPos) {
        const dView = viewPos.distanceTo(rec.worldPos);
        let sBase = 1.0;
        if (OUTER_GIANT_IDS.has(rec.id)) {
          const tFar = clamp((dView - 550) / 1250, 0, 1);
          sBase = lerp(1.0, 0.12, tFar * tFar * (3 - 2 * tFar));
        } else if (INNER_TERRESTRIAL_IDS.has(rec.id)) {
          const tFar = clamp((dView - 180) / 340, 0, 1);
          sBase = lerp(1.0, 0.28, tFar * tFar * (3 - 2 * tFar));
        }
        let sVis = sBase * ecPScale;
        if (sVis > sBase) {
          let dSafe = dView;
          if (typeof camera !== 'undefined' && camera?.position && viewPos !== camera.position) {
            const dCam = camera.position.distanceTo(rec.worldPos);
            if (dCam < dSafe) dSafe = dCam;
          }
          const margin = Math.max(2.4, rec.radius * 0.16);
          const maxSafe = Math.max(sBase, (dSafe - margin) / Math.max(0.5, rec.radius));
          if (sVis > maxSafe) sVis = maxSafe;
        }
        if (Math.abs(rec.tiltPivot.scale.x - sVis) > 1e-4) {
          rec.tiltPivot.scale.setScalar(sVis);
          if (rec.atmoMesh) rec.atmoMesh.scale.setScalar(rec._atmoBaseScale * sVis);
          if (rec.ringMesh?.material?.uniforms?.uR) rec.ringMesh.material.uniforms.uR.value = rec._ringBaseR * sVis;
        }
      }
    }

    // Breathe the Sun corona & gently expand beacon scale when viewing Sol from interstellar space
    if (this.sunCorona) {
      const sunRec = this.bodies.get('sun');
      const sunR = (sunRec?.radius || 64) * (sunRec?.tiltPivot?.scale?.x || 1);
      const farR = shipState?.pos ? shipState.pos.length() : 0;
      const farT = clamp((farR - 6200) / 12000, 0, 1);
      const farBoost = lerp(1.0, 2.9, farT);
      const haloBoost = lerp(1.0, 2.3, farT);
      this.sunCorona.scale.setScalar(sunR * (2.25 + Math.sin(t * 0.9) * 0.05) * farBoost);
      if (this.sunCorona.material.uniforms?.uCore) this.sunCorona.material.uniforms.uCore.value = 0.76 / farBoost;
      if (this.sunHalo) {
        this.sunHalo.scale.setScalar(sunR * 3.4 * haloBoost);
        if (this.sunHalo.material.uniforms?.uCore) this.sunHalo.material.uniforms.uCore.value = 0.52 / haloBoost;
      }
    }

    // Update Moons orbiting their parent planets
    const ecMoonId = (typeof LivingCosmos !== 'undefined' && LivingCosmos?._eclipseWatch)
      ? LivingCosmos._eclipseWatch.moonId : null;
    const earthRec = this.bodies.get('earth');
    const moonRateMul = frozen ? 0 : (eraMul <= 1 ? eraMul : Math.min(eraMul, 40));
    for (const m of this.moons) {
      if (!m._prevWorldPos) m._prevWorldPos = m.worldPos.clone();
      else m._prevWorldPos.copy(m.worldPos);
      if (m.id === 'moon') {
        if (ecMoonId !== 'moon' && simDeltaMs > 0 && earthRec) {
          m.angle = (earthRec.angle + Math.PI + _j2000LunarElongation(this.epochDate)) % (Math.PI * 2);
        }
      } else if (ecMoonId !== m.id && moonRateMul > 0) {
        m.angle += m.orbitSpeed * realDt * 0.25 * moonRateMul;
      }
      m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
      if (spinMul > 0) m.mesh.rotation.y += 0.5 * realDt;
      const par = this.bodies.get(m.parentId);
      if (par) {
        m.worldPos.set(
          par.worldPos.x + m.group.position.x,
          par.worldPos.y + m.group.position.y,
          par.worldPos.z + m.group.position.z
        );
      } else {
        m.group.getWorldPosition(m.worldPos);
      }
    }

    // Keep depth-tested orbit tracks synced with live planet & moon positions for clean disc fade
    for (const tr of this.orbitRings) {
      const b = this.bodies.get(tr.userData.bodyId);
      if (b && tr.material.uniforms?.uBodyPos) tr.material.uniforms.uBodyPos.value.copy(b.worldPos);
    }
    for (const tr of this.moonOrbitRings) {
      const p = this.bodies.get(tr.userData.parentId);
      const m = this.bodies.get(tr.userData.moonId);
      if (p && tr.material.uniforms?.uBodyPos) tr.material.uniforms.uBodyPos.value.copy(p.worldPos);
      if (m && tr.material.uniforms?.uMoonPos) tr.material.uniforms.uMoonPos.value.copy(m.worldPos);
    }

    // Update Halley's Comet from authoritative J2000 ephemeris
    if (this.cometRec?.worldPos) {
      if (!this.cometRec._prevWorldPos) this.cometRec._prevWorldPos = this.cometRec.worldPos.clone();
      else this.cometRec._prevWorldPos.copy(this.cometRec.worldPos);
    }
    if ((simDeltaMs > 0 || !this.cometRec?._ephemerisInit) && this.updateCometFromEpoch) {
      this.updateCometFromEpoch(this.epochDate);
    }
    if (this.cometRec?.mesh && spinMul > 0) {
      this.cometRec.mesh.rotation.y += 0.14 * realDt;
      this.cometRec.mesh.rotation.x += 0.045 * realDt;
    }

    // Subtle rotation of Asteroid, Kuiper & Inner Oort Belts + Jupiter & Neptune L4/L5 Trojan swarms locked at ±60°
    const beltMul = frozen ? 0 : (eraMul <= 1 ? eraMul : Math.min(eraMul, 25));
    this.mainBelt.inst.rotation.y += realDt * 0.004 * beltMul;
    if (this.mainBeltCore) this.mainBeltCore.inst.rotation.y += realDt * 0.0046 * beltMul;
    if (this.mainBeltBand) this.mainBeltBand.rotation.z -= realDt * 0.0022 * beltMul;
    this.kuiperBelt.inst.rotation.y += realDt * 0.0018 * beltMul;
    if (this.kuiperCore) this.kuiperCore.inst.rotation.y += realDt * 0.0021 * beltMul;
    if (this.kuiperBand) this.kuiperBand.rotation.z -= realDt * 0.0009 * beltMul;
    if (this.oortCloud) this.oortCloud.inst.rotation.y += realDt * 0.00045 * beltMul;
    if (this.oortHills) this.oortHills.inst.rotation.y += realDt * 0.00055 * beltMul;
    if (this.oortGlints) this.oortGlints.rotation.y += realDt * 0.00035 * beltMul;
    if (this.oortShell) this.oortShell.rotation.y += realDt * 0.00025 * beltMul;
    const jupRec = this.bodies.get('jupiter');
    if (jupRec && this.trojanL4 && this.trojanL5) {
      this.trojanL4.rotation.y = -(jupRec.angle + Math.PI / 3);
      this.trojanL5.rotation.y = -(jupRec.angle - Math.PI / 3);
    }
    const nepRec = this.bodies.get('neptune');
    if (nepRec && this.nepTrojanL4 && this.nepTrojanL5) {
      this.nepTrojanL4.rotation.y = -(nepRec.angle + Math.PI / 3);
      this.nepTrojanL5.rotation.y = -(nepRec.angle - Math.PI / 3);
    }

    // Update volumetric polar aurora curtains (zero per-frame heap allocations)
    if (this.auroras && this.auroras.length) {
      const lcAuroras = (typeof LivingCosmos !== 'undefined' && LivingCosmos && LivingCosmos.auroras) ? LivingCosmos.auroras : null;
      const aurTime = typeof t === 'number' ? t : (typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : 0);
      for (let i = 0; i < this.auroras.length; i++) {
        const a = this.auroras[i];
        a.mat.uniforms.uTime.value = aurTime;
        let boost = 0;
        if (lcAuroras) {
          const lc = lcAuroras.get(a.id);
          if (lc) {
            // Suppress legacy duplicate curtains on Earth/Jupiter/Saturn while coupling CME solar-flare boost
            if (lc.north && lc.north.visible) lc.north.visible = false;
            if (lc.south && lc.south.visible) lc.south.visible = false;
            boost = lc.boost || 0;
          }
        }
        a.mat.uniforms.uBoost.value = boost;
        const drift = aurTime * a.driftSpeed;
        a.north.rotation.y = drift;
        a.south.rotation.y = -drift * 0.85;
      }
    }

    // 2. Interactive Mission Objects during Spaceflight
    if (!shipState.active) return;

    const shipPos = shipState.pos;
    // Star Crystals
    for (const c of this.crystals) {
      const m = c.mesh;
      if (c.taken) {
        if (m.visible) {
          m.position.y += dt * 8;
          m.scale.multiplyScalar(Math.exp(-dt * 7));
          if (m.scale.x < 0.03) m.visible = false;
          this.crystalField.sync(c);
        }
        continue;
      }
      m.rotation.y = t * 0.8 + c.k;
      const dist = m.position.distanceTo(shipPos);
      if (dist > 160) continue; // far clusters keep their last pose
      if (shipState.magnet && dist < (shipState.magnetR || 13) && !c.pull) c.pull = true;
      if (c.pull) {
        m.position.lerp(shipPos, clamp(dt * 11, 0, 1));
      } else {
        m.position.y = c.base.y + Math.sin(t * 3 + c.k) * 0.35;
      }
      if (dist < (c.pull ? 1.8 : 2.9)) {
        c.taken = true;
        callbacks.onCrystal(c);
      }
      this.crystalField.sync(c);
    }

    // Comet tail surfing
    if (callbacks.onCometTail) {
      const inTail = this.updateCometTail(dt, t, shipPos, shipState.magnetR ? shipState.magnetR * 0.5 : 6, callbacks);
      callbacks.onCometTail(inTail);
    }

    // Smashable Asteroid Debris Clusters
    for (const deb of this.debris) {
      deb.g.rotation.y += dt * 0.5;
      if (deb.smashed) {
        deb.rocks.forEach((r, idx) => {
          if (!r.visible) return;
          r.position.addScaledVector(deb.vel[idx], dt);
          r.scale.multiplyScalar(Math.exp(-dt * 3));
          if (r.scale.x < 0.05) r.visible = false;
        });
        continue;
      }
      const d = shipPos.distanceTo(deb.pos);
      if (d < 4.5) {
        if (shipState.boosting) {
          deb.smashed = true;
          deb.vel = deb.rocks.map(() => new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.2) * 10, (Math.random() - 0.5) * 18));
          callbacks.onSmashDebris(deb);
        } else {
          callbacks.onBumpDebris(deb);
        }
      }
    }
  }

}
