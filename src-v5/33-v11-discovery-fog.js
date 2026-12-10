// ============================================================================
// 33-v11-discovery-fog.js — Solar System Odyssey v11.0
// Curiosity-Driven Fog-of-War Discovery Quest Log & Sandbox Currency Bridge
//   - Unified Discovery Truth Table (SAVE.scannedLandmarks, SAVE.scannedExps,
//     SAVE.planetActs, SAVE.scannedSigs, SAVE.visited, SAVE.educatorRevealAll)
//   - Spoiler-free Uncharted Signal masking for surface checklist, compass strip,
//     context prompts, Field Visor, Cosmic Space Log & Journal Quest Log
//   - First-Discovery Bounty (+15 ◆ landmark / +20 ◆ experiment, +5 ◆/+14 ◆
//     when caller already paid base reward) + Explorer XP via RPGProgression
//   - Crisp .v11-just-revealed reveal sparkle animation & sso:feature-discovered
//   - Clean public helpers + idempotent runtime hooks for Codex & Hangar
// ============================================================================

const DiscoveryFog = (() => {
  'use strict';

  const STYLE_ID = 'v11-discovery-fog-style';
  const LANDMARK_BOUNTY = 15;
  const LANDMARK_CALLER_PAID_BONUS = 5;
  const LANDMARK_XP = 30;
  const EXPERIMENT_BOUNTY = 20;
  const EXPERIMENT_CALLER_PAID_BONUS = 14;
  const EXPERIMENT_XP = 40;

  // Complete catalog of all 30 bespoke showcase-world field experiments so
  // Space Log & Quest Log show accurate uncharted/discovered sites even from space.
  const EXPERIMENT_CATALOG = {
    mercury: [
      { id: 'merc_bepi_probe',   label: 'BepiColombo BELA Probe',       desc: 'Fire laser altimetry pulses across Mercury’s ancient cratered crust.' },
      { id: 'merc_thermal_grad', label: 'Terminator Thermal Scanner',   desc: 'Measure the 600 °C cliff between sunlit rock and frozen shadow.' },
      { id: 'merc_hollows_lab',  label: 'Hollows Sublimation Lab',      desc: 'Sample bright volatile-etched hollows unique to Mercury.' }
    ],
    venus: [
      { id: 'venus_venera13',     label: 'Drill Basalt Core',           desc: 'Operate a titanium Venera-13 lander drill under 92-bar pressure.' },
      { id: 'venus_pancake_vent', label: 'Trigger 92-Bar Vent',         desc: 'Release supercritical CO₂ plumes from a flat-topped volcanic dome.' },
      { id: 'venus_tessera_sar',  label: 'Fire Magellan SAR',           desc: 'Pierce thick sulfuric clouds with synthetic aperture radar.' }
    ],
    earth: [
      { id: 'earth_prismatic_spring',        label: 'Scan Prismatic Spring',   desc: 'Analyze thermophile mineral bands in geothermal spring waters.' },
      { id: 'earth_tidepool_pier',           label: 'Trigger High-Tide Wave',  desc: 'Observe lunar tidal forcing sweeping across a coastal basin.' },
      { id: 'earth_magnetosphere_projector', label: 'Project Magnetosphere',   desc: 'Visualize dipole magnetic lines shielding Earth from solar wind.' }
    ],
    moon: [
      { id: 'moon_alsep_thumper',     label: 'Fire Seismic Thumper',  desc: 'Send acoustic pulses into dry lunar regolith to hear moonquakes ring.' },
      { id: 'moon_galileo_drop',      label: 'Drop Hammer & Feather', desc: 'Confirm Galileo’s vacuum gravity law: both hit the dust together!' },
      { id: 'moon_artemis_ice_drill', label: 'Extract Ice Core',      desc: 'Core permanently shadowed polar frost for future Artemis fuel.' }
    ],
    mars: [
      { id: 'mars_ingenuity',   label: 'Launch Ingenuity Helicopter',   desc: 'Spin ultra-fast carbon rotors in 1% Martian air density.' },
      { id: 'mars_moxie',       label: 'Activate MOXIE O₂ Generator',   desc: 'Split Martian CO₂ atmosphere into breathable oxygen.' },
      { id: 'mars_three_forks', label: 'Scan Three Forks Sample Cache', desc: 'Inspect sealed titanium rock-core tubes awaiting Mars Sample Return.' }
    ],
    jupiter: [
      { id: 'galileo_probe',       label: 'Launch Galileo Probe',       desc: 'Drop an instrumented atmospheric capsule into deep Jovian winds.' },
      { id: 'lightning_harvester', label: 'Harvest Jovian Super-Bolt',  desc: 'Capture gigajoule ammonia-water mushball lightning discharges.' },
      { id: 'juno_mwr_sounder',    label: 'Sound Great Red Spot',       desc: 'Probe hundreds of kilometers below the giant anticyclone with microwaves.' }
    ],
    saturn: [
      { id: 'saturn_ring_rain_collector', label: 'Ring-Rain & Diamond Basin', desc: 'Track magnetized water-ice nanograins raining down from the inner rings.' },
      { id: 'saturn_cassini_dish',        label: 'Cassini Telemetry Dish',    desc: 'Relay Grand Finale radio science straight through the ring gap.' },
      { id: 'saturn_hexagon_resonator',   label: 'Hexagon Wave Resonator',    desc: 'Resonate the standing six-sided polar jet stream wave.' }
    ],
    uranus: [
      { id: 'uranus_mag_orrery',        label: 'Spin 59° Magnetosphere Orrery',     desc: 'Map Uranus’s wildly tilted, off-center corkscrew magnetic field.' },
      { id: 'uranus_superionic_press',  label: 'Condense Superionic Ice & Diamond', desc: 'Simulate extreme mantle pressures where hot black ice conducts electricity.' },
      { id: 'uranus_jwst_spectroscope', label: 'Scan Vertical Rings in Infrared',   desc: 'Capture JWST infrared spectra of Uranus’s sideways ring arcs.' }
    ],
    neptune: [
      { id: 'wind_tunnel',            label: 'Mach-1.7 Wind Tunnel',     desc: 'Test supersonic 1,900 km/h methane-ice cirrus winds.' },
      { id: 'diamond_interferometer', label: 'Diamond Interferometer',   desc: 'Detect deep high-pressure carbon crystals sinking through the mantle.' },
      { id: 'triton_photometer',      label: 'Triton Cryo-Photometer',   desc: 'Track retrograde moon Triton’s nitrogen geysers on the horizon.' }
    ],
    pluto: [
      { id: 'pluto_convection_core', label: 'Pulse Convection Core', desc: 'Monitor slow-churning polygonal cells of solid nitrogen ice.' },
      { id: 'pluto_new_horizons',    label: 'Sweep Blue Haze',       desc: 'Sample towering layered tholin haze discovered by New Horizons.' },
      { id: 'pluto_tartarus_blades', label: 'Resonate Ice Blades',   desc: 'Survey bladed methane penitentes towers across Tartarus Dorsa.' }
    ]
  };

  // Spoiler-free sensor classifications derived solely from feature.def.kind
  const SENSOR_BY_KIND = {
    volcano:      { icon: '🌋', label: 'Thermal',     cls: 'thermal' },
    coronalloop:  { icon: '🌋', label: 'Thermal',     cls: 'thermal' },
    icedome:      { icon: '❄',  label: 'Cryo',        cls: 'cryo' },
    heartglacier: { icon: '❄',  label: 'Cryo',        cls: 'cryo' },
    saltcrater:   { icon: '❄',  label: 'Cryo',        cls: 'cryo' },
    canyon:       { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    ridge:        { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    cliff:        { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    craterpeak:   { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    spire:        { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    lake:         { icon: '⛰',  label: 'Geological',  cls: 'geo' },
    rover:        { icon: '🛰', label: 'Anomaly',     cls: 'anomaly' },
    lander:       { icon: '🛰', label: 'Anomaly',     cls: 'anomaly' },
    beacon:       { icon: '🛰', label: 'Anomaly',     cls: 'anomaly' },
    vortex:       { icon: '🌀', label: 'Atmospheric', cls: 'atmo' },
    exp:          { icon: '🔬', label: 'Field Site',  cls: 'exp' }
  };

  const CARDINAL_8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  // Short-lived reveal sparkle tracking (key -> expiry timestamp)
  const _justRevealed = new Map();
  let _stylesInjected = false;
  let _hooksInstalled = false;
  let _codexObserver = null;
  let _surfaceObserver = null;
  let _hangarObserver = null;
  let _promptObserver = null;
  let _applyingFog = false;
  let _lastCodexFactBody = '';

  const _esc = (s) => (typeof esc === 'function')
    ? esc(s)
    : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function _saveObj() {
    if (typeof SAVE !== 'undefined' && SAVE) return SAVE;
    if (typeof window !== 'undefined' && window.SAVE) return window.SAVE;
    return null;
  }

  function _persist() {
    try {
      if (typeof persistSave === 'function') persistSave();
      else if (typeof saveGame === 'function') saveGame();
    } catch {}
  }

  function _specFeatures(bodyId) {
    if (!bodyId) return [];
    const specs = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS)
      || (typeof window !== 'undefined' && window.SURFACE_SPECS)
      || null;
    return (specs && specs[bodyId] && Array.isArray(specs[bodyId].features)) ? specs[bodyId].features : [];
  }

  function _worldName(bodyId) {
    if (!bodyId) return 'Unknown World';
    try {
      if (typeof getBodyMeta === 'function') {
        const m = getBodyMeta(bodyId);
        if (m && m.name) return m.name;
      }
    } catch {}
    return String(bodyId).charAt(0).toUpperCase() + String(bodyId).slice(1);
  }

  // Matches both f.def?.name / f.name and canonical f.def?.id / f.id
  function getFeatureKey(feature) {
    if (typeof feature === 'string') return feature;
    return feature?.def?.name || feature?.name || feature?.def?.id || feature?.id || '';
  }

  function _resolveSpecFeature(bodyId, featOrKey) {
    const list = _specFeatures(bodyId);
    if (!featOrKey) return null;
    if (typeof featOrKey === 'object') {
      const def = featOrKey.def || featOrKey;
      const fid = def.id || '';
      const fname = def.name || '';
      return list.find(x => (fid && x.id === fid) || (fname && x.name === fname)) || def;
    }
    const raw = String(featOrKey);
    return list.find(x => x.id === raw || x.name === raw) || null;
  }

  function _canonicalLandmarkKeys(bodyId, featOrKey) {
    const spec = _resolveSpecFeature(bodyId, featOrKey);
    const id = spec?.id || (typeof featOrKey === 'object' ? (featOrKey?.def?.id || featOrKey?.id || '') : '');
    const name = spec?.name || (typeof featOrKey === 'object' ? (featOrKey?.def?.name || featOrKey?.name || '') : '');
    const raw = typeof featOrKey === 'string' ? featOrKey : '';
    const primary = id || name || raw;
    const keys = [];
    if (id) keys.push(id);
    if (name && name !== id) keys.push(name);
    if (raw && !keys.includes(raw)) keys.push(raw);
    return { primary, id: id || primary, name: name || raw || id, spec, keys };
  }

  // --- Sensor Class & Bearing Helpers --------------------------------------
  function getSensorClass(kind) {
    const k = String(kind || '').toLowerCase();
    return SENSOR_BY_KIND[k] || { icon: '◌', label: 'Signal', cls: 'signal' };
  }

  function getDirectionalHint(target, fromPos) {
    if (!target) return '';
    const tx = target.pos ? target.pos.x : (target.def ? target.def.x : target.x);
    const tz = target.pos ? target.pos.z : (target.def ? target.def.z : target.z);
    if (typeof tx !== 'number' || typeof tz !== 'number' || !isFinite(tx) || !isFinite(tz)) return '';
    let px = 0, pz = 13;
    if (fromPos && typeof fromPos.x === 'number' && typeof fromPos.z === 'number') {
      px = fromPos.x; pz = fromPos.z;
    } else if (typeof surface !== 'undefined' && surface?.active && surface.pos) {
      px = surface.pos.x; pz = surface.pos.z;
    }
    const dx = tx - px;
    const dz = tz - pz;
    const dist = Math.max(1, Math.round(Math.hypot(dx, dz)));
    // Surface -Z is ahead/North, +X is East
    let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    const dir = CARDINAL_8[Math.round(deg / 45) % 8];
    return `~${dist}m ${dir}`;
  }

  // --- Unified Discovery Truth Table ---------------------------------------
  function isEducatorRevealAll() {
    const s = _saveObj();
    return !!(s && s.educatorRevealAll);
  }

  function setEducatorRevealAll(on) {
    const s = _saveObj();
    if (!s) return false;
    const next = !!on;
    s.educatorRevealAll = next;
    _persist();
    try {
      window.dispatchEvent(new CustomEvent('sso:discovery-fog-changed', {
        detail: { educatorRevealAll: next }
      }));
    } catch {}
    _refreshVisibleSurfaces();
    return next;
  }

  function isFeatureDiscovered(bodyId, featOrKey, opts = {}) {
    if (!opts.ignoreEducator && isEducatorRevealAll()) return true;
    const s = _saveObj();
    if (!bodyId || !featOrKey) return false;
    const info = _canonicalLandmarkKeys(bodyId, featOrKey);
    const log = s?.scannedLandmarks?.[bodyId];
    if (log) {
      for (let i = 0; i < info.keys.length; i++) {
        if (log[info.keys[i]]) return true;
      }
    }
    // Live surface runtime fallback
    if (typeof surface !== 'undefined' && surface?.active && surface.bodyId === bodyId && Array.isArray(surface.features)) {
      const hit = surface.features.find(f =>
        f && ((info.id && f.def?.id === info.id) || (info.name && f.def?.name === info.name))
      );
      if (hit && hit.scanned) return true;
    }
    return false;
  }

  function isExperimentDiscovered(bodyId, expOrId, opts = {}) {
    if (!opts.ignoreEducator && isEducatorRevealAll()) return true;
    const s = _saveObj();
    if (!bodyId || !expOrId) return false;
    const expId = typeof expOrId === 'string' ? expOrId : (expOrId.id || expOrId.actId || '');
    if (!expId) return false;
    if (s?.scannedExps?.[bodyId]?.[expId]) return true;
    if (s?.planetActs?.[`${bodyId}:${expId}`] || s?.planetActs?.[expId]) return true;
    return false;
  }

  function isExperimentCompleted(bodyId, expOrId) {
    const s = _saveObj();
    if (!bodyId || !expOrId) return false;
    const expId = typeof expOrId === 'string' ? expOrId : (expOrId.id || expOrId.actId || '');
    if (!expId) return false;
    return !!(s?.planetActs?.[`${bodyId}:${expId}`] || s?.planetActs?.[expId]);
  }

  function isSignatureDiscovered(sigId, opts = {}) {
    if (!opts.ignoreEducator && isEducatorRevealAll()) return true;
    const s = _saveObj();
    return !!(sigId && s?.scannedSigs?.[sigId]);
  }

  function isWorldVisited(bodyId, opts = {}) {
    if (!opts.ignoreEducator && isEducatorRevealAll()) return true;
    const s = _saveObj();
    if (!bodyId || !s) return false;
    if (s.visited?.[bodyId]) return true;
    if (s.photos?.[bodyId]) return true;
    const st = s.worldStamps?.[bodyId];
    if (st && (st.mini || st.quiz || st.complete)) return true;
    if (s.scannedLandmarks?.[bodyId] && Object.keys(s.scannedLandmarks[bodyId]).length > 0) return true;
    if (s.scannedExps?.[bodyId] && Object.keys(s.scannedExps[bodyId]).length > 0) return true;
    return false;
  }

  function isJustRevealed(bodyId, key) {
    const k = `${bodyId}:${key}`;
    const exp = _justRevealed.get(k);
    if (!exp) return false;
    if (Date.now() > exp) { _justRevealed.delete(k); return false; }
    return true;
  }

  function _markSparkle(bodyId, key) {
    const until = Date.now() + 2600;
    _justRevealed.set(`${bodyId}:${key}`, until);
  }

  function _awardXP(amount, reason) {
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (!n) return 0;
    if (typeof window !== 'undefined' && window.RPGProgression && typeof window.RPGProgression.awardXP === 'function') {
      try {
        window.RPGProgression.awardXP(n, reason || 'Discovery');
        return n;
      } catch {}
    }
    const s = _saveObj();
    if (s) {
      s.xp = (Number(s.xp) || 0) + n;
      _persist();
    }
    try {
      window.dispatchEvent(new CustomEvent('sso:xp-changed', { detail: { amount: n, reason: reason || 'Discovery' } }));
    } catch {}
    return n;
  }

  // --- Discovery Unlock Moment ---------------------------------------------
  function markFeatureDiscovered(bodyId, keyOrFeature, opts = {}) {
    const s = _saveObj();
    if (!bodyId || !keyOrFeature || !s) return { newlyDiscovered: false, crystals: 0, xp: 0 };

    const isExp = !!opts.isExperiment;
    if (isExp) return markExperimentDiscovered(bodyId, keyOrFeature, opts);

    const info = _canonicalLandmarkKeys(bodyId, keyOrFeature);
    s.scannedLandmarks = s.scannedLandmarks || {};
    s.scannedLandmarks[bodyId] = s.scannedLandmarks[bodyId] || {};
    s.visited = s.visited || {};
    s.visited[bodyId] = true;
    s.discoveryBounties = s.discoveryBounties || {};
    s.discoveryBounties[bodyId] = s.discoveryBounties[bodyId] || {};

    const bountyKey = `lm:${info.id}`;
    const alreadyScanned = isFeatureDiscovered(bodyId, keyOrFeature, { ignoreEducator: true });
    const alreadyPaidBounty = !!s.discoveryBounties[bodyId][bountyKey];

    let crystalsAwarded = 0;
    let xpAwarded = 0;
    const newlyDiscovered = !alreadyScanned || !alreadyPaidBounty;

    // Award XP BEFORE writing s.scannedLandmarks[bodyId][info.id] so a fresh save
    // (s.xp === 0) doesn't get double-counted by RPGProgression.ensureMigrated's
    // retroactive XP pass on the player's very first landmark!
    if (!alreadyPaidBounty) {
      s.discoveryBounties[bodyId][bountyKey] = Date.now();
      crystalsAwarded = opts.callerPaid
        ? (typeof opts.bonusCrystals === 'number' ? opts.bonusCrystals : LANDMARK_CALLER_PAID_BONUS)
        : (typeof opts.crystals === 'number' ? opts.crystals : LANDMARK_BOUNTY);
      if (crystalsAwarded > 0) {
        s.crystals = (Number(s.crystals) || 0) + crystalsAwarded;
      }
      xpAwarded = _awardXP(typeof opts.xp === 'number' ? opts.xp : LANDMARK_XP, 'Landmark Discovery');
    }

    // Write canonical key (preserving existing save format so worldProgress() stays exact)
    s.scannedLandmarks[bodyId][info.id] = true;

    // Sync live surface feature state if currently on this world
    if (typeof surface !== 'undefined' && surface?.active && surface.bodyId === bodyId && Array.isArray(surface.features)) {
      const liveFeat = surface.features.find(f => f && (f.def?.id === info.id || f.def?.name === info.name));
      if (liveFeat) liveFeat.scanned = true;
    }

    if (!alreadyPaidBounty) {
      _markSparkle(bodyId, info.id);
      _markSparkle(bodyId, info.name);
      _persist();

      try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}
      try { if (typeof updateHomeStats === 'function') updateHomeStats(); } catch {}

      try {
        window.dispatchEvent(new CustomEvent('sso:feature-discovered', {
          detail: {
            bodyId,
            key: info.id,
            name: opts.name || info.name,
            kind: info.spec?.kind || opts.kind || 'landmark',
            isExperiment: false,
            crystals: crystalsAwarded,
            xp: xpAwarded
          }
        }));
      } catch {}

      _refreshVisibleSurfaces();
    } else {
      _persist();
    }

    return {
      newlyDiscovered,
      bodyId,
      key: info.id,
      name: opts.name || info.name,
      crystals: crystalsAwarded,
      xp: xpAwarded
    };
  }

  function markExperimentDiscovered(bodyId, expOrId, opts = {}) {
    const s = _saveObj();
    if (!bodyId || !expOrId || !s) return { newlyDiscovered: false, crystals: 0, xp: 0 };

    const expId = typeof expOrId === 'string' ? expOrId : (expOrId.id || expOrId.actId || '');
    if (!expId) return { newlyDiscovered: false, crystals: 0, xp: 0 };

    const catEntry = (EXPERIMENT_CATALOG[bodyId] || []).find(x => x.id === expId);
    const label = opts.label || (typeof expOrId === 'object' ? (expOrId.label || expOrId.badgeText) : '') || catEntry?.label || expId;

    s.scannedExps = s.scannedExps || {};
    s.scannedExps[bodyId] = s.scannedExps[bodyId] || {};
    s.visited = s.visited || {};
    s.visited[bodyId] = true;
    s.discoveryBounties = s.discoveryBounties || {};
    s.discoveryBounties[bodyId] = s.discoveryBounties[bodyId] || {};

    const bountyKey = `exp:${expId}`;
    const alreadyDisc = isExperimentDiscovered(bodyId, expId, { ignoreEducator: true });
    const alreadyPaid = !!s.discoveryBounties[bodyId][bountyKey];

    s.scannedExps[bodyId][expId] = true;
    if (opts.markCompleted) {
      s.planetActs = s.planetActs || {};
      s.planetActs[`${bodyId}:${expId}`] = true;
    }

    let crystalsAwarded = 0;
    let xpAwarded = 0;
    const newlyDiscovered = !alreadyDisc || !alreadyPaid;

    if (!alreadyPaid) {
      s.discoveryBounties[bodyId][bountyKey] = Date.now();
      crystalsAwarded = opts.callerPaid
        ? (typeof opts.bonusCrystals === 'number' ? opts.bonusCrystals : EXPERIMENT_CALLER_PAID_BONUS)
        : (typeof opts.crystals === 'number' ? opts.crystals : EXPERIMENT_BOUNTY);
      if (crystalsAwarded > 0) {
        s.crystals = (Number(s.crystals) || 0) + crystalsAwarded;
      }
      xpAwarded = _awardXP(typeof opts.xp === 'number' ? opts.xp : EXPERIMENT_XP, 'Field Experiment Discovery');
      _markSparkle(bodyId, expId);
      _persist();

      try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}
      try { if (typeof updateHomeStats === 'function') updateHomeStats(); } catch {}

      try {
        window.dispatchEvent(new CustomEvent('sso:feature-discovered', {
          detail: {
            bodyId,
            key: expId,
            name: label,
            kind: 'exp',
            isExperiment: true,
            via: opts.via || 'approach',
            crystals: crystalsAwarded,
            xp: xpAwarded
          }
        }));
      } catch {}

      _refreshVisibleSurfaces();
    } else {
      _persist();
    }

    return {
      newlyDiscovered,
      bodyId,
      key: expId,
      name: label,
      crystals: crystalsAwarded,
      xp: xpAwarded
    };
  }

  // --- Sandbox Currency Grant Helper (Shared by Engine Tuner & Hangar) -----
  function grantSandboxCurrency(opts = {}) {
    const crystals = Math.max(0, Math.round(Number(opts.crystals) || 0));
    const stars = Math.max(0, Math.round(Number(opts.stars) || 0));
    const xp = Math.max(0, Math.round(Number(opts.xp) || 0));
    const s = _saveObj();
    const beforeC = Number(s?.crystals) || 0;
    const beforeS = Number(s?.stars) || 0;
    const beforeXP = _readExplorerXP();

    if (typeof window !== 'undefined' && window.RPGProgression && typeof window.RPGProgression.grantSandboxCurrency === 'function') {
      try {
        window.RPGProgression.grantSandboxCurrency({ crystals, stars, xp });
      } catch {}
    }

    // Defensive sync: ensure requested amounts always credit even if RPGProgression
    // isn't loaded yet or handles only a subset of fields.
    if (s) {
      if (crystals > 0 && (Number(s.crystals) || 0) === beforeC) {
        s.crystals = beforeC + crystals;
      }
      if (stars > 0 && (Number(s.stars) || 0) === beforeS) {
        s.stars = beforeS + stars;
      }
    }
    if (xp > 0 && _readExplorerXP() === beforeXP) {
      _awardXP(xp, 'Sandbox Grant');
    }

    _persist();
    try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}
    try { if (typeof updateHomeStats === 'function') updateHomeStats(); } catch {}
    try {
      const hc = document.getElementById('hangar-crystals');
      if (hc && s) hc.textContent = String(s.crystals || 0);
    } catch {}
    try {
      if (typeof audio !== 'undefined') {
        if (typeof audio.crystal === 'function') audio.crystal(true);
        else audio.tick?.();
      }
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('sso:sandbox-currency', {
        detail: {
          crystals,
          stars,
          xp,
          totalCrystals: Number(s?.crystals) || 0,
          totalStars: Number(s?.stars) || 0,
          totalXP: _readExplorerXP()
        }
      }));
    } catch {}
    return {
      crystals: Number(s?.crystals) || 0,
      stars: Number(s?.stars) || 0,
      xp: _readExplorerXP()
    };
  }

  function _readExplorerXP() {
    try {
      const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
      if (rp) {
        if (typeof rp.getState === 'function') {
          const st = rp.getState();
          if (st && typeof st.xp === 'number') return st.xp;
        }
        if (typeof rp.getLevelInfo === 'function') {
          const li = rp.getLevelInfo();
          if (li && typeof li.xp === 'number') return li.xp;
          if (li && typeof li.totalXP === 'number') return li.totalXP;
        }
        if (typeof rp.xp === 'number') return rp.xp;
      }
    } catch {}
    const s = _saveObj();
    return Number(s?.xp ?? s?.rpg?.xp ?? s?.explorerXP ?? 0) || 0;
  }

  // --- Fog-of-War Formatting Helpers ---------------------------------------
  function formatUnchartedLandmark(feature, bodyId, index = 0, fromPos = null) {
    const def = feature?.def || feature || {};
    const sensor = getSensorClass(def.kind);
    const hint = getDirectionalHint(feature, fromPos);
    const num = index + 1;
    const parts = [`Uncharted Signal #${num}`];
    if (hint) parts.push(hint);
    parts.push(`+${LANDMARK_BOUNTY} ◆`);
    return {
      icon: '◌',
      sensor,
      hint,
      bounty: LANDMARK_BOUNTY,
      shortLabel: `Uncharted Signal #${num}`,
      text: parts.join(' · '),
      sensorTag: `${sensor.icon} ${sensor.label}`,
      bannerName: `Uncharted Signal #${num}${hint ? ` (${hint})` : ''}`
    };
  }

  function formatUnchartedExperiment(exp, bodyId, index = 0, fromPos = null) {
    const hint = getDirectionalHint(exp, fromPos);
    const num = index + 1;
    const parts = [`Uncharted Field Site #${num}`];
    if (hint) parts.push(hint);
    parts.push(`+${EXPERIMENT_BOUNTY} ◆`);
    return {
      icon: '◌',
      hint,
      bounty: EXPERIMENT_BOUNTY,
      shortLabel: `Uncharted Field Site #${num}`,
      text: parts.join(' · '),
      bannerName: `Uncharted Field Site #${num}${hint ? ` (${hint})` : ''}`
    };
  }

  function maskCompassLabel(target, bodyId) {
    if (!target) return '';
    const bId = bodyId || (typeof surface !== 'undefined' ? surface.bodyId : '');
    if (isEducatorRevealAll()) {
      return target.def?.name || target.label || target.name || '';
    }
    // Supports both compass target objects ({ id, label, kind, done }) and raw surface feature objects ({ def, scanned })
    if (target.def) {
      const disc = target.scanned || isFeatureDiscovered(bId, target);
      return disc ? (target.def.name || '') : 'Uncharted Signal';
    }
    if (target.kind === 'landmark') {
      const disc = !!target.done || isFeatureDiscovered(bId, target.id || target.label);
      return disc ? (target.label || '') : 'Uncharted Signal';
    }
    if (target.kind === 'exp') {
      const expId = String(target.id || '').replace(/^exp:/, '');
      const disc = !!target.done || isExperimentDiscovered(bId, expId);
      return disc ? (target.label || '') : 'Uncharted Field Site';
    }
    return target.label || target.name || '';
  }

  function maskContextPromptLabel(kind, item, bodyId) {
    const bId = bodyId || (typeof surface !== 'undefined' ? surface.bodyId : '');
    if (kind === 'feat' || kind === 'scan') {
      const disc = !!item?.scanned || isFeatureDiscovered(bId, item);
      if (!disc) return kind === 'scan' ? 'Scan Uncharted Signal' : 'Discover Uncharted Signal';
      const nm = item?.def?.name || item?.name || 'Landmark';
      return kind === 'scan' ? `Scan ${nm}` : `View ${nm}`;
    }
    if (kind === 'act' || kind === 'exp') {
      const disc = isExperimentDiscovered(bId, item);
      if (!disc) return 'Inspect Uncharted Field Site';
      return item?.label || 'Run Experiment';
    }
    return item?.label || item?.name || '';
  }

  // --- World & Global Discovery Summary ------------------------------------
  function getWorldExperiments(bodyId) {
    if (!bodyId) return [];
    if (typeof surface !== 'undefined' && surface?.active && surface.bodyId === bodyId && Array.isArray(surface._planetInteractables) && surface._planetInteractables.length) {
      const cat = EXPERIMENT_CATALOG[bodyId] || [];
      return surface._planetInteractables.map(it => {
        const meta = cat.find(c => c.id === it.id);
        return {
          id: it.id,
          label: it.label || meta?.label || it.id,
          desc: meta?.desc || 'Planetary surface field experiment.',
          x: it.x,
          z: it.z
        };
      });
    }
    return (EXPERIMENT_CATALOG[bodyId] || []).slice();
  }

  function getWorldDiscoveryStats(bodyId, opts = {}) {
    const feats = _specFeatures(bodyId);
    const exps = getWorldExperiments(bodyId);
    const educatorOn = !opts.ignoreEducator && isEducatorRevealAll();

    const landmarkItems = feats.map((f, idx) => {
      const trueDisc = isFeatureDiscovered(bodyId, f, { ignoreEducator: true });
      const visible = trueDisc || educatorOn;
      return {
        type: 'landmark',
        index: idx,
        id: f.id,
        name: f.name,
        kind: f.kind,
        sensor: getSensorClass(f.kind),
        fact: f.fact || '',
        discovered: trueDisc,
        visible,
        revealedByEducator: !trueDisc && educatorOn,
        justRevealed: isJustRevealed(bodyId, f.id) || isJustRevealed(bodyId, f.name),
        bounty: LANDMARK_BOUNTY
      };
    });

    const expItems = exps.map((e, idx) => {
      const trueDisc = isExperimentDiscovered(bodyId, e.id, { ignoreEducator: true });
      const completed = isExperimentCompleted(bodyId, e.id);
      const visible = trueDisc || educatorOn;
      return {
        type: 'experiment',
        index: idx,
        id: e.id,
        name: e.label,
        kind: 'exp',
        sensor: getSensorClass('exp'),
        fact: e.desc || '',
        discovered: trueDisc,
        completed,
        visible,
        revealedByEducator: !trueDisc && educatorOn,
        justRevealed: isJustRevealed(bodyId, e.id),
        bounty: EXPERIMENT_BOUNTY
      };
    });

    const landmarksTotal = landmarkItems.length;
    const landmarksDiscovered = landmarkItems.filter(x => x.discovered).length;
    const landmarksUnexplored = landmarksTotal - landmarksDiscovered;

    const experimentsTotal = expItems.length;
    const experimentsDiscovered = expItems.filter(x => x.discovered).length;
    const experimentsUnexplored = experimentsTotal - experimentsDiscovered;

    const totalFeatures = landmarksTotal + experimentsTotal;
    const discoveredFeatures = landmarksDiscovered + experimentsDiscovered;
    const unexploredFeatures = totalFeatures - discoveredFeatures;
    const remainingCrystals = landmarksUnexplored * LANDMARK_BOUNTY + experimentsUnexplored * EXPERIMENT_BOUNTY;

    return {
      bodyId,
      worldName: _worldName(bodyId),
      landmarksTotal,
      landmarksDiscovered,
      landmarksUnexplored,
      experimentsTotal,
      experimentsDiscovered,
      experimentsUnexplored,
      totalFeatures,
      discoveredFeatures,
      unexploredFeatures,
      remainingCrystals,
      educatorRevealAll: educatorOn,
      landmarks: landmarkItems,
      experiments: expItems,
      items: landmarkItems.concat(expItems)
    };
  }

  function getGlobalDiscoverySummary(opts = {}) {
    const specs = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS)
      || (typeof window !== 'undefined' && window.SURFACE_SPECS)
      || {};
    const bodyIds = Object.keys(specs);
    let totalLandmarks = 0, discoveredLandmarks = 0;
    let totalExperiments = 0, discoveredExperiments = 0;
    let completedWorlds = 0, remainingCrystals = 0;

    for (let i = 0; i < bodyIds.length; i++) {
      const st = getWorldDiscoveryStats(bodyIds[i], opts);
      totalLandmarks += st.landmarksTotal;
      discoveredLandmarks += st.landmarksDiscovered;
      totalExperiments += st.experimentsTotal;
      discoveredExperiments += st.experimentsDiscovered;
      remainingCrystals += st.remainingCrystals;
      if (st.totalFeatures > 0 && st.unexploredFeatures === 0) completedWorlds++;
    }

    const totalFeatures = totalLandmarks + totalExperiments;
    const discoveredFeatures = discoveredLandmarks + discoveredExperiments;
    return {
      totalWorlds: bodyIds.length,
      completedWorlds,
      totalLandmarks,
      discoveredLandmarks,
      unexploredLandmarks: totalLandmarks - discoveredLandmarks,
      totalExperiments,
      discoveredExperiments,
      unexploredExperiments: totalExperiments - discoveredExperiments,
      totalFeatures,
      discoveredFeatures,
      unexploredFeatures: totalFeatures - discoveredFeatures,
      remainingCrystals,
      educatorRevealAll: isEducatorRevealAll()
    };
  }

  // --- Codex / Space Log HTML Renderers ------------------------------------
  function renderWorldLandmarksLedger(bodyId) {
    const st = getWorldDiscoveryStats(bodyId);
    if (!st.totalFeatures) return '';

    const moreTag = st.unexploredFeatures > 0
      ? `<span class="v11-more-tag" title="Outer Wilds rule: uncharted landmarks await on this surface">✱ More to explore (+${st.remainingCrystals} ◆)</span>`
      : `<span class="v11-done-tag">✓ All Charted</span>`;
    const edTag = st.educatorRevealAll && st.unexploredFeatures > 0
      ? `<span class="v11-ed-tag">🔓 Educator Reveal</span>`
      : '';

    const rowsHtml = st.items.map(it => {
      const sparkleCls = it.justRevealed ? ' v11-just-revealed' : '';
      if (it.visible) {
        const badgeIcon = it.discovered ? '✓' : '🔓';
        const stateCls = it.discovered ? 'discovered' : 'edu-preview';
        const subLine = it.fact
          ? `<div class="v11-ld-fact">${_esc(it.fact)}</div>`
          : (it.type === 'experiment' ? `<div class="v11-ld-fact">Field Experiment ${it.completed ? 'Completed' : 'Revealed'}</div>` : '');
        const kindChip = it.type === 'experiment' ? 'FIELD EXP' : it.sensor.label.toUpperCase();
        return `<div class="v11-ld-row ${stateCls}${sparkleCls}">
          <span class="v11-ld-ic">${badgeIcon}</span>
          <div class="v11-ld-main">
            <div class="v11-ld-top">
              <b class="v11-ld-name">${_esc(it.name)}</b>
              <span class="v11-ld-chip">${_esc(kindChip)}</span>
              ${it.revealedByEducator ? `<span class="v11-ld-bounty">Preview · +${it.bounty} ◆ to log</span>` : ''}
            </div>
            ${subLine}
          </div>
        </div>`;
      }
      const unkLabel = it.type === 'experiment'
        ? `??? Uncharted Field Site`
        : `??? Uncharted ${it.sensor.label} Signal`;
      return `<div class="v11-ld-row unexplored">
        <span class="v11-ld-ic">${it.sensor.icon}</span>
        <div class="v11-ld-main">
          <div class="v11-ld-top">
            <b class="v11-ld-name">${_esc(unkLabel)}</b>
            <span class="v11-ld-bounty">+${it.bounty} ◆</span>
          </div>
          <div class="v11-ld-fact">Go discover on ${_esc(st.worldName)} to unlock name &amp; science dossier</div>
        </div>
      </div>`;
    }).join('');

    return `<div class="v11-world-ledger" data-v11-body="${_esc(bodyId)}">
      <div class="v11-ld-head">
        <div class="v11-ld-title">SURFACE LANDMARKS &amp; FEATURES · ${st.discoveredFeatures}/${st.totalFeatures}</div>
        <div class="v11-ld-tags">${edTag}${moreTag}</div>
      </div>
      <div class="v11-ld-list">${rowsHtml}</div>
    </div>`;
  }

  function renderGlobalExplorerBar() {
    const g = getGlobalDiscoverySummary();
    const pct = Math.min(100, Math.round((g.discoveredLandmarks / Math.max(1, g.totalLandmarks)) * 100));
    const edPill = g.educatorRevealAll
      ? `<span class="v11-ed-tag">🔓 Fog Revealed</span>`
      : '';
    return `<div class="v11-global-bar" id="v11-codex-summary">
      <div class="v11-gb-row">
        <span class="v11-gb-txt"><b>${g.discoveredLandmarks} / ${g.totalLandmarks}</b> Surface Landmarks Discovered · <span class="v11-gb-unk">${g.unexploredFeatures} Unexplored Signals Across Sol</span></span>
        ${edPill}
      </div>
      <div class="v11-gb-track"><i style="width:${pct}%"></i></div>
    </div>`;
  }

  function enhanceCodexFactPanel(bodyId, factPanelEl) {
    if (!bodyId || !factPanelEl) return false;
    _ensureStyles();
    _lastCodexFactBody = bodyId;
    const prev = factPanelEl.querySelector('.v11-world-ledger');
    if (prev) prev.remove();
    const html = renderWorldLandmarksLedger(bodyId);
    if (!html) return false;
    const holder = document.createElement('div');
    holder.innerHTML = html;
    const node = holder.firstElementChild;
    if (node) factPanelEl.appendChild(node);
    return true;
  }

  function enhanceCodexSummary(codexEl) {
    const root = codexEl || (typeof document !== 'undefined' ? document.getElementById('codex') : null);
    if (!root) return false;
    _ensureStyles();
    const wrap = root.querySelector('.codex-wrap') || root;
    const tabs = wrap.querySelector('.codex-tabs');
    const existing = wrap.querySelector('#v11-codex-summary');
    const holder = document.createElement('div');
    holder.innerHTML = renderGlobalExplorerBar();
    const nextEl = holder.firstElementChild;
    if (!nextEl) return false;
    if (existing) existing.replaceWith(nextEl);
    else if (tabs && tabs.nextSibling) wrap.insertBefore(nextEl, tabs.nextSibling);
    else wrap.appendChild(nextEl);
    return true;
  }

  // --- Surface HUD Checklist, Compass & Prompt Fog Helpers -----------------
  function applySurfaceHudFog(surfArg) {
    if (typeof document === 'undefined' || _applyingFog) return;
    const s = surfArg || (typeof surface !== 'undefined' ? surface : null);
    if (!s || !s.active || !s.bodyId) return;
    _applyingFog = true;
    try {
      _ensureStyles();

      const bodyId = s.bodyId;
      const educatorOn = isEducatorRevealAll();

      // 1. Mask unexplored landmarks in #surf-landmarks
      const listEl = document.getElementById('surf-landmarks');
      if (listEl && Array.isArray(s.features)) {
        const btns = Array.from(listEl.children);
        for (let i = 0; i < btns.length && i < s.features.length; i++) {
          const btn = btns[i];
          const f = s.features[i];
          if (!btn || !f || !f.def) continue;
          const trueDisc = !!f.scanned || isFeatureDiscovered(bodyId, f, { ignoreEducator: true });
          const visible = trueDisc || educatorOn;
          const sparkle = isJustRevealed(bodyId, f.def.id) || isJustRevealed(bodyId, f.def.name);
          btn.classList.toggle('v11-just-revealed', sparkle);
          btn.classList.toggle('v11-fog-uncharted', !visible);
          btn.dataset.v11FeatId = f.def.id;

          if (!visible) {
            const fmt = formatUnchartedLandmark(f, bodyId, i, s.pos);
            const nextHtml = `<span class="sl-dot v11-unk-dot">◌</span><span class="v11-unk-lbl">${_esc(fmt.shortLabel)} <small class="v11-unk-meta">${_esc(fmt.sensorTag)}${fmt.hint ? ' · ' + _esc(fmt.hint) : ''} · +${fmt.bounty} ◆</small></span>`;
            if (btn.dataset.v11Html !== nextHtml) {
              btn.innerHTML = nextHtml;
              btn.dataset.v11Html = nextHtml;
            }
            btn.title = `Track ${fmt.bannerName} — walk closer to discover (+${fmt.bounty} ◆)`;
            if (!btn.dataset.v11FogClick) {
              btn.dataset.v11FogClick = '1';
              btn.addEventListener('click', (e) => {
                if (!isFeatureDiscovered(bodyId, f)) {
                  e.stopImmediatePropagation();
                  e.preventDefault();
                  s.walkToFeature?.(f.def.id);
                  const liveFmt = formatUnchartedLandmark(f, bodyId, i, s.pos);
                  if (typeof showBanner === 'function') {
                    showBanner(`Tracking <b>${_esc(liveFmt.bannerName)}</b> — approach to discover (+${liveFmt.bounty} ◆)`, 2.0);
                  }
                  try { if (typeof _scheduleSurfaceDrawerAutoCollapse === 'function') _scheduleSurfaceDrawerAutoCollapse(1200); } catch {}
                }
              }, true);
            }
          } else {
            const icon = trueDisc ? '✓' : '🔓';
            const nextHtml = `<span class="sl-dot">${icon}</span><span>${_esc(f.def.name)}</span>`;
            if (btn.dataset.v11Html !== nextHtml && (btn.querySelector('.v11-unk-lbl') || btn.dataset.v11Html)) {
              btn.innerHTML = nextHtml;
              btn.dataset.v11Html = nextHtml;
              btn.title = `Walk to ${f.def.name}`;
            }
          }
        }
      }

      // 2. Mask unexplored experiments in #surf-experiments
      const expList = document.getElementById('surf-experiments');
      const exps = s._planetInteractables || [];
      if (expList && exps.length) {
        const btns = Array.from(expList.children);
        for (let i = 0; i < btns.length && i < exps.length; i++) {
          const btn = btns[i];
          const it = exps[i];
          if (!btn || !it) continue;
          const trueDisc = isExperimentDiscovered(bodyId, it.id, { ignoreEducator: true });
          const completed = isExperimentCompleted(bodyId, it.id);
          const visible = trueDisc || educatorOn;
          const sparkle = isJustRevealed(bodyId, it.id);
          btn.classList.toggle('v11-just-revealed', sparkle);
          btn.classList.toggle('v11-fog-uncharted', !visible);
          btn.dataset.v11ExpId = it.id;

          if (!visible) {
            const fmt = formatUnchartedExperiment(it, bodyId, i, s.pos);
            const nextHtml = `<span class="sl-dot v11-unk-dot">◌</span><span class="v11-unk-lbl">Uncharted Field Site <small class="v11-unk-meta">${fmt.hint ? _esc(fmt.hint) + ' · ' : ''}+${fmt.bounty} ◆</small></span>`;
            if (btn.dataset.v11Html !== nextHtml) {
              btn.innerHTML = nextHtml;
              btn.dataset.v11Html = nextHtml;
            }
            btn.title = `Track ${fmt.bannerName} — approach or scan with Field Visor (+${fmt.bounty} ◆)`;
            if (!btn.dataset.v11FogClick) {
              btn.dataset.v11FogClick = '1';
              btn.addEventListener('click', (e) => {
                if (!isExperimentDiscovered(bodyId, it.id)) {
                  e.stopImmediatePropagation();
                  e.preventDefault();
                  if (typeof s.walkTo === 'function') s.walkTo(it.x, it.z);
                  else s.setWalkTarget?.(it.x, it.z);
                  const liveFmt = formatUnchartedExperiment(it, bodyId, i, s.pos);
                  if (typeof showBanner === 'function') {
                    showBanner(`Tracking <b>${_esc(liveFmt.bannerName)}</b> — approach or Visor-scan to reveal (+${liveFmt.bounty} ◆)`, 2.0);
                  }
                  try { if (typeof _scheduleSurfaceDrawerAutoCollapse === 'function') _scheduleSurfaceDrawerAutoCollapse(1200); } catch {}
                }
              }, true);
            }
          } else {
            const icon = completed ? '✓' : (trueDisc ? '✦' : '🔓');
            const nextHtml = `<span class="sl-dot">${icon}</span><span>${_esc(it.label)}</span>`;
            if (btn.dataset.v11Html !== nextHtml && (btn.querySelector('.v11-unk-lbl') || btn.dataset.v11Html)) {
              btn.innerHTML = nextHtml;
              btn.dataset.v11Html = nextHtml;
              btn.title = `Walk to ${it.label}`;
            }
          }
        }
      }

      // 3. Mask unexplored compass strip labels in #compass-track
      applyCompassFog(s);
      // 4. Mask proximity context prompt if currently pointing at an unexplored site
      applyContextPromptFog(s);
      // 5. Sync 3D floating world badges (landmarks, world stations & showcase experiments)
      syncSurface3DBadges(s);
    } finally {
      try { _surfaceObserver?.takeRecords?.(); } catch {}
      _applyingFog = false;
    }
  }

  function syncSurface3DBadges(surfArg) {
    const s = surfArg || (typeof surface !== 'undefined' ? surface : null);
    if (!s || !s.active || !s.bodyId) return;
    const bodyId = s.bodyId;
    const educatorOn = isEducatorRevealAll();

    // A) Landmark 3D sprites
    if (Array.isArray(s.features) && typeof updateSurfaceBadgeSprite === 'function') {
      for (let i = 0; i < s.features.length; i++) {
        const f = s.features[i];
        const tag = f?.tag;
        const m = tag?.userData?._fogMeta;
        if (!m) continue;
        const known = educatorOn || !!f.scanned || isFeatureDiscovered(bodyId, f, { ignoreEducator: true });
        const want = known ? m.realText : m.maskedText;
        if (m.shownText !== want) {
          updateSurfaceBadgeSprite(tag, want, m.bg, m.accent, m.worldH, m.badgeKind);
          m.shownText = want;
        }
      }
    }

    // B) World Science Station 3D sprite (e.g. SuperCam)
    const ws = s._worldStation;
    if (ws?.badge?.userData?._fogMeta && typeof updateSurfaceBadgeSprite === 'function') {
      const m = ws.badge.userData._fogMeta;
      const save = _saveObj();
      const known = educatorOn || !!ws.rewarded || !!(save?.worldStations?.[bodyId]) || isExperimentDiscovered(bodyId, m.id, { ignoreEducator: true });
      const want = known ? m.realText : m.maskedText;
      if (m.shownText !== want) {
        updateSurfaceBadgeSprite(ws.badge, want, m.bg, m.accent, m.worldH, m.badgeKind);
        m.shownText = want;
      }
    }

    // C) Bespoke Showcase Interactable 3D sprites (e.g. MOXIE, Ingenuity)
    const exps = s._planetInteractables;
    if (Array.isArray(exps) && typeof window !== 'undefined' && typeof window.__redrawRegistryBadge === 'function') {
      for (let i = 0; i < exps.length; i++) {
        const it = exps[i];
        const m = it?.badge?.userData?._fogMeta;
        if (!m) continue;
        const known = educatorOn || isExperimentDiscovered(bodyId, it.id, { ignoreEducator: true });
        const want = known ? m.realText : m.maskedText;
        if (m.shownText !== want) {
          window.__redrawRegistryBadge(it.badge, want, m.accentHex);
          m.shownText = want;
        }
      }
    }

    // D) Ambient showcase geological/scenery 3D sprites (e.g. Kodiak Butte, Valles Rim Wind Station)
    const amb = s._ambientBadges;
    if (Array.isArray(amb) && typeof window !== 'undefined' && typeof window.__redrawRegistryBadge === 'function') {
      const worldStats = getWorldDiscoveryStats(bodyId, { ignoreEducator: true });
      const ambKnown = educatorOn || (worldStats && worldStats.discoveredFeatures > 0);
      for (let i = 0; i < amb.length; i++) {
        const sp = amb[i];
        const m = sp?.userData?._fogMeta;
        if (!m) continue;
        const want = ambKnown ? m.realText : m.maskedText;
        if (m.shownText !== want) {
          window.__redrawRegistryBadge(sp, want, m.accentHex);
          m.shownText = want;
        }
      }
    }

    // E) Live 3D hardware chassis nameplates (MOXIE on Mars, Galileo Drop Rig on Moon)
    const plates = s._propPlates;
    if (Array.isArray(plates)) {
      for (let i = 0; i < plates.length; i++) {
        const pl = plates[i];
        if (!pl || typeof pl.redraw !== 'function') continue;
        const known = educatorOn || isExperimentDiscovered(pl.bodyId || bodyId, pl.expId, { ignoreEducator: true });
        if (pl.shownKnown !== known) {
          pl.shownKnown = known;
          pl.redraw(known);
        }
      }
    }
  }

  function applyContextPromptFog(surfArg) {
    if (typeof document === 'undefined') return;
    const s = surfArg || (typeof surface !== 'undefined' ? surface : null);
    if (!s || !s.active || !s.bodyId) return;
    const promptBtn = document.getElementById('btn-ctx-act');
    if (!promptBtn) return;
    const span = promptBtn.querySelector('span');
    if (!span) return;
    // Context prompt check for world station too
    if (s.nearStation && s._worldStation?.badge?.userData?._fogMeta) {
      const m = s._worldStation.badge.userData._fogMeta;
      const save = _saveObj();
      const known = isEducatorRevealAll() || !!s._worldStation.rewarded || !!(save?.worldStations?.[s.bodyId]);
      if (!known) {
        const want = 'Inspect Uncharted Station';
        if (span.textContent !== want) span.textContent = want;
      }
    }
    if (s.scan?.f && !isFeatureDiscovered(s.bodyId, s.scan.f)) {
      const want = maskContextPromptLabel('scan', s.scan.f, s.bodyId);
      if (span.textContent !== want) span.textContent = want;
    } else if (s.preferInteractableOverFeature?.() && s.nearInteractable && !isExperimentDiscovered(s.bodyId, s.nearInteractable.id)) {
      const want = maskContextPromptLabel('act', s.nearInteractable, s.bodyId);
      if (span.textContent !== want) span.textContent = want;
    } else if (s.nearFeature && !isFeatureDiscovered(s.bodyId, s.nearFeature)) {
      const want = maskContextPromptLabel('feat', s.nearFeature, s.bodyId);
      if (span.textContent !== want) span.textContent = want;
    } else if (s.nearInteractable && !isExperimentDiscovered(s.bodyId, s.nearInteractable.id)) {
      const want = maskContextPromptLabel('act', s.nearInteractable, s.bodyId);
      if (span.textContent !== want) span.textContent = want;
    }
  }

  function applyCompassFog(surfArg) {
    if (typeof document === 'undefined') return;
    const s = surfArg || (typeof surface !== 'undefined' ? surface : null);
    if (!s || !s.active || !s.bodyId) return;
    const track = document.getElementById('compass-track');
    if (!track) return;
    const bodyId = s.bodyId;
    const marks = track.querySelectorAll('.cmp-mark');
    if (!marks.length) return;

    const feats = s.features || [];
    const exps = (s._planetInteractables || []).filter(it => !isExperimentCompleted(bodyId, it.id));
    let lmIdx = 0, expIdx = 0;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      const sp = m.querySelector('span');
      if (!sp) continue;
      if (m.classList.contains('landmark')) {
        const f = feats[lmIdx++];
        if (!f) continue;
        const masked = maskCompassLabel(f, bodyId);
        if (sp.textContent !== masked) sp.textContent = masked;
        m.classList.toggle('v11-cmp-uncharted', !isFeatureDiscovered(bodyId, f));
      } else if (m.classList.contains('exp')) {
        const it = exps[expIdx++];
        if (!it) continue;
        const masked = maskCompassLabel({ id: 'exp:' + it.id, label: it.label, kind: 'exp', done: false }, bodyId);
        if (sp.textContent !== masked) sp.textContent = masked;
        m.classList.toggle('v11-cmp-uncharted', !isExperimentDiscovered(bodyId, it.id));
      }
    }
  }

  // --- Non-Invasive Hangar Customizer Sandbox Currency Strip ---------------
  function enhanceHangarSandbox(hangarEl) {
    if (typeof document === 'undefined') return false;
    const root = hangarEl || document.getElementById('hangar');
    if (!root) return false;
    // Skip if revamped Hangar v11 or another system already provides a built-in sandbox currency panel
    if (root.classList.contains('hangar-v11') || root.querySelector('[data-sandbox-grant]') && !root.querySelector('#v11-hangar-sandbox')) {
      const oldBar = root.querySelector('#v11-hangar-sandbox');
      if (oldBar) oldBar.remove();
      return false;
    }
    _ensureStyles();

    let bar = root.querySelector('#v11-hangar-sandbox');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v11-hangar-sandbox';
      bar.className = 'v11-hangar-sb';
      bar.innerHTML =
        `<span class="v11-hsb-lbl">🎓 Sandbox</span>` +
        `<button type="button" class="v11-hsb-btn" data-sandbox-grant="crystals:100">+100 ◆</button>` +
        `<button type="button" class="v11-hsb-btn" data-sandbox-grant="crystals:500">+500 ◆</button>` +
        `<button type="button" class="v11-hsb-btn" data-sandbox-grant="stars:15">+15 ★</button>` +
        `<button type="button" class="v11-hsb-btn accent" data-sandbox-open="tuner" title="Open Engine Tuner & Educator Sandbox">⚙ More</button>`;

      bar.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        e.stopPropagation();
        const grant = btn.getAttribute('data-sandbox-grant');
        if (grant) {
          const [kind, amtStr] = grant.split(':');
          const amt = Number(amtStr) || 0;
          if (kind === 'crystals') grantSandboxCurrency({ crystals: amt });
          else if (kind === 'stars') grantSandboxCurrency({ stars: amt });
          // Refresh hangar gear affordability immediately if on gear tab
          try {
            const activeTab = root.querySelector('.hangar-tabs .tab.on');
            if (activeTab && activeTab.dataset.tab === 'gear') activeTab.click();
          } catch {}
          btn.classList.remove('v11-pop');
          void btn.offsetWidth;
          btn.classList.add('v11-pop');
          return;
        }
        if (btn.getAttribute('data-sandbox-open') === 'tuner') {
          window.EngineConfig?.open?.('sandbox');
        }
      });

      const headRow = root.querySelector('.hangar-head-row');
      if (headRow && headRow.nextSibling) root.insertBefore(bar, headRow.nextSibling);
      else root.insertBefore(bar, root.firstChild);
    }
    return true;
  }

  // --- Scoped Styles -------------------------------------------------------
  function _ensureStyles() {
    if (_stylesInjected || typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(STYLE_ID)) { _stylesInjected = true; return; }
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
/* --- v11.0 Fog-of-War Discovery Quest Log & Reveal Sparkle --- */
@keyframes v11RevealSparkle {
  0%   { box-shadow: 0 0 0 0 rgba(255, 210, 74, 0.9), inset 0 0 18px rgba(110, 231, 255, 0.65); transform: scale(1.02); border-color: #ffd166; }
  45%  { box-shadow: 0 0 22px 4px rgba(110, 231, 255, 0.55), inset 0 0 14px rgba(255, 210, 74, 0.45); transform: scale(1.01); }
  100% { box-shadow: 0 0 0 0 rgba(110, 231, 255, 0); transform: scale(1); }
}
.v11-just-revealed {
  animation: v11RevealSparkle 1.35s ease-out 1;
}
body.reduced-motion .v11-just-revealed { animation: none; }

/* Surface HUD Uncharted Rows */
#surface-hud .sl-item.v11-fog-uncharted {
  border-style: dashed;
  border-color: rgba(126, 224, 255, 0.36);
  background: rgba(8, 22, 46, 0.72);
  color: #cde8ff;
}
#surface-hud .sl-item.exp-item.v11-fog-uncharted {
  border-color: rgba(255, 210, 74, 0.44);
  background: rgba(34, 26, 12, 0.52);
}
#surface-hud .v11-unk-dot {
  color: #7eeeff;
  font-size: 13px;
  opacity: 0.9;
}
#surface-hud .exp-item .v11-unk-dot { color: #ffd166; }
#surface-hud .v11-unk-lbl {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  min-width: 0;
}
#surface-hud .v11-unk-meta {
  font-size: 10px;
  font-family: var(--font-mono, ui-monospace, monospace);
  color: #8cc9ea;
  margin-top: 1px;
}
#surface-hud .exp-item .v11-unk-meta { color: #ffd982; }

.cmp-mark.v11-cmp-uncharted span {
  opacity: 0.88;
  font-style: italic;
}

/* Codex Global Discovery Summary Bar */
.v11-global-bar {
  margin: 0 0 10px;
  padding: 9px 12px;
  border-radius: 11px;
  background: linear-gradient(135deg, rgba(12, 26, 52, 0.88), rgba(8, 18, 36, 0.92));
  border: 1px solid rgba(110, 231, 255, 0.30);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.v11-gb-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.v11-gb-txt {
  font-size: 12px;
  color: #d6ecff;
}
.v11-gb-txt b { color: #7ef0ff; font-family: var(--font-mono, ui-monospace, monospace); }
.v11-gb-unk { color: #ffd166; font-weight: 700; }
.v11-gb-track {
  height: 5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.10);
  overflow: hidden;
}
.v11-gb-track > i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #55d8ff, #ffd166);
  transition: width 0.25s ease;
}

/* Codex World Landmarks Ledger */
.v11-world-ledger {
  margin-top: 12px;
  padding: 11px 12px;
  border-radius: 12px;
  background: rgba(7, 16, 34, 0.82);
  border: 1px solid rgba(110, 231, 255, 0.28);
}
.v11-ld-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.v11-ld-title {
  font: 800 10.5px/1.2 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.9px;
  color: #7eeeff;
}
.v11-ld-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.v11-more-tag {
  font: 700 10px/1.2 var(--font-mono, ui-monospace, monospace);
  padding: 2px 7px;
  border-radius: 99px;
  color: #ffe294;
  background: rgba(255, 196, 61, 0.16);
  border: 1px solid rgba(255, 209, 102, 0.45);
}
.v11-done-tag {
  font: 700 10px/1.2 var(--font-mono, ui-monospace, monospace);
  padding: 2px 7px;
  border-radius: 99px;
  color: #6ee7b7;
  background: rgba(76, 227, 160, 0.16);
  border: 1px solid rgba(76, 227, 160, 0.45);
}
.v11-ed-tag {
  font: 700 10px/1.2 var(--font-mono, ui-monospace, monospace);
  padding: 2px 7px;
  border-radius: 99px;
  color: #d8b4fe;
  background: rgba(168, 85, 247, 0.18);
  border: 1px solid rgba(192, 132, 252, 0.45);
}
.v11-ld-list { display: flex; flex-direction: column; gap: 6px; }
.v11-ld-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(110, 231, 255, 0.18);
  background: rgba(12, 26, 50, 0.65);
}
.v11-ld-row.discovered {
  border-color: rgba(76, 227, 160, 0.36);
  background: rgba(12, 38, 42, 0.48);
}
.v11-ld-row.unexplored {
  border-style: dashed;
  border-color: rgba(132, 188, 226, 0.30);
  background: rgba(10, 18, 36, 0.62);
}
.v11-ld-row.edu-preview {
  border-color: rgba(192, 132, 252, 0.42);
  background: rgba(34, 18, 56, 0.42);
}
.v11-ld-ic {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  background: rgba(255, 255, 255, 0.06);
  color: #7eeeff;
}
.v11-ld-row.discovered .v11-ld-ic { color: #5ae6a8; background: rgba(76, 227, 160, 0.16); }
.v11-ld-main { flex: 1; min-width: 0; }
.v11-ld-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.v11-ld-name { font-size: 12.5px; color: #f0f9ff; }
.v11-ld-row.unexplored .v11-ld-name { color: #cbe3fa; }
.v11-ld-chip {
  font: 700 9px/1 var(--font-mono, ui-monospace, monospace);
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(110, 231, 255, 0.14);
  color: #8ee8ff;
}
.v11-ld-bounty {
  margin-left: auto;
  font: 700 10.5px/1 var(--font-mono, ui-monospace, monospace);
  color: #ffd166;
}
.v11-ld-fact { font-size: 11.5px; color: #a7c9e6; margin-top: 3px; line-height: 1.38; }

/* Hangar Customizer Sandbox Currency Strip */
.v11-hangar-sb {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 0 0 8px;
  padding: 6px 8px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(22, 34, 62, 0.80), rgba(36, 26, 16, 0.56));
  border: 1px solid rgba(255, 209, 102, 0.34);
}
.v11-hsb-lbl {
  font: 800 10px/1 var(--font-mono, ui-monospace, monospace);
  letter-spacing: 0.7px;
  text-transform: uppercase;
  color: #ffd982;
  margin-right: 2px;
}
.v11-hsb-btn {
  min-height: 36px;
  min-width: 44px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid rgba(255, 209, 102, 0.45);
  background: rgba(255, 209, 102, 0.14);
  color: #fff3cf;
  font: 700 11.5px/1 var(--font-mono, ui-monospace, monospace);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.12s, background 0.14s, border-color 0.14s;
}
.v11-hsb-btn:hover { background: rgba(255, 209, 102, 0.28); border-color: #ffd166; color: #fff; }
.v11-hsb-btn.accent {
  margin-left: auto;
  border-color: rgba(110, 231, 255, 0.42);
  background: rgba(110, 231, 255, 0.14);
  color: #d6f4ff;
}
.v11-hsb-btn.v11-pop { transform: scale(1.07); }
body.touch-ui .v11-hsb-btn { min-height: 44px; min-width: 44px; }
@media (pointer: coarse), (max-width: 1180px) {
  .v11-hsb-btn { min-height: 44px; min-width: 44px; }
}
`;
    document.head.appendChild(st);
  }

  // --- Safe Runtime Hooks & Observers --------------------------------------
  function _refreshVisibleSurfaces() {
    try {
      if (typeof surface !== 'undefined' && surface?.active) {
        if (typeof renderSurfaceHud === 'function') renderSurfaceHud();
        applySurfaceHudFog(surface);
      }
    } catch {}
    try {
      const codexEl = document.getElementById('codex');
      if (codexEl && !codexEl.classList.contains('hidden')) {
        enhanceCodexSummary(codexEl);
        const fp = codexEl.querySelector('.codex-fact');
        if (fp && !fp.classList.contains('hidden') && _lastCodexFactBody) {
          enhanceCodexFactPanel(_lastCodexFactBody, fp);
        }
      }
    } catch {}
  }

  function _installRuntimeHooks() {
    if (_hooksInstalled || typeof window === 'undefined') return;
    _hooksInstalled = true;
    _ensureStyles();

    // 1. Wrap CodexUI.prototype.render & showFact safely (idempotent with direct integrator hooks)
    if (typeof CodexUI !== 'undefined' && CodexUI.prototype && !CodexUI.prototype._v11FogWrapped) {
      CodexUI.prototype._v11FogWrapped = true;
      const origRender = CodexUI.prototype.render;
      if (typeof origRender === 'function') {
        CodexUI.prototype.render = function (...args) {
          const r = origRender.apply(this, args);
          try { enhanceCodexSummary(this.el); } catch {}
          return r;
        };
      }
      const origShowFact = CodexUI.prototype.showFact;
      if (typeof origShowFact === 'function') {
        CodexUI.prototype.showFact = function (entry, ...rest) {
          const r = origShowFact.apply(this, [entry, ...rest]);
          try {
            if (entry?.bodyId && this.factPanel) enhanceCodexFactPanel(entry.bodyId, this.factPanel);
          } catch {}
          return r;
        };
      }
    }

    // 2. Listen to landmark scan & planet experiment events to award first-discovery bounty + XP
    window.addEventListener('sso:landmark-scan', (e) => {
      const d = e?.detail;
      if (!d || !d.bodyId) return;
      if (d.isNew) {
        markFeatureDiscovered(d.bodyId, d.featId || d.name, {
          name: d.name,
          kind: d.kind,
          callerPaid: true
        });
      } else {
        applySurfaceHudFog();
      }
    });

    window.addEventListener('sso:planet-act', (e) => {
      const d = e?.detail;
      if (!d || !d.bodyId || !d.actId) return;
      markExperimentDiscovered(d.bodyId, d.actId, {
        label: d.label,
        callerPaid: !!d.firstTime,
        markCompleted: true,
        via: 'interact'
      });
    });

    // 3. Lightweight MutationObservers for #surf-landmarks, #surf-experiments, #compass-track, #hangar
    if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      const bindDomObservers = () => {
        // Observe #surface-hud checklist & compass updates (zero polling!)
        const shud = document.getElementById('surface-hud');
        if (shud && !_surfaceObserver) {
          let scheduled = false;
          _surfaceObserver = new MutationObserver(() => {
            if (scheduled) return;
            scheduled = true;
            Promise.resolve().then(() => {
              scheduled = false;
              applySurfaceHudFog();
            });
          });
          _surfaceObserver.observe(shud, { childList: true, subtree: true });
        }

        // Observe #compass-track rebuilds to keep compass markers masked
        const ctrack = document.getElementById('compass-track');
        if (ctrack && !ctrack._v11Observed) {
          ctrack._v11Observed = true;
          const cObs = new MutationObserver(() => {
            applyCompassFog();
            try { cObs.takeRecords(); } catch {}
          });
          cObs.observe(ctrack, { childList: true });
        }

        // Observe #surf-prompt rebuilds to keep proximity prompt masked for unexplored sites
        const sprompt = document.getElementById('surf-prompt');
        if (sprompt && !_promptObserver) {
          _promptObserver = new MutationObserver(() => {
            applyContextPromptFog();
            try { _promptObserver.takeRecords(); } catch {}
          });
          _promptObserver.observe(sprompt, { childList: true });
        }

        // Observe #codex opening in case CodexUI was constructed before script load
        const codexEl = document.getElementById('codex');
        if (codexEl && !_codexObserver) {
          _codexObserver = new MutationObserver(() => {
            if (!codexEl.classList.contains('hidden')) enhanceCodexSummary(codexEl);
          });
          _codexObserver.observe(codexEl, { attributes: true, attributeFilter: ['class'] });
        }

        // Enhance #hangar customizer view with Sandbox Currency strip
        const hangarEl = document.getElementById('hangar');
        if (hangarEl && !_hangarObserver) {
          enhanceHangarSandbox(hangarEl);
          _hangarObserver = new MutationObserver(() => {
            if (!hangarEl.classList.contains('hidden')) enhanceHangarSandbox(hangarEl);
          });
          _hangarObserver.observe(hangarEl, { attributes: true, attributeFilter: ['class'] });
        }
      };

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(bindDomObservers, 0), { once: true });
      } else {
        setTimeout(bindDomObservers, 0);
      }
    }
  }

  if (typeof window !== 'undefined') {
    _installRuntimeHooks();
  }

  const api = {
    EXPERIMENT_CATALOG,
    LANDMARK_BOUNTY,
    EXPERIMENT_BOUNTY,
    getFeatureKey,
    getSensorClass,
    getDirectionalHint,
    isEducatorRevealAll,
    setEducatorRevealAll,
    isFeatureDiscovered,
    isLandmarkDiscovered: isFeatureDiscovered,
    isExperimentDiscovered,
    isExperimentCompleted,
    isSignatureDiscovered,
    isWorldVisited,
    isJustRevealed,
    markFeatureDiscovered,
    markExperimentDiscovered,
    grantSandboxCurrency,
    formatUnchartedLandmark,
    formatUnchartedExperiment,
    maskCompassLabel,
    maskContextPromptLabel,
    getWorldExperiments,
    getWorldDiscoveryStats,
    getGlobalDiscoverySummary,
    renderWorldLandmarksLedger,
    renderGlobalExplorerBar,
    enhanceCodexFactPanel,
    enhanceCodexSummary,
    enhanceHangarSandbox,
    applySurfaceHudFog,
    applyCompassFog,
    applyContextPromptFog
  };

  if (typeof window !== 'undefined') window.DiscoveryFog = api;
  return api;
})();
