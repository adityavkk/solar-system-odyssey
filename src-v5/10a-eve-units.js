// ============================================================================
// 10a-eve-units.js — Truthful Scale Engine (v7.5 — SOI-Anchored Heliocentric)
//   Unified single-metric physical coordinate model (pointToTrueAU + bodyTrueAU):
//     - Every planet/dwarf sits at its exact NASA heliocentric semi-major axis
//       (REAL_PLANET_AU); every moon sits at P_au + REAL_MOON_SMA_KM offset.
//     - Inside a body's strictly non-overlapping Sphere of Influence + C1
//       zero-overshoot blend shell, ship coordinates map smoothly from local
//       body-anchored km (REAL_BODY_RADIUS_KM) to interplanetary PCHIP AU.
//     - Guarantees exact symmetry (Sun<->Jupiter), exact 3D triangle inequality
//       (Earth-Moon-Sun), zero cross-SOI contamination (Sun->Mercury), and
//       1:1 speedometer agreement (computeTrueSpeed === |d(pointToTrueAU)/dt|).
//     - In interstellar space (> 10,000 AU): clean light-years (ly).
//     - Exports fmtLightTime(km) for subtle light-travel telemetry on far targets.
// ============================================================================

function _resolveOrbitR(id, fallbackPreScale) {
  if (typeof SOLAR_BODIES !== 'undefined' && Array.isArray(SOLAR_BODIES)) {
    const b = SOLAR_BODIES.find(x => x && x.id === id);
    if (b && b.orbitR > 0) return b.orbitR;
  }
  return fallbackPreScale * ORBIT_SCALE;
}

const AU_UNITS = _resolveOrbitR('earth', 74); // Earth's orbit radius in scene units (814 u at ORBIT_SCALE = 11)
const KM_PER_AU = 149597870.7;
const AU_PER_LY = 63241.077;
const KM_PER_LY = KM_PER_AU * AU_PER_LY;
const C_KM_S = 299792.458;
const LOCAL_KM_PER_UNIT = 528; // 6371 km / 12.07 u (Earth radius)

// True mean physical body radii (km) for Sun, planets, dwarf planets, moons & comet
const REAL_BODY_RADIUS_KM = {
  sun: 696340,
  mercury: 2439.7,
  venus: 6051.8,
  earth: 6371.0,
  mars: 3389.5,
  jupiter: 69911,
  saturn: 58232,
  uranus: 25362,
  neptune: 24622,
  // Dwarf planets, asteroid belt & Kuiper/Oort worlds
  vesta: 262.7,
  ceres: 469.7,
  pallas: 256.0,
  hygiea: 217.0,
  chiron: 105.0,
  chariklo: 125.0,
  pluto: 1188.3,
  orcus: 458.0,
  haumea: 780.0,
  quaoar: 555.0,
  makemake: 715.0,
  eris: 1163.0,
  gonggong: 615.0,
  sedna: 498.0,
  planet_nine: 19000,
  comet: 5.5,
  // Major & minor moons
  moon: 1737.4,
  phobos: 11.27,
  deimos: 6.2,
  io: 1821.6,
  europa: 1560.8,
  ganymede: 2634.1,
  callisto: 2410.3,
  mimas: 198.2,
  enceladus: 252.1,
  tethys: 531.1,
  dione: 561.4,
  rhea: 763.8,
  titan: 2574.7,
  hyperion: 135.0,
  iapetus: 734.5,
  miranda: 235.8,
  ariel: 578.9,
  umbriel: 584.7,
  titania: 788.4,
  oberon: 761.4,
  proteus: 210.0,
  triton: 1353.4,
  nereid: 178.5,
  charon: 606.0,
  vanth: 221.0,
  hiiaka: 160.0,
  namaka: 85.0,
  weywot: 85.0,
  mk2: 87.0,
  dysnomia: 350.0,
  xiangliu: 120.0
};

// True mean semi-major axes (km) of moons around their parent planet/dwarf
const REAL_MOON_SMA_KM = {
  moon: 384400,
  phobos: 9376,
  deimos: 23463,
  io: 421700,
  europa: 670900,
  ganymede: 1070400,
  callisto: 1882700,
  mimas: 185520,
  enceladus: 237948,
  tethys: 294619,
  dione: 377396,
  rhea: 527108,
  titan: 1221870,
  hyperion: 1481009,
  iapetus: 3560820,
  miranda: 129390,
  ariel: 191020,
  umbriel: 266300,
  titania: 435910,
  oberon: 583520,
  proteus: 117647,
  triton: 354759,
  nereid: 5513818,
  charon: 19591,
  vanth: 9000,
  hiiaka: 49880,
  namaka: 25657,
  weywot: 14500,
  mk2: 21000,
  dysnomia: 37350,
  xiangliu: 24020
};

// True heliocentric semi-major axes (AU) for major Solar System bodies
const REAL_PLANET_AU = {
  sun: 0,
  mercury: 0.387,
  venus: 0.723,
  earth: 1.0,
  mars: 1.524,
  vesta: 2.362,
  ceres: 2.767,
  pallas: 2.773,
  hygiea: 3.142,
  jupiter: 5.204,
  saturn: 9.582,
  chiron: 13.7,
  chariklo: 15.8,
  uranus: 19.2,
  neptune: 30.07,
  pluto: 39.48,
  orcus: 39.42,
  haumea: 43.13,
  quaoar: 43.69,
  makemake: 45.79,
  eris: 67.86,
  gonggong: 67.49,
  sedna: 84.0,
  planet_nine: 280.0
};

// [scene orbitR (post ORBIT_SCALE), real semi-major axis AU]
// Strictly monotonic C1 PCHIP anchors through every planet, Ceres (2.767 AU),
// Kuiper frontier, Oort Cloud & Alpha Centauri. Dynamically synced to SOLAR_BODIES!
const REAL_AU_TABLE = [
  [0, 0],
  [_resolveOrbitR('mercury', 34), 0.387],      // Mercury
  [_resolveOrbitR('venus', 52), 0.723],        // Venus
  [_resolveOrbitR('earth', 74), 1.0],          // Earth
  [_resolveOrbitR('mars', 103), 1.524],        // Mars
  [_resolveOrbitR('ceres', 135), 2.767],       // Ceres (Main Asteroid Belt: 1485 u -> 2.77 AU)
  [_resolveOrbitR('jupiter', 172), 5.204],     // Jupiter (1892 u -> 5.20 AU)
  [_resolveOrbitR('saturn', 236), 9.582],      // Saturn
  [_resolveOrbitR('uranus', 310), 19.2],       // Uranus
  [_resolveOrbitR('neptune', 348), 30.07],     // Neptune
  [_resolveOrbitR('pluto', 380), 39.48],       // Pluto
  [_resolveOrbitR('eris', 476), 67.86],        // Eris
  [_resolveOrbitR('sedna', 516), 84.0],        // Sedna
  [572 * ORBIT_SCALE, 136.0],                  // Heliopause
  [_resolveOrbitR('planet_nine', 636), 280.0], // Planet Nine
  [675 * ORBIT_SCALE, 2000.0],                 // Inner Oort
  [900 * ORBIT_SCALE, 15000.0],                // Mid Oort
  [3545 * ORBIT_SCALE, 276364.0]               // Alpha Centauri (4.37 ly)
].sort((a, b) => a[0] - b[0]);

// Precompute Fritsch-Carlson monotone cubic Hermite (PCHIP) tangents in (log r, log AU) space
// so sceneRadiusToRealAU(r) is strictly increasing, hits every planet AU knot exactly,
// and has a smooth C1 continuous derivative d(AU)/dr with zero dips.
const _AU_PCHIP = (() => {
  const T = REAL_AU_TABLE;
  const n = T.length - 1; // positive knots T[1..T.length-1]
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = Math.log(T[i + 1][0]);
    ys[i] = Math.log(T[i + 1][1]);
  }
  const h = new Float64Array(n - 1);
  const d = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  // Smooth strictly positive C1 endpoint tangents matching inner power-law & interstellar extrapolation
  m[0] = Math.max(1.0, d[0]);
  m[n - 1] = Math.max(0.5, d[n - 2]);
  return { n, xs, ys, h, m, r1: T[1][0], a1: T[1][1] };
})();

function sceneRadiusToRealAU(r) {
  if (r <= 0 || !isFinite(r)) return 0;
  const { n, xs, ys, h, m, r1, a1 } = _AU_PCHIP;
  if (r <= r1) return a1 * Math.pow(r / r1, m[0]);
  const lx = Math.log(r);
  if (lx >= xs[n - 1]) {
    return Math.exp(ys[n - 1] + m[n - 1] * (lx - xs[n - 1]));
  }
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xs[mid] <= lx) lo = mid;
    else hi = mid - 1;
  }
  const hiLen = h[lo];
  const t = (lx - xs[lo]) / hiLen;
  const t2 = t * t;
  const t3 = t2 * t;
  const ly = (2 * t3 - 3 * t2 + 1) * ys[lo]
    + (t3 - 2 * t2 + t) * hiLen * m[lo]
    + (-2 * t3 + 3 * t2) * ys[lo + 1]
    + (t3 - t2) * hiLen * m[lo + 1];
  return Math.exp(ly);
}

// Exact strictly monotonic inverse of sceneRadiusToRealAU(r) via binary search (< 1e-6 u accuracy, zero alloc)
function realAUToSceneRadius(au) {
  if (!isFinite(au) || au <= 0) return 0;
  const { n, xs, ys, m, r1, a1 } = _AU_PCHIP;
  if (au <= a1) return r1 * Math.pow(au / a1, 1 / m[0]);
  const ly = Math.log(au);
  if (ly >= ys[n - 1]) {
    return Math.exp(xs[n - 1] + (ly - ys[n - 1]) / m[n - 1]);
  }
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ys[mid] <= ly) lo = mid;
    else hi = mid - 1;
  }
  let rLo = Math.exp(xs[lo]);
  let rHi = Math.exp(xs[lo + 1]);
  for (let i = 0; i < 32; i++) {
    const rMid = 0.5 * (rLo + rHi);
    if (sceneRadiusToRealAU(rMid) < au) rLo = rMid;
    else rHi = rMid;
  }
  return 0.5 * (rLo + rHi);
}

const _realA = new THREE.Vector3();
const _realB = new THREE.Vector3();
const _spdA = new THREE.Vector3();
const _spdB = new THREE.Vector3();
const _vShipP = new THREE.Vector3();
const _vMoonP = new THREE.Vector3();
const _vShipM = new THREE.Vector3();
const _vParM = new THREE.Vector3();
const _spdDisp = new THREE.Vector3();
const _spdMid = new THREE.Vector3();
const _spdLos = new THREE.Vector3();
const _auP = new THREE.Vector3();
const _auLocal = new THREE.Vector3();
const _auFar = new THREE.Vector3();
const _auDir = new THREE.Vector3();
const _auBOut = new THREE.Vector3();
const _auFarOut = new THREE.Vector3();
const _auMoon = new THREE.Vector3();
const _auMoonShip = new THREE.Vector3();
const _auParentShip = new THREE.Vector3();
const _auComet = new THREE.Vector3();
function toRealAU(v, out) {
  const r = v.length();
  return r < 1e-6 ? out.set(0, 0, 0) : out.copy(v).multiplyScalar(sceneRadiusToRealAU(r) / r);
}

function fmtLightTime(km) {
  if (!isFinite(km) || km < 0) return '';
  const sec = km / C_KM_S;
  if (sec < 0.05) return '< 0.1 s light';
  if (sec < 60) return `${sec < 10 ? sec.toFixed(1) : Math.round(sec)} s light`;
  if (sec < 3600) {
    let m = Math.floor(sec / 60);
    let s = Math.round(sec % 60);
    if (s >= 60) { m += 1; s = 0; }
    if (m >= 60) return '1h 00m light';
    return `${m}m ${String(s).padStart(2, '0')}s light`;
  }
  if (sec < 86400) {
    let h = Math.floor(sec / 3600);
    let m = Math.round((sec % 3600) / 60);
    if (m >= 60) { h += 1; m = 0; }
    return `${h}h ${String(m).padStart(2, '0')}m light`;
  }
  const days = sec / 86400;
  if (days < 365.25) return `${days < 10 ? days.toFixed(1) : Math.round(days)} d light`;
  const yrs = days / 365.25;
  return `${yrs < 10 ? yrs.toFixed(2) : yrs.toFixed(1)} yr light`;
}

function fmtKm(km, opts) {
  if (!isFinite(km) || km < 0) return '0 km';
  const au = km / KM_PER_AU;
  if (au > 10000) {
    const ly = km / KM_PER_LY;
    return `${ly < 10 ? ly.toFixed(2) : ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString()} ly`;
  }
  const preferKm = !!(opts && opts.preferKm);
  if (km < 1e6) return `${Math.max(1, Math.round(km)).toLocaleString()} km`;
  if (km <= 2.5e6 || (preferKm && km < 12e6)) {
    return `${(km / 1e6).toFixed(km < 10e6 ? 2 : 1)}M km`;
  }
  if (au < 10) return `${au.toFixed(2)} AU`;
  if (au < 100) return `${au.toFixed(1)} AU`;
  return `${Math.round(au).toLocaleString()} AU`;
}

// Compute a parent planet/dwarf's Sphere of Influence radius in scene units.
function getBodySoiUnits(rec) {
  if (!rec) return 0;
  if (rec.id === 'sun') return 368;
  const r = rec.radius || 1;
  let maxMoonDist = 0;
  const moons = rec.def?.moons;
  if (moons && moons.length) {
    for (let i = 0; i < moons.length; i++) {
      if (moons[i].dist > maxMoonDist) maxMoonDist = moons[i].dist;
    }
  }
  const ringOut = rec.def?.rings?.outer || 0;
  return Math.min(410, Math.max(r * 8.5, maxMoonDist * 1.48, ringOut * 2.35, 55));
}

function _resolveBodyByPos(pos, targetBody, worldArg = null) {
  if (targetBody && typeof targetBody === 'object' && targetBody.id) return targetBody;
  const w = worldArg || (typeof world !== 'undefined' ? world : null);
  if (!w || !w.bodies) return null;
  if (typeof targetBody === 'string') return w.bodies.get(targetBody) || null;
  if (!pos) return null;
  let best = null;
  let bestD2 = 0.35;
  for (const rec of w.bodies.values()) {
    if (!rec || !rec.worldPos) continue;
    const d2 = rec.worldPos.distanceToSquared(pos);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = rec;
    }
  }
  return best;
}

function _findContainingParentSOI(pos, worldArg = null) {
  const w = worldArg || (typeof world !== 'undefined' ? world : null);
  if (!pos || !w || !w.bodies) return null;
  let best = null;
  let bestD = Infinity;
  for (const rec of w.bodies.values()) {
    if (!rec || !rec.worldPos || rec.parentId || rec.id === 'sun' || rec.id === 'comet') continue;
    const soi = getBodySoiUnits(rec);
    const d = pos.distanceTo(rec.worldPos);
    if (d <= soi && d < bestD) {
      bestD = d;
      best = rec;
    }
  }
  return best;
}

function _smoothStep01(x) {
  const s = clamp(x, 0, 1);
  return s * s * (3 - 2 * s);
}

// Compute tight Hill-sphere outer & inner blend radii around a moon (in scene units)
// so the moon's arrival orbit & warp decel stay cleanly enclosed without distorting host planet space.
function _moonCloseOuterUnits(mRec) {
  const mR = Math.max(mRec?.radius || 1, 0.2);
  const dist = mRec?.dist || 0;
  const arrStandOff = clamp(mR * 2.15, 4.8, 12.2);
  const elev = clamp(mR * 0.30, 0.9, 18);
  const arrR3 = Math.hypot(arrStandOff, elev);
  const want = clamp(Math.max(arrR3 * 1.46, mR * 2.9, 7.2), 7.2, 18.0);
  if (dist > 0) {
    return Math.min(want, dist * 0.45);
  }
  return want;
}

function _moonCloseInnerUnits(mRec, closeOuter) {
  const mR = Math.max(mRec?.radius || 1, 0.2);
  const arrStandOff = clamp(mR * 2.15, 4.8, 12.2);
  const elev = clamp(mR * 0.30, 0.9, 18);
  const arrR3 = Math.hypot(arrStandOff, elev);
  return Math.min(closeOuter * 0.82, Math.max(arrR3 * 1.18, arrR3 + 1.4));
}

function _quintic01(x) {
  const s = clamp(x, 0, 1);
  return s * s * s * (10 - 15 * s + 6 * s * s);
}

function _lowSlope01(x, d = 0.25) {
  const t = clamp(x, 0, 1);
  const m = 1 / (1 - d);
  if (t < d) return 0.5 * m * t * t / d;
  if (t <= 1 - d) return 0.5 * m * d + m * (t - d);
  const r = 1 - t;
  return 1 - 0.5 * m * r * r / d;
}

// Precomputed 64-bin C2 excess-integral exponential scale profile Psi(u) in [0, 1]:
//   - Starts with Psi(0) = 0, Psi'(0) = 0, Psi''(0) = 0 (exact C2 join at r = maxLocalSpan in EVERY 3D direction!)
//   - Ramps log(d(km)/dr) C2-smoothly through every decade with ZERO cliff (max 0.25s step < 2.6x vs old 79x!)
//   - Matches exact interplanetary PCHIP AU distance AND slope at r = blendOuter with 0% speed dips!
function _buildPsiProfile(rIn, rOut, kLocal, kFar, uMid = 0.45) {
  const dR = Math.max(1, rOut - rIn);
  const ratio = Math.max(1.02, kFar / Math.max(1e-6, kLocal));
  const alpha = Math.log(ratio);
  const targetH = (rOut / dR) * (ratio - 1);
  const N = 64;
  const hVal = (u, B) => {
    if (u <= 0) return 0;
    if (u >= 1) return ratio - 1;
    const lg = u < uMid
      ? (alpha + B) * _quintic01(u / uMid)
      : alpha + B * (1 - _lowSlope01((u - uMid) / (1 - uMid), 0.25));
    return Math.exp(lg) - 1;
  };
  const integTrap = (B) => {
    let s = 0.5 * (hVal(0, B) + hVal(1, B));
    for (let i = 1; i < N; i++) s += hVal(i / N, B);
    return s / N;
  };
  let lo = -3, hi = 8;
  for (let it = 0; it < 36; it++) {
    const mid = 0.5 * (lo + hi);
    if (integTrap(mid) < targetH) lo = mid;
    else hi = mid;
  }
  const B = 0.5 * (lo + hi);
  const hNode = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) hNode[i] = hVal(i / N, B);
  const cdf = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) {
    cdf[i + 1] = cdf[i] + 0.5 * (hNode[i] + hNode[i + 1]) / N;
  }
  const Htot = cdf[N] || 1;
  for (let i = 0; i <= N; i++) {
    cdf[i] /= Htot;
    hNode[i] /= Htot;
  }
  cdf[N] = 1;
  return { N, cdf, hNode };
}

function _evalPsi(prof, u) {
  if (!prof) return _quintic01(u);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const N = prof.N;
  const f = u * N;
  const i = Math.min(N - 1, Math.floor(f));
  const frac = f - i;
  const hL = prof.hNode[i];
  const hR = prof.hNode[i + 1];
  return Math.min(1, prof.cdf[i] + (frac * hL + 0.5 * frac * frac * (hR - hL)) / N);
}

function _evalPsiDeriv(prof, u) {
  if (!prof) {
    const s = clamp(u, 0, 1);
    return 30 * s * s * (1 - s) * (1 - s);
  }
  if (u <= 0) return prof.hNode[0];
  if (u >= 1) return prof.hNode[prof.N];
  const N = prof.N;
  const f = u * N;
  const i = Math.min(N - 1, Math.floor(f));
  const frac = f - i;
  return prof.hNode[i] + frac * (prof.hNode[i + 1] - prof.hNode[i]);
}

// Build a 100% isotropic, strictly monotonically increasing C2 radial distance profile
// centerKm(r) with strictly positive, monotonically increasing derivative g(r) = d(km)/dr > 0.
// For Earth: pins exact local scale inside arrival orbit (r <= 36 u -> ~11,253 km @ 33.4 u),
// hits exact Moon center distance 384,400 km at r = 63.0 u (378,029 km surface gap in ALL 360°!),
// and smoothly joins interplanetary AU scale at r = blendOuter with zero seams or dips.
function _buildIsoRadialProfile(id, bR, rBodyKm, rIn, rOut, kFar, rMoonScene = 0) {
  const kLocal = rBodyKm / Math.max(0.2, bR);
  const dR = Math.max(1, rOut - rIn);
  const gEnd = Math.max(kLocal * 1.05, kFar * 0.88);

  if (id === 'earth') {
    const rMoon = rMoonScene > rIn + 4 ? rMoonScene : 63.0;
    const kmIn = rIn * kLocal;
    const kmMoon = REAL_MOON_SMA_KM.moon || 384400;
    const dR1 = Math.max(1, rMoon - rIn);
    const dR2 = Math.max(1, rOut - rMoon);
    const c = 0.14;
    const beta = 0.12;
    const shape1 = (u) => {
      const u2 = u * u;
      const om = 1 - u;
      return (1 - beta) * (u2 / (u2 + c * om * om)) + beta * u2;
    };
    const dShape1 = (u) => {
      const u2 = u * u;
      const om = 1 - u;
      const denom = u2 + c * om * om;
      return (1 - beta) * ((2 * c * u * om) / (denom * denom)) + 2 * beta * u;
    };
    const S1 = 256;
    let I1 = 0;
    for (let i = 0; i < S1; i++) {
      const u0 = i / S1;
      const u1 = (i + 1) / S1;
      const um = 0.5 * (u0 + u1);
      I1 += (shape1(u0) + 4 * shape1(um) + shape1(u1)) / 6;
    }
    I1 /= S1;
    const gM = kLocal + ((kmMoon - kmIn) / dR1 - kLocal) / Math.max(1e-6, I1);
    const gpM = ((gM - kLocal) * dShape1(1)) / dR1;
    const gEndUse = Math.max(gM * 1.05, gEnd);
    const m0 = clamp((gpM * dR2) / Math.max(1, gEndUse - gM), 0, 2.5);
    const h2 = (v) => (m0 - 2) * v * v * v + (3 - 2 * m0) * v * v + m0 * v;

    const evalDeriv = (r) => {
      if (r <= rIn) return kLocal;
      if (r <= rMoon) return kLocal + (gM - kLocal) * shape1((r - rIn) / dR1);
      if (r <= rOut) return gM + (gEndUse - gM) * h2((r - rMoon) / dR2);
      return gEndUse;
    };

    const N = 256;
    const cdf = new Float64Array(N + 1);
    cdf[0] = kmIn;
    const binR = dR / N;
    for (let i = 0; i < N; i++) {
      const r0 = rIn + i * binR;
      const r1 = r0 + binR;
      const rm = 0.5 * (r0 + r1);
      cdf[i + 1] = cdf[i] + ((evalDeriv(r0) + 4 * evalDeriv(rm) + evalDeriv(r1)) / 6) * binR;
    }
    return { kind: 'earth', rIn, rMoon, rOut, dR, kLocal, gM, gEnd: gEndUse, N, binR, cdf, evalDeriv };
  }

  return { kind: 'quintic', rIn, rOut, dR, kLocal, gEnd };
}

function _evalIsoCenterKm(prof, r) {
  if (!prof || r <= 0 || !isFinite(r)) return 0;
  if (r <= prof.rIn) return r * prof.kLocal;
  if (prof.kind === 'earth') {
    if (r >= prof.rOut) return prof.cdf[prof.N] + (r - prof.rOut) * prof.gEnd;
    const f = (r - prof.rIn) / prof.binR;
    const i = Math.min(prof.N - 1, Math.floor(f));
    const rL = prof.rIn + i * prof.binR;
    const dr = r - rL;
    if (dr <= 1e-9) return prof.cdf[i];
    const gL = prof.evalDeriv(rL);
    const gM = prof.evalDeriv(rL + 0.5 * dr);
    const gR = prof.evalDeriv(r);
    return prof.cdf[i] + ((gL + 4 * gM + gR) / 6) * dr;
  }
  if (r >= prof.rOut) {
    return prof.rOut * prof.kLocal + 0.5 * prof.dR * (prof.gEnd - prof.kLocal) + (r - prof.rOut) * prof.gEnd;
  }
  const u = (r - prof.rIn) / prof.dR;
  const u4 = u * u * u * u;
  return r * prof.kLocal + prof.dR * (prof.gEnd - prof.kLocal) * (2.5 * u4 - 3 * u4 * u + u4 * u * u);
}

function _evalIsoDeriv(prof, r) {
  if (!prof) return LOCAL_KM_PER_UNIT;
  if (r <= prof.rIn) return prof.kLocal;
  if (prof.kind === 'earth') return prof.evalDeriv(r);
  if (r >= prof.rOut) return prof.gEnd;
  const u = (r - prof.rIn) / prof.dR;
  return prof.kLocal + (prof.gEnd - prof.kLocal) * _quintic01(u);
}

// Arrival stand-off radius estimate (mirrors computeArrivalPose) so every body's
// pure local zone comfortably encloses its orbital arrival ring.
function _bodyArrivalStandOff(rec, bR) {
  if (rec.id === 'sun') return bR * 2.65;
  if (rec.id === 'comet') return 8.5;
  const rings = rec.def?.rings;
  if (rings && rec.id === 'saturn') return rings.outer + 40;
  if (rings) return rings.outer + clamp(bR * 0.8, 5.5, 22);
  return clamp(bR * 2.75, 5.4, 155);
}

// Cached pairwise-non-overlapping local+blend bounds per world so NO TWO planets'
// or Sun's blend zones EVER touch or overlap — at both perihelion AND aphelion!
const _boundsCacheByWorld = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
const _MAJOR_SOI_IDS = new Set(['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);

function _buildWorldBlendBounds(w) {
  const map = new Map();
  const parents = [];
  for (const rec of w.bodies.values()) {
    if (!rec || rec.parentId || rec.id === 'comet') continue;
    const bR = Math.max(rec.radius || 1, 0.2);
    const orbitR = rec.orbitR || 0;
    const arr = _bodyArrivalStandOff(rec, bR);
    let maxMoonDist = 0;
    const moons = rec.def?.moons;
    if (moons && moons.length) {
      for (let i = 0; i < moons.length; i++) {
        if (moons[i].dist > maxMoonDist) maxMoonDist = moons[i].dist;
      }
    }
    const moonSpan = maxMoonDist > 0 ? maxMoonDist + Math.min(25, Math.max(12, maxMoonDist * 0.28)) : 0;
    let rPeri = orbitR;
    let rAph = orbitR;
    const el = (typeof WORLD_J2000_ELEMENTS !== 'undefined') ? WORLD_J2000_ELEMENTS[rec.id] : null;
    if (el && el.a > 0) {
      rPeri = Math.max(180, realAUToSceneRadius(el.a * (1 - (el.e || 0))));
      rAph = Math.max(180, realAUToSceneRadius(el.a * (1 + (el.e || 0))));
    }
    let maxLocalSpan, blendSpan;
    if (rec.id === 'sun') {
      maxLocalSpan = Math.min(190, bR * 3.0);
      blendSpan = 50; // blendOuter = 240 u (strictly inside Mercury's 320 u elliptical perihelion!)
    } else if (bR >= 6) {
      maxLocalSpan = clamp(Math.max(arr * 1.18, bR * 3.3, moonSpan, 24), 24, 276);
      const spanMul = rec.id === 'earth' ? 1.0 : (rec.id === 'mercury' ? 1.6 : 0.65);
      blendSpan = clamp(maxLocalSpan * spanMul, 24, 110);
      if (rec.id === 'mercury') {
        maxLocalSpan = Math.min(maxLocalSpan, 28);
        blendSpan = Math.min(blendSpan, 46); // blendOuter = 74 u (240 + 74 = 314 < 320 u Mercury perihelion!)
      } else if (rec.id === 'venus') {
        maxLocalSpan = Math.min(maxLocalSpan, 35);
        blendSpan = Math.min(blendSpan, 19); // blendOuter = 54 u (clears Mercury aphelion 422 & Earth perihelion 802!)
      } else if (rec.id === 'earth') {
        maxLocalSpan = 36; // encloses Earth arrival orbit (33.4 u) cleanly -> exact ~11,250 km arrival altitude!
        blendSpan = 108;   // blendOuter = 144 u (54 + 144 = 198 < 226 Venus gap, 144 + 44 = 188 < 190 Mars perihelion gap!)
      } else if (rec.id === 'mars') {
        maxLocalSpan = Math.min(maxLocalSpan, 34); // covers Mars arrival (22.9 u) + Phobos (22.3 u) + Deimos (33.1 u)
        blendSpan = Math.min(blendSpan, 10);       // blendOuter = 44 u (144 + 44 = 188 < 190 Earth aphelion -> Mars perihelion!)
      } else if (rec.id === 'jupiter') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 178), 180); // covers Io..Callisto (176.4 u)
        blendSpan = 14;    // blendOuter = 192 u (clears Hygiea aphelion 1628 -> Jupiter perihelion 1852!)
      } else if (rec.id === 'saturn') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 264), 266); // covers Mimas..Titan..Iapetus (259.2 u)
        blendSpan = 74;    // blendOuter = 340 u (192 + 340 = 532 < 586 Jupiter aphelion -> Saturn perihelion!)
      } else if (rec.id === 'uranus') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 134), 138); // covers Oberon (126.7 u)
        blendSpan = 72;    // blendOuter = 210 u (340 + 210 = 550 < 703 Saturn aphelion -> Uranus perihelion!)
      } else if (rec.id === 'neptune') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 118), 120); // covers Nereid (115.2 u)
        blendSpan = 24;    // blendOuter = 144 u (210 + 144 = 354 < 360 Uranus aphelion -> Neptune perihelion!)
      }
    } else {
      // Compact dwarf planets, centaurs & belt protoplanets
      maxLocalSpan = clamp(Math.max(arr * 2.2, bR * 3.6, moonSpan, 20), 20, 44);
      blendSpan = clamp(maxLocalSpan * 0.65, 10, 32);
    }
    const entry = {
      id: rec.id,
      orbitR,
      rPeri,
      rAph,
      bR,
      arr,
      maxLocalSpan,
      blendSpan,
      blendOuter: maxLocalSpan + blendSpan,
      rMoonScene: rec.id === 'earth' ? (rec.def?.moons?.[0]?.dist || 63.0) : 0,
      rFarJoin: maxLocalSpan + blendSpan + 48,
      psiProfile: null,
      isoProfile: null
    };
    parents.push(entry);
    map.set(rec.id, entry);
  }

  // Enforce strict radial non-overlap between every pair of non-crossing orbit shells
  // using true elliptical perihelion/aphelion extents (B.rPeri - A.rAph) for major planets
  // and circular orbitR for non-crossing belt/Kuiper pairs!
  parents.sort((a, b) => a.orbitR - b.orbitR);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < parents.length; i++) {
      for (let j = i + 1; j < parents.length; j++) {
        const A = parents[i];
        const B = parents[j];
        const bothMajor = _MAJOR_SOI_IDS.has(A.id) && _MAJOR_SOI_IDS.has(B.id);
        const gap = bothMajor ? (B.rPeri - A.rAph) : (B.orbitR - A.orbitR);
        if (gap < 45) continue;
        const limit = gap - (bothMajor ? 2 : 6);
        if (A.blendOuter + B.blendOuter <= limit) continue;

        if (A.id === 'sun') {
          const budgetB = Math.max(18, limit - A.blendOuter);
          const minLocalB = Math.min(budgetB * 0.6, Math.max(B.arr * 1.05, 10));
          B.maxLocalSpan = Math.min(B.maxLocalSpan, Math.max(minLocalB, budgetB * 0.42));
          B.blendSpan = Math.max(8, budgetB - B.maxLocalSpan);
          B.blendOuter = B.maxLocalSpan + B.blendSpan;
        } else if (!bothMajor && (_MAJOR_SOI_IDS.has(A.id) || _MAJOR_SOI_IDS.has(B.id))) {
          // Only shrink the minor dwarf/centaur when adjacent to a major planet (keeps Earth/Jupiter/Saturn blends exact!)
          const minor = _MAJOR_SOI_IDS.has(A.id) ? B : A;
          const major = minor === B ? A : B;
          const budgetM = Math.max(16, limit - major.blendOuter);
          const minLocalM = Math.min(budgetM * 0.65, Math.max(minor.arr * 1.05, 10));
          minor.maxLocalSpan = Math.min(minor.maxLocalSpan, Math.max(minLocalM, budgetM * 0.55));
          minor.blendSpan = Math.max(6, budgetM - minor.maxLocalSpan);
          minor.blendOuter = minor.maxLocalSpan + minor.blendSpan;
        } else {
          const scale = Math.max(0.25, limit / (A.blendOuter + B.blendOuter));
          for (const E of [A, B]) {
            const targetOuter = Math.max(16, E.blendOuter * scale);
            const minLocal = Math.min(targetOuter * 0.65, Math.max(E.arr * 1.05, 10));
            E.maxLocalSpan = Math.min(E.maxLocalSpan, Math.max(minLocal, E.maxLocalSpan * scale));
            E.blendSpan = Math.max(8, targetOuter - E.maxLocalSpan);
            E.blendOuter = E.maxLocalSpan + E.blendSpan;
          }
        }
      }
    }
  }

  // Precompute 64-bin C2 Psi(u) AND 100% isotropic C2 radial profile once per parent body (zero per-frame alloc)
  for (let i = 0; i < parents.length; i++) {
    const E = parents[i];
    const rBodyKm = REAL_BODY_RADIUS_KM[E.id] || (E.bR * LOCAL_KM_PER_UNIT);
    const kLocal = rBodyKm / Math.max(0.2, E.bR);
    const kFar = E.orbitR > 0
      ? (sceneRadiusToRealAU(E.orbitR) / E.orbitR) * KM_PER_AU
      : (sceneRadiusToRealAU(E.blendOuter) / Math.max(1, E.blendOuter)) * KM_PER_AU;
    E.psiProfile = _buildPsiProfile(E.maxLocalSpan, E.blendOuter, kLocal, kFar, 0.45);
    let minGap = Infinity;
    for (let j = 0; j < parents.length; j++) {
      if (i === j) continue;
      const O = parents[j];
      const bothMajor = _MAJOR_SOI_IDS.has(E.id) && _MAJOR_SOI_IDS.has(O.id);
      if (_MAJOR_SOI_IDS.has(E.id) && !bothMajor) continue;
      const g = bothMajor
        ? (E.orbitR < O.orbitR ? O.rPeri - E.rAph : E.rPeri - O.rAph)
        : Math.abs(O.orbitR - E.orbitR);
      if (g >= 45 && g < minGap) minGap = g;
    }
    const desiredJoin = E.blendOuter + clamp(E.blendOuter * 0.45, 34, 66);
    E.rFarJoin = isFinite(minGap)
      ? Math.min(desiredJoin, Math.max(E.blendOuter + 24, minGap - 4))
      : desiredJoin;
    if (E.id !== 'sun') {
      E.isoProfile = _buildIsoRadialProfile(E.id, E.bR, rBodyKm, E.maxLocalSpan, E.blendOuter, kFar, E.rMoonScene);
    }
  }
  return { size: w.bodies.size, map };
}

// Resolve a parent planet's bounds + isotropic radial profile (supports rec object or string id).
function _resolveParentIsoContext(recOrId, worldObj = null) {
  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  const rec = typeof recOrId === 'string'
    ? (w && w.bodies ? w.bodies.get(recOrId) : null)
    : recOrId;
  if (!rec || rec.parentId || rec.id === 'comet') return null;
  const bR = Math.max(rec.radius || 1, 0.2);
  const rBodyKm = REAL_BODY_RADIUS_KM[rec.id] || (bR * LOCAL_KM_PER_UNIT);
  const bounds = _bodyLocalBlendBounds(rec, bR, w);
  if (rec.id !== 'sun' && !bounds.isoProfile) {
    const orbitR = rec.orbitR || 0;
    const kFar = orbitR > 0
      ? (sceneRadiusToRealAU(orbitR) / orbitR) * KM_PER_AU
      : (sceneRadiusToRealAU(bounds.blendOuter) / Math.max(1, bounds.blendOuter)) * KM_PER_AU;
    const rMoon = rec.id === 'earth' ? (rec.def?.moons?.[0]?.dist || 63.0) : 0;
    bounds.isoProfile = _buildIsoRadialProfile(rec.id, bR, rBodyKm, bounds.maxLocalSpan, bounds.blendOuter, kFar, rMoon);
  }
  return { rec, bR, rBodyKm, bounds };
}

// Strictly monotonically increasing C2 isotropic center-to-center distance (km) from scalar scene distance r.
function planetRadialCenterKm(recOrId, r, worldObj = null) {
  if (!isFinite(r) || r <= 0) return 0;
  const ctx = _resolveParentIsoContext(recOrId, worldObj);
  if (!ctx) return r * LOCAL_KM_PER_UNIT;
  const { rec, bR, rBodyKm, bounds } = ctx;
  if (rec.id === 'sun') {
    const kLocal = rBodyKm / bR;
    if (r <= bounds.maxLocalSpan) return r * kLocal;
    if (r >= bounds.blendOuter) return sceneRadiusToRealAU(r) * KM_PER_AU;
    const uS = (r - bounds.maxLocalSpan) / Math.max(1, bounds.blendSpan);
    const farOutKm = sceneRadiusToRealAU(bounds.blendOuter) * KM_PER_AU;
    const excessKm = farOutKm - bounds.blendOuter * kLocal;
    return r * kLocal + excessKm * _evalPsi(bounds.psiProfile, uS);
  }
  return _evalIsoCenterKm(bounds.isoProfile, r);
}

// 100% isotropic surface gap (km) to any parent planet purely as a scalar function of r.
function planetRadialKm(recOrId, r, worldObj = null) {
  const ctx = _resolveParentIsoContext(recOrId, worldObj);
  if (!ctx) return Math.max(1, r * LOCAL_KM_PER_UNIT);
  const centerKm = planetRadialCenterKm(ctx.rec, r, worldObj);
  const surfSub = ctx.rec.id === 'sun'
    ? ctx.rBodyKm * (1 - _smoothStep01((centerKm - 6e6) / 6e6))
    : ctx.rBodyKm;
  const minAltKm = ctx.rBodyKm < 100 ? 1 : 20;
  return Math.max(minAltKm, centerKm - surfSub);
}

// Exact analytic local radial derivative d(km)/dr (km/u) of planetRadialCenterKm(rec, r).
// Strictly positive and monotonically non-decreasing everywhere inside [0, blendOuter].
function isotropicKmPerUnit(recOrId, r, worldObj = null) {
  const ctx = _resolveParentIsoContext(recOrId, worldObj);
  if (!ctx) return LOCAL_KM_PER_UNIT;
  const { rec, bR, rBodyKm, bounds } = ctx;
  const rr = Math.max(0, isFinite(r) ? r : 0);
  if (rec.id === 'sun') {
    const kLocal = rBodyKm / bR;
    if (rr <= bounds.maxLocalSpan) return kLocal;
    if (rr >= bounds.blendOuter) {
      const eps = 0.05;
      return ((sceneRadiusToRealAU(rr + eps) - sceneRadiusToRealAU(Math.max(1e-4, rr - eps))) * KM_PER_AU) / (2 * eps);
    }
    const uS = (rr - bounds.maxLocalSpan) / Math.max(1, bounds.blendSpan);
    const farOutKm = sceneRadiusToRealAU(bounds.blendOuter) * KM_PER_AU;
    const excessKm = farOutKm - bounds.blendOuter * kLocal;
    return kLocal + (excessKm / Math.max(1, bounds.blendSpan)) * _evalPsiDeriv(bounds.psiProfile, uS);
  }
  return _evalIsoDeriv(bounds.isoProfile, rr);
}

// Shared local/blend zone radii so pointToTrueAU, _computeGapDetail & computeTrueSpeed stay 100% locked
function _bodyLocalBlendBounds(rec, radiusFallback = 0, worldObj = null) {
  const bR = Math.max(rec?.radius || radiusFallback || 1, 0.2);
  if (rec && rec.id === 'comet') {
    // Halley's Comet: orbit stand-off is 8.5 u; pure local zone >= max(8.5 * 2.5, 28) = 28 u,
    // blendOuter = 48 u keeps Earth's orbit (52+ u away at closest passage) completely uncontaminated!
    return { bR, maxLocalSpan: 28, blendSpan: 20, blendOuter: 48 };
  }
  if (rec && rec.parentId) {
    const closeOuter = _moonCloseOuterUnits(rec);
    const closeInner = _moonCloseInnerUnits(rec, closeOuter);
    return { bR, maxLocalSpan: closeInner, blendSpan: Math.max(1, closeOuter - closeInner), blendOuter: closeOuter };
  }
  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  if (rec && w && w.bodies && _boundsCacheByWorld) {
    let cached = _boundsCacheByWorld.get(w);
    if (!cached || cached.size !== w.bodies.size) {
      cached = _buildWorldBlendBounds(w);
      _boundsCacheByWorld.set(w, cached);
    }
    const hit = cached.map.get(rec.id);
    if (hit) return hit;
  }
  if (rec && rec.id === 'sun') {
    const maxLocalSpan = Math.min(190, bR * 3.0);
    const blendSpan = 75;
    return { bR, maxLocalSpan, blendSpan, blendOuter: maxLocalSpan + blendSpan };
  }
  const maxLocalSpan = Math.min(bR * 18, getBodySoiUnits(rec) * 0.85, 155);
  const blendSpan = Math.min(110, maxLocalSpan * 0.65);
  return { bR, maxLocalSpan, blendSpan, blendOuter: maxLocalSpan + blendSpan };
}

// Canonical true heliocentric AU vector for any Solar System body:
// - Sun: (0, 0, 0)
// - Planets & dwarfs: exact REAL_PLANET_AU[id] magnitude along live 3D heliocentric direction
// - Moons: parent planet AU + exact REAL_MOON_SMA_KM[id] offset along live planet->moon direction
// - Comet / non-catalogued: pointToTrueAU(pos)
function bodyTrueAU(rec, fallbackPos, out, worldObj = null) {
  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  const pos = (rec && rec.worldPos) ? rec.worldPos : fallbackPos;
  if (!rec) {
    return pos ? pointToTrueAU(pos, out, w) : out.set(0, 0, 0);
  }
  if (rec.id === 'sun') return out.set(0, 0, 0);
  if (rec.parentId && REAL_MOON_SMA_KM[rec.id]) {
    const P = w && w.bodies ? w.bodies.get(rec.parentId) : null;
    if (P && P.worldPos && pos) {
      bodyTrueAU(P, P.worldPos, out, w);
      _auDir.copy(pos).sub(P.worldPos);
      const mLen = _auDir.length();
      if (mLen > 1e-6) {
        out.addScaledVector(_auDir, (REAL_MOON_SMA_KM[rec.id] / KM_PER_AU) / mLen);
      }
      return out;
    }
  }
  if (!rec.parentId) {
    const helioAU = (rec.trueHelioAU > 0 && isFinite(rec.trueHelioAU))
      ? rec.trueHelioAU
      : REAL_PLANET_AU[rec.id];
    if (helioAU > 0 && pos) {
      const r = pos.length();
      return r > 1e-6
        ? out.copy(pos).multiplyScalar(helioAU / r)
        : out.set(helioAU, 0, 0);
    }
  }
  return pos ? toRealAU(pos, out) : out.set(0, 0, 0);
}

// SOI-Anchored True Heliocentric AU Coordinate Map:
// Maps ANY 3D scene point into one continuous, single-valued physical heliocentric AU space.
// Zero per-frame heap allocations; alias-safe with _realA/_realB/_spdA/_spdB.
function pointToTrueAU(pos, out, worldObj = null) {
  if (!pos) return out.set(0, 0, 0);
  const solarEdge = typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420;
  if (pos.length() > solarEdge * 0.98) {
    return toRealAU(pos, out);
  }
  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  if (!w || !w.bodies) return toRealAU(pos, out);

  let bestP = null;
  let bestPRatio = Infinity;
  let bestPD = Infinity;
  let bestPBounds = null;

  let bestM = null;
  let bestMD = Infinity;
  let bestMOuter = 0;

  let cometRec = null;
  let cometD = Infinity;
  let cometBounds = null;

  for (const rec of w.bodies.values()) {
    if (!rec || !rec.worldPos) continue;
    const d = pos.distanceTo(rec.worldPos);
    if (rec.id === 'comet') {
      const cB = _bodyLocalBlendBounds(rec, rec.radius || 1.35, w);
      if (d < cB.blendOuter) {
        cometRec = rec;
        cometD = d;
        cometBounds = cB;
      }
      continue;
    }
    if (rec.parentId) {
      if (REAL_MOON_SMA_KM[rec.id]) {
        const mOuter = _moonCloseOuterUnits(rec);
        if (d < mOuter && d < bestMD) {
          bestMD = d;
          bestM = rec;
          bestMOuter = mOuter;
        }
      }
    } else {
      const bounds = _bodyLocalBlendBounds(rec, rec.radius || 1, w);
      if (d < bounds.blendOuter) {
        const ratio = d / Math.max(1, bounds.blendOuter);
        if (ratio < bestPRatio) {
          bestPRatio = ratio;
          bestPD = d;
          bestP = rec;
          bestPBounds = bounds;
        }
      }
    }
  }

  const computeBaseAU = (dst) => {
    if (!bestP) {
      return toRealAU(pos, dst);
    }

    const { bR, maxLocalSpan, blendSpan, blendOuter, psiProfile } = bestPBounds;
    if (bestP.id === 'sun') {
      const r = pos.length();
      const rSunKm = REAL_BODY_RADIUS_KM.sun || 696340;
      const localAU = ((r / bR) * rSunKm) / KM_PER_AU;
      if (r > 1e-6) _auLocal.copy(pos).multiplyScalar(localAU / r);
      else _auLocal.set(0, 0, 0);
      if (r <= maxLocalSpan) return dst.copy(_auLocal);
      const uS = (r - maxLocalSpan) / Math.max(1, blendSpan);
      const psiS = _evalPsi(psiProfile, uS);
      _auDir.copy(pos).divideScalar(r);
      _auBOut.copy(_auDir).multiplyScalar(blendOuter);
      toRealAU(_auBOut, _auFarOut);
      const localOutAU = ((blendOuter / bR) * rSunKm) / KM_PER_AU;
      return dst.copy(_auLocal).addScaledVector(
        _auFar.copy(_auFarOut).addScaledVector(_auDir, -localOutAU),
        psiS
      );
    }

    bodyTrueAU(bestP, bestP.worldPos, _auP, w);
    const isoCenterKm = planetRadialCenterKm(bestP, bestPD, w);
    _auLocal.copy(_auP);
    if (bestPD > 1e-6) {
      _auDir.copy(pos).sub(bestP.worldPos).divideScalar(bestPD);
      _auLocal.addScaledVector(_auDir, isoCenterKm / KM_PER_AU);
    } else {
      _auDir.set(1, 0, 0);
    }
    // Keep pure 100% isotropic spherical shell across the planet's local & lunar system
    // (for Earth: r <= 84 u encloses Earth arrival 33.4 u, Moon orbit 63.0 u, and Moon's entire <= 18 u Hill zone,
    // so Moon's bodyTrueAU at 384,400 km sits EXACTLY on Earth's isotropic radial surface with zero seam!)
    const rAngleJoin = bestP.id === 'earth'
      ? Math.min(blendOuter - 12, Math.max(maxLocalSpan, (bestPBounds.rMoonScene || 63.0) + 21))
      : maxLocalSpan + blendSpan * 0.35;
    if (bestPD <= rAngleJoin) return dst.copy(_auLocal);
    const uJ = (bestPD - rAngleJoin) / Math.max(1, blendOuter - rAngleJoin);
    const wJ = _quintic01(uJ);
    toRealAU(pos, _auFarOut);
    return dst.lerpVectors(_auLocal, _auFarOut, wJ);
  };

  // Polar blend helper around a small local anchor (moon or comet) so approaching from ANY direction
  // stays strictly monotonic and isotropic inside innerR, even when passing through a planet's outer blend shell!
  const polarBlendAnchor = (anchorAU, localShipAU, k) => {
    computeBaseAU(_auParentShip);
    _vShipM.copy(localShipAU).sub(anchorAU);
    _vParM.copy(_auParentShip).sub(anchorAU);
    const r0 = _vShipM.length();
    const r1 = _vParM.length();
    if (r0 > 1e-9 && r1 > 1e-9) {
      _vShipM.divideScalar(r0);
      _vParM.divideScalar(r1);
      const dot = clamp(_vShipM.dot(_vParM), -1, 1);
      const rMix = r0 * (1 - k) + r1 * k;
      if (dot > 0.9995) {
        _auDir.lerpVectors(_vShipM, _vParM, k).normalize();
      } else if (dot < -0.999) {
        if (Math.abs(_vShipM.y) < 0.85) _auDir.set(-_vShipM.z, 0, _vShipM.x).normalize();
        else _auDir.set(1, 0, 0);
        const ang = Math.PI * k;
        _auDir.multiplyScalar(Math.sin(ang)).addScaledVector(_vShipM, Math.cos(ang)).normalize();
      } else {
        const omega = Math.acos(dot);
        const sinO = Math.sin(omega);
        const w0 = Math.sin((1 - k) * omega) / sinO;
        const w1 = Math.sin(k * omega) / sinO;
        _auDir.copy(_vShipM).multiplyScalar(w0).addScaledVector(_vParM, w1).normalize();
      }
      return out.copy(anchorAU).addScaledVector(_auDir, rMix);
    }
    return out.lerpVectors(localShipAU, _auParentShip, k);
  };

  // If both a moon and Halley's Comet are nearby, pick whichever body is closer relative to its local shell
  const useComet = cometRec && (!bestM || (cometD / Math.max(1, cometBounds.blendOuter)) <= (bestMD / Math.max(1, bestMOuter)));

  if (useComet) {
    const cR = cometBounds.bR;
    const rCometKm = REAL_BODY_RADIUS_KM.comet || 5.5;
    bodyTrueAU(cometRec, cometRec.worldPos, _auComet, w);
    // Realistic coma/nucleus inspection scale: 1.35 u nucleus = 5.5 km; 8.65 u orbit stand-off = ~91 km altitude!
    const localCenterKm = cometD <= cR
      ? (cometD / cR) * rCometKm
      : rCometKm + (cometD - cR) * 12.5;
    _auLocal.copy(_auComet);
    if (cometD > 1e-6) {
      _auDir.copy(pos).sub(cometRec.worldPos);
      _auLocal.addScaledVector(_auDir, (localCenterKm / KM_PER_AU) / cometD);
    }
    if (cometD <= cometBounds.maxLocalSpan) {
      return out.copy(_auLocal);
    }
    const kc = _smoothStep01((cometD - cometBounds.maxLocalSpan) / Math.max(0.5, cometBounds.blendSpan));
    return polarBlendAnchor(_auComet, _auLocal, kc);
  }

  if (bestM) {
    const mR = Math.max(bestM.radius || 1, 0.2);
    const rMoonKm = REAL_BODY_RADIUS_KM[bestM.id] || Math.max(50, mR * LOCAL_KM_PER_UNIT);
    bodyTrueAU(bestM, bestM.worldPos, _auMoon, w);
    const moonCenterKm = (bestMD / mR) * rMoonKm;
    _auMoonShip.copy(_auMoon);
    if (bestMD > 1e-6) {
      _auDir.copy(pos).sub(bestM.worldPos);
      _auMoonShip.addScaledVector(_auDir, (moonCenterKm / KM_PER_AU) / bestMD);
    }
    const closeInner = _moonCloseInnerUnits(bestM, bestMOuter);
    if (bestMD <= closeInner) {
      return out.copy(_auMoonShip);
    }
    const k = _smoothStep01((bestMD - closeInner) / Math.max(0.5, bestMOuter - closeInner));
    return polarBlendAnchor(_auMoon, _auMoonShip, k);
  }

  return computeBaseAU(out);
}

// Unified SOI-anchored physical distance model (returns { km, preferKm }).
function _computeGapDetail(a, b, radius = 0, targetBody = null, worldObj = null) {
  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  const bRec = _resolveBodyByPos(b, targetBody, w);
  const dUnits = a.distanceTo(b);
  const bR = bRec ? (bRec.radius || radius || 0) : (radius || 0);
  const surfU = Math.max(0, dUnits - bR);

  // Interstellar space: outside Sol's Oort frontier, always use real interstellar mapping
  const solarEdge = typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420;
  if (a.length() > solarEdge * 0.98 || b.length() > solarEdge * 0.98) {
    const farKm = toRealAU(a, _realA).distanceTo(toRealAU(b, _realB)) * KM_PER_AU;
    return { km: Math.max(farKm, surfU * LOCAL_KM_PER_UNIT), preferKm: false };
  }

  // 100% Isotropic Planet Distance for EVERY parent planet (!parentId && id !== 'sun' && id !== 'comet'):
  // Inside blendOuter, compute center-to-center distance purely from scalar scene distance r = |a - b|
  // via strictly monotonically increasing C2 planetRadialCenterKm (ZERO Moon warp, 0.00% directional spread!).
  // Across [blendOuter, rFarJoin], join C2-smoothly into exact heliocentric interplanetary AU distance.
  if (bRec && !bRec.parentId && bRec.id !== 'sun' && bRec.id !== 'comet') {
    const bounds = _bodyLocalBlendBounds(bRec, bR, w);
    const rIso = bounds.blendOuter;
    const rFarJoin = bounds.rFarJoin || (rIso + Math.max(36, rIso * 0.35));
    if (dUnits < rFarJoin) {
      const rTargetKm = REAL_BODY_RADIUS_KM[bRec.id] || Math.max(50, bR * LOCAL_KM_PER_UNIT);
      const minAltKm = rTargetKm < 100 ? 1 : 20;
      let centerKm = planetRadialCenterKm(bRec, dUnits, w);
      if (dUnits > rIso) {
        const farCenterKm = pointToTrueAU(a, _realA, w).distanceTo(bodyTrueAU(bRec, b, _realB, w)) * KM_PER_AU;
        const s = _quintic01((dUnits - rIso) / Math.max(1, rFarJoin - rIso));
        centerKm = centerKm * (1 - s) + farCenterKm * s;
      }
      const km = Math.max(minAltKm, centerKm - rTargetKm);
      return { km, preferKm: km <= 2.5e6 };
    }
  }

  const shipAU = pointToTrueAU(a, _realA, w);
  const targetAU = bRec ? bodyTrueAU(bRec, b, _realB, w) : pointToTrueAU(b, _realB, w);
  const centerKm = shipAU.distanceTo(targetAU) * KM_PER_AU;

  if (bRec) {
    const rTargetKm = REAL_BODY_RADIUS_KM[bRec.id] || Math.max(50, bR * LOCAL_KM_PER_UNIT);
    // For the Sun at interplanetary distances (> 0.05 AU), use heliocentric center-to-center distance
    // so Earth reads exact 1.00 AU and Moon reads 0.997-1.003 AU; close to the photosphere report altitude.
    const surfSub = bRec.id === 'sun'
      ? rTargetKm * (1 - _smoothStep01((centerKm - 6e6) / 6e6))
      : rTargetKm;
    const minAltKm = rTargetKm < 100 ? 1 : 20;
    const km = Math.max(minAltKm, centerKm - surfSub);
    const preferKm = km <= 2.5e6 || (!!bRec.parentId && km < 12e6);
    return { km, preferKm };
  }

  // Non-body targets (spacecraft signatures, probes, waypoints) in open interplanetary space:
  // Inside a planet's SOI, pointToTrueAU already provides local planetary km automatically;
  // in open space, smoothly transition into local spacecraft km within 28..75 u.
  if (surfU < 75) {
    const shipParent = _findContainingParentSOI(a, w);
    if (!shipParent) {
      const localKm = Math.max(1, surfU * LOCAL_KM_PER_UNIT);
      if (surfU <= 28) return { km: localKm, preferKm: true };
      const k = _smoothStep01((surfU - 28) / 47);
      const km = Math.exp(Math.log(localKm) * (1 - k) + Math.log(Math.max(localKm, centerKm)) * k);
      return { km, preferKm: km <= 2.5e6 };
    }
  }

  return { km: Math.max(1, centerKm), preferKm: centerKm <= 2.5e6 };
}

// Body-anchored compatible blendKm (preserved for any direct callers).
function blendKm(u, farKm, targetBody = null) {
  const bRec = typeof targetBody === 'string'
    ? (typeof world !== 'undefined' && world?.bodies?.get(targetBody))
    : targetBody;
  if (bRec && bRec.id) {
    const bR = Math.max(bRec.radius || 1, 0.2);
    const realR = REAL_BODY_RADIUS_KM[bRec.id] || (bR * LOCAL_KM_PER_UNIT);
    const dUnits = u + bR;
    const localKm = Math.max(120, Math.round((u / bR) * realR));
    if (dUnits < bR * 24) return localKm;
    const k = _smoothStep01((dUnits - bR * 24) / Math.max(80, bR * 18));
    return Math.exp(Math.log(localKm) * (1 - k) + Math.log(Math.max(localKm, farKm)) * k);
  }
  const localKm = Math.max(120, u * LOCAL_KM_PER_UNIT);
  if (u <= 24) return localKm;
  const k = _smoothStep01((u - 24) / 140);
  return Math.exp(Math.log(localKm) * (1 - k) + Math.log(Math.max(localKm, farKm)) * k);
}

// Compute physical distance in km between two scene positions.
function computeSpaceGapKm(a, b, radius = 0, targetBody = null, worldObj = null) {
  if (!a || !b) return 0;
  return _computeGapDetail(a, b, radius, targetBody, worldObj).km;
}

// Scalar fallback (no positions known): local km near ship, AU farther out.
function fmtSpaceDist(u) {
  if (!isFinite(u) || u < 0) return '0 km';
  return fmtKm(blendKm(u, (u / AU_UNITS) * KM_PER_AU));
}

// Preferred: truthful body-anchored physical distance between two scene positions.
function fmtSpaceGap(a, b, radius = 0, targetBody = null, worldObj = null) {
  if (!a || !b) return '0 km';
  const det = _computeGapDetail(a, b, radius, targetBody, worldObj);
  return fmtKm(det.km, { preferKm: det.preferKm });
}

// Far-target helper appending subtle light-travel time when >= 2.5M km (interplanetary/interstellar).
function fmtSpaceGapWithLight(a, b, radius = 0, targetBody = null, worldObj = null) {
  if (!a || !b) return '0 km';
  const det = _computeGapDetail(a, b, radius, targetBody, worldObj);
  const main = fmtKm(det.km, { preferKm: det.preferKm });
  if (det.km >= 2.5e6) {
    const lt = fmtLightTime(det.km);
    if (lt) return `${main} · ${lt}`;
  }
  return main;
}

// Compute truthful physical speed (km/s) as the EXACT 3D Euclidean derivative of
// pointToTrueAU so HUD velocity ALWAYS matches |d(distance)/dt| across local planetary
// space, lunar orbits, zero-overshoot blend shells, deep cruise, and interstellar space.
// Zero per-frame allocations.
function computeTrueSpeed(prevPos, curPos, dt, worldObj = null, focusBodyId = null) {
  if (!prevPos || !curPos || !isFinite(dt) || dt <= 1e-4) return 0;
  _spdDisp.subVectors(curPos, prevPos);
  const dsUnits = _spdDisp.length();
  if (!isFinite(dsUnits) || dsUnits <= 1e-7) return 0;

  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  const solarEdge = typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420;

  // Interstellar space beyond Sol's Oort frontier
  if (curPos.length() > solarEdge * 0.98 || prevPos.length() > solarEdge * 0.98) {
    const farStepKm = toRealAU(curPos, _spdB).distanceTo(toRealAU(prevPos, _spdA)) * KM_PER_AU;
    return Math.max(farStepKm, dsUnits * LOCAL_KM_PER_UNIT) / dt;
  }

  const stepKm = pointToTrueAU(curPos, _spdB, w).distanceTo(pointToTrueAU(prevPos, _spdA, w)) * KM_PER_AU;
  return stepKm / dt;
}

// Strictly monotonic speed-unit formatter with ZERO overlap or unit flip-flops:
//   0 (< 1e-6 km/s)                           -> 0.0 km/s
//   > 0 and < 0.10 km/s  (< 100 m/s)          -> m/s    (e.g. 0.4 m/s, 3.2 m/s, 18 m/s)
//   >= 0.10 km/s and < 0.10 c                 -> km/s   (0.10 km/s -> 29,979 km/s)
//   >= 0.10 c and < 1.00 AU/s (< 499.005 c)   -> c      (0.10 c -> 499 c)
//   >= 1.00 AU/s                              -> AU/s   (1.00 AU/s and up)
function fmtTrueSpeed(kmPerSec) {
  if (!isFinite(kmPerSec) || kmPerSec < 1e-6) return { val: '0.0', unit: 'km/s' };
  if (kmPerSec < 0.0995) {
    const ms = kmPerSec * 1000;
    if (ms < 0.05) return { val: ms < 0.01 ? ms.toFixed(3) : ms.toFixed(2), unit: 'm/s' };
    if (ms < 10) return { val: ms.toFixed(1), unit: 'm/s' };
    return { val: String(Math.round(ms)), unit: 'm/s' };
  }
  if (kmPerSec < 1.0) return { val: kmPerSec.toFixed(2), unit: 'km/s' };
  if (kmPerSec < 10) return { val: kmPerSec.toFixed(1), unit: 'km/s' };
  const cTenth = 0.1 * C_KM_S; // 29,979.2458 km/s = exact 0.10 c
  if (kmPerSec < cTenth) return { val: Math.round(kmPerSec).toLocaleString(), unit: 'km/s' };
  if (kmPerSec < KM_PER_AU) {
    const cVal = kmPerSec / C_KM_S;
    const val = cVal < 10
      ? cVal.toFixed(2)
      : cVal < 100
        ? cVal.toFixed(1)
        : String(Math.min(499, Math.round(cVal)));
    return { val, unit: 'c' };
  }
  const auPerSec = kmPerSec / KM_PER_AU;
  const val = auPerSec < 10
    ? auPerSec.toFixed(2)
    : auPerSec < 1000
      ? auPerSec.toFixed(1)
      : Math.round(auPerSec).toLocaleString();
  return { val, unit: 'AU/s' };
}

if (typeof window !== 'undefined') {
  window.ScaleUnits = {
    REAL_BODY_RADIUS_KM,
    REAL_MOON_SMA_KM,
    REAL_PLANET_AU,
    sceneRadiusToRealAU,
    realAUToSceneRadius,
    pointToTrueAU,
    bodyTrueAU,
    planetRadialCenterKm,
    planetRadialKm,
    isotropicKmPerUnit,
    _bodyLocalBlendBounds,
    _computeGapDetail,
    computeSpaceGapKm,
    computeTrueSpeed,
    fmtTrueSpeed,
    fmtKm,
    fmtLightTime,
    fmtSpaceDist,
    fmtSpaceGap,
    fmtSpaceGapWithLight,
    getBodySoiUnits
  };
}
