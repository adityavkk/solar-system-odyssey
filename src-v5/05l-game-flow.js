// ============================================================================
// 05l-game-flow.js — voyage launch, EVE target actions, warp/autopilot, descent + surface entry/exit
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// ============================================================================
// Launch Open Solar System (EVE Undock into serene Earth Terminator Orbit)
// ============================================================================
function startVoyage(diff) {
  G.diff = DIFF_CONFIG[diff] ? diff : 'medium';
  SAVE.diff = G.diff;
  persistSave();

  audio.unlock();
  audio.startMusic();
  speech.stop();
  resetTransient();
  surface.exit();
  clearMissionBases();

  show('title', false);
  show('diffpick', false);
  show('starchart', false);
  show('hud', true);

  // Build sleek, scale-appropriate minimalist EVE orbital beacon rings
  WORLD_MISSIONS.forEach(mission => {
    const rec = world.bodies.get(mission.bodyId);
    const base = new SpaceBaseEncounter(mission, rec?.radius || 3);
    const pos = world.getBasePositionForBody(mission.bodyId, 0);
    base.root.position.copy(pos);
    base.bodyId = mission.bodyId;
    base.mission = mission;
    const bodyCenter = world.getBodyWorldPos(mission.bodyId);
    const outDir = pos.clone().sub(bodyCenter).setY(0).normalize();
    base.root.rotation.y = Math.atan2(outDir.x, outDir.z);
    if (worldProgress(mission.bodyId).complete) base.reveal();
    scene.add(base.root);
    G.bases.push(base);
  });

  // Dramatic launch position beside Earth's sunlit/city-lit terminator!
  const arr = computeArrivalPose(world, signatures, { kind: 'world', id: 'earth' });
  G.pos.copy(arr.pos);
  G.alt = arr.pos.y;
  G.highAlt = false;
  G.speed = 6;
  G.capacitor = 1.0;
  G.boostT = 0;
  G.boostCD = 0;
  G.inTail = false;
  G.curBase = null;
  G.heading = arr.heading + 0.95; // sleek 3/4 tangential orbital flyby profile
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;

  world.populateMissionSpace(); // clutter-free deep space!
  G.seenInRange.clear();
  G.assistHinted.clear();

  // Tactical overlay starts OFF for pure cinematic beauty (toggle anytime with O)
  tacticalOverlay.setEnabled(false, world);

  G.state = 'run';
  G.phase = 'roam';
  G.phaseT = 0;
  G.nextBase = findNextUnexploredBase();

  selectTarget('world', 'earth', true);
  orbitPilot.engage({ kind: 'world', id: 'earth' }, G.pos, world, signatures);
  frameSpaceCameraOn(arr.center, CAM_DIST.world, 0.22);
  G.camReady = false;

  // Quiet Cockpit default: Overview starts collapsed on all viewports so space fills the screen!
  eveHud?.setCollapsed(true, false);

  updateHudReadouts();
  renderNavigators();
  Missions.ensure();
  updateControlVisibility();

  audio.liftoff();
  const flStarted = typeof FirstLight !== 'undefined' && !SAVE.firstLightDone && FirstLight.start?.();
  if (!flStarted) {
    const how = pointer?.touchUI
      ? 'Drag to look · Tap any world to fly · Open <b>MAP</b> or <b>MODES</b>'
      : '<b>Drag</b> to look · <b>M</b> Orrery Map · <b>Tab</b> Overview · <b>?</b> Keys';
    showBanner(how, 4.4);
  }
}

// ============================================================================
// EVE Selection, Warp Drive, Orbit, D-Scan, Tactical Overlay & Landing
// ============================================================================
function selectTarget(kind, id, silent = false) {
  if (!eveHud) return;
  eveHud.setSelected(kind, id);
  if (!silent) audio.tick();
}

function beginWarpTo(ref, { autoLand = false, autoOrbit = true } = {}) {
  if (G.state !== 'run' || !ref) return;
  if (G.phase === 'surface') leaveSurfaceToSpace(true);
  if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }
  if (G.starChartOpen) toggleStarChart(false);
  if (scope.state !== 'idle') { scope.cancel(); showViewfinder(false); }
  if (signatures.scanState) { signatures.cancelScan(); showViewfinder(false); }
  hidePhotoCard();
  hideSignatureCard();
  if (typeof speech !== 'undefined') speech.stop();
  window.ComfortUI?.clearCaption?.(true);
  const wasDirectLandable = ref.kind === 'world' && isWithinDirectLandRange(ref.id);
  clearAutopilot();
  orbitPilot.stop();
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;

  selectTarget(ref.kind, ref.id, true);
  const res = warpDrive.begin(ref, G.pos, G.heading, world, signatures, { autoLand, autoOrbit });
  if (!res) return;
  if (res === 'short') {
    if (autoLand && ref.kind === 'world' && wasDirectLandable) {
      const base = findBaseByBody(ref.id);
      if (base) { warpDrive.cancel(); beginAtmosphericDescent(base); return; }
    }
    audio.orbitEngage();
  } else {
    audio.tone(220, { type: 'sine', dur: 0.22, vol: 0.08, slide: 330, echo: true });
    G.camFollowSoft = true;
    const nm = warpDrive.arrival?.name || ref.id;
    showBanner(`Aligning warp vector → <b>${esc(nm)}</b>`, 2.4);
  }
  updateControlVisibility();
}

function cancelWarpDrive() {
  if (!warpDrive.active) return;
  warpDrive.cancel();
  warpTunnel.root.visible = false;
  G.speed = Math.min(G.speed, 26);
  G.fovTarget = 50;
  show('autopilot-hud', false);
  audio.tick();
  showBanner('Warp drive disengaged · Manual control.', 2.0);
}

function beginOrbit(ref) {
  if (G.state !== 'run' || G.phase !== 'roam' || !ref) return;
  const wp = ref.kind === 'sig'
    ? signatures.get(ref.id)?.worldPos
    : world.bodies.get(ref.id)?.worldPos;
  if (!wp) return;
  const arr = computeArrivalPose(world, signatures, ref);
  if (!arr) return;
  // If target is far away, seamlessly warp straight into orbit!
  if (G.pos.distanceTo(arr.center) > arr.orbitR * 3.4) {
    beginWarpTo(ref, { autoLand: false, autoOrbit: true });
    return;
  }
  clearAutopilot();
  warpDrive.cancel();
  orbitPilot.engage(ref, G.pos, world, signatures);
  selectTarget(ref.kind, ref.id, true);
  audio.orbitEngage();
  if (ref.kind === 'world') missionEvent('orbit', { bodyId: ref.id });
  showBanner(`Orbital flyby locked → <b>${esc(arr.name)}</b> · Drag to orbit camera · <b>T</b> capture`, 3.2);
  eveHud?.renderSelected(true);
}

function stopOrbit() {
  if (!orbitPilot.active) return;
  orbitPilot.stop();
  G.speed = 0;
  if (typeof V5Flight !== 'undefined' && V5Flight.vel3) V5Flight.vel3.set(0, 0, 0);
  assists?.notifyAutoExit?.(1.6);
  hideBanner();
  show('autopilot-hud', false);
  setText($('ap-label'), '');
  eveHud?.renderSelected(true);
}

function toggleOrbitTarget(ref) {
  const tg = ref || eveHud?.selected;
  if (!tg) return;
  if (orbitPilot.active && orbitPilot.target?.kind === tg.kind && orbitPilot.target?.id === tg.id) {
    stopOrbit();
    audio.tick();
    showBanner('Orbit disengaged · Manual flight.', 1.8);
  } else {
    beginOrbit(tg);
  }
}

function triggerDScan() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  if (signatures.cooldown > 0) return;
  G.capacitor = Math.max(0.05, G.capacitor - 0.16);
  ship.triggerDScanFlash();
  audio.dscanPing();
  const res = signatures.triggerDScan(G.pos);
  missionEvent('dscan', {});
  if (res.newly.length) {
    audio.sigLock(res.newly.length);
    const names = res.newly.slice(0, 3).map(s => s.def.shortName).join(', ');
    const more = res.newly.length > 3 ? ` +${res.newly.length - 3} more` : '';
    showBanner(`<b>D-Scan: ${res.newly.length} Cosmic Signature${res.newly.length > 1 ? 's' : ''} resolved!</b> ${esc(names)}${more} · Check Overview → Sigs`, 4.6);
    eveHud?.setFilter('signatures');
    selectTarget('sig', res.newly[0].id, true);
  } else {
    const sc = signatures.scannedCount(), tot = signatures.items.length;
    showBanner(`D-Scan sweep complete · All <b>${tot}</b> system signatures tracked (${sc}/${tot} archived).`, 2.6);
  }
  eveHud?.renderOverview(true);
}

function flyToInterstellarVantage() {
  if (G.state !== 'run') return;
  if (G.phase === 'surface') leaveSurfaceToSpace(true);
  if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }
  if (G.starChartOpen) toggleStarChart(false);
  clearAutopilot();
  if (typeof clearTapFly === 'function') clearTapFly();
  warpDrive.cancel();
  orbitPilot.stop();
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  // Elevated interstellar overlook (~22,000 u out, 31° above ecliptic) framing Sol's 3D Oort Cloud
  // cleanly below center with Alpha Centauri (upper right) & Barnard's Star (upper left) shining beyond!
  G.pos.set(-12200, 11200, 14200);
  G.alt = G.pos.y;
  G.speed = 0;
  G.yawVel = 0;
  if (typeof V5Flight !== 'undefined') { V5Flight.vel3.set(0, 0, 0); V5Flight.climbRate = 0; }
  G.heading = Math.atan2(2200 - G.pos.x, -1800 - G.pos.z);
  G.camAz = G.heading + Math.PI;
  G.camEl = 0.28;
  G.camDist = 5.4;
  G.camReady = false;
  selectTarget('world', 'sun', true);
  updateControlVisibility();
  audio?.warpExit?.();
  composer.flash = Math.max(composer.flash, 0.16);
  showBanner('<b>Interstellar Overlook</b> · Looking down at Sol’s 3D Oort Cloud · Alpha Centauri &amp; neighbors beyond · Fly freely!', 5.2);
}

function toggleTacticalOverlay(force) {
  const on = force !== undefined ? !!force : !tacticalOverlay.enabled;
  tacticalOverlay.setEnabled(on, world);
  SAVE.tacticalOn = on;
  $('btn-tactical')?.classList.toggle('on', on);
  audio.tick();
  if (G.state === 'run' && G.phase === 'roam') {
    showBanner(on ? '<b>Tactical Overlay online</b> · Concentric range rings &amp; orbital vectors' : 'Tactical Overlay off · Cinematic view', 2.0);
  }
}

function landRangeFor(rec) {
  if (!rec) return 28;
  const r = rec.radius || 4;
  const ringExt = rec.def?.rings ? Math.max(0, rec.def.rings.outer - r) : 0;
  return Math.max(28, ringExt + r * 2.4 + 14);
}

function isWithinDirectLandRange(bodyId) {
  const rec = world.bodies.get(bodyId);
  if (!rec) return false;
  // If orbiting a specific world, allow direct landing ONLY on that orbited world
  // (e.g., orbiting Earth with Moon selected 365,000 km away MUST engage Warp Drive first!).
  if (orbitPilot.active && orbitPilot.target?.kind === 'world') {
    return orbitPilot.target.id === bodyId;
  }
  const d = G.pos.distanceTo(rec.worldPos) - (rec.radius || 0);
  // Gate moons strictly on physical km distance so scene compression never lets an Earth-orbit
  // ship start a lunar descent from 365,000 km away.
  if (rec.parentId && typeof computeSpaceGapKm === 'function') {
    const km = computeSpaceGapKm(G.pos, rec.worldPos, rec.radius || 0, rec);
    const realR = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[bodyId]) || 1737;
    if (km > Math.max(24000, realR * 14)) return false;
  }
  const maxLandD = landRangeFor(rec);
  const base = findBaseByBody(bodyId);
  return d < maxLandD || (!!base && G.pos.distanceTo(base.root.position) < Math.max(16, Math.min(28, maxLandD * 0.45)));
}

function triggerLandTarget(bodyId) {
  const base = findBaseByBody(bodyId);
  if (!base) return;
  if (isWithinDirectLandRange(bodyId)) {
    beginAtmosphericDescent(base);
  } else {
    beginWarpTo({ kind: 'world', id: bodyId }, { autoLand: true, autoOrbit: false });
  }
}

// ============================================================================
// Legacy-compatible Autopilot, Warp, Landing & Surface Transitions
// ============================================================================
function findBaseByBody(bodyId) {
  return G.bases.find(b => b.bodyId === bodyId) || null;
}

function findNextUnexploredBase() {
  const open = G.bases.filter(b => !worldProgress(b.bodyId).complete);
  const list = open.length ? open : G.bases;
  let best = list[0] || null, bestD = Infinity;
  for (const b of list) {
    const d = b.root.position.distanceTo(G.pos);
    if (d < bestD && d > 8) { bestD = d; best = b; }
  }
  return best;
}

function clearAutopilot() {
  G.targetPos = null;
  G.targetBase = null;
  waypointRing.visible = false;
  if (!warpDrive.active && !orbitPilot.active) show('autopilot-hud', false);
}

function setAutopilotTo(pos, base = null) {
  orbitPilot.stop();
  warpDrive.cancel();
  G.targetPos = pos.clone();
  G.targetBase = base;
  waypointRing.position.set(pos.x, pos.y + 0.1, pos.z);
  waypointRing.visible = true;
  audio.tone(587.33, { type: 'sine', dur: 0.14, vol: 0.08, slide: 820, echo: true });
}

function flyAutopilotToWorld(bodyId) {
  if (G.state !== 'run') return;
  selectTarget('world', bodyId, true);
  beginWarpTo({ kind: 'world', id: bodyId }, { autoLand: false, autoOrbit: true });
  const meta = getBodyMeta(bodyId);
  speech.say(`Autopilot engaged. Setting course for ${meta.name}.`, { pitch: 1.1 });
}

// Instant jump helper (Star Chart "Land & Explore", Surface "Next World", QA harness)
function warpToWorld(bodyId, autoLand = true) {
  if (G.state !== 'run') return;
  const base = findBaseByBody(bodyId);
  if (!base) return;
  if (G.phase === 'surface') {
    surface.exit();
    G.curBase = null;
    G._returnToExoSys = null;
    G._returnToExoFlyMode = false;
  }
  hidePhotoCard();
  hideSignatureCard();
  if (typeof speech !== 'undefined') speech.stop();
  window.ComfortUI?.clearCaption?.(true);
  resetTransient();

  const arr = computeArrivalPose(world, signatures, { kind: 'world', id: bodyId });
  const targetBasePos = world.getBasePositionForBody(base.bodyId, 0);
  base.root.position.copy(targetBasePos);
  const bodyCenter = world.getBodyWorldPos(base.bodyId);
  const outDir = targetBasePos.clone().sub(bodyCenter).setY(0).normalize();
  base.root.rotation.y = Math.atan2(outDir.x, outDir.z);

  G.pos.copy(arr ? arr.pos : targetBasePos.clone().addScaledVector(outDir, 10));
  G.alt = G.pos.y;
  G.heading = arr ? arr.heading + 0.85 : Math.atan2(-outDir.x, -outDir.z);
  G.speed = 8;
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  selectTarget('world', bodyId, true);
  frameSpaceCameraOn(bodyCenter, camDistFor({ kind: 'world', id: bodyId }), bodyId === 'saturn' ? 0.30 : 0.22);
  G.camIdleT = 0;
  G.camReady = false;

  audio.warp();
  if (autoLand) {
    enterPlanetSurface(base);
  } else {
    G.phase = 'roam';
    orbitPilot.engage({ kind: 'world', id: bodyId }, G.pos, world, signatures);
    updateControlVisibility();
  }
}

// Instant jump to a Cosmic Signature (helpful helper & harness verification)
function warpToSignature(sigId) {
  if (G.state !== 'run') return;
  const it = signatures.get(sigId);
  if (!it) return;
  if (G.phase === 'surface') {
    surface.exit();
    G.curBase = null;
    G._returnToExoSys = null;
    G._returnToExoFlyMode = false;
  }
  hidePhotoCard();
  hideSignatureCard();
  if (typeof speech !== 'undefined') speech.stop();
  window.ComfortUI?.clearCaption?.(true);
  resetTransient();
  SAVE.discoveredSigs = SAVE.discoveredSigs || {};
  SAVE.discoveredSigs[sigId] = SAVE.discoveredSigs[sigId] || Date.now();
  const arr = computeArrivalPose(world, signatures, { kind: 'sig', id: sigId });
  G.pos.copy(arr.pos);
  G.alt = G.pos.y;
  G.heading = arr.heading + 0.72;
  G.speed = 4;
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  selectTarget('sig', sigId, true);
  orbitPilot.engage({ kind: 'sig', id: sigId }, G.pos, world, signatures);
  frameSpaceCameraOn(it.worldPos, CAM_DIST.sig, 0.22);
  G.camReady = false;
  G.phase = 'roam';
  updateControlVisibility();
}

const DESCENT_TIME = 2.25;
function beginAtmosphericDescent(base) {
  resetTransient();
  G.curBase = base;
  G.phase = 'descent';
  G.phaseT = 0;
  G.descentFrom.copy(G.pos);
  G.descentTo.copy(world.getBodyWorldPos(base.bodyId));
  ship.root.position.copy(G.pos);
  if (G.camPos.distanceTo(G.pos) > 30) G.camReady = false;
  updateControlVisibility();
  audio.entry();
  const meta = getBodyMeta(base.bodyId);
  // v14.0 Uninterrupted Landing: Descent Clearance quiz is strictly opt-in (SAVE.descentQuizEnabled === true)
  // and never interrupts First Light, so tapping Land arcs directly into the world without a popup wall.
  const firstLightActive = typeof FirstLight !== 'undefined' && !!FirstLight.active;
  const wantDescentQuiz = !firstLightActive && SAVE.descentQuizEnabled === true && SAVE.descentQuizOn !== false;
  const quizActive = wantDescentQuiz && typeof V5Learning !== 'undefined' && V5Learning.startDescentQuiz(base, () => {
    if (G.phase === 'descent' && G.curBase === base) enterPlanetSurface(base);
  });
  const ATMO_WORLDS = new Set(['earth', 'mars', 'venus', 'titan', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'triton', 'sun']);
  const possessiveName = `${meta.name}’s`;
  const dispPoss = /^The /i.test(possessiveName) ? 'the ' + possessiveName.slice(4) : possessiveName;
  const descentMsg = base.bodyId === 'sun'
    ? `Entering <b>the Sun’s</b> corona…`
    : ATMO_WORLDS.has(base.bodyId)
      ? `Entering <b>${dispPoss}</b> atmosphere…`
      : `Descending toward <b>${dispPoss}</b> surface…`;
  showBanner(descentMsg, quizActive ? 2.2 : DESCENT_TIME + 0.35);
}

// v14.0: Keep Settings #set-descent-quiz checkbox synced with opt-in SAVE.descentQuizEnabled (default false)
if (typeof document !== 'undefined') {
  const _syncDescentQuizOptIn = () => {
    const cb = typeof $ === 'function' ? $('set-descent-quiz') : document.getElementById('set-descent-quiz');
    if (!cb) return;
    const enabled = typeof SAVE !== 'undefined' && SAVE.descentQuizEnabled === true;
    cb.checked = enabled;
    if (!cb.dataset.v14Bound) {
      cb.dataset.v14Bound = '1';
      cb.addEventListener('change', e => {
        if (typeof SAVE === 'undefined') return;
        const on = !!e.target.checked;
        SAVE.descentQuizEnabled = on;
        SAVE.descentQuizOn = on;
        if (typeof persistSave === 'function') persistSave();
      });
    }
  };
  setTimeout(_syncDescentQuizOptIn, 0);
  document.querySelector('#title details.grownups')?.addEventListener('toggle', _syncDescentQuizOptIn);
}

function enterPlanetSurface(base) {
  if (!base) return;
  if (typeof launchSim !== 'undefined') launchSim.closePicker();
  show('station-modal', false);
  if (typeof CockpitRide !== 'undefined' && CockpitRide.active) CockpitRide.stop(false);
  resetTransient();
  G.curBase = base;
  G.phase = 'surface';
  G.phaseT = 0;
  if (!(typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.())) {
    composer.flash = Math.max(composer.flash, 0.55);
  }

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  surface.enter(base.bodyId, base.mission, SAVE.look);
  recordFriendMet(base.mission.word);
  persistSave();
  missionEvent('land', { bodyId: base.bodyId });
  if (typeof FirstLight !== 'undefined') FirstLight.onSurfaceTouchdown?.(base.bodyId);

  renderSurfaceHud();
  updateControlVisibility();
  updateHudReadouts();
  audio.land();
  audio.setSurfaceAmbience?.(base.bodyId);

  const meta = getBodyMeta(base.bodyId);
  if (typeof CosmicEvents !== 'undefined') CosmicEvents.clearEntryFX?.();
  if (typeof window !== 'undefined') window.Progression?.recordTourVisit?.(base.bodyId, { kind: 'land' });
  const fogStats = window.DiscoveryFog?.getWorldDiscoveryStats?.(base.bodyId);
  const unch = fogStats ? (fogStats.unexploredFeatures ?? ((fogStats.landmarksUnexplored || 0) + (fogStats.experimentsUnexplored || 0))) : 0;
  if (unch > 0 && !window.DiscoveryFog?.isEducatorRevealAll?.()) {
    showBanner(`<b>${meta.name}</b> · ${unch} uncharted signal${unch === 1 ? '' : 's'} detected`, 2.8);
    speech.say(`Touchdown on ${meta.name}. Explore uncharted signals to unlock discoveries!`, { pitch: 1.1 });
  } else {
    showBanner(`<b>${meta.name}</b> · Tap anywhere to explore`, 2.8);
    speech.say(`Touchdown on ${meta.name}. Explore ${meta.landmark}!`, { pitch: 1.1 });
  }
}

function landOnExoplanet(rawExoId) {
  const exoId = typeof resolveExoplanetSurfaceId === 'function' ? resolveExoplanetSurfaceId(rawExoId) : rawExoId;
  const exoMap = typeof EXOPLANET_SURFACE_META !== 'undefined' ? EXOPLANET_SURFACE_META : (typeof window !== 'undefined' ? window.EXOPLANET_SURFACE_META : null);
  const meta = exoMap?.[exoId];
  if (!meta) return false;
  const EXO_TO_SYS = { exo_trappist1e: 'trappist1', exo_proxima_b: 'proxima', exo_kepler186f: 'kepler186' };
  const gx = typeof galaxyExplorer !== 'undefined' ? galaxyExplorer : null;
  const sysId = (gx && gx.view === 'exoplanets' && gx.subId)
    || meta.sysId || meta.systemId || EXO_TO_SYS[exoId] || 'trappist1';
  G._returnToExoSys = sysId;
  G._returnToExoFlyMode = !!(gx && gx.flyMode);
  if (gx && gx.active) {
    try { gx.exit(true); } catch {}
  }
  const base = {
    bodyId: exoId,
    isExoplanet: true,
    mission: Object.assign(
      { bodyId: exoId, word: meta.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), name: meta.name, friendName: meta.friendName || `${meta.name} Base`, color: meta.color || '#7ef0ff', landmark: meta.landmark || meta.name, facts: meta.facts || [] },
      meta.mission || {}
    )
  };
  enterPlanetSurface(base);
  return true;
}

function leaveSurfaceToSpace(instant = false) {
  const wasExo = !!(G.curBase && G.curBase.isExoplanet);
  const returnSys = G._returnToExoSys || null;
  const returnFlyMode = !!G._returnToExoFlyMode;
  G._returnToExoSys = null;
  G._returnToExoFlyMode = false;
  resetTransient();
  surface.exit();
  audio.stopSurfaceAmbience?.();
  if (typeof CosmicEvents !== 'undefined') CosmicEvents.clearEntryFX?.();

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  if (wasExo && !instant && typeof galaxyExplorer !== 'undefined' && typeof galaxyExplorer.open === 'function') {
    const EXO_TO_SYS = { exo_trappist1e: 'trappist1', exo_proxima_b: 'proxima', exo_kepler186f: 'kepler186' };
    const sysId = returnSys || EXO_TO_SYS[G.curBase?.bodyId] || 'trappist1';
    G.curBase = null;
    ship.setPilotVisible(true);
    astronaut.root.visible = false;
    G.phase = 'roam';
    G.phaseT = 0;
    updateControlVisibility();
    audio.liftoff();
    if (returnFlyMode && typeof galaxyExplorer.startSystemFlight === 'function') {
      galaxyExplorer.startSystemFlight(sysId);
    } else {
      galaxyExplorer.open('exoplanets', sysId);
    }
    return;
  }

  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
  if (wasExo) {
    G.curBase = null;
  } else if (G.curBase) {
    if (G.curBase.bodyId === 'comet_67p' && typeof CosmicEvents !== 'undefined' && typeof CosmicEvents.getCometTarget === 'function') {
      const ct = CosmicEvents.getCometTarget('comet_67p');
      if (ct?.worldPos) {
        // Place ship cleanly outside the 24 u landing prompt radius (d ≈ 31.4 u) and depart gently
        // tangentially so microgravity liftoff never re-enters the 24 u prompt or spikes interplanetary speed!
        const isPort = typeof window !== 'undefined' && window.innerWidth < window.innerHeight;
        G.pos.set(ct.worldPos.x + 22, ct.worldPos.y + (isPort ? -4.5 : 3.5), ct.worldPos.z + 22);
        G.alt = G.pos.y;
        const toCometYaw = Math.atan2(ct.worldPos.x - G.pos.x, ct.worldPos.z - G.pos.z);
        G.heading = toCometYaw + Math.PI * 0.52;
        frameSpaceCameraOn(ct.worldPos, 5.6, isPort ? 0.06 : 0.16, isPort ? -0.08 : -0.56);
      }
    } else {
      const arr = computeArrivalPose(world, signatures, { kind: 'world', id: G.curBase.bodyId });
      if (arr) {
        G.pos.copy(arr.pos);
        G.alt = arr.pos.y;
        G.heading = arr.heading + 0.9;
        frameSpaceCameraOn(arr.center, camDistFor({ kind: 'world', id: G.curBase.bodyId }), G.curBase.bodyId === 'saturn' ? 0.30 : 0.22);
      }
      selectTarget('world', G.curBase.bodyId, true);
    }
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
  }
  if (typeof eveHud !== 'undefined' && eveHud) {
    if (eveHud._prevShipPos) eveHud._prevShipPos.copy(G.pos);
    if (eveHud._adjPrevPos) eveHud._adjPrevPos.copy(G.pos);
    eveHud._hasPrevShipPos = true;
    eveHud._emaSpeedKms = 0;
    eveHud._lastTrueSpeedKms = 0;
    eveHud._lastSpeedFrameT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
    eveHud._captureEaseT = 0;
    const slBox = typeof document !== 'undefined' ? document.getElementById('hud-scale-lens-box') : null;
    if (slBox) slBox.classList.add('hidden');
  }
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  G.camReady = false;
  G.phase = instant ? 'roam' : 'liftoff';
  G.phaseT = 0;
  G.nextBase = findNextUnexploredBase();
  updateControlVisibility();
  renderNavigators();
  if (typeof eveHud !== 'undefined' && eveHud?.updateShipHud) eveHud.updateShipHud();
  audio.liftoff();
}
