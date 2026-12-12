// ============================================================================
// 06g-surface-camera.js — Surface orbit camera. Pinch / wheel zoom, terrain
// collision, a touchdown establishing shot that frames the hero landmark and
// sky spectacle (astronaut kept in frame), a raised chase cam that holds the
// Hover-Rover in the lower-centre third above the touch buttons, and a glance
// that follows a launched drop-probe over the deck rim.
// ============================================================================
const SURFACE_INTRO_T = 1.8;

// Chase-cam framing while driving: a bit closer and higher than walking, aimed
// just ahead of and above the rover so it sits in the lower-centre third.
const ROVER_CAM = { distK: 0.86, distAdd: 0.6, pitchMin: 0.27, pitchMax: 0.55, lookH: 1.9, ahead: 3.2, fov: 58 };
const _CAM_GOAL_POS = new THREE.Vector3();
const _CAM_GOAL_LOOK = new THREE.Vector3();

Object.assign(PlanetSurfaceWorld.prototype, {
  // Smooth one-shot camera pan framing the low Sun azimuth (e.g. Martian Mie-scattered Blue Sunset)
  turnTowardSun(sunDir, opts = {}) {
    const dir = sunDir || this.sunDir || GLOBAL_LIGHT_DIR?.value;
    if (!dir) return false;
    const lenXZ = Math.hypot(dir.x, dir.z);
    if (lenXZ < 1e-4) return false;
    const goalYaw = Math.atan2(-dir.x, -dir.z);
    const goalPitch = opts.pitch !== undefined ? clamp(opts.pitch, 0.08, 0.45) : 0.14;
    const instant = !!(opts.instant || window.ComfortUI?.isReducedMotion?.());
    if (instant) {
      this.camYaw = goalYaw;
      this.camPitch = goalPitch;
      this._sunPan = null;
      return true;
    }
    this._sunPan = {
      goalYaw,
      goalPitch,
      t: 0,
      dur: opts.dur || 1.15
    };
    return true;
  },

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

    // One-shot smooth Sun-framing yaw/pitch pan (triggered on dusk / sunset transition)
    if (this._sunPan) {
      if (this.lookHeld || Math.hypot(this.vel.x, this.vel.z) > 2.4) {
        this._sunPan = null;
      } else {
        this._sunPan.t += dt;
        let dYaw = this._sunPan.goalYaw - this.camYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.camYaw += dYaw * (1 - Math.exp(-5.4 * dt));
        this.camPitch = damp(this.camPitch, this._sunPan.goalPitch, 4.8, dt);
        if (this._sunPan.t >= this._sunPan.dur || (Math.abs(dYaw) < 0.008 && Math.abs(this.camPitch - this._sunPan.goalPitch) < 0.008)) {
          this._sunPan = null;
        }
      }
    }

    // Track camera look idle time & smoothly glide third-person camera behind walking astronaut / rover
    if (this.lookHeld) this._camIdleT = 0;
    else this._camIdleT = (this._camIdleT || 0) + dt;
    const spdXZNow = Math.hypot(this.vel.x, this.vel.z);
    if (!this.lookHeld && !focus && !this.scan && !this._sunPan && ease < 0.05 && this._camIdleT > 0.45) {
      let followYaw = null;
      let followRate = 0;
      if (driving && spdXZNow > 0.8) {
        followYaw = (this.rover.heading || 0) + Math.PI;
        followRate = 3.0;
      } else if (this.walkTarget && spdXZNow > 0.6) {
        followYaw = Math.atan2(-this.vel.x, -this.vel.z);
        followRate = 2.1;
      } else if (spdXZNow > 1.4) {
        followYaw = Math.atan2(-this.vel.x, -this.vel.z);
        followRate = 1.35;
      }
      if (followYaw !== null) {
        let dyaw = followYaw - this.camYaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        this.camYaw += dyaw * (1 - Math.exp(-followRate * dt));
      }
    }

    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const surfaceFov = ec?.surfaceFov ?? 54;
    const surfaceZoom = ec?.surfaceZoom ?? 1;
    const reducedMot = !!(PLATFORM.reducedMotion || window.ComfortUI?.isReducedMotion?.());
    const groundNow = this.spec?.mode === 'clouddeck' ? 0 : this.getHeight(this.pos.x, this.pos.z);
    const airH = Math.max(0, this.pos.y - groundNow);
    const airSpd = Math.hypot(this.vel.x, this.vel.z, this.velY || 0);
    const isAirborne = !this.grounded && (airH > 0.65 || Math.abs(this.velY || 0) > 2.2 || (this.updraft || 0) > 0.5);
    const airGoal = (!reducedMot && isAirborne) ? clamp(0.55 + airH * 0.08 + Math.abs(this.velY || 0) * 0.04, 0.55, 1.0) : 0;
    this._airFovW = damp(this._airFovW || 0, airGoal, airGoal > (this._airFovW || 0) ? 4.2 : 3.0, dt);

    const clampedDist = clamp(clamp(this.camDist, 6, 36) * surfaceZoom, 4, 54);
    const baseDist = driving ? clampedDist * ROVER_CAM.distK + ROVER_CAM.distAdd : clampedDist;
    const dist = baseDist + ease * 6 + this.probeCamW * 2 + (this.scanCamW || 0) * 5 + this._airFovW * 1.4;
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
    const goalPos = _CAM_GOAL_POS.set(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist,
      lookY + 0.55 + Math.sin(pitch) * dist + ease * 1.4,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist
    );
    // Spherical spring-arm terrain & steep crater-rim clearance (e.g. Occator, Valles Marineris)
    let lift = 0, pullIn = 1.0;
    if (this.spec?.mode !== 'clouddeck') {
      const rightX = Math.cos(this.camYaw), rightZ = -Math.sin(this.camYaw);
      for (let i = 1; i <= 9; i++) {
        const u = i / 9;
        const x = lerp(this.pos.x, goalPos.x, u), z = lerp(this.pos.z, goalPos.z, u);
        let hSample = this.getHeight(x, z);
        // Sample lateral shoulders on the outer spring-arm so steep crater rims never graze the near plane
        if (i >= 6) {
          const pad = 0.85 + (u - 0.5) * 0.7;
          const hL = this.getHeight(x - rightX * pad, z - rightZ * pad);
          const hR = this.getHeight(x + rightX * pad, z + rightZ * pad);
          if (hL > hSample) hSample = hL;
          if (hR > hSample) hSample = hR;
        }
        const minY = hSample + 1.9 + u * 0.45;
        const lineY = lerp(lookY, goalPos.y, u);
        if (lineY < minY) {
          const excess = (minY - lineY) / u;
          lift = Math.max(lift, Math.min(excess, 6.8));
          if (excess > 2.2) pullIn = Math.min(pullIn, clamp(u * 0.92, 0.52, 1.0));
        }
      }
    }
    this.camLift = damp(this.camLift || 0, lift, lift > (this.camLift || 0) ? 11 : 2.8, dt);
    this.camPull = damp(this.camPull || 1, pullIn, pullIn < (this.camPull || 1) ? 12 : 3.2, dt);
    goalPos.x = lerp(this.pos.x, goalPos.x, this.camPull);
    goalPos.z = lerp(this.pos.z, goalPos.z, this.camPull);
    goalPos.y += this.camLift;
    // Keep effective camera pitch comfortable (~<=48 deg) on rugged terrain while staying cleanly above ground
    const hDist = Math.hypot(goalPos.x - this.pos.x, goalPos.z - this.pos.z);
    const maxRelY = Math.max(4.4, hDist * 1.10);
    if (goalPos.y - lookY > maxRelY) goalPos.y = lookY + maxRelY;
    if (this.spec?.mode !== 'clouddeck') {
      const gx = goalPos.x, gz = goalPos.z;
      const rimH = Math.max(
        this.getHeight(gx, gz),
        this.getHeight(gx + 1.05, gz),
        this.getHeight(gx - 1.05, gz),
        this.getHeight(gx, gz + 1.05),
        this.getHeight(gx, gz - 1.05)
      );
      const goalFloor = rimH + 1.85;
      if (goalPos.y < goalFloor) goalPos.y = goalFloor;
    }
    this.camShakeY = damp(this.camShakeY, 0, 10, dt);
    // Forward movement look-ahead & subtle over-the-shoulder offset when using science tool
    const spdWalk = Math.hypot(this.vel.x, this.vel.z);
    const walkAhead = !driving ? clamp(spdWalk * 0.14, 0, 1.65) : 0;
    const goalLook = _CAM_GOAL_LOOK.set(
      this.pos.x + (spdWalk > 0.6 ? (this.vel.x / spdWalk) * walkAhead : 0),
      lookY + this.camShakeY * 0.35,
      this.pos.z + (spdWalk > 0.6 ? (this.vel.z / spdWalk) * walkAhead : 0)
    );
    if (driving) {
      goalLook.x -= Math.sin(this.camYaw) * ROVER_CAM.ahead;
      goalLook.z -= Math.cos(this.camYaw) * ROVER_CAM.ahead;
    }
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
    // Strict crater-rim & canyon terrain clearance guarantee: sample near-plane footprint so geometry never grazes camera
    if (this.spec?.mode !== 'clouddeck') {
      const cx = this.camPos.x, cz = this.camPos.z;
      const localMaxH = Math.max(
        this.getHeight(cx, cz),
        this.getHeight(cx + 0.95, cz),
        this.getHeight(cx - 0.95, cz),
        this.getHeight(cx, cz + 0.95),
        this.getHeight(cx, cz - 0.95)
      );
      const camFloorY = localMaxH + 1.9;
      if (this.camPos.y < camFloorY) this.camPos.y = camFloorY;
    }
    this.camLook.x = damp(this.camLook.x, goalLook.x, kXZ + 2, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, kY + 1, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, kXZ + 2, dt);

    const spd = Math.hypot(this.vel.x, this.vel.z);
    const airFovAdd = this._airFovW * lerp(4.0, 6.5, clamp((airSpd - 6) / 16, 0, 1));
    const surgeActive = !reducedMot && driving && (this.rover?.driftSurgeT || 0) > 0;
    this._surgeFovW = damp(this._surgeFovW || 0, surgeActive ? 1 : 0, surgeActive ? 8.5 : 3.6, dt);
    const surgeFovAdd = this._surgeFovW * 6.5;
    const baseFov = driving ? (surfaceFov + 4) : surfaceFov;
    const fovGoal = baseFov + clamp(spd - 11, 0, 14) * 0.6 + ease * 4 + airFovAdd + surgeFovAdd;
    if (Math.abs(camera.fov - fovGoal) > 0.05) {
      camera.fov = damp(camera.fov, fovGoal, surgeActive ? 8 : 5, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
});

// Expose surfaceCam convenience facade so callers/tests can invoke surfaceCam.turnTowardSun(sunDir)
const surfaceCam = {
  turnTowardSun(sunDir, opts) {
    if (typeof surface !== 'undefined' && surface && typeof surface.turnTowardSun === 'function') {
      return surface.turnTowardSun(sunDir, opts);
    }
    return false;
  }
};
if (typeof window !== 'undefined') window.surfaceCam = surfaceCam;
