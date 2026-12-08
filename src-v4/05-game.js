// ============================================================================
// 05-game.js — v4 Renderer, quality, core state, EVE systems (signatures,
// warp drive, orbital flyby, tactical overlay) and screen / phase transitions.
// Per-frame flight + 360° free-orbit camera + surface simulation live in 05d.
// ============================================================================

const _els = {};
const $ = id => {
  let e = _els[id];
  if (!e || !e.isConnected) e = _els[id] = document.getElementById(id);
  return e;
};
const show = (id, on) => $(id)?.classList.toggle('hidden', !on);
const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
function bindBtn(id, fn) {
  const el = $(id);
  if (el) el.addEventListener('click', e => { e.stopPropagation(); fn(); });
}

// --- Renderer, quality tiers and viewport ----------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);

const composer = new CinematicComposer(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
scene.fog = new THREE.Fog(0x02040a, 1450, 3200);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.25, 3600);

const hemiLight = new THREE.HemisphereLight(0xa6c8f0, 0x101828, 1.05);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4dc, 2.35);
sunLight.position.set(18, 28, 16);
scene.add(sunLight);

function effectiveDpr(tier) {
  return Math.min(window.devicePixelRatio || 1, tier.dpr);
}

let world = null;
function applyViewport(w = window.innerWidth, h = window.innerHeight) {
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  const dpr = effectiveDpr(quality.tier);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  composer.resize();
  if (world?.stars?.material?.uniforms?.uDpr) world.stars.material.uniforms.uDpr.value = dpr;
}

const forcedQuality = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
const quality = new QualityManager({
  forced: forcedQuality,
  onChange: tier => {
    const dpr = effectiveDpr(tier);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setQuality(tier);
    if (world?.stars?.material?.uniforms?.uDpr) world.stars.material.uniforms.uDpr.value = dpr;
    document.body.dataset.quality = tier.id;
  }
});
composer.setQuality(quality.tier);
applyViewport();
document.body.dataset.quality = quality.tier.id;
watchViewport(applyViewport);

world = new SolarWorld(scene);
if (world.stars?.material?.uniforms?.uDpr) world.stars.material.uniforms.uDpr.value = effectiveDpr(quality.tier);

const surface = new PlanetSurfaceWorld();
const fx = new ParticleSystem(scene, 560);
const audio = new SpaceAudio();
const speech = new NarrationPlayer(audio);
audio.setMuted(!!SAVE.muted);
speech.muted = !!SAVE.muted;

const assists = new GravityAssists(world, scene);
const scope = new TelescopeCapture(world);
const pip = new TargetPip($('target-pip'));

// v4 EVE-inspired core systems
const signatures = new SignatureSystem(world, scene);
const warpTunnel = new WarpTunnelFX(scene);
const warpDrive = new WarpDrive();
const orbitPilot = new OrbitPilot();
const tacticalOverlay = new TacticalOverlay(scene);
let eveHud = null;

const ship = new SpaceshipModel(SAVE.look);
scene.add(ship.root);

const astronaut = new AstronautModel(SAVE.look);
astronaut.root.visible = false;
scene.add(astronaut.root);

// Hairline manual-waypoint ring (only shown when clicking open space)
const waypointRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.2, 0.04, 8, 48),
  new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.45, depthWrite: false })
);
waypointRing.rotation.x = Math.PI / 2;
waypointRing.visible = false;
scene.add(waypointRing);

function getBodyMeta(bodyId) {
  let b = SOLAR_BODIES.find(x => x.id === bodyId);
  if (b) return b;
  for (const p of SOLAR_BODIES) {
    const m = (p.moons || []).find(x => x.id === bodyId);
    if (m) return m;
  }
  if (bodyId === 'comet' && world.cometRec) {
    return { ...world.cometRec.def, icon: '☄', category: 'comet', landmark: 'Anti-Sunward Ion & Dust Tails' };
  }
  return SOLAR_BODIES[3];
}

// --- Core Game State ---
const G = {
  state: 'title',       // title | diffpick | hangar | codex | run
  phase: 'roam',        // roam | descent | surface | liftoff
  diff: DIFF_CONFIG[SAVE.diff] ? SAVE.diff : 'medium',
  bases: [],
  curBase: null,
  challengeOpen: false,
  challengeTab: 'quiz', // quiz | facts
  challengeIdx: 0,
  challengeAnswered: false,
  starChartOpen: false,
  discoveryTimer: 0,
  hangarReturnRun: false,
  codexReturnRun: false,

  lastNewWords: [],
  phaseT: 0,
  cheerT: 0,
  bannerTimer: 0,
  photoCardT: 0,
  sigCardT: 0,
  scopeShown: null,
  seenInRange: new Set(),
  assistHinted: new Set(),

  // Spaceflight kinematics & EVE capacitor
  pos: new THREE.Vector3(64, 0, -48),
  heading: 0,
  speed: 0,
  bank: 0,
  pitch: 0,
  alt: 0.6,
  highAlt: false,
  speedMode: SAVE.speed === 'cruise' ? 'cruise' : 'fast',
  capacitor: 1.0,       // 0..1 EVE-style capacitor energy pool
  targetPos: null,      // manual open-space click waypoint
  targetBase: null,
  landCandidate: null,
  boostT: 0,
  boostCD: 0,
  trailT: 0,
  inTail: false,
  descentFrom: new THREE.Vector3(),
  descentTo: new THREE.Vector3(),
  nextBase: null,
  scanT: 0,

  // Surface input flags (touch buttons)
  surfJetHeld: false,
  surfJumpQueued: false,

  // True 360° free-orbit spherical space camera (with subtle drag inertia)
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3(),
  camReady: false,
  camAz: 0,             // world-space azimuth around ship (unlimited 360°)
  camEl: 0.24,          // elevation radians (-1.18 .. +1.18)
  camDist: 15.5,        // distance from ship (4.8 .. 46)
  camIdleT: 0,          // seconds since the pilot last dragged the camera
  camAzVel: 0,
  camElVel: 0,
  camFollowSoft: false, // gently swings behind ship on warp enter if untouched
  shake: 0,
  fovTarget: 50
};

// Hangar UI
const hangar = new HangarUI({
  el: $('hangar'),
  onChange: (cat, item) => {
    ship.build(SAVE.look);
    astronaut.build(SAVE.look);
    persistSave();
    G.cheerT = 1.0;
    audio.laserLetter(Math.floor(Math.random() * 6));
    fx.burst(astronaut.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), {
      count: 20, speed: 4.0, size: 0.3, life: 0.7,
      colors: resolveLook(SAVE.look).thruster.colors
    });
    speech.say(item.name, { pitch: 1.15 });
  },
  onLocked: () => {
    audio.boop();
    speech.say('Explore surface landmarks or complete challenges to unlock this prestige upgrade!');
  },
  onName: (name, typing) => {
    persistSave();
    if (!typing && name) {
      G.cheerT = 0.8;
      speech.say(`Welcome aboard, Captain ${name}.`, { pitch: 1.15 });
    }
  },
  onGear: (g, r) => {
    if (r === 'bought') {
      ship.build(SAVE.look);
      audio.triumph();
      speech.say(`${g.name} installed.`, { pitch: 1.12 });
    } else if (r === 'poor') audio.boop();
    setText($('crystal-count'), String(SAVE.crystals || 0));
    updateHomeStats();
  },
  onDone: () => {
    hangar.close();
    persistSave();
    if (G.hangarReturnRun) resumeRunFromOverlay();
    else goHome();
  }
});

// Space Log: 18 NASA/ESA real photos + 8 Cosmic Signatures
const codex = new CodexUI({
  el: $('codex'),
  onSay: (entry) => {
    audio.unlock();
    audio.pop();
    speech.say([entry.worldName || entry.word, entry.fact], { pitch: 1.12 });
  },
  onClose: () => {
    codex.close();
    if (G.codexReturnRun) resumeRunFromOverlay();
    else goHome();
  }
});

function pauseRunForOverlay() {
  if (surface.scan) surface.cancelScan();
  closeChallengeModal();
  if (G.starChartOpen) toggleStarChart(false);
  keysDown.clear();
  pointer?.reset();
  G.surfJetHeld = false;
  hideBanner();
  for (const id of [
    'hud', 'eve-overview', 'btn-ov-open', 'ship-hud', 'tactical-brackets',
    'surface-hud', 'surface-controls', 'compass', 'mission-tracker',
    'probe-hud', 'land-prompt', 'discovery-card', 'photo-card', 'sig-card',
    'surf-prompt', 'autopilot-hud', 'target-pip'
  ]) show(id, false);
}

function resumeRunFromOverlay() {
  G.hangarReturnRun = false;
  G.codexReturnRun = false;
  hangar.close();
  codex.close();
  G.state = 'run';
  show('hud', true);
  if (G.phase === 'roam') {
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
    ship.setPilotVisible(true);
    G.camReady = false;
  }
  astronaut.root.visible = false;
  updateHudReadouts();
  updateControlVisibility();
  syncBodyClasses();
}

// ============================================================================
// Screen & State Transitions
// ============================================================================
function syncBodyClasses() {
  const cl = document.body.classList;
  cl.toggle('state-run', G.state === 'run');
  for (const p of ['roam', 'descent', 'surface', 'liftoff']) cl.toggle('phase-' + p, G.state === 'run' && G.phase === p);
  cl.toggle('modal-open', G.challengeOpen || G.starChartOpen || LB.open);
}

function resetTransient() {
  if (surface.scan) surface.cancelScan();
  closeChallengeModal();
  if (G.starChartOpen) toggleStarChart(false);
  clearAutopilot();
  warpDrive.cancel();
  orbitPilot.stop();
  warpTunnel.root.visible = false;
  signatures.cancelScan();
  G.landCandidate = null;
  G.discoveryTimer = 0;
  G.surfJetHeld = false;
  G.surfJumpQueued = false;
  keysDown.clear();
  pointer?.reset();
  if (scope.state !== 'idle') scope.cancel();
  showViewfinder(false);
  hidePhotoCard();
  hideSignatureCard();
  closeLightbox();
  assists.hideAll();
  pip.hide();
  G.scopeShown = null;
  show('discovery-card', false);
  show('surf-prompt', false);
  show('land-prompt', false);
  hideBanner();
}

// Hero showcase pose beside Earth's dramatic sunlit/night-city-lights terminator
function placeHomeShowcase() {
  const earthPos = world.getBodyWorldPos('earth');
  const sunAng = Math.atan2(-earthPos.z, -earthPos.x);
  const a = sunAng + 1.48;
  const dockPos = new THREE.Vector3(
    earthPos.x + Math.cos(a) * 10.6,
    earthPos.y + 0.9,
    earthPos.z + Math.sin(a) * 10.6
  );
  ship.root.position.copy(dockPos);
  const toEarthH = Math.atan2(earthPos.x - dockPos.x, earthPos.z - dockPos.z);
  ship.root.rotation.set(0, toEarthH + 0.65, 0);
  ship.setPilotVisible(G.state !== 'hangar');

  const inHangar = G.state === 'hangar';
  astronaut.root.visible = inHangar;
  if (inHangar) {
    astronaut.root.position.copy(dockPos).add(new THREE.Vector3(2.9, 0.05, 1.4));
    astronaut.root.rotation.set(0, toEarthH + 2.4, 0);
  }
}

function clearMissionBases() {
  for (const b of G.bases) {
    scene.remove(b.root);
    disposeTree(b.root);
  }
  G.bases = [];
  world.clearRunObjects();
}

function goHome() {
  G.hangarReturnRun = false;
  G.codexReturnRun = false;
  speech.stop();
  resetTransient();
  surface.exit();
  clearMissionBases();
  tacticalOverlay.setEnabled(false, world);
  G.state = 'title';
  G.phase = 'roam';
  G.curBase = null;
  composer.flash = 0;
  composer.warpIntensity = 0;

  show('title', true);
  show('diffpick', false);
  show('hud', false);
  show('eve-overview', false);
  show('btn-ov-open', false);
  show('ship-hud', false);
  show('tactical-brackets', false);
  show('starchart', false);
  show('surface-hud', false);
  show('surface-controls', false);
  show('compass', false);
  show('mission-tracker', false);
  show('probe-hud', false);
  hangar.close();
  codex.close();

  placeHomeShowcase();
  updateHomeStats();
  syncBodyClasses();
}

function openDiffPicker() {
  audio.unlock();
  audio.startMusic();
  hangar.close();
  codex.close();
  show('title', false);
  show('diffpick', true);
  document.querySelectorAll('#diff button').forEach(b => {
    b.classList.toggle('dp-default', b.dataset.diff === G.diff);
  });
  G.state = 'diffpick';
  syncBodyClasses();
  document.querySelector('#diff .dp-default')?.focus({ preventScroll: true });
}

function openHangar(tab = null) {
  audio.unlock();
  audio.startMusic();
  G.hangarReturnRun = G.state === 'run';
  G.codexReturnRun = false;
  if (G.hangarReturnRun) pauseRunForOverlay();
  show('title', false);
  G.state = 'hangar';
  placeHomeShowcase();
  hangar.open(typeof tab === 'string' ? tab : null);
  syncBodyClasses();
}

function openCodex(tab = null) {
  audio.unlock();
  audio.startMusic();
  G.codexReturnRun = G.state === 'run';
  G.hangarReturnRun = false;
  if (G.codexReturnRun) pauseRunForOverlay();
  show('title', false);
  G.state = 'codex';
  codex.open(G.lastNewWords, typeof tab === 'string' ? tab : null);
  G.lastNewWords = [];
  updateHomeStats();
  syncBodyClasses();
}

// Space camera framing. The frigate sits small in the lower third while the
// target world / probe fills the frame beside it (never hidden behind the hull).
const CAM_FRAME_AZ = -0.46;
const CAM_DIST = { world: 15.5, sig: 13.5, sun: 19, warp: 14 };
function camDistFor(ref) {
  if (!ref) return CAM_DIST.world;
  if (ref.kind === 'sig') return CAM_DIST.sig;
  return ref.id === 'sun' ? CAM_DIST.sun : CAM_DIST.world;
}

// Close targets need a wider side angle or the hull hides them (~20 deg clear).
function camFrameAz(targetDist) {
  return CAM_FRAME_AZ - 0.85 * clamp(1 - targetDist / 42, 0, 1);
}

function frameSpaceCameraOn(targetPos, dist = CAM_DIST.world, el = 0.22, azOff = null) {
  const dx = G.pos.x - targetPos.x;
  const dz = G.pos.z - targetPos.z;
  G.camAz = Math.atan2(dx, dz) + (azOff ?? camFrameAz(Math.hypot(dx, dz)));
  G.camEl = el;
  G.camDist = dist;
  G.camAzVel = 0;
  G.camElVel = 0;
}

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

  // On very narrow viewports start Overview collapsed so space shines
  if (window.innerWidth < 820) eveHud?.setCollapsed(true, false);

  updateHudReadouts();
  renderNavigators();
  Missions.ensure();
  updateControlVisibility();

  audio.liftoff();
  const how = pointer?.touchUI
    ? 'Drag anywhere for 360° orbit camera · Tap <b>D-SCAN</b> for hidden signatures · Pick any world in Overview'
    : 'Drag for <b>360° orbit camera</b> · <b>X</b> D-Scan hidden signatures · <b>Q</b> Warp · <b>O</b> Tactical rings';
  showBanner(how, 5.2);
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
  clearAutopilot();
  orbitPilot.stop();
  ship.setPilotVisible(true);
  astronaut.root.visible = false;

  selectTarget(ref.kind, ref.id, true);
  const res = warpDrive.begin(ref, G.pos, G.heading, world, signatures, { autoLand, autoOrbit });
  if (!res) return;
  if (res === 'short') {
    if (autoLand && ref.kind === 'world') {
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
  G.speed = Math.min(G.speed, 38);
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
  show('autopilot-hud', false);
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

function triggerLandTarget(bodyId) {
  const base = findBaseByBody(bodyId);
  if (!base) return;
  const rec = world.bodies.get(bodyId);
  const d = rec ? G.pos.distanceTo(rec.worldPos) - rec.radius : Infinity;
  if (d < 34 || G.pos.distanceTo(base.root.position) < 28) {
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
  if (G.phase === 'surface') surface.exit();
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
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  selectTarget('world', bodyId, true);
  frameSpaceCameraOn(bodyCenter, camDistFor({ kind: 'world', id: bodyId }), bodyId === 'saturn' ? 0.30 : 0.22);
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
  if (G.phase === 'surface') surface.exit();
  resetTransient();
  SAVE.discoveredSigs = SAVE.discoveredSigs || {};
  SAVE.discoveredSigs[sigId] = SAVE.discoveredSigs[sigId] || Date.now();
  const arr = computeArrivalPose(world, signatures, { kind: 'sig', id: sigId });
  G.pos.copy(arr.pos);
  G.alt = G.pos.y;
  G.heading = arr.heading + 0.72;
  G.speed = 4;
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

const DESCENT_TIME = 1.35;
function beginAtmosphericDescent(base) {
  resetTransient();
  G.curBase = base;
  G.phase = 'descent';
  G.phaseT = 0;
  G.descentFrom.copy(G.pos);
  G.descentTo.copy(world.getBodyWorldPos(base.bodyId));
  updateControlVisibility();
  audio.entry();
  const meta = getBodyMeta(base.bodyId);
  showBanner(`Entering <b>${meta.name}</b> atmosphere…`, DESCENT_TIME + 0.35);
}

function enterPlanetSurface(base) {
  if (!base) return;
  resetTransient();
  G.curBase = base;
  G.phase = 'surface';
  G.phaseT = 0;
  composer.flash = Math.max(composer.flash, 0.55);

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  surface.enter(base.bodyId, base.mission, SAVE.look);
  recordFriendMet(base.mission.word);
  persistSave();
  missionEvent('land', { bodyId: base.bodyId });

  renderSurfaceHud();
  updateControlVisibility();
  updateHudReadouts();
  audio.land();

  const meta = getBodyMeta(base.bodyId);
  const how = pointer?.touchUI
    ? 'Left thumb walks · drag to look · tap ground to walk'
    : 'WASD walk · Space jump · Shift jetpack · drag to look';
  const extra = surface.canRover() ? (pointer?.touchUI ? ' · ROVER drives' : ' · V Hover-Rover') : (PROBE_PROFILES[base.bodyId] ? (pointer?.touchUI ? ' · PROBE dives' : ' · P Drop-Probe') : '');
  showBanner(`Touchdown on <b>${meta.name}</b> · ${how}${extra}`, 4.8);
  speech.say(`Touchdown on ${meta.name}. Explore ${meta.landmark} and scan the surface features!`, { pitch: 1.12 });
}

function leaveSurfaceToSpace(instant = false) {
  resetTransient();
  surface.exit();

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  if (G.curBase) {
    const arr = computeArrivalPose(world, signatures, { kind: 'world', id: G.curBase.bodyId });
    if (arr) {
      G.pos.copy(arr.pos);
      G.alt = arr.pos.y;
      G.heading = arr.heading + 0.9;
      frameSpaceCameraOn(arr.center, CAM_DIST.world, 0.22);
    }
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
    selectTarget('world', G.curBase.bodyId, true);
  }
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  G.camReady = false;
  G.phase = instant ? 'roam' : 'liftoff';
  G.phaseT = 0;
  G.nextBase = findNextUnexploredBase();
  updateControlVisibility();
  renderNavigators();
  audio.liftoff();
}
