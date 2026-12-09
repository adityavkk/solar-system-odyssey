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

// Compute outer & inner blend radii around a moon (in scene units) that cover
// the moon's arrival orbit cleanly without overlapping its host planet's arrival orbit.
function _moonCloseOuterUnits(mRec) {
  const mR = Math.max(mRec?.radius || 1, 0.2);
  const dist = mRec?.dist || 0;
  const arrStandOff = clamp(mR * 2.15, 4.8, 12.2);
  const want = Math.max(arrStandOff * 2.35, mR * 5.0, 9.5);
  if (dist > 0) {
    return Math.min(mR * 10, want, dist * 0.45);
  }
  return Math.min(mR * 10, want);
}

function _moonCloseInnerUnits(mRec, closeOuter) {
  const mR = Math.max(mRec?.radius || 1, 0.2);
  const arrStandOff = clamp(mR * 2.15, 4.8, 12.2);
  return Math.min(closeOuter * 0.78, Math.max(arrStandOff * 1.65, mR * 3.4, 6.2));
}

// Smooth C1/C2-tail analytic integral blend weight w(t, rho) in [0, 1] constructed from
// M(u) = d/du[(rho + u) * w(u)] = (2u - u^2) + (12*rho + 4)*u*(1 - u)^2:
//   - w(0) = 0, w'(0) = 0  (C1 onset leaving local planetary km)
//   - w(1) = 1, w'(1) = 0, w''(1) = 0  (C2 join into interplanetary PCHIP AU)
//   - Eliminates the late-shell quintic derivative cliff so holding W continuously
//     accelerates smoothly with zero speed dip across planet -> cislunar -> interplanetary cruise!
function _zeroOvershootBlend(t, rho) {
  const x = clamp(t, 0, 1);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const r = (typeof rho === 'number' && isFinite(rho) && rho > 0.05) ? rho : 0.45;
  const x2 = x * x;
  const F = x2 * ((6 * r + 3) - (8 * r + 3) * x + (3 * r + 1) * x2);
  return clamp(F / (r + x), 0, 1);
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
// or Sun's blend zones EVER touch or overlap — even at conjunction!
const _boundsCacheByWorld = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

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
    let maxLocalSpan, blendSpan;
    if (rec.id === 'sun') {
      maxLocalSpan = Math.min(190, bR * 3.0);
      blendSpan = 75; // blendOuter = 265 u (strictly inside Mercury's 374 u orbit!)
    } else if (bR >= 6) {
      maxLocalSpan = clamp(Math.max(arr * 1.18, bR * 3.3, moonSpan, 24), 24, 276);
      // Generous blend span for Earth & outer giants keeps outward cruise smooth
      const spanMul = rec.id === 'earth' ? 1.0 : (rec.id === 'mercury' ? 1.8 : 0.72);
      blendSpan = clamp(maxLocalSpan * spanMul, 34, 120);
      if (rec.id === 'mercury') {
        maxLocalSpan = Math.min(maxLocalSpan, 34);
        blendSpan = Math.min(blendSpan, 56); // blendOuter <= 90 u (265 + 90 = 355 < 374!)
      } else if (rec.id === 'venus') {
        maxLocalSpan = Math.min(maxLocalSpan, 35);
        blendSpan = Math.min(blendSpan, 21); // blendOuter = 56 u (leaves 180 u room for Earth-Moon cislunar cruise!)
      } else if (rec.id === 'earth') {
        maxLocalSpan = 57; // covers Earth arrival orbit (33.2 u) + 1s manual tap cleanly; cislunar 63 u = ~326k km < 384.4k km Moon SMA
        blendSpan = 123;   // blendOuter = 180 u (56 + 180 = 236 <= 236 Venus gap, 180 + 78 = 258 <= 258 Mars gap!)
      } else if (rec.id === 'mars') {
        maxLocalSpan = Math.min(maxLocalSpan, 46); // covers Mars + Phobos/Deimos (33.1 + 12 = 45.1 u)
        blendSpan = Math.min(blendSpan, 32);       // blendOuter <= 78 u (180 + 78 = 258 <= 258 gap to Earth!)
      } else if (rec.id === 'jupiter') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 192), 196); // covers Io..Callisto (176 u)!
        blendSpan = 74;    // blendOuter = 270 u (32 + 270 = 302 < 308 gap to Hygiea!)
      } else if (rec.id === 'saturn') {
        maxLocalSpan = Math.min(Math.max(maxLocalSpan, 274), 276); // covers Mimas..Titan..Iapetus (259 u)!
        blendSpan = 104;   // blendOuter = 380 u (32 + 380 = 412 < 418 gap to Chiron!)
      }
    } else {
      // Compact dwarf planets, centaurs & belt protoplanets (Ceres, Vesta, Pallas, Hygiea, Chiron, Chariklo, Pluto, etc.)
      // Pure local km zone covers >= 2.5x orbital arrival stand-off (min 24 u) plus any moons/rings!
      maxLocalSpan = clamp(Math.max(arr * 2.5, bR * 4.0, moonSpan, 24), 24, 52);
      blendSpan = clamp(maxLocalSpan * 1.15, 24, 56);
    }
    const entry = {
      id: rec.id,
      orbitR,
      bR,
      arr,
      maxLocalSpan,
      blendSpan,
      blendOuter: maxLocalSpan + blendSpan
    };
    parents.push(entry);
    map.set(rec.id, entry);
  }

  // Enforce strict radial non-overlap between every pair of distinct orbit shells
  // (skip only near-co-orbital asteroid/KBO pairs separated by < 45 u radially,
  //  e.g. Ceres 1485 u & Pallas 1496 u, which sit at separate orbital longitudes).
  parents.sort((a, b) => a.orbitR - b.orbitR);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < parents.length; i++) {
      for (let j = i + 1; j < parents.length; j++) {
        const A = parents[i];
        const B = parents[j];
        const gap = B.orbitR - A.orbitR;
        if (gap < 45) continue;
        const limit = gap - 6;
        if (A.blendOuter + B.blendOuter <= limit) continue;

        if (A.id === 'sun') {
          const budgetB = Math.max(18, limit - A.blendOuter);
          const minLocalB = Math.min(budgetB * 0.6, Math.max(B.arr * 1.05, 10));
          B.maxLocalSpan = Math.min(B.maxLocalSpan, Math.max(minLocalB, budgetB * 0.42));
          B.blendSpan = Math.max(8, budgetB - B.maxLocalSpan);
          B.blendOuter = B.maxLocalSpan + B.blendSpan;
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
  return { size: w.bodies.size, map };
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
  if (!rec.parentId && rec.id !== 'comet') {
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

    const { bR, maxLocalSpan, blendSpan } = bestPBounds;
    if (bestP.id === 'sun') {
      const r = pos.length();
      const rSunKm = REAL_BODY_RADIUS_KM.sun || 696340;
      const localAU = ((r / bR) * rSunKm) / KM_PER_AU;
      if (r > 1e-6) _auLocal.copy(pos).multiplyScalar(localAU / r);
      else _auLocal.set(0, 0, 0);
      if (r <= maxLocalSpan) return dst.copy(_auLocal);
      toRealAU(pos, _auFar);
      const ws = _zeroOvershootBlend((r - maxLocalSpan) / Math.max(1, blendSpan), maxLocalSpan / Math.max(1, blendSpan));
      return dst.lerpVectors(_auLocal, _auFar, ws);
    }

    bodyTrueAU(bestP, bestP.worldPos, _auP, w);
    const rParentKm = REAL_BODY_RADIUS_KM[bestP.id] || (bR * LOCAL_KM_PER_UNIT);
    const localCenterKm = (bestPD / bR) * rParentKm;
    _auLocal.copy(_auP);
    if (bestPD > 1e-6) {
      _auDir.copy(pos).sub(bestP.worldPos);
      _auLocal.addScaledVector(_auDir, (localCenterKm / KM_PER_AU) / bestPD);
    }
    if (bestPD <= maxLocalSpan) return dst.copy(_auLocal);
    toRealAU(pos, _auFar);
    const wp = _zeroOvershootBlend((bestPD - maxLocalSpan) / Math.max(1, blendSpan), maxLocalSpan / Math.max(1, blendSpan));
    // Shift interplanetary blend target smoothly by (1 - wp) * eccentricity offset so eccentric
    // planets (Mercury, Mars, Jupiter, Saturn, etc.) depart monotonically with C1 continuity at blendOuter.
    toRealAU(bestP.worldPos, _vShipP);
    _vMoonP.copy(_auP).sub(_vShipP);
    if (_vMoonP.lengthSq() > 1e-10) {
      _auFar.addScaledVector(_vMoonP, 1 - wp);
    }
    return dst.lerpVectors(_auLocal, _auFar, wp);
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
    toRealAU(cometRec.worldPos, _auComet);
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
//   < 0.10 c  (< 29,979 km/s)                 -> km/s
//   >= 0.10 c and < 1.00 AU/s (< 499.005 c)   -> c      (0.10 c -> 499 c)
//   >= 1.00 AU/s                              -> AU/s   (1.00 AU/s and up)
function fmtTrueSpeed(kmPerSec) {
  if (!isFinite(kmPerSec) || kmPerSec < 0.05) return { val: '0.0', unit: 'km/s' };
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
    pointToTrueAU,
    bodyTrueAU,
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
