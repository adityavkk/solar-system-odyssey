// ============================================================================
// 30-v9-surface-expedition.js — v9.0 Planetary Surface Gameplay Overhaul
//   1. Live Field Analysis Visor (F key / ◎ Visor EVA toggle):
//      - Translucent non-blocking tactical HUD with real gravity, temp, pressure,
//        atmospheric gas composition bar & 1-way light-time to Earth
//      - Zero-allocation 3D->2D projected field reticles & off-screen arrows
//      - 0.75 s reticle lock-on sonar chime, geological preview card, +3 ◆ first tag
//   2. Reactivated 6-Gate Jetpack/Rover Survey Ring Courses (06h-survey-route.js):
//      - Launch around any landmark on all 40 worlds with saved Gold/Silver/Bronze medals
//   3. Planetary Field Expedition Mastery Seal:
//      - Unified world mastery (Landmarks + Bespoke Experiments / Core & Seismic; optional Ring Medal tracked alongside)
//      - Awards 🏅 Planetary Field Seal (+25 ◆, SAVE.fieldSeals[bodyId]) + NASA Highlight CTA
//   4. Dynamic Live Planetary Surface Field Windows:
//      - Scientifically authentic localized events every 48-68 s (18-32 m clear spot)
//      - Single shared-GEO beacon added to surface.worldGroup (zero GPU leaks!)
//      - Capture within 4.5 m or via Visor lock-on (+15 ◆ + sso:field-event)
// ============================================================================
(function () {
  'use strict';

  const _esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // Convenience alias so surface.walkTo(x, z) works everywhere alongside surface.setWalkTarget(x, z)
  if (typeof PlanetSurfaceWorld !== 'undefined' && !PlanetSurfaceWorld.prototype.walkTo) {
    PlanetSurfaceWorld.prototype.walkTo = function (x, z, opts) {
      return this.setWalkTarget(x, z, opts);
    };
  }

  // Exact catalog of all 30 bespoke v8.4 planet experiments (10 showcase worlds x 3)
  const BESPOKE_EXPERIMENTS = {
    mercury: ['merc_bepi_probe', 'merc_thermal_grad', 'merc_hollows_lab'],
    venus:   ['venus_venera13', 'venus_pancake_vent', 'venus_tessera_sar'],
    earth:   ['earth_prismatic_spring', 'earth_tidepool_pier', 'earth_magnetosphere_projector'],
    moon:    ['moon_alsep_thumper', 'moon_galileo_drop', 'moon_artemis_ice_drill'],
    mars:    ['mars_ingenuity', 'mars_moxie', 'mars_three_forks'],
    jupiter: ['galileo_probe', 'lightning_harvester', 'juno_mwr_sounder'],
    saturn:  ['saturn_ring_rain_collector', 'saturn_cassini_dish', 'saturn_hexagon_resonator'],
    uranus:  ['uranus_mag_orrery', 'uranus_superionic_press', 'uranus_jwst_spectroscope'],
    neptune: ['wind_tunnel', 'diamond_interferometer', 'triton_photometer'],
    pluto:   ['pluto_convection_core', 'pluto_new_horizons', 'pluto_tartarus_blades']
  };

  // Authentic planetary physics & atmospheric composition telemetry
  // gases: [formula, pct, hexColor]
  const WORLD_PHYSICS = {
    sun:       { g: 274.0,  temp: '5,500 °C',       pressure: '0.08 bar (photosphere)', light: '8m 19s',   gases: [['H', 73.5, '#ffb74d'], ['He', 24.9, '#ffe082'], ['O/C/Fe', 1.6, '#ff7043']] },
    mercury:   { g: 3.70,   temp: '−180 to 430 °C', pressure: '< 10⁻¹⁴ bar (exosphere)', light: '8m 19s*',  gases: [['O₂', 42, '#6ee7ff'], ['Na', 29, '#ffd166'], ['H₂', 22, '#93c5fd'], ['He', 7, '#cbd5e1']] },
    venus:     { g: 8.87,   temp: '465 °C',         pressure: '92.0 bar',               light: '8m 19s*',  gases: [['CO₂', 96.5, '#f59e0b'], ['N₂', 3.5, '#93c5fd']] },
    earth:     { g: 9.81,   temp: '15 °C avg',      pressure: '1.013 bar',              light: '0.00 s',   gases: [['N₂', 78.1, '#60a5fa'], ['O₂', 20.9, '#34d399'], ['Ar', 1.0, '#a78bfa']] },
    moon:      { g: 1.62,   temp: '−130 to 120 °C', pressure: '3×10⁻¹⁵ bar (vacuum)',   light: '1.28 s',   gases: [['He', 40, '#cbd5e1'], ['Ar', 35, '#94a3b8'], ['Ne/Na', 25, '#fbbf24']] },
    mars:      { g: 3.72,   temp: '−65 °C avg',     pressure: '0.006 bar',              light: '12m 38s',  gases: [['CO₂', 95.3, '#f97316'], ['N₂', 2.6, '#60a5fa'], ['Ar', 2.1, '#a78bfa']] },
    phobos:    { g: 0.0057, temp: '−4 to −112 °C',  pressure: 'Hard Vacuum',            light: '12m 38s',  gases: [['Vacuum', 100, '#475569']] },
    deimos:    { g: 0.003,  temp: '−40 °C avg',     pressure: 'Hard Vacuum',            light: '12m 38s',  gases: [['Vacuum', 100, '#475569']] },
    vesta:     { g: 0.25,   temp: '−85 °C',         pressure: 'Hard Vacuum',            light: '19m 38s',  gases: [['Vacuum', 100, '#475569']] },
    ceres:     { g: 0.28,   temp: '−105 °C',        pressure: 'Trace H₂O Vapor',        light: '23m 02s',  gases: [['H₂O (trace)', 100, '#38bdf8']] },
    pallas:    { g: 0.21,   temp: '−109 °C',        pressure: 'Hard Vacuum',            light: '23m 02s',  gases: [['Vacuum', 100, '#475569']] },
    jupiter:   { g: 24.79,  temp: '−110 °C deck',   pressure: '1.0 bar (deck)',         light: '43m 15s',  gases: [['H₂', 89.8, '#fb923c'], ['He', 10.0, '#fde047'], ['CH₄/NH₃', 0.2, '#38bdf8']] },
    io:        { g: 1.80,   temp: '−143 °C (lava 1,600 °C)', pressure: '10⁻⁹ bar (SO₂)', light: '43m 15s',  gases: [['SO₂', 90, '#facc15'], ['SO', 7, '#fb923c'], ['NaCl', 3, '#f8fafc']] },
    europa:    { g: 1.31,   temp: '−160 °C',        pressure: '10⁻¹² bar (O₂)',         light: '43m 15s',  gases: [['O₂ (trace)', 92, '#38bdf8'], ['H₂O', 8, '#bae6fd']] },
    ganymede:  { g: 1.43,   temp: '−163 °C',        pressure: '10⁻¹¹ bar (O₂)',         light: '43m 15s',  gases: [['O₂', 86, '#38bdf8'], ['O₃', 10, '#818cf8'], ['H₂', 4, '#cbd5e1']] },
    callisto:  { g: 1.24,   temp: '−139 °C',        pressure: '7×10⁻¹² bar (CO₂)',      light: '43m 15s',  gases: [['CO₂', 80, '#f59e0b'], ['O₂', 20, '#38bdf8']] },
    saturn:    { g: 10.44,  temp: '−140 °C deck',   pressure: '1.0 bar (deck)',         light: '1h 19m',   gases: [['H₂', 96.3, '#fde047'], ['He', 3.25, '#fbbf24'], ['CH₄', 0.45, '#38bdf8']] },
    mimas:     { g: 0.064,  temp: '−200 °C',        pressure: 'Hard Vacuum',            light: '1h 19m',   gases: [['Vacuum', 100, '#475569']] },
    enceladus: { g: 0.113,  temp: '−198 °C',        pressure: 'Plume H₂O Vapor',        light: '1h 19m',   gases: [['H₂O', 91, '#7dd3fc'], ['N₂', 4, '#60a5fa'], ['CO₂', 3.2, '#f59e0b'], ['CH₄/H₂', 1.8, '#34d399']] },
    tethys:    { g: 0.146,  temp: '−187 °C',        pressure: 'Hard Vacuum',            light: '1h 19m',   gases: [['Vacuum', 100, '#475569']] },
    dione:     { g: 0.232,  temp: '−186 °C',        pressure: 'Trace O₂ Ions',          light: '1h 19m',   gases: [['O₂⁺ (trace)', 100, '#38bdf8']] },
    rhea:      { g: 0.264,  temp: '−174 to −220 °C', pressure: 'Trace O₂ / CO₂',        light: '1h 19m',   gases: [['O₂', 70, '#38bdf8'], ['CO₂', 30, '#f59e0b']] },
    titan:     { g: 1.35,   temp: '−179 °C',        pressure: '1.45 bar',               light: '1h 19m',   gases: [['N₂', 94.2, '#f59e0b'], ['CH₄', 5.65, '#fbbf24'], ['H₂', 0.15, '#93c5fd']] },
    iapetus:   { g: 0.223,  temp: '−163 °C',        pressure: 'Hard Vacuum',            light: '1h 19m',   gases: [['Vacuum', 100, '#475569']] },
    chariklo:  { g: 0.04,   temp: '−203 °C',        pressure: 'Hard Vacuum',            light: '2h 11m',   gases: [['Vacuum', 100, '#475569']] },
    uranus:    { g: 8.69,   temp: '−195 °C deck',   pressure: '1.0 bar (deck)',         light: '2h 40m',   gases: [['H₂', 82.5, '#67e8f9'], ['He', 15.2, '#bae6fd'], ['CH₄', 2.3, '#22d3ee']] },
    miranda:   { g: 0.079,  temp: '−213 °C',        pressure: 'Hard Vacuum',            light: '2h 40m',   gases: [['Vacuum', 100, '#475569']] },
    ariel:     { g: 0.249,  temp: '−213 °C',        pressure: 'Hard Vacuum',            light: '2h 40m',   gases: [['Vacuum', 100, '#475569']] },
    oberon:    { g: 0.354,  temp: '−200 °C',        pressure: 'Hard Vacuum',            light: '2h 40m',   gases: [['Vacuum', 100, '#475569']] },
    neptune:   { g: 11.15,  temp: '−200 °C deck',   pressure: '1.0 bar (deck)',         light: '4h 10m',   gases: [['H₂', 80.0, '#60a5fa'], ['He', 19.0, '#93c5fd'], ['CH₄', 1.0, '#38bdf8']] },
    triton:    { g: 0.779,  temp: '−235 °C',        pressure: '14 µbar (N₂)',           light: '4h 10m',   gases: [['N₂', 99.9, '#f9a8d4'], ['CH₄', 0.1, '#93c5fd']] },
    pluto:     { g: 0.62,   temp: '−229 °C',        pressure: '10 µbar (N₂)',           light: '5h 28m',   gases: [['N₂', 99.0, '#93c5fd'], ['CH₄', 0.5, '#fda4af'], ['CO', 0.5, '#cbd5e1']] },
    charon:    { g: 0.288,  temp: '−220 °C',        pressure: 'Hard Vacuum',            light: '5h 28m',   gases: [['Vacuum', 100, '#475569']] },
    haumea:    { g: 0.401,  temp: '−241 °C',        pressure: 'Hard Vacuum',            light: '5h 58m',   gases: [['Vacuum', 100, '#475569']] },
    quaoar:    { g: 0.45,   temp: '−230 °C',        pressure: 'Hard Vacuum',            light: '6h 03m',   gases: [['Vacuum', 100, '#475569']] },
    makemake:  { g: 0.50,   temp: '−243 °C',        pressure: 'Trace CH₄ Frost',        light: '6h 21m',   gases: [['Vacuum', 100, '#475569']] },
    gonggong:  { g: 0.50,   temp: '−243 °C',        pressure: 'Hard Vacuum',            light: '9h 21m',   gases: [['Vacuum', 100, '#475569']] },
    eris:      { g: 0.82,   temp: '−243 °C',        pressure: 'Frozen N₂/CH₄',          light: '9h 24m',   gases: [['Vacuum', 100, '#475569']] },
    sedna:     { g: 0.36,   temp: '−261 °C',        pressure: 'Hard Vacuum',            light: '11h 39m',  gases: [['Vacuum', 100, '#475569']] },
    comet:     { g: 0.001,  temp: '−70 °C coma',    pressure: 'Sublimating Coma',       light: '15m 10s',  gases: [['H₂O', 80, '#7dd3fc'], ['CO', 12, '#cbd5e1'], ['CO₂', 8, '#fbbf24']] }
  };

  // Authentic localized Live Surface Field Events
  const FIELD_EVENTS = {
    mars:      { id: 'mars_dust_surge',    title: 'Dust-Gust Barometric Surge',       shortTitle: 'Dust Surge',    color: 0xff9c54, reading: 'Barometer dropped 14 Pa as a warm convective Martian dust vortex swept across iron-oxide regolith at 19 m/s.' },
    moon:      { id: 'moon_seismic_echo',  title: 'Micrometeoroid Seismic Echo',      shortTitle: 'Seismic Echo',  color: 0x7ef6ff, reading: 'Dry fractured anorthosite rang at 6.8 km/s from a distant meteoroid strike — lunar quakes echo for minutes!' },
    mercury:   { id: 'merc_sodium_spike',  title: 'Solar-Wind Sodium Sputter Spike',  shortTitle: 'Sodium Spike',  color: 0xffd166, reading: 'Coronal ion gust sputtered neutral sodium off sunlit rock, feeding Mercury’s glowing 24-million-km tail.' },
    venus:     { id: 'venus_thermal_up',   title: '92-Bar Thermal Updraft Pulse',     shortTitle: 'Thermal Pulse', color: 0xffa940, reading: 'Supercritical CO₂ (465 °C, 6.5% as dense as water!) pulsed skyward from hot volcanic basalt vents.' },
    earth:     { id: 'earth_aurora_peak',  title: 'Geomagnetic Aurora Peak',          shortTitle: 'Aurora Peak',   color: 0x4ef5a8, reading: 'Substorm electrons streamed down dipole field lines, exciting 557.7 nm emerald oxygen emission 110 km up!' },
    jupiter:   { id: 'jup_mushball_bolt',  title: 'Mushball Super-Bolt Charge Window', shortTitle: 'Super-Bolt',   color: 0x62f5ff, reading: 'Ammonia-water slush hail ("mushballs") built a gigajoule electric field inside Jupiter’s upper cloud deck!' },
    saturn:    { id: 'sat_ring_rain',      title: 'Ring-Rain Ion Cascade',            shortTitle: 'Ring Rain',     color: 0x9ceeff, reading: 'Magnetically guided water-ice nanograins spiraled down from the inner rings at 10 metric tons per second!' },
    uranus:    { id: 'ura_mag_flux',       title: '59° Magnetic Flux Pulse',          shortTitle: 'Flux Pulse',    color: 0x5ef6ff, reading: 'Uranus’s wild 59°-tilted, off-center magnetic field corkscrewed past the deck, spiking particle flux!' },
    neptune:   { id: 'nep_jet_gust',       title: 'Mach-1.7 Jet-Stream Gust Surge',   shortTitle: 'Mach-1.7 Gust', color: 0x5cc8ff, reading: 'Internal heat accelerated cryogenic methane-ice cirrus clouds past 1,900 km/h along the equatorial jet!' },
    pluto:     { id: 'plu_n2_haze',        title: 'Nitrogen Sublimation Haze Drift',  shortTitle: 'N₂ Haze Drift', color: 0x8ad8ff, reading: 'Distant sunlight sublimated Sputnik Planitia nitrogen snow into delicate blue tholin haze layers.' },
    europa:    { id: 'eur_cryo_plume',     title: 'Cryo-Plume Eruption Window',       shortTitle: 'Cryo-Plume',    color: 0x6ef2ff, reading: 'Jupiter’s tidal pull flexed an ice ridge, venting salty subsurface ocean vapor 160 km into vacuum!' },
    enceladus: { id: 'enc_cryo_plume',     title: 'Cryo-Plume Eruption Window',       shortTitle: 'Cryo-Plume',    color: 0x9cf7ff, reading: 'Tiger Stripe vents surged with warm hydrothermal water-ice grains and molecular hydrogen feeding Saturn’s E Ring!' },
    triton:    { id: 'tri_cryo_plume',     title: 'Cryo-Plume Eruption Window',       shortTitle: 'Cryo-Plume',    color: 0xffa6d8, reading: 'Solid-state greenhouse heat blasted a dark nitrogen-soot cryo-geyser 8 km above pink N₂ frost!' },
    io:        { id: 'io_tidal_tremor',    title: 'Tidal Magma Tremor',               shortTitle: 'Magma Tremor',  color: 0xff8b3d, reading: 'Laplace orbital tugs flexed Io’s crust by 100 m, surging ultramafic lava and golden SO₂ vapor!' },
    titan:     { id: 'tit_methane_squall', title: 'Methane Squall Pressure Front',    shortTitle: 'Methane Squall', color: 0xf7b955, reading: 'Cryogenic methane droplets drifted downward in 1.45-bar golden nitrogen air across hydrocarbon dunes!' },
    sun:       { id: 'sun_corona_flare',   title: 'Coronal Flux Reconnection Pulse',  shortTitle: 'Corona Pulse',  color: 0xffd24a, reading: 'Twisted photospheric magnetic loops snapped and reconnected, accelerating superheated plasma waves!' },
    comet:     { id: 'com_sub_jet',        title: 'Perihelion Sublimation Jet Burst', shortTitle: 'Sublimation Jet', color: 0x7ef6ff, reading: 'Buried CO₂ and water-ice pockets flashed straight to gas, jetting sparkling dust into the sunlit coma!' }
  };
  const DEFAULT_FIELD_EVENT = {
    id: 'geo_anomaly_pulse',
    title: 'Geophysical Anomaly Pulse',
    shortTitle: 'Geo Anomaly',
    color: 0x62f5ff,
    reading: 'Localized subsurface thermal & electrostatic signature captured — logged to planetary survey telemetry!'
  };

  const MEDAL_RANK = { bronze: 1, silver: 2, gold: 3 };
  const MEDAL_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉' };

  // Pre-allocated math & projection state (ZERO allocations inside update())
  const _tmpV = new THREE.Vector3();
  const _tmpV2 = new THREE.Vector3();
  const MAX_SLOTS = 16;
  const _slots = [];
  for (let i = 0; i < MAX_SLOTS; i++) {
    _slots.push({
      active: false, key: '', kind: '', label: '', sub: '', fact: '',
      x: 0, y: 0, z: 0, dist: 0, sx: 0, sy: 0, onScreen: false, angle: 0,
      color: '#62f5ff', icon: '◇', featId: '', actId: '',
      unexplored: false, realLabel: '', realFact: ''
    });
  }

  // Runtime state
  let _stylesInjected = false;
  let _visorEl = null;
  let _visorMarkersEl = null;
  let _visorTelemEl = null;
  let _visorLockCardEl = null;
  let _visorRingArcEl = null;
  let _visorCrossEl = null;
  let _reticlePool = [];
  let _eventChipEl = null;
  let _eventChipDistEl = null;
  let _eventChipTimeEl = null;
  let _mediaPeekEl = null;
  let _sealToastEl = null;

  let _visorOpen = false;
  let _visorWorldId = '';
  let _lockKey = '';
  let _lockProg = 0;
  let _lockedSlotKey = '';
  let _lockCardTimer = 0;
  let _lockTargetX = 0;
  let _lockTargetZ = 0;
  let _lockTargetFeatId = '';
  let _lockTargetBodyId = '';

  // Live Field Event state
  let _eventTimer = 54;
  let _activeEvent = null; // { bodyId, id, title, shortTitle, reading, color, x, y, z, remaining, totalDur }
  let _eventBeacon = null; // { group, outer, inner, beam, ringMat, innerMat, beamMat }
  let _eventChipLastSec = -1;
  let _eventChipLastDist = -1;

  // Media peek & Seal toast timers
  let _mediaPeekTimer = 0;
  let _sealToastTimer = 0;

  // Route & Expedition change tracking (zero-alloc integer counters)
  let _wasRouteActive = false;
  let _routeSnap = '';
  let _lastWorldId = '';
  let _lastScanCount = -1;
  let _lastToolMask = -1;
  let _lastExpDiscMask = -1;
  let _discoveryHooked = false;
  let _planetActListenerBound = false;

  function _reducedMotion() {
    return !!(window.ComfortUI?.isReducedMotion?.() || (typeof PLATFORM !== 'undefined' && PLATFORM.reducedMotion));
  }

  const _MODAL_IDS = ['v52-quick-card', 'challenge-modal', 'photo-card', 'sig-card', 'station-modal', 'launch-picker', 'eva-lab-card'];

  function _hasModalOpen() {
    if (typeof G !== 'undefined' && (G.challengeOpen || G.starChartOpen)) return true;
    if (typeof LB !== 'undefined' && LB.open) return true;
    if (typeof PhotoStudio !== 'undefined' && PhotoStudio.active) return true;
    if (typeof CosmicJournal !== 'undefined' && CosmicJournal.isOpen) return true;
    if (window.NasaMediaArchive?.active || window.NasaMediaArchive?.isOpen?.()) return true;
    if (window.CosmicMystery?.isOpen) return true;
    if (window.CosmicHistoryLab?.timelineOpen || window.CosmicHistoryLab?.compareOpen || window.CosmicHistoryLab?.fssActive) return true;
    for (let i = 0; i < _MODAL_IDS.length; i++) {
      const el = document.getElementById(_MODAL_IDS[i]);
      if (el && !el.classList.contains('hidden')) return true;
    }
    return false;
  }

  function _formatLightTime(bodyId) {
    // Prefer exact live J2000 Earth-to-World light-time from CosmicHistoryLab (matches Scale/Light-Time Lab!)
    try {
      const liveStr = window.CosmicHistoryLab?.getLiveLightTime?.(bodyId);
      if (liveStr) return liveStr;
    } catch {}
    const wp = WORLD_PHYSICS[bodyId];
    if (wp && wp.light) return wp.light;
    try {
      const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bodyId) : null;
      const m = String(meta?.au || '').match(/([\d.]+)\s*AU/i);
      if (m) {
        const au = Math.max(0.01, parseFloat(m[1]));
        const sec = Math.round(Math.max(1, au) * 499);
        if (sec < 120) return `${sec} s`;
        const mins = Math.floor(sec / 60);
        if (mins < 90) return `${mins}m ${String(sec % 60).padStart(2, '0')}s`;
        return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
      }
    } catch {}
    return '—';
  }

  function _getWorldPhysics(bodyId) {
    const wp = WORLD_PHYSICS[bodyId];
    const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bodyId) : null;
    const lab = (typeof WORLD_ATMO_LAB !== 'undefined' && WORLD_ATMO_LAB[bodyId]) || null;
    const g = wp ? wp.g : (lab ? lab.g : 1.5);
    const gEarth = g / 9.81;
    const gStr = g < 0.05 ? `${g.toFixed(4)} m/s²` : g < 1 ? `${g.toFixed(2)} m/s²` : `${g.toFixed(2)} m/s²`;
    const egStr = gEarth < 0.01 ? `${gEarth.toFixed(4)}g` : gEarth < 0.2 ? `${gEarth.toFixed(3)}g` : `${gEarth.toFixed(2)}g`;
    return {
      name: meta?.name || bodyId,
      gravity: `${gStr} (${egStr})`,
      temp: wp?.temp || meta?.temp || '—',
      pressure: wp?.pressure || 'Hard Vacuum',
      light: _formatLightTime(bodyId),
      gases: wp?.gases || [['Vacuum', 100, '#475569']]
    };
  }

  // --------------------------------------------------------------------------
  // Route Medal helpers (reads & keeps SAVE.routes and SAVE.routeMedals in sync)
  // --------------------------------------------------------------------------
  function _getWorldRouteMap(bodyId) {
    const out = {};
    if (typeof SAVE === 'undefined' || !bodyId) return out;
    const sources = [SAVE.routeMedals?.[bodyId], SAVE.routes?.[bodyId]];
    for (let s = 0; s < sources.length; s++) {
      const src = sources[s];
      if (!src || typeof src !== 'object') continue;
      for (const [fid, rec] of Object.entries(src)) {
        if (!rec || !rec.medal) continue;
        const cur = out[fid];
        const rNew = MEDAL_RANK[rec.medal] || 0;
        const rCur = cur ? (MEDAL_RANK[cur.medal] || 0) : 0;
        if (!cur || rNew > rCur || (rNew === rCur && (rec.time ?? 999) < (cur.time ?? 999))) {
          out[fid] = { medal: rec.medal, time: rec.time };
        }
      }
    }
    return out;
  }

  function _syncRouteSaves(bodyId) {
    if (typeof SAVE === 'undefined' || !bodyId) return;
    const merged = _getWorldRouteMap(bodyId);
    if (!Object.keys(merged).length) return;
    SAVE.routes = SAVE.routes || {};
    SAVE.routeMedals = SAVE.routeMedals || {};
    SAVE.routes[bodyId] = Object.assign({}, merged);
    SAVE.routeMedals[bodyId] = Object.assign({}, merged);
    if (typeof persistSave === 'function') persistSave();
  }

  function getBestRouteMedal(bodyId, featId) {
    const map = _getWorldRouteMap(bodyId);
    if (featId) return map[featId]?.medal || null;
    let best = null, bestR = 0;
    for (const rec of Object.values(map)) {
      const r = MEDAL_RANK[rec?.medal] || 0;
      if (r > bestR) { bestR = r; best = rec.medal; }
    }
    return best;
  }

  function getMedalIcon(medal) {
    return medal ? (MEDAL_ICON[medal] || '') : '';
  }

  // --------------------------------------------------------------------------
  // Expedition Mastery Status & Planetary Field Seal
  // --------------------------------------------------------------------------
  function getExpeditionStatus(bodyId) {
    const id = bodyId || (typeof surface !== 'undefined' ? surface.bodyId : null);
    if (!id) {
      return {
        bodyId: '', landmarksDone: 0, landmarksTotal: 3,
        experimentsDone: 0, experimentsTotal: 0,
        coreDrilled: false, seismicDone: false,
        routeMedal: null, fieldEventsCaptured: 0,
        sealed: false, eligible: false, pct: 0
      };
    }
    const specFeats = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS[id]?.features) || [];
    const landmarksTotal = specFeats.length || 3;
    let landmarksDone = Object.keys((typeof SAVE !== 'undefined' && SAVE.scannedLandmarks?.[id]) || {}).length;
    if (typeof surface !== 'undefined' && surface.active && surface.bodyId === id && Array.isArray(surface.features)) {
      let liveScanned = 0;
      for (let i = 0; i < surface.features.length; i++) if (surface.features[i].scanned) liveScanned++;
      if (liveScanned > landmarksDone) landmarksDone = liveScanned;
    }
    landmarksDone = Math.min(landmarksDone, landmarksTotal);

    let expIds = BESPOKE_EXPERIMENTS[id] || [];
    if (typeof surface !== 'undefined' && surface.active && surface.bodyId === id && Array.isArray(surface._planetInteractables) && surface._planetInteractables.length) {
      expIds = surface._planetInteractables.map(it => it.id);
    }
    const experimentsTotal = expIds.length;
    let experimentsDone = 0;
    const acts = (typeof SAVE !== 'undefined' && SAVE.planetActs) || {};
    for (let i = 0; i < expIds.length; i++) {
      if (acts[`${id}:${expIds[i]}`]) experimentsDone++;
    }

    const coreDrilled = !!(typeof SAVE !== 'undefined' && SAVE.coresDrilled?.[id]);
    const seismicDone = !!(typeof SAVE !== 'undefined' && SAVE.seismicDone?.[id]);
    const routeMedal = getBestRouteMedal(id);
    const fieldEventsCaptured = Number((typeof SAVE !== 'undefined' && SAVE.fieldEvents?.[id]) || 0);
    const sealed = !!(typeof SAVE !== 'undefined' && SAVE.fieldSeals?.[id]);

    const eligible = landmarksDone >= landmarksTotal && (
      experimentsTotal > 0 ? (experimentsDone >= experimentsTotal) : (coreDrilled || seismicDone)
    );

    const totalParts = landmarksTotal + (experimentsTotal > 0 ? experimentsTotal : 1);
    const doneParts = landmarksDone + (experimentsTotal > 0 ? experimentsDone : ((coreDrilled || seismicDone) ? 1 : 0));
    const pct = Math.round(_clamp((doneParts / Math.max(1, totalParts)) * 100, 0, 100));

    return {
      bodyId: id,
      landmarksDone, landmarksTotal,
      experimentsDone, experimentsTotal,
      coreDrilled, seismicDone,
      routeMedal, fieldEventsCaptured,
      sealed, eligible, pct
    };
  }

  function checkExpeditionMastery(bodyId) {
    const st = getExpeditionStatus(bodyId);
    if (!st.bodyId || !st.eligible || st.sealed) return false;
    if (typeof SAVE === 'undefined') return false;
    SAVE.fieldSeals = SAVE.fieldSeals || {};
    SAVE.fieldSeals[st.bodyId] = { ts: Date.now(), medal: st.routeMedal || null };
    SAVE.crystals = (SAVE.crystals || 0) + 25;
    if (typeof window !== 'undefined' && window.RPGProgression?.awardXP) {
      try { window.RPGProgression.awardXP(120, 'Planetary Field Seal'); } catch {}
    } else {
      SAVE.xp = (Number(SAVE.xp) || 0) + 120;
    }
    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();
    if (typeof renderSurfaceProgress === 'function') renderSurfaceProgress();

    // Triumph chord
    try {
      if (typeof audio !== 'undefined') {
        if (typeof audio.triumph === 'function') audio.triumph();
        else {
          [587.33, 739.99, 880.0, 1174.66].forEach((f, i) =>
            audio.tone?.(f, { type: 'triangle', dur: 0.55, vol: 0.11, at: i * 0.08, echo: true }));
        }
      }
    } catch {}

    // Celebratory burst around astronaut
    try {
      if (typeof surface !== 'undefined' && surface.active && surface.fx) {
        _tmpV2.set(surface.pos.x, surface.pos.y + 2.0, surface.pos.z);
        surface.fx.burst(_tmpV2, { count: 48, speed: 9.0, size: 0.5, life: 1.2, colors: [0xffd24a, 0x55f0ff, 0x4ce3a0, 0xffffff] });
      }
    } catch {}

    // Journal record + CustomEvent
    const meta = typeof getBodyMeta === 'function' ? getBodyMeta(st.bodyId) : { name: st.bodyId };
    try {
      if (typeof CosmicJournal !== 'undefined' && typeof CosmicJournal.record === 'function') {
        CosmicJournal.record({
          kind: 'seal',
          id: `field-seal:${st.bodyId}`,
          title: `${meta.name} Field Seal`,
          subtitle: 'Planetary Field Expedition Mastery (+25 ◆ · +120 XP)',
          worldId: st.bodyId
        });
      }
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('sso:field-seal', {
        detail: {
          bodyId: st.bodyId,
          worldName: meta.name,
          crystals: 25,
          xp: 120,
          totalSeals: Object.keys(SAVE.fieldSeals).length
        }
      }));
    } catch {}

    _showSealToast(st.bodyId, meta.name);
    if (_visorOpen) _renderVisorTelemetry(st.bodyId);
    return true;
  }

  // --------------------------------------------------------------------------
  // Inject Scoped Styles & Lazy DOM
  // --------------------------------------------------------------------------
  function _injectStyles() {
    if (_stylesInjected || document.getElementById('v9-expedition-style')) { _stylesInjected = true; return; }
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = 'v9-expedition-style';
    st.textContent = `
#v9-field-visor{position:fixed;inset:0;z-index:14;pointer-events:none;overflow:hidden;font-family:var(--font-sans,system-ui,-apple-system,sans-serif)}
#v9-field-visor.hidden{display:none!important}
.v9-visor-frame{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(62,246,255,0) 48%,rgba(12,68,96,0.22) 86%,rgba(8,36,64,0.44) 100%);box-shadow:inset 0 0 64px rgba(56,226,255,0.20)}
.v9-visor-frame::before{content:'';position:absolute;inset:12px;border:1px solid rgba(98,245,255,0.22);border-radius:16px}
.v9-visor-scanlines{position:absolute;inset:0;opacity:0.08;background:repeating-linear-gradient(0deg,rgba(110,231,255,0.6) 0 1px,transparent 1px 4px);animation:v9ScanDrift 9s linear infinite}
body.reduced-motion .v9-visor-scanlines{animation:none;opacity:0.04}
@media (prefers-reduced-motion:reduce){.v9-visor-scanlines{animation:none;opacity:0.04}}
@keyframes v9ScanDrift{from{transform:translateY(0)}to{transform:translateY(16px)}}

.v9-crosshair{position:absolute;left:50%;top:42%;width:92px;height:92px;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;opacity:0.78;transition:opacity 0.16s}
.v9-crosshair.locking{opacity:1}
.v9-crosshair svg{width:92px;height:92px;transform:rotate(-90deg)}
.v9-crosshair .v9-ring-bg{fill:none;stroke:rgba(98,245,255,0.24);stroke-width:2}
.v9-crosshair .v9-ring-arc{fill:none;stroke:#62f5ff;stroke-width:3;stroke-linecap:round;transition:stroke 0.15s}
.v9-crosshair.locked .v9-ring-arc{stroke:#ffd24a}
.v9-crosshair-dot{position:absolute;width:5px;height:5px;border-radius:50%;background:#62f5ff;box-shadow:0 0 8px #62f5ff}
.v9-crosshair.locked .v9-crosshair-dot{background:#ffd24a;box-shadow:0 0 10px #ffd24a}

.v9-telem{position:fixed;top:calc(62px + var(--safe-t,0px));right:calc(14px + var(--safe-r,0px));width:min(296px,calc(100vw - 28px));background:rgba(5,14,28,0.82);backdrop-filter:blur(10px);border:1px solid rgba(98,245,255,0.42);border-radius:12px;padding:10px 12px;color:#e8f6ff;box-shadow:0 12px 32px rgba(0,0,0,0.48);pointer-events:none;box-sizing:border-box}
body.touch-ui .v9-telem{width:274px;top:calc(56px + var(--safe-t,0px));padding:9px 10px}
body.touch-ui .v9-telem .v9-kv b{font-size:10px}
@media (max-width: 1180px){.v9-telem{width:274px;top:calc(56px + var(--safe-t,0px));padding:9px 10px}.v9-telem .v9-kv b{font-size:10px}}
.v9-telem-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;border-bottom:1px solid rgba(98,245,255,0.20);padding-bottom:6px}
.v9-telem-title{font-size:11px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:#6ef2ff;font-family:var(--font-mono,ui-monospace,monospace)}
.v9-telem-world{font-size:14px;font-weight:700;color:#ffffff;line-height:1.15}
.v9-visor-close{pointer-events:auto;min-width:44px;min-height:44px;padding:0 12px;border-radius:9px;border:1px solid rgba(98,245,255,0.52);background:rgba(12,38,66,0.88);color:#e8f8ff;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;flex-shrink:0}
.v9-visor-close:hover{background:rgba(24,72,112,0.95);border-color:#9cf7ff}
.v9-telem-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-bottom:8px}
.v9-kv{min-width:0;background:rgba(98,245,255,0.07);border:1px solid rgba(98,245,255,0.16);border-radius:7px;padding:5px 7px}
.v9-kv small{display:block;font-size:9px;letter-spacing:0.5px;text-transform:uppercase;color:#8cc8e8;font-family:var(--font-mono,ui-monospace,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v9-kv b{display:block;font-size:11px;color:#f4fbff;margin-top:1px;font-family:var(--font-mono,ui-monospace,monospace);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v9-gas-lbl{font-size:9.5px;letter-spacing:0.6px;text-transform:uppercase;color:#8cc8e8;margin-bottom:4px;font-family:var(--font-mono,ui-monospace,monospace)}
.v9-gas-bar{display:flex;height:7px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,0.10);margin-bottom:5px;gap:1px}
.v9-gas-seg{height:100%;min-width:3px}
.v9-gas-leg{display:flex;flex-wrap:wrap;gap:6px;font-size:10px;color:#cfeaff;font-family:var(--font-mono,ui-monospace,monospace)}
.v9-gas-leg span{display:inline-flex;align-items:center;gap:4px}
.v9-gas-leg i{width:7px;height:7px;border-radius:50%;display:inline-block}
.v9-exp-pill{margin-top:8px;padding-top:6px;border-top:1px solid rgba(98,245,255,0.18);display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:#bfeaff}
.v9-exp-pill b{color:#ffd24a}

#v9-visor-markers{position:absolute;inset:0;pointer-events:none}
.v9-reticle{position:absolute;left:0;top:0;transform:translate(-9999px,-9999px);pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:9px;background:rgba(6,16,32,0.78);border:1px solid var(--rc,#62f5ff);color:#f0faff;box-shadow:0 4px 14px rgba(0,0,0,0.42);transition:border-color 0.12s;will-change:transform}
body.touch-ui .v9-reticle{min-height:44px;min-width:44px;padding:6px 10px}
.v9-reticle.hidden{display:none!important}
.v9-reticle.offscreen{background:rgba(6,16,32,0.88);border-style:dashed;padding:4px 7px}
.v9-reticle.locking{box-shadow:0 0 18px var(--rc,#62f5ff),0 0 0 2px rgba(255,210,74,0.65)}
.v9-ret-ico{font-size:13px;line-height:1;color:var(--rc,#62f5ff)}
.v9-ret-meta{display:flex;flex-direction:column;line-height:1.15}
.v9-ret-name{font-size:11px;font-weight:700;max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f5fbff}
.v9-ret-dist{font-size:10px;font-family:var(--font-mono,ui-monospace,monospace);color:var(--rc,#62f5ff)}
.v9-ret-arr{font-size:12px;font-weight:800;color:var(--rc,#62f5ff);display:none;line-height:1}
.v9-reticle.offscreen .v9-ret-arr{display:inline-block}
.v9-reticle.offscreen .v9-ret-name{max-width:84px;font-size:10px}

#v9-visor-lock-card{position:fixed;left:50%;bottom:calc(168px + var(--safe-b,0px));transform:translateX(-50%);width:min(380px,calc(100vw - 28px));background:rgba(6,16,34,0.92);backdrop-filter:blur(12px);border:1px solid rgba(98,245,255,0.62);border-radius:13px;padding:11px 14px;color:#eef7ff;box-shadow:0 16px 40px rgba(0,0,0,0.58);pointer-events:auto;z-index:26}
#v9-visor-lock-card.hidden{display:none!important}
body:has(#v9-field-visor:not(.hidden)) #v7-caption-bar,
body:has(#v9-visor-lock-card:not(.hidden)) #v7-caption-bar,
body:has(#v9-field-visor:not(.hidden)) #caption,
body:has(#v9-visor-lock-card:not(.hidden)) #caption,
body:has(#v9-field-visor:not(.hidden)) #mission-tracker,
body.v7-visor-open #mission-tracker{display:none!important;opacity:0!important;pointer-events:none!important}
.v9-lc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.v9-lc-tag{font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#6ef2ff;font-family:var(--font-mono,ui-monospace,monospace)}
.v9-lc-tag.bonus{color:#ffd24a}
.v9-lc-title{font-size:15px;font-weight:700;color:#ffffff;margin-bottom:4px}
.v9-lc-fact{font-size:12px;line-height:1.38;color:#d2e9fb;margin-bottom:9px}
.v9-lc-acts{display:flex;gap:8px;flex-wrap:wrap}
.v9-lc-btn{min-height:44px;padding:0 13px;border-radius:9px;border:1px solid rgba(98,245,255,0.48);background:rgba(16,44,78,0.88);color:#f0faff;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.v9-lc-btn.primary{background:linear-gradient(135deg,#0ea5e9,#2563eb);border-color:rgba(160,240,255,0.75);color:#fff}
.v9-lc-btn.gold{background:linear-gradient(135deg,rgba(245,158,11,0.3),rgba(217,119,6,0.45));border-color:rgba(255,210,74,0.75);color:#ffe9a0}

#v9-event-chip{position:fixed;left:50%;top:calc(92px + var(--safe-t,0px));transform:translateX(-50%);z-index:17;display:flex;align-items:center;gap:9px;padding:6px 10px 6px 12px;border-radius:999px;background:rgba(6,18,36,0.88);backdrop-filter:blur(10px);border:1px solid rgba(62,246,255,0.72);box-shadow:0 8px 26px rgba(0,0,0,0.48),0 0 18px rgba(62,246,255,0.24);color:#eefaff;max-width:calc(100vw - 24px)}
#v9-event-chip.hidden{display:none!important}
.v9-ev-dot{width:9px;height:9px;border-radius:50%;background:#3ef6ff;box-shadow:0 0 10px #3ef6ff;flex-shrink:0;animation:v9EvPulse 1.1s ease-in-out infinite}
body.reduced-motion .v9-ev-dot{animation:none}
@keyframes v9EvPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.38);opacity:0.55}}
.v9-ev-txt{font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v9-ev-meta{font-size:11px;font-family:var(--font-mono,ui-monospace,monospace);color:#7ef6ff;white-space:nowrap}
.v9-ev-go{min-height:34px;min-width:44px;padding:0 11px;border-radius:999px;border:1px solid rgba(110,231,255,0.7);background:rgba(14,165,233,0.34);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap}
body.touch-ui #v9-event-chip{top:calc(96px + var(--safe-t,0px))}
body.touch-ui .v9-ev-go{min-height:44px}
@media (pointer: coarse), (max-width: 1180px){
  #v9-event-chip{top:calc(96px + var(--safe-t,0px))}
  .v9-reticle{min-height:44px;min-width:44px;padding:6px 10px}
  .v9-ev-go{min-height:44px;min-width:44px}
  .v9-mp-open{min-height:44px;line-height:44px}
  .v9-mp-x{min-width:44px;min-height:44px}
}

#v9-media-peek{position:fixed;right:calc(14px + var(--safe-r,0px));top:calc(62px + var(--safe-t,0px));z-index:19;display:flex;align-items:center;gap:6px;padding:4px 6px 4px 12px;border-radius:999px;background:rgba(8,18,38,0.90);backdrop-filter:blur(10px);border:1px solid rgba(255,210,74,0.62);box-shadow:0 10px 26px rgba(0,0,0,0.50);color:#fff6d6;max-width:min(360px,calc(100vw - 28px))}
#v9-media-peek.hidden{display:none!important}
#v9-media-peek.visor-shift{top:calc(302px + var(--safe-t,0px))}
.v9-mp-open{min-height:38px;min-width:0;max-width:296px;background:transparent;border:none;color:#ffe9a0;font-size:12px;font-weight:700;cursor:pointer;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px;line-height:38px;text-align:left}
body.touch-ui .v9-mp-open{min-height:44px;line-height:44px}
.v9-mp-x{min-width:34px;min-height:34px;border-radius:50%;border:none;background:rgba(255,255,255,0.08);color:#c4dcf4;cursor:pointer;font-size:12px}
body.touch-ui .v9-mp-x{min-width:44px;min-height:44px}

#v9-seal-toast{position:fixed;left:50%;bottom:calc(94px + var(--safe-b,0px));transform:translateX(-50%);z-index:22;width:min(390px,calc(100vw - 28px));background:linear-gradient(145deg,rgba(12,26,52,0.96),rgba(24,18,46,0.95));backdrop-filter:blur(12px);border:1px solid rgba(255,210,74,0.75);border-radius:14px;padding:12px 14px;color:#fff9e6;box-shadow:0 16px 44px rgba(0,0,0,0.62),0 0 26px rgba(255,210,74,0.22)}
#v9-seal-toast.hidden{display:none!important}
.v9-st-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}
.v9-st-badge{font-size:11px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#ffd24a;font-family:var(--font-mono,ui-monospace,monospace)}
.v9-st-title{font-size:16px;font-weight:800;color:#fff;margin-bottom:4px}
.v9-st-sub{font-size:12px;color:#d6e9ff;margin-bottom:10px;line-height:1.35}
.v9-st-acts{display:flex;gap:8px;flex-wrap:wrap}
.v9-st-btn{min-height:44px;padding:0 14px;border-radius:9px;border:1px solid rgba(255,210,74,0.75);background:linear-gradient(135deg,#f59e0b,#d97706);color:#0b1220;font-size:12.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.v9-st-x{min-width:44px;min-height:44px;border-radius:9px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#e2f0ff;font-size:14px;cursor:pointer}
`;
    document.head.appendChild(st);
  }

  function _ensureDOM() {
    _injectStyles();
    if (!_visorEl) {
      const root = document.createElement('div');
      root.id = 'v9-field-visor';
      root.className = 'hidden';
      root.setAttribute('aria-label', 'Field Analysis Visor');
      root.innerHTML = `
        <div class="v9-visor-frame"><div class="v9-visor-scanlines"></div></div>
        <div class="v9-crosshair" id="v9-crosshair">
          <svg viewBox="0 0 92 92">
            <circle class="v9-ring-bg" cx="46" cy="46" r="38"></circle>
            <circle class="v9-ring-arc" id="v9-ring-arc" cx="46" cy="46" r="38" stroke-dasharray="238.76" stroke-dashoffset="238.76"></circle>
          </svg>
          <span class="v9-crosshair-dot"></span>
        </div>
        <div class="v9-telem" id="v9-telem"></div>
        <div id="v9-visor-markers"></div>
        <div id="v9-visor-lock-card" class="hidden"></div>`;
      document.body.appendChild(root);
      _visorEl = root;
      _visorCrossEl = root.querySelector('#v9-crosshair');
      _visorRingArcEl = root.querySelector('#v9-ring-arc');
      _visorTelemEl = root.querySelector('#v9-telem');
      _visorMarkersEl = root.querySelector('#v9-visor-markers');
      _visorLockCardEl = root.querySelector('#v9-visor-lock-card');

      // Pre-allocate reticle DOM pool once (zero DOM creation per frame)
      _reticlePool = [];
      for (let i = 0; i < MAX_SLOTS; i++) {
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'v9-reticle hidden';
        node.innerHTML = `<span class="v9-ret-arr">▶</span><span class="v9-ret-ico">◇</span><span class="v9-ret-meta"><span class="v9-ret-name"></span><span class="v9-ret-dist"></span></span>`;
        const idx = i;
        node.addEventListener('click', e => {
          e.stopPropagation();
          const sl = _slots[idx];
          if (!sl || !sl.active) return;
          _walkToSlot(sl);
        });
        _visorMarkersEl.appendChild(node);
        _reticlePool.push({
          el: node,
          arrEl: node.querySelector('.v9-ret-arr'),
          icoEl: node.querySelector('.v9-ret-ico'),
          nameEl: node.querySelector('.v9-ret-name'),
          distEl: node.querySelector('.v9-ret-dist'),
          lastDist: -1,
          lastX: -99999,
          lastY: -99999,
          lastName: '',
          lastIco: '',
          lastCol: '',
          lastOff: false,
          lastLock: false,
          visible: false
        });
      }
    }

    if (!_eventChipEl) {
      const chip = document.createElement('div');
      chip.id = 'v9-event-chip';
      chip.className = 'hidden';
      chip.innerHTML = `<span class="v9-ev-dot"></span><span class="v9-ev-txt" id="v9-ev-title"></span><span class="v9-ev-meta" id="v9-ev-dist"></span><span class="v9-ev-meta" id="v9-ev-time"></span><button type="button" class="v9-ev-go" id="v9-ev-go">🧭 Go</button>`;
      document.body.appendChild(chip);
      _eventChipEl = chip;
      _eventChipDistEl = chip.querySelector('#v9-ev-dist');
      _eventChipTimeEl = chip.querySelector('#v9-ev-time');
      chip.querySelector('#v9-ev-go').addEventListener('click', e => {
        e.stopPropagation();
        if (_activeEvent && typeof surface !== 'undefined' && surface.active) {
          surface.setWalkTarget?.(_activeEvent.x, _activeEvent.z);
          if (typeof showBanner === 'function') showBanner(`Heading to <b>${_esc(_activeEvent.title)}</b>`, 1.8);
        }
      });
    }

    if (!_mediaPeekEl) {
      const mp = document.createElement('div');
      mp.id = 'v9-media-peek';
      mp.className = 'hidden';
      mp.innerHTML = `<button type="button" class="v9-mp-open" id="v9-mp-open">📷 Real NASA Photo</button><button type="button" class="v9-mp-x" id="v9-mp-x" aria-label="Dismiss">✕</button>`;
      document.body.appendChild(mp);
      _mediaPeekEl = mp;
      mp.querySelector('#v9-mp-x').addEventListener('click', e => {
        e.stopPropagation();
        _hideMediaPeek();
      });
    }

    if (!_sealToastEl) {
      const st = document.createElement('div');
      st.id = 'v9-seal-toast';
      st.className = 'hidden';
      document.body.appendChild(st);
      _sealToastEl = st;
    }
  }

  function _walkToSlot(sl) {
    if (typeof surface === 'undefined' || !surface.active) return;
    if (sl.kind === 'landmark' && sl.featId) {
      surface.walkToFeature?.(sl.featId);
    } else {
      surface.setWalkTarget?.(sl.x, sl.z);
    }
    if (typeof audio !== 'undefined') audio.tone?.(640, { type: 'sine', dur: 0.11, vol: 0.06, slide: 880 });
    if (typeof showBanner === 'function') showBanner(`Navigating to <b>${_esc(sl.label)}</b>`, 1.6);
  }

  // --------------------------------------------------------------------------
  // Pillar 1: Field Analysis Visor
  // --------------------------------------------------------------------------
  function _renderVisorTelemetry(bodyId) {
    if (!_visorTelemEl || !bodyId) return;
    const p = _getWorldPhysics(bodyId);
    const st = getExpeditionStatus(bodyId);
    const segs = p.gases.map(([g, pct, col]) => `<span class="v9-gas-seg" style="width:${pct}%;background:${col}"></span>`).join('');
    const leg = p.gases.map(([g, pct, col]) => `<span><i style="background:${col}"></i>${_esc(g)} ${pct < 100 ? pct + '%' : ''}</span>`).join('');
    const medalStr = st.routeMedal ? ` · ${getMedalIcon(st.routeMedal)}` : '';
    const expStr = st.experimentsTotal > 0 ? ` · ${st.experimentsDone}/${st.experimentsTotal} Exp` : '';
    const sealStr = st.sealed ? '<b>🏅 SEALED</b>' : `<b>${st.pct}%</b>`;

    _visorTelemEl.innerHTML = `
      <div class="v9-telem-h">
        <div>
          <div class="v9-telem-title">◎ Field Analysis Visor</div>
          <div class="v9-telem-world">${_esc(p.name)}</div>
        </div>
        <button type="button" class="v9-visor-close" id="v9-visor-close" aria-label="Close Field Visor">✕ Exit</button>
      </div>
      <div class="v9-telem-grid">
        <div class="v9-kv"><small>Gravity</small><b>${_esc(p.gravity)}</b></div>
        <div class="v9-kv"><small>Surface Temp</small><b>${_esc(p.temp)}</b></div>
        <div class="v9-kv"><small>Pressure</small><b>${_esc(p.pressure)}</b></div>
        <div class="v9-kv"><small>1-Way Light</small><b>${_esc(p.light)}</b></div>
      </div>
      <div class="v9-gas-lbl">Atmospheric Composition</div>
      <div class="v9-gas-bar">${segs}</div>
      <div class="v9-gas-leg">${leg}</div>
      <div class="v9-exp-pill"><span>Survey ${st.landmarksDone}/${st.landmarksTotal}${expStr}${medalStr}</span>${sealStr}</div>`;

    const closeBtn = _visorTelemEl.querySelector('#v9-visor-close');
    if (closeBtn) closeBtn.addEventListener('click', e => { e.stopPropagation(); toggleVisor(false); });
  }

  function _hideAllReticles() {
    for (let i = 0; i < _reticlePool.length; i++) {
      const r = _reticlePool[i];
      if (r.visible) {
        r.visible = false;
        r.el.classList.add('hidden');
      }
    }
  }

  function _clearLockCard() {
    _lockCardTimer = 0;
    _lockedSlotKey = '';
    if (_visorLockCardEl) _visorLockCardEl.classList.add('hidden');
  }

  function toggleVisor(force) {
    const canOpen = typeof surface !== 'undefined' && surface.active && typeof G !== 'undefined' && G.phase === 'surface' && !surface.drone?.active && !_hasModalOpen();
    const want = force !== undefined ? !!force : !_visorOpen;
    const next = want && canOpen;
    if (next === _visorOpen) {
      if (typeof surface !== 'undefined') surface._syncVisorBtn?.(_visorOpen);
      return _visorOpen;
    }
    _ensureDOM();
    _visorOpen = next;
    _visorEl.classList.toggle('hidden', !_visorOpen);
    document.body?.classList.toggle('v7-visor-open', _visorOpen);
    if (_mediaPeekEl) _mediaPeekEl.classList.toggle('visor-shift', _visorOpen);
    if (typeof surface !== 'undefined') surface._syncVisorBtn?.(_visorOpen);

    if (_visorOpen) {
      _visorWorldId = surface.bodyId || '';
      _lockKey = '';
      _lockProg = 0;
      _clearLockCard();
      _renderVisorTelemetry(_visorWorldId);
      if (typeof audio !== 'undefined') audio.tone?.(740, { type: 'sine', dur: 0.14, vol: 0.08, slide: 1120, echo: true });
      window.ModalStack?.push?.('v9-visor', () => toggleVisor(false));
    } else {
      _hideAllReticles();
      _clearLockCard();
      _lockKey = '';
      _lockProg = 0;
      if (_visorRingArcEl) _visorRingArcEl.setAttribute('stroke-dashoffset', '238.76');
      window.ModalStack?.remove?.('v9-visor');
      if (typeof audio !== 'undefined') audio.tone?.(520, { type: 'sine', dur: 0.1, vol: 0.05, slide: 360 });
    }
    return _visorOpen;
  }

  function _isExpDiscovered(bodyId, expId, ignoreEducator = false) {
    if (!bodyId || !expId) return false;
    if (typeof window !== 'undefined' && window.DiscoveryFog?.isExperimentDiscovered) {
      return window.DiscoveryFog.isExperimentDiscovered(bodyId, expId, { ignoreEducator });
    }
    if (!ignoreEducator && typeof SAVE !== 'undefined' && SAVE?.educatorRevealAll) return true;
    return !!(typeof SAVE !== 'undefined' && (SAVE?.scannedExps?.[bodyId]?.[expId] || SAVE?.planetActs?.[`${bodyId}:${expId}`]));
  }

  function _revealExperiment(bodyId, expId, label, via) {
    if (!bodyId || !expId) return { newlyDiscovered: false, crystals: 0, xp: 0 };
    if (typeof window !== 'undefined' && window.DiscoveryFog?.markExperimentDiscovered) {
      return window.DiscoveryFog.markExperimentDiscovered(bodyId, expId, {
        label,
        via: via || 'visor',
        callerPaid: via === 'interact'
      });
    }
    if (typeof SAVE === 'undefined') return { newlyDiscovered: false, crystals: 0, xp: 0 };
    SAVE.scannedExps = SAVE.scannedExps || {};
    SAVE.scannedExps[bodyId] = SAVE.scannedExps[bodyId] || {};
    const wasNew = !SAVE.scannedExps[bodyId][expId] && !SAVE.planetActs?.[`${bodyId}:${expId}`];
    SAVE.scannedExps[bodyId][expId] = true;
    let crystals = 0, xp = 0;
    if (wasNew) {
      crystals = via === 'interact' ? 14 : 20;
      xp = 40;
      SAVE.crystals = (SAVE.crystals || 0) + crystals;
      if (typeof window !== 'undefined' && window.RPGProgression?.awardXP) {
        try { window.RPGProgression.awardXP(xp, 'Field Experiment Discovery'); } catch {}
      } else {
        SAVE.xp = (Number(SAVE.xp) || 0) + xp;
      }
      if (typeof persistSave === 'function') persistSave();
      if (typeof updateHudReadouts === 'function') updateHudReadouts();
    }
    return { newlyDiscovered: wasNew, crystals, xp, name: label || expId };
  }

  function _dirHint(tx, tz, surf) {
    if (typeof window !== 'undefined' && window.DiscoveryFog?.getDirectionalHint) {
      return window.DiscoveryFog.getDirectionalHint({ x: tx, z: tz }, surf?.pos);
    }
    const px = surf?.pos ? surf.pos.x : 0;
    const pz = surf?.pos ? surf.pos.z : 13;
    const dx = tx - px, dz = tz - pz;
    const dist = Math.max(1, Math.round(Math.hypot(dx, dz)));
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    return `~${dist}m ${dirs[Math.round(deg / 45) % 8]}`;
  }

  function syncExperimentChecklistFog(surfArg) {
    const s = surfArg || (typeof surface !== 'undefined' ? surface : null);
    if (!s || !s.active || !s.bodyId) return;
    if (typeof window !== 'undefined' && window.DiscoveryFog?.applySurfaceHudFog) {
      window.DiscoveryFog.applySurfaceHudFog(s);
      return;
    }
    // Standalone fallback if DiscoveryFog hasn't loaded yet
    const expList = document.getElementById('surf-experiments');
    const exps = s._planetInteractables || [];
    if (!expList || !exps.length) return;
    const btns = Array.from(expList.children);
    for (let i = 0; i < btns.length && i < exps.length; i++) {
      const btn = btns[i];
      const it = exps[i];
      if (!btn || !it) continue;
      const revealed = _isExpDiscovered(s.bodyId, it.id);
      const completed = !!(typeof SAVE !== 'undefined' && SAVE.planetActs?.[`${s.bodyId}:${it.id}`]);
      if (!revealed) {
        const hint = _dirHint(it.x, it.z, s);
        btn.innerHTML = `<span class="sl-dot">◌</span><span>Uncharted Field Site · ${_esc(hint)} · +20 ◆</span>`;
        btn.title = `Track Uncharted Field Site #${i + 1} (${hint}) — approach or Visor-scan (+20 ◆)`;
      } else {
        btn.innerHTML = `<span class="sl-dot">${completed ? '✓' : '✦'}</span><span>${_esc(it.label)}</span>`;
        btn.title = `Walk to ${it.label}`;
      }
    }
  }

  function _showVisorLockCard(sl, bodyId) {
    if (!_visorLockCardEl) return;
    const tagKey = `${bodyId}:${sl.key}`;
    let firstTag = false;
    let expRevealRes = null;

    // Scanning an unexplored Field Experiment with the Field Analysis Visor reveals it!
    if (sl.kind === 'exp' && sl.unexplored && sl.actId) {
      expRevealRes = _revealExperiment(bodyId, sl.actId, sl.realLabel || sl.label, 'visor');
      sl.unexplored = false;
      if (sl.realLabel) sl.label = sl.realLabel;
      sl.fact = `Field site identified! Walk up or press E at ${sl.label} to run this bespoke ${bodyId} mission experiment.`;
      syncExperimentChecklistFog(typeof surface !== 'undefined' ? surface : null);
    }

    if (typeof SAVE !== 'undefined') {
      SAVE.visorTags = SAVE.visorTags || {};
      if (!SAVE.visorTags[tagKey]) {
        SAVE.visorTags[tagKey] = true;
        if (!expRevealRes?.newlyDiscovered) {
          SAVE.crystals = (SAVE.crystals || 0) + 3;
          if (typeof window !== 'undefined' && window.RPGProgression?.awardXP) {
            try { window.RPGProgression.awardXP(10, 'Visor Triangulation'); } catch {}
          }
        }
        firstTag = true;
        if (typeof persistSave === 'function') persistSave();
        if (typeof updateHudReadouts === 'function') updateHudReadouts();
      }
    }

    // Sonar lock-on chime
    try {
      if (typeof audio !== 'undefined') {
        audio.tone?.(1046.5, { type: 'sine', dur: 0.14, vol: 0.10, slide: 1318.5, echo: true });
        audio.tone?.(1567.98, { type: 'triangle', dur: 0.16, vol: 0.06, at: 0.07, echo: true });
      }
    } catch {}

    // If locking onto a Live Field Event, capture it immediately via Visor!
    if (sl.kind === 'event' && _activeEvent) {
      _captureFieldEvent(surface, true);
    }

    _lockTargetX = sl.x;
    _lockTargetZ = sl.z;
    _lockTargetFeatId = sl.featId || '';
    _lockTargetBodyId = bodyId;
    _lockCardTimer = 5.5;

    const typeLabel = sl.kind === 'landmark'
      ? (sl.unexplored ? 'UNCHARTED SIGNAL' : 'GEOLOGICAL LANDMARK')
      : sl.kind === 'exp' ? 'FIELD EXPERIMENT'
      : sl.kind === 'station' ? 'SIGNATURE STATION'
      : 'LIVE SURFACE PHENOMENON';
    const distM = Math.round(sl.dist);
    const bonusHtml = expRevealRes?.newlyDiscovered
      ? `<span class="v9-lc-tag bonus">REVEALED · +${expRevealRes.crystals} ◆ · +${expRevealRes.xp} XP</span>`
      : firstTag ? '<span class="v9-lc-tag bonus">TAGGED · +3 ◆</span>' : `<span class="v9-lc-tag">${distM} m</span>`;
    const routeBtn = sl.kind === 'landmark' && sl.featId && !sl.unexplored
      ? `<button type="button" class="v9-lc-btn gold" id="v9-lc-route">⚡ Ring Race</button>` : '';

    _visorLockCardEl.innerHTML = `
      <div class="v9-lc-head">
        <span class="v9-lc-tag">${typeLabel}</span>
        ${bonusHtml}
      </div>
      <div class="v9-lc-title">${_esc(sl.label)}</div>
      <div class="v9-lc-fact">${_esc(sl.fact || sl.sub || 'Field telemetry locked. Tap below to auto-navigate.')}</div>
      <div class="v9-lc-acts">
        <button type="button" class="v9-lc-btn primary" id="v9-lc-walk">🧭 Navigate (${distM} m)</button>
        ${routeBtn}
      </div>`;
    _visorLockCardEl.classList.remove('hidden');

    const wBtn = _visorLockCardEl.querySelector('#v9-lc-walk');
    if (wBtn) {
      wBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (typeof surface !== 'undefined' && surface.active) {
          if (_lockTargetFeatId) surface.walkToFeature?.(_lockTargetFeatId);
          else surface.setWalkTarget?.(_lockTargetX, _lockTargetZ);
          if (typeof showBanner === 'function') showBanner(`Auto-navigating to <b>${_esc(sl.label)}</b>`, 1.8);
        }
      });
    }
    const rBtn = _visorLockCardEl.querySelector('#v9-lc-route');
    if (rBtn) {
      rBtn.addEventListener('click', e => {
        e.stopPropagation();
        startLandmarkRoute(_lockTargetBodyId, _lockTargetFeatId);
      });
    }
  }

  function _populateVisorSlots(surf) {
    let n = 0;
    const px = surf.pos.x, py = surf.pos.y, pz = surf.pos.z;
    const acts = (typeof SAVE !== 'undefined' && SAVE.planetActs) || {};
    const fog = typeof window !== 'undefined' ? window.DiscoveryFog : null;
    const educatorReveal = !!(fog?.isEducatorRevealAll?.() || (typeof SAVE !== 'undefined' && SAVE?.educatorRevealAll));

    // 1. Every unvisited Landmark (masked until discovered unless Educator Reveal is ON)
    const feats = surf.features || [];
    for (let i = 0; i < feats.length && n < MAX_SLOTS; i++) {
      const f = feats[i];
      if (!f || f.scanned) continue;
      const sl = _slots[n++];
      const sensor = fog?.getSensorClass?.(f.def.kind) || { icon: '◌', label: 'Geological' };
      const isMasked = !educatorReveal;
      sl.active = true;
      sl.key = 'lm:' + f.def.id;
      sl.kind = 'landmark';
      sl.unexplored = isMasked;
      sl.realLabel = f.def.name;
      sl.realFact = f.def.fact || '';
      sl.label = isMasked ? `Uncharted ${sensor.label} Signal` : f.def.name;
      sl.sub = isMasked ? 'Uncharted Signal · +15 ◆' : 'Unvisited Geological Landmark';
      sl.fact = isMasked
        ? `Uncharted ${sensor.label.toLowerCase()} signature detected ahead. Approach this beacon to chart its name, full science dossier & +15 ◆ (+30 XP)!`
        : (f.def.fact || 'Approach to log landmark telemetry & unlock Ring Race.');
      sl.x = f.pos.x;
      sl.y = f.pos.y + 3.2;
      sl.z = f.pos.z;
      sl.dist = Math.hypot(sl.x - px, sl.y - py, sl.z - pz);
      sl.color = '#' + ((f.def.glow || 0x62f5ff) >>> 0).toString(16).padStart(6, '0');
      sl.icon = isMasked ? '◌' : '◇';
      sl.featId = f.def.id;
      sl.actId = '';
    }

    // 2. Every Bespoke Planet Experiment (masked until approached/scanned!)
    const inters = surf._planetInteractables || [];
    for (let i = 0; i < inters.length && n < MAX_SLOTS; i++) {
      const it = inters[i];
      if (!it) continue;
      const done = !!acts[`${surf.bodyId}:${it.id}`];
      const revealed = done || _isExpDiscovered(surf.bodyId, it.id);
      const sl = _slots[n++];
      sl.active = true;
      sl.key = 'exp:' + it.id;
      sl.kind = 'exp';
      sl.unexplored = !revealed;
      sl.realLabel = it.label || it.badgeText || 'Field Experiment';
      sl.realFact = '';
      sl.label = revealed ? sl.realLabel : `Uncharted Field Site #${i + 1}`;
      sl.sub = done ? 'Field Experiment Completed ✓' : (revealed ? 'Active Planetary Field Experiment' : 'Uncharted Field Site · +20 ◆');
      sl.fact = done
        ? `${sl.realLabel} has been logged — re-trigger anytime to replay its 3D scientific sequence.`
        : revealed
          ? `Walk up or press E at ${sl.realLabel} to run this bespoke ${surf.bodyId} mission experiment!`
          : 'Uncharted field experiment signature! Hold Visor lock or approach on foot to identify and earn +20 ◆ (+40 XP).';
      sl.x = it.x;
      sl.y = (it.y || 0) + 2.6;
      sl.z = it.z;
      sl.dist = Math.hypot(sl.x - px, sl.y - py, sl.z - pz);
      sl.color = done ? '#5ae6a8' : '#ffd24a';
      sl.icon = done ? '✓' : (revealed ? '✦' : '◌');
      sl.featId = '';
      sl.actId = it.id;
    }

    // 3. Signature Station
    const st = surf._worldStation;
    if (st && n < MAX_SLOTS) {
      const sl = _slots[n++];
      sl.active = true;
      sl.key = 'station:' + surf.bodyId;
      sl.kind = 'station';
      sl.label = st.cfg?.label || 'Field Station';
      sl.sub = 'World Signature Instrument';
      sl.fact = st.cfg?.msg ? String(st.cfg.msg).replace(/<[^>]+>/g, '') : 'Activate this planetary science instrument for live telemetry (+6 ◆).';
      sl.x = st.x;
      sl.y = (st.y || 0) + 2.8;
      sl.z = st.z;
      sl.dist = Math.hypot(sl.x - px, sl.y - py, sl.z - pz);
      sl.color = st.rewarded ? '#5ae6a8' : '#c084fc';
      sl.icon = '⚙';
      sl.featId = '';
      sl.actId = '';
    }

    // 4. Active Live Surface Field Event
    if (_activeEvent && n < MAX_SLOTS) {
      const ev = _activeEvent;
      const sl = _slots[n++];
      sl.active = true;
      sl.key = 'ev:' + ev.id;
      sl.kind = 'event';
      sl.label = ev.title;
      sl.sub = `Live Field Window · ${Math.ceil(ev.remaining)}s`;
      sl.fact = ev.reading;
      sl.x = ev.x;
      sl.y = ev.y + 2.4;
      sl.z = ev.z;
      sl.dist = Math.hypot(sl.x - px, sl.y - py, sl.z - pz);
      sl.color = '#3ef6ff';
      sl.icon = '⚡';
      sl.featId = '';
      sl.actId = '';
    }

    for (let i = n; i < MAX_SLOTS; i++) _slots[i].active = false;
    return n;
  }

  function _updateVisorFrame(dt, surf) {
    if (!_visorOpen) return;
    if (!surf.active || (typeof G !== 'undefined' && G.phase !== 'surface') || surf.drone?.active || _hasModalOpen()) {
      toggleVisor(false);
      return;
    }
    if (surf.bodyId !== _visorWorldId) {
      _visorWorldId = surf.bodyId;
      _renderVisorTelemetry(_visorWorldId);
    }
    if (typeof camera === 'undefined') return;

    const w = window.innerWidth || 1024;
    const h = window.innerHeight || 768;
    const cx = w * 0.5, cy = h * 0.42;
    const shud = document.getElementById('surface-hud');
    const shudVis = !!(shud && !shud.classList.contains('hidden') && !shud.classList.contains('collapsed'));
    const padLeft = shudVis ? Math.min(w * 0.42, Math.max(84, Math.round((shud.getBoundingClientRect().right || 240) + 74))) : 78;
    const padRight = 96;
    const padTop = 94, padBot = 104;
    const telemRect = _visorTelemEl ? _visorTelemEl.getBoundingClientRect() : null;
    const telemLeft = telemRect && telemRect.width > 10 ? (telemRect.left - 78) : (w - 350);
    const telemBottom = telemRect && telemRect.height > 10 ? (telemRect.bottom + 36) : 310;

    const count = _populateVisorSlots(surf);
    const lockRadius = Math.max(155, Math.min(w, h) * 0.24);
    let bestCenterIdx = -1;
    let bestCenterD = lockRadius;

    for (let i = 0; i < MAX_SLOTS; i++) {
      const sl = _slots[i];
      const pool = _reticlePool[i];
      if (!sl.active) {
        if (pool.visible) { pool.visible = false; pool.el.classList.add('hidden'); }
        continue;
      }

      _tmpV.set(sl.x, sl.y, sl.z);
      _tmpV.project(camera);
      const behind = _tmpV.z > 1.0;
      let sx = (_tmpV.x * 0.5 + 0.5) * w;
      let sy = (-_tmpV.y * 0.5 + 0.5) * h;

      if (behind) {
        sx = w - sx;
        sy = h - sy;
        // Push firmly toward viewport rim when target is behind camera
        const dxB = sx - cx, dyB = sy - cy;
        const lenB = Math.hypot(dxB, dyB) || 1;
        sx = cx + (dxB / lenB) * w;
        sy = cy + (dyB / lenB) * h;
      }

      const onScreen = !behind && sx >= padLeft && sx <= w - padRight && sy >= padTop && sy <= h - padBot;
      let drawX = sx, drawY = sy;
      let arrowChar = '▶';

      if (!onScreen) {
        const dx = sx - cx, dy = sy - cy;
        const ang = Math.atan2(dy, dx);
        const rx = Math.max(40, dx < 0 ? (cx - padLeft) : (w - padRight - cx));
        const ry = Math.max(40, Math.min(cy - padTop, h - cy - padBot));
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const scale = Math.min(Math.abs(rx / (cosA || 1e-4)), Math.abs(ry / (sinA || 1e-4)));
        drawX = _clamp(cx + cosA * scale, padLeft, w - padRight);
        drawY = _clamp(cy + sinA * scale, padTop, h - padBot);
        if (Math.abs(cosA) >= Math.abs(sinA)) arrowChar = cosA >= 0 ? '▶' : '◀';
        else arrowChar = sinA >= 0 ? '▼' : '▲';
      } else {
        const dc = Math.hypot(sx - cx, sy - cy);
        if (dc < bestCenterD) {
          bestCenterD = dc;
          bestCenterIdx = i;
        }
      }

      // Keep ALL reticles & off-screen chevrons clear of the top-right telemetry panel!
      if (drawX > telemLeft && drawY < telemBottom) {
        if (!onScreen || drawX > telemLeft + 36) {
          drawY = Math.min(h - padBot, telemBottom);
        } else {
          drawX = Math.max(padLeft, telemLeft);
        }
      }

      sl.sx = drawX;
      sl.sy = drawY;
      sl.onScreen = onScreen;
      sl._arrowChar = arrowChar;
    }

    // Zero-allocation vertical de-stacking pass so reticles never overlap each other
    for (let i = 0; i < count; i++) {
      const a = _slots[i];
      if (!a.active) continue;
      for (let j = 0; j < i; j++) {
        const b = _slots[j];
        if (!b.active) continue;
        if (Math.abs(a.sx - b.sx) < 142 && Math.abs(a.sy - b.sy) < 46) {
          const minTop = (a.sx > telemLeft) ? telemBottom : padTop;
          const pushDown = b.sy + 48;
          const pushUp = b.sy - 48;
          if (pushDown <= h - padBot) a.sy = pushDown;
          else if (pushUp >= minTop) a.sy = pushUp;
          else a.sy = _clamp(pushDown, minTop, h - padBot);
        }
      }
    }

    // Fallback lock-on: if no reticle sits inside lockRadius, pick the closest forward on-screen target within 320px
    if (bestCenterIdx < 0) {
      let bestFbD = Math.min(340, Math.min(w, h) * 0.42);
      for (let i = 0; i < count; i++) {
        const sl = _slots[i];
        if (!sl.active || !sl.onScreen) continue;
        const d = Math.hypot(sl.sx - cx, sl.sy - cy);
        if (d < bestFbD) { bestFbD = d; bestCenterIdx = i; }
      }
    }

    for (let i = 0; i < count; i++) {
      const sl = _slots[i];
      const pool = _reticlePool[i];
      if (!sl.active) continue;

      if (!pool.visible) { pool.visible = true; pool.el.classList.remove('hidden'); }
      const rxPx = Math.round(sl.sx);
      const ryPx = Math.round(sl.sy);
      if (pool.lastX !== rxPx || pool.lastY !== ryPx) {
        pool.lastX = rxPx;
        pool.lastY = ryPx;
        pool.el.style.transform = `translate3d(${rxPx}px,${ryPx}px,0) translate(-50%,-50%)`;
      }

      if (pool.lastCol !== sl.color) {
        pool.lastCol = sl.color;
        pool.el.style.setProperty('--rc', sl.color);
      }
      if (pool.lastName !== sl.label) {
        pool.lastName = sl.label;
        pool.nameEl.textContent = sl.label;
      }
      if (pool.lastIco !== sl.icon) {
        pool.lastIco = sl.icon;
        pool.icoEl.textContent = sl.icon;
      }
      const distM = Math.round(sl.dist);
      if (pool.lastDist !== distM) {
        pool.lastDist = distM;
        pool.distEl.textContent = `${distM} m`;
      }
      const off = !sl.onScreen;
      if (pool.lastOff !== off) {
        pool.lastOff = off;
        pool.el.classList.toggle('offscreen', off);
      }
      if (off && pool.arrEl.textContent !== sl._arrowChar) {
        pool.arrEl.textContent = sl._arrowChar;
      }
    }

    for (let i = 0; i < count; i++) {
      const pool = _reticlePool[i];
      const isLocking = (bestCenterIdx === i);
      if (pool.lastLock !== isLocking) {
        pool.lastLock = isLocking;
        pool.el.classList.toggle('locking', isLocking);
      }
    }

    // Active 0.75 s lock-on near viewport center (< 110 px)
    if (bestCenterIdx >= 0) {
      const sl = _slots[bestCenterIdx];
      if (_lockKey !== sl.key) {
        _lockKey = sl.key;
        _lockProg = 0;
      }
      const visorMul = (window.RPGProgression?.tuning?.().visorSpeedMul ?? 1) * (window.EngineConfig?.v?.visorLockSpeed ?? 1);
      _lockProg = Math.min(1, _lockProg + (dt * visorMul) / 0.75);
      if (_lockProg >= 1 && _lockedSlotKey !== sl.key) {
        _lockedSlotKey = sl.key;
        _showVisorLockCard(sl, surf.bodyId);
      }
    } else {
      _lockProg = Math.max(0, _lockProg - dt * 2.2);
      if (_lockProg <= 0.01) _lockKey = '';
    }

    // Update SVG lock ring smoothly (circumference 2*pi*38 = 238.76)
    if (_visorRingArcEl) {
      const dashOff = 238.76 * (1 - _lockProg);
      _visorRingArcEl.setAttribute('stroke-dashoffset', dashOff.toFixed(1));
    }
    if (_visorCrossEl) {
      _visorCrossEl.classList.toggle('locking', _lockProg > 0.02);
      _visorCrossEl.classList.toggle('locked', _lockProg >= 0.99);
    }

    if (_lockCardTimer > 0) {
      _lockCardTimer -= dt;
      if (_lockCardTimer <= 0 && _lockProg < 0.5) _clearLockCard();
    }
  }

  // --------------------------------------------------------------------------
  // Pillar 2: Reactivated 6-Gate Survey Ring Courses (06h-survey-route.js)
  // --------------------------------------------------------------------------
  function startLandmarkRoute(bodyId, featId) {
    if (typeof surface === 'undefined' || !surface.active) return false;
    if (bodyId && surface.bodyId !== bodyId) return false;
    if (!Array.isArray(surface.features) || !surface.features.length) return false;

    const f = (featId ? surface.features.find(x => x.def.id === featId) : null) || surface.features[0];
    if (!f) return false;

    // Close visor & quick card for an unobstructed jetpack/rover run
    if (_visorOpen) toggleVisor(false);
    window.__closeQuickCard?.();
    if (surface.drone?.active) surface.recallScoutDrone?.();

    const deck = surface.spec?.mode === 'clouddeck';
    const dToFeat = Math.hypot(surface.pos.x - f.pos.x, surface.pos.z - f.pos.z);

    // Keep player comfortably inside the 70 m leash & near Gate 1 so race starts immediately!
    if (dToFeat > 46) {
      const ang = Math.atan2(surface.pos.x - f.pos.x, surface.pos.z - f.pos.z);
      const stageR = deck ? 8.5 : 19.5;
      let sx = _clamp(f.pos.x + Math.sin(ang) * stageR, -62, 62);
      let sz = _clamp(f.pos.z + Math.cos(ang) * stageR, -62, 62);
      if (deck && typeof surface._onDeck === 'function' && !surface._onDeck(sx, sz)) {
        sx = f.pos.x;
        sz = f.pos.z + (f.pos.z < 14 ? 6.5 : -6.5);
        if (!surface._onDeck(sx, sz)) { sx = f.pos.x; sz = f.pos.z; }
      }
      const shore = surface._clampLakeShorePos?.(sx, sz, 1.5);
      if (shore?.clamped) { sx = shore.x; sz = shore.z; }
      const sy = deck ? 0 : surface.getHeight(sx, sz);
      surface.pos.set(sx, sy, sz);
      surface.vel.set(0, 0, 0);
      surface.velY = 0;
      surface.grounded = true;
      if (surface.rover?.active && surface.rover.vel) surface.rover.vel.set(0, 0, 0);
    }

    const ok = surface.startRoute?.(f.def.id);
    if (!ok) return false;

    // Aim camera cleanly at Gate 1
    const g0 = surface.route?.gates?.[0]?.pos;
    if (g0) {
      const dx = g0.x - surface.pos.x, dz = g0.z - surface.pos.z;
      surface.yaw = Math.atan2(dx, dz);
      surface.camYaw = surface.yaw + Math.PI;
    }

    const r = surface.getRouteStatus?.();
    if (typeof audio !== 'undefined') {
      audio.tone?.(523.25, { type: 'triangle', dur: 0.14, vol: 0.11, echo: true });
      audio.tone?.(783.99, { type: 'triangle', dur: 0.22, vol: 0.12, at: 0.11, slide: 1046.5, echo: true });
    }
    if (typeof showBanner === 'function') {
      showBanner(`⚡ <b>Ring Race: ${_esc(f.def.name)}</b> · Fly through all 6 rings (Par ${r ? r.par : 20}s) · <b>Shift</b> Jetpack · <b>R</b> Rover!`, 4.0);
    }
    try {
      window.dispatchEvent(new CustomEvent('sso:route-start', {
        detail: { bodyId: surface.bodyId, featId: f.def.id, name: f.def.name, par: r?.par || 0 }
      }));
    } catch {}
    return true;
  }

  function startWorldRoute() {
    if (typeof surface === 'undefined' || !surface.active || !surface.features?.length) return false;
    if (surface.nearFeature) return startLandmarkRoute(surface.bodyId, surface.nearFeature.def.id);
    const medals = _getWorldRouteMap(surface.bodyId);
    let best = null, bestScore = Infinity;
    for (let i = 0; i < surface.features.length; i++) {
      const f = surface.features[i];
      const d = Math.hypot(f.pos.x - surface.pos.x, f.pos.z - surface.pos.z);
      const mRank = MEDAL_RANK[medals[f.def.id]?.medal] || 0;
      // Prefer nearest unmedaled/non-gold landmark
      const score = d + mRank * 24;
      if (score < bestScore) { bestScore = score; best = f; }
    }
    return best ? startLandmarkRoute(surface.bodyId, best.def.id) : false;
  }

  // Enhance Landmark Discovery cards (#v52-quick-card) with a 1-tap ⚡ Ring Race CTA
  function _installDiscoveryRouteHook() {
    if (_discoveryHooked || typeof window.__openFeatureDiscovery !== 'function') return;
    _discoveryHooked = true;
    const orig = window.__openFeatureDiscovery;
    window.__openFeatureDiscovery = function (arg) {
      const res = orig.apply(this, arguments);
      try {
        if (typeof G !== 'undefined' && G.phase === 'surface' && typeof surface !== 'undefined' && surface.active) {
          const card = document.getElementById('v52-quick-card');
          const acts = card && !card.classList.contains('hidden') ? card.querySelector('.qc-acts') : null;
          if (acts && !acts.querySelector('[data-qc="route"], [data-qc="race"]')) {
            const wantId = arg?.def?.id || arg?.id || '';
            const wantName = arg?.def?.name || arg?.name || '';
            const feat = surface.features.find(f => (wantId && f.def.id === wantId) || (wantName && f.def.name === wantName));
            if (feat) {
              const medal = getBestRouteMedal(surface.bodyId, feat.def.id);
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'qc-btn';
              btn.dataset.qc = 'route';
              btn.style.cssText = 'border-color:rgba(255,210,74,0.68);color:#ffe799;background:rgba(245,158,11,0.18);';
              btn.textContent = medal ? `⚡ Ring Race ${getMedalIcon(medal)}` : '⚡ Ring Race';
              btn.addEventListener('click', e => {
                e.stopPropagation();
                startLandmarkRoute(surface.bodyId, feat.def.id);
              });
              acts.insertBefore(btn, acts.querySelector('[data-qc="keep"]') || null);
            }
          }
        }
      } catch {}
      return res;
    };
  }

  // --------------------------------------------------------------------------
  // Pillar 4: Dynamic Live Planetary Surface Field Windows
  // --------------------------------------------------------------------------
  function _ensureEventBeacon(surf) {
    if (_eventBeacon && _eventBeacon.group.parent === surf.worldGroup) return _eventBeacon;
    if (typeof GEO === 'undefined' || !surf.worldGroup) return null;

    const group = new THREE.Group();
    group.name = 'v9_live_field_event_beacon';

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef6ff, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x3ef6ff, transparent: true, opacity: 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });

    // Strictly shared GEO.torusThin & GEO.cyl — ZERO new geometries created or leaked!
    const outer = new THREE.Mesh(GEO.torusThin, ringMat);
    outer.rotation.x = Math.PI * 0.5;
    outer.position.y = 0.22;
    outer.scale.set(2.4, 2.4, 1.2);

    const inner = new THREE.Mesh(GEO.torusThin, innerMat);
    inner.position.y = 1.65;
    inner.scale.set(1.15, 1.15, 1.15);

    const beam = new THREE.Mesh(GEO.cyl, beamMat);
    beam.position.y = 13.0;
    beam.scale.set(0.22, 26.0, 0.22);

    group.add(outer, inner, beam);
    group.visible = false;
    surf.worldGroup.add(group);

    _eventBeacon = { group, outer, inner, beam, ringMat, innerMat, beamMat };
    return _eventBeacon;
  }

  function _isSpotClear(surf, x, z) {
    const deck = surf.spec?.mode === 'clouddeck';
    if (deck) {
      if (typeof surf._onDeck === 'function' && !surf._onDeck(x, z)) return false;
    } else {
      if (Math.abs(x) > 92 || Math.abs(z) > 92) return false;
      const shore = surf._clampLakeShorePos?.(x, z, 2.2);
      if (shore?.clamped) return false;
    }
    if (Math.hypot(x, z - 13) < (deck ? 6.5 : 10.5)) return false;
    if (surf.shipPos && Math.hypot(x - surf.shipPos.x, z - surf.shipPos.z) < 6.5) return false;
    if (surf.basePos && Math.hypot(x - surf.basePos.x, z - surf.basePos.z) < 6.5) return false;
    const feats = surf.features || [];
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      const fr = Math.max(5.2, (f.def?.ringR || 4.5) + 1.5);
      if (Math.hypot(x - f.pos.x, z - f.pos.z) < (deck ? 4.8 : fr)) return false;
    }
    if (surf._worldStation && Math.hypot(x - surf._worldStation.x, z - surf._worldStation.z) < 5.5) return false;
    const inters = surf._planetInteractables || [];
    for (let i = 0; i < inters.length; i++) {
      if (Math.hypot(x - inters[i].x, z - inters[i].z) < 5.5) return false;
    }
    const orbs = surf.triviaOrbs || [];
    for (let i = 0; i < orbs.length; i++) {
      if (!orbs[i].collected && Math.hypot(x - orbs[i].x, z - orbs[i].z) < 6.8) return false;
    }
    const toys = surf.toys || [];
    for (let i = 0; i < toys.length; i++) {
      if (typeof toys[i].x === 'number' && Math.hypot(x - toys[i].x, z - toys[i].z) < 5.5) return false;
    }
    const srings = surf._stormRings || [];
    for (let i = 0; i < srings.length; i++) {
      if (Math.hypot(x - srings[i].x, z - srings[i].z) < 5.5) return false;
    }
    return true;
  }

  function _findClearEventSpot(surf) {
    const deck = surf.spec?.mode === 'clouddeck';
    const baseAngle = Math.random() * Math.PI * 2;

    // 1. Standard 18-32 m ring around player
    for (let attempt = 0; attempt < 28; attempt++) {
      const ang = baseAngle + (attempt / 28) * Math.PI * 2 + (attempt % 3) * 0.13;
      const dist = 18 + ((attempt * 5.3) % 14);
      const x = surf.pos.x + Math.cos(ang) * dist;
      const z = surf.pos.z + Math.sin(ang) * dist;
      if (_isSpotClear(surf, x, z)) {
        return { x, y: deck ? 0 : surf.getHeight(x, z), z };
      }
    }

    // 2. Clouddeck fallback: pick a clear spot on a walkable bridge or observation deck rim
    if (deck) {
      const feats = surf.features || [];
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        const mx = f.pos.x * 0.52, mz = 14 + (f.pos.z - 14) * 0.52;
        if (typeof surf._onDeck === 'function' && surf._onDeck(mx, mz)) {
          const d = Math.hypot(mx - surf.pos.x, mz - surf.pos.z);
          if (d >= 8 && d <= 42) return { x: mx, y: 0, z: mz };
        }
      }
      // Hub rim fallback
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const x = Math.cos(a) * 12.5, z = 14 + Math.sin(a) * 12.5;
        if (typeof surf._onDeck === 'function' && surf._onDeck(x, z) && Math.hypot(x - surf.pos.x, z - surf.pos.z) >= 7) {
          return { x, y: 0, z };
        }
      }
      return { x: 0, y: 0, z: 2.5 };
    }

    // 3. Solid terrain fallback
    const x = _clamp(surf.pos.x + Math.cos(baseAngle) * 22, -84, 84);
    const z = _clamp(surf.pos.z + Math.sin(baseAngle) * 22, -84, 84);
    return { x, y: surf.getHeight(x, z), z };
  }

  function _hideFieldEventVisuals() {
    if (_eventBeacon) _eventBeacon.group.visible = false;
    if (_eventChipEl) _eventChipEl.classList.add('hidden');
    _eventChipLastSec = -1;
    _eventChipLastDist = -1;
  }

  function spawnFieldEventNow() {
    if (typeof surface === 'undefined' || !surface.active) return null;
    _ensureDOM();
    const def = FIELD_EVENTS[surface.bodyId] || DEFAULT_FIELD_EVENT;
    const spot = _findClearEventSpot(surface);
    const beacon = _ensureEventBeacon(surface);
    if (beacon) {
      beacon.group.position.set(spot.x, spot.y, spot.z);
      beacon.ringMat.color.setHex(def.color);
      beacon.beamMat.color.setHex(def.color);
      beacon.group.visible = true;
    }

    _activeEvent = {
      bodyId: surface.bodyId,
      id: def.id,
      title: def.title,
      shortTitle: def.shortTitle,
      reading: def.reading,
      color: def.color,
      x: spot.x,
      y: spot.y,
      z: spot.z,
      remaining: 26.0,
      totalDur: 26.0
    };

    const titleEl = _eventChipEl?.querySelector('#v9-ev-title');
    if (titleEl) titleEl.textContent = `⚡ ${def.title}`;
    _eventChipLastSec = -1;
    _eventChipLastDist = -1;
    _eventChipEl?.classList.remove('hidden');

    if (typeof audio !== 'undefined') {
      audio.tone?.(587.33, { type: 'sine', dur: 0.22, vol: 0.09, slide: 880, echo: true });
      audio.tone?.(880, { type: 'triangle', dur: 0.20, vol: 0.06, at: 0.12, slide: 1174.66, echo: true });
    }
    return {
      bodyId: _activeEvent.bodyId,
      id: _activeEvent.id,
      title: _activeEvent.title,
      x: _activeEvent.x,
      y: _activeEvent.y,
      z: _activeEvent.z,
      remaining: _activeEvent.remaining,
      radius: 4.5
    };
  }

  function _captureFieldEvent(surf, viaVisor) {
    const ev = _activeEvent;
    if (!ev) return;
    _activeEvent = null;
    _hideFieldEventVisuals();
    _eventTimer = 48 + Math.random() * 20;

    let total = 1;
    if (typeof SAVE !== 'undefined') {
      SAVE.fieldEvents = SAVE.fieldEvents || {};
      SAVE.fieldEvents[ev.bodyId] = (SAVE.fieldEvents[ev.bodyId] || 0) + 1;
      total = SAVE.fieldEvents[ev.bodyId];
      SAVE.crystals = (SAVE.crystals || 0) + 15;
      if (typeof persistSave === 'function') persistSave();
      if (typeof updateHudReadouts === 'function') updateHudReadouts();
    }

    try {
      if (surf?.fx) {
        _tmpV2.set(ev.x, ev.y + 1.3, ev.z);
        surf.fx.burst(_tmpV2, { count: 36, speed: 7.4, size: 0.44, life: 0.95, colors: [ev.color, 0xffd24a, 0xffffff] });
      }
    } catch {}
    try {
      if (typeof audio !== 'undefined') {
        audio.tone?.(659.25, { type: 'triangle', dur: 0.18, vol: 0.11, echo: true });
        audio.tone?.(880.0, { type: 'sine', dur: 0.24, vol: 0.11, at: 0.09, echo: true });
        audio.tone?.(1318.5, { type: 'sine', dur: 0.34, vol: 0.10, at: 0.18, echo: true });
      }
    } catch {}
    try {
      if (typeof showBanner === 'function') {
        showBanner(`⚡ <b>Rare Field Reading: ${_esc(ev.title)}</b> (+15 ◆) · ${_esc(ev.reading)}`, 5.2);
      }
    } catch {}
    try {
      if (typeof CosmicJournal !== 'undefined' && typeof CosmicJournal.record === 'function') {
        CosmicJournal.record({
          kind: 'field-event',
          id: `${ev.bodyId}:${ev.id}:${Date.now()}`,
          title: ev.title,
          subtitle: `${(typeof getBodyMeta === 'function' ? getBodyMeta(ev.bodyId)?.name : ev.bodyId)} · Rare Live Reading (+15 ◆)`,
          worldId: ev.bodyId
        });
      }
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('sso:field-event', {
        detail: {
          bodyId: ev.bodyId,
          eventId: ev.id,
          title: ev.title,
          reading: ev.reading,
          via: viaVisor ? 'visor' : 'proximity',
          crystals: 15,
          totalCaptured: total
        }
      }));
    } catch {}
  }

  function _updateFieldEvent(dt, t, surf) {
    const blocked = _hasModalOpen() || !!surf.route || !!surf.drone?.active || (typeof G !== 'undefined' && G.phase !== 'surface');

    if (!_activeEvent) {
      if (blocked) return;
      _eventTimer -= dt;
      if (_eventTimer <= 0) {
        spawnFieldEventNow();
      }
      return;
    }

    // Pause countdown cleanly while modal is open so player never loses an event mid-trivia
    if (!blocked) {
      _activeEvent.remaining -= dt;
    }

    const ev = _activeEvent;
    const dist = Math.hypot(surf.pos.x - ev.x, surf.pos.z - ev.z);

    // Animate single shared-GEO beacon (respecting ComfortUI reduced motion)
    if (_eventBeacon && _eventBeacon.group.visible) {
      const calm = _reducedMotion();
      const rate = calm ? 1.1 : 3.8;
      const pulse = 0.5 + 0.5 * Math.sin(t * rate);
      _eventBeacon.outer.rotation.z = t * (calm ? 0.35 : 1.3);
      const sOut = 2.15 + pulse * (calm ? 0.16 : 0.45);
      _eventBeacon.outer.scale.set(sOut, sOut, 1.1);
      _eventBeacon.ringMat.opacity = 0.48 + pulse * 0.40;

      _eventBeacon.inner.rotation.y = t * (calm ? 0.45 : 1.9);
      _eventBeacon.inner.rotation.x = Math.sin(t * (calm ? 0.5 : 1.4)) * 0.55;
      _eventBeacon.inner.position.y = 1.65 + Math.sin(t * (calm ? 0.8 : 2.6)) * 0.28;
      _eventBeacon.beamMat.opacity = 0.14 + pulse * (calm ? 0.08 : 0.16);
    }

    // Update live chip distance & countdown ONLY when integer values change
    if (_eventChipEl) {
      _eventChipEl.classList.toggle('hidden', blocked);
      const sec = Math.max(0, Math.ceil(ev.remaining));
      if (sec !== _eventChipLastSec && _eventChipTimeEl) {
        _eventChipLastSec = sec;
        _eventChipTimeEl.textContent = `· ${sec}s left`;
      }
      const distM = Math.round(dist);
      if (distM !== _eventChipLastDist && _eventChipDistEl) {
        _eventChipLastDist = distM;
        _eventChipDistEl.textContent = `${distM} m`;
      }
    }

    // Proximity capture (< 4.5 m)
    if (!blocked && dist <= 4.5) {
      _captureFieldEvent(surf, false);
      return;
    }

    // Window expired
    if (ev.remaining <= 0) {
      const title = ev.title;
      _activeEvent = null;
      _hideFieldEventVisuals();
      _eventTimer = 48 + Math.random() * 20;
      if (typeof showBanner === 'function' && !blocked) {
        showBanner(`⚡ ${_esc(title)} subsided — keep exploring for the next live window.`, 2.4);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Non-Intrusive NASA Media Peek Pill & Planetary Field Seal Celebration Toast
  // --------------------------------------------------------------------------
  function _hideMediaPeek() {
    _mediaPeekTimer = 0;
    if (_mediaPeekEl) _mediaPeekEl.classList.add('hidden');
  }

  function offerMediaPeek(entry) {
    if (!entry) return;
    _ensureDOM();
    const isVideo = !!(entry.video || entry.videoUrl || entry.mediaType === 'video' || entry.kind === 'video');
    const title = entry.shortTitle || entry.title || 'NASA Archive';
    const openBtn = _mediaPeekEl.querySelector('#v9-mp-open');
    if (openBtn) {
      openBtn.textContent = `${isVideo ? '🎬' : '📷'} Real NASA ${isVideo ? 'Video' : 'Photo'} · ${String(title).slice(0, 26)}`;
      openBtn.onclick = e => {
        e.stopPropagation();
        _hideMediaPeek();
        if (_visorOpen) toggleVisor(false);
        if (window.NasaMediaArchive?.openTheater) window.NasaMediaArchive.openTheater(entry);
        else if (typeof openCodex === 'function') openCodex('photos');
      };
    }
    _mediaPeekEl.classList.toggle('visor-shift', _visorOpen);
    _mediaPeekEl.classList.remove('hidden');
    _mediaPeekTimer = 11.0;
  }

  function _hideSealToast() {
    _sealToastTimer = 0;
    if (_sealToastEl) _sealToastEl.classList.add('hidden');
  }

  function _showSealToast(bodyId, worldName) {
    _ensureDOM();
    _sealToastEl.innerHTML = `
      <div class="v9-st-h">
        <span class="v9-st-badge">🏅 Planetary Field Seal · +25 ◆ · +120 XP</span>
        <button type="button" class="v9-st-x" id="v9-st-x" aria-label="Close">✕</button>
      </div>
      <div class="v9-st-title">${_esc(worldName)} Expedition Mastered!</div>
      <div class="v9-st-sub">All landmarks &amp; field science logged on ${_esc(worldName)}. Watch authentic archival NASA footage from this world!</div>
      <div class="v9-st-acts">
        <button type="button" class="v9-st-btn" id="v9-st-nasa">🎬 Watch Real NASA Highlight</button>
      </div>`;
    _sealToastEl.classList.remove('hidden');
    _sealToastTimer = 12.0;
    _sealToastEl.querySelector('#v9-st-x').addEventListener('click', e => { e.stopPropagation(); _hideSealToast(); });
    _sealToastEl.querySelector('#v9-st-nasa').addEventListener('click', e => {
      e.stopPropagation();
      _hideSealToast();
      if (_visorOpen) toggleVisor(false);
      const arch = window.NasaMediaArchive;
      if (arch?.openTheater) {
        const media = arch.getForWorld ? arch.getForWorld(bodyId) : bodyId;
        arch.openTheater(media);
      } else if (typeof openCodex === 'function') {
        openCodex('photos');
      }
    });
  }

  // --------------------------------------------------------------------------
  // Per-frame Update & Surface Exit (called from planets/00-registry.js on ALL 40 worlds!)
  // --------------------------------------------------------------------------
  function _bindPlanetActListener() {
    if (_planetActListenerBound || typeof window === 'undefined') return;
    _planetActListenerBound = true;
    window.addEventListener('sso:planet-act', e => {
      const bId = e?.detail?.bodyId;
      if (!bId) return;
      if (e.detail?.actId) {
        _revealExperiment(bId, e.detail.actId, e.detail.label, 'interact');
      }
      if (typeof surface !== 'undefined' && surface.active && surface.bodyId === bId) {
        syncExperimentChecklistFog(surface);
      }
      if (_visorOpen && _visorWorldId === bId) _renderVisorTelemetry(bId);
      checkExpeditionMastery(bId);
    });
    window.addEventListener('sso:feature-discovered', e => {
      const bId = e?.detail?.bodyId;
      if (typeof surface !== 'undefined' && surface.active && (!bId || surface.bodyId === bId)) {
        syncExperimentChecklistFog(surface);
      }
      if (_visorOpen && bId && _visorWorldId === bId) _renderVisorTelemetry(bId);
    });
    window.addEventListener('sso:discovery-fog-changed', () => {
      if (typeof surface !== 'undefined' && surface.active) {
        syncExperimentChecklistFog(surface);
      }
    });
  }

  function update(dt, t, surf) {
    if (!surf || !surf.active) return;
    if (!_discoveryHooked) _installDiscoveryRouteHook();
    if (!_planetActListenerBound) _bindPlanetActListener();

    // Detect planet entry / switch
    if (surf.bodyId !== _lastWorldId) {
      _lastWorldId = surf.bodyId;
      _eventTimer = 48 + Math.random() * 20;
      _activeEvent = null;
      _hideFieldEventVisuals();
      _wasRouteActive = false;
      _lastScanCount = -1;
      _lastToolMask = -1;
      _lastExpDiscMask = -1;
      _syncRouteSaves(surf.bodyId);
      syncExperimentChecklistFog(surf);
    }

    // Track Survey Ring Route completion to sync SAVE.routes + HUD medal badges + mastery
    const routeActive = !!surf.route;
    if (routeActive && !_wasRouteActive) {
      _wasRouteActive = true;
      _routeSnap = JSON.stringify((typeof SAVE !== 'undefined' && SAVE.routeMedals?.[surf.bodyId]) || {});
    } else if (!routeActive && _wasRouteActive) {
      _wasRouteActive = false;
      _syncRouteSaves(surf.bodyId);
      const nowSnap = JSON.stringify((typeof SAVE !== 'undefined' && SAVE.routeMedals?.[surf.bodyId]) || {});
      if (nowSnap !== _routeSnap) {
        if (typeof renderSurfaceHud === 'function') renderSurfaceHud();
        if (_visorOpen) _renderVisorTelemetry(surf.bodyId);
        checkExpeditionMastery(surf.bodyId);
      }
    }

    // Zero-alloc proximity discovery for unexplored surface experiments (approach <= 9.5 m)
    const inters = surf._planetInteractables;
    if (inters && inters.length && !surf.drone?.active) {
      let expMask = 0;
      const px = surf.pos.x, pz = surf.pos.z;
      for (let i = 0; i < inters.length; i++) {
        const it = inters[i];
        if (!it) continue;
        let disc = _isExpDiscovered(surf.bodyId, it.id, true);
        if (!disc) {
          const dx = it.x - px, dz = it.z - pz;
          if (dx * dx + dz * dz <= 90.25) { // 9.5m squared
            const res = _revealExperiment(surf.bodyId, it.id, it.label, 'approach');
            disc = true;
            if (res.newlyDiscovered) {
              try {
                if (surf.fx) {
                  _tmpV2.set(it.x, (it.y || 0) + 1.4, it.z);
                  surf.fx.burst(_tmpV2, { count: 28, speed: 6.2, size: 0.42, life: 0.85, colors: [0xffd24a, 0x62f5ff, 0xffffff] });
                }
              } catch {}
              try { audio?.tone?.(880, { type: 'triangle', dur: 0.22, vol: 0.09, slide: 1318.5, echo: true }); } catch {}
              if (typeof showBanner === 'function') {
                showBanner(`✦ Field Site Discovered: <b>${_esc(it.label)}</b> (+${res.crystals} ◆ · +${res.xp} XP) — press <b>E</b> to activate!`, 3.6);
              }
            }
          }
        }
        if (disc) expMask |= (1 << i);
      }
      if (expMask !== _lastExpDiscMask) {
        _lastExpDiscMask = expMask;
        syncExperimentChecklistFog(surf);
      }
    }

    // Lightweight zero-alloc mastery watch (landmarks + core drill / seismic)
    let scanCount = 0;
    const feats = surf.features || [];
    for (let i = 0; i < feats.length; i++) if (feats[i].scanned) scanCount++;
    const toolMask = (typeof SAVE !== 'undefined' && SAVE.coresDrilled?.[surf.bodyId] ? 1 : 0)
      | (typeof SAVE !== 'undefined' && SAVE.seismicDone?.[surf.bodyId] ? 2 : 0);
    if (scanCount !== _lastScanCount || toolMask !== _lastToolMask) {
      const prevScan = _lastScanCount;
      _lastScanCount = scanCount;
      _lastToolMask = toolMask;
      if (prevScan >= 0) {
        if (_visorOpen) _renderVisorTelemetry(surf.bodyId);
        checkExpeditionMastery(surf.bodyId);
      }
    }

    // Update non-blocking pill/toast timers
    if (_mediaPeekTimer > 0) {
      _mediaPeekTimer -= dt;
      if (_mediaPeekTimer <= 0) _hideMediaPeek();
    }
    if (_sealToastTimer > 0) {
      _sealToastTimer -= dt;
      if (_sealToastTimer <= 0) _hideSealToast();
    }

    // Update Live Field Event & Field Analysis Visor
    _updateFieldEvent(dt, t, surf);
    _updateVisorFrame(dt, surf);
  }

  function exit() {
    if (_visorOpen) toggleVisor(false);
    _activeEvent = null;
    _eventBeacon = null; // worldGroup is disposed by disposeChildren(surface.worldGroup)
    _wasRouteActive = false;
    _lastWorldId = '';
    _lastScanCount = -1;
    _lastToolMask = -1;
    _lastExpDiscMask = -1;
    _hideFieldEventVisuals();
    _hideMediaPeek();
    _hideSealToast();
  }

  const api = {
    get visorOpen() { return _visorOpen; },
    toggleVisor,
    startLandmarkRoute,
    startWorldRoute,
    getBestRouteMedal,
    getMedalIcon,
    getExpeditionStatus,
    checkExpeditionMastery,
    syncExperimentChecklistFog,
    spawnFieldEventNow,
    getActiveFieldEvent() { return _activeEvent; },
    offerMediaPeek,
    update,
    exit
  };

  if (typeof window !== 'undefined') window.SurfaceExpedition = api;
})();
