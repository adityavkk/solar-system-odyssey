// ============================================================================
// 06b-surface-world.js — v3 3D Open-World Planetary Surface Scene & Controller
//   - FIXES v2 spawn camYaw = Math.PI bug (which spun the camera backwards
//     away from Olympus Mons and EVERY planet's hero sky spectacle!).
//   - Integrates deployable Hover-Rover drift & low-G jump physics (V / ROVER).
//   - Integrates Cryovolcano Geyser updrafts, Martian Dust Devils, Venus
//     Thermal Vents, and Cloud-Deck Atmospheric Drop-Probe launcher (P / PROBE).
//   - Full GPU disposal between worlds (zero leaks).
// ============================================================================
const SCAN_RANGE = 10.2;
const SCAN_TIME = 1.05;

class PlanetSurfaceWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.active = false;
    this.bodyId = null;
    this.spec = null;
    this.mission = null;

    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x2b2440, 1.2);
    this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight(0xfff4d6, 2.35);
    this.sunL.position.set(40, 65, 35);
    this.scene.add(this.sunL);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.astronaut = null;
    this.ship = null;
    this.rover = null;
    this.companion = null;
    this.fx = new ParticleSystem(this.scene, 420);

    // Exploration & vehicle state
    this.pos = new THREE.Vector3(0, 0, 14);
    this.vel = new THREE.Vector3();
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;
    this.jumpBuf = 0;
    this.squash = 0;
    this.stepT = 0;
    this.camShakeY = 0;
    this.yaw = Math.PI;     // astronaut faces -Z (away from camera, toward hero landmark!)
    this.camYaw = 0;        // camera sits at +Z looking along -Z toward hero vista!
    this.camPitch = 0.14;
    this.camDist = 11.5;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.walkTarget = null;
    this.inRover = false;
    this.roverSteer = 0;
    this.highCeilT = 0;
    this.features = [];
    this.samples = [];
    this.samplesTaken = 0;
    this.weatherPts = null;
    this.skyAnims = [];
    this.geysers = [];
    this.dustDevils = [];
    this.activeProbe = null;
    this.toyLiftCD = 0;
    this.basePos = new THREE.Vector3(-12.5, 0, 12.5);
    this.shipPos = new THREE.Vector3(12, 0, 14);
    this.nearFeature = null;
    this.nearBase = false;
    this.nearShip = false;
    this.scanBeam = null;
    this.scanBeamT = 0;
    this.scan = null;
    this.shadow = null;
    this.fellT = 0;
  }

  _onDeck(x, z) {
    if (Math.hypot(x, z - 14) < 17) return true;
    for (const f of this.spec.features) {
      if (Math.hypot(x - f.x, z - f.z) < 12) return true;
      const ax = 0, az = 14, bx = f.x - ax, bz = f.z - az;
      const L2 = bx * bx + bz * bz;
      const u = clamp(((x - ax) * bx + (z - az) * bz) / L2, 0, 1);
      if (Math.hypot(x - (ax + bx * u), z - (az + bz * u)) < 2.55) return true;
    }
    return false;
  }

  getHeight(x, z) {
    if (!this.spec) return 0;
    if (this.spec.mode === 'clouddeck') return 0;
    const dLanding = Math.hypot(x, z - 14);
    const flatMask = clamp((dLanding - 11) / 15, 0, 1);

    let h = (fbm2(x * 0.030, z * 0.030, 4) * 4.2 + fbm2(x * 0.088, z * 0.088, 2) * 0.8) * flatMask;

    for (const f of this.spec.features) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d > f.r * 1.65) continue;
      const u = clamp(d / f.r, 0, 1.65);
      if (f.kind === 'volcano') {
        const cone = Math.max(0, 1 - u * 0.76);
        const shield = Math.pow(cone, 1.32) * f.h;
        const caldera = u < 0.25 ? (1 - u / 0.25) * 3.8 : 0;
        h = lerp(h, shield - caldera, clamp(1.38 - u, 0, 1));
      } else if (f.kind === 'saltcrater' || f.kind === 'heartglacier' || f.kind === 'lake') {
        const rim = Math.exp(-Math.pow((u - 0.92) * 5.0, 2)) * 2.6;
        const bowl = u < 0.92 ? f.h * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        h += rim + bowl;
      } else if (f.kind === 'craterpeak') {
        const rim = Math.exp(-Math.pow((u - 0.92) * 4.4, 2)) * 3.4;
        const bowl = u < 0.92 ? -3.6 * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        const peak = u < 0.32 ? Math.pow(1 - u / 0.32, 1.35) * f.h : 0;
        h += rim + bowl + peak;
      } else if (f.kind === 'canyon') {
        const trench = Math.exp(-Math.pow((x - f.x) / 9.5, 2)) * Math.exp(-Math.pow((z - f.z) / 24, 2)) * f.h;
        h += trench;
      } else if (f.kind === 'spire' || f.kind === 'icedome') {
        const peak = Math.pow(Math.max(0, 1 - u), 1.52) * f.h;
        h += peak;
      }
    }
    return h;
  }

  enter(bodyId, mission, look) {
    this.exit();
    this.features = [];
    this.samples = [];
    this.samplesTaken = 0;
    this.skyAnims = [];
    this.geysers = [];
    this.dustDevils = [];
    this.activeProbe = null;
    this.inRover = false;
    this.roverSteer = 0;
    this.highCeilT = 0;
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
    // Dramatic 3/4 cross-lighting on surface terrain & landmarks (+Z front-side key
    // so hero mountains, craters & sky moons show rich sunlit vs shadow relief!)
    const sd = this.spec.sunDir || [0.68, 0.48, 0.45];
    const keyZ = Math.abs(sd[2]) * 0.58;
    GLOBAL_LIGHT_DIR.value.set(sd[0], Math.max(0.44, sd[1] * 1.25), keyZ).normalize();
    this.sunL.position.copy(GLOBAL_LIGHT_DIR.value).multiplyScalar(100);
    this.sunL.color.setHex(this.spec.sunCol || 0xfff4d6);

    this._buildSkyDome();
    this._buildSkyProps();
    if (this.spec.mode === 'clouddeck') this._buildCloudDeckWorld();
    else this._buildSolidTerrainWorld();

    this._buildLandmarks();
    this._buildLandingZone(look);
    this._buildCollectibleSamples();
    this._buildWeather();
    this._buildSurfaceToys?.();

    const sy = this.getHeight(0, 14);
    this.pos.set(0, sy, 14);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;
    this.jumpBuf = 0;
    // Astronaut faces -Z (model +Z rotated by PI -> faces straight toward hero landmark!).
    this.yaw = Math.PI;
    // CRITICAL v3 FIX: camYaw = 0 places camera at +Z behind the astronaut looking straight
    // along -Z at the hero landmark silhouette AND signature sky spectacle!
    this.camYaw = this.spec.camYaw ?? 0;
    this.camPitch = this.spec.camPitch ?? 0.14;
    this.camDist = this.spec.camDist ?? 11.5;

    const lookY = sy + 2.5;
    this.camPos.set(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist,
      lookY + Math.sin(this.camPitch) * this.camDist,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    );
    this.camLook.set(this.pos.x - Math.sin(this.camYaw) * 14, lookY + 1.4, this.pos.z - Math.cos(this.camYaw) * 14);
  }

  exit() {
    if (this.scan) this.cancelScan();
    audio.jet(false);
    this.active = false;
    this.inRover = false;
    this.activeProbe = null;
    this.walkTarget = null;
    disposeChildren(this.worldGroup);
    this.astronaut = this.ship = this.rover = this.companion = this.scanBeam = this.shadow = this.weatherPts = null;
    this.features = [];
    this.samples = [];
    this.skyAnims = [];
    this.geysers = [];
    this.dustDevils = [];
    GLOBAL_SKY_COL.value.setHex(0x9ecbff);
    GLOBAL_GROUND_COL.value.setHex(0x1f2440);
    GLOBAL_LIGHT_DIR.value.set(0.55, 0.72, 0.42).normalize();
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

  scanActiveFeature(onScanned) {
    if (!this.beginScan(onScanned)) return;
    this.scan.t = SCAN_TIME;
    this._updateScan(0, 0);
  }

  get scanProgress() { return this.scan ? clamp(this.scan.t / SCAN_TIME, 0, 1) : 0; }

  _aimBeam(f, widen = 1) {
    const from = this.pos.clone().add(new THREE.Vector3(0, this.inRover ? 1.85 : 1.3, 0));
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
    if (d > SCAN_RANGE + 3.5) { this.cancelScan(); return; }
    s.t += dt;
    const p = clamp(s.t / SCAN_TIME, 0, 1);
    audio.scanSweep(p);
    const to = this._aimBeam(s.f, 0.4 + p * 0.9);
    this.scanBeam.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(t * 22));
    s.f.ring.scale.setScalar(5.2 - p * 1.6);
    if (Math.random() < 0.6) {
      const a = t * 9 + Math.random();
      this.fx.spawn(to.clone().add(new THREE.Vector3(Math.cos(a) * 2.4 * (1 - p), Math.random() * 2, Math.sin(a) * 2.4 * (1 - p))), {
        color: s.f.def.glow, size: 0.32, life: 0.42, vel: new THREE.Vector3(0, 2.6, 0)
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

  // input: { mx, my (camera-relative analog -1..1), jump (edge), jetpack (held: jetpack or rover turbo!) }
  update(dt, t, input, callbacks) {
    if (!this.active) return;
    const spec = this.spec;
    if (this.highCeilT > 0) this.highCeilT = Math.max(0, this.highCeilT - dt);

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
      if (dist < (this.inRover ? 6.0 : 4.5)) this.walkTarget = null;
      else { const k = clamp(dist / 7, 0.4, 1); wantX = (dx / dist) * k; wantZ = (dz / dist) * k; }
    }

    const roverMult = typeof getGearBonus === 'function' ? getGearBonus('roverSpeed') : 1;
    const jetClimb = typeof getGearBonus === 'function' ? getGearBonus('jetClimb') : 6.6;
    const magMult = typeof getGearBonus === 'function' ? getGearBonus('magnetMult') : 1;
    let planar = 0;

    if (this.inRover && this.rover) {
      // Thrilling responsive Hover-Rover drift physics!
      const boost = !!input.jetpack;
      const topSpd = (boost ? 34 : 23.5) * roverMult;
      const accel = this.grounded ? (boost ? 6.2 : 4.6) : 1.8;
      // Blend camera-relative desire with forward drift momentum so hard turns kick out smoothly!
      if (Math.hypot(wantX, wantZ) > 0.05) {
        const wantYaw = Math.atan2(wantX, wantZ);
        let dYaw = wantYaw - this.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.roverSteer = damp(this.roverSteer, clamp(dYaw * 1.4, -1, 1), 10, dt);
        this.yaw += clamp(dYaw, -4.8 * dt, 4.8 * dt);
        const dirMag = Math.min(1, Math.hypot(wantX, wantZ));
        const driveX = lerp(Math.sin(this.yaw), wantX / dirMag, 0.35);
        const driveZ = lerp(Math.cos(this.yaw), wantZ / dirMag, 0.35);
        this.vel.x = damp(this.vel.x, driveX * topSpd * dirMag, accel, dt);
        this.vel.z = damp(this.vel.z, driveZ * topSpd * dirMag, accel, dt);
      } else {
        this.roverSteer = damp(this.roverSteer, 0, 8, dt);
        if (boost) {
          this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * topSpd, accel, dt);
          this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * topSpd, accel, dt);
        } else {
          this.vel.x = damp(this.vel.x, 0, this.grounded ? 3.2 : 0.6, dt);
          this.vel.z = damp(this.vel.z, 0, this.grounded ? 3.2 : 0.6, dt);
        }
      }
      planar = Math.hypot(this.vel.x, this.vel.z);
      // Gentle auto-follow camera behind driving direction when player isn't actively dragging
      if (planar > 4.5 && !pointer?.dragging && performance.now() - (pointer?.lastLookAt || 0) > 1400) {
        const behindYaw = this.yaw - Math.PI;
        let cd = behindYaw - this.camYaw;
        while (cd > Math.PI) cd -= Math.PI * 2;
        while (cd < -Math.PI) cd += Math.PI * 2;
        this.camYaw += cd * clamp(dt * 1.35, 0, 1);
      }
    } else {
      const topSpeed = input.jetpack ? 17.5 : 11.6;
      const accel = this.grounded ? 11.5 : 3.4;
      this.vel.x = damp(this.vel.x, wantX * topSpeed, accel, dt);
      this.vel.z = damp(this.vel.z, wantZ * topSpeed, accel, dt);
      planar = Math.hypot(this.vel.x, this.vel.z);
      if (planar > 0.6) {
        const wantYaw = Math.atan2(this.vel.x, this.vel.z);
        let d = wantYaw - this.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.yaw += d * clamp(dt * 12, 0, 1);
      }
    }

    this.pos.x = clamp(this.pos.x + this.vel.x * dt, -78, 78);
    this.pos.z = clamp(this.pos.z + this.vel.z * dt, -78, 78);

    // 2. Gravity, coyote time, jump buffer, jetpack / rover jump
    let groundY = this.getHeight(this.pos.x, this.pos.z);
    const deckless = spec.mode === 'clouddeck' && !this._onDeck(this.pos.x, this.pos.z);
    if (deckless) groundY = -60;
    if (input.jump) this.jumpBuf = 0.16;
    else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.airT = this.grounded ? 0 : this.airT + dt;
    if (this.jumpBuf > 0 && (this.grounded || this.airT < 0.14) && this.velY <= 0.5) {
      this.velY = spec.jumpVel * (this.inRover ? 1.18 : 1.0);
      this.grounded = false;
      this.airT = 1;
      this.jumpBuf = 0;
      audio.jump();
      this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.25, 0)), {
        count: this.inRover ? 16 : 8, speed: this.inRover ? 4.8 : 2.5, size: this.inRover ? 0.45 : 0.3,
        life: 0.48, colors: [this._dustColor(), 0x8ae8ff], normal: !this.inRover
      });
    }
    const wasGrounded = this.grounded;
    if (input.jetpack && !this.inRover) {
      this.velY = lerp(this.velY, jetClimb, clamp(dt * 6.2, 0, 1));
      this.grounded = false;
      if (Math.random() < 0.55) {
        const back = new THREE.Vector3(-Math.sin(this.yaw) * 0.3, 0.55, -Math.cos(this.yaw) * 0.3);
        this.fx.spawn(this.pos.clone().add(back), {
          color: pickOne(resolveLook(SAVE.look).thruster.colors), size: 0.38, life: 0.38, vel: new THREE.Vector3(0, -4, 0)
        });
      }
    } else if (input.jetpack && this.inRover && !this.grounded && this.velY < 1.5) {
      // Hover-Rover gentle low-G glide control during big geyser/jump arcs!
      this.velY -= spec.gravity * 0.45 * dt;
    } else {
      this.velY -= spec.gravity * (this.velY < 0 ? 1.16 : 1) * dt;
    }
    audio.jet(!!input.jetpack);

    // Interactive toys run right before position integration so updrafts apply immediately!
    this._updateSurfaceToys?.(dt, t, callbacks);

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
    const maxCeil = this.highCeilT > 0 ? 58 : (28 * (jetClimb / 6.6));
    if (this.pos.y > groundY + maxCeil && !deckless) {
      this.pos.y = groundY + maxCeil;
      this.velY = Math.min(0, this.velY);
    }

    // Gentle rescue off cloud-decks
    if (spec.mode === 'clouddeck' && this.pos.y < -11) {
      this.pos.set(0, 0, 14); this.vel.set(0, 0, 0); this.velY = 0; this.grounded = true;
      this.fellT = 3.5;
      callbacks?.onFell?.();
    }
    if (this.fellT > 0) this.fellT -= dt;

    // 3. Footsteps or Hover-Rover twin rooster-tail dust plumes!
    if (this.inRover && this.grounded && planar > 2.5) {
      const boost = !!input.jetpack;
      const drift = Math.abs(this.roverSteer);
      if (Math.random() < clamp((planar / 22) * (0.55 + drift * 0.45) * quality.tier.particles, 0, 0.95)) {
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        const bx = -Math.sin(this.yaw) * 1.15, bz = -Math.cos(this.yaw) * 1.15;
        const side = Math.random() < 0.5 ? -1.1 : 1.1;
        this.fx.spawn(new THREE.Vector3(this.pos.x + bx + rx * side, groundY + 0.22, this.pos.z + bz + rz * side), {
          color: this._dustColor(), size: 0.58 + drift * 0.38, life: 0.65, normal: true, opacity: 0.52,
          vel: new THREE.Vector3(-this.vel.x * 0.16 + rx * side * drift * 2.2, 1.5 + Math.random() * 1.5, -this.vel.z * 0.16 + rz * side * drift * 2.2),
          drag: 2.0
        });
        if (boost) {
          this.fx.spawn(new THREE.Vector3(this.pos.x + bx * 1.4, this.pos.y + 0.82, this.pos.z + bz * 1.4), {
            color: roverMult > 1 ? 0xffd24a : 0x58e8ff, size: 0.48, life: 0.35,
            vel: new THREE.Vector3(-this.vel.x * 0.25, 0.3, -this.vel.z * 0.25), drag: 2.8
          });
        }
      }
      if (planar > 5) callbacks?.onRoverDrive?.(planar * dt);
    } else if (!this.inRover && this.grounded && planar > 2.2 && !deckless) {
      this.stepT -= dt * (planar / 11.6);
      if (this.stepT <= 0) {
        this.stepT = 0.29;
        audio.footstep(spec.mode === 'clouddeck' ? 0.9 : 0.4);
        if (spec.mode !== 'clouddeck') {
          this.fx.spawn(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.12, (Math.random() - 0.5) * 0.4)), {
            color: this._dustColor(), size: 0.42, life: 0.58, normal: true, opacity: 0.52,
            vel: new THREE.Vector3(-this.vel.x * 0.08, 0.9, -this.vel.z * 0.08), drag: 2.4
          });
        }
      }
    }

    // 4. Astronaut & Hover-Rover mesh updates
    this.squash = damp(this.squash, 0, 9, dt);
    if (this.inRover && this.rover) {
      const tilt = this.grounded ? this._sampleTerrainTilt(this.pos.x, this.pos.z, this.yaw) : { pitch: clamp(-this.velY * 0.025, -0.35, 0.35), roll: 0 };
      this.rover.root.position.copy(this.pos);
      this.rover.root.rotation.set(0, this.yaw, 0);
      this.rover.root.scale.set(1 + this.squash * 0.14, 1 - this.squash * 0.22, 1 + this.squash * 0.14);
      this.rover.update(t, { speed: planar, steer: this.roverSteer, boost: !!input.jetpack, airborne: !this.grounded, pitch: tilt.pitch, roll: tilt.roll });
      // Seat astronaut right inside the Hover-Rover cockpit!
      this.astronaut.root.position.set(this.pos.x, this.pos.y + 0.42 + this.rover.chassis.position.y, this.pos.z);
      this.astronaut.root.rotation.set(tilt.pitch * 0.5, this.yaw, tilt.roll * 0.5 + this.roverSteer * 0.1);
      this.astronaut.root.scale.setScalar(0.86);
      this.astronaut.update(t, 'sit');
    } else {
      this.astronaut.root.position.copy(this.pos);
      this.astronaut.root.rotation.set(0, this.yaw, 0);
      this.astronaut.root.scale.set(1 + this.squash * 0.24, 1 - this.squash * 0.32, 1 + this.squash * 0.24);
      const animMode = input.jetpack || !this.grounded ? 'jet' : planar > 1.2 ? 'walk' : 'idle';
      this.astronaut.update(t * (animMode === 'walk' ? clamp(planar / 11.6, 0.55, 1.25) : 1), animMode);
    }

    // Ground contact shadow
    if (this.shadow) {
      const h = Math.max(0, this.pos.y - groundY);
      this.shadow.visible = !deckless;
      this.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
      const baseS = this.inRover ? 2.15 : 0.98;
      const fade = clamp(1 - h * 0.025, 0.35, 1.0);
      this.shadow.scale.set(baseS * fade, (this.inRover ? 2.65 : 0.98) * fade, 1);
      this.shadow.rotation.z = this.inRover ? -this.yaw : 0;
      this.shadow.material.opacity = clamp(1 - h * 0.045, 0.14, 0.95);
    }

    if (this.companion) this.companion.userData.update(t, this.scan ? 'happy' : 'idle');
    if (this.scan) this._updateScan(dt, t);
    else if (this.scanBeamT > 0) {
      this.scanBeamT -= dt;
      this.scanBeam.material.opacity = clamp(this.scanBeamT / 0.6, 0, 1) * 0.8;
      if (this.scanBeamT <= 0) this.scanBeam.visible = false;
    }

    // 5. Sky props & weather animation
    for (const sa of this.skyAnims) {
      if (sa.spinY) sa.obj.rotation.y += sa.spinY * dt;
      if (sa.spinZ) sa.obj.rotation.z += sa.spinZ * dt;
      if (sa.wave) sa.obj.position.y += Math.sin(t * 2.2 + sa.wave) * 0.012;
      if (sa.pulse) {
        const s = 1 + Math.sin(t * 1.4 + sa.phase) * sa.pulse;
        sa.obj.scale.set(s, s, 1);
      }
      if (sa.transitX) {
        const u = Math.sin(t * sa.speed + sa.phase);
        sa.obj.position.x = u * sa.span;
        sa.obj.position.y = sa.baseY - u * u * 18;
      }
    }
    if (this.weatherPts) {
      const a = this.weatherPts.geometry.attributes.position;
      const fall = spec.weather === 'embers' ? -2.4 : spec.weather === 'diamonds' ? 7.5 : spec.weather === 'rain' ? 9 : spec.weather === 'dust' ? 1.4 : 3.0;
      const windX = spec.weather === 'dust' ? 4.2 : 0;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - fall * dt;
        if (y < 0) y = 36;
        if (y > 36) y = 0;
        a.setY(i, y);
        if (windX) {
          let x = a.getX(i) + windX * dt;
          if (x > 60) x -= 120;
          a.setX(i, x);
        }
      }
      a.needsUpdate = true;
      this.weatherPts.position.set(this.pos.x * 0.6, 0, this.pos.z * 0.6);
    }

    // 6. Mineral/Ice Core Samples (scales with Magnetic Sample Sweeper upgrade!)
    const pullR = (this.inRover ? 6.2 : 4.5) * magMult;
    const grabR = this.inRover ? 3.2 : 2.3;
    for (const s of this.samples) {
      if (s.taken) continue;
      s.mesh.rotation.y = t * 1.8 + s.k;
      s.mesh.position.y = s.baseY + Math.sin(t * 2.8 + s.k) * 0.18;
      const d = s.mesh.position.distanceTo(this.pos);
      if (d < pullR) s.mesh.position.lerp(this.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), clamp(dt * (6.5 + 2.5 * magMult), 0, 1));
      if (d < grabR) {
        s.taken = true;
        s.mesh.visible = false;
        this.samplesTaken++;
        this.fx.burst(s.mesh.position, { count: 14, speed: 4.5, size: 0.35 });
        callbacks?.onSample?.(this.samplesTaken, this.samples.length);
      }
    }

    // 7. Landmark / Base / Ship Proximity
    let bestF = null, bestFD = SCAN_RANGE + (this.inRover ? 2.2 : 0);
    for (const f of this.features) {
      if (!this.scan || this.scan.f !== f) f.ring.scale.setScalar(5.0 + Math.sin(t * 2.8) * 0.25);
      const d = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
      if (d < bestFD) { bestFD = d; bestF = f; }
    }
    this.nearFeature = bestF;
    this.nearBase = Math.hypot(this.pos.x - this.basePos.x, this.pos.z - this.basePos.z) < 7.5;
    this.nearShip = Math.hypot(this.pos.x - this.shipPos.x, this.pos.z - this.shipPos.z) < 7.0;

    this.fx.update(dt);
  }

  _dustColor() {
    return this.spec.groundA ?? this.spec.deckB ?? 0xb0b5bf;
  }

  _land(speed) {
    const s = clamp((speed - 5) / 12, 0, 1);
    this.squash = 0.32 + s * 0.62;
    if (!PLATFORM.reducedMotion) this.camShakeY = -0.32 - s * 0.48;
    audio.landThud(s);
    const n = Math.round((this.inRover ? 16 : 10) + s * 18);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = this.inRover ? 1.2 : 0.5;
      this.fx.spawn(this.pos.clone().add(new THREE.Vector3(Math.cos(a) * rad, 0.15, Math.sin(a) * rad)), {
        color: this._dustColor(), size: this.inRover ? 0.68 : 0.48, life: 0.72, normal: true, opacity: 0.58, drag: 2.8,
        vel: new THREE.Vector3(Math.cos(a) * (3.5 + s * 5), 0.7 + Math.random() * 1.2, Math.sin(a) * (3.5 + s * 5))
      });
    }
  }

  // Hero vista third-person orbit camera (dynamic rover pullback, terrain collision, sky-friendly look offset!)
  updateCamera(camera, dt) {
    const planar = Math.hypot(this.vel.x, this.vel.z);
    const dist = this.camDist * (this.inRover ? 1.28 + clamp(planar / 90, 0, 0.25) : 1.0);
    const lookY = this.pos.y + (this.inRover ? 2.4 : 2.35);
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      lookY + 0.35 + Math.sin(this.camPitch) * dist,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
    );
    for (let i = 1; i <= 5; i++) {
      const u = i / 5;
      const x = lerp(this.pos.x, goalPos.x, u), z = lerp(this.pos.z, goalPos.z, u);
      const minY = this.getHeight(x, z) + 1.4 + u * 0.6;
      const lineY = lerp(lookY, goalPos.y, u);
      if (lineY < minY) goalPos.y += (minY - lineY) / u;
    }
    this.camShakeY = damp(this.camShakeY, 0, 10, dt);
    // Aim slightly ahead & slightly up along camera forward so hero landmarks + sky wonders frame cinematically!
    const ahead = 8.0 * (1 - clamp((this.camPitch - 0.15) / 0.6, 0, 0.85));
    const goalLook = new THREE.Vector3(
      this.pos.x - Math.sin(this.camYaw) * ahead,
      lookY + (this.inRover ? 0.9 : 1.15) * (1 - clamp(this.camPitch, 0, 0.7)) + this.camShakeY * 0.4,
      this.pos.z - Math.cos(this.camYaw) * ahead
    );

    this.camPos.x = damp(this.camPos.x, goalPos.x, 8, dt);
    this.camPos.y = damp(this.camPos.y, goalPos.y + this.camShakeY, 8, dt);
    this.camPos.z = damp(this.camPos.z, goalPos.z, 8, dt);
    this.camLook.x = damp(this.camLook.x, goalLook.x, 10, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, 10, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, 10, dt);

    const airBoostFov = clamp(this.velY * 0.32, 0, 9);
    const fovGoal = 55 + clamp((planar - 12) * 0.45, 0, 12) + airBoostFov;
    if (Math.abs(camera.fov - fovGoal) > 0.05) {
      camera.fov = damp(camera.fov, fovGoal, 5, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
}
