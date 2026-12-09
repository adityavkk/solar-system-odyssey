// ============================================================================
// 10a-eve-units.js — Overview / HUD distance readouts.
//   The scene compresses the heliosphere (Neptune sits ~2x Earth's orbit), so
//   far distances are remapped radially onto REAL heliocentric AU before
//   measuring: Earth -> Saturn reads ~8-10 AU, Voyager 1 ~165 AU. Near a
//   body the readout blends smoothly (log-space) into a local km scale, so
//   every label is continuous and monotonic instead of jumping 1000x.
// ============================================================================

const AU_UNITS = 74 * ORBIT_SCALE; // Earth's orbit radius in scene units (814 u at ORBIT_SCALE = 11)
const KM_PER_AU = 149.6e6;
const LOCAL_KM_PER_UNIT = 528; // 6371 km / 12.07 u (Earth radius)

// [scene orbitR (pre ORBIT_SCALE), real semi-major axis AU]
// Strictly monotonic in both scene radius and heliocentric AU.
const REAL_AU_TABLE = [
  [0, 0], [34, 0.39], [52, 0.72], [74, 1.0], [98, 1.52],
  [114, 2.36], [122, 2.77], [130, 2.78], [138, 3.14],
  [172, 5.2], [236, 9.58], [274, 13.7], [286, 15.8], [310, 19.2], [348, 30.1],
  [380, 39.5], [396, 39.6], [414, 43.1], [430, 43.7], [446, 45.8],
  [476, 67.8], [494, 68.5], [516, 84.0],
  [538, 100.0], [558, 120.0], [572, 136.0], [590, 141.0], [608, 167.0], [636, 280.0]
].map(([r, au]) => [r * ORBIT_SCALE, au]);

function sceneRadiusToRealAU(r) {
  const T = REAL_AU_TABLE;
  if (r <= 0) return 0;
  for (let i = 1; i < T.length; i++) {
    if (r <= T[i][0]) {
      const [r0, a0] = T[i - 1], [r1, a1] = T[i];
      return a0 + (a1 - a0) * (r - r0) / (r1 - r0);
    }
  }
  const [r0, a0] = T[T.length - 2], [r1, a1] = T[T.length - 1];
  return a1 + (a1 - a0) * (r - r1) / (r1 - r0);
}

const _realA = new THREE.Vector3();
const _realB = new THREE.Vector3();
function toRealAU(v, out) {
  const r = v.length();
  return r < 1e-6 ? out.set(0, 0, 0) : out.copy(v).multiplyScalar(sceneRadiusToRealAU(r) / r);
}

function fmtKm(km) {
  if (km < 1e6) return `${Math.max(120, Math.round(km)).toLocaleString()} km`;
  if (km < 0.1 * KM_PER_AU) return `${(km / 1e6).toFixed(1)}M km`;
  const au = km / KM_PER_AU;
  return `${au < 100 ? au.toFixed(2) : au.toFixed(1)} AU`;
}

// Log-space blend: 0 below 12 units (pure local km), 1 above 120 (pure real AU).
function blendKm(u, farKm) {
  const localKm = Math.max(1, u * LOCAL_KM_PER_UNIT);
  const s = clamp((u - 12) / 108, 0, 1);
  const k = s * s * (3 - 2 * s);
  return Math.exp(Math.log(localKm) * (1 - k) + Math.log(Math.max(localKm, farKm)) * k);
}

// Scalar fallback (no positions known): uses Earth-orbit scale for the far term.
function fmtSpaceDist(u) {
  if (!isFinite(u) || u < 0) return '0 km';
  return fmtKm(blendKm(u, (u / AU_UNITS) * KM_PER_AU));
}

// Preferred: gap between two scene positions, minus an optional body radius.
function fmtSpaceGap(a, b, radius = 0) {
  const u = Math.max(0, a.distanceTo(b) - radius);
  const farKm = toRealAU(a, _realA).distanceTo(toRealAU(b, _realB)) * KM_PER_AU;
  return fmtKm(blendKm(u, farKm));
}
