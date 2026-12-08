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

    // Aerial Scout Drone override camera (if player is piloting Ingenuity / Dragonfly)
    if (this.drone?.active && this._updateDroneCamera) {
      this._updateDroneCamera(camera, dt);
      return;
    }

    const baseDist = driving ? this.camDist * ROVER_CAM.distK + ROVER_CAM.distAdd : this.camDist;
    const dist = baseDist + ease * 10 + this.probeCamW * 2 + (this.scanCamW || 0) * 5;
    let pitch = driving ? clamp(this.camPitch, ROVER_CAM.pitchMin, ROVER_CAM.pitchMax) : this.camPitch;
    // Gentle terrain slope look-ahead: pitch subtly tilts down when cresting ridges, up when climbing
    if (!driving && !this.lookHeld && this.grounded && this.spec?.mode !== 'clouddeck') {
      const spdXZ = Math.hypot(this.vel.x, this.vel.z);
      if (spdXZ > 1.8) {
        const fx_ = this.vel.x / spdXZ, fz = this.vel.z / spdXZ;
        const slopeH = this.getHeight(this.pos.x + fx_ * 5, this.pos.z + fz * 5) - this.pos.y;
        const slopeBias = clamp(-slopeH * 0.032, -0.09, 0.14);
        this._slopePitch = damp(this._slopePitch || 0, slopeBias, 2.8, dt);
      } else {
        this._slopePitch = damp(this._slopePitch || 0, 0, 1.8, dt);
      }
      pitch = clamp(pitch + (this._slopePitch || 0), 0.10, 0.86);
    }
    pitch = lerp(pitch, Math.max(pitch, 0.42), this.probeCamW);
    // Resonance scan: rise for a top-down read of the contracting ring vs. the green band
    this.scanCamW = damp(this.scanCamW || 0, this.scan ? 1 : 0, 4, dt);
    pitch = lerp(pitch, Math.max(pitch, 0.62), this.scanCamW);
    const lookY = this.pos.y + (driving ? ROVER_CAM.lookH : 1.55);
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist,
      lookY + 0.55 + Math.sin(pitch) * dist + ease * 2.5,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist
    );
    // Spherical spring-arm terrain clearance: smoothly pull in slightly + soft lift over ridges (no harsh pop!)
    let lift = 0, pullIn = 1.0;
    for (let i = 1; i <= 7; i++) {
      const u = i / 7;
      const x = lerp(this.pos.x, goalPos.x, u), z = lerp(this.pos.z, goalPos.z, u);
      const minY = this.getHeight(x, z) + 1.3 + u * 0.65;
      const lineY = lerp(lookY, goalPos.y, u);
      if (lineY < minY) {
        const excess = (minY - lineY) / u;
        lift = Math.max(lift, Math.min(excess, 5.5));
        if (excess > 3.2) pullIn = Math.min(pullIn, clamp(u + 0.15, 0.52, 1.0));
      }
    }
    this.camLift = damp(this.camLift || 0, lift, lift > (this.camLift || 0) ? 10 : 2.6, dt);
    this.camPull = damp(this.camPull || 1, pullIn, pullIn < (this.camPull || 1) ? 12 : 3.0, dt);
    goalPos.x = lerp(this.pos.x, goalPos.x, this.camPull);
    goalPos.z = lerp(this.pos.z, goalPos.z, this.camPull);
    goalPos.y += this.camLift;
    this.camShakeY = damp(this.camShakeY, 0, 10, dt);
    // Forward movement look-ahead & subtle over-the-shoulder offset when using science tool
    const spdWalk = Math.hypot(this.vel.x, this.vel.z);
    const walkAhead = !driving ? clamp(spdWalk * 0.14, 0, 1.65) : 0;
    const goalLook = new THREE.Vector3(
      this.pos.x + (spdWalk > 0.6 ? (this.vel.x / spdWalk) * walkAhead : 0),
      lookY + this.camShakeY * 0.35,
      this.pos.z + (spdWalk > 0.6 ? (this.vel.z / spdWalk) * walkAhead : 0)
    );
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
