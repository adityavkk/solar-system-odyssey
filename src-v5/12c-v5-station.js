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
    this._museumTab = 'overview'; // overview | gallery | tours
    this._galleryRaf = 0;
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

  _ensureMuseumStyle() {
    if (typeof document === 'undefined' || document.getElementById('v12-station-museum-style')) return;
    const st = document.createElement('style');
    st.id = 'v12-station-museum-style';
    st.textContent = `
      .v12-st-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin: 2px 0 12px; padding: 4px; border-radius: 10px; background: rgba(10, 22, 44, 0.82); border: 1px solid rgba(110, 231, 255, 0.24); }
      .v12-st-tab { flex: 1 1 140px; padding: 8px 12px; border-radius: 7px; border: 1px solid transparent; background: transparent; color: #a9c7e2; font: 700 12px/1.2 Fredoka, system-ui, sans-serif; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 38px; transition: background .16s, border-color .16s, color .16s; }
      .v12-st-tab:hover { color: #eef8ff; background: rgba(110, 231, 255, 0.08); }
      .v12-st-tab.on { background: linear-gradient(135deg, rgba(24, 72, 126, 0.92), rgba(20, 102, 122, 0.85)); border-color: rgba(110, 231, 255, 0.62); color: #fff; box-shadow: 0 0 16px rgba(110, 231, 255, 0.22); }
      .v12-st-tab em { font-style: normal; font-family: var(--font-mono, ui-monospace, monospace); font-size: 10px; padding: 2px 6px; border-radius: 99px; background: rgba(255, 210, 74, 0.16); color: #ffd24a; }
      .v12-trophy-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
      @media (max-width: 780px) { .v12-trophy-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .v12-trophy-card { padding: 10px; border-radius: 10px; background: rgba(10, 19, 38, 0.78); border: 1px solid rgba(130, 165, 210, 0.22); display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; opacity: 0.68; }
      .v12-trophy-card.earned { opacity: 1; border-color: rgba(255, 210, 74, 0.72); background: radial-gradient(circle at 50% 0%, rgba(255, 210, 74, 0.18), rgba(14, 28, 52, 0.92) 70%); box-shadow: 0 0 18px rgba(255, 210, 74, 0.16); }
      .v12-trophy-ico { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; font-size: 20px; background: rgba(110, 231, 255, 0.10); border: 1px solid rgba(110, 231, 255, 0.3); }
      .v12-trophy-card.earned .v12-trophy-ico { background: radial-gradient(circle, rgba(255, 214, 102, 0.34), rgba(110, 231, 255, 0.12)); border-color: #ffd24a; }
      .v12-trophy-card b { font-size: 11.5px; color: #f3f9ff; line-height: 1.2; }
      .v12-trophy-card small { font-size: 10px; color: #9fc2e2; line-height: 1.25; }
      .v12-trophy-card em { font-style: normal; font-family: var(--font-mono, ui-monospace, monospace); font-size: 9.5px; color: #6ee7ff; }
      .v12-trophy-card.earned em { color: #ffd24a; font-weight: 700; }
      .v12-spec-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
      @media (max-width: 780px) { .v12-spec-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @media (max-width: 520px) { .v12-spec-grid { grid-template-columns: 1fr; } }
      .v12-spec-card { padding: 10px; border-radius: 10px; background: linear-gradient(160deg, rgba(12, 25, 48, 0.92), rgba(7, 15, 32, 0.96)); border: 1px solid rgba(110, 231, 255, 0.30); display: flex; flex-direction: column; gap: 6px; }
      .v12-spec-card.locked { opacity: 0.62; border-style: dashed; }
      .v12-spec-stage { position: relative; display: flex; align-items: center; justify-content: center; height: 118px; border-radius: 8px; background: radial-gradient(circle at 50% 55%, rgba(56, 189, 248, 0.16), rgba(4, 10, 22, 0.92) 72%); border: 1px solid rgba(110, 231, 255, 0.18); overflow: hidden; }
      .v12-spec-stage canvas { width: 118px; height: 118px; display: block; }
      .v12-spec-origin { position: absolute; top: 6px; left: 6px; font: 700 9.5px/1 ui-monospace, SFMono-Regular, monospace; padding: 3px 6px; border-radius: 99px; background: rgba(4, 12, 26, 0.85); border: 1px solid rgba(110, 231, 255, 0.36); color: #8beeff; text-transform: uppercase; }
      .v12-spec-kind { position: absolute; top: 6px; right: 6px; font: 700 9px/1 ui-monospace, SFMono-Regular, monospace; padding: 3px 6px; border-radius: 99px; background: rgba(255, 210, 74, 0.16); color: #ffd24a; text-transform: uppercase; }
      .v12-spec-card h4 { margin: 0; font-size: 12.5px; color: #f4faff; }
      .v12-spec-min { font: 600 10px/1.2 ui-monospace, SFMono-Regular, monospace; color: #7ef6ff; }
      .v12-spec-note { font-size: 10.8px; color: #b7d2eb; line-height: 1.32; margin: 0; }
      .v12-mast-grid { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 10px; }
      .v12-mast-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 99px; background: rgba(14, 28, 52, 0.84); border: 1px solid rgba(110, 231, 255, 0.28); font-size: 11px; color: #d5e8fa; }
      .v12-mast-chip.done { border-color: #ffd24a; background: rgba(68, 50, 14, 0.56); color: #fff6d6; box-shadow: 0 0 12px rgba(255, 210, 74, 0.18); }
      .v12-mast-chip b { font-family: var(--font-mono, ui-monospace, monospace); font-size: 10px; color: #6ee7ff; }
      .v12-mast-chip.done b { color: #ffd24a; }
      .v12-tour-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
      @media (max-width: 760px) { .v12-tour-list { grid-template-columns: 1fr; } }
      .v12-tour-card { padding: 12px; border-radius: 10px; background: linear-gradient(155deg, rgba(12, 26, 52, 0.90), rgba(7, 15, 32, 0.96)); border: 1px solid rgba(110, 231, 255, 0.28); display: flex; flex-direction: column; gap: 8px; }
      .v12-tour-card.done { border-color: rgba(90, 230, 168, 0.65); background: linear-gradient(155deg, rgba(14, 44, 42, 0.72), rgba(7, 18, 30, 0.96)); }
      .v12-tour-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .v12-tour-title { display: flex; align-items: center; gap: 8px; }
      .v12-tour-ico { font-size: 20px; line-height: 1; }
      .v12-tour-title h4 { margin: 0; font-size: 13.5px; color: #f6fbff; }
      .v12-tour-title small { display: block; font-size: 10.5px; color: #9fc4e6; margin-top: 1px; }
      .v12-tour-rew { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font: 700 10px/1.2 ui-monospace, SFMono-Regular, monospace; color: #ffd24a; white-space: nowrap; }
      .v12-tour-rew span { color: #7ef6ff; }
      .v12-tour-bar { height: 7px; border-radius: 99px; background: rgba(255, 255, 255, 0.10); overflow: hidden; }
      .v12-tour-bar i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #38f2ff, #5ae6a8, #ffd24a); transition: width .3s ease; }
      .v12-tour-stops { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
      .v12-stop { font-size: 10.5px; padding: 3px 8px; border-radius: 99px; background: rgba(16, 30, 56, 0.84); border: 1px solid rgba(135, 180, 225, 0.24); color: #aac5df; }
      .v12-stop.done { background: rgba(24, 82, 64, 0.65); border-color: rgba(90, 230, 168, 0.65); color: #d8ffec; }
      .v12-stop.next { border-color: #6ee7ff; color: #fff; box-shadow: 0 0 10px rgba(110, 231, 255, 0.28); }
      .v12-stop-arr { color: rgba(155, 195, 230, 0.55); font-size: 10px; }
      .v12-tour-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 4px; }
      .v12-tour-trp { font-size: 10.5px; color: #ffd980; }
      .v12-warp-btn { padding: 7px 12px; border-radius: 8px; border: 1px solid rgba(110, 231, 255, 0.72); background: linear-gradient(135deg, rgba(22, 114, 174, 0.94), rgba(28, 158, 148, 0.94)); color: #fff; font: 700 11.5px/1.1 Fredoka, system-ui, sans-serif; cursor: pointer; min-height: 36px; white-space: nowrap; }
      .v12-warp-btn:hover { filter: brightness(1.12); }
      .v12-gadget-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      @media (max-width: 720px) { .v12-gadget-row { grid-template-columns: 1fr; } }
      .v12-gd-mini { padding: 9px 10px; border-radius: 9px; background: rgba(10, 21, 42, 0.82); border: 1px solid rgba(110, 231, 255, 0.24); display: flex; flex-direction: column; gap: 4px; }
      .v12-gd-mini.owned { border-color: rgba(90, 230, 168, 0.56); background: rgba(14, 42, 40, 0.56); }
      .v12-gd-mini-h { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px; color: #f2f8ff; }
      .v12-gd-mini small { font-size: 10px; color: #a7c7e4; line-height: 1.3; }
      .v12-gd-mini button { margin-top: auto; align-self: flex-start; padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(110, 231, 255, 0.55); background: rgba(20, 86, 134, 0.9); color: #fff; font-size: 10.5px; font-weight: 700; cursor: pointer; }
      .v12-gd-mini button:disabled { opacity: 0.72; cursor: default; background: rgba(22, 74, 62, 0.75); border-color: rgba(90, 230, 168, 0.5); }
    `;
    document.head.appendChild(st);
  }

  _stopGalleryAnim() {
    if (this._galleryRaf) {
      cancelAnimationFrame(this._galleryRaf);
      this._galleryRaf = 0;
    }
  }

  // Procedural 3D-shaded glowing specimen canvas renderer (cores, Enceladus ice shards, Io sulfur crystals, Titan methane cores)
  _drawSpecimenCanvas(canvas, spec, phase = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    const cx = w * 0.5, cy = h * 0.54;
    ctx.clearRect(0, 0, w, h);

    const glowCol = spec.glow || '#6ee7ff';
    const baseCol = spec.color || '#9fb4cc';
    const accCol = spec.accent || '#38bdf8';
    const bob = Math.sin(phase * 2.1) * 3.5;

    // Ambient holographic pedestal glow & orbiting telemetry ellipse
    const radG = ctx.createRadialGradient(cx, cy + 4, 4, cx, cy + 4, w * 0.44);
    radG.addColorStop(0, glowCol + '55');
    radG.addColorStop(0.55, accCol + '22');
    radG.addColorStop(1, 'rgba(4,10,24,0)');
    ctx.fillStyle = radG;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, w * 0.44, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = glowCol + '66';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 28, w * 0.30, w * 0.085, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const kind = String(spec.kind || 'core').toLowerCase();
    const bid = String(spec.bodyId || '').toLowerCase();

    ctx.save();
    ctx.translate(cx, cy + bob);

    if (kind === 'ice' || bid === 'enceladus' || bid === 'europa' || bid === 'triton' || bid === 'pluto') {
      // Translucent faceted cryo-ice crystal shard cluster (Enceladus / Europa / Pluto)
      const shards = [
        { x: -16, y: 10, w: 14, h: 42, tilt: -0.26, a: 0.82 },
        { x: 16,  y: 12, w: 13, h: 38, tilt: 0.28,  a: 0.78 },
        { x: 0,   y: 6,  w: 20, h: 62, tilt: Math.sin(phase) * 0.06, a: 0.96 }
      ];
      for (const sh of shards) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.tilt);
        const grad = ctx.createLinearGradient(-sh.w, -sh.h * 0.6, sh.w, sh.h * 0.4);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, baseCol);
        grad.addColorStop(0.8, accCol);
        grad.addColorStop(1, '#0c2744');
        ctx.globalAlpha = sh.a;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -sh.h * 0.72);
        ctx.lineTo(sh.w * 0.65, -sh.h * 0.22);
        ctx.lineTo(sh.w * 0.45, sh.h * 0.35);
        ctx.lineTo(-sh.w * 0.45, sh.h * 0.35);
        ctx.lineTo(-sh.w * 0.65, -sh.h * 0.22);
        ctx.closePath();
        ctx.fill();
        // Crisp internal facet specular edge
        ctx.strokeStyle = '#ffffffcc';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -sh.h * 0.72);
        ctx.lineTo(0, sh.h * 0.35);
        ctx.strokeStyle = 'rgba(255,255,255,0.48)';
        ctx.stroke();
        ctx.restore();
      }
    } else if (kind === 'lava' || bid === 'io' || bid === 'venus') {
      // Glowing Io Volcanic Sulfur Crystal Geode / Basalt Magma Core
      const spikes = [
        { x: -18, y: 8,  r: 14, h: 34, rot: -0.42 },
        { x: 18,  y: 10, r: 13, h: 32, rot: 0.44 },
        { x: -6,  y: 2,  r: 16, h: 48, rot: -0.10 },
        { x: 8,   y: 5,  r: 15, h: 44, rot: 0.16 }
      ];
      // Dark volcanic basalt host matrix at base
      const rockG = ctx.createRadialGradient(-6, 12, 4, 0, 14, 30);
      rockG.addColorStop(0, '#5a3d2e');
      rockG.addColorStop(1, '#1c1412');
      ctx.fillStyle = rockG;
      ctx.beginPath();
      ctx.ellipse(0, 16, 30, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const sp of spikes) {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot + Math.sin(phase * 1.4) * 0.03);
        const cg = ctx.createLinearGradient(0, -sp.h, 0, 12);
        cg.addColorStop(0, '#fff7b0');
        cg.addColorStop(0.42, baseCol);
        cg.addColorStop(0.82, accCol);
        cg.addColorStop(1, '#4a1b08');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(0, -sp.h);
        ctx.lineTo(sp.r * 0.72, -sp.h * 0.34);
        ctx.lineTo(sp.r * 0.52, 12);
        ctx.lineTo(-sp.r * 0.52, 12);
        ctx.lineTo(-sp.r * 0.72, -sp.h * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 245, 180, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    } else if (kind === 'methane' || bid === 'titan' || bid === 'jupiter' || bid === 'neptune') {
      // Glowing Cryo-Hydrocarbon / Atmospheric Containment Orb
      const orbR = 26;
      const g = ctx.createRadialGradient(-9, -10, 3, 0, 0, orbR);
      g.addColorStop(0, '#fff4d4');
      g.addColorStop(0.38, baseCol);
      g.addColorStop(0.82, accCol);
      g.addColorStop(1, '#0c182c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -2, orbR, 0, Math.PI * 2);
      ctx.fill();
      // Tilted containment gimbal ring
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -2, orbR + 10, 11, Math.sin(phase * 0.8) * 0.35 - 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.ellipse(-9, -12, 6, 3.2, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Precision-Drilled 3D Stratigraphy Geological Rock Core Capsule (Martian Basalt, Lunar Anorthosite, etc.)
      const strata = (typeof WORLD_STRATA !== 'undefined' && WORLD_STRATA?.[bid]) || [
        ['Upper', baseCol], ['Mid', accCol], ['Lower', baseCol], ['Bedrock', '#3a4252']
      ];
      const cw = 32, ch = 64, topY = -34;
      ctx.save();
      ctx.rotate(Math.sin(phase * 0.9) * 0.08 - 0.14);
      const bandH = ch / strata.length;
      for (let i = 0; i < strata.length; i++) {
        const y0 = topY + i * bandH;
        const col = strata[i][1] || baseCol;
        ctx.fillStyle = col;
        ctx.fillRect(-cw * 0.5, y0, cw, bandH + 0.6);
      }
      // 3D cylindrical specular shading overlay
      const cylG = ctx.createLinearGradient(-cw * 0.5, 0, cw * 0.5, 0);
      cylG.addColorStop(0, 'rgba(0,0,0,0.42)');
      cylG.addColorStop(0.28, 'rgba(255,255,255,0.28)');
      cylG.addColorStop(0.58, 'rgba(0,0,0,0.05)');
      cylG.addColorStop(1, 'rgba(0,0,0,0.52)');
      ctx.fillStyle = cylG;
      ctx.fillRect(-cw * 0.5, topY, cw, ch);
      // Top & bottom metallic core-tube endcaps
      ctx.fillStyle = '#d4e2f2';
      ctx.beginPath(); ctx.ellipse(0, topY, cw * 0.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.ellipse(0, topY + ch, cw * 0.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-cw * 0.5 - 3, topY - 4, cw + 6, ch + 8);
      ctx.restore();
    }

    // Orbiting micro-sparkle motes
    for (let i = 0; i < 4; i++) {
      const a = phase * 1.6 + i * (Math.PI * 0.5);
      const sx = Math.cos(a) * 38;
      const sy = Math.sin(a) * 18 - 4;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : glowCol;
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(phase * 3.5 + i);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _warpToTourStop(bodyId, tourTitle) {
    const el = $('station-modal');
    this._stopGalleryAnim();
    if (typeof V5Learning !== 'undefined') V5Learning?.stopGoldenAudio?.();
    if (el) el.classList.add('hidden');
    this.exitFlyby(true);
    const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bodyId) : { name: bodyId };
    if (typeof G !== 'undefined' && G.state === 'run') {
      if (typeof beginWarpTo === 'function') {
        beginWarpTo({ kind: 'world', id: bodyId }, { autoLand: false, autoOrbit: true });
      } else if (typeof flyAutopilotToWorld === 'function') {
        flyAutopilotToWorld(bodyId);
      } else if (typeof warpToWorld === 'function') {
        warpToWorld(bodyId, false);
      }
      if (typeof showBanner === 'function') {
        showBanner(`🧭 <b>${esc(tourTitle)}</b> · Engaging warp to next stop: <b>${esc(meta.name)}</b>!`, 3.6);
      }
    }
  }

  openMuseum(initialTab = null) {
    const el = $('station-modal');
    if (!el) return;
    this._ensureMuseumStyle();
    this._stopGalleryAnim();
    if (initialTab && ['overview', 'gallery', 'tours'].includes(initialTab)) {
      this._museumTab = initialTab;
    }
    const tab = this._museumTab || 'overview';
    const sc = this.getScore();
    const unlocked = this.syncProgress();
    const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
    const missions = typeof HISTORICAL_MISSIONS !== 'undefined' ? HISTORICAL_MISSIONS : [];
    const launched = SAVE.launchedMissions || {};
    const cores = Object.keys(SAVE.coresDrilled || {});
    const clips = typeof GOLDEN_RECORD_CLIPS !== 'undefined' ? GOLDEN_RECORD_CLIPS : [];
    const mastery = SAVE.trackMastery || {};
    const tracks = typeof KNOWLEDGE_TRACKS !== 'undefined' ? KNOWLEDGE_TRACKS : [];
    const masteredCnt = tracks.filter(tr => Number(mastery[tr.id] || 0) >= 3).length;

    const specimens = prog?.getSpecimens?.() || [];
    const tours = prog?.getGrandTours?.() || [];
    const toursDone = tours.filter(t => t.completed).length;
    const gadgets = prog?.getGadgets?.() || [];

    // Collect visited / surveyed world mastery badges (plus key worlds for inspiration)
    const masteryWorlds = [];
    const seenM = new Set();
    const candidateIds = [
      ...Object.keys(SAVE.worldStamps || {}),
      ...Object.keys(SAVE.scannedLandmarks || {}),
      ...Object.keys(SAVE.coresDrilled || {}),
      ...Object.keys(SAVE.relays || {}),
      'mars', 'moon', 'europa', 'enceladus', 'jupiter', 'saturn', 'titan', 'io'
    ];
    for (const bid of candidateIds) {
      if (!bid || seenM.has(bid)) continue;
      seenM.add(bid);
      const wm = prog?.getWorldMastery?.(bid);
      if (wm && (wm.pct > 0 || masteryWorlds.length < 6)) masteryWorlds.push(wm);
    }
    masteryWorlds.sort((a, b) => (b.pct - a.pct) || a.worldName.localeCompare(b.worldName));

    let bodyHtml = '';
    if (tab === 'overview') {
      bodyHtml = `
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
      `;
    } else if (tab === 'gallery') {
      const previewLocked = [
        { bodyId: 'mars',      worldName: 'Mars',      kind: 'basalt', name: 'Martian Ferric Basalt Core',    mineral: 'Drill or scan Mars',      color: '#c95c34', accent: '#9cd3eb', glow: '#ff8c5a', scienceNote: 'Use ⛏ Core Drill or discover landmarks on Mars to archive this sample.' },
        { bodyId: 'enceladus', worldName: 'Enceladus', kind: 'ice',    name: 'Enceladus Cryo-Plume Ice Shard', mineral: 'Drill or scan Enceladus', color: '#e8f7ff', accent: '#38bdf8', glow: '#7ef6ff', scienceNote: 'Collect cryo-plume silica water ice from Saturn’s geyser moon.' },
        { bodyId: 'io',        worldName: 'Io',        kind: 'lava',   name: 'Io Volcanic Sulfur Crystal',     mineral: 'Drill or scan Io',        color: '#e6c63d', accent: '#ff5a1f', glow: '#ffd24a', scienceNote: 'Harvest radiant sulfur crystals from Jupiter’s volcanic inner moon.' }
      ];
      bodyHtml = `
        <div class="v5-sec-h">Grand Tour Trophy Badges (${toursDone}/${tours.length} Earned)</div>
        <div class="v12-trophy-grid">
          ${tours.map(tr => `
            <div class="v12-trophy-card ${tr.completed ? 'earned' : ''}">
              <div class="v12-trophy-ico">${tr.trophy.icon}</div>
              <b>${esc(tr.trophy.name)}</b>
              <small>${esc(tr.trophy.desc)}</small>
              <em>${tr.completed ? '★ EARNED' : `${tr.doneCount}/${tr.totalCount} STOPS (${tr.pct}%)`}</em>
            </div>
          `).join('')}
        </div>

        <div class="v5-sec-h">Physical Specimen Vault (${specimens.length} Archived · Procedural 3D Mineral Display)</div>
        <div class="v12-spec-grid">
          ${specimens.length
            ? specimens.map((sp, i) => `
                <div class="v12-spec-card">
                  <div class="v12-spec-stage">
                    <canvas width="140" height="140" class="v12-spec-cv" data-sp-idx="${i}"></canvas>
                    <span class="v12-spec-origin">${esc(sp.worldName)}</span>
                    <span class="v12-spec-kind">${esc(sp.kind)}</span>
                  </div>
                  <h4>${esc(sp.name)}</h4>
                  <div class="v12-spec-min">${esc(sp.mineral)}</div>
                  <p class="v12-spec-note">${esc(sp.scienceNote)}</p>
                </div>
              `).join('')
            : previewLocked.map((sp, i) => `
                <div class="v12-spec-card locked">
                  <div class="v12-spec-stage">
                    <canvas width="140" height="140" class="v12-spec-cv" data-sp-lock="${i}"></canvas>
                    <span class="v12-spec-origin">🔒 ${esc(sp.worldName)}</span>
                    <span class="v12-spec-kind">${esc(sp.kind)}</span>
                  </div>
                  <h4>${esc(sp.name)}</h4>
                  <div class="v12-spec-min">${esc(sp.mineral)}</div>
                  <p class="v12-spec-note">${esc(sp.scienceNote)}</p>
                </div>
              `).join('')}
        </div>

        <div class="v5-sec-h">Per-World 100% Survey Mastery Emblems</div>
        <div class="v12-mast-grid">
          ${masteryWorlds.slice(0, 14).map(wm => `
            <span class="v12-mast-chip ${wm.mastered ? 'done' : ''}" title="${esc(wm.worldName)} · Landmarks ${wm.landmarksDone}/${wm.landmarksTotal}${wm.drilled ? ' · Core Drilled' : ''}${wm.relayDeployed ? ' · Orbital Relay' : ''}">
              <span>${wm.emblem}</span>
              <span>${esc(wm.mastered ? wm.title : wm.worldName)}</span>
              <b>${wm.pct}%${wm.mastered ? ' ★' : ''}</b>
            </span>
          `).join('')}
        </div>
      `;
    } else if (tab === 'tours') {
      bodyHtml = `
        <div class="v5-sec-h">Grand Tour Contracts (${toursDone}/${tours.length} Completed · Auto-Tracked on Arrival &amp; Discovery)</div>
        <div class="v12-tour-list">
          ${tours.map(tr => {
            const nextMeta = tr.nextStopName || tr.nextStop;
            return `
              <div class="v12-tour-card ${tr.completed ? 'done' : ''}">
                <div class="v12-tour-top">
                  <div class="v12-tour-title">
                    <span class="v12-tour-ico">${tr.icon}</span>
                    <div>
                      <h4>${esc(tr.title)}</h4>
                      <small>${esc(tr.subtitle)}</small>
                    </div>
                  </div>
                  <div class="v12-tour-rew">
                    <div>+${tr.rewardCrystals} ◆</div>
                    <span>+${tr.rewardXP} XP</span>
                  </div>
                </div>
                <div class="v12-tour-bar"><i style="width:${tr.pct}%"></i></div>
                <div class="v12-tour-stops">
                  ${tr.stops.map((st, idx) => {
                    const isNext = !tr.completed && st.bodyId === tr.nextStop;
                    return `${idx > 0 ? '<span class="v12-stop-arr">→</span>' : ''}<span class="v12-stop ${st.done ? 'done' : (isNext ? 'next' : '')}">${st.done ? '✓ ' : (isNext ? '◎ ' : '')}${esc(st.name)}</span>`;
                  }).join('')}
                </div>
                <div class="v12-tour-foot">
                  <span class="v12-tour-trp">${tr.trophy.icon} ${esc(tr.trophy.name)} · <b>${tr.pct}%</b></span>
                  <button type="button" class="v12-warp-btn" data-warp-stop="${esc(tr.nextStop)}" data-tour-title="${esc(tr.title)}">
                    ${tr.completed ? `🚀 Revisit ${esc(nextMeta)}` : `🚀 Warp to Next Stop: ${esc(nextMeta)}`}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="v5-sec-h">Explorer Field Gadgets (Phase 2 · Unlock with ◆ or Rank Level)</div>
        <div class="v12-gadget-row">
          ${gadgets.map(g => `
            <div class="v12-gd-mini ${g.owned ? 'owned' : ''}">
              <div class="v12-gd-mini-h"><b>${g.icon} ${esc(g.shortName)}</b><span>${g.owned ? '✓ ACTIVE' : `Lv.${g.unlockLevel} / ◆${g.cost}`}</span></div>
              <small>${esc(g.desc)}</small>
              <button type="button" class="v12-st-buy-gd" data-gid="${esc(g.id)}" ${g.owned ? 'disabled' : ''}>
                ${g.owned ? `Equipped (${esc(g.hotkey)})` : `Unlock ◆ ${g.cost}`}
              </button>
            </div>
          `).join('')}
        </div>
      `;
    }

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
        <span><b>${specimens.length}</b> Specimens</span>
        <span><b>${toursDone}/${tours.length}</b> Grand Tours</span>
        <span><b>${sc.total}</b> Build Pts</span>
      </div>
      <div class="v12-st-tabs" role="tablist">
        <button type="button" class="v12-st-tab ${tab === 'overview' ? 'on' : ''}" data-st-tab="overview" role="tab">🏛 Station Modules <em>${unlocked}/${STATION_MODULES.length}</em></button>
        <button type="button" class="v12-st-tab ${tab === 'gallery' ? 'on' : ''}" data-st-tab="gallery" role="tab">💎 Trophy &amp; Specimen Gallery <em>${specimens.length}</em></button>
        <button type="button" class="v12-st-tab ${tab === 'tours' ? 'on' : ''}" data-st-tab="tours" role="tab">🧭 Grand Tour Contracts <em>${toursDone}/${tours.length}</em></button>
      </div>
      <div id="v12-st-body">${bodyHtml}</div>
    </div>`;

    el.classList.remove('hidden');
    $('stm-close').onclick = () => { this._stopGalleryAnim(); V5Learning?.stopGoldenAudio(); el.classList.add('hidden'); };
    $('stm-visit').onclick = () => { this._stopGalleryAnim(); el.classList.add('hidden'); this.flyCameraClose(); };
    el.querySelectorAll('.v12-st-tab').forEach(b => b.addEventListener('click', () => {
      this._museumTab = b.dataset.stTab;
      audio?.tick?.();
      this.openMuseum(this._museumTab);
    }));
    el.querySelectorAll('.v5-gr-btn').forEach(b => b.addEventListener('click', () => {
      const cl = clips.find(x => x.id === b.dataset.clip);
      if (cl) V5Learning?.playGoldenClip(cl);
    }));
    el.querySelectorAll('.v12-warp-btn').forEach(b => b.addEventListener('click', () => {
      const stopId = b.dataset.warpStop;
      const tourTitle = b.dataset.tourTitle || 'Grand Tour';
      if (stopId) this._warpToTourStop(stopId, tourTitle);
    }));
    el.querySelectorAll('.v12-st-buy-gd').forEach(b => b.addEventListener('click', () => {
      const res = prog?.buyGadget?.(b.dataset.gid);
      if (res?.ok) {
        this.openMuseum('tours');
      } else {
        audio?.boop?.();
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      }
    }));

    // Render & gently animate procedural 3D specimen canvases while Gallery tab is open
    if (tab === 'gallery') {
      const previewLocked = [
        { bodyId: 'mars',      kind: 'basalt', color: '#c95c34', accent: '#9cd3eb', glow: '#ff8c5a' },
        { bodyId: 'enceladus', kind: 'ice',    color: '#e8f7ff', accent: '#38bdf8', glow: '#7ef6ff' },
        { bodyId: 'io',        kind: 'lava',   color: '#e6c63d', accent: '#ff5a1f', glow: '#ffd24a' }
      ];
      const cvs = Array.from(el.querySelectorAll('.v12-spec-cv'));
      const pairs = cvs.map(cv => {
        const sp = cv.dataset.spIdx !== undefined
          ? specimens[Number(cv.dataset.spIdx)]
          : previewLocked[Number(cv.dataset.spLock)];
        return { cv, sp };
      }).filter(p => p.sp);
      let phase = 0;
      const renderAll = () => {
        for (let i = 0; i < pairs.length; i++) {
          this._drawSpecimenCanvas(pairs[i].cv, pairs[i].sp, phase + i * 0.9);
        }
      };
      renderAll();
      const reduced = !!(typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion)
        || !!(typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.());
      if (!reduced && pairs.length && typeof requestAnimationFrame === 'function') {
        const tick = () => {
          if (el.classList.contains('hidden') || this._museumTab !== 'gallery') { this._galleryRaf = 0; return; }
          phase += 0.024;
          renderAll();
          this._galleryRaf = requestAnimationFrame(tick);
        };
        this._galleryRaf = requestAnimationFrame(tick);
      }
    }
  }
}
