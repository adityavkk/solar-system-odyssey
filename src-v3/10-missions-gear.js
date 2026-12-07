// ============================================================================
// 10-missions-gear.js — v3 Dynamic Active Mission Tracker + Functional
// Upgradeable Gear in the Hangar (starter-friendly, visibly & mechanically felt!)
// ============================================================================

const GEAR_UPGRADES = [
  {
    id: 'roverTurbo',
    name: 'Hover-Rover Turbo',
    icon: '🏎️',
    desc: 'Supercharged mag-pods & plasma boost jets for faster surface cruising and wider drifts.',
    costs: [15, 35],
    tierLabels: ['+35% Speed · Gold Jets', '+65% Speed · Max Drift']
  },
  {
    id: 'telephoto',
    name: 'Deep-Space Telephoto',
    icon: '🔭',
    desc: 'Chin-mounted optical turret increases photo capture range, lock speed & crystal bonus.',
    costs: [15, 35],
    tierLabels: ['+60% Range · +5 Crystals', '+120% Range · +10 Crystals']
  },
  {
    id: 'afterburner',
    name: 'Ion Afterburner',
    icon: '⚡',
    desc: 'Upgraded nacelle rings deliver hotter boost speed, longer burn & faster recharge.',
    costs: [20, 40],
    tierLabels: ['+25% Boost · 2.6s Burn', '+45% Boost · 3.2s Burn']
  },
  {
    id: 'geyserJets',
    name: 'Geyser-Jump Thrusters',
    icon: '🚀',
    desc: 'Gimbaled EVA nozzles multiply cryovolcano & thermal updraft launch height and jetpack climb.',
    costs: [15, 30],
    tierLabels: ['+28% Launch · Fast Climb', '+55% Launch · High Orbit']
  },
  {
    id: 'magnetSweeper',
    name: 'Magnetic Sample Sweeper',
    icon: '🧲',
    desc: 'Wide-arc tractor field pulls cosmic dust clusters, comet tail ice shards & surface cores.',
    costs: [15, 30],
    tierLabels: ['2.0× Pull Radius', '3.0× Pull Radius']
  }
];

function getGearLevel(id) {
  return clamp(Number(SAVE.gear?.[id] || 0), 0, 2);
}

function getGearBonus(stat) {
  const rt = getGearLevel('roverTurbo');
  const tp = getGearLevel('telephoto');
  const ab = getGearLevel('afterburner');
  const gj = getGearLevel('geyserJets');
  const ms = getGearLevel('magnetSweeper');
  switch (stat) {
    case 'roverSpeed': return rt === 2 ? 1.65 : rt === 1 ? 1.35 : 1.0;
    case 'telephotoRange': return tp === 2 ? 2.2 : tp === 1 ? 1.6 : 1.0;
    case 'telephotoTime': return tp === 2 ? 0.48 : tp === 1 ? 0.68 : 1.0;
    case 'telephotoBonus': return tp === 2 ? 10 : tp === 1 ? 5 : 0;
    case 'boostMult': return ab === 2 ? 2.35 : ab === 1 ? 2.05 : 1.72;
    case 'boostDur': return ab === 2 ? 3.2 : ab === 1 ? 2.6 : 2.0;
    case 'boostCD': return ab === 2 ? 1.0 : ab === 1 ? 1.6 : 2.3;
    case 'geyserMult': return gj === 2 ? 1.55 : gj === 1 ? 1.28 : 1.0;
    case 'jetClimb': return gj === 2 ? 10.0 : gj === 1 ? 8.2 : 6.6;
    case 'magnetMult': return ms === 2 ? 3.0 : ms === 1 ? 2.0 : 1.0;
    default: return 1.0;
  }
}

function buyGearUpgrade(id) {
  const def = GEAR_UPGRADES.find(g => g.id === id);
  if (!def) return { ok: false, reason: 'unknown' };
  const lvl = getGearLevel(id);
  if (lvl >= def.costs.length) return { ok: false, reason: 'max' };
  const cost = def.costs[lvl];
  if ((SAVE.crystals || 0) < cost) return { ok: false, reason: 'crystals', cost };
  SAVE.crystals -= cost;
  SAVE.gear = SAVE.gear || {};
  SAVE.gear[id] = lvl + 1;
  persistSave();
  return { ok: true, def, level: lvl + 1, cost };
}

// ============================================================================
// Dynamic Active Mission System (1 clean mission at a time, auto-rotating!)
// ============================================================================
const ACTIVE_MISSION_POOL = [
  { id: 'photo_earth', icon: '◎', title: 'Capture Earth’s real photo', hint: 'Press T / PHOTO near Earth', targetBody: 'earth', kind: 'photo', goal: 1, reward: 15 },
  { id: 'mars_rover_olympus', icon: '🏎️', title: 'Rover to Olympus Mons on Mars', hint: 'Land on Mars, press V for Rover & scan Olympus Mons', targetBody: 'mars', featureId: 'olympus', kind: 'rover_scan', goal: 1, reward: 25 },
  { id: 'assist_any', icon: '↻', title: 'Gravity-assist past a planet', hint: 'Skim sideways through a golden arc in manual flight', targetBody: 'jupiter', kind: 'assist', goal: 1, reward: 20 },
  { id: 'probe_jupiter', icon: '📡', title: 'Drop a probe into Jupiter', hint: 'Land on Jupiter’s cloud deck & press P / PROBE', targetBody: 'jupiter', kind: 'probe', goal: 1, reward: 25 },
  { id: 'geyser_europa', icon: '💨', title: 'Ride an Europa ice geyser', hint: 'Step or drive into an erupting plume on Europa', targetBody: 'europa', kind: 'geyser', goal: 1, reward: 20 },
  { id: 'photo_saturn', icon: '🪐', title: 'Capture Saturn’s real photo', hint: 'Fly near Saturn and press T / PHOTO', targetBody: 'saturn', kind: 'photo', goal: 1, reward: 20 },
  { id: 'probe_saturn', icon: '📡', title: 'Drop a probe into Saturn', hint: 'Launch a deep probe from Saturn’s observation deck', targetBody: 'saturn', kind: 'probe', goal: 1, reward: 25 },
  { id: 'comet_tail_3', icon: '☄️', title: 'Scoop 3 Halley’s Comet shards', hint: 'Surf through Halley’s glowing blue ion tail', targetBody: 'comet', kind: 'comet_shards', goal: 3, reward: 25 },
  { id: 'mars_devil', icon: '🌪️', title: 'Ride a Martian Dust Devil', hint: 'Drive or walk into a swirling vortex on Mars', targetBody: 'mars', kind: 'dust_devil', goal: 1, reward: 20 },
  { id: 'probe_neptune', icon: '💎', title: 'Drop a probe into Neptune', hint: 'Reach the deep diamond-rain layer on Neptune', targetBody: 'neptune', kind: 'probe', goal: 1, reward: 25 },
  { id: 'scan_kraken', icon: '🌊', title: 'Scan Titan’s Kraken Mare sea', hint: 'Land on Titan and scan the liquid methane shore', targetBody: 'titan', featureId: 'kraken', kind: 'scan', goal: 1, reward: 20 },
  { id: 'thermal_venus', icon: '🔥', title: 'Ride a thermal vent on Venus', hint: 'Catch a hot volcanic updraft on Venus', targetBody: 'venus', kind: 'thermal', goal: 1, reward: 20 },
  { id: 'geyser_pluto', icon: '🤍', title: 'Ride a geyser on Pluto', hint: 'Leap off Wright Mons cryovolcano on Pluto', targetBody: 'pluto', kind: 'geyser', goal: 1, reward: 20 },
  { id: 'probe_sun', icon: '☀️', title: 'Drop a probe into the Sun', hint: 'Sample the million-degree corona from Parker deck', targetBody: 'sun', kind: 'probe', goal: 1, reward: 30 }
];

class MissionManager {
  constructor() {
    this.completedTimer = 0;
    this.justCompleted = null;
    this._lastRenderKey = '';
    this._ensureState();
  }

  _ensureState() {
    if (!SAVE.missionState || typeof SAVE.missionState !== 'object') {
      SAVE.missionState = { idx: 0, progress: 0, done: {}, completedCount: 0 };
    }
    this.state = SAVE.missionState;
    if (!this.state.done) this.state.done = {};
    // Pick first unfinished mission if current is already completed via prior state
    if (this.current && this._alreadySatisfied(this.current) && !this.justCompleted) {
      this._advance(false);
    }
  }

  _alreadySatisfied(m) {
    if (!m) return false;
    if (this.state.done[m.id]) return true;
    if (m.kind === 'photo' && SAVE.photos?.[m.targetBody]) return true;
    if (m.kind === 'scan' && m.featureId && SAVE.scannedLandmarks?.[m.targetBody]?.[m.featureId]) return true;
    return false;
  }

  get current() {
    const idx = ((this.state.idx || 0) % ACTIVE_MISSION_POOL.length + ACTIVE_MISSION_POOL.length) % ACTIVE_MISSION_POOL.length;
    return ACTIVE_MISSION_POOL[idx];
  }

  _advance(wrapRepeatable = true) {
    const n = ACTIVE_MISSION_POOL.length;
    const start = (this.state.idx || 0);
    for (let step = 1; step <= n; step++) {
      const i = (start + step) % n;
      if (!this._alreadySatisfied(ACTIVE_MISSION_POOL[i])) {
        this.state.idx = i;
        this.state.progress = 0;
        this._lastRenderKey = '';
        return;
      }
    }
    if (wrapRepeatable) {
      // All 14 curated missions cleared: clear repeatable flags and keep rotating fun objectives!
      this.state.done = {};
      this.state.idx = (start + 1) % n;
      this.state.progress = 0;
      this._lastRenderKey = '';
    }
  }

  skip() {
    this.justCompleted = null;
    this.completedTimer = 0;
    this.state.idx = ((this.state.idx || 0) + 1) % ACTIVE_MISSION_POOL.length;
    this.state.progress = 0;
    this._lastRenderKey = '';
    persistSave();
    this.render();
  }

  report(kind, data = {}) {
    if (this.justCompleted) return false;
    const m = this.current;
    if (!m) return false;
    let inc = 0;
    if (m.kind === 'photo' && kind === 'photo' && data.bodyId === m.targetBody) inc = 1;
    else if (m.kind === 'rover_scan' && kind === 'scan' && data.bodyId === m.targetBody && (!m.featureId || data.featureId === m.featureId)) inc = 1;
    else if (m.kind === 'scan' && kind === 'scan' && data.bodyId === m.targetBody && (!m.featureId || data.featureId === m.featureId)) inc = 1;
    else if (m.kind === 'assist' && kind === 'assist') inc = 1;
    else if (m.kind === 'probe' && kind === 'probe' && data.bodyId === m.targetBody) inc = 1;
    else if (m.kind === 'geyser' && kind === 'geyser' && data.bodyId === m.targetBody) inc = 1;
    else if (m.kind === 'thermal' && kind === 'thermal' && data.bodyId === m.targetBody) inc = 1;
    else if (m.kind === 'dust_devil' && kind === 'dust_devil') inc = 1;
    else if (m.kind === 'comet_shards' && kind === 'comet_shards') inc = data.count || 1;

    if (inc <= 0) return false;
    this.state.progress = Math.min(m.goal, (this.state.progress || 0) + inc);
    if (this.state.progress >= m.goal) {
      this._complete(m);
      return true;
    }
    persistSave();
    this._lastRenderKey = '';
    this.render();
    return false;
  }

  _complete(m) {
    this.state.done[m.id] = true;
    this.state.completedCount = (this.state.completedCount || 0) + 1;
    SAVE.crystals = (SAVE.crystals || 0) + m.reward;
    SAVE.stars = (SAVE.stars || 0) + 1;
    this.justCompleted = m;
    this.completedTimer = 2.6;
    this._lastRenderKey = '';
    persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();
    if (typeof audio !== 'undefined') audio.fanfare();
    if (typeof showBanner === 'function') {
      showBanner(`<b>Mission Complete:</b> ${m.title} · <b>+${m.reward} Star Crystals!</b>`, 3.6);
    }
    this.render();
  }

  update(dt) {
    if (this.completedTimer > 0) {
      this.completedTimer -= dt;
      if (this.completedTimer <= 0) {
        this.justCompleted = null;
        this._advance(true);
        persistSave();
        this.render();
      }
    }
  }

  render() {
    const el = document.getElementById('mission-tracker');
    if (!el) return;
    const m = this.justCompleted || this.current;
    if (!m) return;
    const done = !!this.justCompleted;
    const prog = done ? m.goal : (this.state.progress || 0);
    const pct = clamp(prog / Math.max(1, m.goal), 0, 1);
    const key = `${m.id}:${prog}:${done ? 1 : 0}`;
    if (key === this._lastRenderKey) return;
    this._lastRenderKey = key;
    el.classList.toggle('done', done);
    const titleEl = el.querySelector('.mt-title');
    const hintEl = el.querySelector('.mt-hint');
    const progEl = el.querySelector('.mt-prog');
    const rewEl = el.querySelector('.mt-rew');
    const barEl = el.querySelector('.mt-bar-fill');
    const iconEl = el.querySelector('.mt-icon');
    if (iconEl) iconEl.textContent = done ? '✓' : m.icon;
    if (titleEl) titleEl.textContent = done ? `Complete! ${m.title}` : m.title;
    if (hintEl) hintEl.textContent = done ? `+${m.reward} Star Crystals awarded` : m.hint;
    if (progEl) progEl.textContent = m.goal > 1 ? `${prog}/${m.goal}` : (done ? 'DONE' : 'ACTIVE');
    if (rewEl) rewEl.textContent = `+${m.reward}`;
    if (barEl) barEl.style.transform = `scaleX(${pct.toFixed(3)})`;
  }
}
