// ============================================================================
// 04e-progression.js — Solar System Odyssey v11 RPG Progression Spine
//   - 5 Explorer Ranks across Levels 1–20 (gentle zero-grind XP curve)
//   - 5 Hardware Upgrade Pillars × 4 Tiers (Mk.I Stock -> Mk.IV Master = 1,625 ◆)
//   - Legacy SAVE.gear migration + retroactive XP calculation for existing saves
//   - Unified RPGProgression.tuning() capability/multiplier bag (always composed
//     multiplicatively with EngineConfig.v[param] — never mutates EngineConfig.v)
//   - Transient non-blocking #v11-levelup-toast & sandbox currency grant helper
// ============================================================================

const RPGProgression = (() => {
  const MAX_LEVEL = 20;

  // 5 Explorer Ranks spanning Levels 1–20
  const RANKS = [
    { id: 'cadet',      minLevel: 1,  maxLevel: 3,  name: 'Orbital Cadet',         icon: '✦', color: '#7fe9ff' },
    { id: 'scout',      minLevel: 4,  maxLevel: 7,  name: 'Helio Scout',           icon: '◈', color: '#5ae6a8' },
    { id: 'pathfinder', minLevel: 8,  maxLevel: 12, name: 'Deep-Space Pathfinder', icon: '❖', color: '#a78bfa' },
    { id: 'pioneer',    minLevel: 13, maxLevel: 16, name: 'Planetary Pioneer',     icon: '✧', color: '#ffb84d' },
    { id: 'legend',     minLevel: 17, maxLevel: 20, name: 'Solar Odyssey Legend',  icon: '☀', color: '#ffd24a' }
  ];

  // Gentle XP delta required to advance from level L to L+1 (L = 1..19)
  function xpForLevel(L) {
    const lv = Math.floor(Number(L) || 0);
    if (lv < 1 || lv >= MAX_LEVEL) return 0;
    return Math.round(80 + 45 * (lv - 1) + 12 * Math.pow(lv - 1, 1.6));
  }

  // Cumulative total XP thresholds for Levels 1..20 (index 1 = 0 XP, index 2 = 80 XP, ...)
  const LEVEL_THRESHOLDS = [0, 0];
  for (let lv = 1; lv < MAX_LEVEL; lv++) {
    LEVEL_THRESHOLDS[lv + 1] = LEVEL_THRESHOLDS[lv] + xpForLevel(lv);
  }

  function cumulativeXpForLevel(level) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    return LEVEL_THRESHOLDS[lv];
  }

  function rankForLevel(level) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    for (let i = 0; i < RANKS.length; i++) {
      if (lv >= RANKS[i].minLevel && lv <= RANKS[i].maxLevel) return RANKS[i];
    }
    return RANKS[RANKS.length - 1];
  }

  // 5 Hardware Pillars × 4 Tiers (Mk.I Stock free + Mk.II / Mk.III / Mk.IV = 1,625 ◆ total)
  const UPGRADE_PILLARS = [
    {
      id: 'ship',
      name: 'Starship Propulsion & Slipstream',
      label: 'Starship Propulsion & Slipstream',
      shortName: 'Starship',
      tag: 'SHIP',
      icon: '🚀',
      accent: '#55e2ff',
      subject: 'ship',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Ion Frigate', cost: 0,
          summary: 'Reliable orbital frigate propulsion with standard afterburner & capacitor.',
          desc: 'Reliable orbital frigate propulsion with standard afterburner & capacitor.',
          perks: ['Standard Ion Afterburner (2.25×)', '0.70s Overdrive lock']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Vector Afterburner', cost: 35,
          summary: 'Tap-Shift vector-snap drift cancel, faster 0.45s Overdrive lock & rapid capacitor recharge.',
          desc: 'Tap-Shift vector-snap drift cancel, faster 0.45s Overdrive lock & rapid capacitor recharge.',
          perks: ['Tap-Shift vector-snap drift cancel', 'Faster Overdrive lock (0.45s)', 'Faster cap recharge & 2.70× boost']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Slipstream Plasma Foil', cost: 95,
          summary: 'Skimming atmospheres, rings or comet tails refills capacitor to 100%; Oberth slingshot grants free 3.5s Golden Overdrive.',
          desc: 'Skimming atmospheres, rings or comet tails refills capacitor to 100%; Oberth slingshot grants free 3.5s Golden Overdrive.',
          perks: ['Atmosphere / ring / comet-tail 100% cap refill', 'Oberth slingshot grants free 3.5s Golden Overdrive', '2.95× plasma afterburner']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Alcubierre Harmonic Core', cost: 210,
          summary: '45% faster warp spool, 2.5s relativistic glide carry out of warp & Stage 3 deep-space Hyper-Cruise (>3 AU).',
          desc: '45% faster warp spool, 2.5s relativistic glide carry out of warp & Stage 3 deep-space Hyper-Cruise (>3 AU).',
          perks: ['45% faster warp spool', '2.5s relativistic glide carry out of warp', 'Stage 3 deep-space Hyper-Cruise (>3 AU)']
        }
      ]
    },
    {
      id: 'rover',
      name: 'Hover-Rover Repulsor Rig',
      label: 'Hover-Rover Repulsor Rig',
      shortName: 'Hover-Rover',
      tag: 'ROVER',
      icon: '🚗',
      accent: '#ffb84d',
      subject: 'rover',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Hover-Rover', cost: 0,
          summary: 'All-terrain planetary hover-buggy with low-G suspension and drift boost.',
          desc: 'All-terrain planetary hover-buggy with low-G suspension and drift boost.',
          perks: ['Hover suspension & power-slide', 'Single-stage Drift-Surge']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Repulsor Turbo Kit', cost: 30,
          summary: 'Dual-stage Drift-Charge (Cyan → Gold → Supernova White) plus +30% acceleration & boost authority.',
          desc: 'Dual-stage Drift-Charge (Cyan → Gold → Supernova White) plus +30% acceleration & boost authority.',
          perks: ['Dual-stage Drift-Charge (Cyan → Gold → White)', '+30% acceleration & boost authority', '+35% top cruise speed']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Aero-Hop & Slope Carver', cost: 85,
          summary: 'Mid-air ventral repulsor kick across craters plus downslope landing momentum conversion.',
          desc: 'Mid-air ventral repulsor kick across craters plus downslope landing momentum conversion.',
          perks: ['Mid-air ventral repulsor hop across craters', 'Downslope landing momentum boost', 'Enhanced high-speed hover carving']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Graviton Nomad Cruiser', cost: 185,
          summary: 'Smooth boulder-gliding cushion, wide magnetic sample wake & holographic terrain contour glow.',
          desc: 'Smooth boulder-gliding cushion, wide magnetic sample wake & holographic terrain contour glow.',
          perks: ['Smooth boulder-gliding graviton cushion', 'Wide 14m magnetic sample wake', 'Holographic terrain contour glow']
        }
      ]
    },
    {
      id: 'suit',
      name: 'EVA Exo-Suit & PLSS Jetpack',
      label: 'EVA Exo-Suit & PLSS Jetpack',
      shortName: 'EVA Suit',
      tag: 'SUIT',
      icon: '🧑‍🚀',
      accent: '#5ae6a8',
      subject: 'astronaut',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Artemis EVA Suit', cost: 0,
          summary: 'Pressurized planetary exploration rig with baseline PLSS thrusters.',
          desc: 'Pressurized planetary exploration rig with baseline PLSS thrusters.',
          perks: ['Standard PLSS jetpack (6.2 lift)', 'Low-G coyote jump']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Geyser-Glide Thrusters', cost: 30,
          summary: 'Athletic horizontal glide boost (+35% forward air-speed, 8.2 lift) plus 1.4× updraft & geyser launch.',
          desc: 'Athletic horizontal glide boost (+35% forward air-speed, 8.2 lift) plus 1.4× updraft & geyser launch.',
          perks: ['+35% horizontal jet-glide speed', 'Upgraded 8.2 PLSS thruster lift', '1.4× geyser, vent & dust-devil launch']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Aero-Winglet & Shock-Boots', cost: 85,
          summary: 'Deployable zero-fuel holographic glider wings at jump apex plus 0.18s timed touchdown rebound hops (1.25× arc).',
          desc: 'Deployable zero-fuel holographic glider wings at jump apex plus 0.18s timed touchdown rebound hops (1.25× arc).',
          perks: ['Hold Jump in descent for zero-fuel glider wings', '0.18s timed touchdown rebound hops (1.25× arc)', 'Agile low-G aerial steering']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Quantum Horizon Exo-Rig', cost: 190,
          summary: 'Automatic zero-impact hover cushion on any high drop plus directional 3D air-dash on Shift or double-tap jump.',
          desc: 'Automatic zero-impact hover cushion on any high drop plus directional 3D air-dash on Shift or double-tap jump.',
          perks: ['Auto zero-impact hover cushion on high drops', 'Directional 3D air-dash (Shift / double-tap Jump)', 'Peak 9.5 PLSS lift & 1.50× glide']
        }
      ]
    },
    {
      id: 'science',
      name: 'Deep-Space Science & Resonance Array',
      label: 'Deep-Space Science & Resonance Array',
      shortName: 'Science Array',
      tag: 'SCIENCE',
      icon: '🔭',
      accent: '#a78bfa',
      subject: 'ship',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Sensor Suite', cost: 0,
          summary: 'Baseline optical telescope, D-Scan transceiver and sample collector.',
          desc: 'Baseline optical telescope, D-Scan transceiver and sample collector.',
          perks: ['Standard telescope & D-Scan (2.4s CD)', '13u space / 4.2m surface magnet']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Telephoto & Sweeper Array', cost: 35,
          summary: '1.8× telescope reach, 0.6× frame lock, double crystal/sample magnet (24u space / 8.5m surface) & 1.4× Visor speed.',
          desc: '1.8× telescope reach, 0.6× frame lock, double crystal/sample magnet (24u space / 8.5m surface) & 1.4× Visor speed.',
          perks: ['1.8× telescope reach & 0.6× fast lock', 'Double magnet (24u space / 8.5m surface)', '1.4× Field Analysis Visor lock speed']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Multi-Spectrum Resonance Dish', cost: 95,
          summary: 'Faster D-Scan (1.4s CD) pre-tagging landmarks plus Seismic Thumper erupts hidden subterranean crystal veins (+12 ◆!).',
          desc: 'Faster D-Scan (1.4s CD) pre-tagging landmarks plus Seismic Thumper erupts hidden subterranean crystal veins (+12 ◆!).',
          perks: ['Rapid 1.4s D-Scan cooldown', 'Seismic Thumper erupts +12 ◆ crystal veins', '2.2× telescope reach & 28u space magnet']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Quantum Interferometer', cost: 200,
          summary: 'Core Drills fire dual-beam extraction revealing a bonus Deep-Mantle insight & +50% crystal yield plus extreme telescope standoff lock.',
          desc: 'Core Drills fire dual-beam extraction revealing a bonus Deep-Mantle insight & +50% crystal yield plus extreme telescope standoff lock.',
          perks: ['Dual-beam Core Drill (+50% yield + Deep-Mantle insight)', 'Extreme 3.2× telescope standoff lock (0.4× frame)', '34u space / 12.5m surface magnet & 2.0× Visor']
        }
      ]
    },
    {
      id: 'drone',
      name: 'Companion Drone & Outpost Network',
      label: 'Companion Drone & Outpost Network',
      shortName: 'Drone & Base',
      tag: 'DRONE',
      icon: '🛰',
      accent: '#38f2ff',
      subject: 'drone',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Manual Scout Drone', cost: 0,
          summary: 'Standard EVA aerial scout drone and baseline planetary outpost relay.',
          desc: 'Standard EVA aerial scout drone and baseline planetary outpost relay.',
          perks: ['Manual aerial reconnaissance', '40 ◆ outpost Solar yield cap']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Autonomous Wingman Drone', cost: 40,
          summary: 'Extended drone range, auto-highlights nearest unexplored landmark/event & faster flight.',
          desc: 'Extended drone range, auto-highlights nearest unexplored landmark/event & faster flight.',
          perks: ['+45% drone altitude range & +30% speed', 'Auto-highlights nearest unexplored landmark', '10m aerial sample pickup']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Harvester Wingman & Relay', cost: 100,
          summary: 'Wide 22m autonomous sample/crystal vacuum plus doubled outpost Solar yield cap (80 ◆).',
          desc: 'Wide 22m autonomous sample/crystal vacuum plus doubled outpost Solar yield cap (80 ◆).',
          perks: ['Wide 22m autonomous sample vacuum', 'Doubled outpost Solar yield cap (80 ◆)', '+75% drone range & +45% flight speed']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Deep-Space Escort & Colonies', cost: 210,
          summary: 'Miniature space wingman escort vacuuming orbital shards (+50% crystal magnet & orbital scoop bonus).',
          desc: 'Miniature space wingman escort vacuuming orbital shards (+50% crystal magnet & orbital scoop bonus).',
          perks: ['Miniature 3D space wingman escort', '+50% space crystal & comet shard magnet', 'Orbital scoop bonus & 26m surface vacuum']
        }
      ]
    }
  ];

  const PILLAR_MAP = {};
  for (let i = 0; i < UPGRADE_PILLARS.length; i++) {
    PILLAR_MAP[UPGRADE_PILLARS[i].id] = UPGRADE_PILLARS[i];
  }

  function _saveRef(overrideSave) {
    if (overrideSave && typeof overrideSave === 'object') return overrideSave;
    return (typeof SAVE !== 'undefined' && SAVE) ? SAVE : null;
  }

  function _clampTier(n) {
    const v = Math.floor(Number(n) || 1);
    return v < 1 ? 1 : v > 4 ? 4 : v;
  }

  function _levelForXP(xp) {
    const total = Math.max(0, Math.floor(Number(xp) || 0));
    let lv = 1;
    for (let i = 2; i <= MAX_LEVEL; i++) {
      if (total >= LEVEL_THRESHOLDS[i]) lv = i;
      else break;
    }
    return lv;
  }

  function _computeRetroactiveXP(s) {
    if (!s || typeof s !== 'object') return 0;
    let total = 0;
    if (s.scannedLandmarks && typeof s.scannedLandmarks === 'object') {
      for (const bodyLog of Object.values(s.scannedLandmarks)) {
        if (bodyLog && typeof bodyLog === 'object') {
          for (const done of Object.values(bodyLog)) if (done) total += 30;
        }
      }
    }
    if (s.worldStamps && typeof s.worldStamps === 'object') {
      for (const st of Object.values(s.worldStamps)) {
        if (!st || typeof st !== 'object') continue;
        if (st.complete) total += 120;
        if (st.quiz) total += 45;
      }
    }
    if (s.quizDone && typeof s.quizDone === 'object') {
      for (const qLog of Object.values(s.quizDone)) {
        if (qLog && typeof qLog === 'object') {
          for (const ok of Object.values(qLog)) if (ok) total += 10;
        }
      }
    }
    if (s.scannedSigs && typeof s.scannedSigs === 'object') {
      for (const ok of Object.values(s.scannedSigs)) if (ok) total += 65;
    }
    if (s.photos && typeof s.photos === 'object') {
      for (const ok of Object.values(s.photos)) if (ok) total += 25;
    }
    if (s.routeMedals && typeof s.routeMedals === 'object') {
      const mXp = { gold: 50, silver: 35, bronze: 20 };
      for (const bLog of Object.values(s.routeMedals)) {
        if (!bLog || typeof bLog !== 'object') continue;
        for (const rec of Object.values(bLog)) {
          if (rec && rec.medal) total += mXp[rec.medal] || 20;
        }
      }
    }
    if (s.coresDrilled && typeof s.coresDrilled === 'object') {
      for (const ok of Object.values(s.coresDrilled)) if (ok) total += 25;
    }
    if (s.seismicDone && typeof s.seismicDone === 'object') {
      for (const ok of Object.values(s.seismicDone)) if (ok) total += 25;
    }
    if (Array.isArray(s.missionsDone)) {
      total += s.missionsDone.length * 30;
    }
    return total;
  }

  function _syncLegacyGearFromUpgrades(s) {
    if (!s || !s.upgrades) return false;
    s.gear = s.gear || {};
    let changed = false;
    const ensureFlag = (key, cond) => {
      if (cond && !s.gear[key]) { s.gear[key] = true; changed = true; }
    };
    ensureFlag('afterburner', (s.upgrades.ship || 1) >= 2);
    ensureFlag('turbo', (s.upgrades.rover || 1) >= 2);
    ensureFlag('geyserJets', (s.upgrades.suit || 1) >= 2);
    ensureFlag('telephoto', (s.upgrades.science || 1) >= 2);
    ensureFlag('sweeper', (s.upgrades.science || 1) >= 2);
    return changed;
  }

  function ensureMigrated(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (!s) return false;
    let changed = false;

    if (!s.upgrades || typeof s.upgrades !== 'object') {
      s.upgrades = { ship: 1, rover: 1, suit: 1, science: 1, drone: 1 };
      changed = true;
    }
    for (const p of UPGRADE_PILLARS) {
      const cur = _clampTier(s.upgrades[p.id]);
      if (s.upgrades[p.id] !== cur) { s.upgrades[p.id] = cur; changed = true; }
    }

    if (!s.cores || typeof s.cores !== 'object') {
      s.cores = { ship: 'apex', rover: 'drifter', suit: 'glider' };
      changed = true;
    } else {
      if (!s.cores.ship) { s.cores.ship = 'apex'; changed = true; }
      if (!s.cores.rover) { s.cores.rover = 'drifter'; changed = true; }
      if (!s.cores.suit) { s.cores.suit = 'glider'; changed = true; }
    }

    if (!s.unlockedCores || typeof s.unlockedCores !== 'object') {
      s.unlockedCores = { ship: ['apex'], rover: ['drifter'], suit: ['glider'] };
      changed = true;
    } else {
      if (!Array.isArray(s.unlockedCores.ship) || !s.unlockedCores.ship.length) { s.unlockedCores.ship = ['apex']; changed = true; }
      if (!Array.isArray(s.unlockedCores.rover) || !s.unlockedCores.rover.length) { s.unlockedCores.rover = ['drifter']; changed = true; }
      if (!Array.isArray(s.unlockedCores.suit) || !s.unlockedCores.suit.length) { s.unlockedCores.suit = ['glider']; changed = true; }
    }

    if (!s.relics || typeof s.relics !== 'object' || Array.isArray(s.relics)) {
      s.relics = {};
      changed = true;
    }
    if (!Array.isArray(s.equippedRelics)) {
      s.equippedRelics = [];
      changed = true;
    }
    if (typeof s.educatorRevealAll !== 'boolean') {
      s.educatorRevealAll = !!s.educatorRevealAll;
      changed = true;
    }

    // Legacy SAVE.gear -> SAVE.upgrades migration (idempotent)
    const g = s.gear || {};
    if (g.afterburner && s.upgrades.ship < 2) { s.upgrades.ship = 2; changed = true; }
    if (g.turbo && s.upgrades.rover < 2) { s.upgrades.rover = 2; changed = true; }
    if (g.geyserJets && s.upgrades.suit < 2) { s.upgrades.suit = 2; changed = true; }
    if ((g.telephoto || g.sweeper) && s.upgrades.science < 2) { s.upgrades.science = 2; changed = true; }

    // Keep legacy SAVE.gear flags synced from SAVE.upgrades
    if (_syncLegacyGearFromUpgrades(s)) changed = true;

    // Retroactive XP computation for pre-v11 saves that already have discoveries (runs once per save)
    const rawXp = Number(s.xp);
    if (!Number.isFinite(rawXp) || rawXp < 0) {
      s.xp = 0;
      changed = true;
    }
    if (!s._v11Migrated) {
      if (s.xp === 0) {
        const retro = _computeRetroactiveXP(s);
        if (retro > 0) {
          s.xp = retro;
          changed = true;
        }
      }
      s._v11Migrated = true;
    }
    const computedLv = _levelForXP(s.xp);
    if (s.rankLevel !== computedLv) {
      s.rankLevel = computedLv;
      changed = true;
    }

    if (changed && !overrideSave && typeof persistSave === 'function') {
      persistSave();
    }
    return changed;
  }

  function getPillar(pillarId) {
    return PILLAR_MAP[pillarId] || null;
  }

  function getTier(pillarId) {
    const s = _saveRef();
    if (!s) return 1;
    if (!s.upgrades || typeof s.upgrades[pillarId] !== 'number') ensureMigrated(s);
    return _clampTier(s.upgrades?.[pillarId] ?? 1);
  }

  function getTierDef(pillarId, tier) {
    const pillar = PILLAR_MAP[pillarId];
    if (!pillar) return null;
    const t = tier === undefined || tier === null ? getTier(pillarId) : _clampTier(tier);
    return pillar.tiers[t - 1] || null;
  }

  function getNextTierDef(pillarId) {
    const pillar = PILLAR_MAP[pillarId];
    if (!pillar) return null;
    const cur = getTier(pillarId);
    if (cur >= 4) return null;
    return pillar.tiers[cur] || null;
  }

  function canAffordUpgrade(pillarId) {
    const s = _saveRef();
    if (!s) return false;
    const next = getNextTierDef(pillarId);
    if (!next) return false;
    return (Number(s.crystals) || 0) >= next.cost;
  }

  function hasAnyAffordableUpgrade() {
    for (let i = 0; i < UPGRADE_PILLARS.length; i++) {
      if (canAffordUpgrade(UPGRADE_PILLARS[i].id)) return true;
    }
    return false;
  }

  function _syncCurrencyAndPipUI() {
    const s = _saveRef();
    if (!s || typeof document === 'undefined') return;
    const cr = String(s.crystals || 0);
    const st = String(s.stars || 0);
    const setById = (id, val) => {
      const el = document.getElementById(id);
      if (el && el.textContent !== val) el.textContent = val;
    };
    setById('crystal-count', cr);
    setById('hangar-crystals', cr);
    setById('stat-crystals', cr);
    setById('star-count', st);
    setById('stat-stars', st);

    const canBuy = hasAnyAffordableUpgrade();
    const gearBtn = document.getElementById('btn-hud-gear');
    if (gearBtn) gearBtn.classList.toggle('has-upgrade', canBuy);
    const homeHangarBtn = document.getElementById('btn-hangar');
    if (homeHangarBtn) homeHangarBtn.classList.toggle('has-upgrade', canBuy);

    if (typeof updateHudReadouts === 'function') {
      try { updateHudReadouts(); } catch {}
    }
  }

  function _dispatch(name, detail) {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch {}
    }
  }

  function purchaseUpgrade(pillarId) {
    const s = _saveRef();
    const pillar = PILLAR_MAP[pillarId];
    if (!s || !pillar) return { ok: false, reason: 'invalid_pillar' };
    ensureMigrated(s);
    const cur = getTier(pillarId);
    if (cur >= 4) return { ok: false, reason: 'max_tier', tier: cur, pillar };
    const next = pillar.tiers[cur];
    if (!next) return { ok: false, reason: 'max_tier', tier: cur, pillar };
    const bal = Number(s.crystals) || 0;
    if (bal < next.cost) {
      return { ok: false, reason: 'insufficient_crystals', tier: cur, cost: next.cost, balance: bal, pillar };
    }

    s.crystals = bal - next.cost;
    s.upgrades[pillarId] = next.tier;
    _syncLegacyGearFromUpgrades(s);
    if (typeof persistSave === 'function') persistSave();

    // Live hardware sync (3D visuals & surface magnet)
    try {
      if (typeof ship !== 'undefined' && ship && typeof ship.build === 'function' && (pillarId === 'ship' || pillarId === 'science')) {
        ship.build(s.look);
      }
      if (typeof surface !== 'undefined' && surface && surface.active) {
        surface.magnetR = tuning().surfMagnet;
      }
    } catch {}

    try {
      if (typeof audio !== 'undefined' && audio) {
        if (typeof audio.upgradeInstall === 'function') audio.upgradeInstall(pillarId, next.tier);
        else audio.triumph?.();
      }
    } catch {}

    _syncCurrencyAndPipUI();
    _dispatch('sso:upgrade-changed', { pillarId, tier: next.tier, pillar, def: next, cost: next.cost });
    return { ok: true, tier: next.tier, pillar, def: next, cost: next.cost };
  }

  function getLevelInfo(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (s && typeof s.xp !== 'number') ensureMigrated(s);
    const xp = Math.max(0, Math.floor(Number(s?.xp) || 0));
    const level = _levelForXP(xp);
    const curLevelXp = LEVEL_THRESHOLDS[level];
    const isMax = level >= MAX_LEVEL;
    const nextLevelXp = isMax ? curLevelXp : LEVEL_THRESHOLDS[level + 1];
    const span = Math.max(1, nextLevelXp - curLevelXp);
    const pct = isMax ? 1 : Math.max(0, Math.min(1, (xp - curLevelXp) / span));
    const rank = rankForLevel(level);
    return {
      level,
      xp,
      curLevelXp,
      nextLevelXp,
      xpInLevel: xp - curLevelXp,
      xpNeeded: isMax ? 0 : (nextLevelXp - curLevelXp),
      pct,
      rank,
      isMax
    };
  }

  // Sleek transient non-blocking level-up toast (#v11-levelup-toast)
  let _toastTimer = 0;
  function _ensureToastStyle() {
    if (typeof document === 'undefined' || document.getElementById('v11-levelup-style')) return;
    const st = document.createElement('style');
    st.id = 'v11-levelup-style';
    st.textContent = `
#v11-levelup-toast{position:fixed;left:50%;top:calc(112px + var(--safe-t,0px));transform:translate(-50%,-10px) scale(.96);z-index:72;
  display:flex;align-items:center;gap:10px;padding:9px 16px;border-radius:999px;pointer-events:none;opacity:0;
  background:linear-gradient(135deg,rgba(10,22,46,.94),rgba(6,14,32,.96));
  border:1px solid rgba(255,210,74,.62);color:#f2f9ff;
  box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 24px rgba(110,231,255,.26);
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
  font:600 13px/1.2 Fredoka,system-ui,-apple-system,sans-serif;
  transition:opacity .26s ease,transform .32s cubic-bezier(.2,.9,.3,1.2)}
#v11-levelup-toast.show{opacity:1;transform:translate(-50%,0) scale(1)}
#v11-levelup-toast .lu-ico{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle,rgba(255,214,102,.32),rgba(110,231,255,.12));
  border:1px solid var(--lu-col,#ffd24a);color:var(--lu-col,#ffd24a);font-size:15px}
#v11-levelup-toast .lu-meta{display:flex;flex-direction:column;gap:1px}
#v11-levelup-toast .lu-k{font:700 10px/1 ui-monospace,SFMono-Regular,monospace;letter-spacing:.9px;text-transform:uppercase;color:var(--lu-col,#ffd24a)}
#v11-levelup-toast .lu-v{font-size:13.5px;font-weight:700;color:#fff;white-space:nowrap}
#v11-levelup-toast .lu-v em{font-style:normal;color:#9fd8ff;font-weight:600;margin-left:6px;font-size:12px}
body.reduced-motion #v11-levelup-toast{transition:opacity .15s ease;transform:translate(-50%,0) scale(1)}
@media (prefers-reduced-motion:reduce){#v11-levelup-toast{transition:opacity .15s ease;transform:translate(-50%,0) scale(1)}}
`;
    document.head.appendChild(st);
  }

  function _showLevelUpToast(info, rankChanged) {
    if (typeof document === 'undefined' || !document.body) return;
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    if (ec?.bannerFreq === 'off') return;
    if (typeof PowersOfTen !== 'undefined' && PowersOfTen?.active) return;
    if (typeof CameraDirector !== 'undefined' && CameraDirector?.busy) return;
    _ensureToastStyle();
    let el = document.getElementById('v11-levelup-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v11-levelup-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    const r = info.rank;
    el.style.setProperty('--lu-col', r.color || '#ffd24a');
    // Dynamically sit cleanly below #banner (and #compass) so zero overlap ever occurs on Desktop or iPad!
    let topPx = 152;
    try {
      const bn = document.getElementById('banner');
      if (bn && !bn.classList.contains('hidden')) {
        const br = bn.getBoundingClientRect();
        if (br.height > 0 && br.bottom > 0) topPx = Math.max(topPx, Math.ceil(br.bottom + 14));
      }
      const cmp = document.getElementById('compass');
      if (cmp && !cmp.classList.contains('hidden')) {
        const cr = cmp.getBoundingClientRect();
        if (cr.height > 0 && cr.bottom > 0) topPx = Math.max(topPx, Math.ceil(cr.bottom + 54));
      }
    } catch {}
    el.style.top = `${topPx}px`;
    el.innerHTML =
      `<span class="lu-ico" aria-hidden="true">${r.icon}</span>` +
      `<span class="lu-meta">` +
        `<span class="lu-k">${rankChanged ? 'NEW EXPLORER RANK' : 'LEVEL UP'} · LV ${info.level}</span>` +
        `<span class="lu-v">${r.name}${info.isMax ? '<em>MAX RANK</em>' : ''}</span>` +
      `</span>`;
    clearTimeout(_toastTimer);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    _toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3800);
  }

  function awardXP(amount, reason = '') {
    const s = _saveRef();
    const delta = Math.round(Number(amount) || 0);
    if (!s || delta <= 0) {
      const info = getLevelInfo(s);
      return { xp: info.xp, prevLevel: info.level, level: info.level, leveledUp: false, info };
    }
    ensureMigrated(s);
    const prev = getLevelInfo(s);
    s.xp = Math.max(0, Math.round((Number(s.xp) || 0) + delta));
    const next = getLevelInfo(s);
    s.rankLevel = next.level;
    if (typeof persistSave === 'function') persistSave();

    const leveledUp = next.level > prev.level;
    const rankChanged = next.rank.id !== prev.rank.id;
    _dispatch('sso:xp-changed', { amount: delta, reason, prev, next, leveledUp, rankChanged });

    if (leveledUp) {
      try { audio?.levelUp?.(next.level); } catch {}
      _showLevelUpToast(next, rankChanged);
      _dispatch('sso:level-up', { level: next.level, prevLevel: prev.level, rank: next.rank, prevRank: prev.rank, rankChanged, reason });
    }
    return { xp: s.xp, prevLevel: prev.level, level: next.level, leveledUp, rankChanged, info: next };
  }

  // Unified RPG feel & capability bag — always compose BASE * RPG * EngineConfig.v[param]
  function tuning() {
    const shipTier = getTier('ship');
    const roverTier = getTier('rover');
    const suitTier = getTier('suit');
    const scienceTier = getTier('science');
    const droneTier = getTier('drone');

    const baseSpaceMagnet = [0, 13, 24, 28, 34][scienceTier];
    const baseShardMagnet = [0, 3.4, 7.0, 8.5, 10.5][scienceTier];
    const escortMagMul = droneTier >= 4 ? 1.5 : 1.0;

    return {
      shipTier,
      roverTier,
      suitTier,
      scienceTier,
      droneTier,

      // Ship Propulsion & Slipstream
      boostMul: [0, 2.25, 2.70, 2.95, 3.20][shipTier],
      boostDur: [0, 0.80, 1.10, 1.22, 1.35][shipTier],
      boostCD: [0, 0.55, 0.45, 0.40, 0.34][shipTier],
      capDrainMul: [0, 1.00, 0.73, 0.65, 0.58][shipTier],
      capRegenMul: [0, 1.00, 1.46, 1.65, 1.85][shipTier],
      overdriveDelay: [0, 0.70, 0.45, 0.40, 0.35][shipTier],
      vectorSnap: shipTier >= 2,
      slipstreamRefill: shipTier >= 3,
      oberthFreeOverdriveDur: shipTier >= 3 ? 3.5 : 0,
      warpSpoolMul: shipTier >= 4 ? 0.55 : 1.0,
      warpExitCarry: shipTier >= 4 ? 2.5 : 0,
      hyperCruise: shipTier >= 4,

      // Hover-Rover Repulsor Rig
      roverTopMul: [0, 1.00, 1.35, 1.45, 1.55][roverTier],
      roverAccelMul: [0, 1.00, 1.30, 1.38, 1.48][roverTier],
      roverBoostMul: [0, 1.35, 1.65, 1.75, 1.90][roverTier],
      roverDualDrift: roverTier >= 2,
      roverMidAirHop: roverTier >= 3,
      roverSlopeCarve: roverTier >= 3,
      roverGraviton: roverTier >= 4,

      // EVA Exo-Suit & PLSS Jetpack
      jetLift: [0, 6.2, 8.2, 8.8, 9.5][suitTier],
      jetGlideMul: [0, 1.00, 1.35, 1.42, 1.50][suitTier],
      updraftMul: [0, 1.00, 1.40, 1.45, 1.50][suitTier],
      wingGlider: suitTier >= 3,
      reboundHop: suitTier >= 3,
      hoverCushion: suitTier >= 4,
      airDash: suitTier >= 4,

      // Deep-Space Science & Resonance Array
      scopeRange: [0, 1.0, 1.8, 2.2, 3.2][scienceTier],
      scopeSpeed: [0, 1.0, 1.67, 2.0, 2.5][scienceTier],
      scopeHold: [0, 1.0, 0.60, 0.50, 0.40][scienceTier],
      visorSpeedMul: [0, 1.0, 1.4, 1.65, 2.0][scienceTier],
      spaceMagnet: Math.round(baseSpaceMagnet * escortMagMul * 10) / 10,
      shardMagnet: Math.round(baseShardMagnet * escortMagMul * 10) / 10,
      surfMagnet: [0, 4.2, 8.5, 10.5, 12.5][scienceTier],
      dscanCdMul: [0, 1.00, 0.85, 0.5833, 0.45][scienceTier],
      seismicVein: scienceTier >= 3,
      dualCoreDrill: scienceTier >= 4,

      // Companion Drone & Outpost Network
      droneRangeMul: [0, 1.00, 1.45, 1.75, 2.10][droneTier],
      droneSpeedMul: [0, 1.00, 1.30, 1.45, 1.65][droneTier],
      droneAutoHighlight: droneTier >= 2,
      droneMagnet: [0, 0, 10, 22, 26][droneTier],
      outpostSolarCap: droneTier >= 3 ? 80 : 40,
      spaceEscort: droneTier >= 4,
      orbitalScoopBonus: droneTier >= 4 ? 1.5 : 1.0
    };
  }

  function grantSandboxCurrency({ crystals = 0, stars = 0, xp = 0 } = {}) {
    const s = _saveRef();
    if (!s) return { crystals: 0, stars: 0, xp: 0, level: 1, rank: RANKS[0] };
    ensureMigrated(s);
    const dCr = Number.isFinite(Number(crystals)) ? Math.round(Number(crystals)) : 0;
    const dSt = Number.isFinite(Number(stars)) ? Math.round(Number(stars)) : 0;
    const dXp = Number.isFinite(Number(xp)) ? Math.round(Number(xp)) : 0;

    if (dCr !== 0) s.crystals = Math.max(0, (Number(s.crystals) || 0) + dCr);
    if (dSt !== 0) s.stars = Math.max(0, (Number(s.stars) || 0) + dSt);
    if (dXp > 0) {
      awardXP(dXp, 'sandbox');
    } else if (dXp < 0) {
      s.xp = Math.max(0, (Number(s.xp) || 0) + dXp);
      s.rankLevel = _levelForXP(s.xp);
    }

    if (typeof persistSave === 'function') persistSave();
    _syncCurrencyAndPipUI();
    if (typeof updateHomeStats === 'function') {
      try { updateHomeStats(); } catch {}
    }

    const levelInfo = getLevelInfo(s);
    const result = {
      crystals: s.crystals,
      stars: s.stars,
      xp: s.xp,
      level: levelInfo.level,
      rank: levelInfo.rank
    };
    _dispatch('sso:currency-granted', { granted: { crystals: dCr, stars: dSt, xp: dXp }, ...result, levelInfo });
    return result;
  }

  const api = {
    UPGRADE_PILLARS,
    RANKS,
    xpForLevel,
    cumulativeXpForLevel,
    getPillar,
    ensureMigrated,
    getTier,
    getTierDef,
    getNextTierDef,
    canAffordUpgrade,
    purchaseUpgrade,
    hasAnyAffordableUpgrade,
    getLevelInfo,
    awardXP,
    tuning,
    grantSandboxCurrency
  };

  // Run idempotent migration immediately at module load if SAVE already exists
  try {
    if (typeof SAVE !== 'undefined' && SAVE) ensureMigrated(SAVE);
  } catch {}

  return api;
})();

if (typeof window !== 'undefined') {
  window.RPGProgression = RPGProgression;
}
