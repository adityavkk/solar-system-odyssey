// ============================================================================
// 05-game.js — Renderer, quality, core state and screen / phase transitions.
// Per-frame flight + surface simulation lives in 05d-flight.js.
// ============================================================================

const _els = {};
// Cached lookup; re-queries if the node was replaced by an innerHTML rewrite.
const $ = id => {
  let e = _els[id];
  if (!e || !e.isConnected) e = _els[id] = document.getElementById(id);
  return e;
};
const show = (id, on) => $(id)?.classList.toggle('hidden', !on);
// Only touch the DOM when the value actually changed (v1 rewrote text every frame).
const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

// --- Renderer, quality tiers and viewport ----------------------------------
// MSAA lives on the composer's scene target (renderer-level AA is wasted when
// everything is drawn into an offscreen target first).
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);

const composer = new CinematicComposer(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);
scene.fog = new THREE.Fog(0x040714, 900, 2100);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.25, 2600);

const hemiLight = new THREE.HemisphereLight(0xbcdbff, 0x1b2038, 1.25);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4dc, 2.3);
sunLight.position.set(18, 28, 16);
scene.add(sunLight);

function effectiveDpr(tier) {
  return Math.min(window.devicePixelRatio || 1, tier.dpr);
}

function applyViewport(w = window.innerWidth, h = window.innerHeight) {
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(effectiveDpr(quality.tier));
  renderer.setSize(w, h);
  composer.resize();
}

const forcedQuality = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
const quality = new QualityManager({
  forced: forcedQuality,
  onChange: tier => {
    renderer.setPixelRatio(effectiveDpr(tier));
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setQuality(tier);
    document.body.dataset.quality = tier.id;
  }
});
composer.setQuality(quality.tier);
applyViewport();
document.body.dataset.quality = quality.tier.id;
watchViewport(applyViewport);

const world = new SolarWorld(scene);
const surface = new PlanetSurfaceWorld();
const fx = new ParticleSystem(scene, 560);
const audio = new SpaceAudio();
const speech = new NarrationPlayer(audio);
audio.setMuted(!!SAVE.muted);
speech.muted = !!SAVE.muted;

const assists = new GravityAssists(world, scene);
const scope = new TelescopeCapture(world);
const cometSurf = new CometTailSurf(world, scene);
const missions = new MissionManager();
const pip = new TargetPip($('target-pip'));

const ship = new SpaceshipModel(SAVE.look);
scene.add(ship.root);

const astronaut = new AstronautModel(SAVE.look);
astronaut.root.visible = false;
scene.add(astronaut.root);

const waypointRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.4, 0.12, 10, 32),
  new THREE.MeshBasicMaterial({ color: 0x55e2ff, transparent: true, opacity: 0.72 })
);
waypointRing.rotation.x = Math.PI / 2;
waypointRing.visible = false;
scene.add(waypointRing);

// Glowing autopilot trajectory guide dots (shared material: one GPU program).
const navDotMat = new THREE.SpriteMaterial({
  map: TEX_DOT, color: 0x58dcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
});
const navDots = [];
for (let i = 0; i < 14; i++) {
  const sp = new THREE.Sprite(navDotMat);
  sp.scale.setScalar(1.1);
  sp.visible = false;
  scene.add(sp);
  navDots.push(sp);
}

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

  lastNewWords: [],
  phaseT: 0,
  cheerT: 0,
  bannerTimer: 0,
  photoCardT: 0,
  probeHudT: 0,
  hangarReturnRun: false,
  scopeShown: null,     // world whose PHOTO button is currently offered
  seenInRange: new Set(), // worlds already announced as "in telescope range" this run
  assistHinted: new Set(),

  // Spaceflight kinematics
  pos: new THREE.Vector3(64, 0, -48),
  heading: 0,
  speed: 0,
  bank: 0,
  pitch: 0,
  alt: 0,
  highAlt: false,
  speedMode: SAVE.speed === 'cruise' ? 'cruise' : 'fast',
  targetPos: null,
  targetBase: null,
  landCandidate: null,  // base in manual-landing range (prompt instead of auto-dock)
  boostT: 0,
  boostCD: 0,
  trailT: 0,
  descentFrom: new THREE.Vector3(),
  descentTo: new THREE.Vector3(),
  nextBase: null,
  scanT: 0,             // throttle for nearest-body / next-base searches

  // Surface input flags (touch buttons)
  surfJetHeld: false,
  surfJumpQueued: false,

  // Space camera smoothing + player look offsets
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3(),
  camReady: false,
  camYawOff: 0,
  camPitchOff: 0,
  camZoom: 1,
  shake: 0,
  fovTarget: 52
};

// Hangar UI (Customization + Functional Gear Upgrades!)
function rebuildPlayerModels() {
  ship.build(SAVE.look);
  astronaut.build(SAVE.look);
  if (surface.active) {
    surface.ship?.build(SAVE.look);
    surface.astronaut?.build(SAVE.look);
    surface.rover?.build(SAVE.look);
  }
}

const hangar = new HangarUI({
  el: $('hangar'),
  onChange: (cat, item) => {
    rebuildPlayerModels();
    persistSave();
    G.cheerT = 1.0;
    audio.laserLetter(Math.floor(Math.random() * 6));
    fx.burst(astronaut.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)), {
      count: 24, speed: 4.5, size: 0.35, life: 0.75,
      colors: resolveLook(SAVE.look).thruster.colors
    });
    speech.say(item.name, { pitch: 1.15 });
  },
  onUpgrade: ({ def, level }) => {
    rebuildPlayerModels();
    updateHudReadouts();
    updateHomeStats();
    G.cheerT = 1.2;
    audio.upgradeBuy();
    fx.burst(ship.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), {
      count: 34, speed: 6.5, size: 0.45, life: 0.9, shape: 'star',
      colors: [0xffd24a, 0x58e8ff, 0x4ce3a0, 0xffffff]
    });
    showBanner(`<b>Upgraded ${def.name} · Tier ${level}!</b> ${def.tierLabels[level - 1]}`, 3.2);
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
  onDone: () => {
    hangar.close();
    persistSave();
    if (G.hangarReturnRun) {
      G.hangarReturnRun = false;
      G.state = 'run';
      show('hud', true);
      if (G.phase === 'roam') {
        ship.root.position.copy(G.pos);
        ship.root.rotation.set(0, G.heading, 0);
        ship.setPilotVisible(true);
        astronaut.root.visible = false;
      }
      G.camReady = false;
      updateHudReadouts();
      updateControlVisibility();
      syncBodyClasses();
    } else {
      goHome();
    }
  }
});

// Space Log: real-photo gallery
const codex = new CodexUI({
  el: $('codex'),
  onSay: (entry) => {
    audio.unlock();
    audio.pop();
    speech.say([entry.narrationName || entry.worldName || entry.word, entry.fact], { pitch: 1.12 });
  },
  onClose: () => goHome()
});

// ============================================================================
// Screen & State Transitions
// ============================================================================
function syncBodyClasses() {
  const cl = document.body.classList;
  cl.toggle('state-run', G.state === 'run');
  for (const p of ['roam', 'descent', 'surface', 'liftoff']) cl.toggle('phase-' + p, G.state === 'run' && G.phase === p);
  cl.toggle('modal-open', G.challengeOpen || G.starChartOpen || LB.open);
}

// Close every transient overlay / input latch. Called on every phase change so
// no UI from the previous phase can leak into the next (v1 bugs B1, B2, B7).
function resetTransient() {
  if (surface.scan) surface.cancelScan();
  closeChallengeModal();
  if (G.starChartOpen) toggleStarChart(false);
  clearAutopilot();
  G.landCandidate = null;
  G.discoveryTimer = 0;
  G.surfJetHeld = false;
  G.surfJumpQueued = false;
  keysDown.clear();
  pointer?.reset();
  if (scope.state !== 'idle') scope.cancel();
  showViewfinder(false);
  hidePhotoCard();
  closeLightbox();
  assists.hideAll();
  pip.hide();
  G.scopeShown = null;
  show('c-scope', false);
  show('discovery-card', false);
  show('probe-hud', false);
  G.probeHudT = 0;
  show('surf-prompt', false);
  show('land-prompt', false);
  show('telemetry', false);
  hideBanner();
}

function placeHomeShowcase() {
  const earthPos = world.getBodyWorldPos('earth');
  // Position showcase on Earth's dramatic sunlit-to-terminator side so the
  // crisp Blue Marble continents, ocean glint & city lights frame the ship!
  const toSun = earthPos.clone().multiplyScalar(-1).normalize();
  const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
  const dockPos = earthPos.clone().addScaledVector(toSun, 6.2).addScaledVector(side, 8.8);
  dockPos.y += 0.4;
  ship.root.position.copy(dockPos);
  ship.root.rotation.set(0, Math.atan2(toSun.x - side.x * 0.4, toSun.z - side.z * 0.4), 0);
  ship.setPilotVisible(false);

  astronaut.root.visible = true;
  astronaut.root.position.copy(dockPos).addScaledVector(toSun, 1.4).addScaledVector(side, -2.55);
  astronaut.root.position.y -= 0.05;
  astronaut.root.rotation.set(0, Math.atan2(toSun.x, toSun.z) + 0.4, 0);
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
  speech.stop();
  resetTransient();
  surface.exit();
  clearMissionBases();
  G.state = 'title';
  G.phase = 'roam';
  G.curBase = null;
  composer.flash = 0;

  show('title', true);
  show('diffpick', false);
  show('hud', false);
  show('controls', false);
  show('radar-wrap', false);
  show('quick-nav', false);
  show('starchart', false);
  show('surface-hud', false);
  show('surface-controls', false);
  show('compass', false);
  show('mission-tracker', false);
  show('probe-hud', false);
  G.hangarReturnRun = false;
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

function openHangar(fromRun = false, defaultTab = null) {
  audio.unlock();
  audio.startMusic();
  G.hangarReturnRun = !!fromRun && G.state === 'run';
  if (G.hangarReturnRun) {
    if (G.challengeOpen) closeChallengeModal();
    if (G.starChartOpen) toggleStarChart(false);
    pointer?.reset();
    keysDown.clear();
    show('hud', false);
    show('controls', false);
    show('radar-wrap', false);
    show('quick-nav', false);
    show('surface-hud', false);
    show('surface-controls', false);
    show('compass', false);
    show('mission-tracker', false);
    show('probe-hud', false);
    show('land-prompt', false);
    show('telemetry', false);
  }
  show('title', false);
  G.state = 'hangar';
  placeHomeShowcase();
  hangar.open(defaultTab);
  syncBodyClasses();
}

function openCodex() {
  audio.unlock();
  audio.startMusic();
  show('title', false);
  G.state = 'codex';
  codex.open(G.lastNewWords);
  G.lastNewWords = [];
  updateHomeStats();
  syncBodyClasses();
}

// ============================================================================
// Launch Open Solar System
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

  WORLD_MISSIONS.forEach(mission => {
    const base = new SpaceBaseEncounter(mission);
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

  const earthPos = world.getBodyWorldPos('earth');
  G.pos.copy(earthPos).add(new THREE.Vector3(24, 1.0, 26));
  G.alt = 0.6;
  G.highAlt = false;
  G.speed = 0;
  G.boostT = 0;
  G.boostCD = 0;
  G.curBase = null;
  G.camYawOff = G.camPitchOff = 0;
  G.camZoom = 1;

  const marsBase = G.bases.find(b => b.bodyId === 'mars') || G.bases[0];
  G.heading = Math.atan2(marsBase.root.position.x - G.pos.x, marsBase.root.position.z - G.pos.z);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;

  const scenicBases = ['mercury', 'venus', 'earth', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'haumea', 'makemake', 'eris']
    .map(id => G.bases.find(b => b.bodyId === id)).filter(Boolean);
  world.populateMissionSpace(scenicBases);
  G.seenInRange.clear();
  G.assistHinted.clear();
  cometSurf.hinted = false;

  G.state = 'run';
  G.phase = 'roam';
  G.phaseT = 0;
  G.camReady = false;
  G.nextBase = findNextUnexploredBase();

  updateHudReadouts();
  renderNavigators();
  updateControlVisibility();

  audio.liftoff();
  fx.burst(G.pos.clone(), { count: 28, speed: 6.5, size: 0.45, life: 0.85, colors: resolveLook(SAVE.look).thruster.colors });
  const how = pointer?.touchUI
    ? 'Left thumb steers · drag right side to look · tap a world to autopilot'
    : 'WASD to fly · drag to look · click a world or press Tab to autopilot';
  showBanner(`${how}. Fly to any glowing base to <b>land and explore</b>.`, 5.0);
}

// ============================================================================
// Autopilot, landing & surface transitions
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
  for (const d of navDots) d.visible = false;
  show('autopilot-hud', false);
}

function setAutopilotTo(pos, base = null) {
  G.targetPos = pos.clone();
  G.targetBase = base;
  waypointRing.position.set(pos.x, pos.y + 0.2, pos.z);
  waypointRing.visible = true;
  audio.tone(587.33, { type: 'sine', dur: 0.16, vol: 0.1, slide: 880, echo: true });
}

function flyAutopilotToWorld(bodyId) {
  if (G.state !== 'run') return;
  if (G.phase === 'surface') leaveSurfaceToSpace(true);
  if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }
  if (G.starChartOpen) toggleStarChart(false);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  const base = findBaseByBody(bodyId);
  if (!base) return;
  const livePos = world.getBasePositionForBody(base.bodyId, 0);
  base.root.position.copy(livePos);
  G.curBase = null;
  setAutopilotTo(livePos, base);
  updateControlVisibility();
  const meta = getBodyMeta(bodyId);
  audio.boost();
  showBanner(`Autopilot engaged · Course set for <b>${meta.name}</b> (${meta.au})`, 3.2);
  speech.say(`Autopilot engaged. Setting course for ${meta.name}.`, { pitch: 1.1 });
}

function warpToWorld(bodyId, autoLand = true) {
  if (G.state !== 'run') return;
  const base = findBaseByBody(bodyId);
  if (!base) return;
  if (G.phase === 'surface') surface.exit();
  resetTransient();

  const targetBasePos = world.getBasePositionForBody(base.bodyId, 0);
  base.root.position.copy(targetBasePos);
  const bodyCenter = world.getBodyWorldPos(base.bodyId);
  const outDir = targetBasePos.clone().sub(bodyCenter).setY(0).normalize();
  base.root.rotation.y = Math.atan2(outDir.x, outDir.z);
  G.pos.copy(targetBasePos).addScaledVector(outDir, 10.5);
  G.pos.y = targetBasePos.y + 1.0;
  G.heading = Math.atan2(-outDir.x, -outDir.z);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  G.camReady = false;

  audio.warp();
  if (autoLand) {
    enterPlanetSurface(base);
  } else {
    G.phase = 'roam';
    updateControlVisibility();
  }
}

// Cinematic ~1.4 s dive: ship arcs toward the planet, camera chases, white-out.
const DESCENT_TIME = 1.4;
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
  showBanner(`Entering <b>${meta.name}</b> atmosphere…`, DESCENT_TIME + 0.4);
}

function enterPlanetSurface(base) {
  if (!base) return;
  resetTransient(); // also clears autopilot (v1 B2: pill stuck on surface)
  G.curBase = base;
  G.phase = 'surface';
  G.phaseT = 0;
  // Crisp, brief flash so touchdown opens straight onto the clear hero vista!
  composer.flash = 0.28;

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  surface.enter(base.bodyId, base.mission, SAVE.look);
  recordFriendMet(base.mission.word);
  persistSave();

  renderSurfaceHud();
  updateControlVisibility();
  updateHudReadouts();
  audio.land();

  const meta = getBodyMeta(base.bodyId);
  const isCloud = surface.spec?.mode === 'clouddeck';
  const how = pointer?.touchUI
    ? (isCloud ? 'Tap PROBE to drop a science probe · drag to look' : 'Tap ROVER to drive · drag to look · tap ground to go')
    : (isCloud ? 'WASD walk · P drop probe · Space jump · Shift jet' : 'WASD walk · V hover-rover · Space jump · Shift jet');
  showBanner(`Touchdown on <b>${meta.name}</b> · ${how}`, 4.5);
  speech.say(`Touchdown on ${meta.name}. Explore ${meta.landmark} and scan the surface features!`, { pitch: 1.12 });
}

function leaveSurfaceToSpace(instant = false) {
  resetTransient();
  surface.exit();

  const fade = $('entry-flash');
  fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');

  if (G.curBase) {
    const outDir = new THREE.Vector3(Math.sin(G.curBase.root.rotation.y), 0, Math.cos(G.curBase.root.rotation.y));
    G.pos.copy(G.curBase.root.position).addScaledVector(outDir, 12);
    G.pos.y = 1.2;
    G.heading = Math.atan2(outDir.x, outDir.z);
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
  }
  ship.setPilotVisible(true);
  astronaut.root.visible = false;
  G.camReady = false;
  G.camYawOff = G.camPitchOff = 0;
  G.phase = instant ? 'roam' : 'liftoff';
  G.phaseT = 0;
  G.nextBase = findNextUnexploredBase();
  updateControlVisibility();
  renderNavigators();
  audio.liftoff();
}
