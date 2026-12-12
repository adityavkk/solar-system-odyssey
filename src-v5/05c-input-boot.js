// ============================================================================
// 05c-input-boot.js — v4 Activation unlock, pointer / keyboard bindings,
// EVE HUD init, settings, main render loop and boot.
// ============================================================================

// --- iOS audio activation ----------------------------------------------------
for (const ev of ['click', 'pointerup', 'touchend', 'keydown']) {
  window.addEventListener(ev, () => { audio.unlock(); speech.prime(); }, { capture: true, passive: true });
}

// --- Canvas pointer routing (stick / 360° orbit / pinch / tap) -------------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const eclipticPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const pointer = new PointerRouter({
  el: renderer.domElement,
  stickEl: $('vstick') || $('stick'),
  knobEl: $('vstick-knob') || $('knob'),
  canUseStick: () => G.state === 'run' && (G.phase === 'roam' || G.phase === 'surface' || (G.phase === 'galaxy' && typeof galaxyExplorer !== 'undefined' && !!galaxyExplorer?.flyMode)) && !G.challengeOpen && !G.starChartOpen && !LB.open && !(typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active),
  onTap: handleTap,
  onDoubleTap: (x, y, meta) => !!window.ObjectTracker?.handleDoubleTap?.(x, y, meta?.firstPick ? { preferredHit: meta.firstPick } : undefined),
  onDown: handlePointerDown
});

G.tapFlyActive = false;
G.tapFlyPos = null;

function showTapRing(x, y) {
  const ring = document.createElement('div');
  ring.className = 'v52-tap-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 580);
}

function clearTapFly() {
  G.tapFlyActive = false;
  G.tapFlyPos = null;
  const ret = $('tap-fly-reticle');
  if (ret) ret.classList.add('hidden');
}

function setTapFlyTo(worldPos, screenX = null, screenY = null) {
  if (!worldPos || warpDrive.active) return;
  const pt = worldPos.clone();
  pt.y = clamp(pt.y, -200, 200);
  const r = Math.hypot(pt.x, pt.z);
  if (r > WORLD_EDGE - 10) {
    pt.x *= (WORLD_EDGE - 10) / r;
    pt.z *= (WORLD_EDGE - 10) / r;
  }
  if (orbitPilot.active) orbitPilot.stop();
  if (G.targetPos) clearAutopilot();
  G.tapFlyPos = pt;
  G.tapFlyActive = true;
  if (screenX !== null && screenY !== null) showTapRing(screenX, screenY);
  audio.tone(620, { type: 'sine', dur: 0.11, vol: 0.06, slide: 860 });
}

let _lastTapHit = { key: '', t: 0 };
let _lastEmptyOrbitTap = null;
let _pendingSurfaceTap = null;
const _surfPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function _raycastSurfaceTap(x, y) {
  const rect = renderer.domElement.getBoundingClientRect();
  const rw = rect.width || window.innerWidth || 1;
  const rh = rect.height || window.innerHeight || 1;
  ndc.set(((x - rect.left) / rw) * 2 - 1, -((y - rect.top) / rh) * 2 + 1);
  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(ndc, camera);
  surface.worldGroup?.updateMatrixWorld?.(true);
  // 1) Check direct landmark mesh hits first
  let hitFeat = null;
  if (Array.isArray(surface.features)) {
    for (const f of surface.features) {
      const grp = f.group || f.mesh;
      if (grp && raycaster.intersectObject(grp, true).length > 0) { hitFeat = f; break; }
    }
  }
  // 2) Raycast terrain mesh (terrainMesh + surface_ground, never astronaut) with y = surface.pos.y fallback plane
  let hitPt = null;
  const grounds = [];
  const astroRoot = surface.astronaut?.root || null;
  if (surface.terrainMesh && surface.terrainMesh !== astroRoot) grounds.push(surface.terrainMesh);
  for (const c of surface.worldGroup.children) {
    if (c.name === 'surface_ground' && c.isMesh && c !== astroRoot && !grounds.includes(c)) grounds.push(c);
  }
  const hit = grounds.length ? raycaster.intersectObjects(grounds, false)[0] : null;
  if (hit) {
    hitPt = hit.point.clone();
  } else {
    const baseY = surface.pos?.y || 0;
    _surfPlane.constant = -baseY;
    const fallback = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(_surfPlane, fallback)) {
      if (surface.spec?.mode !== 'clouddeck') {
        const hy = surface.getHeight(fallback.x, fallback.z);
        if (Math.abs(hy - baseY) > 0.05) {
          _surfPlane.constant = -hy;
          const refined = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(_surfPlane, refined)) fallback.copy(refined);
        }
      }
      fallback.y = surface.getHeight(fallback.x, fallback.z);
      hitPt = fallback;
    }
  }
  // 3) Check if tap is near any landmark (< 9m from ray hit)
  if (!hitFeat && hitPt && Array.isArray(surface.features)) {
    let bestD = 9.0;
    for (const f of surface.features) {
      const d = Math.hypot(f.pos.x - hitPt.x, f.pos.z - hitPt.z);
      if (d < bestD) { bestD = d; hitFeat = f; }
    }
  }
  return { hitFeat, hitPt };
}

function handlePointerDown(x, y) {
  _pendingSurfaceTap = null;
  if (G.state !== 'run' || G.phase !== 'surface' || G.challengeOpen || G.starChartOpen || LB.open) return;
  if (surface.drone?.active) return;
  const topEl = document.elementFromPoint(x, y);
  if (topEl && topEl !== renderer.domElement && !topEl.closest?.('#game')) return;
  const res = _raycastSurfaceTap(x, y);
  if (res.hitFeat || res.hitPt) {
    _pendingSurfaceTap = {
      x, y,
      t: performance.now(),
      bodyId: surface.bodyId,
      hitFeat: res.hitFeat,
      hitPt: res.hitPt
    };
  }
}

function handleTap(x, y) {
  if (performance.now() < (window.__v7DismissConsumeUntil || 0)) return;
  if (window.HUDFocus?.modesOpen || window.HUDFocus?.legendOpen) return;
  if (document.querySelector('#v7-modes-menu:not(.hidden), #v7-key-legend:not(.hidden), #v7-keys-pop:not(.hidden)')) return;
  if (G.state !== 'run' || G.challengeOpen || G.starChartOpen || LB.open) return;
  // Never let taps over HUD buttons/cards leak through as 3D canvas taps
  const topEl = document.elementFromPoint(x, y);
  if (topEl && topEl !== renderer.domElement && !topEl.closest?.('#game')) return;

  if (G.phase === 'surface') {
    if (surface.drone?.active) return;
    // Use the exact pointerdown terrain raycast when fresh so tapping during the landing camera sweep
    // lands on the exact millimeter under the finger (0.00 m error even at t = 0.2 s after touchdown!).
    const pTap = _pendingSurfaceTap;
    _pendingSurfaceTap = null;
    const usePending = !!(pTap && pTap.bodyId === surface.bodyId
      && (performance.now() - pTap.t) <= 450
      && Math.hypot(x - pTap.x, y - pTap.y) <= 18);
    const { hitFeat, hitPt } = usePending ? pTap : _raycastSurfaceTap(x, y);
    if (hitFeat) {
      const fx = clamp(hitFeat.pos.x, -116, 116), fz = clamp(hitFeat.pos.z, -116, 116);
      if (typeof surface.setWalkTarget === 'function') surface.setWalkTarget(fx, fz, { feature: hitFeat });
      else surface.walkTarget = hitFeat.pos.clone();
      surface._walkTargetFeature = hitFeat;
      showTapRing(x, y);
      surface.fx?.burst(hitFeat.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 10, speed: 2.2, size: 0.28, life: 0.45, colors: [0x6ee7ff, 0xffd166] });
      audio.tone(660, { type: 'sine', dur: 0.1, vol: 0.055, slide: 880 });
      return;
    }
    if (hitPt) {
      const tx = clamp(hitPt.x, -116, 116), tz = clamp(hitPt.z, -116, 116);
      const ty = surface.getHeight(tx, tz);
      const tapDist = Math.hypot(tx - surface.pos.x, tz - surface.pos.z);
      if (tapDist >= 0.55) {
        if (typeof surface.setWalkTarget === 'function') surface.setWalkTarget(tx, tz);
        else surface.walkTarget = new THREE.Vector3(tx, ty, tz);
        surface._walkTargetFeature = null;
        showTapRing(x, y);
        surface.fx?.burst(new THREE.Vector3(tx, ty + 0.3, tz), { count: 8, speed: 2, size: 0.25, life: 0.4, colors: [0x6ee7ff, 0xffffff] });
        audio.tone(540, { type: 'sine', dur: 0.08, vol: 0.045, slide: 720 });
      }
    }
    return;
  }

  const rect = renderer.domElement.getBoundingClientRect();
  const rw = rect.width || window.innerWidth || 1;
  const rh = rect.height || window.innerHeight || 1;
  ndc.set(((x - rect.left) / rw) * 2 - 1, -((y - rect.top) / rh) * 2 + 1);
  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(ndc, camera);

  if (G.phase !== 'roam') return;

  const now = performance.now();
  const pick = (kind, id, targetPos, standoff = 14) => {
    _lastEmptyOrbitTap = null;
    const k = `${kind}:${id}`;
    const alreadySel = eveHud?.selected?.kind === kind && eveHud?.selected?.id === id;
    const isDbl = _lastTapHit.key === k && now - _lastTapHit.t < 480;
    _lastTapHit = { key: k, t: now };
    const dist = targetPos ? G.pos.distanceTo(targetPos) : 0;
    if ((isDbl || (alreadySel && dist > Math.max(34, standoff * 2.2))) && !warpDrive.active) {
      clearTapFly();
      selectTarget(kind, id);
      beginWarpTo({ kind, id });
      showTapRing(x, y);
      return;
    }
    selectTarget(kind, id);
    if (targetPos && !warpDrive.active) {
      const dir = G.pos.clone().sub(targetPos);
      if (dir.lengthSq() > 0.01) dir.normalize();
      else dir.set(0, 0, 1);
      const approachPt = targetPos.clone().addScaledVector(dir, standoff);
      setTapFlyTo(approachPt, x, y);
    }
  };

  // Hit-test discovered Cosmic Signatures
  for (const it of signatures.items) {
    if (!signatures.isDiscovered(it.id) && G.pos.distanceTo(it.worldPos) > 70) continue;
    if (raycaster.intersectObject(it.group, true).length > 0) {
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      SAVE.discoveredSigs[it.id] = SAVE.discoveredSigs[it.id] || Date.now();
      pick('sig', it.id, it.worldPos, Math.max(5.5, (it.def.orbitRadius || 5) * 1.1));
      return;
    }
  }
  // Hit-test Earth Orbital Station
  if (typeof orbitalStation !== 'undefined' && orbitalStation?.root && orbitalStation.worldPos) {
    if (raycaster.intersectObject(orbitalStation.root, true).length > 0) {
      _lastEmptyOrbitTap = null;
      setTapFlyTo(orbitalStation.worldPos.clone().add(new THREE.Vector3(0, 1.0, 5.2)), x, y);
      showBanner('Approaching <b>Odyssey Orbital Station</b>', 2.0);
      return;
    }
  }
  // Hit-test orbital beacon rings
  for (const b of G.bases) {
    if (raycaster.intersectObject(b.root, true).length > 0) {
      const rec = world.bodies.get(b.bodyId);
      const standoff = Math.max((rec?.def?.rings?.outer || rec?.radius || 4) * 1.45 + 6, (rec?.radius || 4) + 12);
      pick('world', b.bodyId, rec?.worldPos || b.root.position, standoff);
      return;
    }
  }
  // Hit-test planets & explorable moons
  const planetMeshes = [...world.bodies.values()]
    .filter(r => WORLD_MISSIONS.some(m => m.bodyId === r.id))
    .map(r => r.mesh);
  const hitP = raycaster.intersectObjects(planetMeshes, false)[0];
  if (hitP && hitP.object.userData.bodyId) {
    const rec = world.bodies.get(hitP.object.userData.bodyId);
    const standoff = Math.max((rec?.def?.rings?.outer || rec?.radius || 4) * 1.45 + 6, (rec?.radius || 4) + 12);
    pick('world', hitP.object.userData.bodyId, rec?.worldPos || hitP.point, standoff);
    return;
  }

  // Empty-space tap: kid-safe double-tap required while actively orbiting a world/signature;
  // single tap works immediately when flying freely outside orbit.
  if (!warpDrive.active) {
    if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) {
      const prev = _lastEmptyOrbitTap;
      const isDoubleEmptyTap = !!(prev && (now - prev.t) <= 480 && Math.hypot(x - prev.x, y - prev.y) <= 54);
      if (!isDoubleEmptyTap) {
        _lastEmptyOrbitTap = { t: now, x, y };
        _lastTapHit = { key: 'empty', t: now };
        showBanner('Double-tap space or steer to leave orbit', 1.8);
        return;
      }
      _lastEmptyOrbitTap = null;
    } else {
      _lastEmptyOrbitTap = null;
    }
    _lastTapHit = { key: 'empty', t: now };
    const pt = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, 380);
    setTapFlyTo(pt, x, y);
  }
}

// --- Keyboard -------------------------------------------------------------
const MOVE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'];
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (typeof V5Learning !== 'undefined' && V5Learning.descent) {
    if (k === '1' || k === '2' || k === '3') { V5Learning.answerDescent(Number(k) - 1); e.preventDefault(); return; }
    if (k === 'Enter' || k === 'Escape') { V5Learning.finishDescent(); e.preventDefault(); return; }
  }
  if (LB.open) { if (k === 'Escape' || k === 'Enter') { e.preventDefault(); closeLightbox(); } return; }
  if (e.key === '?' && !e.repeat) {
    e.preventDefault();
    window.HUDFocus?.toggleKeyLegend?.();
    return;
  }
  if (k === 'Escape' && window.ModalStack?.top?.() && window.ModalStack.handleEscape()) {
    e.preventDefault();
    return;
  }
  if (G.state === 'title' && k === 'Enter' && !(e.target instanceof HTMLButtonElement)) { startVoyage(G.diff || 'medium'); return; }
  if (G.state === 'diffpick') {
    if (k === 'Escape') goHome();
    return;
  }
  if (G.state === 'hangar' && G.hangarReturnRun && k === 'Escape') { persistSave(); resumeRunFromOverlay(); return; }
  if (G.state === 'codex' && G.codexReturnRun && (k === 'Escape' || k === 'l')) { resumeRunFromOverlay(); return; }
  if ((G.state === 'hangar' || G.state === 'codex') && k === 'Escape') { goHome(); return; }
  if (G.state !== 'run') return;

  if (k === 'Escape') {
    const qc = $('v52-quick-card');
    if (qc && !qc.classList.contains('hidden')) {
      e.preventDefault();
      qc.classList.add('hidden');
      return;
    }
    const pc = $('photo-card');
    if (pc && !pc.classList.contains('hidden')) {
      e.preventDefault();
      hidePhotoCard();
      return;
    }
    const sc = $('sig-card');
    if (sc && !sc.classList.contains('hidden')) {
      e.preventDefault();
      hideSignatureCard();
      return;
    }
  }
  if (challengeKey(e, k)) { e.preventDefault(); return; }
  if (G.challengeOpen) return;
  if (G.starChartOpen && (k === 'Escape' || k === 'm')) { e.preventDefault(); toggleStarChart(false); return; }
  if (k === 'm' && !e.repeat) { e.preventDefault(); toggleStarChart(); return; }
  if (k === 'l' && !e.repeat) {
    e.preventDefault();
    if (typeof CosmicJournal !== 'undefined') CosmicJournal.toggle();
    else openCodex();
    return;
  }
  if (launchSim.pickerOpen || !$('launch-picker')?.classList.contains('hidden')) {
    if (k === 'Escape') { e.preventDefault(); launchSim.closePicker(); }
    return;
  }
  if (!$('station-modal')?.classList.contains('hidden')) {
    if (k === 'Escape') { e.preventDefault(); V5Learning?.stopGoldenAudio(); show('station-modal', false); }
    return;
  }
  if (k === 'p' && !e.repeat) {
    e.preventDefault();
    if (typeof PhotoStudio !== 'undefined') PhotoStudio.toggle();
    return;
  }
  if (G.phase === 'launch') {
    if (MOVE_KEYS.includes(k)) { e.preventDefault(); keysDown.add(k); }
    else if (k === 'v' && !e.repeat) { e.preventDefault(); launchSim.toggleCockpit?.(); }
    else if (k === ' ') {
      e.preventDefault();
      if (launchSim.mode === 'booster' || launchSim.mode === 'transfer') keysDown.add(' ');
      else if (!e.repeat && launchSim.mode === 'pad') launchSim.ignite();
      else if (!e.repeat && launchSim.mode === 'ascent') launchSim.separateStage();
    } else if (k === 'Escape') { e.preventDefault(); launchSim.exit(); }
    return;
  }
  if (G.phase === 'galaxy') {
    if (k === 'Escape' || k === 'g') { e.preventDefault(); galaxyExplorer.exit(); }
    return;
  }
  if (G.phase === 'stargaze') {
    if (k === 'u' && !e.repeat) { e.preventDefault(); StargazeMode?.exit?.(); }
    return;
  }
  if (G.starChartOpen) return;

  if (G.phase === 'descent') {
    if (k === ' ' && !e.repeat) { e.preventDefault(); if (typeof triggerDescentFlare === 'function') triggerDescentFlare(); }
    return;
  }
  if (G.phase === 'surface') {
    if (MOVE_KEYS.includes(k) || k === 'Shift' || k === 'q' || k === 'f') { e.preventDefault(); keysDown.add(k); }
    else if (k === ' ') { e.preventDefault(); if (surface.drone?.active) keysDown.add(' '); else if (!e.repeat) G.surfJumpQueued = true; }
    else if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5') {
      e.preventDefault();
      if (!e.repeat) {
        const ti = Number(k);
        surface.setEvaTool?.(ti);
        if (ti === 2) surface.triggerCoreDrill?.();
        else if (ti === 3) surface.triggerSeismicThump?.();
      }
    }
    else if (k === 't' && !e.repeat) { e.preventDefault(); surface.cycleSkyTime?.(); }
    else if (k === 'b') { e.preventDefault(); if (!e.repeat) surface.openPhysicsLab?.(); }
    else if (k === 'g') { e.preventDefault(); if (!e.repeat) galaxyExplorer.open('milkyway'); }
    else if (k === 'u') { e.preventDefault(); if (!e.repeat) openStargaze('free'); }
    else if (k === 'r' && !e.repeat) { e.preventDefault(); triggerRover(); }
    else if (k === 'v' && !e.repeat) {
      e.preventDefault();
      // Consistent V = View: cycles surface camera zoom preset (close / wide / overhead)
      surface.camDist = surface.camDist < 14 ? 22 : surface.camDist < 26 ? 32 : 10;
      audio.tick();
    }
    else if (k === 'e') {
      e.preventDefault();
      if (!e.repeat && (surface.toolMode === 2 || surface.toolMode === 3)) surface.useEvaTool?.();
      else if (!e.repeat && !surface.drone?.active && surface.preferInteractableOverFeature?.()) triggerSurfaceInteract();
      else if (!e.repeat && !surface.drone?.active && surface.nearFeature) {
        if (typeof window.__openFeatureDiscovery === 'function') window.__openFeatureDiscovery(surface.nearFeature);
        else if (typeof surface.beginScan === 'function') surface.beginScan(onLandmarkScanned);
        else triggerSurfaceInteract();
      }
      else if (!e.repeat && !surface.drone?.active && (surface.nearInteractable || surface.nearStation || surface.nearBase || surface.nearShip)) triggerSurfaceInteract();
      else keysDown.add('e');
    }
    return;
  }

  if (G.phase === 'roam') {
    if (k === 'd' && e.shiftKey) {
      e.preventDefault();
      if (!e.repeat) V5Flight.toggleFlightAssist();
    } else if (k === 'Shift') {
      e.preventDefault();
      keysDown.add('Shift');
      if (!e.repeat) triggerBoost();
    } else if (MOVE_KEYS.includes(k) || k === ' ' || k === 'f' || k === ',' || k === '.') {
      e.preventDefault();
      keysDown.add(k);
    } else if (e.repeat) return;
    else if (k === 'v') { e.preventDefault(); V5Flight.cycleCamMode(); }
    else if (k === 'y') { e.preventDefault(); CockpitRide?.toggle?.(); }
    else if (k === 'b') { e.preventDefault(); V5Flight.snapBehindShip(false); CockpitRide?.rig?.centerLook?.(); audio.tick(); }
    else if (k === 'q' || k === 'Enter') {
      e.preventDefault();
      if (warpDrive.active) cancelWarpDrive();
      else if (eveHud?.selected) beginWarpTo(eveHud.selected);
    }
    else if (k === 'c') { e.preventDefault(); toggleOrbitTarget(eveHud?.selected); }
    else if (k === 'x') { e.preventDefault(); triggerDScan(); }
    else if (k === 'o') { e.preventDefault(); toggleTacticalOverlay(); }
    else if (k === 'n') { e.preventDefault(); launchSim.openPicker(); }
    else if (k === 'g') { e.preventDefault(); galaxyExplorer.open('milkyway'); }
    else if (k === 'u') { e.preventDefault(); openStargaze('free'); }
    else if (k === 'k') {
      if (!e.shiftKey && typeof window !== 'undefined' && window.CosmicMystery) return;
      e.preventDefault();
      const on = !(SAVE.constellationsOn !== false);
      SAVE.constellationsOn = on; persistSave();
      constellationSky.setVisible(on);
      audio.tick();
      showBanner(on ? '<b>Sky Constellations ON</b> · Press <b>G</b> for 3D Hipparcos Depth Lab' : 'Sky Constellations OFF', 2.2);
    }
    else if (k === 'j') { e.preventDefault(); if (typeof InterstellarJump !== 'undefined') InterstellarJump.jumpFocused(); }
    else if (k === 'p') { e.preventDefault(); if (typeof PhotoStudio !== 'undefined') PhotoStudio.toggle(); }
    else if (k === 'e') { e.preventDefault(); triggerLandOrWarp(); }
    else if (k === 'r') { e.preventDefault(); toggleSpeedMode(); }
    else if (k === 't') { e.preventDefault(); triggerSignatureOrScope(); }
    else if (k === 'Tab') {
      e.preventDefault();
      if (window.HUDFocus?.toggleOverview) window.HUDFocus.toggleOverview();
      else lockOntoNextBase();
    }
    else if (k === 'Escape') {
      const pc = $('photo-card');
      if (pc && !pc.classList.contains('hidden')) {
        e.preventDefault();
        hidePhotoCard();
        return;
      }
      const sc = $('sig-card');
      if (sc && !sc.classList.contains('hidden')) {
        e.preventDefault();
        hideSignatureCard();
        return;
      }
      if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) {
        e.preventDefault();
        SeamlessCosmicZoom.close();
      }
      else if (typeof CockpitRide !== 'undefined' && CockpitRide.active) {
        e.preventDefault();
        CockpitRide.stop(true);
      }
      else if (warpDrive.active) cancelWarpDrive();
      else if (window.ObjectTracker?.active) window.ObjectTracker.release({ reason: 'escape' });
      else if (orbitPilot.active) stopOrbit();
      else if (G.tapFlyActive) clearTapFly();
      else if (G.targetPos) clearAutopilot();
      else { hidePhotoCard(); hideSignatureCard(); }
    }
  }
});
window.addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keysDown.delete(k);
  if (k === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || !e.shiftKey) {
    keysDown.delete('Shift');
  }
});
window.addEventListener('blur', () => { keysDown.clear(); G.surfJetHeld = false; pointer.reset(); });

// --- Buttons -----------------------------------------------------------------
function toggleMute() {
  SAVE.muted = !SAVE.muted;
  audio.setMuted(SAVE.muted); speech.muted = SAVE.muted;
  if (SAVE.muted) speech.stop();
  persistSave(); updateHomeStats();
}
function cycleHudDiff() {
  G.diff = G.diff === 'easy' ? 'medium' : G.diff === 'medium' ? 'hard' : G.diff === 'hard' ? 'adult' : 'easy';
  SAVE.diff = G.diff; persistSave(); updateHudReadouts();
  if (G.challengeOpen) { CH.intro = true; renderChallengeModal(); }
  showBanner(`Explorer rank: <b>${DIFF_CONFIG[G.diff].label}</b>`, 2.0);
}

bindBtn('btn-play', () => startVoyage(G.diff || 'medium'));
bindBtn('btn-hangar', () => openHangar());
bindBtn('btn-hud-gear', () => openHangar('gear'));
bindBtn('btn-hud-codex', () => openCodex());
bindBtn('btn-codex', () => openCodex());
bindBtn('btn-home', goHome);
bindBtn('btn-mute', toggleMute);
bindBtn('btn-mute-home', toggleMute);
bindBtn('btn-starchart', () => toggleStarChart());
bindBtn('btn-galaxy', () => galaxyExplorer.open('milkyway'));
bindBtn('btn-stargaze', () => openStargaze('free'));
bindBtn('btn-launch', () => launchSim.openPicker());
bindBtn('btn-ride', () => CockpitRide?.toggle?.());
bindBtn('btn-title-ride', () => CockpitRide?.start?.({ fromTitle: true }));
bindBtn('btn-title-launch', () => launchSim.openPicker('apollo11'));
bindBtn('btn-title-stargaze', () => openStargaze('free', { fromTitle: true }));
bindBtn('btn-station', () => orbitalStation.openMuseum());
bindBtn('btn-tactical', () => toggleTacticalOverlay());
bindBtn('btn-cammode', () => V5Flight.cycleCamMode());
bindBtn('btn-fa', () => V5Flight.toggleFlightAssist());
bindBtn('btn-sc-close', () => toggleStarChart(false));
bindBtn('hud-diff-btn', cycleHudDiff);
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
bindBtn('btn-ap-cancel', () => {
  if (warpDrive.active) cancelWarpDrive();
  else if (orbitPilot.active) { stopOrbit(); showBanner('Orbit disengaged · Manual flight.', 1.8); }
  else if (G.tapFlyActive) { clearTapFly(); showBanner('Waypoint cancelled · Manual flight.', 1.6); }
  else { clearAutopilot(); showBanner('Approach cancelled · Manual flight.', 1.8); }
});
bindBtn('btn-ap-land', () => {
  const id = warpDrive.target?.kind === 'world' ? warpDrive.target.id
    : orbitPilot.target?.kind === 'world' ? orbitPilot.target.id
    : G.targetBase?.bodyId;
  if (id) warpToWorld(id, true);
});
$('challenge-modal').addEventListener('click', e => { if (e.target.id === 'challenge-modal') closeChallengeModal(); });
$('starchart').addEventListener('click', e => { if (e.target.id === 'starchart') toggleStarChart(false); });

document.querySelectorAll('.cm-tab').forEach(btn => {
  btn.addEventListener('click', () => { G.challengeTab = btn.dataset.tab; renderChallengeModal(); });
});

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
bindHold('sc-scan', () => {
  if (surface.nearFeature && typeof window.__openFeatureDiscovery === 'function') window.__openFeatureDiscovery(surface.nearFeature);
  else triggerSurfaceInteract();
});
Missions.bind();

// Initialize EVE Overview, Semicircular Ship HUD & Tactical Brackets
eveHud = new EveHud();
V5Flight.init(renderer.domElement);

document.querySelectorAll('#diff button').forEach(btn => {
  btn.addEventListener('click', () => startVoyage(btn.dataset.diff));
});

// --- Settings ----------------------------------------------------------------
function applyTouchMode() {
  const mode = SAVE.touchMode || 'auto';
  pointer.setTouchMode(mode, { persist: false });
}

function syncSettingsUI() {
  const t = $('set-touch'), tm = $('set-touch-mode'), q = $('set-quality'), dq = $('set-descent-quiz');
  const normTouch = SAVE.touchMode === 'on' ? 'stick' : (SAVE.touchMode || 'auto');
  if (tm) tm.value = normTouch;
  if (t) t.value = t.querySelector(`option[value="${normTouch}"]`) ? normTouch : (normTouch === 'off' ? 'off' : normTouch === 'auto' ? 'auto' : 'on');
  if (q) q.value = SAVE.quality || 'auto';
  if (dq) dq.checked = SAVE.descentQuizEnabled === true && SAVE.descentQuizOn !== false;
  const info = $('set-voice-info');
  if (info) {
    const src = { embedded: 'embedded in this file', sibling: 'narration-audio/ folder', speech: 'device voice' }[speech.mode];
    const missing = speech.mode === 'sibling' && speech.siblingState === 'missing' ? ' (folder not found: using device voice)' : '';
    info.textContent = `Narration: ${src}${missing} · Quality: ${quality.tier.id}${quality.forced ? ' (fixed)' : ' (auto)'}`;
  }
}

$('set-touch')?.addEventListener('change', e => {
  pointer.setTouchMode(e.target.value, { persist: true });
  syncSettingsUI();
});
$('set-touch-mode')?.addEventListener('change', e => {
  pointer.setTouchMode(e.target.value, { persist: true });
  syncSettingsUI();
});
$('set-descent-quiz')?.addEventListener('change', e => {
  SAVE.descentQuizOn = !!e.target.checked; persistSave();
});
renderer.domElement.addEventListener('dblclick', e => {
  pointer?.cancelPendingTap?.();
  // Avoid redundant re-pick right after PointerRouter's native touch onDoubleTap just locked
  const ot = window.ObjectTracker;
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (ot?.active && ot._lastLockAt && (nowMs - ot._lastLockAt) < 280) return;
  if (ot?.handleDoubleTap?.(e.clientX, e.clientY)) return;
  if (G.phase === 'roam' && V5Flight.camMode === 'cockpit') CockpitRide?.rig?.centerLook?.();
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
// Main Render Loop
// ============================================================================
const clock = new THREE.Clock();
const FLARE_SUN_POS = new THREE.Vector3(0, 0, 0);
const _flareOC = new THREE.Vector3();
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
const _flareToSun = new THREE.Vector3();
const _flareCamFwd = new THREE.Vector3();
function computeSunBlockedFactor(camPos) {
  _flareToSun.copy(FLARE_SUN_POS).sub(camPos);
  const sunDist = _flareToSun.length();
  if (sunDist < 1) return 0;
  _flareToSun.divideScalar(sunDist);
  _flareCamFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  let blocked = 0;
  for (const rec of world.bodies.values()) {
    if (rec.id === 'sun' || !rec.worldPos) continue;
    _flareOC.copy(rec.worldPos).sub(camPos);
    const d = _flareOC.length();
    if (d < 0.5) continue;
    const r = (rec.radius || 1);
    const angR = Math.atan2(r * 1.15, d);
    // 1) Direct solar disc occlusion
    const tc = _flareOC.dot(_flareToSun);
    if (tc > 0 && tc < sunDist) {
      const perp = Math.sqrt(Math.max(0, d * d - tc * tc));
      if (perp < r * 1.12) return 1.0;
    }
    // 2) Large foreground planet filling viewport suppresses chromatic flare ghosts over its face
    const fc = _flareOC.dot(_flareCamFwd);
    if (fc > 0 && angR > 0.14) {
      blocked = Math.max(blocked, clamp((angR - 0.14) / 0.18, 0, 0.92));
    }
  }
  return blocked;
}

// ============================================================================
// Odyssey v14.0: Calm Two-Finger Horizontal Time-Scrub Gesture & Serif Whisper
//   - Two fingers moving horizontally in parallel scrub ODYSSEY_CLOCK smoothly
//     with gentle magnetic snap ticks at ODYSSEY_CLOCK.SNAP_DATES
//   - Pinch-to-zoom (SeamlessCosmicZoom) stays 100% unblocked when |Δdist| dominates
//   - Minimalist serif date line (#v14-time-whisper) fades in while scrubbing and
//     fades out 2s after release — ZERO persistent HUD buttons!
// ============================================================================
const _timeScrub = (() => {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const touches = new Map(); // pointerId -> { x, y, sx, sy }
  const st = {
    mode: 'idle', // 'idle' | 'undecided' | 'scrub' | 'pinch'
    midX0: 0,
    midY0: 0,
    prevMidX: 0,
    dist0: 0,
    lastSnapId: null,
    lastSnapMs: 0,
    holdUntilMs: 0,
    passedSnaps: new Set(),
    lastDir: 0,
    hideTimer: null,
    el: null,
    dateEl: null,
    subEl: null,
    cssInjected: false
  };

  function ensureWhisper() {
    if (typeof document === 'undefined') return null;
    if (!st.cssInjected && !document.getElementById('v14-time-whisper-css')) {
      st.cssInjected = true;
      const css = document.createElement('style');
      css.id = 'v14-time-whisper-css';
      css.textContent = `
        #v14-time-whisper {
          position: fixed; left: 50%; top: calc(194px + var(--safe-t, 0px));
          transform: translateX(-50%) translateY(-4px); z-index: 29;
          pointer-events: none; user-select: none; -webkit-user-select: none;
          display: flex; flex-direction: column; align-items: center; gap: 2px;
          padding: 7px 18px; border-radius: 999px;
          background: rgba(6, 10, 22, 0.72);
          border: 1px solid rgba(255, 245, 224, 0.18);
          color: #f6f1e4; text-align: center;
          font-family: ui-serif, 'New York', Georgia, 'Times New Roman', serif;
          letter-spacing: 0.02em;
          text-shadow: 0 2px 12px rgba(0, 0, 0, 0.75);
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.42);
          opacity: 0;
          transition: opacity 0.34s ease, transform 0.34s ease;
        }
        #v14-time-whisper.show { opacity: 1; transform: translateX(-50%) translateY(0); }
        #v14-time-whisper .tw-date { font-size: 16px; font-weight: 500; line-height: 1.2; white-space: nowrap; }
        #v14-time-whisper .tw-sub { font-size: 12px; color: #f6d48e; letter-spacing: 0.04em; line-height: 1.2; }
        #v14-time-whisper .tw-sub:empty { display: none; }
      `;
      document.head.appendChild(css);
    }
    if (st.el && st.el.isConnected) return st.el;
    const div = document.createElement('div');
    div.id = 'v14-time-whisper';
    div.setAttribute('aria-live', 'polite');
    div.innerHTML = `<span class="tw-date"></span><span class="tw-sub"></span>`;
    document.body.appendChild(div);
    st.el = div;
    st.dateEl = div.querySelector('.tw-date');
    st.subEl = div.querySelector('.tw-sub');
    return div;
  }

  function formatWhisperDate(utcMs) {
    const dt = new Date(Number.isFinite(utcMs) ? utcMs : Date.now());
    const d = dt.getUTCDate();
    const mon = MONTHS[dt.getUTCMonth()] || 'Jan';
    const y = dt.getUTCFullYear();
    const hh = String(dt.getUTCHours()).padStart(2, '0');
    const mm = String(dt.getUTCMinutes()).padStart(2, '0');
    return `${d} ${mon} ${y} · ${hh}:${mm} UTC`;
  }

  function positionWhisperClear(el) {
    if (!el || typeof window === 'undefined' || typeof document === 'undefined') return;
    const vpW = window.innerWidth || 1024;
    const cx = vpW * 0.5;
    const halfW = Math.max(155, (el.offsetWidth || 250) * 0.5 + 14);
    const leftEdge = cx - halfW, rightEdge = cx + halfW;
    const ids = ['hud', 'mission-card', 'autopilot-hud', 'banner', 'v12-entry-pill', 'v9-hist-date-chip', 'photo-hint', 'v6-photo-hint'];
    let maxBottom = 64;
    for (let i = 0; i < ids.length; i++) {
      const node = document.getElementById(ids[i]);
      if (!node || node.classList.contains('hidden')) continue;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.bottom > window.innerHeight * 0.48) continue;
      if (r.right > leftEdge && r.left < rightEdge && r.bottom > maxBottom) maxBottom = r.bottom;
    }
    // Also check any visible top-center floating hint pills (e.g. telescope-range hint)
    const hints = document.querySelectorAll('.photo-hint, .tele-hint, [id*="tele-hint"], [id*="scope-hint"], #toast, .v7-hint');
    for (let i = 0; i < hints.length; i++) {
      const node = hints[i];
      if (!node || node === el || node.classList.contains('hidden')) continue;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.bottom > window.innerHeight * 0.48) continue;
      if (r.right > leftEdge && r.left < rightEdge && r.bottom > maxBottom) maxBottom = r.bottom;
    }
    el.style.top = `${Math.round(Math.max(194, maxBottom + 14))}px`;
  }

  st.reposition = () => {
    if (st.el && st.el.classList.contains('show')) positionWhisperClear(st.el);
  };

  function showWhisper(utcMs, label = '') {
    const el = ensureWhisper();
    if (!el) return;
    if (st.dateEl) st.dateEl.textContent = formatWhisperDate(utcMs);
    if (st.subEl) st.subEl.textContent = label || '';
    if (st.hideTimer) { clearTimeout(st.hideTimer); st.hideTimer = null; }
    positionWhisperClear(el);
    el.classList.add('show');
  }

  function scheduleHideWhisper() {
    if (st.hideTimer) clearTimeout(st.hideTimer);
    st.hideTimer = setTimeout(() => {
      st.hideTimer = null;
      if (st.el) st.el.classList.remove('show');
    }, 2000);
  }

  function canScrubNow() {
    if (typeof ODYSSEY_CLOCK === 'undefined') return false;
    if (G.state !== 'run' || G.phase !== 'roam') return false;
    if (G.starChartOpen || G.challengeOpen || LB.open) return false;
    if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) return false;
    if (typeof warpDrive !== 'undefined' && warpDrive.active) return false;
    if (window.HUDFocus?.modesOpen || window.HUDFocus?.legendOpen) return false;
    return true;
  }

  function getPair() {
    const vals = touches.values();
    const a = vals.next().value;
    const b = vals.next().value;
    if (!a || !b) return null;
    return {
      a, b,
      midX: (a.x + b.x) * 0.5,
      midY: (a.y + b.y) * 0.5,
      dist: Math.hypot(a.x - b.x, a.y - b.y)
    };
  }

  function syncAfterScrub(finalRelease) {
    if (typeof ODYSSEY_CLOCK === 'undefined') return;
    const dayStr = ODYSSEY_CLOCK.getDateString();
    if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
      LivingCosmos.currentDateStr = dayStr;
      LivingCosmos.isRealDate = true;
      LivingCosmos._updateEclipseShadows?.(world);
    }
    if (typeof solarExtras !== 'undefined' && solarExtras && solarExtras.timeRate === 1) {
      solarExtras.dateLabel = dayStr;
      solarExtras._syncEraUi?.();
    }
    if (finalRelease) {
      if (typeof document !== 'undefined') {
        const inp = document.getElementById('sc-date-pick');
        if (inp && document.activeElement !== inp && inp.value !== dayStr) inp.value = dayStr;
      }
      if (typeof signatures !== 'undefined' && signatures?.update) {
        signatures.update(0, typeof simTime !== 'undefined' ? simTime : 0, true);
      }
      if (typeof G !== 'undefined' && Array.isArray(G.bases)) {
        for (const b of G.bases) {
          const p = world.getBasePositionForBody(b.bodyId, 0);
          if (p && b.root) b.root.position.copy(p);
        }
      }
    }
  }

  function bindCanvas(el) {
    if (!el) return;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moves: 0 });
      if (touches.size === 2 && canScrubNow()) {
        const p = getPair();
        st.mode = 'undecided';
        st.midX0 = p.midX;
        st.midY0 = p.midY;
        st.prevMidX = p.midX;
        st.dist0 = p.dist;
        st.holdUntilMs = 0;
        st.passedSnaps.clear();
        st.lastDir = 0;
      } else if (touches.size > 2) {
        st.mode = 'pinch';
      }
    }, { capture: true, passive: true });

    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch') return;
      const rec = touches.get(e.pointerId);
      if (!rec) return;
      rec.x = e.clientX;
      rec.y = e.clientY;
      rec.moves++;
      if (touches.size !== 2 || !canScrubNow()) return;

      const pair = getPair();
      if (!pair) return;
      const dMidX = pair.midX - st.midX0;
      const dMidY = pair.midY - st.midY0;
      const dDist = Math.abs(pair.dist - st.dist0);

      if (st.mode === 'undecided') {
        const dx1 = pair.a.x - pair.a.sx;
        const dy1 = pair.a.y - pair.a.sy;
        const dx2 = pair.b.x - pair.b.sx;
        const dy2 = pair.b.y - pair.b.sy;
        const m1 = Math.hypot(dx1, dy1);
        const m2 = Math.hypot(dx2, dy2);
        const bothMoved = m1 >= 3 && m2 >= 3;
        // Single-finger anchored pinch only latches after >= 3 move events while the second finger remains anchored,
        // so a fast synchronous 2-finger swipe (46-120+ px/step) NEVER latches pinch on the first finger's pointermove!
        const singleFingerPinch = ((pair.a.moves >= 3 && m2 < 2) || (pair.b.moves >= 3 && m1 < 2)) && dDist > 44;
        if ((bothMoved && dDist > 16 && dDist >= Math.abs(dMidX) * 0.78) || singleFingerPinch) {
          st.mode = 'pinch';
          return;
        }
        const sameHorizDir = (dx1 * dx2) > 0;
        if (sameHorizDir && Math.abs(dMidX) > 16 && Math.abs(dMidX) > Math.abs(dMidY) * 1.35 && Math.abs(dMidX) > dDist * 1.4) {
          st.mode = 'scrub';
          st.prevMidX = pair.midX;
          if (typeof pointer !== 'undefined' && pointer) {
            pointer.zoom = 1;
            pointer._pinchVel = 0;
          }
          showWhisper(ODYSSEY_CLOCK.utcMs);
        }
      }

      if (st.mode !== 'scrub') return;

      // Prevent minor finger-spacing noise from triggering pinch zoom while scrubbing time
      e.stopImmediatePropagation();
      if (typeof pointer !== 'undefined' && pointer) {
        pointer.zoom = 1;
        pointer._pinchVel = 0;
      }

      const now = performance.now();
      const stepDx = pair.midX - st.prevMidX;
      st.prevMidX = pair.midX;
      if (Math.abs(stepDx) < 0.25) return;

      const dir = stepDx > 0 ? 1 : -1;
      if (st.lastDir && dir !== st.lastDir) st.passedSnaps.clear();
      st.lastDir = dir;

      // Brief magnetic detent hold when resting gently on a SNAP_DATE milestone (never stalls fast flicks!)
      if (now < st.holdUntilMs && Math.abs(stepDx) < 12) return;

      const prevMs = ODYSSEY_CLOCK.utcMs;
      const speedBoost = 1 + Math.min(20, Math.pow(Math.abs(stepDx) / 5.5, 1.38));
      const deltaDays = stepDx * 0.22 * speedBoost;
      let nextMs = prevMs + deltaDays * 86400000;
      let snapLabel = '';

      // Gentle directional snap ticks at ODYSSEY_CLOCK.SNAP_DATES:
      //  - strictly ahead in the direction of travel (never pulls backwards or traps on "now")
      //  - tightly capped tolerance & only during gentle-to-moderate scrubbing (fast flicks sail cleanly past)
      //  - passedSnaps prevents any date from re-capturing within the same swipe direction
      const absDays = Math.abs(deltaDays);
      if (absDays <= 45) {
        const snaps = ODYSSEY_CLOCK.SNAP_DATES || [];
        const snapTolMs = Math.min(3.0, Math.max(0.5, absDays * 0.30)) * 86400000;
        let bestSnap = null;
        let bestDist = Infinity;
        for (let i = 0; i < snaps.length; i++) {
          const sn = snaps[i];
          const targetMs = sn.utcMs;
          if (!Number.isFinite(targetMs) || st.passedSnaps.has(sn.id)) continue;
          const ahead = dir > 0 ? (targetMs > prevMs + 60000) : (targetMs < prevMs - 60000);
          if (!ahead) continue;
          const crossed = dir > 0 ? (prevMs < targetMs && nextMs >= targetMs) : (prevMs > targetMs && nextMs <= targetMs);
          const near = Math.abs(nextMs - targetMs) <= snapTolMs;
          if (crossed || near) {
            const distFromPrev = Math.abs(targetMs - prevMs);
            if (distFromPrev < bestDist) {
              bestDist = distFromPrev;
              bestSnap = sn;
            }
          }
        }
        if (bestSnap) {
          nextMs = bestSnap.utcMs;
          snapLabel = bestSnap.label;
          st.lastSnapId = bestSnap.id;
          st.lastSnapMs = now;
          st.passedSnaps.add(bestSnap.id);
          st.holdUntilMs = now + 130;
          if (typeof audio !== 'undefined' && audio) {
            if (typeof audio.tone === 'function') audio.tone(980, { type: 'sine', dur: 0.04, vol: 0.038 });
            else audio.tick?.();
          }
        }
      }

      ODYSSEY_CLOCK.setUtcMs(nextMs);
      syncAfterScrub(false);
      showWhisper(ODYSSEY_CLOCK.utcMs, snapLabel);
    }, { capture: true, passive: true });

    const onUp = e => {
      if (e.pointerType !== 'touch') return;
      touches.delete(e.pointerId);
      if (touches.size < 2) {
        if (st.mode === 'scrub') {
          syncAfterScrub(true);
          scheduleHideWhisper();
        }
        st.mode = 'idle';
        st.lastSnapId = null;
        st.passedSnaps.clear();
        st.lastDir = 0;
      }
    };
    el.addEventListener('pointerup', onUp, { capture: true, passive: true });
    el.addEventListener('pointercancel', onUp, { capture: true, passive: true });
  }

  bindCanvas(renderer?.domElement);
  return { get mode() { return st.mode; }, showWhisper, scheduleHideWhisper, reposition: st.reposition };
})();

if (typeof ODYSSEY_CLOCK !== 'undefined') {
  ODYSSEY_CLOCK._tickDriven = true;
}

let simTime = 0;
function tick() {
  requestAnimationFrame(tick);
  // Pause background 3D Solar System simulation & GPU pass while the opaque
  // 3D Universe Size Comparison WebGL modal owns the viewport (2x iPad GPU headroom!).
  if (typeof window !== 'undefined' && window.CosmicHistoryLab?.shouldPauseMainRender) {
    clock.getDelta();
    return;
  }
  quality.frame(performance.now());
  const dt = Math.min(clock.getDelta(), 0.05);
  simTime += dt;
  if (typeof ODYSSEY_CLOCK !== 'undefined') {
    const eraMul = (typeof solarExtras !== 'undefined' && solarExtras && typeof solarExtras.speedMul === 'function')
      ? solarExtras.speedMul()
      : ODYSSEY_CLOCK.eraMul;
    if (ODYSSEY_CLOCK.eraMul !== eraMul) ODYSSEY_CLOCK.setEraMul(eraMul);
    const freezeJD = (G.state === 'run' && G.phase === 'roam' && typeof warpDrive !== 'undefined' && warpDrive.stage === 'warp')
      || _timeScrub.mode === 'scrub';
    ODYSSEY_CLOCK.advance(dt, { freezeJD });
    GLOBAL_TIME.value = ODYSSEY_CLOCK.timeLo.value;
  } else {
    GLOBAL_TIME.value = simTime;
  }
  if (G.cheerT > 0) G.cheerT = Math.max(0, G.cheerT - dt);
  if (G.phase !== 'descent') composer.flash = Math.max(0, composer.flash - dt * 1.6);

  if (G.state === 'run') {
    updateRun(dt, simTime);
    updateV3Hud();
    if (_timeScrub && typeof _timeScrub.reposition === 'function') _timeScrub.reposition();
  } else {
    if (typeof HUDFocus !== 'undefined' && (HUDFocus.modesOpen || HUDFocus.legendOpen)) {
      HUDFocus.closeModesMenu?.();
      HUDFocus.closeKeyLegend?.();
    }
    pointer.syncControlsVisibility?.(false);
    applyLookInput(dt);
    world.update(dt, simTime, { active: false, freezeOrbits: false }, {});
    signatures.update(dt, simTime, false);
    orbitalStation.update(dt, simTime);
    if (typeof LivingCosmos !== 'undefined') LivingCosmos.update(dt, simTime, world, G);
    placeHomeShowcase();
    // Authentic warm solar key light on the title/hangar showcase frigate
    const sp = ship.root.position;
    if (sp.lengthSq() > 4) {
      GLOBAL_LIGHT_DIR.value.copy(sp).negate().normalize();
      GLOBAL_LIGHT_DIR.value.y += 0.34;
      GLOBAL_LIGHT_DIR.value.normalize();
    }
    GLOBAL_SKY_COL.value.setHex(0x7ca6d2);
    GLOBAL_GROUND_COL.value.setHex(0x101828);
    ship.update(simTime, { thrust: 0.14, landed: G.state === 'hangar' });
    astronaut.update(simTime, G.cheerT > 0 ? 'happy' : 'idle');
    const hDemo = G.state === 'hangar' ? hangar.activeDemo : null;
    ship.setHangarDemo?.(hDemo?.pillar || null, hDemo?.tier || 2, dt, simTime);
    astronaut.setHangarDemo?.(hDemo?.pillar || null, hDemo?.tier || 2, dt, simTime);
    if (typeof hangarRover !== 'undefined' && hangarRover && G.state === 'hangar') {
      hangarRover.setHangarDemo((hDemo && (hDemo.pillar === 'rover' || hDemo.pillar === 'all')) ? hDemo.tier : null, dt, simTime);
    }
    audio.updateEngineHum({ active: false });
  }

  if (G.state === 'run' && G.phase === 'stargaze' && typeof StargazeMode !== 'undefined') {
    StargazeMode.render(renderer);
  } else if (G.state === 'run' && G.phase === 'launch') {
    composer.warpIntensity = 0;
    composer.bloomStrength = 0.42;
    composer.updateFlare(camera, launchSim.sunL.position, true, 0, () => 0, dt);
    composer.render(launchSim.scene, camera);
  } else if (G.state === 'run' && G.phase === 'galaxy') {
    composer.warpIntensity = 0;
    composer.bloomStrength = 0.62;
    composer.updateFlare(camera, FLARE_SUN_POS, false, 0, () => 0, dt);
    composer.render(galaxyExplorer.scene, camera);
  } else if (G.state === 'run' && G.phase === 'surface') {
    if (typeof CosmicEvents !== 'undefined' && CosmicEvents.getState?.().entryActive) CosmicEvents.clearEntryFX?.();
    composer.warpIntensity = damp(composer.warpIntensity, 0, 6, dt);
    composer.bloomStrength = 0.56;
    composer.updateFlare(camera, surface.sunDir, true, surface.vista?.flare || 0, (p, d, max) => surface.sunVisibility(p, d, max), dt);
    composer.render(surface.scene, camera);
  } else {
    if (waypointRing.visible) {
      waypointRing.scale.setScalar(1 + Math.sin(simTime * 3.8) * 0.1);
      waypointRing.rotation.z = simTime * 1.1;
    }
    fx.update(dt);
    updateSpaceCamera(dt, simTime);
    world.followSky(camera.position);
    constellationSky.follow(camera.position);
    const sunDist = camera.position.distanceTo(FLARE_SUN_POS);
    // Spacecraft solar-visor auto-exposure near the Sun: keeps full monumental
    // scale & crisp granulation/sunspots without blowing out bloom or glare.
    const sunR = world.bodies.get('sun')?.radius || 138;
    const sunFar = clamp((sunDist - sunR * 1.25) / (sunR * 2.2), 0, 1);
    composer.bloomStrength = lerp(0.30, 0.64, sunFar);
    if (world.sunCorona?.material?.uniforms?.uStrength) {
      world.sunCorona.material.uniforms.uStrength.value = lerp(0.32, 0.88, sunFar);
    }
    const sczDeep = typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active && SeamlessCosmicZoom.scale >= 0.48;
    const flareStr = sczDeep ? 0.0 : (warpDrive.stage === 'warp' ? 0.08 : lerp(0.10, 0.78, sunFar));
    if (typeof CosmicEvents !== 'undefined') CosmicEvents.update?.(dt, { world, scene, ship, camera, G, audio, simTime });
    composer.setSunBlocked?.(sczDeep ? 1.0 : computeSunBlockedFactor(camera.position));
    composer.updateFlare(camera, FLARE_SUN_POS, false, flareStr, spaceSunVisibility, dt);
    composer.render(scene, camera);
    updateOverlays(dt);
  }
}

applyTouchMode();
initLightbox();
astronaut.setClearVisor?.(!!SAVE.clearVisor);
goHome();
show('loading', false);

window.__cosmicGame = {
  G, world, surface, ship, astronaut, scene, camera, renderer, composer, quality, speech, audio, pointer, SAVE,
  startVoyage, warpToWorld, warpToSignature, flyAutopilotToWorld, enterPlanetSurface, landOnExoplanet, leaveSurfaceToSpace, beginAtmosphericDescent,
  triggerSurfaceInteract, triggerLandOrWarp, openChallengeModal, closeChallengeModal, answerChallenge, toggleStarChart,
  worldProgress, goHome, openHangar, openCodex, NARRATION_MAP,
  assists, scope, pip, triggerTelescope, triggerSignatureOrScope, onGravityAssist, openLightbox, closeLightbox, WORLD_PHOTOS, photoUrl,
  // v3
  Missions, MISSION_POOL, missionEvent, triggerRover, triggerProbe, hasGear, buyGear, GEAR_CATALOG, gearTuning,
  isPhotoUnlocked, COSMIC_FRIENDS, onCometShard, updateQuickNavCues,
  // v4 EVE systems
  COSMIC_SIGNATURES, signatures, warpTunnel, warpDrive, orbitPilot, tacticalOverlay, eveHud,
  selectTarget, beginWarpTo, cancelWarpDrive, beginOrbit, stopOrbit, toggleOrbitTarget, flyToInterstellarVantage,
  triggerDScan, toggleTacticalOverlay, frameSpaceCameraOn, showSignatureCard, hideSignatureCard,
  computeArrivalPose, fmtSpaceDist, landRangeFor,
  opsState: () => CH,
  // v5 systems
  V5Flight, V5Learning, launchSim, orbitalStation, EARTH_SPACEPORTS, HISTORICAL_MISSIONS,
  constellationSky, galaxyExplorer, solarExtras, CONSTELLATIONS, EXOPLANET_SYSTEMS, DEEP_SKY_WONDERS, SOLAR_ERAS,
  CockpitRide, openStargaze,
  StargazeMode: typeof StargazeMode !== 'undefined' ? StargazeMode : null,
  STARGAZE_TARGETS: typeof STARGAZE_TARGETS !== 'undefined' ? STARGAZE_TARGETS : [],
  STARGAZE_CONSTELLATIONS: typeof STARGAZE_CONSTELLATIONS !== 'undefined' ? STARGAZE_CONSTELLATIONS : [],
  // v6 systems
  InterstellarJump: typeof InterstellarJump !== 'undefined' ? InterstellarJump : null,
  PowersOfTen: typeof PowersOfTen !== 'undefined' ? PowersOfTen : null,
  LivingCosmos: typeof LivingCosmos !== 'undefined' ? LivingCosmos : null,
  PhysicsSandbox: typeof PhysicsSandbox !== 'undefined' ? PhysicsSandbox : null,
  SurfaceOutpost: typeof SurfaceOutpost !== 'undefined' ? SurfaceOutpost : null,
  PhotoStudio: typeof PhotoStudio !== 'undefined' ? PhotoStudio : null,
  hideDescentFX: typeof hideDescentFX === 'function' ? hideDescentFX : null,
  triggerDescentFlare: typeof triggerDescentFlare === 'function' ? triggerDescentFlare : null,
  // v6.5 / v7 world-class systems
  HUDFocus: typeof HUDFocus !== 'undefined' ? HUDFocus : null,
  ModalStack: typeof ModalStack !== 'undefined' ? ModalStack : null,
  CameraDirector: typeof CameraDirector !== 'undefined' ? CameraDirector : null,
  FirstLight: typeof FirstLight !== 'undefined' ? FirstLight : null,
  ComfortUI: typeof ComfortUI !== 'undefined' ? ComfortUI : null,
  CosmicJournal: typeof CosmicJournal !== 'undefined' ? CosmicJournal : null,
  ScaleUnits: typeof ScaleUnits !== 'undefined' ? ScaleUnits : null,
  // v10, v11 & v12 systems
  EngineConfig: typeof EngineConfig !== 'undefined' ? EngineConfig : (typeof window !== 'undefined' && window.EngineConfig ? window.EngineConfig : null),
  RPGProgression: typeof RPGProgression !== 'undefined' ? RPGProgression : (typeof window !== 'undefined' ? window.RPGProgression : null),
  Progression: typeof window !== 'undefined' && window.Progression ? window.Progression : (typeof RPGProgression !== 'undefined' ? RPGProgression : null),
  DiscoveryFog: typeof DiscoveryFog !== 'undefined' ? DiscoveryFog : (typeof window !== 'undefined' ? window.DiscoveryFog : null),
  SeamlessCosmicZoom: typeof SeamlessCosmicZoom !== 'undefined' ? SeamlessCosmicZoom : (typeof window !== 'undefined' ? window.SeamlessCosmicZoom : null),
  ObjectTracker: typeof ObjectTracker !== 'undefined' ? ObjectTracker : (typeof window !== 'undefined' ? window.ObjectTracker : null),
  CosmicEvents: typeof CosmicEvents !== 'undefined' ? CosmicEvents : (typeof window !== 'undefined' ? window.CosmicEvents : null),
  ExplorerProfiles: typeof ExplorerProfiles !== 'undefined' ? ExplorerProfiles : (typeof window !== 'undefined' ? window.ExplorerProfiles : null),
  PlanetariumTour: typeof PlanetariumTour !== 'undefined' ? PlanetariumTour : (typeof window !== 'undefined' ? window.PlanetariumTour : null),
  ODYSSEY_CLOCK: typeof ODYSSEY_CLOCK !== 'undefined' ? ODYSSEY_CLOCK : null,
  hangarRover: typeof hangarRover !== 'undefined' ? hangarRover : null,
  hangar
};

window.EngineConfig?.bindRuntime?.();
tick();
