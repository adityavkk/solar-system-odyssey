// ============================================================================
// 12c-v5-station.js — Living Earth Orbital Station & Museum (Milestone 3)
//   - Orbits Earth in the main 3D Solar System scene and physically assembles
//     up to 6 real ISS / Lunar Gateway modular sections as you earn progress
//     (worlds completed + rockets launched + signatures scanned + cores drilled)
//   - Compact Orbital Museum modal displaying installed modules, mission
//     launch patches, drilled stratigraphy rock cores & Golden Record player!
// ============================================================================

const STATION_MODULES = [
  { id: 'core',   name: 'Unity Core Node',       req: 0, desc: 'Pressurized docking hub with dual nadir/zenith ports.' },
  { id: 'solar',  name: 'Solar Truss Wings',     req: 1, desc: 'Twin gold photovoltaic arrays tracking the Sun.' },
  { id: 'lab',    name: 'Destiny Science Lab',   req: 2, desc: 'Microgravity geology, crystal & Golden Record lab.' },
  { id: 'cupola', name: 'Panoramic Cupola',      req: 4, desc: '7-window Earth-observation dome & robotic arm.' },
  { id: 'ring',   name: 'Centrifuge Hab Ring',   req: 6, desc: 'Slowly rotating artificial-gravity crew deck.' },
  { id: 'dock',   name: 'Deep-Space Drydock',    req: 9, desc: 'Outer-system comms dish & probe assembly bay.' }
];

class OrbitalStation {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'EarthOrbitalStation';
    this.parts = {};
    this.ringMesh = null;
    this.dishMesh = null;
    const earth = world?.bodies?.get?.('earth');
    this.orbitAngle = 1.92;
    this.orbitDist = (earth?.radius || 12.07) + 4.8;
    this.orbitElev = 2.4;
    this.worldPos = new THREE.Vector3();
    this.inspectMode = false;
    this._exitBtn = null;
    this._build();
    scene.add(this.root);
    this.syncProgress();
  }

  _build() {
    const hull = sciFiMat(0xe6edf5, { roughness: 0.36, metalness: 0.55 });
    const dark = sciFiMat(0x2a3548, { roughness: 0.45, metalness: 0.72 });
    const gold = sciFiMat(0xdca93c, { roughness: 0.25, metalness: 0.85, emissive: 0x3a2606 });
    const cyan = new THREE.MeshBasicMaterial({ color: 0x6ee7ff });
    const amber = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    // Scale crisply (2.65 u max span = 1.38× frigate, 11% of Earth's 24.1 u diameter)
    const s = 0.25;
    const grp = new THREE.Group();
    grp.scale.setScalar(s);
    this.root.add(grp);

    // 1. Core pressurized node (always built)
    const core = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.8, 16), hull);
    hub.rotation.z = Math.PI / 2;
    core.add(hub);
    for (const sx of [-1.45, 1.45]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.32, 16), dark);
      collar.rotation.z = Math.PI / 2;
      collar.position.x = sx;
      core.add(collar);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), cyan);
    beacon.position.y = 0.78;
    core.add(beacon);
    grp.add(core);
    this.parts.core = core;

    // 2. Solar truss & twin gold photovoltaic wings
    const solar = new THREE.Group();
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 10.6), dark);
    solar.add(truss);
    for (const sz of [-4.6, -2.8, 2.8, 4.6]) {
      for (const sx of [-1.45, 1.45]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.25), gold);
        panel.position.set(sx, 0, sz);
        solar.add(panel);
      }
    }
    grp.add(solar);
    this.parts.solar = solar;

    // 3. Destiny science lab & radiators
    const lab = new THREE.Group();
    const mod = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.9, 16), hull);
    mod.rotation.z = Math.PI / 2;
    mod.position.x = 2.9;
    lab.add(mod);
    const rad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 2.8), sciFiMat(0xcfdbe8, { roughness: 0.4, metalness: 0.4 }));
    rad.position.set(2.5, 0.72, 0);
    lab.add(rad);
    grp.add(lab);
    this.parts.lab = lab;

    // 4. Panoramic cupola & glowing interior bay
    const cupola = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.58, 0.52, 8), dark);
    dome.position.set(-2.3, -0.42, 0);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), cyan);
    glow.position.set(-2.3, -0.58, 0);
    const fwd = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 2.1, 16), hull);
    fwd.rotation.z = Math.PI / 2;
    fwd.position.x = -2.55;
    cupola.add(fwd, dome, glow);
    grp.add(cupola);
    this.parts.cupola = cupola;

    // 5. Rotating centrifuge hab ring
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.34, 12, 36), hull);
    torus.rotation.y = Math.PI / 2;
    ring.add(torus);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5.1, 8), dark);
      sp.rotation.x = (k * Math.PI) / 4;
      ring.add(sp);
    }
    const win = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.08, 6, 36), amber);
    win.rotation.y = Math.PI / 2;
    win.position.x = 0.28;
    ring.add(win);
    grp.add(ring);
    this.parts.ring = ring;
    this.ringMesh = ring;

    // 6. Deep-space drydock + comms dish
    const dock = new THREE.Group();
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.0, 10), dark);
    boom.position.set(0, 1.9, 0);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.18, 0.42, 20, 1, true), hull);
    dish.position.set(0, 3.55, 0);
    dish.rotation.x = 0.4;
    const beacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), amber);
    beacon2.position.set(0, 3.8, 0.15);
    dock.add(boom, dish, beacon2);
    grp.add(dock);
    this.parts.dock = dock;
    this.dishMesh = dish;
  }

  getScore() {
    const worlds = typeof countCompletedWorlds === 'function' ? countCompletedWorlds() : 0;
    const launches = Object.keys(SAVE.launchedMissions || {}).length;
    const sigs = typeof signatures !== 'undefined' ? signatures.scannedCount() : 0;
    const cores = Object.keys(SAVE.coresDrilled || {}).length;
    return { worlds, launches, sigs, cores, total: worlds + launches + sigs + cores };
  }

  getUnlockedCount() {
    const tot = this.getScore().total;
    return STATION_MODULES.filter(m => tot >= m.req).length;
  }

  syncProgress() {
    const tot = this.getScore().total;
    for (const m of STATION_MODULES) {
      if (this.parts[m.id]) this.parts[m.id].visible = tot >= m.req;
    }
    // Always display solar wings in a clean preview if player has >= 0? No, keep core + solar at 1,
    // actually let's give Unity + stub solar visibility at 0 or reward first launch/scan immediately!
    return this.getUnlockedCount();
  }

  update(dt, t) {
    // Keep science overlays hidden while on Title Screen / Hangar (where solarExtras.update isn't ticked)
    if (typeof G !== 'undefined' && (G.state !== 'run' || G.phase !== 'roam')) {
      if (typeof solarExtras !== 'undefined') solarExtras?.syncScienceVisibility?.();
      if (this.inspectMode) this.inspectMode = false;
    }
    const earth = this.world.bodies.get('earth');
    if (!earth) { this._syncFlybyBtn(); return; }
    const orbitDist = (earth?.radius || 12.07) + 4.8;
    this.orbitDist = orbitDist;
    const dAng = dt * 0.16;
    this.orbitAngle += dAng;
    const x = earth.worldPos.x + Math.cos(this.orbitAngle) * orbitDist;
    const y = earth.worldPos.y + Math.sin(this.orbitAngle * 1.0) * this.orbitElev;
    const z = earth.worldPos.z + Math.sin(this.orbitAngle) * orbitDist;
    this.root.position.set(x, y, z);
    this.worldPos.set(x, y, z);
    this.root.lookAt(earth.worldPos);
    if (this.ringMesh?.visible) this.ringMesh.rotation.x = t * 0.55;
    if (this.dishMesh?.visible) this.dishMesh.rotation.z = Math.sin(t * 0.4) * 0.25;
    // Co-rotate flyby camera azimuth gently with station orbit so Earth stays cleanly framed behind it
    if (this.inspectMode && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam') {
      if (typeof pointer === 'undefined' || !pointer.dragging) G.camAz -= dAng;
    }
    this._syncFlybyBtn();
  }

  _syncFlybyBtn() {
    const showBtn = !!(this.inspectMode && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam');
    if (showBtn && !this._exitBtn && typeof document !== 'undefined') {
      const btn = document.createElement('button');
      btn.id = 'stm-exit-flyby';
      btn.type = 'button';
      btn.className = 'ap-btn land';
      btn.textContent = '✕ Exit Station Flyby';
      btn.style.cssText = 'position:fixed;left:16px;bottom:calc(18px + var(--safe-b, 0px));z-index:16;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
      btn.onclick = () => this.exitFlyby();
      document.body.appendChild(btn);
      this._exitBtn = btn;
    }
    if (this._exitBtn) this._exitBtn.style.display = showBtn ? '' : 'none';
  }

  exitFlyby(silent = false) {
    const was = this.inspectMode;
    this.inspectMode = false;
    this._syncFlybyBtn();
    if (!was) return;
    if (typeof G !== 'undefined') G.camReady = false;
    if (!silent) audio?.tick?.();
  }

  frameOnStation(camera) {
    const earth = this.world.bodies.get('earth');
    if (!earth || !camera) return;
    const wp = this.worldPos;
    const ep = earth.worldPos;
    const cosEl = Math.cos(G.camEl), sinEl = Math.sin(G.camEl);
    const d = clamp(G.camDist || 4.8, 3.0, 14);
    camera.position.set(
      wp.x + Math.sin(G.camAz) * cosEl * d,
      wp.y + sinEl * d,
      wp.z + Math.cos(G.camAz) * cosEl * d
    );
    camera.lookAt(
      lerp(wp.x, ep.x, 0.14),
      lerp(wp.y, ep.y, 0.14),
      lerp(wp.z, ep.z, 0.14)
    );
  }

  flyCameraClose() {
    const earth = this.world.bodies.get('earth');
    if (!earth) return;
    this.syncProgress();
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (typeof launchSim !== 'undefined' && launchSim.active) launchSim.exit(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer.active) galaxyExplorer.exit(true);
    if (typeof CockpitRide !== 'undefined' && CockpitRide.active) CockpitRide.stop?.(false);
    resetTransient();
    if (this.worldPos.lengthSq() < 0.01) this.update(0, GLOBAL_TIME.value);
    G.phase = 'roam';
    G.speed = 0;
    G.bank = 0;
    G.pitch = 0;
    G.landCandidate = null;
    show('land-prompt', false);
    if (typeof selectTarget === 'function') selectTarget('world', 'earth', true);

    const wp = this.worldPos.clone();
    const out = wp.clone().sub(earth.worldPos).normalize();
    const tang = new THREE.Vector3(-out.z, 0, out.x).normalize();
    // Park frigate well below-left & rotated obliquely outside the camera-to-station sightline
    // so the 6-module Orbital Station sits dead-center in front of Blue Marble Earth unobstructed!
    G.pos.copy(wp).addScaledVector(out, 4.5).addScaledVector(tang, -5.5);
    G.pos.y = wp.y - 2.2;
    G.alt = G.pos.y;
    G.heading = Math.atan2(wp.x - G.pos.x, wp.z - G.pos.z) + 0.42;
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);

    // Enter dedicated station-centered orbit framing (honored by updateSpaceCamera across frames; WASD exits)
    this.inspectMode = true;
    G.camAz = Math.atan2(out.x, out.z) + 0.32;
    G.camEl = 0.24;
    G.camDist = 4.8;
    G.camAzVel = 0;
    G.camElVel = 0;
    G.camReady = false;
    this._syncFlybyBtn();
    updateControlVisibility();
    showBanner(`<b>Earth Orbital Station</b> · ${this.getUnlockedCount()}/${STATION_MODULES.length} modules online · Drag to orbit · WASD to exit`, 3.6);
  }

  openMuseum() {
    const el = $('station-modal');
    if (!el) return;
    const sc = this.getScore();
    const unlocked = this.syncProgress();
    const missions = typeof HISTORICAL_MISSIONS !== 'undefined' ? HISTORICAL_MISSIONS : [];
    const launched = SAVE.launchedMissions || {};
    const cores = Object.keys(SAVE.coresDrilled || {});
    const clips = typeof GOLDEN_RECORD_CLIPS !== 'undefined' ? GOLDEN_RECORD_CLIPS : [];
    const mastery = SAVE.trackMastery || {};
    const tracks = typeof KNOWLEDGE_TRACKS !== 'undefined' ? KNOWLEDGE_TRACKS : [];
    const masteredCnt = tracks.filter(tr => Number(mastery[tr.id] || 0) >= 3).length;
    el.innerHTML = `<div class="v5-modal-card">
      <div class="v5-mh">
        <div><div class="sc-eyebrow">LOW EARTH ORBIT · ALT 408 KM</div><h2>Odyssey Orbital Station (${unlocked}/${STATION_MODULES.length} Modules)</h2></div>
        <div class="v5-mh-acts">
          <button type="button" class="ap-btn land" id="stm-visit">Fly By Station</button>
          <button type="button" class="round-btn" id="stm-close" aria-label="Close">✕</button>
        </div>
      </div>
      <div class="v5-st-stats">
        <span><b>${sc.launches}</b> Launches</span>
        <span><b>${sc.worlds}</b> Worlds Done</span>
        <span><b>${sc.sigs}</b> Signatures</span>
        <span><b>${sc.cores}</b> Rock Cores</span>
        <span><b>${sc.total}</b> Build Pts</span>
      </div>
      <div class="v5-sec-h">Physical Station Modules</div>
      <div class="v5-mod-grid">
        ${STATION_MODULES.map(m => {
          const on = sc.total >= m.req;
          return `<div class="v5-mod-item ${on ? 'on' : ''}"><b>${on ? '✓' : '🔒'} ${m.name}</b><small>${m.desc}</small><em>${on ? 'ONLINE' : `Requires ${m.req} pts`}</em></div>`;
        }).join('')}
      </div>
      ${tracks.length ? `<div class="v5-sec-h">Knowledge Track Mastery (${masteredCnt}/${tracks.length} Mastered · First-Try Solves)</div>
      <div class="v5-mast-row">
        ${tracks.map(tr => {
          const cnt = Number(mastery[tr.id] || 0);
          const isGold = cnt >= 3;
          return `<span class="v5-mast ${isGold ? 'gold' : ''}" style="--tc:${tr.color}" title="${esc(tr.label)} — ${cnt} first-try solve${cnt === 1 ? '' : 's'}${isGold ? ' (Mastered!)' : ` (${3 - cnt} more for mastery)`}">${tr.icon} ${esc(tr.short)} <b>${cnt}</b>${isGold ? ' ★' : ''}</span>`;
        }).join('')}
      </div>` : ''}
      <div class="v5-sec-h">Mission Launch Patches (${Object.keys(launched).length}/${missions.length})</div>
      <div class="v5-patch-row">
        ${missions.map(ms => `<span class="v5-patch ${launched[ms.id] ? 'on' : ''}" title="${ms.rocket} (${ms.year})">${launched[ms.id] ? '🚀' : '○'} ${ms.shortName || ms.name}</span>`).join('')}
      </div>
      <div class="v5-sec-h">Voyager Golden Record Jukebox</div>
      <div class="v5-gr-row">
        ${clips.map(cl => `<button type="button" class="v5-gr-btn" data-clip="${cl.id}">▶ ${cl.title}</button>`).join('')}
      </div>
      ${cores.length ? `<div class="v5-sec-h">Collected Core Samples (${cores.length})</div><div class="v5-patch-row">${cores.map(id => `<span class="v5-patch on">🪨 ${esc(getBodyMeta(id).name)}</span>`).join('')}</div>` : ''}
    </div>`;
    el.classList.remove('hidden');
    $('stm-close').onclick = () => { V5Learning?.stopGoldenAudio(); el.classList.add('hidden'); };
    $('stm-visit').onclick = () => { el.classList.add('hidden'); this.flyCameraClose(); };
    el.querySelectorAll('.v5-gr-btn').forEach(b => b.addEventListener('click', () => {
      const cl = clips.find(x => x.id === b.dataset.clip);
      if (cl) V5Learning?.playGoldenClip(cl);
    }));
  }
}
