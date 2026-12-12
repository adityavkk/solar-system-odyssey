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
scene.background = new THREE.Color(0x050a18);
scene.fog = new THREE.Fog(0x050a18, 115000, 175000);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.35, 180000);

const hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x2d4368, 1.48);
hemiLight.userData.baseInt = 1.48;
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.85);
sunLight.userData.baseInt = 2.85;
sunLight.position.set(18, 28, 16);
scene.add(sunLight);

function effectiveDpr(tier) {
  const cap = typeof window !== 'undefined' ? window.EngineConfig?.v?.dprCap : null;
  if (typeof cap === 'number' && Number.isFinite(cap) && cap > 0) {
    return Math.min(window.devicePixelRatio || 1, cap);
  }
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
  if (world?.oortGlints?.material?.uniforms?.uDpr) world.oortGlints.material.uniforms.uDpr.value = dpr;
  if (world?.neighborGlints?.material?.uniforms?.uDpr) world.neighborGlints.material.uniforms.uDpr.value = dpr;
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
  if (world?.oortGlints?.material?.uniforms?.uDpr) world.oortGlints.material.uniforms.uDpr.value = dpr;
  if (world?.neighborGlints?.material?.uniforms?.uDpr) world.neighborGlints.material.uniforms.uDpr.value = dpr;
    document.body.dataset.quality = tier.id;
  }
});
composer.setQuality(quality.tier);
applyViewport();
document.body.dataset.quality = quality.tier.id;
watchViewport(applyViewport);
if (typeof window !== 'undefined') {
  window.__v10Runtime = { applyViewport, composer, quality, sunLight, hemiLight, renderer };
}

world = new SolarWorld(scene);
if (world.stars?.material?.uniforms?.uDpr) world.stars.material.uniforms.uDpr.value = effectiveDpr(quality.tier);

const surface = new PlanetSurfaceWorld();
const fx = new ParticleSystem(scene, 560);
const audio = new SpaceAudio();
const speech = new NarrationPlayer(audio);
window.__speakTrivia = (txt, opts) => speech.speakQuestion(txt, opts);
audio.setMuted(!!SAVE.muted);
speech.muted = !!SAVE.muted;
surface.onFeatureArrive = (f, info = {}) => {
  const d = f?.def || f || {};
  const bId = info.bodyId || surface.bodyId;
  if (info.isNew !== false && d.name && typeof CosmicJournal !== 'undefined') {
    CosmicJournal.record({
      kind: 'discover',
      id: `${bId}:${d.id || d.name}`,
      title: d.name,
      subtitle: `${getBodyMeta(bId)?.name || bId} · Surface Landmark`,
      worldId: bId
    });
  }
  if (typeof window.__openFeatureDiscovery === 'function') {
    window.__openFeatureDiscovery({
      bodyId: bId,
      name: d.name,
      fact: d.fact,
      isNew: info.isNew !== false,
      kind: d.kind
    });
  }
};

const assists = new GravityAssists(world, scene);
const scope = new TelescopeCapture(world);
const pip = new TargetPip($('target-pip'));

// v4 EVE-inspired core systems
const signatures = new SignatureSystem(world, scene);
const warpTunnel = new WarpTunnelFX(scene);
const warpDrive = new WarpDrive();
const orbitPilot = new OrbitPilot();
const tacticalOverlay = new TacticalOverlay(scene);
const launchSim = new SpaceportLaunchSim();
const orbitalStation = new OrbitalStation(world, scene);
const constellationSky = new ConstellationSky(scene, 108000);
constellationSky.setVisible(SAVE.constellationsOn === true);
const galaxyExplorer = new GalaxyExplorer();
const solarExtras = new SolarExtras(world, scene);
if (typeof LivingCosmos !== 'undefined') LivingCosmos.init(world, scene);
if (typeof window !== 'undefined' && window.__v10Runtime) {
  Object.assign(window.__v10Runtime, { world, surface, audio, speech, solarExtras, camera, scene });
}
let eveHud = null;

const ship = new SpaceshipModel(SAVE.look);
scene.add(ship.root);
if (typeof CameraDirector !== 'undefined') CameraDirector.init(ship);

const astronaut = new AstronautModel(SAVE.look);
astronaut.root.visible = false;
scene.add(astronaut.root);

const hangarRover = (typeof buildHangarRoverPreview === 'function') ? buildHangarRoverPreview() : null;
if (hangarRover) {
  hangarRover.root.visible = false;
  scene.add(hangarRover.root);
  window.__hangarRover = hangarRover;
}

// Hairline manual-waypoint ring (only shown when clicking open space)
const waypointRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.2, 0.03, 8, 48),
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
  const exoMap = typeof EXOPLANET_SURFACE_META !== 'undefined' ? EXOPLANET_SURFACE_META : (typeof window !== 'undefined' ? window.EXOPLANET_SURFACE_META : null);
  const exoId = (typeof resolveExoplanetSurfaceId === 'function' ? resolveExoplanetSurfaceId(bodyId) : bodyId);
  if (exoMap && exoMap[exoId]) return exoMap[exoId];
  if (bodyId === 'comet' || bodyId === 'comet_67p') {
    if (typeof CosmicEvents !== 'undefined' && CosmicEvents.COMET_SURFACE_SPEC && bodyId === 'comet_67p') {
      return { id: 'comet_67p', name: 'Comet 67P', icon: '☄', color: '#8ef0ff', category: 'comet', landmark: 'Active Outgassing Cryo-Jets' };
    }
    if (world.cometRec) {
      return { ...world.cometRec.def, icon: '☄', category: 'comet', landmark: 'Anti-Sunward Ion & Dust Tails' };
    }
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
  camRelPos: new THREE.Vector3(),
  camRelLook: new THREE.Vector3(),
  camRelMode: '',
  camReady: false,
  camAz: 0,             // world-space azimuth around ship (unlimited 360°)
  camEl: 0.22,          // elevation radians (-1.18 .. +1.18)
  camDist: 5.4,         // distance from ship (2.2 .. 120)
  camIdleT: 0,          // seconds since the pilot last dragged the camera
  camAzVel: 0,
  camElVel: 0,
  yawVel: 0,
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
    astronaut.setClearVisor?.(!!SAVE.clearVisor);
    if (typeof CockpitRide !== 'undefined') CockpitRide.rig?.updateSuitColor?.(SAVE.look);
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
      astronaut.build?.(SAVE.look);
      astronaut.setClearVisor?.(!!SAVE.clearVisor);
      hangarRover?.applyUpgrades?.();
      surface?.rover?.model?.applyUpgrades?.();
      if (typeof audio.upgradeInstall === 'function' && g?.pillarId) audio.upgradeInstall(g.pillarId, g.tier || 2);
      else audio.triumph();
      // Voice announcement is already played once by 04c-hangar-codex.js ("${pillar.name} Mark N installed.")
    } else if (r === 'poor') audio.boop();
    setText($('crystal-count'), String(SAVE.crystals || 0));
    updateHomeStats();
  },
  onDone: () => {
    hangar.close();
    ship.setHangarDemo?.(null);
    astronaut.setHangarDemo?.(null);
    if (hangarRover) { hangarRover.setHangarDemo?.(null); hangarRover.root.visible = false; }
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
  window.__closeQuickCard?.();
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
    'surf-prompt', 'autopilot-hud', 'target-pip', 'tap-fly-reticle', 'descent-quiz', 'launch-picker', 'launch-hud', 'station-modal', 'galaxy-hud', 'eva-tools', 'eva-lab-card', 'cockpit-tour-hud', 'v52-quick-card'
  ]) show(id, false);
}

function resumeRunFromOverlay() {
  G.hangarReturnRun = false;
  G.codexReturnRun = false;
  hangar.close();
  codex.close();
  if (typeof CosmicJournal !== 'undefined' && CosmicJournal.isOpen) CosmicJournal.close();
  if (typeof FirstLight !== 'undefined') FirstLight.stop?.();
  G.state = 'run';
  show('hud', true);
  ship.root.scale.setScalar(typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40);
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
  for (const p of ['roam', 'descent', 'surface', 'liftoff', 'launch', 'galaxy', 'stargaze']) cl.toggle('phase-' + p, G.state === 'run' && G.phase === p);
  cl.toggle('modal-open', G.challengeOpen || G.starChartOpen || LB.open);
}

function resetTransient() {
  if (surface.scan) surface.cancelScan();
  window.__closeQuickCard?.();
  closeChallengeModal();
  if (G.starChartOpen) toggleStarChart(false);
  clearAutopilot();
  if (typeof clearTapFly === 'function') clearTapFly();
  else { G.tapFlyActive = false; G.tapFlyPos = null; show('tap-fly-reticle', false); }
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
  show('autopilot-hud', false);
  if (typeof launchSim !== 'undefined') launchSim.closePicker();
  show('station-modal', false);
  window.__closeQuickCard?.();
  show('v52-quick-card', false);
  if (typeof orbitalStation !== 'undefined') orbitalStation.exitFlyby?.(true);
  if (typeof V5Learning !== 'undefined') V5Learning.clearDescentQuiz();
  if (typeof PhotoStudio !== 'undefined' && PhotoStudio.active) PhotoStudio.close();
  if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) SeamlessCosmicZoom.close({ restoreShip: false, silent: true });
  if (typeof ObjectTracker !== 'undefined' && ObjectTracker.active) ObjectTracker.release({ reason: 'reset', silent: true });
  if (typeof PowersOfTen !== 'undefined' && PowersOfTen.active) PowersOfTen.close(false);
  if (typeof InterstellarJump !== 'undefined') InterstellarJump.cancel();
  if (typeof PhysicsSandbox !== 'undefined') PhysicsSandbox.hideAll();
  if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.hideBar();
  if (typeof CameraDirector !== 'undefined' && CameraDirector.busy) CameraDirector.release({ silent: true });
  if (typeof hideDescentFX === 'function') hideDescentFX();
  window.ComfortUI?.clearCaption?.(true);
  hideBanner();
}

// Hero showcase pose beside Earth's dramatic sunlit/night-city-lights terminator
function placeHomeShowcase() {
  const inHangar = G.state === 'hangar';
  const _shipScale = typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40;
  ship.root.scale.setScalar(inHangar ? 1.0 : _shipScale);

  const earthPos = world.getBodyWorldPos('earth');
  const earthR = world.bodies.get('earth')?.radius || 12.07;
  const dist = inHangar ? earthR + 24 : earthR * 2.02;
  const sunAng = Math.atan2(-earthPos.z, -earthPos.x);
  const a = sunAng + 1.48;
  const dockPos = new THREE.Vector3(
    earthPos.x + Math.cos(a) * dist,
    earthPos.y + (inHangar ? 1.2 : 1.6),
    earthPos.z + Math.sin(a) * dist
  );
  ship.root.position.copy(dockPos);
  const toEarthH = Math.atan2(earthPos.x - dockPos.x, earthPos.z - dockPos.z);
  ship.root.rotation.set(0, toEarthH + 0.65, 0);
  ship.setPilotVisible(!inHangar);

  const hFocus = inHangar ? (hangar?.activeFocus || 'all') : 'all';
  const showAstro = inHangar && hFocus !== 'ship' && hFocus !== 'rover';
  const showRover = inHangar && hFocus !== 'ship' && hFocus !== 'astronaut';
  astronaut.root.visible = showAstro;
  if (showAstro) {
    astronaut.root.position.copy(dockPos).add(new THREE.Vector3(2.9, 0.05, 1.4));
    // Face directly toward the Hangar camera (+4.8, +2.2, +6.8) with subtle turntable drag support!
    const baseFace = Math.atan2(4.8 - 1.68, 6.8 - 0.81);
    astronaut.root.rotation.set(0, baseFace + (G.hangarSpin || 0), 0);
    astronaut.setClearVisor?.(!!SAVE.clearVisor);
  }
  if (hangarRover) {
    hangarRover.root.visible = showRover;
    if (showRover) {
      hangarRover.root.position.copy(dockPos).add(new THREE.Vector3(-2.8, -0.05, 1.75));
      hangarRover.root.rotation.set(0, Math.atan2(4.8 + 2.8, 6.8 - 1.75) - 0.35 + (G.hangarSpin || 0), 0);
    }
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
  launchSim.exit(true);
  launchSim.closePicker();
  galaxyExplorer.exit(true);
  if (typeof StargazeMode !== 'undefined' && StargazeMode.active) StargazeMode.exit(true);
  audio.updateEngineHum({ active: false });
  if (typeof CockpitRide !== 'undefined') { CockpitRide.stop(false); CockpitRide.rig?.hide?.(); }
  show('station-modal', false);
  show('eva-tools', false);
  show('eva-lab-card', false);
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
  if (typeof CosmicJournal !== 'undefined' && CosmicJournal.isOpen) CosmicJournal.close();
  if (typeof FirstLight !== 'undefined') FirstLight.stop?.();

  placeHomeShowcase();
  updateHomeStats();
  syncBodyClasses();
}

function openStargaze(mode = 'free', { fromTitle = false } = {}) {
  if (typeof StargazeMode === 'undefined') return;
  audio.unlock();
  audio.startMusic();
  audio.updateEngineHum({ active: false });
  const wasTitle = fromTitle || G.state !== 'run';
  if (wasTitle) startVoyage(G.diff || 'medium');
  if (typeof launchSim !== 'undefined' && launchSim.active) launchSim.exit(true);
  if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer.active) galaxyExplorer.exit(true);
  if (typeof CockpitRide !== 'undefined' && CockpitRide.active) CockpitRide.stop(false);
  const returnTo = (!wasTitle && G.phase === 'surface') ? 'surface' : 'roam';
  resetTransient();
  G.phase = 'stargaze';
  G.phaseT = 0;
  show('hud', false);
  updateControlVisibility();
  StargazeMode.enter({
    returnTo,
    mode,
    onExit: () => {
      if (G.state === 'run' && G.phase === 'stargaze') {
        G.phase = returnTo === 'surface' && surface.active ? 'surface' : 'roam';
        G.phaseT = 0;
        show('hud', true);
        updateControlVisibility();
        updateHudReadouts();
      }
    }
  });
}

function openDiffPicker() {
  audio.unlock();
  audio.startMusic();
  hangar.close();
  codex.close();
  if (typeof CosmicJournal !== 'undefined' && CosmicJournal.isOpen) CosmicJournal.close();
  if (typeof FirstLight !== 'undefined') FirstLight.stop?.();
  show('title', false);
  show('diffpick', true);
  document.querySelectorAll('#diff button').forEach(b => {
    b.classList.toggle('dp-default', b.dataset.diff === G.diff);
  });
  G.state = 'diffpick';
  if (typeof V5Learning !== 'undefined') V5Learning.renderTrackChips($('diff-tracks'));
  syncBodyClasses();
  document.querySelector('#diff .dp-default')?.focus({ preventScroll: true });
}

function openHangar(tab = null) {
  audio.unlock();
  audio.startMusic();
  G.hangarReturnRun = G.state === 'run';
  G.codexReturnRun = false;
  G.hangarZoom = 1;
  G.hangarSpin = 0;
  if (G.hangarReturnRun) pauseRunForOverlay();
  show('title', false);
  G.state = 'hangar';
  hangarRover?.applyUpgrades?.();
  ship.applyUpgradeVisuals?.();
  astronaut.applyUpgradeVisuals?.();
  placeHomeShowcase();
  hangar.open(typeof tab === 'string' ? tab : null);
  syncBodyClasses();
}

function openCodex(tab = null) {
  audio.unlock();
  audio.startMusic();
  const wantClassic = tab === 'photos' || tab === 'sigs' || tab === 'classic';
  if (!wantClassic && typeof CosmicJournal !== 'undefined' && typeof CosmicJournal.open === 'function') {
    CosmicJournal.open();
    return;
  }
  G.codexReturnRun = G.state === 'run';
  G.hangarReturnRun = false;
  if (G.codexReturnRun) pauseRunForOverlay();
  show('title', false);
  G.state = 'codex';
  codex.open(G.lastNewWords, wantClassic ? tab : 'classic');
  G.lastNewWords = [];
  updateHomeStats();
  syncBodyClasses();
}

// Space camera framing. The frigate sits crisp and close in the lower third while
// the target world / probe fills the frame beside it (never hidden behind the hull or clipped off-edge).
const CAM_FRAME_AZ = -0.32;
const CAM_DIST = { world: 5.4, sig: 4.8, giant: 6.4, sun: 7.4, warp: 5.6 };
function camDistFor(ref) {
  if (!ref) return CAM_DIST.world;
  if (ref.kind === 'sig') return CAM_DIST.sig;
  const r = world.bodies.get(ref.id)?.radius || 12;
  return clamp(4.8 + Math.sqrt(r) * 0.24, 5.0, 7.8);
}

// Close targets need a wider side angle or the hull hides them (~18 deg clear without clipping the globe).
function camFrameAz(targetDist) {
  return CAM_FRAME_AZ - 0.52 * clamp(1 - targetDist / 42, 0, 1);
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
