// ============================================================================
// 05b-hud-ui.js — HUD helpers, star chart, surface HUD (progress, compass,
// context prompt with scan ring).
// ============================================================================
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
    ? `Captain ${SAVE.name}: command your frigate across 18 worlds, scan hidden cosmic signatures, and walk 54 3D landmarks.`
    : 'Command an exploration frigate across 18 real worlds, scan hidden cosmic signatures, and walk 54 3D planetary landmarks.';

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
  // v5: Orbital Era / Time Scrubber + Sky Constellations & Science Overlays bar
  if (typeof SOLAR_ERAS !== 'undefined' && typeof solarExtras !== 'undefined') {
    const eb = document.createElement('div');
    eb.className = 'sc-era-bar';
    eb.innerHTML = `<span>ORBITAL ERA</span>` +
      SOLAR_ERAS.map(er => `<button type="button" class="era-chip ${solarExtras.era === er.id ? 'on' : ''}" data-era="${er.id}">${er.label}</button>`).join('') +
      `<button type="button" class="era-chip ${constellationSky?.group?.visible ? 'on' : ''}" id="sc-tog-const" style="margin-left:auto">★ Constellations [K]</button>` +
      `<button type="button" class="era-chip ${solarExtras.scienceOn ? 'on' : ''}" id="sc-tog-sci">🧲 Magnetospheres &amp; L1–L5 [J]</button>`;
    sc.appendChild(eb);
    eb.querySelectorAll('[data-era]').forEach(b => b.onclick = () => solarExtras.setEra(b.dataset.era));
    eb.querySelector('#sc-tog-const').onclick = (ev) => {
      const on = !(SAVE.constellationsOn !== false);
      SAVE.constellationsOn = on; persistSave();
      constellationSky.setVisible(on);
      ev.currentTarget.classList.toggle('on', on);
      audio?.tick();
    };
    eb.querySelector('#sc-tog-sci').onclick = (ev) => {
      solarExtras.toggleScienceOverlay();
      ev.currentTarget.classList.toggle('on', solarExtras.scienceOn);
    };
  }
  const sections = [
    { title: 'Star & 8 Major Planets', ids: ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] },
    { title: 'All 5 Official IAU Dwarf Planets', ids: ['ceres', 'pluto', 'haumea', 'makemake', 'eris'] },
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
  $('surf-world-name').textContent = meta.name;
  $('surf-world-meta').textContent = `${meta.kind} · ${meta.au} · Gravity ${meta.gravity} · ${meta.temp}`;

  const listEl = $('surf-landmarks');
  listEl.innerHTML = '';
  for (const f of surface.features) {
    const btn = document.createElement('button');
    btn.className = 'sl-item' + (f.scanned ? ' scanned' : '');
    btn.innerHTML = `<span class="sl-dot">${f.scanned ? '✓' : '◇'}</span><span>${f.def.name}</span>`;
    btn.title = `Walk to ${f.def.name}`;
    btn.addEventListener('click', () => {
      surface.walkToFeature(f.def.id);
      showBanner(`Walking toward <b>${f.def.name}</b>`, 2.2);
    });
    listEl.appendChild(btn);
  }
  renderSurfaceProgress();
  buildCompass();
}

function renderSurfaceProgress() {
  if (!surface.active) return;
  const p = worldProgress(surface.bodyId);
  const el = $('surf-progress');
  if (!el) return;
  el.innerHTML = `
    <span class="sp-chip ${p.scans >= p.total ? 'ok' : ''}">Landmarks ${p.scans}/${p.total}</span>
    <span class="sp-chip ${surface.samplesTaken >= surface.samples.length ? 'ok' : ''}">Samples ${surface.samplesTaken}/${surface.samples.length}</span>
    <span class="sp-chip ${p.quiz ? 'ok' : ''}">Challenge ${p.quiz ? '✓' : '○'}</span>
  `;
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
  for (let i = 0; i < targets.length && i < compassMarks.length; i++) {
    const tg = targets[i], m = compassMarks[i];
    const vis = Math.abs(tg.bearing) < COMPASS_FOV;
    const b = clamp(tg.bearing, -COMPASS_FOV, COMPASS_FOV);
    const pad = 34;
    const x = Math.round(clamp((0.5 + (b / COMPASS_FOV) * 0.5) * w, pad, Math.max(pad, w - pad)));
    if (x !== m.x) { m.x = x; m.el.style.transform = `translateX(${x}px)`; }
    m.el.classList.toggle('edge', !vis);
    if (tg.done !== m.done) { m.done = tg.done; m.el.classList.toggle('done', !!tg.done); }
    const near = tg.dist < 12;
    m.el.classList.toggle('near', near);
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
    } else {
      const meta = getBodyMeta(surface.bodyId);
      let label = '', cls = '';
      if (key.startsWith('scan:')) { label = `Resonance lock · ${surface.scan.f.def.name}`; cls = 'scanning'; }
      else if (key.startsWith('feat:')) label = `${surface.nearFeature.scanned ? 'Re-scan' : 'Scan'} ${surface.nearFeature.def.name}`;
      else if (key === 'base') { label = `Open ${meta.name} Challenges`; cls = 'accent'; }
      else label = 'Board ship & launch';
      if (key.startsWith('route:')) {
        const r = surface.getRouteStatus();
        promptEl.innerHTML = `<div class="ctx-btn route-chip"><span class="rt-k">SURVEY ROUTE</span><b>${r.idx}/${r.total}</b><span class="rt-t" id="route-time">${r.started ? r.t.toFixed(1) : '--.-'}s</span><span class="rt-par">par ${r.par}s</span><button class="rt-x" id="btn-route-x" aria-label="Abandon route">✕</button></div>`;
        $('btn-route-x').addEventListener('click', e => { e.stopPropagation(); surface.cancelRoute(); });
      } else {
        promptEl.innerHTML = `<button class="ctx-btn ${cls}" id="btn-ctx-act"><span class="ctx-ring"></span><b class="kbd">E</b><span>${label}</span></button>`;
        $('btn-ctx-act').addEventListener('click', e => { e.stopPropagation(); triggerSurfaceInteract(); });
      }
      promptEl.classList.remove('hidden');
    }
  }
  if (key.startsWith('route:')) {
    const r = surface.getRouteStatus(), te = $('route-time');
    if (r && te && r.started) te.textContent = r.t.toFixed(1) + 's';
  }
  if (surface.scan) {
    const ring = promptEl.querySelector('.ctx-ring');
    if (ring) ring.style.setProperty('--p', surface.scanProgress.toFixed(3));
  }
}
