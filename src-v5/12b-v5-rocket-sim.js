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

    this.mode = 'pad'; // pad | countdown | ascent | orbit | booster | landed | crash
    this.tCount = 3.0;
    this.altKm = 0;
    this.velKms = 0;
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
  }

  // --- Spaceport & Mission Picker Modal ------------------------------------
  openPicker(missionId = null) {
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
    this.velKms = (this.port.rotBoostKmh || 1400) / 3600;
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
    // Sky dome fading from sea-level azure -> cobalt stratosphere -> ink-black space
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uSpace: { value: 0.0 } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uSpace; varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 dayLow = vec3(0.58, 0.80, 0.98);
          vec3 dayMid = vec3(0.16, 0.42, 0.78);
          vec3 dayTop = vec3(0.03, 0.10, 0.28);
          vec3 day = h < 0.52 ? mix(dayLow, dayMid, smoothstep(0.42, 0.56, h)) : mix(dayMid, dayTop, smoothstep(0.56, 0.92, h));
          vec3 spc = mix(vec3(0.02, 0.08, 0.20), vec3(0.008, 0.012, 0.03), smoothstep(0.32, 0.65, h));
          vec3 c = mix(day, spc, clamp(uSpace, 0.0, 1.0));
          // Warm low sun glow
          vec3 sunD = normalize(vec3(0.5, 0.45, 0.55));
          float sg = pow(max(dot(vDir, sunD), 0.0), 14.0) * (1.0 - uSpace * 0.6);
          c += vec3(1.0, 0.88, 0.65) * sg * 0.45;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.stageGrp.add(new THREE.Mesh(new THREE.SphereGeometry(680, 28, 20), this.skyMat));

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
          float fres = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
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
    const ms = this.mission;
    const tAlt = ms?.targetAlt || 190;
    const tVel = ms?.targetVel || 7.8;
    if (this.mode === 'orbit') {
      const ap = Math.round(Math.max(this.altKm, tAlt));
      const pe = Math.round(Math.max(150, tAlt - 4));
      return { ap, pe };
    }
    if (this.mode !== 'ascent') return { ap: 0, pe: -6371 };
    const velFrac = clamp(this.velKms / tVel, 0, 1.05);
    const pr = THREE.MathUtils.degToRad(this.pitchDeg);
    const ap = Math.round(clamp(
      this.altKm + Math.pow(velFrac, 1.35) * Math.max(0, tAlt - this.altKm * 0.72) * 0.68,
      this.altKm,
      tAlt + 18
    ));
    const circ = clamp(velFrac * 0.72 + (velFrac * Math.sin(pr)) * 0.42, 0, 1.04);
    const pe = circ < 0.82
      ? Math.round(lerp(-6371, 0, Math.pow(circ / 0.82, 1.55)))
      : Math.round(lerp(0, Math.max(120, Math.min(ap - 2, tAlt - 4)), clamp((circ - 0.82) / 0.16, 0, 1)));
    return { ap, pe };
  }

  exit(silent = false) {
    if (!this.active) return;
    this.active = false;
    this.cockpitView = false;
    this._hideCockpitRig();
    this._hintText = '';
    this._hintTimer = 0;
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
          float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4);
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
          float spec = pow(max(dot(N, H), 0.0), 68.0) * 1.15 + pow(max(dot(N, H), 0.0), 16.0) * 0.18;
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
    this._renderHud();
    const thr = $('lh-thr');
    if (thr) thr.value = '0';
  }

  _completeOrbit() {
    this.mode = 'orbit';
    this.throttle = 0;
    this.gLoad = 0.0;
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
    audio?.triumph();
    this._renderHud();
  }

  // Test/jump helper for fast milestone snapshots
  setAscentState(altKm, velKms, pitchDeg, stage = 1) {
    this.mode = 'ascent';
    this.altKm = altKm;
    this.velKms = velKms;
    this.pitchDeg = pitchDeg;
    this.throttle = 0.85;
    if (stage === 2 && this.stageNum === 1) this.separateStage(true);
    this._updateVisuals(0.016, performance.now() * 0.001);
  }

  update(dt, t, camera) {
    if (!this.active) return;
    const isBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    const look = pointer.consumeLook();
    const zoom = pointer.consumeZoom();
    if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
      if (this.cockpitView && !isBooster && typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.addLook) {
        CockpitRide.rig.addLook(look.dx, look.dy);
      } else {
        this.camAz -= look.dx * 0.006;
        this.camEl = clamp(this.camEl + look.dy * 0.005, -0.35, 1.15);
      }
    }
    if (zoom !== 1 && !this.cockpitView) this.camDist = clamp(this.camDist * zoom, 10, 68);

    if (this._hintTimer > 0) {
      this._hintTimer = Math.max(0, this._hintTimer - dt);
      if (this._hintTimer <= 0) $('lh-hint')?.classList.add('hidden');
    }

    // Keyboard flight controls
    if (this.mode === 'ascent') {
      if (keysDown.has('w') || keysDown.has('ArrowUp')) this.throttle = clamp(this.throttle + dt * 0.9, 0, 1);
      if (keysDown.has('s') || keysDown.has('ArrowDown')) this.throttle = clamp(this.throttle - dt * 0.9, 0, 1);
      if (!this.autoGuide) {
        if (keysDown.has('d') || keysDown.has('ArrowRight')) this.pitchDeg = clamp(this.pitchDeg + dt * 28, 0, 88);
        if (keysDown.has('a') || keysDown.has('ArrowLeft')) this.pitchDeg = clamp(this.pitchDeg - dt * 28, 0, 88);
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
      this.missionTime += dt;
      const ms = this.mission;
      if (this.autoGuide) {
        // Smooth realistic gravity turn profile (0° at pad -> 84° in LEO)
        const targetPitch = clamp(Math.pow(this.altKm / (ms.targetAlt * 0.72), 0.72) * 86, 0, 86);
        this.pitchDeg = damp(this.pitchDeg, targetPitch, 2.2, dt);
      }
      const burnRate = this.stageNum === 1 ? (1 / Math.max(8, ms.s1Burn || 14)) : (1 / Math.max(8, ms.s2Burn || 14));
      if (this.stageNum === 1) {
        this.fuel1 = Math.max(0, this.fuel1 - this.throttle * burnRate * dt);
        if (this.fuel1 <= 0.01 && this.autoGuide) this.separateStage();
      } else {
        this.fuel2 = Math.max(0, this.fuel2 - this.throttle * burnRate * dt);
      }
      const hasFuel = this.stageNum === 1 ? this.fuel1 > 0 : this.fuel2 > 0;
      const thrust = hasFuel ? this.throttle * (this.stageNum === 1 ? 0.34 : 0.46) : 0;
      const pr = THREE.MathUtils.degToRad(this.pitchDeg);
      const drag = Math.exp(-this.altKm / 14) * this.velKms * this.velKms * 0.018;
      this.velKms = Math.max(0.1, this.velKms + (thrust - drag * 0.4) * dt);
      const vClimb = Math.max(0.15, Math.cos(pr) * this.velKms * 3.8 + (this.altKm < 12 ? 0.9 * thrust * 4 : 0));
      this.altKm = Math.min(ms.targetAlt + 25, this.altKm + vClimb * dt);
      this.gLoad = clamp(1.0 + thrust * 9.5 * (this.stageNum === 1 ? (1.5 - this.fuel1 * 0.5) : 1.4), 0, 6.2);

      // Max-Q dynamic pressure zone (~10–18 km)
      const qAlt = ms.maxQAlt || 14;
      const inMaxQ = Math.abs(this.altKm - qAlt) < 4.5;
      if (inMaxQ && this.throttle <= 0.75) this.maxQBonus = true;
      if (this.altKm >= (ms.fairingAlt || 85) && !this.fairingGone && this.autoGuide) this.jettisonFairing();
      if (this.altKm >= ms.targetAlt && this.velKms >= (ms.targetVel || 7.6) * 0.88) this._completeOrbit();
      // Guarantee smooth reachable orbit even if Stage 2 fuel reaches 0 high up
      if (this.stageNum === 2 && this.fuel2 <= 0.01 && this.altKm >= ms.targetAlt * 0.65) {
        this.altKm = ms.targetAlt; this.velKms = ms.targetVel || 7.8; this._completeOrbit();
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
    }

    this._updateVisuals(dt, t);
    const nowBooster = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    if (this.cockpitView && !nowBooster && this.rkt) {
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
    if (isBooster && this.rkt) {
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
      const spaceK = clamp((this.altKm - 12) / 58, 0, 1);
      if (this.skyMat) this.skyMat.uniforms.uSpace.value = spaceK;
      if (this.starsPts) this.starsPts.material.opacity = clamp((spaceK - 0.18) * 1.35, 0, 0.95);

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
      this.rkt.root.rotation.set(0, 0, -THREE.MathUtils.degToRad(this.pitchDeg));

      // Live engine plumes + exhaust smoke (scales each engine bell's plume array!)
      const firing = this.mode === 'ascent' && this.throttle > 0.02;
      const flk = 0.88 + Math.sin(t * 58) * 0.12;
      const on1 = firing && this.stageNum === 1 && this.fuel1 > 0;
      const on2 = firing && this.stageNum === 2 && this.fuel2 > 0;
      this._scaleFlames(this.rkt.flames1, on1, 0.88 + this.throttle * 0.42, (0.62 + this.throttle * 1.55) * flk);
      this._scaleFlames(this.rkt.flames2, on2, 0.82 + this.throttle * 0.40, (0.60 + this.throttle * 1.65) * flk);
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
    const thr = $('lh-thr');
    if (thr && document.activeElement !== thr) thr.value = String(this.throttle);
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
    if (p) p.textContent = `${Math.round(this.pitchDeg)}°`;
    const appe = $('lh-appe');
    if (appe && (this.mode === 'ascent' || this.mode === 'orbit')) {
      const { ap, pe } = this._computeApPe();
      appe.textContent = (this.mode === 'pad' || this.mode === 'countdown') ? '0 / -- km' : `${ap} / ${pe} km`;
    }
    if (mq && this.mission) {
      const inQ = this.mode === 'ascent' && Math.abs(this.altKm - (this.mission.maxQAlt || 14)) < 4.5;
      mq.classList.toggle('hidden', !inQ);
      mq.textContent = this.throttle <= 0.75 ? '✓ MAX-Q THROTTLED (+12 ◆ BONUS)' : '⚠ MAX-Q! THROTTLE DOWN (S)';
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
  }

  _renderHud() {
    const el = $('launch-hud');
    if (!el || !this.mission) return;
    const ms = this.mission;
    const isB = this.mode === 'booster' || this.mode === 'landed' || this.mode === 'crash';
    let centerHtml = '';
    if (this.mode === 'pad') {
      centerHtml = `<button type="button" class="big-btn lh-go" id="lh-ignite">🔥 IGNITE · T-3 COUNTDOWN</button>`;
    } else if (this.mode === 'countdown') {
      centerHtml = `<div class="lh-count" id="lh-count">T - 3.0s</div>`;
    } else if (this.mode === 'orbit') {
      centerHtml = `<div class="lh-win">
        <div class="sc-eyebrow">ORBITAL INSERTION CONFIRMED · ${ms.targetAlt} KM</div>
        <h3>${esc(ms.name)} Deployed! ${this.maxQBonus ? '· ★ Max-Q Bonus!' : ''}</h3>
        <div class="lh-win-btns">
          ${ms.boosterLand ? `<button type="button" class="ch-next-btn primary" id="lh-b-land">🛬 Land Falcon 9 Booster! (+25 ◆)</button>` : ''}
          <button type="button" class="ch-next-btn ${ms.boosterLand ? '' : 'primary'}" id="lh-visit">🚀 Visit in Solar System</button>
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
    }

    const sepArmed = this.mode === 'ascent' && this.stageNum === 1 && this.fuel1 <= 0.14;
    const fairArmed = this.mode === 'ascent' && !this.fairingGone && this.altKm >= 45;
    const showApPe = this.mode === 'ascent' || this.mode === 'orbit';
    el.innerHTML = `
      <div class="lh-top">
        <div class="lh-title"><b>${esc(ms.rocket)}</b><span>${esc(ms.mission)} · ${esc(this.port.shortName)}</span></div>
        <div class="lh-maxq hidden" id="lh-maxq">⚠ MAX-Q!</div>
        <div class="lh-maxq ${this._hintTimer > 0 ? '' : 'hidden'}" id="lh-hint" style="background:rgba(12,32,62,0.9);border-color:#6ee7ff;color:#e6f6ff;">${esc(this._hintText)}</div>
        <div class="lh-acts">
          ${!isB ? `<button type="button" class="ap-btn ${this.cockpitView ? 'on' : ''}" id="lh-cockpit" title="Toggle rocket cockpit camera [V]"${this.cockpitView ? ' style="border-color:#6ee7ff;background:rgba(24,62,108,0.92);color:#fff;"' : ''}>${this.cockpitView ? 'Cockpit: ON [V]' : 'Cockpit [V]'}</button>` : ''}
          <button type="button" class="ap-btn" id="lh-pick">Spaceports</button>
          <button type="button" class="ap-btn land" id="lh-exit">← Sol System</button>
        </div>
      </div>
      <div class="lh-center${this.mode === 'pad' ? ' pad-low' : (this.mode === 'landed' || this.mode === 'crash') ? ' land-top' : ''}">${centerHtml}</div>
      <div class="lh-bot">
        <div class="lh-tel">
          <div><span>${isB ? 'ALTITUDE' : 'ALT'}</span><b id="lh-alt">${isB ? '0 m' : '0.0 km'}</b></div>
          <div><span>${isB ? 'SINK RATE' : 'VELOCITY'}</span><b id="lh-vel">${isB ? '0.0 m/s' : '0.00 km/s'}</b></div>
          <div><span>${isB ? 'PROP' : 'LOAD'}</span><b id="lh-g">${isB ? '100%' : '1.0 g'}</b></div>
          <div><span>${isB ? 'LEGS' : 'PITCH'}</span><b id="lh-pitch">${isB ? '0%' : '0°'}</b></div>
          ${showApPe ? `<div><span>AP / PE</span><b id="lh-appe">0 / -6371 km</b></div>` : ''}
        </div>
        ${this.mode === 'ascent' || this.mode === 'booster' ? `<div class="lh-ctrl">
          <label>THR <input type="range" id="lh-thr" min="0" max="1" step="0.02" value="${this.throttle}"/></label>
          ${this.mode === 'ascent' ? `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Auto-Pitch: ON' : 'Manual Pitch'}</button>
          ${this.stageNum === 1 ? `<button type="button" class="ap-btn land ${sepArmed ? 'pulse' : ''}" id="lh-sep" ${sepArmed ? '' : 'disabled'} title="${sepArmed ? 'Stage 1 near MECO — press Space or click to separate!' : 'Stage 1 burning — sep armed when fuel ≤ 14% (near MECO)'}">Stage Sep [Space]</button>` : ''}
          ${!this.fairingGone ? `<button type="button" class="ap-btn" id="lh-fair" ${fairArmed ? '' : 'disabled'} title="${fairArmed ? 'Past dense atmosphere — click to jettison fairing!' : 'Locked below 45 km (wait past Max-Q atmosphere)'}">Jettison Fairing</button>` : ''}` : `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Hover Assist: ON' : 'Manual Burn'}</button>`}
          <div class="lh-fbar"><i id="lh-fuel" style="width:100%"></i></div>
        </div>` : ''}
      </div>`;

    $('lh-exit').onclick = () => this.exit();
    $('lh-pick').onclick = () => { this.exit(true); this.openPicker(ms.id); };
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
