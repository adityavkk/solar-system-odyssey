// ============================================================================
// 05-game.js — Solar System Spaceflight + Seamless 3D Open-World Planetary
// Surface Exploration, Landmark Scanning & Multi-Format Challenges!
// ============================================================================

const $ = id => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);

// --- Three.js Renderer, Space Scene & Surface Open-World Engine ---
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);

const composer = new CinematicComposer(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);
scene.fog = new THREE.Fog(0x040714, 520, 1100);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.25, 1600);

const hemiLight = new THREE.HemisphereLight(0xbcdbff, 0x1b2038, 1.25);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4dc, 2.3);
sunLight.position.set(18, 28, 16);
scene.add(sunLight);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.resize(window.innerWidth, window.innerHeight);
});

const world = new SolarWorld(scene);
const surface = new PlanetSurfaceWorld();
const fx = new ParticleSystem(scene, 560);
const audio = new SpaceAudio();
const speech = new SpaceSpeech();
audio.setMuted(!!SAVE.muted);
speech.muted = !!SAVE.muted;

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

// Glowing 3D Autopilot Trajectory Guide Dots (visible during interplanetary autopilot!)
const navDots = [];
for (let i = 0; i < 14; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX_DOT, color: 0x58dcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
  }));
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
  activeGate: null,
  bannerTimer: 0,
  bubble: null,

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
  boostT: 0,
  boostCD: 0,
  trailT: 0,
  descentFrom: new THREE.Vector3(),
  descentTo: new THREE.Vector3(),

  // Surface input flags
  surfJetHeld: false,
  surfJumpQueued: false,
  dragOrbit: false,
  dragMoved: false,
  dragX: 0,
  dragY: 0,

  // Space Camera smoothing
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3(),
  camReady: false,
  fovTarget: 52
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
      count: 24, speed: 4.5, size: 0.35, life: 0.75,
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
  onDone: () => {
    hangar.close();
    persistSave();
    goHome();
  }
});

// Cosmic Space Log UI
const codex = new CodexUI({
  el: $('codex'),
  onSay: (entry) => {
    audio.unlock();
    audio.pop();
    speech.say([entry.worldName || entry.word, entry.fact], { pitch: 1.12 });
    codex.showFact(entry);
  },
  onClose: () => goHome()
});

// ============================================================================
// UI Helpers, Star Chart & Surface Discovery HUD
// ============================================================================
function countStampedWorlds() {
  return WORLD_MISSIONS.filter(m => {
    const s = SAVE.worldStamps?.[m.bodyId];
    return s && (s.mini || s.quiz);
  }).length;
}

function updateHomeStats() {
  $('stat-stars').textContent = SAVE.stars || 0;
  $('stat-crystals').textContent = SAVE.crystals || 0;
  $('stat-friends').textContent = `${countStampedWorlds()} / ${WORLD_MISSIONS.length}`;

  $('tag').textContent = SAVE.name
    ? `Captain ${SAVE.name} — Chart all 8 planets, 5 dwarf planets, and walk their 3D surfaces.`
    : 'Fly across the Solar System and land inside all 18 worlds to walk their 3D landmarks.';

  const row = $('powers-row');
  row.innerHTML = '';
  for (const p of COSMIC_POWERS) {
    const el = document.createElement('span');
    el.className = 'pw';
    el.textContent = p.icon;
    el.title = `ACTIVE: ${p.name} — ${p.how}`;
    row.appendChild(el);
  }
  $('btn-mute').textContent = SAVE.muted ? '🔇' : '🔊';
  $('btn-mute-home').textContent = SAVE.muted ? 'Sound: Off' : 'Sound: On';
}

function updateHudReadouts() {
  const cfg = DIFF_CONFIG[G.diff];
  $('hud-diff-btn').textContent = cfg.label;
  $('crystal-count').textContent = SAVE.crystals || 0;
  $('world-count').textContent = `${countStampedWorlds()} / ${WORLD_MISSIONS.length} Worlds`;
}

function showBanner(html, duration = 0) {
  const b = $('banner');
  b.innerHTML = html;
  b.classList.remove('hidden', 'new');
  b.offsetWidth;
  b.classList.add('new');
  G.bannerTimer = duration;
}

function hideBanner() {
  $('banner').classList.add('hidden');
  G.bannerTimer = 0;
}

function updateControlVisibility() {
  const inSpace = G.state === 'run' && G.phase === 'roam';
  const onSurface = G.state === 'run' && G.phase === 'surface';

  show('controls', inSpace);
  show('radar-wrap', inSpace);
  show('quick-nav', inSpace);
  show('surface-hud', onSurface);
  show('surface-controls', onSurface);

  if (inSpace) {
    $('c-speed').textContent = G.speedMode === 'fast' ? 'MAX' : 'CRZ';
    $('c-alt').classList.toggle('on', G.highAlt);
    $('c-boost').classList.toggle('cool', G.boostCD > 0);
  }
}

function renderNavigators() {
  const strip = $('quick-nav-list');
  strip.innerHTML = '';
  for (const m of WORLD_MISSIONS) {
    const meta = getBodyMeta(m.bodyId);
    const st = SAVE.worldStamps?.[m.bodyId] || {};
    const done = st.mini && st.quiz;
    const btn = document.createElement('button');
    btn.className = 'qn-pill' + (done ? ' done' : (st.mini || st.quiz ? ' partial' : '')) + (meta.category === 'dwarf' ? ' dwarf' : '');
    btn.innerHTML = `<span>${meta.name}</span>${meta.category === 'dwarf' ? '<span class="qn-tag">DWARF</span>' : ''}${done ? '<span class="qn-chk">✓</span>' : ''}`;
    btn.title = `Fly Autopilot to ${meta.name} — ${meta.landmark}`;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      flyAutopilotToWorld(m.bodyId);
    });
    strip.appendChild(btn);
  }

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
      const st = SAVE.worldStamps?.[id] || {};
      const scannedCnt = Object.keys(SAVE.scannedLandmarks?.[id] || {}).length;
      const card = document.createElement('div');
      card.className = 'sc-card' + (st.mini && st.quiz ? ' done' : '');
      card.innerHTML = `
        <div class="sc-top">
          <div class="sc-dot" style="background:#${(meta.color || 0x55d8ff).toString(16).padStart(6, '0')}"></div>
          <div class="sc-info">
            <b>${meta.name}</b>
            <small>${meta.au} · ${meta.landmark}</small>
          </div>
          <span class="sc-stamps">${scannedCnt}/3 · ${st.quiz ? '✓' : '○'}</span>
        </div>
        <div class="sc-actions">
          <button class="sc-btn fly">Autopilot</button>
          <button class="sc-btn warp">Land &amp; Explore</button>
        </div>
      `;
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
  if (G.starChartOpen) renderNavigators();
  show('starchart', G.starChartOpen);
}

// Surface Open-World HUD (Landmark Checklist + Gravity Readout!)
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
    btn.title = `Click to walk to ${f.def.name}`;
    btn.addEventListener('click', () => {
      surface.walkToFeature(f.def.id);
      showBanner(`Walking toward <b>${f.def.name}</b> — or use WASD / Arrows + Space to jump!`, 2.6);
    });
    listEl.appendChild(btn);
  }
}

function updateSurfaceContextPrompt() {
  const promptEl = $('surf-prompt');
  if (G.phase !== 'surface' || G.challengeOpen) {
    promptEl.classList.add('hidden');
    return;
  }
  if (surface.nearFeature) {
    const f = surface.nearFeature;
    promptEl.innerHTML = `<button class="ctx-btn" id="btn-ctx-act"><b>[E]</b> ${f.scanned ? 'Re-Scan' : 'Scan'} ${f.def.name}</button>`;
    promptEl.classList.remove('hidden');
    $('btn-ctx-act').onclick = () => triggerSurfaceInteract();
  } else if (surface.nearBase) {
    promptEl.innerHTML = `<button class="ctx-btn accent" id="btn-ctx-act"><b>[E]</b> Open ${getBodyMeta(surface.bodyId).name} Challenges (Trivia · Reading · Math)</button>`;
    promptEl.classList.remove('hidden');
    $('btn-ctx-act').onclick = () => openChallengeModal('quiz');
  } else if (surface.nearShip) {
    promptEl.innerHTML = `<button class="ctx-btn" id="btn-ctx-act"><b>[E]</b> Board Starship &amp; Launch to Solar System</button>`;
    promptEl.classList.remove('hidden');
    $('btn-ctx-act').onclick = () => leaveSurfaceToSpace();
  } else {
    promptEl.classList.add('hidden');
  }
}

// ============================================================================
// Screen & State Transitions
// ============================================================================
function placeHomeShowcase() {
  const earthPos = world.getBodyWorldPos('earth');
  const dockPos = earthPos.clone().add(new THREE.Vector3(7.5, 0.5, 8.5));
  ship.root.position.copy(dockPos);
  ship.root.rotation.set(0, -0.6, 0);
  ship.setPilotVisible(false);

  astronaut.root.visible = true;
  astronaut.root.position.copy(dockPos).add(new THREE.Vector3(2.8, -0.05, 1.4));
  astronaut.root.rotation.set(0, -0.3, 0);
}

function clearMissionBases() {
  for (const b of G.bases) scene.remove(b.root);
  G.bases = [];
  world.clearRunObjects();
}

function goHome() {
  speech.stop();
  surface.exit();
  clearMissionBases();
  G.state = 'title';
  G.phase = 'roam';
  G.curBase = null;
  G.activeGate = null;
  G.starChartOpen = false;
  G.challengeOpen = false;
  clearAutopilot();

  show('title', true);
  show('diffpick', false);
  show('hud', false);
  show('controls', false);
  show('radar-wrap', false);
  show('quick-nav', false);
  show('starchart', false);
  show('surface-hud', false);
  show('surface-controls', false);
  show('surf-prompt', false);
  show('discovery-card', false);
  show('challenge-modal', false);
  show('telemetry', false);
  hideBanner();
  hangar.close();
  codex.close();

  placeHomeShowcase();
  updateHomeStats();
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
}

function openHangar() {
  audio.unlock();
  audio.startMusic();
  show('title', false);
  G.state = 'hangar';
  placeHomeShowcase();
  hangar.open();
}

function openCodex() {
  audio.unlock();
  audio.startMusic();
  show('title', false);
  G.state = 'codex';
  codex.open(G.lastNewWords);
  G.lastNewWords = [];
  updateHomeStats();
}

// ============================================================================
// Launch Open Solar System + Seamless Surface Entry!
// ============================================================================
function startVoyage(diff) {
  G.diff = DIFF_CONFIG[diff] ? diff : 'medium';
  SAVE.diff = G.diff;
  persistSave();

  audio.unlock();
  audio.startMusic();
  speech.stop();
  surface.exit();
  clearMissionBases();

  show('title', false);
  show('diffpick', false);
  show('challenge-modal', false);
  show('starchart', false);
  show('discovery-card', false);
  show('hud', true);
  hideBanner();

  WORLD_MISSIONS.forEach(mission => {
    const base = new SpaceBaseEncounter(mission);
    const pos = world.getBasePositionForBody(mission.bodyId, 0);
    base.root.position.copy(pos);
    base.bodyId = mission.bodyId;
    base.mission = mission;
    const bodyCenter = world.getBodyWorldPos(mission.bodyId);
    const outDir = pos.clone().sub(bodyCenter).setY(0).normalize();
    base.root.rotation.y = Math.atan2(outDir.x, outDir.z);
    const st = SAVE.worldStamps?.[mission.bodyId];
    if (st && st.mini && st.quiz) base.reveal();
    scene.add(base.root);
    G.bases.push(base);
  });

  const earthPos = world.getBodyWorldPos('earth');
  // Spawn cleanly in open space outside Earth's docking radius so player can fly or autopilot freely!
  G.pos.copy(earthPos).add(new THREE.Vector3(24, 1.0, 26));
  G.alt = 0.6;
  G.highAlt = false;
  G.speed = 0;
  G.boostT = 0;
  G.boostCD = 0;
  G.targetPos = null;
  G.targetBase = null;
  G.curBase = null;
  G.activeGate = null;

  const marsBase = G.bases.find(b => b.bodyId === 'mars') || G.bases[0];
  G.heading = Math.atan2(marsBase.root.position.x - G.pos.x, marsBase.root.position.z - G.pos.z);
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.setPilotVisible(true);
  astronaut.root.visible = false;

  const scenicBases = ['mercury', 'venus', 'earth', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'haumea', 'makemake', 'eris']
    .map(id => G.bases.find(b => b.bodyId === id)).filter(Boolean);
  world.populateMissionSpace(scenicBases, G.diff);

  G.state = 'run';
  G.phase = 'roam';
  G.phaseT = 0;
  G.camReady = false;

  updateHudReadouts();
  renderNavigators();
  updateControlVisibility();

  audio.liftoff();
  fx.burst(G.pos.clone(), { count: 28, speed: 6.5, size: 0.45, life: 0.85, colors: resolveLook(SAVE.look).thruster.colors });
  showBanner('Fly freely through space or select any world below to <b>Land &amp; Walk its 3D Surface</b>.', 4.6);
}

// ============================================================================
// Seamless Zoom-In Descent -> Full 3D Open-World Planetary Surface!
// ============================================================================
function findBaseByBody(bodyId) {
  return G.bases.find(b => b.bodyId === bodyId) || G.bases[0];
}

function findNextUnexploredBase() {
  const unstamped = G.bases.filter(b => {
    const s = SAVE.worldStamps?.[b.bodyId];
    return !(s && s.mini && s.quiz);
  });
  const list = unstamped.length ? unstamped : G.bases;
  let best = list[0], bestD = Infinity;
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
  G.phase = 'roam';
  G.phaseT = 0;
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
  showBanner(`Autopilot engaged · Traversing to <b>${meta.name}</b> (${meta.au})`, 3.2);
  speech.say(`Autopilot engaged. Setting course for ${meta.name}.`, { pitch: 1.1 });
}

function warpToWorld(bodyId, autoLand = true) {
  if (G.state !== 'run') return;
  closeChallengeModal();
  const base = findBaseByBody(bodyId);
  if (!base) return;

  // Position spaceship outside the world in space first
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

  audio.warp();
  if (autoLand) {
    enterPlanetSurface(base);
  } else {
    surface.exit();
    G.phase = 'roam';
    updateControlVisibility();
  }
}

function beginAtmosphericDescent(base) {
  G.curBase = base;
  G.phase = 'descent';
  G.phaseT = 0;
  G.targetPos = null;
  G.targetBase = null;
  waypointRing.visible = false;
  G.activeGate = null;
  hideBanner();
  updateControlVisibility();
  G.descentFrom.copy(G.pos);
  G.descentTo.copy(world.getBodyWorldPos(base.bodyId));
  audio.warp();
}

function enterPlanetSurface(base) {
  if (!base) return;
  G.curBase = base;
  G.phase = 'surface';
  G.phaseT = 0;
  G.targetPos = null;
  G.targetBase = null;
  waypointRing.visible = false;
  G.activeGate = null;
  G.challengeOpen = false;
  show('challenge-modal', false);
  show('telemetry', false);
  show('discovery-card', false);
  hideBanner();

  // Trigger brief clean atmospheric fade transition
  const fade = $('entry-flash');
  fade.classList.remove('go'); fade.offsetWidth; fade.classList.add('go');

  surface.enter(base.bodyId, base.mission, SAVE.look);
  recordFriendMet(base.mission.word);
  persistSave();

  renderSurfaceHud();
  updateControlVisibility();
  updateHudReadouts();
  audio.land();

  const meta = getBodyMeta(base.bodyId);
  showBanner(`Touchdown on <b>${meta.name}</b> — Walk with WASD/Arrows, Jump with Space, Jetpack with Shift, Drag to look around.`, 5.0);
  speech.say(`Touchdown on ${meta.name}. Explore ${meta.landmark} and scan the surface features!`, { pitch: 1.12 });
}

function leaveSurfaceToSpace(instant = false) {
  closeChallengeModal();
  show('discovery-card', false);
  show('surf-prompt', false);
  surface.exit();

  const fade = $('entry-flash');
  fade.classList.remove('go'); fade.offsetWidth; fade.classList.add('go');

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
  G.phase = instant ? 'roam' : 'liftoff';
  G.phaseT = 0;
  updateControlVisibility();
  renderNavigators();
  audio.liftoff();
}

function triggerSurfaceInteract() {
  if (G.phase !== 'surface' || G.challengeOpen) return;
  if (surface.nearFeature) {
    surface.scanActiveFeature(def => {
      SAVE.scannedLandmarks = SAVE.scannedLandmarks || {};
      SAVE.scannedLandmarks[surface.bodyId] = SAVE.scannedLandmarks[surface.bodyId] || {};
      const wasNew = !SAVE.scannedLandmarks[surface.bodyId][def.id];
      SAVE.scannedLandmarks[surface.bodyId][def.id] = true;

      // Mark world exploration stamp once at least 1 landmark is scanned!
      SAVE.worldStamps = SAVE.worldStamps || {};
      SAVE.worldStamps[surface.bodyId] = SAVE.worldStamps[surface.bodyId] || {};
      SAVE.worldStamps[surface.bodyId].mini = true;

      if (wasNew) {
        SAVE.crystals = (SAVE.crystals || 0) + 12;
        SAVE.stars = (SAVE.stars || 0) + 1;
        const unlock = pickGiftChoices(1);
        if (unlock.length && Object.keys(SAVE.scannedLandmarks[surface.bodyId]).length >= 3) {
          grantItem(unlock[0].cat, unlock[0].it.id);
        }
      }
      persistSave();
      updateHudReadouts();
      renderSurfaceHud();
      renderNavigators();

      // Show sleek Field Discovery Card!
      const dc = $('discovery-card');
      dc.innerHTML = `
        <div class="dc-head">
          <span>FIELD SCAN COMPLETE · ${def.name.toUpperCase()}</span>
          <button class="dc-close" id="btn-dc-close">✕</button>
        </div>
        <div class="dc-body">${def.fact}</div>
        ${wasNew ? '<div class="dc-reward">+12 Star Crystals · Landmark Logged</div>' : ''}
      `;
      show('discovery-card', true);
      $('btn-dc-close').onclick = () => show('discovery-card', false);
      G.discoveryTimer = 9.0;
      speech.say([def.name, def.fact], { pitch: 1.12 });
    });
  } else if (surface.nearBase) {
    openChallengeModal('quiz');
  } else if (surface.nearShip) {
    leaveSurfaceToSpace();
  }
}

// ============================================================================
// Multi-Format Educational Challenge Panel (Trivia • Reading • Math • Facts)
// ============================================================================
function openChallengeModal(tab = 'quiz') {
  if (!G.curBase) return;
  G.challengeOpen = true;
  G.challengeTab = tab;
  G.challengeIdx = 0;
  G.challengeAnswered = false;
  show('challenge-modal', true);
  show('surf-prompt', false);
  renderChallengeModal();
}

function closeChallengeModal() {
  G.challengeOpen = false;
  show('challenge-modal', false);
}

function renderChallengeModal() {
  const m = G.curBase?.mission;
  if (!m) return;
  const meta = getBodyMeta(m.bodyId);

  $('cm-title').textContent = `${meta.name} · Field Missions`;
  $('cm-sub').textContent = `${meta.kind} · ${meta.au} · ${meta.landmark}`;

  document.querySelectorAll('.cm-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === G.challengeTab));
  show('cm-pane-quiz', G.challengeTab === 'quiz');
  show('cm-pane-facts', G.challengeTab === 'facts');

  if (G.challengeTab === 'facts') {
    $('cm-facts-body').innerHTML = `
      <div class="hf-quote">${meta.fact}</div>
      <div class="hf-grid">
        <div class="hf-stat"><span>Distance from Sun</span><b>${meta.au}</b></div>
        <div class="hf-stat"><span>Diameter</span><b>${meta.diameter}</b></div>
        <div class="hf-stat"><span>Moons</span><b>${meta.moonsCount}</b></div>
        <div class="hf-stat"><span>Surface Gravity</span><b>${meta.gravity}</b></div>
        <div class="hf-stat"><span>Rotation Period</span><b>${meta.dayLen}</b></div>
        <div class="hf-stat"><span>Orbital Period</span><b>${meta.yearLen}</b></div>
        <div class="hf-stat"><span>Temperature</span><b>${meta.temp}</b></div>
        <div class="hf-stat"><span>Featured Landmark</span><b>${meta.landmark}</b></div>
      </div>
    `;
    return;
  }

  const list = m.challenges[G.diff] || m.challenges.medium;
  const q = list[G.challengeIdx % list.length];
  G.challengeAnswered = false;

  const badgeMap = { trivia: 'ASTRONOMY TRIVIA', reading: 'READING COMPREHENSION', math: 'COSMIC MATH PUZZLE' };
  const diffBar = ['easy', 'medium', 'hard'].map(d =>
    `<button class="ch-diff-btn ${G.diff === d ? 'on' : ''}" data-d="${d}">${DIFF_CONFIG[d].label}</button>`
  ).join('');
  const passageHtml = q.passage ? `<div class="ch-passage"><b>Field Log:</b> ${q.passage}</div>` : '';
  const optsHtml = q.options.map((opt, idx) =>
    `<button class="ch-opt" data-idx="${idx}"><span class="ch-let">${['A', 'B', 'C', 'D'][idx]}</span><span>${opt}</span></button>`
  ).join('');

  $('cm-quiz-body').innerHTML = `
    <div class="ch-top-row">
      <span class="ch-type">${badgeMap[q.type] || 'CHALLENGE'} · ${G.challengeIdx + 1} / ${list.length}</span>
      <div class="ch-diffs">${diffBar}</div>
    </div>
    ${passageHtml}
    <div class="ch-question">${q.q}</div>
    <div class="ch-options">${optsHtml}</div>
    <div id="ch-feedback" class="ch-feedback hidden"></div>
  `;

  $('cm-quiz-body').querySelectorAll('.ch-diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      G.diff = btn.dataset.d; SAVE.diff = G.diff; persistSave();
      updateHudReadouts(); G.challengeIdx = 0; renderChallengeModal();
    });
  });

  $('cm-quiz-body').querySelectorAll('.ch-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      if (G.challengeAnswered) return;
      const picked = Number(btn.dataset.idx);
      const fb = $('ch-feedback');
      if (picked === q.ans) {
        G.challengeAnswered = true;
        btn.classList.add('correct');
        audio.fanfare();
        SAVE.worldStamps = SAVE.worldStamps || {};
        SAVE.worldStamps[m.bodyId] = SAVE.worldStamps[m.bodyId] || {};
        SAVE.worldStamps[m.bodyId].quiz = true;
        SAVE.crystals = (SAVE.crystals || 0) + 10;
        SAVE.stars = (SAVE.stars || 0) + 1;
        persistSave();
        updateHudReadouts();
        renderNavigators();
        if (G.curBase) G.curBase.reveal();

        const hasMore = G.challengeIdx + 1 < list.length;
        fb.className = 'ch-feedback ok';
        fb.innerHTML = `
          <div><b>Correct! +10 Star Crystals</b> — ${q.explain}</div>
          <div class="ch-next-row"><button class="ch-next-btn" id="btn-ch-next">${hasMore ? 'Next Question' : 'Try Next Difficulty'}</button></div>
        `;
        $('btn-ch-next').onclick = () => {
          if (hasMore) G.challengeIdx++;
          else {
            G.challengeIdx = 0;
            G.diff = G.diff === 'easy' ? 'medium' : G.diff === 'medium' ? 'hard' : 'easy';
            SAVE.diff = G.diff; persistSave(); updateHudReadouts();
          }
          renderChallengeModal();
        };
        speech.say(`Correct. ${q.explain}`, { pitch: 1.12 });
      } else {
        btn.classList.add('wrong');
        audio.boop();
        fb.className = 'ch-feedback try';
        fb.textContent = 'Not quite — try another answer.';
      }
    });
  });
}

// ============================================================================
// Flight Controls & Update Tick
// ============================================================================
const keysDown = new Set();

function lockOntoNextBase() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  const next = findNextUnexploredBase();
  if (next) flyAutopilotToWorld(next.bodyId);
}
function toggleSpeedMode() {
  G.speedMode = G.speedMode === 'fast' ? 'cruise' : 'fast';
  SAVE.speed = G.speedMode; persistSave(); updateControlVisibility();
}
function triggerBoost() {
  if (G.state !== 'run' || G.phase !== 'roam' || G.boostCD > 0) return;
  G.boostT = 2.0; G.boostCD = 2.4;
  audio.boost();
  fx.burst(ship.getExhaustWorld(), { count: 24, speed: 7, size: 0.42, life: 0.6, colors: resolveLook(SAVE.look).thruster.colors });
  updateControlVisibility();
}
function toggleAltitude() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  G.highAlt = !G.highAlt;
  audio.tone(G.highAlt ? 520 : 340, { type: 'sine', dur: 0.2, vol: 0.1, slide: G.highAlt ? 780 : 240 });
  updateControlVisibility();
}
function triggerQuickWarp() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  const next = G.targetBase || findNextUnexploredBase();
  if (next) warpToWorld(next.bodyId, true);
}

function updateRun(dt, t) {
  G.phaseT += dt;
  if (G.boostT > 0) G.boostT = Math.max(0, G.boostT - dt);
  if (G.boostCD > 0) {
    G.boostCD = Math.max(0, G.boostCD - dt);
    $('c-boost').classList.toggle('cool', G.boostCD > 0);
  }
  if (G.bannerTimer > 0) {
    G.bannerTimer -= dt;
    if (G.bannerTimer <= 0 && !G.activeGate) hideBanner();
  }
  if (G.discoveryTimer > 0) {
    G.discoveryTimer -= dt;
    if (G.discoveryTimer <= 0) show('discovery-card', false);
  }

  // --- SURFACE OPEN-WORLD UPDATE ---
  if (G.phase === 'surface') {
    const canMove = !G.challengeOpen && !G.starChartOpen;
    if (canMove) {
      if (keysDown.has('q')) surface.camYaw += 2.0 * dt;
      if (keysDown.has('e') && !surface.nearFeature && !surface.nearBase && !surface.nearShip) surface.camYaw -= 2.0 * dt;
    }
    surface.update(dt, t, {
      fwd: canMove && (keysDown.has('w') || keysDown.has('ArrowUp')),
      back: canMove && (keysDown.has('s') || keysDown.has('ArrowDown')),
      left: canMove && (keysDown.has('a') || keysDown.has('ArrowLeft')),
      right: canMove && (keysDown.has('d') || keysDown.has('ArrowRight')),
      jump: canMove && (keysDown.has(' ') || G.surfJumpQueued),
      jetpack: canMove && (keysDown.has('Shift') || G.surfJetHeld)
    }, {
      onSample: () => {
        audio.crystal(true);
        SAVE.crystals = (SAVE.crystals || 0) + 3;
        persistSave();
        updateHudReadouts();
      }
    });
    G.surfJumpQueued = false;
    surface.updateCamera(camera, dt);
    updateSurfaceContextPrompt();
    return;
  }

  // --- SOLAR SYSTEM SPACEFLIGHT UPDATE ---
  for (const base of G.bases) {
    if (G.phase === 'roam') {
      const targetPos = world.getBasePositionForBody(base.bodyId, 0);
      base.root.position.lerp(targetPos, clamp(dt * 3, 0, 1));
    }
    base.update(dt, t);
  }

  if (G.phase === 'roam') {
    const manualSteer =
      (keysDown.has('a') || keysDown.has('ArrowLeft') ? 1 : 0) -
      (keysDown.has('d') || keysDown.has('ArrowRight') ? 1 : 0);
    const manualThrust =
      (keysDown.has('w') || keysDown.has('ArrowUp') ? 1 : 0) -
      (keysDown.has('s') || keysDown.has('ArrowDown') ? 0.65 : 0);

    if (manualSteer !== 0 || manualThrust !== 0) {
      clearAutopilot();
    }

    const baseMaxSpd = G.speedMode === 'fast' ? 46 : 28;
    let maxSpd = G.boostT > 0 ? baseMaxSpd * 1.7 : baseMaxSpd;
    let desiredSpd = 0, bankTarget = 0;
    let supercruising = false;

    if (G.targetPos) {
      if (G.targetBase) {
        G.targetPos.copy(G.targetBase.root.position);
        waypointRing.position.set(G.targetPos.x, G.targetPos.y + 0.2, G.targetPos.z);
      }
      const dx = G.targetPos.x - G.pos.x, dz = G.targetPos.z - G.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 5.0 && !G.targetBase) {
        clearAutopilot();
      } else {
        // Smart Obstacle-Avoidance Vector: smoothly curves around the Sun & intermediate planets!
        let steerX = dx / Math.max(dist, 0.001);
        let steerZ = dz / Math.max(dist, 0.001);

        for (const rec of world.bodies.values()) {
          if (rec.parentId || rec.id === 'comet') continue;
          if (G.targetBase && rec.id === G.targetBase.bodyId) continue;
          const ox = G.pos.x - rec.worldPos.x, oz = G.pos.z - rec.worldPos.z;
          const od = Math.hypot(ox, oz);
          const safeR = rec.radius + 9.5;
          if (od < safeR * 1.8 && od > 0.01) {
            const weight = Math.pow(1 - od / (safeR * 1.8), 1.6) * 2.4;
            // Push radially outward + gently tangential so we arc smoothly past instead of deadlocking!
            const nx = ox / od, nz = oz / od;
            steerX += (nx - nz * 0.55) * weight;
            steerZ += (nz + nx * 0.55) * weight;
          }
        }

        const wantYaw = Math.atan2(steerX, steerZ);
        let diff = wantYaw - G.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        G.heading += clamp(diff, -4.6 * dt, 4.6 * dt);
        bankTarget = clamp(-diff * 0.72, -0.62, 0.62);

        // Adaptive Supercruise Speed Ramp! Fast scenic interplanetary transit (4-7s across Solar System!)
        if (dist > 34) {
          supercruising = true;
          maxSpd = clamp(52 + dist * 0.48, 65, 175);
        } else {
          maxSpd = clamp(dist * 1.65, 16, 52);
        }
        // Slow slightly only if making a tight turn
        const alignFactor = clamp(Math.cos(diff), 0.35, 1.0);
        desiredSpd = maxSpd * alignFactor;

        // Render glowing 3D Nav-Trajectory Dots leading cleanly from ship to target!
        for (let i = 0; i < navDots.length; i++) {
          const u = ((i + 1) / (navDots.length + 1) + (t * 0.35) % (1 / navDots.length));
          const clampedU = clamp(u, 0.06, 0.96);
          const p = G.pos.clone().lerp(G.targetPos, clampedU);
          p.y += Math.sin(clampedU * Math.PI) * Math.min(8, dist * 0.06);
          navDots[i].position.copy(p);
          navDots[i].scale.setScalar(0.85 + Math.sin(t * 5 - i) * 0.25);
          navDots[i].visible = dist > 12;
        }

        // Update Live Autopilot Telemetry Pill!
        const apEl = $('autopilot-hud');
        const destName = G.targetBase ? getBodyMeta(G.targetBase.bodyId).name : 'Waypoint';
        $('ap-label').textContent = `AUTOPILOT → ${destName.toUpperCase()} · ${Math.round(dist * 2.4)}M km${supercruising ? ' · SUPERCRUISE' : ' · APPROACH'}`;
        apEl.classList.remove('hidden');
      }
    } else {
      for (const d of navDots) d.visible = false;
      show('autopilot-hud', false);
      G.heading += manualSteer * 2.6 * dt;
      bankTarget = -manualSteer * 0.45;
      desiredSpd = manualThrust * maxSpd;
      if (G.boostT > 0 && desiredSpd <= 0) desiredSpd = maxSpd;
    }

    G.speed = damp(G.speed, desiredSpd, 4.2, dt);
    G.bank = damp(G.bank, bankTarget, 7, dt);

    const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
    G.pos.x += fwdX * G.speed * dt;
    G.pos.z += fwdZ * G.speed * dt;

    // Supercruise Star-Streaks & Cinematic Radial Warp Feedback!
    const warpNorm = clamp((G.speed - 52) / 110, 0, 1);
    composer.warpIntensity = damp(composer.warpIntensity, Math.max(warpNorm, G.boostT > 0 ? 0.55 : 0), 5, dt);
    if (warpNorm > 0.1 && Math.random() < 0.75) {
      const sideX = -fwdZ, sideZ = fwdX;
      const spread = (Math.random() - 0.5) * 26;
      const elev = (Math.random() - 0.5) * 14;
      const spPos = G.pos.clone().add(new THREE.Vector3(fwdX * 36 + sideX * spread, elev, fwdZ * 36 + sideZ * spread));
      fx.spawn(spPos, {
        color: Math.random() < 0.5 ? 0x8ce8ff : 0xffffff, size: 0.42 + warpNorm * 0.35, life: 0.32, drag: 0.2,
        vel: new THREE.Vector3(-fwdX * (G.speed * 1.4), 0, -fwdZ * (G.speed * 1.4))
      });
    }

    const targetAlt = G.highAlt ? 7.5 : 0.6;
    const prevAlt = G.alt;
    G.alt = damp(G.alt, targetAlt, 3.5, dt);
    G.pos.y = G.alt;
    G.pitch = clamp((prevAlt - G.alt) * 3.5, -0.35, 0.35);

    const radial = Math.hypot(G.pos.x, G.pos.z);
    if (radial > 425) { G.pos.x *= 425 / radial; G.pos.z *= 425 / radial; }
    for (const rec of world.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      const minR = rec.radius + 2.8;
      const dx = G.pos.x - rec.worldPos.x, dz = G.pos.z - rec.worldPos.z;
      const d = Math.hypot(dx, dz);
      if (d < minR && d > 0.001) {
        const push = (minR - d) / d;
        G.pos.x += dx * push; G.pos.z += dz * push;
      }
    }

    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
    ship.update(t, { thrust: clamp(Math.abs(G.speed) / 30, 0.1, 1.2), bank: G.bank, pitch: G.pitch, landed: false, boost: G.boostT > 0 });

    G.trailT -= dt;
    if (G.trailT <= 0 && Math.abs(G.speed) > 4) {
      G.trailT = G.boostT > 0 ? 0.025 : 0.055;
      const L = resolveLook(SAVE.look);
      fx.spawn(ship.getExhaustWorld(), {
        color: pickOne(L.thruster.colors), size: G.boostT > 0 ? 0.5 : 0.3, life: G.boostT > 0 ? 0.5 : 0.34, drag: 2.2,
        vel: new THREE.Vector3(-fwdX * 3, 0, -fwdZ * 3)
      });
    }

    // Approach target Space Base (or any base when flying manually) -> Smooth Atmospheric Descent!
    for (const base of G.bases) {
      if (base === G.curBase && G.phaseT < 2.4) continue;
      if (G.targetBase && base !== G.targetBase) continue; // Don't accidentally get hijacked by a planet we're flying past!
      const dockDist = G.targetBase === base ? 8.2 : 6.4;
      if (Math.hypot(G.pos.x - base.root.position.x, G.pos.z - base.root.position.z) < dockDist) {
        clearAutopilot();
        beginAtmosphericDescent(base);
        return;
      }
    }

    let nearBody = null, nearDist = 28;
    for (const rec of world.bodies.values()) {
      if (rec.parentId) continue;
      const d = G.pos.distanceTo(rec.worldPos) - rec.radius;
      if (d < nearDist) { nearDist = d; nearBody = rec; }
    }
    const telemetry = $('telemetry');
    if (nearBody && nearBody.def.au) {
      telemetry.textContent = `${nearBody.def.name} · ${nearBody.def.au} · ${nearBody.def.landmark || nearBody.def.kind}`;
      telemetry.classList.remove('hidden');
    } else {
      telemetry.classList.add('hidden');
    }
    G.fovTarget = 52 + clamp((G.speed - 40) * 0.14, 0, 18) + (G.boostT > 0 ? 8 : 0);
  } else if (G.phase === 'descent') {
    const u = clamp(G.phaseT / 0.55, 0, 1);
    ship.root.position.lerpVectors(G.descentFrom, G.descentTo, u * u);
    G.fovTarget = 52 + u * 26;
    if (u >= 1) enterPlanetSurface(G.curBase);
  } else if (G.phase === 'liftoff') {
    const u = clamp(G.phaseT / 0.6, 0, 1);
    const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
    G.pos.x += fwdX * 22 * dt; G.pos.z += fwdZ * 22 * dt;
    ship.root.position.copy(G.pos);
    ship.update(t, { thrust: 1.2, pitch: -0.2 * (1 - u), landed: false, boost: true });
    if (u >= 1) { G.phase = 'roam'; G.phaseT = 0; G.speed = 22; updateControlVisibility(); }
  }

  world.update(dt, t, { active: G.phase === 'roam', freezeOrbits: G.phase !== 'roam', pos: G.pos, magnet: true, boosting: G.boostT > 0 }, {
    onCrystal: c => {
      audio.crystal(c.highOrbit);
      SAVE.crystals = (SAVE.crystals || 0) + (c.highOrbit ? 3 : 1);
      $('crystal-count').textContent = SAVE.crystals;
      fx.burst(c.mesh.position.clone(), { count: 10, speed: 3.5, size: 0.3, life: 0.45, colors: [0xffe066, 0x55f0ff] });
    },
    onPad: p => {
      audio.slingshot(); G.boostT = Math.max(G.boostT, 1.5); G.speed = Math.max(G.speed, 48);
      fx.burst(p.pos.clone(), { count: 20, speed: 6, size: 0.38, life: 0.55, colors: [0x55f0ff, 0xffd24a] });
      showBanner('Gravity Slingshot Boost Engaged', 1.8);
    },
    onSmashDebris: deb => {
      audio.smash(); SAVE.crystals = (SAVE.crystals || 0) + 5; $('crystal-count').textContent = SAVE.crystals;
      fx.burst(deb.pos.clone(), { count: 26, speed: 8, size: 0.4, life: 0.65, colors: [0xffd24a, 0xff8844] });
      showBanner('Meteoroid Cluster Cleared · +5 Crystals', 2.0);
    },
    onBumpDebris: deb => {
      audio.boop();
      const away = G.pos.clone().sub(deb.pos).setY(0).normalize();
      G.pos.addScaledVector(away, 2.5); G.speed = -6;
      showBanner('Use Shift Afterburner to clear meteoroids', 2.2);
    },
    onGateNear: (gate, near) => {
      if (near && !gate.done) {
        G.activeGate = gate;
        showBanner(`<span class="bn-q">${gate.q.prompt}</span> <span class="bn-sub">Fly through the matching ring</span>`);
      } else if (!near && G.activeGate === gate) { G.activeGate = null; hideBanner(); }
    },
    onGatePass: (gate, idx, correct) => {
      if (G.activeGate === gate) G.activeGate = null;
      if (correct) {
        audio.fanfare(); G.boostT = Math.max(G.boostT, 1.7);
        SAVE.crystals = (SAVE.crystals || 0) + 8; $('crystal-count').textContent = SAVE.crystals;
        fx.burst(gate.meshes[idx].position.clone(), { count: 32, speed: 7, size: 0.45, life: 0.8 });
        showBanner(`Warp Gate Correct · <b>${gate.q.answer}</b> · +8 Crystals`, 2.6);
      } else {
        audio.boop();
        showBanner(`Answer was <b>${gate.q.answer}</b>`, 2.6);
      }
    }
  });
}

// Space Camera
const tmpVec = new THREE.Vector3();
const camGoalPos = new THREE.Vector3();
const camGoalLook = new THREE.Vector3();

function updateSpaceCamera(dt, t) {
  if (G.state === 'title' || G.state === 'diffpick' || G.state === 'codex') {
    const center = ship.root.position.clone().lerp(astronaut.root.position, 0.5);
    const orbitA = t * 0.18 - 0.5;
    camGoalPos.set(center.x + Math.sin(orbitA) * 11.5, center.y + 4.0, center.z + Math.cos(orbitA) * 11.5);
    camGoalLook.copy(center).add(new THREE.Vector3(0, 0.6, 0));
    G.fovTarget = 46;
  } else if (G.state === 'hangar') {
    const center = ship.root.position.clone().lerp(astronaut.root.position, 0.55);
    camGoalPos.copy(center).add(new THREE.Vector3(4.4, 2.3, 7.2));
    camGoalLook.copy(center).add(new THREE.Vector3(1.8, 0.7, 0));
    G.fovTarget = 42;
  } else if (G.state === 'run') {
    const fwd = new THREE.Vector3(Math.sin(G.heading), 0, Math.cos(G.heading));
    const pullBack = G.boostT > 0 ? 15.5 : 13.0;
    camGoalPos.copy(G.pos).addScaledVector(fwd, -pullBack).add(new THREE.Vector3(0, 6.2, 0));
    camGoalLook.copy(G.pos).addScaledVector(fwd, 9.0).add(new THREE.Vector3(0, 0.5, 0));
  }

  if (!G.camReady) {
    G.camPos.copy(camGoalPos); G.camLook.copy(camGoalLook); G.camReady = true;
  } else {
    G.camPos.x = damp(G.camPos.x, camGoalPos.x, 3.8, dt);
    G.camPos.y = damp(G.camPos.y, camGoalPos.y, 3.8, dt);
    G.camPos.z = damp(G.camPos.z, camGoalPos.z, 3.8, dt);
    G.camLook.x = damp(G.camLook.x, camGoalLook.x, 5.2, dt);
    G.camLook.y = damp(G.camLook.y, camGoalLook.y, 5.2, dt);
    G.camLook.z = damp(G.camLook.z, camGoalLook.z, 5.2, dt);
  }
  if (Math.abs(camera.fov - G.fovTarget) > 0.05) {
    camera.fov = damp(camera.fov, G.fovTarget, 4.5, dt);
    camera.updateProjectionMatrix();
  }
  camera.position.copy(G.camPos);
  camera.lookAt(G.camLook);
}

function updateOverlays() {
  if (G.state === 'run' && G.phase === 'roam') {
    const next = findNextUnexploredBase();
    const findBtn = $('c-find');
    if (next) {
      camera.getWorldDirection(tmpVec).setY(0).normalize();
      const ang = Math.atan2(next.root.position.x - G.pos.x, next.root.position.z - G.pos.z) - Math.atan2(tmpVec.x, tmpVec.z);
      findBtn.querySelector('.arrow').style.transform = `rotate(${-ang}rad)`;
      findBtn.querySelector('.left').textContent = Math.max(0, WORLD_MISSIONS.length - countStampedWorlds());
    }
    world.drawRadar($('radar-canvas'), G.pos, G.heading, G.bases, G.targetBase);
  }
}

// ============================================================================
// Pointer & Keyboard Events (Space Click-to-Fly + Surface Drag-Orbit & Click-to-Walk!)
// ============================================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const eclipticPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

renderer.domElement.addEventListener('pointerdown', e => {
  audio.unlock();
  if (G.state === 'run' && G.phase === 'surface' && !G.challengeOpen && !G.starChartOpen) {
    G.dragOrbit = true; G.dragMoved = false; G.dragX = e.clientX; G.dragY = e.clientY;
    return;
  }
  if (G.state === 'run' && G.phase === 'roam' && !G.starChartOpen) {
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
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
});

window.addEventListener('pointermove', e => {
  if (!G.dragOrbit || G.phase !== 'surface') return;
  const dx = e.clientX - G.dragX, dy = e.clientY - G.dragY;
  if (Math.hypot(dx, dy) > 4) G.dragMoved = true;
  surface.camYaw -= dx * 0.0065;
  surface.camPitch = clamp(surface.camPitch + dy * 0.005, 0.08, 0.88);
  G.dragX = e.clientX; G.dragY = e.clientY;
});

window.addEventListener('pointerup', e => {
  if (G.dragOrbit && !G.dragMoved && G.phase === 'surface' && !G.challengeOpen) {
    // Click on terrain -> walk astronaut right to clicked spot!
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const grounds = surface.worldGroup.children.filter(c => c.name === 'surface_ground');
    const hit = raycaster.intersectObjects(grounds, false)[0];
    if (hit) surface.walkTarget = hit.point.clone();
  }
  G.dragOrbit = false;
});

window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
  if (G.state === 'title' && e.key === 'Enter') { openDiffPicker(); return; }
  if (G.state === 'diffpick') {
    if (e.key === 'Enter') startVoyage(G.diff);
    if (e.key === 'Escape') goHome();
    return;
  }
  if ((G.state === 'hangar' || G.state === 'codex') && e.key === 'Escape') { goHome(); return; }
  if (G.state !== 'run') return;

  if (G.starChartOpen && e.key === 'Escape') { toggleStarChart(false); return; }
  if (G.challengeOpen && e.key === 'Escape') { closeChallengeModal(); return; }

  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'm' && !e.repeat) { e.preventDefault(); toggleStarChart(); return; }

  if (G.phase === 'surface') {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', ' ', 'Shift', 'q', 'e'].includes(k)) {
      e.preventDefault();
      if (k === 'e' && !e.repeat && (surface.nearFeature || surface.nearBase || surface.nearShip)) {
        triggerSurfaceInteract(); return;
      }
      keysDown.add(k);
    }
    return;
  }

  if (G.phase === 'roam') {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault(); keysDown.add(k);
    } else if (k === 'Shift' && !e.repeat) { e.preventDefault(); triggerBoost(); }
    else if ((k === 'f' || k === ' ') && !e.repeat) { e.preventDefault(); toggleAltitude(); }
    else if (k === 'e' && !e.repeat) { e.preventDefault(); triggerQuickWarp(); }
    else if (k === 'r' && !e.repeat) { e.preventDefault(); toggleSpeedMode(); }
    else if (k === 'Tab' && !e.repeat) { e.preventDefault(); lockOntoNextBase(); }
  }
});
window.addEventListener('keyup', e => keysDown.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', () => { keysDown.clear(); G.surfJetHeld = false; });

function bindBtn(id, fn) {
  const el = $(id);
  if (el) el.addEventListener('click', e => { e.stopPropagation(); audio.unlock(); fn(); });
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
  if (G.challengeOpen) renderChallengeModal();
  showBanner(`Rank: <b>${DIFF_CONFIG[G.diff].label}</b>`, 2.0);
}

bindBtn('btn-play', openDiffPicker);
bindBtn('btn-hangar', openHangar);
bindBtn('btn-codex', openCodex);
bindBtn('btn-home', goHome);
bindBtn('btn-mute', toggleMute);
bindBtn('btn-mute-home', toggleMute);
bindBtn('btn-starchart', () => toggleStarChart());
bindBtn('btn-sc-close', () => toggleStarChart(false));
bindBtn('hud-diff-btn', cycleHudDiff);
bindBtn('radar-wrap', () => toggleStarChart(true));

// Surface HUD buttons
bindBtn('btn-surf-challenges', () => openChallengeModal('quiz'));
bindBtn('btn-surf-facts', () => openChallengeModal('facts'));
bindBtn('btn-surf-launch', () => leaveSurfaceToSpace());
bindBtn('btn-surf-next', () => {
  const idx = WORLD_MISSIONS.findIndex(m => m.bodyId === surface.bodyId);
  const nextM = WORLD_MISSIONS[(idx + 1) % WORLD_MISSIONS.length];
  warpToWorld(nextM.bodyId, true);
});
bindBtn('btn-cm-close', closeChallengeModal);
bindBtn('btn-ap-cancel', () => { clearAutopilot(); showBanner('Autopilot disengaged · Manual flight control active.', 2.0); });
bindBtn('btn-ap-land', () => { if (G.targetBase) warpToWorld(G.targetBase.bodyId, true); });

// ElevenLabs Voice Settings wiring
function syncElevenUI() {
  SAVE.eleven = SAVE.eleven || { enabled: true, proxyUrl: 'http://localhost:3847/api/tts', voiceId: ELEVEN_VOICES[0].id, modelId: 'eleven_flash_v2_5' };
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

document.querySelectorAll('.cm-tab').forEach(btn => {
  btn.addEventListener('click', () => { G.challengeTab = btn.dataset.tab; renderChallengeModal(); });
});

// Touch Surface Controls (Jump + Jetpack Hold)
bindBtn('sc-jump', () => { G.surfJumpQueued = true; });
const jetBtn = $('sc-jet');
if (jetBtn) {
  jetBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.surfJetHeld = true; jetBtn.classList.add('press'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jetBtn.addEventListener(ev, () => { G.surfJetHeld = false; jetBtn.classList.remove('press'); });
}

// Space Flight HUD buttons
function bindAction(id, fn) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.unlock(); el.classList.add('press'); fn(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => el.classList.remove('press'));
}
bindAction('c-find', lockOntoNextBase);
bindAction('c-speed', toggleSpeedMode);
bindAction('c-boost', triggerBoost);
bindAction('c-alt', toggleAltitude);
bindAction('c-warp', triggerQuickWarp);

document.querySelectorAll('#diff button').forEach(btn => {
  btn.addEventListener('click', () => startVoyage(btn.dataset.diff));
});

// ============================================================================
// Main Render Loop (Seamlessly Renders Space Scene OR Active 3D Surface Scene!)
// ============================================================================
const clock = new THREE.Clock();
let simTime = 0;

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  simTime += dt;
  GLOBAL_TIME.value = simTime;
  if (G.cheerT > 0) G.cheerT = Math.max(0, G.cheerT - dt);

  if (G.state === 'run') {
    updateRun(dt, simTime);
  } else {
    world.update(dt, simTime, { active: false, freezeOrbits: false }, {});
    placeHomeShowcase();
    ship.update(simTime, { landed: true });
    astronaut.update(simTime, G.cheerT > 0 ? 'happy' : 'idle');
  }

  if (G.state === 'run' && G.phase === 'surface') {
    composer.warpIntensity = damp(composer.warpIntensity, 0, 6, dt);
    composer.bloomStrength = 0.58;
    composer.render(surface.scene, camera);
  } else {
    if (waypointRing.visible) {
      waypointRing.scale.setScalar(1 + Math.sin(simTime * 5) * 0.14);
      waypointRing.rotation.z = simTime * 2;
    }
    fx.update(dt);
    updateSpaceCamera(dt, simTime);
    composer.bloomStrength = 0.78;
    composer.render(scene, camera);
    updateOverlays();
  }

  requestAnimationFrame(tick);
}

goHome();
show('loading', false);
tick();

window.__cosmicGame = {
  G, world, surface, ship, astronaut, scene, camera, SAVE,
  startVoyage, warpToWorld, flyAutopilotToWorld, enterPlanetSurface, leaveSurfaceToSpace,
  triggerSurfaceInteract, openChallengeModal, toggleStarChart
};
