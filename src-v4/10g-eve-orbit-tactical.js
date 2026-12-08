// ============================================================================
// 10g-eve-orbit-tactical.js — OrbitPilot automated flyby + optional Tactical Overlay (O)
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// --- Automated Orbital Flyby Pilot -----------------------------------------
class OrbitPilot {
  constructor() {
    this.active = false;
    this.target = null; // { kind: 'world'|'sig', id }
    this.radius = 12;
    this.angle = 0;
    this.incline = 0.1;
    this.baseY = 0;
    this.dir = 1;       // CCW (+1) or CW (-1)
    this.angularSpeed = 0.18;
    this._center = new THREE.Vector3();
    this._goal = new THREE.Vector3();
  }

  engage(ref, shipPos, world, sigs) {
    const arr = computeArrivalPose(world, sigs, ref);
    if (!arr) return false;
    this.active = true;
    this.target = { kind: ref.kind, id: ref.id };
    this.radius = arr.orbitR;
    this.incline = arr.incline;
    this.baseY = arr.elev * 0.55;
    this.angle = Math.atan2(shipPos.z - arr.center.z, shipPos.x - arr.center.x);
    this.angularSpeed = clamp(8.5 / Math.max(5.5, this.radius), 0.11, 0.36);
    this.dir = 1;
    return arr;
  }

  stop() {
    this.active = false;
    this.target = null;
  }

  getCenter(world, sigs, out) {
    if (!this.target) return false;
    if (this.target.kind === 'sig') {
      const it = sigs.get(this.target.id);
      if (!it) return false;
      out.copy(it.worldPos);
      return true;
    }
    const rec = world.bodies.get(this.target.id);
    if (!rec) return false;
    world.getBodyWorldPos(this.target.id, out);
    return true;
  }

  update(dt, world, sigs, out) {
    if (!this.active || !this.getCenter(world, sigs, this._center)) return false;
    const c = this._center;
    const curR = Math.hypot(out.pos.x - c.x, out.pos.z - c.z);
    // Smoothly advance angle once reasonably close; approach smoothly if slightly outside
    const spdMul = out.boost ? 1.85 : 1.0;
    if (curR < this.radius * 1.9) {
      this.angle += this.dir * this.angularSpeed * spdMul * dt;
    } else {
      this.angle = Math.atan2(out.pos.z - c.z, out.pos.x - c.x);
    }

    const gx = c.x + Math.cos(this.angle) * this.radius;
    const gz = c.z + Math.sin(this.angle) * this.radius;
    const gy = c.y + this.baseY + Math.sin(this.angle + 0.4) * this.radius * this.incline;
    this._goal.set(gx, gy, gz);

    const prevX = out.pos.x, prevZ = out.pos.z;
    const k = curR > this.radius * 1.6 ? 1.8 : 2.6;
    out.pos.x = damp(out.pos.x, gx, k, dt);
    out.pos.y = damp(out.pos.y, gy, 2.2, dt);
    out.pos.z = damp(out.pos.z, gz, k, dt);

    const vx = (out.pos.x - prevX) / Math.max(dt, 0.001);
    const vz = (out.pos.z - prevZ) / Math.max(dt, 0.001);
    const realSpd = Math.hypot(vx, vz);
    out.speed = damp(out.speed, Math.max(realSpd, this.radius * this.angularSpeed * spdMul), 5, dt);

    // Face tangent cleanly
    const tx = -Math.sin(this.angle) * this.dir;
    const tz = Math.cos(this.angle) * this.dir;
    const wantH = curR > this.radius * 1.6 ? Math.atan2(gx - out.pos.x, gz - out.pos.z) : Math.atan2(tx, tz);
    let diff = wantH - out.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    out.heading += diff * clamp(dt * 4.5, 0, 1);
    out.bank = damp(out.bank, -0.22 * this.dir, 4, dt);
    out.pitch = damp(out.pitch, 0, 4, dt);
    return true;
  }
}

// --- Optional 3D EVE Tactical Overlay (O key, OFF by default) ----------------
class TacticalOverlay {
  constructor(scene) {
    this.enabled = false;
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);

    // Crisp GPU-antialiased concentric range rings & degree compass disc centered on ship
    const size = 140;
    const discGeo = new THREE.PlaneGeometry(size * 2, size * 2);
    discGeo.rotateX(-Math.PI / 2);
    this.discMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz / ${size.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uTime;
        float FW;
        float ring(float r, float at, float w) { float d = abs(r - at) / FW; return 1.0 - smoothstep(0.6, 1.6, d); }
        void main() {
          float r = length(vP);
          FW = max(fwidth(r), 1e-5);
          if (r > 1.0 || r < 0.03) discard;
          float ang = atan(vP.y, vP.x);
          float lines = 0.0;
          lines += ring(r, 0.14, 0.0038) * 0.55;
          lines += ring(r, 0.32, 0.0034) * 0.45;
          lines += ring(r, 0.56, 0.0032) * 0.42;
          lines += ring(r, 0.82, 0.0030) * 0.35;
          lines += ring(r, 0.99, 0.0032) * 0.25;
          // 12 radial azimuth spokes (30 deg) + fine ticks along outer rings
          float spoke = (1.0 - smoothstep(0.6, 1.6, abs(sin(ang * 6.0)) * r / FW)) * smoothstep(1.0, 0.14, r) * 0.16;
          float card = (1.0 - smoothstep(0.6, 1.6, abs(sin(ang * 2.0)) * r / FW)) * smoothstep(1.0, 0.1, r) * 0.24;
          float tick = smoothstep(0.96, 0.995, abs(cos(ang * 36.0))) * (smoothstep(0.014, 0.0, abs(r - 0.56)) + smoothstep(0.014, 0.0, abs(r - 0.82))) * 0.38;
          // Subtle radar sweep shimmer
          float sweep = pow(fract((ang / 6.283185) + 0.5 - uTime * 0.08), 10.0) * 0.08 * smoothstep(1.0, 0.2, r);
          float a = (lines + spoke + card + tick + sweep) * 0.62;
          vec3 col = vec3(0.42, 0.85, 1.0);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.85));
        }`
    });
    this.disc = new THREE.Mesh(discGeo, this.discMat);
    this.root.add(this.disc);

    // Forward velocity / heading vector strip
    const vecGeo = new THREE.PlaneGeometry(0.6, 1);
    vecGeo.rotateX(-Math.PI / 2);
    vecGeo.translate(0, 0, 0.5);
    this.velMat = hairlineMat(0x6ee7ff, 0.85, 'strip', 1.4);
    this.velVec = new THREE.Mesh(vecGeo, this.velMat);
    this.root.add(this.velVec);

    // Active target orbital bearing vector strip (amber hairline)
    this.tgtMat = hairlineMat(0xe9b44c, 0.7, 'strip', 1.2);
    this.tgtVec = new THREE.Mesh(vecGeo, this.tgtMat);
    this.tgtVec.visible = false;
    this.root.add(this.tgtVec);

    // Dashed orbit-preview ring around target when orbiting
    this.orbRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 128, 1), hairlineMat(0x6ee7ff, 0.55));
    this.orbRing.rotation.x = -Math.PI / 2;
    this.orbRing.visible = false;
    scene.add(this.orbRing);
  }

  setEnabled(on, world) {
    this.enabled = !!on;
    this.root.visible = this.enabled;
    if (!this.enabled) this.orbRing.visible = false;
    world?.setOrbitVisibility(this.enabled);
  }

  update(shipPos, heading, speed, targetWorldPos, orbitCenter, orbitRadius) {
    if (!this.enabled) { this.root.visible = false; this.orbRing.visible = false; return; }
    this.root.visible = true;
    this.root.position.set(shipPos.x, shipPos.y - 0.15, shipPos.z);

    // Velocity vector length scales smoothly with speed
    const vLen = clamp(6 + speed * 0.48, 6, 48);
    this.velVec.rotation.y = heading;
    this.velVec.scale.set(1, 1, vLen);

    if (targetWorldPos) {
      const dx = targetWorldPos.x - shipPos.x;
      const dz = targetWorldPos.z - shipPos.z;
      const d = Math.hypot(dx, dz);
      this.tgtVec.visible = d > 4;
      if (this.tgtVec.visible) {
        this.tgtVec.rotation.y = Math.atan2(dx, dz);
        this.tgtVec.scale.set(1, 1, Math.min(d, 138));
      }
    } else {
      this.tgtVec.visible = false;
    }

    if (orbitCenter && orbitRadius > 0) {
      this.orbRing.visible = true;
      this.orbRing.position.set(orbitCenter.x, orbitCenter.y, orbitCenter.z);
      this.orbRing.scale.setScalar(orbitRadius);
    } else {
      this.orbRing.visible = false;
    }
  }
}
