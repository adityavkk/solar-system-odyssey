// ============================================================================
// 12b-v5-rocket-sim.js — Playable Historical Rocket Launch Simulator (M3)
//   - Interactive Spaceport & Mission Selector (reuses drawEarthMapCanvas)
//   - Dedicated 3D scene: atmospheric gradient sky dome -> black starfield,
//     receding curved glowing Earth horizon sphere, passing cloud ring,
//     launch pad w/ retracting umbilical gantry & hold clamps, exhaust plumes
//   - Gameplay: T-3 countdown, Throttle (W/S/slider) w/ Max-Q stress bonus,
//     Gravity Turn pitch (A/D/slider) + Auto-Guidance assist toggle,
//     Stage Separation (tumbling Stage 1 falls away), Fairing Jettison
//     (reveals authentic mini-payload!), orbital insertion (AP/PE/Alt/Vel/G)
//   - Falcon 9 Bonus Phase: Playable Booster Hover-Slam onto ocean drone ship!
// ============================================================================

class SpaceportLaunchSim {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1c38);
    this.active = false;
    this.pickerOpen = false;
    this.selPortId = 'ksc';
    this.selMissionId = 'apollo11';

    this.scene.add(new THREE.HemisphereLight(0xd8ecff, 0x263244, 1.25));
    this.sunL = new THREE.DirectionalLight(0xfff4dc, 2.5);
    this.sunL.position.set(45, 70, 42);
    this.scene.add(this.sunL);

    this.stageGrp = new THREE.Group();
    this.scene.add(this.stageGrp);
    this.fx = new ParticleSystem(this.scene, 420);

    // State
    this.mission = null;
    this.port = null;
    this.rkt = null;
    this.pad = null;
    this.skyMat = null;
    this.earthBall = null;
    this.cloudGrp = null;
    this.starsPts = null;
    this.droneShip = null;
    this.detached = []; // tumbling separated stage 1 & fairing halves

    this.mode = 'pad'; // pad | countdown | ascent | orbit | booster | landed | crash | transfer | transfer_done
    this.tCount = 3.0;
    this.altKm = 0;
    this.velKms = 0;
    this.vx = 0;           // horizontal orbital velocity (km/s)
    this.vy = 0;           // vertical climb velocity (km/s)
    this.vx0 = 0;          // Earth eastward rotational velocity at launchpad (km/s)
    this._effThrottle = 1.0;
    this.pitchDeg = 0;     // 0 = vertical, 90 = horizontal east
    this.throttle = 1.0;
    this.autoGuide = true;
    this.stageNum = 1;
    this.fairingGone = false;
    this.fuel1 = 1.0;
    this.fuel2 = 1.0;
    this.maxQBonus = false;
    this.maxQPeak = 0;
    this.gLoad = 1.0;
    this.camAz = 0.65;
    this.camEl = 0.14;
    this.camDist = 26;
    this.missionTime = 0;

    // Falcon 9 booster hover-slam state
    this.bAlt = 0;   // meters above drone ship
    this.bVel = 0;   // m/s downward negative
    this.bFuel = 1;
    this.bLegs = 0;
    this.bargeBeacons = [];

    // Rocket cockpit camera & transient HUD hint state
    this.cockpitView = false;
    this._hintText = '';
    this._hintTimer = 0;
    this._tmpCamP = new THREE.Vector3();
    this._tmpCamL = new THREE.Vector3();

    // Playable Moon & Mars Hohmann Transfer Burn state (v6.0)
    this.tTarget = 'moon';   // 'moon' | 'mars'
    this.tPhase = 'burn';    // 'burn' | 'coast' | 'captured'
    this.tDvFrac = 0;        // 0..1 fraction of exact vis-viva target transfer delta-V
    this.tLeoAltKm = 190;    // Parking LEO altitude (km)
    this.tTargetDv = 3.137;  // Exact vis-viva TLI (~3.14 km/s) | TMI (~3.62 km/s)
    this.tCoast = 0;         // 0..1 coasting progress along golden Hohmann arc
    this.tAutoBurn = false;
    this.tSpaceHeld = false;
    this.tBtnHeld = false;
    this.tWasBurning = false;
    this.tLeoR = 11.2;
    this.tTargetR = 44.0;
    this.tEarth = null;
    this.tTargetObj = null;
    this.tTargetRing = null;
    this.tCraft = null;
    this.tCraftHalo = null;
    this.tArcInst = null;
    this.tArcCount = 36;
    this.tFocus = new THREE.Vector3();
    this._tMat = new THREE.Matrix4();
    this._tQuat = new THREE.Quaternion();
    this._tScale = new THREE.Vector3();
    this._tPos = new THREE.Vector3();
    this._tAhead = new THREE.Vector3();
    this._tTgtPos = new THREE.Vector3();
    this._tCol = new THREE.Color();
    this._tColCyan = new THREE.Color(0x5be4ff);
    this._tColGreen = new THREE.Color(0x4ad69a);
    this._tColGold = new THREE.Color(0xffd166);
    this._tColGoldHot = new THREE.Color(0xfff3b8);
    this._tKeysBound = false;
    this._tCssInjected = false;

    // Live 2D Canvas Mini-Orbital Trajectory Map & Osculating Orbit Visualizer (v12.0)
    this._orbAngle = 0;
    this._orbitAchieved = false;
    this._orbitPulseT = 0;
    this._orbMapCollapsed = false;
    this._orbMapCssInjected = false;
    this._orbMapCv = null;
    this._orbMapCtx = null;
  }

  // --- Spaceport & Mission Picker Modal ------------------------------------
  openPicker(missionId = null) {
    if (typeof window !== 'undefined' && window.HUDFocus) {
      window.HUDFocus.closeModesMenu?.();
      window.HUDFocus.closeKeyLegend?.();
    }
    if (missionId) {
      const m = getMissionById(missionId);
      if (m) { this.selMissionId = m.id; this.selPortId = m.spaceport; }
    }
    if (G.state !== 'run') startVoyage(G.diff || 'medium');
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer.active) galaxyExplorer.exit(true);
    this.pickerOpen = true;
    keysDown.clear();
    pointer?.reset();
    this._renderPicker();
    show('launch-picker', true);
    audio?.tick();
  }

  closePicker() {
    this.pickerOpen = false;
    show('launch-picker', false);
  }

  _renderPicker() {
    const el = $('launch-picker');
    if (!el) return;
    const port = getSpaceportById(this.selPortId);
    const ms = getMissionById(this.selMissionId);
    const done = SAVE.launchedMissions || {};
    const fmtCoord = p => `${Math.abs(p.lat).toFixed(1)}° ${p.lat >= 0 ? 'N' : 'S'}, ${Math.abs(p.lon).toFixed(1)}° ${p.lon >= 0 ? 'E' : 'W'}`;
    const pinCoord = p => ({
      lon: p.id === 'canaveral' ? p.lon + 2.4 : p.lon,
      lat: p.id === 'canaveral' ? p.lat - 2.0 : p.lat
    });
    el.innerHTML = `<div class="lp-card">
      <div class="v5-mh">
        <div><div class="sc-eyebrow">EARTH SPACEPORT NETWORK · 6 REAL SITES · 8 HISTORICAL ROCKETS</div><h2>Orbital Launch Control</h2></div>
        <button type="button" class="round-btn" id="lp-close" aria-label="Close">✕</button>
      </div>
      <div class="lp-grid">
        <div class="lp-left">
          <div class="lp-map-box"><canvas id="lp-map-cv" width="600" height="250"></canvas></div>
          <div class="lp-port-info">
            <div class="lp-pi-top"><b>${esc(port.name)}</b><span>${fmtCoord(port)} · <em>+${port.rotBoostKmh} km/h Earth spin boost!</em></span></div>
            <small>${esc(port.pad)} · ${esc(port.location)} (${esc(port.agency)}) — ${esc(port.fact)}</small>
          </div>
          <div class="lp-ports-row">
            ${EARTH_SPACEPORTS.map(p => `<button type="button" class="gx-chip ${p.id === port.id ? 'on' : ''}" data-port="${p.id}">${esc(p.shortName)} (+${p.rotBoostKmh})</button>`).join('')}
          </div>
        </div>
        <div class="lp-right">
          <div class="lp-list">
            ${HISTORICAL_MISSIONS.map(m => {
              const p = getSpaceportById(m.spaceport);
              const isDone = !!done[m.id];
              return `<button type="button" class="lp-ms ${m.id === ms.id ? 'on' : ''} ${isDone ? 'done' : ''}" data-ms="${m.id}">
                <div class="lp-ms-h"><b>${isDone ? '✓ ' : ''}${esc(m.rocket)}</b><em>${m.year}</em></div>
                <div class="lp-ms-s">${esc(m.mission)} · ${esc(p.shortName)}${m.boosterLand ? ' · ★ Landable Booster' : ''}</div>
              </button>`;
            }).join('')}
          </div>
          <div class="lp-detail">
            <div class="lp-dt-h"><b>${esc(ms.name)}</b><span>${esc(String(ms.height))} · ${ms.agency} · +${ms.rewardCrystals} ◆</span></div>
            <p>${esc(ms.summary)}</p>
            <small>💡 ${esc(ms.funFact)}</small>
            <div class="lp-go-row">
              <label class="lp-auto"><input type="checkbox" id="lp-auto-chk" ${this.autoGuide ? 'checked' : ''}/> Auto-Guidance Pitch Assist</label>
              <button type="button" class="ch-next-btn primary" id="lp-launch-btn">🚀 Roll to Launchpad</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;

    const cv = $('lp-map-cv');
    drawEarthMapCanvas(cv, {
      pins: EARTH_SPACEPORTS.map(p => {
        const pc = pinCoord(p);
        return {
          lon: pc.lon,
          lat: pc.lat,
          label: p.shortName,
          selected: p.id === port.id,
          dy: p.id === 'ksc' ? -8 : p.id === 'canaveral' ? 14 : -5
        };
      })
    });
    cv.addEventListener('click', ev => {
      const r = cv.getBoundingClientRect();
      const lon = ((ev.clientX - r.left) / r.width) * 360 - 180;
      const lat = 90 - ((ev.clientY - r.top) / r.height) * 180;
      let best = EARTH_SPACEPORTS[0], bd = Infinity;
      for (const p of EARTH_SPACEPORTS) {
        const pc = pinCoord(p);
        const d = Math.hypot(pc.lon - lon, pc.lat - lat);
        if (d < bd) { bd = d; best = p; }
      }
      this.selPortId = best.id;
      const match = HISTORICAL_MISSIONS.find(m => m.spaceport === best.id);
      if (match) this.selMissionId = match.id;
      audio?.tick();
      this._renderPicker();
    });
    el.querySelectorAll('[data-port]').forEach(b => b.onclick = () => {
      this.selPortId = b.dataset.port;
      const match = HISTORICAL_MISSIONS.find(m => m.spaceport === this.selPortId);
      if (match) this.selMissionId = match.id;
      this._renderPicker();
    });
    el.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
      this.selMissionId = b.dataset.ms;
      this.selPortId = getMissionById(this.selMissionId).spaceport;
      this._renderPicker();
    });
    $('lp-auto-chk').onchange = e => { this.autoGuide = !!e.target.checked; };
    $('lp-close').onclick = () => this.closePicker();
    $('lp-launch-btn').onclick = () => { this.closePicker(); this.startMission(this.selMissionId, this.selPortId); };
  }

  // --- Start 3D Launch Sequence --------------------------------------------
  startMission(missionId = 'apollo11', portId = null) {
    if (typeof window !== 'undefined' && window.HUDFocus) {
      window.HUDFocus.closeModesMenu?.();
      window.HUDFocus.closeKeyLegend?.();
    }
    if (G.state !== 'run') startVoyage(G.diff || 'medium');
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer.active) galaxyExplorer.exit(true);
    this.closePicker();
    resetTransient();
    this._clearScene();

    this.mission = getMissionById(missionId);
    this.port = getSpaceportById(portId || this.mission.spaceport);
    this.active = true;
    G.phase = 'launch';
    G.phaseT = 0;

    this.mode = 'pad';
    this.tCount = 3.0;
    this.altKm = 0;
    this.vx0 = (this.port.rotBoostKmh || 1400) / 3600;
    this.vx = this.vx0;
    this.vy = 0;
    this.velKms = this.vx0;
    this._effThrottle = 1.0;
    this.pitchDeg = 0;
    this.throttle = 1.0;
    this.stageNum = 1;
    this.fairingGone = false;
    this.fuel1 = 1.0;
    this.fuel2 = 1.0;
    this.maxQBonus = false;
    this.maxQPeak = 0;
    this.gLoad = 1.0;
    this.missionTime = 0;
    this.camAz = 0.68;
    this.camEl = 0.14;
    this.camDist = 25;
    this.detached = [];
    this.cockpitView = false;
    this._hideCockpitRig();
    this._hintText = '';
    this._hintTimer = 0;
    this._orbAngle = 0;
    this._orbitAchieved = false;
    this._orbitPulseT = 0;

    this._buildLaunchEnvironment();
    this.pad = buildLaunchPadScene(this.port);
    this.stageGrp.add(this.pad.group);
    this.rkt = buildRocketModel(this.mission);
    this.rkt.root.position.set(0, 0.2, 0);
    this.stageGrp.add(this.rkt.root);

    updateControlVisibility();
    show('launch-hud', true);
    this._renderHud();
    audio?.tick();
  }

  _buildLaunchEnvironment() {
    // Seamless continuous vertical Rayleigh sky dome: cyan-azure horizon -> royal cobalt -> starry velvet space black (0 -> 180 km, ZERO horizontal seam!)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uSpace: { value: 0.0 } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uSpace; varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float y = clamp(dir.y, -1.0, 1.0);
          float sp = clamp(uSpace, 0.0, 1.0);
          // Continuous C1-smooth Rayleigh vertical gradient across the entire dome (zero branch step!)
          float midK = smoothstep(-0.08, 0.44, y);
          float zenK = smoothstep(0.12, 0.88, y);
          float nadK = smoothstep(0.02, -0.45, y);
          vec3 dayHoriz = vec3(0.60, 0.83, 0.99);
          vec3 dayMid   = vec3(0.14, 0.39, 0.78);
          vec3 dayZen   = vec3(0.024, 0.078, 0.23);
          vec3 dayNadir = vec3(0.32, 0.56, 0.80);
          vec3 day = mix(dayHoriz, dayMid, midK);
          day = mix(day, dayZen, zenK * 0.88);
          day = mix(day, dayNadir, nadK);
          // High-altitude / orbital velvet space black with delicate luminous blue horizon limb
          float limbOff = y + 0.07 * sp;
          float limbGlow = exp(-(limbOff * limbOff) * 28.0) * (1.0 - sp * 0.45);
          vec3 spcBase = mix(vec3(0.012, 0.026, 0.062), vec3(0.005, 0.009, 0.022), smoothstep(-0.25, 0.45, y));
          vec3 spc = spcBase + vec3(0.09, 0.28, 0.58) * limbGlow;
          // Zenith darkens to space ahead of the horizon as altitude climbs 0 -> 180 km
          float altSpace = clamp(sp * (0.78 + 0.52 * smoothstep(-0.15, 0.68, y)), 0.0, 1.0);
          vec3 c = mix(day, spc, smoothstep(0.0, 1.0, altSpace));
          // Soft warm low solar forward scatter
          vec3 sunD = normalize(vec3(0.5, 0.45, 0.55));
          float sg = pow(max(dot(dir, sunD), 0.0001), 14.0) * (1.0 - sp * 0.65);
          c += vec3(1.0, 0.88, 0.65) * sg * 0.42;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.stageGrp.add(new THREE.Mesh(new THREE.SphereGeometry(680, 40, 28), this.skyMat));

    // Upper-atmosphere / space starfield (fades in above 25 km!)
    const rng = makeRng(4510);
    const sn = 1600, spos = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 540;
      spos[i * 3] = Math.cos(a) * r; spos[i * 3 + 1] = u * 540; spos[i * 3 + 2] = Math.sin(a) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(spos, 3));
    this.starsPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xeaf4ff, size: 1.5, transparent: true, opacity: 0, depthWrite: false }));
    this.stageGrp.add(this.starsPts);

    // Passing puffy cloud deck (visible during ascent 2..35 km)
    this.cloudGrp = new THREE.Group();
    const cMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 36; i++) {
      const a = rng() * Math.PI * 2, r = 24 + rng() * 140;
      const cl = new THREE.Mesh(new THREE.SphereGeometry(5 + rng() * 11, 10, 8), cMat);
      cl.scale.set(1.8, 0.34, 1.4);
      cl.position.set(Math.cos(a) * r, 38 + rng() * 26, Math.sin(a) * r);
      this.cloudGrp.add(cl);
    }
    this.stageGrp.add(this.cloudGrp);

    // Giant curved glowing Earth horizon sphere (emerges majestically below above 24 km!)
    const eMat = new THREE.ShaderMaterial({
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main() {
          vec2 uv = vec2(vP.x * 7.0 + 1.5, vP.z * 7.0 - 0.8);
          float land = noise(uv) * 0.65 + noise(uv * 2.3) * 0.35;
          float cld = smoothstep(0.56, 0.78, noise(uv * 1.9 + vec2(3.1, 1.4)));
          vec3 ocean = vec3(0.05, 0.24, 0.56);
          vec3 green = vec3(0.16, 0.44, 0.28);
          vec3 base = mix(ocean, green, smoothstep(0.54, 0.62, land));
          base = mix(base, vec3(0.95, 0.97, 1.0), cld * 0.65);
          float ndl = max(dot(vN, normalize(vec3(0.5, 0.72, 0.45))), 0.08);
          float fres = pow(max(1.0 - max(dot(vN, vV), 0.0), 0.0001), 3.0);
          vec3 col = base * (0.28 + ndl * 0.92) + vec3(0.32, 0.72, 1.0) * fres * 1.35;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    this.earthBall = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 36), eMat);
    this.earthBall.position.set(0, -295, 0);
    this.earthBall.visible = false;
    // Thin brilliant blue atmospheric limb shell
    const limb = new THREE.Mesh(
      new THREE.SphereGeometry(266, 40, 28),
      new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.22, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.earthBall.add(limb);
    this.stageGrp.add(this.earthBall);
  }

  _clearScene() {
    while (this.stageGrp.children.length) {
      const c = this.stageGrp.children[0];
      this.stageGrp.remove(c);
      disposeTree(c);
    }
    this.detached = [];
    this.bargeBeacons = [];
    this.rkt = null;
    this.pad = null;
    this.droneShip = null;
    this.skyMat = null;
    this.earthBall = null;
    this.cloudGrp = null;
    this.starsPts = null;
    this.tEarth = null;
    this.tTargetObj = null;
    this.tTargetRing = null;
    this.tCraft = null;
    this.tCraftHalo = null;
    this.tArcInst = null;
  }

  _hideCockpitRig() {
    if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.hide) {
      CockpitRide.rig.hide();
    }
  }

  toggleCockpit(force = null) {
    const canUse = this.active && (this.mode === 'pad' || this.mode === 'countdown' || this.mode === 'ascent' || this.mode === 'orbit');
    this.cockpitView = canUse ? (force === null ? !this.cockpitView : !!force) : false;
    if (!this.cockpitView) this._hideCockpitRig();
    else if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.centerLook) CockpitRide.rig.centerLook();
    this._renderHud();
    audio?.tick?.();
    return this.cockpitView;
  }

  _flashHint(msg, dur = 2.4) {
    this._hintText = msg;
    this._hintTimer = dur;
    const h = $('lh-hint');
    if (h) {
      h.textContent = msg;
      h.classList.remove('hidden');
    } else if (typeof showBanner === 'function') {
      showBanner(msg, dur);
    }
  }

  _computeApPe() {
    const orb = this._computeOsculatingOrbit();
    if (this.mode === 'orbit') {
      const ap = Number.isFinite(orb.ap) ? Math.round(orb.ap) : Math.round(this.altKm);
      const pe = Number.isFinite(orb.pe) ? Math.round(clamp(orb.pe, 150, ap)) : Math.max(150, ap - 1);
      return { ap, pe };
    }
    if (this.mode !== 'ascent') return { ap: 0, pe: -6371 };
    const ap = Number.isFinite(orb.ap) ? Math.round(orb.ap) : Math.round(this.altKm);
    const pe = Number.isFinite(orb.pe) ? Math.round(clamp(orb.pe, -6371, ap)) : Math.round(this.altKm);
    return { ap, pe };
  }

  // Exact Tsiolkovsky-matched remaining launch Delta-V (km/s) from live stage propellant
  _computeRemainingDvKms() {
    const G0 = 9.80665;
    let dv = 0;
    if (this.stageNum === 1 && this.fuel1 > 0.001) {
      const steps = 6;
      const df = this.fuel1 / steps;
      const s1EffDur = 155.0;
      for (let i = 0; i < steps; i++) {
        const fMid = (i + 0.5) * df;
        const mFrac = 0.28 + 0.72 * fMid;
        const twr = Math.min(4.2, 1.42 / mFrac);
        dv += (twr * G0 / 1000) * (s1EffDur * df);
      }
    }
    if (this.fuel2 > 0.001) {
      const steps = 6;
      const df = this.fuel2 / steps;
      const s2EffDur = 345.0;
      for (let i = 0; i < steps; i++) {
        const fMid = (i + 0.5) * df;
        const mFrac = 0.22 + 0.78 * fMid;
        const twr = Math.min(3.8, 1.04 / mFrac);
        dv += (twr * G0 / 1000) * (s2EffDur * df);
      }
    }
    return Math.max(0, dv);
  }

  // Exact real-time 2D Keplerian osculating orbit computed from (altKm, radialVel=vy, tangentialVel=vx)
  _computeOsculatingOrbit() {
    const RE = 6371.0;
    const MU = 398600.44;
    const ATMO_TOP = 100.0; // Karman line (km)
    const dvRemKms = this._computeRemainingDvKms();

    if (this.mode === 'pad' || this.mode === 'countdown') {
      return {
        RE, MU, ATMO_TOP,
        r: RE, altKm: 0, vr: 0, vt: this.vx0 || 0, v: this.vx0 || 0,
        h: RE * Math.abs(this.vx0 || 0), p: 0, a: RE * 0.5,
        er: -1, et: 0, ecc: 1, ap: 0, pe: -RE,
        isEscape: false, orbitAchieved: false, dvRemKms
      };
    }

    const altKm = Math.max(0, this.altKm || 0);
    const r = RE + altKm;
    const pr = THREE.MathUtils.degToRad(this.pitchDeg || 0);
    const vt = Number.isFinite(this.vx) ? this.vx : (this.velKms || 0) * Math.sin(pr);
    const vr = Number.isFinite(this.vy) ? this.vy : (this.velKms || 0) * Math.cos(pr);
    const v2 = vt * vt + vr * vr;
    const v = Math.sqrt(v2);
    const h = r * Math.abs(vt);
    const p = (h * h) / MU;
    // Exact eccentricity vector in local (rHat, tHat) frame: e = (v x h)/mu - rHat
    const er = (r * vt * vt) / MU - 1.0;
    const et = -(r * vr * vt) / MU;
    const ecc = Math.hypot(er, et);
    const specE = 0.5 * v2 - MU / r;
    const isEscape = specE >= -1e-4 || ecc >= 0.9998;

    let a, ap, pe;
    if (!isEscape) {
      a = -MU / (2 * specE);
      ap = Math.max(altKm, a * (1 + ecc) - RE);
      pe = clamp(a * (1 - ecc) - RE, -RE, ap);
      if (this.mode === 'orbit') pe = clamp(pe, 150, ap);
    } else {
      a = Infinity;
      ap = Infinity;
      pe = Math.max(-RE, p / (1 + ecc) - RE);
    }
    const orbitAchieved = this.mode === 'orbit' || pe > ATMO_TOP;
    return {
      RE, MU, ATMO_TOP,
      r, altKm, vr, vt, v, h, p, a,
      er, et, ecc, ap, pe, isEscape, orbitAchieved, dvRemKms
    };
  }

  _injectOrbMapCss() {
    if (this._orbMapCssInjected || typeof document === 'undefined') return;
    this._orbMapCssInjected = true;
    if (document.getElementById('v12-orbmap-css')) return;
    const st = document.createElement('style');
    st.id = 'v12-orbmap-css';
    st.textContent = `
      .lh-orb-box {
        position: absolute; top: calc(106px + var(--safe-t, 0px)); right: 16px;
        width: 222px; pointer-events: auto; z-index: 4;
        background: rgba(4, 11, 24, 0.84); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(110, 231, 255, 0.34); border-radius: 12px;
        padding: 6px 8px 8px; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.52);
        transition: border-color 0.25s ease, box-shadow 0.25s ease;
      }
      .lh-orb-box.achieved {
        border-color: rgba(52, 211, 153, 0.85);
        box-shadow: 0 0 24px rgba(52, 211, 153, 0.32), 0 10px 28px rgba(0, 0, 0, 0.55);
      }
      .lh-orb-box.collapsed .lh-orb-body { display: none; }
      .lh-orb-hdr {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        width: 100%; min-height: 28px; padding: 2px 4px; margin: 0; border: none; background: transparent;
        color: #bce8ff; font: 700 10px/1.1 var(--font-mono, ui-monospace, monospace);
        letter-spacing: 0.75px; text-transform: uppercase; cursor: pointer; text-align: left;
      }
      body.touch-ui .lh-orb-box { top: calc(118px + var(--safe-t, 0px)); }
      body.touch-ui #launch-hud #lh-orb-toggle {
        min-height: 44px !important; min-width: 44px !important; width: 100%;
        justify-content: space-between !important; padding: 8px 10px !important; font-size: 11px;
      }
      .lh-orb-hdr .lh-orb-badge {
        padding: 2px 6px; border-radius: 99px; font-size: 9px; font-weight: 800;
        background: rgba(91, 228, 255, 0.14); border: 1px solid rgba(91, 228, 255, 0.42); color: #7ef0ff;
      }
      .lh-orb-box.achieved .lh-orb-badge {
        background: rgba(16, 185, 129, 0.26); border-color: #34d399; color: #a7f3d0;
        box-shadow: 0 0 10px rgba(52, 211, 153, 0.45);
      }
      .lh-orb-cv-wrap {
        position: relative; width: 100%; height: 138px; margin: 4px 0 6px;
        border-radius: 8px; overflow: hidden;
        background: radial-gradient(circle at 50% 54%, rgba(12, 28, 56, 0.92), rgba(3, 8, 18, 0.96));
        border: 1px solid rgba(110, 231, 255, 0.18);
      }
      .lh-orb-cv-wrap canvas { width: 100%; height: 100%; display: block; }
      .lh-orb-win {
        position: absolute; left: 50%; top: 6px; transform: translateX(-50%);
        padding: 2px 9px; border-radius: 99px; pointer-events: none;
        background: rgba(6, 48, 34, 0.92); border: 1px solid #34d399; color: #a7f3d0;
        font: 800 9.5px/1.25 var(--font-mono, ui-monospace, monospace); letter-spacing: 0.6px;
        box-shadow: 0 0 14px rgba(52, 211, 153, 0.62); white-space: nowrap;
      }
      .lh-orb-win.hidden { display: none; }
      .lh-orb-grid {
        display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px;
        font-family: var(--font-mono, ui-monospace, monospace);
      }
      .lh-orb-cell { display: flex; flex-direction: column; padding: 2px 4px; border-radius: 5px; background: rgba(255,255,255,0.035); }
      .lh-orb-cell span { font-size: 8.5px; color: #8cb2d4; letter-spacing: 0.6px; }
      .lh-orb-cell b { font-size: 11.5px; color: #6ee7ff; font-weight: 700; }
      .lh-orb-cell b.warn { color: #fb923c; }
      .lh-orb-cell b.ok { color: #34d399; }
      @media (max-width: 680px) {
        .lh-orb-box { width: 196px; top: calc(98px + var(--safe-t, 0px)); right: 10px; }
        .lh-orb-cv-wrap { height: 122px; }
      }
    `;
    document.head.appendChild(st);
  }

  _drawOrbitalTrajectoryMap(t = performance.now() * 0.001) {
    const cv = this._orbMapCv || $('lh-orb-cv');
    if (!cv) return;
    this._orbMapCv = cv;
    const orb = this._computeOsculatingOrbit();

    // Detect exact moment Pe rises above Kármán atmosphereTop (100 km) -> celebratory green arc pulse!
    if (orb.orbitAchieved && !this._orbitAchieved) {
      this._orbitAchieved = true;
      this._orbitPulseT = 1.0;
      if (this.mode === 'ascent' && typeof audio !== 'undefined') audio?.crystal?.(true);
    }

    const box = $('lh-orb-box');
    if (box) box.classList.toggle('achieved', orb.orbitAchieved);
    const badge = $('lh-orb-badge');
    if (badge) {
      badge.textContent = orb.orbitAchieved ? 'ORBIT'
        : this.mode === 'pad' ? 'PAD'
        : this.mode === 'countdown' ? 'IGNITION'
        : 'SUBORBIT';
    }
    const winTag = $('lh-orb-win');
    if (winTag) winTag.classList.toggle('hidden', !orb.orbitAchieved);

    // Update live Ap, Pe, Orbital Vel, and Δv Remaining readouts
    const apEl = $('lh-om-ap'), peEl = $('lh-om-pe'), velEl = $('lh-om-vel'), dvEl = $('lh-om-dv');
    if (apEl) {
      apEl.textContent = this.mode === 'pad' || this.mode === 'countdown'
        ? '0 km'
        : (!Number.isFinite(orb.ap) ? 'ESCAPE' : `${Math.round(orb.ap).toLocaleString()} km`);
      apEl.classList.toggle('ok', orb.orbitAchieved);
    }
    if (peEl) {
      peEl.textContent = this.mode === 'pad' || this.mode === 'countdown'
        ? '-- km'
        : `${Math.round(orb.pe).toLocaleString()} km`;
      peEl.classList.toggle('ok', orb.orbitAchieved);
      peEl.classList.toggle('warn', !orb.orbitAchieved && this.mode === 'ascent');
    }
    if (velEl) velEl.textContent = `${(orb.v || 0).toFixed(2)} km/s`;
    if (dvEl) dvEl.textContent = `${orb.dvRemKms.toFixed(2)} km/s`;

    if (this._orbMapCollapsed) return;

    const cssW = cv.clientWidth || 204;
    const cssH = cv.clientHeight || 138;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
      this._orbMapCtx = null;
    }
    const ctx = this._orbMapCtx || (this._orbMapCtx = cv.getContext('2d'));
    if (!ctx) return;

    const u = dpr;
    const cx = pw * 0.5;
    const cy = ph * 0.54;
    const minDim = Math.min(pw, ph);
    const rEarth = minDim * 0.215;
    const rAtmo = minDim * 0.285;
    const maxR = minDim * 0.465;
    const RE = orb.RE;

    // Monotonic altitude-exaggerated radial projection so 0 -> 100 km Karman -> 200 km LEO reads crisply!
    const altToPx = alt => {
      if (alt < 0) return rEarth * Math.max(0.06, 1 + alt / RE);
      if (alt <= 100) return rEarth + (rAtmo - rEarth) * (alt / 100);
      return Math.min(maxR, rAtmo + (maxR - rAtmo) * (1 - Math.exp(-(alt - 100) / 280)));
    };

    ctx.clearRect(0, 0, pw, ph);

    // Subtle polar range crosshairs
    ctx.strokeStyle = 'rgba(110, 185, 240, 0.12)';
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    // Target LEO reference circle (dashed gold)
    const targetAlt = this.mission?.targetAlt || 190;
    const rTgt = altToPx(targetAlt);
    ctx.save();
    ctx.setLineDash([2.5 * u, 3 * u]);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.32)';
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, rTgt, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Atmospheric Karman ring (100 km) + faint atmospheric fill glow
    const atmoGrad = ctx.createRadialGradient(cx, cy, rEarth * 0.94, cx, cy, rAtmo * 1.06);
    atmoGrad.addColorStop(0, 'rgba(66, 174, 255, 0.24)');
    atmoGrad.addColorStop(0.75, 'rgba(66, 174, 255, 0.08)');
    atmoGrad.addColorStop(1, 'rgba(66, 174, 255, 0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath(); ctx.arc(cx, cy, rAtmo * 1.06, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.setLineDash([3 * u, 2.5 * u]);
    ctx.strokeStyle = orb.orbitAchieved ? 'rgba(52, 211, 153, 0.50)' : 'rgba(91, 228, 255, 0.52)';
    ctx.lineWidth = 1.15 * u;
    ctx.beginPath(); ctx.arc(cx, cy, rAtmo, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Circular Blue-Marble Planet Disc (Earth)
    const eGrad = ctx.createRadialGradient(cx - rEarth * 0.32, cy - rEarth * 0.34, rEarth * 0.12, cx, cy, rEarth);
    eGrad.addColorStop(0, '#3ca0f8');
    eGrad.addColorStop(0.55, '#1957a8');
    eGrad.addColorStop(1, '#09224d');
    ctx.fillStyle = eGrad;
    ctx.beginPath(); ctx.arc(cx, cy, rEarth, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(130, 212, 255, 0.72)';
    ctx.lineWidth = 1.1 * u;
    ctx.stroke();

    // Tiny subtle Karman label
    ctx.fillStyle = 'rgba(150, 215, 250, 0.66)';
    ctx.font = `600 ${Math.round(7.5 * u)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('100km', cx + rAtmo + 2.5 * u, cy + 2.5 * u);

    // Rocket local polar unit vectors in canvas coords (+X right, +Y down; angle=0 at 12 o'clock, CW prograde)
    const th = this._orbAngle || 0;
    const rHatX = Math.sin(th), rHatY = -Math.cos(th);
    const tHatX = Math.cos(th), tHatY = Math.sin(th);

    // Draw Real-Time Keplerian Osculating Orbit Ellipse when in flight!
    if ((this.mode === 'ascent' || this.mode === 'orbit') && orb.p > 1e-2) {
      const eMag = orb.ecc;
      let upX, upY, uqX, uqY;
      if (eMag > 1e-4) {
        const erN = orb.er / eMag, etN = orb.et / eMag;
        upX = erN * rHatX + etN * tHatX;
        upY = erN * rHatY + etN * tHatY;
        uqX = -etN * rHatX + erN * tHatX;
        uqY = -etN * rHatY + erN * tHatY;
      } else {
        upX = rHatX; upY = rHatY;
        uqX = tHatX; uqY = tHatY;
      }

      const steps = 96;
      const pulseGlow = orb.orbitAchieved ? (0.45 + 0.55 * Math.sin(t * 5.2)) : 0;

      // Celebratory expanding green shock-ring pulse the instant Pe > atmosphereTop!
      if (this._orbitPulseT > 0.01) {
        const k = 1 - this._orbitPulseT;
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(this._orbitPulseT * 0.78).toFixed(3)})`;
        ctx.lineWidth = (2.6 * this._orbitPulseT + 0.8) * u;
        ctx.beginPath();
        ctx.arc(cx, cy, rAtmo + k * (maxR - rAtmo) * 1.1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw orbit arc segments color-coded by regime (green once Pe > 100 km!)
      let prevX = 0, prevY = 0, hasPrev = false;
      for (let i = 0; i <= steps; i++) {
        const nu = (i / steps) * Math.PI * 2;
        const denom = 1 + eMag * Math.cos(nu);
        if (denom <= 0.04) { hasPrev = false; continue; }
        const rKm = orb.p / denom;
        const alt = rKm - RE;
        const pxR = altToPx(alt);
        const dirX = Math.cos(nu) * upX + Math.sin(nu) * uqX;
        const dirY = Math.cos(nu) * upY + Math.sin(nu) * uqY;
        const px = cx + dirX * pxR;
        const py = cy + dirY * pxR;
        if (hasPrev) {
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(px, py);
          if (orb.orbitAchieved) {
            ctx.strokeStyle = `rgba(52, 211, 153, ${(0.82 + 0.18 * pulseGlow).toFixed(2)})`;
            ctx.lineWidth = (1.9 + 0.7 * this._orbitPulseT) * u;
          } else if (alt < 0) {
            ctx.strokeStyle = 'rgba(248, 113, 113, 0.36)';
            ctx.lineWidth = 1.0 * u;
          } else if (alt < orb.ATMO_TOP) {
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
            ctx.lineWidth = 1.5 * u;
          } else {
            ctx.strokeStyle = 'rgba(91, 228, 255, 0.92)';
            ctx.lineWidth = 1.7 * u;
          }
          ctx.stroke();
        }
        prevX = px; prevY = py; hasPrev = true;
      }

      // Draw Ap (Apoapsis, nu = PI, direction -up) and Pe (Periapsis, nu = 0, direction +up) markers
      const drawNode = (label, altVal, dirX, dirY, col) => {
        if (!Number.isFinite(altVal)) return;
        const pxR = altToPx(altVal);
        const nx = cx + dirX * pxR;
        const ny = cy + dirY * pxR;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(nx, ny - 3.2 * u);
        ctx.lineTo(nx + 3.2 * u, ny);
        ctx.lineTo(nx, ny + 3.2 * u);
        ctx.lineTo(nx - 3.2 * u, ny);
        ctx.closePath();
        ctx.fill();
        ctx.font = `700 ${Math.round(8 * u)}px ui-monospace, monospace`;
        ctx.textAlign = dirX >= 0 ? 'left' : 'right';
        ctx.fillText(label, nx + (dirX >= 0 ? 4.5 : -4.5) * u, ny + 2.8 * u);
      };
      if (Number.isFinite(orb.ap) && orb.ap > 4) {
        drawNode('Ap', orb.ap, -upX, -upY, orb.orbitAchieved ? '#34d399' : '#ffd166');
      }
      if (Number.isFinite(orb.pe) && orb.pe > -RE * 0.85) {
        drawNode('Pe', orb.pe, upX, upY, orb.orbitAchieved ? '#34d399' : '#fb923c');
      }
    }

    // Live Rocket Position Dot + Pulsing Halo + Heading Vector Tick
    const rktR = altToPx(orb.altKm);
    const rx = cx + rHatX * rktR;
    const ry = cy + rHatY * rktR;
    const prRad = THREE.MathUtils.degToRad(clamp(this.pitchDeg || 0, 0, 90));
    const headX = Math.cos(prRad) * rHatX + Math.sin(prRad) * tHatX;
    const headY = Math.cos(prRad) * rHatY + Math.sin(prRad) * tHatY;

    // Velocity / nose direction tick
    ctx.strokeStyle = orb.orbitAchieved ? '#6ee7b7' : '#ffd166';
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + headX * 7.5 * u, ry + headY * 7.5 * u);
    ctx.stroke();

    // Pulsing glow halo around rocket dot
    const dotPulse = 0.65 + 0.35 * Math.sin(t * 7.0);
    ctx.fillStyle = orb.orbitAchieved
      ? `rgba(52, 211, 153, ${(0.34 + 0.25 * dotPulse).toFixed(2)})`
      : `rgba(91, 228, 255, ${(0.32 + 0.25 * dotPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(rx, ry, (4.8 + dotPulse * 2.2) * u, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bright rocket core dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.6 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  exit(silent = false) {
    if (!this.active) return;
    this.active = false;
    this.cockpitView = false;
    this._hideCockpitRig();
    this._hintText = '';
    this._hintTimer = 0;
    this.tSpaceHeld = false;
    this.tBtnHeld = false;
    this.tAutoBurn = false;
    this.tWasBurning = false;
    this._orbMapCv = null;
    this._orbMapCtx = null;
    this._clearScene();
    show('launch-hud', false);
    if (!silent) {
      G.phase = 'roam';
      G.camReady = false;
      updateControlVisibility();
      audio?.tick();
    }
  }

  ignite() {
    if (this.mode !== 'pad') return;
    this.mode = 'countdown';
    this.tCount = 3.0;
    audio?.tone(440, { type: 'sine', dur: 0.14, vol: 0.12 });
    this._renderHud();
  }

  separateStage(force = false) {
    if (this.mode !== 'ascent' || this.stageNum !== 1 || !this.rkt) return false;
    if (!force && this.fuel1 > 0.14) {
      this._flashHint('Stage 1 burning — sep armed near MECO');
      audio?.tick?.();
      return false;
    }
    this.stageNum = 2;
    this.fuel1 = 0;
    // Detach Stage 1 cleanly into world space so it tumbles back toward Earth!
    const s1 = this.rkt.stage1;
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    s1.getWorldPosition(wp); s1.getWorldQuaternion(wq);
    this.rkt.root.remove(s1);
    s1.position.copy(wp); s1.quaternion.copy(wq);
    this.stageGrp.add(s1);
    this._scaleFlames(this.rkt.flames1, false, 0, 0);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(wq);
    this.detached.push({ obj: s1, vel: down.multiplyScalar(7.5), spin: new THREE.Vector3(0.45, 0.18, -0.35), life: 9 });
    this.fx.burst(wp.clone().addScaledVector(down, -3), { count: 32, speed: 5.5, size: 0.55, life: 0.9, colors: [0xffffff, 0xffd166, 0x99d8ff] });
    audio?.boost();
    this._renderHud();
    return true;
  }

  jettisonFairing(force = false) {
    if (this.fairingGone || !this.rkt) return false;
    if (!force && this.altKm < 45) {
      this._flashHint('Fairing locked below 45 km — wait past Max-Q atmosphere');
      audio?.tick?.();
      return false;
    }
    this.fairingGone = true;
    for (const [half, dir] of [[this.rkt.fairingL, -1], [this.rkt.fairingR, 1]]) {
      if (!half) continue;
      const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
      half.getWorldPosition(wp); half.getWorldQuaternion(wq);
      half.parent?.remove(half);
      half.position.copy(wp); half.quaternion.copy(wq);
      this.stageGrp.add(half);
      const side = new THREE.Vector3(dir * 5.2, -3.5, 0.8).applyQuaternion(wq);
      this.detached.push({ obj: half, vel: side, spin: new THREE.Vector3(0.3, dir * 1.1, dir * 0.8), life: 9 });
    }
    audio?.tone(640, { type: 'triangle', dur: 0.16, vol: 0.1, slide: 420 });
    this._renderHud();
    return true;
  }

  // --- Falcon 9 Optional Playable Booster Hover-Slam! ----------------------
  startBoosterLanding() {
    this._clearScene();
    this._buildLaunchEnvironment();
    this.cockpitView = false;
    this._hideCockpitRig();
    this._hintText = '';
    this._hintTimer = 0;
    // Zero ascent state so booster phase & post-touchdown never inherit orbital altitude/pitch
    this.altKm = 0;
    this.pitchDeg = 0;
    this.velKms = 0;
    this.vx = 0;
    this.vy = 0;
    this.vx0 = 0;
    this._effThrottle = 0;
    this.gLoad = 1.0;
    this.skyMat.uniforms.uSpace.value = 0.08;
    if (this.starsPts) this.starsPts.material.opacity = 0;
    if (this.cloudGrp) this.cloudGrp.visible = false;
    if (this.earthBall) this.earthBall.visible = false;

    // Lit gradient-horizon procedural ocean w/ shimmering animated waves & sky haze blend
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec3 vWPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWPos;
        float wave(vec2 p, float t) {
          float w = sin(p.x * 0.24 + t * 1.35 + sin(p.y * 0.14 - t * 0.6)) * 0.45;
          w += sin(p.y * 0.36 - t * 1.65 + p.x * 0.18) * 0.32;
          w += cos((p.x - p.y) * 0.58 + t * 2.15) * 0.16;
          w += sin((p.x * 0.92 + p.y * 0.76) - t * 2.8) * 0.07;
          return w;
        }
        void main() {
          vec2 p = vWPos.xz;
          float dist = length(p);
          float e = 0.42;
          float w0 = wave(p, uTime);
          float wx = wave(p + vec2(e, 0.0), uTime) - w0;
          float wz = wave(p + vec2(0.0, e), uTime) - w0;
          float calm = 1.0 - smoothstep(45.0, 340.0, dist) * 0.65;
          vec3 N = normalize(vec3(-wx * 0.55 * calm, 1.0, -wz * 0.55 * calm));
          vec3 V = normalize(cameraPosition - vWPos);
          vec3 L = normalize(vec3(0.5, 0.45, 0.55));
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.4);
          vec3 deepCol = vec3(0.03, 0.15, 0.30);
          vec3 crestCol = vec3(0.07, 0.30, 0.49);
          vec3 skyRefl = vec3(0.46, 0.72, 0.94);
          vec3 base = mix(deepCol, crestCol, clamp(w0 * 0.5 + 0.5, 0.0, 1.0));
          // Subtle foamy wake ring right around drone ship hull
          float wd = (length(p * vec2(1.15, 0.72)) - 10.6) * 0.42;
          float wake = exp(-wd * wd) * (0.45 + 0.55 * sin(uTime * 2.4 - dist * 1.4));
          base = mix(base, vec3(0.68, 0.86, 0.96), clamp(wake * 0.36, 0.0, 0.4));
          vec3 col = mix(base, skyRefl, clamp(fres * 0.72, 0.0, 0.78));
          // Shimmering warm solar specular glint across wave facets
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0001), 68.0) * 1.15 + pow(max(dot(N, H), 0.0001), 16.0) * 0.18;
          col += vec3(1.0, 0.93, 0.76) * spec * (1.0 - smoothstep(260.0, 560.0, dist) * 0.5);
          // Smooth atmospheric horizon haze matching daylight sky dome
          float haze = smoothstep(85.0, 480.0, dist);
          vec3 horizCol = vec3(0.54, 0.76, 0.95);
          col = mix(col, horizCol, haze * 0.92);
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const ocean = new THREE.Mesh(new THREE.CircleGeometry(620, 64), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    this.stageGrp.add(ocean);

    // Autonomous spaceport drone ship ("OF COURSE I STILL LOVE YOU")
    const barge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.7, 22), sciFiMat(0x283240, { roughness: 0.74, metalness: 0.32 }));
    deck.position.y = 0.35;
    const hullBase = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.55, 22.6), sciFiMat(0x1b222c, { roughness: 0.68, metalness: 0.45 }));
    hullBase.position.y = 0.05;
    barge.add(hullBase, deck);

    // Perimeter yellow/amber hazard trim rails & thruster corner pods
    const hazMat = new THREE.MeshBasicMaterial({ color: 0xf4c44e });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf2f7ff, side: THREE.DoubleSide });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide });
    for (const sx of [-6.82, 6.82]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 21.4), hazMat);
      curb.position.set(sx, 0.74, 0);
      barge.add(curb);
    }
    for (const sz of [-10.82, 10.82]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.14, 0.24), hazMat);
      curb.position.set(0, 0.74, sz);
      barge.add(curb);
    }
    // Crisp outer gold landing circle + inner white ring + crisp white/yellow "X" target
    const xRing = new THREE.Mesh(new THREE.RingGeometry(3.45, 4.18, 48), goldMat);
    xRing.rotation.x = -Math.PI / 2; xRing.position.y = 0.716;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.04, 48), whiteMat);
    innerRing.rotation.x = -Math.PI / 2; innerRing.position.y = 0.718;
    const xBar1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.025, 0.58), goldMat);
    xBar1.position.y = 0.722; xBar1.rotation.y = Math.PI / 4;
    const xBar2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.025, 0.58), goldMat);
    xBar2.position.y = 0.726; xBar2.rotation.y = -Math.PI / 4;
    const xCore1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.02, 0.26), whiteMat);
    xCore1.position.y = 0.734; xCore1.rotation.y = Math.PI / 4;
    const xCore2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.02, 0.26), whiteMat);
    xCore2.position.y = 0.737; xCore2.rotation.y = -Math.PI / 4;
    barge.add(xRing, innerRing, xBar1, xBar2, xCore1, xCore2);

    // 4 illuminated corner beacon posts + soft glowing lamp halos
    const postMat = sciFiMat(0x4b5868, { roughness: 0.42, metalness: 0.72 });
    const glowCv = document.createElement('canvas');
    glowCv.width = 64; glowCv.height = 64;
    const gctx = glowCv.getContext('2d');
    const gg = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gg.addColorStop(0, 'rgba(255,235,160,0.95)');
    gg.addColorStop(0.35, 'rgba(255,190,72,0.45)');
    gg.addColorStop(1, 'rgba(255,160,40,0)');
    gctx.fillStyle = gg; gctx.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(glowCv);
    this.bargeBeacons = [];
    for (const [bx, bz, idx] of [[-6.15, -9.85, 0], [6.15, -9.85, 1], [-6.15, 9.85, 2], [6.15, 9.85, 3]]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), postMat);
      pod.position.set(bx, 0.72, bz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.85, 10), postMat);
      post.position.set(bx, 1.62, bz);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe48a });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
      bulb.position.set(bx, 2.62, bz);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(bx, 2.62, bz);
      halo.scale.set(2.4, 2.4, 1);
      barge.add(pod, post, bulb, halo);
      this.bargeBeacons.push({ halo, phase: idx * 0.8 });
    }
    this.stageGrp.add(barge);
    this.droneShip = barge;

    // Build Falcon 9 Stage 1 only
    this.rkt = buildRocketModel(getMissionById('falcon9'));
    if (this.rkt.stage2) this.rkt.stage2.visible = false;
    if (this.rkt.fairingL) this.rkt.fairingL.visible = false;
    if (this.rkt.fairingR) this.rkt.fairingR.visible = false;
    if (this.rkt.payload) this.rkt.payload.visible = false;
    this.rkt.root.rotation.set(0, 0, 0);
    this.stageGrp.add(this.rkt.root);

    this.mode = 'booster';
    this.bAlt = 95;
    this.bVel = -26;
    this.bFuel = 1.0;
    this.bLegs = 0;
    this.throttle = 0.0;
    this.camAz = 0.55; this.camEl = 0.22; this.camDist = 28;
    const mqB = $('lh-maxq');
    if (mqB) { mqB.classList.add('hidden'); mqB.textContent = ''; }
    this._renderHud();
    const thr = $('lh-thr');
    if (thr) thr.value = '0';
  }

  _completeOrbit() {
    const tAlt = this.mission?.targetAlt || 190;
    const finalAlt = Math.max(180, this.altKm || tAlt);
    const vOrb = Math.sqrt(398600.44 / (6371 + finalAlt));
    this.altKm = finalAlt;
    const nearCircular = this.autoGuide || (Math.abs(this.vy) < 0.04 && Math.abs(this.velKms - vOrb) / vOrb < 0.005);
    if (nearCircular) {
      // Precision vernier circularization cutoff: keeps |AP - PE| <= 2 km (e < 0.0002)
      this.velKms = clamp(this.velKms, vOrb * 0.99993, vOrb * 1.00007);
      this.vx = this.velKms;
      this.vy = 0;
      this.pitchDeg = clamp(this.pitchDeg, 88, 90);
    } else {
      this.velKms = Math.hypot(this.vx, this.vy);
      this.pitchDeg = clamp(this.pitchDeg, 0, 90);
    }
    this.mode = 'orbit';
    this.throttle = 0;
    this._effThrottle = 0;
    this.gLoad = 0.0;
    const mqO = $('lh-maxq');
    if (mqO) { mqO.classList.add('hidden'); mqO.textContent = ''; }
    if (!this.fairingGone) this.jettisonFairing(true);
    SAVE.launchedMissions = SAVE.launchedMissions || {};
    const first = !SAVE.launchedMissions[this.mission.id];
    SAVE.launchedMissions[this.mission.id] = { at: Date.now(), port: this.port.id, maxQBonus: this.maxQBonus };
    const bonus = (first ? this.mission.rewardCrystals : 10) + (this.maxQBonus ? 12 : 0);
    SAVE.crystals = (SAVE.crystals || 0) + bonus;
    // Unlock linked probe Cosmic Signature automatically when launched!
    if (this.mission.targetSig) {
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      SAVE.discoveredSigs[this.mission.targetSig] = SAVE.discoveredSigs[this.mission.targetSig] || Date.now();
    }
    persistSave();
    updateHudReadouts();
    if (typeof orbitalStation !== 'undefined') orbitalStation?.syncProgress();
    const { ap, pe } = this._computeApPe();
    const orbitLabel = Math.abs(ap - pe) <= 10 ? 'Circular LEO' : 'Elliptical LEO';
    if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
      window.CosmicJournal.record({
        kind: 'rocket',
        id: this.mission.id,
        title: `${this.mission.rocket} · ${this.mission.mission}`,
        subtitle: `${orbitLabel} ${Math.round(this.altKm)} km (${ap}/${pe} km) · ${this.velKms.toFixed(2)} km/s (${this.port.shortName})`
      });
    }
    audio?.triumph();
    this._renderHud();
  }

  // Exact Newtonian vis-viva orbital transfer solver (Moon TLI & patched-conic Mars TMI)
  _computeTransferPhysics(dvOverride = null) {
    const RE = 6371.0;
    const MU = 398600.44;
    const hp = this.tLeoAltKm || 190;
    const rp = RE + hp;
    const vCirc = Math.sqrt(MU / rp);
    const vEsc = Math.sqrt((2 * MU) / rp);
    const isMars = this.tTarget === 'mars';

    const raMoon = RE + 384400.0;
    const dvMoon = Math.sqrt((2 * MU * raMoon) / (rp * (rp + raMoon))) - vCirc;

    const MU_SUN = 132712440018.0;
    const rEarthKm = 149597870.7;
    const rMarsKm = 1.524 * rEarthKm;
    const vEarth = Math.sqrt(MU_SUN / rEarthKm);
    const vHelioMars = Math.sqrt((2 * MU_SUN * rMarsKm) / (rEarthKm * (rEarthKm + rMarsKm)));
    const vInfMars = vHelioMars - vEarth;
    const dvMars = Math.sqrt(vEsc * vEsc + vInfMars * vInfMars) - vCirc;

    const dvTarget = isMars ? dvMars : dvMoon;
    const dv = dvOverride !== null ? dvOverride : (this.tDvFrac * dvTarget);
    const v = vCirc + dv;
    const eps = 0.5 * v * v - MU / rp;

    let apogeeKm = hp;
    let isEscape = false;
    if (eps < -0.05) {
      const a = -MU / (2 * eps);
      apogeeKm = Math.max(hp, (2 * a - rp) - RE);
    } else {
      isEscape = true;
      apogeeKm = Infinity;
    }

    let helioApAU = 1.0;
    if (isMars && v > vEsc) {
      const vInf = Math.sqrt(Math.max(0, v * v - vEsc * vEsc));
      const vHelio = vEarth + vInf;
      const epsSun = 0.5 * vHelio * vHelio - MU_SUN / rEarthKm;
      if (epsSun < -1.0) {
        const aSun = -MU_SUN / (2 * epsSun);
        helioApAU = Math.max(1.0, (2 * aSun - rEarthKm) / rEarthKm);
      } else {
        helioApAU = Infinity;
      }
    }
    return { hp, rp, vCirc, vEsc, dvTarget, dv, v, eps, apogeeKm, isEscape, helioApAU };
  }

  // Honest proportional apogee fraction (0 = LEO 190 km, 1 = Target Moon 384,400 km or Mars 1.524 AU)
  // Shared between the 3D Hohmann arc and 2D SVG transfer orbit diagram so 67,600 km sits truthfully at ~17.6%!
  _transferScaleFrac(phys = null) {
    const p = phys || this._computeTransferPhysics();
    const hp = p.hp || this.tLeoAltKm || 190;
    if (this.tTarget === 'mars') {
      if (!p.isEscape) {
        return clamp((p.apogeeKm - hp) / Math.max(1, 384400 - hp), 0, 1) * 0.30;
      }
      return 0.30 + clamp((p.helioApAU - 1.0) / 0.524, 0, 1.05) * 0.70;
    }
    if (p.isEscape) return 1.04;
    return clamp((p.apogeeKm - hp) / Math.max(1, 384400 - hp), 0, 1.04);
  }

  _isTransferMatched(phys = null) {
    const p = phys || this._computeTransferPhysics();
    if (this.tTarget === 'mars') {
      return p.isEscape && isFinite(p.helioApAU) && p.helioApAU >= 1.48 && p.helioApAU <= 1.58;
    }
    return !p.isEscape && p.apogeeKm >= 355000 && p.apogeeKm <= 435000;
  }

  // --- Playable Moon & Mars Hohmann Transfer Burn (v6.0) -------------------
  _transferTargetForMission(ms = this.mission) {
    if (!ms) return 'moon';
    const isDeep = ms.id === 'jwst_ariane' || ms.id === 'voyager1_titan' || ms.id === 'parker_delta' || ms.id === 'hayabusa2' || !!ms.targetSig;
    return isDeep ? 'mars' : 'moon';
  }

  _bindTransferKeys() {
    if (this._tKeysBound || typeof window === 'undefined') return;
    this._tKeysBound = true;
    window.addEventListener('keydown', e => {
      if (this.active && this.mode === 'transfer' && e.key === ' ') {
        this.tSpaceHeld = true;
      }
    });
    window.addEventListener('keyup', e => {
      if (e.key === ' ') this.tSpaceHeld = false;
    });
    window.addEventListener('blur', () => {
      this.tSpaceHeld = false;
      this.tBtnHeld = false;
    });
  }

  _injectTransferCss() {
    if (this._tCssInjected || typeof document === 'undefined') return;
    this._tCssInjected = true;
    if (document.getElementById('v6-transfer-css')) return;
    const st = document.createElement('style');
    st.id = 'v6-transfer-css';
    st.textContent = `
      .lh-t-wrap { display: flex; flex-direction: column; gap: 6px; min-width: min(360px, 100%); flex: 1 1 280px; }
      .lh-t-diag { width: 100%; height: 58px; border-radius: 10px; background: rgba(4, 12, 26, 0.72); border: 1px solid rgba(110,231,255,0.24); overflow: hidden; }
      .lh-t-diag svg { width: 100%; height: 100%; display: block; }
      .lh-t-lbl { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: var(--font-mono); font-size: 10.5px; color: #d8f2ff; }
      .lh-t-lbl b { color: #ffd166; }
      .lh-t-track { position: relative; height: 12px; border-radius: 99px; background: rgba(255,255,255,0.10); border: 1px solid rgba(110,231,255,0.34); overflow: hidden; }
      .lh-t-sweet { position: absolute; top: 0; bottom: 0; left: 96%; width: 4%; background: rgba(74, 214, 154, 0.42); border-left: 2px solid #4ad69a; box-shadow: inset 0 0 8px rgba(74,214,154,0.55); pointer-events: none; }
      .lh-t-fill { position: relative; z-index: 1; display: block; height: 100%; width: 0%; border-radius: 99px; background: linear-gradient(90deg, #38bdf8, #5be4ff); transition: background 0.14s ease; }
      .lh-t-fill.sweet { background: linear-gradient(90deg, #4ad69a, #ffd166); box-shadow: 0 0 12px rgba(255,209,102,0.55); }
      .lh-t-fill.gold { background: linear-gradient(90deg, #f59e0b, #ffd166, #fff3b8); box-shadow: 0 0 12px rgba(255,209,102,0.55); }
      .lh-t-acts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .lh-burn-btn { padding: 6px 14px; border-radius: 8px; border: 1px solid #ffd166; background: linear-gradient(135deg, rgba(230,122,22,0.88), rgba(244,180,42,0.86)); color: #fffdf5; font-family: var(--font-mono); font-size: 11px; font-weight: 800; letter-spacing: 0.4px; cursor: pointer; user-select: none; touch-action: none; box-shadow: 0 0 14px rgba(255,180,50,0.30); }
      .lh-burn-btn:active, .lh-burn-btn.on { transform: scale(0.97); box-shadow: 0 0 22px rgba(255,209,102,0.68); background: linear-gradient(135deg, #f97316, #ffd166); color: #1a1204; }
    `;
    document.head.appendChild(st);
  }

  startTransfer(targetId = null) {
    if (!this.mission) this.mission = getMissionById(this.selMissionId || 'apollo11');
    if (!this.port) this.port = getSpaceportById(this.selPortId || this.mission.spaceport);
    if (!this.active) {
      if (G.state !== 'run') startVoyage(G.diff || 'medium');
      if (G.phase === 'surface') leaveSurfaceToSpace(true);
      this.active = true;
      G.phase = 'launch';
      G.phaseT = 0;
      updateControlVisibility();
      show('launch-hud', true);
    }
    const leoAlt = Math.round(clamp(this.altKm > 100 ? this.altKm : (this.mission?.targetAlt || 190), 160, 260));
    this._bindTransferKeys();
    this._injectTransferCss();
    this._clearScene();

    const dest = targetId || this._transferTargetForMission(this.mission);
    const isMars = dest === 'mars';
    this.tTarget = isMars ? 'mars' : 'moon';
    this.tLeoAltKm = leoAlt;
    this.tPhase = 'burn';
    this.tDvFrac = 0.0;
    this.tTargetDv = this._computeTransferPhysics(0).dvTarget;
    this.tCoast = 0.0;
    this.tAutoBurn = false;
    this.tSpaceHeld = false;
    this.tBtnHeld = false;
    this.tWasBurning = false;
    this.tLeoR = 11.2;
    this.tTargetR = isMars ? 48.0 : 44.0;
    this.cockpitView = false;
    this._hideCockpitRig();
    this._hintText = '';
    this._hintTimer = 0;

    // Deep-space star backdrop (100% disposed via stageGrp in _clearScene)
    const skyM = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 c = mix(vec3(0.014, 0.032, 0.072), vec3(0.005, 0.009, 0.022), smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.stageGrp.add(new THREE.Mesh(new THREE.SphereGeometry(560, 24, 18), skyM));

    const rng = makeRng(6240);
    const sn = 1400, spos = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - u * u)) * 460;
      spos[i * 3] = Math.cos(a) * r; spos[i * 3 + 1] = u * 460; spos[i * 3 + 2] = Math.sin(a) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(spos, 3));
    this.starsPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xeaf4ff, size: 1.5, transparent: true, opacity: 0.94, depthWrite: false }));
    this.stageGrp.add(this.starsPts);

    // Glowing Earth at origin (0, 0, 0) — pure 3D spherical noise (ZERO polar UV pinch or seam!)
    const earthMat = new THREE.ShaderMaterial({
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float hash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise3(vec3 x) {
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
            mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
            f.z
          );
        }
        float fbm3(vec3 p) {
          return noise3(p) * 0.56 + noise3(p * 2.18 + vec3(3.1, -1.7, 2.4)) * 0.29 + noise3(p * 4.45 + vec3(-2.3, 4.1, -1.9)) * 0.15;
        }
        void main() {
          vec3 sp = normalize(vP);
          float land = fbm3(sp * 2.55 + vec3(1.4, 0.6, -0.9));
          float ang = uTime * 0.038;
          float cs = cos(ang), sn = sin(ang);
          vec3 cp = vec3(sp.x * cs - sp.z * sn, sp.y, sp.x * sn + sp.z * cs);
          float cld = smoothstep(0.54, 0.76, fbm3(cp * 3.6 + vec3(4.2, -1.3, 2.7)));
          float ice = smoothstep(0.83, 0.93, abs(sp.y) + (land - 0.5) * 0.14);
          vec3 ocean = mix(vec3(0.03, 0.18, 0.48), vec3(0.06, 0.30, 0.66), smoothstep(0.32, 0.56, land));
          vec3 green = mix(vec3(0.15, 0.45, 0.27), vec3(0.52, 0.48, 0.32), smoothstep(0.62, 0.80, land));
          vec3 base = mix(ocean, green, smoothstep(0.53, 0.59, land));
          base = mix(base, vec3(0.92, 0.96, 1.0), ice * 0.88);
          base = mix(base, vec3(0.96, 0.98, 1.0), cld * 0.62);
          float ndl = max(dot(vN, normalize(vec3(0.55, 0.52, 0.64))), 0.10);
          float fres = pow(max(1.0 - max(dot(vN, vV), 0.0), 0.0001), 3.0);
          vec3 col = base * (0.28 + ndl * 0.95) + vec3(0.32, 0.76, 1.0) * fres * 1.45;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(7.2, 48, 36), earthMat);
    const earthLimb = new THREE.Mesh(
      new THREE.SphereGeometry(7.68, 36, 28),
      new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.26, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    earth.add(earthLimb);
    this.stageGrp.add(earth);
    this.tEarth = earth;

    // LEO parking orbit ring & Target Moon/Mars orbit ring (TorusGeometry)
    const leoRing = new THREE.Mesh(
      new THREE.TorusGeometry(this.tLeoR, 0.085, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x5be4ff, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    leoRing.rotation.x = Math.PI * 0.5;
    this.stageGrp.add(leoRing);

    const tgtOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(this.tTargetR, 0.11, 8, 128),
      new THREE.MeshBasicMaterial({ color: isMars ? 0xff9466 : 0xa8d4ff, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    tgtOrbitRing.rotation.x = Math.PI * 0.5;
    this.stageGrp.add(tgtOrbitRing);

    // Target World: pinch-free 3D spherical shader for cratered Moon OR dusty ochre Mars + capture ring
    const tRad = isMars ? 4.1 : 3.4;
    const tgtGrp = new THREE.Group();
    const tgtMat = isMars
      ? new THREE.ShaderMaterial({
          vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
          fragmentShader: `
            varying vec3 vN; varying vec3 vV; varying vec3 vP;
            float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
            float noise3(vec3 x) {
              vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(mix(hash3(i), hash3(i+vec3(1,0,0)), f.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),
                         mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y), f.z);
            }
            void main() {
              vec3 sp = normalize(vP);
              float n = noise3(sp * 3.1 + vec3(1.2, 0.4, 2.0)) * 0.62 + noise3(sp * 7.2 + vec3(-2.1, 0.9, 1.5)) * 0.38;
              vec3 base = mix(vec3(0.56, 0.22, 0.13), vec3(0.86, 0.44, 0.25), smoothstep(0.32, 0.72, n));
              float cap = smoothstep(0.84, 0.94, abs(sp.y));
              base = mix(base, vec3(0.95, 0.92, 0.88), cap * 0.85);
              float ndl = max(dot(vN, normalize(vec3(0.55, 0.52, 0.64))), 0.12);
              float fres = pow(max(1.0 - max(dot(vN, vV), 0.0), 0.0001), 3.0);
              vec3 col = base * (0.30 + ndl * 0.95) + vec3(1.0, 0.58, 0.36) * fres * 0.95;
              gl_FragColor = vec4(col, 1.0);
            }`
        })
      : new THREE.ShaderMaterial({
          vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vP = normalize(position); vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
          fragmentShader: `
            varying vec3 vN; varying vec3 vV; varying vec3 vP;
            float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
            float noise3(vec3 x) {
              vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(mix(hash3(i), hash3(i+vec3(1,0,0)), f.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),
                         mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y), f.z);
            }
            void main() {
              vec3 sp = normalize(vP);
              float maria = noise3(sp * 2.6 + vec3(0.7, -1.2, 1.9)) * 0.65 + noise3(sp * 6.0) * 0.35;
              float cr = noise3(sp * 14.0);
              vec3 base = mix(vec3(0.42, 0.44, 0.48), vec3(0.80, 0.82, 0.86), smoothstep(0.38, 0.66, maria));
              base *= 0.84 + 0.24 * cr;
              float ndl = max(dot(vN, normalize(vec3(0.55, 0.52, 0.64))), 0.14);
              float fres = pow(max(1.0 - max(dot(vN, vV), 0.0), 0.0001), 2.8);
              vec3 col = base * (0.28 + ndl * 0.96) + vec3(0.76, 0.88, 1.0) * fres * 0.52;
              gl_FragColor = vec4(col, 1.0);
            }`
        });
    const tgtMesh = new THREE.Mesh(new THREE.SphereGeometry(tRad, 40, 30), tgtMat);
    tgtGrp.add(tgtMesh);
    if (isMars) {
      const mAtmo = new THREE.Mesh(
        new THREE.SphereGeometry(tRad * 1.09, 28, 20),
        new THREE.MeshBasicMaterial({ color: 0xff8a5a, transparent: true, opacity: 0.22, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      tgtGrp.add(mAtmo);
    }
    const capRing = new THREE.Mesh(
      new THREE.TorusGeometry(tRad * 1.52, 0.11, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    capRing.rotation.x = Math.PI * 0.5;
    tgtGrp.add(capRing);
    this.stageGrp.add(tgtGrp);
    this.tTargetObj = tgtGrp;
    this.tTargetRing = capRing;

    // Live dotted glowing Hohmann Transfer Arc (36 instanced glowing sphere beads)
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.94,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const arcInst = new THREE.InstancedMesh(GEO.sphereLo, arcMat, this.tArcCount);
    arcInst.frustumCulled = false;
    this._tScale.set(0.35, 0.35, 0.35);
    this._tMat.compose(this._tPos.set(0, 0, 0), this._tQuat.identity(), this._tScale);
    for (let i = 0; i < this.tArcCount; i++) {
      arcInst.setMatrixAt(i, this._tMat);
      arcInst.setColorAt(i, this._tColCyan);
    }
    arcInst.instanceMatrix.needsUpdate = true;
    if (arcInst.instanceColor) arcInst.instanceColor.needsUpdate = true;
    this.stageGrp.add(arcInst);
    this.tArcInst = arcInst;

    // Glowing upper-stage spacecraft (Stage 2 + mission payload + live engine plume)
    const craft = new THREE.Group();
    this.rkt = buildRocketModel(this.mission);
    if (this.rkt.stage1) this.rkt.stage1.visible = false;
    if (this.rkt.fairingL) this.rkt.fairingL.visible = false;
    if (this.rkt.fairingR) this.rkt.fairingR.visible = false;
    if (this.rkt.stage2) this.rkt.stage2.position.y = -1.2;
    this.rkt.root.scale.setScalar(0.52);
    this.rkt.root.rotation.set(Math.PI * 0.5, 0, 0); // nose along +Z for lookAt()
    craft.add(this.rkt.root);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: typeof TEX_STAR !== 'undefined' ? TEX_STAR : null,
      color: 0x7ef0ff, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(3.8, 3.8, 1);
    craft.add(halo);
    this.stageGrp.add(craft);
    this.tCraft = craft;
    this.tCraftHalo = halo;

    this.mode = 'transfer';
    this.throttle = 0;
    this.camAz = 0.16;
    this.camEl = 0.76;
    this.camDist = isMars ? 76 : 70;
    this.tFocus.set(-this.tTargetR * 0.32, 0, -this.tTargetR * 0.16);
    const mqT = $('lh-maxq');
    if (mqT) { mqT.classList.add('hidden'); mqT.textContent = ''; }

    this._updateTransferVisuals(0.016, performance.now() * 0.001);
    this._renderHud();
    audio?.orbitEngage?.();
  }

  _evalHohmannPos(nu, rA, out) {
    const rP = this.tLeoR;
    const denom = Math.max(rA + rP, 0.001);
    const e = (rA - rP) / denom;
    const p = (2 * rP * rA) / denom;
    const r = p / Math.max(0.05, 1 + e * Math.cos(nu));
    return out.set(Math.cos(nu) * r, 0, -Math.sin(nu) * r);
  }

  _lockTransferCoast() {
    if (this.mode !== 'transfer' || this.tPhase !== 'burn') return;
    this.tPhase = 'coast';
    this.tCoast = 0;
    this.throttle = 0;
    this.tSpaceHeld = false;
    this.tBtnHeld = false;
    this.tWasBurning = false;
    if (this.rkt) this._scaleFlames(this.rkt.flames2, false, 0, 0);
    this._tPos.set(this.tLeoR, 0, 0);
    this.fx.burst(this._tPos, { count: 36, speed: 6.5, size: 0.75, life: 0.9, colors: [0xffd166, 0xfff3b8, 0x4ad69a] });
    audio?.boost?.();
    audio?.crystal?.(true);
    const lbl = this.tTarget === 'mars' ? 'Trans-Mars Injection (TMI)' : 'Trans-Lunar Injection (TLI)';
    this._flashHint(`✓ ${lbl} Matched! Coasting along golden Hohmann arc…`, 3.0);
    this._renderHud();
  }

  _completeTransfer() {
    if (this.mode !== 'transfer') return;
    this.mode = 'transfer_done';
    this.tPhase = 'captured';
    this.tCoast = 1.0;
    this.throttle = 0;
    if (this.rkt) this._scaleFlames(this.rkt.flames2, false, 0, 0);
    SAVE.crystals = (SAVE.crystals || 0) + 25;
    persistSave();
    updateHudReadouts();
    if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
      const isMars = this.tTarget === 'mars';
      const lbl = isMars ? 'Trans-Mars Injection (TMI)' : 'Trans-Lunar Injection (TLI)';
      window.CosmicJournal.record({
        kind: 'rocket',
        id: `${this.mission?.id || 'transfer'}_${this.tTarget}`,
        title: `${lbl} → ${isMars ? 'Mars' : 'The Moon'}`,
        subtitle: `Hohmann transfer capture · ${(this.tDvFrac * this.tTargetDv).toFixed(2)} km/s ΔV`
      });
    }
    this._tTgtPos.set(-this.tTargetR, 0, 0);
    this.fx.burst(this._tTgtPos, { count: 46, speed: 9.0, size: 1.05, life: 1.15, colors: [0xffd166, 0xfff3b8, 0x5be4ff] });
    audio?.triumph?.();
    this._renderHud();
  }

  _updateTransferVisuals(dt, t) {
    if (!this.tArcInst || !this.tTargetObj || !this.tCraft) return;
    const isMars = this.tTarget === 'mars';
    if (this.tEarth) this.tEarth.rotation.y += dt * 0.16;

    // Target orbital phasing: Moon/Mars glides forward to meet our craft at apoapsis!
    const coastEase = this.tCoast * this.tCoast * (3 - 2 * this.tCoast);
    const tgtAng = this.tPhase === 'burn'
      ? Math.PI - 0.36 + Math.sin(t * 0.45) * 0.008
      : lerp(Math.PI - 0.36, Math.PI, coastEase);
    this._tTgtPos.set(Math.cos(tgtAng) * this.tTargetR, 0, -Math.sin(tgtAng) * this.tTargetR);
    this.tTargetObj.position.copy(this._tTgtPos);
    if (this.tTargetObj.children[0]) this.tTargetObj.children[0].rotation.y += dt * (isMars ? 0.22 : 0.10);

    const phys = this._computeTransferPhysics();
    const inSweet = this._isTransferMatched(phys);
    const isGoldArc = this.tPhase !== 'burn';
    if (this.tTargetRing) {
      const pulse = 0.72 + 0.28 * Math.sin(t * (inSweet || isGoldArc ? 6.5 : 3.0));
      this.tTargetRing.scale.setScalar(0.96 + pulse * 0.08);
      this.tTargetRing.material.opacity = (inSweet || isGoldArc) ? (0.55 + pulse * 0.40) : (0.30 + pulse * 0.22);
      this.tTargetRing.material.color.setHex((inSweet || isGoldArc) ? 0xffd166 : (isMars ? 0xff9466 : 0x5be4ff));
    }

    // Honest proportional apoapsis scaling from circular LEO -> target Moon/Mars orbit via vis-viva physics
    const apProg = this._transferScaleFrac(phys);
    const burnR = lerp(this.tLeoR, this.tTargetR, clamp(apProg, 0, 1.04));
    const rA = this.tPhase === 'burn' ? burnR : this.tTargetR;

    // Keplerian coast progress (fast near Earth periapsis -> graceful deceleration at apoapsis capture!)
    const craftNu = this.tPhase === 'burn'
      ? 0
      : Math.PI * 0.955 * (1 - Math.pow(Math.max(0, 1 - this.tCoast), 1.48));

    // Update 36 glowing dotted Hohmann arc beads
    const N = this.tArcCount;
    this._tQuat.identity();
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const nu = u * Math.PI;
      this._evalHohmannPos(nu, rA, this._tPos);
      const wave = 0.78 + 0.22 * Math.sin(t * 6.5 - i * 0.45);
      const passed = this.tPhase !== 'burn' && nu < craftNu;
      const sz = (0.34 + 0.16 * Math.sin(u * Math.PI)) * (passed ? 0.62 : (0.92 + 0.18 * wave)) * (inSweet || isGoldArc ? 1.16 : 1.0);
      this._tScale.set(sz, sz, sz);
      this._tMat.compose(this._tPos, this._tQuat, this._tScale);
      this.tArcInst.setMatrixAt(i, this._tMat);

      if (isGoldArc) {
        this._tCol.copy(this._tColGoldHot).lerp(this._tColGold, u).multiplyScalar(passed ? 0.28 : (0.78 + 0.22 * wave));
      } else if (inSweet) {
        this._tCol.copy(this._tColGreen).lerp(this._tColGold, u).multiplyScalar(0.85 + 0.18 * wave);
      } else {
        this._tCol.copy(this._tColCyan).multiplyScalar((0.55 + 0.45 * wave) * (0.45 + 0.55 * (1 - u * 0.35)));
      }
      this.tArcInst.setColorAt(i, this._tCol);
    }
    this.tArcInst.instanceMatrix.needsUpdate = true;
    if (this.tArcInst.instanceColor) this.tArcInst.instanceColor.needsUpdate = true;

    // Position & orient upper-stage spacecraft tangent to the Hohmann transfer ellipse
    this._evalHohmannPos(craftNu, rA, this._tPos);
    this._evalHohmannPos(Math.min(Math.PI, craftNu + 0.04), rA, this._tAhead);
    this.tCraft.position.copy(this._tPos);
    this.tCraft.lookAt(this._tAhead);

    const burning = this.mode === 'transfer' && this.tPhase === 'burn' && this.throttle > 0.02;
    const flk = 0.88 + Math.sin(t * 58) * 0.12;
    if (this.rkt) this._scaleFlames(this.rkt.flames2, burning, 1.05, 1.65 * flk);
    if (this.tCraftHalo) {
      const hs = (burning ? 5.2 : 3.4) + Math.sin(t * 7.0) * 0.4;
      this.tCraftHalo.scale.set(hs, hs, 1);
      this.tCraftHalo.material.color.setHex(isGoldArc ? 0xffd166 : (burning ? 0xfff0a8 : 0x7ef0ff));
    }

    // Smooth camera focus glides from whole-transfer tactical view -> Lunar/Mars capture close-up!
    const targetFocusX = lerp(-this.tTargetR * 0.32, this._tTgtPos.x, coastEase * 0.86);
    const targetFocusZ = lerp(-this.tTargetR * 0.16, this._tTgtPos.z, coastEase * 0.86);
    this.tFocus.x = damp(this.tFocus.x, targetFocusX, 3.2, dt);
    this.tFocus.y = 0;
    this.tFocus.z = damp(this.tFocus.z, targetFocusZ, 3.2, dt);
    if (this.tPhase !== 'burn' && !pointer.dragging) {
      const wantDist = lerp(isMars ? 76 : 70, 26, coastEase);
      this.camDist = damp(this.camDist, wantDist, 2.2, dt);
      this.camEl = damp(this.camEl, lerp(0.76, 0.34, coastEase), 2.2, dt);
    }
  }

  // Test/jump helper for fast milestone snapshots
  setAscentState(altKm, velKms, pitchDeg, stage = 1) {
    this.mode = 'ascent';
    this.altKm = altKm;
    this.velKms = velKms;
    this.pitchDeg = pitchDeg;
    const pr = THREE.MathUtils.degToRad(pitchDeg);
    this.vx = velKms * Math.sin(pr);
    this.vy = velKms * Math.cos(pr);
    this.throttle = 0.85;
    this._effThrottle = 0.85;
    this._orbAngle = clamp((altKm / 190) * 0.28, 0, 0.45);
    this._orbitAchieved = false;
    this._orbitPulseT = 0;
    if (stage === 2 && this.stageNum === 1) this.separateStage(true);
    this._updateVisuals(0.016, performance.now() * 0.001);
  }

  update(dt, t, camera) {
    if (!this.active) return;
    const isBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const isTransfer = this.mode === 'transfer' || this.mode === 'transfer_done';
    const look = pointer.consumeLook();
    const zoom = pointer.consumeZoom();
    if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
      if (this.cockpitView && !isBooster && !isTransfer && typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.addLook) {
        CockpitRide.rig.addLook(look.dx, look.dy);
      } else {
        this.camAz -= look.dx * 0.006;
        this.camEl = clamp(this.camEl + look.dy * 0.005, -0.35, 1.32);
      }
    }
    if (zoom !== 1 && !this.cockpitView) this.camDist = clamp(this.camDist * zoom, isTransfer ? 18 : 10, isTransfer ? 115 : 68);

    if (this._hintTimer > 0) {
      this._hintTimer = Math.max(0, this._hintTimer - dt);
      if (this._hintTimer <= 0) $('lh-hint')?.classList.add('hidden');
    }

    // Keyboard flight controls
    if (this.mode === 'ascent') {
      if (keysDown.has('w') || keysDown.has('ArrowUp')) this.throttle = clamp(this.throttle + dt * 0.9, 0, 1);
      if (keysDown.has('s') || keysDown.has('ArrowDown')) this.throttle = clamp(this.throttle - dt * 0.9, 0, 1);
      if (!this.autoGuide) {
        if (keysDown.has('d') || keysDown.has('ArrowRight')) this.pitchDeg = clamp(this.pitchDeg + dt * 28, 0, 90);
        if (keysDown.has('a') || keysDown.has('ArrowLeft')) this.pitchDeg = clamp(this.pitchDeg - dt * 28, 0, 90);
      }
    } else if (this.mode === 'booster') {
      if (keysDown.has('w') || keysDown.has('ArrowUp') || keysDown.has(' ')) this.throttle = clamp(this.throttle + dt * 2.4, 0, 1);
      else if (keysDown.has('s') || keysDown.has('ArrowDown')) this.throttle = clamp(this.throttle - dt * 2.4, 0, 1);
      else if (this.autoGuide) {
        // Gentle kids hover-slam assist
        const wantV = -clamp(this.bAlt * 0.42, 1.6, 22);
        this.throttle = clamp((wantV - this.bVel) * 0.14 + 0.34, 0, 1);
      }
    }

    if (this.mode === 'countdown') {
      const prev = Math.ceil(this.tCount);
      this.tCount -= dt;
      if (Math.ceil(this.tCount) !== prev && this.tCount > 0) audio?.tone(440, { type: 'sine', dur: 0.12, vol: 0.12 });
      // Retract umbilical arms smoothly starting at T-1.8s
      const ret = clamp((1.8 - this.tCount) / 1.4, 0, 1);
      this.pad?.umbilicalArms?.forEach(a => { a.rotation.y = lerp(a.userData.restY || 0, a.userData.retractY || -1.45, ret); });
      if (this.tCount <= 0.4) {
        this.fx.spawn(new THREE.Vector3((Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3), {
          color: 0xf4f7fb, size: 1.4 + Math.random() * 1.4, life: 0.8, vel: new THREE.Vector3((Math.random() - 0.5) * 14, 1.5, (Math.random() - 0.5) * 14)
        });
      }
      if (this.tCount <= 0) {
        this.mode = 'ascent';
        this.pad?.holdClamps?.forEach(c => { c.rotation.x = c.userData.releaseX || 0.95; });
        audio?.liftoff();
        this._renderHud();
      }
    } else if (this.mode === 'ascent') {
      // True integrated 2D polar gravity-turn rocket ascent physics (thrust, drag, gravity, centrifugal & Coriolis)
      this.missionTime += dt;
      const ms = this.mission;
      const RE = 6371.0;
      const MU = 398600.44;
      const G0 = 9.80665;
      const targetAlt = ms.targetAlt || 190;
      const s1Burn = Math.max(8, ms.s1Burn || 19);
      const s2Burn = Math.max(8, ms.s2Burn || 15);
      // Compress real ~155 s Stage-1 & ~345 s Stage-2 orbital burns into the playable mission durations
      const timeScale = this.stageNum === 1 ? (155 / s1Burn) : (345 / s2Burn);

      const r = RE + Math.max(0, this.altKm);
      const gMs2 = G0 * Math.pow(RE / r, 2);
      const gKms2 = gMs2 / 1000;
      const vOrb = Math.sqrt(MU / r);

      const hasFuel = this.stageNum === 1 ? this.fuel1 > 0 : this.fuel2 > 0;
      // Realistic propellant depletion increases TWR as stage mass drops
      const mFrac = this.stageNum === 1 ? (0.28 + 0.72 * this.fuel1) : (0.22 + 0.78 * this.fuel2);
      const rawTwr = Math.min(this.stageNum === 1 ? 4.2 : 3.8, (this.stageNum === 1 ? 1.42 : 1.04) / mFrac);

      // Authentic SECO automatic throttle taper as horizontal velocity converges onto circular LEO vis-viva
      let effThrottle = hasFuel ? this.throttle : 0;
      if (this.stageNum === 2 && hasFuel) {
        const dvLeft = Math.max(0, vOrb - this.vx);
        if (dvLeft < 0.28) {
          effThrottle *= clamp(dvLeft / 0.28, 0.05, 1.0);
        }
      }
      this._effThrottle = effThrottle;

      const aThrustMs2 = effThrottle * rawTwr * G0;
      const aThrustKms2 = aThrustMs2 / 1000;

      // Smooth strictly monotonic gravity-turn guidance: vertical (0 deg) -> Stage-1 pitchover -> horizontal LEO (90 deg)
      if (this.autoGuide) {
        const gNet = Math.max(0, gKms2 - (this.vx * this.vx) / r);
        if (this.stageNum === 1) {
          const s1Cap = clamp(75.5 - (targetAlt - 180) * 0.16, 68, 76);
          const tgt = this.altKm < 0.8
            ? 0
            : Math.pow(clamp((this.altKm - 0.8) / 66.0, 0, 1), 0.58) * s1Cap;
          this.pitchDeg = clamp(damp(this.pitchDeg, Math.max(this.pitchDeg, tgt), 2.6, dt), this.pitchDeg, 88);
        } else {
          // Closed-loop Powered Explicit Guidance (PEG) with exact Tsiolkovsky time-to-go:
          // monotonically advances pitch toward 90.0 deg horizontal (ZERO dip, ZERO nose-down > 90 deg!)
          const dvLeft = Math.max(0.02, vOrb - this.vx);
          const tGo = clamp((345 / 0.78) * mFrac * (1 - Math.exp(-0.22167 * dvLeft)), 3.0, 340);
          const altErr = targetAlt - this.altKm;
          const aRadPeg = (6 * altErr - 4 * this.vy * tGo) / (tGo * tGo);
          const aVertNeed = gNet + clamp(aRadPeg, -gNet, 0.008);
          const cosP = clamp(aVertNeed / Math.max(aThrustKms2, 0.002), 0.0, 0.52);
          const pegPitch = THREE.MathUtils.radToDeg(Math.acos(cosP));
          const tgt = clamp(Math.max(this.pitchDeg, pegPitch), this.pitchDeg, 90.0);
          const maxSlew = (dvLeft < 1.5 ? 18.0 : 8.5) * dt;
          const nextP = damp(this.pitchDeg, tgt, 3.2, dt);
          this.pitchDeg = clamp(this.pitchDeg + clamp(nextP - this.pitchDeg, 0, maxSlew), this.pitchDeg, 90.0);
        }
      }

      // Real exponential atmosphere density & aerodynamic drag: rho = 1.225 * exp(-altKm / 7.5)
      const rho = 1.225 * Math.exp(-Math.max(0, this.altKm) / 7.5);
      const vRelX = this.vx - this.vx0;
      const vRelY = this.vy;
      const vRelKms = Math.hypot(vRelX, vRelY);
      const vRelMs = vRelKms * 1000;
      const qPa = 0.5 * rho * vRelMs * vRelMs;
      this.maxQPeak = Math.max(this.maxQPeak || 0, qPa / 1000);
      const dragKms2 = (2.2e-5 * qPa) / 1000;
      const dragX = vRelKms > 1e-4 ? dragKms2 * (vRelX / vRelKms) : 0;
      const dragY = vRelKms > 1e-4 ? dragKms2 * (vRelY / vRelKms) : 0;

      // Exact 2D polar equations of motion over curved spherical Earth
      const pr = THREE.MathUtils.degToRad(this.pitchDeg);
      const dT = dt * timeScale;
      const ax = aThrustKms2 * Math.sin(pr) - dragX - (this.vx * this.vy) / r;
      const ay = aThrustKms2 * Math.cos(pr) - dragY - gKms2 + (this.vx * this.vx) / r;

      this.vx += ax * dT;
      this.vy += ay * dT;
      if (this.altKm <= 0 && this.vy < 0) this.vy = 0;
      this.altKm = Math.max(0, this.altKm + this.vy * dT);
      this._orbAngle = (this._orbAngle + (Math.max(0, this.vx) / r) * dT) % (Math.PI * 2);
      this.velKms = Math.hypot(this.vx, this.vy);
      this.gLoad = clamp(aThrustMs2 / G0, 0.0, 5.4);

      // Consume stage propellant proportional to effective throttle (MECO -> auto Stage Sep)
      const burnRate = this.stageNum === 1 ? (1 / s1Burn) : (1 / s2Burn);
      if (this.stageNum === 1) {
        this.fuel1 = Math.max(0, this.fuel1 - effThrottle * burnRate * dt);
        if (this.fuel1 <= 0.01 && this.autoGuide) this.separateStage();
      } else {
        this.fuel2 = Math.max(0, this.fuel2 - effThrottle * burnRate * dt);
      }

      // Max-Q dynamic pressure zone (~10–18 km)
      const qAlt = ms.maxQAlt || 14;
      const inMaxQ = Math.abs(this.altKm - qAlt) < 4.5;
      if (inMaxQ && this.throttle <= 0.75) this.maxQBonus = true;
      if (this.altKm >= (ms.fairingAlt || 85) && !this.fairingGone && this.autoGuide) this.jettisonFairing();

      // Authentic SECO cutoff right as apoapsis reaches target LEO & horizontal speed hits circular vis-viva!
      const vOrbNow = Math.sqrt(MU / (RE + Math.max(0, this.altKm)));
      if (this.stageNum === 2 && this.altKm >= targetAlt - 5.0 && this.vx >= vOrbNow * 0.99995 && Math.abs(this.vy) < 0.06) {
        this._completeOrbit();
      } else if (this.stageNum === 2 && this.fuel2 <= 0.005) {
        const { pe } = this._computeApPe();
        if (pe >= 120 || (this.altKm >= targetAlt * 0.72 && this.velKms >= vOrbNow * 0.92)) {
          this.altKm = Math.max(this.altKm, targetAlt);
          this.velKms = Math.sqrt(MU / (RE + this.altKm));
          this._completeOrbit();
        }
      }
    } else if (this.mode === 'booster') {
      const burn = this.bFuel > 0 ? this.throttle : 0;
      this.bFuel = Math.max(0, this.bFuel - burn * 0.22 * dt);
      const acc = -9.8 + burn * 29.0; // hover at throttle ~0.34
      this.bVel += acc * dt;
      this.bAlt += this.bVel * dt;
      if (this.bAlt < 26) this.bLegs = clamp(this.bLegs + dt * 2.2, 0, 1);
      this.rkt?.legs?.forEach(l => { l.rotation.x = lerp(l.userData.stowed || 0, l.userData.deployed || 2.08, this.bLegs); });
      this._scaleFlames(this.rkt.flames1, burn > 0.02, 0.7 + burn * 0.45, 0.5 + burn * 1.45);
      if (this.rkt) this.rkt.root.position.set(0, Math.max(0.75, this.bAlt * 0.35 + 0.75), 0);
      if (this.bAlt <= 0) {
        this.bAlt = 0;
        const safe = Math.abs(this.bVel) <= 9.5;
        this.mode = safe ? 'landed' : 'crash';
        this.throttle = 0.0;
        this._scaleFlames(this.rkt.flames1, false, 0, 0);
        if (safe) {
          this.bLegs = 1.0;
          this.rkt?.legs?.forEach(l => { l.rotation.x = l.userData.deployed || 2.08; });
          this.rkt?.root.position.set(0, 0.75, 0);
          this.rkt?.root.rotation.set(0, 0, 0);
          SAVE.crystals = (SAVE.crystals || 0) + 25;
          persistSave(); updateHudReadouts();
          audio?.triumph();
        } else {
          this.rkt?.root.position.set(0, 0.75, 0);
          this.rkt?.root.rotation.set(0, 0, 0.18);
          this.fx.burst(new THREE.Vector3(0, 1.5, 0), { count: 48, speed: 12, size: 1.2, life: 1.1, colors: [0xff6a00, 0xffd166, 0xffffff] });
          audio?.boop();
        }
        this._renderHud();
      }
    } else if (this.mode === 'transfer') {
      if (this.tPhase === 'burn') {
        const manualBurn = this.tSpaceHeld || this.tBtnHeld || keysDown.has('w') || keysDown.has('ArrowUp');
        const burning = manualBurn || (this.tAutoBurn && this.tDvFrac < 1.0);
        // Vernier fine-burn throttle taper above 92% of target vis-viva delta-V (like S-IVB / RL10 ullage verniers)
        const vernier = this.tDvFrac > 0.92
          ? clamp(1 - ((this.tDvFrac - 0.92) / 0.085) * 0.88, 0.12, 1.0)
          : 1.0;
        this.throttle = burning ? vernier : 0.0;
        if (burning) {
          const rate = 0.21 * vernier;
          this.tDvFrac = clamp(this.tDvFrac + rate * dt, 0, 1.02);
          const physNow = this._computeTransferPhysics();
          const inSweetNow = this._isTransferMatched(physNow);
          if (Math.random() < 0.72) {
            this._tPos.set(this.tLeoR + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0.9);
            this._tAhead.set((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.6, 8.5 + Math.random() * 4.5);
            this.fx.spawn(this._tPos, {
              color: inSweetNow ? 0xffd166 : 0x7ef0ff,
              size: 0.7 + Math.random() * 0.65, life: 0.55, vel: this._tAhead
            });
          }
          // Auto-MECO cleanly at exact target lunar (384,400 km) or Mars (1.524 AU) intercept when holding burn!
          const hitExactCutoff = this.tTarget === 'mars'
            ? ((physNow.isEscape && physNow.helioApAU >= 1.524) || this.tDvFrac >= 1.0)
            : ((!physNow.isEscape && physNow.apogeeKm >= 384400) || physNow.isEscape || this.tDvFrac >= 1.0);
          if (hitExactCutoff) {
            this.tDvFrac = 1.0;
            this._lockTransferCoast();
          }
        } else if (this.tWasBurning) {
          const physRel = this._computeTransferPhysics();
          if (this._isTransferMatched(physRel)) {
            this._lockTransferCoast();
          } else if (this.tDvFrac > 0.05) {
            if (this.tTarget === 'mars') {
              const curStr = !physRel.isEscape
                ? `${Math.round(physRel.apogeeKm).toLocaleString()} km`
                : `${(physRel.helioApAU * 149.6).toFixed(1)}M km`;
              this._flashHint(`Sub-Mars Apogee (${curStr}) — Burn longer to reach 228M km (1.52 AU)!`, 3.0);
            } else {
              this._flashHint(`Sub-Lunar Apogee (${Math.round(physRel.apogeeKm).toLocaleString()} km) — Burn longer to reach 384,400 km!`, 3.0);
            }
          }
        }
        this.tWasBurning = burning;
      } else if (this.tPhase === 'coast') {
        this.tCoast = clamp(this.tCoast + dt / 6.8, 0, 1);
        if (this.tCoast >= 1) this._completeTransfer();
      }
    } else if (this.mode === 'orbit') {
      const rNow = 6371.0 + Math.max(120, this.altKm || 190);
      this._orbAngle = (this._orbAngle + ((this.velKms || 7.78) / rNow) * dt * 28) % (Math.PI * 2);
    }
    if (this._orbitPulseT > 0) this._orbitPulseT = Math.max(0, this._orbitPulseT - dt * 0.42);

    this._updateVisuals(dt, t);
    const nowBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const nowTransfer = this.mode === 'transfer' || this.mode === 'transfer_done';
    if (nowTransfer) {
      this._hideCockpitRig();
      const ce = Math.cos(this.camEl);
      camera.position.set(
        this.tFocus.x + Math.sin(this.camAz) * ce * this.camDist,
        this.tFocus.y + Math.sin(this.camEl) * this.camDist,
        this.tFocus.z + Math.cos(this.camAz) * ce * this.camDist
      );
      camera.lookAt(this.tFocus);
    } else if (this.cockpitView && !nowBooster && this.rkt) {
      // Rocket Cockpit Camera: mounted alongside upper fuselage looking out across glowing curved Earth limb & deep sky
      this.rkt.root.updateMatrixWorld(true);
      const h = this.rkt.root.userData?.height || 13.0;
      const horBlend = clamp((this.altKm - 14) / 55, 0, 1);
      this._tmpCamP.set(1.35, h * 0.68, 2.25).applyMatrix4(this.rkt.root.matrixWorld);
      if (this.earthBall?.visible && horBlend > 0.02) {
        // Aim slightly above the luminous curved blue Earth horizon so both Earth & stars fill the windshield
        const ep = this.earthBall.position;
        const limbY = ep.y + 260;
        const skyY = this._tmpCamP.y + 6.5;
        this._tmpCamL.set(
          lerp(this._tmpCamP.x - 1.5, ep.x * 0.45, horBlend),
          lerp(skyY, limbY - 12.0, horBlend * 0.88),
          this._tmpCamP.z - 68.0
        );
      } else {
        this._tmpCamL.set(0.25, h + 16.0, -14.0).applyMatrix4(this.rkt.root.matrixWorld);
      }

      const firing = (this.mode === 'ascent' && this.throttle > 0.02 && (this.stageNum === 1 ? this.fuel1 > 0 : this.fuel2 > 0))
        || (this.mode === 'countdown' && this.tCount <= 0.7);
      if (firing && (typeof PLATFORM === 'undefined' || !PLATFORM.reducedMotion)) {
        const qDist = Math.abs(this.altKm - (this.mission?.maxQAlt || 14));
        const maxQMul = this.mode === 'ascent' && qDist < 6 ? 1.0 + (1 - qDist / 6) * 0.85 : 1.0;
        const amp = (this.mode === 'countdown' ? 0.028 : (0.016 + this.throttle * 0.042)) * maxQMul;
        this._tmpCamP.x += (Math.sin(t * 73.1) * 0.6 + Math.sin(t * 131.7) * 0.4) * amp;
        this._tmpCamP.y += (Math.cos(t * 89.3) * 0.6 + Math.sin(t * 149.2) * 0.4) * amp;
        this._tmpCamP.z += (Math.sin(t * 61.9) * 0.6 + Math.cos(t * 113.5) * 0.4) * amp;
      }
      camera.position.copy(this._tmpCamP);
      camera.lookAt(this._tmpCamL);
      if (typeof CockpitRide !== 'undefined' && CockpitRide.rig) {
        CockpitRide.rig.attachToScene?.(this.scene);
        const { ap, pe } = this._computeApPe();
        CockpitRide.rig.syncCamera?.(camera, dt, t, {
          pos: this.rkt.root.position,
          heading: 0,
          pitch: THREE.MathUtils.degToRad(90 - this.pitchDeg),
          bank: 0,
          speed: (this.mode === 'pad' || this.mode === 'countdown') ? 0 : this.velKms,
          thrust: firing ? clamp(this.throttle * 1.25, 0, 1.4) : 0,
          boost: firing && this.stageNum === 1 && this.throttle > 0.85,
          warpStage: null,
          faOn: this.autoGuide,
          alt: this.altKm,
          capacitor: this.stageNum === 1 ? this.fuel1 : this.fuel2,
          world: null,
          selId: null,
          targetName: this.mission?.mission || 'LEO Orbit',
          targetKind: `${this.mission?.rocket || 'Rocket'} · STG ${this.stageNum}`,
          targetDist: `ALT ${this.altKm.toFixed(1)} km`,
          targetSub: (this.mode === 'pad' || this.mode === 'countdown')
            ? `READY ON PAD · ${this.gLoad.toFixed(1)} g`
            : `AP ${ap} / PE ${pe} km · ${this.gLoad.toFixed(1)} g`,
          tourStatus: null,
          isLaunch: true
        });
      }
    } else {
      this._hideCockpitRig();
      // External camera frames rocket / booster smoothly
      const focusY = nowBooster ? (this.rkt?.root.position.y || 0.75) + 3.5 : (this.rkt?.root.position.y || 0) + 5.0;
      const ce = Math.cos(this.camEl);
      camera.position.set(Math.sin(this.camAz) * ce * this.camDist, focusY + Math.sin(this.camEl) * this.camDist, Math.cos(this.camAz) * ce * this.camDist);
      camera.lookAt(0, focusY, 0);
    }
    this._updateTelemetryText();
  }

  _updateVisuals(dt, t) {
    const isBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const isTransfer = this.mode === 'transfer' || this.mode === 'transfer_done';
    if (isTransfer) {
      this._updateTransferVisuals(dt, t);
    } else if (isBooster && this.rkt) {
      // Lock daylight ocean atmosphere across booster descent, landed, and crash states
      if (this.skyMat) this.skyMat.uniforms.uSpace.value = 0.08;
      if (this.starsPts) this.starsPts.material.opacity = 0;
      if (this.earthBall) this.earthBall.visible = false;
      if (this.cloudGrp) this.cloudGrp.visible = false;
      if (this.mode === 'landed') {
        this.bLegs = 1.0;
        this.rkt.legs?.forEach(l => { l.rotation.x = l.userData.deployed || 2.08; });
        this.rkt.root.position.set(0, 0.75, 0);
        this.rkt.root.rotation.set(0, 0, 0);
        this._scaleFlames(this.rkt.flames1, false, 0, 0);
      } else if (this.mode === 'crash') {
        this.rkt.root.position.set(0, 0.75, 0);
        this.rkt.root.rotation.set(0, 0, 0.18);
        this._scaleFlames(this.rkt.flames1, false, 0, 0);
      } else {
        this.rkt.root.rotation.set(0, 0, 0);
      }
      for (const b of this.bargeBeacons) {
        const pulse = 0.62 + 0.38 * Math.sin(t * 4.2 + b.phase);
        b.halo.material.opacity = pulse * 0.85;
        const sc = 2.0 + pulse * 0.75;
        b.halo.scale.set(sc, sc, 1);
      }
    } else if (!isBooster && this.rkt) {
      const spaceK = Math.pow(clamp(this.altKm / 180, 0, 1), 0.74);
      if (this.skyMat) this.skyMat.uniforms.uSpace.value = spaceK;
      if (this.starsPts) this.starsPts.material.opacity = clamp((spaceK - 0.14) * 1.45, 0, 0.95);

      // Keep rocket near origin above 4 km while launchpad, clouds & Earth recede below!
      const risePad = clamp(this.altKm * 6.5, 0, 160);
      if (this.pad) {
        this.pad.group.position.y = -risePad;
        this.pad.group.visible = this.altKm < 26;
      }
      if (this.cloudGrp) {
        this.cloudGrp.position.y = 18 - this.altKm * 5.2;
        this.cloudGrp.visible = this.altKm < 42;
      }
      if (this.earthBall) {
        this.earthBall.visible = this.altKm >= 16;
        if (this.earthBall.visible) {
          const drop = lerp(266, 305, clamp((this.altKm - 16) / 180, 0, 1));
          this.earthBall.position.set(-this.altKm * 0.12, -drop, -20);
          this.earthBall.rotation.z = this.altKm * 0.0008;
        }
      }
      this.rkt.root.position.set(0, this.altKm < 0.01 ? 0.2 : 0.2 + Math.min(this.altKm * 2.5, 2.5), 0);
      this.rkt.root.rotation.set(0, 0, -THREE.MathUtils.degToRad(clamp(this.pitchDeg, 0, 96)));

      // Live engine plumes + exhaust smoke (scales each engine bell's plume array w/ SECO throttle taper!)
      const effThr = this.mode === 'ascent' ? (this._effThrottle ?? this.throttle) : this.throttle;
      const firing = this.mode === 'ascent' && effThr > 0.02;
      const flk = 0.88 + Math.sin(t * 58) * 0.12;
      const on1 = firing && this.stageNum === 1 && this.fuel1 > 0;
      const on2 = firing && this.stageNum === 2 && this.fuel2 > 0;
      this._scaleFlames(this.rkt.flames1, on1, 0.88 + effThr * 0.42, (0.62 + effThr * 1.55) * flk);
      this._scaleFlames(this.rkt.flames2, on2, 0.82 + effThr * 0.40, (0.60 + effThr * 1.65) * flk);
      if (firing && this.altKm < 28 && Math.random() < 0.85) {
        const col = this.altKm < 2 ? 0xf5f7fa : 0xffd28a;
        this.fx.spawn(new THREE.Vector3((Math.random() - 0.5) * 1.2, -0.8, (Math.random() - 0.5) * 1.2), {
          color: col, size: 0.9 + Math.random() * 1.3, life: 0.7,
          vel: new THREE.Vector3((Math.random() - 0.5) * 4, -14 - Math.random() * 6, (Math.random() - 0.5) * 4)
        });
      }
    }
    // Update tumbling detached stages & fairings
    for (let i = this.detached.length - 1; i >= 0; i--) {
      const d = this.detached[i];
      d.life -= dt;
      d.obj.position.addScaledVector(d.vel, dt);
      d.obj.rotation.x += d.spin.x * dt;
      d.obj.rotation.y += d.spin.y * dt;
      d.obj.rotation.z += d.spin.z * dt;
      if (d.life <= 0) { this.stageGrp.remove(d.obj); disposeTree(d.obj); this.detached.splice(i, 1); }
    }
    this.fx.update(dt);
  }

  _scaleFlames(list, on, w, L) {
    if (!list) return;
    const arr = Array.isArray(list) ? list : [list];
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      if (!f?.scale) continue;
      if (!on) { f.visible = false; f.scale.setScalar(0.001); }
      else {
        f.visible = true;
        const jit = 0.92 + ((i * 37) % 10) * 0.018;
        f.scale.set(w, L * jit, w);
      }
    }
  }

  _updateTelemetryText() {
    const a = $('lh-alt'), v = $('lh-vel'), g = $('lh-g'), p = $('lh-pitch'), mq = $('lh-maxq');
    const isBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const isTransfer = this.mode === 'transfer' || this.mode === 'transfer_done';
    const thr = $('lh-thr');
    if (thr && document.activeElement !== thr) thr.value = String(this.throttle);
    // Max-Q banner strictly gated to dense atmospheric ascent (8..28 km); always cleared in vacuum / LEO / transfer / TLI!
    if (mq) {
      const flightOk = !this.phase || this.phase === 'flight';
      const inAtmoMaxQ = !!this.mission && this.mode === 'ascent' && flightOk &&
        this.altKm >= 8 && this.altKm <= 28 &&
        Math.abs(this.altKm - (this.mission.maxQAlt || 14)) < 4.5;
      if (!inAtmoMaxQ || this.altKm > 30) {
        mq.classList.add('hidden');
        mq.textContent = '';
      } else {
        mq.classList.remove('hidden');
        mq.textContent = this.throttle <= 0.75 ? '✓ MAX-Q THROTTLED (+12 ◆ BONUS)' : '⚠ MAX-Q! THROTTLE DOWN (S)';
      }
    }
    if (isTransfer) {
      const isMars = this.tTarget === 'mars';
      const phys = this._computeTransferPhysics();
      const dvNow = phys.dv.toFixed(2);
      const inSweet = this._isTransferMatched(phys);
      const inVernier = this.tPhase === 'burn' && this.tDvFrac > 0.92 && !inSweet;
      let apDisp;
      if (isMars) {
        if (!phys.isEscape) apDisp = `${Math.round(phys.apogeeKm).toLocaleString()} km`;
        else if (!isFinite(phys.helioApAU)) apDisp = 'Solar Escape';
        else apDisp = `${(phys.helioApAU * 149.598).toFixed(1)}M km`;
      } else {
        apDisp = phys.isEscape ? 'Escape (>500k km)' : `${Math.round(phys.apogeeKm).toLocaleString()} km`;
      }
      const stTxt = this.mode === 'transfer_done' ? 'CAPTURED'
        : this.tPhase === 'coast' ? `COAST ${Math.round(this.tCoast * 100)}%`
        : inSweet ? '✓ INTERCEPT'
        : inVernier && this.throttle > 0.02 ? 'VERNIER'
        : this.throttle > 0.02 ? 'BURNING' : 'READY';
      if (a) a.textContent = isMars ? 'Mars' : 'Moon';
      if (v) v.textContent = `${dvNow} / ${phys.dvTarget.toFixed(2)} km/s`;
      if (g) g.textContent = apDisp;
      if (p) p.textContent = stTxt;
      const fill = $('lh-t-fill');
      if (fill) {
        const pct = this.tPhase === 'burn' ? clamp(this.tDvFrac * 100, 0, 100) : clamp(this.tCoast * 100, 0, 100);
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('sweet', this.tPhase === 'burn' && inSweet);
        fill.classList.toggle('gold', this.tPhase !== 'burn');
      }
      // Update 2D honest proportional transfer orbit SVG ellipse, apogee marker & coasting craft
      const ell = $('lh-t-ell');
      if (ell) {
        const apFrac = this.tPhase === 'burn' ? clamp(this._transferScaleFrac(phys), 0, 1.03) : 1.0;
        const xE = 34, yC = 22, rLeo = 8, xP = xE - rLeo, x0 = xE + rLeo, span = 282;
        const xA = x0 + apFrac * span;
        const cx = (xP + xA) * 0.5;
        const rx = Math.max(rLeo, (xA - xP) * 0.5);
        const ry = clamp(Math.sqrt(rLeo * Math.max(rLeo, xA - xE)), rLeo, 18.5);
        const strokeCol = this.tPhase !== 'burn' ? '#ffd166' : inSweet ? '#4ad69a' : '#5be4ff';
        ell.setAttribute('cx', cx.toFixed(1));
        ell.setAttribute('rx', rx.toFixed(1));
        ell.setAttribute('ry', ry.toFixed(1));
        ell.setAttribute('stroke', strokeCol);
        const apDot = $('lh-t-ap-dot');
        if (apDot) {
          apDot.setAttribute('cx', xA.toFixed(1));
          apDot.setAttribute('fill', strokeCol);
        }
        const apTick = $('lh-t-ap-tick');
        if (apTick) {
          apTick.setAttribute('x1', xA.toFixed(1));
          apTick.setAttribute('x2', xA.toFixed(1));
          apTick.setAttribute('stroke', strokeCol);
        }
        const crDot = $('lh-t-craft-dot');
        if (crDot) {
          const theta = this.tPhase === 'burn' ? Math.PI : lerp(Math.PI, 0, this.tCoast);
          const crX = cx + Math.cos(theta) * rx;
          const crY = yC - Math.sin(theta) * ry;
          crDot.setAttribute('cx', crX.toFixed(1));
          crDot.setAttribute('cy', crY.toFixed(1));
          crDot.setAttribute('fill', this.tPhase !== 'burn' ? '#fff3b8' : '#ffffff');
        }
      }
      const bLbl = $('lh-t-status');
      if (bLbl) {
        if (this.tPhase === 'burn') {
          if (inSweet) {
            bLbl.textContent = `✓ ${isMars ? 'Mars' : 'Lunar'} Intercept (${apDisp}) — Release SPACE or hold for auto-MECO!`;
          } else if (inVernier) {
            bLbl.textContent = `Vernier fine-burn (${dvNow} / ${phys.dvTarget.toFixed(2)} km/s) → ${isMars ? '228M km' : '384,400 km'}`;
          } else {
            bLbl.textContent = `Hold SPACE / BURN to raise apogee → ${isMars ? '228M km (1.52 AU)' : '384,400 km'} (${phys.dvTarget.toFixed(2)} km/s)`;
          }
        } else if (this.tPhase === 'coast') {
          bLbl.textContent = `✨ Hohmann Transfer Coasting → ${isMars ? 'Mars' : 'Lunar'} Capture (${Math.round(this.tCoast * 100)}%)`;
        } else {
          bLbl.textContent = `★ ${isMars ? 'Mars' : 'Lunar'} Orbit Capture Confirmed!`;
        }
      }
      const bBtn = $('lh-t-burn');
      if (bBtn) bBtn.classList.toggle('on', this.throttle > 0.02);
      return;
    }
    if (isBooster) {
      if (a) a.textContent = this.mode === 'booster' ? `${Math.round(this.bAlt)} m` : '0 m';
      if (v) v.textContent = this.mode === 'landed' ? '0.0 m/s' : `${Math.abs(this.bVel).toFixed(1)} m/s`;
      if (g) g.textContent = `${Math.round(this.bFuel * 100)}%`;
      if (p) p.textContent = `${Math.round((this.mode === 'landed' ? 1 : this.bLegs) * 100)}%`;
      const fl = $('lh-fuel');
      if (fl) fl.style.width = `${Math.round(this.bFuel * 100)}%`;
      return;
    }
    if (a) a.textContent = `${this.altKm.toFixed(1)} km`;
    if (v) v.textContent = `${this.velKms.toFixed(2)} km/s`;
    if (g) g.textContent = `${this.gLoad.toFixed(1)} g`;
    if (p) p.textContent = `${Math.round(clamp(this.pitchDeg, 0, 90))}°`;
    const appe = $('lh-appe');
    if (appe && (this.mode === 'ascent' || this.mode === 'orbit')) {
      const { ap, pe } = this._computeApPe();
      appe.textContent = (this.mode === 'pad' || this.mode === 'countdown') ? '0 / -- km' : `${ap} / ${pe} km`;
    }
    const cd = $('lh-count');
    if (cd && this.mode === 'countdown') cd.textContent = `T - ${Math.max(0, this.tCount).toFixed(1)}s`;
    const sepBtn = $('lh-sep');
    if (sepBtn) {
      const sepArmed = this.mode === 'ascent' && this.stageNum === 1 && this.fuel1 <= 0.14;
      sepBtn.disabled = !sepArmed;
      sepBtn.classList.toggle('pulse', sepArmed);
      sepBtn.title = sepArmed
        ? 'Stage 1 near MECO — press Space or click to separate!'
        : 'Stage 1 burning — sep armed when fuel ≤ 14% (near MECO)';
    }
    const fairBtn = $('lh-fair');
    if (fairBtn) {
      const fairArmed = this.mode === 'ascent' && !this.fairingGone && this.altKm >= 45;
      fairBtn.disabled = !fairArmed;
      fairBtn.classList.toggle('pulse', fairArmed && this.altKm >= (this.mission?.fairingAlt || 58));
      fairBtn.title = fairArmed
        ? 'Past dense atmosphere — click to jettison fairing!'
        : 'Locked below 45 km (wait past Max-Q atmosphere)';
    }
    const fl = $('lh-fuel');
    if (fl) fl.style.width = `${Math.round((this.stageNum === 1 ? this.fuel1 : this.fuel2) * 100)}%`;
    this._drawOrbitalTrajectoryMap();
  }

  _renderHud() {
    const el = $('launch-hud');
    if (!el || !this.mission) return;
    this._injectOrbMapCss();
    this._orbMapCv = null;
    this._orbMapCtx = null;
    const ms = this.mission;
    const isB = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const isT = this.mode === 'transfer' || this.mode === 'transfer_done';
    const tDest = this._transferTargetForMission(ms);
    const tBtnLabel = tDest === 'mars' ? '🔴 Mars Transfer' : '🌙 Fly Moon Transfer (TLI)';
    let centerHtml = '';
    if (this.mode === 'pad') {
      centerHtml = `<button type="button" class="big-btn lh-go" id="lh-ignite">🔥 IGNITE · T-3 COUNTDOWN</button>`;
    } else if (this.mode === 'countdown') {
      centerHtml = `<div class="lh-count" id="lh-count">T - 3.0s</div>`;
    } else if (this.mode === 'orbit') {
      const { ap, pe } = this._computeApPe();
      const orbitKind = Math.abs(ap - pe) <= 10 ? 'CIRCULAR LEO' : 'ELLIPTICAL LEO';
      centerHtml = `<div class="lh-win">
        <div class="sc-eyebrow">${orbitKind} CONFIRMED · AP ${ap} / PE ${pe} KM</div>
        <h3>${esc(ms.name)} Deployed! ${this.maxQBonus ? '· ★ Max-Q Bonus!' : ''}</h3>
        <div class="lh-win-btns">
          ${ms.boosterLand ? `<button type="button" class="ch-next-btn primary" id="lh-b-land">🛬 Land Falcon 9 Booster! (+25 ◆)</button>` : ''}
          <button type="button" class="ch-next-btn ${ms.boosterLand ? '' : 'primary'}" id="lh-transfer">${tBtnLabel} (+25 ◆)</button>
          <button type="button" class="ch-next-btn" id="lh-visit">🚀 Visit in Solar System</button>
          <button type="button" class="ch-next-btn" id="lh-another">Pick Another Rocket</button>
        </div>
      </div>`;
    } else if (this.mode === 'landed' || this.mode === 'crash') {
      const ok = this.mode === 'landed';
      centerHtml = `<div class="lh-win">
        <div class="sc-eyebrow">${ok ? 'DRONE SHIP TOUCHDOWN · +25 ◆' : 'HARD LANDING'}</div>
        <h3>${ok ? 'The Falcon Has Landed!' : `Splashdown at ${Math.abs(this.bVel).toFixed(1)} m/s (need ≤ 9.5)`}</h3>
        <div class="lh-win-btns">
          <button type="button" class="ch-next-btn primary" id="lh-b-retry">↻ Try Hover-Slam Again</button>
          <button type="button" class="ch-next-btn" id="lh-exit2">Return to Sol System</button>
        </div>
      </div>`;
    } else if (this.mode === 'transfer_done') {
      const isMars = this.tTarget === 'mars';
      const dvDone = (this.tDvFrac * this.tTargetDv).toFixed(2);
      centerHtml = `<div class="lh-win">
        <div class="sc-eyebrow">${isMars ? 'MARS ORBIT CAPTURE' : 'LUNAR ORBIT CAPTURE'} · +25 ◆</div>
        <h3>${isMars ? '🔴 Arrived at Mars!' : '🌙 Arrived at the Moon!'}</h3>
        <p style="margin:0 0 12px;font-size:12px;color:#b8d8f2;">Hohmann Transfer matched at ${dvDone} km/s ΔV — ready for descent!</p>
        <div class="lh-win-btns">
          <button type="button" class="ch-next-btn primary" id="lh-t-land">${isMars ? '🔴 Land on Mars' : '🌙 Land on Moon'}</button>
          <button type="button" class="ch-next-btn" id="lh-t-exit">Return to Sol</button>
        </div>
      </div>`;
    }

    const sepArmed = this.mode === 'ascent' && this.stageNum === 1 && this.fuel1 <= 0.14;
    const fairArmed = this.mode === 'ascent' && !this.fairingGone && this.altKm >= 45;
    const showApPe = this.mode === 'ascent' || this.mode === 'orbit';
    const showOrbMap = !isB && !isT;
    const tSubTitle = this.tTarget === 'mars' ? 'Trans-Mars Injection (TMI) · Hohmann Transfer' : 'Trans-Lunar Injection (TLI) · Hohmann Transfer';
    el.innerHTML = `
      <div class="lh-top">
        <div class="lh-title"><b>${esc(ms.rocket)}</b><span>${isT ? tSubTitle : `${esc(ms.mission)} · ${esc(this.port.shortName)}`}</span></div>
        <div class="lh-maxq hidden" id="lh-maxq"></div>
        <div class="lh-maxq ${this._hintTimer > 0 ? '' : 'hidden'}" id="lh-hint" style="background:rgba(12,32,62,0.9);border-color:#6ee7ff;color:#e6f6ff;">${esc(this._hintText)}</div>
        <div class="lh-acts">
          ${(!isB && !isT) ? `<button type="button" class="ap-btn ${this.cockpitView ? 'on' : ''}" id="lh-cockpit" title="Toggle rocket cockpit camera [V]"${this.cockpitView ? ' style="border-color:#6ee7ff;background:rgba(24,62,108,0.92);color:#fff;"' : ''}>${this.cockpitView ? 'Cockpit: ON [V]' : 'Cockpit [V]'}</button>` : ''}
          <button type="button" class="ap-btn" id="lh-pick">Spaceports</button>
          <button type="button" class="ap-btn land" id="lh-exit">← Sol System</button>
        </div>
      </div>
      ${showOrbMap ? `<aside class="lh-orb-box${this._orbitAchieved ? ' achieved' : ''}${this._orbMapCollapsed ? ' collapsed' : ''}" id="lh-orb-box" aria-label="Live Orbital Insertion Trajectory Map">
        <button type="button" class="lh-orb-hdr" id="lh-orb-toggle" aria-expanded="${!this._orbMapCollapsed}">
          <span>ORBITAL ARC</span>
          <span class="lh-orb-badge" id="lh-orb-badge">${this._orbitAchieved ? 'ORBIT' : 'PAD'}</span>
        </button>
        <div class="lh-orb-body">
          <div class="lh-orb-cv-wrap">
            <canvas id="lh-orb-cv" width="204" height="138"></canvas>
            <div class="lh-orb-win${this._orbitAchieved ? '' : ' hidden'}" id="lh-orb-win">✓ ORBIT ACHIEVED!</div>
          </div>
          <div class="lh-orb-grid">
            <div class="lh-orb-cell"><span>APOAPSIS (Ap)</span><b id="lh-om-ap">0 km</b></div>
            <div class="lh-orb-cell"><span>PERIAPSIS (Pe)</span><b id="lh-om-pe">-- km</b></div>
            <div class="lh-orb-cell"><span>ORB VEL</span><b id="lh-om-vel">0.00 km/s</b></div>
            <div class="lh-orb-cell"><span>Δv REM</span><b id="lh-om-dv">9.30 km/s</b></div>
          </div>
        </div>
      </aside>` : ''}
      <div class="lh-center${this.mode === 'pad' ? ' pad-low' : (this.mode === 'landed' || this.mode === 'crash' || this.mode === 'transfer_done') ? ' land-top' : ''}">${centerHtml}</div>
      <div class="lh-bot">
        <div class="lh-tel">
          <div><span>${isT ? 'TARGET' : isB ? 'ALTITUDE' : 'ALT'}</span><b id="lh-alt">${isT ? (this.tTarget === 'mars' ? 'Mars' : 'Moon') : isB ? '0 m' : '0.0 km'}</b></div>
          <div><span>${isT ? 'DELTA-V' : isB ? 'SINK RATE' : 'VELOCITY'}</span><b id="lh-vel">${isT ? `0.00 / ${this.tTargetDv.toFixed(2)} km/s` : isB ? '0.0 m/s' : '0.00 km/s'}</b></div>
          <div><span>${isT ? 'APOGEE' : isB ? 'PROP' : 'LOAD'}</span><b id="lh-g">${isT ? `${this.tLeoAltKm || 190} km` : isB ? '100%' : '1.0 g'}</b></div>
          <div><span>${isT ? 'STATUS' : isB ? 'LEGS' : 'PITCH'}</span><b id="lh-pitch">${isT ? 'READY' : isB ? '0%' : '0°'}</b></div>
          ${showApPe ? `<div><span>AP / PE</span><b id="lh-appe">0 / -6371 km</b></div>` : ''}
        </div>
        ${this.mode === 'transfer' ? `<div class="lh-t-wrap">
          <div class="lh-t-diag" aria-label="Proportional Transfer Orbit Scale">
            ${this.tTarget === 'mars'
              ? `<svg id="lh-t-svg" viewBox="0 0 360 58" preserveAspectRatio="xMidYMid meet">
                  <line x1="42" y1="43" x2="324" y2="43" stroke="rgba(148,210,255,0.30)" stroke-width="1"/>
                  <line x1="42" y1="39" x2="42" y2="46" stroke="#5be4ff" stroke-width="1"/>
                  <line x1="126.6" y1="39" x2="126.6" y2="46" stroke="rgba(168,212,255,0.55)" stroke-width="1"/>
                  <line x1="220.6" y1="39" x2="220.6" y2="46" stroke="rgba(168,212,255,0.45)" stroke-width="1"/>
                  <line x1="324" y1="39" x2="324" y2="46" stroke="#ff9466" stroke-width="1.2"/>
                  <circle cx="34" cy="22" r="8" fill="none" stroke="rgba(91,228,255,0.42)" stroke-width="1" stroke-dasharray="2 2"/>
                  <circle cx="34" cy="22" r="4.5" fill="#2b82f6" stroke="#8ad8ff" stroke-width="0.8"/>
                  <circle cx="324" cy="22" r="6.5" fill="none" stroke="rgba(255,209,102,0.50)" stroke-width="1" stroke-dasharray="2 2"/>
                  <circle cx="324" cy="22" r="4" fill="#d95b38" stroke="#ffb088" stroke-width="0.8"/>
                  <ellipse id="lh-t-ell" cx="34" cy="22" rx="8" ry="8" fill="none" stroke="#5be4ff" stroke-width="1.6" stroke-dasharray="3 2"/>
                  <line id="lh-t-ap-tick" x1="42" y1="22" x2="42" y2="43" stroke="#5be4ff" stroke-width="1" stroke-opacity="0.55"/>
                  <circle id="lh-t-ap-dot" cx="42" cy="22" r="2.6" fill="#5be4ff"/>
                  <circle id="lh-t-craft-dot" cx="26" cy="22" r="2.4" fill="#ffffff"/>
                  <text x="42" y="54" fill="#9fdcff" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">LEO ${this.tLeoAltKm || 190} km</text>
                  <text x="126.6" y="54" fill="#9cbdd8" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">384k km</text>
                  <text x="220.6" y="54" fill="#9cbdd8" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">1.25 AU</text>
                  <text x="320" y="54" fill="#ffb899" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="end">Mars 1.52 AU</text>
                </svg>`
              : `<svg id="lh-t-svg" viewBox="0 0 360 58" preserveAspectRatio="xMidYMid meet">
                  <line x1="42" y1="43" x2="324" y2="43" stroke="rgba(148,210,255,0.30)" stroke-width="1"/>
                  <line x1="42" y1="39" x2="42" y2="46" stroke="#5be4ff" stroke-width="1"/>
                  <line x1="93.2" y1="39" x2="93.2" y2="46" stroke="rgba(168,212,255,0.55)" stroke-width="1"/>
                  <line x1="188.6" y1="39" x2="188.6" y2="46" stroke="rgba(168,212,255,0.45)" stroke-width="1"/>
                  <line x1="324" y1="39" x2="324" y2="46" stroke="#ffd166" stroke-width="1.2"/>
                  <circle cx="34" cy="22" r="8" fill="none" stroke="rgba(91,228,255,0.42)" stroke-width="1" stroke-dasharray="2 2"/>
                  <circle cx="34" cy="22" r="4.5" fill="#2b82f6" stroke="#8ad8ff" stroke-width="0.8"/>
                  <circle cx="324" cy="22" r="6.5" fill="none" stroke="rgba(255,209,102,0.52)" stroke-width="1" stroke-dasharray="2 2"/>
                  <circle cx="324" cy="22" r="3.6" fill="#cfd6df" stroke="#ffffff" stroke-width="0.7"/>
                  <ellipse id="lh-t-ell" cx="34" cy="22" rx="8" ry="8" fill="none" stroke="#5be4ff" stroke-width="1.6" stroke-dasharray="3 2"/>
                  <line id="lh-t-ap-tick" x1="42" y1="22" x2="42" y2="43" stroke="#5be4ff" stroke-width="1" stroke-opacity="0.55"/>
                  <circle id="lh-t-ap-dot" cx="42" cy="22" r="2.6" fill="#5be4ff"/>
                  <circle id="lh-t-craft-dot" cx="26" cy="22" r="2.4" fill="#ffffff"/>
                  <text x="42" y="54" fill="#9fdcff" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">LEO ${this.tLeoAltKm || 190} km</text>
                  <text x="95" y="54" fill="#9cbdd8" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">70,000 km</text>
                  <text x="188.6" y="54" fill="#9cbdd8" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="middle">200,000 km</text>
                  <text x="328" y="54" fill="#ffe29a" font-size="7.5" font-family="ui-monospace,monospace" text-anchor="end">Moon 384,400 km</text>
                </svg>`}
          </div>
          <div class="lh-t-lbl"><span id="lh-t-status">Hold SPACE / BURN to raise apogee → ${this.tTarget === 'mars' ? '228M km (1.52 AU)' : '384,400 km'} (${this.tTargetDv.toFixed(2)} km/s)</span><b>${this.tPhase === 'burn' ? (this.tTarget === 'mars' ? 'MARS INTERCEPT · 1.48–1.58 AU' : 'LUNAR INTERCEPT · 355–435k KM') : 'HOHMANN TRANSFER'}</b></div>
          <div class="lh-t-track">
            ${this.tPhase === 'burn' ? '<div class="lh-t-sweet"></div>' : ''}
            <i class="lh-t-fill ${this.tPhase !== 'burn' ? 'gold' : ''}" id="lh-t-fill"></i>
          </div>
          ${this.tPhase === 'burn' ? `<div class="lh-t-acts">
            <button type="button" class="lh-burn-btn" id="lh-t-burn">🔥 HOLD TO BURN [SPACE / W]</button>
            <button type="button" class="ap-btn ${this.tAutoBurn ? 'on' : ''}" id="lh-t-auto">${this.tAutoBurn ? 'Auto-Burn: ON' : 'Auto-Burn: OFF'}</button>
          </div>` : ''}
        </div>` : (this.mode === 'ascent' || this.mode === 'booster' ? `<div class="lh-ctrl">
          <label>THR <input type="range" id="lh-thr" min="0" max="1" step="0.02" value="${this.throttle}"/></label>
          ${this.mode === 'ascent' ? `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Auto-Pitch: ON' : 'Manual Pitch'}</button>
          ${this.stageNum === 1 ? `<button type="button" class="ap-btn land ${sepArmed ? 'pulse' : ''}" id="lh-sep" ${sepArmed ? '' : 'disabled'} title="${sepArmed ? 'Stage 1 near MECO — press Space or click to separate!' : 'Stage 1 burning — sep armed when fuel ≤ 14% (near MECO)'}">Stage Sep [Space]</button>` : ''}
          ${!this.fairingGone ? `<button type="button" class="ap-btn" id="lh-fair" ${fairArmed ? '' : 'disabled'} title="${fairArmed ? 'Past dense atmosphere — click to jettison fairing!' : 'Locked below 45 km (wait past Max-Q atmosphere)'}">Jettison Fairing</button>` : ''}` : `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Hover Assist: ON' : 'Manual Burn'}</button>`}
          <div class="lh-fbar"><i id="lh-fuel" style="width:100%"></i></div>
        </div>` : '')}
      </div>`;

    $('lh-exit').onclick = () => this.exit();
    $('lh-pick').onclick = () => { this.exit(true); this.openPicker(ms.id); };
    if ($('lh-orb-toggle')) $('lh-orb-toggle').onclick = () => {
      this._orbMapCollapsed = !this._orbMapCollapsed;
      const box = $('lh-orb-box');
      if (box) box.classList.toggle('collapsed', this._orbMapCollapsed);
      const tgl = $('lh-orb-toggle');
      if (tgl) tgl.setAttribute('aria-expanded', String(!this._orbMapCollapsed));
      if (!this._orbMapCollapsed) this._drawOrbitalTrajectoryMap();
      audio?.tick?.();
    };
    if ($('lh-cockpit')) $('lh-cockpit').onclick = () => this.toggleCockpit();
    if ($('lh-ignite')) $('lh-ignite').onclick = () => this.ignite();
    if ($('lh-thr')) $('lh-thr').oninput = e => { this.throttle = parseFloat(e.target.value); };
    if ($('lh-auto')) $('lh-auto').onclick = () => {
      this.autoGuide = !this.autoGuide;
      if (this.mode === 'booster' && !this.autoGuide) this.throttle = 0.0;
      this._renderHud();
      const thr = $('lh-thr');
      if (thr) thr.value = String(this.throttle);
    };
    if ($('lh-sep')) $('lh-sep').onclick = () => this.separateStage();
    if ($('lh-fair')) $('lh-fair').onclick = () => this.jettisonFairing();
    if ($('lh-b-land')) $('lh-b-land').onclick = () => this.startBoosterLanding();
    if ($('lh-transfer')) $('lh-transfer').onclick = () => this.startTransfer(tDest);
    if ($('lh-t-auto')) $('lh-t-auto').onclick = e => {
      e.currentTarget?.blur?.();
      this.tAutoBurn = !this.tAutoBurn;
      audio?.tick?.();
      this._renderHud();
    };
    const burnBtn = $('lh-t-burn');
    if (burnBtn) {
      burnBtn.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        try { burnBtn.setPointerCapture(e.pointerId); } catch {}
        this.tBtnHeld = true;
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        burnBtn.addEventListener(ev, () => { this.tBtnHeld = false; });
      }
    }
    if ($('lh-t-land')) $('lh-t-land').onclick = () => {
      const dest = this.tTarget || 'moon';
      this.exit(true);
      warpToWorld(dest, true);
    };
    if ($('lh-t-exit')) $('lh-t-exit').onclick = () => this.exit();
    if ($('lh-b-retry')) $('lh-b-retry').onclick = () => {
      this.startBoosterLanding();
      if (!this.autoGuide) {
        this.throttle = 0.0;
        const thr = $('lh-thr');
        if (thr) thr.value = '0';
      }
    };
    if ($('lh-another')) $('lh-another').onclick = () => { this.exit(true); this.openPicker(); };
    if ($('lh-exit2')) $('lh-exit2').onclick = () => this.exit();
    if ($('lh-visit')) $('lh-visit').onclick = () => {
      this.exit(true);
      if (ms.targetSig) warpToSignature(ms.targetSig);
      else warpToWorld(ms.targetWorld || 'earth', false);
    };
    this._updateTelemetryText();
  }
}
