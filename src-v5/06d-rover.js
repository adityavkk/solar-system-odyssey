// ============================================================================
// 06d-rover.js — Hover-Rover for solid worlds. V key / ROVER button summons
// it under the astronaut. Arcade drift physics (low lateral grip that drops
// further at speed), low-G jumps that scale with each world's gravity, hover
// pads that pitch and roll to the terrain, dust plumes, headlights and a chase
// camera (06g). Hangar "Hover-Rover Turbo" raises top speed and boost.
// ============================================================================
const ROVER_TUNE = { top: 24, accel: 14, turn: 2.5, grip: 3.5, driftGrip: 1.3, bound: 118 };
const ROVER_SEAT = new THREE.Vector3(0, 0.6, -0.15); // astronaut origin in the seat, rover-local (body is scaled 1.2)
const UP_AXIS = new THREE.Vector3(0, 1, 0);

// Open-cockpit hover buggy: low chassis, roll cage, windshield, rear cargo
// module with a spinning radar dish, 4 articulated hover pods on outriggers
// (front pair steers), twin headlights with a light pool on the ground, red
// tail lights and twin ion thrusters. No cone geometry.
function buildHoverRover(accent = 0x55e2ff, turbo = false) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(1.2);
  root.add(body);
  const glowCol = turbo ? 0xffcf52 : accent;
  const hull = sciFiMat(0xe9eef7, { roughness: 0.26, metalness: 0.4, env: 1, rimStrength: 0.35 });
  const acc = sciFiMat(turbo ? 0xffc847 : accent, { roughness: 0.22, metalness: 0.6, env: 0.8 });
  const dark = sciFiMat(0x1e263b, { roughness: 0.4, metalness: 0.75 });
  const chrome = sciFiMat(0xb8c8de, { roughness: 0.15, metalness: 0.9, env: 1 });
  const glowM = new THREE.MeshBasicMaterial({ color: glowCol });
  const shield = sciFiMat(0x6ae0ff, { roughness: 0.05, metalness: 0.9, opacity: 0.34, transparent: true, env: 1, rimColor: 0xffffff, rimStrength: 0.7 });

  // Chassis, nose cowling, hood stripe, bumper, glowing rocker strips
  addPart(body, GEO.box, hull, [0, 0.62, 0.05], { scale: [1.58, 0.32, 2.55] });
  addPart(body, GEO.box, dark, [0, 0.44, 0], { scale: [1.34, 0.16, 2.32] });
  addPart(body, GEO.box, hull, [0, 0.66, 1.44], { scale: [1.26, 0.24, 0.56], rot: [0.22, 0, 0] });
  addPart(body, GEO.box, acc, [0, 0.8, 1.05], { scale: [1.05, 0.08, 0.85], rot: [0.1, 0, 0] });
  addPart(body, GEO.cyl, chrome, [0, 0.55, 1.72], { scale: [0.045, 1.18, 0.045], rot: [0, 0, Math.PI / 2] });
  for (const sx of [-1, 1]) addPart(body, GEO.box, glowM, [sx * 0.8, 0.6, 0.04], { scale: [0.035, 0.06, 2.05] });

  // Open cockpit: seat, backrest, dash display, tilted windshield
  addPart(body, GEO.box, dark, [0, 0.8, -0.05], { scale: [0.88, 0.14, 0.92] });
  addPart(body, GEO.box, dark, [0, 1.06, -0.46], { scale: [0.78, 0.44, 0.14], rot: [-0.15, 0, 0] });
  addPart(body, GEO.box, new THREE.MeshBasicMaterial({ color: 0x58f0ff }), [0, 1.02, 0.58], { scale: [0.56, 0.14, 0.04], rot: [-0.5, 0, 0] });
  addPart(body, GEO.box, shield, [0, 1.18, 0.72], { scale: [1.12, 0.42, 0.05], rot: [-0.58, 0, 0] });

  // Roll cage with a roof light bar
  for (const sx of [-0.56, 0.56]) {
    addPart(body, GEO.cyl, chrome, [sx, 1.24, -0.42], { scale: [0.038, 0.92, 0.038], rot: [-0.12, 0, 0] });
    addPart(body, GEO.cyl, chrome, [sx, 1.48, 0.08], { scale: [0.034, 1.15, 0.034], rot: [Math.PI / 2 + 0.16, 0, 0] });
  }
  addPart(body, GEO.cyl, chrome, [0, 1.66, -0.46], { scale: [0.038, 1.16, 0.038], rot: [0, 0, Math.PI / 2] });
  addPart(body, GEO.box, new THREE.MeshBasicMaterial({ color: 0xfff8dc }), [0, 1.72, -0.42], { scale: [0.52, 0.055, 0.08] });

  // Rear science cargo module + spinning radar dish on a mast
  addPart(body, GEO.box, acc, [0, 0.96, -0.92], { scale: [1.22, 0.42, 0.68] });
  addPart(body, GEO.cyl, chrome, [0.42, 1.38, -1.04], { scale: [0.035, 0.48, 0.035] });
  const radar = new THREE.Group();
  radar.position.set(0.42, 1.64, -1.04);
  addPart(radar, GEO.sphere, chrome, [0, 0, 0], { scale: [0.3, 0.07, 0.3], rot: [0.55, 0, 0] });
  addPart(radar, GEO.sphere, glowM, [0, 0.1, 0.06], { scale: 0.05 });
  body.add(radar);

  // 4 articulated hover pods on outrigger arms, glowing repulsor rings
  const pods = [], pads = [];
  const padGlow = new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  for (const [sx, sz] of [[-1.12, 0.96], [1.12, 0.96], [-1.18, -0.92], [1.18, -0.92]]) {
    const side = Math.sign(sx);
    addPart(body, GEO.box, chrome, [side * 0.9, 0.56, sz], { scale: [0.46, 0.1, 0.22], rot: [0, 0, -side * 0.18] });
    const pod = new THREE.Group();
    pod.position.set(sx, 0.4, sz);
    addPart(pod, GEO.cyl, dark, [0, 0.08, 0], { scale: [0.42, 0.16, 0.42] });
    addPart(pod, GEO.torusThin, acc, [0, 0.08, 0], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
    const mag = addPart(pod, GEO.torusThin, holoRingMat(glowCol), [0, -0.02, 0], { scale: 0.36, rot: [Math.PI / 2, 0, 0] });
    pads.push(addPart(pod, GEO.disc, padGlow, [0, -0.08, 0], { scale: 0.3, rot: [Math.PI / 2, 0, 0] }));
    body.add(pod);
    pods.push({ pod, mag, front: sz > 0, side });
  }

  // Headlights: housings, lamp discs, flares and a light pool on the ground.
  const lamps = [];
  for (const sx of [-0.46, 0.46]) {
    addPart(body, GEO.cyl, dark, [sx, 0.68, 1.66], { scale: [0.13, 0.14, 0.13], rot: [Math.PI / 2, 0, 0] });
    addPart(body, GEO.disc, new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), [sx, 0.68, 1.74], { scale: 0.11 });
    const fl = navLight(0xfff2c8, 0.8);
    fl.position.set(sx, 0.68, 1.8);
    body.add(fl);
    lamps.push(fl);
  }
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, map: TEX_DOT, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = new THREE.Mesh(GEO.disc, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(3.0, 5.5, 1);
  root.add(pool);

  // Red tail lights
  for (const sx of [-0.66, 0.66]) addPart(body, GEO.box, new THREE.MeshBasicMaterial({ color: 0xff4d6a }), [sx, 0.66, -1.25], { scale: [0.18, 0.06, 0.03] });

  // Twin rear ion thrusters (bigger nozzles with the Turbo upgrade)
  const plumes = [];
  const nz = turbo ? 0.18 : 0.14;
  for (const sx of [-0.42, 0.42]) {
    addPart(body, GEO.cyl, dark, [sx, 0.66, -1.32], { scale: [nz, 0.32, nz], rot: [Math.PI / 2, 0, 0] });
    addPart(body, GEO.disc, acc, [sx, 0.66, -1.49], { scale: nz * 0.8, rot: [0, Math.PI, 0] });
    if (turbo) addPart(body, GEO.torusThin, glowM, [sx, 0.66, -1.46], { scale: 0.2 });
    const p = new THREE.Mesh(GEO_PLUME, plumeMat(glowCol));
    p.position.set(sx, 0.66, -1.5);
    p.scale.set(0.16, 0.16, 0.5);
    body.add(p);
    plumes.push(p);
  }
  const shadow = makeBlobShadow(1.8);
  shadow.scale.set(1.6, 2.3, 1);
  return { root, body, pods, pads, radar, lamps, pool, plumes, shadow, glowCol };
}

Object.assign(PlanetSurfaceWorld.prototype, {
  canRover() { return this.active && this.spec.mode === 'solid'; },

  // Returns 'on' | 'off' | null (unavailable).
  toggleRover() {
    if (!this.canRover() || this.scan) return null;
    if (!this.rover) this.rover = { active: false, model: null, heading: Math.PI, steer: 0, airT: 0, dist: 0, boostT: 0, spin: 0 };
    const rv = this.rover;
    if (!rv.model) {
      rv.model = buildHoverRover(resolveLook(SAVE.look).thruster?.colors?.[0] ?? 0x55e2ff, hasGear('turbo'));
      this.worldGroup.add(rv.model.root, rv.model.shadow);
    }
    if (rv.active) {
      rv.active = false;
      // Hop out beside the rover; it stays parked.
      const sx = Math.cos(rv.heading) * 2.4, sz = -Math.sin(rv.heading) * 2.4;
      this.pos.x += sx; this.pos.z += sz;
      this.pos.y = this.getHeight(this.pos.x, this.pos.z);
      this.vel.multiplyScalar(0.3);
      this.astronaut.root.scale.setScalar(1);
      audio.pop();
      return 'off';
    }
    rv.active = true;
    this.walkTarget = null;
    rv.heading = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
    rv.vel = new THREE.Vector3(this.vel.x, 0, this.vel.z);
    rv.model.root.position.copy(this.pos);
    rv.airT = 0;
    this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 22, speed: 5, size: 0.4, life: 0.6, colors: [0x55e2ff, 0xffffff] });
    audio.boost();
    return 'on';
  },

  _roverTune() {
    const turbo = hasGear('turbo');
    return { top: ROVER_TUNE.top * (turbo ? 1.35 : 1), accel: ROVER_TUNE.accel * (turbo ? 1.25 : 1), boost: turbo ? 1.6 : 1.35 };
  },

  _updateRover(dt, t, input, callbacks) {
    const rv = this.rover, m = rv.model, spec = this.spec;
    const tune = this._roverTune();
    // Steering: stick x turns, stick y throttles. Reverse steers like a car.
    const thr = clamp(input.my, -1, 1);
    rv.steer = damp(rv.steer, clamp(input.mx, -1, 1), 10, dt);
    const fwd = new THREE.Vector3(Math.sin(rv.heading), 0, Math.cos(rv.heading));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    let vF = rv.vel.dot(fwd), vR = rv.vel.dot(right);
    const speedK = clamp(Math.abs(vF) / tune.top, 0, 1);
    const grounded = rv.airT < 0.08;
    if (grounded) rv.heading -= rv.steer * ROVER_TUNE.turn * dt * (0.35 + speedK * 0.9) * Math.sign(vF || 1);
    else rv.heading -= rv.steer * ROVER_TUNE.turn * 0.35 * dt;
    // Boost (Shift / JET): short burst, stronger with the Turbo upgrade.
    if (input.jetpack && rv.boostT <= 0 && grounded) rv.boostT = 0.9;
    rv.boostT = Math.max(-0.6, rv.boostT - dt);
    const boosting = rv.boostT > 0;
    const top = tune.top * (boosting ? tune.boost : 1);
    if (grounded) {
      const want = thr * (thr < 0 ? top * 0.45 : top);
      vF = damp(vF, want, Math.abs(thr) > 0.05 ? tune.accel / 6 : 0.9, dt);
      // Drift: grip falls off when steering hard at speed.
      const grip = lerp(ROVER_TUNE.grip, ROVER_TUNE.driftGrip, clamp(Math.abs(rv.steer) * speedK * 1.4, 0, 1));
      vR = damp(vR, 0, grip, dt);
    }
    const nf = new THREE.Vector3(Math.sin(rv.heading), 0, Math.cos(rv.heading));
    const nr = new THREE.Vector3(-nf.z, 0, nf.x);
    rv.vel.copy(nf).multiplyScalar(vF).addScaledVector(nr, vR);
    this.vel.copy(rv.vel);
    const b = ROVER_TUNE.bound;
    this.pos.x = clamp(this.pos.x + rv.vel.x * dt, -b, b);
    this.pos.z = clamp(this.pos.z + rv.vel.z * dt, -b, b);
    rv.dist += Math.hypot(rv.vel.x, rv.vel.z) * dt;
    if (rv.dist > 60) { callbacks.onToy?.('roverDist', { meters: Math.round(rv.dist) }); rv.dist = 0; }

    // Vertical: hover height, low-G jumps, geyser lift, ramps launch you off crests.
    const groundY = this.getHeight(this.pos.x, this.pos.z);
    if (input.jump && grounded) {
      this.velY = spec.jumpVel * 1.15;
      rv.airT = 0.2;
      audio.jump();
      this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 12, speed: 4, size: 0.5, life: 0.5, colors: [this._dustColor()], normal: true });
    }
    if (this.updraft > 0) this.velY = Math.max(this.velY, this.updraft);
    this.velY -= spec.gravity * dt;
    const preY = this.velY;
    this.pos.y += this.velY * dt;
    if (this.pos.y <= groundY) {
      // Keep momentum over crests: a falling ground under fast forward speed launches you.
      if (rv.airT > 0.35 && preY < -6) { this._land(-preY); rv.spin = 0; }
      this.pos.y = groundY;
      const ahead = this.getHeight(this.pos.x + nf.x * 1.5, this.pos.z + nf.z * 1.5);
      const slopeV = (ahead - groundY) / 1.5 * vF;
      this.velY = Math.max(0, slopeV * 0.85); // crest launch keeps upward momentum
      rv.airT = 0;
    } else if (this.pos.y < groundY + 0.4 && this.velY < 4) rv.airT = 0;
    else rv.airT += dt;
    if (this.pos.y > groundY + 30) { this.pos.y = groundY + 30; this.velY = Math.min(0, this.velY); }
    this.grounded = rv.airT < 0.08;

    // Model: hover bob, terrain pitch / roll, bank into turns, air spin.
    const hb = 0.55 + Math.sin(t * 6) * 0.05;
    m.root.position.set(this.pos.x, this.pos.y + hb, this.pos.z);
    m.root.rotation.set(0, rv.heading, 0);
    const hF = this.getHeight(this.pos.x + nf.x * 1.4, this.pos.z + nf.z * 1.4) - this.getHeight(this.pos.x - nf.x * 1.4, this.pos.z - nf.z * 1.4);
    const hR = this.getHeight(this.pos.x + nr.x * 1.1, this.pos.z + nr.z * 1.1) - this.getHeight(this.pos.x - nr.x * 1.1, this.pos.z - nr.z * 1.1);
    const pitchGoal = grounded ? clamp(-Math.atan2(hF, 2.8) * 0.72, -0.34, 0.34) : clamp(-this.velY * 0.028, -0.36, 0.36);
    const rollGoal = clamp((grounded ? Math.atan2(hR, 2.2) * 0.65 : 0) + rv.steer * speedK * 0.18 + clamp(vR * 0.025, -0.16, 0.16), -0.36, 0.36);
    m.body.rotation.x = damp(m.body.rotation.x, pitchGoal, 6.2, dt);
    m.body.rotation.z = damp(m.body.rotation.z, rollGoal, 6.2, dt);
    const padA = grounded ? 0.45 + 0.25 * Math.abs(thr) + (boosting ? 0.25 : 0) + Math.sin(t * 9) * 0.08 : 0.9;
    m.pads[0].material.opacity = clamp(padA, 0, 1); // shared by all 4 pads
    const fwdSpd = Math.abs(vF);
    for (const pd of m.pods) {
      pd.mag.rotation.z = t * (4.5 + fwdSpd * 0.22) * pd.side;
      pd.pod.rotation.x = clamp(vF * 0.012, -0.25, 0.32) + (boosting ? 0.18 : 0);
      pd.pod.rotation.y = pd.front ? -rv.steer * 0.35 : 0;
    }
    m.radar.rotation.y = t * 1.8;
    const thrK = Math.max(0, thr);
    const plumeLen = boosting ? 1.6 : 0.08 + thrK * 0.8;
    const plumeW = boosting ? 0.22 : 0.06 + thrK * 0.1;
    for (const p of m.plumes) { p.visible = boosting || thrK > 0.05; p.scale.set(plumeW, plumeW, plumeLen * (0.9 + Math.sin(t * 40) * 0.1)); }
    m.pool.position.set(this.pos.x + nf.x * 5.5, groundY + 0.08, this.pos.z + nf.z * 5.5);
    m.pool.rotation.z = -rv.heading;
    m.shadow.visible = true;
    m.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
    m.shadow.rotation.z = -rv.heading;
    m.shadow.material.opacity = clamp(1 - (this.pos.y - groundY) * 0.06, 0.15, 1);

    // Dust plumes from the hover pads; boost sparks.
    const spd = Math.hypot(rv.vel.x, rv.vel.z);
    if (grounded && spd > 3 && Math.random() < clamp(spd / 18, 0.2, 0.95)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const p = this.pos.clone().addScaledVector(nf, -1.4).addScaledVector(nr, side * 1.1);
      p.y = groundY + 0.25;
      this.fx.spawn(p, { color: this._dustColor(), size: 0.55 + spd * 0.025, life: 0.8, normal: true, opacity: 0.42, drag: 1.8,
        vel: new THREE.Vector3(-rv.vel.x * 0.15 + (Math.random() - 0.5) * 2, 1.2 + Math.random() * 1.5, -rv.vel.z * 0.15 + (Math.random() - 0.5) * 2) });
    }
    // Thruster sparkles: a light trickle when cruising, a stream on turbo.
    if (Math.random() < (boosting ? 0.85 : clamp(spd / 30, 0.08, 0.4))) {
      const side = Math.random() < 0.5 ? -0.5 : 0.5;
      const sp = this.pos.clone().addScaledVector(nf, -2.0).addScaledVector(nr, side).add(new THREE.Vector3(0, 1.3, 0));
      this.fx.spawn(sp, { color: Math.random() < 0.6 ? m.glowCol : 0xffffff, size: boosting ? 0.45 : 0.3, life: boosting ? 0.4 : 0.3,
        vel: nf.clone().multiplyScalar(boosting ? -10 : -4).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.2, (Math.random() - 0.5) * 1.5)) });
    }

    // Astronaut rides in the open cockpit seat.
    this.astronaut.root.position.copy(m.root.position).add(ROVER_SEAT.clone().applyEuler(m.body.rotation).applyAxisAngle(UP_AXIS, rv.heading));
    this.astronaut.root.rotation.set(m.body.rotation.x, rv.heading, m.body.rotation.z);
    this.astronaut.root.scale.setScalar(0.8);
    this.astronaut.update(t, 'drive');
    if (this.shadow) this.shadow.visible = false;
    audio.jet(false);

    // Chase camera swings in behind the rover unless the player is looking around.
    if (!this.lookHeld) {
      let d = (rv.heading + Math.PI) - this.camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.camYaw += d * clamp(dt * 3, 0, 1);
    }
    this.yaw = rv.heading;
  }
});
