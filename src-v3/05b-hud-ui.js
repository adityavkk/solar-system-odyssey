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

  $('tag').textContent = SAVE.name
    ? `Captain ${SAVE.name}: chart all 8 planets, 5 dwarf planets, and walk their 3D surfaces.`
    : 'Fly across the Solar System and land on all 18 worlds to walk their 3D landmarks.';

  const row = $('powers-row');
  if (row && !row.childElementCount) {
    for (const p of COSMIC_POWERS) {
      const el = document.createElement('span');
      el.className = 'pw';
      el.textContent = p.icon;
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
  setText($('world-count'), `${countCompletedWorlds()} / ${WORLD_MISSIONS.length} Worlds`);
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

function updateQuickNavScrollCue() {
  const nav = $('quick-nav'), list = $('quick-nav-list');
  if (!nav || !list || nav.classList.contains('hidden')) return;
  const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth);
  nav.classList.toggle('has-left', list.scrollLeft > 4);
  nav.classList.toggle('has-right', maxScroll - list.scrollLeft > 4);
}

function updateSurfaceVehicleButtons() {
  const onSurface = G.state === 'run' && G.phase === 'surface' && surface.active;
  const isSolid = onSurface && surface.spec?.mode === 'solid';
  const isCloud = onSurface && surface.spec?.mode === 'clouddeck';
  show('sc-rover', isSolid);
  show('sc-probe', isCloud);
  if (isSolid) {
    const rb = $('sc-rover');
    rb?.classList.toggle('on', !!surface.inRover);
    setText(rb?.querySelector('.lbl'), surface.inRover ? 'EXIT' : 'ROVER');
    setText($('sc-jet')?.querySelector('.lbl'), surface.inRover ? 'TURBO' : 'JET');
  } else if (isCloud) {
    const pb = $('sc-probe');
    pb?.classList.toggle('busy', !!surface.activeProbe);
    setText($('sc-jet')?.querySelector('.lbl'), 'JET');
  }
  const hint = $('sc-hint');
  if (hint && onSurface) {
    setText(hint, isSolid
      ? (surface.inRover
          ? 'WASD drive/drift · Space jump · Shift turbo · V exit rover · E scan · Drag look'
          : 'WASD walk · Space jump · Shift jet · V hover-rover · E scan · Drag look')
      : 'WASD walk · Space jump · Shift jet · P drop probe · E scan · Drag look');
  }
}

function toggleSurfaceRover() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return false;
  if (surface.spec?.mode !== 'solid') return false;
  const on = surface.toggleRover();
  audio.roverToggle(on);
  updateSurfaceVehicleButtons();
  showBanner(on
    ? `<b>Hover-Rover deployed!</b> ${pointer?.touchUI ? 'Thumbstick steers · hold TURBO for drift boost' : 'WASD drift-drive · Shift turbo · Space low-G jump · V exit'}`
    : 'Hover-Rover stowed · Back on EVA foot.', 2.8);
  return on;
}

// --- Live Atmospheric Drop-Probe Telemetry HUD ---
function closeProbeHud() {
  show('probe-hud', false);
  G.probeHudT = 0;
}

function formatProbeTemp(c) {
  if (Math.abs(c) >= 10000) return `${Math.round(c / 1000).toLocaleString()}k °C`;
  return `${Math.round(c).toLocaleString()} °C`;
}

function openProbeHud(profile) {
  setText($('ph-title'), profile.title);
  const st = $('ph-status');
  if (st) { st.textContent = '● LIVE'; st.classList.remove('done'); }
  setText($('ph-bar-lbl'), profile.barLabel || 'Pressure');
  const layersEl = $('ph-layers');
  if (layersEl) {
    layersEl.innerHTML = profile.layers.map((l, i) =>
      `<div class="ph-layer" data-lidx="${i}"><b>○ ${esc(l.name)}</b><small>${esc(l.note)}</small></div>`
    ).join('');
  }
  $('ph-bar').style.height = '0%';
  $('ph-dot').style.top = '0%';
  G.probeHudT = 0;
  show('probe-hud', true);
}

function updateProbeHud(u, profile) {
  const pct = (u * 100).toFixed(1) + '%';
  $('ph-bar').style.height = pct;
  $('ph-dot').style.top = pct;
  const depth = Math.round(profile.maxDepth * Math.pow(u, 1.15));
  const press = profile.maxBar * Math.pow(u, 1.85);
  const wind = Math.round(profile.maxWind * (0.28 + 0.72 * Math.sin(u * Math.PI * 0.82)));
  const temp = lerp(profile.startTemp, profile.endTemp, Math.pow(u, 1.1));
  setText($('ph-depth'), `${depth.toLocaleString()} ${profile.unit}`);
  setText($('ph-press'), profile.barLabel ? `${press.toFixed(2)}` : `${(0.1 + press).toFixed(1)} bar`);
  setText($('ph-wind'), `${wind.toLocaleString()} km/h`);
  setText($('ph-temp'), formatProbeTemp(temp));
}

function triggerDropProbe() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return false;
  if (surface.spec?.mode !== 'clouddeck') {
    showBanner('Atmospheric Drop-Probes launch from gas/ice giant & Sun cloud decks!', 2.5);
    return false;
  }
  const bodyId = surface.bodyId;
  const res = surface.launchDropProbe({
    onLayer: (idx, layer) => {
      audio.probePing(idx);
      const row = $('ph-layers')?.querySelector(`.ph-layer[data-lidx="${idx}"]`);
      if (row) {
        row.classList.add('hit');
        const b = row.querySelector('b');
        if (b) b.textContent = `✓ ${layer.name}`;
      }
    },
    onTick: (u, prof) => updateProbeHud(u, prof),
    onComplete: (prof) => {
      const st = $('ph-status');
      if (st) { st.textContent = '✓ COMPLETE'; st.classList.add('done'); }
      updateProbeHud(1, prof);
      SAVE.probes = SAVE.probes || {};
      const first = !SAVE.probes[bodyId];
      SAVE.probes[bodyId] = true;
      const rew = first ? 14 : 5;
      SAVE.crystals = (SAVE.crystals || 0) + rew;
      if (first) SAVE.stars = (SAVE.stars || 0) + 1;
      persistSave();
      updateHudReadouts();
      updateSurfaceVehicleButtons();
      audio.crystal(true);
      G.probeHudT = 6.5;
      const meta = getBodyMeta(bodyId);
      showBanner(`<b>${meta.name} probe dive complete!</b> All 3 layers logged · <b>+${rew} Star Crystals</b>`, 4.0);
      missions?.report('probe', { bodyId });
    }
  });
  if (res === 'busy') { showBanner('Probe already descending · streaming telemetry!', 1.8); return false; }
  if (!res) return false;
  audio.probeLaunch();
  openProbeHud(surface.activeProbe.profile);
  updateSurfaceVehicleButtons();
  showBanner(`<b>Drop-Probe launched!</b> Streaming live ${getBodyMeta(bodyId).name} atmospheric telemetry…`, 2.6);
  return true;
}

function goToActiveMission() {
  if (G.state !== 'run' || !missions?.current) return;
  const m = missions.current;
  const tb = m.targetBody;
  if (!tb) return;
  if (G.phase === 'surface' && surface.bodyId === tb) {
    if (m.kind === 'probe') { triggerDropProbe(); return; }
    if (m.kind === 'rover_scan') {
      if (!surface.inRover) toggleSurfaceRover();
      if (m.featureId) surface.walkToFeature(m.featureId);
      return;
    }
    if (m.featureId) { surface.walkToFeature(m.featureId); showBanner(`Heading toward mission landmark…`, 2.0); return; }
    if (m.kind === 'geyser' || m.kind === 'thermal') {
      const g = surface.geysers?.[0];
      if (g) { surface.walkTarget = new THREE.Vector3(g.x, g.y, g.z); showBanner('Heading to nearest active vent!', 2.2); }
      return;
    }
    if (m.kind === 'dust_devil') {
      const dd = surface.dustDevils?.[0];
      if (dd) { surface.walkTarget = new THREE.Vector3(dd.x, 0, dd.z); showBanner('Chasing Martian Dust Devil!', 2.2); }
      return;
    }
  }
  if (m.kind === 'photo' || m.kind === 'assist' || m.kind === 'comet_shards') {
    flyAutopilotToWorld(tb);
  } else if (G.phase === 'surface') {
    warpToWorld(tb, true);
  } else {
    flyAutopilotToWorld(tb);
  }
}

function updateControlVisibility() {
  const inSpace = G.state === 'run' && G.phase === 'roam';
  const onSurface = G.state === 'run' && G.phase === 'surface';

  show('controls', inSpace);
  show('radar-wrap', inSpace);
  show('quick-nav', inSpace);
  show('surface-hud', onSurface);
  show('surface-controls', onSurface);
  show('compass', onSurface);
  show('mission-tracker', inSpace || onSurface);
  if (inSpace || onSurface) missions?.render();
  if (!inSpace) { show('land-prompt', false); show('telemetry', false); }
  if (!onSurface) closeProbeHud();

  if (inSpace) {
    setText($('c-speed').querySelector('.lbl') || $('c-speed'), G.speedMode === 'fast' ? 'MAX' : 'CRZ');
    $('c-alt').classList.toggle('on', G.highAlt);
    $('c-boost').classList.toggle('cool', G.boostCD > 0);
    requestAnimationFrame(updateQuickNavScrollCue);
  }
  updateSurfaceVehicleButtons();
  syncBodyClasses();
}

function renderNavigators() {
  const strip = $('quick-nav-list');
  strip.innerHTML = '';
  for (const m of WORLD_MISSIONS) {
    const meta = getBodyMeta(m.bodyId);
    const p = worldProgress(m.bodyId);
    const btn = document.createElement('button');
    btn.className = 'qn-pill' + (p.complete ? ' done' : (p.scans || p.quiz ? ' partial' : '')) + (meta.category === 'dwarf' ? ' dwarf' : '');
    btn.innerHTML = `<span>${meta.name}</span>${meta.category === 'dwarf' ? '<span class="qn-tag">DWARF</span>' : ''}${p.complete ? '<span class="qn-chk">✓</span>' : ''}`;
    btn.title = `Fly autopilot to ${meta.name}: ${meta.landmark}`;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      flyAutopilotToWorld(m.bodyId);
    });
    strip.appendChild(btn);
  }
  requestAnimationFrame(updateQuickNavScrollCue);

  const sc = $('starchart-body');
  sc.innerHTML = '';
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
          ${WORLD_PHOTOS[id] ? `<button class="sc-thumb photo-open" data-photo="${id}" aria-label="View ${meta.name} photo"><img src="${photoUrl(id)}" alt="" decoding="async" /></button>` : `<div class="sc-dot" style="background:#${(meta.color || 0x55d8ff).toString(16).padStart(6, '0')}"></div>`}
          <div class="sc-info">
            <b>${meta.name}</b>
            <small>${meta.au} · ${meta.landmark}</small>
          </div>
          <span class="sc-stamps" title="Landmarks scanned · challenge">${p.scans}/${p.total} · ${p.quiz ? '✓' : '○'}</span>
        </div>
        <div class="sc-actions">
          <button class="sc-btn fly">Autopilot</button>
          <button class="sc-btn warp">Land &amp; Explore</button>
        </div>
      `;
      bindPhotoButtons(card);
      card.querySelector('.fly').addEventListener('click', () => {
        toggleStarChart(false);
        flyAutopilotToWorld(id);
      });
      card.querySelector('.warp').addEventListener('click', () => {
        toggleStarChart(false);
        warpToWorld(id, true);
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
    const x = Math.round((0.5 + (b / COMPASS_FOV) * 0.5) * w);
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
  if (G.phase === 'surface' && !G.challengeOpen) {
    if (surface.scan) key = 'scan:' + surface.scan.f.def.id;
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
      if (key.startsWith('scan:')) { label = `Scanning ${surface.scan.f.def.name}…`; cls = 'scanning'; }
      else if (key.startsWith('feat:')) label = `${surface.nearFeature.scanned ? 'Re-scan' : 'Scan'} ${surface.nearFeature.def.name}`;
      else if (key === 'base') { label = `Open ${meta.name} Challenges`; cls = 'accent'; }
      else label = 'Board ship & launch';
      promptEl.innerHTML = `<button class="ctx-btn ${cls}" id="btn-ctx-act"><span class="ctx-ring"></span><b class="kbd">E</b><span>${label}</span></button>`;
      promptEl.classList.remove('hidden');
      $('btn-ctx-act').addEventListener('click', e => { e.stopPropagation(); triggerSurfaceInteract(); });
    }
  }
  if (surface.scan) {
    const ring = promptEl.querySelector('.ctx-ring');
    if (ring) ring.style.setProperty('--p', surface.scanProgress.toFixed(3));
  }
}
