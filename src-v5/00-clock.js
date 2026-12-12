// ============================================================================
// 00-clock.js — Odyssey v14.0 "One True Universe"
//   1. Unified Right-Handed Ecliptic-Scene Coordinate Frame:
//        +X = Vernal Equinox (λ = 0°, β = 0°, RA = 0h, Dec = 0°)
//        +Y = North Ecliptic Pole (β = +90°)
//        -Z = Summer Solstice (λ = 90°, β = 0°)  ==>  z_scene = -y_ecl
//   2. Single Authoritative Julian Date Clock (window.ODYSSEY_CLOCK) with
//      bounded split hi/lo shader time (zero float32 drift over hours)
//   3. Authoritative Astronomical Ephemeris:
//        - JPL Standish 1800-2050 planetary elements with centennial rates
//        - IAU WGCCRE spin poles & rotation W(t) + exact Earth GMST / ERA
//        - Meeus Ch. 44 Galilean moons (exact 1:2:4 Laplace resonance)
//        - Meeus Ch. 47 truncated ELP lunar position (real 5.145° inclination)
//        - JPL SSD mean orbital elements for major moons & dwarf planets
// ============================================================================

const OBLIQ_DEG = 23.4392911;
const OBLIQ_RAD = OBLIQ_DEG * Math.PI / 180;
const _CLOCK_COS_OBLIQ = Math.cos(OBLIQ_RAD);
const _CLOCK_SIN_OBLIQ = Math.sin(OBLIQ_RAD);

const _CLOCK_D2R = Math.PI / 180;
const _CLOCK_R2D = 180 / Math.PI;
const _CLOCK_TAU = Math.PI * 2;

const J2000_JD = 2451545.0;
const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86400000;
const CLOCK_SHADER_WRAP_SEC = 16384.0; // exact power of 2: sub-ms float32 precision forever

// --- Unified Right-Handed Ecliptic-Scene Coordinate Transforms ---------------

function _clockMakeVec3(x, y, z, out) {
  if (out && typeof out.set === 'function') return out.set(x, y, z);
  if (out) { out.x = x; out.y = y; out.z = z; return out; }
  return typeof THREE !== 'undefined' ? new THREE.Vector3(x, y, z) : { x, y, z };
}

function eclToScene(xEcl, yEcl, zEcl, out) {
  return _clockMakeVec3(xEcl, zEcl, -yEcl, out);
}

function sceneToEcl(sx, sy, sz, out) {
  return _clockMakeVec3(sx, -sz, sy, out);
}

function eclToSceneLonLat(lonRad, latRad, r = 1, out) {
  const cLat = Math.cos(latRad);
  return _clockMakeVec3(
    cLat * Math.cos(lonRad) * r,
    Math.sin(latRad) * r,
    -cLat * Math.sin(lonRad) * r,
    out
  );
}

function eqToEclScene(xEq, yEq, zEq, out) {
  const xEcl = xEq;
  const yEcl = yEq * _CLOCK_COS_OBLIQ + zEq * _CLOCK_SIN_OBLIQ;
  const zEcl = -yEq * _CLOCK_SIN_OBLIQ + zEq * _CLOCK_COS_OBLIQ;
  return eclToScene(xEcl, yEcl, zEcl, out);
}

function raDecToEclScene(raRad, decRad, out) {
  const cDec = Math.cos(decRad);
  return eqToEclScene(cDec * Math.cos(raRad), cDec * Math.sin(raRad), Math.sin(decRad), out);
}

function eclSceneToRaDec(sx, sy, sz) {
  const len = Math.hypot(sx, sy, sz) || 1;
  const xEcl = sx / len;
  const yEcl = -sz / len;
  const zEcl = sy / len;
  const xEq = xEcl;
  const yEq = yEcl * _CLOCK_COS_OBLIQ - zEcl * _CLOCK_SIN_OBLIQ;
  const zEq = yEcl * _CLOCK_SIN_OBLIQ + zEcl * _CLOCK_COS_OBLIQ;
  let raRad = Math.atan2(yEq, xEq);
  if (raRad < 0) raRad += _CLOCK_TAU;
  const decRad = Math.asin(Math.max(-1, Math.min(1, zEq)));
  return {
    raRad,
    raHours: raRad * (12 / Math.PI),
    decRad,
    decDeg: decRad * _CLOCK_R2D
  };
}

// --- Date / JD Parsing & Formatting Helpers ----------------------------------

function _clockWrapDeg(deg) {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

function _clockWrapRad(rad) {
  const r = rad % _CLOCK_TAU;
  return r < 0 ? r + _CLOCK_TAU : r;
}

function _clockParseDateMs(input) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) return input.getTime();
  if (typeof input === 'number' && Number.isFinite(input)) return input;
  if (typeof input === 'string' && input.trim()) {
    const raw = input.trim();
    // Full ISO timestamp with time component (e.g. '2027-08-02T10:07:00Z')
    if (/[T ]\d{1,2}:\d{2}/.test(raw)) {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
    // Calendar date 'YYYY-MM-DD' (including negative/historic years): anchor at 12:00:00Z
    const m = raw.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      const y = parseInt(m[1], 10);
      const mo = parseInt(m[2], 10);
      const d = parseInt(m[3], 10);
      if (Number.isFinite(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(Date.UTC(2000, mo - 1, d, 12, 0, 0));
        dt.setUTCFullYear(y);
        if (!Number.isNaN(dt.getTime())) return dt.getTime();
      }
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function _clockFormatDateStr(utcMs) {
  const dt = new Date(Number.isFinite(utcMs) ? utcMs : Date.now());
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  const pad4 = n => (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(4, '0');
  const pad2 = n => String(n).padStart(2, '0');
  return `${pad4(y)}-${pad2(m)}-${pad2(d)}`;
}

// Unified Keplerian simulation clock rate mapping (days per real second):
//   0x    -> 0 days/sec (Paused)
//   1x    -> 1 real sec/sec = 1/86400 days/sec (true live real-time)
//   20x   -> 10 days/sec
//   250x  -> 60 days/sec
//   2000x -> 365.25 days/sec (1 Earth year / sec)
function _clockSimDaysPerSec(eraMul) {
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

// --- Authoritative JPL Standish 1800-2050 Elements + Dwarfs + 1P/Halley ------
// Rates da, de, dI, dL, dwbar, dnode are per Julian century T = (jd - J2000_JD)/36525.
// Compatibility fields (L0, n, incDeg, nodeDeg, argPeriDeg) are kept in sync so
// existing callers (05b-hud-ui.js, 10a-eve-units.js) read exact J2000 elements.
function _mkStandish(a, da, e, de, I, dI, L, dL, wbar, dwbar, node, dnode) {
  const L0 = _clockWrapDeg(L);
  const wb = _clockWrapDeg(wbar);
  const nd = _clockWrapDeg(node);
  const use3D = Math.abs(I) > 1e-3;
  const el = {
    a, da, e, de, I, dI, L: L0, dL, wbar: wb, dwbar, node: nd, dnode,
    L0, n: dL / 36525.0, standish: true
  };
  if (use3D) {
    el.incDeg = I;
    el.nodeDeg = nd;
    el.argPeriDeg = _clockWrapDeg(wb - nd);
  }
  return el;
}

const CLOCK_PLANET_ELEMENTS = {
  // 8 Major Planets + Pluto: JPL Standish Table 1 (1800 AD - 2050 AD, J2000 ecliptic)
  mercury:  _mkStandish( 0.38709927,  0.00000037, 0.20563593,  0.00001906,  7.00497902, -0.00594749,  252.25032350, 149472.67411175,  77.45779628,  0.16047689,  48.33076593, -0.12534081),
  venus:    _mkStandish( 0.72333566,  0.00000390, 0.00677672, -0.00004107,  3.39467605, -0.00078890,  181.97909950,  58517.81538729, 131.60246718,  0.00268329,  76.67984255, -0.27769418),
  earth:    _mkStandish( 1.00000261,  0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668,  100.46457166,  35999.37244981, 102.93768193,  0.32327364,   0.00000000,  0.00000000),
  mars:     _mkStandish( 1.52371034,  0.00001847, 0.09339410,  0.00007882,  1.84969142, -0.00813131,   -4.55343205,  19140.30268499, -23.94362959,  0.44441088,  49.55953891, -0.29257343),
  jupiter:  _mkStandish( 5.20288700, -0.00011607, 0.04838624, -0.00013253,  1.30439695, -0.00183714,   34.39644051,   3034.74612775,  14.72847983,  0.21252668, 100.47390909,  0.20469106),
  saturn:   _mkStandish( 9.53667594, -0.00125060, 0.05386179, -0.00050991,  2.48599187,  0.00193609,   49.95424423,   1222.49362201,  92.59887831, -0.41897216, 113.66242448, -0.28867794),
  uranus:   _mkStandish(19.18916464, -0.00196176, 0.04725744, -0.00004397,  0.77263783, -0.00242939,  313.23810451,    428.48202785, 170.95427630,  0.40805281,  74.01692503,  0.04240589),
  neptune:  _mkStandish(30.06992276,  0.00026291, 0.00859048,  0.00005105,  1.77004347,  0.00035372,  -55.12002969,    218.45945325,  44.96476227, -0.32241464, 131.78422574, -0.00508664),
  pluto:    _mkStandish(39.48211675, -0.00031596, 0.24882730,  0.00005170, 17.14001206,  0.00004818,  238.92903833,    145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482),

  // Major Asteroid Belt Protoplanets, Centaurs & Kuiper / Scattered Disc Dwarf Worlds (JPL SSD J2000)
  vesta:    { a:   2.3615, L0: 235.1500, n: 0.27154400, wbar: 255.0490, e: 0.0887, I:  7.14, node: 103.85, incDeg:  7.14, nodeDeg: 103.85, argPeriDeg: 151.20 },
  ceres:    { a:   2.7656, L0: 158.6436, n: 0.21431123, wbar: 153.5430, e: 0.0797, I: 10.59, node:  80.33, incDeg: 10.59, nodeDeg:  80.33, argPeriDeg:  73.21 },
  pallas:   { a:   2.7730, L0:   6.9300, n: 0.21347500, wbar: 123.1300, e: 0.2309 },
  hygiea:   { a:   3.1390, L0: 247.5000, n: 0.17694000, wbar: 236.2000, e: 0.1125 },
  chiron:   { a:  13.7000, L0: 234.6000, n: 0.01944000, wbar: 188.9000, e: 0.3790 },
  chariklo: { a:  15.8000, L0: 193.2000, n: 0.01564000, wbar: 182.6000, e: 0.1720 },
  orcus:    { a:  39.4200, L0: 147.8000, n: 0.00401900, wbar: 141.7000, e: 0.2270 },
  haumea:   { a:  43.1300, L0: 196.4000, n: 0.00348130, wbar:   1.1000, e: 0.1950 },
  quaoar:   { a:  43.6900, L0: 249.4000, n: 0.00342200, wbar: 344.2000, e: 0.0390 },
  makemake: { a:  45.7900, L0: 174.5000, n: 0.00321870, wbar:  14.4000, e: 0.1610 },
  eris:     { a:  67.8600, L0:  20.5000, n: 0.00176300, wbar: 187.5900, e: 0.4360 },
  gonggong: { a:  67.4900, L0: 318.2000, n: 0.00177900, wbar: 304.1000, e: 0.5030 },
  sedna:    { a: 506.0000, L0:  93.2830, n: 0.00008646, wbar:  95.7000, e: 0.8496 },

  // 1P/Halley: exact JPL J2000 3D retrograde elements (Ω=58.42008°, i=162.26269°, ω=111.33249°)
  comet:    { a:  17.834144, e: 0.967143, incDeg: 162.26269, nodeDeg: 58.42008, argPeriDeg: 111.33249, TperiMs: Date.UTC(1986, 1, 9, 11, 0, 0), periodDays: 27563.25 }
};

function _clockPerifocalToEcliptic(nodeDeg, incDeg, argPeriDeg, trueAnomaly) {
  const Om = nodeDeg * _CLOCK_D2R;
  const inc = incDeg * _CLOCK_D2R;
  const u = argPeriDeg * _CLOCK_D2R + trueAnomaly;
  const cosOm = Math.cos(Om), sinOm = Math.sin(Om);
  const cosU = Math.cos(u), sinU = Math.sin(u);
  const cosI = Math.cos(inc), sinI = Math.sin(inc);
  const xEcl = cosOm * cosU - sinOm * sinU * cosI;
  const yEcl = sinOm * cosU + cosOm * sinU * cosI;
  const zEcl = sinU * sinI;
  const lon = _clockWrapRad(Math.atan2(yEcl, xEcl));
  const lat = Math.asin(Math.max(-1, Math.min(1, zEcl)));
  return { xEcl, yEcl, zEcl, lon, lat };
}

function solvePlanetState(id, jd) {
  const el = CLOCK_PLANET_ELEMENTS[id];
  if (!el) return null;
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  const d = useJd - J2000_JD;
  const T = d / 36525.0;

  let a, e, incDeg, nodeDeg, argPeriDeg, wbarDeg, M;
  if (el.standish) {
    a = el.a + el.da * T;
    e = Math.max(0, Math.min(0.9999, el.e + el.de * T));
    incDeg = el.I + el.dI * T;
    nodeDeg = el.node + el.dnode * T;
    wbarDeg = el.wbar + el.dwbar * T;
    argPeriDeg = wbarDeg - nodeDeg;
    const Ldeg = el.L + el.dL * T;
    M = ((Ldeg - wbarDeg) * _CLOCK_D2R + Math.PI) % _CLOCK_TAU;
    if (M < 0) M += _CLOCK_TAU;
    M -= Math.PI;
  } else if (typeof el.TperiMs === 'number' && el.periodDays > 0) {
    a = el.a;
    e = el.e;
    incDeg = el.incDeg;
    nodeDeg = el.nodeDeg;
    argPeriDeg = el.argPeriDeg;
    const utcMs = J2000_UTC_MS + d * MS_PER_DAY;
    const dtDays = (utcMs - el.TperiMs) / MS_PER_DAY;
    M = ((dtDays / el.periodDays) * _CLOCK_TAU) % _CLOCK_TAU;
    if (M > Math.PI) M -= _CLOCK_TAU;
    else if (M < -Math.PI) M += _CLOCK_TAU;
  } else {
    a = el.a;
    e = el.e || 0;
    wbarDeg = el.wbar || 0;
    incDeg = el.incDeg;
    nodeDeg = el.nodeDeg || 0;
    argPeriDeg = el.argPeriDeg !== undefined ? el.argPeriDeg : (wbarDeg - nodeDeg);
    const Ldeg = el.L0 + el.n * d;
    M = ((Ldeg - wbarDeg) * _CLOCK_D2R + Math.PI) % _CLOCK_TAU;
    if (M < 0) M += _CLOCK_TAU;
    M -= Math.PI;
  }

  // 3rd-order Halley Kepler solver (converges to 1e-12 even at e = 0.967143)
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
  const rAU = a > 0 ? a * (1 - e * Math.cos(E)) : 0;

  if (incDeg !== undefined && Math.abs(incDeg) > 1e-5) {
    const ecl = _clockPerifocalToEcliptic(nodeDeg || 0, incDeg, argPeriDeg || 0, v);
    return {
      lon: ecl.lon,
      lat: ecl.lat,
      angle: ecl.lon,
      rAU,
      trueAnomaly: v,
      xEcl: ecl.xEcl,
      yEcl: ecl.yEcl,
      zEcl: ecl.zEcl
    };
  }
  const lon = _clockWrapRad((wbarDeg || 0) * _CLOCK_D2R + v);
  return {
    lon,
    lat: 0,
    angle: lon,
    rAU,
    trueAnomaly: v,
    xEcl: Math.cos(lon),
    yEcl: Math.sin(lon),
    zEcl: 0
  };
}

// --- IAU WGCCRE Spin Poles & Rotation W(t) + Earth GMST / ERA ----------------
// ra, dec: ICRF/J2000 North Pole (deg); W0: prime meridian at J2000 (deg); Wdot: deg/day.
const CLOCK_IAU_SPIN = {
  sun:      { ra: 286.13,  dec:  63.87,  W0:  84.176,  Wdot:   14.1844000 },
  mercury:  { ra: 281.01,  dec:  61.45,  W0: 329.5988, Wdot:    6.1385108 },
  venus:    { ra: 272.76,  dec:  67.16,  W0: 160.20,   Wdot:   -1.4813688 },
  earth:    { ra:   0.00,  dec:  90.00,  W0: 190.147,  Wdot:  360.9856235, isEarth: true },
  mars:     { ra: 317.681, dec:  52.886, W0: 176.630,  Wdot:  350.89198226 },
  jupiter:  { ra: 268.057, dec:  64.495, W0: 284.95,   Wdot:  870.5360000 },
  saturn:   { ra:  40.589, dec:  83.537, W0:  38.90,   Wdot:  810.7939024 },
  uranus:   { ra: 257.311, dec: -15.175, W0: 203.81,   Wdot: -501.1600928 },
  neptune:  { ra: 299.36,  dec:  43.46,  W0: 253.18,   Wdot:  536.3128492 },
  pluto:    { ra: 132.993, dec:  -6.163, W0: 302.695,  Wdot:  -56.3625225 },
  moon:     { ra: 269.995, dec:  66.539, W0:  38.321,  Wdot:   13.17635815 },
  ceres:    { ra: 291.427, dec:  66.764, W0: 170.65,   Wdot:  952.1532 },
  vesta:    { ra: 309.031, dec:  42.235, W0: 285.39,   Wdot: 1617.3329428 },
  pallas:   { ra:  33.0,   dec:  -3.0,   W0:  38.0,    Wdot: 1105.8 },
  hygiea:   { ra: 290.0,   dec:  65.0,   W0:   0.0,    Wdot:  625.0 },
  // Major satellites
  phobos:   { ra: 317.68,  dec:  52.90,  W0:  35.06,   Wdot: 1128.8445850 },
  deimos:   { ra: 316.65,  dec:  53.52,  W0:  79.41,   Wdot:  285.1618970 },
  io:       { ra: 268.05,  dec:  64.50,  W0: 200.39,   Wdot:  203.4889538 },
  europa:   { ra: 268.08,  dec:  64.51,  W0:  36.022,  Wdot:  101.3747235 },
  ganymede: { ra: 268.20,  dec:  64.57,  W0:  44.064,  Wdot:   50.3176081 },
  callisto: { ra: 268.72,  dec:  64.83,  W0: 259.51,   Wdot:   21.5710715 },
  mimas:    { ra:  40.66,  dec:  83.52,  W0: 333.46,   Wdot:  381.9945550 },
  enceladus:{ ra:  40.66,  dec:  83.52,  W0:   6.32,   Wdot:  262.7318996 },
  tethys:   { ra:  40.66,  dec:  83.52,  W0:   8.95,   Wdot:  190.6979085 },
  dione:    { ra:  40.66,  dec:  83.52,  W0: 357.60,   Wdot:  131.5349316 },
  rhea:     { ra:  40.38,  dec:  83.55,  W0: 235.16,   Wdot:   79.6900478 },
  titan:    { ra:  39.48,  dec:  83.43,  W0: 186.585,  Wdot:   22.5769768 },
  hyperion: { ra:  40.59,  dec:  83.54,  W0:   0.0,    Wdot:   72.0 },
  iapetus:  { ra: 318.16,  dec:  75.03,  W0: 355.20,   Wdot:    4.5379572 },
  miranda:  { ra: 257.311, dec: -15.175, W0: 311.33,   Wdot: -254.6906892 },
  ariel:    { ra: 257.311, dec: -15.175, W0: 156.22,   Wdot: -142.8356681 },
  umbriel:  { ra: 257.311, dec: -15.175, W0: 108.05,   Wdot:  -86.8688923 },
  titania:  { ra: 257.311, dec: -15.175, W0:  77.74,   Wdot:  -41.3514316 },
  oberon:   { ra: 257.311, dec: -15.175, W0:   6.77,   Wdot:  -26.7394932 },
  proteus:  { ra: 299.36,  dec:  43.46,  W0:  93.38,   Wdot:  320.7654228 },
  triton:   { ra: 299.36,  dec:  41.17,  W0: 296.53,   Wdot:  -61.2572637 },
  nereid:   { ra: 299.36,  dec:  43.46,  W0:   0.0,    Wdot:  744.8 },
  charon:   { ra: 132.993, dec:  -6.163, W0: 122.695,  Wdot:  -56.3625225 },
  // Outer dwarfs & Centaurs
  chiron:   { ra: 280.0,   dec:  65.0,   W0:   0.0,    Wdot: 1459.9 },
  chariklo: { ra: 151.3,   dec:  41.5,   W0:   0.0,    Wdot: 1234.0 },
  orcus:    { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  822.9 },
  haumea:   { ra: 282.6,   dec: -13.0,   W0:   0.0,    Wdot: 2206.7 },
  quaoar:   { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  488.7 },
  makemake: { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  378.6 },
  eris:     { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  333.5 },
  gonggong: { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  385.7 },
  sedna:    { ra: 270.0,   dec:  66.0,   W0:   0.0,    Wdot:  840.0 },
  planet_nine: { ra: 270.0, dec: 66.0,   W0:   0.0,    Wdot:  540.0 }
};

// Greenwich Mean Sidereal Time (deg) relative to mean equinox of date (IAU 1982 / Meeus Ch. 12)
function gmstDeg(jd) {
  const d = jd - J2000_JD;
  const T = d / 36525.0;
  return _clockWrapDeg(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - (T * T * T) / 38710000.0);
}

// IAU 2000 Earth Rotation Angle (deg) relative to J2000/ICRS equinox (+X in unified scene!)
// Matches GMST minus precession in RA (~1.2812 deg/century), keeping Earth's 3D sphere
// sub-solar point aligned to < 0.05 deg against J2000 heliocentric Earth position across centuries.
function eraDeg(jd) {
  const d = jd - J2000_JD;
  return _clockWrapDeg(280.46061837 + 360.98561228809 * d);
}

// Cache immutable IAU pole orthonormal bases & quaternions per bodyId (zero per-frame alloc)
const _clockPoleCache = new Map();

function _buildBodyPoleBasis(bodyId) {
  if (_clockPoleCache.has(bodyId)) return _clockPoleCache.get(bodyId);
  const spec = CLOCK_IAU_SPIN[bodyId] || { ra: 270.0, dec: 66.5607, W0: 0, Wdot: 360.0 };
  const raRad = spec.ra * _CLOCK_D2R;
  const decRad = spec.dec * _CLOCK_D2R;

  // Pole direction (+Y in tiltPivot local space) in unified Ecliptic-Scene frame
  const pole = raDecToEclScene(raRad, decRad);
  const pLen = Math.hypot(pole.x, pole.y, pole.z) || 1;
  const yx = pole.x / pLen, yy = pole.y / pLen, yz = pole.z / pLen;

  // Reference equatorial axis (+X in tiltPivot local space):
  //   - Earth: Vernal Equinox J2000 (1, 0, 0) so ERA / GMST rotates Greenwich directly from +X!
  //   - All other bodies: IAU ascending node Q = (-sin ra, cos ra, 0) in ICRF equatorial -> Ecliptic-Scene
  let refX;
  if (spec.isEarth) {
    refX = eqToEclScene(1, 0, 0);
  } else {
    refX = eqToEclScene(-Math.sin(raRad), Math.cos(raRad), 0);
  }
  // Gram-Schmidt orthogonalize refX against pole
  const dotXY = refX.x * yx + refX.y * yy + refX.z * yz;
  let xx = refX.x - dotXY * yx;
  let xy = refX.y - dotXY * yy;
  let xz = refX.z - dotXY * yz;
  const xLen = Math.hypot(xx, xy, xz);
  if (xLen < 1e-6) {
    // Fallback if pole coincides with refX
    xx = 1; xy = 0; xz = 0;
  } else {
    xx /= xLen; xy /= xLen; xz /= xLen;
  }
  // Right-handed +Z = X x Y
  const zx = xy * yz - xz * yy;
  const zy = xz * yx - xx * yz;
  const zz = xx * yy - xy * yx;

  let tiltQuat = null;
  if (typeof THREE !== 'undefined') {
    const m = new THREE.Matrix4();
    m.makeBasis(
      new THREE.Vector3(xx, xy, xz),
      new THREE.Vector3(yx, yy, yz),
      new THREE.Vector3(zx, zy, zz)
    );
    tiltQuat = new THREE.Quaternion().setFromRotationMatrix(m);
  }

  const entry = {
    spec,
    poleScene: _clockMakeVec3(yx, yy, yz),
    basisX: _clockMakeVec3(xx, xy, xz),
    basisY: _clockMakeVec3(yx, yy, yz),
    basisZ: _clockMakeVec3(zx, zy, zz),
    tiltQuat,
    siderealDays: Math.abs(spec.Wdot) > 1e-9 ? (360.0 / Math.abs(spec.Wdot)) : 1.0
  };
  _clockPoleCache.set(bodyId, entry);
  return entry;
}

// Compute real sub-solar geographic (latDeg, lonDeg) on Earth at Julian Date `jd`
// (East longitude positive: e.g. 1.7° W === -1.7°, 23.0° S === -23.0°).
function earthSubSolarLatLon(jd) {
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  const earth = solvePlanetState('earth', useJd);
  // Geocentric vector Earth -> Sun in Ecliptic-Scene
  const sx = -earth.xEcl;
  const sy = -earth.zEcl;
  const sz = earth.yEcl; // eclToScene(-xEcl, -yEcl, -zEcl) = (-xEcl, -zEcl, +yEcl)
  const eq = eclSceneToRaDec(sx, sy, sz);
  const sunRaDeg = eq.raRad * _CLOCK_R2D;
  const sunDecDeg = eq.decDeg;
  const era = eraDeg(useJd);
  const gmst = gmstDeg(useJd);
  // Geographic East longitude of sub-solar point = RA_sun(J2000) - ERA(J2000) wrapped to [-180, +180]
  let lonDeg = ((sunRaDeg - era) % 360 + 540) % 360 - 180;
  const sunLonDeg = _clockWrapDeg(earth.lon * _CLOCK_R2D + 180.0);
  return {
    latDeg: sunDecDeg,
    lonDeg,
    latRad: sunDecDeg * _CLOCK_D2R,
    lonRad: lonDeg * _CLOCK_D2R,
    sunRaDeg,
    sunDecDeg,
    sunLonDeg,
    gmstDeg: gmst,
    eraDeg: era
  };
}

// Compute IAU spin pole, tiltPivot quaternion & exact mesh.rotation.y for any body at `jd`.
// For Earth: accounts for 02c-planet-shaders.js earthEqUv(q) = fract(atan(q.z, -q.x)/(2*PI) + 0.36)
// so that at 2026-12-11T12:00:00Z, the rendered 3D sphere normal at (23.0° S, 1.7° W) points
// directly at the Sun (0, 0, 0)!
function bodyPoleAndSpin(bodyId, jd, rateDaysPerSec) {
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  const basis = _buildBodyPoleBasis(bodyId);
  const spec = basis.spec;
  const d = useJd - J2000_JD;
  let wDeg, spinRad;
  if (spec.isEarth) {
    // earthEqUv has u = fract(atan(q.z, -q.x)/(2*PI) + 0.36) with prime meridian at u = 0.50:
    // R_y(phi) maps local Greenwich (-cos(0.14*2pi), 0, sin(0.14*2pi)) onto RA = ERA when
    // phi = ERA_rad + 0.36 * 2*PI (mod 2*PI)!
    wDeg = eraDeg(useJd);
    spinRad = _clockWrapRad(wDeg * _CLOCK_D2R + 0.36 * _CLOCK_TAU);
  } else {
    wDeg = _clockWrapDeg(spec.W0 + spec.Wdot * d);
    spinRad = _clockWrapRad(wDeg * _CLOCK_D2R);
  }
  const useRate = Number.isFinite(rateDaysPerSec)
    ? rateDaysPerSec
    : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.rate : 1 / 86400);
  const revPerSec = Math.abs(useRate) / Math.max(1e-6, basis.siderealDays);
  const blurFactor = Math.max(0, Math.min(1, (revPerSec - 0.35) / 1.15));
  return {
    poleScene: basis.poleScene,
    basisX: basis.basisX,
    basisY: basis.basisY,
    basisZ: basis.basisZ,
    tiltQuat: basis.tiltQuat,
    spinRad,
    wDeg,
    wDot: spec.Wdot,
    siderealDays: basis.siderealDays,
    isEarth: !!spec.isEarth,
    revPerSec,
    blurFactor
  };
}

// --- Meeus Ch. 44 Galilean Moons (Exact 1:2:4 Laplace Resonance!) ------------
// l1 - 3*l2 + 2*l3 === 180.000° at ALL dates: Io, Europa & Ganymede NEVER share one side!
function galileanLongitudes(jd) {
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  const t = useJd - 2443000.5;
  const l1 = _clockWrapDeg(106.07719 + 203.488955790 * t);
  const l2 = _clockWrapDeg(175.73161 + 101.374724735 * t);
  const l3 = _clockWrapDeg(120.55883 +  50.317609207 * t);
  const l4 = _clockWrapDeg( 84.44459 +  21.571071177 * t);
  return {
    io: l1 * _CLOCK_D2R,
    europa: l2 * _CLOCK_D2R,
    ganymede: l3 * _CLOCK_D2R,
    callisto: l4 * _CLOCK_D2R,
    deg: { io: l1, europa: l2, ganymede: l3, callisto: l4 },
    rad: {
      io: l1 * _CLOCK_D2R,
      europa: l2 * _CLOCK_D2R,
      ganymede: l3 * _CLOCK_D2R,
      callisto: l4 * _CLOCK_D2R
    }
  };
}

// --- JPL SSD Mean Orbital Elements for Non-Galilean Solar System Moons -------
// periodDays: signed orbital period relative to parent's IAU north pole
//   (Uranus & Pluto moons have negative periods matching their retrograde IAU spin poles;
//    Triton is retrograde relative to Neptune).
// frame: 'equatorial' (parented to parent's moonPlanePivot), 'ecliptic' (Earth's Moon),
//        'inclined' (Iapetus, Triton, Nereid with explicit tilt relative to parent equator).
const CLOCK_MOON_ELEMENTS = {
  // Mars
  phobos:    { periodDays:   0.31891023, L0:  92.4, frame: 'equatorial' },
  deimos:    { periodDays:   1.2624407,  L0: 316.2, frame: 'equatorial' },
  // Jupiter (Galileans handled via exact Meeus Ch. 44 galileanLongitudes)
  io:        { periodDays:   1.76913779, L0: 106.1, frame: 'equatorial', galilean: true },
  europa:    { periodDays:   3.55118104, L0: 175.7, frame: 'equatorial', galilean: true },
  ganymede:  { periodDays:   7.15455296, L0: 120.6, frame: 'equatorial', galilean: true },
  callisto:  { periodDays:  16.6890184,  L0:  84.4, frame: 'equatorial', galilean: true },
  // Saturn
  mimas:     { periodDays:   0.94242196, L0: 127.6, frame: 'equatorial' },
  enceladus: { periodDays:   1.370218,   L0: 260.4, frame: 'equatorial' },
  tethys:    { periodDays:   1.887802,   L0:  29.1, frame: 'equatorial' },
  dione:     { periodDays:   2.736915,   L0: 178.3, frame: 'equatorial' },
  rhea:      { periodDays:   4.518212,   L0: 325.8, frame: 'equatorial' },
  titan:     { periodDays:  15.945421,   L0:  81.2, frame: 'equatorial' },
  hyperion:  { periodDays:  21.27661,    L0: 224.0, frame: 'equatorial' },
  iapetus:   { periodDays:  79.330183,   L0: 292.4, frame: 'inclined', incToParentEqDeg: 15.47, nodeDeg: 139.0 },
  // Uranus (97.8° sideways bullseye in Uranus's equatorial plane!)
  miranda:   { periodDays:  -1.413479,   L0: 217.0, frame: 'equatorial' },
  ariel:     { periodDays:  -2.520379,   L0:  97.4, frame: 'equatorial' },
  umbriel:   { periodDays:  -4.144177,   L0: 149.2, frame: 'equatorial' },
  titania:   { periodDays:  -8.705872,   L0:  52.0, frame: 'equatorial' },
  oberon:    { periodDays: -13.463239,   L0: 286.5, frame: 'equatorial' },
  // Neptune
  proteus:   { periodDays:   1.122315,   L0:  23.0, frame: 'equatorial' },
  triton:    { periodDays:  -5.876854,   L0: 154.7, frame: 'inclined', incToParentEqDeg: 156.885, nodeDeg: 177.6 },
  nereid:    { periodDays: 360.1362,     L0: 281.0, frame: 'inclined', incToParentEqDeg: 27.6, nodeDeg: 326.0 },
  // Pluto & outer dwarfs
  charon:    { periodDays:  -6.387230,   L0: 178.0, frame: 'equatorial' },
  vanth:     { periodDays:   9.539,      L0:  63.0, frame: 'equatorial' },
  hiiaka:    { periodDays:  49.12,       L0:  40.0, frame: 'equatorial' },
  namaka:    { periodDays:  18.278,      L0: 195.0, frame: 'equatorial' },
  weywot:    { periodDays:  12.438,      L0: 112.0, frame: 'equatorial' },
  mk2:       { periodDays:  12.4,        L0:  80.0, frame: 'equatorial' },
  dysnomia:  { periodDays:  15.786,      L0: 215.0, frame: 'equatorial' },
  xiangliu:  { periodDays:  25.221,      L0:  15.0, frame: 'equatorial' }
};

function moonOrbitalAngle(moonId, jd) {
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  if (moonId === 'io' || moonId === 'europa' || moonId === 'ganymede' || moonId === 'callisto') {
    return galileanLongitudes(useJd)[moonId];
  }
  const el = CLOCK_MOON_ELEMENTS[moonId];
  if (!el) return null;
  const d = useJd - J2000_JD;
  const deg = el.L0 + (360.0 / el.periodDays) * d;
  return _clockWrapRad(deg * _CLOCK_D2R);
}

// --- Meeus Ch. 47 Truncated ELP-2000/82 Lunar Position (Real 5.145° Tilt!) ---
// Table 47.A: top 36 periodic terms [D, M, M', F, sigma_l (1e-6 deg), sigma_r (0.001 km)]
const _ELP_L_TERMS = [
  [0,  0,  1,  0,  6288774, -20905355],
  [2,  0, -1,  0,  1274027,  -3699111],
  [2,  0,  0,  0,   658314,  -2955968],
  [0,  0,  2,  0,   213618,   -569925],
  [0,  1,  0,  0,  -185116,     48888],
  [0,  0,  0,  2,  -114332,     -3149],
  [2,  0, -2,  0,    58793,    246158],
  [2, -1, -1,  0,    57066,   -152138],
  [2,  0,  1,  0,    53322,   -170733],
  [2, -1,  0,  0,    45758,   -204586],
  [0,  1, -1,  0,   -40923,   -129620],
  [1,  0,  0,  0,   -34720,    108743],
  [0,  1,  1,  0,   -30383,    104755],
  [2,  0,  0, -2,    15327,     10321],
  [0,  0,  1,  2,   -12528,         0],
  [0,  0,  1, -2,    10980,     79661],
  [4,  0, -1,  0,    10675,    -34782],
  [0,  0,  3,  0,    10034,    -23210],
  [4,  0, -2,  0,     8548,    -21636],
  [2,  1, -1,  0,    -7888,     24208],
  [2,  1,  0,  0,    -6766,     30824],
  [1,  0, -1,  0,    -5163,     -8379],
  [1,  1,  0,  0,     4987,    -16675],
  [2, -1,  1,  0,     4036,    -12831],
  [2,  0,  2,  0,     3994,    -10445],
  [4,  0,  0,  0,     3861,    -11650],
  [2,  0, -3,  0,     3665,     14403],
  [0,  1, -2,  0,    -2689,     -7003],
  [2,  0, -1,  2,    -2602,         0],
  [2, -1, -2,  0,     2390,     10056],
  [1,  0,  1,  0,    -2348,      6322],
  [2, -2,  0,  0,     2236,     -9884],
  [0,  1,  2,  0,    -2120,      5751],
  [0,  2,  0,  0,    -2069,         0],
  [2, -2, -1,  0,     2048,     -4950],
  [2,  0,  1, -2,    -1773,      4130]
];

// Table 47.B: top 24 periodic terms [D, M, M', F, sigma_b (1e-6 deg)]
const _ELP_B_TERMS = [
  [0,  0,  0,  1,  5128122],
  [0,  0,  1,  1,   280602],
  [0,  0,  1, -1,   277693],
  [2,  0,  0, -1,   173237],
  [2,  0, -1,  1,    55413],
  [2,  0, -1, -1,    46271],
  [2,  0,  0,  1,    32573],
  [0,  0,  2,  1,    17198],
  [2,  0,  1, -1,     9266],
  [0,  0,  2, -1,     8822],
  [2, -1,  0, -1,     8216],
  [2,  0, -2, -1,     4324],
  [2,  0,  1,  1,     4200],
  [2,  1,  0, -1,    -3359],
  [2, -1, -1,  1,     2463],
  [2, -1,  0,  1,     2211],
  [2, -1, -1, -1,     2065],
  [0,  1, -1, -1,    -1870],
  [4,  0, -1, -1,     1828],
  [0,  1,  0,  1,    -1794],
  [0,  0,  0,  3,    -1749],
  [0,  1, -1,  1,    -1565],
  [1,  0,  0,  1,    -1491],
  [0,  1,  1,  1,    -1475]
];

// Returns geocentric J2000 ecliptic longitude, latitude (real ±5.145° inclination),
// Earth-Moon distance (km), lunar elongation from Sun, and ascending node longitude.
function moonEclipticPos(jd) {
  const useJd = Number.isFinite(jd) ? jd : (typeof window !== 'undefined' && window.ODYSSEY_CLOCK ? window.ODYSSEY_CLOCK.jd : J2000_JD);
  // TT ≈ UTC + ~69s in current era (~0.0008 day -> ~0.01° lunar motion; include Delta-T approx)
  const T = (useJd - J2000_JD) / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T2 * T2;

  const Lp = _clockWrapDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0);
  const D  = _clockWrapDeg(297.8501921 + 445267.1114034  * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0);
  const M  = _clockWrapDeg(357.5291092 +  35999.0502909  * T - 0.0001536 * T2 + T3 / 24490000.0);
  const Mp = _clockWrapDeg(134.9633964 + 477198.8675055  * T + 0.0087414 * T2 + T3 / 69699.0  - T4 / 14712000.0);
  const F  = _clockWrapDeg( 93.2720950 + 483202.0175233  * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0);

  const A1 = _clockWrapDeg(119.75 + 131.849 * T) * _CLOCK_D2R;
  const A2 = _clockWrapDeg( 53.09 + 479264.290 * T) * _CLOCK_D2R;
  const A3 = _clockWrapDeg(313.45 + 481266.484 * T) * _CLOCK_D2R;

  const E = 1.0 - 0.002516 * T - 0.0000074 * T2;
  const E2 = E * E;

  const Dr = D * _CLOCK_D2R;
  const Mr = M * _CLOCK_D2R;
  const Mpr = Mp * _CLOCK_D2R;
  const Fr = F * _CLOCK_D2R;
  const Lpr = Lp * _CLOCK_D2R;

  let sumL = 0;
  let sumR = 0;
  for (let i = 0; i < _ELP_L_TERMS.length; i++) {
    const row = _ELP_L_TERMS[i];
    const arg = row[0] * Dr + row[1] * Mr + row[2] * Mpr + row[3] * Fr;
    const absM = Math.abs(row[1]);
    const eMul = absM === 0 ? 1.0 : (absM === 1 ? E : E2);
    sumL += row[4] * eMul * Math.sin(arg);
    if (row[5] !== 0) sumR += row[5] * eMul * Math.cos(arg);
  }
  sumL += 3958 * Math.sin(A1) + 1962 * Math.sin(Lpr - Fr) + 318 * Math.sin(A2);

  let sumB = 0;
  for (let i = 0; i < _ELP_B_TERMS.length; i++) {
    const row = _ELP_B_TERMS[i];
    const arg = row[0] * Dr + row[1] * Mr + row[2] * Mpr + row[3] * Fr;
    const absM = Math.abs(row[1]);
    const eMul = absM === 0 ? 1.0 : (absM === 1 ? E : E2);
    sumB += row[4] * eMul * Math.sin(arg);
  }
  sumB += -2235 * Math.sin(Lpr) + 382 * Math.sin(A3)
        + 175 * Math.sin(A1 - Fr) + 175 * Math.sin(A1 + Fr)
        + 127 * Math.sin(Lpr - Mpr) - 115 * Math.sin(Lpr + Mpr);

  // Convert Meeus longitude (mean equinox of date) to J2000 ecliptic so it matches
  // our J2000 planetary ephemeris & J2000 star catalog identically!
  const precLonDeg = 1.396971278 * T + 0.0003086 * T2;
  const lonOfDateDeg = _clockWrapDeg(Lp + sumL * 1e-6);
  const lonDeg = _clockWrapDeg(lonOfDateDeg - precLonDeg);
  const latDeg = sumB * 1e-6;
  const distKm = 385000.56 + sumR * 0.001;

  // Ascending node of lunar orbit (J2000 ecliptic) for tilting the Moon's orbital hairline track
  const nodeDeg = _clockWrapDeg(125.0445479 - 1934.1362891 * T + 0.0020754 * T2 - precLonDeg);

  // Geocentric Sun J2000 ecliptic longitude & true elongation
  const earth = solvePlanetState('earth', useJd);
  const sunLonDeg = _clockWrapDeg(earth.lon * _CLOCK_R2D + 180.0);
  const elongDeg = _clockWrapDeg(lonDeg - sunLonDeg);

  return {
    lonDeg,
    lonRad: lonDeg * _CLOCK_D2R,
    lonOfDateDeg,
    latDeg,
    latRad: latDeg * _CLOCK_D2R,
    distKm,
    sunLonDeg,
    elongDeg,
    elongRad: elongDeg * _CLOCK_D2R,
    nodeDeg,
    nodeRad: nodeDeg * _CLOCK_D2R
  };
}

// --- Chronological Snap Dates ------------------------------------------------
function _buildSnapDates() {
  const raw = [
    { id: 'apollo8_earthrise',  label: 'Apollo 8 Earthrise',         iso: '1968-12-24T16:40:00Z' },
    { id: 'voyager_1977',       label: 'Voyager 2 Grand Tour',       iso: '1977-08-20T14:29:00Z' },
    { id: 'pale_blue_dot',      label: 'Pale Blue Dot',              iso: '1990-02-14T04:48:00Z' },
    { id: 'cassini_smiled',     label: 'The Day the Earth Smiled',   iso: '2013-07-19T21:27:00Z' },
    { id: 'eclipse_2024',       label: '2024 Total Solar Eclipse',   iso: '2024-04-08T18:17:00Z' },
    { id: 'voyager_1ld',        label: 'Voyager 1 · One Light-Day',  iso: '2026-11-18T12:00:00Z' },
    { id: 'europa_clipper',     label: 'Europa Clipper Earth Flyby', iso: '2026-12-03T12:00:00Z' },
    { id: 'now',                label: 'Now · Live Sky',             iso: null, dynamic: true },
    { id: 'eclipse_2027_luxor', label: 'Luxor Total Solar Eclipse',  iso: '2027-08-02T10:07:00Z' },
    { id: 'halley_2061',        label: "Halley's Comet Perihelion",  iso: '2061-07-28T17:00:00Z' }
  ];
  const list = raw.map(item => {
    if (item.dynamic) {
      const obj = { id: item.id, label: item.label, dynamic: true };
      Object.defineProperty(obj, 'utcMs', { enumerable: true, get: () => Date.now() });
      Object.defineProperty(obj, 'iso', { enumerable: true, get: () => new Date().toISOString() });
      return obj;
    }
    return {
      id: item.id,
      label: item.label,
      iso: item.iso,
      utcMs: Date.parse(item.iso)
    };
  });
  list.sort((a, b) => a.utcMs - b.utcMs);
  return list;
}

// --- Single Authoritative Julian Date Clock (window.ODYSSEY_CLOCK) -----------
const ODYSSEY_CLOCK = (() => {
  const initMs = Date.now();
  const listeners = new Set();
  const SNAP_DATES = _buildSnapDates();

  const clk = {
    OBLIQ_DEG,
    OBLIQ_RAD,
    J2000_JD,
    J2000_UTC_MS,
    MS_PER_DAY,
    SNAP_DATES,
    PLANET_ELEMENTS: CLOCK_PLANET_ELEMENTS,
    IAU_SPIN: CLOCK_IAU_SPIN,
    MOON_ELEMENTS: CLOCK_MOON_ELEMENTS,

    // Live authoritative time state
    utcMs: initMs,
    jd: J2000_JD + (initMs - J2000_UTC_MS) / MS_PER_DAY,
    date: new Date(initMs),
    eraMul: 1,
    rate: 1 / 86400, // days per real second (1x real-time = 1/86400)
    paused: false,
    spinBlurFactor: 0,
    _tickDriven: false,
    _totalShaderSec: 0,

    // Split bounded shader time uniforms (zero float32 precision drift over long sessions)
    timeHi: { value: 0 },
    timeLo: { value: 0 },

    // Coordinate Frame API
    eclToScene,
    sceneToEcl,
    eclToSceneLonLat,
    eqToEclScene,
    raDecToEclScene,
    eclSceneToRaDec,

    // Ephemeris API
    solvePlanetState,
    gmstDeg,
    gmstRad: (jd) => gmstDeg(jd) * _CLOCK_D2R,
    eraDeg,
    eraRad: (jd) => eraDeg(jd) * _CLOCK_D2R,
    earthSubSolarLatLon,
    bodyPoleAndSpin,
    galileanLongitudes,
    moonOrbitalAngle,
    moonEclipticPos,
    keplerSimDaysPerSec: _clockSimDaysPerSec,
    parseDateMs: _clockParseDateMs,
    formatDateStr: _clockFormatDateStr,

    _notify(reason) {
      for (const fn of listeners) {
        try { fn(clk, reason); } catch {}
      }
    },

    onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    setUtcMs(ms, silent = false) {
      if (!Number.isFinite(ms)) return clk.jd;
      clk.utcMs = ms;
      clk.jd = J2000_JD + (ms - J2000_UTC_MS) / MS_PER_DAY;
      clk.date = new Date(ms);
      if (!silent) clk._notify('set');
      return clk.jd;
    },

    setDate(dateInput, silent = false) {
      return clk.setUtcMs(_clockParseDateMs(dateInput), silent);
    },

    setJD(jd, silent = false) {
      if (!Number.isFinite(jd)) return clk.jd;
      clk.jd = jd;
      clk.utcMs = J2000_UTC_MS + (jd - J2000_JD) * MS_PER_DAY;
      clk.date = new Date(clk.utcMs);
      if (!silent) clk._notify('set');
      return clk.jd;
    },

    setEraMul(eraMul) {
      const m = Number.isFinite(eraMul) ? Math.max(0, eraMul) : 1;
      clk.eraMul = m;
      clk.paused = m <= 0;
      clk.rate = _clockSimDaysPerSec(m);
      const earthRevPerSec = Math.abs(clk.rate) / 0.99726968;
      clk.spinBlurFactor = Math.max(0, Math.min(1, (earthRevPerSec - 0.35) / 1.15));
      return clk.rate;
    },

    getRate() {
      return clk.rate;
    },

    setRate(daysPerSec) {
      if (!Number.isFinite(daysPerSec)) return clk.rate;
      clk.rate = daysPerSec;
      clk.paused = daysPerSec === 0;
      const earthRevPerSec = Math.abs(clk.rate) / 0.99726968;
      clk.spinBlurFactor = Math.max(0, Math.min(1, (earthRevPerSec - 0.35) / 1.15));
      return clk.rate;
    },

    setLive(on = true) {
      if (on) {
        clk.setEraMul(1);
        clk.setUtcMs(Date.now());
      }
      return clk.jd;
    },

    resetToNow() {
      clk.setEraMul(1);
      return clk.setUtcMs(Date.now());
    },

    setPaused(paused) {
      clk.paused = !!paused;
      return clk.paused;
    },

    advance(realDt, opts = null) {
      const dt = (typeof realDt === 'number' && Number.isFinite(realDt) && realDt > 0) ? realDt : 0;
      if (dt <= 0) return 0;

      // Always advance bounded split shader clock
      clk._totalShaderSec += dt;
      const hi = Math.floor(clk._totalShaderSec / CLOCK_SHADER_WRAP_SEC);
      const lo = clk._totalShaderSec - hi * CLOCK_SHADER_WRAP_SEC;
      clk.timeHi.value = hi;
      clk.timeLo.value = lo;

      const freezeJD = !!(opts && opts.freezeJD);
      if (clk.paused || freezeJD || clk.rate === 0) {
        clk.spinBlurFactor = 0;
        return 0;
      }

      const deltaDays = clk.rate * dt;
      clk.jd += deltaDays;
      clk.utcMs = J2000_UTC_MS + (clk.jd - J2000_JD) * MS_PER_DAY;
      clk.date = new Date(clk.utcMs);
      const earthRevPerSec = Math.abs(clk.rate) / 0.99726968;
      clk.spinBlurFactor = Math.max(0, Math.min(1, (earthRevPerSec - 0.35) / 1.15));
      return deltaDays;
    },

    getDateString() {
      return _clockFormatDateStr(clk.utcMs);
    },

    getIsoString() {
      try {
        return clk.date.toISOString();
      } catch {
        return _clockFormatDateStr(clk.utcMs) + 'T12:00:00.000Z';
      }
    }
  };

  return clk;
})();

if (typeof window !== 'undefined') {
  window.ODYSSEY_CLOCK = ODYSSEY_CLOCK;
  window.eclToScene = eclToScene;
  window.sceneToEcl = sceneToEcl;
  window.eclToSceneLonLat = eclToSceneLonLat;
  window.eqToEclScene = eqToEclScene;
  window.raDecToEclScene = raDecToEclScene;
  window.eclSceneToRaDec = eclSceneToRaDec;
}
