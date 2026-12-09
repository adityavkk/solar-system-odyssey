// ============================================================================
// 05b-hud-ui.js — HUD helpers, star chart, surface HUD (progress, compass,
// one-line context chip). v5.2: lean surface card, no magnetosphere toggle.
// ============================================================================

// Scoped v5.2 surface styles (light card, tappable chips, tiny context chip).
(function injectV52SurfaceStyle() {
  if (document.getElementById('v52-surf-style')) return;
  const st = document.createElement('style');
  st.id = 'v52-surf-style';
  st.textContent = `
#surface-hud.v52 #surf-world-meta,#surface-hud.v52 .sh-section{display:none!important}
#surface-hud.v52 .sh-title{font-size:18px;margin-bottom:4px}
#surface-hud.v52 #surf-landmarks{display:flex!important;flex-direction:column;gap:6px;margin:8px 0}
#surface-hud.v52 .sl-item{min-height:44px;font-size:13px;display:flex;align-items:center;gap:8px;text-align:left}
#surface-hud.v52 .sh-actions{display:grid!important;grid-template-columns:1fr;gap:6px}
#surface-hud.v52 .sh-btn{min-height:46px;font-size:14px}
#surface-hud.v52 .sh-btn.launch{grid-column:auto}
body.touch-ui.surf-panel-open #surface-hud.v52 #surf-landmarks,body.touch-ui.surf-panel-open #surface-hud.v52 .sh-actions{display:none!important}
#surf-prompt .ctx-btn.v52{min-height:40px;padding:6px 14px;font-size:13px;gap:8px}
#surf-prompt .ctx-btn.v52 .kbd{min-width:22px;padding:0 6px}
body.v52-stick-known #stick-hint{display:none!important}
`;
  document.head.appendChild(st);
})();

// Touch: once the player has moved with the stick, the hint is gone for good.
(function watchStickHint() {
  const hint = document.getElementById('stick-hint');
  const span = hint?.querySelector('span');
  if (span) span.textContent = 'Drag to move';
  const onMove = e => {
    if (e.pointerType && e.pointerType !== 'touch') return;
    if (document.getElementById('vstick')?.classList.contains('active')) {
      document.body.classList.add('v52-stick-known');
      window.removeEventListener('pointermove', onMove, true);
    }
  };
  window.addEventListener('pointermove', onMove, true);
})();
function countStampedWorlds() {
  return WORLD_MISSIONS.filter(m => {
    const s = SAVE.worldStamps?.[m.bodyId];
    return s && (s.mini || s.quiz);
  }).length;
}

function countCompletedWorlds() {
  return WORLD_MISSIONS.filter(m => worldProgress(m.bodyId).complete).length;
}

function updateHomeStats() {
  $('stat-stars').textContent = SAVE.stars || 0;
  $('stat-crystals').textContent = SAVE.crystals || 0;
  $('stat-friends').textContent = `${countCompletedWorlds()} / ${WORLD_MISSIONS.length}`;
  if ($('stat-sigs')) $('stat-sigs').textContent = `${signatures?.scannedCount() || 0} / ${COSMIC_SIGNATURES.length} SIG`;

  $('tag').textContent = SAVE.name
    ? `Captain ${SAVE.name}: explore ${WORLD_MISSIONS.length} worlds & ${COSMIC_SIGNATURES.length} deep-space discoveries.`
    : `Explore ${WORLD_MISSIONS.length} worlds, ${COSMIC_SIGNATURES.length} deep-space sites & ${typeof EXOPLANET_SYSTEMS !== 'undefined' ? EXOPLANET_SYSTEMS.length : 10} star systems.`;

  const row = $('powers-row');
  if (row && !row.childElementCount) {
    const shortLabels = { warp: 'Warp', dscan: 'D-Scan', orbit: 'Orbit', scope: 'Photos', boost: 'Boost', tactical: 'Tactical' };
    for (const p of COSMIC_POWERS) {
      const el = document.createElement('span');
      el.className = 'pw';
      el.innerHTML = `<i>${p.icon}</i><em>${shortLabels[p.id] || p.name}</em>`;
      el.title = `ACTIVE: ${p.name}: ${p.how}`;
      row.appendChild(el);
    }
  }
  $('btn-mute').textContent = SAVE.muted ? '🔇' : '🔊';
  $('btn-mute').setAttribute('aria-label', SAVE.muted ? 'Unmute sound' : 'Mute sound');
  $('btn-mute-home').textContent = SAVE.muted ? 'Sound: Off' : 'Sound: On';
  syncSettingsUI();
}

function updateHudReadouts() {
  const cfg = DIFF_CONFIG[G.diff];
  setText($('hud-diff-btn'), cfg.label);
  setText($('crystal-count'), String(SAVE.crystals || 0));
  setText($('world-count'), `${countCompletedWorlds()} / ${WORLD_MISSIONS.length}`);
  $('btn-tactical')?.classList.toggle('on', !!tacticalOverlay?.enabled);
}

function showBanner(html, duration = 0) {
  if (typeof PowersOfTen !== 'undefined' && PowersOfTen.active) return;
  if (typeof FirstLight !== 'undefined' && FirstLight.shouldSuppressBanner?.(html)) return;
  if (typeof CameraDirector !== 'undefined' && CameraDirector.busy) return;
  const b = $('banner');
  if (b.innerHTML !== html) b.innerHTML = html;
  b.classList.remove('hidden', 'new');
  void b.offsetWidth;
  b.classList.add('new');
  G.bannerTimer = duration;
}

function hideBanner() {
  $('banner').classList.add('hidden');
  G.bannerTimer = 0;
}

function updateControlVisibility() {
  const inSpace = G.state === 'run' && G.phase === 'roam';
  const onSurface = G.state === 'run' && G.phase === 'surface';

  show('eve-overview', inSpace);
  show('btn-ov-open', inSpace && !!eveHud?.collapsed);
  show('ship-hud', inSpace);
  show('tactical-brackets', inSpace);
  show('btn-tactical', inSpace);
  show('btn-galaxy', inSpace || onSurface);
  show('btn-stargaze', inSpace || onSurface);
  show('btn-launch', inSpace);
  show('btn-ride', inSpace);
  show('btn-station', inSpace);
  show('btn-cammode', inSpace);
  show('btn-fa', inSpace);
  if (typeof V5Flight !== 'undefined') V5Flight.syncHud();
  if (typeof CockpitRide !== 'undefined') {
    $('btn-ride')?.classList.toggle('on', !!CockpitRide.active);
    show('cockpit-tour-hud', inSpace && !!CockpitRide.active);
  }
  show('launch-hud', G.state === 'run' && G.phase === 'launch');
  show('galaxy-hud', G.state === 'run' && G.phase === 'galaxy');
  show('eva-tools', onSurface);
  if (!onSurface) show('eva-lab-card', false);
  show('surface-hud', onSurface);
  show('surface-controls', onSurface);
  show('compass', onSurface);
  if (!onSurface) show('probe-hud', false);
  Missions.render(false);
  if (onSurface) updateV3SurfaceButtons(true);
  if (!inSpace) { show('land-prompt', false); show('sig-card', false); }
  if (inSpace) {
    eveHud?.renderOverview(true);
    eveHud?.updateShipHud();
  }
  syncBodyClasses();
}

function renderNavigators() {
  eveHud?.renderOverview(true);

  const sc = $('starchart-body');
  if (!sc) return;
  sc.innerHTML = '';
  // v6: Clean Orrery Time Dial, Real-Date Ephemeris, Cosmic Spectacles & Overlays
  if (typeof SOLAR_ERAS !== 'undefined' && typeof solarExtras !== 'undefined') {
    const eb = document.createElement('div');
    eb.className = 'sc-era-bar';
    const rates = [[0, '⏸'], [1, '1×'], [20, '20×'], [250, '250×'], [2000, '2000×']];
    const curRate = solarExtras.timeRate ?? 1;
    const rawDate = (typeof LivingCosmos !== 'undefined' && LivingCosmos.currentDateStr) || '';
    const curDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
    eb.innerHTML = `<span>TIME</span>` +
      rates.map(([r, lbl]) => `<button type="button" class="era-chip ${curRate === r ? 'on' : ''}" data-time-rate="${r}">${lbl}</button>`).join('') +
      `<button type="button" class="era-chip ${(typeof LivingCosmos !== 'undefined' && LivingCosmos.isRealDate) ? 'on' : ''}" id="sc-date-today" title="Align all planets to today's real sky!">📅 Today</button>` +
      `<input type="date" id="sc-date-pick" value="${esc(curDate)}" title="Pick any date (try your birthday!)" style="background:rgba(10,18,36,.85);color:#e4f2ff;border:1px solid rgba(120,185,255,.32);border-radius:8px;padding:3px 7px;font-size:11.5px;font-family:inherit;color-scheme:dark" />` +
      `<button type="button" class="era-chip ${world?.orbitsEnabled !== false ? 'on' : ''}" id="sc-tog-orbits" style="margin-left:auto">◎ Orbits</button>` +
      `<button type="button" class="era-chip ${constellationSky?.group?.visible ? 'on' : ''}" id="sc-tog-const">★ Constellations</button>`;
    sc.appendChild(eb);
    eb.querySelectorAll('[data-time-rate]').forEach(b => b.onclick = () => {
      solarExtras.setTimeRate(Number(b.dataset.timeRate));
      eb.querySelectorAll('[data-time-rate]').forEach(x => x.classList.toggle('on', Number(x.dataset.timeRate) === solarExtras.timeRate));
    });
    eb.querySelector('#sc-date-today').onclick = () => {
      if (typeof LivingCosmos !== 'undefined') {
        LivingCosmos.setToday();
        const inp = eb.querySelector('#sc-date-pick');
        if (inp && LivingCosmos.currentDateStr) inp.value = LivingCosmos.currentDateStr;
        eb.querySelector('#sc-date-today')?.classList.add('on');
        if ((G.starChartView || 'orrery') === 'orrery') _orreryRefreshDetail?.();
        else renderNavigators();
      }
    };
    eb.querySelector('#sc-date-pick').onchange = (ev) => {
      if (ev.target.value && typeof LivingCosmos !== 'undefined') {
        LivingCosmos.setRealDate(ev.target.value);
        eb.querySelector('#sc-date-today')?.classList.add('on');
        if ((G.starChartView || 'orrery') === 'orrery') _orreryRefreshDetail?.();
        else renderNavigators();
      }
    };
    eb.querySelector('#sc-tog-orbits').onclick = (ev) => {
      const on = !(SAVE.orbitsOn !== false);
      SAVE.orbitsOn = on; persistSave();
      world?.setOrbitsEnabled?.(on);
      ev.currentTarget.classList.toggle('on', on);
      audio?.tick();
    };
    eb.querySelector('#sc-tog-const').onclick = (ev) => {
      const on = !(SAVE.constellationsOn !== false);
      SAVE.constellationsOn = on; persistSave();
      constellationSky.setVisible(on);
      ev.currentTarget.classList.toggle('on', on);
      audio?.tick();
    };

    // Compact 1-click Cosmic Spectacles & Tools row (clean, zero space-HUD clutter!)
    const sb = document.createElement('div');
    sb.className = 'sc-era-bar';
    sb.style.marginTop = '6px';
    const scView = G.starChartView || 'orrery';
    sb.innerHTML = `<span>EXPLORE</span>` +
      `<button type="button" class="era-chip ${scView === 'orrery' ? 'on' : ''}" id="sc-view-orrery">◎ Live Orrery</button>` +
      `<button type="button" class="era-chip ${scView === 'list' ? 'on' : ''}" id="sc-view-list">☰ All Worlds</button>` +
      `<button type="button" class="era-chip" id="sc-act-eclipse">🌒 Watch Eclipse</button>` +
      `<button type="button" class="era-chip" id="sc-act-flare">☀️ Solar Flare &amp; Auroras</button>` +
      `<button type="button" class="era-chip" id="sc-act-comet">☄ Launch Oort Comet</button>` +
      `<button type="button" class="era-chip" id="sc-act-p10">⊕ Powers of Ten</button>` +
      `<button type="button" class="era-chip" id="sc-act-studio">📷 Photo Studio</button>`;
    sc.appendChild(sb);
    sb.querySelector('#sc-view-orrery').onclick = () => { G.starChartView = 'orrery'; renderNavigators(); audio?.tick(); };
    sb.querySelector('#sc-view-list').onclick = () => { G.starChartView = 'list'; renderNavigators(); audio?.tick(); };
    sb.querySelector('#sc-act-eclipse').onclick = () => { toggleStarChart(false); LivingCosmos?.watchEclipse?.('earth'); };
    sb.querySelector('#sc-act-flare').onclick = () => { toggleStarChart(false); LivingCosmos?.triggerSolarFlare?.(); };
    sb.querySelector('#sc-act-comet').onclick = () => { toggleStarChart(false); PhysicsSandbox?.launchOortComet?.(); PhysicsSandbox?.followComet?.(true); };
    sb.querySelector('#sc-act-p10').onclick = () => { toggleStarChart(false); PowersOfTen?.open?.(0); };
    sb.querySelector('#sc-act-studio').onclick = () => { toggleStarChart(false); PhotoStudio?.open?.(); };

    // Planetary magnetic fields removed from the UI; switch off any saved overlay quietly.
    if (solarExtras.scienceOn) solarExtras.setScienceOverlay?.(false, true);
  }

  if ((G.starChartView || 'orrery') === 'orrery') {
    _renderInteractiveOrrery(sc);
    return;
  }

  const sections = [
    { title: 'Star & 8 Major Planets', ids: ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] },
    { title: 'Main Asteroid Belt (Between Mars & Jupiter)', ids: ['vesta', 'ceres', 'pallas', 'hygiea'] },
    { title: 'Kuiper Belt (Beyond Neptune · 30–55 AU)', ids: ['pluto', 'haumea', 'quaoar', 'makemake', 'gonggong', 'eris'] },
    { title: 'Inner Oort Cloud & Interstellar Frontier', ids: ['sedna'] },
    { title: 'Planetary Moons & Periodic Comet', ids: ['moon', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'triton', 'charon', 'comet'] }
  ];

  for (const sec of sections) {
    const h = document.createElement('div');
    h.className = 'sc-sec-title';
    h.textContent = sec.title;
    sc.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'sc-grid';
    for (const id of sec.ids) {
      const m = WORLD_MISSIONS.find(x => x.bodyId === id);
      const meta = getBodyMeta(id);
      if (!m) continue;
      const p = worldProgress(id);
      const card = document.createElement('div');
      card.className = 'sc-card' + (p.complete ? ' done' : '');
      card.innerHTML = `
        <div class="sc-top">
          ${WORLD_PHOTOS[id] ? `<button class="sc-thumb photo-open" data-photo="${id}" aria-label="View ${meta.name} photo"><img src="${photoUrl(id)}" alt="" decoding="async" /></button>` : `<div class="sc-dot" style="background:#${(meta.color || 0x6ee7ff).toString(16).padStart(6, '0')}"></div>`}
          <div class="sc-info">
            <b>${meta.name}</b>
            <small>${esc(_liveHelioAuLabel(id, meta))} · ${meta.landmark}</small>
          </div>
          <span class="sc-stamps" title="Landmarks scanned · challenge">${p.scans}/${p.total} · ${p.quiz ? '✓' : '○'}</span>
        </div>
        <div class="sc-actions">
          <button class="sc-btn fly">Warp To Orbit</button>
          <button class="sc-btn warp">Land &amp; Explore</button>
        </div>
      `;
      bindPhotoButtons(card);
      card.querySelector('.fly').addEventListener('click', () => {
        toggleStarChart(false);
        selectTarget('world', id);
        beginWarpTo({ kind: 'world', id }, { autoLand: false, autoOrbit: true });
      });
      card.querySelector('.warp').addEventListener('click', () => {
        toggleStarChart(false);
        warpToWorld(id, true);
      });
      grid.appendChild(card);
    }
    if (sec.title.includes('Oort Cloud')) {
      const ovCard = document.createElement('div');
      ovCard.className = 'sc-card';
      ovCard.innerHTML = `
        <div class="sc-top">
          <div class="ov-sel-glyph" style="width:42px;height:42px;font-size:20px;color:#8ee0ff">🌌</div>
          <div class="sc-info">
            <b>Interstellar Overlook</b>
            <small>Outside Sol’s Oort Cloud · View Alpha Centauri &amp; Neighbors</small>
          </div>
          <span class="sc-stamps">3D</span>
        </div>
        <div class="sc-actions">
          <button class="sc-btn fly" style="grid-column:span 2">Jump Outside Solar System</button>
        </div>
      `;
      ovCard.querySelector('.fly').addEventListener('click', () => {
        toggleStarChart(false);
        flyToInterstellarVantage();
      });
      grid.appendChild(ovCard);
    }
    sc.appendChild(grid);
  }

  // Discovered Cosmic Signatures section inside Star Chart
  const discSigs = signatures?.items.filter(it => signatures.isDiscovered(it.id)) || [];
  if (discSigs.length) {
    const h = document.createElement('div');
    h.className = 'sc-sec-title';
    h.textContent = `Detected Cosmic Signatures (${signatures.scannedCount()}/${COSMIC_SIGNATURES.length} scanned)`;
    sc.appendChild(h);
    const grid = document.createElement('div');
    grid.className = 'sc-grid';
    for (const it of discSigs) {
      const done = signatures.isScanned(it.id);
      const col = '#' + it.def.color.toString(16).padStart(6, '0');
      const card = document.createElement('div');
      card.className = 'sc-card' + (done ? ' done' : '');
      card.innerHTML = `
        <div class="sc-top">
          <div class="ov-sel-glyph sig" style="width:42px;height:42px;font-size:20px;color:${col}">${sigTypeGlyph(it.def)}</div>
          <div class="sc-info">
            <b>${esc(it.def.name)}</b>
            <small>${esc(it.def.code)} · ${esc(it.def.au)}</small>
          </div>
          <span class="sc-stamps">${done ? '✓' : '◇'}</span>
        </div>
        <div class="sc-actions">
          <button class="sc-btn fly" style="grid-column:span 2">Warp To Signature</button>
        </div>
      `;
      card.querySelector('.fly').addEventListener('click', () => {
        toggleStarChart(false);
        selectTarget('sig', it.id);
        beginWarpTo({ kind: 'sig', id: it.id }, { autoLand: false, autoOrbit: true });
      });
      grid.appendChild(card);
    }
    sc.appendChild(grid);
  }
}

let _orreryRaf = 0;
let _orrerySelId = 'earth';
let _orreryRefreshDetail = null;

function _liveHelioAuLabel(id, meta) {
  if (id === 'sun') return meta?.au || '0 AU';
  const rec = (typeof world !== 'undefined' && world?.bodies) ? world.bodies.get(id) : null;
  const parRec = (rec?.parentId && world?.bodies) ? world.bodies.get(rec.parentId) : null;
  const helioAU = (rec?.trueHelioAU > 0 && isFinite(rec.trueHelioAU))
    ? rec.trueHelioAU
    : (parRec?.trueHelioAU > 0 && isFinite(parRec.trueHelioAU))
      ? parRec.trueHelioAU
      : 0;
  if (helioAU > 0) {
    const auStr = helioAU < 10
      ? `${helioAU.toFixed(2)} AU`
      : helioAU < 100
        ? `${helioAU.toFixed(1)} AU`
        : `${Math.round(helioAU).toLocaleString()} AU`;
    if (rec?.parentId) {
      const parName = parRec?.def?.name || getBodyMeta(rec.parentId)?.name || rec.parentId;
      if (id === 'moon') return `${auStr} (Orbits Earth · 384,400 km)`;
      return `${auStr} (Orbits ${parName})`;
    }
    return auStr;
  }
  return meta?.au || '';
}

function _stopOrreryLoop() {
  if (_orreryRaf) { cancelAnimationFrame(_orreryRaf); _orreryRaf = 0; }
}

function _layoutOrreryLabels(nodes, w, h) {
  const clampVal = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const uiRects = [
    { x0: 0, y0: 0, x1: 274, y1: 28 },
    { x0: 0, y0: h - 40, x1: 218, y1: h },
    { x0: w - 186, y0: h - 42, x1: w, y1: h }
  ];
  const discs = nodes.map(n => ({
    id: n.id,
    x: n.px,
    y: n.py,
    r: n.id === 'sun' ? n.sz + 3 : n.sz + (n.selected ? 6 : 3)
  }));
  const ringRects = nodes
    .filter(n => n.ring || n.id === 'saturn')
    .map(n => ({
      id: n.id,
      x0: n.px - n.sz * 2.4,
      y0: n.py - n.sz * 1.15,
      x1: n.px + n.sz * 2.4,
      y1: n.py + n.sz * 1.15
    }));
  const circleHitsBox = (cx, cy, r, bx, by, bw, bh) => {
    const dx = Math.max(0, Math.abs(cx - bx) - bw * 0.5);
    const dy = Math.max(0, Math.abs(cy - by) - bh * 0.5);
    return dx * dx + dy * dy < r * r;
  };
  const rectHitsUi = (bx, by, bw, bh, r, pad = 0) =>
    (bx + bw * 0.5) > (r.x0 - pad) && (bx - bw * 0.5) < (r.x1 + pad) &&
    (by + bh * 0.5) > (r.y0 - pad) && (by - bh * 0.5) < (r.y1 + pad);
  const boxesOverlap = (a, b, padX = 4, padY = 3) =>
    Math.abs(a.lx - b.lx) < (a.w + b.w) * 0.5 + padX &&
    Math.abs(a.ly - b.ly) < (a.h + b.h) * 0.5 + padY;

  const mercNode = nodes.find(n => n.id === 'mercury');
  const mercAng = mercNode ? mercNode.ang : 0;
  const placed = [];

  for (const n of nodes) {
    const minX = n.w * 0.5 + 6;
    const maxX = Math.max(minX, w - n.w * 0.5 - 6);
    const minY = 28 + n.h * 0.5;
    const maxY = Math.max(minY, h - 24 - n.h * 0.5);
    const cands = [];
    if (n.id === 'sun') {
      // Ecliptic-North CCW projection: Mercury sits at (+cos(mercAng), -sin(mercAng)), so opposite is (-cos, +sin)
      const oppX = -Math.cos(mercAng), oppY = Math.sin(mercAng);
      cands.push(
        [n.px, n.py - n.sz - 11],
        [n.px + oppX * (n.sz + n.w * 0.28 + 12), n.py + oppY * (n.sz + 13)],
        [n.px, n.py + n.sz + 12],
        [n.px - n.sz - n.w * 0.5 - 7, n.py],
        [n.px + n.sz + n.w * 0.5 + 7, n.py],
        [n.px - n.sz - n.w * 0.35 - 5, n.py - n.sz - 9],
        [n.px + n.sz + n.w * 0.35 + 5, n.py - n.sz - 9],
        [n.px - n.sz - n.w * 0.35 - 5, n.py + n.sz + 9],
        [n.px + n.sz + n.w * 0.35 + 5, n.py + n.sz + 9],
        [n.px, n.py - n.sz - 24],
        [n.px, n.py + n.sz + 24]
      );
    } else {
      const dY = n.sz + (n.selected ? 14 : 12);
      const ringHalfX = (n.ring || n.id === 'saturn') ? n.sz * 2.4 : n.sz;
      const dX = ringHalfX + n.w * 0.5 + (n.selected ? 9 : 7);
      // Outward radial unit vector in Ecliptic-North CCW canvas coordinates: (+cos(ang), -sin(ang))
      const ca = Math.cos(n.ang), sa = -Math.sin(n.ang);
      const outX = n.px + ca * (n.sz + n.w * 0.35 + 10);
      const outY = n.py + sa * (n.sz + 13);
      if (n.id === 'mercury') {
        cands.push(
          [outX, outY],
          [n.px, n.py + dY],
          [n.px, n.py - dY],
          [n.px + dX, n.py],
          [n.px - dX, n.py]
        );
      } else {
        cands.push(
          [n.px, n.py + dY],
          [n.px, n.py - dY],
          [outX, outY],
          [n.px + dX, n.py],
          [n.px - dX, n.py]
        );
      }
      cands.push(
        [n.px + (n.sz + n.w * 0.38 + 6), n.py + (n.sz + 10)],
        [n.px - (n.sz + n.w * 0.38 + 6), n.py + (n.sz + 10)],
        [n.px + (n.sz + n.w * 0.38 + 6), n.py - (n.sz + 10)],
        [n.px - (n.sz + n.w * 0.38 + 6), n.py - (n.sz + 10)],
        [n.px, n.py + dY + 15],
        [n.px, n.py - dY - 15],
        [n.px + dX + 14, n.py + 12],
        [n.px - dX - 14, n.py - 12],
        [n.px + dX + 24, n.py],
        [n.px - dX - 24, n.py],
        [n.px, n.py + dY + 30],
        [n.px, n.py - dY - 30],
        [n.px + ca * (n.sz + n.w * 0.45 + 24), n.py + sa * (n.sz + 28)],
        [n.px - sa * (n.sz + n.w * 0.45 + 18), n.py + ca * (n.sz + 22)],
        [n.px + sa * (n.sz + n.w * 0.45 + 18), n.py - ca * (n.sz + 22)]
      );
    }

    let bestX = clampVal(cands[0][0], minX, maxX);
    let bestY = clampVal(cands[0][1], minY, maxY);
    let bestScore = Infinity;
    for (let ci = 0; ci < cands.length; ci++) {
      const cx0 = clampVal(cands[ci][0], minX, maxX);
      const cy0 = clampVal(cands[ci][1], minY, maxY);
      let score = ci * 0.7 + Math.hypot(cx0 - n.px, cy0 - n.py) * 0.04;
      for (const p of placed) {
        if (Math.abs(cx0 - p.lx) < (n.w + p.w) * 0.5 + 4 && Math.abs(cy0 - p.ly) < (n.h + p.h) * 0.5 + 3) {
          score += 1200;
        }
      }
      for (const d of discs) {
        if (circleHitsBox(d.x, d.y, d.r, cx0, cy0, n.w, n.h)) {
          score += d.id === 'sun' ? 420 : 300;
        }
      }
      for (const rr of ringRects) {
        if (rectHitsUi(cx0, cy0, n.w, n.h, rr, 2)) {
          score += 620;
        }
      }
      for (const u of uiRects) {
        if (rectHitsUi(cx0, cy0, n.w, n.h, u)) score += 140;
      }
      if (score < bestScore) {
        bestScore = score;
        bestX = cx0;
        bestY = cy0;
        if (score < 3.0) break;
      }
    }
    n.lx = bestX;
    n.ly = bestY;
    n._minX = minX; n._maxX = maxX;
    n._minY = minY; n._maxY = maxY;
    placed.push(n);
  }

  // Pairwise bounding-box de-overlap relaxation pass across all planet labels
  for (let iter = 0; iter < 24; iter++) {
    let anyOverlap = false;
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        if (!boxesOverlap(a, b, 4, 3)) continue;
        anyOverlap = true;
        const ovX = (a.w + b.w) * 0.5 + 4 - Math.abs(a.lx - b.lx);
        const ovY = (a.h + b.h) * 0.5 + 3 - Math.abs(a.ly - b.ly);
        const aShare = a.id === 'sun' ? 0.25 : 0.5;
        const bShare = 1 - aShare;
        if (ovY <= ovX * 0.9) {
          const dir = (b.ly >= a.ly) ? 1 : -1;
          const push = ovY + 1.0;
          a.ly = clampVal(a.ly - dir * push * aShare, a._minY, a._maxY);
          b.ly = clampVal(b.ly + dir * push * bShare, b._minY, b._maxY);
        } else {
          const dir = (b.lx >= a.lx) ? 1 : -1;
          const push = ovX + 1.0;
          a.lx = clampVal(a.lx - dir * push * aShare, a._minX, a._maxX);
          b.lx = clampVal(b.lx + dir * push * bShare, b._minX, b._maxX);
        }
      }
      for (const rr of ringRects) {
        const rcx = (rr.x0 + rr.x1) * 0.5;
        const rcy = (rr.y0 + rr.y1) * 0.5;
        const rw = rr.x1 - rr.x0;
        const rh = rr.y1 - rr.y0;
        const ovX = (a.w + rw) * 0.5 + 2 - Math.abs(a.lx - rcx);
        const ovY = (a.h + rh) * 0.5 + 2 - Math.abs(a.ly - rcy);
        if (ovX > 0 && ovY > 0) {
          anyOverlap = true;
          if (ovY <= ovX) {
            const dir = a.ly >= rcy ? 1 : -1;
            const nextY = clampVal(a.ly + dir * (ovY + 1.0), a._minY, a._maxY);
            if (Math.abs(nextY - a.ly) > 0.5) a.ly = nextY;
            else a.ly = clampVal(rcy - dir * ((a.h + rh) * 0.5 + 3.0), a._minY, a._maxY);
          } else {
            const dir = a.lx >= rcx ? 1 : -1;
            const nextX = clampVal(a.lx + dir * (ovX + 1.0), a._minX, a._maxX);
            if (Math.abs(nextX - a.lx) > 0.5) a.lx = nextX;
            else a.lx = clampVal(rcx - dir * ((a.w + rw) * 0.5 + 3.0), a._minX, a._maxX);
          }
        }
      }
    }
    if (!anyOverlap) break;
  }
  return placed;
}

function _renderInteractiveOrrery(sc) {
  _stopOrreryLoop();
  const selFromHud = eveHud?.selected?.kind === 'world' ? eveHud.selected.id : null;
  if (selFromHud && WORLD_MISSIONS.some(m => m.bodyId === selFromHud)) _orrerySelId = selFromHud;

  const wrap = document.createElement('div');
  wrap.className = 'sc-orrery-wrap';
  wrap.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 295px;gap:12px;align-items:stretch;min-height:430px;';
  wrap.innerHTML = `
    <div style="position:relative;border-radius:12px;border:1px solid rgba(110,205,255,0.22);background:radial-gradient(circle at 50% 50%,rgba(16,32,64,0.88),rgba(5,10,22,0.96));overflow:hidden;min-height:420px;">
      <canvas id="sc-orrery-canvas" style="display:block;width:100%;height:100%;cursor:pointer;"></canvas>
      <div style="position:absolute;left:12px;top:10px;font-size:11px;letter-spacing:0.06em;color:rgba(168,218,255,0.82);pointer-events:none;font-weight:700;">LIVE KEPLERIAN ORRERY · CLICK ANY WORLD</div>
      <button type="button" id="sc-orrery-overlook" style="position:absolute;right:10px;bottom:10px;padding:6px 12px;border-radius:99px;border:1px solid rgba(138,220,255,0.42);background:rgba(10,22,48,0.86);color:#d8f1ff;font-size:11.5px;font-weight:700;cursor:pointer;">🌌 Interstellar Overlook</button>
    </div>
    <div id="sc-orrery-detail" style="display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:12px;border:1px solid rgba(110,205,255,0.22);background:rgba(8,16,34,0.86);"></div>
  `;
  if (window.innerWidth < 820) wrap.style.gridTemplateColumns = '1fr';
  sc.appendChild(wrap);

  wrap.querySelector('#sc-orrery-overlook').onclick = () => {
    toggleStarChart(false);
    flyToInterstellarVantage();
  };

  const ORB_RINGS = [
    { id: 'sun', rFrac: 0, sz: 14, col: '#ffd36b', label: 'Sun' },
    { id: 'mercury', rFrac: 0.13, sz: 4.5, col: '#b8b2aa', label: 'Mercury' },
    { id: 'venus', rFrac: 0.20, sz: 6, col: '#e8c488', label: 'Venus' },
    { id: 'earth', rFrac: 0.28, sz: 6.5, col: '#58b4ff', label: 'Earth' },
    { id: 'mars', rFrac: 0.36, sz: 5.5, col: '#e6784e', label: 'Mars' },
    { id: 'ceres', rFrac: 0.44, sz: 4, col: '#9aa4b2', label: 'Ceres' },
    { id: 'jupiter', rFrac: 0.55, sz: 10.5, col: '#e5a86c', label: 'Jupiter' },
    { id: 'saturn', rFrac: 0.67, sz: 9.2, col: '#edd095', label: 'Saturn', ring: true },
    { id: 'uranus', rFrac: 0.77, sz: 7.2, col: '#8ee6f5', label: 'Uranus' },
    { id: 'neptune', rFrac: 0.86, sz: 7.2, col: '#5b8cff', label: 'Neptune' },
    { id: 'pluto', rFrac: 0.94, sz: 4.6, col: '#d4b89c', label: 'Pluto' }
  ];

  const detailEl = wrap.querySelector('#sc-orrery-detail');
  const renderDetail = (id) => {
    _orrerySelId = id;
    const meta = getBodyMeta(id);
    const p = worldProgress(id);
    const parentBody = SOLAR_BODIES.find(b => b.id === id) || SOLAR_BODIES.find(b => (b.moons || []).some(m => m.id === id));
    const moons = (parentBody?.moons || []).filter(m => WORLD_MISSIONS.some(wm => wm.bodyId === m.id));
    const hasBase = typeof window.__hasOutpostOn === 'function' && window.__hasOutpostOn(id);
    const imgHtml = WORLD_PHOTOS[id]
      ? `<img src="${photoUrl(id)}" alt="" style="width:100%;height:126px;object-fit:cover;border-radius:8px;border:1px solid rgba(110,205,255,0.22);" />`
      : '';
    const moonHtml = moons.length
      ? `<div style="margin-top:4px;"><div style="font-size:10px;letter-spacing:0.08em;color:#8cb4d8;font-weight:700;margin-bottom:5px;">MOONS OF ${esc((parentBody.name || '').toUpperCase())}</div><div style="display:flex;flex-wrap:wrap;gap:5px;">` +
        (parentBody.id !== id ? `<button type="button" class="era-chip" data-pick="${parentBody.id}">← ${esc(parentBody.name)}</button>` : '') +
        moons.map(m => `<button type="button" class="era-chip ${m.id === id ? 'on' : ''}" data-pick="${m.id}">${esc(m.name)}</button>`).join('') +
        `</div></div>`
      : '';
    const dwarfRow = id === 'ceres'
      ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;">${['vesta','ceres','pallas','hygiea'].map(d => `<button type="button" class="era-chip ${d===id?'on':''}" data-pick="${d}">${esc(getBodyMeta(d).name)}</button>`).join('')}</div>`
      : (id === 'pluto'
        ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;">${['pluto','haumea','quaoar','makemake','gonggong','eris','sedna'].map(d => `<button type="button" class="era-chip ${d===id?'on':''}" data-pick="${d}">${esc(getBodyMeta(d).name)}</button>`).join('')}</div>`
        : '');

    detailEl.innerHTML = `
      ${imgHtml}
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <b style="font-size:17px;color:#f0f8ff;">${esc(meta.name)}</b>
          <span style="font-size:11px;color:#7ee7ff;font-weight:700;">${p.scans}/${p.total} Sites${hasBase ? ' · ⛺ Base' : ''}</span>
        </div>
        <div style="font-size:12px;color:#9fc0e0;margin-top:2px;">${esc(_liveHelioAuLabel(id, meta))}${meta.diameter ? ' · ' + esc(meta.diameter) : ''}</div>
        <div style="font-size:12px;color:#cde4fb;margin-top:6px;line-height:1.4;">${esc(meta.landmark || '')}</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px;">
        <button type="button" class="sc-btn fly" id="sc-or-warp">Warp To Orbit</button>
        <button type="button" class="sc-btn warp" id="sc-or-land">Land &amp; Explore</button>
      </div>
      ${moonHtml}
      ${dwarfRow}
      <div style="margin-top:auto;padding-top:8px;border-top:1px solid rgba(110,205,255,0.14);display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="era-chip" data-pick="comet">☄ Halley Comet</button>
        <button type="button" class="era-chip" id="sc-or-jup-ec">🌒 Io Eclipse</button>
      </div>
    `;
    detailEl.querySelector('#sc-or-warp').onclick = () => {
      toggleStarChart(false);
      selectTarget('world', id);
      beginWarpTo({ kind: 'world', id }, { autoLand: false, autoOrbit: true });
    };
    detailEl.querySelector('#sc-or-land').onclick = () => {
      toggleStarChart(false);
      warpToWorld(id, true);
    };
    detailEl.querySelector('#sc-or-jup-ec').onclick = () => {
      toggleStarChart(false);
      LivingCosmos?.watchEclipse?.('jupiter');
    };
    detailEl.querySelectorAll('[data-pick]').forEach(b => {
      b.onclick = () => { renderDetail(b.dataset.pick); audio?.tick(); };
    });
  };
  _orreryRefreshDetail = () => { if (detailEl.isConnected) renderDetail(_orrerySelId); };
  renderDetail(_orrerySelId);

  const canvas = wrap.querySelector('#sc-orrery-canvas');
  const hits = [];
  const draw = () => {
    if (!G.starChartOpen || !canvas.isConnected) { _orreryRaf = 0; return; }
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 560));
    const h = Math.max(260, Math.round(rect.height || 420));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.52;
    const maxR = Math.min(w, h) * 0.45;
    hits.length = 0;

    // Subtle Kuiper & Asteroid belt bands
    ctx.save();
    ctx.strokeStyle = 'rgba(130,190,255,0.08)';
    ctx.lineWidth = Math.max(8, maxR * 0.05);
    ctx.beginPath(); ctx.arc(cx, cy, maxR * 0.44, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,210,255,0.07)';
    ctx.lineWidth = Math.max(10, maxR * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy, maxR * 0.94, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    const labelNodes = [];
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    for (const item of ORB_RINGS) {
      const rr = item.rFrac * maxR;
      const rec = world.bodies.get(item.id);
      const ang = rec?.angle ?? 0;
      const px = item.rFrac === 0 ? cx : cx + Math.cos(ang) * rr;
      const py = item.rFrac === 0 ? cy : cy - Math.sin(ang) * rr;
      if (rr > 0) {
        ctx.strokeStyle = item.id === _orrerySelId ? 'rgba(110,231,255,0.44)' : 'rgba(130,185,245,0.16)';
        ctx.lineWidth = item.id === _orrerySelId ? 1.4 : 0.9;
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      }
      if (item.id === 'sun') {
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
        g.addColorStop(0, 'rgba(255,245,195,1)');
        g.addColorStop(0.45, 'rgba(255,190,72,0.75)');
        g.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
      }
      if (item.ring) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.35);
        ctx.strokeStyle = 'rgba(240,218,165,0.72)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.ellipse(0, 0, item.sz * 1.9, item.sz * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = item.col;
      ctx.beginPath(); ctx.arc(px, py, item.sz, 0, Math.PI * 2); ctx.fill();

      // Selection ring
      if (item.id === _orrerySelId) {
        ctx.strokeStyle = '#6ee7ff';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px, py, item.sz + 5, 0, Math.PI * 2); ctx.stroke();
      }
      // Outpost base beacon pin
      if (typeof window.__hasOutpostOn === 'function' && window.__hasOutpostOn(item.id)) {
        ctx.fillStyle = '#5bffb4';
        ctx.beginPath(); ctx.arc(px + item.sz + 2, py - item.sz, 3, 0, Math.PI * 2); ctx.fill();
      }
      const tw = ctx.measureText(item.label).width;
      labelNodes.push({
        id: item.id,
        label: item.label,
        px, py,
        sz: item.sz,
        ang,
        ring: !!item.ring,
        selected: item.id === _orrerySelId,
        w: tw + 8,
        h: 14
      });
      hits.push({ id: item.id, x: px, y: py, r: Math.max(18, item.sz + 10) });
    }

    // Draw all planet labels on top with guaranteed zero Sun/Mercury or inner-planet overlap
    _layoutOrreryLabels(labelNodes, w, h);
    ctx.save();
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const n of labelNodes) {
      const dist = Math.hypot(n.lx - n.px, n.ly - n.py);
      if (dist > n.sz + 20) {
        const ux = (n.lx - n.px) / dist, uy = (n.ly - n.py) / dist;
        ctx.strokeStyle = n.selected ? 'rgba(110,231,255,0.55)' : 'rgba(150,205,255,0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(n.px + ux * (n.sz + 3), n.py + uy * (n.sz + 3));
        ctx.lineTo(n.lx - ux * 8, n.ly - uy * 7);
        ctx.stroke();
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5,10,22,0.88)';
      ctx.strokeText(n.label, n.lx, n.ly);
      ctx.fillStyle = n.selected ? '#ffffff' : 'rgba(218,238,255,0.88)';
      ctx.fillText(n.label, n.lx, n.ly);
    }
    ctx.restore();

    // Current J2000 ephemeris date, time-rate & visual-scale transparency footer
    const dateTxt = (typeof LivingCosmos !== 'undefined' && LivingCosmos.currentDateStr && LivingCosmos.currentDateStr !== 'LIVE')
      ? LivingCosmos.currentDateStr : 'J2000 EPHEMERIS';
    const rateTxt = (solarExtras?.timeRate ?? 1) + '×';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 10.5px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(138,220,255,0.80)';
    ctx.fillText(`${dateTxt}  ·  ORBIT ${rateTxt}`, 12, h - 25);
    ctx.font = '500 10px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(168,212,248,0.68)';
    ctx.fillText('Visual scale · Live J2000 positions', 12, h - 10);

    _orreryRaf = requestAnimationFrame(draw);
  };

  canvas.addEventListener('click', ev => {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null, bestD = Infinity;
    for (const h of hits) {
      const d = Math.hypot(x - h.x, y - h.y);
      if (d <= h.r && d < bestD) { best = h; bestD = d; }
    }
    if (best) { renderDetail(best.id); audio?.tick(); }
  });
  _orreryRaf = requestAnimationFrame(draw);
}

function toggleStarChart(force) {
  G.starChartOpen = force !== undefined ? force : !G.starChartOpen;
  if (G.starChartOpen) {
    renderNavigators();
    pointer.reset(); // a held stick must not keep steering under the chart (B7)
    keysDown.clear();
    window.ModalStack?.push?.('starchart', () => toggleStarChart(false));
  } else {
    _stopOrreryLoop();
    window.ModalStack?.remove?.('starchart');
  }
  show('starchart', G.starChartOpen);
  syncBodyClasses();
}

// ============================================================================
// Surface HUD
// ============================================================================
function renderSurfaceHud() {
  if (!surface.active || !surface.mission) return;
  const meta = getBodyMeta(surface.bodyId);
  $('surface-hud')?.classList.add('v52');
  if (window.innerWidth <= 680 && pointer?.touchUI && !G._phoneSurfOpened) {
    document.body.classList.add('surf-panel-open');
  }
  $('surf-world-name').textContent = meta.name;
  setText($('surf-world-meta'), '');

  const listEl = $('surf-landmarks');
  listEl.innerHTML = '';
  for (const f of surface.features) {
    const btn = document.createElement('button');
    btn.className = 'sl-item' + (f.scanned ? ' scanned' : '');
    btn.innerHTML = `<span class="sl-dot">${f.scanned ? '✓' : '◇'}</span><span>${esc(f.def.name)}</span>`;
    btn.title = `Walk to ${f.def.name}`;
    btn.addEventListener('click', () => {
      surface.walkToFeature(f.def.id);
      showBanner(`Walking to <b>${esc(f.def.name)}</b>`, 1.6);
    });
    listEl.appendChild(btn);
  }
  // Two big actions: Trivia Quiz + Back to Ship (plus Stargaze right from Earth!).
  setText($('btn-surf-challenges'), 'Trivia Quiz');
  setText($('btn-surf-launch'), 'Back to Ship');
  for (const id of ['btn-surf-facts', 'btn-surf-next']) { const b = $(id); if (b) b.style.display = 'none'; }
  let sgBtn = $('btn-surf-stargaze');
  if (!sgBtn && $('btn-surf-challenges')?.parentNode) {
    sgBtn = document.createElement('button');
    sgBtn.type = 'button';
    sgBtn.id = 'btn-surf-stargaze';
    sgBtn.className = 'sh-btn';
    sgBtn.style.cssText = 'background:linear-gradient(135deg,rgba(44,68,142,0.85),rgba(20,38,88,0.92));border-color:rgba(138,205,255,0.52);color:#e6f4ff;';
    sgBtn.textContent = 'Stargaze Night Sky';
    sgBtn.addEventListener('click', () => { if (typeof openStargaze === 'function') openStargaze('free'); });
    $('btn-surf-challenges').parentNode.insertBefore(sgBtn, $('btn-surf-launch'));
  }
  if (sgBtn) sgBtn.style.display = surface.bodyId === 'earth' ? '' : 'none';
  renderSurfaceProgress();
  buildCompass();
}

function renderSurfaceProgress() {
  if (!surface.active) return;
  const p = worldProgress(surface.bodyId);
  const el = $('surf-progress');
  if (!el) return;
  el.innerHTML = `<span class="sp-chip ${p.scans >= p.total ? 'ok' : ''}">${p.scans}/${p.total} Sites</span>${p.quiz ? '<span class="sp-chip ok">Quiz ✓</span>' : ''}`;
}

// --- Compass strip: bearings to landmarks, base and ship --------------------
const COMPASS_FOV = 1.5; // radians either side shown on the strip
let compassMarks = [];
function buildCompass() {
  const track = $('compass-track');
  if (!track) return;
  track.innerHTML = '';
  compassMarks = surface.getCompassTargets().map(tg => {
    const el = document.createElement('div');
    el.className = `cmp-mark ${tg.kind}`;
    el.style.setProperty('--c', '#' + tg.color.toString(16).padStart(6, '0'));
    el.innerHTML = `<i></i><span>${tg.kind === 'landmark' ? tg.label : tg.label.toUpperCase()}</span>`;
    track.appendChild(el);
    return { id: tg.id, el, x: null, done: null, dist: null };
  });
}

function updateCompass() {
  const track = $('compass-track');
  if (!track || !compassMarks.length) return;
  const w = track.clientWidth || 300;
  const targets = surface.getCompassTargets();
  const pad = 22;
  const placed = [];
  const items = [];
  for (let i = 0; i < targets.length && i < compassMarks.length; i++) {
    const tg = targets[i], m = compassMarks[i];
    const vis = Math.abs(tg.bearing) < COMPASS_FOV * 0.92;
    const b = clamp(tg.bearing, -COMPASS_FOV, COMPASS_FOV);
    const x = Math.round(clamp((0.5 + (b / COMPASS_FOV) * 0.5) * w, pad, Math.max(pad, w - pad)));
    if (x !== m.x) { m.x = x; m.el.style.transform = `translateX(${x}px)`; }
    m.el.classList.toggle('edge', !vis);
    if (tg.done !== m.done) { m.done = tg.done; m.el.classList.toggle('done', !!tg.done); }
    m.el.classList.toggle('near', tg.dist < 12);
    // Priority: center-most undone landmarks get labels first; edge markers show dot only (zero pile-up!)
    const prio = (tg.kind === 'landmark' ? (tg.done ? 2 : 0) : 3) + Math.abs(tg.bearing) * 0.6;
    items.push({ m, x, vis, prio });
  }
  items.sort((a, b) => a.prio - b.prio);
  const minGap = w < 300 ? 78 : 88;
  for (const it of items) {
    const sp = it.m.el.querySelector('span');
    if (!sp) continue;
    const nearEdge = !it.vis || it.x < 44 || it.x > w - 44;
    const collides = placed.some(px => Math.abs(px - it.x) < minGap);
    const showLbl = !nearEdge && !collides;
    sp.style.display = showLbl ? '' : 'none';
    if (showLbl) placed.push(it.x);
  }
}

// --- Context prompt: rebuilt only when its state changes (v1 rebuilt the
// button 60x/s, so taps on iPad often landed on a detached node, B1).
let ctxKey = '';
function updateSurfaceFrameHud() {
  updateCompass();
  const promptEl = $('surf-prompt');
  let key = '';
  if (G.phase === 'surface' && !G.challengeOpen && !surface.drone?.active) {
    const rs = surface.getRouteStatus();
    if (surface.scan) key = 'scan:' + surface.scan.f.def.id;
    else if (rs) key = 'route:' + rs.idx;
    else if (surface.nearFeature) key = 'feat:' + surface.nearFeature.def.id + ':' + (surface.nearFeature.scanned ? 1 : 0);
    else if (surface.nearBase) key = 'base';
    else if (surface.nearShip) key = 'ship';
  }
  if (key !== ctxKey) {
    ctxKey = key;
    if (!key) {
      promptEl.classList.add('hidden');
    } else if (key.startsWith('route:')) {
      const r = surface.getRouteStatus();
      promptEl.innerHTML = `<div class="ctx-btn route-chip v52"><span class="rt-k">ROUTE</span><b>${r.idx}/${r.total}</b><span class="rt-t" id="route-time">${r.started ? r.t.toFixed(1) : '--.-'}s</span><button class="rt-x" id="btn-route-x" aria-label="Abandon route">✕</button></div>`;
      $('btn-route-x').addEventListener('click', e => { e.stopPropagation(); surface.cancelRoute(); });
      promptEl.classList.remove('hidden');
    } else {
      // One tiny line: key + verb + name. No scan timing essays.
      let label = '', cls = '';
      if (key.startsWith('scan:')) label = `Scan ${surface.scan.f.def.name}`;
      else if (key.startsWith('feat:')) label = `${surface.nearFeature.scanned ? 'View' : 'Discover'} ${surface.nearFeature.def.name}`;
      else if (key === 'base') { label = 'Trivia Quiz'; cls = 'accent'; }
      else label = 'Board Ship';
      promptEl.innerHTML = `<button class="ctx-btn v52 ${cls}" id="btn-ctx-act"><b class="kbd">${pointer.touchUI ? 'Tap' : 'E'}</b><span>${esc(label)}</span></button>`;
      $('btn-ctx-act').addEventListener('click', e => { e.stopPropagation(); triggerSurfaceInteract(); });
      promptEl.classList.remove('hidden');
    }
  }
  if (key.startsWith('route:')) {
    const r = surface.getRouteStatus(), te = $('route-time');
    if (r && te && r.started) te.textContent = r.t.toFixed(1) + 's';
  }
}
