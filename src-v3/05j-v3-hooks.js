// ============================================================================
// 05j-v3-hooks.js — Glue for v3 mechanics: Hover-Rover / drop-probe triggers,
// surface toy rewards, Halley's tail surfing (streaks, shard combos), the
// probe telemetry panel, surface button visibility and quick-nav scroll cues.
// ============================================================================

// --- Surface: rover + probe ---------------------------------------------------
function triggerRover() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return;
  const r = surface.toggleRover();
  if (r === null) {
    showBanner(surface.spec?.mode === 'clouddeck' ? 'No ground to drive on here. Try the drop-probe at the deck edge.' : 'Finish the scan first.', 2.2);
    return;
  }
  if (r === 'on') showBanner(pointer.touchUI ? '<b>Hover-Rover</b> · stick steers · JUMP hops · JET boosts' : '<b>Hover-Rover</b> · W/S throttle · A/D steer · Space hop · Shift boost · V to hop out', 3.2);
  updateV3SurfaceButtons(true);
}

function triggerProbe() {
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen) return;
  if (!surface.launchProbe()) {
    showBanner(surface.spec?.mode === 'clouddeck' ? 'Walk to the edge of a deck to launch a probe.' : 'Probes launch from gas-giant and Sun decks.', 2.2);
    return;
  }
  show('probe-hud', true);
  showBanner('<b>Probe away!</b> Watch the live telemetry', 2.4);
}

function onSurfaceToy(kind, info) {
  const pay = { geyser: 4, vent: 4, devil: 5, probe: 12 }[kind];
  if (kind === 'roverDist') { missionEvent('roverDist', { amount: info.meters }); return; }
  if (pay) {
    SAVE.crystals = (SAVE.crystals || 0) + pay;
    persistSave();
    updateHudReadouts();
    audio.crystal(true);
  }
  const label = { geyser: 'Geyser ride!', vent: 'Thermal vent lift!', devil: 'Dust devil launch!', probe: `Probe reached ${info.km} km before signal loss!` }[kind];
  if (label) showBanner(`<b>${label}</b> +${pay} crystals`, 2.4);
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
  const probe = on && surface.canLaunchProbe();
  const scan = on && !!(surface.nearFeature || surface.nearBase || surface.nearShip);
  const key = `${rover}|${probe}|${scan}|${surface.rover?.active}`;
  if (key === _v3BtnKey && !force) return;
  _v3BtnKey = key;
  show('sc-rover', rover);
  $('sc-rover').classList.toggle('on', !!surface.rover?.active);
  setText($('sc-rover'), surface.rover?.active ? 'EXIT' : 'ROVER');
  show('sc-probe', probe);
  show('sc-scan', scan);
}

function updateProbeHud() {
  const tel = G.phase === 'surface' ? surface.getProbeTelemetry() : null;
  const el = $('probe-hud');
  if (!tel) { if (!el.classList.contains('hidden')) show('probe-hud', false); return; }
  if (el.classList.contains('hidden')) show('probe-hud', true);
  el.innerHTML = `
    <div class="ph-head">${tel.done ? 'SIGNAL LOST' : 'PROBE TELEMETRY'} · ${esc(getBodyMeta(surface.bodyId).name)}</div>
    <div class="ph-grid">
      <span>Depth</span><b>${Math.round(tel.km)} km</b>
      <span>Pressure</span><b>${tel.bar} bar</b>
      <span>Temp</span><b>${tel.tempK.toLocaleString()} K</b>
      <span>Speed</span><b>${tel.speed} km/h</b>
    </div>
    <div class="ph-layer">${esc(tel.layer)}</div>
    <div class="ph-bar"><i style="width:${Math.round(tel.frac * 100)}%"></i></div>`;
}

function updateV3Hud() {
  if (G.state !== 'run') return;
  if (G.phase === 'surface') { updateV3SurfaceButtons(); updateProbeHud(); }
}

// --- Quick-nav scroll cues ----------------------------------------------------
function updateQuickNavCues() {
  const list = $('quick-nav-list'), wrap = $('quick-nav');
  if (!list || !wrap) return;
  const max = list.scrollWidth - list.clientWidth;
  wrap.classList.toggle('can-left', list.scrollLeft > 4);
  wrap.classList.toggle('can-right', list.scrollLeft < max - 4);
}

function bindQuickNavCues() {
  const list = $('quick-nav-list');
  const nudge = dir => list.scrollBy({ left: dir * list.clientWidth * 0.7, behavior: 'smooth' });
  bindBtn('qn-left', () => nudge(-1));
  bindBtn('qn-right', () => nudge(1));
  list.addEventListener('scroll', updateQuickNavCues, { passive: true });
  list.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { list.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  window.addEventListener('resize', updateQuickNavCues);
  new MutationObserver(updateQuickNavCues).observe(list, { childList: true });
  updateQuickNavCues();
}
