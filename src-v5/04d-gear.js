// ============================================================================
// 04d-gear.js — Hangar gear upgrades bought with crystals. Cheap, starter
// friendly, and each one has an effect you can feel right away.
// Kept apart from CATALOG so gift pods never hand out gear.
// ============================================================================
const GEAR_CATALOG = [
  { id: 'turbo', name: 'Hover-Rover Turbo', cost: 12, tag: 'ROVER', desc: 'Rover top speed +35% and a stronger boost.' },
  { id: 'telephoto', name: 'Deep-Space Telephoto Lens', cost: 15, tag: 'PHOTO', desc: 'Telescope reaches 1.8x farther and locks on faster.' },
  { id: 'afterburner', name: 'Ion Afterburner', cost: 18, tag: 'SHIP', desc: 'Boost lasts longer, recharges faster, flies faster.' },
  { id: 'geyserJets', name: 'Geyser-Jump Thrusters', cost: 12, tag: 'SUIT', desc: 'Geysers, vents and dust devils launch you 40% higher; stronger jetpack.' },
  { id: 'sweeper', name: 'Magnetic Sample Sweeper', cost: 10, tag: 'MAGNET', desc: 'Pulls crystals, samples and comet shards from twice as far.' }
];

function hasGear(id) {
  return !!(SAVE.gear && SAVE.gear[id]);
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
  persistSave();
  return 'bought';
}

// Gameplay numbers that gear modifies, in one place.
function gearTuning() {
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
