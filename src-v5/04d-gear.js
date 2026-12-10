// ============================================================================
// 04d-gear.js — Hangar gear upgrades bought with crystals. Kept 100%
// backward-compatible while delegating seamlessly to RPGProgression (04e)
// and SAVE.upgrades so all existing callers automatically benefit from
// Mk.I–Mk.IV hardware upgrades.
// Kept apart from CATALOG so gift pods never hand out gear.
// ============================================================================
const GEAR_CATALOG = [
  { id: 'turbo', name: 'Hover-Rover Turbo', cost: 12, tag: 'ROVER', pillar: 'rover', desc: 'Rover top speed +35% and a stronger boost.' },
  { id: 'telephoto', name: 'Deep-Space Telephoto Lens', cost: 15, tag: 'PHOTO', pillar: 'science', desc: 'Telescope reaches 1.8x farther and locks on faster.' },
  { id: 'afterburner', name: 'Ion Afterburner', cost: 18, tag: 'SHIP', pillar: 'ship', desc: 'Boost lasts longer, recharges faster, flies faster.' },
  { id: 'geyserJets', name: 'Geyser-Jump Thrusters', cost: 12, tag: 'SUIT', pillar: 'suit', desc: 'Geysers, vents and dust devils launch you 40% higher; stronger jetpack.' },
  { id: 'sweeper', name: 'Magnetic Sample Sweeper', cost: 10, tag: 'MAGNET', pillar: 'science', desc: 'Pulls crystals, samples and comet shards from twice as far.' }
];

const LEGACY_GEAR_PILLAR_MAP = {
  turbo: 'rover',
  telephoto: 'science',
  afterburner: 'ship',
  geyserJets: 'suit',
  sweeper: 'science'
};

function hasGear(id) {
  if (typeof SAVE !== 'undefined' && SAVE?.gear && SAVE.gear[id]) return true;
  const pillar = LEGACY_GEAR_PILLAR_MAP[id];
  if (pillar) {
    const rpg = typeof RPGProgression !== 'undefined'
      ? RPGProgression
      : (typeof window !== 'undefined' ? window.RPGProgression : null);
    if (rpg && typeof rpg.getTier === 'function') {
      return rpg.getTier(pillar) >= 2;
    }
    if (typeof SAVE !== 'undefined' && SAVE?.upgrades && (SAVE.upgrades[pillar] || 1) >= 2) {
      return true;
    }
  }
  return false;
}

// Returns 'bought' | 'owned' | 'poor'.
function buyGear(id) {
  const g = GEAR_CATALOG.find(x => x.id === id);
  if (!g) return 'poor';
  if (hasGear(id)) return 'owned';
  if ((SAVE.crystals || 0) < g.cost) return 'poor';
  SAVE.crystals -= g.cost;
  SAVE.gear = SAVE.gear || {};
  SAVE.gear[id] = true;
  const pillar = LEGACY_GEAR_PILLAR_MAP[id];
  if (pillar) {
    SAVE.upgrades = SAVE.upgrades || { ship: 1, rover: 1, suit: 1, science: 1, drone: 1 };
    if ((SAVE.upgrades[pillar] || 1) < 2) SAVE.upgrades[pillar] = 2;
    const rpg = typeof RPGProgression !== 'undefined'
      ? RPGProgression
      : (typeof window !== 'undefined' ? window.RPGProgression : null);
    rpg?.ensureMigrated?.();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try { window.dispatchEvent(new CustomEvent('sso:upgrade-changed', { detail: { pillarId: pillar, tier: SAVE.upgrades[pillar] } })); } catch {}
    }
  }
  persistSave();
  return 'bought';
}

// Gameplay numbers that gear & RPG hardware upgrades modify, in one place.
function gearTuning() {
  const rpg = typeof RPGProgression !== 'undefined'
    ? RPGProgression
    : (typeof window !== 'undefined' ? window.RPGProgression : null);
  if (rpg && typeof rpg.tuning === 'function') {
    const t = rpg.tuning();
    return Object.assign({}, t, {
      boostDur: hasGear('afterburner') ? Math.max(t.boostDur, 1.10) : t.boostDur,
      boostCD: hasGear('afterburner') ? Math.min(t.boostCD, 0.45) : t.boostCD,
      boostMul: hasGear('afterburner') ? Math.max(t.boostMul, 2.70) : t.boostMul,
      scopeRange: hasGear('telephoto') ? Math.max(t.scopeRange, 1.8) : t.scopeRange,
      scopeHold: hasGear('telephoto') ? Math.min(t.scopeHold, 0.6) : t.scopeHold,
      spaceMagnet: hasGear('sweeper') ? Math.max(t.spaceMagnet, 24) : t.spaceMagnet,
      shardMagnet: hasGear('sweeper') ? Math.max(t.shardMagnet, 7) : t.shardMagnet,
      jetLift: hasGear('geyserJets') ? Math.max(t.jetLift, 8.2) : t.jetLift
    });
  }
  return {
    boostDur: hasGear('afterburner') ? 1.10 : 0.80,
    boostCD: hasGear('afterburner') ? 0.45 : 0.55,
    boostMul: hasGear('afterburner') ? 2.70 : 2.25,
    scopeRange: hasGear('telephoto') ? 1.8 : 1,
    scopeHold: hasGear('telephoto') ? 0.6 : 1,
    spaceMagnet: hasGear('sweeper') ? 24 : 13,
    shardMagnet: hasGear('sweeper') ? 7 : 3.4,
    jetLift: hasGear('geyserJets') ? 8.2 : 6.2
  };
}

function renderGearTab(itemsEl, onBuy) {
  itemsEl.innerHTML = '';
  for (const g of GEAR_CATALOG) {
    const owned = hasGear(g.id);
    const afford = (SAVE.crystals || 0) >= g.cost;
    const btn = document.createElement('button');
    btn.className = 'item gear-item' + (owned ? ' on' : '') + (!owned && !afford ? ' poor' : '');
    btn.innerHTML = `<span class="gear-tag">${g.tag}</span><span class="il">${g.name}</span>` +
      `<span class="gear-desc">${g.desc}</span>` +
      `<span class="gear-cost">${owned ? 'Installed' : g.cost + ' crystals'}</span>`;
    btn.addEventListener('click', () => {
      const r = buyGear(g.id);
      onBuy(g, r);
      if (r === 'poor') { btn.classList.remove('shake'); btn.offsetWidth; btn.classList.add('shake'); }
    });
    itemsEl.appendChild(btn);
  }
}
