// ============================================================================
// 18-v6-living-cosmos.js — Solar System Odyssey v6.0 Living Cosmos Engine
//   1. Real-Date Keplerian Ephemeris (J2000.0): accurate heliocentric longitudes
//      for all 8 planets, major belt/Kuiper/Oort dwarf worlds, and lunar phase
//   2. Real Moon-Cast Eclipse Shadows (Earth + Jupiter's Galilean moons) and
//      one-click watchEclipse('earth' | 'jupiter') dynamic umbra transit camera
//   3. Dynamic Solar Flares, reusable expanding CME Plasma Wave (140 -> 4200 u),
//      and 3D Animated Polar Aurora Curtains on Earth, Jupiter, and Saturn
// ============================================================================

const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86400000;
const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

// J2000.0 (2000-01-01 12:00 TT) heliocentric orbital elements:
// L0 = mean longitude at J2000 (deg), n = mean motion (deg/day),
// e = orbital eccentricity, wBar = longitude of perihelion (deg).
const KEPLER_J2000 = {
  mercury:  { L0: 252.250906, n: 4.09233445, e: 0.205630, wBar:  77.456119 },
  venus:    { L0: 181.979801, n: 1.60213034, e: 0.006772, wBar: 131.563703 },
  earth:    { L0: 100.466457, n: 0.98560911, e: 0.016709, wBar: 102.937348 },
  mars:     { L0: 355.433000, n: 0.52403295, e: 0.093401, wBar: 336.060234 },
  vesta:    { L0: 235.150000, n: 0.27154400, e: 0.088740, wBar: 255.049000 },
  ceres:    { L0: 161.420000, n: 0.21407800, e: 0.075820, wBar: 153.926000 },
  pallas:   { L0:   6.930000, n: 0.21347500, e: 0.230900, wBar: 123.130000 },
  hygiea:   { L0: 247.500000, n: 0.17694000, e: 0.112500, wBar: 236.200000 },
  jupiter:  { L0:  34.351519, n: 0.08309121, e: 0.048498, wBar:  14.331207 },
  saturn:   { L0:  50.077444, n: 0.03345965, e: 0.055546, wBar:  93.057237 },
  chiron:   { L0: 234.600000, n: 0.01944000, e: 0.379000, wBar: 188.900000 },
  chariklo: { L0: 193.200000, n: 0.01564000, e: 0.172000, wBar: 182.600000 },
  uranus:   { L0: 314.055005, n: 0.01173079, e: 0.046381, wBar: 173.005291 },
  neptune:  { L0: 304.348665, n: 0.00598183, e: 0.008988, wBar:  48.120276 },
  pluto:    { L0: 238.928810, n: 0.00397557, e: 0.248808, wBar: 224.066760 },
  orcus:    { L0: 147.800000, n: 0.00401900, e: 0.227000, wBar: 141.700000 },
  haumea:   { L0: 196.400000, n: 0.00348130, e: 0.195000, wBar:   1.100000 },
  quaoar:   { L0: 249.400000, n: 0.00342200, e: 0.039000, wBar: 344.200000 },
  makemake: { L0: 174.500000, n: 0.00321870, e: 0.161000, wBar:  14.400000 },
  eris:     { L0:  20.500000, n: 0.00176300, e: 0.436000, wBar: 187.590000 },
  gonggong: { L0: 318.200000, n: 0.00177900, e: 0.503000, wBar: 304.100000 },
  sedna:    { L0:  93.283000, n: 0.00008646, e: 0.849600, wBar:  95.700000 }
};

const GALILEAN_ECLIPSERS = ['io', 'europa', 'ganymede'];

const LIVING_COSMOS_PRESET_DATES = [
  { id: 'apollo11', date: '1969-07-20', label: 'Apollo 11 Landing' },
  { id: 'voyager2', date: '1977-08-20', label: 'Voyager 2 Grand Tour' },
  { id: 'eclipse24', date: '2024-04-08', label: 'Total Solar Eclipse' },
  { id: 'halley61', date: '2061-07-28', label: 'Halley’s Comet Return' }
];

const AURORA_CONFIGS = [
  // Earth: emerald green base rising to luminous violet crown
  { id: 'earth',   bot: 0x22ff96, top: 0x9b5cff, seed: 1.3, defaultOrbitR: 814 },
  // Jupiter: electric cyan-ultraviolet polar ovals
  { id: 'jupiter', bot: 0x24e8ff, top: 0x7c4dff, seed: 4.7, defaultOrbitR: 1892 },
  // Saturn: soft sapphire-blue base to shimmering magenta crown
  { id: 'saturn',  bot: 0x4ca8ff, top: 0xe85cff, seed: 8.1, defaultOrbitR: 2420 }
];

function _lcMarkShared(obj) {
  return typeof markShared === 'function' ? markShared(obj) : obj;
}

function _lcSolveKeplerLon(el, daysSinceJ2000) {
  const L = (el.L0 + el.n * daysSinceJ2000) * DEG_TO_RAD;
  const wBar = el.wBar * DEG_TO_RAD;
  let M = (L - wBar) % TWO_PI;
  if (M > Math.PI) M -= TWO_PI;
  else if (M < -Math.PI) M += TWO_PI;
  const e = el.e || 0;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 5; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / Math.max(fp, 0.05);
  }
  const nu = 2 * Math.atan2(
    Math.sqrt(1 + e) * Math.sin(E * 0.5),
    Math.sqrt(1 - e) * Math.cos(E * 0.5)
  );
  let lon = (wBar + nu) % TWO_PI;
  if (lon < 0) lon += TWO_PI;
  return lon;
}

function _lcLunarElongationRad(daysSinceJ2000) {
  // Mean elongation D of the Moon from the Sun (0 = New Moon / Solar Eclipse, PI = Full Moon)
  const Ddeg = 297.8501921 + 12.19074912 * daysSinceJ2000;
  const MmRad = (134.9633964 + 13.06499295 * daysSinceJ2000) * DEG_TO_RAD;
  const Drad = (Ddeg + 6.289 * Math.sin(MmRad)) * DEG_TO_RAD;
  let a = Drad % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

function _lcParseDateInput(input) {
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    const y = input.getFullYear();
    const m = input.getMonth() + 1;
    const d = input.getDate();
    const pad4 = n => (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(4, '0');
    const pad2 = n => String(n).padStart(2, '0');
    return {
      dateStr: `${pad4(y)}-${pad2(m)}-${pad2(d)}`,
      utcMs: input.getTime()
    };
  }
  const raw = String(input || '').trim();
  const match = raw.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  if (!Number.isFinite(y) || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(2000, m - 1, d, 12, 0, 0));
  dt.setUTCFullYear(y);
  if (Number.isNaN(dt.getTime())) return null;
  const pad4 = n => (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(4, '0');
  const pad2 = n => String(n).padStart(2, '0');
  return {
    dateStr: `${pad4(y)}-${pad2(m)}-${pad2(d)}`,
    utcMs: dt.getTime()
  };
}

class LivingCosmosController {
  constructor() {
    this.world = null;
    this.scene = null;
    this.initialized = false;

    // Ephemeris state
    this.currentDateStr = 'LIVE';
    this.isRealDate = false;
    this.PRESET_DATES = LIVING_COSMOS_PRESET_DATES;

    // 3D Polar Auroras: Map<bodyId, { bodyId, mat, north, south, boost, defaultOrbitR }>
    this.auroras = new Map();
    this._auroraGeo = null;

    // Reusable CME Plasma Wave & Solar Prominence Flash (zero GPU leaks)
    this.cmeActive = false;
    this.cmeRadius = 0;
    this.cmeElapsed = 0;
    this.cmeDuration = 14.0;
    this.cmeStartR = 140;
    this.cmeMaxR = 4200;
    this.cmeHits = new Set();
    this.cmeShell = null;
    this.cmeMat = null;
    this.cmeArcGroup = null;
    this.cmeArcMat = null;
    this._cmeArcGeoA = null;
    this._cmeArcGeoB = null;
    this.flareFlash = null;
    this.flareFlashMat = null;
    this._cmeGeo = null;

    // Active eclipse watch slow-glide helper (non-destructive, clears automatically)
    this._eclipseWatch = null;
    this._localTime = null;

    // Scratch vectors (zero per-frame allocations)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
  }

  init(world, scene) {
    if (!world || !scene) return this;
    if (this.initialized && this.world === world && this.scene === scene) return this;
    this.world = world;
    this.scene = scene;
    this.initialized = true;

    this._buildAuroras();
    this._buildCmeWave();
    this._updateEclipseShadows(world);
    return this;
  }

  // --------------------------------------------------------------------------
  // 1. Real-Date Keplerian Ephemeris
  // --------------------------------------------------------------------------
  getEphemerisAngle(bodyId, dateInput) {
    const parsed = _lcParseDateInput(dateInput);
    if (!parsed) return null;
    const days = (parsed.utcMs - J2000_UTC_MS) / MS_PER_DAY;
    if (bodyId === 'moon') {
      const earthAng = _lcSolveKeplerLon(KEPLER_J2000.earth, days);
      return (earthAng + Math.PI + _lcLunarElongationRad(days)) % TWO_PI;
    }
    const el = KEPLER_J2000[bodyId];
    return el ? _lcSolveKeplerLon(el, days) : null;
  }

  setToday(silent = false) {
    return this.setRealDate(new Date(), { silent, isToday: true });
  }

  setRealDate(dateInput, opts = {}) {
    const w = this.world || (typeof world !== 'undefined' ? world : null);
    if (!w) return false;
    if (!this.initialized && w.scene) this.init(w, w.scene);

    const parsed = _lcParseDateInput(dateInput);
    if (!parsed) return false;

    const days = (parsed.utcMs - J2000_UTC_MS) / MS_PER_DAY;
    this.currentDateStr = parsed.dateStr;
    this.isRealDate = true;
    this._eclipseWatch = null;

    // Remember orbited planet's previous position so an orbiting ship rides along smoothly
    const orbId = (typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot.target?.kind === 'world')
      ? orbitPilot.target.id : null;
    const orbRec = orbId ? w.bodies.get(orbId) : null;
    const trackOrb = !!(orbRec && typeof G !== 'undefined' && G.pos);
    if (trackOrb) this._v3.copy(orbRec.worldPos);

    // Compute & apply heliocentric Keplerian angles for every cataloged body
    const angles = {};
    for (const [id, el] of Object.entries(KEPLER_J2000)) {
      const rec = w.bodies.get(id);
      if (!rec || !rec.orbitR) continue;
      const ang = _lcSolveKeplerLon(el, days);
      angles[id] = ang;
      rec.angle = ang;
      rec.group.position.set(Math.cos(ang) * rec.orbitR, 0, Math.sin(ang) * rec.orbitR);
      rec.worldPos.copy(rec.group.position);
    }

    // Set Moon lunar phase relative to Earth-Sun line & refresh all moons' worldPos
    const earth = w.bodies.get('earth');
    const moon = w.bodies.get('moon');
    if (earth && moon) {
      const lunarAng = (earth.angle + Math.PI + _lcLunarElongationRad(days)) % TWO_PI;
      angles.moon = lunarAng;
      moon.angle = lunarAng;
      moon.group.position.set(Math.cos(lunarAng) * moon.dist, 0, Math.sin(lunarAng) * moon.dist);
      moon.worldPos.set(
        earth.worldPos.x + moon.group.position.x,
        earth.worldPos.y + moon.group.position.y,
        earth.worldPos.z + moon.group.position.z
      );
    }

    for (const m of (w.moons || [])) {
      if (m === moon) continue;
      const par = w.bodies.get(m.parentId);
      if (!par) continue;
      m.worldPos.set(
        par.worldPos.x + m.group.position.x,
        par.worldPos.y + m.group.position.y,
        par.worldPos.z + m.group.position.z
      );
    }

    // Keep Jupiter & Neptune L4/L5 Trojan swarms locked at ±60°
    const jup = w.bodies.get('jupiter');
    if (jup && w.trojanL4 && w.trojanL5) {
      w.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
      w.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
    }
    const nep = w.bodies.get('neptune');
    if (nep && w.nepTrojanL4 && w.nepTrojanL5) {
      w.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
      w.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
    }

    // Keep player ship anchored to orbited world if currently in OrbitPilot
    if (trackOrb) {
      this._v1.copy(orbRec.worldPos).sub(this._v3);
      G.pos.add(this._v1);
      G.alt = G.pos.y;
      G.camReady = false;
    }

    // Align planetary orbital bases
    if (typeof G !== 'undefined' && Array.isArray(G.bases)) {
      for (const b of G.bases) {
        const p = w.getBasePositionForBody(b.bodyId, 0);
        if (p && b.root) b.root.position.copy(p);
      }
    }

    // Snap planet-bound cosmic signatures (ISS, JWST, Hubble, Juno, Gateway, etc.)
    if (typeof signatures !== 'undefined' && signatures?.update) {
      signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
    }

    // Refresh eclipse shadows immediately (so historic eclipse dates like 2024-04-08 cast shadows on frame 0!)
    this._updateEclipseShadows(w);

    // Sync SolarExtras date label & calm ultra-fast orrery rate so date alignment stays readable
    if (typeof solarExtras !== 'undefined' && solarExtras) {
      if (solarExtras.timeRate > 5) solarExtras.setTimeRate(1, true);
      solarExtras.dateLabel = this.currentDateStr;
      solarExtras._syncEraUi?.();
    }

    if (!opts.silent) {
      if (typeof audio !== 'undefined') audio?.tick?.();
      const preset = LIVING_COSMOS_PRESET_DATES.find(p => p.date === this.currentDateStr);
      const tag = opts.isToday
        ? `Today’s Real Sky · ${this.currentDateStr}`
        : preset ? `${preset.label} · ${this.currentDateStr}` : `Real Sky · ${this.currentDateStr}`;
      if (typeof showBanner === 'function') {
        showBanner(`<b>${tag}</b> · Planets aligned to true Keplerian longitudes`, 4.0);
      }
    }

    return { dateStr: this.currentDateStr, daysSinceJ2000: days, angles };
  }

  // --------------------------------------------------------------------------
  // 2. Real Moon-Cast Eclipse Shadows & One-Click watchEclipse()
  // --------------------------------------------------------------------------
  _updateEclipseShadows(w) {
    if (!w || !w.bodies) return;

    // Earth <- Moon live eclipse shadow (surface + cloud shell)
    const earth = w.bodies.get('earth');
    const moon = w.bodies.get('moon');
    if (earth && moon) {
      const mx = earth.worldPos.x + moon.group.position.x;
      const my = earth.worldPos.y + moon.group.position.y;
      const mz = earth.worldPos.z + moon.group.position.z;
      moon.worldPos.set(mx, my, mz);
      const uE = earth.mesh?.material?.uniforms?.uEclipse;
      if (uE) uE.value.set(mx, my, mz, moon.radius);
      const uC = earth.cloudMesh?.material?.uniforms?.uEclipse;
      if (uC) uC.value.set(mx, my, mz, moon.radius);
    }

    // Jupiter <- closest sunward Galilean moon (Io, Europa, or Ganymede)
    const jup = w.bodies.get('jupiter');
    const uJ = jup?.mesh?.material?.uniforms?.uEclipse;
    if (jup && uJ) {
      const jx = jup.worldPos.x, jy = jup.worldPos.y, jz = jup.worldPos.z;
      const jLen = Math.hypot(jx, jy, jz);
      let best = null;
      let bestPerpSq = Infinity;
      if (jLen > 1e-3) {
        const sx = -jx / jLen, sy = -jy / jLen, sz = -jz / jLen;
        for (let i = 0; i < GALILEAN_ECLIPSERS.length; i++) {
          const m = w.bodies.get(GALILEAN_ECLIPSERS[i]);
          if (!m) continue;
          const rx = m.group.position.x, ry = m.group.position.y, rz = m.group.position.z;
          m.worldPos.set(jx + rx, jy + ry, jz + rz);
          const proj = rx * sx + ry * sy + rz * sz;
          if (proj <= 0) continue; // moon is on Jupiter's night side
          const rSq = rx * rx + ry * ry + rz * rz;
          const perpSq = Math.max(0, rSq - proj * proj);
          if (perpSq < bestPerpSq) {
            bestPerpSq = perpSq;
            best = m;
          }
        }
      }
      if (best) uJ.value.set(best.worldPos.x, best.worldPos.y, best.worldPos.z, best.radius);
      else uJ.value.set(0, 0, 0, 0);
    }
  }

  watchEclipse(target = 'earth') {
    const w = this.world || (typeof world !== 'undefined' ? world : null);
    if (!w) return false;
    if (!this.initialized && w.scene) this.init(w, w.scene);

    const bodyId = target === 'jupiter' ? 'jupiter' : 'earth';
    const moonId = bodyId === 'jupiter' ? 'io' : 'moon';
    const planet = w.bodies.get(bodyId);
    const moon = w.bodies.get(moonId);
    if (!planet || !moon) return false;

    // Ensure active roam spaceflight (exit surface, star chart, warp, orbit pilot, station inspect)
    if (typeof G !== 'undefined') {
      if (G.state !== 'run') return false;
      if (G.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
      if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }
      if (G.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
      if (typeof clearAutopilot === 'function') clearAutopilot();
      if (typeof clearTapFly === 'function') clearTapFly();
      if (typeof warpDrive !== 'undefined') warpDrive.cancel?.();
      if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true);
    }

    // Resume normal 1× time flow if paused or racing too fast so the umbra glides smoothly
    if (typeof solarExtras !== 'undefined' && solarExtras) {
      if (solarExtras.timeRate === 0 || solarExtras.timeRate > 5) solarExtras.setTimeRate(1, true);
    }

    // Align moon directly on Sun-Planet line with a 0.06 rad angular lead so the
    // dark umbra shadow sweeps dynamically across the sunlit oceans/clouds!
    const px = planet.worldPos.x, py = planet.worldPos.y, pz = planet.worldPos.z;
    const sunAng = Math.atan2(-pz, -px);
    const dirSign = (moon.orbitSpeed || 0.36) >= 0 ? 1 : -1;
    moon.angle = sunAng - dirSign * 0.06;
    moon.group.position.set(Math.cos(moon.angle) * moon.dist, 0, Math.sin(moon.angle) * moon.dist);
    moon.worldPos.set(px + moon.group.position.x, py + moon.group.position.y, pz + moon.group.position.z);
    if (typeof signatures !== 'undefined' && signatures?.update) {
      signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
    }

    // Apply eclipse shadow uniform immediately for frame 0
    this._updateEclipseShadows(w);

    // Gentle 10-second cinematic eclipse glide so the umbra sweeps luxuriously across the disc
    this._eclipseWatch = { bodyId, moonId, timer: 10.0 };

    // Compute Sun-side framing vantage showing BOTH the occluding moon and the dark umbra on the planet
    const toSun = this._v1.set(-px, 0, -pz);
    if (toSun.lengthSq() < 1e-4) toSun.set(1, 0, 0);
    else toSun.normalize();
    // Side vector perpendicular to Sun-Planet line in the ecliptic plane
    const side = this._v2.set(-toSun.z, 0, toSun.x);

    const isJup = bodyId === 'jupiter';
    // Sit clearly off to the side flank (sideOff = 38) behind the Moon's orbit so the Moon
    // stays neatly framed on the right third while Earth's sunlit disc & umbra stay 100% UNBLOCKED!
    const sunOff = isJup ? (moon.dist + 34) : (moon.dist + 34);
    const sideOff = isJup ? 46 : 38;
    const upOff = isJup ? 12 : 10;
    const lookBias = isJup ? 0.16 : 0.14;

    if (typeof G !== 'undefined' && G.pos) {
      // Park player ship cleanly on the sunlit flank so releasing to manual flight has zero jump
      G.pos.set(
        px + toSun.x * (sunOff + 8) + side.x * (sideOff + 6),
        py + upOff + 2,
        pz + toSun.z * (sunOff + 8) + side.z * (sideOff + 6)
      );
      G.alt = G.pos.y;
      G.speed = 0;
      G.yawVel = 0;
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
      }

      // Aim fallback camera cleanly between planet and eclipsing moon
      const aim = this._v3.set(
        px * (1 - lookBias) + moon.worldPos.x * lookBias,
        py * (1 - lookBias) + moon.worldPos.y * lookBias,
        pz * (1 - lookBias) + moon.worldPos.z * lookBias
      );
      G.heading = Math.atan2(px - G.pos.x, pz - G.pos.z);
      const dx = G.pos.x - aim.x;
      const dy = G.pos.y - aim.y;
      const dz = G.pos.z - aim.z;
      const horiz = Math.max(1, Math.hypot(dx, dz));
      G.camAz = Math.atan2(dx, dz);
      G.camEl = clamp(Math.atan2(dy, horiz), -0.5, 0.5);
      G.camDist = isJup ? 6.4 : 5.4;
      G.camAzVel = 0;
      G.camElVel = 0;
      G.camFollowSoft = false;
      G.camReady = false;

      if (typeof ship !== 'undefined' && ship?.root) {
        ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
        ship.setPilotVisible?.(true);
        ship.root.position.copy(G.pos);
        ship.root.rotation.set(0, G.heading, 0);
      }
      if (typeof astronaut !== 'undefined' && astronaut?.root) astronaut.root.visible = false;
      if (typeof selectTarget === 'function') selectTarget('world', bodyId, true);
      if (typeof updateControlVisibility === 'function') updateControlVisibility();
    }

    // Hero Framing via CameraDirector: ship hidden (shipAlpha: 0), dynamic side-flank vantage
    // showing BOTH the eclipsing moon on the right third AND the crisp dark umbra 100% unblocked
    if (typeof window !== 'undefined' && window.CameraDirector && typeof window.CameraDirector.frame === 'function') {
      const ctrl = this;
      const rP = planet.radius || (isJup ? 31.2 : 12.07);
      const syncEclipseShipPose = (tangential = false) => {
        if (typeof G === 'undefined' || !G.pos) return;
        const p = planet.worldPos;
        const ts = ctrl._v1.set(-p.x, 0, -p.z);
        if (ts.lengthSq() < 1e-4) ts.set(1, 0, 0);
        else ts.normalize();
        const sd = ctrl._v2.set(-ts.z, 0, ts.x);
        // Keep ship co-moving at a comfortable scenic sunlit orbital distance squarely framing the planet
        const orbDist = rP * (isJup ? 2.75 : 2.96);
        const elRad = 15 * DEG_TO_RAD;
        const hD = Math.cos(elRad) * orbDist;
        const yD = Math.sin(elRad) * orbDist;
        G.pos.set(
          p.x + (ts.x * 0.68 + sd.x * 0.73) * hD,
          p.y + yD,
          p.z + (ts.z * 0.68 + sd.z * 0.73) * hD
        );
        G.alt = G.pos.y;
        G.speed = 0;
        G.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        if (tangential) {
          const orbAng = Math.atan2(G.pos.z - p.z, G.pos.x - p.x);
          G.heading = Math.atan2(-Math.sin(orbAng), Math.cos(orbAng));
        } else {
          G.heading = Math.atan2(p.x - G.pos.x, p.z - G.pos.z);
        }
        if (typeof ship !== 'undefined' && ship?.root) {
          ship.root.position.copy(G.pos);
          ship.root.rotation.set(0, G.heading, 0);
        }
      };
      window.CameraDirector.frame({
        shipAlpha: 0,
        duration: 9.0,
        fov: isJup ? 46 : 45,
        caption: isJup ? 'Jovian Solar Eclipse · Io Shadow Transit' : 'Total Solar Eclipse on Earth',
        sub: isJup ? 'Io’s crisp dark umbra gliding across Jupiter’s swirling cloud bands' : 'The Moon’s umbra sweeping across Earth’s sunlit hemisphere',
        camPos: (elapsed) => {
          const p = planet.worldPos;
          const ts = ctrl._v1.set(-p.x, 0, -p.z);
          if (ts.lengthSq() < 1e-4) ts.set(1, 0, 0);
          else ts.normalize();
          const sd = ctrl._v2.set(-ts.z, 0, ts.x);
          const sway = Math.sin(elapsed * 0.34) * (isJup ? 5.0 : 1.8);
          return ctrl._v4.set(
            p.x + ts.x * sunOff + sd.x * (sideOff + sway),
            p.y + upOff + Math.sin(elapsed * 0.28) * (isJup ? 2.2 : 0.9),
            p.z + ts.z * sunOff + sd.z * (sideOff + sway)
          );
        },
        lookAt: () => {
          const p = planet.worldPos;
          const m = moon.worldPos;
          return ctrl._v5.set(
            p.x * (1 - lookBias) + m.x * lookBias,
            p.y * (1 - lookBias) + m.y * lookBias,
            p.z * (1 - lookBias) + m.z * lookBias
          );
        },
        onUpdate: () => {
          syncEclipseShipPose(false);
        },
        onRelease: (relOpts) => {
          ctrl._eclipseWatch = null;
          if (relOpts?.reason === 'phase' || relOpts?.reason === 'powers10' || relOpts?.reason === 'replaced') return;
          if (typeof G === 'undefined' || G.state !== 'run' || G.phase !== 'roam') return;
          const p = planet.worldPos;
          syncEclipseShipPose(true);
          if (typeof selectTarget === 'function') selectTarget('world', bodyId, true);
          if (typeof orbitPilot !== 'undefined' && orbitPilot && typeof orbitPilot.engage === 'function') {
            const sigs = typeof signatures !== 'undefined' ? signatures : null;
            orbitPilot.engage({ kind: 'world', id: bodyId }, G.pos, w, sigs);
          }
          const camD = isJup ? 6.8 : 5.8;
          if (typeof frameSpaceCameraOn === 'function') {
            frameSpaceCameraOn(p, camD, 0.22);
          } else {
            G.camAz = Math.atan2(G.pos.x - p.x, G.pos.z - p.z);
            G.camEl = 0.22;
            G.camDist = camD;
            G.camAzVel = 0;
            G.camElVel = 0;
          }
          if (typeof camera !== 'undefined' && camera) {
            const cosEl = Math.cos(G.camEl), sinEl = Math.sin(G.camEl), d = G.camDist;
            camera.position.set(
              G.pos.x + Math.sin(G.camAz) * cosEl * d,
              G.pos.y + 0.24 + sinEl * d,
              G.pos.z + Math.cos(G.camAz) * cosEl * d
            );
            camera.lookAt(G.pos.x, G.pos.y + 0.30 + d * 0.055, G.pos.z);
          }
          G.camReady = false;
        }
      });
    }

    try {
      if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
        window.CosmicJournal.record({
          kind: 'eclipse',
          id: bodyId,
          title: isJup ? 'Jovian Solar Eclipse (Io)' : 'Total Solar Eclipse on Earth',
          subtitle: 'Witnessed real-time umbra transit',
          worldId: bodyId
        });
      }
    } catch {}

    if (typeof audio !== 'undefined') (audio?.orbitEngage || audio?.tick)?.call(audio);
    if (typeof composer !== 'undefined' && composer) composer.flash = Math.max(composer.flash || 0, 0.14);
    if (typeof showBanner === 'function') {
      const msg = isJup
        ? '<b>Jovian Solar Eclipse</b> · Watch Io’s shadow glide across Jupiter’s cloud bands!'
        : '<b>Total Solar Eclipse</b> · Watch the Moon’s shadow sweep across Earth!';
      showBanner(msg, 6.0);
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 3. 3D Animated Polar Aurora Curtains & Solar Flare / CME Plasma Wave
  // --------------------------------------------------------------------------
  _buildAuroras() {
    if (!this.world || !this.world.bodies) return;
    if (!this._auroraGeo) {
      // 64 radial x 8 vertical segments with gentle upward dipolar radial flare (zero sharp cylinder fold!)
      this._auroraGeo = _lcMarkShared(new THREE.CylinderGeometry(1.12, 0.96, 0.34, 64, 8, true));
    }

    const timeUniform = typeof GLOBAL_TIME !== 'undefined'
      ? GLOBAL_TIME
      : (this._localTime || (this._localTime = { value: 0 }));

    for (const cfg of AURORA_CONFIGS) {
      const rec = this.world.bodies.get(cfg.id);
      if (!rec || !rec.tiltPivot) continue;

      const isGasGiant = cfg.id === 'jupiter' || cfg.id === 'saturn';
      const mat = _lcMarkShared(new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: timeUniform,
          uColorBot: { value: new THREE.Color(cfg.bot) },
          uColorTop: { value: new THREE.Color(cfg.top) },
          uIntensity: { value: isGasGiant ? 0.22 : 0.38 },
          uSeed: { value: cfg.seed }
        },
        vertexShader: `
          uniform float uTime;
          uniform float uSeed;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec3 vWorldN;
          void main() {
            vUv = uv;
            // Strictly periodic 2*PI azimuth from monotonic uv.x (ZERO atan seam discontinuity!)
            float ang = uv.x * 6.2831853;
            float wave = sin(ang * 5.0 + uTime * 1.15 + uSeed) * 0.068
                       + cos(ang * 9.0 - uTime * 0.85 + uSeed * 1.7) * 0.036;
            float flare = 1.0 + 0.075 * uv.y * uv.y;
            vec3 pos = position;
            pos.xz *= flare * (1.0 + wave * (0.20 + uv.y * 0.80));
            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            vWorldN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColorBot;
          uniform vec3 uColorTop;
          uniform float uIntensity;
          uniform float uSeed;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec3 vWorldN;
          void main() {
            // Strictly periodic integer harmonics in ang = vUv.x * 2*PI: zero vertical seam at any angle!
            float ang = vUv.x * 6.2831853;
            float w1 = sin(ang * 5.0 + uTime * 0.85 + uSeed);
            float w2 = cos(ang * 11.0 - uTime * 1.35 + uSeed * 1.4);
            float r1 = 0.5 + 0.5 * sin(ang * 11.0 + uTime * 1.9 + uSeed);
            float r2 = 0.5 + 0.5 * sin(ang * 19.0 - uTime * 1.45 + w1 * 1.8);
            float r3 = 0.5 + 0.5 * cos(ang * 31.0 + uTime * 1.1 + w2 * 1.2 - vUv.y * 2.4 + uSeed);
            float rays = (0.36 + 0.64 * r1 * r1) * (0.52 + 0.48 * r2) * (0.64 + 0.36 * r3);
            // Organic undulating lower emission altitude + silky double-sided vertical curtain envelope (zero hard lower slab!)
            float baseWave = 0.06 * sin(ang * 5.0 + uTime * 0.7 + uSeed);
            float yBot = clamp(vUv.y - baseWave, 0.0, 1.0);
            float bt = smoothstep(0.02, 0.42, yBot) * smoothstep(0.0, 0.06, vUv.y);
            float botFade = pow(max(bt, 0.0001), 2.1) * smoothstep(0.0, 0.015, bt);
            float tt = smoothstep(0.98, 0.24, vUv.y);
            float topFade = pow(max(tt, 0.0001), 1.8) * smoothstep(0.0, 0.015, tt);
            float vEnv = botFade * topFade;
            // Feather left & right cylinder edges to 0.0 before silhouette fold (eliminates vertical end-cap!)
            vec3 N = normalize(vWorldN);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float ndv = abs(dot(N, V));
            float edgeSoft = smoothstep(0.08, 0.48, ndv);
            vec3 col = mix(uColorBot, uColorTop, smoothstep(0.28, 0.84, vUv.y));
            float a = rays * vEnv * edgeSoft * uIntensity;
            if (a < 0.004) discard;
            gl_FragColor = vec4(col * a * 1.90, clamp(a, 0.0, 1.0));
          }`
      }));

      const r = rec.radius || 12;
      const sc = r * 0.46;
      // Seated gently inside upper exosphere so planet depth buffer never slices a bright lower slab!
      const yOff = isGasGiant ? r * 0.985 : r * 1.045;
      const sx = isGasGiant ? sc * 0.92 : sc;
      const sy = isGasGiant ? sc * 0.78 : sc * 1.72;
      const sz = isGasGiant ? sc * 0.92 : sc;

      const north = new THREE.Mesh(this._auroraGeo, mat);
      north.position.set(0, yOff, 0);
      north.scale.set(sx, sy, sz);
      north.renderOrder = 4;
      rec.tiltPivot.add(north);

      const south = new THREE.Mesh(this._auroraGeo, mat);
      south.position.set(0, -yOff, 0);
      south.rotation.x = Math.PI;
      south.scale.set(sx, sy, sz);
      south.renderOrder = 4;
      rec.tiltPivot.add(south);

      this.auroras.set(cfg.id, {
        bodyId: cfg.id,
        rec,
        mat,
        north,
        south,
        boost: 0,
        defaultOrbitR: cfg.defaultOrbitR
      });
    }
  }

  _buildCmeWave() {
    if (!this.scene) return;
    if (!this._cmeGeo) {
      this._cmeGeo = (typeof GEO !== 'undefined' && GEO.sphereHi)
        ? GEO.sphereHi
        : _lcMarkShared(new THREE.SphereGeometry(1, 48, 32));
    }

    const timeUniform = typeof GLOBAL_TIME !== 'undefined'
      ? GLOBAL_TIME
      : (this._localTime || (this._localTime = { value: 0 }));

    // Sculpted translucent fiery coronal plasma shockwave shell (r = 140 -> 4,200 u)
    this.cmeMat = _lcMarkShared(new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: timeUniform,
        uProgress: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vObj;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vRidge;
        void main() {
          vec3 dir = normalize(position);
          vObj = dir;
          float ang = atan(dir.z, dir.x);
          float flute = sin(ang * 7.0 + dir.y * 5.0 - uTime * 2.2) * 0.048
                      + cos(ang * 13.0 - dir.y * 8.0 + uTime * 3.1) * 0.026;
          float eqBow = 1.0 + 0.09 * (1.0 - abs(dir.y)) + flute;
          vRidge = 0.5 + 0.5 * sin(ang * 7.0 + dir.y * 5.0 - uTime * 2.2);
          vec3 displaced = position * eqBow;
          vec4 wp = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uProgress;
        uniform float uOpacity;
        varying vec3 vObj;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vRidge;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = abs(dot(N, V));
          float edge = clamp(1.0 - ndv, 0.0, 1.0);
          // Crisp translucent center + sculpted incandescent orange-gold rim
          float rim = pow(max(edge, 0.0001), 2.25);
          float hotEdge = pow(max(edge, 0.0001), 4.2);
          float ang = atan(vObj.z, vObj.x);
          float f1 = 0.5 + 0.5 * sin(ang * 14.0 + vObj.y * 12.0 - uTime * 3.2);
          float f2 = 0.5 + 0.5 * cos(vObj.y * 18.0 - ang * 9.0 + uTime * 2.4);
          float braids = 0.35 + 0.65 * pow(max(f1 * f2, 0.0001), 0.72);
          float eqBand = 0.42 + 0.58 * exp(-vObj.y * vObj.y * 3.6);
          vec3 crimson = vec3(0.95, 0.24, 0.05);
          vec3 ember   = vec3(1.00, 0.54, 0.12);
          vec3 goldRim = vec3(1.00, 0.90, 0.48);
          vec3 ionTint = vec3(0.40, 0.92, 1.00);
          vec3 col = mix(crimson, ember, clamp(braids * 0.7 + vRidge * 0.4, 0.0, 1.0));
          col = mix(col, goldRim, clamp(hotEdge * 1.15 + rim * 0.42, 0.0, 1.0));
          col = mix(col, ionTint, smoothstep(0.48, 0.96, uProgress) * 0.32 * rim);
          float camFade = smoothstep(140.0, 420.0, length(cameraPosition - vWorldPos))
                        * smoothstep(120.0, 320.0, abs(length(cameraPosition) - length(vWorldPos)));
          float a = (0.04 + 0.96 * rim) * braids * eqBand * uOpacity * camFade;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col * a * 1.25, clamp(a, 0.0, 0.92));
        }`
    }));

    this.cmeShell = new THREE.Mesh(this._cmeGeo, this.cmeMat);
    this.cmeShell.position.set(0, 0, 0);
    this.cmeShell.scale.setScalar(this.cmeStartR);
    this.cmeShell.frustumCulled = false;
    this.cmeShell.visible = false;
    this.cmeShell.renderOrder = 6;
    this.scene.add(this.cmeShell);

    // Expanding sculpted magnetic filament torus arcs (braided coronal flux rope)
    if (!this._cmeArcGeoA) {
      this._cmeArcGeoA = _lcMarkShared(new THREE.TorusGeometry(1.0, 0.011, 14, 72, Math.PI * 1.05));
    }
    if (!this._cmeArcGeoB) {
      this._cmeArcGeoB = _lcMarkShared(new THREE.TorusGeometry(1.028, 0.007, 12, 64, Math.PI * 0.84));
    }
    this.cmeArcMat = _lcMarkShared(new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: timeUniform,
        uProgress: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uProgress;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(max(1.0 - abs(dot(N, V)), 0.0001), 1.55);
          // Smoothly taper both arc endpoints so filament blends organically into space
          float arcFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          // Spiralling magnetic flux striations along the coronal loop
          float strand1 = 0.5 + 0.5 * sin(vUv.x * 36.0 + vUv.y * 18.0 - uTime * 5.2);
          float strand2 = 0.5 + 0.5 * sin(vUv.x * 22.0 - vUv.y * 28.0 + uTime * 3.8);
          float plasma = 0.42 + 0.58 * (strand1 * 0.65 + strand2 * 0.35);
          vec3 baseCol = mix(vec3(1.0, 0.40, 0.08), vec3(1.0, 0.88, 0.46), clamp(rim * 0.72 + strand1 * 0.35, 0.0, 1.0));
          baseCol = mix(baseCol, vec3(0.45, 0.94, 1.0), smoothstep(0.55, 1.0, uProgress) * 0.28);
          float camFade = smoothstep(140.0, 420.0, length(cameraPosition - vWorldPos))
                        * smoothstep(120.0, 320.0, abs(length(cameraPosition) - length(vWorldPos)));
          float a = arcFade * (0.28 + 0.72 * rim) * plasma * uOpacity * 1.05 * camFade;
          if (a < 0.005) discard;
          gl_FragColor = vec4(baseCol * a * 1.35, clamp(a, 0.0, 0.92));
        }`
    }));

    this.cmeArcGroup = new THREE.Group();
    this.cmeArcGroup.visible = false;
    const arcA = new THREE.Mesh(this._cmeArcGeoA, this.cmeArcMat);
    arcA.rotation.x = Math.PI * 0.5;
    arcA.rotation.z = -Math.PI * 0.55;
    arcA.rotation.y = 0.16;
    arcA.frustumCulled = false;
    arcA.renderOrder = 7;

    const arcB = new THREE.Mesh(this._cmeArcGeoB, this.cmeArcMat);
    arcB.rotation.x = Math.PI * 0.5;
    arcB.rotation.z = -Math.PI * 0.44;
    arcB.rotation.y = -0.22;
    arcB.frustumCulled = false;
    arcB.renderOrder = 7;

    this.cmeArcGroup.add(arcA, arcB);
    this.scene.add(this.cmeArcGroup);

    // Golden-orange solar prominence eruption flash hugging the Sun
    this.flareFlashMat = _lcMarkShared(new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: timeUniform,
        uStrength: { value: 0 }
      },
      vertexShader: `
        varying vec3 vObj;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vObj = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uStrength;
        varying vec3 vObj;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.2);
          float arch = 0.65 + 0.35 * sin(vObj.x * 16.0 + uTime * 4.0) * cos(vObj.y * 12.0 - uTime * 3.0);
          vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.90, 0.48), rim);
          float a = (0.28 + 0.72 * rim) * arch * uStrength;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 1.0));
        }`
    }));

    const flashGeo = (typeof GEO !== 'undefined' && GEO.sphere) ? GEO.sphere : this._cmeGeo;
    this.flareFlash = new THREE.Mesh(flashGeo, this.flareFlashMat);
    this.flareFlash.position.set(0, 0, 0);
    this.flareFlash.scale.setScalar(this.cmeStartR * 1.35);
    this.flareFlash.frustumCulled = false;
    this.flareFlash.visible = false;
    this.flareFlash.renderOrder = 5;
    this.scene.add(this.flareFlash);
  }

  _playFlareSound() {
    try {
      if (typeof audio === 'undefined' || !audio || !audio.running || audio.muted) return;
      // Gentle sweeping solar plasma whoosh + warm golden resonant chime
      audio.noise?.({ dur: 0.95, vol: 0.14, freq: 420, type: 'lowpass', q: 1.4 });
      audio.tone?.(110, { type: 'sine', dur: 1.4, vol: 0.16, slide: 62, attack: 0.08, lp: 900, echo: true });
      audio.tone?.(293.66, { type: 'triangle', dur: 1.1, vol: 0.09, at: 0.06, attack: 0.05, lp: 1800, echo: true });
      audio.tone?.(440.0,  { type: 'sine', dur: 1.3, vol: 0.08, at: 0.16, attack: 0.05, lp: 2200, echo: true });
      audio.tone?.(587.33, { type: 'sine', dur: 1.4, vol: 0.06, at: 0.28, attack: 0.06, lp: 2600, echo: true });
    } catch {}
  }

  _playAuroraChime() {
    try {
      if (typeof audio === 'undefined' || !audio || !audio.running || audio.muted) return;
      audio.tone?.(523.25, { type: 'sine', dur: 1.1, vol: 0.08, attack: 0.04, lp: 2400, echo: true });
      audio.tone?.(659.25, { type: 'sine', dur: 1.2, vol: 0.07, at: 0.12, attack: 0.04, lp: 2600, echo: true });
      audio.tone?.(783.99, { type: 'triangle', dur: 1.4, vol: 0.06, at: 0.24, attack: 0.05, lp: 2800, echo: true });
    } catch {}
  }

  triggerSolarFlare(opts = {}) {
    const w = this.world || (typeof world !== 'undefined' ? world : null);
    const sc = this.scene || w?.scene || (typeof scene !== 'undefined' ? scene : null);
    if (!this.initialized && w && sc) this.init(w, sc);

    this.cmeActive = true;
    this.cmeElapsed = 0;
    this.cmeRadius = this.cmeStartR;
    this.cmeHits.clear();

    if (this.cmeShell && this.cmeMat) {
      this.cmeShell.scale.setScalar(this.cmeStartR);
      this.cmeMat.uniforms.uProgress.value = 0;
      this.cmeMat.uniforms.uOpacity.value = 0.05;
      this.cmeShell.visible = true;
    }
    const earth = w?.bodies?.get?.('earth');
    if (this.cmeArcGroup && this.cmeArcMat) {
      const earthAng = earth ? Math.atan2(-earth.worldPos.z, earth.worldPos.x) : 0;
      this.cmeArcGroup.rotation.set(0, earthAng, 0);
      this.cmeArcGroup.scale.setScalar(this.cmeStartR);
      this.cmeArcMat.uniforms.uProgress.value = 0;
      this.cmeArcMat.uniforms.uOpacity.value = 0.10;
      this.cmeArcGroup.visible = true;
    }
    if (this.flareFlash && this.flareFlashMat) {
      this.flareFlash.scale.setScalar(this.cmeStartR * 1.25);
      this.flareFlashMat.uniforms.uStrength.value = 1.0;
      this.flareFlash.visible = true;
    }

    // Hero Framing via CameraDirector: smoothly frame Earth's upper polar hemisphere
    // (~35 deg above ecliptic across the dark/terminator polar cap) as the CME wave hits
    // so the glowing emerald-and-violet 3D polar aurora curtains are unmistakable!
    const canFrame = !opts.silent && !opts.noCamera && earth &&
      typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam' &&
      !(typeof PowersOfTen !== 'undefined' && PowersOfTen.active) &&
      typeof window !== 'undefined' && window.CameraDirector && typeof window.CameraDirector.frame === 'function';
    if (canFrame) {
      if (typeof clearAutopilot === 'function') clearAutopilot();
      if (typeof clearTapFly === 'function') clearTapFly();
      if (typeof warpDrive !== 'undefined') warpDrive.cancel?.();
      if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true);

      const rE = earth.radius || 12.07;
      // Immediately ignite Earth's emerald & violet polar aurora curtains so the surge is unmistakable
      const earthAur = this.auroras.get('earth');
      if (earthAur) {
        earthAur.boost = 1.0;
        earthAur.mat.uniforms.uIntensity.value = 1.60;
      }
      const polarDist = rE * 2.55;
      const cosEl = Math.cos(40 * DEG_TO_RAD);
      const sinEl = Math.sin(40 * DEG_TO_RAD);
      const ctrl = this;

      const evalPolarPose = (elapsed, outCam, outLook) => {
        const p = earth.worldPos;
        const ts = ctrl._v1.set(-p.x, 0, -p.z);
        if (ts.lengthSq() < 1e-4) ts.set(1, 0, 0);
        else ts.normalize();
        const sd = ctrl._v2.set(-ts.z, 0, ts.x);
        // Look across Earth's dark/terminator polar cap with a subtle cinematic orbit drift
        const baseAz = Math.atan2(-ts.z * 0.48 + sd.z * 0.88, -ts.x * 0.48 + sd.x * 0.88) + elapsed * 0.055;
        const hx = Math.cos(baseAz) * cosEl * polarDist;
        const hz = Math.sin(baseAz) * cosEl * polarDist;
        const hy = sinEl * polarDist;
        outCam.set(p.x + hx, p.y + hy, p.z + hz);
        outLook.set(p.x, p.y + rE * 0.46, p.z);
      };

      const syncEarthShipPose = (tangential = false) => {
        if (typeof G === 'undefined' || !G.pos) return;
        const p = earth.worldPos;
        const ts = ctrl._v1.set(-p.x, 0, -p.z);
        if (ts.lengthSq() < 1e-4) ts.set(1, 0, 0);
        else ts.normalize();
        const sd = ctrl._v2.set(-ts.z, 0, ts.x);
        // Sunlit Earth orbital pose at ~12,500 km altitude (rE * 2.96) co-moving with Earth
        const orbDist = rE * 2.96;
        const elRad = 14 * DEG_TO_RAD;
        const hD = Math.cos(elRad) * orbDist;
        const yD = Math.sin(elRad) * orbDist;
        G.pos.set(
          p.x + (ts.x * 0.58 + sd.x * 0.81) * hD,
          p.y + yD,
          p.z + (ts.z * 0.58 + sd.z * 0.81) * hD
        );
        G.alt = G.pos.y;
        G.speed = 0;
        G.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        if (tangential) {
          const orbAng = Math.atan2(G.pos.z - p.z, G.pos.x - p.x);
          G.heading = Math.atan2(-Math.sin(orbAng), Math.cos(orbAng));
        } else {
          G.heading = Math.atan2(p.x - G.pos.x, p.z - G.pos.z);
        }
        if (typeof ship !== 'undefined' && ship?.root) {
          ship.root.position.copy(G.pos);
          ship.root.rotation.set(0, G.heading, 0);
        }
      };

      // Park ship peacefully at sunlit Earth orbital overlook and keep co-moving every frame
      syncEarthShipPose(false);
      if (typeof selectTarget === 'function') selectTarget('world', 'earth', true);

      window.CameraDirector.frame({
        shipAlpha: 0,
        duration: 7.0,
        fov: 45,
        caption: 'Solar Flare · Polar Aurora Surge',
        sub: 'Coronal plasma shockwave igniting Earth’s emerald & violet polar curtains',
        camPos: (elapsed) => { evalPolarPose(elapsed, ctrl._v4, ctrl._v5); return ctrl._v4; },
        lookAt: (elapsed) => { evalPolarPose(elapsed, ctrl._v4, ctrl._v5); return ctrl._v5; },
        onUpdate: () => {
          syncEarthShipPose(false);
        },
        onRelease: (relOpts) => {
          if (relOpts?.reason === 'phase' || relOpts?.reason === 'powers10' || relOpts?.reason === 'replaced') return;
          if (typeof G === 'undefined' || G.state !== 'run' || G.phase !== 'roam') return;
          const p = earth.worldPos;
          syncEarthShipPose(true);
          if (typeof selectTarget === 'function') selectTarget('world', 'earth', true);
          if (typeof orbitPilot !== 'undefined' && orbitPilot && typeof orbitPilot.engage === 'function') {
            const sigs = typeof signatures !== 'undefined' ? signatures : null;
            orbitPilot.engage({ kind: 'world', id: 'earth' }, G.pos, w, sigs);
          }
          if (typeof frameSpaceCameraOn === 'function') {
            frameSpaceCameraOn(p, 5.8, 0.22);
          } else {
            G.camAz = Math.atan2(G.pos.x - p.x, G.pos.z - p.z);
            G.camEl = 0.22;
            G.camDist = 5.8;
            G.camAzVel = 0;
            G.camElVel = 0;
          }
          if (typeof camera !== 'undefined' && camera) {
            const cosEl = Math.cos(G.camEl), sinEl = Math.sin(G.camEl), d = G.camDist;
            camera.position.set(
              G.pos.x + Math.sin(G.camAz) * cosEl * d,
              G.pos.y + 0.24 + sinEl * d,
              G.pos.z + Math.cos(G.camAz) * cosEl * d
            );
            camera.lookAt(G.pos.x, G.pos.y + 0.30 + d * 0.055, G.pos.z);
          }
          G.camReady = false;
        }
      });
    }

    try {
      if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
        window.CosmicJournal.record({
          kind: 'flare',
          id: 'cme',
          title: 'Solar Flare & Polar Auroras',
          subtitle: 'Coronal mass ejection lit up planetary auroras',
          worldId: 'earth'
        });
      }
    } catch {}

    this._playFlareSound();
    if (typeof composer !== 'undefined' && composer) composer.flash = Math.max(composer.flash || 0, 0.18);
    if (!opts.silent && typeof showBanner === 'function') {
      showBanner('<b>☀ Solar Flare &amp; CME Erupted!</b> · Plasma shockwave racing outward across the Solar System!', 4.0);
    }
    return true;
  }

  getAuroraIntensity(bodyId) {
    const a = this.auroras.get(bodyId);
    return a ? a.mat.uniforms.uIntensity.value : 0;
  }

  // --------------------------------------------------------------------------
  // Per-frame Update (zero heap allocations)
  // --------------------------------------------------------------------------
  update(dt, t, worldArg, gArg) {
    const w = worldArg || this.world || (typeof world !== 'undefined' ? world : null);
    if (!w) return;
    if (!this.initialized && w.scene) this.init(w, w.scene);

    const gState = gArg || (typeof G !== 'undefined' ? G : null);
    const safeDt = (typeof dt === 'number' && dt > 0) ? Math.min(dt, 0.1) : 0;
    if (this._localTime && typeof t === 'number') this._localTime.value = t;

    // 1. Optional gentle cinematic glide during an active watchEclipse() session
    if (this._eclipseWatch) {
      const ew = this._eclipseWatch;
      ew.timer -= safeDt;
      const mul = (typeof solarExtras !== 'undefined' && solarExtras) ? solarExtras.speedMul() : 1;
      const warping = typeof warpDrive !== 'undefined' && warpDrive?.active;
      if (ew.timer <= 0 || mul !== 1 || warping || (gState && gState.phase !== 'roam')) {
        this._eclipseWatch = null;
      } else {
        const m = w.bodies.get(ew.moonId);
        const p = w.bodies.get(ew.bodyId);
        if (m && p) {
          // Temper world.update()'s moon advance to ~15% speed so the umbra stays squarely on Earth over ~9s
          m.angle -= m.orbitSpeed * safeDt * 0.45 * 0.85;
          m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
        }
      }
    }

    // 2. Live moon-cast eclipse shadows on Earth & Jupiter
    this._updateEclipseShadows(w);

    // 3. Expanding Solar CME Plasma Wave & Prominence Flash
    if (this.cmeActive) {
      this.cmeElapsed += safeDt;
      const u = clamp(this.cmeElapsed / this.cmeDuration, 0, 1);
      this.cmeRadius = lerp(this.cmeStartR, this.cmeMaxR, u);

      if (this.cmeShell && this.cmeMat) {
        this.cmeShell.scale.setScalar(this.cmeRadius);
        const fadeIn = clamp(u / 0.06, 0, 1);
        const fadeOut = 1 - clamp((u - 0.08) / 0.34, 0, 1);
        const op = fadeIn * fadeOut * fadeOut * 0.52;
        this.cmeMat.uniforms.uProgress.value = u;
        this.cmeMat.uniforms.uOpacity.value = op;
        this.cmeShell.visible = op > 0.004 && this.cmeRadius < 560;
      }

      if (this.cmeArcGroup && this.cmeArcMat) {
        this.cmeArcGroup.scale.setScalar(this.cmeRadius);
        const arcIn = clamp(u / 0.05, 0, 1);
        const arcOut = 1 - clamp((u - 0.06) / 0.28, 0, 1);
        const arcOp = arcIn * arcOut * arcOut * 0.62;
        this.cmeArcMat.uniforms.uProgress.value = u;
        this.cmeArcMat.uniforms.uOpacity.value = arcOp;
        this.cmeArcGroup.visible = arcOp > 0.004 && this.cmeRadius < 520;
      }

      if (this.flareFlash && this.flareFlashMat) {
        const fU = clamp(this.cmeElapsed / 3.0, 0, 1);
        const fStr = Math.sin(clamp(fU * Math.PI, 0, Math.PI)) * (1 - fU * 0.65);
        const flashR = this.cmeStartR * (1.22 + fU * 1.45);
        this.flareFlash.scale.setScalar(flashR);
        this.flareFlashMat.uniforms.uStrength.value = fStr;
        this.flareFlash.visible = fStr > 0.01;
      }

      // Check CME shockwave arrival at Earth (814 u), Jupiter (1,892 u), and Saturn (2,420–2,596 u)
      for (const a of this.auroras.values()) {
        if (this.cmeHits.has(a.bodyId)) continue;
        const triggerR = (a.rec && a.rec.orbitR > 0) ? a.rec.orbitR : a.defaultOrbitR;
        if (this.cmeRadius >= triggerR) {
          this.cmeHits.add(a.bodyId);
          a.boost = 1.0;
          if (a.bodyId === 'earth') {
            this._playAuroraChime();
            if (typeof showBanner === 'function' && (!gState || gState.state === 'run')) {
              showBanner('<b>⚡ Solar CME reached Earth</b> · Polar Auroras blazing!', 4.4);
            }
          }
        }
      }

      if (u >= 1) {
        this.cmeActive = false;
        this.cmeRadius = 0;
        if (this.cmeShell) this.cmeShell.visible = false;
        if (this.cmeArcGroup) this.cmeArcGroup.visible = false;
        if (this.flareFlash) this.flareFlash.visible = false;
      }
    }

    // 4. Update 3D Polar Aurora Curtains (0.42 ambient -> 1.60 CME peak, 18s graceful decay)
    const camPos = (typeof camera !== 'undefined' && camera?.position) ? camera.position : null;
    for (const a of this.auroras.values()) {
      if (a.boost > 0) {
        a.boost = Math.max(0, a.boost - safeDt / 18.0);
      }
      const r = a.rec.radius || 12;
      let prox = 1.0;
      if (camPos && a.rec.worldPos) {
        const d = camPos.distanceTo(a.rec.worldPos);
        prox = clamp(1 - (d - r * 7.0) / (r * 26.0), 0.30, 1.0);
      }
      // Earth: 0.42 ambient -> 1.60 CME peak; Jupiter & Saturn: subtle 0.22 idle -> 1.15 CME peak
      const isGasGiant = a.bodyId === 'jupiter' || a.bodyId === 'saturn';
      const baseAmb = isGasGiant ? 0.22 : 0.42;
      const surgeGain = isGasGiant ? 0.93 : 1.18;
      const intensity = baseAmb * prox + a.boost * surgeGain;
      a.mat.uniforms.uIntensity.value = intensity;
      // Slow magnetic drift of the polar ovals
      const drift = t * 0.08;
      a.north.rotation.y = drift;
      a.south.rotation.y = -drift * 0.85;
    }
  }
}

const LivingCosmos = new LivingCosmosController();

// Serene ISS/EVE orbital angular speed (~3.5x slower visual revolution: 160-260s full orbit)
// Keeps Earth, Moon, Pluto, Ceres & Saturn brilliantly sunlit for 55-85+ seconds upon arrival!
if (typeof OrbitPilot !== 'undefined' && OrbitPilot.prototype && !OrbitPilot.prototype._v4SereneOrbitPatched) {
  const _origOrbitEngage = OrbitPilot.prototype.engage;
  OrbitPilot.prototype.engage = function (ref, shipPos, world, sigs) {
    const arr = _origOrbitEngage.call(this, ref, shipPos, world, sigs);
    if (arr && this.active) {
      const maxSpd = (ref && ref.kind === 'sig') ? 0.042 : 0.036;
      this.angularSpeed = clamp(0.95 / Math.max(5.0, this.radius), 0.024, maxSpd);
    }
    return arr;
  };
  OrbitPilot.prototype._v4SereneOrbitPatched = true;
}
