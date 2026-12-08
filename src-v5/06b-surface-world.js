// ============================================================================
// 06b-surface-world.js — 3D Open-World Planetary Surface Scene & Controller
// v2: velocity-based analog movement, coyote time + jump buffer, landing
// impacts, contact shadows, footstep dust, charged landmark scans, compass
// data, pinch-zoom camera with terrain collision, real gas-giant decks you can
// fall off, and full GPU disposal between worlds.
// ============================================================================
const SCAN_RANGE = 9.5;
const SCAN_TIME = 1.15; // legacy constant (scan is now the Resonance Lock below)
// Ring scales (feature ring radius units): contracts outer -> inner each cycle.
const SCAN_LOCK = { outer: 7.8, inner: 1.15, target: 2.9, good: 0.75, perfect: 0.3, cycle: 1.55, need: 3 };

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
        // Rounded summit (v2's cusp read as a pyramid from the landing zone).
        const peak = Math.pow(Math.cos(Math.min(u, 1) * Math.PI * 0.5), f.kind === 'icedome' ? 1.2 : 1.7) * f.h;
        h += peak * (0.85 + 0.15 * fbm2(x * 0.15, z * 0.15, 2));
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

    this._applyVista(); // per-world sun placement + sky palette (06f)
    this.scene.background = new THREE.Color(this.spec.skyTop);
    this.scene.fog = new THREE.Fog(this.spec.fogColor, this.spec.fogNear, this.spec.fogFar);
    GLOBAL_SKY_COL.value.setHex(this.spec.skyHoriz);
    GLOBAL_GROUND_COL.value.setHex(bodyId === 'mars' ? 0x8c3f28 : (this.spec.groundB || this.spec.deckB || 0x22263d));
    this.sunL.position.copy(this.sunDir).multiplyScalar(100);
    this.sunL.color.setHex(this.vista.sunCol);
    this.hemi.color.setHex(this.spec.skyHoriz);
    this.hemi.groundColor.setHex(bodyId === 'mars' ? 0x5c2b1e : (this.spec.groundB || this.spec.deckB || 0x22263d));
    this.hemi.intensity = bodyId === 'mars' ? 1.62 : 1.3;

    this._buildSkyDome();
    this._buildHorizon();
    this._buildSkyProps();
    if (this.spec.mode === 'clouddeck') this._buildCloudDeckWorld();
    else this._buildSolidTerrainWorld();

    this._buildLandmarks();
    this._buildLandingZone(look);
    this._buildCollectibleSamples();
    this._buildWeather();
    this._buildToys();

    // v5: Planet-matched regolith dust on astronaut boots, volumetric headlamps on dim/dark worlds,
    // hovering companion AI shoulder drone, and fading boot footprint trail.
    const deepDimWorlds = ['pluto', 'haumea', 'makemake', 'eris', 'comet'];
    const dimWorlds = ['neptune', 'uranus', 'moon', 'europa'];
    const airlessInner = ['ceres', 'mercury'];
    const lampLvl = deepDimWorlds.includes(bodyId) ? 1.32
      : dimWorlds.includes(bodyId) ? 1.20
      : airlessInner.includes(bodyId) ? 1.05
      : (bodyId === 'mars' || bodyId === 'titan') ? 0.52 : 0.16;
    if (this.astronaut) {
      this.astronaut.setDust?.(this._dustColor(), this.spec.mode === 'clouddeck' ? 0.05 : 0.72);
      this.astronaut.setHeadlamp?.(lampLvl);
      this.astronaut.setTool?.(this.activeTool || 'scan');
    }
    this.shoulderDrone = typeof CompanionDrone !== 'undefined' ? new CompanionDrone(this.mission?.color || 0x6ee7ff) : null;
    if (this.shoulderDrone) this.worldGroup.add(this.shoulderDrone.root);
    this.footprints = (this.spec.mode !== 'clouddeck' && typeof FootprintTrail !== 'undefined')
      ? new FootprintTrail({ max: 64, lifetime: 34, color: this._footprintColor(), opacity: 0.76 })
      : null;
    if (this.footprints) this.worldGroup.add(this.footprints.root);
    this._stepSide = 1;
    this._prevYaw = Math.PI;
    this._buildV5Tools?.();

    const sy = this.getHeight(0, 13);
    this.pos.set(0, sy, 13);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;
    this.jumpBuf = 0;
    // v2 spawned with camYaw = PI, i.e. looking away from every landmark.
    // Face the hero landmark (ahead, -z) and open on a short establishing shot.
    this.yaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.16;
    this.introT = SURFACE_INTRO_T;
    this.camPos.set(0, sy + 9, 34);
    this.camLook.set(0, sy + 6, -10);
  }

  exit() {
    if (this.scan) this.cancelScan();
    this.cancelRoute();
    this.scanTarget = null; // disposed with worldGroup below
    this._exitToys();
    this._exitV5Tools?.();
    this.shoulderDrone = null;
    this.footprints = null;
    audio.jet(false);
    this.active = false;
    this.walkTarget = null;
    disposeChildren(this.worldGroup); // v1 leaked every surface's GPU resources
    this.astronaut = this.ship = this.companion = this.scanBeam = this.shadow = this.weatherPts = null;
    this.features = [];
    this.samples = [];
    this.skyAnims = [];
    this.seaMat = this.skyMat = this.phobos = null;
    this.lightningT = undefined;
    GLOBAL_SKY_COL.value.setHex(0x9ecbff);
    GLOBAL_GROUND_COL.value.setHex(0x1f2440);
    GLOBAL_LIGHT_DIR.value.set(0.55, 0.72, 0.42).normalize();
  }

  // --- Landmark scanning: "Resonance Lock" timing mini-game ----------------
  // A pulse ring contracts around the landmark; fire SCAN (E / tap) as it
  // crosses the green target band. 3 locks complete the scan; perfect locks
  // pay bonus crystals; a miss only costs time. Cycle speeds up per lock.
  beginScan(onScanned) {
    if (this.drone?.active) return false;
    const f = this.nearFeature;
    if (!f || this.scan) return false;
    if (this.toolMode && this.toolMode !== 1) this.setEvaTool?.(1);
    this.scan = { f, t: 0, u: 0, locks: 0, perfects: 0, misses: 0, flash: 0, flashCol: 0x4ce3a0, onDone: onScanned };
    this.scanBeam.visible = true;
    if (!this.scanTarget) {
      this.scanTarget = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.07, 72), new THREE.MeshBasicMaterial({
        color: 0x4ce3a0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      }));
      this.scanTarget.rotation.x = -Math.PI / 2;
      this.worldGroup.add(this.scanTarget);
    }
    this.scanTarget.visible = true;
    this.scanTarget.position.set(f.pos.x, f.pos.y + f.ring.position.y + 0.06, f.pos.z);
    this.scanTarget.scale.setScalar(SCAN_LOCK.target);
    return true;
  }

  cancelScan() {
    if (this.scan?.f?.ring?.material) {
      this.scan.f.ring.material.color.setHex(this.scan.f.scanned ? 0x4ce3a0 : this.scan.f.def.glow);
    }
    this.scan = null;
    if (this.scanBeam) this.scanBeam.visible = false;
    if (this.scanTarget) this.scanTarget.visible = false;
    audio.scanSweep(null);
  }

  // Player fires a resonance pulse. Returns 'perfect' | 'good' | 'miss' | null.
  scanPulse() {
    const s = this.scan;
    if (!s || s.cool > 0) return null;
    const r = this._scanRingScale();
    const err = Math.abs(r - SCAN_LOCK.target);
    const grade = err <= SCAN_LOCK.perfect ? 'perfect' : err <= SCAN_LOCK.good ? 'good' : 'miss';
    const at = s.f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    if (grade === 'miss') {
      s.misses++;
      s.flash = 1; s.flashCol = 0xff5b6e;
      s.cool = 0.25;
      audio.boop();
    } else {
      s.locks++;
      if (grade === 'perfect') s.perfects++;
      s.flash = 1; s.flashCol = grade === 'perfect' ? 0xffd24a : 0x4ce3a0;
      s.u = 0; // restart the contraction from the outside
      audio.tone(grade === 'perfect' ? 1046.5 : 784, { type: 'triangle', dur: 0.2, vol: 0.12, slide: grade === 'perfect' ? 1568 : 988, echo: true });
      this.fx.burst(at, { count: grade === 'perfect' ? 30 : 16, speed: 6, size: 0.4, life: 0.7, colors: [s.flashCol, 0xffffff] });
      if (s.locks >= SCAN_LOCK.need) this._finishScan();
    }
    return grade;
  }

  _scanRingScale() {
    return lerp(SCAN_LOCK.outer, SCAN_LOCK.inner, this.scan.u);
  }

  _finishScan() {
    const s = this.scan;
    const f = s.f, done = s.onDone;
    const to = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const result = { perfects: s.perfects, misses: s.misses };
    this.scan = null;
    if (this.scanTarget) this.scanTarget.visible = false;
    audio.scanSweep(null);
    this.scanBeamT = 0.6;
    this.fx.burst(to, { count: 44, speed: 7.5, size: 0.5, life: 1.0, colors: [f.def.glow, 0xffffff, 0x55e2ff] });
    this.fx.burst(f.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 26, speed: 9, size: 0.35, life: 0.7, colors: [0x4ce3a0, 0xffffff] });
    audio.fanfare();
    f.scanned = true;
    f.ring.material.color.setHex(0x4ce3a0);
    f.ring.scale.setScalar(3.1);
    done?.(f.def, result);
  }

  // Instant scan kept for tooling / tests (v1 API).
  scanActiveFeature(onScanned) {
    if (!this.beginScan(onScanned)) return;
    this.scan.locks = SCAN_LOCK.need;
    this._finishScan();
  }

  get scanProgress() { return this.scan ? clamp(this.scan.locks / SCAN_LOCK.need, 0, 1) : 0; }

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
    if (this.drone?.active || (this.toolMode && this.toolMode !== 1)) { this.cancelScan(); return; }
    const s = this.scan;
    const d = Math.hypot(this.pos.x - s.f.pos.x, this.pos.z - s.f.pos.z);
    if (d > SCAN_RANGE + 2) { this.cancelScan(); return; }
    s.t += dt;
    s.cool = Math.max(0, (s.cool || 0) - dt);
    const cycle = SCAN_LOCK.cycle * Math.pow(0.82, s.locks);
    s.u += dt / cycle;
    if (s.u > 1) s.u -= 1; // wrapped past the inner edge: comes round again
    const r = this._scanRingScale();
    s.f.ring.scale.setScalar(r);
    const near = 1 - clamp(Math.abs(r - SCAN_LOCK.target) / (SCAN_LOCK.good * 2.2), 0, 1);
    s.flash = Math.max(0, s.flash - dt * 3.5);
    const col = s.flash > 0 ? s.flashCol : near > 0.55 ? 0xb8ffd9 : 0x6ee7ff;
    s.f.ring.material.color.setHex(col);
    this.scanTarget.material.opacity = 0.45 + near * 0.5;
    this.scanTarget.scale.setScalar(SCAN_LOCK.target * (1 + s.flash * 0.12));
    audio.scanSweep(this.scanProgress);
    const to = this._aimBeam(s.f, 0.35 + this.scanProgress * 0.8);
    this.scanBeam.material.opacity = 0.25 + 0.35 * near + 0.2 * Math.abs(Math.sin(t * 22));
    if (Math.random() < 0.35) {
      const a = t * 9 + Math.random();
      this.fx.spawn(to.clone().add(new THREE.Vector3(Math.cos(a) * r * 0.5, Math.random() * 1.5, Math.sin(a) * r * 0.5)), {
        color: s.f.def.glow, size: 0.28, life: 0.4, vel: new THREE.Vector3(0, 2.2, 0)
      });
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
    if (this.introT > 0) this.introT = Math.max(0, this.introT - dt * (Math.hypot(input.mx, input.my) > 0.1 ? 4 : 1));
    if (this.rover?.active) { this._updateRover(dt, t, input, callbacks); this._updateWorldCommon(dt, t, callbacks); return; }
    if (this.drone?.active && this._updateScoutDrone) { this._updateScoutDrone(dt, t, input, callbacks); this._updateWorldCommon(dt, t, callbacks); return; }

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
    // v5: 3x larger explorable terrain (matches full 320x320 sculpted world!)
    this.pos.x = clamp(this.pos.x + this.vel.x * dt, -118, 118);
    this.pos.z = clamp(this.pos.z + this.vel.z * dt, -118, 118);
    const prevYaw = this.yaw;
    if (planar > 0.6) {
      const wantYaw = Math.atan2(this.vel.x, this.vel.z);
      let d = wantYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * clamp(dt * 12, 0, 1);
    }
    let yawRate = this.yaw - prevYaw;
    while (yawRate > Math.PI) yawRate -= Math.PI * 2;
    while (yawRate < -Math.PI) yawRate += Math.PI * 2;
    this._turnBank = damp(this._turnBank || 0, clamp(-yawRate / Math.max(dt, 0.016) * 0.075, -0.28, 0.28), 8, dt);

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
      this.velY = lerp(this.velY, gearTuning().jetLift, clamp(dt * 6, 0, 1));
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
    // Geyser / thermal-vent updraft (06e) lifts you like a trampoline of vapour.
    if (this.updraft > 0) { this.velY = Math.max(this.velY, this.updraft); this.grounded = false; }
    const impactV = this.velY;
    this.pos.y += this.velY * dt;
    // Stick to the ground when walking down slopes (no grounded/airborne flicker)
    if (wasGrounded && !deckless && !input.jetpack && !(this.updraft > 0) && this.velY <= 0.01 &&
        this.pos.y > groundY && this.pos.y - groundY < 0.35 + planar * dt * 1.6) {
      this.pos.y = groundY;
    }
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

    // 3. Footsteps, fading boot footprints & gravity-tuned dust arcs
    if (this.grounded && planar > 2.0 && !deckless) {
      this.stepT -= dt * (planar / 11.2);
      if (this.stepT <= 0) {
        this.stepT = spec.gravity < 10 ? 0.40 : 0.28;
        audio.footstep(spec.mode === 'clouddeck' ? 0.9 : 0.4);
        if (spec.mode !== 'clouddeck') {
          this._stepSide = -(this._stepSide || 1);
          const rx = Math.cos(this.yaw) * 0.16 * this._stepSide;
          const rz = -Math.sin(this.yaw) * 0.16 * this._stepSide;
          const fx_ = this.pos.x + rx, fz = this.pos.z + rz;
          const fy = this.getHeight(fx_, fz);
          this.footprints?.stamp(this.pos.x, this.pos.z, this.yaw, (x, z) => this.getHeight(x, z), t, this._stepSide);
          this.fx.spawn(new THREE.Vector3(fx_, fy + 0.10, fz), {
            color: this._dustColor(), size: 0.38, life: spec.gravity < 10 ? 0.85 : 0.55, normal: true, opacity: 0.52,
            vel: new THREE.Vector3(-this.vel.x * 0.10, spec.gravity < 10 ? 1.35 : 0.85, -this.vel.z * 0.10), drag: 2.2
          });
        }
      }
    }

    // 4. Auto-follow chase camera: promptly aligns behind travel without click-dragging
    //    (damps gently during pure side-strafe so it never spirals).
    this.lookIdle = this.lookHeld ? 0 : (this.lookIdle || 0) + dt;
    if (this.lookIdle > 0.35 && planar > 1.8 && this.introT <= 0 && !this.probeCamW) {
      const behind = this.yaw + Math.PI;
      let d = behind - this.camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const away = -(this.vel.x * Math.sin(this.camYaw) + this.vel.z * Math.cos(this.camYaw)) / planar;
      const strafeSafe = Math.abs(input.mx) > 0.7 && Math.abs(input.my) < 0.25 ? 0.28 : 1.0;
      const rate = 2.6 * strafeSafe * clamp(planar / topSpeed, 0.25, 1) * (0.42 + 0.58 * Math.max(0, away)) * clamp((this.lookIdle - 0.35) * 2.5, 0, 1);
      this.camYaw += d * clamp(dt * rate, 0, 1);
    }

    // 5. Full articulated IK astronaut animation (knees, elbows, ankles, slope IK, world-gravity gait!)
    this.squash = damp(this.squash, 0, 9, dt);
    this.astronaut.root.position.copy(this.pos);
    this.astronaut.root.rotation.set(0, this.yaw, 0);
    this.astronaut.root.scale.set(1 + this.squash * 0.14, 1 - this.squash * 0.18, 1 + this.squash * 0.14);
    const animMode = input.jetpack ? 'jet' : (!this.grounded && this.airT > 0.12) ? (this.velY > 0.8 ? 'jump' : 'fall') : planar > 1.0 ? 'walk' : 'idle';
    const spdK = clamp(planar / 11.2, 0, 1.35);
    const gaitRate = spec.gravity < 10 ? (3.9 + 3.1 * spdK) : (5.4 + 5.2 * spdK);
    this.gait = ((this.gait || 0) + dt * gaitRate) % (Math.PI * 200);
    // Find nearest point of interest for expressive astronaut head glance & shoulder drone gaze
    let interestPos = this.nearFeature?.pos || null;
    if (!interestPos) {
      let bestD = 36;
      for (const f of this.features) {
        if (f.scanned) continue;
        const fd = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
        if (fd < bestD) { bestD = fd; interestPos = f.pos; }
      }
    }
    this.astronaut.update(t, animMode, {
      gait: this.gait,
      dt,
      lean: spdK * (spec.gravity < 10 ? 0.22 : 0.15),
      turnBank: this._turnBank || 0,
      stride: clamp(0.45 + spdK * 0.65, 0.45, 1.15),
      speed: planar,
      velY: this.velY,
      gravity: spec.gravity,
      grounded: this.grounded && !deckless,
      jetpack: !!input.jetpack,
      groundY,
      squash: this.squash,
      scanning: !!this.scan || !!this._toolActive,
      lookTarget: interestPos,
      getHeight: (spec.mode !== 'clouddeck') ? (x, z) => this.getHeight(x, z) : null
    });
    this.shoulderDrone?.update(dt, t, this.pos, this.yaw, this.scan ? this.scan.f.pos : interestPos);
    this.footprints?.update(t);

    // Contact shadow: shrinks & fades with height
    if (this.shadow) {
      const h = Math.max(0, this.pos.y - groundY);
      this.shadow.visible = !deckless;
      this.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
      this.shadow.scale.setScalar(clamp(0.95 - h * 0.025, 0.35, 0.95));
      this.shadow.material.opacity = clamp(1 - h * 0.05, 0.15, 1);
    }

    this._updateWorldCommon(dt, t, callbacks);
  }

  // Shared per-frame world update (walking or driving).
  _updateWorldCommon(dt, t, callbacks) {
    const spec = this.spec;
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
      if (d < (this.magnetR || 4.2)) s.mesh.position.lerp(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), clamp(dt * 6, 0, 1));
      if (d < 2.2) {
        s.taken = true;
        s.mesh.visible = false;
        this.samplesTaken++;
        this.fx.burst(s.mesh.position, { count: 14, speed: 4, size: 0.35 });
        callbacks.onSample(this.samplesTaken, this.samples.length);
      }
    }

    // 7. Proximity (cleared while piloting the aerial scout drone so E prompts never stick)
    const inDrone = !!this.drone?.active;
    let bestF = null, bestFD = SCAN_RANGE;
    for (const f of this.features) {
      if (!this.scan || this.scan.f !== f) {
        const steep = f.def.kind === 'volcano' || f.def.kind === 'spire' || f.def.kind === 'icedome' || f.def.kind === 'craterpeak';
        const baseR = f.scanned ? (steep ? 1.85 : 2.05) : (steep ? 2.45 : 2.9);
        f.ring.scale.setScalar(baseR + Math.sin(t * 2.6) * (f.scanned ? 0.06 : 0.14));
      }
      if (!inDrone) {
        const d = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
        if (d < bestFD) { bestFD = d; bestF = f; }
      }
    }
    this.nearFeature = inDrone ? null : bestF;
    this.nearBase = !inDrone && Math.hypot(this.pos.x - this.basePos.x, this.pos.z - this.basePos.z) < 7.0;
    this.nearShip = !inDrone && Math.hypot(this.pos.x - this.shipPos.x, this.pos.z - this.shipPos.z) < 6.5;

    this._updateSky(dt, t);
    this._updateToys(dt, t, callbacks);
    this._updateRoute(dt, t, callbacks);
    this._updateV5Tools?.(dt, t, callbacks);
    this.fx.update(dt);
  }

  _dustColor() {
    return this.spec.groundA ?? this.spec.deckB ?? 0xb0b5bf;
  }

  // High-contrast tint relative to local ground albedo so fading bootprints read crisply from 3rd-person.
  _footprintColor() {
    if (this.bodyId === 'comet') return 0x8fbcd9; // disturbing dark comet dust exposes bright subsurface ice
    if (this.bodyId === 'europa' || this.bodyId === 'haumea' || this.bodyId === 'eris') return 0x264766;
    const hex = this._dustColor();
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const k = lum > 0.5 ? 0.20 : 0.24;
    return ((Math.round(r * k) & 255) << 16) | ((Math.round(g * k) & 255) << 8) | (Math.round(b * k) & 255);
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
}
