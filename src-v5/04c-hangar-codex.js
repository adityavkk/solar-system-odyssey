// ============================================================================
// Aerospace Hangar UI — Sleek Obsidian-Glass Engineering Bay, 5-Pillar
// Functional Upgrades with Live 3D Hardware Demonstrations, Elevated Pure
// Cosmetics & Educator/Sandbox Drawer.
// ============================================================================
function paintSwatch(el, cat, item) {
  el.textContent = '';
  el.style.background = '';
  el.classList.remove('emoji', 'glyph', 'prism');
  const hex = c => '#' + (Number(c) || 0).toString(16).padStart(6, '0');
  if (cat === 'suit' || cat === 'visor') {
    if (item.prism) {
      el.classList.add('prism');
      el.style.background = 'linear-gradient(135deg,#6ee7ff,#a378ff,#ff7ec8,#ffd24a,#52de97)';
    } else if (item.trim != null && cat === 'suit') {
      el.style.background = `linear-gradient(135deg, ${hex(item.color)} 68%, ${hex(item.trim)} 68%)`;
    } else {
      el.style.background = `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.45), transparent 55%), ${hex(item.color)}`;
    }
  } else if (cat === 'hull') {
    if (item.prism) {
      el.classList.add('prism');
      el.style.background = 'linear-gradient(135deg,#4f46b8,#6ee7ff,#c872ff,#ffd24a)';
    } else {
      const sCol = item.stripe != null ? hex(item.stripe) : hex(item.accent);
      el.style.background = `linear-gradient(135deg, ${hex(item.color)} 52%, ${hex(item.accent)} 52%, ${hex(item.accent)} 82%, ${sCol} 82%)`;
    }
  } else if (cat === 'thruster') {
    if (item.prism) el.classList.add('prism');
    el.style.background = `linear-gradient(90deg, ${(item.colors || [0x55d8ff, 0xffffff]).map(hex).join(', ')})`;
  } else {
    el.textContent = item.glyph || item.emoji || '◈';
    el.classList.add('glyph');
  }
}

const HANGAR_CAMERA_PRESETS = {
  all: {
    focus: 'all', anchor: 'bay', fov: 46,
    posOffset: [6.4, 2.85, 9.8], lookOffset: [1.55, 0.65, -0.75],
    dockPosOffset: [6.4, 2.85, 9.8], dockLookOffset: [1.55, 0.65, -0.55]
  },
  ship: {
    focus: 'ship', anchor: 'ship', fov: 43,
    posOffset: [5.25, 2.38, 7.05], lookOffset: [1.02, 0.56, -0.72],
    dockPosOffset: [5.25, 2.38, 7.05], dockLookOffset: [1.02, 0.56, -0.72]
  },
  rover: {
    focus: 'rover', anchor: 'rover', fov: 42,
    posOffset: [4.45, 2.35, 6.20], lookOffset: [1.35, 0.72, -0.95],
    dockPosOffset: [1.65, 2.30, 7.95], dockLookOffset: [-1.45, 0.67, 0.80]
  },
  astronaut: {
    focus: 'astronaut', anchor: 'astronaut', fov: 41,
    posOffset: [2.85, 1.58, 4.15], lookOffset: [0.95, 0.96, -0.65],
    dockPosOffset: [5.75, 1.63, 5.55], dockLookOffset: [3.85, 1.01, 0.75]
  },
  drone: {
    focus: 'drone', anchor: 'ship', fov: 42,
    posOffset: [4.60, 2.45, 6.20], lookOffset: [1.45, 1.15, -1.00],
    dockPosOffset: [4.60, 2.45, 6.20], dockLookOffset: [1.45, 1.15, -1.00]
  }
};

const HANGAR_FALLBACK_PILLARS = [
  {
    id: 'ship', name: 'Starship Propulsion', short: 'Propulsion', icon: '🚀', focus: 'ship',
    legacyGear: 'afterburner',
    tiers: [
      { tier: 1, title: 'Ion Core Drive', cost: 0, feel: 'Balanced sublight cruise, inertial drift & warp drive.', visual: 'Twin outboard ion nacelles + core drive.', audio: 'Clean twin-ion sublight hum.' },
      { tier: 2, title: 'Vector Afterburner', cost: 18, feel: '+25% boost thrust, longer burn & 45% faster capacitor regen.', visual: 'Articulated gold thrust-vectoring petals flaring on throttle + gold collars.', audio: 'Harmonic afterburner ignition & vector hiss.' },
      { tier: 3, title: 'Plasma Rail Overdrive', cost: 38, feel: 'Extended Stage 2 Overdrive window & +35% Oberth slingshot boost.', visual: 'Glowing cyan-gold wing plasma rails & enlarged Fresnel bow shock-cone.', audio: 'Supersonic plasma crack resonance on overdrive.' },
      { tier: 4, title: 'Annular Warp Field', cost: 72, feel: 'Peak cruise authority, rapid warp spool & elastic zero-drag boost.', visual: 'Counter-rotating aft holo-field warp rings & luminous dorsal conduits.', audio: 'Deep resonant warp-field chord & shimmer tail.' }
    ]
  },
  {
    id: 'rover', name: 'Hover-Rover Rig', short: 'Hover-Rover', icon: '🛞', focus: 'rover',
    legacyGear: 'turbo',
    tiers: [
      { tier: 1, title: 'Standard Hover Chassis', cost: 0, feel: 'Responsive low-G drift, jump & pad terrain leveling.', visual: 'Quad articulated hover pods & rotating radar dish.', audio: 'Steady magnetic pad levitation hum.' },
      { tier: 2, title: 'Supernova Drift-Turbo', cost: 14, feel: '+32% speed + dual-stage Cyan→Gold→Supernova White drift surge (1.85×).', visual: 'Flared gold turbo nozzles, swept aero spoiler & white-hot drift sparks.', audio: 'Rising dual-tier drift charge & Supernova burst.' },
      { tier: 3, title: 'Ventral Repulsor Rig', cost: 34, feel: 'Mid-air Spacebar repulsor hop + downhill landing momentum boost.', visual: 'Articulated hover outrigger trusses, side winglets & belly repulsor ring.', audio: 'Crisp ventral repulsor pulse & slingshot whoosh.' },
      { tier: 4, title: 'Graviton Wake Chassis', cost: 68, feel: '+66% speed, cushioned boulder glide & 12.5m magnetic sample wake.', visual: 'Illuminated roll-cage arch, spinning LiDAR mast & quad graviton pads.', audio: 'Silky graviton cushion hum & lock chimes.' }
    ]
  },
  {
    id: 'suit', name: 'EVA Exo-Suit', short: 'EVA Suit', icon: '🧑‍🚀', focus: 'astronaut',
    legacyGear: 'geyserJets',
    tiers: [
      { tier: 1, title: 'Artemis EVA Chassis', cost: 0, feel: 'Multi-G adaptive gait, dual headlamps & baseline PLSS jetpack.', visual: 'Woven ripstop pressure suit & PLSS life-support pack.', audio: 'Authentic pressurized suit foley & soft jetpack.' },
      { tier: 2, title: 'Twin PLSS Gold Boosters', cost: 14, feel: '+40% geyser & vent launch height + stronger sustained EVA lift.', visual: 'Twin angled brushed-gold PLSS auxiliary booster pods & secondary plumes.', audio: 'Rich dual-chamber thruster roar & crisp RCS puffs.' },
      { tier: 3, title: 'Holo-Glider & Shock-Boots', cost: 34, feel: 'Controlled low-G holographic glide & cushioned high-drop landings.', visual: 'Folding dorsal holographic glider wings that fan open + cobalt shock-boots.', audio: 'Shimmering aero-foil unfold chime & boot dampener.' },
      { tier: 4, title: 'Quantum Exo-Weave', cost: 68, feel: 'Swift planetary stride, extended hover endurance & plasma dash burst.', visual: 'Luminous quantum trim filaments & shimmering torso plasma dash aura.', audio: 'Ethereal quantum harmonic pulse on lift & dash.' }
    ]
  },
  {
    id: 'science', name: 'Science Array', short: 'Science', icon: '🔭', focus: 'ship',
    legacyGear: 'telephoto',
    tiers: [
      { tier: 1, title: 'Survey Optical Suite', cost: 0, feel: 'Baseline Space Telescope, D-Scan pulse & handheld field visor.', visual: 'Dorsal D-Scan ring emitter & optical bow sensor lens.', audio: 'Standard subspace ping & optical shutter click.' },
      { tier: 2, title: 'Telephoto & Sweeper Forks', cost: 15, feel: '1.8× telescope reach, faster lock & 2× crystal/sample magnetic sweep.', visual: 'Ventral chrome telephoto barrel & emerald bow magnetic collector forks.', audio: 'Crisp optical focus lock & crystal magnet arpeggio.' },
      { tier: 3, title: 'Resonance Subspace Dish', cost: 36, feel: 'Wider D-Scan sweep, faster landmark visor lock & bonus crystal yield.', visual: 'Articulated gold-foil ventral parabolic resonance dish + D-Scan wave.', audio: 'Deep resonant subspace sonar pulse with echo.' },
      { tier: 4, title: 'Wingtip Interferometer', cost: 72, feel: 'Maximum scan reach, rapid telescope capture & peak discovery bonuses.', visual: 'Wingtip interferometer pods projecting sweeping cyan calibration beams.', audio: 'Precision twin-beam interferometer chord.' }
    ]
  },
  {
    id: 'drone', name: 'Companion Drone', short: 'Drone', icon: '🛰️', focus: 'drone',
    legacyGear: 'sweeper',
    tiers: [
      { tier: 1, title: 'Micro-Probe Frame', cost: 0, feel: 'Shoulder-mounted EVA companion probe with basic ground light.', visual: 'Compact ceramic micro-probe with single cyan optic.', audio: 'Gentle companion hover chirp.' },
      { tier: 2, title: 'Escort Telemetry Wingman', cost: 15, feel: 'Flies wingman beside frigate & highlights nearby surface specimens.', visual: 'Miniature hovering wingman escort drone with downward searchlight cone.', audio: 'Friendly telemetry sonar pings & clean servo hum.' },
      { tier: 3, title: 'Gyro Recon Scout', cost: 36, feel: 'Extended scout flight range, faster assist & brighter terrain spot.', visual: 'Counter-rotating gyroscopic holo-ring & articulated side winglets.', audio: 'Harmonized dual-gyro synth shimmer during orbit.' },
      { tier: 4, title: 'Orbital Relay Sentinel', cost: 72, feel: 'Wide specimen tagging aura, maximum spotlight & bonus survey crystals.', visual: 'Golden-cyan orbital relay halo array & pulsing dual-core optic.', audio: 'Warm harmonic discovery triad on scan lock.' }
    ]
  }
];

const HANGAR_ROMAN = ['I', 'II', 'III', 'IV'];

function _hangarResolvePillars() {
  const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
  const raw = rp?.UPGRADE_PILLARS;
  const rawList = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
  const byId = new Map();
  for (const item of rawList) {
    if (!item) continue;
    const id = item.id === 'eva' ? 'suit' : item.id;
    if (id) byId.set(id, item);
  }
  return HANGAR_FALLBACK_PILLARS.map(fb => {
    const ext = byId.get(fb.id);
    if (!ext) return fb;
    const extTiers = Array.isArray(ext.tiers) ? ext.tiers : [];
    const tiers = fb.tiers.map((ft, idx) => {
      const et = extTiers[idx] || extTiers.find(x => (x?.tier ?? x?.mk) === ft.tier) || {};
      return {
        tier: ft.tier,
        title: et.title || et.name || ft.title,
        cost: Number.isFinite(et.cost) ? et.cost : ft.cost,
        feel: et.feel || et.summary || et.desc || ft.feel,
        visual: et.visual || et.visuals || ft.visual,
        audio: et.audio || et.sound || ft.audio
      };
    });
    return {
      id: fb.id,
      rawId: ext.id || fb.id,
      name: ext.name || ext.label || fb.name,
      short: ext.shortName || ext.short || fb.short,
      icon: ext.icon || fb.icon,
      accent: ext.accent || null,
      focus: ext.subject || ext.focus || fb.focus,
      legacyGear: fb.legacyGear,
      tiers
    };
  });
}

function _hangarGetLevelInfo() {
  const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
  if (rp && typeof rp.getLevelInfo === 'function') {
    const info = rp.getLevelInfo();
    if (info && typeof info === 'object') {
      const level = Number(info.level ?? info.rankLevel ?? 1) || 1;
      const rankObj = (info.rank && typeof info.rank === 'object') ? info.rank : null;
      const title = info.title || rankObj?.name || (typeof info.rank === 'string' ? info.rank : null) || info.rankTitle || info.name || `Explorer Lv.${level}`;
      const icon = rankObj?.icon || '✦';
      const color = rankObj?.color || '#6ee7ff';
      const xp = Number(info.xp ?? info.totalXp ?? 0) || 0;
      const nextXp = Number(info.nextLevelXp ?? info.nextXp ?? info.xpForNext ?? 0) || 0;
      const curXp = Number(info.xpInLevel ?? info.currentXp ?? info.progressXp ?? xp) || 0;
      const spanXp = Number(info.xpNeeded ?? info.spanXp ?? info.levelSpan ?? (nextXp > 0 ? nextXp : 100)) || 100;
      const rawPct = Number.isFinite(info.progress) ? info.progress : (Number.isFinite(info.pct) ? info.pct : (curXp / Math.max(1, spanXp)));
      const pct = clamp(rawPct <= 1 ? rawPct * 100 : rawPct, 0, 100);
      return { level, title, icon, color, xp, nextXp, pct };
    }
  }
  const stamps = typeof SAVE !== 'undefined' && SAVE?.worldStamps ? Object.keys(SAVE.worldStamps).length : 0;
  const xp = (typeof SAVE !== 'undefined' ? (Number(SAVE.xp) || 0) : 0) + (typeof SAVE !== 'undefined' ? (SAVE.stars || 0) * 25 : 0) + stamps * 60;
  const level = Math.max(1, Math.floor(xp / 180) + 1);
  const titles = ['Orbital Cadet', 'Helio Scout', 'Deep-Space Pathfinder', 'Planetary Pioneer', 'Solar Odyssey Legend'];
  const title = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 4))];
  const pct = ((xp % 180) / 180) * 100;
  return { level, title, icon: '✦', color: '#6ee7ff', xp, nextXp: level * 180, pct };
}

class HangarUI {
  constructor({ el, onChange, onLocked, onName, onDone, onGear, onUpgrade, onFocusChange, onDemoChange }) {
    this.el = el;
    this.onGear = onGear;
    this.onChange = onChange;
    this.onLocked = onLocked;
    this.onName = onName;
    this.onDone = onDone;
    this.onUpgrade = onUpgrade;
    this.onFocusChange = onFocusChange;
    this.onDemoChange = onDemoChange;

    this.mode = 'upgrades'; // upgrades | cosmetics | sandbox
    this.tab = 'hull';      // active cosmetic category
    this.selectedPillar = 'ship';
    this.previewTiers = {}; // pillarId -> tier 1..4 inspected
    this.activeFocus = 'all'; // all | ship | rover | astronaut | drone
    this.activeDemo = null;   // { pillar, tier } | null

    this._hydrateShell();
  }

  _hydrateShell() {
    const el = this.el;
    el.classList.add('hangar-v11');
    const prevName = el.querySelector('.hangar-name-input')?.value || '';
    el.innerHTML = `
      <div class="hv-header">
        <div class="hv-title-block">
          <div class="hv-eyebrow">ORBITAL FITTING BAY · DRAG TO ORBIT</div>
          <div class="hv-title-row">
            <h2 class="hangar-title hv-title">Aerospace Hangar</h2>
            <span class="hv-rank-badge" id="hv-rank-badge">
              <span class="hv-rank-lvl">LV.1</span>
              <span class="hv-rank-name">Orbital Cadet</span>
              <span class="hv-xp-bar"><i class="hv-xp-fill"></i></span>
            </span>
          </div>
        </div>
        <div class="hv-resources">
          <div class="hv-res-pill hv-stars" title="Explorer Stars"><span>★</span><b id="hangar-stars">0</b></div>
          <div class="hv-res-pill hv-crystals" title="Available Star Crystals"><span class="hv-gem">◆</span><b id="hangar-crystals">0</b></div>
        </div>
      </div>

      <div class="hv-toolbar">
        <div class="hv-callsign">
          <span class="hv-call-lbl">CMD</span>
          <input class="hangar-name-input hv-name-input" type="text" maxlength="14" placeholder="Pilot callsign" autocomplete="off" autocapitalize="words" spellcheck="false" />
        </div>
        <div class="hv-cam-switch" role="group" aria-label="3D Hangar Camera Subject">
          <button type="button" class="hv-cam-btn" data-focus="ship"><span>🚀</span><b>Ship</b></button>
          <button type="button" class="hv-cam-btn" data-focus="rover"><span>🛞</span><b>Rover</b></button>
          <button type="button" class="hv-cam-btn" data-focus="astronaut"><span>🧑‍🚀</span><b>Suit</b></button>
          <button type="button" class="hv-cam-btn on" data-focus="all"><span>🔭</span><b>All</b></button>
        </div>
      </div>

      <div class="hv-demo-strip hidden" id="hv-demo-strip">
        <span class="hv-demo-dot"></span>
        <span class="hv-demo-label">Live 3D Bench-Test</span>
        <button type="button" class="hv-demo-stop">Stop</button>
      </div>

      <div class="hv-modes hangar-tabs" role="tablist">
        <button type="button" class="hv-mode-btn on" data-mode="upgrades" role="tab"><span>⚙</span><b>Upgrades</b></button>
        <button type="button" class="hv-mode-btn" data-mode="cosmetics" role="tab"><span>✦</span><b>Cosmetics</b></button>
        <button type="button" class="hv-mode-btn hv-mode-sand" data-mode="sandbox" role="tab"><span>🧪</span><b>Sandbox</b></button>
      </div>

      <div class="hv-subtabs hidden" id="hv-subtabs"></div>
      <div class="hangar-items hv-body"></div>

      <div class="hv-footer">
        <button type="button" class="hv-foot-sand" title="Instant test crystals & XP for classrooms or demos">🧪 Educator / Sandbox</button>
        <button type="button" class="hangar-done hv-done-btn">Confirm Loadout</button>
      </div>
    `;

    this.tabsEl = el.querySelector('.hangar-tabs');
    this.subTabsEl = el.querySelector('#hv-subtabs');
    this.itemsEl = el.querySelector('.hangar-items');
    this.nameInput = el.querySelector('.hangar-name-input');
    this.doneBtn = el.querySelector('.hangar-done');
    this.demoStripEl = el.querySelector('#hv-demo-strip');
    this.demoLabelEl = el.querySelector('.hv-demo-label');
    this.footSandBtn = el.querySelector('.hv-foot-sand');
    this.camBtns = Array.from(el.querySelectorAll('.hv-cam-btn'));
    this.modeBtns = Array.from(el.querySelectorAll('.hv-mode-btn'));

    if (prevName) this.nameInput.value = prevName;

    this.doneBtn.addEventListener('click', () => this.onDone?.());
    this.el.querySelector('.hv-demo-stop').addEventListener('click', () => {
      this.setDemo(null);
      audio?.tick?.();
      this.render();
    });
    this.footSandBtn.addEventListener('click', () => {
      this.mode = this.mode === 'sandbox' ? 'upgrades' : 'sandbox';
      audio?.tick?.();
      this.render();
    });

    for (const btn of this.camBtns) {
      btn.addEventListener('click', () => {
        this.setFocus(btn.dataset.focus);
        audio?.tick?.();
        this.render();
      });
    }
    for (const btn of this.modeBtns) {
      btn.addEventListener('click', () => {
        this.mode = btn.dataset.mode;
        if (this.mode === 'cosmetics') {
          this.setDemo(null);
          const def = CATALOG[this.tab];
          if (def?.focus) this.setFocus(def.focus);
        } else if (this.mode === 'upgrades') {
          const p = _hangarResolvePillars().find(x => x.id === this.selectedPillar);
          if (p?.focus) this.setFocus(p.focus);
        }
        audio?.tick?.();
        this.render();
      });
    }

    // Build Pure Cosmetics sub-pills
    const cosOrder = ['hull', 'wings', 'thruster', 'suit', 'visor', 'hat'];
    for (const cat of cosOrder) {
      const def = CATALOG[cat];
      if (!def) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hv-sub-btn';
      b.dataset.cat = cat;
      b.innerHTML = `<span class="hv-si">${def.icon}</span><span>${def.label}</span>`;
      b.addEventListener('click', () => {
        this.tab = cat;
        this.setDemo(null);
        if (def.focus) this.setFocus(def.focus);
        audio?.tick?.();
        this.render();
      });
      this.subTabsEl.appendChild(b);
    }

    this.nameInput.addEventListener('input', () => {
      const clean = this.nameInput.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 14);
      SAVE.name = clean;
      this.onName?.(clean, true);
    });
    this.nameInput.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') this.nameInput.blur();
    });
  }

  setFocus(focus) {
    const valid = HANGAR_CAMERA_PRESETS[focus] ? focus : 'all';
    if (this.activeFocus !== valid) {
      this.activeFocus = valid;
      this.onFocusChange?.(valid, this.getCameraPreset());
    }
  }

  setDemo(pillar, tier = null) {
    if (!pillar) {
      this.activeDemo = null;
      this.onDemoChange?.(null);
      return;
    }
    const effTier = clamp(Math.floor(tier || 2), 1, 4);
    this.activeDemo = { pillar, tier: effTier };
    if (pillar === 'all') {
      this.setFocus('all');
    } else {
      const p = _hangarResolvePillars().find(x => x.id === pillar || x.rawId === pillar);
      if (p?.focus) this.setFocus(p.focus);
    }
    this.onDemoChange?.(this.activeDemo);
  }

  getCameraPreset() {
    return HANGAR_CAMERA_PRESETS[this.activeFocus] || HANGAR_CAMERA_PRESETS.all;
  }

  _getPillarTier(pillar) {
    if (typeof getUpgradePillarTier === 'function') return getUpgradePillarTier(pillar.id);
    const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
    if (rp && typeof rp.getTier === 'function') return clamp(Math.floor(rp.getTier(pillar.rawId || pillar.id) || 1), 1, 4);
    return clamp(Math.floor(SAVE?.upgrades?.[pillar.id] || (pillar.legacyGear && typeof hasGear === 'function' && hasGear(pillar.legacyGear) ? 2 : 1)), 1, 4);
  }

  _installPillarUpgrade(pillar) {
    const cur = this._getPillarTier(pillar);
    if (cur >= 4) return { ok: false, reason: 'max', tier: 4 };
    const nextSpec = pillar.tiers[cur]; // index cur is Mk.(cur+1)
    const cost = nextSpec ? nextSpec.cost : 20;
    const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
    let handled = false;
    if (rp) {
      const fn = rp.upgrade || rp.buyUpgrade || rp.purchaseUpgrade || rp.installUpgrade;
      if (typeof fn === 'function') {
        const res = fn.call(rp, pillar.rawId || pillar.id);
        handled = true;
        const ok = res === true || res === 'bought' || res === 'upgraded' || !!(res && (res.ok || res.upgraded || res.success));
        if (!ok) return { ok: false, reason: 'poor', tier: this._getPillarTier(pillar) };
      }
    }
    if (!handled) {
      if ((SAVE.crystals || 0) < cost) return { ok: false, reason: 'poor', tier: cur };
      SAVE.crystals = Math.max(0, (SAVE.crystals || 0) - cost);
      SAVE.upgrades = SAVE.upgrades || {};
      SAVE.upgrades[pillar.id] = cur + 1;
    }
    // Sync legacy SAVE.gear flags so classic flight/surface checks benefit immediately
    SAVE.gear = SAVE.gear || {};
    const newTier = this._getPillarTier(pillar);
    if (pillar.id === 'ship' && newTier >= 2) SAVE.gear.afterburner = true;
    if (pillar.id === 'rover' && newTier >= 2) SAVE.gear.turbo = true;
    if (pillar.id === 'suit' && newTier >= 2) SAVE.gear.geyserJets = true;
    if (pillar.id === 'science' && newTier >= 2) { SAVE.gear.telephoto = true; SAVE.gear.sweeper = true; }
    if (pillar.id === 'drone' && newTier >= 2) SAVE.gear.sweeper = true;
    if (typeof persistSave === 'function') persistSave();

    // Refresh all 3D models immediately and trigger live 3D bench-test of newly installed hardware!
    if (typeof ship !== 'undefined' && ship) ship.applyUpgradeVisuals?.();
    if (typeof astronaut !== 'undefined' && astronaut) astronaut.applyUpgradeVisuals?.();
    if (typeof window !== 'undefined' && window.__hangarRover) window.__hangarRover.applyUpgrades?.();
    if (typeof surface !== 'undefined' && surface?.rover?.model) surface.rover.model.applyUpgrades?.();
    if (!handled && typeof audio !== 'undefined') audio.triumph?.();
    if (typeof speech !== 'undefined' && nextSpec) speech.say?.(`${pillar.name} Mark ${HANGAR_ROMAN[newTier - 1]} installed.`, { pitch: 1.12 });
    if (typeof setText === 'function' && typeof $ === 'function') setText($('crystal-count'), String(SAVE.crystals || 0));
    if (typeof updateHomeStats === 'function') updateHomeStats();

    this.previewTiers[pillar.id] = newTier;
    this.setDemo(pillar.id, newTier);
    this.onUpgrade?.(pillar, newTier);
    this.onGear?.({ id: pillar.id, name: `${pillar.name} Mk.${HANGAR_ROMAN[newTier - 1]}` }, 'bought');
    return { ok: true, tier: newTier };
  }

  _grantSandbox(kind, amount) {
    const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
    if (rp && typeof rp.grantSandboxCurrency === 'function') {
      rp.grantSandboxCurrency({ [kind]: amount });
    } else {
      if (kind === 'crystals') SAVE.crystals = (SAVE.crystals || 0) + amount;
      else if (kind === 'stars') SAVE.stars = (SAVE.stars || 0) + amount;
      else if (kind === 'xp') SAVE.xp = (SAVE.xp || 0) + amount;
      if (typeof persistSave === 'function') persistSave();
    }
    if (typeof setText === 'function' && typeof $ === 'function') {
      setText($('crystal-count'), String(SAVE.crystals || 0));
      setText($('star-count'), String(SAVE.stars || 0));
    }
    if (typeof updateHomeStats === 'function') updateHomeStats();
    audio?.crystal?.(true);
    this.render();
  }

  open(tab = null) {
    if (tab === 'gear' || tab === 'upgrades') {
      this.mode = 'upgrades';
    } else if (tab === 'sandbox') {
      this.mode = 'sandbox';
    } else if (tab && CATALOG[tab]) {
      this.mode = 'cosmetics';
      this.tab = tab;
      if (CATALOG[tab].focus) this.setFocus(CATALOG[tab].focus);
    } else {
      this.mode = 'upgrades';
      this.setFocus('all');
    }
    this.nameInput.value = SAVE.name || '';
    this.el.classList.remove('hidden');
    window.ModalStack?.push('hangar', () => this.onDone?.());
    this.render();
  }

  close() {
    this.setDemo(null);
    window.ModalStack?.remove('hangar');
    this.el.classList.add('hidden');
    this.nameInput.blur();
  }

  render() {
    // Sync header readouts (Rank, XP bar, Stars, Crystals)
    const crEl = this.el.querySelector('#hangar-crystals');
    if (crEl) crEl.textContent = String(SAVE.crystals || 0);
    const stEl = this.el.querySelector('#hangar-stars');
    if (stEl) stEl.textContent = String(SAVE.stars || 0);
    const lv = _hangarGetLevelInfo();
    const lvBadge = this.el.querySelector('#hv-rank-badge');
    const lvNum = this.el.querySelector('.hv-rank-lvl');
    const lvName = this.el.querySelector('.hv-rank-name');
    const xpFill = this.el.querySelector('.hv-xp-fill');
    if (lvBadge && lv.color) lvBadge.style.borderColor = lv.color + '66';
    if (lvNum) {
      lvNum.textContent = `${lv.icon || '✦'} LV.${lv.level}`;
      if (lv.color) lvNum.style.color = lv.color;
    }
    if (lvName) lvName.textContent = lv.title;
    if (xpFill) xpFill.style.width = `${Math.round(lv.pct)}%`;

    // Sync camera subject chips & top-level mode tabs
    for (const b of this.camBtns) b.classList.toggle('on', b.dataset.focus === this.activeFocus);
    for (const b of this.modeBtns) b.classList.toggle('on', b.dataset.mode === this.mode);
    if (this.footSandBtn) this.footSandBtn.classList.toggle('on', this.mode === 'sandbox');

    // Sync Live 3D Demo status banner
    if (this.demoStripEl) {
      const hasDemo = !!this.activeDemo;
      this.demoStripEl.classList.toggle('hidden', !hasDemo);
      if (hasDemo && this.demoLabelEl) {
        if (this.activeDemo.pillar === 'all') {
          this.demoLabelEl.textContent = `LIVE 3D SHOWCASE · FULL BAY MK.${HANGAR_ROMAN[this.activeDemo.tier - 1]}`;
        } else {
          const p = _hangarResolvePillars().find(x => x.id === this.activeDemo.pillar);
          this.demoLabelEl.textContent = `LIVE 3D DEMO · ${(p?.short || this.activeDemo.pillar).toUpperCase()} MK.${HANGAR_ROMAN[this.activeDemo.tier - 1]}`;
        }
      }
    }

    this.subTabsEl.classList.toggle('hidden', this.mode !== 'cosmetics');
    this.itemsEl.innerHTML = '';
    this.itemsEl.className = `hangar-items hv-body hv-mode-${this.mode}`;

    if (this.mode === 'upgrades') {
      this._renderUpgrades();
    } else if (this.mode === 'cosmetics') {
      this._renderCosmetics();
    } else {
      this._renderSandbox();
    }
  }

  _renderUpgrades() {
    const pillars = _hangarResolvePillars();
    const intro = document.createElement('div');
    intro.className = 'hv-section-note';
    intro.innerHTML = `<span class="hv-tag hv-tag-func">FUNCTIONAL HARDWARE</span><span>Alters flight, surface physics, 3D geometry &amp; audio. Select a system or tap <b>Demo in 3D</b> to bench-test live.</span>`;
    this.itemsEl.appendChild(intro);

    const list = document.createElement('div');
    list.className = 'hv-pillar-list';

    for (const p of pillars) {
      const ownedTier = this._getPillarTier(p);
      const isSelected = this.selectedPillar === p.id;
      const isMax = ownedTier >= 4;
      const defaultInspect = isMax ? 4 : ownedTier + 1;
      const inspectTier = clamp(this.previewTiers[p.id] || defaultInspect, 1, 4);
      const spec = p.tiers[inspectTier - 1] || p.tiers[0];
      const nextSpec = isMax ? null : p.tiers[ownedTier];
      const canAfford = nextSpec ? (SAVE.crystals || 0) >= nextSpec.cost : false;
      const demoingThis = !!(this.activeDemo && this.activeDemo.pillar === p.id && this.activeDemo.tier === inspectTier);

      const card = document.createElement('div');
      card.className = 'hv-pillar-card' + (isSelected ? ' selected' : '') + (demoingThis ? ' demoing' : '') + (isMax ? ' maxed' : '');

      // Header row: icon, name, current Mk badge, 4 clickable segmented pips
      const head = document.createElement('div');
      head.className = 'hv-pc-head';
      head.innerHTML = `
        <div class="hv-pc-id">
          <span class="hv-pc-icon">${p.icon}</span>
          <div>
            <div class="hv-pc-name">${p.name}</div>
            <div class="hv-pc-sub">Installed: <b>Mk.${HANGAR_ROMAN[ownedTier - 1]}</b>${isMax ? ' · MAX' : ''}</div>
          </div>
        </div>
      `;

      const pips = document.createElement('div');
      pips.className = 'hv-pips';
      for (let t = 1; t <= 4; t++) {
        const pip = document.createElement('button');
        pip.type = 'button';
        pip.className = 'hv-pip'
          + (t <= ownedTier ? ' on' : '')
          + (t === ownedTier + 1 ? ' next' : '')
          + (t === inspectTier ? ' inspect' : '');
        pip.textContent = HANGAR_ROMAN[t - 1];
        pip.title = `Preview Mk.${HANGAR_ROMAN[t - 1]} in 3D`;
        pip.addEventListener('click', e => {
          e.stopPropagation();
          this.selectedPillar = p.id;
          this.previewTiers[p.id] = t;
          this.setDemo(p.id, t);
          audio?.tick?.();
          this.render();
        });
        pips.appendChild(pip);
      }
      head.appendChild(pips);
      card.appendChild(head);

      // Inspected tier breakdown (FEEL / VISUAL / AUDIO)
      const tierBadge = inspectTier <= ownedTier ? 'INSTALLED' : (inspectTier === ownedTier + 1 ? 'NEXT UPGRADE' : 'PREVIEW');
      const details = document.createElement('div');
      details.className = 'hv-pc-specs';
      details.innerHTML = `
        <div class="hv-spec-title">
          <b>Mk.${HANGAR_ROMAN[inspectTier - 1]} · ${spec.title}</b>
          <span class="hv-tier-pill ${inspectTier <= ownedTier ? 'inst' : 'next'}">${tierBadge}</span>
        </div>
        <div class="hv-spec-row"><em>FEEL</em><span>${spec.feel}</span></div>
        <div class="hv-spec-row"><em>VISUAL</em><span>${spec.visual}</span></div>
        <div class="hv-spec-row"><em>AUDIO</em><span>${spec.audio}</span></div>
      `;
      card.appendChild(details);

      // Action buttons (44px+ iPad targets)
      const actions = document.createElement('div');
      actions.className = 'hv-pc-actions';

      const installBtn = document.createElement('button');
      installBtn.type = 'button';
      if (isMax) {
        installBtn.className = 'hv-btn hv-btn-max';
        installBtn.textContent = '✓ MAXED · Mk.IV';
        installBtn.disabled = true;
      } else {
        installBtn.className = 'hv-btn hv-btn-install' + (canAfford ? '' : ' poor');
        installBtn.innerHTML = `Install Mk.${HANGAR_ROMAN[ownedTier]} <span class="hv-cost">◆ ${nextSpec.cost}</span>`;
        installBtn.addEventListener('click', e => {
          e.stopPropagation();
          this.selectedPillar = p.id;
          const res = this._installPillarUpgrade(p);
          if (!res.ok && res.reason === 'poor') {
            audio?.boop?.();
            installBtn.classList.remove('shake');
            installBtn.offsetWidth;
            installBtn.classList.add('shake');
          } else {
            this.render();
          }
        });
      }

      const demoBtn = document.createElement('button');
      demoBtn.type = 'button';
      demoBtn.className = 'hv-btn hv-btn-demo' + (demoingThis ? ' on' : '');
      demoBtn.textContent = demoingThis ? '■ Stop Demo' : `▶ Demo Mk.${HANGAR_ROMAN[inspectTier - 1]}`;
      demoBtn.addEventListener('click', e => {
        e.stopPropagation();
        this.selectedPillar = p.id;
        if (demoingThis) this.setDemo(null);
        else this.setDemo(p.id, inspectTier);
        audio?.tick?.();
        this.render();
      });

      actions.append(installBtn, demoBtn);
      card.appendChild(actions);

      // Clicking card body focuses 3D subject & runs live preview demo
      card.addEventListener('click', () => {
        this.selectedPillar = p.id;
        this.setDemo(p.id, inspectTier);
        audio?.tick?.();
        this.render();
      });

      list.appendChild(card);
    }

    this.itemsEl.appendChild(list);
  }

  _renderCosmetics() {
    for (const b of this.subTabsEl.children) b.classList.toggle('on', b.dataset.cat === this.tab);
    const cat = this.tab;
    const def = CATALOG[cat] || CATALOG.hull;

    const note = document.createElement('div');
    note.className = 'hv-section-note hv-cos-note';
    note.innerHTML = `<span class="hv-tag hv-tag-cos">PURELY COSMETIC</span><span><b>${def.sub || def.label}</b> — visual finish &amp; silhouette only. Zero gameplay stat change.</span>`;
    this.itemsEl.appendChild(note);

    const grid = document.createElement('div');
    grid.className = 'hv-swatch-grid';

    if (cat === 'visor') {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'hv-item hv-clear-toggle' + (SAVE.clearVisor ? ' on' : '');
      clr.innerHTML = `
        <span class="hv-sw hv-sw-clear"></span>
        <span class="hv-il">${SAVE.clearVisor ? 'Clear Glass: ON' : 'Clear Glass: OFF'}</span>
        <span class="hv-meta">Optic Mode</span>
      `;
      clr.title = 'Toggle transparent visor glass to reveal your astronaut’s animated eyes';
      clr.addEventListener('click', () => {
        SAVE.clearVisor = !SAVE.clearVisor;
        if (typeof astronaut !== 'undefined') astronaut?.setClearVisor?.(SAVE.clearVisor);
        if (typeof surface !== 'undefined') surface?.astronaut?.setClearVisor?.(SAVE.clearVisor);
        if (typeof persistSave === 'function') persistSave();
        audio?.tick?.();
        this.render();
      });
      grid.appendChild(clr);
    }

    const curNormId = typeof normalizeLookId === 'function' ? normalizeLookId(cat, SAVE.look[cat]) : SAVE.look[cat];
    for (const item of def.items) {
      const locked = typeof isOwned === 'function' ? !isOwned(cat, item.id) : false;
      const equipped = curNormId === item.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hv-item' + (equipped ? ' on' : '') + (locked ? ' locked' : '') + (item.prism ? ' prism-card' : '');

      const sw = document.createElement('span');
      sw.className = 'hv-sw' + (cat === 'thruster' ? ' hv-sw-bar' : '');
      paintSwatch(sw, cat, item);

      const lbl = document.createElement('span');
      lbl.className = 'hv-il';
      lbl.textContent = item.name;

      const meta = document.createElement('span');
      meta.className = 'hv-meta';
      meta.textContent = locked ? 'Prestige · Explore' : (item.code || item.finish || (equipped ? 'Equipped' : 'Cosmetic'));

      btn.append(sw, lbl, meta);
      if (locked) {
        const lk = document.createElement('span');
        lk.className = 'hv-lock-badge';
        lk.textContent = '★ EARN';
        btn.appendChild(lk);
      } else if (equipped) {
        const eq = document.createElement('span');
        eq.className = 'hv-eq-dot';
        btn.appendChild(eq);
      }

      btn.addEventListener('click', () => {
        if (locked) {
          this.onLocked?.(item);
          btn.classList.remove('shake');
          btn.offsetWidth;
          btn.classList.add('shake');
          return;
        }
        SAVE.look[cat] = item.id;
        if (def.focus) this.setFocus(def.focus);
        this.render();
        this.onChange?.(cat, item);
        if (typeof window !== 'undefined' && window.__hangarRover) window.__hangarRover.applyUpgrades?.();
      });
      grid.appendChild(btn);
    }
    this.itemsEl.appendChild(grid);
  }

  _renderSandbox() {
    const lv = _hangarGetLevelInfo();
    const wrap = document.createElement('div');
    wrap.className = 'hv-sandbox';
    wrap.innerHTML = `
      <div class="hv-section-note hv-sand-note">
        <span class="hv-tag hv-tag-sand">SANDBOX · EDUCATOR BAY</span>
        <span>Instant engineering grants for classrooms, parents &amp; explorers to test Mk.IV hardware immediately without grinding.</span>
      </div>

      <div class="hv-sand-stats">
        <div class="hv-sstat"><em>CRYSTALS</em><b>◆ ${SAVE.crystals || 0}</b></div>
        <div class="hv-sstat"><em>STARS</em><b>★ ${SAVE.stars || 0}</b></div>
        <div class="hv-sstat"><em>EXPLORER RANK</em><b>LV.${lv.level} · ${lv.xp} XP</b></div>
      </div>

      <div class="hv-sand-head">INSTANT RESOURCE GRANTS</div>
      <div class="hv-sand-grid">
        <button type="button" class="hv-sand-btn" data-kind="crystals" data-amt="100"><b>+100 ◆</b><span>Crystals</span></button>
        <button type="button" class="hv-sand-btn" data-kind="crystals" data-amt="500"><b>+500 ◆</b><span>Crystals</span></button>
        <button type="button" class="hv-sand-btn gold" data-kind="stars" data-amt="15"><b>+15 ★</b><span>Stars</span></button>
        <button type="button" class="hv-sand-btn cyan" data-kind="xp" data-amt="500"><b>+500 XP</b><span>Explorer Rank</span></button>
      </div>

      <div class="hv-sand-head">DISCOVERY QUEST LOG FOG</div>
      <button type="button" class="hv-btn hv-btn-demo" id="hv-toggle-fog" style="width:100%">${window.DiscoveryFog?.isEducatorRevealAll?.() ? '🔓 Quest Log Fog: REVEALED (Tap to Hide)' : '🔒 Reveal All Quest Log Fog'}</button>

      <div class="hv-sand-head">LIVE 3D HARDWARE SHOWCASE</div>
      <div class="hv-sand-tour">
        <button type="button" class="hv-btn hv-btn-install" id="hv-demo-all-mk4">▶ Demo Full Bay Mk.IV</button>
        <button type="button" class="hv-btn hv-btn-demo" id="hv-demo-reset">↺ Reset Preview</button>
      </div>
    `;

    wrap.querySelectorAll('.hv-sand-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._grantSandbox(btn.dataset.kind, Number(btn.dataset.amt) || 0);
      });
    });
    wrap.querySelector('#hv-toggle-fog')?.addEventListener('click', () => {
      const next = !window.DiscoveryFog?.isEducatorRevealAll?.();
      window.DiscoveryFog?.setEducatorRevealAll?.(next);
      audio?.tick?.();
      this.render();
    });
    wrap.querySelector('#hv-demo-all-mk4').addEventListener('click', () => {
      this.setDemo('all', 4);
      audio?.triumph?.();
      this.render();
    });
    wrap.querySelector('#hv-demo-reset').addEventListener('click', () => {
      this.setDemo(null);
      this.setFocus('all');
      audio?.tick?.();
      this.render();
    });

    this.itemsEl.appendChild(wrap);
  }
}

// ============================================================================
// Space Log: real-photo gallery of all 18 worlds. A photo unlocks when you
// capture it with the onboard telescope or land on that world. v2 replaced the
// v1 3D friend portraits (which needed an offscreen render per card).
// ============================================================================
function formatCodexText(raw) {
  const s = String(raw || '');
  return s.replace(/\((\d+(?:\.\d+)?)\s*u\)/gi, (_, num) => {
    const val = Number(num);
    if (!isFinite(val)) return '';
    const dist = typeof fmtSpaceDist === 'function' ? fmtSpaceDist(val) : `${Math.round(val * 528).toLocaleString()} km`;
    return `(${dist})`;
  });
}

function codexWorldProfile(entry) {
  const id = entry.bodyId;
  let b = null, parentName = '';
  if (typeof SOLAR_BODIES !== 'undefined') {
    for (const p of SOLAR_BODIES) {
      if (p.id === id) { b = p; break; }
      const m = (p.moons || []).find(x => x.id === id);
      if (m) { b = m; parentName = p.name; break; }
    }
  }
  if (!b && typeof getBodyMeta === 'function') b = getBodyMeta(id);
  const hex = (n, fb) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : fb);
  const c1 = hex(b?.color ?? entry.color, '#6ee7ff');
  const c2 = hex(b?.accent, id === 'comet' ? '#1c4d7a' : '#1b263b');
  const hasRing = !!(b?.rings);
  const ringCol = hex(b?.rings?.color, '#e6d8b5');
  let region = '';
  if (id === 'comet') {
    region = 'Periodic Comet · Sol';
  } else if (parentName) {
    const rawKind = String(b?.kind || 'Moon');
    const moonKind = /volcan/i.test(rawKind) ? 'Volcanic Moon'
      : /hazy/i.test(rawKind) ? 'Giant Moon'
      : /ice|icy|geyser|canyon|cliff|fractured|two-tone|retrograde|pure-ice|outer uranian/i.test(rawKind) ? 'Ice Moon'
      : /binary/i.test(rawKind) ? 'Binary Moon'
      : /crater|ancient/i.test(rawKind) ? 'Cratered Moon'
      : /largest/i.test(rawKind) ? 'Giant Moon'
      : /natural satellite|martian/i.test(rawKind) ? 'Moon'
      : rawKind;
    region = `${moonKind} · ${parentName}`;
  } else {
    const rawKind = String(b?.kind || 'World')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/Inner Oort Cloud Dwarf Candidate/i, 'Oort Dwarf')
      .replace(/Giant Protoplanet|Tilted Protoplanet/i, 'Protoplanet')
      .replace(/Ringed Centaur Asteroid/i, 'Ringed Centaur')
      .replace(/Ringed Dwarf Planet/i, 'Ringed Dwarf')
      .trim();
    const au = b?.au ? String(b.au).split(' (')[0] : '';
    region = au ? `${rawKind} · ${au}` : rawKind;
  }
  return {
    id, c1, c2, hasRing, ringCol, region,
    isStar: id === 'sun',
    isComet: id === 'comet',
    isVerticalRing: id === 'uranus',
    isWideRing: id === 'saturn',
    isOval: id === 'haumea'
  };
}

class CodexUI {
  constructor({ el, onSay, onClose }) {
    this.el = el;
    this.onSay = onSay;
    this.onClose = onClose;
    this.tab = 'photos'; // photos | sigs
    this.tabsWrap = el.querySelector('.codex-tabs');
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.subEl = el.querySelector('#codex-sub');
    this.factPanel = el.querySelector('.codex-fact');
    if (typeof document !== 'undefined' && !document.getElementById('v9-codex-touch-css')) {
      const st = document.createElement('style');
      st.id = 'v9-codex-touch-css';
      st.textContent = `
        body.touch-ui #codex .cx-tab,
        body.touch-ui #codex .codex-close { min-width: 44px !important; min-height: 44px !important; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
        @media (pointer: coarse), (max-width: 1180px) {
          #codex .cx-tab, #codex .codex-close { min-width: 44px !important; min-height: 44px !important; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
        }
      `;
      document.head.appendChild(st);
    }
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
    el.querySelectorAll('.cx-tab').forEach(b => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.cx;
        this.render([]);
      });
    });
  }

  _syncJournalTab() {
    const hasJournal = !!(window.CosmicJournal && typeof window.CosmicJournal.open === 'function');
    if (!this.tabsWrap) return hasJournal;
    let btn = this.tabsWrap.querySelector('.cx-tab[data-cx="journal"]');
    if (hasJournal && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cx-tab';
      btn.dataset.cx = 'journal';
      btn.textContent = '✦ Cosmic Journal';
      btn.addEventListener('click', () => {
        window.CosmicJournal.open({
          onClose: () => this.onClose?.(),
          openClassic: (classicTab) => this.open([], classicTab || 'photos')
        });
      });
      this.tabsWrap.insertBefore(btn, this.tabsWrap.firstChild);
    } else if (!hasJournal && btn) {
      btn.remove();
    }
    return hasJournal;
  }

  open(newWords = [], tab = null) {
    const hasJournal = this._syncJournalTab();
    const wantClassic = tab === 'photos' || tab === 'sigs' || tab === 'classic';
    if (tab === 'photos' || tab === 'sigs') this.tab = tab;
    else if (tab === 'classic') this.tab = 'photos';
    this.render(newWords);
    this.el.classList.remove('hidden');
    window.ModalStack?.push('codex', () => this.onClose?.());
    if (hasJournal && !wantClassic) {
      try {
        window.CosmicJournal.open({
          tab: typeof tab === 'string' ? tab : null,
          onClose: () => this.onClose?.(),
          openClassic: (classicTab) => this.open(newWords, classicTab || 'photos')
        });
      } catch {}
    }
  }

  render(newWords = []) {
    this.el.querySelectorAll('.cx-tab').forEach(b => b.classList.toggle('on', b.dataset.cx === this.tab));
    this.factPanel.classList.add('hidden');
    this.grid.innerHTML = '';

    if (this.tab === 'sigs' && typeof COSMIC_SIGNATURES !== 'undefined') {
      const scanned = COSMIC_SIGNATURES.filter(s => SAVE.scannedSigs && SAVE.scannedSigs[s.id]).length;
      const disc = COSMIC_SIGNATURES.filter(s => SAVE.discoveredSigs && SAVE.discoveredSigs[s.id]).length;
      this.countEl.textContent = `${scanned} / ${COSMIC_SIGNATURES.length} scanned`;
      if (this.subEl) this.subEl.textContent = `Pulse D-Scan (X) in space to detect hidden probes & anomalies (${disc}/${COSMIC_SIGNATURES.length} detected), then warp close and scan (T / E) to archive full telemetry.`;
      for (const s of COSMIC_SIGNATURES) {
        const isScan = !!(SAVE.scannedSigs && SAVE.scannedSigs[s.id]);
        const isDisc = isScan || !!(SAVE.discoveredSigs && SAVE.discoveredSigs[s.id]);
        const col = '#' + s.color.toString(16).padStart(6, '0');
        const media = isDisc ? (window.NasaMediaArchive?.getForSignature?.(s.id) || null) : null;
        const card = document.createElement('button');
        card.className = 'card photo-card-tile' + (isScan ? '' : ' locked');
        const frame = document.createElement('span');
        if (isDisc && media) {
          frame.className = 'tile-img v9-sig-photo';
          const src = window.NasaMediaArchive.resolvePhotoSrc(media);
          const fbBody = media.fallbackBodyId || media.bodyId || 'earth';
          frame.innerHTML = `<img src="${esc(src)}" alt="${esc(formatCodexText(s.name))}" loading="lazy" decoding="async" data-v9-fb-body="${esc(fbBody)}" onerror="window.NasaMediaArchive&&window.NasaMediaArchive._onImgError(this)">` +
            (media.year ? `<span class="v9-sig-yr">${esc(media.year)}</span>` : '') +
            (media.video ? `<span class="v9-sig-vid-dot">▶ Video</span>` : '');
          frame.title = `Open Real NASA View: ${media.title}`;
          frame.addEventListener('click', e => {
            e.stopPropagation();
            this.showSigFact(s, isDisc, isScan);
            window.NasaMediaArchive?.openTheater?.(media);
          });
        } else {
          frame.className = 'tile-img';
          frame.innerHTML = `<span class="sig-tile-glyph" style="color:${isDisc ? col : 'rgba(130,175,215,0.28)'}">${isDisc ? sigTypeGlyph(s) : '?'}</span>`;
        }
        const nm = document.createElement('span');
        nm.className = 'name';
        nm.textContent = isDisc ? formatCodexText(s.name) : `Unresolved (${s.code})`;
        const sub = document.createElement('span');
        sub.className = 'card-sub';
        sub.textContent = isScan
          ? `${media?.year ? media.year + ' · ' : ''}${s.agency} · ${formatCodexText(s.au).split(' (')[0]}`
          : isDisc ? `${media?.year ? media.year + ' · ' : ''}Detected — warp close & scan` : 'Pulse D-Scan (X) to locate';
        card.append(frame, nm, sub);
        if (isScan) {
          const badge = document.createElement('span');
          badge.className = 'badge';
          badge.textContent = 'LOGGED';
          card.appendChild(badge);
        }
        card.addEventListener('click', () => this.showSigFact(s, isDisc, isScan));
        this.grid.appendChild(card);
      }
      return;
    }

    const unlockedCount = COSMIC_FRIENDS.filter(e => isPhotoUnlocked(e.bodyId)).length;
    this.countEl.textContent = `${unlockedCount} / ${COSMIC_FRIENDS.length} photos`;
    if (this.subEl) this.subEl.textContent = 'Real photographs from NASA and ESA spacecraft and telescopes. Capture each world with your telescope (T) or land on it to unlock its photo and science brief.';

    for (const entry of COSMIC_FRIENDS) {
      const unlocked = isPhotoUnlocked(entry.bodyId);
      const p = WORLD_PHOTOS[entry.bodyId];
      const prof = codexWorldProfile(entry);
      const card = document.createElement('button');
      card.className = 'card photo-card-tile' + (unlocked ? '' : ' locked unexplored');
      const frame = document.createElement('span');
      frame.className = 'tile-img';
      if (unlocked) {
        const worldMedia = window.NasaMediaArchive?.getForWorld?.(entry.bodyId) || null;
        frame.className = 'tile-img v9-sig-photo';
        const img = document.createElement('img');
        img.src = photoUrl(entry.bodyId);
        img.alt = entry.displayName || entry.worldName || entry.word;
        img.decoding = 'async';
        img.loading = 'lazy';
        frame.appendChild(img);
        if (worldMedia?.year) {
          const yr = document.createElement('span');
          yr.className = 'v9-sig-yr';
          yr.textContent = String(worldMedia.year);
          frame.appendChild(yr);
        }
        if (worldMedia?.video) {
          const vd = document.createElement('span');
          vd.className = 'v9-sig-vid-dot';
          vd.textContent = '▶ Video';
          frame.appendChild(vd);
        }
      } else {
        frame.style.setProperty('--c1', prof.c1);
        frame.style.setProperty('--c2', prof.c2);
        const embCls = [
          'cx-emblem',
          prof.isStar ? 'is-star' : '',
          prof.isComet ? 'is-comet' : '',
          prof.isOval ? 'is-oval' : '',
          prof.hasRing ? (prof.isWideRing ? 'has-ring wide' : prof.isVerticalRing ? 'has-ring vert' : 'has-ring thin') : ''
        ].filter(Boolean).join(' ');
        const ringHtml = prof.hasRing ? `<span class="cx-ring" style="--rc:${prof.ringCol}"></span>` : '';
        const tailHtml = prof.isComet ? '<span class="cx-comet-tail"></span>' : '';
        frame.innerHTML = `<span class="${embCls}" aria-hidden="true">${tailHtml}<span class="cx-planet"></span>${ringHtml}</span>`;
      }

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = entry.displayName || entry.worldName || entry.word;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      sub.textContent = unlocked && p ? `${p.by.split(' (')[0]} · ${p.year}` : prof.region;

      card.append(frame, nm, sub);
      if (SAVE.photos && SAVE.photos[entry.bodyId]) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'CAPTURED';
        card.appendChild(badge);
      } else if (!unlocked) {
        const tag = document.createElement('span');
        tag.className = 'cx-unexplored';
        tag.textContent = 'UNEXPLORED';
        card.appendChild(tag);
      }
      if (newWords.includes(entry.word)) {
        const nt = document.createElement('span');
        nt.className = 'new-tag';
        nt.textContent = 'NEW';
        card.appendChild(nt);
      }

      card.addEventListener('click', () => {
        card.classList.remove('boing');
        void card.offsetWidth;
        card.classList.add('boing');
        this.onSay(entry, unlocked);
        this.showFact(entry);
      });
      this.grid.appendChild(card);
    }
  }

  showSigFact(s, isDisc, isScan) {
    const cleanName = formatCodexText(s.name);
    const cleanAu = formatCodexText(s.au);
    const media = isDisc ? (window.NasaMediaArchive?.getForSignature?.(s.id) || null) : null;
    const mediaHtml = media ? (window.NasaMediaArchive.renderInlineStrip(media, { compact: false }) || '') : '';
    if (!isDisc) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(s.code)}</b> · unresolved cosmic signature</div>
        <div class="fact-text">Launch into space and press <b>X</b> (or tap <b>D-SCAN</b> on the ship HUD) to triangulate this hidden astronomical signal.</div>`;
    } else if (!isScan) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(cleanName)}</b> · ${esc(s.code)} · signal detected</div>
        ${mediaHtml}
        <div class="fact-text">Located at ${esc(cleanAu)}. Select it in your <b>Overview → Sigs</b> tab, engage <b>Warp</b>, and press <b>T / E</b> up close to archive its full dossier (+${s.rewardCrystals} crystals, +${s.rewardStars} star${s.rewardStars > 1 ? 's' : ''}).</div>`;
    } else {
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(cleanName)}</b> · ${esc(s.kind)} · ${esc(s.agency)}</div>
        ${mediaHtml}
        <div class="fact-text">${esc(formatCodexText(s.summary))}</div>
        <div class="fact-stats"><span>${esc(cleanAu)}</span><span>${esc(s.launched)}</span><span>${esc(s.signalFreq)}</span><span>${esc(formatCodexText(s.telemetry))}</span></div>
        <ul class="sg-lore" style="margin-top:8px">${s.lore.map(l => `<li>${esc(formatCodexText(l))}</li>`).join('')}</ul>`;
    }
    if (media) {
      this.factPanel.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const playVideo = btn.getAttribute('data-v9-play-video') === '1';
          window.NasaMediaArchive?.openTheater?.(media, { playVideo });
        });
      });
    }
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  showFact(entry) {
    const id = entry.bodyId;
    const meta = getBodyMeta(id);
    if (!isPhotoUnlocked(id)) {
      const prof = codexWorldProfile(entry);
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(meta.name)}</b> · ${esc(prof.region)} · <span class="cx-unexp-inline">Unexplored</span></div>
        <div class="fact-text">Fly close to ${esc(meta.name)} and press <b>T</b> (Scope) to reveal its real NASA/ESA photograph, or land on its surface to archive its field dossier.</div>`;
      this.factPanel.classList.remove('hidden');
      return;
    }
    const worldMedia = window.NasaMediaArchive?.getForWorld?.(id) || null;
    const worldMediaHtml = worldMedia ? (window.NasaMediaArchive.renderInlineStrip(worldMedia, { compact: false }) || '') : '';
    const stats = meta.au
      ? `<div class="fact-stats">
          <span>${esc(meta.au)}</span><span>${esc(meta.diameter)}</span>
          <span>Moons: ${esc(meta.moonsCount)}</span><span>Gravity: ${esc(meta.gravity)}</span><span>${esc(meta.temp)}</span>
        </div>`
      : '';
    this.factPanel.innerHTML = `
      <div class="codex-detail">
        ${photoFigureHtml(id, { cls: 'codex-fig' })}
        <div class="codex-info">
          <div class="fact-head"><b>${esc(meta.name)}</b> · ${esc(meta.kind || '')}</div>
          <div class="fact-text">${esc(entry.fact)}</div>
          ${worldMediaHtml}
          ${stats}
          ${factBlocksHtml(id)}
        </div>
      </div>`;
    bindPhotoButtons(this.factPanel);
    if (worldMedia) {
      this.factPanel.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const playVideo = btn.getAttribute('data-v9-play-video') === '1';
          window.NasaMediaArchive?.openTheater?.(worldMedia, { playVideo });
        });
      });
    }
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  close() {
    window.ModalStack?.remove('codex');
    this.el.classList.add('hidden');
    if (window.CosmicJournal?.active) {
      try { window.CosmicJournal.close?.(); } catch {}
    }
  }
}
