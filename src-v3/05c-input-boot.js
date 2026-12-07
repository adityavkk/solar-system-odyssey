// ============================================================================
// 05c-input-boot.js — Activation unlock, pointer / keyboard bindings,
// settings, main render loop and boot.
// ============================================================================

// --- iOS audio activation ----------------------------------------------------
// WebKit only treats click / pointerup / touchend / keydown as user activation
// (pointerdown is NOT one, which is why v1 often stayed silent on iPad).
// Capture phase so stopPropagation in UI handlers can never swallow it.
for (const ev of ['click', 'pointerup', 'touchend', 'keydown']) {
  window.addEventListener(ev, () => { audio.unlock(); speech.prime(); }, { capture: true, passive: true });
}

// --- Canvas pointer routing (stick / look / pinch / tap) -------------------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const eclipticPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const pointer = new PointerRouter({
  el: renderer.domElement,
  stickEl: $('vstick'),
  knobEl: $('vstick-knob'),
  canUseStick: () => G.state === 'run' && (G.phase === 'roam' || G.phase === 'surface') && !G.challengeOpen && !G.starChartOpen && !LB.open,
  onTap: handleTap
});

function handleTap(x, y) {
  if (G.state !== 'run' || G.challengeOpen || G.starChartOpen || LB.open) return;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (G.phase === 'surface') {
    const grounds = surface.worldGroup.children.filter(c => c.name === 'surface_ground');
    const hit = raycaster.intersectObjects(grounds, false)[0];
    if (hit) {
      surface.walkTarget = hit.point.clone();
      surface.fx.burst(hit.point.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 8, speed: 2, size: 0.25, life: 0.4, colors: [0x55e2ff, 0xffffff] });
    }
    return;
  }
  if (G.phase !== 'roam') return;
  for (const b of G.bases) {
    if (raycaster.intersectObject(b.root, true).length > 0) { flyAutopilotToWorld(b.bodyId); return; }
  }
  const planetMeshes = [...world.bodies.values()].filter(r => !r.parentId).map(r => r.mesh);
  const hitP = raycaster.intersectObjects(planetMeshes, false)[0];
  if (hitP && WORLD_MISSIONS.some(m => m.bodyId === hitP.object.userData.bodyId)) {
    flyAutopilotToWorld(hitP.object.userData.bodyId); return;
  }
  const pt = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(eclipticPlane, pt)) {
    const r = Math.hypot(pt.x, pt.z);
    if (r > 415) pt.multiplyScalar(415 / r);
    setAutopilotTo(pt, null);
  }
}

// --- Keyboard -------------------------------------------------------------
const MOVE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'];
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (LB.open) { if (k === 'Escape' || k === 'Enter') { e.preventDefault(); closeLightbox(); } return; }
  if (G.state === 'title' && k === 'Enter' && !(e.target instanceof HTMLButtonElement)) { openDiffPicker(); return; }
  if (G.state === 'diffpick') {
    if (k === 'Escape') goHome();
    return; // Enter / Space activate the focused rank button natively
  }
  if (G.state === 'hangar' && G.hangarReturnRun && k === 'Escape') { persistSave(); resumeRunFromHangar(); return; }
  if ((G.state === 'hangar' || G.state === 'codex') && k === 'Escape') { goHome(); return; }
  if (G.state !== 'run') return;

  if (challengeKey(e, k)) { e.preventDefault(); return; }
  if (G.challengeOpen) return;
  if (G.starChartOpen && (k === 'Escape' || k === 'm')) { e.preventDefault(); toggleStarChart(false); return; }
  if (k === 'm' && !e.repeat) { e.preventDefault(); toggleStarChart(); return; }
  if (G.starChartOpen) return;

  if (G.phase === 'surface') {
    if (MOVE_KEYS.includes(k) || k === 'Shift' || k === 'q') { e.preventDefault(); keysDown.add(k); }
    else if (k === ' ') { e.preventDefault(); if (!e.repeat) G.surfJumpQueued = true; }
    else if (k === 'v') { e.preventDefault(); if (!e.repeat) triggerRover(); }
    else if (k === 'p') { e.preventDefault(); if (!e.repeat) triggerProbe(); }
    else if (k === 'e') {
      e.preventDefault();
      if (!e.repeat && (surface.nearFeature || surface.nearBase || surface.nearShip)) triggerSurfaceInteract();
      else keysDown.add('e');
    }
    return;
  }

  if (G.phase === 'roam') {
    if (MOVE_KEYS.includes(k)) { e.preventDefault(); keysDown.add(k); }
    else if (e.repeat) return;
    else if (k === 'Shift') { e.preventDefault(); triggerBoost(); }
    else if (k === 'f' || k === ' ') { e.preventDefault(); toggleAltitude(); }
    else if (k === 'e' || k === 'Enter') { e.preventDefault(); triggerLandOrWarp(); }
    else if (k === 'r') { e.preventDefault(); toggleSpeedMode(); }
    else if (k === 't') { e.preventDefault(); triggerTelescope(); }
    else if (k === 'Tab') { e.preventDefault(); lockOntoNextBase(); }
  }
});
window.addEventListener('keyup', e => keysDown.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', () => { keysDown.clear(); G.surfJetHeld = false; pointer.reset(); });

// --- Buttons -----------------------------------------------------------------
function bindBtn(id, fn) {
  const el = $(id);
  if (el) el.addEventListener('click', e => { e.stopPropagation(); fn(); });
}

function toggleMute() {
  SAVE.muted = !SAVE.muted;
  audio.setMuted(SAVE.muted); speech.muted = SAVE.muted;
  if (SAVE.muted) speech.stop();
  persistSave(); updateHomeStats();
}
function cycleHudDiff() {
  G.diff = G.diff === 'easy' ? 'medium' : G.diff === 'medium' ? 'hard' : 'easy';
  SAVE.diff = G.diff; persistSave(); updateHudReadouts();
  if (G.challengeOpen) { G.challengeIdx = 0; renderChallengeModal(); }
  showBanner(`Rank: <b>${DIFF_CONFIG[G.diff].label}</b>`, 2.0);
}

bindBtn('btn-play', openDiffPicker);
bindBtn('btn-hangar', () => openHangar());
bindBtn('btn-hud-gear', () => openHangar('gear'));
bindBtn('btn-codex', openCodex);
bindBtn('btn-home', goHome);
bindBtn('btn-mute', toggleMute);
bindBtn('btn-mute-home', toggleMute);
bindBtn('btn-starchart', () => toggleStarChart());
bindBtn('btn-sc-close', () => toggleStarChart(false));
bindBtn('hud-diff-btn', cycleHudDiff);
bindBtn('radar-wrap', () => toggleStarChart(true));
bindBtn('btn-land', triggerLandOrWarp);

bindBtn('btn-surf-challenges', () => openChallengeModal('quiz'));
bindBtn('btn-surf-facts', () => openChallengeModal('facts'));
bindBtn('btn-surf-launch', () => leaveSurfaceToSpace());
bindBtn('btn-surf-next', () => {
  const idx = WORLD_MISSIONS.findIndex(m => m.bodyId === surface.bodyId);
  const nextM = WORLD_MISSIONS[(idx + 1) % WORLD_MISSIONS.length];
  warpToWorld(nextM.bodyId, true);
});
bindBtn('btn-surf-panel', () => document.body.classList.toggle('surf-panel-open'));
bindBtn('btn-cm-close', closeChallengeModal);
bindBtn('btn-ap-cancel', () => { clearAutopilot(); showBanner('Autopilot off · Manual flight.', 2.0); });
bindBtn('btn-ap-land', () => { if (G.targetBase) warpToWorld(G.targetBase.bodyId, true); });
$('challenge-modal').addEventListener('click', e => { if (e.target.id === 'challenge-modal') closeChallengeModal(); });
$('starchart').addEventListener('click', e => { if (e.target.id === 'starchart') toggleStarChart(false); });

document.querySelectorAll('.cm-tab').forEach(btn => {
  btn.addEventListener('click', () => { G.challengeTab = btn.dataset.tab; renderChallengeModal(); });
});

// Held / instant touch actions fire on pointerdown for zero-latency feel.
function bindHold(id, onDown, onUp) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.classList.add('press'); onDown();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(ev, () => { if (el.classList.contains('press')) { el.classList.remove('press'); onUp?.(); } });
  }
}
bindHold('sc-jump', () => { G.surfJumpQueued = true; });
bindHold('sc-jet', () => { G.surfJetHeld = true; }, () => { G.surfJetHeld = false; });
bindHold('sc-rover', triggerRover);
bindHold('sc-probe', triggerProbe);
bindHold('sc-scan', triggerSurfaceInteract);
Missions.bind();
bindQuickNavCues();
bindHold('c-find', lockOntoNextBase);
bindHold('c-speed', toggleSpeedMode);
bindHold('c-boost', triggerBoost);
bindHold('c-alt', toggleAltitude);
bindHold('c-warp', triggerLandOrWarp);
bindHold('c-scope', triggerTelescope);

document.querySelectorAll('#diff button').forEach(btn => {
  btn.addEventListener('click', () => startVoyage(btn.dataset.diff));
});

// --- Settings (touch mode, quality, ElevenLabs fallback) --------------------
function applyTouchMode() {
  const mode = SAVE.touchMode || 'auto';
  pointer.autoTouch = mode === 'auto';
  if (mode === 'on') pointer.setTouchUI(true);
  else if (mode === 'off') pointer.setTouchUI(false);
  else if (PLATFORM.touchPrimary) pointer.setTouchUI(true);
}

function syncSettingsUI() {
  const t = $('set-touch'), q = $('set-quality');
  if (t) t.value = SAVE.touchMode || 'auto';
  if (q) q.value = SAVE.quality || 'auto';
  const info = $('set-voice-info');
  if (info) {
    const src = { embedded: 'embedded in this file', sibling: 'narration-audio/ folder', speech: 'device voice' }[speech.mode];
    const missing = speech.mode === 'sibling' && speech.siblingState === 'missing' ? ' (folder not found: using device voice)' : '';
    info.textContent = `Narration: ${src}${missing} · Quality: ${quality.tier.id}${quality.forced ? ' (fixed)' : ' (auto)'}`;
  }
}

$('set-touch')?.addEventListener('change', e => {
  SAVE.touchMode = e.target.value; persistSave(); applyTouchMode();
});
$('set-quality')?.addEventListener('change', e => {
  SAVE.quality = e.target.value; persistSave();
  const id = SAVE.quality === 'auto' ? null : SAVE.quality;
  quality.forced = id;
  quality.downgrades = 0;
  const startId = id || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
  quality.set(QUALITY_TIERS.findIndex(tq => tq.id === startId));
  syncSettingsUI();
});

function syncElevenUI() {
  SAVE.eleven = SAVE.eleven || { enabled: false, proxyUrl: 'http://localhost:3847/api/tts', voiceId: ELEVEN_VOICES[0].id, modelId: 'eleven_flash_v2_5' };
  const en = $('el-enable'), vs = $('el-voice'), ms = $('el-model'), pu = $('el-proxy');
  if (!en) return;
  if (!vs.options.length) {
    for (const v of ELEVEN_VOICES) {
      const o = document.createElement('option');
      o.value = v.id; o.textContent = v.name;
      vs.appendChild(o);
    }
  }
  en.checked = !!SAVE.eleven.enabled;
  vs.value = SAVE.eleven.voiceId || ELEVEN_VOICES[0].id;
  ms.value = SAVE.eleven.modelId || 'eleven_flash_v2_5';
  pu.value = SAVE.eleven.proxyUrl || 'http://localhost:3847/api/tts';
}
syncElevenUI();
$('el-enable')?.addEventListener('change', e => { SAVE.eleven.enabled = e.target.checked; persistSave(); });
$('el-voice')?.addEventListener('change', e => { SAVE.eleven.voiceId = e.target.value; persistSave(); });
$('el-model')?.addEventListener('change', e => { SAVE.eleven.modelId = e.target.value; persistSave(); });
$('el-proxy')?.addEventListener('change', e => { SAVE.eleven.proxyUrl = e.target.value.trim(); persistSave(); });
bindBtn('btn-el-test', () => {
  speech.say('All starship telemetry nominal. Preparing for interplanetary transit across the Solar System.', { pitch: 1.1 });
});

// ============================================================================
// Main render loop
// ============================================================================
const clock = new THREE.Clock();
const FLARE_SUN_POS = new THREE.Vector3(0, 0, 0);
const _flareOC = new THREE.Vector3();
// Planets and moons between the camera and the Sun hide the flare.
function spaceSunVisibility(p, d, maxDist) {
  for (const rec of world.bodies.values()) {
    if (rec.id === 'sun' || !rec.worldPos) continue;
    _flareOC.copy(rec.worldPos).sub(p);
    const tc = _flareOC.dot(d);
    if (tc <= 0 || tc > maxDist) continue;
    const r = (rec.radius || 1) * 1.02;
    if (_flareOC.lengthSq() - tc * tc < r * r) return 0;
  }
  return 1;
}
let simTime = 0;

function tick() {
  requestAnimationFrame(tick);
  quality.frame(performance.now());
  const dt = Math.min(clock.getDelta(), 0.05);
  simTime += dt;
  GLOBAL_TIME.value = simTime;
  if (G.cheerT > 0) G.cheerT = Math.max(0, G.cheerT - dt);
  if (G.phase !== 'descent') composer.flash = Math.max(0, composer.flash - dt * 1.6);

  if (G.state === 'run') {
    updateRun(dt, simTime);
    updateV3Hud();
  } else {
    applyLookInput(dt);
    world.update(dt, simTime, { active: false, freezeOrbits: false }, {});
    placeHomeShowcase();
    ship.update(simTime, { landed: true });
    astronaut.update(simTime, G.cheerT > 0 ? 'happy' : 'idle');
  }

  if (G.state === 'run' && G.phase === 'surface') {
    composer.warpIntensity = damp(composer.warpIntensity, 0, 6, dt);
    composer.bloomStrength = 0.58;
    composer.updateFlare(camera, surface.sunDir, true, surface.vista?.flare || 0, (p, d, max) => surface.sunVisibility(p, d, max), dt);
    composer.render(surface.scene, camera);
  } else {
    if (waypointRing.visible) {
      waypointRing.scale.setScalar(1 + Math.sin(simTime * 5) * 0.14);
      waypointRing.rotation.z = simTime * 2;
    }
    fx.update(dt);
    updateSpaceCamera(dt, simTime);
    world.followSky(camera.position);
    const sunDist = camera.position.distanceTo(FLARE_SUN_POS);
    // Spacecraft solar-visor auto-exposure when flying near the Sun: keep full massive
    // scale while dialing back bloom, corona glare and optical starburst so it never blows out.
    const sunFar = clamp((sunDist - 24) / 95, 0, 1);
    composer.bloomStrength = lerp(0.32, 0.74, sunFar);
    if (world.sunCorona?.material?.uniforms?.uStrength) {
      world.sunCorona.material.uniforms.uStrength.value = lerp(0.34, 0.92, sunFar);
    }
    const flareStr = lerp(0.10, 0.82, sunFar);
    composer.updateFlare(camera, FLARE_SUN_POS, false, flareStr, spaceSunVisibility, dt);
    composer.render(scene, camera);
    updateOverlays(dt);
  }
}

applyTouchMode();
initLightbox();
goHome();
show('loading', false);
tick();

window.__cosmicGame = {
  G, world, surface, ship, astronaut, scene, camera, renderer, composer, quality, speech, audio, pointer, SAVE,
  startVoyage, warpToWorld, flyAutopilotToWorld, enterPlanetSurface, leaveSurfaceToSpace, beginAtmosphericDescent,
  triggerSurfaceInteract, triggerLandOrWarp, openChallengeModal, closeChallengeModal, answerChallenge, toggleStarChart,
  worldProgress, goHome, NARRATION_MAP,
  assists, scope, pip, triggerTelescope, onGravityAssist, openLightbox, closeLightbox, WORLD_PHOTOS, photoUrl,
  // v3
  Missions, MISSION_POOL, missionEvent, triggerRover, triggerProbe, hasGear, buyGear, GEAR_CATALOG, gearTuning,
  isPhotoUnlocked, COSMIC_FRIENDS, onCometShard, updateQuickNavCues
};
