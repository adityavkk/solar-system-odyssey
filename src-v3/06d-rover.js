// ============================================================================
// 06d-rover.js — Hover-Rover for solid worlds. V key / ROVER button summons
// it under the astronaut. Arcade drift physics (low lateral grip that drops
// further at speed), low-G jumps that scale with each world's gravity, hover
// pads that pitch and roll to the terrain, dust plumes, headlights and a chase
// camera (06g). Hangar "Hover-Rover Turbo" raises top speed and boost.
// ============================================================================
const ROVER_TUNE = { top: 22, accel: 13, turn: 2.5, grip: 3.4, driftGrip: 1.2, bound: 100 };

function buildHoverRover(accent = 0x55e2ff) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hull = sciFiMat(0xe9eef7, { roughness: 0.3, metalness: 0.35, env: 1, rimStrength: 0.35 });
  const dark = sciFiMat(0x20283d, { roughness: 0.5, metalness: 0.6 });
  const trim = sciFiMat(accent, { emissive: accent, emissiveIntensity: 0.6 });
  const glass = sciFiMat(0x7fd8ff, { roughness: 0.05, metalness: 0.9, opacity: 0.55, transparent: true, env: 1 });
  addPart(body, GEO.capsule, hull, [0, 0.75, 0], { scale: [0.95, 0.85, 1.0], rot: [Math.PI / 2, 0, 0] });
  addPart(body, GEO.box, dark, [0, 0.45, 0], { scale: [2.3, 0.28, 3.4] });
  addPart(body, GEO.box, trim, [0, 0.62, 0], { scale: [2.34, 0.06, 3.0] });
  addPart(body, GEO.sphere, glass, [0, 1.25, 0.25], { scale: [0.75, 0.5, 0.95] });
  addPart(body, GEO.box, dark, [0, 1.05, -1.55], { scale: [1.6, 0.2, 0.35], rot: [0.3, 0, 0] }); // spoiler
  for (const sx of [-0.7, 0.7]) addPart(body, GEO.box, trim, [sx, 1.3, -1.6], { scale: [0.06, 0.45, 0.3] });
  const pads = [];
  const padGlow = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sx of [-1.05, 1.05]) for (const sz of [-1.2, 1.2]) {
    addPart(body, GEO.cyl, dark, [sx, 0.32, sz], { scale: [0.48, 0.22, 0.48] });
    const ring = addPart(body, GEO.torusThin, padGlow, [sx, 0.18, sz], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
    const disc = addPart(body, GEO.disc, padGlow, [sx, 0.16, sz], { scale: 0.36, rot: [Math.PI / 2, 0, 0] });
    pads.push(ring, disc);
  }
  // Headlights: lamps, flares and a light pool painted on the ground ahead.
  const lamps = [];
  for (const sx of [-0.55, 0.55]) {
    addPart(body, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), [sx, 0.7, 1.68], { scale: [0.16, 0.1, 0.06] });
    const fl = navLight(0xfff2c8, 0.9);
    fl.position.set(sx, 0.7, 1.75);
    body.add(fl);
    lamps.push(fl);
  }
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, map: TEX_DOT, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = new THREE.Mesh(GEO.disc, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(3.2, 6, 1);
  root.add(pool);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(GEO_PLUME, beamMat); // lathe light cone, nozzle at the lamps
  beam.scale.set(1.5, 0.7, 8);
  beam.rotation.y = Math.PI;
  beam.position.set(0, 0.62, 1.7);
  body.add(beam);
  // Twin ion thrusters at the back.
  const plumes = [];
  for (const sx of [-0.55, 0.55]) {
    addPart(body, GEO.cyl, dark, [sx, 0.75, -1.75], { scale: [0.22, 0.4, 0.22], rot: [Math.PI / 2, 0, 0] });
    const p = new THREE.Mesh(GEO_PLUME, plumeMat(accent));
    p.position.set(sx, 0.75, -1.95);
    p.scale.set(0.2, 0.2, 0.6);
    body.add(p);
    plumes.push(p);
  }
  const shadow = makeBlobShadow(1.8);
  shadow.scale.set(1.5, 2.2, 1);
  return { root, body, pads, lamps, pool, beam, plumes, shadow };
}

Object.assign(PlanetSurfaceWorld.prototype, {
  canRover() { return this.active && this.spec.mode === 'solid'; },

  // Returns 'on' | 'off' | null (unavailable).
  toggleRover() {
    if (!this.canRover() || this.scan) return null;
    if (!this.rover) this.rover = { active: false, model: null, heading: Math.PI, steer: 0, airT: 0, dist: 0, boostT: 0, spin: 0 };
    const rv = this.rover;
    if (!rv.model) {
      rv.model = buildHoverRover(resolveLook(SAVE.look).thruster?.colors?.[0] ?? 0x55e2ff);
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
    const pitchGoal = grounded ? -Math.atan2(hF, 2.8) : clamp(-this.velY * 0.03, -0.4, 0.4);
    const rollGoal = (grounded ? Math.atan2(hR, 2.2) : 0) + rv.steer * speedK * 0.22 + clamp(vR * 0.03, -0.2, 0.2);
    m.body.rotation.x = damp(m.body.rotation.x, pitchGoal, 8, dt);
    m.body.rotation.z = damp(m.body.rotation.z, rollGoal, 8, dt);
    const padA = 0.55 + 0.35 * Math.abs(thr) + (boosting ? 0.3 : 0);
    for (const p of m.pads) p.material.opacity = padA;
    for (const p of m.plumes) p.scale.set(0.2, 0.2, 0.3 + Math.max(0, thr) * 0.9 + (boosting ? 1.4 : 0));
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
    if (boosting && Math.random() < 0.7) {
      this.fx.spawn(this.pos.clone().addScaledVector(nf, -2.2).add(new THREE.Vector3(0, 1.2, 0)), { color: 0x9fe8ff, size: 0.45, life: 0.35, vel: nf.clone().multiplyScalar(-8) });
    }

    // Astronaut rides in the cockpit.
    this.astronaut.root.position.copy(m.root.position).add(new THREE.Vector3(0, 0.15, 0).applyEuler(m.body.rotation));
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
