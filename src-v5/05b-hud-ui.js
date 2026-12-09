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
#surface-hud.v52 .sl-item{min-height:42px;font-size:13px;display:flex;align-items:center;gap:8px;text-align:left}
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
      }
    };
    eb.querySelector('#sc-date-pick').onchange = (ev) => {
      if (ev.target.value && typeof LivingCosmos !== 'undefined') {
        LivingCosmos.setRealDate(ev.target.value);
        eb.querySelector('#sc-date-today')?.classList.add('on');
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
    sb.innerHTML = `<span>EXPLORE</span>` +
      `<button type="button" class="era-chip" id="sc-act-eclipse">🌒 Watch Eclipse</button>` +
      `<button type="button" class="era-chip" id="sc-act-flare">☀️ Solar Flare &amp; Auroras</button>` +
      `<button type="button" class="era-chip" id="sc-act-comet">☄ Launch Oort Comet</button>` +
      `<button type="button" class="era-chip" id="sc-act-p10">⊕ Powers of Ten</button>` +
      `<button type="button" class="era-chip" id="sc-act-studio">📷 Photo Studio</button>`;
    sc.appendChild(sb);
    sb.querySelector('#sc-act-eclipse').onclick = () => { toggleStarChart(false); LivingCosmos?.watchEclipse?.('earth'); };
    sb.querySelector('#sc-act-flare').onclick = () => { toggleStarChart(false); LivingCosmos?.triggerSolarFlare?.(); };
    sb.querySelector('#sc-act-comet').onclick = () => { toggleStarChart(false); PhysicsSandbox?.launchOortComet?.(); PhysicsSandbox?.followComet?.(true); };
    sb.querySelector('#sc-act-p10').onclick = () => { toggleStarChart(false); PowersOfTen?.open?.(0); };
    sb.querySelector('#sc-act-studio').onclick = () => { toggleStarChart(false); PhotoStudio?.open?.(); };

    // Planetary magnetic fields removed from the UI; switch off any saved overlay quietly.
    if (solarExtras.scienceOn) solarExtras.setScienceOverlay?.(false, true);
  }
  const sections = [
    { title: 'Star & 8 Major Planets', ids: ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] },
    { title: 'Main Asteroid Belt (Between Mars & Jupiter)', ids: ['vesta', 'ceres', 'pallas', 'hygiea'] },
    { title: 'Kuiper Belt (Beyond Neptune · 30–55 AU)', ids: ['pluto', 'haumea', 'quaoar', 'makemake', 'gonggong', 'eris'] },
    { title: 'Inner Oort Cloud & Interstellar Frontier', ids: ['sedna'] },
    { title: 'Major Moons & Periodic Comet', ids: ['moon', 'europa', 'titan', 'comet'] }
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
            <small>${meta.au} · ${meta.landmark}</small>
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

function toggleStarChart(force) {
  G.starChartOpen = force !== undefined ? force : !G.starChartOpen;
  if (G.starChartOpen) {
    renderNavigators();
    pointer.reset(); // a held stick must not keep steering under the chart (B7)
    keysDown.clear();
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
