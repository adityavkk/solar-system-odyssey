// ============================================================================
// 32-v10-engine-config.js — Solar System Odyssey v10.0
// Live Runtime Game Engine Configurator ("ENGINE TUNER" · window.EngineConfig)
//   - Zero-allocation flat value bag `window.EngineConfig.v` (50 live params)
//   - 6 categories × 2 custom interactive SVG rotary knobs (12 hero knobs)
//   - 5 curated 1-tap presets (Balanced / Turbo / Zen / Low-G / Hardcore Sim)
//   - Non-blocking right-docked translucent glass drawer (Drag-Peek 50% alpha)
//   - Precision sliders, toggles, segmented pills, search, Diff filter & JSON
//   - Self-contained push bindings (zero rAF loops, zero setInterval polling)
// ============================================================================

const EngineConfig = (() => {
  const MODAL_ID = 'v10-engine-config';
  const STYLE_ID = 'v10-engine-config-style';
  const PANEL_ID = 'v10-engine-config';

  const CATEGORIES = [
    { id: 'flight',  label: 'Flight',  icon: '▸' },
    { id: 'surface', label: 'Surface', icon: '◈' },
    { id: 'camera',  label: 'Camera',  icon: '◎' },
    { id: 'visuals', label: 'Visuals', icon: '✦' },
    { id: 'cosmos',  label: 'Cosmos',  icon: '🪐' },
    { id: 'hud',     label: 'HUD',     icon: '♪' },
    { id: 'sandbox', label: 'Sandbox', icon: '🎁' }
  ];

  const SANDBOX_SEARCH_KEYWORDS = [
    'sandbox', 'educator', 'currency', 'crystals', 'crystal', 'stars', 'star',
    'xp', 'explorer', 'level', 'reveal', 'fog', 'quest', 'log', 'landmark',
    'unlock', 'grant', 'cheat', 'money', 'coins', 'teacher', 'gatekeeping'
  ];

  const TIME_STEPS = [0, 0.25, 1, 5, 20, 100, 250, 1000, 2000];

  const SCHEMA_LIST = [
    // --- Flight (10) ---
    { key: 'cruiseSpeed',    cat: 'flight',  control: 'knob',      default: 1.00, min: 0.25, max: 3.00, step: 0.05, unit: '×', label: 'Cruise Speed',    desc: 'Sublight thruster cruise velocity multiplier' },
    { key: 'boostPower',     cat: 'flight',  control: 'knob',      default: 1.00, min: 0.50, max: 2.50, step: 0.05, unit: '×', label: 'Boost Power',     desc: 'Ion afterburner thrust multiplier' },
    { key: 'thrustResponse', cat: 'flight',  control: 'slider',    default: 1.00, min: 0.35, max: 2.50, step: 0.05, unit: '×', label: 'Thrust Response', desc: 'Acceleration & throttle snappiness' },
    { key: 'capRegen',       cat: 'flight',  control: 'slider',    default: 1.00, min: 0.25, max: 3.00, step: 0.05, unit: '×', label: 'Capacitor Regen', desc: 'Capacitor recharge speed' },
    { key: 'capDrain',       cat: 'flight',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Capacitor Drain', desc: 'Afterburner drain (0.00 = infinite)', fmtZero: 'INF' },
    { key: 'turnAgility',    cat: 'flight',  control: 'slider',    default: 1.00, min: 0.40, max: 2.20, step: 0.05, unit: '×', label: 'Turn Agility',    desc: 'Yaw & steering authority' },
    { key: 'flightAssist',   cat: 'flight',  control: 'toggle',    default: true, onLabel: 'ON', offLabel: 'DRIFT',           label: 'Flight Assist',   desc: 'Inertial damping vs. Newtonian drift' },
    { key: 'driftDamping',   cat: 'flight',  control: 'slider',    default: 0.08, min: 0.00, max: 1.00, step: 0.01, unit: '',  label: 'Drift Damping',   desc: 'Residual linear drag while drifting' },
    { key: 'warpSpeed',      cat: 'flight',  control: 'slider',    default: 1.00, min: 0.40, max: 3.00, step: 0.05, unit: '×', label: 'Warp Speed',      desc: 'Interplanetary warp transit velocity' },
    { key: 'engineVolume',   cat: 'flight',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Engine Volume',   desc: 'Starship thruster & core hum gain' },

    // --- Surface (6) ---
    { key: 'gravityScale',   cat: 'surface', control: 'knob',      default: 1.00, min: 0.20, max: 3.00, step: 0.05, unit: '×', label: 'Gravity Scale',   desc: 'Planetary surface gravity multiplier' },
    { key: 'jetpackPower',   cat: 'surface', control: 'knob',      default: 1.00, min: 0.40, max: 2.50, step: 0.05, unit: '×', label: 'Jetpack Power',   desc: 'EVA thruster lift authority' },
    { key: 'walkSpeed',      cat: 'surface', control: 'slider',    default: 1.00, min: 0.40, max: 2.50, step: 0.05, unit: '×', label: 'Walk Speed',      desc: 'Astronaut surface stride speed' },
    { key: 'roverSpeed',     cat: 'surface', control: 'slider',    default: 1.00, min: 0.40, max: 2.50, step: 0.05, unit: '×', label: 'Rover Speed',     desc: 'Planetary rover drive speed' },
    { key: 'jumpPower',      cat: 'surface', control: 'slider',    default: 1.00, min: 0.40, max: 2.50, step: 0.05, unit: '×', label: 'Jump Power',      desc: 'Surface jump launch impulse' },
    { key: 'visorLockSpeed', cat: 'surface', control: 'slider',    default: 1.00, min: 0.40, max: 3.00, step: 0.05, unit: '×', label: 'Visor Lock Speed', desc: 'Field analysis visor scan speed' },

    // --- Camera (8) ---
    { key: 'baseFov',        cat: 'camera',  control: 'knob',      default: 50,   min: 36,   max: 78,   step: 1,    unit: '°', label: 'Base FOV',        desc: 'Spaceflight base field of view' },
    { key: 'chaseDistance',  cat: 'camera',  control: 'knob',      default: 1.00, min: 0.50, max: 2.20, step: 0.05, unit: '×', label: 'Chase Distance',  desc: 'Trailing camera distance behind ship' },
    { key: 'boostFovSurge',  cat: 'camera',  control: 'slider',    default: 1.00, min: 0.00, max: 2.20, step: 0.05, unit: '×', label: 'Boost FOV Surge', desc: 'Dynamic FOV widening under boost' },
    { key: 'horizonSway',    cat: 'camera',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Horizon Sway',    desc: 'Banking roll & chase lead-ahead' },
    { key: 'speedStreaks',   cat: 'camera',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Speed Streaks',   desc: 'Slipstream star-dust streak intensity' },
    { key: 'surfaceFov',     cat: 'camera',  control: 'slider',    default: 54,   min: 40,   max: 76,   step: 1,    unit: '°', label: 'Surface FOV',     desc: 'On-foot planetary camera field of view' },
    { key: 'surfaceZoom',    cat: 'camera',  control: 'slider',    default: 1.00, min: 0.60, max: 1.80, step: 0.05, unit: '×', label: 'Surface Zoom',    desc: 'Third-person surface camera distance' },
    { key: 'shakeScale',     cat: 'camera',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Shake Scale',     desc: 'Boost, touchdown & rumble shake scale' },

    // --- Visuals (9) ---
    { key: 'exposure',       cat: 'visuals', control: 'knob',      default: 1.00, min: 0.65, max: 1.85, step: 0.02, unit: '×', label: 'Exposure',        desc: 'ACES filmic tone-mapping exposure' },
    { key: 'bloomStrength',  cat: 'visuals', control: 'knob',      default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Bloom Strength',  desc: 'Optical bloom glow around bright stars' },
    { key: 'bloomThreshold', cat: 'visuals', control: 'slider',    default: 0.86, min: 0.40, max: 1.30, step: 0.02, unit: '',  label: 'Bloom Threshold', desc: 'Luminance cutoff for bright-pass bloom' },
    { key: 'shadowToe',      cat: 'visuals', control: 'slider',    default: 1.00, min: 0.00, max: 2.50, step: 0.05, unit: '×', label: 'Shadow Lift',     desc: 'Night-side crater & hull shadow toe' },
    { key: 'vignette',       cat: 'visuals', control: 'slider',    default: 1.00, min: 0.00, max: 2.50, step: 0.05, unit: '×', label: 'Vignette',        desc: 'Cinematic lens corner falloff' },
    { key: 'lightBrightness',cat: 'visuals', control: 'slider',    default: 1.00, min: 0.40, max: 1.80, step: 0.05, unit: '×', label: 'Light Brightness',desc: 'Direct sun & hemisphere fill intensity' },
    { key: 'nebulaRichness', cat: 'visuals', control: 'slider',    default: 1.00, min: 0.00, max: 2.20, step: 0.05, unit: '×', label: 'Nebula Richness', desc: 'Milky Way dust & deep-space nebula gain' },
    { key: 'dprCap',         cat: 'visuals', control: 'segmented', default: 'auto', options: ['auto', 0.75, 1, 1.25, 1.5, 2], optionLabels: ['Auto', '0.75', '1×', '1.25', '1.5', '2×'], label: 'Render DPR Cap', desc: 'Pixel ratio cap for sharpness vs. FPS' },
    { key: 'qualityTier',    cat: 'visuals', control: 'segmented', default: 'auto', options: ['auto', 'low', 'med', 'high'], optionLabels: ['Auto', 'Low', 'Med', 'High'], label: 'Quality Tier', desc: 'MSAA & post-FX quality tier' },

    // --- Cosmos (9) ---
    { key: 'timeSpeed',      cat: 'cosmos',  control: 'knob',      default: 1,    steps: TIME_STEPS,               unit: '×', label: 'Time Speed',      desc: 'Log-stepped Keplerian ephemeris rate' },
    { key: 'starBrightness', cat: 'cosmos',  control: 'knob',      default: 1.00, min: 0.20, max: 2.20, step: 0.05, unit: '×', label: 'Star Brightness', desc: 'Multi-spectral starfield luminosity' },
    { key: 'orbitOpacity',   cat: 'cosmos',  control: 'slider',    default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Orbit Opacity',   desc: 'Keplerian orbital hairline brightness' },
    { key: 'starTwinkle',    cat: 'cosmos',  control: 'slider',    default: 1.00, min: 0.00, max: 2.50, step: 0.05, unit: '×', label: 'Star Twinkle',    desc: 'Stellar scintillation modulation' },
    { key: 'planetScale',    cat: 'cosmos',  control: 'slider',    default: 1.00, min: 0.65, max: 1.50, step: 0.05, unit: '×', label: 'Planet Scale',    desc: 'Visual planet scale (safe near-clip)' },
    { key: 'beltDensity',    cat: 'cosmos',  control: 'slider',    default: 1.00, min: 0.00, max: 1.00, step: 0.05, unit: '%', pct: true, label: 'Belt Density', desc: 'Asteroid, Kuiper, Trojan & Oort density' },
    { key: 'showComet',      cat: 'cosmos',  control: 'toggle',    default: true, onLabel: 'SHOW', offLabel: 'HIDE',          label: "Halley's Comet",  desc: 'Show Halley nucleus, coma & tails' },
    { key: 'showRingsIce',   cat: 'cosmos',  control: 'toggle',    default: true, onLabel: 'SHOW', offLabel: 'HIDE',          label: 'Saturn Ring Ice', desc: '3D tumbling ice boulders in Saturn rings' },
    { key: 'arrivalDist',    cat: 'cosmos',  control: 'slider',    default: 1.00, min: 0.70, max: 1.80, step: 0.05, unit: '×', label: 'Arrival Distance',desc: 'Warp exit standoff distance multiplier' },

    // --- HUD & Audio (8) ---
    { key: 'musicVolume',    cat: 'hud',     control: 'knob',      default: 1.00, min: 0.00, max: 2.00, step: 0.05, unit: '×', label: 'Music Volume',    desc: 'Generative cosmic soundtrack volume' },
    { key: 'voiceSpeed',     cat: 'hud',     control: 'knob',      default: 1.00, min: 0.70, max: 1.60, step: 0.05, unit: '×', label: 'Voice Speed',     desc: 'Narrator playback & speech speed' },
    { key: 'hudDensity',     cat: 'hud',     control: 'segmented', default: 'clean', options: ['clean', 'standard', 'minimal', 'cockpit'], optionLabels: ['Clean', 'Std', 'Min', 'Cockpit'], label: 'HUD Density', desc: 'Telemetry chrome density profile' },
    { key: 'autoFadeIdle',   cat: 'hud',     control: 'toggle',    default: true, onLabel: 'AUTO', offLabel: 'STAY',          label: 'Idle HUD Fade',   desc: 'Gently fade peripheral HUD while cruising' },
    { key: 'bannerFreq',     cat: 'hud',     control: 'segmented', default: 'all', options: ['all', 'essential', 'off'], optionLabels: ['All', 'Essential', 'Off'], label: 'Banner Alerts', desc: 'Top-center alert banner frequency' },
    { key: 'labelScale',     cat: 'hud',     control: 'slider',    default: 1.00, min: 0.75, max: 1.50, step: 0.05, unit: '×', label: 'Label Scale',     desc: '3D bracket & label text size scale' },
    { key: 'voiceVolume',    cat: 'hud',     control: 'slider',    default: 1.00, min: 0.00, max: 1.80, step: 0.05, unit: '×', label: 'Voice Volume',    desc: 'Narrator audio bus gain' },
    { key: 'reducedMotion',  cat: 'hud',     control: 'toggle',    default: false, onLabel: 'CALM', offLabel: 'FULL',         label: 'Reduced Motion',  desc: 'Calm camera shake, flashes & warp blur' }
  ];

  const SCHEMA = {};
  const v = {};
  for (let i = 0; i < SCHEMA_LIST.length; i++) {
    const def = SCHEMA_LIST[i];
    SCHEMA[def.key] = def;
    v[def.key] = def.default;
  }

  const PRESETS = {
    balanced: {
      id: 'balanced', name: 'Balanced Default', short: 'Balanced', icon: '◎',
      desc: 'Factory-calibrated Solar System Odyssey baseline',
      values: {}
    },
    turbo: {
      id: 'turbo', name: 'Turbo Ace', short: 'Turbo', icon: '⚡',
      desc: 'High-speed fighter handling, wide FOV & rapid warp',
      values: {
        cruiseSpeed: 1.85, boostPower: 1.65, thrustResponse: 1.75, turnAgility: 1.45,
        capRegen: 2.0, capDrain: 0.4, warpSpeed: 2.0, baseFov: 60,
        boostFovSurge: 1.5, speedStreaks: 1.55, horizonSway: 1.4
      }
    },
    zen: {
      id: 'zen', name: 'Zen Cinematic', short: 'Zen', icon: '✦',
      desc: 'Filmic exposure, luminous nebulae, minimal HUD & serene cruise',
      values: {
        cruiseSpeed: 0.75, thrustResponse: 0.7, baseFov: 44, chaseDistance: 1.35,
        exposure: 1.12, bloomStrength: 1.35, nebulaRichness: 1.5, starBrightness: 1.35,
        vignette: 1.35, hudDensity: 'minimal', autoFadeIdle: true, bannerFreq: 'essential',
        musicVolume: 1.35, engineVolume: 0.55
      }
    },
    lowg: {
      id: 'lowg', name: 'Low-G Sandbox', short: 'Low-G', icon: '🌙',
      desc: 'Floaty lunar gravity, super jetpack & infinite boost capacitor',
      values: {
        gravityScale: 0.28, jumpPower: 1.85, jetpackPower: 1.8, walkSpeed: 1.45,
        roverSpeed: 1.65, visorLockSpeed: 2.2, capDrain: 0, cruiseSpeed: 1.35
      }
    },
    sim: {
      id: 'sim', name: 'Hardcore Sim', short: 'Sim', icon: '◈',
      desc: 'Newtonian drift, dark space contrast & cockpit instrumentation',
      values: {
        flightAssist: false, driftDamping: 0.01, cruiseSpeed: 0.85, turnAgility: 0.8,
        capRegen: 0.65, capDrain: 1.35, shadowToe: 0.15, starBrightness: 0.85,
        nebulaRichness: 0.55, speedStreaks: 0.25, hudDensity: 'cockpit', orbitOpacity: 0.45
      }
    }
  };
  const PRESET_ORDER = ['balanced', 'turbo', 'zen', 'lowg', 'sim'];

  // --- Internal state ------------------------------------------------------
  const _listeners = new Map(); // key | '*' -> Set<fn>
  const _widgets = new Map();   // key -> DOM sync hook
  let _open = false;
  let _activeTab = 'flight';
  let _searchQuery = '';
  let _diffOnly = false;
  let _jsonOpen = false;
  let _stylesInjected = false;
  let _panelEl = null;
  let _bodyEl = null;
  let _tuneBtnEl = null;
  let _tuneBadgeEl = null;
  let _jsonAreaEl = null;
  let _jsonStatusEl = null;
  let _runtimeBound = false;
  let _keysBound = false;
  let _saveTimer = 0;

  // --- Helpers -------------------------------------------------------------
  function _decimals(step) {
    if (!step || step >= 1) return 0;
    const s = String(step);
    const i = s.indexOf('.');
    return i < 0 ? 0 : (s.length - i - 1);
  }

  function _coerce(key, raw, snapStep = false) {
    const def = SCHEMA[key];
    if (!def) return raw;
    if (def.control === 'toggle') {
      if (typeof raw === 'string') return raw !== 'false' && raw !== '0' && raw !== '';
      return !!raw;
    }
    if (Array.isArray(def.steps)) {
      const n = Number(raw);
      if (!Number.isFinite(n)) return def.default;
      let best = def.steps[0], bestD = Math.abs(n - best);
      for (let i = 1; i < def.steps.length; i++) {
        const d = Math.abs(n - def.steps[i]);
        if (d < bestD) { best = def.steps[i]; bestD = d; }
      }
      return best;
    }
    if (def.control === 'segmented') {
      if (def.options.includes(raw)) return raw;
      if (key === 'qualityTier' && raw === 'medium') return 'med';
      if (typeof raw === 'string' && raw !== 'auto') {
        const num = Number(raw);
        if (def.options.includes(num)) return num;
      }
      return def.default;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return def.default;
    const clamped = Math.max(def.min, Math.min(def.max, n));
    if (Math.abs(clamped - def.default) < 1e-6) return def.default;
    if (Math.abs(clamped - def.min) < 1e-6) return def.min;
    if (Math.abs(clamped - def.max) < 1e-6) return def.max;
    const step = def.step || 0.01;
    const dec = _decimals(step);
    let val = clamped;
    if (snapStep) {
      val = Math.round(clamped / step) * step;
      val = Math.max(def.min, Math.min(def.max, val));
      val = Number(val.toFixed(dec));
    } else {
      val = Number(val.toFixed(Math.max(dec, 3)));
    }
    return Object.is(val, -0) ? 0 : val;
  }

  function _isModified(key) {
    const def = SCHEMA[key];
    if (!def) return false;
    return v[key] !== def.default;
  }

  function _formatVal(key, val) {
    const def = SCHEMA[key];
    if (!def) return String(val);
    if (def.control === 'toggle') return val ? (def.onLabel || 'ON') : (def.offLabel || 'OFF');
    if (def.control === 'segmented') {
      const idx = def.options.indexOf(val);
      return (idx >= 0 && def.optionLabels && def.optionLabels[idx]) ? def.optionLabels[idx] : String(val);
    }
    if (Array.isArray(def.steps)) {
      if (val === 0) return 'PAUSE';
      return (val < 1 ? val.toFixed(2) : String(val)) + (def.unit || '');
    }
    if (def.fmtZero && val === 0) return def.fmtZero;
    if (def.pct) return `${Math.round(val * 100)}%`;
    const dec = _decimals(def.step);
    return `${Number(val).toFixed(dec)}${def.unit || ''}`;
  }

  function _toNorm(key, val) {
    const def = SCHEMA[key];
    if (!def) return 0;
    if (Array.isArray(def.steps)) {
      const idx = def.steps.indexOf(val);
      return (idx < 0 ? 0 : idx) / Math.max(1, def.steps.length - 1);
    }
    return Math.max(0, Math.min(1, (Number(val) - def.min) / Math.max(1e-6, def.max - def.min)));
  }

  function _fromNorm(key, norm) {
    const def = SCHEMA[key];
    const n = Math.max(0, Math.min(1, norm));
    if (Array.isArray(def.steps)) {
      const idx = Math.round(n * (def.steps.length - 1));
      return def.steps[Math.max(0, Math.min(def.steps.length - 1, idx))];
    }
    return _coerce(key, def.min + n * (def.max - def.min), true);
  }

  function _escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // --- Save persistence (delta-only to SAVE.engineConfig) ------------------
  function _loadFromSave() {
    if (typeof SAVE === 'undefined' || !SAVE) return;
    const saved = SAVE.engineConfig;
    if (saved && typeof saved === 'object') {
      for (const k of Object.keys(saved)) {
        if (SCHEMA[k]) v[k] = _coerce(k, saved[k]);
      }
    }
    if (!saved || saved.reducedMotion === undefined) {
      if (SAVE.reducedMotion === true) v.reducedMotion = true;
    }
    if (!saved || saved.qualityTier === undefined) {
      if (SAVE.quality && SAVE.quality !== 'auto') {
        v.qualityTier = _coerce('qualityTier', SAVE.quality);
      }
    }
  }

  function _schedulePersist() {
    if (typeof SAVE === 'undefined' || !SAVE) return;
    if (_saveTimer) return;
    _saveTimer = setTimeout(() => {
      _saveTimer = 0;
      const delta = {};
      for (let i = 0; i < SCHEMA_LIST.length; i++) {
        const k = SCHEMA_LIST[i].key;
        if (_isModified(k)) delta[k] = v[k];
      }
      SAVE.engineConfig = delta;
      if (typeof persistSave === 'function') persistSave();
    }, 180);
  }

  // --- Runtime reference resolution ---------------------------------------
  function _rt() {
    const r = (typeof window !== 'undefined' && window.__v10Runtime) || {};
    const g = (typeof window !== 'undefined' && window.__cosmicGame) || {};
    return {
      applyViewport: r.applyViewport || null,
      composer: r.composer || g.composer || (typeof composer !== 'undefined' ? composer : null),
      quality: r.quality || g.quality || (typeof quality !== 'undefined' ? quality : null),
      sunLight: r.sunLight || null,
      hemiLight: r.hemiLight || null,
      renderer: r.renderer || g.renderer || (typeof renderer !== 'undefined' ? renderer : null),
      world: r.world || g.world || (typeof world !== 'undefined' ? world : null),
      surface: r.surface || g.surface || (typeof surface !== 'undefined' ? surface : null),
      audio: r.audio || g.audio || (typeof audio !== 'undefined' ? audio : null),
      speech: r.speech || g.speech || (typeof speech !== 'undefined' ? speech : null),
      solarExtras: r.solarExtras || g.solarExtras || (typeof solarExtras !== 'undefined' ? solarExtras : null),
      camera: r.camera || g.camera || (typeof camera !== 'undefined' ? camera : null),
      eveHud: g.eveHud || (typeof eveHud !== 'undefined' ? eveHud : null),
      V5Flight: g.V5Flight || (typeof V5Flight !== 'undefined' ? V5Flight : null),
      ComfortUI: g.ComfortUI || (typeof window !== 'undefined' ? window.ComfortUI : null) || (typeof ComfortUI !== 'undefined' ? ComfortUI : null),
      G: g.G || (typeof G !== 'undefined' ? G : null)
    };
  }

  // --- Push bindings (zero polling, direct O(1) push) ---------------------
  function _pushAudioGains(rt) {
    const a = rt.audio;
    if (a && a.ctx) {
      const now = a.ctx.currentTime;
      const baseMusic = typeof MUSIC_VOL === 'number' ? MUSIC_VOL : 0.34;
      const duckM = a._duck ? 0.38 : 1.0;
      const duckE = a._duck ? 0.36 : 1.0;
      if (a.musicBus) a.musicBus.gain.setTargetAtTime(baseMusic * duckM * v.musicVolume, now, 0.04);
      if (a.voiceBus) a.voiceBus.gain.setTargetAtTime(v.voiceVolume, now, 0.04);
      if (a.engineBus) a.engineBus.gain.setTargetAtTime(duckE * v.engineVolume, now, 0.04);
    }
    const sp = rt.speech;
    if (sp) {
      const spd = Math.max(0.5, Math.min(2.0, v.voiceSpeed));
      const vol = Math.max(0, Math.min(1.0, v.voiceVolume));
      if (sp.el) {
        sp.el.defaultPlaybackRate = spd;
        if (!sp.el.paused) sp.el.playbackRate = spd;
        sp.el.volume = vol;
      }
      if (sp._src && sp._src.playbackRate) {
        try { sp._src.playbackRate.value = spd; } catch {}
      }
    }
  }

  function _pushKey(key, isBoot = false) {
    const rt = _rt();
    switch (key) {
      case 'exposure': {
        const u = rt.composer?.finalMat?.uniforms?.uExposure;
        if (u) u.value = 1.38 * v.exposure;
        break;
      }
      case 'bloomThreshold': {
        if (rt.composer) {
          rt.composer.bloomThreshold = v.bloomThreshold;
          if (rt.composer.brightMat?.uniforms?.uThreshold) {
            rt.composer.brightMat.uniforms.uThreshold.value = v.bloomThreshold;
          }
        }
        break;
      }
      case 'shadowToe': {
        const u = rt.composer?.finalMat?.uniforms?.uShadowToe;
        if (u) u.value = v.shadowToe;
        break;
      }
      case 'vignette': {
        const u = rt.composer?.finalMat?.uniforms?.uVignette;
        if (u) u.value = v.vignette;
        break;
      }
      case 'nebulaRichness': {
        const mat = rt.world?.nebulaDome?.userData?.nebulaMat || rt.world?.nebulaDome?.material;
        if (mat?.uniforms?.uNebulaGain) mat.uniforms.uNebulaGain.value = v.nebulaRichness;
        break;
      }
      case 'starBrightness': {
        const u = rt.world?.stars?.material?.uniforms?.uStarBright;
        if (u) u.value = v.starBrightness;
        break;
      }
      case 'starTwinkle': {
        const u = rt.world?.stars?.material?.uniforms?.uTwinkle;
        if (u) u.value = v.starTwinkle;
        break;
      }
      case 'orbitOpacity': {
        if (rt.world?.setOrbitVisibility) rt.world.setOrbitVisibility(!!rt.world._tacticalOrbits);
        break;
      }
      case 'beltDensity': {
        const w = rt.world;
        const d = v.beltDensity;
        if (Array.isArray(w?._beltInsts)) {
          for (let i = 0; i < w._beltInsts.length; i++) {
            const inst = w._beltInsts[i];
            const cnt = Math.round((inst.userData.maxCount || 0) * d);
            inst.count = cnt;
            inst.visible = cnt > 0;
          }
        }
        if (Array.isArray(w?._beltBands)) {
          for (let i = 0; i < w._beltBands.length; i++) {
            const band = w._beltBands[i];
            if (band.material?.uniforms?.uAlpha) band.material.uniforms.uAlpha.value = (band.userData.baseAlpha ?? 0.21) * d;
            band.visible = d > 0.01;
          }
        }
        if (w?.oortGlints?.geometry) {
          const maxO = w.oortGlints.userData?.maxCount || 2400;
          const cntO = Math.round(maxO * d);
          w.oortGlints.geometry.setDrawRange(0, cntO);
          w.oortGlints.visible = cntO > 0;
        }
        if (w?.oortShell) w.oortShell.visible = d > 0.01;
        break;
      }
      case 'showComet': {
        const on = v.showComet !== false;
        if (rt.world?.cometRec?.group) rt.world.cometRec.group.visible = on;
        if (rt.world?.setOrbitVisibility) rt.world.setOrbitVisibility(!!rt.world._tacticalOrbits);
        break;
      }
      case 'showRingsIce': {
        if (rt.solarExtras?.ringIce && !v.showRingsIce) {
          rt.solarExtras.ringIce.visible = false;
          rt.solarExtras.ringActive = false;
        }
        break;
      }
      case 'lightBrightness': {
        const lb = v.lightBrightness;
        if (rt.sunLight) rt.sunLight.intensity = (rt.sunLight.userData?.baseInt ?? 2.85) * lb;
        if (rt.hemiLight) rt.hemiLight.intensity = (rt.hemiLight.userData?.baseInt ?? 1.48) * lb;
        const surf = rt.surface;
        if (surf?.sunL) {
          if (surf.sunL.userData.baseInt === undefined) surf.sunL.userData.baseInt = surf.sunL.intensity;
          surf.sunL.intensity = surf.sunL.userData.baseInt * lb;
        }
        if (surf?.hemi) {
          if (surf.hemi.userData.baseInt === undefined) surf.hemi.userData.baseInt = surf.hemi.intensity;
          surf.hemi.intensity = surf.hemi.userData.baseInt * lb;
        }
        break;
      }
      case 'dprCap': {
        if (!isBoot || v.dprCap !== 'auto') rt.applyViewport?.();
        break;
      }
      case 'qualityTier': {
        const q = rt.quality;
        if (q) {
          const qt = v.qualityTier;
          const mapped = qt === 'med' ? 'medium' : (qt === 'low' || qt === 'high' ? qt : null);
          const targetId = mapped || ((typeof PLATFORM !== 'undefined' && (PLATFORM.touchPrimary || PLATFORM.iOS)) ? 'medium' : 'high');
          if (isBoot && q.forced === mapped && q.tier?.id === targetId) break;
          q.forced = mapped;
          q.downgrades = 0;
          const idx = typeof QUALITY_TIERS !== 'undefined' ? QUALITY_TIERS.findIndex(t => t.id === targetId) : 1;
          if (idx >= 0) q.set(idx);
          if (!isBoot && typeof SAVE !== 'undefined' && SAVE) SAVE.quality = mapped || 'auto';
        }
        break;
      }
      case 'timeSpeed': {
        if (rt.solarExtras && typeof rt.solarExtras.setTimeRate === 'function') {
          if (rt.solarExtras.timeRate !== v.timeSpeed) rt.solarExtras.setTimeRate(v.timeSpeed, true);
        }
        break;
      }
      case 'flightAssist': {
        if (rt.V5Flight) {
          rt.V5Flight.flightAssist = !!v.flightAssist;
          if (typeof document !== 'undefined') {
            document.getElementById('btn-fa')?.classList.toggle('on', !v.flightAssist);
          }
        }
        break;
      }
      case 'musicVolume':
      case 'voiceVolume':
      case 'engineVolume':
      case 'voiceSpeed': {
        _pushAudioGains(rt);
        break;
      }
      case 'reducedMotion': {
        if (isBoot && !_isModified('reducedMotion')) break;
        const cu = rt.ComfortUI;
        if (cu && typeof cu.toggleReducedMotion === 'function') {
          const curSaved = typeof SAVE !== 'undefined' && SAVE ? !!SAVE.reducedMotion : false;
          if (curSaved !== !!v.reducedMotion || !!cu.isReducedMotion?.() !== !!v.reducedMotion) {
            cu.toggleReducedMotion(!!v.reducedMotion);
          }
        } else {
          if (typeof document !== 'undefined' && document.body) {
            document.body.classList.toggle('reduced-motion', !!v.reducedMotion);
          }
          if (typeof PLATFORM !== 'undefined' && PLATFORM) PLATFORM.reducedMotion = !!v.reducedMotion;
        }
        break;
      }
      case 'hudDensity': {
        if (typeof document !== 'undefined' && document.body) {
          document.body.dataset.hudDensity = v.hudDensity;
        }
        break;
      }
      case 'labelScale': {
        if (typeof document !== 'undefined' && document.documentElement) {
          document.documentElement.style.setProperty('--v10-label-scale', String(v.labelScale));
        }
        break;
      }
      case 'autoFadeIdle': {
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.toggle('v10-hud-autofade', !!v.autoFadeIdle);
        }
        break;
      }
      default:
        break;
    }
  }

  const PUSH_KEYS = [
    'exposure', 'bloomThreshold', 'shadowToe', 'vignette',
    'nebulaRichness', 'starBrightness', 'starTwinkle', 'orbitOpacity',
    'beltDensity', 'showComet', 'showRingsIce', 'lightBrightness',
    'dprCap', 'qualityTier', 'timeSpeed', 'flightAssist',
    'musicVolume', 'voiceVolume', 'engineVolume', 'voiceSpeed',
    'reducedMotion', 'hudDensity', 'labelScale', 'autoFadeIdle'
  ];

  function _pushAllRuntime() {
    for (let i = 0; i < PUSH_KEYS.length; i++) _pushKey(PUSH_KEYS[i], true);
  }

  function _wrapRuntimeHooks(rt) {
    // 1. Preserve volume multipliers across lazy Web Audio graph creation & narration ducking
    if (rt.audio && !rt.audio._v10Wrapped) {
      rt.audio._v10Wrapped = true;
      const origBuild = rt.audio._buildGraph;
      if (typeof origBuild === 'function') {
        rt.audio._buildGraph = function (...args) {
          const ret = origBuild.apply(this, args);
          _pushAudioGains(_rt());
          return ret;
        };
      }
      const origDuck = rt.audio.duck;
      if (typeof origDuck === 'function') {
        rt.audio.duck = function (on) {
          this._duck = on ? 1 : 0;
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const baseM = typeof MUSIC_VOL === 'number' ? MUSIC_VOL : 0.34;
          if (this.musicBus) this.musicBus.gain.setTargetAtTime(baseM * (on ? 0.38 : 1.0) * v.musicVolume, now, on ? 0.12 : 0.6);
          if (this.engineBus) this.engineBus.gain.setTargetAtTime((on ? 0.36 : 1.0) * v.engineVolume, now, on ? 0.12 : 0.45);
        };
      }
    }
    // 2. Capture per-planet base lighting on surface.enter & refresh telemetry when drawer is open
    if (rt.surface && !rt.surface._v10Wrapped) {
      rt.surface._v10Wrapped = true;
      const origEnter = rt.surface.enter;
      if (typeof origEnter === 'function') {
        rt.surface.enter = function (...args) {
          const ret = origEnter.apply(this, args);
          if (this.sunL) {
            this.sunL.userData.baseInt = this.sunL.intensity;
            this.sunL.intensity = this.sunL.userData.baseInt * v.lightBrightness;
          }
          if (this.hemi) {
            this.hemi.userData.baseInt = this.hemi.intensity;
            this.hemi.intensity = this.hemi.userData.baseInt * v.lightBrightness;
          }
          if (_open) _updateTelemetry();
          return ret;
        };
      }
      const origExit = rt.surface.exit;
      if (typeof origExit === 'function') {
        rt.surface.exit = function (...args) {
          const ret = origExit.apply(this, args);
          if (_open) _updateTelemetry();
          return ret;
        };
      }
    }
    // 3. Enforce showRingsIce toggle inside solarExtras.update without editing 13c
    if (rt.solarExtras && !rt.solarExtras._v10Wrapped) {
      rt.solarExtras._v10Wrapped = true;
      const origUpd = rt.solarExtras.update;
      if (typeof origUpd === 'function') {
        rt.solarExtras.update = function (...args) {
          const ret = origUpd.apply(this, args);
          if (v.showRingsIce === false && this.ringIce && this.ringIce.visible) {
            this.ringIce.visible = false;
            this.ringActive = false;
          }
          return ret;
        };
      }
    }
    // 4. Keep EngineConfig.v.flightAssist synced when toggled via hotkey/button
    if (rt.V5Flight && !rt.V5Flight._v10Wrapped) {
      rt.V5Flight._v10Wrapped = true;
      const origToggleFA = rt.V5Flight.toggleFlightAssist;
      if (typeof origToggleFA === 'function') {
        rt.V5Flight.toggleFlightAssist = function (...args) {
          const ret = origToggleFA.apply(this, args);
          if (v.flightAssist !== !!this.flightAssist) {
            set('flightAssist', !!this.flightAssist, { fromRuntime: true });
          }
          return ret;
        };
      }
    }
  }

  // --- Event emitters ------------------------------------------------------
  function _emit(key, val, prev) {
    const specific = _listeners.get(key);
    if (specific) {
      for (const fn of specific) { try { fn(val, key, prev); } catch {} }
    }
    const all = _listeners.get('*');
    if (all) {
      for (const fn of all) { try { fn(val, key, prev); } catch {} }
    }
  }

  function onChange(kOrStar, fn) {
    if (typeof fn !== 'function') return () => {};
    const k = String(kOrStar || '*');
    let setRef = _listeners.get(k);
    if (!setRef) { setRef = new Set(); _listeners.set(k, setRef); }
    setRef.add(fn);
    return () => { setRef.delete(fn); };
  }

  // --- Core state API ------------------------------------------------------
  function get(k) { return v[k]; }

  function set(k, val, opts = {}) {
    if (!SCHEMA[k]) return undefined;
    const next = _coerce(k, val, !!opts.snap);
    const prev = v[k];
    if (next === prev && !opts.force) return next;
    v[k] = next;
    if (!opts.fromRuntime) _pushKey(k);
    if (!opts.silentPersist) _schedulePersist();
    _emit(k, next, prev);
    _syncSingleUI(k);
    if (!opts.batch) {
      _syncGlobalBadges();
      if (_open) _updateTelemetry();
    }
    return next;
  }

  function resetKey(k) {
    if (!SCHEMA[k]) return undefined;
    const res = set(k, SCHEMA[k].default);
    _rt().audio?.tick?.();
    return res;
  }

  function resetCategory(tabId) {
    if (tabId === 'sandbox') {
      const cur = _isEducatorRevealOn();
      if (cur) _setEducatorReveal(false);
      _syncGlobalBadges();
      if (_open) { _refreshSandboxUI(); _updateTelemetry(); }
      if (cur) _rt().audio?.tick?.();
      return;
    }
    let changed = false;
    for (let i = 0; i < SCHEMA_LIST.length; i++) {
      const def = SCHEMA_LIST[i];
      if (def.cat === tabId && v[def.key] !== def.default) {
        set(def.key, def.default, { batch: true });
        changed = true;
      }
    }
    _syncGlobalBadges();
    if (_open) {
      if (_diffOnly) _renderBody();
      _updateTelemetry();
    }
    if (changed) _rt().audio?.tick?.();
  }

  function resetAll() {
    let changed = false;
    for (let i = 0; i < SCHEMA_LIST.length; i++) {
      const def = SCHEMA_LIST[i];
      if (v[def.key] !== def.default) {
        set(def.key, def.default, { batch: true });
        changed = true;
      }
    }
    _syncGlobalBadges();
    if (_open) {
      if (_diffOnly) _renderBody();
      _updateTelemetry();
    }
    if (changed) _rt().audio?.tick?.();
  }

  function applyPreset(id) {
    const p = PRESETS[id];
    if (!p) return false;
    for (let i = 0; i < SCHEMA_LIST.length; i++) {
      const def = SCHEMA_LIST[i];
      const target = Object.prototype.hasOwnProperty.call(p.values, def.key) ? p.values[def.key] : def.default;
      if (v[def.key] !== _coerce(def.key, target)) {
        set(def.key, target, { batch: true });
      }
    }
    _syncGlobalBadges();
    if (_open) {
      if (_diffOnly) _renderBody();
      _updateTelemetry();
    }
    _rt().audio?.tick?.();
    return true;
  }

  function getModifiedKeys() {
    const out = [];
    for (let i = 0; i < SCHEMA_LIST.length; i++) {
      const k = SCHEMA_LIST[i].key;
      if (_isModified(k)) out.push(k);
    }
    return out;
  }

  function _detectActivePreset() {
    for (let i = 0; i < PRESET_ORDER.length; i++) {
      const p = PRESETS[PRESET_ORDER[i]];
      let match = true;
      for (let j = 0; j < SCHEMA_LIST.length; j++) {
        const def = SCHEMA_LIST[j];
        const expected = Object.prototype.hasOwnProperty.call(p.values, def.key) ? _coerce(def.key, p.values[def.key]) : def.default;
        if (v[def.key] !== expected) { match = false; break; }
      }
      if (match) return p.id;
    }
    return null;
  }

  function exportJSON() {
    const overrides = {};
    for (let i = 0; i < SCHEMA_LIST.length; i++) {
      const k = SCHEMA_LIST[i].key;
      if (_isModified(k)) overrides[k] = v[k];
    }
    return JSON.stringify({
      version: '10.0',
      preset: _detectActivePreset(),
      overrides
    }, null, 2);
  }

  function importJSON(str) {
    try {
      const parsed = typeof str === 'string' ? JSON.parse(str) : str;
      if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'Expected JSON object' };
      const hasEnvelope = parsed.overrides && typeof parsed.overrides === 'object';
      const src = hasEnvelope ? parsed.overrides : parsed;
      let applied = 0;
      if (hasEnvelope) {
        for (let i = 0; i < SCHEMA_LIST.length; i++) {
          const def = SCHEMA_LIST[i];
          const next = Object.prototype.hasOwnProperty.call(src, def.key) ? src[def.key] : def.default;
          if (v[def.key] !== _coerce(def.key, next)) {
            set(def.key, next, { batch: true });
            applied++;
          }
        }
      } else {
        for (const k of Object.keys(src)) {
          if (SCHEMA[k]) {
            set(k, src[k], { batch: true });
            applied++;
          }
        }
      }
      _syncGlobalBadges();
      if (_open) {
        if (_diffOnly) _renderBody();
        _updateTelemetry();
      }
      _rt().audio?.tick?.();
      return { ok: true, applied };
    } catch (err) {
      return { ok: false, error: err?.message || 'Invalid JSON' };
    }
  }

  // --- SVG Rotary Knob math (270° arc: -135° to +135°, 0° = 12 o'clock) ---
  const KNOB_MIN_DEG = -135;
  const KNOB_MAX_DEG = 135;
  const KNOB_SPAN = 270;

  function _polar(cx, cy, r, deg) {
    const rad = (deg - 90) * (Math.PI / 180);
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function _arcPath(cx, cy, r, degA, degB) {
    const diff = degB - degA;
    if (Math.abs(diff) < 0.45) return '';
    const start = _polar(cx, cy, r, degA);
    const end = _polar(cx, cy, r, degB);
    const largeArc = Math.abs(diff) > 180 ? 1 : 0;
    const sweep = diff >= 0 ? 1 : 0;
    return `M ${start[0].toFixed(2)} ${start[1].toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end[0].toFixed(2)} ${end[1].toFixed(2)}`;
  }

  const FULL_TRACK_PATH = _arcPath(32, 32, 25, KNOB_MIN_DEG, KNOB_MAX_DEG);

  // --- Scoped CSS ----------------------------------------------------------
  function _ensureStyles() {
    if (_stylesInjected || typeof document === 'undefined' || !document.head) return;
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
/* --- v10.0 Engine Configurator · HUD Density & Label Scale Hooks --- */
:root { --v10-label-scale: 1; }
#tactical-brackets .tb-lbl,
#tactical-brackets .tb-name,
#tactical-brackets .tb-dist {
  font-size: calc(10px * var(--v10-label-scale, 1));
}
body[data-hud-density="minimal"] #mission-tracker,
body[data-hud-density="minimal"] #v7-target-chip {
  opacity: 0.24;
  transition: opacity 0.22s ease;
}
body[data-hud-density="minimal"] #mission-tracker:hover,
body[data-hud-density="minimal"] #v7-target-chip:hover { opacity: 1; }
body[data-hud-density="cockpit"] #tactical-brackets { opacity: 0.78; }
body[data-hud="photo"] #v10-engine-config {
  opacity: 0 !important;
  pointer-events: none !important;
}

/* --- Top-bar compact Tune button (#btn-v10-tune) --- */
#btn-v10-tune {
  position: relative;
  font-size: 13px;
  color: #bfeaff;
  border-color: rgba(110, 231, 255, 0.34);
}
#btn-v10-tune.on {
  background: rgba(110, 231, 255, 0.22);
  border-color: #6ee7ff;
  color: #ffffff;
  box-shadow: 0 0 12px rgba(110, 231, 255, 0.35);
}
#btn-v10-tune .v10-tune-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 15px;
  height: 15px;
  padding: 0 3px;
  border-radius: 99px;
  background: #ffd166;
  color: #08101e;
  font: 800 9px/15px var(--font-mono, ui-monospace, monospace);
  text-align: center;
  box-shadow: 0 0 8px rgba(255, 209, 102, 0.7);
  pointer-events: none;
}
#btn-v10-tune .v10-tune-badge.hidden { display: none !important; }

/* --- Non-blocking translucent Right Drawer (#v10-engine-config) --- */
#v10-engine-config {
  position: fixed;
  top: calc(52px + var(--safe-t, 0px));
  right: calc(8px + var(--safe-r, 0px));
  bottom: calc(14px + var(--safe-b, 0px));
  width: min(352px, 34.4vw);
  min-width: 296px;
  max-width: calc(100vw - 20px);
  z-index: 29;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, rgba(7, 14, 29, 0.88), rgba(4, 9, 20, 0.92));
  border: 1px solid rgba(110, 231, 255, 0.30);
  border-top: 2px solid #6ee7ff;
  border-radius: 10px;
  box-shadow: 0 22px 58px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #e4f2ff;
  font-family: var(--font-ui, system-ui, -apple-system, sans-serif);
  overflow: hidden;
  transition: background 0.14s ease, border-color 0.14s ease, opacity 0.16s ease;
}
#v10-engine-config.hidden { display: none !important; }
#v10-engine-config.v10-dragging {
  background: rgba(5, 11, 24, 0.50) !important;
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  border-color: rgba(110, 231, 255, 0.52);
}
#v10-engine-config.v10-dragging .v10-hdr,
#v10-engine-config.v10-dragging .v10-presets,
#v10-engine-config.v10-dragging .v10-tabs,
#v10-engine-config.v10-dragging .v10-toolbar,
#v10-engine-config.v10-dragging .v10-foot {
  opacity: 0.45;
  transition: opacity 0.12s ease;
}
#v10-engine-config * { box-sizing: border-box; }

/* Header */
.v10-hdr {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 9px 10px 7px 12px;
  border-bottom: 1px solid rgba(132, 188, 226, 0.16);
  background: rgba(10, 22, 42, 0.52);
}
.v10-hdr-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.v10-hdr-title h2 {
  margin: 0;
  font: 700 12px/1 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 1.5px;
  color: #eaf6ff;
  white-space: nowrap;
}
.v10-hdr-pill {
  padding: 2px 6px;
  border-radius: 99px;
  background: rgba(255, 209, 102, 0.18);
  border: 1px solid rgba(255, 209, 102, 0.55);
  color: #ffd166;
  font: 700 9.5px/1.2 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.6px;
}
.v10-hdr-pill.hidden { display: none !important; }
.v10-hdr-acts {
  display: flex;
  align-items: center;
  gap: 4px;
}
.v10-ic-btn {
  height: 28px;
  min-width: 28px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid rgba(132, 188, 226, 0.26);
  background: rgba(16, 30, 56, 0.72);
  color: #cfe8ff;
  font: 700 10px/1 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.14s, background 0.14s, color 0.14s;
}
.v10-ic-btn:hover { border-color: #6ee7ff; background: rgba(28, 56, 94, 0.88); color: #fff; }
.v10-ic-btn.on { border-color: #6ee7ff; background: rgba(110, 231, 255, 0.22); color: #fff; }
.v10-ic-btn.warn:hover { border-color: #ffd166; color: #ffe7a8; }
.v10-ic-btn:disabled { opacity: 0.38; cursor: default; }

/* 5 Curated 1-Tap Presets Strip */
.v10-presets {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
  padding: 7px 9px 6px;
  border-bottom: 1px solid rgba(132, 188, 226, 0.12);
}
.v10-preset-btn {
  min-height: 30px;
  padding: 4px 3px;
  border-radius: 6px;
  border: 1px solid rgba(132, 188, 226, 0.20);
  background: rgba(12, 24, 46, 0.65);
  color: #b4d4ee;
  font: 600 10px/1.1 var(--font-ui, system-ui, sans-serif);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: all 0.14s ease;
}
.v10-preset-btn i { font-style: normal; font-size: 11px; line-height: 1; opacity: 0.9; }
.v10-preset-btn:hover { border-color: rgba(110, 231, 255, 0.65); color: #fff; background: rgba(22, 46, 80, 0.82); }
.v10-preset-btn.on {
  border-color: #6ee7ff;
  background: linear-gradient(180deg, rgba(110, 231, 255, 0.24), rgba(34, 82, 128, 0.36));
  color: #ffffff;
  box-shadow: 0 0 10px rgba(110, 231, 255, 0.22);
}

/* Category Tabs (6 Engine Tabs + Gold Sandbox Tab) */
.v10-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 3px;
  padding: 6px 9px 5px;
  border-bottom: 1px solid rgba(132, 188, 226, 0.14);
}
.v10-tab {
  position: relative;
  min-height: 28px;
  padding: 4px 2px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: rgba(10, 20, 38, 0.55);
  color: #93b7d6;
  font: 700 9.5px/1 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.3px;
  text-transform: uppercase;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: all 0.13s ease;
}
.v10-tab:hover { color: #e8f5ff; background: rgba(20, 40, 72, 0.72); }
.v10-tab.on {
  color: #6ee7ff;
  background: rgba(110, 231, 255, 0.15);
  border-color: rgba(110, 231, 255, 0.45);
}
.v10-tab[data-cat="sandbox"] {
  grid-column: span 2;
  color: #ffe29a;
  background: rgba(36, 28, 14, 0.62);
  border-color: rgba(255, 209, 102, 0.32);
}
.v10-tab[data-cat="sandbox"]:hover,
.v10-tab[data-cat="sandbox"].on {
  color: #ffffff;
  background: rgba(255, 209, 102, 0.22);
  border-color: #ffd166;
  box-shadow: 0 0 10px rgba(255, 209, 102, 0.18);
}
.v10-tab.has-mod::after {
  content: '';
  position: absolute;
  top: 3px;
  right: 3px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #ffd166;
  box-shadow: 0 0 6px #ffd166;
}

/* Search + Diff Toolbar */
.v10-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border-bottom: 1px solid rgba(132, 188, 226, 0.12);
}
.v10-search {
  flex: 1 1 auto;
  min-width: 0;
  height: 28px;
  padding: 0 9px;
  border-radius: 6px;
  border: 1px solid rgba(132, 188, 226, 0.24);
  background: rgba(4, 10, 22, 0.72);
  color: #eaf6ff;
  font: 500 11.5px/1 var(--font-ui, system-ui, sans-serif);
  outline: none;
}
.v10-search::placeholder { color: rgba(148, 184, 214, 0.56); }
.v10-search:focus { border-color: #6ee7ff; box-shadow: 0 0 0 2px rgba(110, 231, 255, 0.16); }
.v10-diff-btn {
  flex-shrink: 0;
  height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(132, 188, 226, 0.26);
  background: rgba(14, 28, 52, 0.68);
  color: #b8d8f2;
  font: 700 10px/1 var(--font-mono, ui-monospace, monospace);
  cursor: pointer;
  white-space: nowrap;
}
.v10-diff-btn.on {
  border-color: #ffd166;
  background: rgba(255, 209, 102, 0.20);
  color: #ffe8a6;
}

/* JSON Copy/Paste Tray */
.v10-json-tray {
  flex-shrink: 0;
  padding: 8px 9px;
  background: rgba(3, 8, 18, 0.88);
  border-bottom: 1px solid rgba(110, 231, 255, 0.28);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.v10-json-tray.hidden { display: none !important; }
.v10-json-area {
  width: 100%;
  height: 92px;
  resize: vertical;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid rgba(110, 231, 255, 0.28);
  background: rgba(2, 6, 14, 0.92);
  color: #a9e9ff;
  font: 500 10.5px/1.35 var(--font-mono, ui-monospace, monospace);
  outline: none;
}
.v10-json-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.v10-json-status {
  margin-left: auto;
  font: 600 10px/1 var(--font-mono, ui-monospace, monospace);
  color: #4ad69a;
}
.v10-json-status.err { color: #f87171; }

/* Scrollable Control Body */
.v10-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 8px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.v10-body::-webkit-scrollbar { width: 5px; }
.v10-body::-webkit-scrollbar-thumb { background: rgba(110, 231, 255, 0.25); border-radius: 99px; }

/* Hero SVG Rotary Knob Deck (2 per category) */
.v10-knob-deck {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 2px;
}
.v10-knob-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 6px 7px;
  border-radius: 9px;
  background: linear-gradient(180deg, rgba(14, 28, 52, 0.72), rgba(7, 15, 30, 0.80));
  border: 1px solid rgba(132, 188, 226, 0.20);
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}
.v10-knob-card.modified {
  border-color: rgba(255, 209, 102, 0.44);
}
.v10-knob-card.active {
  border-color: #6ee7ff;
  box-shadow: 0 0 18px rgba(110, 231, 255, 0.22);
}
.v10-knob-fine {
  position: absolute;
  top: 5px;
  left: 6px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 209, 102, 0.22);
  border: 1px solid rgba(255, 209, 102, 0.65);
  color: #ffe8a6;
  font: 700 8.5px/1.2 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.4px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.1s;
}
.v10-knob-card.fine .v10-knob-fine { opacity: 1; }
.v10-knob-dial {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: ns-resize;
  border-radius: 50%;
  outline: none;
}
.v10-knob-dial:focus-visible {
  box-shadow: 0 0 0 2px #6ee7ff, 0 0 14px rgba(110, 231, 255, 0.45);
}
.v10-knob-svg {
  width: 64px;
  height: 64px;
  display: block;
  overflow: visible;
}
.v10-k-track {
  fill: none;
  stroke: rgba(132, 188, 226, 0.20);
  stroke-width: 4;
  stroke-linecap: round;
}
.v10-k-base {
  fill: none;
  stroke: rgba(110, 231, 255, 0.34);
  stroke-width: 4;
  stroke-linecap: round;
}
.v10-k-active {
  fill: none;
  stroke: #6ee7ff;
  stroke-width: 4.2;
  stroke-linecap: round;
  filter: drop-shadow(0 0 4px rgba(110, 231, 255, 0.55));
}
.v10-k-active.boost {
  stroke: #ffd166;
  filter: drop-shadow(0 0 5px rgba(255, 209, 102, 0.65));
}
.v10-k-def {
  stroke: #ffffff;
  stroke-width: 1.9;
  stroke-linecap: round;
  opacity: 0.92;
}
.v10-k-cap {
  fill: url(#v10KnobCapGrad);
  stroke: rgba(155, 212, 248, 0.32);
  stroke-width: 1.2;
}
.v10-k-rim {
  fill: none;
  stroke: rgba(255, 255, 255, 0.08);
  stroke-width: 1;
}
.v10-k-needle-line {
  stroke: #ffffff;
  stroke-width: 2.2;
  stroke-linecap: round;
}
.v10-k-needle-tip {
  fill: #6ee7ff;
}
.v10-knob-card.modified .v10-k-needle-tip { fill: #ffd166; }
.v10-knob-lbl {
  margin-top: 2px;
  font: 700 10.5px/1.2 var(--font-ui, system-ui, sans-serif);
  color: #cfe6fb;
  text-align: center;
  letter-spacing: 0.2px;
}
.v10-knob-val-btn {
  margin-top: 3px;
  min-width: 58px;
  min-height: 22px;
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid rgba(110, 231, 255, 0.24);
  background: rgba(4, 10, 22, 0.72);
  color: #7eeeff;
  font: 700 11.5px/1.1 var(--font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.v10-knob-card.modified .v10-knob-val-btn {
  color: #ffd166;
  border-color: rgba(255, 209, 102, 0.45);
}
.v10-knob-val-btn:hover { border-color: #6ee7ff; color: #fff; }
.v10-inline-num {
  width: 64px;
  height: 24px;
  padding: 0 5px;
  border-radius: 5px;
  border: 1px solid #6ee7ff;
  background: #040b18;
  color: #ffffff;
  font: 700 11.5px/1 var(--font-mono, ui-monospace, monospace);
  text-align: center;
  outline: none;
}

/* Modified clickable dot */
.v10-mod-dot {
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.14s;
}
.v10-mod-dot::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ffd166;
  box-shadow: 0 0 7px #ffd166;
}
.modified .v10-mod-dot { opacity: 1; pointer-events: auto; }
.v10-knob-card .v10-mod-dot { position: absolute; top: 4px; right: 4px; }

/* Control rows (Sliders, Toggles, Segmented) */
.v10-row {
  padding: 7px 9px;
  border-radius: 8px;
  background: rgba(11, 22, 42, 0.62);
  border: 1px solid rgba(132, 188, 226, 0.16);
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: border-color 0.14s ease;
}
.v10-row.modified { border-color: rgba(255, 209, 102, 0.36); }
.v10-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.v10-row-lbl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font: 600 11.5px/1.2 var(--font-ui, system-ui, sans-serif);
  color: #dceeff;
}
.v10-row-cat {
  font: 700 8.5px/1 var(--font-mono, ui-monospace, monospace);
  text-transform: uppercase;
  padding: 2px 4px;
  border-radius: 3px;
  background: rgba(110, 231, 255, 0.14);
  color: #7cdfff;
  letter-spacing: 0.4px;
}
.v10-val-btn {
  flex-shrink: 0;
  min-width: 50px;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(132, 188, 226, 0.22);
  background: rgba(4, 10, 22, 0.65);
  color: #7eeeff;
  font: 700 11px/1.2 var(--font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  text-align: right;
  cursor: pointer;
}
.v10-row.modified .v10-val-btn { color: #ffd166; border-color: rgba(255, 209, 102, 0.42); }
.v10-val-btn:hover { border-color: #6ee7ff; color: #fff; }

/* Precision 44px-hit-area Range Slider */
.v10-slider-wrap {
  position: relative;
  height: 30px;
  display: flex;
  align-items: center;
  touch-action: pan-y;
}
.v10-slider-track {
  position: absolute;
  left: 0;
  right: 0;
  height: 6px;
  border-radius: 99px;
  background: rgba(132, 188, 226, 0.18);
  pointer-events: none;
  overflow: visible;
}
.v10-slider-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--v10-pct, 50%);
  border-radius: 99px;
  background: linear-gradient(90deg, rgba(110, 231, 255, 0.55), #6ee7ff);
  box-shadow: 0 0 8px rgba(110, 231, 255, 0.35);
}
.v10-row.modified .v10-slider-fill {
  background: linear-gradient(90deg, rgba(110, 231, 255, 0.65), #ffd166);
  box-shadow: 0 0 8px rgba(255, 209, 102, 0.35);
}
.v10-slider-def {
  position: absolute;
  top: -3px;
  bottom: -3px;
  left: var(--v10-def, 50%);
  width: 2px;
  margin-left: -1px;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.85);
}
.v10-range {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 30px;
  margin: 0;
  background: transparent;
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
}
.v10-range::-webkit-slider-runnable-track { height: 6px; background: transparent; }
.v10-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  margin-top: -5px;
  border-radius: 50%;
  background: #eaf9ff;
  border: 2px solid #6ee7ff;
  box-shadow: 0 0 10px rgba(110, 231, 255, 0.65);
  transition: transform 0.1s;
}
.v10-row.modified .v10-range::-webkit-slider-thumb {
  border-color: #ffd166;
  box-shadow: 0 0 10px rgba(255, 209, 102, 0.7);
}
.v10-range:active::-webkit-slider-thumb { transform: scale(1.18); }
.v10-range::-moz-range-track { height: 6px; background: transparent; }
.v10-range::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #eaf9ff;
  border: 2px solid #6ee7ff;
  box-shadow: 0 0 10px rgba(110, 231, 255, 0.65);
}

/* Toggle row */
.v10-row-toggle {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.v10-toggle-btn {
  min-width: 78px;
  height: 30px;
  padding: 0 10px;
  border-radius: 99px;
  border: 1px solid rgba(132, 188, 226, 0.30);
  background: rgba(10, 20, 38, 0.78);
  color: #9dc0de;
  font: 700 10px/1 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.14s ease;
}
.v10-toggle-btn .v10-t-led {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(148, 184, 214, 0.4);
}
.v10-toggle-btn.on {
  border-color: rgba(110, 231, 255, 0.72);
  background: rgba(110, 231, 255, 0.18);
  color: #eaf8ff;
}
.v10-toggle-btn.on .v10-t-led {
  background: #6ee7ff;
  box-shadow: 0 0 8px #6ee7ff;
}

/* Segmented pills */
.v10-seg-bar {
  display: flex;
  gap: 4px;
}
.v10-seg-opt {
  flex: 1 1 0;
  min-height: 28px;
  padding: 4px 3px;
  border-radius: 6px;
  border: 1px solid rgba(132, 188, 226, 0.22);
  background: rgba(6, 14, 28, 0.72);
  color: #9ec0dc;
  font: 700 10px/1 var(--font-mono, ui-monospace, monospace);
  cursor: pointer;
  transition: all 0.13s ease;
}
.v10-seg-opt:hover { border-color: rgba(110, 231, 255, 0.55); color: #fff; }
.v10-seg-opt.on {
  border-color: #6ee7ff;
  background: rgba(110, 231, 255, 0.22);
  color: #ffffff;
  box-shadow: 0 0 8px rgba(110, 231, 255, 0.22);
}

/* Empty search / diff state */
.v10-empty {
  padding: 22px 14px;
  text-align: center;
  color: #9bbbd8;
  font-size: 12px;
  line-height: 1.45;
  border: 1px dashed rgba(132, 188, 226, 0.24);
  border-radius: 9px;
  background: rgba(8, 17, 34, 0.45);
}
.v10-empty b { color: #6ee7ff; display: block; margin-bottom: 4px; font-family: var(--font-mono, ui-monospace, monospace); }

/* Sandbox & Educator Currency / Fog Control Card */
.v10-sandbox-card {
  padding: 10px;
  border-radius: 10px;
  background: linear-gradient(165deg, rgba(18, 32, 58, 0.86), rgba(28, 22, 16, 0.74));
  border: 1px solid rgba(255, 209, 102, 0.40);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.v10-sb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.v10-sb-title {
  font: 800 10.5px/1.2 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.9px;
  color: #ffd982;
  text-transform: uppercase;
}
.v10-sb-flash {
  font: 700 10px/1 var(--font-mono, ui-monospace, monospace);
  color: #5ae6a8;
  min-height: 12px;
}
.v10-sb-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.38;
  color: #c2ddf4;
}
.v10-sb-readout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding: 7px 9px;
  border-radius: 8px;
  background: rgba(4, 10, 22, 0.78);
  border: 1px solid rgba(110, 231, 255, 0.24);
  font: 700 11.5px/1.2 var(--font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  color: #eaf7ff;
}
.v10-sb-readout .sb-cr { color: #7ef0ff; }
.v10-sb-readout .sb-st { color: #ffd166; }
.v10-sb-readout .sb-lv { color: #a7f3d0; }
.v10-sb-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.v10-sb-btn {
  min-height: 44px;
  min-width: 44px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 209, 102, 0.44);
  background: linear-gradient(180deg, rgba(255, 209, 102, 0.16), rgba(245, 158, 11, 0.10));
  color: #fff6db;
  font: 700 11.5px/1.15 var(--font-mono, ui-monospace, monospace);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  transition: transform 0.1s ease, background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.v10-sb-btn:hover {
  border-color: #ffd166;
  background: rgba(255, 209, 102, 0.26);
  color: #ffffff;
  box-shadow: 0 0 12px rgba(255, 209, 102, 0.22);
}
.v10-sb-btn:active { transform: scale(0.97); }
.v10-sb-btn.xp {
  border-color: rgba(90, 230, 168, 0.46);
  background: linear-gradient(180deg, rgba(76, 227, 160, 0.18), rgba(16, 185, 129, 0.10));
  color: #e4fff4;
}
.v10-sb-btn.xp:hover { border-color: #5ae6a8; background: rgba(76, 227, 160, 0.28); }
.v10-sb-fog {
  width: 100%;
  min-height: 46px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(110, 231, 255, 0.42);
  background: rgba(12, 30, 56, 0.80);
  color: #e6f6ff;
  font: 700 11.5px/1.25 var(--font-ui, system-ui, sans-serif);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  text-align: center;
  transition: all 0.14s ease;
}
.v10-sb-fog small {
  font: 600 9.5px/1.2 var(--font-mono, ui-monospace, monospace);
  color: #9ac4e2;
}
.v10-sb-fog:hover { border-color: #7ef0ff; background: rgba(22, 52, 92, 0.90); }
.v10-sb-fog.on {
  border-color: #c084fc;
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.28), rgba(59, 130, 246, 0.22));
  color: #ffffff;
  box-shadow: 0 0 14px rgba(192, 132, 252, 0.24);
}
.v10-sb-fog.on small { color: #e9d5ff; }

/* Live Telemetry Footer */
.v10-foot {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 10px;
  border-top: 1px solid rgba(132, 188, 226, 0.16);
  background: rgba(4, 10, 22, 0.78);
  font: 600 10px/1 var(--font-mono, ui-monospace, monospace);
  color: #8eb2d0;
}
.v10-tele {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.v10-tele span b { color: #7eeeff; font-variant-numeric: tabular-nums; }
.v10-foot-hint {
  font-size: 9px;
  color: rgba(148, 184, 214, 0.62);
  white-space: nowrap;
}

@media (max-width: 720px) {
  #v10-engine-config {
    width: min(360px, calc(100vw - 16px));
    min-width: 0;
    right: 8px;
  }
}

/* --- Strict >= 44x44px Touch Ergonomics (iPad / Coarse / <= 1180px) --- */
body.touch-ui #v10-engine-config .v10-ic-btn,
body.touch-ui #v10-engine-config .v10-preset-btn,
body.touch-ui #v10-engine-config .v10-tab,
body.touch-ui #v10-engine-config .v10-diff-btn,
body.touch-ui #v10-engine-config .v10-toggle-btn,
body.touch-ui #v10-engine-config .v10-seg-opt,
body.touch-ui #v10-engine-config .v10-val-btn,
body.touch-ui #v10-engine-config .v10-knob-val-btn,
body.touch-ui #v10-engine-config .v10-search {
  min-height: 44px !important;
  min-width: 44px !important;
}
body.touch-ui #v10-engine-config .v10-slider-wrap,
body.touch-ui #v10-engine-config .v10-range {
  height: 44px !important;
}
body.touch-ui #v10-engine-config .v10-range::-webkit-slider-thumb {
  width: 24px;
  height: 24px;
  margin-top: -9px;
}
body.touch-ui #v10-engine-config .v10-mod-dot {
  min-width: 44px !important;
  min-height: 44px !important;
}
body.touch-ui #btn-v10-tune {
  width: 44px !important;
  height: 44px !important;
  min-width: 44px !important;
  min-height: 44px !important;
}

@media (pointer: coarse) {
  #v10-engine-config .v10-ic-btn,
  #v10-engine-config .v10-preset-btn,
  #v10-engine-config .v10-tab,
  #v10-engine-config .v10-diff-btn,
  #v10-engine-config .v10-toggle-btn,
  #v10-engine-config .v10-seg-opt,
  #v10-engine-config .v10-val-btn,
  #v10-engine-config .v10-knob-val-btn,
  #v10-engine-config .v10-search {
    min-height: 44px !important;
    min-width: 44px !important;
  }
  #v10-engine-config .v10-slider-wrap,
  #v10-engine-config .v10-range {
    height: 44px !important;
  }
  #v10-engine-config .v10-range::-webkit-slider-thumb {
    width: 24px;
    height: 24px;
    margin-top: -9px;
  }
  #v10-engine-config .v10-mod-dot {
    min-width: 44px !important;
    min-height: 44px !important;
  }
  #btn-v10-tune {
    width: 44px !important;
    height: 44px !important;
    min-width: 44px !important;
    min-height: 44px !important;
  }
}

@media (max-width: 1180px) {
  #v10-engine-config .v10-ic-btn,
  #v10-engine-config .v10-preset-btn,
  #v10-engine-config .v10-tab,
  #v10-engine-config .v10-diff-btn,
  #v10-engine-config .v10-toggle-btn,
  #v10-engine-config .v10-seg-opt,
  #v10-engine-config .v10-val-btn,
  #v10-engine-config .v10-knob-val-btn,
  #v10-engine-config .v10-search {
    min-height: 44px !important;
    min-width: 44px !important;
  }
  #v10-engine-config .v10-slider-wrap,
  #v10-engine-config .v10-range {
    height: 44px !important;
  }
  #v10-engine-config .v10-mod-dot {
    min-width: 44px !important;
    min-height: 44px !important;
  }
  #v10-engine-config .v10-tabs {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  #v10-engine-config .v10-tab[data-cat="sandbox"] {
    grid-column: span 3;
  }
  #v10-engine-config .v10-presets {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  #btn-v10-tune {
    width: 44px !important;
    height: 44px !important;
    min-width: 44px !important;
    min-height: 44px !important;
  }
}
`;
    document.head.appendChild(st);
  }

  // --- Panel Construction --------------------------------------------------
  function _setDragging(on) {
    if (_panelEl) _panelEl.classList.toggle('v10-dragging', !!on);
  }

  function _openInlineNumberEdit(key, btnEl) {
    const def = SCHEMA[key];
    if (!def || def.control === 'toggle' || def.control === 'segmented') return;
    if (btnEl.dataset.editing === '1') return;
    btnEl.dataset.editing = '1';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'v10-inline-num';
    inp.value = String(v[key]);
    if (def.min !== undefined) inp.min = String(def.min);
    if (def.max !== undefined) inp.max = String(def.max);
    inp.step = String(def.step || 'any');
    btnEl.replaceWith(inp);
    inp.focus();
    inp.select();
    let done = false;
    const commit = (apply) => {
      if (done) return;
      done = true;
      if (apply && inp.value.trim() !== '') set(key, Number(inp.value));
      btnEl.dataset.editing = '0';
      btnEl.textContent = _formatVal(key, v[key]);
      if (inp.isConnected) inp.replaceWith(btnEl);
    };
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.preventDefault(); commit(false); }
    });
    inp.addEventListener('blur', () => commit(true));
  }

  function _buildKnobCard(def, showCat) {
    const k = def.key;
    const card = document.createElement('div');
    card.className = 'v10-knob-card';
    card.title = `${def.desc} · Drag vertically (Shift or slide sideways for 0.25× fine) · Double-tap or ⌘-click to reset`;

    const defNorm = _toNorm(k, def.default);
    const defDeg = KNOB_MIN_DEG + defNorm * KNOB_SPAN;
    const tIn = _polar(32, 32, 20.5, defDeg);
    const tOut = _polar(32, 32, 29.2, defDeg);

    card.innerHTML =
      `<span class="v10-knob-fine">FINE 0.25×</span>` +
      `<button type="button" class="v10-mod-dot" title="Reset ${def.label} to default" aria-label="Reset ${def.label}"></button>` +
      `<div class="v10-knob-dial" tabindex="0" role="slider" aria-label="${_escHtml(def.label)}">` +
        `<svg class="v10-knob-svg" viewBox="0 0 64 64" aria-hidden="true">` +
          `<path class="v10-k-track" d="${FULL_TRACK_PATH}"/>` +
          `<path class="v10-k-base" d=""/>` +
          `<path class="v10-k-active" d=""/>` +
          `<line class="v10-k-def" x1="${tIn[0].toFixed(2)}" y1="${tIn[1].toFixed(2)}" x2="${tOut[0].toFixed(2)}" y2="${tOut[1].toFixed(2)}"/>` +
          `<circle class="v10-k-cap" cx="32" cy="32" r="17.5"/>` +
          `<circle class="v10-k-rim" cx="32" cy="32" r="16"/>` +
          `<g class="v10-k-needle">` +
            `<line class="v10-k-needle-line" x1="32" y1="26" x2="32" y2="17"/>` +
            `<circle class="v10-k-needle-tip" cx="32" cy="17.5" r="2.2"/>` +
          `</g>` +
        `</svg>` +
      `</div>` +
      `<div class="v10-knob-lbl">${showCat ? `<span class="v10-row-cat">${def.cat}</span> ` : ''}${_escHtml(def.label)}</div>` +
      `<button type="button" class="v10-knob-val-btn" title="Tap to enter exact value"></button>`;

    const dial = card.querySelector('.v10-knob-dial');
    const baseArc = card.querySelector('.v10-k-base');
    const actArc = card.querySelector('.v10-k-active');
    const needle = card.querySelector('.v10-k-needle');
    const valBtn = card.querySelector('.v10-knob-val-btn');
    const modBtn = card.querySelector('.v10-mod-dot');

    const sync = () => {
      const val = v[k];
      const norm = _toNorm(k, val);
      const deg = KNOB_MIN_DEG + norm * KNOB_SPAN;
      const mod = _isModified(k);
      card.classList.toggle('modified', mod);
      baseArc.setAttribute('d', _arcPath(32, 32, 25, KNOB_MIN_DEG, deg));
      if (!mod) {
        actArc.setAttribute('d', _arcPath(32, 32, 25, KNOB_MIN_DEG, deg));
        actArc.classList.remove('boost');
      } else {
        actArc.setAttribute('d', _arcPath(32, 32, 25, defDeg, deg));
        actArc.classList.toggle('boost', deg > defDeg);
      }
      needle.setAttribute('transform', `rotate(${deg.toFixed(1)} 32 32)`);
      if (valBtn.dataset.editing !== '1') valBtn.textContent = _formatVal(k, val);
      dial.setAttribute('aria-valuemin', String(Array.isArray(def.steps) ? def.steps[0] : def.min));
      dial.setAttribute('aria-valuemax', String(Array.isArray(def.steps) ? def.steps[def.steps.length - 1] : def.max));
      dial.setAttribute('aria-valuenow', String(val));
      dial.setAttribute('aria-valuetext', _formatVal(k, val));
    };

    modBtn.addEventListener('click', e => { e.stopPropagation(); resetKey(k); });
    valBtn.addEventListener('click', e => { e.stopPropagation(); _openInlineNumberEdit(k, valBtn); });

    let dragging = false, ptrId = -1, startX = 0, lastY = 0, curNorm = 0, movedPx = 0;
    let lastTapAt = 0, lastTapX = 0, lastTapY = 0;

    dial.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      dial.focus({ preventScroll: true });
      if (e.metaKey || e.ctrlKey) {
        resetKey(k);
        return;
      }
      dragging = true;
      ptrId = e.pointerId;
      startX = e.clientX;
      lastY = e.clientY;
      curNorm = _toNorm(k, v[k]);
      movedPx = 0;
      try { dial.setPointerCapture(ptrId); } catch {}
      card.classList.add('active');
      _setDragging(true);
    });

    dial.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== ptrId) return;
      e.preventDefault();
      const dy = lastY - e.clientY;
      lastY = e.clientY;
      movedPx += Math.abs(dy);
      const fine = e.shiftKey || Math.abs(e.clientX - startX) > 48;
      card.classList.toggle('fine', fine);
      const sens = fine ? 0.25 : 1.0;
      curNorm = Math.max(0, Math.min(1, curNorm + (dy / 145) * sens));
      const nextVal = _fromNorm(k, curNorm);
      if (nextVal !== v[k]) set(k, nextVal);
    });

    const endDrag = e => {
      if (!dragging || (e.pointerId !== undefined && e.pointerId !== ptrId)) return;
      dragging = false;
      try { dial.releasePointerCapture(ptrId); } catch {}
      ptrId = -1;
      card.classList.remove('active', 'fine');
      _setDragging(false);
      if (movedPx < 8 && e.type === 'pointerup') {
        const now = performance.now();
        if (now - lastTapAt < 340 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 16) {
          lastTapAt = 0;
          resetKey(k);
        } else {
          lastTapAt = now;
          lastTapX = e.clientX;
          lastTapY = e.clientY;
        }
      }
    };
    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);

    const stepDelta = (dir, big = false) => {
      if (Array.isArray(def.steps)) {
        const idx = def.steps.indexOf(v[k]);
        const nextIdx = Math.max(0, Math.min(def.steps.length - 1, (idx < 0 ? 0 : idx) + dir * (big ? 2 : 1)));
        set(k, def.steps[nextIdx]);
      } else {
        const mult = big ? 5 : 1;
        set(k, v[k] + dir * (def.step || 0.05) * mult, { snap: true });
      }
    };

    dial.addEventListener('wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const dir = e.deltaY < 0 ? 1 : -1;
      stepDelta(dir, false);
    }, { passive: false });

    dial.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); stepDelta(1, e.shiftKey); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); stepDelta(-1, e.shiftKey); }
      else if (e.key === 'PageUp') { e.preventDefault(); stepDelta(1, true); }
      else if (e.key === 'PageDown') { e.preventDefault(); stepDelta(-1, true); }
      else if (e.key === 'Home') { e.preventDefault(); set(k, Array.isArray(def.steps) ? def.steps[0] : def.min); }
      else if (e.key === 'End') { e.preventDefault(); set(k, Array.isArray(def.steps) ? def.steps[def.steps.length - 1] : def.max); }
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); resetKey(k); }
    });

    sync();
    _widgets.set(k, sync);
    return card;
  }

  function _buildSliderRow(def, showCat) {
    const k = def.key;
    const row = document.createElement('div');
    row.className = 'v10-row v10-row-slider';
    row.title = def.desc;
    const defPct = (_toNorm(k, def.default) * 100).toFixed(2) + '%';

    row.innerHTML =
      `<div class="v10-row-head">` +
        `<span class="v10-row-lbl">${showCat ? `<span class="v10-row-cat">${def.cat}</span>` : ''}${_escHtml(def.label)}` +
          `<button type="button" class="v10-mod-dot" title="Reset ${def.label} to default" aria-label="Reset ${def.label}"></button>` +
        `</span>` +
        `<button type="button" class="v10-val-btn" title="Click to enter exact value"></button>` +
      `</div>` +
      `<div class="v10-slider-wrap" style="--v10-def:${defPct}">` +
        `<div class="v10-slider-track"><div class="v10-slider-fill"></div><div class="v10-slider-def"></div></div>` +
        `<input type="range" class="v10-range" min="${def.min}" max="${def.max}" step="${def.step}" aria-label="${_escHtml(def.label)}" />` +
      `</div>`;

    const wrap = row.querySelector('.v10-slider-wrap');
    const inp = row.querySelector('.v10-range');
    const valBtn = row.querySelector('.v10-val-btn');
    const modBtn = row.querySelector('.v10-mod-dot');

    const sync = () => {
      const val = v[k];
      row.classList.toggle('modified', _isModified(k));
      inp.value = String(val);
      wrap.style.setProperty('--v10-pct', (_toNorm(k, val) * 100).toFixed(2) + '%');
      if (valBtn.dataset.editing !== '1') valBtn.textContent = _formatVal(k, val);
    };

    modBtn.addEventListener('click', e => { e.stopPropagation(); resetKey(k); });
    valBtn.addEventListener('click', e => { e.stopPropagation(); _openInlineNumberEdit(k, valBtn); });
    inp.addEventListener('input', () => set(k, Number(inp.value)));
    inp.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey) { e.preventDefault(); resetKey(k); return; }
      _setDragging(true);
    });
    const endSlide = () => _setDragging(false);
    inp.addEventListener('pointerup', endSlide);
    inp.addEventListener('pointercancel', endSlide);
    inp.addEventListener('dblclick', e => { e.preventDefault(); resetKey(k); });

    sync();
    _widgets.set(k, sync);
    return row;
  }

  function _buildToggleRow(def, showCat) {
    const k = def.key;
    const row = document.createElement('div');
    row.className = 'v10-row v10-row-toggle';
    row.title = def.desc;
    row.innerHTML =
      `<span class="v10-row-lbl">${showCat ? `<span class="v10-row-cat">${def.cat}</span>` : ''}${_escHtml(def.label)}` +
        `<button type="button" class="v10-mod-dot" title="Reset ${def.label} to default" aria-label="Reset ${def.label}"></button>` +
      `</span>` +
      `<button type="button" class="v10-toggle-btn" role="switch"><span class="v10-t-led"></span><span class="v10-t-txt"></span></button>`;

    const btn = row.querySelector('.v10-toggle-btn');
    const txt = row.querySelector('.v10-t-txt');
    const modBtn = row.querySelector('.v10-mod-dot');

    const sync = () => {
      const on = !!v[k];
      row.classList.toggle('modified', _isModified(k));
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', String(on));
      txt.textContent = _formatVal(k, on);
    };

    modBtn.addEventListener('click', e => { e.stopPropagation(); resetKey(k); });
    btn.addEventListener('click', e => {
      e.stopPropagation();
      set(k, !v[k]);
      _rt().audio?.tick?.();
    });

    sync();
    _widgets.set(k, sync);
    return row;
  }

  function _buildSegmentedRow(def, showCat) {
    const k = def.key;
    const row = document.createElement('div');
    row.className = 'v10-row v10-row-seg';
    row.title = def.desc;
    const optsHtml = def.options.map((opt, idx) => {
      const lbl = (def.optionLabels && def.optionLabels[idx]) || String(opt);
      return `<button type="button" class="v10-seg-opt" data-idx="${idx}">${_escHtml(lbl)}</button>`;
    }).join('');
    row.innerHTML =
      `<div class="v10-row-head">` +
        `<span class="v10-row-lbl">${showCat ? `<span class="v10-row-cat">${def.cat}</span>` : ''}${_escHtml(def.label)}` +
          `<button type="button" class="v10-mod-dot" title="Reset ${def.label} to default" aria-label="Reset ${def.label}"></button>` +
        `</span>` +
      `</div>` +
      `<div class="v10-seg-bar" role="radiogroup" aria-label="${_escHtml(def.label)}">${optsHtml}</div>`;

    const btns = Array.from(row.querySelectorAll('.v10-seg-opt'));
    const modBtn = row.querySelector('.v10-mod-dot');

    const sync = () => {
      const cur = v[k];
      row.classList.toggle('modified', _isModified(k));
      for (let i = 0; i < btns.length; i++) {
        const on = def.options[i] === cur;
        btns[i].classList.toggle('on', on);
        btns[i].setAttribute('aria-checked', String(on));
      }
    };

    modBtn.addEventListener('click', e => { e.stopPropagation(); resetKey(k); });
    for (let i = 0; i < btns.length; i++) {
      const optVal = def.options[i];
      btns[i].addEventListener('click', e => {
        e.stopPropagation();
        set(k, optVal);
        _rt().audio?.tick?.();
      });
    }

    sync();
    _widgets.set(k, sync);
    return row;
  }

  function _syncSingleUI(key) {
    const fn = _widgets.get(key);
    if (fn) fn();
    if (_jsonOpen && _jsonAreaEl && document.activeElement !== _jsonAreaEl) {
      _jsonAreaEl.value = exportJSON();
    }
  }

  // --- Sandbox & Educator Currency / Fog Helpers ---------------------------
  function _isEducatorRevealOn() {
    if (typeof window !== 'undefined' && window.DiscoveryFog?.isEducatorRevealAll) {
      return !!window.DiscoveryFog.isEducatorRevealAll();
    }
    return !!(typeof SAVE !== 'undefined' && SAVE && SAVE.educatorRevealAll);
  }

  function _setEducatorReveal(on) {
    const next = !!on;
    if (typeof window !== 'undefined' && window.DiscoveryFog?.setEducatorRevealAll) {
      window.DiscoveryFog.setEducatorRevealAll(next);
    } else if (typeof SAVE !== 'undefined' && SAVE) {
      SAVE.educatorRevealAll = next;
      if (typeof persistSave === 'function') persistSave();
      try {
        window.dispatchEvent(new CustomEvent('sso:discovery-fog-changed', {
          detail: { educatorRevealAll: next }
        }));
      } catch {}
    }
    _syncGlobalBadges();
    _refreshSandboxUI(next ? 'Quest Log Fog Revealed!' : 'Quest Log Fog Restored');
    _rt().audio?.tick?.();
    return next;
  }

  function _getSandboxReadout() {
    const s = (typeof SAVE !== 'undefined' && SAVE) ? SAVE : {};
    const crystals = Number(s.crystals) || 0;
    const stars = Number(s.stars) || 0;
    let level = 1;
    let rankName = '';
    let xp = Number(s.xp ?? s.rpg?.xp ?? s.explorerXP ?? 0) || 0;
    try {
      const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
      if (rp) {
        const info = (typeof rp.getLevelInfo === 'function' ? rp.getLevelInfo() : null)
          || (typeof rp.getState === 'function' ? rp.getState() : null);
        if (info) {
          if (typeof info.level === 'number' && isFinite(info.level)) level = info.level;
          if (typeof info.xp === 'number' && isFinite(info.xp)) xp = info.xp;
          else if (typeof info.totalXP === 'number' && isFinite(info.totalXP)) xp = info.totalXP;
          if (info.rank?.name) rankName = info.rank.name;
        } else if (typeof rp.level === 'number' && isFinite(rp.level)) {
          level = rp.level;
        }
      }
    } catch {}
    if (level <= 1 && xp > 0) {
      level = Math.max(1, Math.floor(xp / 100) + 1);
    }
    return { crystals, stars, level, xp, rankName };
  }

  function _grantSandbox({ crystals = 0, stars = 0, xp = 0 } = {}, label = '') {
    const c = Math.max(0, Math.round(Number(crystals) || 0));
    const st = Math.max(0, Math.round(Number(stars) || 0));
    const x = Math.max(0, Math.round(Number(xp) || 0));
    const s = (typeof SAVE !== 'undefined' && SAVE) ? SAVE : null;
    const beforeC = Number(s?.crystals) || 0;
    const beforeS = Number(s?.stars) || 0;
    const beforeXP = _getSandboxReadout().xp;

    if (typeof window !== 'undefined' && window.RPGProgression?.grantSandboxCurrency) {
      try { window.RPGProgression.grantSandboxCurrency({ crystals: c, stars: st, xp: x }); } catch {}
    } else if (typeof window !== 'undefined' && window.DiscoveryFog?.grantSandboxCurrency) {
      window.DiscoveryFog.grantSandboxCurrency({ crystals: c, stars: st, xp: x });
    }

    // Bulletproof fallback if RPGProgression isn't loaded or handled only a subset
    if (s) {
      if (c > 0 && (Number(s.crystals) || 0) === beforeC) s.crystals = beforeC + c;
      if (st > 0 && (Number(s.stars) || 0) === beforeS) s.stars = beforeS + st;
    }
    if (x > 0 && _getSandboxReadout().xp === beforeXP) {
      if (typeof window !== 'undefined' && window.RPGProgression?.awardXP) {
        try { window.RPGProgression.awardXP(x, 'Sandbox Grant'); } catch {}
      } else if (s) {
        s.xp = (Number(s.xp) || 0) + x;
      }
    }

    if (typeof persistSave === 'function') persistSave();
    try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}
    try { if (typeof updateHomeStats === 'function') updateHomeStats(); } catch {}
    try {
      const hc = document.getElementById('hangar-crystals');
      if (hc && s) hc.textContent = String(s.crystals || 0);
    } catch {}
    try {
      const a = _rt().audio;
      if (a && typeof a.crystal === 'function') a.crystal(true);
      else a?.tick?.();
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('sso:sandbox-currency', {
        detail: { crystals: c, stars: st, xp: x }
      }));
    } catch {}

    const msg = label || (c ? `+${c} ◆ Added!` : st ? `+${st} ★ Added!` : x ? `+${x} XP Added!` : 'Granted!');
    _refreshSandboxUI(msg);
    return _getSandboxReadout();
  }

  let _sbFlashTimer = 0;
  function _refreshSandboxUI(flashText = '') {
    if (!_panelEl) return;
    const roEl = _panelEl.querySelector('#v10-sb-readout');
    if (roEl) {
      const r = _getSandboxReadout();
      roEl.innerHTML =
        `<span class="sb-cr">◆ ${r.crystals.toLocaleString()}</span>` +
        `<span class="sb-st">★ ${r.stars.toLocaleString()}</span>` +
        `<span class="sb-lv" title="${_escHtml(r.rankName ? r.rankName + ' · ' : '')}${r.xp.toLocaleString()} Explorer XP">Lv ${r.level}${r.rankName ? ' · ' + _escHtml(r.rankName.split(' ').pop()) : ''}</span>`;
    }
    const fogBtn = _panelEl.querySelector('#v10-sb-fog-btn');
    if (fogBtn) {
      const on = _isEducatorRevealOn();
      const gSum = (typeof window !== 'undefined' && window.DiscoveryFog?.getGlobalDiscoverySummary)
        ? window.DiscoveryFog.getGlobalDiscoverySummary()
        : null;
      const progNote = gSum ? `${gSum.discoveredFeatures}/${gSum.totalFeatures} charted · ${gSum.unexploredFeatures} unexplored` : 'Toggle Quest Log & Surface Fog';
      fogBtn.classList.toggle('on', on);
      fogBtn.setAttribute('aria-pressed', String(on));
      fogBtn.innerHTML = on
        ? `<span>🔓 Quest Log Fog: REVEALED (Tap to Restore)</span><small>Educator Preview ON · ${progNote}</small>`
        : `<span>🔓 Reveal All Quest Log Fog</span><small>Currently Hidden · ${progNote}</small>`;
    }
    const flashEl = _panelEl.querySelector('#v10-sb-flash');
    if (flashEl && flashText) {
      flashEl.textContent = flashText;
      if (_sbFlashTimer) clearTimeout(_sbFlashTimer);
      _sbFlashTimer = setTimeout(() => {
        _sbFlashTimer = 0;
        if (flashEl.isConnected) flashEl.textContent = '';
      }, 2200);
    }
  }

  function _matchesSandboxSearch(q) {
    if (!q) return false;
    if (q.length === 1) return SANDBOX_SEARCH_KEYWORDS.some(k => k.startsWith(q));
    return SANDBOX_SEARCH_KEYWORDS.some(k => k.includes(q) || q.includes(k));
  }

  function _buildSandboxSection() {
    const card = document.createElement('section');
    card.className = 'v10-sandbox-card';
    card.id = 'v10-sandbox-section';
    card.setAttribute('aria-label', 'Sandbox and Educator Controls');
    card.innerHTML =
      `<div class="v10-sb-head">` +
        `<span class="v10-sb-title">🎁 Sandbox &amp; Educator</span>` +
        `<span class="v10-sb-flash" id="v10-sb-flash"></span>` +
      `</div>` +
      `<p class="v10-sb-desc">Built for curiosity &amp; learning — zero gatekeeping. Grant yourself currency or reveal Quest Log fog anytime.</p>` +
      `<div class="v10-sb-readout" id="v10-sb-readout"></div>` +
      `<div class="v10-sb-grid">` +
        `<button type="button" class="v10-sb-btn" data-sb-grant="crystals:100">+100 ◆ Crystals</button>` +
        `<button type="button" class="v10-sb-btn" data-sb-grant="crystals:500">+500 ◆ Crystals</button>` +
        `<button type="button" class="v10-sb-btn" data-sb-grant="stars:15">+15 ★ Stars</button>` +
        `<button type="button" class="v10-sb-btn xp" data-sb-grant="xp:500">+500 Explorer XP</button>` +
      `</div>` +
      `<button type="button" class="v10-sb-fog" id="v10-sb-fog-btn" aria-pressed="false"></button>`;

    card.addEventListener('click', e => {
      const gBtn = e.target.closest('[data-sb-grant]');
      if (gBtn) {
        e.stopPropagation();
        const [kind, rawAmt] = String(gBtn.getAttribute('data-sb-grant') || '').split(':');
        const amt = Number(rawAmt) || 0;
        if (kind === 'crystals') _grantSandbox({ crystals: amt }, `+${amt} ◆ Crystals!`);
        else if (kind === 'stars') _grantSandbox({ stars: amt }, `+${amt} ★ Stars!`);
        else if (kind === 'xp') _grantSandbox({ xp: amt }, `+${amt} Explorer XP!`);
        return;
      }
      if (e.target.closest('#v10-sb-fog-btn')) {
        e.stopPropagation();
        _setEducatorReveal(!_isEducatorRevealOn());
      }
    });
    return card;
  }

  function _syncGlobalBadges() {
    const mods = getModifiedKeys();
    const count = mods.length;
    if (_tuneBadgeEl) {
      _tuneBadgeEl.textContent = String(count);
      _tuneBadgeEl.classList.toggle('hidden', count === 0);
    }
    if (!_panelEl) return;
    const hdrPill = _panelEl.querySelector('#v10-hdr-mod');
    if (hdrPill) {
      hdrPill.textContent = `${count} MOD`;
      hdrPill.classList.toggle('hidden', count === 0);
    }
    const diffBtn = _panelEl.querySelector('#v10-btn-diff');
    if (diffBtn) {
      diffBtn.textContent = count > 0 ? `Diff (${count})` : 'Diff';
      diffBtn.classList.toggle('on', _diffOnly);
    }
    const resetAllBtn = _panelEl.querySelector('#v10-btn-reset-all');
    if (resetAllBtn) resetAllBtn.disabled = count === 0;
    const tabMods = _activeTab === 'sandbox'
      ? (_isEducatorRevealOn() ? 1 : 0)
      : mods.filter(k => SCHEMA[k]?.cat === _activeTab).length;
    const resetTabBtn = _panelEl.querySelector('#v10-btn-reset-tab');
    if (resetTabBtn) resetTabBtn.disabled = tabMods === 0;

    // Tab modified indicator dots
    const tabBtns = _panelEl.querySelectorAll('.v10-tab');
    for (let i = 0; i < tabBtns.length; i++) {
      const b = tabBtns[i];
      const cid = b.dataset.cat;
      b.classList.toggle('on', cid === _activeTab && !_searchQuery && !_diffOnly);
      b.classList.toggle('has-mod', cid === 'sandbox' ? _isEducatorRevealOn() : mods.some(k => SCHEMA[k]?.cat === cid));
    }
    // Preset active state
    const activePreset = _detectActivePreset();
    const pBtns = _panelEl.querySelectorAll('.v10-preset-btn');
    for (let i = 0; i < pBtns.length; i++) {
      pBtns[i].classList.toggle('on', pBtns[i].dataset.preset === activePreset);
    }
  }

  function _updateTelemetry() {
    if (!_panelEl) return;
    const rt = _rt();
    const fovEl = _panelEl.querySelector('#v10-tele-fov');
    const dprEl = _panelEl.querySelector('#v10-tele-dpr');
    const gravEl = _panelEl.querySelector('#v10-tele-grav');

    if (fovEl) {
      const inSurf = !!(rt.surface?.active);
      const liveFov = rt.camera?.fov || (inSurf ? v.surfaceFov : v.baseFov);
      fovEl.textContent = `${Math.round(liveFov)}°`;
    }
    if (dprEl) {
      const dpr = rt.renderer?.getPixelRatio?.() || (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      dprEl.textContent = `${dpr.toFixed(2)}×`;
    }
    if (gravEl) {
      let gMs2 = 9.81 * v.gravityScale;
      let prefix = '1g';
      if (rt.surface?.active) {
        const bId = rt.surface.bodyId || 'mars';
        prefix = bId.slice(0, 5).toUpperCase();
        const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bId) : null;
        const m = meta?.gravity ? String(meta.gravity).match(/([\d.]+)\s*g/i) : null;
        if (m) gMs2 = Number(m[1]) * 9.81 * v.gravityScale;
        else gMs2 = (rt.surface.spec?.gravity || 22) * (9.81 / 22) * v.gravityScale;
      }
      gravEl.textContent = `${prefix} ${gMs2.toFixed(2)} m/s²`;
    }
  }

  function _renderBody() {
    if (!_bodyEl) return;
    _widgets.clear();
    _bodyEl.innerHTML = '';

    const q = _searchQuery.trim().toLowerCase();
    const crossCat = !!q || _diffOnly;
    const showSandbox = (_activeTab === 'sandbox' && !crossCat)
      || (!!q && _matchesSandboxSearch(q))
      || (_diffOnly && _isEducatorRevealOn());

    const items = SCHEMA_LIST.filter(def => {
      if (_diffOnly && !_isModified(def.key)) return false;
      if (q) {
        return def.label.toLowerCase().includes(q) ||
          def.key.toLowerCase().includes(q) ||
          def.desc.toLowerCase().includes(q) ||
          def.cat.toLowerCase().includes(q);
      }
      return crossCat ? true : def.cat === _activeTab;
    });

    if (showSandbox) {
      _bodyEl.appendChild(_buildSandboxSection());
      _refreshSandboxUI();
    }

    if (!items.length && !showSandbox) {
      const empty = document.createElement('div');
      empty.className = 'v10-empty';
      empty.innerHTML = _diffOnly
        ? '<b>FACTORY CALIBRATED</b>All 50 engine parameters are at default values. Tap any preset above or turn a knob to tune live.'
        : `<b>NO MATCHES</b>No parameters match “${_escHtml(_searchQuery)}”.`;
      _bodyEl.appendChild(empty);
      _syncGlobalBadges();
      return;
    }

    const knobs = items.filter(d => d.control === 'knob');
    const others = items.filter(d => d.control !== 'knob');

    if (knobs.length) {
      const deck = document.createElement('div');
      deck.className = 'v10-knob-deck';
      for (let i = 0; i < knobs.length; i++) deck.appendChild(_buildKnobCard(knobs[i], crossCat));
      _bodyEl.appendChild(deck);
    }

    for (let i = 0; i < others.length; i++) {
      const d = others[i];
      if (d.control === 'slider') _bodyEl.appendChild(_buildSliderRow(d, crossCat));
      else if (d.control === 'toggle') _bodyEl.appendChild(_buildToggleRow(d, crossCat));
      else if (d.control === 'segmented') _bodyEl.appendChild(_buildSegmentedRow(d, crossCat));
    }
    _syncGlobalBadges();
  }

  function _ensurePanel() {
    if (_panelEl || typeof document === 'undefined' || !document.body) return _panelEl;
    _ensureStyles();
    const el = document.createElement('aside');
    el.id = PANEL_ID;
    el.className = 'hidden';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Runtime Engine Tuner');

    const presetsHtml = PRESET_ORDER.map(id => {
      const p = PRESETS[id];
      return `<button type="button" class="v10-preset-btn" data-preset="${p.id}" title="${_escHtml(p.name)} — ${_escHtml(p.desc)}"><i>${p.icon}</i><span>${_escHtml(p.short)}</span></button>`;
    }).join('');

    const tabsHtml = CATEGORIES.map(c =>
      `<button type="button" class="v10-tab" data-cat="${c.id}" role="tab">${c.id === 'sandbox' ? `${c.icon} ` : ''}${_escHtml(c.label)}</button>`
    ).join('');

    el.innerHTML =
      `<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true">` +
        `<defs><radialGradient id="v10KnobCapGrad" cx="35%" cy="28%" r="72%">` +
          `<stop offset="0%" stop-color="#223b62"/><stop offset="65%" stop-color="#0f1d36"/><stop offset="100%" stop-color="#081020"/>` +
        `</radialGradient></defs>` +
      `</svg>` +
      `<div class="v10-hdr">` +
        `<div class="v10-hdr-title"><h2>ENGINE TUNER</h2><span class="v10-hdr-pill hidden" id="v10-hdr-mod">0 MOD</span></div>` +
        `<div class="v10-hdr-acts">` +
          `<button type="button" class="v10-ic-btn" id="v10-btn-json" title="Export / Import JSON profile">JSON</button>` +
          `<button type="button" class="v10-ic-btn warn" id="v10-btn-reset-tab" title="Reset active tab to defaults">Reset</button>` +
          `<button type="button" class="v10-ic-btn warn" id="v10-btn-reset-all" title="Reset all 50 parameters to defaults">All</button>` +
          `<button type="button" class="v10-ic-btn" id="v10-btn-close" aria-label="Close Engine Tuner" title="Close (F2 / Esc)">✕</button>` +
        `</div>` +
      `</div>` +
      `<div class="v10-presets" aria-label="Quick Presets">${presetsHtml}</div>` +
      `<div class="v10-tabs" role="tablist">${tabsHtml}</div>` +
      `<div class="v10-toolbar">` +
        `<input type="search" class="v10-search" id="v10-search" placeholder="Search params, currency, sandbox, fog…" aria-label="Search engine parameters and sandbox tools" />` +
        `<button type="button" class="v10-diff-btn" id="v10-btn-diff" title="Show modified parameters only">Diff</button>` +
      `</div>` +
      `<div class="v10-json-tray hidden" id="v10-json-tray">` +
        `<textarea class="v10-json-area" id="v10-json-area" spellcheck="false" aria-label="Engine Config JSON"></textarea>` +
        `<div class="v10-json-row">` +
          `<button type="button" class="v10-ic-btn" id="v10-json-copy">Copy</button>` +
          `<button type="button" class="v10-ic-btn on" id="v10-json-apply">Apply</button>` +
          `<span class="v10-json-status" id="v10-json-status"></span>` +
        `</div>` +
      `</div>` +
      `<div class="v10-body" id="v10-body"></div>` +
      `<div class="v10-foot">` +
        `<div class="v10-tele">` +
          `<span>FOV <b id="v10-tele-fov">50°</b></span>` +
          `<span>DPR <b id="v10-tele-dpr">1.00×</b></span>` +
          `<span><b id="v10-tele-grav">1g 9.81 m/s²</b></span>` +
        `</div>` +
        `<span class="v10-foot-hint">F2 · Dbl-tap reset</span>` +
      `</div>`;

    // Prevent clicks/wheel inside drawer from leaking into 3D canvas
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => e.stopPropagation());

    _panelEl = el;
    _bodyEl = el.querySelector('#v10-body');
    _jsonAreaEl = el.querySelector('#v10-json-area');
    _jsonStatusEl = el.querySelector('#v10-json-status');

    el.querySelector('#v10-btn-close').addEventListener('click', () => close());
    el.querySelector('#v10-btn-reset-tab').addEventListener('click', () => resetCategory(_activeTab));
    el.querySelector('#v10-btn-reset-all').addEventListener('click', () => resetAll());

    const jsonBtn = el.querySelector('#v10-btn-json');
    const jsonTray = el.querySelector('#v10-json-tray');
    jsonBtn.addEventListener('click', () => {
      _jsonOpen = !_jsonOpen;
      jsonBtn.classList.toggle('on', _jsonOpen);
      jsonTray.classList.toggle('hidden', !_jsonOpen);
      if (_jsonOpen) {
        _jsonAreaEl.value = exportJSON();
        _jsonStatusEl.textContent = '';
        _jsonStatusEl.classList.remove('err');
      }
      _rt().audio?.tick?.();
    });

    el.querySelector('#v10-json-copy').addEventListener('click', () => {
      const txt = exportJSON();
      _jsonAreaEl.value = txt;
      const done = () => {
        _jsonStatusEl.classList.remove('err');
        _jsonStatusEl.textContent = 'Copied!';
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done).catch(() => {
          _jsonAreaEl.select();
          try { document.execCommand('copy'); } catch {}
          done();
        });
      } else {
        _jsonAreaEl.select();
        try { document.execCommand('copy'); } catch {}
        done();
      }
      _rt().audio?.tick?.();
    });

    el.querySelector('#v10-json-apply').addEventListener('click', () => {
      const res = importJSON(_jsonAreaEl.value);
      if (res.ok) {
        _jsonStatusEl.classList.remove('err');
        _jsonStatusEl.textContent = `Applied (${res.applied})`;
        _jsonAreaEl.value = exportJSON();
      } else {
        _jsonStatusEl.classList.add('err');
        _jsonStatusEl.textContent = res.error || 'Invalid JSON';
      }
    });

    el.querySelectorAll('.v10-preset-btn').forEach(b => {
      b.addEventListener('click', () => applyPreset(b.dataset.preset));
    });

    el.querySelectorAll('.v10-tab').forEach(b => {
      b.addEventListener('click', () => {
        _activeTab = b.dataset.cat;
        if (_diffOnly) _diffOnly = false;
        if (_searchQuery) {
          _searchQuery = '';
          const si = el.querySelector('#v10-search');
          if (si) si.value = '';
        }
        _renderBody();
        _rt().audio?.tick?.();
      });
    });

    const searchInp = el.querySelector('#v10-search');
    searchInp.addEventListener('input', () => {
      _searchQuery = searchInp.value || '';
      _renderBody();
    });
    searchInp.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (_searchQuery) { _searchQuery = ''; searchInp.value = ''; _renderBody(); }
        else searchInp.blur();
      }
    });

    el.querySelector('#v10-btn-diff').addEventListener('click', () => {
      _diffOnly = !_diffOnly;
      _renderBody();
      _rt().audio?.tick?.();
    });

    document.body.appendChild(el);
    _renderBody();
    return el;
  }

  // --- Entry Points (HUD compact icon + Modes menu + Hotkeys F2 / `) -------
  function _injectEntryPoints() {
    if (typeof document === 'undefined' || !document.body) return;
    _ensureStyles();

    // 1. Compact 🎛 round-btn inside #hud .hud-right (right next to ?)
    const hudRight = document.querySelector('#hud .hud-right');
    if (hudRight && !document.getElementById('btn-v10-tune')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-v10-tune';
      btn.className = 'round-btn v10-tune-btn';
      btn.title = 'Runtime Engine Tuner (F2 / `)';
      btn.setAttribute('aria-label', 'Open Engine Tuner');
      btn.innerHTML = '🎛<span class="v10-tune-badge hidden">0</span>';
      btn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
      const keysBtn = document.getElementById('btn-v7-keys');
      const muteBtn = document.getElementById('btn-mute');
      if (keysBtn && keysBtn.parentNode === hudRight) hudRight.insertBefore(btn, keysBtn);
      else if (muteBtn && muteBtn.parentNode === hudRight) hudRight.insertBefore(btn, muteBtn);
      else hudRight.appendChild(btn);
      _tuneBtnEl = btn;
      _tuneBadgeEl = btn.querySelector('.v10-tune-badge');
    } else if (document.getElementById('btn-v10-tune')) {
      _tuneBtnEl = document.getElementById('btn-v10-tune');
      _tuneBadgeEl = _tuneBtnEl.querySelector('.v10-tune-badge');
    }

    // 2. 🎛 Engine Tuner item inside #v7-modes-menu (#v7-mm-flt)
    const injectModesItem = () => {
      const host = document.getElementById('v7-mm-flt') || document.getElementById('v7-modes-menu');
      if (!host || document.getElementById('btn-v10-modes-tune')) return;
      const item = document.createElement('button');
      item.type = 'button';
      item.id = 'btn-v10-modes-tune';
      item.className = 'pill-btn v7-mm-item';
      item.title = 'Live Runtime Engine Tuner (F2 / `)';
      item.innerHTML = '🎛 Engine Tuner <kbd>F2</kbd>';
      item.addEventListener('click', e => {
        e.stopPropagation();
        window.HUDFocus?.closeModesMenu?.();
        open();
      });
      host.appendChild(item);
    };
    injectModesItem();

    // Hook HUDFocus.openModesMenu & Modes button click once in case #v7-modes-menu initializes after bindRuntime
    if (typeof window !== 'undefined' && window.HUDFocus && !window.HUDFocus._v10ModesWrapped) {
      window.HUDFocus._v10ModesWrapped = true;
      const origOpenModes = window.HUDFocus.openModesMenu;
      if (typeof origOpenModes === 'function') {
        window.HUDFocus.openModesMenu = function (...args) {
          injectModesItem();
          return origOpenModes.apply(this, args);
        };
      }
    }
    if (!document.getElementById('btn-v10-modes-tune') && !document._v10ModesCap) {
      document._v10ModesCap = true;
      const onModesClick = e => {
        if (e.target?.closest?.('#btn-v7-modes')) {
          injectModesItem();
          if (document.getElementById('btn-v10-modes-tune')) {
            document.removeEventListener('click', onModesClick, true);
          }
        }
      };
      document.addEventListener('click', onModesClick, true);
    }

    // 3. Global keyboard shortcuts: F2 and backtick (`)
    if (!_keysBound && typeof window !== 'undefined') {
      _keysBound = true;
      window.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        const t = e.target;
        if (t && (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t.isContentEditable)) return;
        if (e.key === 'F2' || e.key === '`') {
          e.preventDefault();
          toggle();
        }
      });
      window.addEventListener('resize', () => { if (_open) _updateTelemetry(); }, { passive: true });
      const syncSbLive = () => { if (_open) { _refreshSandboxUI(); _syncGlobalBadges(); } };
      window.addEventListener('sso:sandbox-currency', syncSbLive);
      window.addEventListener('sso:currency-granted', syncSbLive);
      window.addEventListener('sso:upgrade-changed', syncSbLive);
      window.addEventListener('sso:feature-discovered', syncSbLive);
      window.addEventListener('sso:xp-changed', syncSbLive);
      window.addEventListener('sso:level-up', syncSbLive);
      window.addEventListener('sso:discovery-fog-changed', syncSbLive);
    }

    _syncGlobalBadges();
  }

  // --- Drawer Open / Close / Toggle ---------------------------------------
  function open(tabId) {
    if (tabId && CATEGORIES.some(c => c.id === tabId)) _activeTab = tabId;
    _ensurePanel();
    if (!_panelEl) return;
    _open = true;
    // Auto-collapse right-side Overview & close popovers so drawer sits cleanly
    const rt = _rt();
    rt.eveHud?.setCollapsed?.(true, false);
    if (typeof window !== 'undefined') {
      window.HUDFocus?.closeModesMenu?.();
      window.HUDFocus?.closeKeyLegend?.();
    }
    _panelEl.classList.remove('hidden');
    _tuneBtnEl?.classList.add('on');
    _renderBody();
    _updateTelemetry();
    if (_jsonOpen && _jsonAreaEl) _jsonAreaEl.value = exportJSON();
    if (typeof window !== 'undefined' && window.ModalStack?.push) {
      window.ModalStack.push(MODAL_ID, () => close());
    }
    rt.audio?.tick?.();
  }

  function close() {
    if (!_open && _panelEl?.classList.contains('hidden')) return;
    _open = false;
    _setDragging(false);
    _panelEl?.classList.add('hidden');
    _tuneBtnEl?.classList.remove('on');
    if (typeof window !== 'undefined' && window.ModalStack?.remove) {
      window.ModalStack.remove(MODAL_ID);
    }
  }

  function toggle(force) {
    const wantOpen = force !== undefined ? !!force : !_open;
    if (wantOpen) open();
    else close();
    return _open;
  }

  function bindRuntime() {
    const rt = _rt();
    _wrapRuntimeHooks(rt);
    _pushAllRuntime();
    _injectEntryPoints();
    _runtimeBound = true;
    return api;
  }

  // Hydrate persisted overrides immediately (before 05-game.js builds world/viewport!)
  _loadFromSave();

  const api = {
    SCHEMA,
    PRESETS,
    get,
    set,
    resetKey,
    resetCategory,
    resetAll,
    applyPreset,
    getModifiedKeys,
    exportJSON,
    importJSON,
    onChange,
    grantSandboxCurrency: _grantSandbox,
    setEducatorRevealAll: _setEducatorReveal,
    bindRuntime,
    open,
    close,
    toggle,
    get isOpen() { return _open; }
  };
  Object.defineProperty(api, 'v', { value: v, writable: false, configurable: false, enumerable: true });

  if (typeof window !== 'undefined') {
    window.EngineConfig = api;
    // One-shot deferred bind after 05-game.js, 05c-input-boot.js & HUDFocus finish booting
    const bootBind = () => {
      if (!_runtimeBound) bindRuntime();
      else _injectEntryPoints();
    };
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(bootBind, 0), { once: true });
      } else {
        setTimeout(bootBind, 0);
      }
    }
  }

  return api;
})();
