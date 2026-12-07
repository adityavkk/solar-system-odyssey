// ============================================================================
// 05f-progress.js — World progress model (3 landmark scans + challenge =
// world complete), landmark scan rewards and the completion celebration.
// ============================================================================
function worldProgress(bodyId) {
  const st = SAVE.worldStamps?.[bodyId] || {};
  const scans = Object.keys(SAVE.scannedLandmarks?.[bodyId] || {}).length;
  const total = (SURFACE_SPECS[bodyId]?.features || []).length || 3;
  return { scans, total, quiz: !!st.quiz, complete: !!st.complete || (scans >= total && !!st.quiz) };
}

function stampWorld(bodyId, key) {
  SAVE.worldStamps = SAVE.worldStamps || {};
  const st = SAVE.worldStamps[bodyId] = SAVE.worldStamps[bodyId] || {};
  st[key] = true;
  return st;
}

// Fires once per world when both halves are done.
function checkWorldComplete(bodyId) {
  const st = SAVE.worldStamps?.[bodyId] || {};
  if (st.complete) return false;
  const p = worldProgress(bodyId);
  if (p.scans < p.total || !p.quiz) return false;
  stampWorld(bodyId, 'complete');
  SAVE.crystals = (SAVE.crystals || 0) + 25;
  SAVE.stars = (SAVE.stars || 0) + 2;
  const gift = pickGiftChoices(1);
  if (gift.length) grantItem(gift[0].cat, gift[0].it.id);
  persistSave();
  audio.triumph();
  const meta = getBodyMeta(bodyId);
  const at = G.phase === 'surface' && surface.astronaut
    ? surface.astronaut.root.position.clone().add(new THREE.Vector3(0, 2, 0))
    : null;
  if (at) surface.fx.burst(at, { count: 60, speed: 10, size: 0.55, life: 1.3, colors: [0xffd24a, 0x4ce3a0, 0x55e2ff, 0xffffff] });
  findBaseByBody(bodyId)?.reveal();
  showBanner(`<b>${meta.name} complete!</b> +25 crystals${gift.length ? ` · Unlocked <b>${gift[0].it.name}</b>` : ''}`, 5);
  updateHudReadouts();
  renderNavigators();
  return true;
}

// --- Surface interaction (E key / context button) ---------------------------
function triggerSurfaceInteract() {
  if (G.phase !== 'surface' || G.challengeOpen) return;
  if (surface.nearFeature) {
    if (!surface.scan) surface.beginScan(onLandmarkScanned);
  } else if (surface.nearBase) {
    openChallengeModal('quiz');
  } else if (surface.nearShip) {
    leaveSurfaceToSpace();
  }
}

function onLandmarkScanned(def) {
  const id = surface.bodyId;
  SAVE.scannedLandmarks = SAVE.scannedLandmarks || {};
  const log = SAVE.scannedLandmarks[id] = SAVE.scannedLandmarks[id] || {};
  const wasNew = !log[def.id];
  log[def.id] = true;
  stampWorld(id, 'mini');
  if (wasNew) {
    SAVE.crystals = (SAVE.crystals || 0) + 12;
    SAVE.stars = (SAVE.stars || 0) + 1;
  }
  persistSave();
  updateHudReadouts();
  renderSurfaceHud();
  renderNavigators();

  const p = worldProgress(id);
  const dc = $('discovery-card');
  dc.innerHTML = `
    <div class="dc-head">
      <span>FIELD SCAN ${p.scans}/${p.total} · ${def.name.toUpperCase()}</span>
      <button class="dc-close" id="btn-dc-close" aria-label="Close">✕</button>
    </div>
    <div class="dc-body">${def.fact}</div>
    ${wasNew ? '<div class="dc-reward">+12 Star Crystals · Landmark Logged</div>' : ''}
    ${p.scans >= p.total && !p.quiz ? '<div class="dc-next">All landmarks scanned · Visit the base for the challenge</div>' : ''}
  `;
  show('discovery-card', true);
  $('btn-dc-close').onclick = () => show('discovery-card', false);
  G.discoveryTimer = 9.0;
  speech.say([def.name, def.fact], { pitch: 1.12 });
  missions?.report('scan', { bodyId: id, featureId: def.id, inRover: !!surface.inRover });
  checkWorldComplete(id);
}
