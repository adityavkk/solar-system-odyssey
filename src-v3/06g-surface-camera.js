// ============================================================================
// 06g-surface-camera.js — Surface orbit camera. Pinch / wheel zoom, terrain
// collision, a touchdown establishing shot that frames the hero landmark and
// sky spectacle, and a low chase cam while driving the Hover-Rover.
// ============================================================================
const SURFACE_INTRO_T = 3.6;

Object.assign(PlanetSurfaceWorld.prototype, {
  updateCamera(camera, dt) {
    const driving = !!this.rover?.active;
    const intro = clamp((this.introT || 0) / SURFACE_INTRO_T, 0, 1);
    const ease = intro * intro * (3 - 2 * intro);
    const dist = (driving ? this.camDist + 3 : this.camDist) + ease * 12;
    const pitch = driving ? Math.min(this.camPitch, 0.22) : this.camPitch;
    const lookY = this.pos.y + 1.8;
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist,
      lookY + 0.6 + Math.sin(pitch) * dist + ease * 3,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist
    );
    // March from the player to the camera; lift the camera over any hill in between.
    for (let i = 1; i <= 5; i++) {
      const u = i / 5;
      const x = lerp(this.pos.x, goalPos.x, u), z = lerp(this.pos.z, goalPos.z, u);
      const minY = this.getHeight(x, z) + 1.4 + u * 0.6;
      const lineY = lerp(lookY, goalPos.y, u);
      if (lineY < minY) goalPos.y += (minY - lineY) / u;
    }
    this.camShakeY = damp(this.camShakeY, 0, 10, dt);
    const goalLook = new THREE.Vector3(this.pos.x, lookY + this.camShakeY * 0.4, this.pos.z);
    if (driving) goalLook.add(new THREE.Vector3(-Math.sin(this.camYaw) * 6, 0, -Math.cos(this.camYaw) * 6));
    if (ease > 0 && this.features[0]) {
      // Establishing shot: look past the player to the hero landmark silhouette.
      const hero = this.features[0];
      const heroTop = new THREE.Vector3(hero.pos.x, hero.pos.y + Math.max(4, hero.def.h || 0) * 0.6 + 4, hero.pos.z);
      goalLook.lerp(heroTop, ease * 0.55);
    }

    const k = driving ? 6 : 8;
    this.camPos.x = damp(this.camPos.x, goalPos.x, k, dt);
    this.camPos.y = damp(this.camPos.y, goalPos.y + this.camShakeY, k, dt);
    this.camPos.z = damp(this.camPos.z, goalPos.z, k, dt);
    this.camLook.x = damp(this.camLook.x, goalLook.x, 10, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, 10, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, 10, dt);

    const spd = Math.hypot(this.vel.x, this.vel.z);
    const fovGoal = (driving ? 60 : 54) + clamp(spd - 11, 0, 14) * 0.7 + ease * 4;
    if (Math.abs(camera.fov - fovGoal) > 0.05) {
      camera.fov = damp(camera.fov, fovGoal, 5, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
});
