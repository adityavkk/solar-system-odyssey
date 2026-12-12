// ============================================================================
// 06f-surface-vista.js — v3 hero vistas. Per-world sun placement (low, off to
// the side of the hero landmark for rim light and long shadows), a sky shader
// with sun disc, Mie glow and horizon haze, distant mountain silhouettes, and
// a bespoke sky spectacle per world: Phobos crossing over Olympus Mons,
// Saturn's rings across Titan's amber sky, Jupiter filling Europa's horizon,
// aurora curtains over Earth, solar prominences above the Sun deck.
// Mixed into PlanetSurfaceWorld; everything lives in worldGroup.
// ============================================================================

// az: degrees right of straight ahead (the hero landmark is ahead, at -z);
// el: degrees above the horizon.
const AIRLESS_SURFACE_WORLDS = new Set([
  'europa', 'moon', 'io', 'ganymede', 'callisto', 'mimas', 'enceladus',
  'tethys', 'dione', 'rhea', 'iapetus', 'miranda', 'ariel', 'umbriel',
  'titania', 'oberon', 'phobos', 'deimos', 'mercury', 'ceres', 'vesta',
  'pallas', 'hygiea'
]);
const VACUUM_SUN_WORLDS = new Set([...AIRLESS_SURFACE_WORLDS, 'charon']);
function _isAirlessSunWorld(bodyId, spec) {
  if (VACUUM_SUN_WORLDS.has(bodyId)) return true;
  return !!(spec && typeof spec.atmo === 'number' && spec.atmo < 0.08);
}

// Living Planetary Skies classification (atmospheric meteors/bolides vs vacuum impact flashes & ballistic plumes)
const ATMO_METEOR_WORLDS = new Set(['earth', 'mars', 'venus', 'titan', 'jupiter', 'saturn', 'uranus', 'neptune']);
const THICK_ATMO_WORLDS = new Set(['earth', 'venus', 'titan', 'jupiter', 'saturn', 'uranus', 'neptune']);
const BALLISTIC_PLUME_WORLDS = new Set(['io', 'enceladus', 'triton']);

// Shared geometries for the 4-slot reusable sky-event pool (never disposed by disposeChildren)
const GEO_SKY_STREAK = (() => {
  const g = new THREE.CylinderGeometry(0.085, 0.008, 1.0, 6, 1, false);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -0.5); // thick blazing nose at z=0, razor tail at z=-1
  return markShared(g);
})();
const GEO_SKY_PLUME_ARC = markShared(new THREE.TorusGeometry(1.0, 0.032, 6, 32, Math.PI));
const _SKY_Z_AXIS = new THREE.Vector3(0, 0, 1);
const _SKY_EV_A = new THREE.Vector3();
const _SKY_EV_B = new THREE.Vector3();
function _skySmooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-5), 0, 1);
  return t * t * (3 - 2 * t);
}

const SURFACE_VISTA = {
  mars: { az: 26, el: 28, sunCol: 0xfff5e4, glowCol: 0xffcfa3, glow: 0.75, size: 0.022, flare: 0.7,
    skyTop: 0x8c553b, skyMid: 0xc97b55, skyHoriz: 0xe6a57a, fogColor: 0xd99268, fogNear: 78, fogFar: 340, haze: 5 },
  venus: { az: -20, el: 34, sunCol: 0xffebc0, glowCol: 0xffd27a, glow: 1.1, size: 0.06, flare: 0.0, clouds: 1,
    skyTop: 0x855014, skyMid: 0xd98f2b, skyHoriz: 0xfad478, fogColor: 0xe3a642, fogNear: 55, fogFar: 260, haze: 3 },
  ceres: { az: 35, el: 26, sunCol: 0xffffff, glowCol: 0xfff4e0, glow: 0.14, size: 0.012, flare: 0.85,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 390, haze: 18 },
  moon: { az: -32, el: 26, sunCol: 0xfaf8f2, glowCol: 0xfff8e8, glow: 0.14, size: 0.016, flare: 0.85,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 130, fogFar: 410, haze: 18 },
  mercury: { az: 30, el: 28, sunCol: 0xffffff, glowCol: 0xffefc2, glow: 0.42, size: 0.05, flare: 1.05,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 130, fogFar: 410, haze: 18 },
  earth: { az: 36, el: 38, sunCol: 0xfff9eb, glowCol: 0xcceeff, glow: 0.65, size: 0.022, flare: 0.6,
    skyTop: 0x2b7de9, skyMid: 0x5ea9f5, skyHoriz: 0xa9dcff, fogColor: 0x8ec9f5, fogNear: 110, fogFar: 380, haze: 4 },
  pluto: { az: 30, el: 24, sunCol: 0xfffaf0, glowCol: 0xb5d6ff, glow: 0.35, size: 0.008, flare: 0.65, fogNear: 100, fogFar: 360, haze: 6 },
  haumea: { az: -28, el: 25, sunCol: 0xffffff, glowCol: 0xe0f2ff, glow: 0.25, size: 0.007, flare: 0.6, fogNear: 120, fogFar: 390 },
  makemake: { az: 26, el: 25, sunCol: 0xfff6eb, glowCol: 0xffd4b0, glow: 0.25, size: 0.007, flare: 0.6, fogNear: 110, fogFar: 380 },
  eris: { az: 30, el: 24, sunCol: 0xffffff, glowCol: 0xe6f4ff, glow: 0.2, size: 0.006, flare: 0.5, fogNear: 120, fogFar: 390 },
  europa: { az: -125, el: 26, sunCol: 0xffffff, glowCol: 0xe0f2ff, glow: 0.14, size: 0.01, flare: 0.72,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 390, haze: 18 },
  titan: { az: 25, el: 30, sunCol: 0xffd088, glowCol: 0xe68832, glow: 0.72, size: 0.032, flare: 0.0,
    skyTop: 0x3b1e08, skyMid: 0x7c4314, skyHoriz: 0xb86e28, fogColor: 0x8f521e, fogNear: 26, fogFar: 135, haze: 2.4 },
  jupiter: { az: 30, el: 26, sunCol: 0xfff4e0, glowCol: 0xffc478, glow: 0.8, size: 0.009, flare: 0.5,
    skyTop: 0x5c2b14, skyMid: 0xc46b39, skyHoriz: 0xf7cfa0, fogColor: 0xc97a49, fogNear: 80, fogFar: 320 },
  saturn: { az: -30, el: 25, sunCol: 0xfff7e6, glowCol: 0xffe8c0, glow: 0.5, size: 0.008, flare: 0.6, fogNear: 85, fogFar: 330 },
  uranus: { az: 32, el: 28, sunCol: 0xf5fdff, glowCol: 0xc4f6ff, glow: 0.4, size: 0.006, flare: 0.5, fogNear: 85, fogFar: 330 },
  neptune: { az: -30, el: 26, sunCol: 0xf7faff, glowCol: 0xb4cbff, glow: 0.4, size: 0.005, flare: 0.5, fogNear: 80, fogFar: 320 },
  sun: { az: 0, el: 70, sunCol: 0xfff0c4, glowCol: 0xffae45, glow: 1.2, size: 0.0, flare: 0.0, fogNear: 80, fogFar: 320 },
  comet: { az: 34, el: 25, sunCol: 0xffffff, glowCol: 0xd4f4ff, glow: 0.4, size: 0.02, flare: 0.9, fogNear: 120, fogFar: 390 },
  io: { az: -44, el: 30, sunCol: 0xfff6e2, glowCol: 0xffc878, glow: 0.14, size: 0.011, flare: 0.72,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 390, haze: 18 },
  enceladus: { az: -42, el: 28, sunCol: 0xf7fbff, glowCol: 0xcceeff, glow: 0.14, size: 0.008, flare: 0.68,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 400, haze: 18 },
  triton: { az: 38, el: 24, sunCol: 0xfff8f4, glowCol: 0xa8d4ff, glow: 0.34, size: 0.007, flare: 0.55,
    skyTop: 0x050b24, skyMid: 0x162a5a, skyHoriz: 0x6285bc, fogColor: 0x334770, fogNear: 96, fogFar: 355, haze: 6.2 },
  ganymede: { az: -46, el: 28, sunCol: 0xfffcf2, glowCol: 0xd8e8ff, glow: 0.14, size: 0.010, flare: 0.70,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 395, haze: 18 },
  phobos: { az: -42, el: 30, sunCol: 0xfff8ec, glowCol: 0xffdfc0, glow: 0.14, size: 0.015, flare: 0.78,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  vesta: { az: 36, el: 29, sunCol: 0xfffbf0, glowCol: 0xfff0d4, glow: 0.14, size: 0.013, flare: 0.80,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  callisto: { az: -46, el: 28, sunCol: 0xfffaf0, glowCol: 0xd8e4f5, glow: 0.14, size: 0.009, flare: 0.70,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 400, haze: 18 },
  mimas: { az: -44, el: 29, sunCol: 0xf8fbff, glowCol: 0xd4ecff, glow: 0.14, size: 0.008, flare: 0.68,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  iapetus: { az: -44, el: 28, sunCol: 0xfff9ee, glowCol: 0xe6dec8, glow: 0.14, size: 0.008, flare: 0.66,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 400, haze: 18 },
  miranda: { az: -42, el: 28, sunCol: 0xf2fcff, glowCol: 0xb4f0ff, glow: 0.14, size: 0.006, flare: 0.58,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  charon: { az: -40, el: 26, sunCol: 0xfff8f2, glowCol: 0xdcc8c4, glow: 0.28, size: 0.006, flare: 0.55, fogNear: 120, fogFar: 395, haze: 7.5 },
  quaoar: { az: 34, el: 25, sunCol: 0xfff7f0, glowCol: 0xe8c8d4, glow: 0.26, size: 0.0055, flare: 0.55, fogNear: 120, fogFar: 395, haze: 7.5 },
  gonggong: { az: 30, el: 24, sunCol: 0xfff6f0, glowCol: 0xc8d8ff, glow: 0.24, size: 0.005, flare: 0.50, fogNear: 120, fogFar: 395, haze: 7 },
  sedna: { az: 28, el: 23, sunCol: 0xfff8f5, glowCol: 0xc2d4ff, glow: 0.24, size: 0.0045, flare: 0.45, fogNear: 120, fogFar: 395, haze: 6.5 },
  deimos: { az: -42, el: 30, sunCol: 0xfff8ee, glowCol: 0xffdfc4, glow: 0.14, size: 0.015, flare: 0.78,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  pallas: { az: 36, el: 28, sunCol: 0xfffcf2, glowCol: 0xeef2ff, glow: 0.14, size: 0.012, flare: 0.80,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  tethys: { az: -44, el: 29, sunCol: 0xf6fbff, glowCol: 0xd0ecff, glow: 0.14, size: 0.008, flare: 0.68,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  dione: { az: -44, el: 28, sunCol: 0xf7fbff, glowCol: 0xd4eaff, glow: 0.14, size: 0.008, flare: 0.68,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  rhea: { az: -45, el: 28, sunCol: 0xf9fbff, glowCol: 0xd8e6f5, glow: 0.14, size: 0.008, flare: 0.66,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  chariklo: { az: 34, el: 26, sunCol: 0xfffaf4, glowCol: 0xc8e4ff, glow: 0.26, size: 0.0065, flare: 0.62, fogNear: 120, fogFar: 400, haze: 8 },
  ariel: { az: -42, el: 28, sunCol: 0xf4fcff, glowCol: 0xbaefff, glow: 0.14, size: 0.006, flare: 0.58,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 125, fogFar: 405, haze: 18 },
  oberon: { az: -42, el: 27, sunCol: 0xfff8f4, glowCol: 0xdcccd8, glow: 0.14, size: 0.006, flare: 0.56,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, fogColor: 0x040712, fogNear: 120, fogFar: 400, haze: 18 }
};

const SKY_RING_TEX = {};
function skyRingTex(faint) {
  const k = faint ? 'f' : 'b';
  return SKY_RING_TEX[k] || (SKY_RING_TEX[k] = markShared(makeRingTexture(faint)));
}

function vistaSunDir(v) {
  const az = THREE.MathUtils.degToRad(v.az), el = THREE.MathUtils.degToRad(v.el);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

function vistaDirFromAngles(azDeg, elDeg, out = new THREE.Vector3()) {
  const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

const ALIEN_WEATHER_CFG = {
  mars:      { kind: 'mars_dust',   count: 180, color: 0xf0a46a, size: 0.44, opacity: 0.56, additive: false },
  titan:     { kind: 'titan_rain',  count: 200, color: 0xf7be54, size: 0.48, opacity: 0.68, additive: true },
  enceladus: { kind: 'ice_snow',    count: 180, color: 0xdff5ff, size: 0.44, opacity: 0.74, additive: true },
  europa:    { kind: 'ice_snow',    count: 180, color: 0xd8f0ff, size: 0.44, opacity: 0.72, additive: true },
  triton:    { kind: 'ice_snow',    count: 180, color: 0xecdcf8, size: 0.42, opacity: 0.70, additive: true },
  earth:     { kind: 'earth_motes', count: 140, color: 0xfff0a0, size: 0.40, opacity: 0.62, additive: true }
};
// Parent-planet lookup for moons so every moon inherits its true heliocentric distance (AU)
const _SURFACE_MOON_PARENT = {
  moon: 'earth',
  phobos: 'mars', deimos: 'mars',
  io: 'jupiter', europa: 'jupiter', ganymede: 'jupiter', callisto: 'jupiter',
  mimas: 'saturn', enceladus: 'saturn', tethys: 'saturn', dione: 'saturn',
  rhea: 'saturn', titan: 'saturn', iapetus: 'saturn',
  miranda: 'uranus', ariel: 'uranus', umbriel: 'uranus', titania: 'uranus', oberon: 'uranus',
  triton: 'neptune',
  charon: 'pluto'
};

// Fallback mean heliocentric distances (AU) when REAL_PLANET_AU / ODYSSEY_CLOCK are unavailable
const _SURFACE_FALLBACK_AU = {
  mercury: 0.387, venus: 0.723, earth: 1.0, mars: 1.524,
  vesta: 2.362, ceres: 2.767, pallas: 2.773, hygiea: 3.142,
  jupiter: 5.204, saturn: 9.582, chiron: 13.7, chariklo: 15.8,
  uranus: 19.2, neptune: 30.07, pluto: 39.48, orcus: 39.42,
  haumea: 43.13, quaoar: 43.69, makemake: 45.79, eris: 67.86,
  gonggong: 67.49, sedna: 84.0, comet: 1.0
};

// Authentic IAU WGCCRE J2000 north-pole orientation (raDeg, decDeg), prime meridian W0 (deg),
// spin rate Wdot (deg/day), and hero landing site latitude/longitude (deg) per world so every
// planetary surface displays its TRUE celestial sky from its actual pole & live clock time!
const _SURFACE_BODY_SKY_ORIENT = {
  mercury:   { ra: 281.01, dec:  61.45, w0: 329.55, wdot:   6.1385, lat:  22, lon:  -45 },
  venus:     { ra: 272.76, dec:  67.16, w0: 160.20, wdot:  -1.4814, lat:  18, lon:   12 },
  earth:     { ra:   0.00, dec:  90.00, w0: 190.15, wdot: 360.9856, lat:  35, lon: -105 },
  moon:      { ra: 269.99, dec:  66.54, w0:  38.32, wdot:  13.1764, lat:   0.7, lon:  23.5 },
  mars:      { ra: 317.68, dec:  52.89, w0: 176.63, wdot: 350.8920, lat:  18.4, lon:  77.5 },
  phobos:    { ra: 317.68, dec:  52.88, w0:  35.06, wdot:1128.8446, lat:  10, lon:  -40 },
  deimos:    { ra: 316.65, dec:  53.52, w0:  79.41, wdot: 285.1619, lat:  -8, lon:   65 },
  ceres:     { ra: 291.42, dec:  66.76, w0: 170.65, wdot: 952.1532, lat:  20, lon:  -95 },
  vesta:     { ra: 309.03, dec:  42.23, w0: 285.39, wdot:1617.3329, lat: -15, lon:   30 },
  pallas:    { ra:  33.00, dec:  -3.00, w0:  38.00, wdot:1105.8036, lat:  24, lon: -120 },
  hygiea:    { ra: 306.00, dec:  35.00, w0:  90.00, wdot: 625.0000, lat:  15, lon:   80 },
  jupiter:   { ra: 268.06, dec:  64.50, w0: 284.95, wdot: 870.5360, lat: -22, lon:  -30 },
  io:        { ra: 268.05, dec:  64.50, w0: 200.39, wdot: 203.4890, lat:  12, lon:  110 },
  europa:    { ra: 268.08, dec:  64.51, w0:  36.02, wdot: 101.3747, lat: -14, lon:  -65 },
  ganymede:  { ra: 268.20, dec:  64.57, w0:  44.06, wdot:  50.3176, lat:  25, lon:  145 },
  callisto:  { ra: 268.72, dec:  64.83, w0: 259.51, wdot:  21.5711, lat:  30, lon:  -15 },
  saturn:    { ra:  40.59, dec:  83.54, w0:  38.90, wdot: 810.7939, lat:  28, lon:   45 },
  mimas:     { ra:  40.66, dec:  83.52, w0: 333.46, wdot: 381.9946, lat:   5, lon: -110 },
  enceladus: { ra:  40.66, dec:  83.52, w0:   6.32, wdot: 262.7319, lat: -72, lon:   20 },
  tethys:    { ra:  40.66, dec:  83.52, w0:   8.95, wdot: 190.6979, lat:  16, lon:  -80 },
  dione:     { ra:  40.59, dec:  83.54, w0: 357.60, wdot: 131.5349, lat: -18, lon:   95 },
  rhea:      { ra:  40.38, dec:  83.55, w0: 235.16, wdot:  79.6900, lat:  22, lon: -150 },
  titan:     { ra:  39.48, dec:  83.43, w0: 186.59, wdot:  22.5770, lat: -10, lon:  168 },
  iapetus:   { ra: 318.51, dec:  75.03, w0: 355.20, wdot:   4.5380, lat:   0, lon:  -90 },
  uranus:    { ra: 257.31, dec: -15.18, w0: 203.81, wdot:-501.1601, lat:  32, lon:   10 },
  miranda:   { ra: 257.43, dec: -15.08, w0: 307.08, wdot: 254.6907, lat: -38, lon: -135 },
  ariel:     { ra: 257.43, dec: -15.10, w0: 156.22, wdot: 142.8357, lat: -20, lon:   55 },
  umbriel:   { ra: 257.43, dec: -15.10, w0: 108.05, wdot:  86.8689, lat: -15, lon: -170 },
  titania:   { ra: 257.43, dec: -15.10, w0:  77.74, wdot:  41.3514, lat: -25, lon:   88 },
  oberon:    { ra: 257.43, dec: -15.10, w0:   6.77, wdot:  26.7395, lat: -30, lon:  -42 },
  neptune:   { ra: 299.36, dec:  43.46, w0: 253.18, wdot: 536.3128, lat: -26, lon:  120 },
  triton:    { ra: 299.36, dec:  41.17, w0: 296.53, wdot: -61.2573, lat: -45, lon:   15 },
  pluto:     { ra: 132.99, dec:  -6.16, w0: 302.69, wdot: -56.3625, lat:  25, lon:  175 },
  charon:    { ra: 132.99, dec:  -6.16, w0: 122.69, wdot: -56.3625, lat:  12, lon:  -10 },
  haumea:    { ra: 282.60, dec:  -13.0, w0:  45.00, wdot:2206.8000, lat:  14, lon:   60 },
  makemake:  { ra: 215.00, dec:   29.0, w0: 112.00, wdot:  378.9000, lat:  28, lon: -145 },
  eris:      { ra: 248.00, dec:   12.0, w0: 210.00, wdot:  333.0000, lat: -22, lon:   72 },
  quaoar:    { ra: 274.00, dec:   46.0, w0:  84.00, wdot:  488.7000, lat:  19, lon:  -28 },
  gonggong:  { ra: 230.00, dec:  -24.0, w0: 162.00, wdot:  385.0000, lat: -16, lon:  140 },
  sedna:     { ra: 290.00, dec:   55.0, w0:  22.00, wdot:  840.0000, lat:  34, lon:  -66 },
  chariklo:  { ra: 151.30, dec:   41.5, w0:  65.00, wdot:1234.0000, lat:  12, lon:   34 },
  comet:     { ra:  69.54, dec:   64.1, w0:  10.00, wdot:  696.0000, lat:  20, lon:  -50 },
  exo_trappist1e: { ra: 346.62, dec: -5.04, w0: 0.0, wdot: 59.02, lat: 12, lon: 0 }
};

// Resolve real heliocentric distance (AU) for physical Sun angular size (0.533° / r_AU)
function _surfaceBodyHelioAU(bodyId) {
  const hostId = _SURFACE_MOON_PARENT[bodyId] || bodyId;
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  if (clk && typeof clk.solvePlanetState === 'function') {
    try {
      const jd = typeof clk.jd === 'number' ? clk.jd : (Date.now() / 86400000 + 2440587.5);
      const st = clk.solvePlanetState(hostId, jd);
      if (st && typeof st.rAU === 'number' && st.rAU > 0.05) return st.rAU;
    } catch {}
  }
  if (typeof world !== 'undefined' && world?.bodies) {
    const rec = world.bodies.get(hostId);
    if (rec && typeof rec.rAU === 'number' && rec.rAU > 0.05) return rec.rAU;
  }
  if (typeof REAL_PLANET_AU !== 'undefined' && REAL_PLANET_AU && typeof REAL_PLANET_AU[hostId] === 'number' && REAL_PLANET_AU[hostId] > 0) {
    return REAL_PLANET_AU[hostId];
  }
  return _SURFACE_FALLBACK_AU[hostId] || 1.0;
}

// Compute physically accurate solar angular radius (rad) from 0.533° / r_AU!
// Earth & Moon at 1.0 AU have identical 0.533° angular diameter; Mercury (~0.39 AU) is ~2.58x wider;
// Mars (~1.52 AU) is ~0.66x; Jupiter (~5.20 AU) is ~0.19x; distant KBOs keep a crisp spark floor.
function _surfacePhysicalSunSize(bodyId) {
  if (bodyId === 'sun') return { diamDeg: 0, radiusRad: 0, rAU: 0 };
  if (bodyId === 'exo_trappist1e') {
    // TRAPPIST-1 red dwarf (0.119 R_sun) at 0.02925 AU -> ~2.17° angular diameter (~4x Earth's Sun!)
    const diamDeg = 0.533 * (0.119 / 0.02925);
    return { diamDeg, radiusRad: THREE.MathUtils.degToRad(diamDeg * 0.5), rAU: 0.02925 };
  }
  const rAU = _surfaceBodyHelioAU(bodyId);
  const diamDeg = 0.533 / Math.max(rAU, 0.05);
  // True angular radius in radians, gently floored at 0.0018 rad (~0.21° spark) so Pluto/Eris
  // still render a razor-sharp distant star-like Sun without sub-pixel aliasing flicker!
  const rawRad = THREE.MathUtils.degToRad(diamDeg * 0.5);
  const radiusRad = clamp(rawRad, 0.0018, 0.045);
  return { diamDeg, radiusRad, rAU };
}

// Compute rotation matrix mapping unified Ecliptic-Scene stars -> local surface horizon frame
// (+X = East, +Y = Zenith/Up, -Z = North, +Z = South) from the body's real IAU pole & spin!
function _surfaceSkyMatrix(bodyId, outMat4) {
  const m = outMat4 || new THREE.Matrix4();
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  const jd = (clk && typeof clk.jd === 'number')
    ? clk.jd
    : ((typeof world !== 'undefined' && world?.simUtcMs) ? (world.simUtcMs / 86400000 + 2440587.5) : (Date.now() / 86400000 + 2440587.5));
  const d = jd - 2451545.0;

  let poleRaDeg = 0, poleDecDeg = 90, wDeg = 0, latDeg = 20, lonDeg = 0;
  const cfg = _SURFACE_BODY_SKY_ORIENT[bodyId] || _SURFACE_BODY_SKY_ORIENT[_SURFACE_MOON_PARENT[bodyId]];
  if (cfg) {
    poleRaDeg = cfg.ra;
    poleDecDeg = cfg.dec;
    wDeg = cfg.w0 + cfg.wdot * d;
    latDeg = cfg.lat;
    lonDeg = cfg.lon;
  } else {
    // Deterministic full-id hash fallback (never first-letter only!)
    let h = 2166136261;
    const s = String(bodyId || 'world');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    poleRaDeg = ((h >>> 0) % 360);
    poleDecDeg = (((h >>> 9) % 140) - 70);
    wDeg = ((h >>> 17) % 360) + d * 180;
    latDeg = (((h >>> 21) % 90) - 45);
  }

  // Prefer authoritative IAU WGCCRE spin table from ODYSSEY_CLOCK when available
  if (clk && clk.IAU_SPIN && clk.IAU_SPIN[bodyId]) {
    const sp = clk.IAU_SPIN[bodyId];
    if (typeof sp.ra === 'number' && typeof sp.dec === 'number') {
      poleRaDeg = sp.ra;
      poleDecDeg = sp.dec;
    }
    if (typeof sp.W0 === 'number' && typeof sp.Wdot === 'number') {
      wDeg = sp.W0 + sp.Wdot * d;
    }
  } else if (clk && typeof clk.getBodyPole === 'function') {
    try {
      const bp = clk.getBodyPole(bodyId);
      if (bp && typeof bp.raDeg === 'number' && typeof bp.decDeg === 'number') {
        poleRaDeg = bp.raDeg;
        poleDecDeg = bp.decDeg;
      }
      if (bp && typeof bp.w0 === 'number' && typeof bp.wdot === 'number') {
        wDeg = bp.w0 + bp.wdot * d;
      }
    } catch {}
  }

  const deg = Math.PI / 180;
  const poleEcl = (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.raDecToEclScene === 'function')
    ? window.TRUE_SKY.raDecToEclScene(poleRaDeg * deg, poleDecDeg * deg, new THREE.Vector3()).normalize()
    : new THREE.Vector3(0, 1, 0);

  // Build orthonormal planet-equatorial basis (eqX, eqY, poleEcl)
  const ref = Math.abs(poleEcl.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const eqX = new THREE.Vector3().crossVectors(ref, poleEcl).normalize();
  const eqY = new THREE.Vector3().crossVectors(poleEcl, eqX).normalize();

  // Rotate around body's spin axis by local sidereal angle = W(jd) + landingLon
  const lst = (wDeg + lonDeg) * deg;
  const cosL = Math.cos(lst), sinL = Math.sin(lst);
  const merX = eqX.clone().multiplyScalar(cosL).addScaledVector(eqY, sinL).normalize();
  const localEast = eqX.clone().multiplyScalar(-sinL).addScaledVector(eqY, cosL).normalize();

  // Zenith (localUp) at landing latitude + South vector tangent to meridian
  const lat = latDeg * deg;
  const cosP = Math.cos(lat), sinP = Math.sin(lat);
  const localUp = merX.clone().multiplyScalar(cosP).addScaledVector(poleEcl, sinP).normalize();
  const localSouth = merX.clone().multiplyScalar(sinP).addScaledVector(poleEcl, -cosP).normalize();

  // Rows of M map Ecliptic-Scene vector -> (East, Up, South)
  return m.set(
    localEast.x,  localEast.y,  localEast.z,  0,
    localUp.x,    localUp.y,    localUp.z,    0,
    localSouth.x, localSouth.y, localSouth.z, 0,
    0,            0,            0,            1
  );
}

const _origBuildWeatherV5 = PlanetSurfaceWorld.prototype._buildWeather;

Object.assign(PlanetSurfaceWorld.prototype, {
  heightAt(x, z) { return this.getHeight(x, z); },

  _applyVista() {
    if (typeof InterstellarJump !== 'undefined') InterstellarJump._hidePrompt?.();
    const v = SURFACE_VISTA[this.bodyId] || SURFACE_VISTA.moon;
    this.vista = Object.assign({}, v); // never mutate SURFACE_VISTA
    const o = {};
    for (const k of ['skyTop', 'skyMid', 'skyHoriz', 'fogColor', 'fogNear', 'fogFar']) if (v[k] !== undefined) o[k] = v[k];
    if (AIRLESS_SURFACE_WORLDS.has(this.bodyId)) {
      o.skyTop = 0x010308;
      o.skyMid = (o.skyMid === 0x02050d) ? 0x02050d : 0x02040b;
      o.skyHoriz = 0x040712;
      o.fogColor = 0x040712;
    }
    const isVacuumSun = _isAirlessSunWorld(this.bodyId, this.spec);
    if (isVacuumSun) {
      // Crisp razor-sharp vacuum solar pinpoint: zero broad atmospheric fog halo or giant screen bloom flare!
      this.vista.glow = this.bodyId === 'mercury' ? 0.08 : 0.02;
      this.vista.flare = this.bodyId === 'mercury' ? 0.20 : 0.08;
    }
    // Physical solar angular disc size from 0.533° / r_AU (Earth & Moon match identically at 1.0 AU!)
    const physSun = _surfacePhysicalSunSize(this.bodyId);
    this.sunAngularDiamDeg = physSun.diamDeg;
    this.sunHelioAU = physSun.rAU;
    if (this.bodyId !== 'sun' && this.bodyId !== 'venus' && this.bodyId !== 'titan') {
      // Clear/thin skies & vacuum worlds use physical 0.533° / r_AU angular radius;
      // Venus/Titan keep soft cloud-diffused forward-scattered solar glow disc.
      this.vista.size = physSun.radiusRad;
    }
    this._isVacuumSun = isVacuumSun;
    this.spec = Object.assign({}, this.spec, o); // never mutate SURFACE_SPECS
    this.sunDir = vistaSunDir(this.vista);
    GLOBAL_LIGHT_DIR.value.copy(this.sunDir);
    this.skySun = { value: new THREE.Vector4(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0) };
    // v6.0 Dynamic Sky Time & Alien Weather state (always reset to 'day' on enter())
    this.skyTimeMode = 'day';
    this.sunLight = this.sunL;
    this.hemiLight = this.hemi;
    this.skyDome = null;
    this.skyStars = null;
    this.skyMwDome = null;
    this._titanHazeShell = null;
    this._pinpointSun = null;
    this._giantSunSprite = null;
    this._surfaceSkyMat4 = _surfaceSkyMatrix(this.bodyId, new THREE.Matrix4());
    // If landing on an exoplanet surface (e.g. TRAPPIST-1e, Proxima b, Kepler-186f), shift TRUE_SKY 3D parallax to that star!
    if (typeof window !== 'undefined' && window.TRUE_SKY) {
      this._prevTrueSkyStar = window.TRUE_SKY.getObserverParsec?.().starId || 'sol';
      const exoSkyMap = { exo_trappist1e: 'trappist1', exo_proxima_b: 'proxima', exo_kepler186f: 'kepler186' };
      if (exoSkyMap[this.bodyId]) {
        window.TRUE_SKY.setObserverStar?.(exoSkyMap[this.bodyId]);
      }
    }
    this.horizonMat = null;
    this.auroraMats = [];
    this.alienWeather = null;
    this._daySnap = null;
    this._skyCurrent = null;
    this._skyTransition = null;
    this._skySyncedMats = null;
    this._phobosMat = null;
    this._deimosMat = null;
    this._dayLightingApplied = false;
    this._surfaceTags = [];
    this._tagTmpW = new THREE.Vector3();
    this._tagTmpView = new THREE.Vector3();
    this._tagTmpNdc = new THREE.Vector3();
    this._tagInvParent = new THREE.Matrix4();
    if (this.scene) {
      this.scene.onBeforeRender = (_r, _s, cam) => {
        if (!this.active || !cam || !cam.isPerspectiveCamera) return;
        // Center infinite sky layers on the camera so drawn Sun disc, horizon, stars & Milky Way
        // have exact 0.0° parallax error against directional lighting (sunL / GLOBAL_LIGHT_DIR).
        if (this.skyDome) {
          this.skyDome.position.copy(cam.position);
          this.skyDome.updateMatrixWorld(true);
        }
        if (this._titanHazeShell) {
          this._titanHazeShell.position.copy(cam.position);
          this._titanHazeShell.updateMatrixWorld(true);
        }
        if (this._pinpointSun && this.sunDir) {
          this._pinpointSun.mesh.position.copy(cam.position).addScaledVector(this.sunDir, this._pinpointSun.dist);
          this._pinpointSun.mesh.updateMatrixWorld(true);
          if (this._pinpointSun.zPlane) {
            this._pinpointSun.zPlane.position.copy(cam.position).addScaledVector(this.sunDir, this._pinpointSun.dist + 4);
            this._pinpointSun.zPlane.lookAt(cam.position);
            this._pinpointSun.zPlane.rotateZ(-0.26);
            this._pinpointSun.zPlane.updateMatrixWorld(true);
          }
        }
        if (this._giantSunSprite && this.sunDir) {
          this._giantSunSprite.position.copy(cam.position).addScaledVector(this.sunDir, 240);
          this._giantSunSprite.updateMatrixWorld(true);
        }
        if (this.skyStars) {
          if (this.skyStars.matrixAutoUpdate) {
            this.skyStars.position.copy(cam.position);
          } else {
            this.skyStars.matrix.setPosition(cam.position);
          }
          this.skyStars.updateMatrixWorld(true);
        }
        if (this.skyMwDome) {
          this.skyMwDome.position.copy(cam.position);
          this.skyMwDome.updateMatrixWorld(true);
        }
        this._clampSurfaceTags(cam);
      };
    }
    this._skyBase = {
      az: this.vista.az, el: this.vista.el,
      sunCol: this.vista.sunCol, glowCol: this.vista.glowCol,
      glow: this.vista.glow, size: this.vista.size, flare: this.vista.flare,
      haze: this.vista.haze || 9,
      skyTop: this.spec.skyTop, skyMid: this.spec.skyMid,
      skyHoriz: this.spec.skyHoriz, fogColor: this.spec.fogColor
    };
  },

  _tuneWorldAtmosphereLighting() {
    const id = this.bodyId;
    if (id === 'titan') {
      // Moody dim burnt-amber twilight (~35% dimmer than Mars noon) under dense hydrocarbon haze
      this.sunL.intensity = +(this.sunL.intensity * 0.65).toFixed(2);
      this.hemi.intensity = +(this.hemi.intensity * 0.65).toFixed(2);
      this.sunL.color.setHex(0xffc878);
      this.hemi.color.setHex(0xa86428);
      this.hemi.groundColor.setHex(0x4d3018);
      GLOBAL_SKY_COL.value.setHex(0xa86428);
      GLOBAL_GROUND_COL.value.setHex(0x4d3018);
      this.scene.fog = new THREE.Fog(0x8f521e, 26, 135);
      return;
    }
    if (AIRLESS_SURFACE_WORLDS.has(id)) {
      // Keep sky dome & horizon jet-black space while lifting subtle starlight/planet-shine fill
      // so shadowed lunar/airless rocks & astronaut remain crisp and legible.
      if (id === 'moon') {
        this.sunL.color.setHex(0xfaf8f2);
        this.sunL.intensity = 2.55;
        this.hemi.color.setHex(0x787c84);
        this.hemi.groundColor.setHex(0x52565e);
        this.hemi.intensity = 1.08;
        GLOBAL_SKY_COL.value.setHex(0x787c84);
        GLOBAL_GROUND_COL.value.setHex(0x52565e);
      } else if (['mercury', 'ceres', 'vesta', 'pallas', 'phobos', 'deimos', 'hygiea'].includes(id)) {
        this.hemi.color.setHex(0x747780);
        this.hemi.intensity = 1.12;
        GLOBAL_SKY_COL.value.setHex(0x747780);
      } else {
        // Icy airless moons (Europa, Io, Ganymede, Callisto, Enceladus, Miranda, etc.): subtle giant-planet bounce
        this.hemi.color.setHex(0x7e92aa);
        this.hemi.intensity = 1.18;
        GLOBAL_SKY_COL.value.setHex(0x7e92aa);
      }
    }
  },

  _trackSurfaceTag(sp) {
    if (!sp) return;
    if (!this._surfaceTags) this._surfaceTags = [];
    sp.frustumCulled = false;
    const aspect = sp.userData?.badgeAspect || (sp.scale.y > 1e-4 ? sp.scale.x / sp.scale.y : 4.0);
    const kind = sp.userData?.badgeKind || 'landmark';
    this._surfaceTags.push({
      sprite: sp,
      basePos: sp.position.clone(),
      aspect,
      kind,
      shifted: false
    });
  },

  _clampSurfaceTags(cam) {
    const tags = this._surfaceTags;
    if (!tags || !tags.length || !cam) return;
    const visorOn = !!(typeof window !== 'undefined' && window.SurfaceExpedition?.visorOpen);
    if (visorOn) {
      for (let i = 0; i < tags.length; i++) {
        const sp = tags[i]?.sprite;
        if (sp && sp.visible) {
          sp.userData._visorHid = true;
          sp.visible = false;
        }
      }
      return;
    }
    for (let i = 0; i < tags.length; i++) {
      const sp = tags[i]?.sprite;
      if (sp && sp.userData?._visorHid) {
        sp.visible = true;
        sp.userData._visorHid = false;
      }
    }
    const W = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const H = (typeof window !== 'undefined' && window.innerHeight) || 720;
    if (W < 64 || H < 64) return;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((cam.fov || 54) * 0.5));
    const uiScale = clamp(H / 720, 0.80, 1.15);
    const wp = this._tagTmpW || (this._tagTmpW = new THREE.Vector3());
    const vp = this._tagTmpView || (this._tagTmpView = new THREE.Vector3());
    const ndc = this._tagTmpNdc || (this._tagTmpNdc = new THREE.Vector3());
    const invP = this._tagInvParent || (this._tagInvParent = new THREE.Matrix4());
    let shRect = null;
    if (typeof document !== 'undefined') {
      const sh = document.getElementById('surface-hud');
      if (sh && !sh.classList.contains('hidden')) {
        const cs = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(sh) : null;
        const vis = !cs || (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.05);
        if (vis) {
          const r = sh.getBoundingClientRect();
          if (r.width > 10 && r.height > 10 && r.left < W * 0.45 && r.right < W * 0.65) {
            shRect = r;
          }
        }
      }
    }

    const visible = this._tagVisBuf || (this._tagVisBuf = []);
    visible.length = 0;

    for (let i = 0; i < tags.length; i++) {
      const entry = tags[i];
      const sp = entry.sprite;
      if (!sp || !sp.visible || !sp.parent) continue;
      // Anchor world position from the sprite's true unshifted basePos
      wp.copy(entry.basePos).applyMatrix4(sp.parent.matrixWorld);
      vp.copy(wp).applyMatrix4(cam.matrixWorldInverse);
      const viewZ = -vp.z;
      if (viewZ <= 0.8) {
        if (entry.shifted) {
          sp.position.copy(entry.basePos);
          sp.updateMatrixWorld(true);
          entry.shifted = false;
        }
        continue;
      }
      ndc.copy(wp).project(cam);
      const sx = (ndc.x * 0.5 + 0.5) * W;
      const sy = (-ndc.y * 0.5 + 0.5) * H;
      const pxPerWorld = (H * 0.5) / (viewZ * tanHalfFov);
      // Distance-adaptive constant screen-space badge height (pill occupies 60/72 of canvas):
      //   • Landmarks: 26–30 px pill height (~12–14 px bold readable text) across 15–130 m
      //   • Ship & Companion: compact 24–26 px pill height (never billboards up close, stays crisp at 40 m)
      const kind = sp.userData?.badgeKind || entry.kind || 'landmark';
      const aspect = sp.userData?.badgeAspect || entry.aspect || 4.0;
      const targetPillPx = (kind === 'ship' || kind === 'friend' || kind === 'station')
        ? lerp(26.0, 24.0, clamp((viewZ - 6) / 36, 0, 1))
        : lerp(30.0, 26.0, clamp((viewZ - 15) / 115, 0, 1));
      const targetSpritePx = targetPillPx * (72 / 60) * uiScale;
      const worldH = (targetSpritePx * 2 * viewZ * tanHalfFov) / H;
      sp.scale.set(worldH * aspect, worldH, 1);
      const halfPxW = 0.5 * sp.scale.x * pxPerWorld;
      const halfPxH = 0.5 * sp.scale.y * pxPerWorld;
      // Only clamp badges that overlap the viewport (never drag far off-screen landmarks onto the edge)
      const overlapsViewport = ndc.z >= -1.0 && ndc.z <= 1.0 &&
        (sx + halfPxW > 0) && (sx - halfPxW < W) &&
        (sy + halfPxH > 0) && (sy - halfPxH < H);
      if (!overlapsViewport) {
        if (entry.shifted) {
          sp.position.copy(entry.basePos);
          sp.updateMatrixWorld(true);
          entry.shifted = false;
        }
        continue;
      }
      const marginTop = Math.max(76, Math.min(H * 0.25, halfPxH + 14));
      const marginBot = Math.max(72, Math.min(H * 0.25, halfPxH + 14));
      const cy = clamp(sy, marginTop, H - marginBot);
      const marginX = Math.max(92, Math.min(W * 0.42, halfPxW + 16));
      const maxX = W - marginX;
      let minX = marginX;
      if (shRect && (sy < shRect.bottom + 24 || cy - halfPxH < shRect.bottom + 24) && (cy + halfPxH > shRect.top - 16)) {
        minX = Math.max(minX, Math.min(maxX, shRect.right + halfPxW + 14));
      }
      const cx = clamp(sx, minX, maxX);
      visible.push({
        entry, sp, sx, sy, cx, cy,
        halfW: halfPxW, halfH: halfPxH,
        ndcZ: ndc.z, viewZ,
        marginTop, marginBot, minX, maxX
      });
    }

    // Multi-pass pairwise screen-space vertical repulsion: zero overlapping surface tags (landmarks, friend Challenges, Starship)!
    if (visible.length > 1) {
      const padX = 8, padY = 6;
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (let i = 0; i < visible.length; i++) {
          const a = visible[i];
          for (let j = i + 1; j < visible.length; j++) {
            const b = visible[j];
            if (Math.abs(a.cx - b.cx) >= a.halfW + b.halfW + padX) continue;
            const dy = Math.abs(a.cy - b.cy);
            const minSepY = a.halfH + b.halfH + padY;
            if (dy >= minSepY) continue;
            const overlap = minSepY - dy;
            // Shift the higher (smaller cy) or background (larger viewZ) badge cleanly upward
            const aMovesUp = (a.cy < b.cy - 2) || (Math.abs(a.cy - b.cy) <= 2 && a.viewZ >= b.viewZ);
            const up = aMovesUp ? a : b;
            const dn = aMovesUp ? b : a;
            const shiftAmt = overlap + 6;
            const wantUp = up.cy - shiftAmt;
            if (wantUp >= up.marginTop) {
              up.cy = wantUp;
            } else {
              const used = Math.max(0, up.cy - up.marginTop);
              up.cy = up.marginTop;
              dn.cy = clamp(dn.cy + (shiftAmt - used), dn.marginTop, H - dn.marginBot);
            }
            if (shRect) {
              if ((up.cy - up.halfH < shRect.bottom + 24) && (up.cy + up.halfH > shRect.top - 16)) {
                up.cx = clamp(up.cx, Math.max(up.minX, Math.min(up.maxX, shRect.right + up.halfW + 14)), up.maxX);
              }
              if ((dn.cy - dn.halfH < shRect.bottom + 24) && (dn.cy + dn.halfH > shRect.top - 16)) {
                dn.cx = clamp(dn.cx, Math.max(dn.minX, Math.min(dn.maxX, shRect.right + dn.halfW + 14)), dn.maxX);
              }
            }
            moved = true;
          }
        }
        if (!moved) break;
      }
    }

    for (let i = 0; i < visible.length; i++) {
      const it = visible[i];
      if (Math.abs(it.cx - it.sx) > 0.5 || Math.abs(it.cy - it.sy) > 0.5) {
        ndc.set((it.cx / W) * 2 - 1, 1 - (it.cy / H) * 2, it.ndcZ);
        wp.copy(ndc).unproject(cam);
        invP.copy(it.sp.parent.matrixWorld).invert();
        it.sp.position.copy(wp).applyMatrix4(invP);
        it.entry.shifted = true;
      } else if (it.entry.shifted) {
        it.sp.position.copy(it.entry.basePos);
        it.entry.shifted = false;
      }
      it.sp.updateMatrixWorld(true);
    }
  },

  _buildSkyDome() {
    this._tuneWorldAtmosphereLighting();
    const v = this.vista;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(this.spec.skyTop) },
        uMid: { value: new THREE.Color(this.spec.skyMid) },
        uHoriz: { value: new THREE.Color(this.spec.skyHoriz) },
        uSunDir: { value: this.sunDir.clone() },
        uSunCol: { value: new THREE.Color(v.sunCol) },
        uGlowCol: { value: new THREE.Color(v.glowCol) },
        uGlow: { value: v.glow }, uSize: { value: v.size }, uHaze: { value: v.haze || 9 },
        uClouds: { value: v.clouds || 0 }, uFlash: { value: 0 },
        uBlueSunset: { value: 0 }, uNight: { value: 0 },
        uAirless: { value: this._isVacuumSun ? 1.0 : 0.0 },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vD; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vD = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHoriz, uSunDir, uSunCol, uGlowCol;
        uniform float uGlow, uSize, uHaze, uClouds, uFlash, uBlueSunset, uNight, uAirless, uTime;
        varying vec3 vD;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vD);
          vec3 sunD = normalize(uSunDir);
          float y = d.y;
          float yy = max(y, 0.0);
          vec3 col = mix(uHoriz, uMid, smoothstep(0.0, 0.22, yy));
          col = mix(col, uTop, smoothstep(0.18, 0.85, yy));
          if (y < 0.0) col = uHoriz * mix(0.85, 0.55, smoothstep(0.0, -0.3, y));
          float ca = max(dot(d, sunD), 0.0);
          float caSafe = max(ca, 0.0001);
          float sunAbove = smoothstep(-0.14, 0.04, sunD.y);
          float atmoK = 1.0 - uAirless;
          col += uGlowCol * (pow(caSafe, 6.0) * 0.35 + pow(caSafe, 48.0) * 0.9) * uGlow * sunAbove * atmoK;
          col = mix(col, uHoriz * 1.08 + uGlowCol * pow(caSafe, 3.0) * 0.25 * uGlow * sunAbove * atmoK, exp(-abs(y) * uHaze) * 0.45 * atmoK);
          if (uBlueSunset > 0.001) {
            // Authentic NASA Curiosity/Perseverance Mie-scattered Martian blue sunset
            float mieWide = pow(caSafe, 4.5);
            float mieMid = pow(caSafe, 16.0);
            float mieCore = pow(caSafe, 64.0);
            float horizBand = smoothstep(-0.06, 0.05, y) * smoothstep(0.64, 0.04, yy);
            vec3 blueSlate = vec3(0.30, 0.56, 0.86);
            vec3 iceBlue = vec3(0.68, 0.91, 1.0);
            vec3 blueMix = mix(blueSlate, iceBlue, clamp(mieMid * 1.15 + mieCore * 0.8, 0.0, 1.0));
            float blueW = clamp((mieWide * 0.78 + mieMid * 0.72) * horizBand * uBlueSunset, 0.0, 0.96);
            col = mix(col, blueMix, blueW);
            col += iceBlue * (mieMid * 0.48 + mieCore * 1.15) * uBlueSunset;
          }
          if (uClouds > 0.0) {
            vec2 uv = d.xz / (0.25 + yy) * 2.2 + vec2(uTime * 0.02, 0.0);
            float c = n2(uv) * 0.55 + n2(uv * 2.3) * 0.3 + n2(uv * 5.1) * 0.15;
            col = mix(col, uHoriz * (0.75 + c * 0.6), smoothstep(0.3, 0.75, c) * 0.55 * smoothstep(-0.05, 0.25, y));
            col += vec3(1.0, 0.9, 0.7) * uFlash * smoothstep(0.45, 0.8, c);
          }
          if (uSize > 0.0 && sunD.y > -0.06) {
            float discVis = smoothstep(-0.06, 0.03, sunD.y);
            if (uAirless > 0.5) {
              // Physically scaled vacuum solar disc (0.533° / r_AU) + crisp diffraction halo, zero fog washout!
              float ang = acos(clamp(dot(d, sunD), -1.0, 1.0));
              float discR = max(uSize, 0.0018);
              float haloR = max(discR * 3.8, 0.011);
              float rNorm = clamp(ang / max(haloR, 0.0001), 0.0, 1.0);
              float tightHalo = pow(max(1.0 - rNorm, 0.0001), 5.5) * step(ang, haloR) * 0.78;
              float sharpDisc = smoothstep(discR * 1.18, discR * 0.72, ang);
              col += uSunCol * (sharpDisc * 2.15 + tightHalo) * discVis;
            } else {
              float discR = max(uSize, 0.0020);
              float disc = smoothstep(cos(discR * 1.20), cos(discR * 0.80), ca) * discVis;
              col = mix(col, uSunCol * 3.2, disc);
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 40, 24), mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.skyMat = mat;
    this.skyDome = dome;
    this.worldGroup.add(dome);

    if (this.bodyId !== 'sun') {
      const isAirless = AIRLESS_SURFACE_WORLDS.has(this.bodyId);
      const starR = 620; // strictly beyond all sky planets (max extent ~527) so opaque planets 100% occlude stars
      const dayHidden = ['venus', 'titan', 'earth', 'mars'].includes(this.bodyId);
      const dimSky = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(this.bodyId);
      const dayOp = isAirless ? 1.0 : dayHidden ? 0.0 : dimSky ? 0.42 : 0.9;
      this._dayStarOp = dayOp;

      // Unified One True Sky: shared GPU HYG starfield rotated to this world's true IAU pole & spin!
      let pts = null;
      if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.createSharedStarPoints === 'function') {
        pts = window.TRUE_SKY.createSharedStarPoints({
          radius: starR,
          scene: 'surface',
          sizeScale: isAirless ? 1.02 : 0.94,
          opacity: dayOp
        });
        if (pts) {
          pts.matrixAutoUpdate = false;
          pts.matrix.copy(this._surfaceSkyMat4 || _surfaceSkyMatrix(this.bodyId));
          pts.matrixWorldNeedsUpdate = true;
          pts.renderOrder = -9;
          pts.visible = dayOp > 0.01;
          this.skyStars = pts;
          this.worldGroup.add(pts);
        }
      }
      if (!pts) {
        // Fallback only if TRUE_SKY not loaded
        const rng = makeRng(this.bodyId.charCodeAt(0) * 91 + (this.bodyId.charCodeAt(1) || 7) * 31);
        const n = isAirless ? 1550 : 1100, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const th = rng() * Math.PI * 2, ph = Math.asin(rng()) * 0.98;
          pos[i * 3] = Math.cos(th) * Math.cos(ph) * starR;
          pos[i * 3 + 1] = Math.sin(ph) * starR + 4;
          pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * starR;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf0f6ff, size: (isAirless ? 1.75 : 1.5) * (starR / 250), map: TEX_DOT, transparent: true, opacity: dayOp, depthTest: true, depthWrite: false, fog: false }));
        pts.renderOrder = -9;
        pts.visible = dayOp > 0.01;
        this.skyStars = pts;
        this.worldGroup.add(pts);
      }
      if (this.bodyId === 'haumea' && pts) {
        // Haumea's rapid 3.9-hour spin turns the real celestial sphere noticeably overhead!
        pts.matrixAutoUpdate = true;
        if (this._surfaceSkyMat4) pts.quaternion.setFromRotationMatrix(this._surfaceSkyMat4);
        this.skyAnims.push({ obj: pts, spinY: 0.14 });
      }
    }
  },

  // Distant mountain silhouettes ringing the horizon (solid worlds).
  _buildHorizon() {
    if (this.spec.mode === 'clouddeck') return;
    const segs = 160, rows = 3;
    const geo = new THREE.BufferGeometry();
    const pos = [], col = [], idx = [];
    const cNear = new THREE.Color(this.spec.rockCol).multiplyScalar(0.8);
    const cFar = new THREE.Color(this.spec.fogColor);
    const rng = makeRng(this.bodyId.charCodeAt(1) * 37);
    const peakAmp = { mars: 34, moon: 22, mercury: 20, earth: 40, pluto: 30, europa: 14, titan: 18, venus: 26, io: 32, enceladus: 18, triton: 16, ganymede: 22, phobos: 24, vesta: 28, callisto: 22, mimas: 20, iapetus: 32, miranda: 28, charon: 26, quaoar: 20, gonggong: 22, sedna: 24, deimos: 16, pallas: 24, tethys: 18, dione: 20, rhea: 20, chariklo: 20, ariel: 22, oberon: 26 }[this.bodyId] ?? 20;
    this._horizonPeakAmp = peakAmp;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const n = fbm2(Math.cos(a) * 3 + 11, Math.sin(a) * 3 + 7, 5) * 0.5 + 0.5;
      const ridge = Math.pow(n, 1.6) * peakAmp + 4;
      for (let r = 0; r < rows; r++) {
        const rad = 150 + r * 35;
        const hgt = r === 0 ? -2 : r === 1 ? ridge : ridge * 0.6 + 6;
        pos.push(Math.cos(a) * rad, hgt, Math.sin(a) * rad);
        const c = cNear.clone().lerp(cFar, r === 0 ? 0.3 : 0.55 + r * 0.12);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < segs; i++) for (let r = 0; r < rows - 1; r++) {
      const a = i * rows + r, b = (i + 1) * rows + r;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uLightDir: GLOBAL_LIGHT_DIR, uFog: { value: new THREE.Color(this.spec.skyHoriz) }, uGlow: { value: new THREE.Color(this.vista.glowCol) }, uGlowK: { value: this.vista.glow }, uShade: { value: 1.0 } },
      vertexShader: `attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){ vC = color; vN = normal; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 uLightDir, uFog, uGlow; uniform float uGlowK, uShade; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float d = abs(dot(normalize(vN), uLightDir));
          float toSun = pow(max(dot(-V, uLightDir), 0.0), 5.0);
          vec3 c = vC * (0.58 + d * 0.55) * uShade;
          c = mix(c, uFog, 0.32 + 0.28 * smoothstep(20.0, -2.0, vW.y));
          c += uGlow * toSun * 0.32 * uGlowK;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.horizonMat = mat;
    this.worldGroup.add(new THREE.Mesh(geo, mat));
  },

  // Compute authentic live Earth phase illumination vector as seen from the Moon using J2000 lunar elongation:
  //   • New Moon (elong ≈ 0°): ~95-96% full sunlit Blue Marble
  //   • First / Last Quarter (elong ≈ ±90°): dramatic half-lit gibbous/quarter Earth
  //   • Full Moon (elong ≈ 180°): glowing crescent rim + subtle Black Marble city lights on night side
  _computeMoonEarthSunDir(earthPos, out = new THREE.Vector4()) {
    const toV = earthPos.clone().normalize().negate();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, toV);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();
    const camUp = new THREE.Vector3().crossVectors(toV, right).normalize();
    const epoch = (typeof world !== 'undefined' && world?.epochDate) ? world.epochDate : new Date();
    const elong = (typeof _j2000LunarElongation === 'function') ? _j2000LunarElongation(epoch) : 0;
    const cosE = Math.cos(elong);
    const sinE = Math.sin(elong);
    // Natural ecliptic/obliquity vertical offset keeps slight 3D phase relief at New Moon (~95%)
    // and a vivid luminous crescent rim + night-side city lights at Full Moon (~6-7%)
    const upW = cosE < 0 ? 0.48 : 0.38;
    const planeW = Math.sqrt(Math.max(0.01, 1 - upW * upW));
    const L = toV.multiplyScalar(cosE * planeW)
      .addScaledVector(right, sinE * planeW)
      .addScaledVector(camUp, upW)
      .normalize();
    return out.set(L.x, L.y, L.z, 0);
  },

  // frontLit: light the body brightly on its viewer-facing hemisphere (true => ~87% gibbous,
  // 'full' => ~92% full-gibbous Blue Marble) so hero sky worlds never turn into dark silhouettes.
  _skyPlanet(id, pos, scale, { clouds = false, atmo = null, rings = null, spin = 0.05, frontLit = false, rotY = 1.2, customSun = null } = {}) {
    const g = new THREE.Group();
    g.position.copy(pos);
    let sun = customSun || this.skySun;
    if (!customSun && frontLit) {
      const toV = pos.clone().normalize().negate();
      // Project real sun direction orthogonal to view-to-planet line so phase stays brightly lit
      // even when the Sun sits nearly behind the sky planet (e.g. Earth in the Moon's sky).
      const side = this.sunDir.clone().addScaledVector(toV, -this.sunDir.dot(toV));
      if (side.lengthSq() < 0.08) {
        const up = new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3().crossVectors(pos, up).normalize();
        const camUp = new THREE.Vector3().crossVectors(right, pos).normalize();
        side.copy(right).multiplyScalar(-0.72).addScaledVector(camUp, 0.69).normalize();
      } else {
        side.normalize();
      }
      const frontW = frontLit === 'full' ? 0.88 : 0.78;
      const sideW = frontLit === 'full' ? 0.44 : 0.58;
      const L = toV.multiplyScalar(frontW).addScaledVector(side, sideW).add(new THREE.Vector3(0, 0.14, 0)).normalize();
      sun = { value: new THREE.Vector4(L.x, L.y, L.z, 0) };
    }
    const pMat = makePlanetMaterial(id, { sun, radius: scale, ringTex: rings ? rings.tex : null, ringR: rings ? [rings.inner, rings.outer] : null });
    pMat.transparent = false;
    pMat.depthTest = true;
    pMat.depthWrite = true;
    const mesh = new THREE.Mesh(GEO.sphereHi, pMat);
    mesh.scale.setScalar(scale);
    g.add(mesh);
    if (clouds) { const c = new THREE.Mesh(GEO.sphereHi, makeCloudMaterial(sun)); c.scale.setScalar(scale * 1.008); g.add(c); this.skyAnims.push({ obj: c, spinY: spin * 1.2 }); }
    if (atmo) {
      // Seamless, limb-hugging two-layer additive Rayleigh halo (ZERO dark ring gap around Earth or sky worlds!):
      //   1. FrontSide thin inner limb scatter hugging the planet edge (scale * 1.004 / 1.010 over clouds)
      //   2. BackSide outer bloom at scale * 1.042 peaking smoothly right at r = 1.000 and fading to 0.0 at r = 1.042
      const atmoVert = `
        varying vec3 vNormalW; varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`;
      const innerAtmoMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
        depthTest: true, depthWrite: false, fog: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        uniforms: { uColor: { value: new THREE.Color(atmo) }, uStrength: { value: 0.44 }, uSun: sun },
        vertexShader: atmoVert,
        fragmentShader: `
          uniform vec3 uColor; uniform float uStrength; uniform vec4 uSun;
          varying vec3 vNormalW; varying vec3 vWorldPos;
          vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = sunDirAt(uSun, vWorldPos);
            float ndv = clamp(dot(N, V), 0.0, 1.0);
            float limb = pow(max(1.0 - ndv, 0.0001), 4.4);
            float sunLit = smoothstep(-0.32, 0.44, dot(N, L));
            vec3 col = uColor * limb * uStrength * (0.06 + 0.94 * sunLit);
            gl_FragColor = vec4(col, 1.0);
          }`
      });
      const innerAtmo = new THREE.Mesh(GEO.sphereHi, innerAtmoMat);
      innerAtmo.scale.setScalar(Math.max(scale * (clouds ? 1.010 : 1.004), scale + 0.06));
      g.add(innerAtmo);

      const outRatio = 1.042;
      const muLimb = Math.sqrt(1 - 1 / (outRatio * outRatio));
      const outerAtmoMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending,
        depthTest: true, depthWrite: false, fog: false,
        uniforms: { uColor: { value: new THREE.Color(atmo) }, uStrength: { value: 0.78 }, uSun: sun, uMuLimb: { value: muLimb } },
        vertexShader: atmoVert,
        fragmentShader: `
          uniform vec3 uColor; uniform float uStrength; uniform vec4 uSun; uniform float uMuLimb;
          varying vec3 vNormalW; varying vec3 vWorldPos;
          vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = sunDirAt(uSun, vWorldPos);
            // mu = dot(-N, V) equals uMuLimb RIGHT at the planet's physical limb (r = 1.000) and 0.0 at r = 1.042!
            float mu = clamp(dot(-N, V), 0.0, 1.0);
            float u = clamp(mu / max(uMuLimb, 0.001), 0.0, 1.0);
            float halo = pow(max(u, 0.0001), 2.7) * smoothstep(0.0, 0.14, u);
            vec3 nProj = N - V * dot(N, V);
            vec3 Nl = length(nProj) > 0.001 ? normalize(nProj) : N;
            float ndl = dot(Nl, L);
            float sunLit = smoothstep(-0.32, 0.44, ndl);
            float fwd = pow(max(dot(-V, L), 0.0001), 6.0);
            float warmAtmo = smoothstep(0.68, 0.94, uColor.r);
            float tm = (ndl + 0.05) * 4.0;
            float term = exp(-tm * tm);
            vec3 termCol = mix(uColor * 1.06, vec3(1.0, 0.74, 0.44), warmAtmo * 0.36);
            vec3 col = mix(uColor, termCol, term * 0.45) * halo * uStrength * (0.07 + 0.93 * sunLit + fwd * 0.32);
            gl_FragColor = vec4(col, 1.0);
          }`
      });
      const outerAtmo = new THREE.Mesh(GEO.sphereHi, outerAtmoMat);
      outerAtmo.scale.setScalar(scale * outRatio);
      g.add(outerAtmo);
    }
    if (rings) {
      const rGeo = new THREE.RingGeometry(scale * rings.inner, scale * rings.outer, 160, 2);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, clamp((Math.hypot(P.getX(i), P.getY(i)) / scale - rings.inner) / (rings.outer - rings.inner), 0, 1), 0.5);
      const ring = new THREE.Mesh(rGeo, makeRingMaterial(rings.tex, scale, sun, rings.opacity || 1));
      ring.rotation.x = -Math.PI / 2;
      const tilt = new THREE.Group();
      tilt.rotation.set(rings.tiltX || 0.35, 0, rings.tiltZ || 0.25);
      tilt.add(mesh, ring); // reparents the planet under the ring tilt
      g.add(tilt);
    }
    mesh.rotation.y = rotY;
    this.skyAnims.push({ obj: mesh, spinY: spin });
    // No renderOrder on the Group: in three r170 it becomes groupOrder and
    // would draw the planet before the depth-less sky dome paints over it.
    this.worldGroup.add(g);
    return g;
  },

  _buildSkyProps() {
    const p = this.spec.skyProp;
    const at = (az, el, dist) => {
      const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
      return new THREE.Vector3(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, -Math.cos(a) * Math.cos(e) * dist);
    };
    this.phobos = null;
    this._moonEarthSun = null;
    this._moonEarthPos = null;
    if (p === 'earthRise') {
      // Apollo 8 Earthrise proportion & framing: sits cleanly below the top compass bar with zero cutoff,
      // illuminated authentically by the live J2000 lunar elongation (opaque depthWrite:true + seamless Rayleigh halo!)
      const earthPos = at(-22, 8.0, 230);
      const earthSun = { value: this._computeMoonEarthSunDir(earthPos, new THREE.Vector4()) };
      this._moonEarthSun = earthSun;
      this._moonEarthPos = earthPos.clone();
      this._skyPlanet('earth', earthPos, 14.5, { clouds: true, atmo: 0x5aa8ff, spin: 0.03, rotY: 1.2, customSun: earthSun });
    } else if (p === 'jupiterBig') {
      // Jupiter fills half of Europa's horizon
      this._skyPlanet('jupiter', at(14, 9, 300), 112, { atmo: 0xf0c08a, spin: 0.02 });
      this._skyPlanet('io', at(-40, 34, 240), 7, { spin: 0.05, frontLit: true });
    } else if (p === 'jupiterSky') {
      // Sunlit banded Jupiter looming over Io (closest), Ganymede (mid), or Callisto (outermost Galilean moon)
      if (this.bodyId === 'io') {
        this._skyPlanet('jupiter', at(16, 11, 365), 128, { atmo: 0xf2c896, spin: 0.02, frontLit: true });
        this._skyPlanet('europa', at(-38, 17, 260), 9, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'callisto') {
        this._skyPlanet('jupiter', at(18, 14, 360), 62, { atmo: 0xf0c08a, spin: 0.02, frontLit: true });
        this._skyPlanet('io', at(-26, 17, 270), 4.2, { atmo: 0xffe890, spin: 0.05, frontLit: true });
        this._skyPlanet('europa', at(-12, 22, 275), 4.8, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
        this._skyPlanet('ganymede', at(44, 19, 275), 5.6, { spin: 0.02, frontLit: true });
      } else {
        this._skyPlanet('jupiter', at(18, 13, 350), 88, { atmo: 0xf0c08a, spin: 0.02, frontLit: true });
        this._skyPlanet('io', at(-34, 16, 260), 6.5, { spin: 0.05, frontLit: true });
        this._skyPlanet('europa', at(-20, 21, 265), 7.5, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
        if (this.bodyId === 'ganymede') this._buildAurora(0.32); // delicate intrinsic-magnetosphere aurora
      }
    } else if (p === 'saturnSky') {
      // Crystal-clear ringed Saturn arching across airless starry skies (Enceladus, Mimas, Tethys, Dione, Rhea, Iapetus)
      const tex = skyRingTex(false);
      if (this.bodyId === 'mimas') {
        this._skyPlanet('saturn', at(8, 15, 395), 86, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.46, outer: 2.45, tiltX: 0.28, tiltZ: -0.18 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-44, 19, 265), 6.2, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'tethys') {
        this._skyPlanet('saturn', at(8, 15.5, 410), 64, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.48, tiltX: 0.28, tiltZ: -0.18 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-44, 19, 265), 6.4, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'dione') {
        this._skyPlanet('saturn', at(10, 15.5, 415), 52, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.52, tiltX: 0.30, tiltZ: -0.20 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-42, 18, 265), 5.0, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
        this._skyPlanet('titan', at(46, 21, 275), 5.4, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else if (this.bodyId === 'rhea') {
        this._skyPlanet('saturn', at(12, 15.5, 425), 40, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.34, tiltZ: -0.22 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-38, 20, 268), 7.2, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else if (this.bodyId === 'iapetus') {
        this._skyPlanet('saturn', at(10, 16, 410), 52, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.68, tiltZ: -0.34 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-40, 21, 265), 5.8, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else {
        this._skyPlanet('saturn', at(6, 11.5, 410), 68, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.34, tiltZ: -0.22 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-42, 18, 260), 6.5, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      }
    } else if (p === 'uranusSky') {
      // Luminous pale-cyan sideways Uranus with vertical tilted rings (huge on Miranda, bright & close on Ariel, regal distant globe on Oberon)
      const tex = skyRingTex(true);
      const uCfg = this.bodyId === 'ariel'
        ? { pos: at(14, 15.5, 385), scale: 62, inner: 1.36, outer: 2.00, tiltX: 0.28, tiltZ: 1.36 }
        : this.bodyId === 'oberon'
          ? { pos: at(16, 16.5, 405), scale: 42, inner: 1.36, outer: 2.02, tiltX: 0.32, tiltZ: 1.38 }
          : { pos: at(14, 15, 360), scale: 76, inner: 1.36, outer: 2.02, tiltX: 0.32, tiltZ: 1.38 };
      const uGrp = this._skyPlanet('uranus', uCfg.pos, uCfg.scale, {
        atmo: 0x8ef4ff,
        rings: { tex, inner: uCfg.inner, outer: uCfg.outer, tiltX: uCfg.tiltX, tiltZ: uCfg.tiltZ, opacity: 1.0 },
        spin: 0.02,
        frontLit: true
      });
      // Crisp bright outer epsilon-ring accent sharing the same vertical ring tilt
      const tiltGrp = uGrp.children.find(c => c.isGroup);
      if (tiltGrp) {
        const eps = new THREE.Mesh(
          new THREE.RingGeometry(uCfg.scale * 1.94, uCfg.scale * 2.01, 160, 1),
          new THREE.MeshBasicMaterial({ color: 0xc2f8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false })
        );
        eps.rotation.x = -Math.PI / 2;
        tiltGrp.add(eps);
      }
      if (this.bodyId === 'ariel') {
        this._skyPlanet('titania', at(-36, 19, 270), 6.2, { atmo: 0xd0e4f0, spin: 0.02, frontLit: true });
        this._skyPlanet('miranda', at(44, 22, 265), 4.0, { atmo: 0xc4e8f8, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'oberon') {
        this._skyPlanet('titania', at(-34, 19, 268), 6.0, { atmo: 0xd0e4f0, spin: 0.02, frontLit: true });
        this._skyPlanet('ariel', at(-18, 24, 275), 4.0, { atmo: 0xd0ecf8, spin: 0.03, frontLit: true });
      } else {
        this._skyPlanet('ariel', at(-36, 18, 265), 8.5, { atmo: 0xd0ecf8, spin: 0.03, frontLit: true });
      }
    } else if (p === 'charikloRingSky') {
      // Twin razor-sharp narrow icy rings Oiapoque (C1R, inner) & Chuí (C2R, outer) with a crisp dark 9-km gap curving high across Chariklo's sky
      const inner = 296, outer = 346;
      const ringGrp = new THREE.Group();
      ringGrp.position.set(0, -22, 0);
      ringGrp.rotation.set(-1.16, 0.08, -0.14);
      const rGeo = new THREE.RingGeometry(inner, outer, 220, 4, -0.22, Math.PI + 0.44);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i);
        const radU = clamp((Math.hypot(px, py) - inner) / (outer - inner), 0, 1);
        const angU = clamp((Math.atan2(py, px) + 0.22) / (Math.PI + 0.44), 0, 1);
        U.setXY(i, radU, angU);
      }
      const rMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; varying vec3 vW;
          void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
          void main(){
            float r = vUv.x;
            // Inner wider Oiapoque ring (C1R) & outer razor-thin Chuí ring (C2R) framing a clear dark gap (0.45..0.63)
            float oiCore = smoothstep(0.24, 0.285, r) * smoothstep(0.445, 0.40, r);
            float oiSub = 0.82 + 0.18 * cos((r - 0.34) * 78.0);
            float od = max(0.0, abs(r - 0.34) - 0.07) / 0.042;
            float oiGlow = exp(-od * od) * 0.24 * (1.0 - oiCore);
            float chCore = smoothstep(0.662, 0.684, r) * smoothstep(0.752, 0.730, r);
            float cd = max(0.0, abs(r - 0.707) - 0.025) / 0.032;
            float chGlow = exp(-cd * cd) * 0.18 * (1.0 - chCore);
            float gapMask = 1.0 - smoothstep(0.43, 0.48, r) * smoothstep(0.66, 0.61, r);
            float frostGlint = 0.88 + 0.12 * sin(vUv.y * 92.0 - uTime * 0.75 + r * 24.0) * cos(vUv.y * 31.0 + uTime * 0.25);
            float horizFade = smoothstep(-20.0, 22.0, vW.y);
            float endFade = smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
            float oi = (oiCore * oiSub * 0.88 + oiGlow) * gapMask;
            float ch = (chCore * 0.70 + chGlow) * gapMask;
            float a = clamp(oi + ch, 0.0, 0.88) * horizFade * endFade;
            if (a < 0.005) discard;
            vec3 oiCol = vec3(0.88, 0.96, 1.0);
            vec3 chCol = vec3(0.74, 0.90, 1.0);
            vec3 col = mix(oiCol, chCol, smoothstep(0.46, 0.64, r)) * frostGlint;
            gl_FragColor = vec4(col, a);
          }`
      });
      const twinRings = new THREE.Mesh(rGeo, rMat);
      twinRings.renderOrder = -6;
      ringGrp.add(twinRings);
      // Soft icy frost-shimmer sparkle points tracing both narrow rings (Oiapoque & Chuí)
      const rng = makeRng(10199);
      const spN = 260, spPos = new Float32Array(spN * 3);
      for (let i = 0; i < spN; i++) {
        const onOuter = i >= spN * 0.64;
        const rad = onOuter ? (inner + (outer - inner) * (0.68 + rng() * 0.06)) : (inner + (outer - inner) * (0.28 + rng() * 0.12));
        const th = -0.14 + rng() * (Math.PI + 0.28);
        spPos[i * 3] = Math.cos(th) * rad;
        spPos[i * 3 + 1] = Math.sin(th) * rad;
        spPos[i * 3 + 2] = (rng() - 0.5) * 1.4;
      }
      const spGeo = new THREE.BufferGeometry();
      spGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
      const spPts = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xdff6ff, size: 1.8, map: TEX_DOT, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      spPts.renderOrder = -5;
      ringGrp.add(spPts);
      this.worldGroup.add(ringGrp);
      this._buildPinpointSun(265, 36, 0xfff6ea, { strength: 1.06 });
    } else if (p === 'plutoSky') {
      // Huge tidally locked Pluto looming low on Charon's horizon showing pale Tombaugh nitrogen plains & reddish Cthulhu tholin patches
      const plutoGrp = this._skyPlanet('pluto', at(10, 10.5, 355), 82, {
        atmo: 0x9cc4ff,
        spin: 0.005,
        frontLit: true,
        rotY: -2.02
      });
      plutoGrp.rotation.set(0.14, 0, -0.18);
    } else if (p === 'kuiperRingSky') {
      // Sweeping luminous curved icy beyond-Roche ring arc across Quaoar's twilight sky + Weywot + crisp distant Sun
      const inner = 300, outer = 352;
      const rGeo = new THREE.RingGeometry(inner, outer, 192, 2, -0.25, Math.PI + 0.5);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i);
        const radU = clamp((Math.hypot(px, py) - inner) / (outer - inner), 0, 1);
        const angU = clamp((Math.atan2(py, px) + 0.25) / (Math.PI + 0.5), 0, 1);
        U.setXY(i, radU, angU);
      }
      const rMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; varying vec3 vW;
          void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
          float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
          void main(){
            float r = vUv.x;
            // Beyond-Roche clumpy dense icy arc flanked by crisp delicate concentric ringlets
            float dc = (r - 0.52) / 0.085;
            float di = (r - 0.26) / 0.055;
            float do_ = (r - 0.78) / 0.048;
            float dy = (vUv.y - 0.52) / 0.24;
            float core = exp(-dc * dc) * 0.88;
            float bandIn = exp(-di * di) * 0.42;
            float bandOut = exp(-do_ * do_) * 0.36;
            float ringlets = 0.78 + 0.22 * sin(r * 135.0) * (0.7 + 0.3 * h1(floor(r * 240.0)));
            float clump = 0.62 + 0.38 * exp(-dy * dy) + 0.14 * sin(vUv.y * 22.0 + r * 6.0);
            float glint = 0.92 + 0.08 * sin(vUv.y * 85.0 - uTime * 0.6 + r * 18.0);
            float horizFade = smoothstep(-26.0, 18.0, vW.y);
            float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
            float a = clamp((core + bandIn + bandOut) * ringlets * clump * 0.72, 0.0, 0.78) * horizFade * endFade;
            vec3 icy = vec3(0.80, 0.93, 1.0);
            vec3 dusty = vec3(0.96, 0.83, 0.76);
            vec3 col = mix(dusty, icy, smoothstep(0.18, 0.72, r) * 0.72 + core * 0.28) * glint;
            gl_FragColor = vec4(col, a);
          }`
      });
      const ringArc = new THREE.Mesh(rGeo, rMat);
      ringArc.position.set(0, -40, 0);
      ringArc.rotation.set(-1.10, 0.16, -0.22);
      ringArc.renderOrder = -6;
      this.worldGroup.add(ringArc);
      this._skyPlanet('weywot', at(-34, 22, 265), 8.5, { spin: 0.03, frontLit: true });
      this._buildPinpointSun(265, 34, 0xfff5e6, { strength: 1.05 });
    } else if (p === 'oortSky') {
      // Rich Milky Way starlight band + faint blue zodiacal shimmer + ultra-crisp distant tiny blazing pinpoint Sun
      this._buildMilkyWayBand();
      const isSedna = this.bodyId === 'sedna';
      this._buildPinpointSun(265, isSedna ? 30 : 34, 0xfff7ee, { strength: isSedna ? 1.15 : 1.08, zodiacal: true });
      if (this.bodyId === 'gonggong') {
        this._skyPlanet('xiangliu', at(-38, 24, 275), 4.0, { spin: 0.04, frontLit: true });
      }
    } else if (p === 'marsSky') {
      // Huge sunlit warm-terracotta Mars disc with tilted white north polar ice cap (looming over Phobos; iconic smaller globe + distant Phobos from Deimos)
      if (this.bodyId === 'deimos') {
        const marsGrp = this._skyPlanet('mars', at(14, 15, 375), 50, { atmo: 0xf5ad7c, spin: 0.018, frontLit: true, rotY: -1.02 });
        marsGrp.rotation.set(0.42, 0, -0.30);
        const phobosDot = new THREE.Mesh(GEO.dodeca, sciFiMat(0xa89b90, { roughness: 0.86, metalness: 0.02, rimStrength: 0.22 }));
        phobosDot.scale.set(2.5, 1.8, 2.0);
        phobosDot.position.copy(at(-22, 19, 265));
        this.worldGroup.add(phobosDot);
        this.skyAnims.push({ obj: phobosDot, spinY: 0.11 });
      } else {
        const marsGrp = this._skyPlanet('mars', at(14, 9.5, 365), 86, { atmo: 0xf5ad7c, spin: 0.018, frontLit: true, rotY: -1.02 });
        marsGrp.rotation.set(0.48, 0, -0.34);
        const deimos = new THREE.Mesh(GEO.dodeca, sciFiMat(0xb0a396, { roughness: 0.88, metalness: 0.02, rimStrength: 0.15 }));
        deimos.scale.set(2.0, 1.4, 1.6);
        deimos.position.copy(at(-44, 18, 250));
        this.worldGroup.add(deimos);
        this.skyAnims.push({ obj: deimos, spinY: 0.08 });
      }
    } else if (p === 'neptuneSky') {
      // Monumental deep-azure banded Neptune looming dramatically above Triton's horizon
      // with subtle crescent/gibbous limb lighting & luminous pale-sapphire Rayleigh rim glow!
      const nepPos = at(-12, 13.5, 335);
      const toV = nepPos.clone().normalize().negate();
      const upRef = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(upRef, toV).normalize();
      const camUp = new THREE.Vector3().crossVectors(toV, right).normalize();
      // Oblique sunlit crescent/gibbous angle: ~42% illuminated sapphire crescent + rich cobalt shadow curve
      const nepSunVec = right.multiplyScalar(0.84).addScaledVector(camUp, 0.34).addScaledVector(toV, 0.36).normalize();
      const nepSun = { value: new THREE.Vector4(nepSunVec.x, nepSunVec.y, nepSunVec.z, 0) };
      const nepGrp = this._skyPlanet('neptune', nepPos, 96, { atmo: 0x74beff, spin: 0.018, rotY: -2.42, customSun: nepSun });
      nepGrp.rotation.set(-0.18, 0, 0.24);
    } else if (p === 'charonBig') {
      this._skyPlanet('charon', at(-28, 14, 230), 28, { spin: 0.01, frontLit: true });
    } else if (p === 'saturnHaze') {
      if (this.spec.skyBodyVisibility === 0 || this.spec.opaqueHaze) {
        // Titan (F11): thick photochemical orange-amber methane haze completely hides
        // Saturn and its rings from the surface — render backlit layered stratospheric haze bands instead!
        const hazeBandMat = new THREE.ShaderMaterial({
          side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
          uniforms: { uTime: GLOBAL_TIME, uSunDir: { value: this.sunDir.clone() } },
          vertexShader: `varying vec3 vD; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vD = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }`,
          fragmentShader: `
            uniform float uTime; uniform vec3 uSunDir; varying vec3 vD;
            void main() {
              vec3 d = normalize(vD);
              float y = max(d.y, 0.0);
              float az = atan(d.x, -d.z);
              float band1 = exp(-pow((y - 0.14) / 0.11, 2.0)) * (0.72 + 0.28 * sin(az * 3.0 + uTime * 0.08));
              float band2 = exp(-pow((y - 0.34) / 0.16, 2.0)) * (0.65 + 0.35 * cos(az * 2.0 - uTime * 0.06));
              float sunScatter = pow(max(dot(d, normalize(uSunDir)), 0.0), 3.0);
              vec3 amber = mix(vec3(0.54, 0.27, 0.08), vec3(0.84, 0.48, 0.16), clamp(band1 * 0.6 + sunScatter * 0.5, 0.0, 1.0));
              float a = clamp((band1 * 0.34 + band2 * 0.22) * smoothstep(-0.04, 0.06, d.y), 0.0, 0.52);
              gl_FragColor = vec4(amber, a);
            }`
        });
        const hazeShell = new THREE.Mesh(new THREE.SphereGeometry(268, 32, 18), hazeBandMat);
        hazeShell.renderOrder = -8;
        hazeShell.frustumCulled = false;
        this.worldGroup.add(hazeShell);
        this._titanHazeMat = hazeBandMat;
        this._titanHazeShell = hazeShell;
      } else {
        const tex = skyRingTex(false);
        const R = 60;
        const sat = this._skyPlanet('saturn', at(-3, 5.5, 300), R, { atmo: 0xf2d9a0, rings: { tex, inner: 1.5, outer: 2.6, tiltX: 0.5, tiltZ: -0.3 }, spin: 0.02, frontLit: true });
        const haze = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xd08a30, transparent: true, opacity: 0.2, depthWrite: false, fog: false }));
        haze.scale.setScalar(R * 2.8); sat.add(haze);
      }
    } else if (p === 'giantSun') {
      const c = makeCoronaSprite(130, 0xffd070, 1.1);
      c.position.copy(this.sunDir).multiplyScalar(240);
      c.frustumCulled = false;
      this.worldGroup.add(c);
      this._giantSunSprite = c;
    } else if (p === 'saturnRingsOverhead' || p === 'haumeaRingSky' || p === 'uranusVerticalRings') {
      const faint = p !== 'saturnRingsOverhead';
      const tex = skyRingTex(faint);
      const inner = faint ? 150 : 120, outer = faint ? 210 : 260;
      const rGeo = new THREE.RingGeometry(inner, outer, 200, 2);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, clamp((Math.hypot(P.getX(i), P.getY(i)) - inner) / (outer - inner), 0, 1), 0.5);
      const ring = new THREE.Mesh(rGeo, makeRingMaterial(tex, 1, this.skySun, faint ? 0.7 : 1));
      ring.position.set(0, -60, -30);
      ring.rotation.set(p === 'uranusVerticalRings' ? 0.12 : -1.2, p === 'uranusVerticalRings' ? 0.5 : 0.15, 0.2);
      ring.renderOrder = -6;
      this.worldGroup.add(ring);
      if (p === 'saturnRingsOverhead') this._skyPlanet('titan', at(40, 26, 240), 9, { atmo: 0xffb04a, frontLit: true });
    } else if (p === 'aurora') {
      this._buildAurora();
      this._skyPlanet('moon', at(-50, 32, 240), 9, { spin: 0.0, frontLit: true });
    } else if (p === 'dysnomiaSky' || p === 'mk2Sky') {
      this._skyPlanet(p === 'mk2Sky' ? 'mk2' : 'dysnomia', at(-30, 15, 240), 12, { spin: 0.02, frontLit: true });
    } else if (p === 'martianMoons') {
      // High-altitude orbital Martian moons: sculpted pale cratered lunar sheen + sunlit crescent
      // with daytime Martian atmospheric sky-veil on the night side so Phobos unmistakably reads as
      // a distant celestial moon in the upper sky (never a low dark angular pebble).
      const mkSkyMoon = (sc, isPhobos) => {
        const g = new THREE.SphereGeometry(1, isPhobos ? 28 : 16, isPhobos ? 20 : 12);
        const P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
          const lump = 1.0 + 0.055 * Math.sin(x * 3.2 + y * 2.1) * Math.cos(z * 2.8)
            + 0.032 * Math.cos(x * 5.4 - z * 4.3);
          let stickney = 0;
          if (isPhobos) {
            const dx = x - 0.52, dy = y - 0.18, dz = z - 0.80;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < 0.30) stickney = -0.14 * Math.pow(1.0 - d2 / 0.30, 1.6);
          }
          const k = lump + stickney;
          P.setXYZ(i, x * k, y * k, z * k);
        }
        g.computeVertexNormals();
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: true, fog: false,
          uniforms: {
            uSunDir: { value: this.sunDir.clone() },
            uSkyVeil: { value: new THREE.Color(this.spec.skyMid) }
          },
          vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vP;
            void main(){
              vP = position;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vW = wp.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `uniform vec3 uSunDir, uSkyVeil; varying vec3 vN; varying vec3 vW; varying vec3 vP;
            float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
            float n3(vec3 p){
              vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y),
                f.z);
            }
            void main(){
              vec3 N = normalize(vN);
              vec3 V = normalize(cameraPosition - vW);
              vec3 L = normalize(uSunDir);
              float crater = n3(vP * 5.6) * 0.58 + n3(vP * 13.5) * 0.28 + n3(vP * 26.0) * 0.14;
              float stick = smoothstep(0.55, 0.12, length(vP - vec3(0.52, 0.18, 0.80)));
              vec3 lunarBase = mix(vec3(0.76, 0.71, 0.67), vec3(0.95, 0.91, 0.87), smoothstep(0.28, 0.78, crater));
              lunarBase *= (1.0 - stick * 0.18);
              float ndl = dot(N, L);
              float lit = smoothstep(-0.14, 0.58, ndl);
              float limb = pow(1.0 - max(dot(N, V), 0.0), 2.3) * smoothstep(-0.22, 0.35, ndl);
              vec3 sunlit = lunarBase * (0.36 + 0.88 * lit) + vec3(1.0, 0.94, 0.86) * limb * 0.42;
              // Daytime Martian sky veil softens the unlit hemisphere like Earth's daytime Moon
              vec3 col = mix(mix(lunarBase * 0.32, uSkyVeil * 1.04, 0.78), sunlit, lit);
              float alpha = mix(0.68, 0.98, smoothstep(0.0, 0.35, lit + limb * 0.5));
              gl_FragColor = vec4(col, alpha);
            }`
        });
        const m = new THREE.Mesh(g, mat);
        m.scale.set(sc * (isPhobos ? 1.18 : 1.08), sc * (isPhobos ? 0.92 : 0.94), sc);
        m.renderOrder = -7;
        this.worldGroup.add(m);
        return { mesh: m, mat };
      };
      const ph = mkSkyMoon(5.0, true);
      this._phobosMat = ph.mat;
      this.phobos = { mesh: ph.mesh, t: 0.36 };
      const phA = -1.15 + 0.36 * 2.30;
      ph.mesh.position.set(Math.sin(phA) * 190, 32 + Math.cos(phA) * 30, -242 + Math.abs(Math.sin(phA)) * 38);
      const dm = mkSkyMoon(1.9, false);
      this._deimosMat = dm.mat;
      this.deimos = dm.mesh;
      this.deimos.position.copy(at(-48, 36, 245));
    } else if (p === 'beltSky') {
      // Tilted Main Belt vista for 2 Pallas: distant tumbling silicate asteroids + faint dusty ecliptic twinkle + crisp inner Sun
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(0x888c96, { roughness: 0.88, metalness: 0.06, rimStrength: 0.18 }));
        m.position.copy(at(-74 + i * 16, 16 + (i % 3) * 11, 228 + (i % 4) * 12));
        m.scale.set(1.8 + (i % 3) * 0.7, 1.2 + (i % 2) * 0.6, 1.5);
        this.worldGroup.add(m);
        this.skyAnims.push({ obj: m, spinY: 0.16 + i * 0.025, spinZ: 0.08 });
      }
      const rng = makeRng(2002);
      const dn = 280, dPos = new Float32Array(dn * 3);
      for (let i = 0; i < dn; i++) {
        const az = -110 + rng() * 220;
        const tiltEl = 20 + Math.sin(THREE.MathUtils.degToRad(az + 22)) * 11 + (rng() + rng() - 1) * 7.5;
        const v = at(az, clamp(tiltEl, 8, 56), 244 + rng() * 14);
        dPos[i * 3] = v.x; dPos[i * 3 + 1] = v.y; dPos[i * 3 + 2] = v.z;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      const dPts = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xffeeda, size: 1.45, map: TEX_DOT, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      dPts.renderOrder = -7;
      this.worldGroup.add(dPts);
      this._buildPinpointSun(265, 38, 0xfff8e6, { strength: 0.76, zodiacal: true });
    } else if (p === 'asteroidBeltSky') {
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(0x6c6a66, { roughness: 0.9, metalness: 0.05 }));
        m.position.copy(at(-70 + i * 17, 18 + (i % 3) * 12, 220 + i * 6));
        m.scale.set(2 + (i % 3), 1.4 + (i % 2), 1.8);
        this.worldGroup.add(m);
        this.skyAnims.push({ obj: m, spinY: 0.2 + i * 0.03, spinZ: 0.1 });
      }
    } else if (p === 'cometIonSky') {
      for (const k of ['ion', 'dust']) {
        const tail = buildCometTail(k, 1200);
        tail.position.set(-30, 6, -40);
        tail.rotation.set(-0.5, 0.9, 0);
        tail.scale.setScalar(5);
        tail.material.uniforms.uScale.value *= 2.5;
        this.worldGroup.add(tail);
      }
    } else if (p === 'venusClouds') {
      this.lightningT = 2;
    }
    if (this.bodyId === 'sun') this._buildProminences();
    if (this.bodyId === 'jupiter') {
      // Volcanic Io and cracked icy Europa loom in the glowing amber sky.
      this._skyPlanet('io', at(-12, 8, 250), 20, { atmo: 0xffd070, spin: 0.03, frontLit: true });
      this._skyPlanet('europa', at(18, 7, 260), 16, { atmo: 0xcfe6ff, spin: 0.02, frontLit: true });
      this.lightningT = 3;
    }
    if (this.bodyId === 'neptune') this._skyPlanet('triton', at(34, 28, 240), 10, { frontLit: true });
    if (this.bodyId === 'uranus') this._skyPlanet('titania', at(-38, 24, 240), 8, { frontLit: true });
    this._buildSkyEvents();
    this._syncAtmoBadge?.(this.bodyId === 'titan' && (this.spec.skyBodyVisibility === 0 || this.spec.opaqueHaze));
  },

  // --- Living Planetary Skies: 4-Slot Reusable Sky-Event Pool ----------------
  // Atmospheric worlds: luminous white-gold meteors & emerald-cyan magnesium
  // bolides (2x brighter/more frequent at dusk/night, faint thick-air shimmer).
  // Airless rocky/icy worlds: authentic silent micrometeoroid horizon impact
  // flashes + luminous ballistic plume arcs on Io, Enceladus & Triton!
  _isDarkSkyMode() {
    return this.skyTimeMode === 'dusk' || this.skyTimeMode === 'sunset' || this.skyTimeMode === 'night';
  },

  _nextSkyEventDelay(isFirst = false) {
    const dark = this._isDarkSkyMode();
    if (isFirst) return (dark ? 2.8 : 5.0) + Math.random() * (dark ? 2.4 : 3.5);
    const base = 11.0 + Math.random() * 9.0; // 11-20 s
    return dark ? base * 0.5 : base;         // 2x more frequent at dusk/night
  },

  _horizonRidgeY(ux, uz) {
    if (this.spec?.mode === 'clouddeck') return 8;
    const n = fbm2(ux * 3 + 11, uz * 3 + 7, 5) * 0.5 + 0.5;
    return Math.pow(n, 1.6) * (this._horizonPeakAmp || 20) + 4;
  },

  _buildSkyEvents() {
    const group = new THREE.Group();
    const slots = [];
    for (let i = 0; i < 4; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const streakMat = new THREE.MeshBasicMaterial({
        color: 0xffe296, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const streak = new THREE.Mesh(GEO_SKY_STREAK, streakMat);
      streak.renderOrder = -3;
      streak.frustumCulled = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const core = new THREE.Mesh(GEO_SKY_STREAK, coreMat);
      core.renderOrder = -2;
      core.frustumCulled = false;

      const arcMat = new THREE.MeshBasicMaterial({
        color: 0x7ef2ff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const arc = new THREE.Mesh(GEO_SKY_PLUME_ARC, arcMat);
      arc.renderOrder = -3;
      arc.frustumCulled = false;

      const headMat = new THREE.SpriteMaterial({
        map: TEX_STAR, color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const head = new THREE.Sprite(headMat);
      head.renderOrder = -2;
      head.frustumCulled = false;

      const haloMat = new THREE.SpriteMaterial({
        map: TEX_DOT, color: 0xffd278, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const halo = new THREE.Sprite(haloMat);
      halo.renderOrder = -3;
      halo.frustumCulled = false;

      root.add(streak, core, arc, head, halo);
      group.add(root);

      slots.push({
        root, streak, streakMat, core, coreMat, arc, arcMat, head, headMat, halo, haloMat,
        active: false, kind: '', label: '', sightable: false,
        age: 0, dur: 1, bright: 1,
        tailLen: 26, streakW: 1, headSize: 8,
        arcW: 24, arcH: 28, arcAz: 0,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        dir: new THREE.Vector3(0, 0, -1),
        right: new THREE.Vector3(1, 0, 0),
        worldPos: new THREE.Vector3()
      });
    }
    this.worldGroup.add(group);
    this._skyEvents = {
      group,
      slots,
      nextTimer: this._nextSkyEventDelay(true),
      firstDone: false,
      sighting: { kind: '', label: '', worldPos: new THREE.Vector3(), remaining: 0 }
    };
  },

  _spawnSkyEvent(isCompanion = false) {
    const ev = this._skyEvents;
    if (!ev || !this.active) return false;
    let slot = null;
    for (let i = 0; i < ev.slots.length; i++) {
      if (!ev.slots[i].active) { slot = ev.slots[i]; break; }
    }
    if (!slot) return false;

    const id = this.bodyId;
    const dark = this._isDarkSkyMode();
    const first = !ev.firstDone && !isCompanion;
    ev.firstDone = true;

    // Favor the player's forward upper sky hemisphere (±54° from current camera gaze)
    const baseAz = -(this.camYaw || 0);
    const az = baseAz + (Math.random() - 0.5) * 1.88;
    const px = this.pos?.x || 0;
    const pz = this.pos?.z || 0;

    if (ATMO_METEOR_WORLDS.has(id)) {
      const isMagnesium = !isCompanion && (Math.random() < (dark ? 0.40 : 0.30));
      const isBolide = !isCompanion && (first || isMagnesium || Math.random() < 0.36);
      const sideSign = Math.random() < 0.5 ? 1 : -1;
      const rDome = 195 + Math.random() * 22;
      const az0 = az + sideSign * (0.16 + Math.random() * 0.14);
      const el0 = 0.46 + Math.random() * 0.34;
      const az1 = az - sideSign * (0.28 + Math.random() * 0.24);
      const el1 = Math.max(0.16, el0 - (0.18 + Math.random() * 0.18));

      const c0 = Math.cos(el0), c1 = Math.cos(el1);
      slot.startPos.set(px + Math.sin(az0) * c0 * rDome, Math.sin(el0) * rDome, pz - Math.cos(az0) * c0 * rDome);
      slot.endPos.set(px + Math.sin(az1) * c1 * rDome, Math.sin(el1) * rDome, pz - Math.cos(az1) * c1 * rDome);
      slot.dir.copy(slot.endPos).sub(slot.startPos).normalize();
      slot.worldPos.copy(slot.startPos);

      slot.kind = 'bolide';
      slot.sightable = isBolide;
      slot.age = 0;
      slot.dur = isBolide ? (2.8 + Math.random() * 1.1) : (1.5 + Math.random() * 0.8);
      // 2x brighter / grander prominence at dusk/night
      const duskMul = dark ? 2.0 : 1.0;
      slot.bright = clamp((isBolide ? 0.62 : 0.44) * duskMul, 0.38, 1.0);
      slot.streakW = (isBolide ? 1.32 : 0.72) * (dark ? 1.25 : 1.0);
      slot.tailLen = (isBolide ? (34 + Math.random() * 16) : (18 + Math.random() * 10)) * (dark ? 1.18 : 1.0);
      slot.headSize = (isBolide ? 11.5 : 5.8) * (dark ? 1.28 : 1.0);

      const bolideNames = {
        mars: 'Martian Bolide',
        earth: isMagnesium ? 'Magnesium Bolide' : 'Terrestrial Bolide',
        venus: 'Venusian Bolide',
        titan: 'Titanian Bolide',
        jupiter: 'Jovian Bolide',
        saturn: 'Saturnian Bolide',
        uranus: 'Uranian Bolide',
        neptune: 'Neptunian Bolide'
      };
      slot.label = bolideNames[id] || 'Planetary Bolide';

      if (isMagnesium) {
        slot.streakMat.color.setHex(0x42ffc4);
        slot.coreMat.color.setHex(0xf0fffb);
        slot.headMat.color.setHex(0xe8fff8);
        slot.haloMat.color.setHex(0x3cffbe);
      } else {
        slot.streakMat.color.setHex(0xffd97a);
        slot.coreMat.color.setHex(0xfffef2);
        slot.headMat.color.setHex(0xfffcf0);
        slot.haloMat.color.setHex(0xffc058);
      }
      slot.streak.visible = true;
      slot.core.visible = true;
      slot.arc.visible = false;
      slot.head.visible = true;
      slot.halo.visible = true;
      slot.active = true;
      slot.root.visible = true;

      // Subtle distant atmospheric shimmer sound ONLY on thick-air worlds
      if (!isCompanion && THICK_ATMO_WORLDS.has(id) && typeof audio !== 'undefined') {
        audio.noise?.({ dur: 0.44, vol: 0.024, freq: isMagnesium ? 3100 : 2400, type: 'bandpass', q: 2.8 });
        audio.tone?.(isMagnesium ? 1318.5 : 987.8, { type: 'sine', dur: 0.50, vol: 0.018, slide: isMagnesium ? 659.25 : 587.3, lp: 2800, echo: true });
      }
      // At dusk/night, occasionally pair with a fainter companion meteor for living shower feel
      if (!isCompanion && dark && Math.random() < 0.28) this._spawnSkyEvent(true);
      return true;
    }

    // Cryovolcanic / Volcanic Moons (Io, Enceladus, Triton) or Sun: Ballistic Plume Arc!
    const doPlume = id === 'sun' || (BALLISTIC_PLUME_WORLDS.has(id) && (first || Math.random() < 0.62));
    const ux = Math.sin(az), uz = -Math.cos(az);
    const ridgeY = this._horizonRidgeY(ux, uz);

    if (doPlume) {
      const dist = 144;
      slot.startPos.set(ux * dist, id === 'sun' ? 4 : ridgeY * 0.72, uz * dist);
      slot.right.set(-uz, 0, ux); // tangent along distant horizon
      slot.arcAz = az;
      slot.arcW = (id === 'sun' ? 32 : 22) + Math.random() * 14;
      slot.arcH = (id === 'sun' ? 38 : 26) + Math.random() * 16;
      slot.worldPos.set(slot.startPos.x, slot.startPos.y + slot.arcH * 0.78, slot.startPos.z);

      slot.kind = id === 'io' ? 'volcanicPlume' : id === 'sun' ? 'coronalEjecta' : 'cryoPlume';
      slot.label = id === 'io' ? 'Ionian Volcanic Plume'
        : id === 'enceladus' ? 'Enceladus Cryo-Plume'
        : id === 'triton' ? 'Triton Cryo-Plume'
        : 'Coronal Plasma Ejecta';
      slot.sightable = true;
      slot.age = 0;
      slot.dur = 4.6 + Math.random() * 1.4;
      slot.bright = dark ? 0.98 : 0.84;
      slot.headSize = dark ? 11.5 : 9.2;

      if (id === 'io' || id === 'sun') {
        slot.arcMat.color.setHex(0xff9636);
        slot.haloMat.color.setHex(0xffb84a);
        slot.headMat.color.setHex(0xfff2b8);
      } else if (id === 'triton') {
        slot.arcMat.color.setHex(0xc8b4ff);
        slot.haloMat.color.setHex(0xdcd0ff);
        slot.headMat.color.setHex(0xf8f4ff);
      } else {
        slot.arcMat.color.setHex(0x7af0ff);
        slot.haloMat.color.setHex(0xaaefff);
        slot.headMat.color.setHex(0xf2feff);
      }
      slot.arc.position.copy(slot.startPos);
      slot.arc.rotation.set(0, -az, 0);
      slot.streak.visible = false;
      slot.core.visible = false;
      slot.arc.visible = true;
      slot.head.visible = true;
      slot.halo.visible = true;
      slot.active = true;
      slot.root.visible = true;
      // Eerily silent in vacuum!
      return true;
    }

    // Airless Rocky / Icy Worlds: Real NASA Lunar Impact Monitoring micrometeoroid horizon flash!
    const flashDist = 146;
    slot.startPos.set(ux * flashDist, ridgeY * 0.88 + 1.2, uz * flashDist);
    slot.worldPos.copy(slot.startPos);
    slot.right.set(-uz, 0, ux); // horizontal tangent along distant crater ridge
    slot.kind = 'impactFlash';
    slot.sightable = true;
    slot.age = 0;
    slot.dur = 2.4 + Math.random() * 0.8;
    slot.bright = dark ? 1.0 : 0.88;
    slot.headSize = dark ? 13.5 : 10.5;
    slot.tailLen = dark ? 15.0 : 11.5;

    const flashNames = {
      moon: 'Lunar Impact Flash',
      mercury: 'Mercurian Impact Flash',
      europa: 'Europan Impact Flash',
      pluto: 'Plutonian Impact Flash',
      ceres: 'Cererean Impact Flash',
      vesta: 'Vestan Impact Flash',
      phobos: 'Phobos Impact Flash',
      deimos: 'Deimos Impact Flash',
      io: 'Ionian Impact Flash',
      enceladus: 'Enceladus Impact Flash',
      triton: 'Triton Impact Flash'
    };
    const metaNm = (typeof getBodyMeta === 'function' ? getBodyMeta(id)?.name : null) || id;
    slot.label = flashNames[id] || `${metaNm} Impact Flash`;

    slot.headMat.color.setHex(0xfffef2);
    slot.haloMat.color.setHex(0xffd270);
    slot.streakMat.color.setHex(0xffe8a8);
    slot.coreMat.color.setHex(0xffe8a8);
    slot.streak.visible = true;
    slot.core.visible = true;
    slot.arc.visible = false;
    slot.head.visible = true;
    slot.halo.visible = true;
    slot.active = true;
    slot.root.visible = true;
    // Completely silent in vacuum!
    return true;
  },

  _updateSkyEvents(dt, t) {
    const ev = this._skyEvents;
    if (!ev || !this.active) return;
    ev.nextTimer -= dt;
    if (ev.nextTimer <= 0) {
      this._spawnSkyEvent(false);
      ev.nextTimer = this._nextSkyEventDelay(false);
    }

    const slots = ev.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.dur) {
        s.active = false;
        s.root.visible = false;
        continue;
      }
      const u = clamp(s.age / s.dur, 0, 1);

      if (s.kind === 'bolide') {
        const travel = 1 - Math.pow(1 - u, 1.32);
        s.worldPos.copy(s.startPos).lerp(s.endPos, travel);
        const fadeIn = _skySmooth(0, 0.12, u);
        const fadeOut = _skySmooth(1.0, 0.72, u);
        const flare = 1.0 + Math.exp(-Math.pow((u - 0.56) / 0.11, 2)) * (s.sightable ? 0.78 : 0.22);
        const op = clamp(fadeIn * fadeOut * s.bright * flare, 0, 1);

        const lenNow = s.tailLen * Math.min(1, u * 4.2) * (1 - u * 0.22);
        s.streak.position.copy(s.worldPos);
        s.streak.quaternion.setFromUnitVectors(_SKY_Z_AXIS, s.dir);
        s.streak.scale.set(s.streakW * (0.85 + flare * 0.25), s.streakW * (0.85 + flare * 0.25), Math.max(1, lenNow));
        s.streakMat.opacity = op * 0.88;

        s.core.position.copy(s.worldPos);
        s.core.quaternion.copy(s.streak.quaternion);
        s.core.scale.set(s.streakW * 0.42, s.streakW * 0.42, Math.max(0.8, lenNow * 0.58));
        s.coreMat.opacity = op;

        s.head.position.copy(s.worldPos);
        s.head.scale.setScalar(s.headSize * (0.72 + flare * 0.36));
        s.headMat.opacity = op;

        s.halo.position.copy(s.worldPos);
        s.halo.scale.setScalar(s.headSize * (1.85 + flare * 0.55));
        s.haloMat.opacity = op * 0.46;
      } else if (s.kind === 'impactFlash') {
        // Instantaneous star-bright micrometeoroid glint + thermal cooling curve
        const rise = _skySmooth(0, 0.045, u);
        const cool = Math.pow(Math.max(0, 1 - u), 1.8);
        const glint = 0.88 + 0.12 * Math.sin(t * 32 + i * 2.1);
        const op = clamp(rise * cool * s.bright * glint, 0, 1);
        const peakSpike = rise * Math.pow(Math.max(0, 1 - u * 1.45), 2.4);

        s.head.position.copy(s.worldPos);
        s.head.scale.setScalar(s.headSize * (0.55 + peakSpike * 0.95));
        s.headMat.opacity = op;

        s.halo.position.copy(s.worldPos);
        s.halo.scale.setScalar(s.headSize * (1.5 + peakSpike * 1.4));
        s.haloMat.opacity = op * 0.52;

        // Symmetric twin-tapered horizontal optical diffraction star spike
        const spikeLen = Math.max(0.5, s.tailLen * (0.28 + peakSpike * 0.85));
        const spikeW = 0.55 + peakSpike * 0.48;
        s.streak.position.copy(s.worldPos);
        s.streak.quaternion.setFromUnitVectors(_SKY_Z_AXIS, s.right);
        s.streak.scale.set(spikeW, spikeW, spikeLen);
        s.streakMat.opacity = clamp(peakSpike * 0.95 + op * 0.25, 0, 1);

        _SKY_EV_A.copy(s.right).negate();
        s.core.position.copy(s.worldPos);
        s.core.quaternion.setFromUnitVectors(_SKY_Z_AXIS, _SKY_EV_A);
        s.core.scale.set(spikeW, spikeW, spikeLen);
        s.coreMat.opacity = s.streakMat.opacity;
      } else {
        // Luminous ballistic umbrella plume arc (Io / Enceladus / Triton / Sun)
        const grow = _skySmooth(0, 0.36, u);
        const fade = _skySmooth(1.0, 0.68, u);
        const op = clamp(grow * fade * s.bright, 0, 1);

        const wNow = Math.max(1, s.arcW * (0.35 + 0.65 * grow));
        const hNow = Math.max(1, s.arcH * (0.22 + 0.78 * grow));
        s.arc.scale.set(wNow, hNow, wNow * 0.35);
        s.arcMat.opacity = op * 0.72;

        // Ballistic ejecta head rides the parabola from launch to umbrella apex & fall
        const ang = Math.PI * (1 - u);
        const localX = Math.cos(ang) * wNow;
        const localY = Math.sin(ang) * hNow;
        _SKY_EV_B.copy(s.startPos).addScaledVector(s.right, localX);
        _SKY_EV_B.y += localY;
        s.head.position.copy(_SKY_EV_B);
        s.head.scale.setScalar(s.headSize * (0.65 + 0.55 * Math.sin(u * Math.PI)));
        s.headMat.opacity = op * 0.95;

        // Soft umbrella glow centered at the plume apex
        s.worldPos.set(s.startPos.x, s.startPos.y + hNow * 0.88, s.startPos.z);
        s.halo.position.copy(s.worldPos);
        s.halo.scale.setScalar(s.headSize * (2.2 + grow * 1.1));
        s.haloMat.opacity = op * 0.42;
      }
    }
  },

  getActiveSkySighting() {
    if (!this.active || !this._skyEvents) return null;
    const slots = this._skyEvents.slots;
    let best = null;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active || !s.sightable) continue;
      const rem = s.dur - s.age;
      if (rem <= 0.05) continue;
      if (!best || rem > (best.dur - best.age)) best = s;
    }
    if (!best) return null;
    const out = this._skyEvents.sighting;
    out.kind = best.kind;
    out.label = best.label;
    out.worldPos.copy(best.worldPos);
    out.remaining = Math.max(0, best.dur - best.age);
    return out;
  },

  _syncAtmoBadge(showBadge) {
    if (typeof document === 'undefined') return;
    if (showBadge && !document.getElementById('v7-atmo-badge-style')) {
      const st = document.createElement('style');
      st.id = 'v7-atmo-badge-style';
      st.textContent = `
        #v7-atmo-badge {
          position: fixed;
          top: calc(86px + var(--safe-t, 0px));
          left: 50%;
          transform: translateX(-50%);
          z-index: 6;
          padding: 5px 13px;
          border-radius: 999px;
          background: rgba(34, 18, 6, 0.78);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(246, 178, 86, 0.52);
          color: #ffebd0;
          font-family: Fredoka, system-ui, sans-serif;
          font-size: 11.5px;
          font-weight: 500;
          letter-spacing: 0.01em;
          pointer-events: none;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.36);
          white-space: nowrap;
          transition: opacity 0.22s ease;
        }
        #v7-atmo-badge.hidden { display: none !important; }
        body:has(#banner:not(.hidden)) #v7-atmo-badge { opacity: 0; }
      `;
      document.head.appendChild(st);
    }
    let el = document.getElementById('v7-atmo-badge');
    if (showBadge) {
      if (!el) {
        el = document.createElement('div');
        el.id = 'v7-atmo-badge';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
      }
      el.textContent = '🌫 Dense golden-orange methane haze hides Saturn overhead';
      el.classList.remove('hidden');
    } else if (el) {
      el.classList.add('hidden');
    }
  },

  _buildAurora(alphaK = 0.9) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uAlpha: { value: alphaK } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uAlpha; varying vec2 vUv;
        float h1(float x){ return fract(sin(x * 127.1) * 43758.5); }
        float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        void main() {
          float x = vUv.x * 40.0;
          float rays = n1(x * 3.0 + uTime * 0.6) * 0.6 + n1(x * 9.0 - uTime * 1.1) * 0.4;
          float base = smoothstep(0.0, 0.12, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.6);
          float band = 0.55 + 0.45 * sin(vUv.x * 18.0 + uTime * 0.4 + n1(x * 0.5) * 3.0);
          vec3 green = vec3(0.25, 1.4, 0.55), violet = vec3(0.7, 0.3, 1.2);
          vec3 col = mix(green, violet, smoothstep(0.35, 0.95, vUv.y));
          float a = base * rays * band * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(col * a * uAlpha, a);
        }`
    });
    this.auroraMats = this.auroraMats || [];
    this.auroraMats.push({ mat, baseAlpha: alphaK });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(1, 1, 96, 1);
      const P = g.attributes.position;
      const R = 200 + i * 18, arc = 1.6, h = 70 + i * 10;
      for (let k = 0; k < P.count; k++) {
        const u = P.getX(k) + 0.5, v = P.getY(k) + 0.5;
        const a = -Math.PI / 2 + (u - 0.5) * arc + i * 0.25;
        const wav = Math.sin(u * 9 + i) * 10;
        P.setXYZ(k, Math.cos(a) * (R + wav), 34 + i * 12 + v * h, Math.sin(a) * (R + wav));
      }
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.renderOrder = -4;
      this.worldGroup.add(m);
    }
  },

  _buildProminences() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        float h1(float x){ return fract(sin(x * 91.3) * 43758.5); }
        float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float core = pow(abs(dot(normalize(vN), V)), 1.2);
          float flow = n1(vUv.x * 30.0 - uTime * 2.0) * 0.6 + n1(vUv.x * 80.0 + uTime) * 0.4;
          float a = core * (0.45 + 0.55 * flow);
          vec3 col = mix(vec3(2.4, 0.55, 0.08), vec3(3.0, 2.0, 0.8), flow * core);
          gl_FragColor = vec4(col * a, a);
        }`
    });
    const specs = [[-35, 150, 34, 4.5], [20, 175, 48, 6], [55, 140, 26, 3.5], [-70, 160, 40, 5]];
    for (const [az, dist, r, tube] of specs) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64, Math.PI), mat);
      const a = THREE.MathUtils.degToRad(az);
      m.position.set(Math.sin(a) * dist, -16, -Math.cos(a) * dist);
      m.rotation.y = -a + Math.PI / 2;
      m.renderOrder = -3;
      this.worldGroup.add(m);
      this.skyAnims.push({ obj: m, wave: az * 0.1 });
    }
    const c = makeCoronaSprite(320, 0xffa040, 0.6);
    c.position.set(0, 230, -60);
    this.worldGroup.add(c);
  },

  _buildPinpointSun(dist = 265, size = 32, tintHex = 0xfff6ea, { strength = 1.1, zodiacal = false } = {}) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTint: { value: new THREE.Color(tintHex) }, uStr: { value: strength } },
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
        uniform vec3 uTint; uniform float uStr;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float core = exp(-r * r * 620.0) * 2.4 + exp(-r * 22.0) * 0.72;
          float halo = pow(max(1.0 - r, 0.0001), 5.5) * 0.38;
          float spikeH = exp(-abs(p.y) * 58.0) * exp(-abs(p.x) * 4.2) * 0.85;
          float spikeV = exp(-abs(p.x) * 58.0) * exp(-abs(p.y) * 4.2) * 0.85;
          vec2 dp = vec2(p.x + p.y, p.x - p.y) * 0.7071;
          float spikeD = (exp(-abs(dp.y) * 72.0) * exp(-abs(dp.x) * 7.5) + exp(-abs(dp.x) * 72.0) * exp(-abs(dp.y) * 7.5)) * 0.32;
          float edge = smoothstep(1.0, 0.72, r);
          vec3 coolHalo = vec3(0.72, 0.86, 1.0);
          vec3 col = (vec3(1.0) * core + uTint * (spikeH + spikeV + spikeD) + mix(uTint, coolHalo, 0.55) * halo) * edge * uStr;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const sunPt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    sunPt.scale.setScalar(size);
    sunPt.position.copy(this.sunDir).multiplyScalar(dist);
    sunPt.renderOrder = -5;
    sunPt.frustumCulled = false;
    this.worldGroup.add(sunPt);

    let zPlane = null;
    if (zodiacal) {
      const zMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv;
          void main(){
            vec2 p = vUv * 2.0;
            float along = exp(-p.x * p.x * 3.8);
            float width = mix(0.28, 0.09, clamp(abs(p.x), 0.0, 1.0));
            float py = p.y / width;
            float across = exp(-py * py);
            float fade = smoothstep(1.0, 0.55, abs(p.x)) * smoothstep(1.0, 0.4, abs(p.y));
            float g = along * across * fade * 0.26;
            vec3 col = mix(vec3(0.46, 0.68, 0.98), vec3(0.84, 0.92, 1.0), exp(-length(p) * 3.0)) * g;
            gl_FragColor = vec4(col, 1.0);
          }`
      });
      zPlane = new THREE.Mesh(new THREE.PlaneGeometry(190, 48), zMat);
      zPlane.position.copy(this.sunDir).multiplyScalar(dist + 4);
      zPlane.lookAt(0, 0, 0);
      zPlane.rotateZ(-0.26);
      zPlane.renderOrder = -7;
      zPlane.frustumCulled = false;
      this.worldGroup.add(zPlane);
    }
    this._pinpointSun = { mesh: sunPt, dist, zPlane };
  },

  _buildMilkyWayBand() {
    // Unified One True Sky: baked real 60°-tilted Galactic Milky Way dome oriented identically to this world's true stars!
    if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.createSharedMilkyWayDome === 'function') {
      const mwDome = window.TRUE_SKY.createSharedMilkyWayDome({
        radius: 640,
        additive: true,
        horizonFade: true,
        gain: 1.15,
        opacity: this._dayStarOp ?? 0.9
      });
      if (mwDome) {
        if (this._surfaceSkyMat4) mwDome.quaternion.setFromRotationMatrix(this._surfaceSkyMat4);
        mwDome.renderOrder = -8;
        mwDome.visible = (this._dayStarOp ?? 0.9) > 0.01;
        this.skyMwDome = mwDome;
        this.worldGroup.add(mwDome);
        return;
      }
    }
  },

  // Lens-flare occlusion: march toward the sun over the heightfield, so the
  // sun winks out behind Olympus Mons and crater rims.
  sunVisibility(p, d) {
    if (this.spec.mode === 'clouddeck') return 1;
    let vis = 1;
    for (let i = 1; i <= 28; i++) {
      const s = i * i * 0.25;
      const x = p.x + d.x * s, y = p.y + d.y * s, z = p.z + d.z * s;
      if (Math.abs(x) > 160 || Math.abs(z) > 160) break;
      const h = this.getHeight(x, z) - y;
      if (h > 0) return 0;
      vis = Math.min(vis, clamp(-h / 1.5, 0, 1) * 0.5 + 0.5);
    }
    return vis;
  },

  // ============================================================================
  // v6.0 Dynamic Surface Day / Sunset / Night Sky + Martian Blue Sunsets
  // & Lightweight Per-World Atmospheric Weather Particles
  // ============================================================================
  _buildWeather() {
    this.alienWeather = null;
    const cfg = ALIEN_WEATHER_CFG[this.bodyId];
    if (!cfg) {
      if (typeof _origBuildWeatherV5 === 'function') _origBuildWeatherV5.call(this);
      return;
    }
    this.weatherPts = null;
    const rng = makeRng((this.bodyId.charCodeAt(0) * 131) + (this.bodyId.charCodeAt(1) || 7) * 53);
    const n = cfg.count;
    const boxW = 56, boxH = 18;
    const pos = new Float32Array(n * 3);
    const seeds = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rng() - 0.5) * boxW;
      pos[i * 3 + 1] = 0.4 + rng() * boxH;
      pos[i * 3 + 2] = (rng() - 0.5) * boxW;
      seeds[i * 2] = rng();
      seeds[i * 2 + 1] = 0.65 + rng() * 0.75;
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.Float32BufferAttribute(pos, 3);
    geo.setAttribute('position', posAttr);
    const mat = new THREE.PointsMaterial({
      color: cfg.color,
      size: cfg.size,
      map: TEX_DOT,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.worldGroup.add(pts);
    this.alienWeather = {
      pts, mat, posAttr, seeds,
      kind: cfg.kind, count: n,
      baseOp: cfg.opacity,
      baseCol: new THREE.Color(cfg.color),
      nightCol: cfg.kind === 'earth_motes' ? new THREE.Color(0xd8ff6b) : new THREE.Color(cfg.color).multiplyScalar(0.82),
      boxW, boxH
    };
  },

  _captureDaySkyState() {
    if (this._daySnap) return this._daySnap;
    const b = this._skyBase || SURFACE_VISTA[this.bodyId] || SURFACE_VISTA.moon;
    const su = this.skyMat?.uniforms;
    const isBrightDay = ['earth', 'mars', 'venus', 'exo_trappist1e'].includes(this.bodyId);
    const dayHeadlamp = this.bodyId === 'titan' ? 0.68 : (this.astronaut ? (this.astronaut._headlamp ?? 0.25) : 0.25);
    const liveSunDir = (su?.uSunDir?.value ? su.uSunDir.value.clone().normalize() : (this.sunDir ? this.sunDir.clone().normalize() : vistaSunDir(b)));
    const liveLightDir = (typeof GLOBAL_LIGHT_DIR !== 'undefined' && GLOBAL_LIGHT_DIR?.value)
      ? GLOBAL_LIGHT_DIR.value.clone().normalize()
      : liveSunDir.clone();
    this._daySnap = {
      sunDir: liveSunDir,
      lightDir: liveLightDir,
      skyTop: su?.uTop?.value ? su.uTop.value.clone() : new THREE.Color(b.skyTop ?? this.spec.skyTop),
      skyMid: su?.uMid?.value ? su.uMid.value.clone() : new THREE.Color(b.skyMid ?? this.spec.skyMid),
      skyHoriz: su?.uHoriz?.value ? su.uHoriz.value.clone() : new THREE.Color(b.skyHoriz ?? this.spec.skyHoriz),
      fogColor: this.scene?.fog?.color ? this.scene.fog.color.clone() : new THREE.Color(b.fogColor ?? this.spec.fogColor),
      sunCol: su?.uSunCol?.value ? su.uSunCol.value.clone() : new THREE.Color(b.sunCol),
      glowCol: su?.uGlowCol?.value ? su.uGlowCol.value.clone() : new THREE.Color(b.glowCol),
      sunLightCol: this.sunL.color.clone(),
      hemiSky: this.hemi.color.clone(),
      hemiGround: this.hemi.groundColor.clone(),
      sunIntensity: this._baseSunInt ?? this.sunL.intensity,
      hemiIntensity: this._baseHemiInt ?? this.hemi.intensity,
      glow: su?.uGlow ? su.uGlow.value : b.glow,
      flare: this.vista?.flare ?? b.flare,
      blueSunset: 0,
      night: 0,
      starOp: this.skyStars?.material?.uniforms?.uOpacity ? this.skyStars.material.uniforms.uOpacity.value : (this.skyStars?.material ? this.skyStars.material.opacity : (this._dayStarOp ?? 0)),
      horizonShade: 1.0,
      brightDay: isBrightDay ? 1.0 : 0.0,
      headlamp: dayHeadlamp,
      auroraMul: 1.0
    };
    if (!this._skyCurrent) this._skyCurrent = this._cloneSkyState(this._daySnap);
    return this._daySnap;
  },

  _cloneSkyState(s) {
    return {
      sunDir: s.sunDir.clone(),
      lightDir: s.lightDir.clone(),
      skyTop: s.skyTop.clone(),
      skyMid: s.skyMid.clone(),
      skyHoriz: s.skyHoriz.clone(),
      fogColor: s.fogColor.clone(),
      sunCol: s.sunCol.clone(),
      glowCol: s.glowCol.clone(),
      sunLightCol: s.sunLightCol.clone(),
      hemiSky: s.hemiSky.clone(),
      hemiGround: s.hemiGround.clone(),
      sunIntensity: s.sunIntensity,
      hemiIntensity: s.hemiIntensity,
      glow: s.glow,
      flare: s.flare,
      blueSunset: s.blueSunset,
      night: s.night,
      starOp: s.starOp,
      horizonShade: s.horizonShade,
      brightDay: s.brightDay,
      headlamp: s.headlamp,
      auroraMul: s.auroraMul
    };
  },

  _getSkyTimePreset(mode) {
    const day = this._captureDaySkyState();
    const m = mode === 'sunset' ? 'dusk' : mode;
    if (m === 'day') return this._cloneSkyState(day);
    const id = this.bodyId;
    const b = this._skyBase || SURFACE_VISTA[id] || SURFACE_VISTA.moon;

    if (m === 'dawn') {
      // Cool rose-gold morning horizon, crisp long shadows, soft morning mist!
      if (id === 'mars') {
        const sd = vistaDirFromAngles(-36, 7.2);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x3a2c44),
          skyMid: new THREE.Color(0x9a6566),
          skyHoriz: new THREE.Color(0xebaa8a),
          fogColor: new THREE.Color(0xc98874),
          sunCol: new THREE.Color(0xffe8d2),
          glowCol: new THREE.Color(0xf6b89e),
          sunLightCol: new THREE.Color(0xffd2b4),
          hemiSky: new THREE.Color(0xb89cb8),
          hemiGround: new THREE.Color(0x704234),
          sunIntensity: 2.15, hemiIntensity: 1.52,
          glow: 1.05, flare: 0.58, blueSunset: 0.22, night: 0.0,
          starOp: 0.16, horizonShade: 0.88, brightDay: 0.72, headlamp: 0.28, auroraMul: 1.0
        };
      }
      if (id === 'earth') {
        const sd = vistaDirFromAngles(-38, 8.2);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x213b6e),
          skyMid: new THREE.Color(0x88749c),
          skyHoriz: new THREE.Color(0xf8be9c),
          fogColor: new THREE.Color(0xdcb4a6),
          sunCol: new THREE.Color(0xfff0cc),
          glowCol: new THREE.Color(0xffc69a),
          sunLightCol: new THREE.Color(0xffdfb8),
          hemiSky: new THREE.Color(0xc8b2d4),
          hemiGround: new THREE.Color(0x3f5e4d),
          sunIntensity: 2.35, hemiIntensity: 1.62,
          glow: 1.05, flare: 0.62, blueSunset: 0.0, night: 0.0,
          starOp: 0.12, horizonShade: 0.90, brightDay: 0.78, headlamp: 0.20, auroraMul: 0.85
        };
      }
      if (id === 'titan') {
        const sd = vistaDirFromAngles(-32, 8.0);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x321607),
          skyMid: new THREE.Color(0x783d13),
          skyHoriz: new THREE.Color(0xbe6d26),
          fogColor: new THREE.Color(0x884c1c),
          sunCol: new THREE.Color(0xffd28a),
          glowCol: new THREE.Color(0xe68c36),
          sunLightCol: new THREE.Color(0xffb668),
          hemiSky: new THREE.Color(0xb06a2e),
          hemiGround: new THREE.Color(0x523018),
          sunIntensity: 1.60, hemiIntensity: 1.22,
          glow: 0.92, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.82, brightDay: 0.0, headlamp: 0.72, auroraMul: 1.0
        };
      }
      if (id === 'exo_trappist1e') {
        const sd = vistaDirFromAngles(-24, 9.5);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x1b0b28),
          skyMid: new THREE.Color(0x78283e),
          skyHoriz: new THREE.Color(0xf58458),
          fogColor: new THREE.Color(0x9a4248),
          sunCol: new THREE.Color(0xffb484),
          glowCol: new THREE.Color(0xff8456),
          sunLightCol: new THREE.Color(0xffb882),
          hemiSky: new THREE.Color(0xe08e7c),
          hemiGround: new THREE.Color(0x2f5062),
          sunIntensity: 2.35, hemiIntensity: 1.66,
          glow: 1.18, flare: 0.45, blueSunset: 0.0, night: 0.0,
          starOp: 0.42, horizonShade: 0.90, brightDay: 0.72, headlamp: 0.28, auroraMul: 1.0
        };
      }
      if (id === 'venus') {
        const sd = vistaDirFromAngles(28, 8.5);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x593414),
          skyMid: new THREE.Color(0xb86d28),
          skyHoriz: new THREE.Color(0xf6be6c),
          fogColor: new THREE.Color(0xd28b3c),
          sunCol: new THREE.Color(0xffdf9e),
          glowCol: new THREE.Color(0xffb862),
          sunLightCol: new THREE.Color(0xffcb82),
          hemiSky: new THREE.Color(0xe2a866),
          hemiGround: new THREE.Color(0x5e3a20),
          sunIntensity: 2.05, hemiIntensity: 1.50,
          glow: 1.05, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.86, brightDay: 0.68, headlamp: 0.32, auroraMul: 1.0
        };
      }
      if (id === 'sun') {
        const sd = vistaDirFromAngles(-16, 40);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x461606),
          skyMid: new THREE.Color(0xb04210),
          skyHoriz: new THREE.Color(0xf5a044),
          fogColor: new THREE.Color(0xbf5a18),
          sunCol: new THREE.Color(0xffe096),
          glowCol: new THREE.Color(0xff9c3e),
          sunLightCol: new THREE.Color(0xffc278),
          hemiSky: new THREE.Color(0xffad62),
          hemiGround: new THREE.Color(0x6e2d10),
          sunIntensity: 2.2, hemiIntensity: 1.55,
          glow: 1.25, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.90, brightDay: 0.78, headlamp: 0.12, auroraMul: 1.0
        };
      }
      // Airless moons, ice worlds & gas giants: crisp low-angle grazing sunlight & long shadows
      const az = clamp(-(b.az || 28) * 0.85, -42, 42);
      const isGiant = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id);
      const isAirless = AIRLESS_SURFACE_WORLDS.has(id);
      const isTriton = id === 'triton';
      const isVacSun = _isAirlessSunWorld(id, this.spec);
      const sd = vistaDirFromAngles(az, (isAirless || isTriton) ? 6.8 : 7.6);
      return {
        sunDir: sd, lightDir: sd.clone(),
        skyTop: isAirless ? new THREE.Color(0x010308) : isTriton ? new THREE.Color(0x060d2a) : day.skyTop.clone().lerp(new THREE.Color(0x131d3b), 0.35),
        skyMid: isAirless ? new THREE.Color(0x02040b) : isTriton ? new THREE.Color(0x1c3266) : day.skyMid.clone().lerp(new THREE.Color(0x6b5678), 0.32),
        skyHoriz: isAirless ? new THREE.Color(0x040712) : isTriton ? new THREE.Color(0x7a96cc) : day.skyHoriz.clone().lerp(new THREE.Color(0xf0baa2), isGiant ? 0.42 : 0.34),
        fogColor: isAirless ? new THREE.Color(0x040712) : isTriton ? new THREE.Color(0x425680) : day.fogColor.clone().lerp(new THREE.Color(0x9b7a8a), 0.32),
        sunCol: new THREE.Color(isAirless ? 0xfffaf2 : 0xfff2de),
        glowCol: new THREE.Color(isAirless ? 0xeef4ff : isTriton ? 0xbadbff : 0xf5c4a8),
        sunLightCol: new THREE.Color(isAirless ? 0xfff9f0 : isTriton ? 0xfff0e8 : 0xffe4cc),
        hemiSky: isAirless ? day.hemiSky.clone().multiplyScalar(1.04) : isTriton ? new THREE.Color(0x9ec4f4) : day.hemiSky.clone().lerp(new THREE.Color(0xcab6d4), 0.36),
        hemiGround: day.hemiGround.clone().multiplyScalar(isAirless ? 0.94 : 0.88),
        sunIntensity: (isAirless || isTriton) ? 2.38 : 2.18,
        hemiIntensity: isAirless ? 1.16 : isTriton ? 1.42 : 1.42,
        glow: isVacSun ? (id === 'mercury' ? 0.08 : 0.02) : Math.max(b.glow || 0.3, 0.62), flare: isVacSun ? (id === 'mercury' ? 0.20 : 0.08) : Math.min(b.flare || 0.6, 0.72),
        blueSunset: 0.0, night: 0.0,
        starOp: isAirless ? 1.0 : isGiant ? 0.50 : 0.78, horizonShade: 0.88, brightDay: isAirless ? 0.0 : 0.46, headlamp: 0.44, auroraMul: 1.05
      };
    }

    if (m === 'dusk') {
      if (id === 'mars') {
        const sd = vistaDirFromAngles(18, 5.2);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x281722),
          skyMid: new THREE.Color(0x743930),
          skyHoriz: new THREE.Color(0xcb6b4a),
          fogColor: new THREE.Color(0x9e5340),
          sunCol: new THREE.Color(0xebf9ff),
          glowCol: new THREE.Color(0x6cc2ff),
          sunLightCol: new THREE.Color(0xffbe8e),
          hemiSky: new THREE.Color(0x84add8),
          hemiGround: new THREE.Color(0x753826),
          sunIntensity: 2.08, hemiIntensity: 1.38,
          glow: 1.42, flare: 0.55, blueSunset: 1.0, night: 0.0,
          starOp: 0.34, horizonShade: 0.82, brightDay: 0.62, headlamp: 0.44, auroraMul: 1.0
        };
      }
      if (id === 'earth') {
        const sd = vistaDirFromAngles(24, 5.6);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x162452),
          skyMid: new THREE.Color(0x944060),
          skyHoriz: new THREE.Color(0xff8a44),
          fogColor: new THREE.Color(0xd26f50),
          sunCol: new THREE.Color(0xffd88e),
          glowCol: new THREE.Color(0xff743a),
          sunLightCol: new THREE.Color(0xffb468),
          hemiSky: new THREE.Color(0xe0866e),
          hemiGround: new THREE.Color(0x3e5446),
          sunIntensity: 2.24, hemiIntensity: 1.48,
          glow: 1.48, flare: 0.65, blueSunset: 0.0, night: 0.0,
          starOp: 0.32, horizonShade: 0.84, brightDay: 0.66, headlamp: 0.38, auroraMul: 1.15
        };
      }
      if (id === 'titan') {
        const sd = vistaDirFromAngles(18, 6.0);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x2c1105),
          skyMid: new THREE.Color(0x6d2f0e),
          skyHoriz: new THREE.Color(0xb45b1c),
          fogColor: new THREE.Color(0x7d3d14),
          sunCol: new THREE.Color(0xffc268),
          glowCol: new THREE.Color(0xe67422),
          sunLightCol: new THREE.Color(0xffa44c),
          hemiSky: new THREE.Color(0xa85824),
          hemiGround: new THREE.Color(0x4c2914),
          sunIntensity: 1.52, hemiIntensity: 1.14,
          glow: 1.08, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.78, brightDay: 0.0, headlamp: 0.80, auroraMul: 1.0
        };
      }
      if (id === 'venus') {
        const sd = vistaDirFromAngles(-16, 6.5);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x4a200a),
          skyMid: new THREE.Color(0xab5118),
          skyHoriz: new THREE.Color(0xff9438),
          fogColor: new THREE.Color(0xc46222),
          sunCol: new THREE.Color(0xffd482),
          glowCol: new THREE.Color(0xff9432),
          sunLightCol: new THREE.Color(0xffb65a),
          hemiSky: new THREE.Color(0xe4883a),
          hemiGround: new THREE.Color(0x62341a),
          sunIntensity: 2.00, hemiIntensity: 1.42,
          glow: 1.38, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.08, horizonShade: 0.82, brightDay: 0.58, headlamp: 0.50, auroraMul: 1.0
        };
      }
      if (id === 'exo_trappist1e') {
        const sd = vistaDirFromAngles(18, 5.4);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x16071f),
          skyMid: new THREE.Color(0x721e34),
          skyHoriz: new THREE.Color(0xf06b42),
          fogColor: new THREE.Color(0x8e333c),
          sunCol: new THREE.Color(0xff9662),
          glowCol: new THREE.Color(0xff643c),
          sunLightCol: new THREE.Color(0xff9a64),
          hemiSky: new THREE.Color(0xd87466),
          hemiGround: new THREE.Color(0x2c4a5e),
          sunIntensity: 2.26, hemiIntensity: 1.54,
          glow: 1.42, flare: 0.50, blueSunset: 0.0, night: 0.0,
          starOp: 0.58, horizonShade: 0.84, brightDay: 0.62, headlamp: 0.36, auroraMul: 1.15
        };
      }
      if (id === 'sun') {
        const sd = vistaDirFromAngles(0, 28);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x4a1204),
          skyMid: new THREE.Color(0xb8380a),
          skyHoriz: new THREE.Color(0xff7e26),
          fogColor: new THREE.Color(0xc44812),
          sunCol: new THREE.Color(0xffc966),
          glowCol: new THREE.Color(0xff6b1c),
          sunLightCol: new THREE.Color(0xffa850),
          hemiSky: new THREE.Color(0xff8e42),
          hemiGround: new THREE.Color(0x662208),
          sunIntensity: 2.0, hemiIntensity: 1.45,
          glow: 1.35, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.85, brightDay: 0.65, headlamp: 0.15, auroraMul: 1.0
        };
      }
      // Airless worlds (Moon, Mercury, Ceres), Triton & gas giants: crisp low-angle grazing sunlight
      // casting dramatic long terminator shadows while keeping terrain brightly readable!
      const az = clamp((b.az || 25) * 0.72, -36, 36);
      const isGiant = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id);
      const isAirless = AIRLESS_SURFACE_WORLDS.has(id);
      const isTriton = id === 'triton';
      const isVacSun = _isAirlessSunWorld(id, this.spec);
      const sd = vistaDirFromAngles(az, (isAirless || isTriton) ? 4.8 : 5.6);
      return {
        sunDir: sd, lightDir: sd.clone(),
        skyTop: isAirless ? new THREE.Color(0x010308) : isTriton ? new THREE.Color(0x040920) : day.skyTop.clone().multiplyScalar(isGiant ? 0.42 : 0.65).lerp(new THREE.Color(0x0b1024), 0.45),
        skyMid: isAirless ? new THREE.Color(0x02040b) : isTriton ? new THREE.Color(0x162958) : day.skyMid.clone().multiplyScalar(isGiant ? 0.55 : 0.72).lerp(new THREE.Color(0x4b2b4a), 0.38),
        skyHoriz: isAirless ? new THREE.Color(0x040712) : isTriton ? new THREE.Color(0x7c86ba) : day.skyHoriz.clone().lerp(new THREE.Color(0xd97a54), isGiant ? 0.45 : 0.34),
        fogColor: isAirless ? new THREE.Color(0x040712) : isTriton ? new THREE.Color(0x3a4870) : day.fogColor.clone().lerp(new THREE.Color(0x7c4648), 0.42),
        sunCol: new THREE.Color(isAirless ? 0xfff9ee : isTriton ? 0xfff0e4 : 0xffe0b2),
        glowCol: new THREE.Color(isAirless ? 0xe6f0ff : isTriton ? 0xa8c8ff : 0xffab66),
        sunLightCol: new THREE.Color(isAirless ? 0xfff6e8 : isTriton ? 0xffeadc : 0xffd29e),
        hemiSky: isAirless ? day.hemiSky.clone().multiplyScalar(0.98) : isTriton ? new THREE.Color(0x88b2e8) : day.hemiSky.clone().lerp(new THREE.Color(0xc47e78), 0.42),
        hemiGround: day.hemiGround.clone().multiplyScalar(isAirless ? 0.90 : 0.84),
        sunIntensity: (isAirless || isTriton) ? 2.32 : 2.04,
        hemiIntensity: isAirless ? 1.12 : isTriton ? 1.28 : 1.24,
        glow: isVacSun ? (id === 'mercury' ? 0.08 : 0.02) : Math.max(b.glow || 0.3, 0.72), flare: isVacSun ? (id === 'mercury' ? 0.20 : 0.08) : Math.min(b.flare || 0.6, 0.68),
        blueSunset: 0.0, night: 0.0,
        starOp: isAirless ? 1.0 : isGiant ? 0.64 : 0.92, horizonShade: 0.80, brightDay: isAirless ? 0.0 : 0.36, headlamp: 0.58, auroraMul: 1.1
      };
    }

    // 'night': Deep starry sky with lifted cool moonlight/planet-shine bounce (never pitch-black!) & bright EVA headlamps!
    const sunSetDir = vistaDirFromAngles((b.az || 24), -14);
    const moonKeyDir = vistaDirFromAngles((b.az || 24) + 148, 38);
    const hazyNight = id === 'titan' || id === 'venus';
    const isMars = id === 'mars';
    const isSun = id === 'sun';
    const moonKeyCol = isSun ? new THREE.Color(0xff8c42)
      : hazyNight ? new THREE.Color(0xdca670)
      : isMars ? new THREE.Color(0x96baef)
      : new THREE.Color(0xa6cbff);
    const hemiSkyCol = isSun ? new THREE.Color(0xb84c20)
      : hazyNight ? new THREE.Color(0x7c5e4a)
      : isMars ? new THREE.Color(0x5a6e98)
      : new THREE.Color(0x6489c2);
    const hemiGndCol = isSun ? new THREE.Color(0x4a1d10)
      : hazyNight ? new THREE.Color(0x422e22)
      : isMars ? new THREE.Color(0x3e2d34)
      : new THREE.Color(0x324060);
    const isAirlessNight = AIRLESS_SURFACE_WORLDS.has(id);
    return {
      sunDir: isSun ? vistaDirFromAngles(0, 14) : sunSetDir,
      lightDir: isSun ? vistaDirFromAngles(0, 32) : moonKeyDir,
      skyTop: new THREE.Color(isSun ? 0x1c0704 : hazyNight ? 0x160d0a : isAirlessNight ? 0x010206 : 0x030714),
      skyMid: new THREE.Color(isSun ? 0x451208 : hazyNight ? 0x291810 : isAirlessNight ? 0x02040a : 0x08132b),
      skyHoriz: new THREE.Color(isSun ? 0x7c2610 : hazyNight ? 0x422618 : isAirlessNight ? 0x030610 : 0x16274a),
      fogColor: new THREE.Color(isSun ? 0x5c1c0e : hazyNight ? 0x321e14 : isAirlessNight ? 0x030610 : 0x122140),
      sunCol: moonKeyCol.clone(),
      glowCol: new THREE.Color(isSun ? 0xff6a24 : 0x4268aa),
      sunLightCol: moonKeyCol,
      hemiSky: hemiSkyCol,
      hemiGround: hemiGndCol,
      sunIntensity: isSun ? 1.15 : 0.88,
      hemiIntensity: isAirlessNight ? 0.96 : 0.92, // brightly readable starlight/planetshine floor (never pitch-black!)
      glow: isSun ? 0.65 : isAirlessNight ? 0.08 : 0.14,
      flare: 0.0,
      blueSunset: 0.0,
      night: 1.0,
      starOp: (isSun || id === 'titan') ? 0.0 : isAirlessNight ? 1.0 : hazyNight ? 0.20 : 0.96,
      horizonShade: 0.44,
      brightDay: 0.22,
      headlamp: isSun ? 0.45 : 1.38,
      auroraMul: 1.35
    };
  },

  _gatherSkySyncedMats() {
    if (this._skySyncedMats) return this._skySyncedMats;
    const list = [];
    this.worldGroup.traverse(o => {
      const m = o.material;
      if (!m || !m.uniforms || m === this.skyMat || m === this.horizonMat || m === this.seaMat) return;
      const u = m.uniforms;
      if (u.uFogColor || u.uSunCol || u.uGlowCol || u.uSkyHoriz) list.push(m);
    });
    this._skySyncedMats = list;
    return list;
  },

  _applySkyState(s) {
    this.sunDir.copy(s.sunDir).normalize();
    if (this.skySun?.value) this.skySun.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0);
    GLOBAL_LIGHT_DIR.value.copy(s.lightDir).normalize();
    GLOBAL_SKY_COL.value.copy(s.hemiSky);
    GLOBAL_GROUND_COL.value.copy(s.hemiGround);

    const lb = (typeof window !== 'undefined' ? window.EngineConfig?.v?.lightBrightness : null) ?? 1;
    this._baseSunInt = s.sunIntensity;
    this._baseHemiInt = s.hemiIntensity;
    if (this.sunL.userData) this.sunL.userData.baseInt = s.sunIntensity;
    if (this.hemi.userData) this.hemi.userData.baseInt = s.hemiIntensity;
    this.sunL.position.copy(s.lightDir).normalize().multiplyScalar(100);
    this.sunL.color.copy(s.sunLightCol);
    this.sunL.intensity = s.sunIntensity * lb;
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiIntensity * lb;

    if (this.scene.background && this.scene.background.isColor) this.scene.background.copy(s.skyTop);
    if (this.scene.fog && this.scene.fog.color) this.scene.fog.color.copy(s.fogColor);

    if (this.skyMat?.uniforms) {
      const u = this.skyMat.uniforms;
      u.uTop.value.copy(s.skyTop);
      u.uMid.value.copy(s.skyMid);
      u.uHoriz.value.copy(s.skyHoriz);
      u.uSunDir.value.copy(this.sunDir);
      u.uSunCol.value.copy(s.sunCol);
      u.uGlowCol.value.copy(s.glowCol);
      u.uGlow.value = s.glow;
      if (u.uBlueSunset) u.uBlueSunset.value = s.blueSunset;
      if (u.uNight) u.uNight.value = s.night;
    }
    if (this._titanHazeMat?.uniforms?.uSunDir) {
      this._titanHazeMat.uniforms.uSunDir.value.copy(this.sunDir);
    }
    if (this._phobosMat?.uniforms) {
      this._phobosMat.uniforms.uSunDir.value.copy(this.sunDir);
      this._phobosMat.uniforms.uSkyVeil.value.copy(s.skyMid);
    }
    if (this._deimosMat?.uniforms) {
      this._deimosMat.uniforms.uSunDir.value.copy(this.sunDir);
      this._deimosMat.uniforms.uSkyVeil.value.copy(s.skyMid);
    }
    if (this.horizonMat?.uniforms) {
      const hu = this.horizonMat.uniforms;
      hu.uFog.value.copy(s.skyHoriz);
      hu.uGlow.value.copy(s.glowCol);
      hu.uGlowK.value = s.glow;
      if (hu.uShade) hu.uShade.value = s.horizonShade;
    }
    if (this.seaMat?.uniforms?.uFog) this.seaMat.uniforms.uFog.value.copy(s.skyHoriz);
    if (this.skyStars?.material) {
      if (this.skyStars.material.uniforms?.uOpacity) {
        this.skyStars.material.uniforms.uOpacity.value = s.starOp;
      } else {
        this.skyStars.material.opacity = s.starOp;
      }
      this.skyStars.visible = s.starOp > 0.01;
    }
    if (this.skyMwDome?.material?.uniforms?.uOpacity) {
      this.skyMwDome.material.uniforms.uOpacity.value = s.starOp;
      this.skyMwDome.visible = s.starOp > 0.01;
    }
    if (this.vista) this.vista.flare = s.flare;
    if (this.astronaut?.setHeadlamp) this.astronaut.setHeadlamp(s.headlamp);
    if (this.auroraMats?.length) {
      for (const a of this.auroraMats) a.mat.uniforms.uAlpha.value = a.baseAlpha * s.auroraMul;
    }

    // Keep terrain, outer horizon skirt, and instanced boulders coherently lit & fogged!
    const mats = this._gatherSkySyncedMats();
    for (const m of mats) {
      const u = m.uniforms;
      if (u.uFogColor?.value?.isColor) u.uFogColor.value.copy(s.fogColor);
      if (u.uSunCol?.value?.isColor) u.uSunCol.value.copy(s.sunLightCol).multiplyScalar(s.night > 0.5 ? 0.72 : 1.0);
      if (u.uGlowCol?.value?.isColor) u.uGlowCol.value.copy(s.glowCol);
      if (u.uSkyHoriz?.value?.isColor) u.uSkyHoriz.value.copy(s.skyHoriz);
      if (u.uBrightDay) u.uBrightDay.value = s.brightDay;
    }
  },

  setSkyTime(mode = 'day', opts = {}) {
    if (!this.active) return this.skyTimeMode || 'day';
    const norm = mode === 'sunset' ? 'dusk' : mode;
    const valid = (norm === 'dawn' || norm === 'day' || norm === 'dusk' || norm === 'night') ? norm : 'day';
    this.skyTimeMode = valid;
    const from = this._skyCurrent ? this._cloneSkyState(this._skyCurrent) : this._cloneSkyState(this._captureDaySkyState());
    const to = this._getSkyTimePreset(valid);
    if (opts && opts.instant) {
      this._skyTransition = null;
      this._skyCurrent = to;
      this._applySkyState(to);
    } else {
      this._skyTransition = { from, to, t: 0, dur: opts?.dur || 0.85 };
    }
    // Smooth one-shot camera pan toward the low Sun on dusk/sunset so Mars's Blue Sunset frames immediately!
    if (valid === 'dusk' && !opts?.noPan) {
      this.turnTowardSun?.(to.sunDir, { instant: !!opts?.instant });
    }
    if ((valid === 'dusk' || valid === 'night') && this._skyEvents) {
      this._skyEvents.nextTimer = Math.min(this._skyEvents.nextTimer, 3.6 + Math.random() * 2.4);
    }
    this._syncSkyTimeBtn?.();
    const skyBtn = typeof document !== 'undefined' ? document.getElementById('btn-eva-sky') : null;
    if (skyBtn) {
      const ico = valid === 'dawn' ? '🌅' : valid === 'dusk' ? '🌇' : valid === 'night' ? '☾' : '☀';
      const lbl = valid === 'dawn' ? 'Dawn' : valid === 'dusk' ? 'Dusk' : valid === 'night' ? 'Night' : 'Day';
      if (skyBtn.classList.contains('icon-only')) {
        skyBtn.innerHTML = `<span aria-hidden="true">${ico}</span>`;
      } else {
        skyBtn.innerHTML = `<span>${ico} ${lbl}</span>`;
      }
      skyBtn.setAttribute('aria-label', `Cycle time of day · ${lbl}`);
      skyBtn.title = `Cycle time of day · ${lbl} (T)`;
    }
    return valid;
  },

  cycleSkyTime() {
    if (!this.active) return this.skyTimeMode || 'day';
    const order = ['dawn', 'day', 'dusk', 'night'];
    const curMode = this.skyTimeMode === 'sunset' ? 'dusk' : (this.skyTimeMode || 'day');
    const cur = order.indexOf(curMode);
    const next = order[(cur + 1) % order.length];
    this.setSkyTime(next);
    audio?.tick?.();
    if (typeof showBanner === 'function') {
      const msg = next === 'dawn'
        ? (this.bodyId === 'mars'
          ? '🌅 <b>Martian Rose Dawn</b> · Crisp long morning shadows across basalt plains'
          : this.bodyId === 'titan'
            ? '🌅 <b>Titan Amber Dawn</b> · Soft sunlight filtering through dense methane haze'
            : '🌅 <b>Planetary Dawn</b> · Cool rose-gold horizon &amp; crisp morning mist')
        : next === 'dusk'
          ? (this.bodyId === 'mars'
            ? '🌇 <b>Martian Blue Sunset</b> · Fine red dust Mie-scatters blue light around the low Sun'
            : this.bodyId === 'titan'
              ? '🌇 <b>Titan Amber Twilight</b> · Low Sun warming dense golden hydrocarbon haze'
              : this.bodyId === 'exo_trappist1e'
                ? '🌇 <b>TRAPPIST-1e Crimson Dusk</b> · Warm red-dwarf golden hour across island horizons'
                : this.bodyId === 'triton'
                  ? '🌇 <b>Triton Sapphire Terminator</b> · Low-angle sunlight &amp; Neptune-shine across cantaloupe ice'
                  : AIRLESS_SURFACE_WORLDS.has(this.bodyId)
                    ? '🌇 <b>Airless Terminator Light</b> · Crisp grazing Sun casting long dramatic crater shadows'
                    : '🌇 <b>Golden Twilight</b> · Warm low-angle sunlight &amp; long dramatic shadows')
          : next === 'night'
            ? '☾ <b>Starlit Night</b> · EVA twin headlamps active'
            : '☀ <b>Planetary Daylight</b>';
      showBanner(msg, 2.4);
    }
    return next;
  },

  _stepSkyTransition(dt) {
    const tr = this._skyTransition;
    if (!tr) return;
    tr.t = Math.min(tr.dur, tr.t + dt);
    const u = tr.t / tr.dur;
    const k = u * u * (3 - 2 * u);
    const a = tr.from, b = tr.to;
    const cur = this._skyCurrent || (this._skyCurrent = this._cloneSkyState(a));
    cur.sunDir.copy(a.sunDir).lerp(b.sunDir, k).normalize();
    cur.lightDir.copy(a.lightDir).lerp(b.lightDir, k).normalize();
    cur.skyTop.copy(a.skyTop).lerp(b.skyTop, k);
    cur.skyMid.copy(a.skyMid).lerp(b.skyMid, k);
    cur.skyHoriz.copy(a.skyHoriz).lerp(b.skyHoriz, k);
    cur.fogColor.copy(a.fogColor).lerp(b.fogColor, k);
    cur.sunCol.copy(a.sunCol).lerp(b.sunCol, k);
    cur.glowCol.copy(a.glowCol).lerp(b.glowCol, k);
    cur.sunLightCol.copy(a.sunLightCol).lerp(b.sunLightCol, k);
    cur.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, k);
    cur.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, k);
    cur.sunIntensity = lerp(a.sunIntensity, b.sunIntensity, k);
    cur.hemiIntensity = lerp(a.hemiIntensity, b.hemiIntensity, k);
    cur.glow = lerp(a.glow, b.glow, k);
    cur.flare = lerp(a.flare, b.flare, k);
    cur.blueSunset = lerp(a.blueSunset, b.blueSunset, k);
    cur.night = lerp(a.night, b.night, k);
    cur.starOp = lerp(a.starOp, b.starOp, k);
    cur.horizonShade = lerp(a.horizonShade, b.horizonShade, k);
    cur.brightDay = lerp(a.brightDay, b.brightDay, k);
    cur.headlamp = lerp(a.headlamp, b.headlamp, k);
    cur.auroraMul = lerp(a.auroraMul, b.auroraMul, k);
    this._applySkyState(cur);
    if (u >= 1) this._skyTransition = null;
  },

  _updateAlienWeather(dt, t) {
    const w = this.alienWeather;
    if (!w) return;
    const arr = w.posAttr.array;
    const seeds = w.seeds;
    const n = w.count;
    const halfW = w.boxW * 0.5;
    const cx = this.pos?.x || 0;
    const cz = this.pos?.z || 0;
    const baseY = (this.pos?.y || 0) - 2.0;
    const maxY = baseY + w.boxH;

    const wrap = (v, c) => {
      let d = v - c;
      if (d > halfW || d < -halfW) d = ((((d + halfW) % w.boxW) + w.boxW) % w.boxW) - halfW;
      return c + d;
    };

    if (w.kind === 'mars_dust') {
      // Swirling Martian wind-driven dust + subtle localized dust-devil vortex eddies
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const swirl = (i % 5 === 0) ? 1.0 : 0.35;
        const ang = t * (1.8 + sp * 1.4) + ph;
        const vx = 3.2 * sp + Math.cos(ang) * 1.9 * swirl;
        const vz = 1.2 * sp + Math.sin(ang) * 1.9 * swirl;
        const x = wrap(arr[i * 3] + vx * dt, cx);
        let y = arr[i * 3 + 1] + (Math.sin(t * 1.45 + ph) * 0.52 + (i % 5 === 0 ? 0.55 * sp : 0)) * dt;
        const z = wrap(arr[i * 3 + 2] + vz * dt, cz);
        if (y < baseY + 0.3) y = maxY - 0.5; else if (y > maxY) y = baseY + 0.6;
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'titan_rain') {
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + (0.72 + Math.sin(t * 0.5 + ph) * 0.25) * dt, cx);
        let y = arr[i * 3 + 1] - (2.1 + sp * 1.1) * dt;
        const z = wrap(arr[i * 3 + 2] + 0.32 * dt, cz);
        if (y < baseY || y > maxY + 2) y = maxY - (seeds[i * 2] * 2.0);
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'ice_snow') {
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + Math.sin(t * 1.05 + ph) * 0.68 * sp * dt, cx);
        let y = arr[i * 3 + 1] - (0.72 + sp * 0.42) * dt;
        const z = wrap(arr[i * 3 + 2] + Math.cos(t * 0.88 + ph) * 0.68 * sp * dt, cz);
        if (y < baseY || y > maxY + 2) y = maxY - (seeds[i * 2] * 2.0);
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'earth_motes') {
      const nightK = this._skyCurrent ? this._skyCurrent.night : (this.skyTimeMode === 'night' ? 1 : 0);
      w.mat.color.copy(w.baseCol).lerp(w.nightCol, nightK);
      w.mat.opacity = w.baseOp * (nightK > 0.3 ? (0.78 + 0.28 * Math.sin(t * 3.1)) : 0.85);
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + (0.52 * sp + Math.sin(t * 0.9 + ph) * 0.45) * dt, cx);
        let y = arr[i * 3 + 1] + Math.sin(t * 1.4 + ph * 1.7) * 0.36 * dt;
        const z = wrap(arr[i * 3 + 2] + Math.cos(t * 0.8 + ph) * 0.42 * dt, cz);
        if (y < baseY + 0.5) y = maxY - 1.0; else if (y > maxY) y = baseY + 0.8;
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    }
    w.posAttr.needsUpdate = true;
  },

  updateVista(dt, t) {
    return this._updateSky(dt, t);
  },

  // Per-frame sky motion: Phobos transit, lightning, sky-time blend & alien weather.
  _updateSky(dt, t) {
    if (!this._dayLightingApplied) {
      this._dayLightingApplied = true;
      if (this.bodyId === 'titan' && (this.skyTimeMode || 'day') === 'day') {
        // Warm suit headlamps pop gently through Titan's dim amber twilight haze
        this.astronaut?.setHeadlamp?.(0.68);
        if (this._daySnap) this._daySnap.headlamp = 0.68;
        if (this._skyCurrent) this._skyCurrent.headlamp = 0.68;
      }
    }
    if (this.phobos) {
      // Phobos rises in the west and crosses high across Mars's upper sky every ~50 s.
      const ph = this.phobos;
      ph.t = (ph.t + dt / 50) % 1;
      const a = -1.15 + ph.t * 2.30;
      ph.mesh.position.set(Math.sin(a) * 190, 32 + Math.cos(a) * 30, -242 + Math.abs(Math.sin(a)) * 38);
      ph.mesh.rotation.y += dt * 0.16;
      if (this._phobosMat?.uniforms?.uSunDir) this._phobosMat.uniforms.uSunDir.value.copy(this.sunDir);
    }
    if (this.lightningT !== undefined && this.skyMat) {
      this.lightningT -= dt;
      let f = 0;
      if (this.lightningT < 0) { this.lightningT = 2.5 + Math.random() * 5; this.flashT = 0.35; }
      if (this.flashT > 0) { this.flashT -= dt; f = Math.max(0, this.flashT / 0.35) * (Math.random() < 0.5 ? 1 : 0.3); }
      this.skyMat.uniforms.uFlash.value = f;
      if (this.seaMat) this.seaMat.uniforms.uFlash.value = f;
    }
    if (this._moonEarthSun && this._moonEarthPos) {
      this._computeMoonEarthSunDir(this._moonEarthPos, this._moonEarthSun.value);
    }
    if (this.skyStars?.userData?.trueSkyStars && this.bodyId !== 'haumea') {
      const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
      const curJd = (clk && typeof clk.jd === 'number') ? clk.jd : null;
      if (curJd !== null && (this._lastSkyJd == null || Math.abs(curJd - this._lastSkyJd) > 5e-5)) {
        this._lastSkyJd = curJd;
        this._surfaceSkyMat4 = _surfaceSkyMatrix(this.bodyId, this._surfaceSkyMat4 || new THREE.Matrix4());
        this.skyStars.matrix.copy(this._surfaceSkyMat4);
        this.skyStars.matrixWorldNeedsUpdate = true;
        if (this.skyMwDome) this.skyMwDome.quaternion.setFromRotationMatrix(this._surfaceSkyMat4);
      }
    }
    this._stepSkyTransition(dt);
    this._updateAlienWeather(dt, t);
    this._updateSkyEvents(dt, t);
  },

  // Bake sun shadows (heightfield ray march) and cavity AO into a per-vertex
  // shade so landmarks cast long dramatic shadows across the plains.
  _bakeTerrainLight(geo, size, segs) {
    const pos = geo.attributes.position;
    const n = segs + 1;
    const H = new Float32Array(n * n);
    for (let i = 0; i < pos.count; i++) H[i] = pos.getY(i);
    const cell = size / segs;
    const sample = (x, z) => {
      const fx = clamp((x + size / 2) / cell, 0, segs - 0.001), fz = clamp((z + size / 2) / cell, 0, segs - 0.001);
      const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
      const a = H[iz * n + ix], b = H[iz * n + ix + 1], c = H[(iz + 1) * n + ix], d = H[(iz + 1) * n + ix + 1];
      return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
    };
    const L = this.sunDir;
    const hl = Math.hypot(L.x, L.z) || 1;
    const sx = L.x / hl, sz = L.z / hl, slope = L.y / hl;
    const shade = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = H[i], z = pos.getZ(i);
      let lit = 1, dist = 1.2;
      if (Math.abs(x) < 140 && Math.abs(z) < 140) {
        for (let s = 0; s < 22 && lit > 0.02; s++) {
          const hh = sample(x + sx * dist, z + sz * dist) - (y + slope * dist + 0.25);
          if (hh > 0) lit = Math.min(lit, clamp(1 - hh / (0.6 + dist * 0.06), 0, 1));
          dist *= 1.22;
        }
      }
      const avg = (sample(x + 3, z) + sample(x - 3, z) + sample(x, z + 3) + sample(x, z - 3)) * 0.25;
      const ao = clamp(1 - (avg - y) * 0.095, 0.68, 1.08);
      shade[i] = lit * 0.65 + 0.35;
      shade[i] = shade[i] * ao;
    }
    geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  }
});

// Cleanly dismiss atmospheric discovery badge & Titan haze uniform ref on surface exit
const _origSurfaceExitV7 = PlanetSurfaceWorld.prototype.exit;
PlanetSurfaceWorld.prototype.exit = function () {
  if ((this.bodyId === 'exo_trappist1e' || this.bodyId === 'exo_proxima_b' || this.bodyId === 'exo_kepler186f') && typeof window !== 'undefined' && window.TRUE_SKY) {
    const prev = this._prevTrueSkyStar || 'sol';
    if (prev === 'sol') window.TRUE_SKY.resetObserverToSol?.();
    else window.TRUE_SKY.setObserverStar?.(prev);
  }
  this._prevTrueSkyStar = null;
  this._lastSkyJd = null;
  this.skyDome = null;
  this.skyStars = null;
  this.skyMwDome = null;
  this._titanHazeShell = null;
  this._pinpointSun = null;
  this._giantSunSprite = null;
  this._surfaceSkyMat4 = null;
  this._titanHazeMat = null;
  this._moonEarthSun = null;
  this._moonEarthPos = null;
  this._phobosMat = null;
  this._deimosMat = null;
  this._dayLightingApplied = false;
  this._skyEvents = null;
  this._horizonPeakAmp = 20;
  this._surfaceTags = [];
  if (this.scene) this.scene.onBeforeRender = () => {};
  this._syncAtmoBadge?.(false);
  return _origSurfaceExitV7.call(this);
};
