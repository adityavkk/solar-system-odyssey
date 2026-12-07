// ============================================================================
// 06b-surface-world.js — 3D Open-World Planetary Surface Scene & Controller
// v2: velocity-based analog movement, coyote time + jump buffer, landing
// impacts, contact shadows, footstep dust, charged landmark scans, compass
// data, pinch-zoom camera with terrain collision, real gas-giant decks you can
// fall off, and full GPU disposal between worlds.
// ============================================================================
const SCAN_RANGE = 9.5;
const SCAN_TIME = 1.15;

class PlanetSurfaceWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.active = false;
    this.bodyId = null;
    this.spec = null;
    this.mission = null;

    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x2b2440, 1.3);
    this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight(0xfff4d6, 2.2);
    this.sunL.position.set(40, 65, 35);
    this.scene.add(this.sunL);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.astronaut = null;
    this.ship = null;
    this.companion = null;
    this.fx = new ParticleSystem(this.scene, 320);

    // Exploration state
    this.pos = new THREE.Vector3(0, 0, 14);
    this.vel = new THREE.Vector3();
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;          // time since last grounded (coyote time)
    this.jumpBuf = 0;       // buffered jump press
    this.squash = 0;        // landing squash amount
    this.stepT = 0;
    this.camShakeY = 0;
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.28;
    this.camDist = 11.5;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.walkTarget = null;
    this.features = [];     // { def, pos, group, ring, tag, scanned }
    this.samples = [];
    this.samplesTaken = 0;
    this.weatherPts = null;
    this.skyAnims = [];
    this.basePos = new THREE.Vector3(-12, 0, 12);
    this.shipPos = new THREE.Vector3(11, 0, 15);
    this.nearFeature = null;
    this.nearBase = false;
    this.nearShip = false;
    this.scanBeam = null;
    this.scanBeamT = 0;
    this.scan = null;       // { f, t, onDone } while a landmark scan is charging
    this.shadow = null;
    this.fellT = 0;
  }

  // Gas giants & the Sun: walkable only on the hub, observation decks and
  // bridges. Off-deck there is nothing below but cloud.
  _onDeck(x, z) {
    if (Math.hypot(x, z - 14) < 17) return true;
    for (const f of this.spec.features) {
      if (Math.hypot(x - f.x, z - f.z) < 12) return true;
      const ax = 0, az = 14, bx = f.x - ax, bz = f.z - az;
      const L2 = bx * bx + bz * bz;
      const u = clamp(((x - ax) * bx + (z - az) * bz) / L2, 0, 1);
      if (Math.hypot(x - (ax + bx * u), z - (az + bz * u)) < 2.4) return true;
    }
    return false;
  }

  // Analytical terrain height including sculpted volcanoes, craters, canyons & platforms!
  getHeight(x, z) {
    if (!this.spec) return 0;
    if (this.spec.mode === 'clouddeck') return 0; // decks at y = 0 (see _onDeck)
    // Gentle flat landing zone around (0, 14)
    const dLanding = Math.hypot(x, z - 14);
    const flatMask = clamp((dLanding - 10) / 14, 0, 1);

    let h = (fbm2(x * 0.032, z * 0.032, 4) * 3.8 + fbm2(x * 0.09, z * 0.09, 2) * 0.7) * flatMask;

    // Blend in each bespoke sculpted geological landmark!
    for (const f of this.spec.features) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d > f.r * 1.65) continue;
      const u = clamp(d / f.r, 0, 1.65);
      if (f.kind === 'volcano') {
        // Broad shield volcano slope with real sunken summit caldera!
        const cone = Math.max(0, 1 - u * 0.78);
        const shield = Math.pow(cone, 1.35) * f.h;
        const caldera = u < 0.24 ? (1 - u / 0.24) * 3.2 : 0;
        h = lerp(h, shield - caldera, clamp(1.35 - u, 0, 1));
      } else if (f.kind === 'saltcrater' || f.kind === 'heartglacier' || f.kind === 'lake') {
        // Raised crater rim + flat inner floor!
        const rim = Math.exp(-Math.pow((u - 0.92) * 5.2, 2)) * 2.4;
        const bowl = u < 0.92 ? f.h * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        h += rim + bowl;
      } else if (f.kind === 'craterpeak') {
        const rim = Math.exp(-Math.pow((u - 0.92) * 4.5, 2)) * 3.0;
        const bowl = u < 0.92 ? -3.4 * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        const peak = u < 0.3 ? Math.pow(1 - u / 0.3, 1.4) * f.h : 0;
        h += rim + bowl + peak;
      } else if (f.kind === 'canyon') {
        // Deep sculpted tectonic trench (Valles Marineris!)
        const trench = Math.exp(-Math.pow((x - f.x) / 9, 2)) * Math.exp(-Math.pow((z - f.z) / 22, 2)) * f.h;
        h += trench;
      } else if (f.kind === 'spire' || f.kind === 'icedome') {
        const peak = Math.pow(Math.max(0, 1 - u), 1.6) * f.h;
        h += peak;
      }
    }
    return h;
  }


  enter(bodyId, mission, look) {
    this.exit(); // dispose any previous world first
    this.features = [];
    this.samples = [];
    this.samplesTaken = 0;
    this.skyAnims = [];
    this.bodyId = bodyId;
    this.mission = mission;
    this.spec = SURFACE_SPECS[bodyId] || SURFACE_SPECS.mars;
    this.active = true;
    this.walkTarget = null;
    this.nearFeature = null;
    this.scan = null;

    this.scene.background = new THREE.Color(this.spec.skyTop);
    this.scene.fog = new THREE.Fog(this.spec.fogColor, this.spec.fogNear, this.spec.fogFar);
    GLOBAL_SKY_COL.value.setHex(this.spec.skyHoriz);
    GLOBAL_GROUND_COL.value.setHex(this.spec.groundB || this.spec.deckB || 0x22263d);
    GLOBAL_LIGHT_DIR.value.set(0.55, 0.72, 0.42).normalize();

    this._buildSkyDome();
    this._buildSkyProps();
    if (this.spec.mode === 'clouddeck') this._buildCloudDeckWorld();
    else this._buildSolidTerrainWorld();

    this._buildLandmarks();
    this._buildLandingZone(look);
    this._buildCollectibleSamples();
    this._buildWeather();

    const sy = this.getHeight(0, 13);
    this.pos.set(0, sy, 13);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;
    this.jumpBuf = 0;
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.3;
    this.camPos.set(0, sy + 5.5, 24);
    this.camLook.set(0, sy + 1.4, 8);
  }

  exit() {
    if (this.scan) this.cancelScan();
    audio.jet(false);
    this.active = false;
    this.walkTarget = null;
    disposeChildren(this.worldGroup); // v1 leaked every surface's GPU resources
    this.astronaut = this.ship = this.companion = this.scanBeam = this.shadow = this.weatherPts = null;
    this.features = [];
    this.samples = [];
    this.skyAnims = [];
    GLOBAL_SKY_COL.value.setHex(0x9ecbff);
    GLOBAL_GROUND_COL.value.setHex(0x1f2440);
  }

  // --- Landmark scanning (charged, cancellable) ---------------------------
  beginScan(onScanned) {
    const f = this.nearFeature;
    if (!f || this.scan) return false;
    this.scan = { f, t: 0, onDone: onScanned };
    this.scanBeam.visible = true;
    return true;
  }

  cancelScan() {
    this.scan = null;
    if (this.scanBeam) this.scanBeam.visible = false;
    audio.scanSweep(null);
  }

  // Instant scan kept for tooling / tests (v1 API).
  scanActiveFeature(onScanned) {
    if (!this.beginScan(onScanned)) return;
    this.scan.t = SCAN_TIME;
    this._updateScan(0, 0);
  }

  get scanProgress() { return this.scan ? clamp(this.scan.t / SCAN_TIME, 0, 1) : 0; }

  _aimBeam(f, widen = 1) {
    const from = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const to = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const len = Math.max(0.5, from.distanceTo(to));
    this.scanBeam.position.copy(from).lerp(to, 0.5);
    this.scanBeam.scale.set(widen, len, widen);
    this.scanBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    return f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
  }

  _updateScan(dt, t) {
    const s = this.scan;
    const d = Math.hypot(this.pos.x - s.f.pos.x, this.pos.z - s.f.pos.z);
    if (d > SCAN_RANGE + 2) { this.cancelScan(); return; }
    s.t += dt;
    const p = clamp(s.t / SCAN_TIME, 0, 1);
    audio.scanSweep(p);
    const to = this._aimBeam(s.f, 0.4 + p * 0.9);
    this.scanBeam.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(t * 22));
    s.f.ring.scale.setScalar(5.2 - p * 1.6);
    if (Math.random() < 0.6) {
      const a = t * 9 + Math.random();
      this.fx.spawn(to.clone().add(new THREE.Vector3(Math.cos(a) * 2.4 * (1 - p), Math.random() * 2, Math.sin(a) * 2.4 * (1 - p))), {
        color: s.f.def.glow, size: 0.3, life: 0.4, vel: new THREE.Vector3(0, 2.5, 0)
      });
    }
    if (p >= 1) {
      const f = s.f, done = s.onDone;
      this.scan = null;
      audio.scanSweep(null);
      this.scanBeamT = 0.6;
      this.fx.burst(to, { count: 44, speed: 7.5, size: 0.5, life: 1.0, colors: [f.def.glow, 0xffffff, 0x55e2ff] });
      this.fx.burst(f.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 26, speed: 9, size: 0.35, life: 0.7, colors: [0x4ce3a0, 0xffffff] });
      audio.fanfare();
      f.scanned = true;
      f.ring.material.color.setHex(0x4ce3a0);
      done?.(f.def);
    }
  }

  walkToFeature(featId) {
    const f = this.features.find(x => x.def.id === featId);
    if (!f) return;
    this.walkTarget = f.pos.clone();
  }

  // Bearings for the HUD compass (radians relative to the camera, + = right).
  getCompassTargets() {
    const out = [];
    const rel = (x, z) => {
      let a = Math.atan2(x - this.pos.x, z - this.pos.z) - Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return -a;
    };
    for (const f of this.features) {
      out.push({ id: f.def.id, label: f.def.name, kind: 'landmark', done: f.scanned, bearing: rel(f.pos.x, f.pos.z), dist: Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z), color: f.def.glow });
    }
    out.push({ id: 'base', label: 'Base', kind: 'base', bearing: rel(this.basePos.x, this.basePos.z), dist: Math.hypot(this.basePos.x - this.pos.x, this.basePos.z - this.pos.z), color: 0xffd24a });
    out.push({ id: 'ship', label: 'Ship', kind: 'ship', bearing: rel(this.shipPos.x, this.shipPos.z), dist: Math.hypot(this.shipPos.x - this.pos.x, this.shipPos.z - this.pos.z), color: 0x55e2ff });
    return out;
  }

  // input: { mx, my (camera-relative analog, -1..1), jump (edge), jumpHeld, jetpack }
  update(dt, t, input, callbacks) {
    if (!this.active) return;
    const spec = this.spec;

    // 1. Desired planar velocity (camera-relative; analog magnitude preserved)
    const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
    const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
    let wantX = 0, wantZ = 0;
    const inMag = Math.min(1, Math.hypot(input.mx, input.my));
    if (inMag > 0.02) {
      this.walkTarget = null;
      wantX = fwdX * input.my + rgtX * input.mx;
      wantZ = fwdZ * input.my + rgtZ * input.mx;
      const l = Math.hypot(wantX, wantZ) || 1;
      wantX = (wantX / l) * inMag; wantZ = (wantZ / l) * inMag;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.pos.x, dz = this.walkTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) this.walkTarget = null;
      else { const k = clamp(dist / 6, 0.35, 1); wantX = (dx / dist) * k; wantZ = (dz / dist) * k; }
    }
    const topSpeed = input.jetpack ? 16.5 : 11.2;
    const accel = this.grounded ? 11 : 3.2; // limited air control feels weighty in low-G
    this.vel.x = damp(this.vel.x, wantX * topSpeed, accel, dt);
    this.vel.z = damp(this.vel.z, wantZ * topSpeed, accel, dt);
    const planar = Math.hypot(this.vel.x, this.vel.z);
    this.pos.x = clamp(this.pos.x + this.vel.x * dt, -68, 68);
    this.pos.z = clamp(this.pos.z + this.vel.z * dt, -68, 68);
    if (planar > 0.6) {
      const wantYaw = Math.atan2(this.vel.x, this.vel.z);
      let d = wantYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * clamp(dt * 12, 0, 1);
    }

    // 2. Gravity, coyote time, jump buffer, jetpack
    let groundY = this.getHeight(this.pos.x, this.pos.z);
    const deckless = spec.mode === 'clouddeck' && !this._onDeck(this.pos.x, this.pos.z);
    if (deckless) groundY = -60;
    if (input.jump) this.jumpBuf = 0.15;
    else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.airT = this.grounded ? 0 : this.airT + dt;
    if (this.jumpBuf > 0 && (this.grounded || this.airT < 0.12) && this.velY <= 0.5) {
      this.velY = spec.jumpVel;
      this.grounded = false;
      this.airT = 1;
      this.jumpBuf = 0;
      audio.jump();
      this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 8, speed: 2.5, size: 0.3, life: 0.45, colors: [this._dustColor()], normal: true });
    }
    const wasGrounded = this.grounded;
    if (input.jetpack) {
      this.velY = lerp(this.velY, 6.2, clamp(dt * 6, 0, 1));
      this.grounded = false;
      if (Math.random() < 0.55) {
        const back = new THREE.Vector3(-Math.sin(this.yaw) * 0.3, 0.55, -Math.cos(this.yaw) * 0.3);
        this.fx.spawn(this.pos.clone().add(back), { color: pickOne(resolveLook(SAVE.look).thruster.colors), size: 0.38, life: 0.38, vel: new THREE.Vector3(0, -4, 0) });
      }
    } else {
      // Slightly stronger gravity on the way down for snappier arcs.
      this.velY -= spec.gravity * (this.velY < 0 ? 1.18 : 1) * dt;
    }
    audio.jet(!!input.jetpack);
    const impactV = this.velY;
    this.pos.y += this.velY * dt;
    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      if (!wasGrounded && impactV < -5) this._land(-impactV);
      this.velY = 0;
      this.grounded = true;
    } else if (this.pos.y > groundY + 0.05) {
      this.grounded = false;
    }
    if (this.pos.y > groundY + 26 && !deckless) { this.pos.y = groundY + 26; this.velY = Math.min(0, this.velY); }

    // Fell off a cloud-deck: gentle rescue back to the landing pad.
    if (spec.mode === 'clouddeck' && this.pos.y < -9) {
      this.pos.set(0, 0, 13); this.vel.set(0, 0, 0); this.velY = 0; this.grounded = true;
      this.fellT = 3.5;
      callbacks.onFell?.();
    }
    if (this.fellT > 0) this.fellT -= dt;

    // 3. Footsteps & dust
    if (this.grounded && planar > 2.2 && !deckless) {
      this.stepT -= dt * (planar / 11.2);
      if (this.stepT <= 0) {
        this.stepT = 0.3;
        audio.footstep(spec.mode === 'clouddeck' ? 0.9 : 0.4);
        if (spec.mode !== 'clouddeck') {
          this.fx.spawn(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.12, (Math.random() - 0.5) * 0.4)), {
            color: this._dustColor(), size: 0.42, life: 0.6, normal: true, opacity: 0.55,
            vel: new THREE.Vector3(-this.vel.x * 0.08, 0.9, -this.vel.z * 0.08), drag: 2.4
          });
        }
      }
    }

    // 4. Astronaut mesh, squash & animation
    this.squash = damp(this.squash, 0, 9, dt);
    this.astronaut.root.position.copy(this.pos);
    this.astronaut.root.rotation.set(0, this.yaw, 0);
    this.astronaut.root.scale.set(1 + this.squash * 0.25, 1 - this.squash * 0.35, 1 + this.squash * 0.25);
    const animMode = input.jetpack || !this.grounded ? 'jet' : planar > 1.2 ? 'walk' : 'idle';
    this.astronaut.update(t * (animMode === 'walk' ? clamp(planar / 11.2, 0.55, 1.25) : 1), animMode);

    // Contact shadow: shrinks & fades with height
    if (this.shadow) {
      const h = Math.max(0, this.pos.y - groundY);
      this.shadow.visible = !deckless;
      this.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
      this.shadow.scale.setScalar(clamp(0.95 - h * 0.025, 0.35, 0.95));
      this.shadow.material.opacity = clamp(1 - h * 0.05, 0.15, 1);
    }

    if (this.companion) this.companion.userData.update(t, this.scan ? 'happy' : 'idle');
    if (this.scan) this._updateScan(dt, t);
    else if (this.scanBeamT > 0) {
      this.scanBeamT -= dt;
      this.scanBeam.material.opacity = clamp(this.scanBeamT / 0.6, 0, 1) * 0.8;
      if (this.scanBeamT <= 0) this.scanBeam.visible = false;
    }

    // 5. Sky props & weather
    for (const sa of this.skyAnims) {
      if (sa.spinY) sa.obj.rotation.y += sa.spinY * dt;
      if (sa.spinZ) sa.obj.rotation.z += sa.spinZ * dt;
      if (sa.wave) sa.obj.position.y += Math.sin(t * 1.4 + sa.wave) * 0.04;
    }
    if (this.weatherPts) {
      const a = this.weatherPts.geometry.attributes.position;
      const fall = spec.weather === 'embers' ? -2.4 : spec.weather === 'diamonds' ? 7.5 : spec.weather === 'rain' ? 9 : 3.2;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - fall * dt;
        if (y < 0) y = 34;
        if (y > 34) y = 0;
        a.setY(i, y);
      }
      a.needsUpdate = true;
      this.weatherPts.position.set(this.pos.x * 0.6, 0, this.pos.z * 0.6); // keep weather around the player
    }

    // 6. Samples (gentle magnet when close)
    for (const s of this.samples) {
      if (s.taken) continue;
      s.mesh.rotation.y = t * 2 + s.k;
      s.mesh.position.y = s.baseY + Math.sin(t * 3 + s.k) * 0.2;
      const d = s.mesh.position.distanceTo(this.pos);
      if (d < 4.2) s.mesh.position.lerp(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), clamp(dt * 6, 0, 1));
      if (d < 2.2) {
        s.taken = true;
        s.mesh.visible = false;
        this.samplesTaken++;
        this.fx.burst(s.mesh.position, { count: 14, speed: 4, size: 0.35 });
        callbacks.onSample(this.samplesTaken, this.samples.length);
      }
    }

    // 7. Proximity
    let bestF = null, bestFD = SCAN_RANGE;
    for (const f of this.features) {
      if (!this.scan || this.scan.f !== f) f.ring.scale.setScalar(5.0 + Math.sin(t * 3) * 0.25);
      const d = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
      if (d < bestFD) { bestFD = d; bestF = f; }
    }
    this.nearFeature = bestF;
    this.nearBase = Math.hypot(this.pos.x - this.basePos.x, this.pos.z - this.basePos.z) < 7.0;
    this.nearShip = Math.hypot(this.pos.x - this.shipPos.x, this.pos.z - this.shipPos.z) < 6.5;

    this.fx.update(dt);
  }

  _dustColor() {
    return this.spec.groundA ?? this.spec.deckB ?? 0xb0b5bf;
  }

  _land(speed) {
    const s = clamp((speed - 5) / 10, 0, 1);
    this.squash = 0.35 + s * 0.65;
    if (!PLATFORM.reducedMotion) this.camShakeY = -0.35 - s * 0.5;
    audio.landThud(s);
    const n = Math.round(10 + s * 18);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.fx.spawn(this.pos.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, 0.15, Math.sin(a) * 0.5)), {
        color: this._dustColor(), size: 0.5, life: 0.7, normal: true, opacity: 0.6, drag: 3,
        vel: new THREE.Vector3(Math.cos(a) * (3 + s * 4), 0.6 + Math.random(), Math.sin(a) * (3 + s * 4))
      });
    }
  }

  // Orbit camera: pinch / wheel zoom, look offsets, terrain collision.
  updateCamera(camera, dt) {
    const dist = this.camDist;
    const lookY = this.pos.y + 1.8;
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      lookY + 0.6 + Math.sin(this.camPitch) * dist,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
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

    this.camPos.x = damp(this.camPos.x, goalPos.x, 8, dt);
    this.camPos.y = damp(this.camPos.y, goalPos.y + this.camShakeY, 8, dt);
    this.camPos.z = damp(this.camPos.z, goalPos.z, 8, dt);
    this.camLook.x = damp(this.camLook.x, goalLook.x, 10, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, 10, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, 10, dt);

    const fovGoal = 54 + clamp(Math.hypot(this.vel.x, this.vel.z) - 11, 0, 6) * 0.8;
    if (Math.abs(camera.fov - fovGoal) > 0.05) {
      camera.fov = damp(camera.fov, fovGoal, 5, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
}
