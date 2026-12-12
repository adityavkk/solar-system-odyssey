// ============================================================================
// 37-v14-witness-points.js — Odyssey v14.0 "One True Universe"
// Witness Points: 7 Historic NASA Photographs as Live 3D Geometry
//
// Lets explorers stand at the exact 3D position, UTC instant, and optical field
// of view of 7 iconic NASA photographs — watching live 3D planetary & stellar
// geometry dissolve directly into the authentic archival NASA frame.
//
// Zero persistent flight HUD buttons; zero new image weight in HTML (reuses
// sky-media/history/ assets with offline STATIC_PHOTOS fallback); zero memory
// leaks on close; iPad landscape (1024x768) & portrait (768x1024) safe.
//
// Exposes: window.WitnessPoints
//   - list(), openPicker(), jumpTo(id, opts), close(opts)
//   - setDissolve(t), getState(), checkProximity()
// ============================================================================
const WitnessPoints = (() => {
  'use strict';

  const DEG = Math.PI / 180;
  const OBLIQUITY_RAD = 23.4392911 * DEG;
  const COS_OBL = Math.cos(OBLIQUITY_RAD);
  const SIN_OBL = Math.sin(OBLIQUITY_RAD);
  const MS_PER_DAY = 86400000;
  const DEFAULT_FLIGHT_FOV = 50;

  // --------------------------------------------------------------------------
  // 1. Canonical 7 Historic NASA Witness Points (Zero New Bundle Weight)
  // --------------------------------------------------------------------------
  const POINTS = [
    {
      id: 'earthrise',
      mission: 'Apollo 8',
      title: 'Earthrise',
      shortPill: '1968 · Earthrise',
      year: 1968,
      utc: '1968-12-24T16:40:00Z',
      utcMs: Date.UTC(1968, 11, 24, 16, 40, 0),
      dateDisplay: '1968-12-24 · 16:40 UTC',
      distanceLabel: '110 km lunar orbit · 384,400 km from Earth',
      opticsLabel: 'Hasselblad 500EL · 250 mm Sonnar · 12.8° FOV',
      realFovDeg: 12.8,
      viewFovDeg: 12.8,
      photo: 'sky-media/history/apollo8_earthrise.jpg',
      fallbackBodyIds: ['moon', 'earth'],
      credit: 'NASA / William Anders (AS08-14-2383)',
      aspect: 960 / 960,
      anchorBody: 'moon',
      anchorTarget: 'earth',
      anchorU: 0.5656,
      anchorV: 0.5365,
      reticle: 'hasselblad',
      caption: 'Christmas Eve 1968 · 110 km above the lunar horizon · Earth rises only from orbit — from the lunar surface, Earth hangs forever in one spot.',
      narration: 'Apollo 8, Earthrise. Christmas Eve 1968, 110 kilometers above the lunar horizon. Earth rises only from orbit; from the lunar surface, Earth hangs forever in one spot.'
    },
    {
      id: 'pale_blue_dot',
      mission: 'Voyager 1',
      title: 'Pale Blue Dot',
      shortPill: '1990 · Pale Blue Dot',
      year: 1990,
      utc: '1990-02-14T04:48:00Z',
      utcMs: Date.UTC(1990, 1, 14, 4, 48, 0),
      dateDisplay: '1990-02-14 · 04:48 UTC',
      distanceLabel: '6.0 billion km (40.5 AU) · 32° above ecliptic',
      opticsLabel: 'Voyager NAC · 0.42° FOV',
      realFovDeg: 0.42,
      viewFovDeg: 0.42,
      photo: 'sky-media/history/voyager_pale_blue_dot.jpg',
      fallbackBodyIds: ['earth'],
      credit: 'NASA / JPL-Caltech (PIA00452)',
      aspect: 708 / 960,
      anchorBody: null,
      anchorTarget: 'earth',
      // Exact measured Earth pixel (538, 538) in 708x960 voyager_pale_blue_dot.jpg inside the amber sunbeam!
      anchorU: 538 / 708,
      anchorV: 538 / 960,
      targetAU: 40.5,
      targetLatDeg: 32.0,
      targetLonDeg: 255.0,
      viewLatDeg: 32.0,
      viewLonDeg: 255.0,
      reticle: 'voyager_nac',
      caption: '14 Feb 1990 · 6.0 billion km (40.5 AU) · 32° above the ecliptic · Earth spans 0.12 of a single pixel in a sunbeam.',
      narration: 'Voyager 1, Pale Blue Dot. February 14, 1990, six billion kilometers out and 32 degrees above the ecliptic. Earth spans twelve hundredths of a single pixel suspended in a sunbeam.'
    },
    {
      id: 'earth_smiled',
      mission: 'Cassini',
      title: 'The Day the Earth Smiled',
      shortPill: '2013 · Earth Smiled',
      year: 2013,
      utc: '2013-07-19T21:27:00Z',
      utcMs: Date.UTC(2013, 6, 19, 21, 27, 0),
      dateDisplay: '2013-07-19 · 21:27 UTC',
      distanceLabel: '1.44 billion km · Saturn eclipse shadow',
      opticsLabel: 'Cassini Wide-Angle Camera · 18° FOV',
      realFovDeg: 18.0,
      viewFovDeg: 18.0,
      photo: 'sky-media/history/cassini_earth_smiled.jpg',
      fallbackBodyIds: ['saturn', 'earth'],
      credit: 'NASA / JPL-Caltech / SSI (PIA17172)',
      aspect: 960 / 372,
      anchorBody: 'saturn',
      anchorTarget: 'saturn',
      anchorU: 0.5,
      anchorV: 0.536,
      reticle: 'cassini_wac',
      caption: '19 Jul 2013 · 1.44 billion km from home · In Saturn\'s eclipse shadow, the rings glow from behind and Earth is a pale blue spark below them.',
      narration: 'Cassini, The Day the Earth Smiled. July 19, 2013, 1.44 billion kilometers from home. In Saturn\'s eclipse shadow, the rings glow from behind while Earth shines as a pale blue spark.'
    },
    {
      id: 'hubble_deep_field',
      mission: 'Hubble',
      title: 'Deep Field',
      shortPill: '1995 · Deep Field',
      year: 1995,
      utc: '1995-12-25T00:00:00Z',
      utcMs: Date.UTC(1995, 11, 25, 0, 0, 0),
      dateDisplay: '1995-12-25 · 00:00 UTC',
      distanceLabel: 'Low Earth Orbit · Ursa Major (RA 12h 36m 49s)',
      opticsLabel: 'WFPC2 · 2.6′ field (16° telephoto approach)',
      realFovDeg: 2.6 / 60,
      viewFovDeg: 16.0,
      raHours: 12 + 36 / 60 + 49 / 3600,
      decDeg: 62 + 12 / 60 + 58 / 3600,
      photo: 'sky-media/history/hubble_deep_field.jpg',
      fallbackBodyIds: ['earth'],
      credit: 'NASA / ESA / STScI (Hubble WFPC2)',
      aspect: 840 / 731,
      anchorBody: 'earth',
      anchorTarget: 'ra_dec',
      anchorU: 0.5,
      anchorV: 0.5,
      reticle: 'wfpc2',
      caption: 'Dec 1995 · A patch of sky no wider than a grain of sand held at arm\'s length — 10 days of exposure revealed ~3,000 galaxies.',
      narration: 'Hubble Deep Field. December 1995, staring from low Earth orbit into Ursa Major. A patch of sky no wider than a grain of sand held at arm\'s length revealed about three thousand galaxies.'
    },
    {
      id: 'pluto_heart',
      mission: 'New Horizons',
      title: 'Tombaugh Regio',
      shortPill: '2015 · Pluto Heart',
      year: 2015,
      utc: '2015-07-14T11:49:57Z',
      utcMs: Date.UTC(2015, 6, 14, 11, 49, 57),
      dateDisplay: '2015-07-14 · 11:49 UTC',
      distanceLabel: '12,500 km closest approach · 5.0 billion km',
      opticsLabel: 'LORRI Telephoto · 20° FOV',
      realFovDeg: 20.0,
      viewFovDeg: 20.0,
      photo: 'sky-media/history/pluto_heart_nh.jpg',
      fallbackBodyIds: ['pluto'],
      credit: 'NASA / JHU-APL / SwRI (PIA19952)',
      aspect: 840 / 840,
      anchorBody: 'pluto',
      anchorTarget: 'pluto',
      anchorU: 0.5,
      anchorV: 0.493,
      reticle: 'lorri',
      caption: '14 Jul 2015 · After a 9.5-year, 5-billion-km voyage, New Horizons swept past Pluto at 14 km/s and revealed a heart of frozen nitrogen.',
      narration: 'New Horizons, Tombaugh Regio. July 14, 2015. After a nine and a half year, five billion kilometer voyage, New Horizons swept past Pluto and revealed a heart of frozen nitrogen.'
    },
    {
      id: 'tranquility_base',
      mission: 'Apollo 11',
      title: 'Sea of Tranquility',
      shortPill: '1969 · Tranquility',
      year: 1969,
      utc: '1969-07-20T20:17:40Z',
      utcMs: Date.UTC(1969, 6, 20, 20, 17, 40),
      dateDisplay: '1969-07-20 · 20:17 UTC',
      distanceLabel: 'Mare Tranquillitatis · 384,400 km from Earth',
      opticsLabel: 'Hasselblad 70 mm · 28° FOV',
      realFovDeg: 28.0,
      viewFovDeg: 28.0,
      photo: 'sky-media/history/apollo11_aldrin.jpg',
      fallbackBodyIds: ['moon'],
      credit: 'NASA / Neil Armstrong (AS11-40-5903)',
      aspect: 840 / 818,
      anchorBody: 'moon',
      anchorTarget: 'look',
      anchorU: 0.5,
      anchorV: 0.5,
      reticle: 'hasselblad',
      caption: '20 Jul 1969 · Eagle touches down at Mare Tranquillitatis — humanity\'s first footsteps on another world.',
      narration: 'Apollo 11, Sea of Tranquility. July 20, 1969. Eagle touches down at Mare Tranquillitatis, humanity\'s first footsteps on another world.'
    },
    {
      id: 'voyager_one_light_day',
      mission: 'Voyager 1',
      title: 'One Light-Day From Earth',
      shortPill: '2026 · 1 Light-Day',
      year: 2026,
      utc: '2026-11-18T12:00:00Z',
      utcMs: Date.UTC(2026, 10, 18, 12, 0, 0),
      dateDisplay: '2026-11-18 · 12:00 UTC',
      distanceLabel: '25.9 billion km (173.1 AU) · Past Heliopause',
      opticsLabel: 'Deep-Space Wide Starfield · 24° FOV',
      realFovDeg: 24.0,
      viewFovDeg: 24.0,
      photo: 'sky-media/history/voyager_golden_record.jpg',
      fallbackBodyIds: ['sun', 'neptune', 'uranus'],
      credit: 'NASA / JPL-Caltech (PIA14113)',
      aspect: 960 / 540,
      anchorBody: null,
      anchorTarget: 'sun',
      anchorU: 0.5,
      anchorV: 0.5,
      targetAU: 173.1,
      targetLatDeg: 34.9,
      targetLonDeg: 255.4,
      reticle: 'deep_space',
      caption: '18 Nov 2026 · 25.9 billion km away · A radio signal from Earth takes a full 24 hours at the speed of light to reach Voyager 1.',
      narration: 'Voyager 1, One Light-Day From Earth. November 18, 2026, 25.9 billion kilometers away beyond the Heliopause. A radio signal from Earth takes a full 24 hours at the speed of light to reach Voyager 1.'
    }
  ];

  const POINT_BY_ID = Object.create(null);
  for (let i = 0; i < POINTS.length; i++) POINT_BY_ID[POINTS[i].id] = POINTS[i];

  // --------------------------------------------------------------------------
  // 2. Preallocated Scratch Vectors (Zero Per-Frame Heap Allocations)
  // --------------------------------------------------------------------------
  const _hasThree = typeof THREE !== 'undefined' && typeof THREE.Vector3 === 'function';
  const _v3 = () => (_hasThree ? new THREE.Vector3() : { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } });

  const _curPos = _v3();
  const _curLook = _v3();
  const _curUp = _v3().set(0, 1, 0);
  const _goalPos = _v3();
  const _goalLook = _v3();
  const _goalUp = _v3().set(0, 1, 0);
  const _pannedLook = _v3();
  const _pannedUp = _v3().set(0, 1, 0);
  const _bodyPos = _v3();
  const _earthPos = _v3();
  const _sunPos = _v3();
  const _charonPos = _v3();
  const _dirA = _v3();
  const _dirB = _v3();
  const _side = _v3();
  const _up = _v3();
  const _worldUp = _v3().set(0, 1, 0);
  const _lookVec = _v3();
  const _savedShipPos = _v3();
  const _savedOrbitRel = _v3();
  const _satPole = _v3().set(0, 1, 0);
  const _eqDir = _v3();
  const _hUp = _v3();
  const _sunPerp = _v3();
  const _perpP = _v3();
  const _camF = _v3();
  const _camR = _v3();
  const _camU = _v3();
  const _anchorWorldPos = _v3();
  const _projVec = _v3();
  const _savedSunCoronaScale = _v3().set(1, 1, 1);
  const _savedSunHaloScale = _v3().set(1, 1, 1);

  // --------------------------------------------------------------------------
  // 3. Internal Runtime State
  // --------------------------------------------------------------------------
  let _viewing = false;
  let _pickerOpen = false;
  let _current = null;
  let _enteredViaProximity = false;
  let _keepDateOnExit = false;

  let _curFov = DEFAULT_FLIGHT_FOV;
  let _targetFov = DEFAULT_FLIGHT_FOV;
  let _dissolve = 0;
  let _userDissolve = false;
  let _alignment = 1;
  let _elapsed = 0;
  let _shutterFired = false;
  let _panYaw = 0;
  let _panPitch = 0;
  let _realigning = false;

  const _apLayout = { w: 420, h: 420, vpW: 1280, vpH: 800, topBot: 58, deckTop: 646 };
  const _anchorMetrics = { errPx: 0, projU: 0.5, projV: 0.5, valid: true };

  let _lastFrameMs = 0;
  let _lastProxCheckMs = 0;
  let _lastReadoutMs = 0;
  let _proxState = { active: false, id: null, match: null, spatialScore: 0, epochDeltaDays: Infinity };

  let _stylesInjected = false;
  let _renderHooked = false;
  let _keysBound = false;
  let _resizeBound = false;
  let _spokeRecently = false;

  const _failedPhotos = new Set();

  const _saved = {
    valid: false,
    hasShipPos: false,
    heading: 0,
    fov: DEFAULT_FLIGHT_FOV,
    camAz: 0,
    camEl: 0.22,
    camDist: 5.4,
    utcMs: 0,
    eraMul: 1,
    timeRate: 1,
    orbitActive: false,
    orbitTarget: null,
    orbitAngle: 0,
    orbitDir: 1,
    orbitHasRel: false,
    selectedTarget: null
  };

  const _dom = {
    stage: null,
    top: null,
    pillsWrap: null,
    keepBtn: null,
    exitBtn: null,
    center: null,
    aperture: null,
    photoImg: null,
    vignette: null,
    reticleSvg: null,
    telUtc: null,
    telFov: null,
    telAlign: null,
    realignBtn: null,
    deck: null,
    titleEl: null,
    metaEl: null,
    capEl: null,
    prevBtn: null,
    nextBtn: null,
    narrateBtn: null,
    btnLive: null,
    btnPhoto: null,
    slider: null,
    sliderVal: null,
    picker: null,
    pickerGrid: null,
    proxWrap: null,
    proxLabel: null,
    proxBtn: null
  };

  const _drag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startYaw: 0,
    startPitch: 0
  };

  // --------------------------------------------------------------------------
  // 4. Safe Environment Resolvers & Utilities
  // --------------------------------------------------------------------------
  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const _esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const _getWorld = () => (typeof world !== 'undefined' && world) || window.__cosmicGame?.world || null;
  const _getG = () => (typeof G !== 'undefined' && G) || window.__cosmicGame?.G || null;
  const _getCam = () => (typeof camera !== 'undefined' && camera) || window.__cosmicGame?.camera || null;
  const _getShip = () => (typeof ship !== 'undefined' && ship) || window.__cosmicGame?.ship || null;
  const _getSpeech = () => (typeof speech !== 'undefined' && speech) || window.__cosmicGame?.speech || null;
  const _getAudio = () => (typeof audio !== 'undefined' && audio) || window.__cosmicGame?.audio || null;
  const _getComposer = () => (typeof composer !== 'undefined' && composer) || window.__cosmicGame?.composer || null;
  const _getBaseFov = () => {
    const bf = window.EngineConfig?.v?.baseFov;
    return (typeof bf === 'number' && Number.isFinite(bf) && bf >= 30 && bf <= 85) ? bf : DEFAULT_FLIGHT_FOV;
  };

  function _isCockpitView() {
    const g = _getG();
    if (!g || g.state !== 'run' || g.phase !== 'roam') return false;
    return typeof V5Flight !== 'undefined' && V5Flight?.camMode === 'cockpit';
  }

  function _getCurrentSimUtcMs() {
    const clk = window.ODYSSEY_CLOCK;
    if (clk) {
      if (typeof clk.getUtcMs === 'function') {
        const ms = clk.getUtcMs();
        if (Number.isFinite(ms)) return ms;
      }
      if (typeof clk.utcMs === 'number' && Number.isFinite(clk.utcMs)) return clk.utcMs;
    }
    const w = _getWorld();
    if (w && typeof w.simUtcMs === 'number' && Number.isFinite(w.simUtcMs)) return w.simUtcMs;
    if (w && w.epochDate instanceof Date && !Number.isNaN(w.epochDate.getTime())) return w.epochDate.getTime();
    return Date.now();
  }

  // --------------------------------------------------------------------------
  // 5. Coordinate Transforms (ODYSSEY_CLOCK.raDecToEclScene + Exact Fallback)
  // --------------------------------------------------------------------------
  function _extractVec3(res, out) {
    if (!res) return false;
    if (typeof res.x === 'number' && typeof res.y === 'number' && typeof res.z === 'number') {
      out.set(res.x, res.y, res.z);
      return true;
    }
    if (Array.isArray(res) && res.length >= 3 && typeof res[0] === 'number') {
      out.set(res[0], res[1], res[2]);
      return true;
    }
    return false;
  }

  function _raDecToSceneDir(raHours, decDeg, out) {
    const raRad = raHours * (Math.PI / 12);
    const decRad = decDeg * DEG;
    const fn = window.ODYSSEY_CLOCK?.raDecToEclScene || window.raDecToEclScene;
    if (typeof fn === 'function') {
      try {
        const res = fn(raRad, decRad, out);
        if (_extractVec3(res || out, out)) {
          const len = Math.hypot(out.x, out.y, out.z);
          if (len > 1e-6) {
            out.set(out.x / len, out.y / len, out.z / len);
            return out;
          }
        }
      } catch {}
    }
    // Exact J2000 equatorial -> ecliptic (obliquity 23.4393 deg) -> right-handed scene
    const cd = Math.cos(decRad);
    const xEq = cd * Math.cos(raRad);
    const yEq = cd * Math.sin(raRad);
    const zEq = Math.sin(decRad);
    const xEcl = xEq;
    const yEcl = yEq * COS_OBL + zEq * SIN_OBL;
    const zEcl = -yEq * SIN_OBL + zEq * COS_OBL;
    const eclFn = window.ODYSSEY_CLOCK?.eclToScene || window.eclToScene;
    if (typeof eclFn === 'function') {
      try {
        const r = eclFn(xEcl, yEcl, zEcl, out);
        if (_extractVec3(r || out, out)) {
          const len = Math.hypot(out.x, out.y, out.z);
          if (len > 1e-6) { out.set(out.x / len, out.y / len, out.z / len); return out; }
        }
      } catch {}
    }
    out.set(xEcl, zEcl, -yEcl);
    const len = Math.hypot(out.x, out.y, out.z) || 1;
    return out.set(out.x / len, out.y / len, out.z / len);
  }

  function _eclSphericalToScene(rScene, lonDeg, latDeg, out) {
    const lon = lonDeg * DEG;
    const lat = latDeg * DEG;
    const llFn = window.ODYSSEY_CLOCK?.eclToSceneLonLat || window.eclToSceneLonLat;
    if (typeof llFn === 'function') {
      try {
        const r = llFn(lon, lat, rScene, out);
        if (_extractVec3(r || out, out)) return out;
      } catch {}
    }
    const cl = Math.cos(lat);
    const xEcl = rScene * cl * Math.cos(lon);
    const yEcl = rScene * cl * Math.sin(lon);
    const zEcl = rScene * Math.sin(lat);
    const eclFn = window.ODYSSEY_CLOCK?.eclToScene || window.eclToScene;
    if (typeof eclFn === 'function') {
      try {
        const r = eclFn(xEcl, yEcl, zEcl, out);
        if (_extractVec3(r || out, out)) return out;
      } catch {}
    }
    return out.set(xEcl, zEcl, -yEcl);
  }

  function _auToScene(au, fallback) {
    if (typeof realAUToSceneRadius === 'function') {
      const r = realAUToSceneRadius(au);
      if (Number.isFinite(r) && r > 0) return r;
    }
    if (typeof window !== 'undefined' && typeof window.realAUToSceneRadius === 'function') {
      const r = window.realAUToSceneRadius(au);
      if (Number.isFinite(r) && r > 0) return r;
    }
    return fallback;
  }

  function _sceneToAU(rScene) {
    if (typeof sceneRadiusToRealAU === 'function') {
      const a = sceneRadiusToRealAU(rScene);
      if (Number.isFinite(a)) return a;
    }
    if (typeof window !== 'undefined' && typeof window.sceneRadiusToRealAU === 'function') {
      const a = window.sceneRadiusToRealAU(rScene);
      if (Number.isFinite(a)) return a;
    }
    return rScene / 814;
  }

  // Pure photographic framing: hide orbit rings, asteroid/Kuiper/Oort belts,
  // orbital signatures/stations/beacons, and apply per-photo true optical scale.
  const _savedOrbits = { saved: false, enabled: true };
  const _savedEarthScale = { saved: false, scale: 1 };
  const _savedPbdBodies = [];
  let _pbdBodiesApplied = false;
  let _pbdEarthDot = null;
  let _pbdEarthDotScene = null;
  let _v1SolDot = null;
  let _v1SolDotScene = null;
  const _savedSaturn = { saved: false, scale: 1, hasAurora: false, auroraVis: true };
  const _savedSun = { saved: false, scale: 1, hasCorona: false, hasHalo: false, coronaCore: 0.76, haloCore: 0.52 };
  const _hiddenObjs = [];
  const _hiddenSet = new Set();

  function _stashHidden(obj) {
    if (!obj || typeof obj.visible !== 'boolean') return;
    if (!_hiddenSet.has(obj)) {
      _hiddenSet.add(obj);
      _hiddenObjs.push({ obj, vis: obj.visible });
    }
    obj.visible = false;
  }

  function _restoreEarthPolish(w) {
    if (!_savedEarthScale.saved) return;
    const earthRec = w?.bodies?.get('earth');
    if (earthRec?.tiltPivot) {
      earthRec.tiltPivot.scale.setScalar(_savedEarthScale.scale);
      if (earthRec.atmoMesh && earthRec._atmoBaseScale) {
        earthRec.atmoMesh.scale.setScalar(earthRec._atmoBaseScale * _savedEarthScale.scale);
      }
    }
    _savedEarthScale.saved = false;
  }

  function _restoreSaturnPolish(w) {
    if (!_savedSaturn.saved) return;
    const satRec = w?.bodies?.get('saturn');
    if (satRec?.tiltPivot) {
      satRec.tiltPivot.scale.setScalar(_savedSaturn.scale);
      if (satRec.atmoMesh && satRec._atmoBaseScale) {
        satRec.atmoMesh.scale.setScalar(satRec._atmoBaseScale * _savedSaturn.scale);
      }
      if (satRec.ringMesh?.material?.uniforms?.uR && satRec._ringBaseR) {
        satRec.ringMesh.material.uniforms.uR.value = satRec._ringBaseR * _savedSaturn.scale;
      }
      if (_savedSaturn.hasAurora && satRec.aurora?.group) {
        satRec.aurora.group.visible = _savedSaturn.auroraVis;
      }
    }
    _savedSaturn.saved = false;
  }

  function _ensurePbdEarthDot(w) {
    if (!_hasThree || !w?.scene) return null;
    if (!_pbdEarthDot) {
      const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (!cv) return null;
      cv.width = 64; cv.height = 64;
      const ctx = cv.getContext('2d');
      // Crisp radial Gaussian with ~28% FWHM (~3.2 px at 11.5 px sprite diameter) and subtle pale-blue halo
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0.00, 'rgba(232, 245, 255, 1.00)');
      g.addColorStop(0.14, 'rgba(176, 220, 255, 0.90)');
      g.addColorStop(0.28, 'rgba(108, 176, 248, 0.36)');
      g.addColorStop(0.54, 'rgba(68, 130, 214, 0.07)');
      g.addColorStop(1.00, 'rgba(48, 96, 176, 0.00)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(cv);
      if (typeof markShared === 'function') markShared(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      if (typeof markShared === 'function') markShared(mat);
      _pbdEarthDot = new THREE.Sprite(mat);
      _pbdEarthDot.frustumCulled = false;
      _pbdEarthDot.renderOrder = 6;
      _pbdEarthDot.visible = false;
    }
    if (_pbdEarthDotScene !== w.scene) {
      w.scene.add(_pbdEarthDot);
      _pbdEarthDotScene = w.scene;
    }
    return _pbdEarthDot;
  }

  function _ensureV1SolDot(w) {
    if (!_hasThree || !w?.scene) return null;
    if (!_v1SolDot) {
      const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (!cv) return null;
      cv.width = 64; cv.height = 64;
      const ctx = cv.getContext('2d');
      // Blazing mag -15.5 distant white-gold star Sol from 173.1 AU
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0.00, 'rgba(255, 254, 246, 1.00)');
      g.addColorStop(0.18, 'rgba(255, 246, 214, 0.96)');
      g.addColorStop(0.38, 'rgba(255, 216, 148, 0.42)');
      g.addColorStop(0.68, 'rgba(255, 184, 96, 0.10)');
      g.addColorStop(1.00, 'rgba(255, 160, 64, 0.00)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(cv);
      if (typeof markShared === 'function') markShared(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      if (typeof markShared === 'function') markShared(mat);
      _v1SolDot = new THREE.Sprite(mat);
      _v1SolDot.frustumCulled = false;
      _v1SolDot.renderOrder = 6;
      _v1SolDot.visible = false;
    }
    if (_v1SolDotScene !== w.scene) {
      w.scene.add(_v1SolDot);
      _v1SolDotScene = w.scene;
    }
    return _v1SolDot;
  }

  function _restorePbdBodiesPolish() {
    for (let i = 0; i < _savedPbdBodies.length; i++) {
      const it = _savedPbdBodies[i];
      if (it.obj) it.obj.visible = it.vis;
    }
    _savedPbdBodies.length = 0;
    _pbdBodiesApplied = false;
    if (_pbdEarthDot) _pbdEarthDot.visible = false;
  }

  function _stashPbdHidden(obj) {
    if (!obj || typeof obj.visible !== 'boolean') return;
    for (let i = 0; i < _savedPbdBodies.length; i++) {
      if (_savedPbdBodies[i].obj === obj) { obj.visible = false; return; }
    }
    _savedPbdBodies.push({ obj, vis: obj.visible });
    obj.visible = false;
  }

  function _restoreSunPolish(w) {
    if (!_savedSun.saved) return;
    const sunRec = w?.bodies?.get('sun');
    if (sunRec?.tiltPivot) {
      sunRec.tiltPivot.scale.setScalar(_savedSun.scale);
    }
    if (_savedSun.hasCorona && w?.sunCorona?.scale) {
      w.sunCorona.scale.copy(_savedSunCoronaScale);
      if (w.sunCorona.material?.uniforms?.uCore) w.sunCorona.material.uniforms.uCore.value = _savedSun.coronaCore;
    }
    if (_savedSun.hasHalo && w?.sunHalo?.scale) {
      w.sunHalo.scale.copy(_savedSunHaloScale);
      if (w.sunHalo.material?.uniforms?.uCore) w.sunHalo.material.uniforms.uCore.value = _savedSun.haloCore;
    }
    _savedSun.saved = false;
  }

  function _applyWitnessScenePolish(wp) {
    const w = _getWorld();
    const g = _getG();
    if (w) {
      if (!_savedOrbits.saved) {
        _savedOrbits.saved = true;
        _savedOrbits.enabled = w.orbitsEnabled !== false;
      }
      if (typeof w.setOrbitsVisible === 'function') {
        try { w.setOrbitsVisible(false); } catch {}
      } else {
        if (w.orbitRings) for (let i = 0; i < w.orbitRings.length; i++) w.orbitRings[i].visible = false;
        if (w.moonOrbitRings) for (let i = 0; i < w.moonOrbitRings.length; i++) w.moonOrbitRings[i].visible = false;
      }
      if (w.cometTrack) _stashHidden(w.cometTrack);

      // Hide cluttering Asteroid, Kuiper, Trojan & Oort belts/dust bands during historic frames
      _stashHidden(w.mainBelt && w.mainBelt.inst ? w.mainBelt.inst : w.mainBelt);
      _stashHidden(w.mainBeltCore && w.mainBeltCore.inst ? w.mainBeltCore.inst : w.mainBeltCore);
      _stashHidden(w.mainBeltBand);
      _stashHidden(w.kuiperBelt && w.kuiperBelt.inst ? w.kuiperBelt.inst : w.kuiperBelt);
      _stashHidden(w.kuiperCore && w.kuiperCore.inst ? w.kuiperCore.inst : w.kuiperCore);
      _stashHidden(w.kuiperBand);
      _stashHidden(w.trojanL4);
      _stashHidden(w.trojanL5);
      _stashHidden(w.nepTrojanL4);
      _stashHidden(w.nepTrojanL5);
      _stashHidden(w.oortCloud && w.oortCloud.inst ? w.oortCloud.inst : w.oortCloud);
      _stashHidden(w.oortHills && w.oortHills.inst ? w.oortHills.inst : w.oortHills);
      _stashHidden(w.oortGlints);
      _stashHidden(w.oortShell);
      if (Array.isArray(w._beltInsts)) {
        for (let i = 0; i < w._beltInsts.length; i++) _stashHidden(w._beltInsts[i]);
      }
      if (Array.isArray(w._beltBands)) {
        for (let i = 0; i < w._beltBands.length; i++) _stashHidden(w._beltBands[i]);
      }
      if (Array.isArray(w.neighborSystems)) {
        for (let i = 0; i < w.neighborSystems.length; i++) _stashHidden(w.neighborSystems[i]?.group);
      }
      _stashHidden(w.neighborGlints);
    }

    // Hide orbital signatures (ISS, Hubble, probes), space stations, beacons & HUD rings from photobombing historic frames
    try {
      if (typeof signatures !== 'undefined' && signatures) {
        _stashHidden(signatures.group);
        _stashHidden(signatures.pulseGroup);
        if (Array.isArray(signatures.items)) {
          for (let i = 0; i < signatures.items.length; i++) _stashHidden(signatures.items[i]?.group);
        }
      }
    } catch {}
    try { if (typeof orbitalStation !== 'undefined' && orbitalStation?.root) _stashHidden(orbitalStation.root); } catch {}
    try {
      if (g && Array.isArray(g.bases)) {
        for (let i = 0; i < g.bases.length; i++) _stashHidden(g.bases[i]?.root);
      }
    } catch {}
    try { if (typeof waypointRing !== 'undefined') _stashHidden(waypointRing); } catch {}
    try { if (typeof tacticalOverlay !== 'undefined' && tacticalOverlay?.root) _stashHidden(tacticalOverlay.root); } catch {}
    try { if (typeof orbitPilot !== 'undefined' && orbitPilot?.orbRing) _stashHidden(orbitPilot.orbRing); } catch {}
    try { if (typeof solarExtras !== 'undefined' && solarExtras?.lagGroup) _stashHidden(solarExtras.lagGroup); } catch {}
    try {
      if (typeof assists !== 'undefined' && assists) {
        if (typeof assists.hideAll === 'function') assists.hideAll();
        else if (typeof assists.hide === 'function') assists.hide();
        if (Array.isArray(assists.items)) {
          for (let i = 0; i < assists.items.length; i++) _stashHidden(assists.items[i]?.pivot);
        }
      }
    } catch {}
    try {
      if (typeof spaceTriviaBeacons !== 'undefined' && spaceTriviaBeacons) {
        if (typeof spaceTriviaBeacons.hideAll === 'function') spaceTriviaBeacons.hideAll();
        if (Array.isArray(spaceTriviaBeacons.pool)) {
          for (let i = 0; i < spaceTriviaBeacons.pool.length; i++) _stashHidden(spaceTriviaBeacons.pool[i]?.grp);
        }
      }
    } catch {}
    try {
      if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
        _stashHidden(LivingCosmos.cmeShell);
        _stashHidden(LivingCosmos.cmeArcGroup);
        _stashHidden(LivingCosmos.flareFlash);
      }
    } catch {}

    // Re-enforce visibility=false on all stashed clutter objects every frame
    for (let i = 0; i < _hiddenObjs.length; i++) {
      const o = _hiddenObjs[i].obj;
      if (o && o.visible) o.visible = false;
    }

    if (!w) return;

    // Per-photo optical scale & detail polish:
    // 1. Apollo 8 Earthrise (exact 0.1536 aperture-height Earth) & Voyager 1 Pale Blue Dot (true 0.42° NAC frame!)
    if (wp && wp.id === 'earthrise') {
      _restorePbdBodiesPolish();
      const earthRec = w.bodies?.get('earth');
      if (earthRec?.tiltPivot) {
        if (!_savedEarthScale.saved) {
          _savedEarthScale.saved = true;
          _savedEarthScale.scale = earthRec.tiltPivot.scale.x || 1;
        }
        _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
        const camRef = (_curPos.x || _curPos.y || _curPos.z) ? _curPos : _goalPos;
        const distCam2E = Math.max(12, Math.hypot(
          _earthPos.x - camRef.x, _earthPos.y - camRef.y, _earthPos.z - camRef.z
        ));
        const tanAngR = 0.1536 * Math.tan((wp.viewFovDeg || 12.8) * 0.5 * DEG);
        const trueR = distCam2E * (tanAngR / Math.sqrt(1 + tanAngR * tanAngR));
        const targetScale = _clamp(trueR / Math.max(1, earthRec.radius || 12.07), 0.03, 0.35);
        earthRec.tiltPivot.scale.setScalar(targetScale);
        if (earthRec.atmoMesh && earthRec._atmoBaseScale) {
          earthRec.atmoMesh.scale.setScalar(earthRec._atmoBaseScale * targetScale);
        }
      }
    } else if (wp && wp.id === 'pale_blue_dot') {
      // True 0.42° Voyager 1 NAC single-planet portrait:
      //  - Hide all compressed-scale non-Earth bodies & Halley's Comet once (zero per-frame Map iterator GC!)
      //  - Replace Earth's compressed globe with a crisp ~3 px FWHM pale-blue point sprite at earth.worldPos
      _restoreEarthPolish(w);
      if (!_pbdBodiesApplied) {
        _pbdBodiesApplied = true;
        if (w.bodies) {
          w.bodies.forEach((rec, bid) => {
            if (bid === 'sun') return;
            if (bid === 'earth') {
              _stashPbdHidden(rec?.tiltPivot);
              _stashPbdHidden(rec?.atmoMesh);
            } else {
              _stashPbdHidden(rec?.group);
            }
          });
        }
        _stashPbdHidden(w.cometRec?.group);
        _stashPbdHidden(w.cometComa);
        _stashPbdHidden(w.cometTail);
        _stashPbdHidden(w.cometCore);
      } else {
        for (let i = 0; i < _savedPbdBodies.length; i++) {
          const obj = _savedPbdBodies[i].obj;
          if (obj && obj.visible) obj.visible = false;
        }
      }

      const dot = _ensurePbdEarthDot(w);
      if (dot) {
        _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
        const camRef = (_curPos.x || _curPos.y || _curPos.z) ? _curPos : _goalPos;
        const distCam2E = Math.max(100, Math.hypot(
          _earthPos.x - camRef.x, _earthPos.y - camRef.y, _earthPos.z - camRef.z
        ));
        const apH = Math.max(160, _apLayout.h || 500);
        // Scale sprite proportionally to aperture (8.5–12.5 px total -> ~2.6–3.5 px bright FWHM core inside reticle)
        const dotPx = _clamp(apH * 0.021, 8.5, 12.5);
        const worldFullH = 2 * distCam2E * Math.tan((wp.viewFovDeg || 0.42) * 0.5 * DEG);
        const dotScale = worldFullH * (dotPx / apH);
        dot.position.copy(_earthPos);
        dot.scale.set(dotScale, dotScale, 1);
        dot.visible = true;
      }
    } else {
      _restoreEarthPolish(w);
      _restorePbdBodiesPolish();
    }

    // 2. Cassini Earth Smiled: pin Saturn scale to 1.0 (zero LOD shrink/oscillation) & hide UV-only aurora
    if (wp && wp.id === 'earth_smiled') {
      const satRec = w.bodies?.get('saturn');
      if (satRec?.tiltPivot) {
        if (!_savedSaturn.saved) {
          _savedSaturn.saved = true;
          _savedSaturn.scale = satRec.tiltPivot.scale.x || 1;
          _savedSaturn.hasAurora = !!(satRec.aurora?.group);
          _savedSaturn.auroraVis = _savedSaturn.hasAurora ? satRec.aurora.group.visible : true;
        }
        satRec.tiltPivot.scale.setScalar(1.0);
        if (satRec.atmoMesh && satRec._atmoBaseScale) {
          satRec.atmoMesh.scale.setScalar(satRec._atmoBaseScale);
        }
        if (satRec.ringMesh?.material?.uniforms?.uR && satRec._ringBaseR) {
          satRec.ringMesh.material.uniforms.uR.value = satRec._ringBaseR;
        }
        if (satRec.aurora?.group) satRec.aurora.group.visible = false;
      }
    } else {
      _restoreSaturnPolish(w);
    }

    // 3. Voyager 1 Pale Blue Dot (40.5 AU) & One Light-Day (173.1 AU): scale Sun to solid filled pinpoint star!
    if (wp && (wp.id === 'pale_blue_dot' || wp.id === 'voyager_one_light_day')) {
      const sunRec = w.bodies?.get('sun');
      if (sunRec?.tiltPivot) {
        if (!_savedSun.saved) {
          _savedSun.saved = true;
          _savedSun.scale = sunRec.tiltPivot.scale.x || 1;
          _savedSun.hasCorona = !!(w.sunCorona?.scale);
          _savedSun.hasHalo = !!(w.sunHalo?.scale);
          if (_savedSun.hasCorona) {
            _savedSunCoronaScale.copy(w.sunCorona.scale);
            _savedSun.coronaCore = w.sunCorona.material?.uniforms?.uCore?.value ?? 0.76;
          }
          if (_savedSun.hasHalo) {
            _savedSunHaloScale.copy(w.sunHalo.scale);
            _savedSun.haloCore = w.sunHalo.material?.uniforms?.uCore?.value ?? 0.52;
          }
        }
        if (wp.id === 'pale_blue_dot') {
          // Solid white-hot distant star core (uCore=0 fills center cleanly -> ZERO hollow orange ring!)
          sunRec.tiltPivot.scale.setScalar(0.032);
          if (w.sunCorona?.scale) {
            w.sunCorona.scale.setScalar(34.0);
            if (w.sunCorona.material?.uniforms?.uCore) w.sunCorona.material.uniforms.uCore.value = 0.0;
          }
          if (w.sunHalo?.scale) {
            w.sunHalo.scale.setScalar(68.0);
            if (w.sunHalo.material?.uniforms?.uCore) w.sunHalo.material.uniforms.uCore.value = 0.0;
          }
        } else {
          // 173.1 AU: blazing white-gold mag -15.5 distant star Sol inside open reticle
          sunRec.tiltPivot.scale.setScalar(0.095);
          if (w.sunCorona?.scale) {
            w.sunCorona.scale.setScalar(34.0);
            if (w.sunCorona.material?.uniforms?.uCore) w.sunCorona.material.uniforms.uCore.value = 0.0;
          }
          if (w.sunHalo?.scale) {
            w.sunHalo.scale.setScalar(66.0);
            if (w.sunHalo.material?.uniforms?.uCore) w.sunHalo.material.uniforms.uCore.value = 0.0;
          }
          const solDot = _ensureV1SolDot(w);
          if (solDot) {
            _getBodyPosAndRadius(w, 'sun', _sunPos, 64);
            const camRef = (_curPos.x || _curPos.y || _curPos.z) ? _curPos : _goalPos;
            const dSun = Math.max(100, Math.hypot(_sunPos.x - camRef.x, _sunPos.y - camRef.y, _sunPos.z - camRef.z));
            const apH = Math.max(160, _apLayout.h || 500);
            const worldFullH = 2 * dSun * Math.tan((wp.viewFovDeg || 24.0) * 0.5 * DEG);
            const solScale = worldFullH * (_clamp(apH * 0.030, 12, 18) / apH);
            solDot.position.copy(_sunPos);
            solDot.scale.set(solScale, solScale, 1);
            solDot.visible = true;
          }
        }
      }
      if (wp.id !== 'voyager_one_light_day' && _v1SolDot) _v1SolDot.visible = false;
    } else {
      _restoreSunPolish(w);
      if (_v1SolDot) _v1SolDot.visible = false;
    }
  }

  function _restoreWitnessScenePolish() {
    const w = _getWorld();
    _restoreEarthPolish(w);
    _restorePbdBodiesPolish();
    _restoreSaturnPolish(w);
    _restoreSunPolish(w);
    if (_v1SolDot) _v1SolDot.visible = false;

    for (let i = 0; i < _hiddenObjs.length; i++) {
      const item = _hiddenObjs[i];
      if (item && item.obj) item.obj.visible = item.vis;
    }
    _hiddenObjs.length = 0;
    _hiddenSet.clear();

    if (w && _savedOrbits.saved) {
      if (typeof w.setOrbitsVisible === 'function') {
        try { w.setOrbitsVisible(_savedOrbits.enabled); } catch {}
      } else {
        if (w.orbitRings) for (let i = 0; i < w.orbitRings.length; i++) w.orbitRings[i].visible = _savedOrbits.enabled;
        if (w.moonOrbitRings) for (let i = 0; i < w.moonOrbitRings.length; i++) w.moonOrbitRings[i].visible = _savedOrbits.enabled;
      }
      _savedOrbits.saved = false;
    }
  }

  function _getBodyPosAndRadius(w, id, posOut, fallbackR) {
    if (!w) { posOut.set(0, 0, 0); return fallbackR; }
    if (typeof w.getBodyWorldPos === 'function') w.getBodyWorldPos(id, posOut);
    else {
      const rec = w.bodies?.get(id);
      if (rec?.worldPos) posOut.copy(rec.worldPos);
      else posOut.set(0, 0, 0);
    }
    const rec = w.bodies?.get(id);
    const scale = rec?.tiltPivot?.scale?.x;
    const effScale = (typeof scale === 'number' && Number.isFinite(scale) && scale > 0.05) ? scale : 1;
    return (rec?.radius || fallbackR) * effScale;
  }

  // --------------------------------------------------------------------------
  // 6. Exact 3D Vantage Computation (Position + Look + Exact Camera Roll Up)
  // --------------------------------------------------------------------------
  function _orthoUp(fwd, refUp, outUp) {
    const d = fwd.x * refUp.x + fwd.y * refUp.y + fwd.z * refUp.z;
    outUp.set(refUp.x - fwd.x * d, refUp.y - fwd.y * d, refUp.z - fwd.z * d);
    const l = Math.hypot(outUp.x, outUp.y, outUp.z);
    if (l > 1e-5) outUp.multiplyScalar(1 / l);
    else outUp.set(0, 1, 0);
    return outUp;
  }

  function _computeVantage(wp, outPos, outLook, outUp) {
    if (!_hasThree) return false;
    const w = _getWorld();
    const useUp = outUp || _goalUp;
    useUp.copy(_worldUp);
    _sunPos.set(0, 0, 0);
    if (w?.bodies?.get('sun')) _getBodyPosAndRadius(w, 'sun', _sunPos, 64);

    if (wp.id === 'earthrise') {
      // Exact geometric reconstruction of Bill Anders's AS08-14-2383 Hasselblad frame:
      //  - Earth center at (u=0.5656, v=0.5365), diameter = 0.1536 * apH
      //  - Sunlit Earth hemisphere pointing +17.0 deg clockwise from screen UP (upper-right)
      //  - Sunlit curved lunar horizon sweeping downward left-to-right at 6.2 deg across v ≈ 0.793
      const moonR = _getBodyPosAndRadius(w, 'moon', _bodyPos, 5.66);
      _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
      _dirA.copy(_earthPos).sub(_bodyPos);
      const distM2E = Math.max(12, Math.hypot(_dirA.x, _dirA.y, _dirA.z));
      _dirA.multiplyScalar(1 / distM2E); // F0 = Moon -> Earth

      // Real 3D illumination vector lighting Earth in WebGL
      _dirB.copy(_sunPos).sub(_earthPos);
      const dSun = Math.hypot(_dirB.x, _dirB.y, _dirB.z) || 1;
      _dirB.multiplyScalar(1 / dSun);

      // Build preliminary camera roll basis (U0, R0) around F0 so sunlit limb faces +17.0 deg upper-right
      const alpha = 17.0 * DEG;
      const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
      const dotS0 = _dirB.x * _dirA.x + _dirB.y * _dirA.y + _dirB.z * _dirA.z;
      _sunPerp.set(_dirB.x - _dirA.x * dotS0, _dirB.y - _dirA.y * dotS0, _dirB.z - _dirA.z * dotS0);
      const sp0Len = Math.hypot(_sunPerp.x, _sunPerp.y, _sunPerp.z);
      if (sp0Len > 1e-5) _sunPerp.multiplyScalar(1 / sp0Len);
      else _sunPerp.set(0, 1, 0);

      // P0 = F0 x sunPerp; U0 = cos(a)*sunPerp - sin(a)*P0; R0 = F0 x U0
      _perpP.crossVectors(_dirA, _sunPerp).normalize();
      _camU.copy(_sunPerp).multiplyScalar(cosA).addScaledVector(_perpP, -sinA).normalize();
      _camR.crossVectors(_dirA, _camU).normalize();

      // Lunar radial-up normal tilted +6.2 deg clockwise from U0 -> horizon slopes down left-to-right at 6.2 deg
      const beta = 6.2 * DEG;
      _hUp.copy(_camU).multiplyScalar(Math.cos(beta)).addScaledVector(_camR, Math.sin(beta)).normalize();

      // Place camera at Dm = 1.18 * moonR so tangent lunar horizon lands strictly at v = 0.793
      const Dm = moonR * 1.18;
      const alphaM = Math.asin(moonR / Dm);
      const halfTan = Math.tan((wp.viewFovDeg || 12.8) * 0.5 * DEG);
      const aspect = wp.aspect || 1.0;
      const offU = (2 * (wp.anchorU ?? 0.5656) - 1) * halfTan * aspect;
      const offV = (2 * (wp.anchorV ?? 0.5365) - 1) * halfTan;
      const horBelowCam = Math.atan((2 * 0.793 - 1) * halfTan);
      const earthBelowCam = Math.atan(offV);
      let phiC = alphaM + horBelowCam - earthBelowCam;
      for (let k = 0; k < 4; k++) {
        const hTry = Dm * Math.sin(phiC);
        const dTry = Dm * Math.cos(phiC);
        const par = Math.atan2(hTry, distM2E + dTry);
        phiC = alphaM + horBelowCam - earthBelowCam + par;
      }
      outPos.copy(_bodyPos)
        .addScaledVector(_dirA, -Dm * Math.cos(phiC))
        .addScaledVector(_hUp, Dm * Math.sin(phiC));

      // Recompute exact sightline from camera to Earth and exact camera roll around it
      _camF.copy(_earthPos).sub(outPos);
      const distCam2E = Math.max(12, Math.hypot(_camF.x, _camF.y, _camF.z));
      _camF.multiplyScalar(1 / distCam2E);

      const dotSe = _dirB.x * _camF.x + _dirB.y * _camF.y + _dirB.z * _camF.z;
      _sunPerp.set(_dirB.x - _camF.x * dotSe, _dirB.y - _camF.y * dotSe, _dirB.z - _camF.z * dotSe);
      const spLen = Math.hypot(_sunPerp.x, _sunPerp.y, _sunPerp.z);
      if (spLen > 1e-5) _sunPerp.multiplyScalar(1 / spLen);
      else _sunPerp.copy(_camU);

      _perpP.crossVectors(_camF, _sunPerp).normalize();
      _camU.copy(_sunPerp).multiplyScalar(cosA).addScaledVector(_perpP, -sinA).normalize();
      _camR.crossVectors(_camF, _camU).normalize();

      // Offset camera optical axis so Earth projects strictly onto (anchorU, anchorV) inside aperture
      _lookVec.copy(_camF).addScaledVector(_camR, -offU).addScaledVector(_camU, offV).normalize();
      outLook.copy(outPos).addScaledVector(_lookVec, distCam2E);
      _orthoUp(_lookVec, _camU, useUp);
      return true;
    }

    if (wp.id === 'pale_blue_dot') {
      // Exact 1990-02-14 Voyager 1 NAC 0.42° optical geometry (40.5 AU, 32° above ecliptic):
      //  - Solve exact camera radius along Voyager 1's (lon 255°, lat 32°) vector so Sun-Earth angle = 1.33° exact
      //  - At real 0.42° NAC FOV, the Sun sits cleanly OFF-SCREEN above the top edge along the +10.5° amber sunbeam!
      //  - Optical axis offset places live 3D Earth strictly on measured NASA pixel (538, 538) = (0.760, 0.560)
      _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
      const lonDeg = typeof wp.viewLonDeg === 'number' ? wp.viewLonDeg : wp.targetLonDeg;
      const latDeg = typeof wp.viewLatDeg === 'number' ? wp.viewLatDeg : wp.targetLatDeg;
      _eclSphericalToScene(1.0, lonDeg, latDeg, _dirA); // unit direction Sun -> Voyager 1
      const ex = _earthPos.x - _sunPos.x, ey = _earthPos.y - _sunPos.y, ez = _earthPos.z - _sunPos.z;
      const dotEV = ex * _dirA.x + ey * _dirA.y + ez * _dirA.z;
      const cx = ey * _dirA.z - ez * _dirA.y;
      const cy = ez * _dirA.x - ex * _dirA.z;
      const cz = ex * _dirA.y - ey * _dirA.x;
      const crossLen = Math.max(20, Math.hypot(cx, cy, cz));
      const rCam = Math.max(4000, crossLen / Math.tan(1.33 * DEG) + dotEV);
      outPos.copy(_sunPos).addScaledVector(_dirA, rCam);

      // Sightline from Voyager 1 to Earth and to Sun
      _camF.copy(_earthPos).sub(outPos);
      const distCam2E = Math.max(100, Math.hypot(_camF.x, _camF.y, _camF.z));
      _camF.multiplyScalar(1 / distCam2E);

      _dirB.copy(_sunPos).sub(outPos);
      const dSun = Math.max(100, Math.hypot(_dirB.x, _dirB.y, _dirB.z));
      _dirB.multiplyScalar(1 / dSun);

      // Project camera->Sun perpendicular to camera->Earth and roll camera so Sun lies +10.5° right of UP
      // (strictly along the upward-sloping amber scattered-light beam in PIA00452!)
      const dotSE = _dirB.x * _camF.x + _dirB.y * _camF.y + _dirB.z * _camF.z;
      _sunPerp.set(_dirB.x - _camF.x * dotSE, _dirB.y - _camF.y * dotSE, _dirB.z - _camF.z * dotSE);
      const spLen = Math.hypot(_sunPerp.x, _sunPerp.y, _sunPerp.z);
      if (spLen > 1e-5) _sunPerp.multiplyScalar(1 / spLen);
      else _sunPerp.copy(_worldUp);

      const beamAlpha = 10.5 * DEG;
      const cosB = Math.cos(beamAlpha), sinB = Math.sin(beamAlpha);
      _perpP.crossVectors(_camF, _sunPerp).normalize();
      _camU.copy(_sunPerp).multiplyScalar(cosB).addScaledVector(_perpP, -sinB).normalize();
      _camR.crossVectors(_camF, _camU).normalize();

      // Offset camera optical axis so Earth projects strictly onto (anchorU = 538/708, anchorV = 538/960)
      const halfTan = Math.tan((wp.viewFovDeg || 0.42) * 0.5 * DEG);
      const aspect = wp.aspect || (708 / 960);
      const offU = (2 * (wp.anchorU ?? (538 / 708)) - 1) * halfTan * aspect;
      const offV = (2 * (wp.anchorV ?? (538 / 960)) - 1) * halfTan;
      _lookVec.copy(_camF).addScaledVector(_camR, -offU).addScaledVector(_camU, offV).normalize();
      outLook.copy(outPos).addScaledVector(_lookVec, distCam2E);
      _orthoUp(_lookVec, _camU, useUp);
      return true;
    }

    if (wp.id === 'earth_smiled') {
      // Exact Cassini eclipse-shadow geometry matching PIA17172 (960x372):
      //  - Saturn base radius pinned to 1.0 by _applyWitnessScenePolish -> deterministic D = 623.1u
      //  - Camera south of Saturn's equatorial plane at -17.8 deg elevation inside Saturn's shadow
      //  - Camera up aligned strictly to Saturn's true IAU north spin pole -> 0.00 deg ring roll!
      //  - Saturn globe centered at (u=0.500, v=0.536), filling 46.0% of aperture height
      _getBodyPosAndRadius(w, 'saturn', _bodyPos, 45.28);
      const satRec = w?.bodies?.get('saturn');
      const satBaseR = satRec?.radius || 45.28;

      if (satRec?.tiltPivot?.quaternion) {
        _satPole.set(0, 1, 0).applyQuaternion(satRec.tiltPivot.quaternion).normalize();
      } else {
        _satPole.copy(_worldUp);
      }

      _dirA.copy(_bodyPos).sub(_sunPos);
      const dSat = Math.hypot(_dirA.x, _dirA.y, _dirA.z) || 1;
      _dirA.multiplyScalar(1 / dSat); // Anti-solar shadow axis

      // Project anti-solar vector onto Saturn's equatorial plane
      const dotP = _dirA.x * _satPole.x + _dirA.y * _satPole.y + _dirA.z * _satPole.z;
      _eqDir.set(_dirA.x - _satPole.x * dotP, _dirA.y - _satPole.y * dotP, _dirA.z - _satPole.z * dotP);
      const eqLen = Math.hypot(_eqDir.x, _eqDir.y, _eqDir.z);
      if (eqLen > 1e-5) _eqDir.multiplyScalar(1 / eqLen);
      else _eqDir.set(1, 0, 0);

      // Exact -17.8 deg ring-opening elevation (south of ring plane, looking up through backlit shadow)
      const elRad = -17.8 * DEG;
      _dirB.copy(_eqDir).multiplyScalar(Math.cos(elRad)).addScaledVector(_satPole, Math.sin(elRad)).normalize();

      // Exact camera distance so Saturn's globe & A/B/C rings match PIA17172 pixel-for-pixel
      const halfTan = Math.tan((wp.viewFovDeg || 18.0) * 0.5 * DEG);
      const tanAngR = 0.460 * halfTan;
      const distSat = satBaseR * Math.sqrt(1 + 1 / (tanAngR * tanAngR));
      outPos.copy(_bodyPos).addScaledVector(_dirB, distSat);

      // Camera forward F = -dirB; align camera UP to Saturn's north spin pole -> strictly horizontal rings!
      _camF.copy(_dirB).multiplyScalar(-1);
      _orthoUp(_camF, _satPole, _camU);

      // Tiny vertical offset so Saturn's globe center lands strictly at v = 0.536
      const offV = (2 * (wp.anchorV ?? 0.536) - 1) * halfTan;
      _lookVec.copy(_camF).addScaledVector(_camU, offV).normalize();
      outLook.copy(outPos).addScaledVector(_lookVec, distSat);
      _orthoUp(_lookVec, _satPole, useUp);
      return true;
    }

    if (wp.id === 'hubble_deep_field') {
      // Low Earth Orbit looking cleanly out toward Ursa Major (RA 12h36m49s, Dec +62d12m58s)
      const earthR = _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
      _raDecToSceneDir(wp.raHours, wp.decDeg, _dirA);
      outPos.copy(_earthPos).addScaledVector(_dirA, earthR * 1.52);
      outLook.copy(outPos).addScaledVector(_dirA, 240);
      _orthoUp(_dirA, _worldUp, useUp);
      return true;
    }

    if (wp.id === 'pluto_heart') {
      // Closest-approach New Horizons flyby framing Pluto's sunlit Tombaugh Regio heart
      // Distance computed directly from photoVertFovDeg so Pluto fills exact 87.6% of aperture height!
      const plutoR = _getBodyPosAndRadius(w, 'pluto', _bodyPos, 4.58);
      _dirA.copy(_sunPos).sub(_bodyPos);
      const dSun = Math.hypot(_dirA.x, _dirA.y, _dirA.z) || 1;
      _dirA.multiplyScalar(1 / dSun);
      _side.set(-_dirA.z, 0, _dirA.x);
      const sLen = Math.hypot(_side.x, _side.y, _side.z) || 1;
      _side.multiplyScalar(1 / sLen);

      // 18-deg sunlit inbound phase matching Tombaugh Regio + Cthulhu Macula geometry
      _dirB.copy(_dirA).multiplyScalar(0.93)
        .addScaledVector(_side, 0.28)
        .addScaledVector(_worldUp, 0.22);
      const bLen = Math.hypot(_dirB.x, _dirB.y, _dirB.z) || 1;
      _dirB.multiplyScalar(1 / bLen);

      const halfTan = Math.tan((wp.viewFovDeg || 20.0) * 0.5 * DEG);
      const tanAngR = 0.876 * halfTan;
      const flyDist = plutoR * Math.sqrt(1 + 1 / (tanAngR * tanAngR));
      outPos.copy(_bodyPos).addScaledVector(_dirB, flyDist);

      // Avoid Charon occluding Pluto on the line of sight
      const charonRec = w?.bodies?.get('charon');
      if (charonRec) {
        const charonR = _getBodyPosAndRadius(w, 'charon', _charonPos, 3.21);
        const dx = _charonPos.x - outPos.x, dy = _charonPos.y - outPos.y, dz = _charonPos.z - outPos.z;
        const distC = Math.hypot(dx, dy, dz);
        if (distC < flyDist * 1.05 && distC > 0.1) {
          const toPlutoX = (_bodyPos.x - outPos.x) / flyDist;
          const toPlutoY = (_bodyPos.y - outPos.y) / flyDist;
          const toPlutoZ = (_bodyPos.z - outPos.z) / flyDist;
          const proj = dx * toPlutoX + dy * toPlutoY + dz * toPlutoZ;
          if (proj > 0 && proj < flyDist) {
            const perp2 = distC * distC - proj * proj;
            if (perp2 < (charonR * 2.2) * (charonR * 2.2)) {
              outPos.addScaledVector(_worldUp, charonR * 2.6);
            }
          }
        }
      }

      _camF.copy(_bodyPos).sub(outPos);
      const dPluto = Math.max(plutoR * 2, Math.hypot(_camF.x, _camF.y, _camF.z));
      _camF.multiplyScalar(1 / dPluto);
      _orthoUp(_camF, _worldUp, _camU);
      const offV = (2 * (wp.anchorV ?? 0.493) - 1) * halfTan;
      _lookVec.copy(_camF).addScaledVector(_camU, offV).normalize();
      outLook.copy(outPos).addScaledVector(_lookVec, dPluto);
      _orthoUp(_lookVec, _worldUp, useUp);
      return true;
    }

    if (wp.id === 'tranquility_base') {
      // Low lunar orbit over sunlit Mare Tranquillitatis looking across cratered lunar face
      const moonR = _getBodyPosAndRadius(w, 'moon', _bodyPos, 5.66);
      _getBodyPosAndRadius(w, 'earth', _earthPos, 12.07);
      _dirA.copy(_earthPos).sub(_bodyPos);
      const dE = Math.hypot(_dirA.x, _dirA.y, _dirA.z) || 1;
      _dirA.multiplyScalar(1 / dE);
      _dirB.copy(_sunPos).sub(_bodyPos);
      const dS = Math.hypot(_dirB.x, _dirB.y, _dirB.z) || 1;
      _dirB.multiplyScalar(1 / dS);

      // Near-side morning terminator flank (Mare Tranquillitatis ~23.5 deg E)
      _up.copy(_dirA).multiplyScalar(0.68)
        .addScaledVector(_dirB, 0.70)
        .addScaledVector(_worldUp, 0.22);
      const uLen = Math.hypot(_up.x, _up.y, _up.z) || 1;
      _up.multiplyScalar(1 / uLen);

      _side.set(-_up.z, 0, _up.x);
      const sLen = Math.hypot(_side.x, _side.y, _side.z) || 1;
      _side.multiplyScalar(1 / sLen);

      outPos.copy(_bodyPos).addScaledVector(_up, moonR * 2.38);
      outLook.copy(_bodyPos)
        .addScaledVector(_up, moonR * 0.24)
        .addScaledVector(_side, moonR * 0.22);
      _lookVec.copy(outLook).sub(outPos).normalize();
      _orthoUp(_lookVec, _worldUp, useUp);
      return true;
    }

    if (wp.id === 'voyager_one_light_day') {
      // 173.1 AU past Heliopause looking 25.9B km back toward pinpoint glowing Sol
      const rScene = _auToScene(173.1, 6530);
      _eclSphericalToScene(rScene, wp.targetLonDeg, wp.targetLatDeg, outPos);
      outLook.copy(_sunPos);
      _lookVec.copy(outLook).sub(outPos).normalize();
      _orthoUp(_lookVec, _worldUp, useUp);
      return true;
    }

    return false;
  }

  // Apply gentle interactive pan offset (yaw/pitch in radians) around rolled camera basis
  function _applyPanToLook(camPos, baseLook, baseUp, yaw, pitch, outLook, outUp) {
    if (Math.abs(yaw) < 1e-5 && Math.abs(pitch) < 1e-5) {
      outLook.copy(baseLook);
      if (outUp) outUp.copy(baseUp);
      return outLook;
    }
    _lookVec.copy(baseLook).sub(camPos);
    const dist = Math.hypot(_lookVec.x, _lookVec.y, _lookVec.z) || 1;
    _lookVec.multiplyScalar(1 / dist);

    // Local right = normalize(look x baseUp)
    _side.set(
      _lookVec.y * baseUp.z - _lookVec.z * baseUp.y,
      _lookVec.z * baseUp.x - _lookVec.x * baseUp.z,
      _lookVec.x * baseUp.y - _lookVec.y * baseUp.x
    );
    const rLen = Math.hypot(_side.x, _side.y, _side.z);
    if (rLen > 1e-4) _side.multiplyScalar(1 / rLen);
    else _side.set(1, 0, 0);

    // Local up = right x look
    _up.set(
      _side.y * _lookVec.z - _side.z * _lookVec.y,
      _side.z * _lookVec.x - _side.x * _lookVec.z,
      _side.x * _lookVec.y - _side.y * _lookVec.x
    );

    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const dx = _lookVec.x * (cy * cp) + _side.x * (sy * cp) + _up.x * sp;
    const dy = _lookVec.y * (cy * cp) + _side.y * (sy * cp) + _up.y * sp;
    const dz = _lookVec.z * (cy * cp) + _side.z * (sy * cp) + _up.z * sp;
    outLook.set(camPos.x + dx * dist, camPos.y + dy * dist, camPos.z + dz * dist);
    if (outUp) {
      const dotU = _up.x * dx + _up.y * dy + _up.z * dz;
      outUp.set(_up.x - dx * dotU, _up.y - dy * dotU, _up.z - dz * dotU);
      const ul = Math.hypot(outUp.x, outUp.y, outUp.z);
      if (ul > 1e-5) outUp.multiplyScalar(1 / ul);
      else outUp.copy(baseUp);
    }
    return outLook;
  }

  // --------------------------------------------------------------------------
  // 7. Offline & file:// Safe NASA Image Loader (Zero Console / 404 Noise)
  // --------------------------------------------------------------------------
  function _makeSvgFallback(wp) {
    const label = `${wp.mission} — ${wp.title}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><defs><radialGradient id="g" cx="50%" cy="46%" r="68%"><stop offset="0%" stop-color="#162844"/><stop offset="100%" stop-color="#040812"/></radialGradient></defs><rect width="640" height="480" fill="url(#g)"/><circle cx="320" cy="226" r="82" fill="none" stroke="#e6c37a" stroke-opacity="0.42" stroke-width="1.5"/><line x1="210" y1="226" x2="430" y2="226" stroke="#c8e2ff" stroke-opacity="0.22" stroke-width="1"/><line x1="320" y1="116" x2="320" y2="336" stroke="#c8e2ff" stroke-opacity="0.22" stroke-width="1"/><text x="320" y="352" fill="#f3f8ff" font-family="Georgia,serif" font-size="22" text-anchor="middle">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text><text x="320" y="382" fill="#9fc2df" font-family="ui-monospace,monospace" font-size="13" text-anchor="middle">${wp.dateDisplay}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function _resolveFallbackSrc(wp) {
    const sp = (typeof STATIC_PHOTOS !== 'undefined' && STATIC_PHOTOS)
      || (typeof window !== 'undefined' && window.STATIC_PHOTOS)
      || (typeof PHOTO_DATA !== 'undefined' && PHOTO_DATA)
      || null;
    const ids = wp?.fallbackBodyIds || ['earth'];
    if (sp) {
      for (let i = 0; i < ids.length; i++) {
        const raw = sp[ids[i]];
        if (typeof raw === 'string' && raw.length > 32) {
          return raw.startsWith('data:') ? raw : `data:image/jpeg;base64,${raw}`;
        }
      }
    }
    try {
      const fn = (typeof photoUrl === 'function' && photoUrl) || window.photoUrl;
      if (fn && ids[0]) {
        const u = fn(ids[0]);
        if (u) return u;
      }
    } catch {}
    return _makeSvgFallback(wp);
  }

  function _bindPhoto(imgEl, wp, onLoaded) {
    if (!imgEl || !wp) return;
    imgEl.onload = null;
    imgEl.onerror = null;
    imgEl.alt = `${wp.mission} — ${wp.title}`;
    const primary = wp.photo;
    if (!primary || _failedPhotos.has(primary)) {
      imgEl.onload = () => { if (onLoaded) onLoaded(imgEl); };
      imgEl.src = _resolveFallbackSrc(wp);
      return;
    }
    imgEl.onload = () => { if (onLoaded) onLoaded(imgEl); };
    imgEl.onerror = () => {
      _failedPhotos.add(primary);
      imgEl.onerror = null;
      imgEl.src = _resolveFallbackSrc(wp);
    };
    imgEl.src = primary;
  }

  function _releaseImg(imgEl) {
    if (!imgEl) return;
    imgEl.onload = null;
    imgEl.onerror = null;
    imgEl.removeAttribute('src');
  }

  // --------------------------------------------------------------------------
  // 8. Museum-Grade Scoped Styles (#v14-witness-styles)
  // --------------------------------------------------------------------------
  function _injectStyles() {
    if (_stylesInjected || typeof document === 'undefined') return;
    if (document.getElementById('v14-witness-styles')) { _stylesInjected = true; return; }
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = 'v14-witness-styles';
    st.textContent = `
/* Suppress extraneous flight chrome INSTANTLY on frame 0 while Witness Points viewfinder is active */
body.v14-witness-on #hud,
body.v14-witness-on #eve-overview,
body.v14-witness-on #btn-ov-open,
body.v14-witness-on #ship-hud,
body.v14-witness-on #v7-target-chip,
body.v14-witness-on #mission-tracker,
body.v14-witness-on #mission-card,
body.v14-witness-on #autopilot-hud,
body.v14-witness-on #land-prompt,
body.v14-witness-on #tactical-brackets,
body.v14-witness-on #target-pip,
body.v14-witness-on #v7-trivia-pill,
body.v14-witness-on #vstick,
body.v14-witness-on #touch-dpad,
body.v14-witness-on #btn-pad-toggle,
body.v14-witness-on #space-touch-btns,
body.v14-witness-on #cursor-reticle,
body.v14-witness-on #tap-fly-reticle,
body.v14-witness-on #v7-caption-bar,
body.v14-witness-on #v9-exp-toast,
body.v14-witness-on #v9-mystery-toast,
body.v14-witness-on #ij-prompt,
body.v14-witness-on #banner {
  opacity: 0 !important;
  pointer-events: none !important;
  visibility: hidden !important;
  transition: none !important;
}

/* Passive natural-proximity hairline corner-bracket viewfinder (hidden in normal flight) */
#v14-wp-prox-vf {
  position: fixed;
  inset: 0;
  z-index: 42;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.45s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(76px, env(safe-area-inset-top, 0px)) max(24px, env(safe-area-inset-right, 0px)) max(112px, env(safe-area-inset-bottom, 0px)) max(24px, env(safe-area-inset-left, 0px));
  box-sizing: border-box;
}
#v14-wp-prox-vf.hidden { display: none !important; }
.v14-prox-frame {
  position: relative;
  width: min(560px, 78vw);
  height: min(380px, 52vh);
  pointer-events: none;
}
.v14-prox-corner {
  position: absolute;
  width: 24px;
  height: 24px;
  border-color: rgba(230, 195, 122, 0.72);
  border-style: solid;
  border-width: 0;
}
.v14-prox-corner.tl { top: 0; left: 0; border-top-width: 1px; border-left-width: 1px; }
.v14-prox-corner.tr { top: 0; right: 0; border-top-width: 1px; border-right-width: 1px; }
.v14-prox-corner.bl { bottom: 0; left: 0; border-bottom-width: 1px; border-left-width: 1px; }
.v14-prox-corner.br { bottom: 0; right: 0; border-bottom-width: 1px; border-right-width: 1px; }
.v14-prox-bar {
  position: absolute;
  left: 50%;
  bottom: -56px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 6px 4px 14px;
  border-radius: 999px;
  background: rgba(6, 10, 18, 0.86);
  border: 1px solid rgba(230, 195, 122, 0.45);
  color: #f4eee0;
  pointer-events: auto;
  white-space: nowrap;
  max-width: calc(100vw - 32px);
}
.v14-prox-lbl {
  font: 600 11.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #f2dfb6;
  overflow: hidden;
  text-overflow: ellipsis;
}
.v14-prox-btn {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(230, 195, 122, 0.65);
  background: rgba(230, 195, 122, 0.16);
  color: #fff6df;
  font: 600 13px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  cursor: pointer;
}
.v14-prox-btn:hover { background: rgba(230, 195, 122, 0.28); }

/* Active Witness Point Full-Viewport Viewfinder Stage */
#v14-wp-stage {
  position: fixed;
  inset: 0;
  z-index: 92;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: max(10px, env(safe-area-inset-top, 0px)) max(12px, env(safe-area-inset-right, 0px)) max(10px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px));
  box-sizing: border-box;
  color: #edf4fc;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
#v14-wp-stage.hidden { display: none !important; }
body.v14-witness-on #v9-hist-date-chip,
body.v14-witness-on #v12-eclipse-toast,
body.v14-witness-on #v7-cam-bar,
body.v14-witness-on #v14-time-whisper,
body.v14-witness-on #space-trivia-pill,
body.v14-witness-on #banner {
  opacity: 0 !important;
  pointer-events: none !important;
  visibility: hidden !important;
}

/* Subtle peripheral darkening matte that rises smoothly as NASA photo dissolves in */
#v14-wp-vignette {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: radial-gradient(circle at 50% 50%, rgba(4, 7, 14, 0.08) 28%, rgba(3, 6, 12, 0.84) 100%);
  opacity: 0;
  pointer-events: none;
  will-change: opacity;
}

/* Top 7-point switcher bar + Keep Date / Exit controls */
#v14-wp-top {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  z-index: 4;
}
#v14-wp-pills {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  padding: 2px 24px 2px 2px;
}
#v14-wp-pills.fade-r {
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 48px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 48px), transparent 100%);
}
#v14-wp-pills.fade-l {
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 32px, #000 100%);
  mask-image: linear-gradient(to right, transparent 0, #000 32px, #000 100%);
}
#v14-wp-pills.fade-l.fade-r {
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 32px, #000 calc(100% - 48px), transparent 100%);
  mask-image: linear-gradient(to right, transparent 0, #000 32px, #000 calc(100% - 48px), transparent 100%);
}
#v14-wp-pills::-webkit-scrollbar { display: none; }
.v14-wp-pill {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid rgba(210, 228, 248, 0.22);
  background: rgba(6, 10, 18, 0.90);
  color: #c8daee;
  font: 600 12.5px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  letter-spacing: 0.01em;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.v14-wp-pill:hover {
  background: rgba(18, 28, 46, 0.90);
  border-color: rgba(230, 195, 122, 0.55);
  color: #ffffff;
}
.v14-wp-pill.active {
  background: rgba(230, 195, 122, 0.18);
  border-color: rgba(230, 195, 122, 0.82);
  color: #fff5dc;
}
.v14-wp-top-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}
.v14-wp-btn {
  min-height: 44px;
  min-width: 44px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid rgba(210, 228, 248, 0.26);
  background: rgba(6, 10, 18, 0.86);
  color: #e6f0fa;
  font: 600 13px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.v14-wp-btn:hover {
  background: rgba(22, 34, 56, 0.94);
  border-color: rgba(230, 195, 122, 0.65);
  color: #fff;
}
.v14-wp-btn.on {
  background: rgba(230, 195, 122, 0.20);
  border-color: rgba(230, 195, 122, 0.80);
  color: #ffe8b3;
}
.v14-wp-btn.exit {
  border-color: rgba(255, 255, 255, 0.34);
  background: rgba(12, 18, 30, 0.90);
}
.v14-wp-btn.icon {
  padding: 0;
  width: 44px;
  font-size: 16px;
}

/* Center Optical Stage & Strictly Optical-Axis-Centered Viewfinder Aperture */
#v14-wp-center {
  flex: 1 1 auto;
  min-height: 0;
  position: relative;
  cursor: grab;
  z-index: 1;
}
#v14-wp-center.dragging { cursor: grabbing; }

#v14-wp-aperture {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 420px;
  height: 420px;
  z-index: 2;
  pointer-events: none;
  box-sizing: border-box;
}
#v14-wp-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  will-change: opacity;
  pointer-events: none;
  border-radius: 2px;
  box-shadow: 0 0 42px rgba(0, 0, 0, 0.55);
}

/* Whisper-thin optical corner brackets */
.v14-vf-corner {
  position: absolute;
  width: 22px;
  height: 22px;
  border-color: rgba(214, 232, 252, 0.62);
  border-style: solid;
  border-width: 0;
  transition: border-color 0.25s ease;
}
#v14-wp-aperture.locked .v14-vf-corner {
  border-color: rgba(238, 204, 128, 0.92);
}
.v14-vf-corner.tl { top: -1px; left: -1px; border-top-width: 1px; border-left-width: 1px; }
.v14-vf-corner.tr { top: -1px; right: -1px; border-top-width: 1px; border-right-width: 1px; }
.v14-vf-corner.bl { bottom: -1px; left: -1px; border-bottom-width: 1px; border-left-width: 1px; }
.v14-vf-corner.br { bottom: -1px; right: -1px; border-bottom-width: 1px; border-right-width: 1px; }

/* Hairline inner border */
.v14-vf-hairline {
  position: absolute;
  inset: 0;
  border: 1px solid rgba(214, 232, 252, 0.14);
  pointer-events: none;
}

/* Precision Optical Reticle Overlay SVG & Crisp Below-Center Caption */
#v14-wp-reticle {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
.v14-reticle-cap {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(240, 207, 130, 0.94);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.96);
  pointer-events: none;
}

/* Whisper-thin Telemetry Strip pinned above top aperture edge with high-contrast scrim */
.v14-vf-tel {
  position: absolute;
  left: -4px;
  right: -4px;
  top: -26px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(5, 9, 17, 0.58);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 238, 252, 0.94);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.92);
  white-space: nowrap;
}
#v14-wp-aperture.narrow-tel .v14-vf-tel {
  font-size: 9.5px;
  letter-spacing: 0.04em;
  gap: 4px;
}
.v14-vf-tel .align-ok { color: #f0cf82; }

/* Re-Align Floating Action (only shown when panned off target) */
#v14-wp-realign {
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  pointer-events: auto;
  z-index: 3;
  background: rgba(6, 10, 18, 0.90);
  border-color: rgba(230, 195, 122, 0.72);
  color: #ffe8b3;
}
#v14-wp-realign.hidden { display: none !important; }

/* Bottom Compact Museum Caption & Interactive Dissolve Deck */
#v14-wp-deck {
  flex: none;
  width: min(860px, 100%);
  margin: 0 auto;
  padding: 10px 14px 10px;
  box-sizing: border-box;
  border-radius: 14px;
  background: rgba(6, 10, 18, 0.90);
  border: 1px solid rgba(210, 228, 248, 0.20);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.62);
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 4;
}
.v14-deck-row1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.v14-deck-head {
  min-width: 0;
  flex: 1 1 auto;
}
.v14-deck-title {
  margin: 0;
  font: 600 clamp(16px, 2.1vw, 20px)/1.2 "New York", ui-serif, Georgia, Cambria, serif;
  color: #f8fbff;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.v14-deck-title em { font-style: italic; color: #f1d494; }
.v14-deck-meta {
  margin-top: 2px;
  font: 500 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #9bb8d6;
  white-space: normal;
  overflow: visible;
}
.v14-deck-nav {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}
.v14-deck-cap {
  margin: 0;
  font: 400 13.5px/1.42 "New York", ui-serif, Georgia, Cambria, serif;
  color: #dce9f7;
}

/* Interactive Live 3D <-> NASA Photo Dissolve Scrubber */
.v14-dissolve-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.v14-dis-btn {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(210, 228, 248, 0.22);
  background: rgba(14, 22, 36, 0.85);
  color: #c8daee;
  font: 600 12px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  cursor: pointer;
  white-space: nowrap;
  flex: none;
}
.v14-dis-btn.active {
  border-color: rgba(230, 195, 122, 0.78);
  background: rgba(230, 195, 122, 0.16);
  color: #fff3d4;
}
.v14-slider-wrap {
  flex: 1 1 auto;
  min-width: 90px;
  display: flex;
  align-items: center;
  gap: 8px;
}
#v14-wp-slider {
  flex: 1 1 auto;
  height: 44px;
  margin: 0;
  cursor: pointer;
  accent-color: #e6c37a;
  background: transparent;
  touch-action: pan-x;
}
#v14-wp-slider-val {
  flex: none;
  min-width: 38px;
  text-align: right;
  font: 600 11.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #e6c37a;
}

/* Calm Museum 7-Point Picker Sheet */
#v14-wp-picker {
  position: fixed;
  inset: 0;
  z-index: 124;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(14px, env(safe-area-inset-top, 0px)) max(14px, env(safe-area-inset-right, 0px)) max(14px, env(safe-area-inset-bottom, 0px)) max(14px, env(safe-area-inset-left, 0px));
  box-sizing: border-box;
  background: rgba(3, 6, 13, 0.86);
  color: #eef5fc;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
}
#v14-wp-picker.hidden { display: none !important; }
.v14-pk-card {
  width: min(920px, 100%);
  max-height: calc(100dvh - 28px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  background: rgba(7, 12, 22, 0.97);
  border: 1px solid rgba(210, 228, 248, 0.24);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78);
}
.v14-pk-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid rgba(210, 228, 248, 0.14);
}
.v14-pk-eye {
  font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #e6c37a;
}
.v14-pk-title {
  margin: 3px 0 0;
  font: 600 clamp(18px, 2.4vw, 23px)/1.2 "New York", ui-serif, Georgia, Cambria, serif;
  color: #ffffff;
}
.v14-pk-sub {
  margin: 3px 0 0;
  font-size: 13px;
  color: #9cb8d6;
}
.v14-pk-grid {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 14px 16px 18px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}
.v14-pk-item {
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(210, 228, 248, 0.18);
  background: rgba(12, 19, 34, 0.92);
  color: inherit;
  cursor: pointer;
  min-height: 44px;
  transition: border-color 0.16s ease, transform 0.14s ease, background 0.16s ease;
}
.v14-pk-item:hover {
  border-color: rgba(230, 195, 122, 0.75);
  background: rgba(18, 28, 48, 0.96);
  transform: translateY(-1px);
}
.v14-pk-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  background: #040812;
  overflow: hidden;
}
.v14-pk-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.v14-pk-year {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 3px 7px;
  border-radius: 999px;
  background: rgba(5, 9, 17, 0.84);
  border: 1px solid rgba(230, 195, 122, 0.45);
  color: #f3d796;
  font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.v14-pk-fov {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 3px 7px;
  border-radius: 999px;
  background: rgba(5, 9, 17, 0.84);
  border: 1px solid rgba(210, 228, 248, 0.25);
  color: #cfe3f8;
  font: 600 10px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.v14-pk-body {
  padding: 10px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.v14-pk-name {
  font: 600 15px/1.25 "New York", ui-serif, Georgia, Cambria, serif;
  color: #f7fbff;
}
.v14-pk-name em { font-style: italic; color: #f0cf82; }
.v14-pk-dist {
  font: 500 11px/1.25 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #8eb2d4;
}
.v14-pk-cap {
  font-size: 12.5px;
  line-height: 1.38;
  color: #bfd3e8;
}

@media (max-width: 820px) {
  #v14-wp-deck { padding: 9px 11px; gap: 5px; }
  .v14-deck-cap { font-size: 13px; line-height: 1.35; }
  .v14-deck-meta { white-space: normal; }
  .v14-pk-grid { grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); }
}
@media (max-height: 700px) {
  #v14-wp-deck { padding: 7px 11px; gap: 4px; }
  .v14-deck-cap { font-size: 12.5px; line-height: 1.32; }
}
`;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // 9. DOM Construction (Lazy, Created Once, Zero Leaks)
  // --------------------------------------------------------------------------
  function _buildReticleSvg(reticleType) {
    if (reticleType === 'voyager_nac') {
      // Target fiducial locked onto real photo Earth pixel (538, 538) inside the full 0.42° Voyager NAC frame!
      // Caption sits cleanly 36 px below Earth, centered inside aperture so it never clips or covers Earth.
      const cx = 538, cy = 538;
      return `<svg viewBox="0 0 708 960" preserveAspectRatio="none" width="100%" height="100%">
        <line x1="${cx - 46}" y1="${cy}" x2="${cx - 22}" y2="${cy}" stroke="rgba(230,195,122,0.58)" stroke-width="2.2"/>
        <line x1="${cx + 22}" y1="${cy}" x2="${cx + 46}" y2="${cy}" stroke="rgba(230,195,122,0.58)" stroke-width="2.2"/>
        <line x1="${cx}" y1="${cy - 46}" x2="${cx}" y2="${cy - 22}" stroke="rgba(230,195,122,0.58)" stroke-width="2.2"/>
        <line x1="${cx}" y1="${cy + 22}" x2="${cx}" y2="${cy + 46}" stroke="rgba(230,195,122,0.58)" stroke-width="2.2"/>
        <rect x="${cx - 18}" y="${cy - 18}" width="36" height="36" fill="none" stroke="rgba(240,207,130,0.92)" stroke-width="2.6"/>
      </svg><div class="v14-reticle-cap" style="left: min(75.99%, calc(100% - 66px)); top: calc(56.04% + 26px);">EARTH · 0.12 PX</div>`;
    }
    if (reticleType === 'wfpc2') {
      // Iconic Hubble WFPC2 stepped staircase detector silhouette (2.6 arcmin)
      return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
        <path d="M92,92 H108 V100 H102 V108 H92 Z" fill="none" stroke="rgba(240,207,130,0.88)" stroke-width="0.75"/>
        <circle cx="100" cy="100" r="18" fill="none" stroke="rgba(210,228,248,0.28)" stroke-width="0.5" stroke-dasharray="2 2"/>
      </svg><div class="v14-reticle-cap" style="top: calc(50% + 52px);">2.6′ WFPC2 · GRAIN OF SAND AT ARM'S LENGTH</div>`;
    }
    if (reticleType === 'deep_space') {
      // Open crosshair with clear center gap so distant pinpoint Sol shines unobstructed
      return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
        <line x1="89" y1="100" x2="95" y2="100" stroke="rgba(220,236,255,0.50)" stroke-width="0.55"/>
        <line x1="105" y1="100" x2="111" y2="100" stroke="rgba(220,236,255,0.50)" stroke-width="0.55"/>
        <line x1="100" y1="89" x2="100" y2="95" stroke="rgba(220,236,255,0.50)" stroke-width="0.55"/>
        <line x1="100" y1="105" x2="100" y2="111" stroke="rgba(220,236,255,0.50)" stroke-width="0.55"/>
      </svg>`;
    }
    // Delicate archival center fiducial crosshair (Hasselblad / Cassini / LORRI / Deep Space)
    return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
      <line x1="92" y1="100" x2="97" y2="100" stroke="rgba(220,236,255,0.45)" stroke-width="0.55"/>
      <line x1="103" y1="100" x2="108" y2="100" stroke="rgba(220,236,255,0.45)" stroke-width="0.55"/>
      <line x1="100" y1="92" x2="100" y2="97" stroke="rgba(220,236,255,0.45)" stroke-width="0.55"/>
      <line x1="100" y1="103" x2="100" y2="108" stroke="rgba(220,236,255,0.45)" stroke-width="0.55"/>
      <circle cx="100" cy="100" r="1.1" fill="rgba(240,207,130,0.65)"/>
    </svg>`;
  }

  function _updatePillFade() {
    const el = _dom.pillsWrap;
    if (!el) return;
    const overflow = el.scrollWidth - el.clientWidth;
    const fadeL = overflow > 4 && el.scrollLeft > 4;
    const fadeR = overflow > 4 && (el.scrollLeft + el.clientWidth) < (el.scrollWidth - 4);
    el.classList.toggle('fade-l', fadeL);
    el.classList.toggle('fade-r', fadeR);
  }

  function _computeTargetCamFovDeg(wp) {
    const photoVertFovDeg = wp ? (wp.viewFovDeg || 18) : DEFAULT_FLIGHT_FOV;
    const vpH = Math.max(320, _apLayout.vpH || (typeof window !== 'undefined' ? window.innerHeight : 800) || 800);
    const apH = Math.max(100, _apLayout.h || vpH * 0.6);
    const halfTan = (vpH / apH) * Math.tan(photoVertFovDeg * 0.5 * DEG);
    return _clamp((2 * Math.atan(halfTan)) / DEG, 0.35, 115);
  }

  // Strictly center #v14-wp-aperture on the Three.js camera optical center (50vw, 50vh)
  // using symmetric clearance around 50vh so ZERO overlap occurs with top bar or bottom deck!
  function _layoutAperture(wp) {
    const useWp = wp || _current;
    if (!_dom.aperture || !useWp) return _apLayout;
    const vpW = Math.max(320, (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280);
    const vpH = Math.max(320, (typeof window !== 'undefined' ? window.innerHeight : 800) || 800);
    const topRect = _dom.top ? _dom.top.getBoundingClientRect() : null;
    const deckRect = _dom.deck ? _dom.deck.getBoundingClientRect() : null;
    const topBot = (topRect && topRect.height > 10) ? topRect.bottom : 58;
    const deckTop = (deckRect && deckRect.height > 10) ? deckRect.top : (vpH - 154);
    const topClear = Math.max(70, topBot + 30); // leaves room for telemetry scrim strip at top:-26px
    const botClear = Math.max(158, (vpH - deckTop) + 16);

    const maxHalfH = Math.max(90, Math.min(vpH * 0.5 - topClear, vpH * 0.5 - botClear));
    const maxH = maxHalfH * 2;
    const maxW = Math.max(180, vpW - 44);

    const img = _dom.photoImg;
    const natAspect = (img && img.naturalWidth > 20 && img.naturalHeight > 20)
      ? (img.naturalWidth / img.naturalHeight)
      : (useWp.aspect || 1);
    const aspect = _clamp(natAspect, 0.55, 2.85);
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    w = Math.round(w);
    h = Math.round(h);
    _dom.aperture.style.width = `${w}px`;
    _dom.aperture.style.height = `${h}px`;
    _dom.aperture.classList.toggle('narrow-tel', w < 380);
    _apLayout.w = w;
    _apLayout.h = h;
    _apLayout.vpW = vpW;
    _apLayout.vpH = vpH;
    _apLayout.topBot = topBot;
    _apLayout.deckTop = deckTop;
    _targetFov = _computeTargetCamFovDeg(useWp);
    return _apLayout;
  }

  function _sizeAperture() {
    _layoutAperture(_current);
    _updatePillFade();
  }

  function _ensureStageDom() {
    if (_dom.stage || typeof document === 'undefined') return;
    _injectStyles();

    const stage = document.createElement('div');
    stage.id = 'v14-wp-stage';
    stage.className = 'hidden';
    stage.setAttribute('role', 'dialog');
    stage.setAttribute('aria-modal', 'false');
    stage.setAttribute('aria-label', 'Witness Points Historic Viewfinder');

    const pillsHtml = POINTS.map(p =>
      `<button type="button" class="v14-wp-pill" data-wp-id="${p.id}" title="${_esc(p.mission + ' — ' + p.title)}">${_esc(p.shortPill)}</button>`
    ).join('');

    stage.innerHTML = `
      <div id="v14-wp-vignette" aria-hidden="true"></div>
      <div id="v14-wp-top">
        <div id="v14-wp-pills" role="tablist" aria-label="Historic Witness Points">${pillsHtml}</div>
        <div class="v14-wp-top-actions">
          <button type="button" class="v14-wp-btn" id="v14-wp-keep" aria-pressed="false" title="Keep this historic date when exiting">Keep Date</button>
          <button type="button" class="v14-wp-btn exit" id="v14-wp-exit" aria-label="Exit Witness Points">✕ Exit</button>
        </div>
      </div>
      <div id="v14-wp-center" aria-label="Optical Viewfinder — drag gently to test alignment"></div>
      <div id="v14-wp-aperture" class="locked">
        <img id="v14-wp-photo" alt="" decoding="async">
        <div class="v14-vf-hairline"></div>
        <div class="v14-vf-corner tl"></div>
        <div class="v14-vf-corner tr"></div>
        <div class="v14-vf-corner bl"></div>
        <div class="v14-vf-corner br"></div>
        <div id="v14-wp-reticle"></div>
        <div class="v14-vf-tel">
          <span id="v14-wp-tel-utc">UTC</span>
          <span id="v14-wp-tel-fov">FOV</span>
          <span id="v14-wp-tel-align" class="align-ok">ALIGNED 100%</span>
        </div>
        <button type="button" class="v14-wp-btn hidden" id="v14-wp-realign">⌖ Align Frame</button>
      </div>
      <div id="v14-wp-deck">
        <div class="v14-deck-row1">
          <div class="v14-deck-head">
            <h2 class="v14-deck-title" id="v14-wp-title">Witness Point</h2>
            <div class="v14-deck-meta" id="v14-wp-meta"></div>
          </div>
          <div class="v14-deck-nav">
            <button type="button" class="v14-wp-btn icon" id="v14-wp-prev" aria-label="Previous Witness Point" title="Previous">‹</button>
            <button type="button" class="v14-wp-btn icon" id="v14-wp-next" aria-label="Next Witness Point" title="Next">›</button>
            <button type="button" class="v14-wp-btn icon" id="v14-wp-narrate" aria-label="Narrate caption" title="Listen">🔊</button>
          </div>
        </div>
        <p class="v14-deck-cap" id="v14-wp-cap"></p>
        <div class="v14-dissolve-row">
          <button type="button" class="v14-dis-btn active" id="v14-wp-btn-live">Live 3D</button>
          <div class="v14-slider-wrap">
            <input type="range" id="v14-wp-slider" min="0" max="100" value="0" aria-label="Live 3D to NASA Photograph Dissolve">
            <span id="v14-wp-slider-val">0%</span>
          </div>
          <button type="button" class="v14-dis-btn" id="v14-wp-btn-photo">NASA Photo</button>
        </div>
      </div>
    `;

    document.body.appendChild(stage);
    _dom.stage = stage;
    _dom.vignette = stage.querySelector('#v14-wp-vignette');
    _dom.top = stage.querySelector('#v14-wp-top');
    _dom.pillsWrap = stage.querySelector('#v14-wp-pills');
    _dom.keepBtn = stage.querySelector('#v14-wp-keep');
    _dom.exitBtn = stage.querySelector('#v14-wp-exit');
    _dom.center = stage.querySelector('#v14-wp-center');
    _dom.aperture = stage.querySelector('#v14-wp-aperture');
    _dom.photoImg = stage.querySelector('#v14-wp-photo');
    _dom.reticleSvg = stage.querySelector('#v14-wp-reticle');
    _dom.telUtc = stage.querySelector('#v14-wp-tel-utc');
    _dom.telFov = stage.querySelector('#v14-wp-tel-fov');
    _dom.telAlign = stage.querySelector('#v14-wp-tel-align');
    _dom.realignBtn = stage.querySelector('#v14-wp-realign');
    _dom.deck = stage.querySelector('#v14-wp-deck');
    _dom.titleEl = stage.querySelector('#v14-wp-title');
    _dom.metaEl = stage.querySelector('#v14-wp-meta');
    _dom.capEl = stage.querySelector('#v14-wp-cap');
    _dom.prevBtn = stage.querySelector('#v14-wp-prev');
    _dom.nextBtn = stage.querySelector('#v14-wp-next');
    _dom.narrateBtn = stage.querySelector('#v14-wp-narrate');
    _dom.btnLive = stage.querySelector('#v14-wp-btn-live');
    _dom.btnPhoto = stage.querySelector('#v14-wp-btn-photo');
    _dom.slider = stage.querySelector('#v14-wp-slider');
    _dom.sliderVal = stage.querySelector('#v14-wp-slider-val');

    // Isolate pointer/wheel events from flight canvas behind viewfinder
    const stopProp = e => { e.stopPropagation(); };
    _dom.top.addEventListener('pointerdown', stopProp);
    _dom.deck.addEventListener('pointerdown', stopProp);
    stage.addEventListener('wheel', e => { if (_viewing) { e.stopPropagation(); e.preventDefault(); } }, { passive: false });

    // Top switcher pills + dynamic iPad scroll-fade hint
    _dom.pillsWrap.addEventListener('scroll', _updatePillFade, { passive: true });
    _dom.pillsWrap.addEventListener('click', e => {
      const btn = e.target?.closest?.('[data-wp-id]');
      if (!btn) return;
      e.stopPropagation();
      const id = btn.getAttribute('data-wp-id');
      if (id && id !== _current?.id) jumpTo(id);
    });

    _dom.keepBtn.addEventListener('click', e => {
      e.stopPropagation();
      _keepDateOnExit = !_keepDateOnExit;
      _syncKeepBtn();
      _getAudio()?.tick?.();
    });

    _dom.exitBtn.addEventListener('click', e => {
      e.stopPropagation();
      close();
    });

    _dom.prevBtn.addEventListener('click', e => { e.stopPropagation(); _stepPoint(-1); });
    _dom.nextBtn.addEventListener('click', e => { e.stopPropagation(); _stepPoint(1); });
    _dom.narrateBtn.addEventListener('click', e => { e.stopPropagation(); if (_current) _narratePoint(_current); });

    _dom.realignBtn.addEventListener('click', e => {
      e.stopPropagation();
      _realigning = true;
      _getAudio()?.tick?.();
    });

    _dom.btnLive.addEventListener('click', e => { e.stopPropagation(); setDissolve(0); _getAudio()?.tick?.(); });
    _dom.btnPhoto.addEventListener('click', e => { e.stopPropagation(); setDissolve(1); _getAudio()?.tick?.(); });

    const onSlider = () => {
      const val = Number(_dom.slider.value);
      if (Number.isFinite(val)) setDissolve(val / 100);
    };
    _dom.slider.addEventListener('input', onSlider);
    _dom.slider.addEventListener('change', onSlider);

    // Gentle drag-to-pan in center viewport to inspect live 3D alignment
    _dom.center.addEventListener('pointerdown', e => {
      if (e.target?.closest?.('button')) return;
      e.stopPropagation();
      _drag.active = true;
      _drag.pointerId = e.pointerId;
      _drag.startX = e.clientX;
      _drag.startY = e.clientY;
      _drag.startYaw = _panYaw;
      _drag.startPitch = _panPitch;
      _realigning = false;
      _dom.center.classList.add('dragging');
      try { _dom.center.setPointerCapture(e.pointerId); } catch {}
    });
    _dom.center.addEventListener('pointermove', e => {
      if (!_drag.active || e.pointerId !== _drag.pointerId) return;
      e.stopPropagation();
      const scale = Math.max(0.0005, (_curFov * DEG) / Math.max(320, window.innerHeight || 768));
      const maxOff = 16 * DEG;
      _panYaw = _clamp(_drag.startYaw - (e.clientX - _drag.startX) * scale * 1.4, -maxOff, maxOff);
      _panPitch = _clamp(_drag.startPitch + (e.clientY - _drag.startY) * scale * 1.4, -maxOff, maxOff);
    });
    const endDrag = e => {
      if (!_drag.active || (e.pointerId !== undefined && e.pointerId !== _drag.pointerId)) return;
      _drag.active = false;
      _drag.pointerId = null;
      _dom.center.classList.remove('dragging');
      try { if (e.pointerId !== undefined) _dom.center.releasePointerCapture(e.pointerId); } catch {}
    };
    _dom.center.addEventListener('pointerup', endDrag);
    _dom.center.addEventListener('pointercancel', endDrag);

    if (!_resizeBound && typeof window !== 'undefined') {
      _resizeBound = true;
      window.addEventListener('resize', () => { if (_viewing) _sizeAperture(); });
    }
  }

  function _ensurePickerDom() {
    if (_dom.picker || typeof document === 'undefined') return;
    _injectStyles();

    const el = document.createElement('div');
    el.id = 'v14-wp-picker';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Witness Points — Historic NASA Photographs');
    el.innerHTML = `
      <div class="v14-pk-card">
        <div class="v14-pk-head">
          <div>
            <div class="v14-pk-eye">WITNESS POINTS · PHOTOGRAPHS AS 3D GEOMETRY</div>
            <h2 class="v14-pk-title">Stand Where History Was Photographed</h2>
            <p class="v14-pk-sub">Jump to the exact spacecraft position, UTC instant, and lens field of view — then dissolve live 3D space into the real NASA frame.</p>
          </div>
          <button type="button" class="v14-wp-btn icon" id="v14-pk-close" aria-label="Close Witness Points">✕</button>
        </div>
        <div class="v14-pk-grid" id="v14-pk-grid"></div>
      </div>
    `;
    document.body.appendChild(el);
    _dom.picker = el;
    _dom.pickerGrid = el.querySelector('#v14-pk-grid');

    el.addEventListener('pointerdown', e => { e.stopPropagation(); });
    el.addEventListener('click', e => {
      if (e.target === el) { e.stopPropagation(); _closePickerOnly(); }
    });
    el.querySelector('#v14-pk-close').addEventListener('click', e => {
      e.stopPropagation();
      _closePickerOnly();
    });
  }

  function _ensureProxDom() {
    if (_dom.proxWrap || typeof document === 'undefined') return;
    _injectStyles();

    const wrap = document.createElement('div');
    wrap.id = 'v14-wp-prox-vf';
    wrap.className = 'hidden';
    wrap.setAttribute('aria-live', 'polite');
    wrap.innerHTML = `
      <div class="v14-prox-frame">
        <div class="v14-prox-corner tl"></div>
        <div class="v14-prox-corner tr"></div>
        <div class="v14-prox-corner bl"></div>
        <div class="v14-prox-corner br"></div>
        <div class="v14-prox-bar">
          <span class="v14-prox-lbl" id="v14-wp-prox-lbl">⌖ Witness Point</span>
          <button type="button" class="v14-prox-btn" id="v14-wp-prox-btn">Align Frame</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    _dom.proxWrap = wrap;
    _dom.proxLabel = wrap.querySelector('#v14-wp-prox-lbl');
    _dom.proxBtn = wrap.querySelector('#v14-wp-prox-btn');

    wrap.querySelector('.v14-prox-bar').addEventListener('pointerdown', e => e.stopPropagation());
    _dom.proxBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (_proxState.id) jumpTo(_proxState.id, { viaProximity: true });
    });
  }

  function _hideProximityCue() {
    if (_dom.proxWrap) {
      _dom.proxWrap.style.opacity = '0';
      _dom.proxWrap.classList.add('hidden');
    }
    _proxState = { active: false, id: null, match: null, spatialScore: 0, epochDeltaDays: Infinity };
  }

  // --------------------------------------------------------------------------
  // 10. UI Sync Helpers
  // --------------------------------------------------------------------------
  function _syncKeepBtn() {
    if (!_dom.keepBtn) return;
    _dom.keepBtn.classList.toggle('on', _keepDateOnExit);
    _dom.keepBtn.setAttribute('aria-pressed', _keepDateOnExit ? 'true' : 'false');
    const yr = _current ? _current.year : '';
    _dom.keepBtn.textContent = _keepDateOnExit ? `✓ Keep ${yr}` : `Keep ${yr || 'Date'}`;
  }

  function _applyDissolveVisuals(effectiveAlpha) {
    const a = _clamp(effectiveAlpha, 0, 1);
    if (_dom.photoImg) _dom.photoImg.style.opacity = a.toFixed(3);
    if (_dom.vignette) _dom.vignette.style.opacity = (a * 0.62).toFixed(3);
    const pct = Math.round(_clamp(_dissolve, 0, 1) * 100);
    if (_dom.slider && document.activeElement !== _dom.slider) _dom.slider.value = String(pct);
    if (_dom.sliderVal) _dom.sliderVal.textContent = `${pct}%`;
    if (_dom.btnLive) _dom.btnLive.classList.toggle('active', _dissolve <= 0.12);
    if (_dom.btnPhoto) _dom.btnPhoto.classList.toggle('active', _dissolve >= 0.88);
  }

  function _syncPointUi(wp) {
    if (!wp) return;
    _ensureStageDom();
    if (_dom.titleEl) _dom.titleEl.innerHTML = `${_esc(wp.mission)} — <em>${_esc(wp.title)}</em>`;
    if (_dom.metaEl) _dom.metaEl.textContent = `${wp.dateDisplay} · ${wp.distanceLabel} · ${wp.opticsLabel}`;
    if (_dom.capEl) _dom.capEl.textContent = wp.caption;
    if (_dom.telUtc) _dom.telUtc.textContent = wp.dateDisplay;
    if (_dom.telFov) {
      if (Math.abs((wp.viewFovDeg || 0) - (wp.realFovDeg || 0)) < 0.05) {
        _dom.telFov.textContent = wp.viewFovDeg < 1
          ? `FOV ${wp.viewFovDeg.toFixed(2)}°`
          : `FOV ${wp.viewFovDeg.toFixed(1)}°`;
      } else {
        _dom.telFov.textContent = wp.realFovDeg < 0.1
          ? `2.6′ · ${wp.viewFovDeg.toFixed(0)}° VIEW`
          : `REAL ${wp.realFovDeg.toFixed(2)}° · ${wp.viewFovDeg.toFixed(1)}° VIEW`;
      }
    }
    if (_dom.reticleSvg) _dom.reticleSvg.innerHTML = _buildReticleSvg(wp.reticle);

    const pills = _dom.pillsWrap?.querySelectorAll?.('.v14-wp-pill') || [];
    for (let i = 0; i < pills.length; i++) {
      const on = pills[i].getAttribute('data-wp-id') === wp.id;
      pills[i].classList.toggle('active', on);
      pills[i].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && typeof pills[i].scrollIntoView === 'function') {
        try { pills[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch {}
      }
    }
    _syncKeepBtn();
    _layoutAperture(wp);
    _updatePillFade();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => { if (_viewing) { _layoutAperture(_current); _updatePillFade(); } });
    }
    _bindPhoto(_dom.photoImg, wp, () => { if (_viewing) _sizeAperture(); });
  }

  function _narratePoint(wp) {
    const sp = _getSpeech();
    if (!sp || typeof sp.say !== 'function' || !wp) return;
    _spokeRecently = true;
    try {
      sp.say(wp.narration || `${wp.mission}, ${wp.title}. ${wp.caption}`, {
        priority: 2,
        rate: 0.95,
        pitch: 1.04,
        interrupt: true
      });
    } catch {}
  }

  function _stepPoint(delta) {
    if (!_current) { jumpTo(POINTS[0].id); return; }
    const idx = POINTS.findIndex(p => p.id === _current.id);
    const nextIdx = (idx + delta + POINTS.length) % POINTS.length;
    jumpTo(POINTS[nextIdx].id);
  }

  // --------------------------------------------------------------------------
  // 11. Clock & Scene Synchronization
  // --------------------------------------------------------------------------
  function _captureSavedState() {
    if (_saved.valid) return;
    const g = _getG();
    const cam = _getCam();
    const w = _getWorld();
    _saved.valid = true;
    _saved.hasShipPos = !!(g && g.pos);
    if (_saved.hasShipPos) _savedShipPos.copy(g.pos);
    _saved.heading = g?.heading || 0;
    _saved.fov = _getBaseFov();
    if (cam && Number.isFinite(cam.fov) && cam.fov >= 35 && cam.fov <= 75) _saved.fov = _getBaseFov();
    _saved.camAz = g?.camAz || 0;
    _saved.camEl = typeof g?.camEl === 'number' ? g.camEl : 0.22;
    _saved.camDist = typeof g?.camDist === 'number' ? g.camDist : 5.4;
    _saved.utcMs = _getCurrentSimUtcMs();
    _saved.eraMul = (typeof window.ODYSSEY_CLOCK?.eraMul === 'number' && Number.isFinite(window.ODYSSEY_CLOCK.eraMul))
      ? window.ODYSSEY_CLOCK.eraMul : 1;
    _saved.timeRate = (typeof solarExtras !== 'undefined' && solarExtras && typeof solarExtras.timeRate === 'number')
      ? solarExtras.timeRate : 1;
    // Save active orbit & selected target BEFORE _prepareSpaceRoam() clears OrbitPilot so exit restores seamlessly!
    const op = typeof orbitPilot !== 'undefined' ? orbitPilot : null;
    if (op && op.active && op.target && op.target.id) {
      _saved.orbitActive = true;
      _saved.orbitTarget = { kind: op.target.kind || 'world', id: op.target.id };
      _saved.orbitAngle = typeof op.angle === 'number' ? op.angle : 0;
      _saved.orbitDir = typeof op.dir === 'number' ? op.dir : 1;
      _saved.orbitHasRel = false;
      if (_saved.hasShipPos && w && typeof op.getCenter === 'function') {
        const sigs = typeof signatures !== 'undefined' ? signatures : null;
        if (op.getCenter(w, sigs, _bodyPos)) {
          _savedOrbitRel.copy(g.pos).sub(_bodyPos);
          _saved.orbitHasRel = true;
        }
      }
    } else {
      _saved.orbitActive = false;
      _saved.orbitTarget = null;
      _saved.orbitHasRel = false;
    }
    const sel = (typeof eveHud !== 'undefined' && eveHud?.selected && eveHud.selected.id) ? eveHud.selected : null;
    _saved.selectedTarget = sel ? { kind: sel.kind || 'world', id: sel.id } : null;
  }

  function _applyEpochUtc(utcMs) {
    try {
      const clk = window.ODYSSEY_CLOCK;
      if (clk) {
        if (typeof clk.setEraMul === 'function') clk.setEraMul(1);
        if (typeof clk.setUtcMs === 'function') clk.setUtcMs(utcMs);
      }
    } catch {}
    const dt = new Date(utcMs);
    let synced = false;
    try {
      if (typeof LivingCosmos !== 'undefined' && typeof LivingCosmos?.setRealDate === 'function') {
        LivingCosmos.setRealDate(dt, { silent: true });
        synced = true;
      } else if (window.LivingCosmos && typeof window.LivingCosmos.setRealDate === 'function') {
        window.LivingCosmos.setRealDate(dt, { silent: true });
        synced = true;
      }
    } catch {}
    const w = _getWorld();
    if (!synced && w && typeof w.setEpochDate === 'function') {
      try { w.setEpochDate(dt); } catch {}
    }
    if (typeof solarExtras !== 'undefined' && solarExtras) {
      if (solarExtras.timeRate > 5 || solarExtras.timeRate === 0) {
        try { solarExtras.setTimeRate?.(1, true); } catch {}
      }
    }
    // Ensure planet/moon world matrices & signatures are refreshed immediately for frame 0
    if (w?.bodies) {
      for (const rec of w.bodies.values()) {
        if (rec?.group) rec.group.updateMatrixWorld(true);
      }
    }
    try {
      if (typeof signatures !== 'undefined' && signatures?.update) {
        signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
      }
    } catch {}
  }

  function _restoreLiveClock() {
    const nowMs = Date.now();
    const clk = window.ODYSSEY_CLOCK;
    if (clk) {
      try {
        if (typeof clk.setLive === 'function') clk.setLive(true);
        else if (typeof clk.resetToNow === 'function') clk.resetToNow();
        else {
          if (typeof clk.setEraMul === 'function') clk.setEraMul(1);
          if (typeof clk.setUtcMs === 'function') clk.setUtcMs(nowMs);
        }
      } catch {}
    }
    const nowDate = new Date(nowMs);
    let synced = false;
    try {
      if (typeof LivingCosmos !== 'undefined' && typeof LivingCosmos?.setRealDate === 'function') {
        LivingCosmos.setRealDate(nowDate, { silent: true, isToday: true });
        synced = true;
      } else if (window.LivingCosmos && typeof window.LivingCosmos.setRealDate === 'function') {
        window.LivingCosmos.setRealDate(nowDate, { silent: true, isToday: true });
        synced = true;
      }
    } catch {}
    const w = _getWorld();
    if (!synced && w && typeof w.setEpochDate === 'function') {
      try { w.setEpochDate(nowDate); } catch {}
    }
    if (typeof solarExtras !== 'undefined' && solarExtras && Number.isFinite(_saved.timeRate)) {
      try { solarExtras.setTimeRate?.(_saved.timeRate || 1, true); } catch {}
    }
  }

  function _prepareSpaceRoam() {
    const g = _getG();
    try { if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit?.(true); } catch {}
    try { if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(true); } catch {}
    try { if (typeof StargazeMode !== 'undefined' && StargazeMode?.active) StargazeMode.exit?.(true); } catch {}
    try { if (window.PhotoStudio?.active) window.PhotoStudio.close?.(); } catch {}
    try { if (window.NasaMediaArchive?.active) window.NasaMediaArchive.closeTheater?.(); } catch {}
    try { if (window.CosmicHistoryLab?.isOpen?.()) window.CosmicHistoryLab.close?.(); } catch {}
    try { if (window.CosmicMystery?.isOpen?.()) window.CosmicMystery.close?.(); } catch {}
    try { if (window.SeamlessCosmicZoom?.active) window.SeamlessCosmicZoom.close?.(); } catch {}
    try { if (window.CameraDirector?.busy) window.CameraDirector.release?.({ reason: 'replaced', silent: true }); } catch {}
    try { if (window.ObjectTracker?.active) window.ObjectTracker.release?.({ reason: 'witness', silent: true }); } catch {}
    try { if (window.PlanetariumTour?.active) window.PlanetariumTour.stop?.({ silent: true }); } catch {}
    try { if (window.FirstLight?.active) window.FirstLight.stop?.(); } catch {}
    try { if (window.HUDFocus?.modesOpen) window.HUDFocus.closeModesMenu?.(); } catch {}
    try { if (window.HUDFocus?.legendOpen) window.HUDFocus.closeKeyLegend?.(); } catch {}

    if (g) {
      if (g.state !== 'run' && typeof startVoyage === 'function') {
        try { startVoyage(g.diff || 'medium'); } catch {}
      }
      if (g.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') {
        try { leaveSurfaceToSpace(true); } catch {}
      }
      if (g.phase !== 'roam') { g.phase = 'roam'; g.phaseT = 0; }
      if (g.starChartOpen && typeof toggleStarChart === 'function') {
        try { toggleStarChart(false); } catch {}
      }
      try { if (typeof clearAutopilot === 'function') clearAutopilot(); } catch {}
      try { if (typeof clearTapFly === 'function') clearTapFly(); } catch {}
      try { if (typeof warpDrive !== 'undefined') warpDrive.cancel?.(); } catch {}
      try {
        if (typeof stopOrbit === 'function') stopOrbit(true);
        else if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();
      } catch {}
      try { if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true); } catch {}
      g.speed = 0;
      g.yawVel = 0;
      g.boostT = 0;
      if (typeof V5Flight !== 'undefined' && V5Flight?.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
        V5Flight._wThrottle = 0;
      }
    }
  }

  // Honest 3D-to-Aperture screen-space projection alignment metric:
  // projects the live 3D primary anchor world point through `cam` into the real DOM
  // #v14-wp-aperture bounding box and compares against the photo's measured (anchorU, anchorV).
  function _computeAnchorAlignment(wp, cam) {
    const panErrDeg = Math.hypot(_panYaw, _panPitch) / DEG;
    const fovErr = Math.abs(_curFov - _targetFov) / Math.max(8, _targetFov);
    let errPx = 0;
    let errNorm = 0;
    let projU = wp.anchorU ?? 0.5;
    let projV = wp.anchorV ?? 0.5;
    let projValid = true;

    if (cam && _dom.aperture && _hasThree) {
      const w = _getWorld();
      const tgt = wp.anchorTarget || 'look';
      let hasAnchor = false;
      if (tgt === 'earth' || tgt === 'saturn' || tgt === 'pluto' || tgt === 'sun') {
        _getBodyPosAndRadius(w, tgt, _anchorWorldPos, 10);
        hasAnchor = true;
      } else if (tgt === 'ra_dec') {
        _raDecToSceneDir(wp.raHours, wp.decDeg, _dirA);
        _anchorWorldPos.copy(_curPos).addScaledVector(_dirA, 5000);
        hasAnchor = true;
      } else {
        _anchorWorldPos.copy(_goalLook);
        hasAnchor = true;
      }

      if (hasAnchor) {
        const vpW = Math.max(1, (typeof window !== 'undefined' ? window.innerWidth : 0) || _apLayout.vpW || 1280);
        const vpH = Math.max(1, (typeof window !== 'undefined' ? window.innerHeight : 0) || _apLayout.vpH || 800);
        const apRect = _dom.aperture.getBoundingClientRect();
        if (apRect.width > 20 && apRect.height > 20) {
          _projVec.copy(_anchorWorldPos).project(cam);
          projValid = _projVec.z >= -1 && _projVec.z <= 1;
          const screenX = (_projVec.x * 0.5 + 0.5) * vpW;
          const screenY = (0.5 - _projVec.y * 0.5) * vpH;
          projU = (screenX - apRect.left) / apRect.width;
          projV = (screenY - apRect.top) / apRect.height;
          const du = projU - (wp.anchorU ?? 0.5);
          const dv = projV - (wp.anchorV ?? 0.5);
          errNorm = Math.hypot(du, dv);
          errPx = Math.hypot(du * apRect.width, dv * apRect.height);
        }
      }
    }

    _anchorMetrics.errPx = errPx;
    _anchorMetrics.projU = projU;
    _anchorMetrics.projV = projV;
    _anchorMetrics.valid = projValid;

    const projPenalty = projValid ? (errNorm / 0.22) : 1.0;
    const align = _clamp(1 - Math.max(panErrDeg / 14, projPenalty) - fovErr * 0.35, 0, 1);
    return { align, panErrDeg, fovErr, errPx, projValid };
  }

  // --------------------------------------------------------------------------
  // 12. Render Hook (Zero Extra rAF, Smooth Camera Framing + Throttled Proximity)
  // --------------------------------------------------------------------------
  function _stepViewing(dt, cam) {
    if (!_viewing || !_current) return;
    _elapsed += dt;

    // Keep aperture centered at (50vw, 50vh) and target Three.js FOV strictly synced to apH/vpH
    const vpWNow = (typeof window !== 'undefined' ? window.innerWidth : 0) || _apLayout.vpW;
    const vpHNow = (typeof window !== 'undefined' ? window.innerHeight : 0) || _apLayout.vpH;
    const topBotNow = _dom.top ? _dom.top.getBoundingClientRect().bottom : _apLayout.topBot;
    const deckTopNow = _dom.deck ? _dom.deck.getBoundingClientRect().top : _apLayout.deckTop;
    if (
      Math.abs(vpWNow - _apLayout.vpW) > 1 ||
      Math.abs(vpHNow - _apLayout.vpH) > 1 ||
      Math.abs(topBotNow - _apLayout.topBot) > 2 ||
      Math.abs(deckTopNow - _apLayout.deckTop) > 2
    ) {
      _layoutAperture(_current);
      _updatePillFade();
    } else {
      _targetFov = _computeTargetCamFovDeg(_current);
    }

    // Recompute exact 3D vantage (position, look target, and exact camera roll up) every frame
    _computeVantage(_current, _goalPos, _goalLook, _goalUp);

    // Smoothly return pan offset to 0 if user tapped Align Frame
    if (_realigning) {
      const kR = 1 - Math.exp(-8.5 * dt);
      _panYaw += (0 - _panYaw) * kR;
      _panPitch += (0 - _panPitch) * kR;
      if (Math.hypot(_panYaw, _panPitch) < 0.0015) {
        _panYaw = 0;
        _panPitch = 0;
        _realigning = false;
      }
    }

    // Apply interactive pan offset around rolled camera basis
    _applyPanToLook(_goalPos, _goalLook, _goalUp, _panYaw, _panPitch, _pannedLook, _pannedUp);

    // Smooth exponential glide toward vantage, roll up, & logarithmic optical FOV
    const posK = 1 - Math.exp(-8.2 * dt);
    const lookK = 1 - Math.exp(-9.5 * dt);
    const fovK = 1 - Math.exp(-7.8 * dt);
    _curPos.lerp(_goalPos, posK);
    _curLook.lerp(_pannedLook, lookK);
    _curUp.lerp(_pannedUp, lookK);
    const upLen = Math.hypot(_curUp.x, _curUp.y, _curUp.z);
    if (upLen > 1e-5) _curUp.multiplyScalar(1 / upLen);
    else _curUp.copy(_pannedUp);
    const logCur = Math.log(Math.max(0.1, _curFov));
    const logTgt = Math.log(Math.max(0.1, _targetFov));
    _curFov = Math.exp(logCur + (logTgt - logCur) * fovK);
    const fovSnapTol = Math.max(0.0004, _targetFov * 0.0012);
    if (Math.abs(_targetFov - _curFov) < fovSnapTol) _curFov = _targetFov;

    // Keep camera, ship reference pos, sky, and witness photographic polish synced right before render
    // Ensure OrbitPilot stays disarmed throughout Witness Points (prevents accidental Moon/planet capture)
    try { if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) orbitPilot.stop(); } catch {}
    _applyWitnessScenePolish(_current);
    const g = _getG();
    const sh = _getShip();
    const w = _getWorld();
    if (g) {
      if (g.pos) g.pos.copy(_curPos);
      g.alt = _curPos.y;
      g.speed = 0;
      if (g.camPos) g.camPos.copy(_curPos);
      if (g.camLook) g.camLook.copy(_curLook);
      g.fovTarget = _curFov;
      g.camReady = true;
    }
    if (sh?.root) sh.root.visible = false;
    try { if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig) CockpitRide.rig.hide?.(); } catch {}

    if (cam) {
      cam.position.copy(_curPos);
      cam.up.copy(_curUp);
      cam.lookAt(_curLook);
      if (Math.abs(cam.fov - _curFov) > Math.max(0.0002, _targetFov * 0.0004)) {
        cam.fov = _curFov;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld(true);
    }
    const comp = _getComposer();
    if (comp) {
      if (_current.id === 'earth_smiled') comp.flare = 0;
      else if (_current.id === 'pale_blue_dot' || _current.id === 'voyager_one_light_day') {
        if (typeof comp.flare === 'number' && comp.flare > 0.06) comp.flare = 0.06;
      }
    }
    if (w?.followSky) w.followSky(_curPos);
    try { if (typeof constellationSky !== 'undefined' && constellationSky?.follow) constellationSky.follow(_curPos); } catch {}

    // Honest real-time optical + 3D-to-Aperture screen-space projection alignment
    const metrics = _computeAnchorAlignment(_current, cam);
    _alignment = metrics.align;

    // Automatic museum dissolve once optical + screen-space alignment genuinely locks
    if (!_userDissolve) {
      if (_alignment >= 0.94 && metrics.errPx <= 10 && _elapsed >= 1.05) {
        if (!_shutterFired) {
          _shutterFired = true;
          _getAudio()?.tick?.();
        }
        _dissolve = _clamp(_dissolve + dt * 0.44, 0, 1);
      } else if (_alignment < 0.88) {
        _dissolve = _clamp(_dissolve - dt * 1.4, 0, 1);
      }
    }

    // Effective dissolve: exact slider value when user controls it, or aligned fade in auto mode
    const effectiveAlpha = _userDissolve
      ? _dissolve
      : (_dissolve * _clamp((_alignment - 0.72) / 0.24, 0, 1));
    _applyDissolveVisuals(effectiveAlpha);

    // Throttled telemetry text update (~12 Hz, zero DOM thrash)
    const now = performance.now();
    if (now - _lastReadoutMs > 80) {
      _lastReadoutMs = now;
      const pct = Math.round(_alignment * 100);
      const locked = pct >= 98 && metrics.errPx <= 6 && metrics.projValid;
      if (_dom.aperture) _dom.aperture.classList.toggle('locked', locked);
      if (_dom.telAlign) {
        _dom.telAlign.textContent = locked ? 'ALIGNED 100%' : `ALIGNED ${Math.min(99, pct)}%`;
        _dom.telAlign.classList.toggle('align-ok', locked);
      }
      if (_dom.realignBtn) _dom.realignBtn.classList.toggle('hidden', metrics.panErrDeg < 1.2);
    }
  }

  function _installRenderHook() {
    if (_renderHooked) return;
    const comp = _getComposer();
    if (!comp || typeof comp.render !== 'function') return;
    _renderHooked = true;
    const orig = comp.render;
    comp.render = function v14WitnessComposerRender(scn, cam) {
      const now = performance.now();
      const dt = _lastFrameMs ? _clamp((now - _lastFrameMs) / 1000, 0.001, 0.05) : 0.016;
      _lastFrameMs = now;
      if (_viewing && _current && cam) {
        _stepViewing(dt, cam);
      } else if (!_pickerOpen && now - _lastProxCheckMs > 420) {
        _lastProxCheckMs = now;
        checkProximity();
      }
      return orig.call(this, scn, cam);
    };
  }

  // --------------------------------------------------------------------------
  // 13. Natural Spatial + Epoch Proximity Detection
  // --------------------------------------------------------------------------
  function checkProximity() {
    if (_viewing || _pickerOpen) {
      _hideProximityCue();
      return { active: false, id: null, match: null, spatialScore: 0, epochDeltaDays: Infinity };
    }
    const g = _getG();
    const w = _getWorld();
    if (!g || !w || g.state !== 'run' || g.phase !== 'roam' || !g.pos) {
      _hideProximityCue();
      return { active: false, id: null, match: null, spatialScore: 0, epochDeltaDays: Infinity };
    }
    if (
      (typeof warpDrive !== 'undefined' && warpDrive?.active) ||
      window.CameraDirector?.busy ||
      window.PhotoStudio?.active ||
      window.SeamlessCosmicZoom?.active ||
      window.FirstLight?.active ||
      g.starChartOpen || g.challengeOpen
    ) {
      _hideProximityCue();
      return { active: false, id: null, match: null, spatialScore: 0, epochDeltaDays: Infinity };
    }

    const nowUtcMs = _getCurrentSimUtcMs();
    const shipR = Math.hypot(g.pos.x, g.pos.y, g.pos.z);
    const shipAU = _sceneToAU(shipR);
    const shipLatDeg = shipR > 1 ? Math.asin(_clamp(g.pos.y / shipR, -1, 1)) / DEG : 0;

    let bestWp = null;
    let bestScore = 0;
    let bestEpochDays = Infinity;

    for (let i = 0; i < POINTS.length; i++) {
      const wp = POINTS[i];
      const deltaDays = Math.abs(nowUtcMs - wp.utcMs) / MS_PER_DAY;
      if (deltaDays > 365.25) continue; // Requires matching epoch (within ±1 year)

      let score = 0;
      if (wp.anchorBody) {
        const bodyR = _getBodyPosAndRadius(w, wp.anchorBody, _bodyPos, 6);
        const dist = Math.hypot(g.pos.x - _bodyPos.x, g.pos.y - _bodyPos.y, g.pos.z - _bodyPos.z);
        const maxDist = wp.anchorBody === 'saturn' ? Math.max(620, bodyR * 14)
          : wp.anchorBody === 'pluto' ? Math.max(120, bodyR * 24)
          : wp.anchorBody === 'earth' ? Math.max(68, bodyR * 5.5)
          : Math.max(76, bodyR * 13);
        if (dist <= maxDist) {
          score = _clamp(1 - dist / maxDist, 0, 1);
        }
      } else if (wp.targetAU) {
        const tolAU = wp.targetAU * 0.30;
        const dAU = Math.abs(shipAU - wp.targetAU);
        const dLat = Math.abs(shipLatDeg - (wp.targetLatDeg || 0));
        if (dAU <= tolAU && dLat <= 24) {
          score = _clamp((1 - dAU / tolAU) * (1 - dLat / 24), 0, 1);
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestWp = wp;
        bestEpochDays = deltaDays;
      }
    }

    if (bestWp && bestScore >= 0.15) {
      _ensureProxDom();
      _proxState = {
        active: true,
        id: bestWp.id,
        match: _cloneMeta(bestWp),
        spatialScore: bestScore,
        epochDeltaDays: bestEpochDays
      };
      if (_dom.proxLabel) _dom.proxLabel.textContent = `⌖ ${bestWp.mission} · ${bestWp.title} (${bestWp.year})`;
      if (_dom.proxWrap) {
        _dom.proxWrap.classList.remove('hidden');
        _dom.proxWrap.style.opacity = _clamp(bestScore * 1.35, 0.25, 1).toFixed(2);
      }
    } else {
      _hideProximityCue();
    }
    return _proxState;
  }

  // --------------------------------------------------------------------------
  // 14. Keyboard Support (Escape + Left/Right Switching + Flight Key Isolation)
  // --------------------------------------------------------------------------
  function _bindKeysOnce() {
    if (_keysBound || typeof window === 'undefined') return;
    _keysBound = true;
    window.addEventListener('keydown', e => {
      if (!_viewing && !_pickerOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (_pickerOpen) _closePickerOnly();
        else close();
        return;
      }
      if (!_viewing) return;
      const isRange = e.target instanceof HTMLInputElement && e.target.type === 'range';
      if (!isRange && (k === 'ArrowLeft' || k === 'ArrowRight')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        _stepPoint(k === 'ArrowRight' ? 1 : -1);
        return;
      }
      // Keep flight keys from thrusting ship away while inspecting a Witness Point
      if (!isRange && ['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', ' ', 'ArrowUp', 'ArrowDown'].includes(k)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  // --------------------------------------------------------------------------
  // 15. Public API Implementation
  // --------------------------------------------------------------------------
  function _cloneMeta(wp) {
    return {
      id: wp.id,
      mission: wp.mission,
      title: wp.title,
      shortPill: wp.shortPill,
      year: wp.year,
      utc: wp.utc,
      utcMs: wp.utcMs,
      dateDisplay: wp.dateDisplay,
      distanceLabel: wp.distanceLabel,
      opticsLabel: wp.opticsLabel,
      realFovDeg: wp.realFovDeg,
      viewFovDeg: wp.viewFovDeg,
      photo: wp.photo,
      caption: wp.caption,
      credit: wp.credit
    };
  }

  function list() {
    return POINTS.map(_cloneMeta);
  }

  function _closePickerOnly() {
    if (!_pickerOpen) return;
    _pickerOpen = false;
    if (_dom.picker) {
      const imgs = _dom.picker.querySelectorAll('img');
      for (let i = 0; i < imgs.length; i++) _releaseImg(imgs[i]);
      _dom.picker.classList.add('hidden');
    }
    if (!_viewing) window.ModalStack?.remove?.('v14-witness-points');
    window.HUDFocus?.update?.();
  }

  function openPicker() {
    _ensurePickerDom();
    _bindKeysOnce();
    _installRenderHook();
    _hideProximityCue();
    try { if (window.HUDFocus?.modesOpen) window.HUDFocus.closeModesMenu?.(); } catch {}

    // Build 7 museum cards freshly with offline-safe lazy images
    if (_dom.pickerGrid) {
      _dom.pickerGrid.innerHTML = '';
      for (let i = 0; i < POINTS.length; i++) {
        const wp = POINTS[i];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'v14-pk-item';
        card.setAttribute('data-wp-pick', wp.id);
        const fovBadge = wp.realFovDeg < 1
          ? (wp.realFovDeg < 0.1 ? '2.6′ WFPC2' : `${wp.realFovDeg.toFixed(2)}° NAC`)
          : `${wp.realFovDeg.toFixed(1)}° FOV`;
        card.innerHTML = `
          <div class="v14-pk-thumb">
            <img alt="" decoding="async">
            <span class="v14-pk-year">${wp.year}</span>
            <span class="v14-pk-fov">${_esc(fovBadge)}</span>
          </div>
          <div class="v14-pk-body">
            <div class="v14-pk-name">${_esc(wp.mission)} — <em>${_esc(wp.title)}</em></div>
            <div class="v14-pk-dist">${_esc(wp.distanceLabel)}</div>
            <div class="v14-pk-cap">${_esc(wp.caption)}</div>
          </div>
        `;
        const img = card.querySelector('img');
        _bindPhoto(img, wp);
        card.addEventListener('click', e => {
          e.stopPropagation();
          jumpTo(wp.id);
        });
        _dom.pickerGrid.appendChild(card);
      }
    }

    _pickerOpen = true;
    if (_dom.picker) _dom.picker.classList.remove('hidden');
    window.ModalStack?.push?.('v14-witness-points', () => {
      if (_pickerOpen) _closePickerOnly();
      else close();
    });
    _getAudio()?.tick?.();
    window.HUDFocus?.update?.();
    return true;
  }

  function jumpTo(id, opts = {}) {
    const wp = id ? POINT_BY_ID[String(id)] : POINTS[0];
    if (!wp) return false;

    const wasViewing = _viewing;
    if (_pickerOpen) _closePickerOnly();
    _hideProximityCue();
    _ensureStageDom();
    _bindKeysOnce();
    _installRenderHook();

    if (!wasViewing) {
      _enteredViaProximity = !!opts.viaProximity;
      _keepDateOnExit = false;
      const gPre = _getG();
      if (gPre && gPre.state !== 'run' && typeof startVoyage === 'function') {
        try { startVoyage(gPre.diff || 'medium'); } catch {}
      }
      _captureSavedState();
      _prepareSpaceRoam();
    }

    // Apply exact historic UTC to ODYSSEY_CLOCK & LivingCosmos / SolarWorld
    _applyEpochUtc(wp.utcMs);

    _current = wp;
    _viewing = true;
    _elapsed = 0;
    _shutterFired = false;
    _dissolve = 0;
    _userDissolve = false;
    _alignment = 0;
    _panYaw = 0;
    _panPitch = 0;
    _realigning = false;

    // Reveal stage & sync UI BEFORE laying out aperture so real top/deck bounding rects are measured on frame 0!
    if (_dom.stage) _dom.stage.classList.remove('hidden');
    if (typeof document !== 'undefined') document.body?.classList.add('v14-witness-on');
    _syncPointUi(wp);

    // Compute exact 3D vantage (position, look target, and exact camera roll up)
    _computeVantage(wp, _goalPos, _goalLook, _goalUp);

    const cam = _getCam();
    _targetFov = _computeTargetCamFovDeg(wp);
    const maxStartFov = Math.max(_targetFov * 2.4, _targetFov + 5);
    const startFov = wasViewing
      ? _clamp(Math.min(_targetFov * 1.85, _targetFov + 10), _targetFov * 1.15, 76)
      : _clamp(Math.min(cam?.fov || _getBaseFov(), maxStartFov), _targetFov * 1.2, 78);
    _curFov = startFov;

    // Pull starting camera slightly back along sightline for a graceful optical approach
    // (skip pull-back when looking radially outward from LEO so Hubble never dips toward Earth)
    _dirA.copy(_goalPos).sub(_goalLook);
    const dLook = Math.hypot(_dirA.x, _dirA.y, _dirA.z) || 1;
    _dirA.multiplyScalar(1 / dLook);
    const pullBack = wp.id === 'hubble_deep_field'
      ? 0
      : Math.min(dLook * 0.06, wp.anchorBody === 'moon' ? 0.9 : 22);
    _curPos.copy(_goalPos).addScaledVector(_dirA, pullBack);
    _curLook.copy(_goalLook);
    _curUp.copy(_goalUp);

    const g = _getG();
    const sh = _getShip();
    if (g) {
      if (g.pos) g.pos.copy(_curPos);
      g.alt = _curPos.y;
      g.speed = 0;
      if (g.camPos) g.camPos.copy(_curPos);
      if (g.camLook) g.camLook.copy(_curLook);
      g.fovTarget = _curFov;
      g.camReady = true;
    }
    if (sh?.root) sh.root.visible = false;
    if (cam) {
      cam.position.copy(_curPos);
      cam.up.copy(_curUp);
      cam.lookAt(_curLook);
      cam.fov = _curFov;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
    }
    const w = _getWorld();
    if (w?.followSky) w.followSky(_curPos);
    try { if (typeof constellationSky !== 'undefined' && constellationSky?.follow) constellationSky.follow(_curPos); } catch {}

    _applyWitnessScenePolish(wp);
    _applyDissolveVisuals(0);
    window.ModalStack?.push?.('v14-witness-points', () => close());
    window.HUDFocus?.update?.();

    _lastFrameMs = performance.now();
    _getAudio()?.tick?.();
    if (!opts.silent) _narratePoint(wp);
    return true;
  }

  function setDissolve(t) {
    const clamped = _clamp(Number(t), 0, 1);
    if (!Number.isFinite(clamped)) return _dissolve;
    _dissolve = clamped;
    _userDissolve = true;
    _applyDissolveVisuals(_dissolve);
    return _dissolve;
  }

  function close(opts = {}) {
    const wasViewing = _viewing;
    const wasPicker = _pickerOpen;
    if (!wasViewing && !wasPicker) return false;

    if (wasPicker) _closePickerOnly();
    _viewing = false;
    const prevPoint = _current;
    _current = null;
    _dissolve = 0;
    _userDissolve = false;
    _panYaw = 0;
    _panPitch = 0;
    _realigning = false;
    _curUp.copy(_worldUp);
    _goalUp.copy(_worldUp);
    _anchorMetrics.errPx = 0;
    _anchorMetrics.projU = 0.5;
    _anchorMetrics.projV = 0.5;
    _anchorMetrics.valid = true;
    _drag.active = false;
    _drag.pointerId = null;

    // Memory hygiene: immediately release loaded <img> bitmap and restore scene orbit tracks / Earth scale
    _restoreWitnessScenePolish();
    _releaseImg(_dom.photoImg);
    if (_dom.photoImg) _dom.photoImg.style.opacity = '0';
    if (_dom.vignette) _dom.vignette.style.opacity = '0';
    if (_dom.stage) _dom.stage.classList.add('hidden');
    if (typeof document !== 'undefined') document.body?.classList.remove('v14-witness-on');
    window.ModalStack?.remove?.('v14-witness-points');

    if (_spokeRecently && !opts.keepSpeech) {
      _spokeRecently = false;
      try { _getSpeech()?.stop?.(); } catch {}
    }

    if (wasViewing) {
      const keepDate = opts.keepDate !== undefined ? !!opts.keepDate : _keepDateOnExit;
      const g = _getG();
      const cam = _getCam();
      const sh = _getShip();
      const restoreFov = _getBaseFov();

      // Reset camera FOV cleanly to 50 deg (or baseFov) & upright orientation
      if (cam) {
        cam.fov = restoreFov;
        cam.up.set(0, 1, 0);
        cam.updateProjectionMatrix();
      }
      if (g) g.fovTarget = restoreFov;

      // Always disarm any stray orbit before restoring live clock so syncPostWorld / LivingCosmos never flings the ship
      try {
        if (typeof stopOrbit === 'function') stopOrbit(true);
        else if (typeof orbitPilot !== 'undefined') orbitPilot.stop?.();
      } catch {}

      if (!keepDate) {
        _restoreLiveClock();
        const wLive = _getWorld();
        if (wLive?.bodies) {
          for (const rec of wLive.bodies.values()) {
            if (rec?.group) rec.group.updateMatrixWorld(true);
          }
        }
        try {
          if (typeof signatures !== 'undefined' && signatures?.update) {
            signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
          }
        } catch {}

        // Restore ship back to pre-jump live position (and seamlessly re-engage saved orbit if player was orbiting!)
        if (g && !_enteredViaProximity && _saved.hasShipPos && g.pos) {
          const op = typeof orbitPilot !== 'undefined' ? orbitPilot : null;
          const sigs = typeof signatures !== 'undefined' ? signatures : null;
          let restoredOrbit = false;
          if (_saved.orbitActive && _saved.orbitTarget && op && wLive) {
            let hasLiveCenter = false;
            if (_saved.orbitTarget.kind === 'sig' && sigs?.get) {
              const it = sigs.get(_saved.orbitTarget.id);
              if (it?.worldPos) { _bodyPos.copy(it.worldPos); hasLiveCenter = true; }
            } else if (wLive.bodies?.get(_saved.orbitTarget.id)) {
              _getBodyPosAndRadius(wLive, _saved.orbitTarget.id, _bodyPos, 12);
              hasLiveCenter = true;
            }
            if (hasLiveCenter && _saved.orbitHasRel) {
              g.pos.copy(_bodyPos).add(_savedOrbitRel);
            } else {
              g.pos.copy(_savedShipPos);
            }
            const engaged = op.engage(_saved.orbitTarget, g.pos, wLive, sigs);
            if (engaged) {
              op.dir = _saved.orbitDir;
              restoredOrbit = true;
              try {
                if (typeof selectTarget === 'function') selectTarget(_saved.orbitTarget.kind, _saved.orbitTarget.id, true);
              } catch {}
            }
          }
          if (!restoredOrbit) {
            g.pos.copy(_savedShipPos);
            if (_saved.selectedTarget) {
              try {
                if (typeof selectTarget === 'function') selectTarget(_saved.selectedTarget.kind, _saved.selectedTarget.id, true);
              } catch {}
            }
          }
          g.alt = g.pos.y;
          g.heading = _saved.heading;
          g.camAz = _saved.camAz;
          g.camEl = _saved.camEl;
          g.camDist = _saved.camDist;
          g.camReady = false;
        } else if (g) {
          g.camReady = false;
        }
      } else if (g && prevPoint) {
        // Keep historic date: place ship safely clear of anchor body facing the historic vista
        const w = _getWorld();
        if (prevPoint.id === 'pale_blue_dot') {
          // Place ship along Voyager 1's exact 1990 bearing at the engine's true 40.5 AU scene radius
          // (instead of the compressed-scale optical telephoto vantage ~33,246u which falls in Oort/Interstellar space)
          const r40 = _auToScene(40.5, 4560);
          _eclSphericalToScene(r40, prevPoint.targetLonDeg, prevPoint.targetLatDeg, _curPos);
          _getBodyPosAndRadius(w, 'earth', _curLook, 12.07);
          try { if (typeof selectTarget === 'function') selectTarget('world', 'earth', true); } catch {}
        } else if (prevPoint.anchorBody && w) {
          const bR = _getBodyPosAndRadius(w, prevPoint.anchorBody, _bodyPos, 6);
          _dirA.copy(_curPos).sub(_bodyPos);
          const d = Math.hypot(_dirA.x, _dirA.y, _dirA.z) || 1;
          const minSafe = bR * 1.65;
          if (d < minSafe) _curPos.copy(_bodyPos).addScaledVector(_dirA, minSafe / d);
          try { if (typeof selectTarget === 'function') selectTarget('world', prevPoint.anchorBody, true); } catch {}
        }
        if (g.pos) g.pos.copy(_curPos);
        g.alt = _curPos.y;
        g.heading = Math.atan2(_curLook.x - _curPos.x, _curLook.z - _curPos.z);
        g.camDist = 5.4;
        g.camAz = Math.atan2(_curPos.x - _curLook.x, _curPos.z - _curLook.z);
        g.camEl = prevPoint.id === 'pale_blue_dot' ? 0.56 : 0.20;
        g.camReady = false;
      }

      if (sh?.root && g?.pos) {
        sh.root.position.copy(g.pos);
        sh.root.rotation.set(0, g.heading || 0, 0);
        sh.root.visible = !_isCockpitView();
      }

      // Sync body _prevWorldPos and reset flight speedometer tracker so the cut from Witness Points
      // back to the ship NEVER flashes a phantom relativistic speed (e.g. 10.3 c -> 0.20 c) on a stationary ship!
      const wSync = _getWorld();
      if (wSync?.bodies) {
        wSync.bodies.forEach(rec => {
          if (rec?._prevWorldPos && rec.worldPos) rec._prevWorldPos.copy(rec.worldPos);
        });
      }
      if (g) {
        g.speed = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight?.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
          V5Flight._wThrottle = 0;
        }
      }
      try {
        const eh = (typeof eveHud !== 'undefined' && eveHud) || window.__cosmicGame?.eveHud || null;
        if (eh && g?.pos) {
          if (eh._prevShipPos) eh._prevShipPos.copy(g.pos);
          if (eh._adjPrevPos) eh._adjPrevPos.copy(g.pos);
          eh._hasPrevShipPos = true;
          eh._emaSpeedKms = 0;
          eh._lastTrueSpeedKms = 0;
          eh._captureEaseT = 0;
          eh._lastSpeedFrameT = performance.now();
          const lensBox = document.getElementById('hud-scale-lens-box');
          if (lensBox) lensBox.classList.add('hidden');
          if (typeof eh.updateShipHud === 'function') eh.updateShipHud();
        }
      } catch {}

      _saved.valid = false;
      _saved.orbitActive = false;
      _saved.orbitTarget = null;
      _saved.orbitHasRel = false;
      _saved.selectedTarget = null;
      _enteredViaProximity = false;
      _keepDateOnExit = false;
    }

    window.HUDFocus?.update?.();
    if (!opts.silent) _getAudio()?.tick?.();
    return true;
  }

  function getState() {
    return {
      active: _viewing,
      viewing: _viewing,
      pickerOpen: _pickerOpen,
      currentId: _current ? _current.id : null,
      current: _current ? _cloneMeta(_current) : null,
      dissolve: _dissolve,
      alignment: _alignment,
      fov: _curFov,
      targetFov: _targetFov,
      photoFovDeg: _current ? _current.viewFovDeg : null,
      anchorErrPx: _anchorMetrics.errPx,
      anchorProjU: _anchorMetrics.projU,
      anchorProjV: _anchorMetrics.projV,
      aperture: { width: _apLayout.w, height: _apLayout.h, vpW: _apLayout.vpW, vpH: _apLayout.vpH },
      keepDate: _keepDateOnExit,
      proximity: {
        active: _proxState.active,
        id: _proxState.id,
        spatialScore: _proxState.spatialScore,
        epochDeltaDays: _proxState.epochDeltaDays
      }
    };
  }

  // Install lightweight render hook once scene boots (enables natural proximity discovery!)
  function _scheduleHook() {
    if (_renderHooked) return;
    if (_getComposer()) { _installRenderHook(); return; }
    if (typeof window !== 'undefined') {
      let tries = 0;
      const timer = setInterval(() => {
        tries++;
        if (_getComposer()) { _installRenderHook(); clearInterval(timer); }
        else if (tries > 60) clearInterval(timer);
      }, 250);
    }
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _scheduleHook, { once: true });
    else setTimeout(_scheduleHook, 0);
  }

  const api = {
    get active() { return _viewing; },
    get pickerOpen() { return _pickerOpen; },
    get currentId() { return _current ? _current.id : null; },
    list,
    openPicker,
    jumpTo,
    close,
    setDissolve,
    getState,
    checkProximity
  };

  if (typeof window !== 'undefined') window.WitnessPoints = api;
  return api;
})();
