// ============================================================================
// 14-v5-surface-tools.js — 4-Tool EVA Science Wheel & "What If?" Lab
//   1: Scanner (default landmark resonance lock)
//   2: Core Drill (extracts real 4-layer world stratigraphy column + crystals)
//   3: Seismic Thumper (expanding 3D shockwave + SVG interior cutaway card)
//   4: Aerial Scout Drone (Ingenuity on Mars, Dragonfly on Titan, micro-drone)
//   Lab: Live 3D Hammer vs. Feather drop in true world gravity/drag +
//        Web Audio "Hear Sound on This World" atmospheric filter!
// ============================================================================

const WORLD_STRATA = {
  earth:   [['Humus & Loam Soil', '#4d3b27', '0–2 m'], ['Sedimentary Sandstone', '#b89462', '2–18 m'], ['Granite Continental Crust', '#7d7f86', '18–40 m'], ['Ancient Basalt Bedrock', '#3a3f4a', '40+ m']],
  moon:    [['Electrostatic Regolith Dust', '#b8bdc6', '0–1 m'], ['Impact Breccia Glass', '#8d929c', '1–12 m'], ['Anorthosite Highland Rock', '#d1d5de', '12–35 m'], ['Mare Flood Basalt', '#484c56', '35+ m']],
  mars:    [['Iron-Oxide Ferric Dust', '#c95c34', '0–0.8 m'], ['Ancient Clay & Sulfate Silt', '#a8704c', '0.8–9 m'], ['Subsurface Water-Ice Lens', '#9cd3eb', '9–22 m'], ['Volcanic Olivine Basalt', '#4c3832', '22+ m']],
  mercury: [['Space-Weathered Silicate Dust', '#8c8882', '0–2 m'], ['Dark Graphite-Rich Crust', '#4e4d4b', '2–15 m'], ['Sulfur-Rich Impact Melt', '#a69d74', '15–32 m'], ['Dense Iron-Silicate Mantle', '#5c5550', '32+ m']],
  venus:   [['Hot Basaltic Ash', '#8c6239', '0–1 m'], ['Pyrite-Frost Volcanic Crust', '#b5924f', '1–14 m'], ['Solidified Flood Lava', '#543522', '14–38 m'], ['Deformed Tessera Rock', '#3c261b', '38+ m']],
  europa:  [['Radiation-Sintered Frost', '#eaf6ff', '0–0.5 m'], ['Reddish Hydrated Salts', '#a86f54', '0.5–8 m'], ['Brittle Water-Ice Shell', '#8ecae6', '8–28 m'], ['Warm Convecting Ice / Ocean', '#2a6f97', '28+ m']],
  titan:   [['Orange Tholin Organic Haze', '#c98838', '0–1 m'], ['Frozen Hydrocarbon Dunes', '#8a5524', '1–11 m'], ['Water-Ice "Bedrock" Cobbles', '#a8c6d8', '11–30 m'], ['High-Pressure Ice VI / Ocean', '#2b5876', '30+ m']],
  pluto:   [['Frozen Nitrogen (N₂) Snow', '#e6dcd3', '0–2 m'], ['Methane & CO Frost Sheet', '#c4a894', '2–14 m'], ['Red Tholin Stained Glacier', '#8e4a3b', '14–28 m'], ['Rock-Hard Water-Ice Crust', '#789cb5', '28+ m']],
  ceres:   [['Carbon-Rich Clay Regolith', '#696c72', '0–1 m'], ['Bright Sodium Carbonate Salt', '#e6f2f5', '1–7 m'], ['Dirty Brine-Ice Matrix', '#6f8b9c', '7–25 m'], ['Hydrated Rocky Mantle', '#444850', '25+ m']],
  comet:   [['Fluffy Dark Organic Dust', '#383d46', '0–0.6 m'], ['Porous Water-Ice Grains', '#a2d2f0', '0.6–8 m'], ['Dry Ice (CO₂ / CO) Pockets', '#d6f0ff', '8–20 m'], ['Primordial Solar Nebula Core', '#4f5a6b', '20+ m']]
};
const DEFAULT_STRATA = [['Upper Cryo / Cloud Condensate', '#8bb6da', '0–4 m'], ['Ammonia / Methane Ice Layer', '#6089b0', '4–18 m'], ['Volatile Molecular Envelope', '#3a5d85', '18–45 m'], ['Deep High-Pressure Matrix', '#1d3252', '45+ m']];

const WORLD_INTERIORS = {
  earth:   [{ r: 100, c: '#3b82c4', n: 'Crust & Oceans' }, { r: 88, c: '#c95628', n: 'Silicate Mantle' }, { r: 54, c: '#f59e0b', n: 'Liquid Outer Core' }, { r: 24, c: '#fef08a', n: 'Solid Fe-Ni Core' }],
  mars:    [{ r: 100, c: '#c95c34', n: 'Thick Basalt Crust' }, { r: 86, c: '#8f3a1e', n: 'Silicate Mantle' }, { r: 49, c: '#f59e0b', n: 'Liquid Fe-S Core' }],
  moon:    [{ r: 100, c: '#b8bdc6', n: 'Anorthosite Crust' }, { r: 86, c: '#707580', n: 'Olivine Mantle' }, { r: 25, c: '#f59e0b', n: 'Small Fe Core' }],
  mercury: [{ r: 100, c: '#8c8882', n: 'Thin Silicate Crust' }, { r: 88, c: '#6e5c4f', n: 'Thin Mantle' }, { r: 80, c: '#facc15', n: 'Giant Fe Core (85%!)' }],
  europa:  [{ r: 100, c: '#d8f0ff', n: 'Ice Shell (~20 km)' }, { r: 87, c: '#0ea5e9', n: 'Global Salty Ocean' }, { r: 66, c: '#6b7280', n: 'Rocky Mantle' }, { r: 30, c: '#d97706', n: 'Metallic Core' }],
  jupiter: [{ r: 100, c: '#d9a878', n: 'H₂/He Cloud Layer' }, { r: 82, c: '#60a5fa', n: 'Liquid Molecular H₂' }, { r: 64, c: '#a78bfa', n: 'Metallic Hydrogen' }, { r: 22, c: '#fde68a', n: 'Fuzzy Rock-Ice Core' }],
  saturn:  [{ r: 100, c: '#e8d094', n: 'H₂/He Atmosphere' }, { r: 78, c: '#93c5fd', n: 'Liquid Hydrogen' }, { r: 52, c: '#818cf8', n: 'Metallic Hydrogen' }, { r: 26, c: '#fde68a', n: 'Diffuse Dense Core' }],
  titan:   [{ r: 100, c: '#d4943e', n: 'Hydrocarbon Haze & Ice' }, { r: 85, c: '#0284c7', n: 'Subsurface Water Ocean' }, { r: 68, c: '#7dd3fc', n: 'High-Pressure Ice VI' }, { r: 52, c: '#57534e', n: 'Hydrated Rock Core' }],
  sun:     [{ r: 100, c: '#fb923c', n: 'Convection Zone' }, { r: 70, c: '#facc15', n: 'Radiative Zone' }, { r: 28, c: '#ffffff', n: '15M°C Fusion Core' }]
};
const DEFAULT_INTERIOR = [{ r: 100, c: '#94a3b8', n: 'Outer Ice/Rock Crust' }, { r: 76, c: '#38bdf8', n: 'Mantle / Volatile Ice' }, { r: 42, c: '#f59e0b', n: 'Rocky-Metallic Core' }];

// Atmospheric physics for Hammer vs. Feather & Sound filter
const WORLD_ATMO_LAB = {
  earth:   { g: 9.81, drag: 0.85, sound: 'lowpass', freq: 12000, vol: 0.16, note: 'Crisp nitrogen-oxygen air carries full bright sound; air drag slows the feather gently.' },
  moon:    { g: 1.62, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Total vacuum! Zero air drag means hammer & feather hit at the EXACT same instant — and total silence.' },
  mercury: { g: 3.70, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Airless world! Identical free-fall acceleration and silent skies outside your helmet radio.' },
  mars:    { g: 3.72, drag: 0.05, sound: 'lowpass', freq: 720,   vol: 0.09, note: 'Thin CO₂ air (0.6% Earth) barely slows the feather and muffles treble — sounds feel quiet and deep!' },
  venus:   { g: 8.87, drag: 2.80, sound: 'lowpass', freq: 420,   vol: 0.22, note: 'Crushing 92-bar CO₂ soup! The feather drifts like it’s underwater; voices sound thick and booming.' },
  titan:   { g: 1.35, drag: 2.10, sound: 'lowpass', freq: 580,   vol: 0.19, note: 'Dense chilly nitrogen air (1.45 bar) + tiny 0.14g lets the feather float in dramatic slow motion!' },
  europa:  { g: 1.31, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Near-vacuum icy surface — hammer and feather drop slowly in perfect lockstep!' },
  jupiter: { g: 24.8, drag: 1.40, sound: 'lowpass', freq: 2400,  vol: 0.20, note: 'Immense 2.5g hydrogen gravity snaps the hammer down fast; light H₂ raises pitch higher!' },
  saturn:  { g: 10.4, drag: 1.10, sound: 'lowpass', freq: 2600,  vol: 0.18, note: 'Hydrogen-rich clouds shift acoustics bright and airy while gravity feels almost Earth-like.' },
  pluto:   { g: 0.62, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Ultra-tiny 0.06g gravity! Both objects drift downward gracefully together in near-vacuum.' }
};

Object.assign(PlanetSurfaceWorld.prototype, {
  _buildV5Tools() {
    this.toolMode = 1; // 1=scanner, 2=drill, 3=seismic, 4=drone
    this.toolFxGroup = new THREE.Group();
    this.worldGroup.add(this.toolFxGroup);
    this.seismicWave = null;
    this.drillT = 0;
    this.dropExp = null;
    this.drone = null;
    this._renderToolBar();
    this._closeLabCard();
  },

  _exitV5Tools() {
    this.drone = null;
    this.seismicWave = null;
    this.dropExp = null;
    this.drillT = 0;
    $('eva-tools')?.classList.add('hidden');
    this._closeLabCard();
  },

  _closeLabCard() {
    $('eva-lab-card')?.classList.add('hidden');
  },

  setEvaTool(idx) {
    if (!this.active) return;
    const prev = this.toolMode;
    this.toolMode = clamp(idx, 1, 4);
    const map = { 1: 'scan', 2: 'drill', 3: 'seismic', 4: 'drone' };
    this.astronaut?.setTool?.(map[this.toolMode]);
    if (this.toolMode === 4) {
      if (this.rover?.active) this.toggleRover?.();
      this._launchScoutDrone();
    } else if (prev === 4 && this.drone?.active) {
      this.recallScoutDrone();
    }
    this._renderToolBar();
    audio?.tick();
  },

  useEvaTool() {
    if (!this.active) return;
    if (this.toolMode === 2) return this.triggerCoreDrill();
    if (this.toolMode === 3) return this.triggerSeismicThump();
    if (this.toolMode === 4) {
      if (this.drone?.active) this.recallScoutDrone();
      else this._launchScoutDrone();
      return true;
    }
    return false;
  },

  _renderToolBar() {
    const el = $('eva-tools');
    if (!el) return;
    if (!this.active || G.phase !== 'surface') { el.classList.add('hidden'); return; }
    const droneLbl = this.bodyId === 'mars' ? 'Ingenuity' : this.bodyId === 'titan' ? 'Dragonfly' : 'Drone';
    const items = [
      { id: 1, ic: '◎', nm: 'Scan' },
      { id: 2, ic: '⛏', nm: 'Drill' },
      { id: 3, ic: '〰', nm: 'Seismic' },
      { id: 4, ic: '✦', nm: droneLbl }
    ];
    el.innerHTML = items.map(it =>
      `<button type="button" class="eva-tb ${this.toolMode === it.id ? 'on' : ''}" data-t="${it.id}"><i>${it.id}</i><span>${it.ic} ${it.nm}</span></button>`
    ).join('') + `<button type="button" class="eva-tb lab" id="btn-eva-lab" title="Hammer vs Feather & Sound Lab (B)"><span>⚗ Lab</span></button>`;
    el.classList.remove('hidden');
    el.querySelectorAll('.eva-tb[data-t]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = Number(b.dataset.t);
      if (id === 2) { this.setEvaTool(2); this.triggerCoreDrill(); }
      else if (id === 3) { this.setEvaTool(3); this.triggerSeismicThump(); }
      else if (id === 4) { this.toolMode === 4 && this.drone?.active ? this.setEvaTool(1) : this.setEvaTool(4); }
      else this.setEvaTool(1);
    }));
    $('btn-eva-lab').onclick = e => { e.stopPropagation(); this.openPhysicsLab(); };
  },

  // --- Tool 2: Stratigraphy Core Drill -------------------------------------
  triggerCoreDrill() {
    if (!this.active) return;
    this.toolMode = 2;
    this.astronaut?.setTool?.('drill');
    this.drillT = 0.9;
    const fxPos = this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.8, 0.25, Math.cos(this.yaw) * 0.8));
    this.fx.burst(fxPos, { count: 28, speed: 4.5, size: 0.28, life: 0.65, colors: [this.spec.ground || 0xd98a4a, 0xffd166, 0xffffff] });
    audio?.tone(140, { type: 'sawtooth', dur: 0.35, vol: 0.1, slide: 95 });
    const layers = WORLD_STRATA[this.bodyId] || DEFAULT_STRATA;
    SAVE.coresDrilled = SAVE.coresDrilled || {};
    const first = !SAVE.coresDrilled[this.bodyId];
    SAVE.coresDrilled[this.bodyId] = true;
    if (first) {
      SAVE.crystals = (SAVE.crystals || 0) + 10;
      persistSave();
      updateHudReadouts();
      if (typeof orbitalStation !== 'undefined') orbitalStation?.syncProgress();
    }
    const meta = getBodyMeta(this.bodyId);
    const card = $('eva-lab-card');
    if (card) {
      card.innerHTML = `
        <div class="elc-h"><b>⛏ Core Sample · ${esc(meta.name)}</b>${first ? '<em class="elc-bon">+10 ◆ NEW</em>' : '<em>LOGGED</em>'}<button type="button" class="elc-x" id="elc-close">✕</button></div>
        <div class="elc-strata">${layers.map(([nm, col, dp]) =>
          `<div class="elc-layer"><i style="background:${col}"></i><span>${nm}</span><em>${dp}</em></div>`).join('')}
        </div>
        <small class="elc-sub">Archived in your Earth Orbital Station Museum.</small>`;
      card.classList.remove('hidden');
      $('elc-close').onclick = () => this._closeLabCard();
    }
    this._renderToolBar();
    return layers;
  },

  // --- Tool 3: Seismic Thumper & Interior Cutaway --------------------------
  triggerSeismicThump() {
    if (!this.active) return;
    this.toolMode = 3;
    this.astronaut?.setTool?.('seismic');
    this.camShakeY = 0.55;
    audio?.tone(68, { type: 'sine', dur: 0.55, vol: 0.22, slide: 32 });
    if (this.seismicWave) { this.toolFxGroup.remove(this.seismicWave.mesh); disposeTree(this.seismicWave.mesh); }
    const mat = new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 48), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(this.pos.x, this.pos.y + 0.18, this.pos.z);
    this.toolFxGroup.add(mesh);
    this.seismicWave = { mesh, mat, t: 0, dur: 1.5 };

    SAVE.seismicDone = SAVE.seismicDone || {};
    const first = !SAVE.seismicDone[this.bodyId];
    SAVE.seismicDone[this.bodyId] = true;
    if (first) { SAVE.crystals = (SAVE.crystals || 0) + 10; persistSave(); updateHudReadouts(); }

    const shells = WORLD_INTERIORS[this.bodyId] || DEFAULT_INTERIOR;
    const meta = getBodyMeta(this.bodyId);
    const svg = `<svg viewBox="0 0 110 110" class="elc-pie">${shells.map(s =>
      `<circle cx="55" cy="55" r="${(s.r * 0.48).toFixed(1)}" fill="${s.c}" stroke="rgba(4,10,20,0.6)" stroke-width="1"/>`).join('')}</svg>`;
    const card = $('eva-lab-card');
    if (card) {
      card.innerHTML = `
        <div class="elc-h"><b>〰 Seismic Cutaway · ${esc(meta.name)}</b>${first ? '<em class="elc-bon">+10 ◆ NEW</em>' : '<em>LOGGED</em>'}<button type="button" class="elc-x" id="elc-close">✕</button></div>
        <div class="elc-seis">${svg}<div class="elc-leg">${shells.map(s => `<div><i style="background:${s.c}"></i><span>${s.n}</span></div>`).join('')}</div></div>
        <small class="elc-sub">P-wave &amp; S-wave echoes reveal internal density shells!</small>`;
      card.classList.remove('hidden');
      $('elc-close').onclick = () => this._closeLabCard();
    }
    this._renderToolBar();
    return shells;
  },

  // --- Tool 4: Aerial Scout Drone (Ingenuity / Dragonfly / Hover Drone) ----
  _launchScoutDrone() {
    const isMars = this.bodyId === 'mars';
    const isTitan = this.bodyId === 'titan';
    if (!this.drone) {
      const grp = new THREE.Group();
      const bodyMat = sciFiMat(isMars ? 0xe5b74a : isTitan ? 0xe8edf5 : 0x6ee7ff, { roughness: 0.3, metalness: 0.6 });
      const dark = sciFiMat(0x1f2937, { roughness: 0.4, metalness: 0.7 });
      const hull = new THREE.Mesh(isTitan ? new THREE.BoxGeometry(0.9, 0.34, 1.35) : new THREE.BoxGeometry(0.46, 0.36, 0.46), bodyMat);
      grp.add(hull);
      const rotors = [];
      if (isTitan) {
        // Dragonfly quad-boom dual coaxial octocopter
        for (const [sx, sz] of [[-0.78,-0.55],[0.78,-0.55],[-0.78,0.55],[0.78,0.55]]) {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), dark);
          arm.rotation.z = Math.PI / 2; arm.position.set(sx * 0.5, 0.08, sz); grp.add(arm);
          const bl = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.09), dark);
          bl.position.set(sx, 0.22, sz); grp.add(bl); rotors.push(bl);
        }
      } else {
        // Ingenuity coaxial twin-rotor helicopter + solar cap
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.52, 8), dark);
        mast.position.y = 0.38; grp.add(mast);
        for (const ry of [0.36, 0.52]) {
          const bl = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.025, 0.11), dark);
          bl.position.y = ry; grp.add(bl); rotors.push(bl);
        }
        const solar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.42), sciFiMat(0x1e40af, { roughness: 0.2, metalness: 0.8 }));
        solar.position.y = 0.66; grp.add(solar);
      }
      // 4 carbon landing legs
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.62, 6), dark);
        leg.position.set(Math.cos(a) * 0.34, -0.28, Math.sin(a) * 0.34);
        leg.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
        grp.add(leg);
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4ad69a }));
      led.position.set(0, -0.02, 0.32); grp.add(led);
      this.toolFxGroup.add(grp);
      this.drone = {
        active: false, grp, rotors,
        name: isMars ? 'Ingenuity Helicopter' : isTitan ? 'Dragonfly Rotorcraft' : 'EVA Scout Drone',
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: this.yaw
      };
    }
    this.drone.active = true;
    this.drone.grp.visible = true;
    this.drone.pos.set(this.pos.x, this.pos.y + 4.2, this.pos.z);
    this.drone.vel.set(0, 0, 0);
    this.drone.yaw = this.yaw;
    showBanner(`<b>${this.drone.name} airborne!</b> · WASD fly · <b>Space / F</b> altitude · Press <b>1</b> to return to astronaut`, 3.6);
  },

  recallScoutDrone() {
    if (!this.drone) return;
    this.drone.active = false;
    this.drone.grp.visible = false;
    showBanner(`${this.drone.name} docked back to EVA pack.`, 1.8);
  },

  _updateScoutDrone(dt, t, input) {
    const dr = this.drone;
    const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
    const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
    const spd = input.jetpack ? 32 : 20;
    const gx = (fwdX * input.my + rgtX * input.mx) * spd;
    const gz = (fwdZ * input.my + rgtZ * input.mx) * spd;
    const gy = (input.climb || 0) * 14;
    dr.vel.x = damp(dr.vel.x, gx, 5.5, dt);
    dr.vel.z = damp(dr.vel.z, gz, 5.5, dt);
    dr.vel.y = damp(dr.vel.y, gy, 6.0, dt);
    dr.pos.x = clamp(dr.pos.x + dr.vel.x * dt, -118, 118);
    dr.pos.z = clamp(dr.pos.z + dr.vel.z * dt, -118, 118);
    const minY = this.getHeight(dr.pos.x, dr.pos.z) + 1.8;
    dr.pos.y = clamp(dr.pos.y + dr.vel.y * dt, minY, minY + 42);
    const hSpd = Math.hypot(dr.vel.x, dr.vel.z);
    if (hSpd > 0.8) dr.yaw = Math.atan2(dr.vel.x, dr.vel.z);
    dr.grp.position.set(dr.pos.x, dr.pos.y + Math.sin(t * 4.2) * 0.14, dr.pos.z);
    dr.grp.rotation.set(clamp(hSpd * 0.015, 0, 0.28), dr.yaw, clamp(-input.mx * 0.18, -0.25, 0.25));
    dr.rotors.forEach((r, i) => { r.rotation.y += (i % 2 ? -1 : 1) * dt * 36; });
    this.astronaut?.update(t, 'idle', { dt, grounded: true, speed: 0, lookTarget: dr.pos });
  },

  _updateDroneCamera(camera, dt) {
    const dr = this.drone;
    const dist = 7.6, pitch = clamp(this.camPitch, 0.12, 0.85);
    const gx = dr.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist;
    const gy = dr.pos.y + 1.6 + Math.sin(pitch) * dist;
    const gz = dr.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist;
    this.camPos.x = damp(this.camPos.x, gx, 9, dt);
    this.camPos.y = damp(this.camPos.y, Math.max(gy, this.getHeight(gx, gz) + 1.5), 9, dt);
    this.camPos.z = damp(this.camPos.z, gz, 9, dt);
    this.camLook.lerp(dr.pos, clamp(dt * 12, 0, 1));
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  },

  // --- "What If?" Physics & Sound Lab (Live 3D Hammer vs Feather!) ---------
  openPhysicsLab() {
    if (!this.active) return;
    const meta = getBodyMeta(this.bodyId);
    const cfg = WORLD_ATMO_LAB[this.bodyId] || { g: Math.max(0.5, numOf(meta.gravity) * 9.81 || 2.5), drag: 0.02, sound: 'vacuum', freq: 200, vol: 0, note: 'Thin or airless world — gravity accelerates every mass nearly equally!' };
    const card = $('eva-lab-card');
    if (!card) return;
    card.innerHTML = `
      <div class="elc-h"><b>⚗ Physics &amp; Sound Lab · ${esc(meta.name)}</b><button type="button" class="elc-x" id="elc-close">✕</button></div>
      <div class="elc-stats"><span>Gravity: <b>${cfg.g.toFixed(2)} m/s²</b></span><span>Air Drag: <b>${cfg.drag === 0 ? 'VACUUM' : cfg.drag.toFixed(2)}</b></span></div>
      <div class="elc-note">${cfg.note}</div>
      <div class="elc-btns">
        <button type="button" class="ap-btn land" id="btn-drop-hf">🔨🪶 Drop Hammer &amp; Feather</button>
        <button type="button" class="ap-btn" id="btn-hear-world">🔊 Hear Sound Here</button>
      </div>
      <div class="elc-res" id="elc-drop-res">Ready — drops in 3D right beside your astronaut!</div>`;
    card.classList.remove('hidden');
    $('elc-close').onclick = () => this._closeLabCard();
    $('btn-drop-hf').onclick = () => this.startHammerFeatherDrop(cfg);
    $('btn-hear-world').onclick = () => this.playWorldSoundDemo(cfg);
  },

  startHammerFeatherDrop(cfg) {
    if (this.dropExp) { this.toolFxGroup.remove(this.dropExp.grp); disposeTree(this.dropExp.grp); }
    const grp = new THREE.Group();
    const ox = this.pos.x + Math.sin(this.yaw) * 2.8, oz = this.pos.z + Math.cos(this.yaw) * 2.8;
    const gy = this.getHeight(ox, oz);
    // 3D Hammer (handle + metallic head)
    const ham = new THREE.Group();
    ham.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), sciFiMat(0xb45309)));
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.16), sciFiMat(0xd1d5db, { metalness: 0.85, roughness: 0.25 }));
    head.position.y = 0.28; ham.add(head);
    ham.position.set(-0.6, 5.2, 0);
    // 3D Feather (glowing white aerodynamic vane)
    const fea = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.56), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    fea.position.set(0.6, 5.2, 0);
    grp.add(ham, fea);
    grp.position.set(ox, gy, oz);
    this.toolFxGroup.add(grp);
    this.dropExp = { grp, ham, fea, hy: 5.2, fy: 5.2, hv: 0, fv: 0, ht: null, ft: null, t: 0, cfg, life: 6.5 };
    const r = $('elc-drop-res');
    if (r) r.textContent = 'Dropping from 5.2 m…';
  },

  playWorldSoundDemo(cfg) {
    try {
      audio.unlock();
      const ctx = audio.ctx;
      const r = $('elc-drop-res');
      if (cfg.sound === 'vacuum') {
        if (r) r.innerHTML = '🔇 <b>Total silence!</b> Sound needs air molecules to vibrate — astronauts talk via radio.';
        return;
      }
      if (!ctx || audio.muted) return;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = cfg.freq;
      flt.connect(audio.master || ctx.destination);
      const pitchShift = (this.bodyId === 'jupiter' || this.bodyId === 'saturn') ? 1.38 : this.bodyId === 'venus' ? 0.72 : 1.0;
      const now = ctx.currentTime + 0.03;
      [261.6, 329.6, 392.0, 523.25].forEach((f, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f * pitchShift;
        g.gain.setValueAtTime(0.0001, now + i * 0.16);
        g.gain.linearRampToValueAtTime(cfg.vol, now + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.45);
        osc.connect(g); g.connect(flt);
        osc.start(now + i * 0.16); osc.stop(now + i * 0.16 + 0.48);
      });
      if (r) r.innerHTML = `🔊 Playing C-major chord filtered through <b>${esc(getBodyMeta(this.bodyId).name)}</b>’s atmosphere (cutoff ${cfg.freq} Hz)!`;
    } catch {}
  },

  _updateV5Tools(dt, t) {
    if (this.seismicWave) {
      const sw = this.seismicWave;
      sw.t += dt;
      const u = sw.t / sw.dur;
      if (u >= 1) { this.toolFxGroup.remove(sw.mesh); disposeTree(sw.mesh); this.seismicWave = null; }
      else { sw.mesh.scale.setScalar(1 + u * 26); sw.mat.opacity = (1 - u) * 0.85; }
    }
    if (this.dropExp) {
      const ex = this.dropExp;
      ex.t += dt;
      const g = ex.cfg.g;
      if (ex.ht === null) {
        ex.hv += g * dt;
        ex.hy -= ex.hv * dt;
        if (ex.hy <= 0.15) { ex.hy = 0.15; ex.ht = ex.t; audio?.tick(); }
        ex.ham.position.y = ex.hy;
      }
      if (ex.ft === null) {
        const drag = ex.cfg.drag;
        ex.fv += (g - drag * ex.fv * 2.2) * dt;
        ex.fy -= ex.fv * dt;
        if (ex.fy <= 0.08) { ex.fy = 0.08; ex.ft = ex.t; }
        ex.fea.position.set(0.6 + (drag > 0.02 ? Math.sin(ex.t * 4.5) * 0.28 : 0), ex.fy, 0);
        ex.fea.rotation.z = drag > 0.02 ? Math.sin(ex.t * 4.5) * 0.45 : 0;
      }
      if (ex.ht !== null && ex.ft !== null) {
        const res = $('elc-drop-res');
        const diff = Math.abs(ex.ft - ex.ht);
        if (res && !ex.reported) {
          ex.reported = true;
          res.innerHTML = diff < 0.04
            ? `🔨 <b>${ex.ht.toFixed(2)}s</b> vs 🪶 <b>${ex.ft.toFixed(2)}s</b> — <b>DEAD TIE!</b> Galileo &amp; Apollo 15 confirmed!`
            : `🔨 <b>${ex.ht.toFixed(2)}s</b> vs 🪶 <b>${ex.ft.toFixed(2)}s</b> — air drag delayed the feather by <b>+${diff.toFixed(2)}s</b>!`;
        }
        ex.life -= dt;
        if (ex.life <= 0) { this.toolFxGroup.remove(ex.grp); disposeTree(ex.grp); this.dropExp = null; }
      }
    }
  }
});
