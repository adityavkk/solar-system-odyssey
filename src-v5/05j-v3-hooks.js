// ============================================================================
// 05j-v3-hooks.js — Glue for v3 mechanics: Hover-Rover / drop-probe triggers,
// surface toy rewards, Halley's tail surfing (streaks, shard combos), the
// LIVE DEEP PROBE telemetry card, the right-side card stack, surface button
// visibility (JET becomes TURBO while driving) and quick-nav scroll cues.
// ============================================================================

// --- Surface: rover + probe ---------------------------------------------------
function triggerRover() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return;
  if (surface.scan) surface.cancelScan();
  if (surface.drone?.active) surface.setEvaTool?.(1);
  const r = surface.toggleRover();
  if (r === null) {
    showBanner(surface.spec?.mode === 'clouddeck' ? 'Cloud deck — try Drop-Probe!' : 'Rover unavailable right now.', 2.0);
    return;
  }
  if (r === 'on') showBanner('<b>Hover-Rover</b> · Tap ground or steer to drive', 2.2);
  updateV3SurfaceButtons(true);
}

// Launches from anywhere on a gas-giant / ice-giant / Sun deck: the probe
// arcs over the nearest deck rim and dives into the clouds (06e).
function triggerProbe() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return;
  const r = surface.launchProbe();
  if (r === 'busy') { showBanner('Probe already descending · watch the <b>live telemetry</b>', 1.8); return; }
  if (!r) {
    showBanner(surface.spec?.mode === 'clouddeck' ? 'Probe bay recharging…' : 'Drop-probes launch from Jupiter, Saturn, Uranus, Neptune and the Sun.', 2.2);
    return;
  }
  updateProbeHud();
  updateV3SurfaceButtons(true);
  showBanner('<b>Drop-Probe launched!</b> Streaming live telemetry', 2.4);
}

function onSurfaceToy(kind, info = {}) {
  if (kind === 'roverDist') { missionEvent('roverDist', { amount: info.meters }); return; }
  const defaultPay = { geyser: 4, vent: 4, devil: 5, probe: 12, plumeRing: 8, arcRing: 4, arcComplete: 12, worldStation: 8, stormRing: 6 }[kind];
  const pay = typeof info.reward === 'number' ? info.reward : defaultPay;
  if (pay > 0) {
    SAVE.crystals = (SAVE.crystals || 0) + pay;
    persistSave();
    updateHudReadouts();
    if (typeof info.pitch === 'number') audio.tone(info.pitch, { type: 'sine', dur: 0.28, vol: 0.13, echo: true });
    else audio.crystal(true);
  }
  if (kind === 'probeLayer') {
    audio.tone(620 + info.i * 160, { dur: 0.16, vol: 0.08, echo: true });
    showBanner(`<b>Layer ${info.i + 1}/3 breakthrough</b> · ${esc(info.name)}`, 2.2);
    return;
  }
  if (info.banner) {
    showBanner(info.banner + (pay > 0 ? ` · <b>+${pay} ◆</b>` : ''), info.dur || 2.8);
    missionEvent(kind, { bodyId: info.bodyId });
    return;
  }
  const label = info.label || {
    geyser: 'Geyser ride!',
    vent: 'Thermal vent lift!',
    devil: 'Dust devil launch!',
    probe: `Probe reached ${Number(info.km).toLocaleString()} km before signal loss!`,
    plumeRing: info.name || 'Plume sample ring captured!',
    arcRing: info.name || 'Low-G gravity ring!',
    arcComplete: info.name || 'Gravity arc complete!',
    worldStation: info.name || 'Field experiment activated!',
    stormRing: info.name || 'Storm conduit captured!'
  }[kind];
  if (label) {
    const tail = info.note ? ` · ${esc(info.note)}` : '';
    showBanner(`<b>${esc(label)}</b>${tail}${pay > 0 ? ` · +${pay} ◆` : ''}`, info.dur || 2.6);
  }
  missionEvent(kind, { bodyId: info.bodyId });
}

// --- Space: Halley's tail surfing ---------------------------------------------
function onCometTail(inTail) {
  const dt = G.frameDt || 0.016;
  if (inTail && !G.inTail) {
    G.inTail = true;
    audio.slingshot();
    showBanner('<b>Tail surfing!</b> Scoop the ice shards for combo crystals', 2.4);
  } else if (!inTail && G.inTail) G.inTail = false;
  if (!inTail) return;
  // The solar wind pushes you along the tail: free speed and streaking ice.
  G.speed = Math.max(G.speed, 34);
  composer.warpIntensity = Math.max(composer.warpIntensity, 0.4);
  if (Math.random() < dt * 40) {
    const back = new THREE.Vector3(-Math.sin(G.heading), 0, -Math.cos(G.heading));
    const side = new THREE.Vector3(back.z, 0, -back.x).multiplyScalar((Math.random() - 0.5) * 7);
    fx.spawn(G.pos.clone().add(side).add(new THREE.Vector3(0, (Math.random() - 0.5) * 3, 0)).addScaledVector(back, -6), {
      color: Math.random() < 0.5 ? 0x9fe8ff : 0xffffff, size: 0.35, life: 0.35, vel: back.multiplyScalar(60), drag: 0.2
    });
  }
}

function onCometShard(pos) {
  const now = performance.now() / 1000;
  G.shardCombo = now - (G.lastShardT || -99) < 4 ? (G.shardCombo || 0) + 1 : 1;
  G.lastShardT = now;
  const gain = 2 + G.shardCombo;
  SAVE.crystals = (SAVE.crystals || 0) + gain;
  persistSave();
  setText($('crystal-count'), String(SAVE.crystals));
  audio.crystal(true);
  if (G.shardCombo > 1) audio.tone(660 + G.shardCombo * 110, { dur: 0.16, vol: 0.08 });
  fx.burst(pos, { count: 18, speed: 6, size: 0.45, life: 0.6, colors: [0x9fe8ff, 0xffffff, 0xffe39a] });
  showBanner(`Ice shard${G.shardCombo > 1 ? ` <b>combo x${G.shardCombo}</b>` : ''} · +${gain} crystals`, 1.6);
  missionEvent('shard', {});
}

// --- Per-frame HUD --------------------------------------------------------------
let _v3BtnKey = '';
function updateV3SurfaceButtons(force = false) {
  const on = G.state === 'run' && G.phase === 'surface';
  const rover = on && surface.canRover();
  const driving = on && !!surface.rover?.active;
  // PROBE stays on screen for the whole visit to a probe world (LIVE while one is out).
  const probe = on && surface.spec?.mode === 'clouddeck' && !!PROBE_PROFILES[surface.bodyId];
  const probeBusy = probe && !!surface.probe;
  const scan = on && !!(surface.nearFeature || surface.nearBase || surface.nearShip);
  const key = `${rover}|${probe}|${probeBusy}|${scan}|${driving}|${pointer.touchUI}`;
  if (key === _v3BtnKey && !force) return;
  _v3BtnKey = key;
  show('sc-rover', rover);
  $('sc-rover').classList.toggle('on', driving);
  setText($('sc-rover'), driving ? 'EXIT' : 'ROVER');
  show('sc-probe', probe);
  $('sc-probe').classList.toggle('busy', probeBusy);
  setText($('sc-probe'), probeBusy ? 'LIVE' : 'PROBE');
  show('sc-scan', scan && !driving);
  setText($('sc-scan'), 'INFO');
  // While driving the jetpack key is the rover turbo.
  setText($('sc-jet'), driving ? 'TURBO' : 'JET');
  $('sc-jet').classList.toggle('turbo', driving);
  setText($('sc-hint'), driving
    ? 'Drive · Tap to go · V exit'
    : 'WASD / Tap to move · Drag to look');
}

let _probeKey = '';
function updateProbeHud() {
  const tel = G.phase === 'surface' ? surface.getProbeTelemetry() : null;
  const el = $('probe-hud');
  if (!tel) { if (!el.classList.contains('hidden')) { show('probe-hud', false); _probeKey = ''; } return; }
  if (el.classList.contains('hidden')) show('probe-hud', true);
  const fmt = n => Math.round(n).toLocaleString();
  const press = tel.bar < 1 ? tel.bar.toFixed(2) : tel.bar < 10 ? tel.bar.toFixed(1) : fmt(tel.bar);
  const pct = Math.round(tel.frac * 100);
  const key = [tel.title, fmt(tel.km), press, fmt(tel.wind), fmt(tel.tempC), tel.hits.join(''), tel.done, tel.paid, pct].join('|');
  if (key === _probeKey) return;
  _probeKey = key;
  el.innerHTML = `
    <div class="ph-head"><span class="ph-title">LIVE DEEP PROBE · ${esc(tel.title)}</span><span class="ph-live${tel.done ? ' done' : ''}">${tel.done ? 'SIGNAL LOST' : tel.phase === 'arc' ? '● SEPARATION' : '● LIVE'}</span></div>
    <div class="ph-body">
      <div class="ph-gauge"><i style="height:${pct}%"></i><b style="top:${pct}%"></b></div>
      <div class="ph-right">
        <div class="ph-grid">
          <div class="ph-cell"><span>DEPTH</span><b>${fmt(tel.km)} km</b></div>
          <div class="ph-cell"><span>${esc(tel.pressLabel)}</span><b>${press} ${esc(tel.pressUnit)}</b></div>
          <div class="ph-cell"><span>WIND</span><b>${fmt(tel.wind)} km/h</b></div>
          <div class="ph-cell"><span>TEMP</span><b>${fmt(tel.tempC)} °C</b></div>
        </div>
        <div class="ph-layers">${tel.layers.map((l, i) => `<div class="ph-layer${tel.hits[i] ? ' hit' : ''}"><span class="ph-chk">✓</span><span><b>${esc(l.name)}</b><small>${esc(l.note)}</small></span></div>`).join('')}</div>
        <div class="ph-reward${tel.paid ? ' got' : ''}"><span class="crystal-icon"></span>${tel.paid ? `+${tel.reward} crystals earned` : `+${tel.reward} crystals at full depth`}</div>
      </div>
    </div>`;
}

// Surface right-side card stack & Space left-side card stack so NO cards ever overlap.
const RIGHT_STACK = ['mission-tracker', 'v9-media-peek', 'probe-hud', 'discovery-card', 'photo-card'];
const LEFT_SPACE_STACK = ['mission-tracker', 'sig-card', 'photo-card'];
let _safeProbe = null;
function getSafeTop() {
  if (!_safeProbe) {
    _safeProbe = document.createElement('div');
    _safeProbe.style.cssText = 'position:fixed;left:0;width:0;height:0;visibility:hidden;pointer-events:none;top:var(--safe-t)';
    document.body.appendChild(_safeProbe);
  }
  return _safeProbe.offsetTop || 0;
}

function _getStackStartY(safeT) {
  const compact = document.body.classList.contains('touch-ui') || window.innerWidth <= 1180;
  let y = (compact ? 56 : 48) + safeT;
  const hud = $('hud');
  if (hud && !hud.classList.contains('hidden')) {
    const r = hud.getBoundingClientRect();
    if (r && r.bottom > 20 && r.bottom < 96) y = Math.max(y, Math.ceil(r.bottom + 4));
  }
  return y;
}

function layoutLeftStack() {
  const safeT = getSafeTop();
  let y = _getStackStartY(safeT);
  for (const id of LEFT_SPACE_STACK) {
    const el = $(id);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (el.classList.contains('hidden') || cs.display === 'none') continue;
    const top = `${Math.round(y)}px`;
    if (el.style.top !== top) el.style.top = top;
    y += el.offsetHeight + 8;
  }
}

function layoutRightStack() {
  const wide = window.innerWidth > 880;
  const safeT = getSafeTop();
  let y = _getStackStartY(safeT);
  const visorEl = $('v9-field-visor');
  if (visorEl && !visorEl.classList.contains('hidden')) {
    const telem = $('v9-telem');
    const tr = telem ? telem.getBoundingClientRect() : null;
    y = Math.max(y, tr && tr.height > 10 ? Math.ceil(tr.bottom + 8) : (302 + safeT));
  }
  for (const id of RIGHT_STACK) {
    const el = $(id);
    if (!el) continue;
    if (!wide) { if (el.style.top) el.style.top = ''; continue; }
    const cs = getComputedStyle(el);
    if (el.classList.contains('hidden') || cs.display === 'none') continue;
    const top = `${Math.round(y)}px`;
    if (el.style.top !== top) el.style.top = top;
    y += el.offsetHeight + 8;
  }
}

function updateV3Hud() {
  if (G.state !== 'run') return;
  if (G.phase === 'surface') {
    updateV3SurfaceButtons();
    updateProbeHud();
    layoutRightStack();
  } else {
    layoutLeftStack();
  }
}

// Retained as safe no-ops in v4 (EVE Overview replaces bottom quick-nav bar)
function updateQuickNavCues() {}
function bindQuickNavCues() {}
