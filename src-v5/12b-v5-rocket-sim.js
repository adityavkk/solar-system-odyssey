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
    el.innerHTML = `<div class="lp-card">
      <div class="v5-mh">
        <div><div class="sc-eyebrow">EARTH SPACEPORT NETWORK · 6 REAL SITES · 8 HISTORICAL ROCKETS</div><h2>Orbital Launch Control</h2></div>
        <button type="button" class="round-btn" id="lp-close" aria-label="Close">✕</button>
      </div>
      <div class="lp-grid">
        <div class="lp-left">
          <div class="lp-map-box"><canvas id="lp-map-cv" width="600" height="250"></canvas></div>
          <div class="lp-port-info">
            <div class="lp-pi-top"><b>${esc(port.name)}</b><span>${port.lat.toFixed(1)}° N, ${port.lon.toFixed(1)}° E · <em>+${port.rotBoostKmh} km/h Earth spin boost!</em></span></div>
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
      pins: EARTH_SPACEPORTS.map(p => ({ lon: p.lon, lat: p.lat, label: p.shortName, selected: p.id === port.id, dy: p.id === 'canaveral' ? 12 : -5 }))
    });
    cv.addEventListener('click', ev => {
      const r = cv.getBoundingClientRect();
      const lon = ((ev.clientX - r.left) / r.width) * 360 - 180;
      const lat = 90 - ((ev.clientY - r.top) / r.height) * 180;
      let best = EARTH_SPACEPORTS[0], bd = Infinity;
      for (const p of EARTH_SPACEPORTS) {
        const d = Math.hypot(p.lon - lon, p.lat - lat);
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
    this.rkt = null;
    this.pad = null;
    this.droneShip = null;
  }

  exit(silent = false) {
    if (!this.active) return;
    this.active = false;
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

  separateStage() {
    if (this.mode !== 'ascent' || this.stageNum !== 1 || !this.rkt) return false;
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

  jettisonFairing() {
    if (this.fairingGone || !this.rkt) return false;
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
    this.skyMat.uniforms.uSpace.value = 0.08;
    // Ocean plane + autonomous spaceport drone ship ("OF COURSE I STILL LOVE YOU")
    const ocean = new THREE.Mesh(
      new THREE.CircleGeometry(420, 48),
      new THREE.MeshBasicMaterial({ color: 0x0b355c })
    );
    ocean.rotation.x = -Math.PI / 2;
    this.stageGrp.add(ocean);
    const barge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.7, 22), sciFiMat(0x28313e, { roughness: 0.7 }));
    deck.position.y = 0.35;
    const xRing = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.1, 32), new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide }));
    xRing.rotation.x = -Math.PI / 2; xRing.position.y = 0.72;
    barge.add(deck, xRing);
    this.stageGrp.add(barge);
    this.droneShip = barge;

    // Build Falcon 9 Stage 1 only
    this.rkt = buildRocketModel(getMissionById('falcon9'));
    if (this.rkt.stage2) this.rkt.stage2.visible = false;
    if (this.rkt.fairingL) this.rkt.fairingL.visible = false;
    if (this.rkt.fairingR) this.rkt.fairingR.visible = false;
    if (this.rkt.payload) this.rkt.payload.visible = false;
    this.stageGrp.add(this.rkt.root);

    this.mode = 'booster';
    this.bAlt = 95;
    this.bVel = -26;
    this.bFuel = 1.0;
    this.bLegs = 0;
    this.throttle = 0.0;
    this.camAz = 0.55; this.camEl = 0.22; this.camDist = 28;
    this._renderHud();
  }

  _completeOrbit() {
    this.mode = 'orbit';
    this.throttle = 0;
    if (!this.fairingGone) this.jettisonFairing();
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
    if (stage === 2 && this.stageNum === 1) this.separateStage();
    this._updateVisuals(0.016, performance.now() * 0.001);
  }

  update(dt, t, camera) {
    if (!this.active) return;
    const look = pointer.consumeLook();
    const zoom = pointer.consumeZoom();
    if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
      this.camAz -= look.dx * 0.006;
      this.camEl = clamp(this.camEl + look.dy * 0.005, -0.35, 1.15);
    }
    if (zoom !== 1) this.camDist = clamp(this.camDist * zoom, 10, 68);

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
        this._scaleFlames(this.rkt.flames1, false, 0, 0);
        if (safe) {
          SAVE.crystals = (SAVE.crystals || 0) + 25;
          persistSave(); updateHudReadouts();
          audio?.triumph();
        } else {
          this.fx.burst(new THREE.Vector3(0, 1.5, 0), { count: 48, speed: 12, size: 1.2, life: 1.1, colors: [0xff6a00, 0xffd166, 0xffffff] });
          audio?.boop();
        }
        this._renderHud();
      }
    }

    this._updateVisuals(dt, t);
    // Camera frames rocket smoothly
    const focusY = this.mode === 'booster' ? (this.rkt?.root.position.y || 2) + 3.5 : (this.rkt?.root.position.y || 0) + 5.0;
    const ce = Math.cos(this.camEl);
    camera.position.set(Math.sin(this.camAz) * ce * this.camDist, focusY + Math.sin(this.camEl) * this.camDist, Math.cos(this.camAz) * ce * this.camDist);
    camera.lookAt(0, focusY, 0);
    this._updateTelemetryText();
  }

  _updateVisuals(dt, t) {
    if (this.mode !== 'booster' && this.rkt) {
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
    if (this.mode === 'booster') {
      if (a) a.textContent = `${Math.round(this.bAlt)} m`;
      if (v) v.textContent = `${Math.abs(this.bVel).toFixed(1)} m/s`;
      if (g) g.textContent = `${Math.round(this.bFuel * 100)}%`;
      if (p) p.textContent = `${Math.round(this.bLegs * 100)}%`;
      return;
    }
    if (a) a.textContent = `${this.altKm.toFixed(1)} km`;
    if (v) v.textContent = `${this.velKms.toFixed(2)} km/s`;
    if (g) g.textContent = `${this.gLoad.toFixed(1)} g`;
    if (p) p.textContent = `${Math.round(this.pitchDeg)}°`;
    if (mq && this.mission) {
      const inQ = this.mode === 'ascent' && Math.abs(this.altKm - (this.mission.maxQAlt || 14)) < 4.5;
      mq.classList.toggle('hidden', !inQ);
      mq.textContent = this.throttle <= 0.75 ? '✓ MAX-Q THROTTLED (+12 ◆ BONUS)' : '⚠ MAX-Q! THROTTLE DOWN (S)';
    }
    const cd = $('lh-count');
    if (cd && this.mode === 'countdown') cd.textContent = `T - ${Math.max(0, this.tCount).toFixed(1)}s`;
    const sepBtn = $('lh-sep');
    if (sepBtn) sepBtn.classList.toggle('pulse', this.mode === 'ascent' && this.stageNum === 1 && this.fuel1 < 0.12);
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

    el.innerHTML = `
      <div class="lh-top">
        <div class="lh-title"><b>${esc(ms.rocket)}</b><span>${esc(ms.mission)} · ${esc(this.port.shortName)}</span></div>
        <div class="lh-maxq hidden" id="lh-maxq">⚠ MAX-Q!</div>
        <div class="lh-acts">
          <button type="button" class="ap-btn" id="lh-pick">Spaceports</button>
          <button type="button" class="ap-btn land" id="lh-exit">← Sol System</button>
        </div>
      </div>
      <div class="lh-center">${centerHtml}</div>
      <div class="lh-bot">
        <div class="lh-tel">
          <div><span>${isB ? 'ALTITUDE' : 'ALT'}</span><b id="lh-alt">0 km</b></div>
          <div><span>${isB ? 'SINK RATE' : 'VELOCITY'}</span><b id="lh-vel">0 km/s</b></div>
          <div><span>${isB ? 'PROP' : 'LOAD'}</span><b id="lh-g">1.0 g</b></div>
          <div><span>${isB ? 'LEGS' : 'PITCH'}</span><b id="lh-pitch">0°</b></div>
        </div>
        ${this.mode === 'ascent' || this.mode === 'booster' ? `<div class="lh-ctrl">
          <label>THR <input type="range" id="lh-thr" min="0" max="1" step="0.02" value="${this.throttle}"/></label>
          ${this.mode === 'ascent' ? `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Auto-Pitch: ON' : 'Manual Pitch'}</button>
          ${this.stageNum === 1 ? `<button type="button" class="ap-btn land" id="lh-sep">Stage Sep [Space]</button>` : ''}
          ${!this.fairingGone ? `<button type="button" class="ap-btn" id="lh-fair">Jettison Fairing</button>` : ''}` : `<button type="button" class="ap-btn" id="lh-auto">${this.autoGuide ? 'Hover Assist: ON' : 'Manual Burn'}</button>`}
          <div class="lh-fbar"><i id="lh-fuel" style="width:100%"></i></div>
        </div>` : ''}
      </div>`;

    $('lh-exit').onclick = () => this.exit();
    $('lh-pick').onclick = () => { this.exit(true); this.openPicker(ms.id); };
    if ($('lh-ignite')) $('lh-ignite').onclick = () => this.ignite();
    if ($('lh-thr')) $('lh-thr').oninput = e => { this.throttle = parseFloat(e.target.value); };
    if ($('lh-auto')) $('lh-auto').onclick = () => { this.autoGuide = !this.autoGuide; this._renderHud(); };
    if ($('lh-sep')) $('lh-sep').onclick = () => this.separateStage();
    if ($('lh-fair')) $('lh-fair').onclick = () => this.jettisonFairing();
    if ($('lh-b-land')) $('lh-b-land').onclick = () => this.startBoosterLanding();
    if ($('lh-b-retry')) $('lh-b-retry').onclick = () => this.startBoosterLanding();
    if ($('lh-another')) $('lh-another').onclick = () => { this.exit(true); this.openPicker(); };
    if ($('lh-exit2')) $('lh-exit2').onclick = () => this.exit();
    if ($('lh-visit')) $('lh-visit').onclick = () => {
      this.exit(true);
      if (ms.targetSig) warpToSignature(ms.targetSig);
      else warpToWorld(ms.targetWorld || 'earth', false);
    };
  }
}
