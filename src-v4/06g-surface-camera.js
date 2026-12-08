// ============================================================================
// 06g-surface-camera.js — Surface orbit camera. Pinch / wheel zoom, terrain
// collision, a touchdown establishing shot that frames the hero landmark and
// sky spectacle (astronaut kept in frame), a raised chase cam that holds the
// Hover-Rover in the lower-centre third above the touch buttons, and a glance
// that follows a launched drop-probe over the deck rim.
// ============================================================================
const SURFACE_INTRO_T = 3.6;

// Chase-cam framing while driving: a bit closer and higher than walking, aimed
// just ahead of and above the rover so it sits in the lower-centre third.
const ROVER_CAM = { distK: 0.86, distAdd: 0.6, pitchMin: 0.27, pitchMax: 0.55, lookH: 1.9, ahead: 3.2, fov: 58 };

Object.assign(PlanetSurfaceWorld.prototype, {
  updateCamera(camera, dt) {
    const driving = !!this.rover?.active;
    const intro = clamp((this.introT || 0) / SURFACE_INTRO_T, 0, 1);
    const ease = intro * intro * (3 - 2 * intro);

    // Drop-probe glance: swing round to face the probe's exit and watch it dive.
    const focus = this.probeFocus ? this.probeFocus() : null;
    this.probeCamW = damp(this.probeCamW || 0, focus ? 1 : 0, focus ? 3 : 1.5, dt);
    if (focus && !this.lookHeld && this.probe) {
      const goalYaw = Math.atan2(-this.probe.dir.x, -this.probe.dir.z);
      let d = goalYaw - this.camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.camYaw += d * clamp(dt * 3.2, 0, 1);
    }

    const baseDist = driving ? this.camDist * ROVER_CAM.distK + ROVER_CAM.distAdd : this.camDist;
    const dist = baseDist + ease * 10 + this.probeCamW * 2 + (this.scanCamW || 0) * 5;
    let pitch = driving ? clamp(this.camPitch, ROVER_CAM.pitchMin, ROVER_CAM.pitchMax) : this.camPitch;
    pitch = lerp(pitch, Math.max(pitch, 0.42), this.probeCamW);
    // Resonance scan: rise for a top-down read of the contracting ring vs. the green band
    this.scanCamW = damp(this.scanCamW || 0, this.scan ? 1 : 0, 4, dt);
    pitch = lerp(pitch, Math.max(pitch, 0.62), this.scanCamW);
    const lookY = this.pos.y + (driving ? ROVER_CAM.lookH : 1.8);
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist,
      lookY + 0.6 + Math.sin(pitch) * dist + ease * 2.5,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist
    );
    // March from the player to the camera; lift over any hill in between. The
    // lift is smoothed (fast up, slow down) so cresting a ridge never pops.
    let lift = 0;
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      const x = lerp(this.pos.x, goalPos.x, u), z = lerp(this.pos.z, goalPos.z, u);
      const minY = this.getHeight(x, z) + 1.4 + u * 0.6;
      const lineY = lerp(lookY, goalPos.y, u);
      if (lineY < minY) lift = Math.max(lift, (minY - lineY) / u);
    }
    this.camLift = damp(this.camLift || 0, lift, lift > (this.camLift || 0) ? 14 : 2.5, dt);
    goalPos.y += this.camLift;
    this.camShakeY = damp(this.camShakeY, 0, 10, dt);
    const goalLook = new THREE.Vector3(this.pos.x, lookY + this.camShakeY * 0.4, this.pos.z);
    if (driving) goalLook.add(new THREE.Vector3(-Math.sin(this.camYaw) * ROVER_CAM.ahead, 0, -Math.cos(this.camYaw) * ROVER_CAM.ahead));
    if (ease > 0 && this.features[0]) {
      // Establishing shot: look past the player toward the hero landmark, but
      // cap the upward tilt so the astronaut stays in the lower part of frame.
      const hero = this.features[0];
      const heroTopY = hero.pos.y + Math.max(4, hero.def.h || 0) * 0.6 + 4;
      goalLook.x = lerp(goalLook.x, hero.pos.x, ease * 0.5);
      goalLook.z = lerp(goalLook.z, hero.pos.z, ease * 0.5);
      goalLook.y = lerp(goalLook.y, Math.min(heroTopY, lookY + 5), ease * 0.5);
    }
    if (this.probeCamW > 0.01 && focus) goalLook.lerp(focus, this.probeCamW * 0.4);
    if (this.scanCamW > 0.01 && this.scan) {
      const fp = this.scan.f.pos;
      goalLook.x = lerp(goalLook.x, fp.x, this.scanCamW * 0.45);
      goalLook.z = lerp(goalLook.z, fp.z, this.scanCamW * 0.45);
    }

    // Tight horizontal tracking (no rubber-band trailing at sprint speed); softer
    // vertical so jumps/jetpack read as motion instead of a jittering horizon.
    const kXZ = ease > 0.01 ? 4 : driving ? 12 : 16;
    const kY = ease > 0.01 ? 4 : 7;
    this.camPos.x = damp(this.camPos.x, goalPos.x, kXZ, dt);
    this.camPos.y = damp(this.camPos.y, goalPos.y + this.camShakeY, kY, dt);
    this.camPos.z = damp(this.camPos.z, goalPos.z, kXZ, dt);
    this.camLook.x = damp(this.camLook.x, goalLook.x, kXZ + 2, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, kY + 1, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, kXZ + 2, dt);

    const spd = Math.hypot(this.vel.x, this.vel.z);
    const fovGoal = (driving ? ROVER_CAM.fov : 54) + clamp(spd - 11, 0, 14) * 0.6 + ease * 4;
    if (Math.abs(camera.fov - fovGoal) > 0.05) {
      camera.fov = damp(camera.fov, fovGoal, 5, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
});
