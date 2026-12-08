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
    this.orbitAngle = 1.92;
    this.orbitDist = 5.95;
    this.orbitElev = 1.35;
    this.worldPos = new THREE.Vector3();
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

    // Scale generously so solar wings & rotating centrifuge ring shine beside Earth
    const s = 0.56;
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
    const earth = this.world.bodies.get('earth');
    if (!earth) return;
    this.orbitAngle += dt * 0.16;
    const x = earth.worldPos.x + Math.cos(this.orbitAngle) * this.orbitDist;
    const y = earth.worldPos.y + Math.sin(this.orbitAngle * 1.0) * this.orbitElev;
    const z = earth.worldPos.z + Math.sin(this.orbitAngle) * this.orbitDist;
    this.root.position.set(x, y, z);
    this.worldPos.set(x, y, z);
    this.root.lookAt(earth.worldPos);
    if (this.ringMesh?.visible) this.ringMesh.rotation.x = t * 0.55;
    if (this.dishMesh?.visible) this.dishMesh.rotation.z = Math.sin(t * 0.4) * 0.25;
  }

  flyCameraClose() {
    const earth = this.world.bodies.get('earth');
    if (!earth) return;
    this.syncProgress();
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    resetTransient();
    G.phase = 'roam';
    const wp = this.worldPos.clone();
    const out = wp.clone().sub(earth.worldPos).normalize();
    const tang = new THREE.Vector3(-out.z, 0.15, out.x).normalize();
    // Place ship calmly to the lower-left side so the full 6-module station shines unobstructed against Earth!
    G.pos.copy(wp).addScaledVector(out, 4.2).addScaledVector(tang, -4.6);
    G.alt = G.pos.y;
    G.heading = Math.atan2(wp.x - G.pos.x, wp.z - G.pos.z) + 0.35;
    ship.root.position.copy(G.pos);
    ship.root.rotation.set(0, G.heading, 0);
    frameSpaceCameraOn(wp, 10.5, 0.22, -0.35);
    G.camReady = false;
    updateControlVisibility();
    showBanner(`<b>Earth Orbital Station</b> · ${this.getUnlockedCount()}/${STATION_MODULES.length} modules online`, 3.5);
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
