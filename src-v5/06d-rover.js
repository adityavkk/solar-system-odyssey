// ============================================================================
// 06d-rover.js — Hover-Rover for solid worlds & Hangar 3D Showcase Preview.
// V key / ROVER button summons it under the astronaut.
// Phase 1 RPG Mk.I–IV Progression:
//   Mk.I  : Arcade hover-drift physics, low-G leaps, dust plumes & headlights
//   Mk.II : Dual-stage Supernova Drift-Charge (Cyan -> Gold -> Supernova White)
//           + flared turbo nozzles & swept rear aero spoiler
//   Mk.III: Mid-air ventral repulsor hop (Space in air!) + downslope landing
//           momentum conversion + articulated outrigger trusses & side winglets
//   Mk.IV : Smooth boulder/crater graviton cushion + wide magnetic sample wake
//           + illuminated roll-cage arch, spinning LiDAR mast & quad graviton pads
// ============================================================================
const ROVER_TUNE = { top: 24, accel: 14, turn: 2.5, grip: 3.5, driftGrip: 1.3, bound: 118 };
const ROVER_SEAT = new THREE.Vector3(0, 0.6, -0.15); // astronaut origin in the seat, rover-local (body is scaled 1.2)
const UP_AXIS = new THREE.Vector3(0, 1, 0);

// Zero-allocation per-frame scratch objects for _updateRover
const _RV_FWD = new THREE.Vector3();
const _RV_NF = new THREE.Vector3();
const _RV_NR = new THREE.Vector3();
const _RV_POS = new THREE.Vector3();
const _RV_VEL = new THREE.Vector3();
const _RV_SEAT_TMP = new THREE.Vector3();
const _RV_COL_BASE = new THREE.Color();
const _RV_COL_CYAN = new THREE.Color(0x52e8ff);
const _RV_COL_AMBER = new THREE.Color(0xff9c2a);
const _RV_COL_GOLD = new THREE.Color(0xffe048);
const _RV_COL_HOT = new THREE.Color(0xfff5b8);
const _RV_COL_SUPERNOVA = new THREE.Color(0xeefaff);
const _RV_COL_CUR = new THREE.Color();
const _RV_WAKE_COL = new THREE.Color();
const _RV_WAKE_M4 = new THREE.Matrix4();
const _RV_WAKE_POS = new THREE.Vector3();
const _RV_WAKE_SCL = new THREE.Vector3();
const _RV_WAKE_Q = new THREE.Quaternion();
const _RV_WAKE_E = new THREE.Euler();

// ============================================================================
// RoverWakePool — Fixed 28-slot pooled InstancedMesh dust/ice wake ring-buffer
// Kicks up subtle world-tinted dust/ice motes behind Hover-Rover thrusters
// proportional to speed & Drift-Surge (ZERO per-frame allocation, ZERO leaks!)
// ============================================================================
class RoverWakePool {
  constructor(max = 28) {
    this.max = max;
    this._cursor = 0;
    this._activeCount = 0;
    this._disposed = false;

    this._px = new Float32Array(max);
    this._py = new Float32Array(max);
    this._pz = new Float32Array(max);
    this._vx = new Float32Array(max);
    this._vy = new Float32Array(max);
    this._vz = new Float32Array(max);
    this._age = new Float32Array(max).fill(99);
    this._life = new Float32Array(max).fill(1);
    this._baseS = new Float32Array(max).fill(0.5);
    this._rot = new Float32Array(max);

    this._alphas = new Float32Array(max);
    this._tints = new Float32Array(max * 3);

    const geo = new THREE.SphereGeometry(0.24, 8, 6);
    this._alphaAttr = new THREE.InstancedBufferAttribute(this._alphas, 1);
    this._tintAttr = new THREE.InstancedBufferAttribute(this._tints, 3);
    geo.setAttribute('aAlpha', this._alphaAttr);
    geo.setAttribute('aTint', this._tintAttr);

    this._mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uLightDir: typeof GLOBAL_LIGHT_DIR !== 'undefined' ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() }
      },
      vertexShader: `
        attribute float aAlpha;
        attribute vec3 aTint;
        varying vec3 vN;
        varying vec3 vW;
        varying float vAlpha;
        varying vec3 vTint;
        void main() {
          vAlpha = aAlpha;
          vTint = aTint;
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir;
        varying vec3 vN;
        varying vec3 vW;
        varying float vAlpha;
        varying vec3 vTint;
        void main() {
          if (vAlpha < 0.006) discard;
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float soft = pow(max(abs(dot(N, V)), 0.0001), 0.72);
          float ndl = 0.56 + 0.44 * max(dot(N, normalize(uLightDir)), 0.0);
          float a = soft * vAlpha;
          if (a < 0.008) discard;
          gl_FragColor = vec4(vTint * ndl, clamp(a, 0.0, 0.72));
        }
      `
    });

    this.mesh = new THREE.InstancedMesh(geo, this._mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    _RV_WAKE_M4.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, _RV_WAKE_M4);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.root = this.mesh;
  }

  emit(x, y, z, vx, vy, vz, scale, life, r, g, b) {
    if (this._disposed) return;
    const i = this._cursor;
    this._cursor = (this._cursor + 1) % this.max;
    this._px[i] = x;
    this._py[i] = y;
    this._pz[i] = z;
    this._vx[i] = vx;
    this._vy[i] = vy;
    this._vz[i] = vz;
    this._age[i] = 0;
    this._life[i] = life > 0.05 ? life : 0.6;
    this._baseS[i] = scale;
    this._rot[i] = (i * 1.73 + x + z) % 6.283;
    this._tints[i * 3] = r;
    this._tints[i * 3 + 1] = g;
    this._tints[i * 3 + 2] = b;
    this._alphas[i] = 0.01;
    this._tintAttr.needsUpdate = true;
    this._activeCount = this.max;
  }

  update(dt, grav = 10) {
    if (this._disposed || this._activeCount <= 0) return;
    let alive = 0;
    let dirtyMat = false;
    let dirtyAlpha = false;
    const drag = Math.exp(-2.1 * dt);
    const gPull = Math.min(grav, 18) * 0.16;

    for (let i = 0; i < this.max; i++) {
      const life = this._life[i];
      let age = this._age[i];
      if (age >= life) {
        if (this._alphas[i] !== 0) {
          this._alphas[i] = 0;
          _RV_WAKE_M4.makeScale(0, 0, 0);
          this.mesh.setMatrixAt(i, _RV_WAKE_M4);
          dirtyMat = true;
          dirtyAlpha = true;
        }
        continue;
      }
      age += dt;
      this._age[i] = age;
      if (age >= life) {
        this._alphas[i] = 0;
        _RV_WAKE_M4.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, _RV_WAKE_M4);
        dirtyMat = true;
        dirtyAlpha = true;
        continue;
      }
      alive++;
      this._vx[i] *= drag;
      this._vz[i] *= drag;
      this._vy[i] = this._vy[i] * drag - gPull * dt;
      this._px[i] += this._vx[i] * dt;
      this._py[i] += this._vy[i] * dt;
      this._pz[i] += this._vz[i] * dt;

      const u = age / life;
      const fadeIn = u < 0.14 ? (u / 0.14) : 1.0;
      const fadeOut = 1.0 - Math.max(0, (u - 0.28) / 0.72);
      this._alphas[i] = fadeIn * fadeOut * fadeOut * 0.56;
      const sc = this._baseS[i] * (0.58 + u * 1.15);
      _RV_WAKE_POS.set(this._px[i], this._py[i], this._pz[i]);
      _RV_WAKE_E.set(this._rot[i] + u * 1.8, this._rot[i] * 0.7 - u * 2.1, 0);
      _RV_WAKE_Q.setFromEuler(_RV_WAKE_E);
      _RV_WAKE_SCL.set(sc * 1.12, sc * 0.82, sc * 1.12);
      _RV_WAKE_M4.compose(_RV_WAKE_POS, _RV_WAKE_Q, _RV_WAKE_SCL);
      this.mesh.setMatrixAt(i, _RV_WAKE_M4);
      dirtyMat = true;
      dirtyAlpha = true;
    }

    if (dirtyMat) this.mesh.instanceMatrix.needsUpdate = true;
    if (dirtyAlpha) this._alphaAttr.needsUpdate = true;
    this._activeCount = alive;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.mesh.geometry?.dispose?.();
    this._mat?.dispose?.();
    this.mesh.dispose?.();
  }
}

function getRoverUpgradeTier() {
  if (typeof getUpgradePillarTier === 'function') return getUpgradePillarTier('rover');
  const rp = typeof window !== 'undefined' ? window.RPGProgression : null;
  if (rp && typeof rp.getTier === 'function') return clamp(Math.floor(rp.getTier('rover') || 1), 1, 4);
  if (typeof SAVE !== 'undefined' && SAVE?.upgrades?.rover) return clamp(Math.floor(SAVE.upgrades.rover), 1, 4);
  return (typeof hasGear === 'function' && hasGear('turbo')) ? 2 : 1;
}

// Open-cockpit hover buggy with Mk.II–IV modular aerospace hardware bolt-ons.
function buildHoverRover(accent = 0x55e2ff, turbo = false, tierOverride = null) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(1.2);
  root.add(body);
  const initTier = tierOverride != null ? clamp(Math.floor(tierOverride), 1, 4) : Math.max(getRoverUpgradeTier(), turbo ? 2 : 1);
  const glowCol = (turbo || initTier >= 2) ? 0xffcf52 : accent;
  const hull = sciFiMat(0xe9eef7, { roughness: 0.26, metalness: 0.4, env: 1, rimStrength: 0.35 });
  const acc = sciFiMat((turbo || initTier >= 2) ? 0xffc847 : accent, { roughness: 0.22, metalness: 0.6, env: 0.8 });
  const dark = sciFiMat(0x1e263b, { roughness: 0.4, metalness: 0.75 });
  const chrome = sciFiMat(0xb8c8de, { roughness: 0.15, metalness: 0.9, env: 1 });
  const goldM = sciFiMat(0xe6b446, { roughness: 0.18, metalness: 0.92, emissive: 0x4c3208, emissiveIntensity: 0.18, env: 0.85 });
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

  // 4 articulated hover pods on outrigger arms, glowing repulsor rings + Mk.IV graviton pads
  const pods = [], pads = [], gravitonRings = [];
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
    // Mk.IV quad graviton toroidal pad rings (nested energy tori below each pod)
    const gPad = new THREE.Group();
    const gOut = addPart(gPad, GEO.torusThin, holoRingMat(0x5cf2ff), [0, -0.10, 0], { scale: 0.56, rot: [Math.PI / 2, 0, 0] });
    const gIn = addPart(gPad, GEO.torusThin, holoRingMat(0xf6c85f), [0, -0.17, 0], { scale: 0.44, rot: [Math.PI / 2, 0, 0] });
    addPart(gPad, GEO.torusThin, goldM, [0, 0.06, 0], { scale: 0.49, rot: [Math.PI / 2, 0, 0] });
    pod.add(gPad);
    gravitonRings.push({ grp: gPad, outer: gOut, inner: gIn, side });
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

  // Twin rear ion thrusters
  const plumes = [];
  const roverPlumeM = plumeMat(glowCol, true);
  for (const sx of [-0.42, 0.42]) {
    addPart(body, GEO.cyl, dark, [sx, 0.66, -1.32], { scale: [0.14, 0.32, 0.14], rot: [Math.PI / 2, 0, 0] });
    addPart(body, GEO.disc, acc, [sx, 0.66, -1.49], { scale: 0.115, rot: [0, Math.PI, 0] });
    const p = new THREE.Mesh(GEO_PLUME, roverPlumeM);
    p.position.set(sx, 0.66, -1.52);
    p.scale.set(0.16, 0.16, 0.5);
    body.add(p);
    plumes.push(p);
  }

  // --- Mk.II Bolt-Ons: Flared gold turbo nozzles + swept aerodynamic rear spoiler ---
  const mk2Group = new THREE.Group();
  body.add(mk2Group);
  for (const sx of [-0.42, 0.42]) {
    addPart(mk2Group, GEO.cyl, dark, [sx, 0.66, -1.36], { scale: [0.20, 0.36, 0.20], rot: [Math.PI / 2, 0, 0] });
    addPart(mk2Group, GEO.torus, goldM, [sx, 0.66, -1.52], { scale: [0.21, 0.21, 0.55] });
    addPart(mk2Group, GEO.torusThin, glowM, [sx, 0.66, -1.55], { scale: 0.23 });
  }
  // Swept carbon-gold rear spoiler wing
  for (const sx of [-0.58, 0.58]) {
    addPart(mk2Group, GEO.box, dark, [sx, 1.24, -1.24], { scale: [0.07, 0.42, 0.22], rot: [-0.28, 0, 0] });
    addPart(mk2Group, GEO.box, goldM, [sx * 1.46, 1.44, -1.34], { scale: [0.05, 0.24, 0.38], rot: [0.10, 0, 0] });
  }
  addPart(mk2Group, GEO.box, dark, [0, 1.44, -1.34], { scale: [1.66, 0.065, 0.32], rot: [0.16, 0, 0] });
  addPart(mk2Group, GEO.box, glowM, [0, 1.48, -1.46], { scale: [1.56, 0.024, 0.036] });

  // --- Mk.III Bolt-Ons: Articulated hover outrigger trusses + lateral aero winglets + ventral repulsor ring ---
  const mk3Group = new THREE.Group();
  body.add(mk3Group);
  for (const sx of [-1, 1]) {
    // Upper hydraulic hover outrigger braces front & rear
    addPart(mk3Group, GEO.cyl, goldM, [sx * 0.94, 0.68, 0.96], { scale: [0.032, 0.56, 0.032], rot: [0, 0, Math.PI / 2 + sx * 0.34] });
    addPart(mk3Group, GEO.cyl, goldM, [sx * 0.98, 0.68, -0.92], { scale: [0.032, 0.60, 0.032], rot: [0, 0, Math.PI / 2 + sx * 0.32] });
    // Swept lateral side winglets with cyan leading strips
    addPart(mk3Group, GEO.box, hull, [sx * 0.98, 0.64, 0.02], { scale: [0.46, 0.055, 1.18], rot: [0, sx * 0.14, -sx * 0.16] });
    addPart(mk3Group, GEO.box, dark, [sx * 1.18, 0.62, -0.02], { scale: [0.05, 0.18, 0.88] });
    addPart(mk3Group, GEO.box, glowM, [sx * 1.21, 0.62, -0.02], { scale: [0.022, 0.04, 0.78] });
  }
  // Ventral repulsor hop emitter ring beneath the belly
  const ventralRing = addPart(mk3Group, GEO.torusThin, holoRingMat(0x5ef2ff), [0, 0.32, 0.02], { scale: 0.76, rot: [Math.PI / 2, 0, 0] });
  addPart(mk3Group, GEO.cyl, dark, [0, 0.35, 0.02], { scale: [0.42, 0.06, 0.42] });

  // --- Mk.IV Bolt-Ons: Illuminated roll-cage arch + spinning multi-beam LiDAR mast ---
  const mk4Group = new THREE.Group();
  body.add(mk4Group);
  const cageGlowM = new THREE.MeshBasicMaterial({ color: 0x62f4ff });
  for (const sx of [-0.56, 0.56]) {
    addPart(mk4Group, GEO.cyl, cageGlowM, [sx, 1.24, -0.42], { scale: [0.050, 0.88, 0.050], rot: [-0.12, 0, 0] });
    addPart(mk4Group, GEO.cyl, cageGlowM, [sx, 1.48, 0.08], { scale: [0.044, 1.12, 0.044], rot: [Math.PI / 2 + 0.16, 0, 0] });
  }
  addPart(mk4Group, GEO.cyl, cageGlowM, [0, 1.66, -0.46], { scale: [0.048, 1.14, 0.048], rot: [0, 0, Math.PI / 2] });
  // Spinning multi-beam LiDAR mast on port-aft deck
  addPart(mk4Group, GEO.cyl, chrome, [-0.44, 1.44, -0.98], { scale: [0.042, 0.62, 0.042] });
  const lidarMast = new THREE.Group();
  lidarMast.position.set(-0.44, 1.80, -0.98);
  addPart(lidarMast, GEO.cyl, dark, [0, 0, 0], { scale: [0.13, 0.18, 0.13] });
  addPart(lidarMast, GEO.torusThin, goldM, [0, 0.06, 0], { scale: 0.145, rot: [Math.PI / 2, 0, 0] });
  addPart(lidarMast, GEO.box, cageGlowM, [0, 0, 0.12], { scale: [0.16, 0.055, 0.04] });
  const lidarFanM = new THREE.MeshBasicMaterial({
    color: 0x5cf2ff, transparent: true, opacity: 0.24,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
  });
  const lidarFan = addPart(lidarMast, GEO.disc, lidarFanM, [0, 0, 0.85], { scale: [0.62, 0.85, 1], rot: [-Math.PI / 2, 0, 0] });
  mk4Group.add(lidarMast);

  const shadow = makeBlobShadow(1.8);
  shadow.scale.set(1.6, 2.3, 1);

  const model = {
    root, body, pods, pads, radar, lamps, pool, plumes, shadow,
    glowCol, glowM, padGlow, plumeM: roverPlumeM,
    mk2Group, mk3Group, mk4Group, ventralRing, lidarMast, lidarFan, gravitonRings,
    tier: initTier,
    applyUpgrades(overrideTier = null) {
      const tLvl = overrideTier != null ? clamp(Math.floor(overrideTier), 1, 4) : getRoverUpgradeTier();
      this.tier = tLvl;
      mk2Group.visible = tLvl >= 2;
      mk3Group.visible = tLvl >= 3;
      mk4Group.visible = tLvl >= 4;
      for (const gr of gravitonRings) gr.grp.visible = tLvl >= 4;
      return tLvl;
    }
  };
  model.applyUpgrades(initTier);
  return model;
}

// ============================================================================
// Hangar 3D Hover-Rover Preview Controller — live animated functional showcase
// for Mk.I–IV hover levitation, Supernova Drift-Charge sparks, mid-air ventral
// repulsor hop, and Mk.IV graviton wake + LiDAR sweep!
// ============================================================================
function buildHangarRoverPreview() {
  const accent = (typeof resolveLook === 'function' && typeof SAVE !== 'undefined')
    ? (resolveLook(SAVE.look).thruster?.colors?.[0] ?? 0x55e2ff)
    : 0x55e2ff;
  const root = new THREE.Group();
  const stage = new THREE.Group();
  stage.scale.setScalar(0.80);
  root.add(stage);

  const model = buildHoverRover(accent, getRoverUpgradeTier() >= 2);
  model.pool.visible = false;
  stage.add(model.root);

  // Local pre-allocated Hangar FX (zero per-frame allocations!)
  const wakeMat = holoRingMat(0x5cf2ff);
  const wakeRing = addPart(stage, GEO.torusThin, wakeMat, [0, 0.08, 0], { scale: 2.35, rot: [Math.PI / 2, 0, 0] });
  wakeRing.visible = false;

  const repulsorMat = holoRingMat(0x88f8ff);
  const repulsorWave = addPart(stage, GEO.torusThin, repulsorMat, [0, 0.25, 0], { scale: 1.0, rot: [Math.PI / 2, 0, 0] });
  repulsorWave.visible = false;

  const sparks = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_STAR, color: 0xffe048, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.visible = false;
    sp.scale.setScalar(0.32);
    stage.add(sp);
    sparks.push({ sp, phase: i / 12, side: i % 2 === 0 ? 1 : -1 });
  }

  let demoTime = 0;
  let hoverY = 0.55;
  let lastTier = null;

  function applyUpgrades(tierOverride = null) {
    const tLvl = model.applyUpgrades(tierOverride);
    if (typeof resolveLook === 'function' && typeof SAVE !== 'undefined') {
      const lookCol = resolveLook(SAVE.look).thruster?.colors?.[0] ?? 0x55e2ff;
      model.glowCol = tLvl >= 2 ? 0xffcf52 : lookCol;
    }
    return tLvl;
  }

  function setHangarDemo(tier = null, dt = 0.016, t = 0) {
    const dtC = clamp(dt || 0.016, 0.001, 0.06);
    if (!tier) {
      if (lastTier !== null) {
        lastTier = null;
        applyUpgrades(null);
      }
      demoTime = 0;
      hoverY = damp(hoverY, 0.52 + Math.sin(t * 3.4) * 0.05, 6.5, dtC);
      model.root.position.set(0, hoverY, 0);
      model.body.rotation.x = damp(model.body.rotation.x, 0, 7, dtC);
      model.body.rotation.z = damp(model.body.rotation.z, 0, 7, dtC);
      model.body.rotation.y = damp(model.body.rotation.y, 0, 7, dtC);
      model.radar.rotation.y = t * 1.4;
      if (model.lidarMast) model.lidarMast.rotation.y = t * 2.4;
      if (model.lidarFan) model.lidarFan.visible = false;
      _RV_COL_BASE.setHex(model.glowCol);
      if (model.padGlow) model.padGlow.color.copy(_RV_COL_BASE);
      if (model.glowM) model.glowM.color.copy(_RV_COL_BASE);
      for (const pd of model.pods) {
        pd.mag.rotation.z = t * 3.8 * pd.side;
        if (pd.mag.material?.uniforms?.uColor) pd.mag.material.uniforms.uColor.value.copy(_RV_COL_BASE);
        pd.pod.rotation.x = damp(pd.pod.rotation.x, 0, 8, dtC);
        pd.pod.rotation.y = damp(pd.pod.rotation.y, 0, 8, dtC);
      }
      for (const p of model.plumes) { p.visible = true; p.scale.set(0.09, 0.09, 0.24 + Math.sin(t * 28) * 0.04); }
      for (const gr of model.gravitonRings) {
        gr.outer.rotation.z = t * 2.2 * gr.side;
        gr.inner.rotation.z = -t * 3.0 * gr.side;
      }
      wakeRing.visible = false;
      repulsorWave.visible = false;
      for (const s of sparks) s.sp.visible = false;
      return;
    }

    const effTier = clamp(Math.floor(tier), 1, 4);
    if (lastTier !== effTier) {
      lastTier = effTier;
      demoTime = 0;
      applyUpgrades(effTier);
    }
    demoTime += dtC;

    // Rhythmic showcase cycle (4.0 s loop)
    const cyc = (demoTime * 0.28) % 1;
    const isDriftPhase = effTier >= 2 && cyc < 0.62;
    const isSurgePhase = effTier >= 2 && cyc >= 0.62;
    const chargeU = isDriftPhase ? clamp(cyc / 0.62, 0, 1) : 0;

    // Mk.III+ mid-air ventral repulsor hop pulse every 2.8s
    const hopCyc = effTier >= 3 ? ((demoTime * 0.36) % 1) : 0;
    const hopArc = effTier >= 3 && hopCyc < 0.48 ? Math.sin((hopCyc / 0.48) * Math.PI) : 0;
    const baseHover = effTier >= 4 ? 0.78 : 0.56;
    const targetY = baseHover + Math.sin(t * 5.2) * 0.06 + hopArc * 0.92;
    hoverY = damp(hoverY, targetY, 10, dtC);
    model.root.position.set(0, hoverY, 0);

    // Dynamic chassis drift-bank, counter-steer & repulsor pitch
    const driftYaw = isDriftPhase ? Math.sin(chargeU * Math.PI) * 0.34 : 0;
    const driftRoll = isDriftPhase ? -Math.sin(chargeU * Math.PI) * 0.20 : 0;
    const hopPitch = hopArc > 0.05 ? -hopArc * 0.22 : (isSurgePhase ? -0.10 : 0);
    model.body.rotation.y = damp(model.body.rotation.y, driftYaw, 7, dtC);
    model.body.rotation.z = damp(model.body.rotation.z, driftRoll, 8, dtC);
    model.body.rotation.x = damp(model.body.rotation.x, hopPitch, 8, dtC);

    // Diegetic emissive shift: Cyan -> Amber -> Gold -> Supernova White!
    _RV_COL_BASE.setHex(model.glowCol);
    if (isSurgePhase) {
      _RV_COL_CUR.copy(effTier >= 2 ? _RV_COL_SUPERNOVA : _RV_COL_GOLD).lerp(_RV_COL_GOLD, 0.35 + 0.35 * Math.sin(t * 28));
    } else if (isDriftPhase) {
      if (chargeU < 0.45) _RV_COL_CUR.copy(_RV_COL_CYAN).lerp(_RV_COL_GOLD, chargeU / 0.45);
      else _RV_COL_CUR.copy(_RV_COL_GOLD).lerp(_RV_COL_SUPERNOVA, (chargeU - 0.45) / 0.55);
    } else {
      _RV_COL_CUR.copy(_RV_COL_CYAN);
    }
    if (model.padGlow) model.padGlow.color.copy(_RV_COL_CUR);
    if (model.glowM) model.glowM.color.copy(_RV_COL_CUR);
    if (model.plumeM?.uniforms?.uColor) {
      model.plumeM.uniforms.uColor.value.copy(_RV_COL_CUR);
      if (model.plumeM.uniforms.uBoost) model.plumeM.uniforms.uBoost.value = isSurgePhase ? 1.15 : (0.35 + chargeU * 0.65);
    }
    model.pads[0].material.opacity = clamp(0.62 + chargeU * 0.3 + (isSurgePhase ? 0.35 : 0), 0, 1);

    // Animate hover pods, radar, plumes & LiDAR mast
    for (const pd of model.pods) {
      pd.mag.rotation.z = t * (6.5 + chargeU * 5 + (isSurgePhase ? 7 : 0)) * pd.side;
      if (pd.mag.material?.uniforms?.uColor) pd.mag.material.uniforms.uColor.value.copy(_RV_COL_CUR);
      if (pd.mag.material?.uniforms?.uAlpha) pd.mag.material.uniforms.uAlpha.value = 1.15 + (isSurgePhase ? 0.6 : chargeU * 0.5);
      pd.pod.rotation.x = isSurgePhase ? 0.28 : 0.08;
      pd.pod.rotation.y = pd.front ? -driftYaw * 0.9 : 0;
    }
    model.radar.rotation.y = t * 2.8;
    const pLen = isSurgePhase ? (1.95 + effTier * 0.18) : (0.65 + chargeU * 0.55);
    const pW = isSurgePhase ? 0.28 : 0.16;
    for (const p of model.plumes) {
      p.visible = true;
      p.scale.set(pW, pW, pLen * (0.9 + Math.sin(t * 44) * 0.1));
    }

    // Drift-charge outer sparks (Mk.II+)
    for (const s of sparks) {
      const showSp = isDriftPhase && chargeU > 0.12;
      s.sp.visible = showSp;
      if (showSp) {
        const u = (demoTime * 2.4 + s.phase) % 1;
        s.sp.position.set(
          s.side * (1.35 + u * 0.95),
          hoverY - 0.12 + u * 0.65 - u * u * 0.42,
          -0.92 - u * 1.45
        );
        s.sp.material.color.copy(chargeU > 0.65 ? _RV_COL_SUPERNOVA : (chargeU > 0.32 ? _RV_COL_GOLD : _RV_COL_CYAN));
        s.sp.material.opacity = (1 - u) * 0.92;
        s.sp.scale.setScalar(0.28 * (1 - u * 0.5) + chargeU * 0.14);
      }
    }

    // Mk.III Ventral Repulsor Shockwave Ring
    if (effTier >= 3 && hopCyc < 0.34) {
      const wU = hopCyc / 0.34;
      repulsorWave.visible = true;
      repulsorWave.position.y = Math.max(0.08, hoverY * (1 - wU * 0.72));
      repulsorWave.scale.setScalar(0.75 + wU * 2.25);
      repulsorMat.uniforms.uAlpha.value = Math.sin(wU * Math.PI) * 1.35;
      if (model.ventralRing?.material?.uniforms?.uAlpha) model.ventralRing.material.uniforms.uAlpha.value = 1.6;
    } else {
      repulsorWave.visible = false;
      if (model.ventralRing?.material?.uniforms?.uAlpha) model.ventralRing.material.uniforms.uAlpha.value = 0.45;
    }

    // Mk.IV Spinning LiDAR mast + quad graviton pads + expanding magnetic sample wake ring
    if (model.lidarMast) model.lidarMast.rotation.y = t * (effTier >= 4 ? 4.8 : 2.0);
    if (model.lidarFan) model.lidarFan.visible = effTier >= 4;
    for (const gr of model.gravitonRings) {
      if (gr.grp.visible) {
        gr.outer.rotation.z = t * 4.5 * gr.side;
        gr.inner.rotation.z = -t * 6.2 * gr.side;
        const sc = 1.0 + 0.10 * Math.sin(t * 7.5 + gr.side);
        gr.outer.scale.setScalar(0.56 * sc);
      }
    }
    if (effTier >= 4) {
      const wkU = (demoTime * 0.55) % 1;
      wakeRing.visible = true;
      wakeRing.scale.setScalar(1.6 + wkU * 2.2);
      wakeMat.uniforms.uAlpha.value = Math.sin(wkU * Math.PI) * 0.95;
    } else {
      wakeRing.visible = false;
    }
  }

  return { root, model, applyUpgrades, setHangarDemo };
}

Object.assign(PlanetSurfaceWorld.prototype, {
  canRover() { return this.active && this.spec.mode === 'solid'; },

  _ensureRoverWake() {
    if (!this._roverWake && this.worldGroup) {
      this._roverWake = new RoverWakePool(28);
      this._roverWakeAcc = 0;
      this._roverWakeSide = 1;
      this.worldGroup.add(this._roverWake.root);
    }
    return this._roverWake;
  },

  _disposeRoverWake() {
    if (this._roverWake) {
      if (this._roverWake.root?.parent) this._roverWake.root.parent.remove(this._roverWake.root);
      this._roverWake.dispose();
      this._roverWake = null;
    }
    this._roverWakeAcc = 0;
  },

  _updateRoverWake(dt, t) {
    if (!this._roverWake) return;
    const grav = this.spec?.gravity || 10;
    this._roverWake.update(dt, grav);
  },

  // Returns 'on' | 'off' | null (unavailable).
  toggleRover() {
    if (!this.canRover() || this.scan) return null;
    if (!this.rover) {
      this.rover = {
        active: false, model: null, heading: Math.PI, steer: 0, airT: 0, dist: 0,
        boostT: 0, spin: 0, speed: 0,
        driftCharge: 0, driftSurgeT: 0, driftRewardCd: 0, driftStage: 0,
        leapActive: false, leapT: 0, airX: 0, airZ: 0, peakAirH: 0, stuntCd: 0,
        airHopUsed: false, ventralPulse: 0, hoverCushion: 0
      };
    }
    const rv = this.rover;
    const tier = getRoverUpgradeTier();
    if (!rv.model) {
      rv.model = buildHoverRover(resolveLook(SAVE.look).thruster?.colors?.[0] ?? 0x55e2ff, tier >= 2 || hasGear('turbo'), tier);
      this.worldGroup.add(rv.model.root, rv.model.shadow);
    } else {
      rv.model.applyUpgrades?.(tier);
    }
    this._ensureRoverWake();
    if (rv.active) {
      rv.active = false;
      rv.driftCharge = 0;
      rv.driftSurgeT = 0;
      rv.driftStage = 0;
      rv.leapActive = false;
      rv.leapT = 0;
      rv.peakAirH = 0;
      rv.airHopUsed = false;
      // Hop out beside the rover; it stays parked.
      const sx = Math.cos(rv.heading) * 2.4, sz = -Math.sin(rv.heading) * 2.4;
      this.pos.x = clamp(this.pos.x + sx, -ROVER_TUNE.bound, ROVER_TUNE.bound);
      this.pos.z = clamp(this.pos.z + sz, -ROVER_TUNE.bound, ROVER_TUNE.bound);
      this.pos.y = this.getHeight(this.pos.x, this.pos.z);
      this.vel.multiplyScalar(0.3);
      this.astronaut.root.scale.setScalar(1);
      audio.pop();
      return 'off';
    }
    rv.active = true;
    this.walkTarget = null;
    rv.heading = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
    if (!rv.vel) rv.vel = new THREE.Vector3();
    rv.vel.set(this.vel.x, 0, this.vel.z);
    rv.model.root.position.copy(this.pos);
    rv.airT = 0;
    rv.driftCharge = 0;
    rv.driftSurgeT = 0;
    rv.driftStage = 0;
    rv.leapActive = false;
    rv.leapT = 0;
    rv.airX = this.pos.x;
    rv.airZ = this.pos.z;
    rv.peakAirH = 0;
    rv.airHopUsed = false;
    rv.ventralPulse = 0;
    _RV_POS.set(this.pos.x, this.pos.y + 0.6, this.pos.z);
    this.fx.burst(_RV_POS, { count: 22, speed: 5, size: 0.4, life: 0.6, colors: [0x55e2ff, 0xffffff] });
    audio.boost();
    return 'on';
  },

  _roverTune() {
    const tier = getRoverUpgradeTier();
    const turbo = tier >= 2 || hasGear('turbo');
    const rp = (typeof window !== 'undefined' && typeof window.RPGProgression?.tuning === 'function')
      ? (window.RPGProgression.tuning() || {})
      : {};
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const ecSpd = ec?.roverSpeed ?? 1;
    const tierTopMul = [1.0, 1.35, 1.45, 1.55][tier - 1] || 1.0;
    const tierAccMul = [1.0, 1.30, 1.38, 1.48][tier - 1] || 1.0;
    const tierBoost = [1.35, 1.65, 1.75, 1.90][tier - 1] || 1.35;
    const rpTop = Number.isFinite(rp.roverTopMul) ? rp.roverTopMul : (Number.isFinite(rp.roverSpeed) ? rp.roverSpeed : tierTopMul);
    const rpAcc = Number.isFinite(rp.roverAccelMul) ? rp.roverAccelMul : (Number.isFinite(rp.roverAccel) ? rp.roverAccel : tierAccMul);
    const rpBoost = Number.isFinite(rp.roverBoostMul) ? rp.roverBoostMul : (Number.isFinite(rp.roverBoost) ? rp.roverBoost : tierBoost);
    return {
      tier,
      top: ROVER_TUNE.top * Math.max(turbo ? 1.35 : 1, rpTop) * ecSpd,
      accel: ROVER_TUNE.accel * Math.max(turbo ? 1.30 : 1, rpAcc) * clamp(ecSpd, 0.7, 1.8),
      boost: Math.max(turbo ? 1.65 : 1.35, rpBoost),
      supernovaDrift: rp.roverDualDrift ?? rp.roverSupernovaDrift ?? (tier >= 2),
      airHop: rp.roverMidAirHop ?? rp.roverAirHop ?? (tier >= 3),
      downslopeBoost: rp.roverSlopeCarve ?? rp.roverDownslopeBoost ?? (tier >= 3),
      boulderCushion: rp.roverGraviton ?? rp.roverBoulderCushion ?? (tier >= 4),
      wakeMagnetR: Number.isFinite(rp.roverWakeMagnet) ? rp.roverWakeMagnet : ((rp.roverGraviton ?? tier >= 4) ? 14.0 : (tier >= 3 ? 7.5 : 0))
    };
  },

  _updateRover(dt, t, input, callbacks) {
    const rv = this.rover, m = rv.model, spec = this.spec;
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const jumpMul = ec?.jumpPower ?? 1;
    const gravScale = ec?.gravityScale ?? 1;
    const tune = this._roverTune();
    if (m.tier !== tune.tier) m.applyUpgrades?.(tune.tier);

    // Tick drift-surge, ventral pulse & stunt reward cooldowns
    if (rv.driftSurgeT > 0) rv.driftSurgeT = Math.max(0, rv.driftSurgeT - dt);
    if (rv.driftRewardCd > 0) rv.driftRewardCd = Math.max(0, rv.driftRewardCd - dt);
    if (rv.stuntCd > 0) rv.stuntCd = Math.max(0, rv.stuntCd - dt);
    if (rv.ventralPulse > 0) rv.ventralPulse = Math.max(0, rv.ventralPulse - dt * 2.4);

    // Steering: stick x turns, stick y throttles. Reverse steers like a car.
    const thr = clamp(input.my, -1, 1);
    rv.steer = damp(rv.steer, clamp(input.mx, -1, 1), 10, dt);
    _RV_FWD.set(Math.sin(rv.heading), 0, Math.cos(rv.heading));
    const preVF = rv.vel.dot(_RV_FWD);
    const speedK = clamp(Math.abs(preVF) / Math.max(1, tune.top), 0, 1);
    const grounded = rv.airT < 0.08;
    if (grounded) rv.heading -= rv.steer * ROVER_TUNE.turn * dt * (0.35 + speedK * 0.9) * Math.sign(preVF || 1);
    else rv.heading -= rv.steer * ROVER_TUNE.turn * 0.35 * dt;

    // Project momentum onto updated heading so hard turns generate true hover-drift slip (vR)
    _RV_NF.set(Math.sin(rv.heading), 0, Math.cos(rv.heading));
    _RV_NR.set(-_RV_NF.z, 0, _RV_NF.x);
    let vF = rv.vel.dot(_RV_NF), vR = rv.vel.dot(_RV_NR);
    const spdPre = Math.hypot(vF, vR);

    // Dual-Stage Diegetic Drift-Charge Mini-Turbo:
    //   Stage 1 (0.72): Golden Drift-Surge (1.52x)
    //   Stage 2 (1.35, Mk.II+): Supernova Drift-Surge (1.85x, white-gold blast!)
    const maxCharge = tune.supernovaDrift ? 1.50 : 1.00;
    const drifting = grounded && Math.abs(vR) > 2.6 && spdPre > 7.5;
    let triggeredSurge = false;
    if (grounded && (rv.driftCharge || 0) >= 0.72 && (vF > 2 || thr > 0.1) && (Math.abs(input.mx) < 0.22 || input.jetpack)) {
      const isSupernova = tune.supernovaDrift && rv.driftCharge >= 1.25;
      triggeredSurge = true;
      rv.driftCharge = 0;
      rv.driftStage = isSupernova ? 2 : 1;
      rv.driftSurgeT = isSupernova ? 1.95 : 1.4;
      vF = Math.max(vF, tune.top * (isSupernova ? 1.62 : 1.32));
      vR *= 0.42; // snap cleanly out of the slide into the straightaway!
      if (typeof audio !== 'undefined') {
        if (isSupernova && typeof audio.overdriveCrack === 'function') audio.overdriveCrack();
        else if (typeof audio.roverDriftSurge === 'function') audio.roverDriftSurge();
        else audio.boost?.();
      }
      // Twin exhaust bursts from left & right rear nozzles
      const burstCols = isSupernova ? [0xffffff, 0x72f4ff, 0xffe048] : [0xffe048, 0xffa62b, 0xffffff];
      for (const sx of [-0.52, 0.52]) {
        _RV_POS.copy(this.pos).addScaledVector(_RV_NF, -1.95).addScaledVector(_RV_NR, sx);
        _RV_POS.y += 1.15;
        this.fx.burst(_RV_POS, { count: isSupernova ? 20 : 14, speed: isSupernova ? 8.2 : 6.5, size: isSupernova ? 0.54 : 0.46, life: 0.56, colors: burstCols });
      }
      if (rv.driftRewardCd <= 0) {
        rv.driftRewardCd = 10.0;
        const rewardAmt = isSupernova ? 5 : 3;
        if (typeof _awardSurfaceCrystals === 'function') _awardSurfaceCrystals(rewardAmt);
        else if (typeof SAVE !== 'undefined') {
          SAVE.crystals = (SAVE.crystals || 0) + rewardAmt;
          if (typeof persistSave === 'function') persistSave();
          if (typeof updateHudReadouts === 'function') updateHudReadouts();
        }
        if (typeof showBanner === 'function') {
          showBanner(isSupernova ? `⚡ <b>Supernova Drift-Surge!</b> +${rewardAmt} ◆` : `⚡ <b>Golden Drift-Surge!</b> +${rewardAmt} ◆`, 2.2);
        }
      }
    } else if (drifting && rv.driftSurgeT <= 0.15) {
      rv.driftCharge = Math.min(maxCharge, (rv.driftCharge || 0) + dt / 0.85);
    } else {
      // Preserve drift charge over small low-G crater hops; decay smoothly when straightening on the ground
      rv.driftCharge = Math.max(0, (rv.driftCharge || 0) - dt * (grounded ? 0.55 : 0.05));
    }

    // Boost (Shift / JET): short burst, stronger with upgraded Turbo nozzles.
    if (input.jetpack && !triggeredSurge && rv.boostT <= 0 && grounded) rv.boostT = 0.9;
    rv.boostT = Math.max(-0.6, rv.boostT - dt);
    const boosting = rv.boostT > 0;
    const surging = rv.driftSurgeT > 0;
    const surgePeak = rv.driftStage >= 2 ? 1.85 : 1.52;
    const surgeMul = surging ? Math.max(surgePeak, boosting ? tune.boost : surgePeak) : (boosting ? tune.boost : 1);
    const top = tune.top * surgeMul;
    if (grounded) {
      const effThr = (surging && thr >= -0.05) ? Math.max(thr, 0.85) : thr;
      const want = effThr * (effThr < 0 ? top * 0.45 : top);
      const accelRate = surging ? (tune.accel / 3.0) : (Math.abs(effThr) > 0.05 ? tune.accel / 6 : 0.9);
      vF = damp(vF, want, accelRate, dt);
      // Drift: grip falls off when steering hard at speed (controlled ~25° arcade power-slide).
      const grip = lerp(ROVER_TUNE.grip, ROVER_TUNE.driftGrip * 1.65, clamp(Math.abs(rv.steer) * speedK * 1.4, 0, 1));
      vR = damp(vR, 0, grip, dt);
    }
    rv.vel.copy(_RV_NF).multiplyScalar(vF).addScaledVector(_RV_NR, vR);
    this.vel.copy(rv.vel);
    const b = ROVER_TUNE.bound;
    this.pos.x = clamp(this.pos.x + rv.vel.x * dt, -b, b);
    this.pos.z = clamp(this.pos.z + rv.vel.z * dt, -b, b);
    const spd = Math.hypot(rv.vel.x, rv.vel.z);
    rv.speed = spd;
    rv.dist += spd * dt;
    if (rv.dist > 60) { callbacks.onToy?.('roverDist', { meters: Math.round(rv.dist) }); rv.dist = 0; }

    // Mk.IV Wide Magnetic Graviton Sample Wake: pulls nearby specimens cleanly into the hover wake!
    if (tune.wakeMagnetR > 0 && Array.isArray(this.samples)) {
      const pullR = tune.wakeMagnetR;
      const pullK = clamp(dt * (tune.tier >= 4 ? 7.5 : 4.8), 0, 1);
      for (const s of this.samples) {
        if (s.taken || !s.mesh) continue;
        const d = s.mesh.position.distanceTo(this.pos);
        if (d < pullR && d > 1.8) {
          _RV_POS.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
          s.mesh.position.lerp(_RV_POS, pullK);
        }
      }
    }

    // Vertical: hover height, low-G jumps, Mk.III mid-air ventral repulsor hop, downslope conversion
    const groundY = this.getHeight(this.pos.x, this.pos.z);
    if (input.jump && grounded) {
      this.velY = spec.jumpVel * 1.15 * jumpMul;
      rv.airT = 0.09;
      rv.airHopUsed = false;
      rv.leapActive = true;
      rv.leapT = 0;
      rv.airX = this.pos.x;
      rv.airZ = this.pos.z;
      rv.peakAirH = 0;
      audio.jump();
      _RV_POS.set(this.pos.x, this.pos.y + 0.3, this.pos.z);
      this.fx.burst(_RV_POS, { count: 12, speed: 4, size: 0.5, life: 0.5, colors: [this._dustColor()], normal: true });
    } else if (input.jump && !grounded && rv.airT > 0.14 && !rv.airHopUsed && tune.airHop) {
      // Mk.III Mid-Air Ventral Repulsor Pulse!
      rv.airHopUsed = true;
      rv.ventralPulse = 1.0;
      this.velY = Math.max(this.velY * 0.35, 0) + spec.jumpVel * 0.94 * jumpMul;
      vF += tune.top * 0.22;
      rv.vel.copy(_RV_NF).multiplyScalar(vF).addScaledVector(_RV_NR, vR);
      this.vel.copy(rv.vel);
      if (typeof audio !== 'undefined') (audio.slingshot ? audio.slingshot() : audio.boost?.());
      _RV_POS.set(this.pos.x, this.pos.y + 0.2, this.pos.z);
      this.fx.burst(_RV_POS, { count: 18, speed: 6.2, size: 0.44, life: 0.55, colors: [0x6ee7ff, 0xffffff, 0xffe048] });
    }
    if (this.updraft > 0) {
      if (!rv.leapActive && grounded) {
        rv.leapActive = true; rv.leapT = 0; rv.airX = this.pos.x; rv.airZ = this.pos.z; rv.peakAirH = 0;
      }
      this.velY = Math.max(this.velY, this.updraft);
    }
    this.velY -= spec.gravity * gravScale * dt;
    const preY = this.velY;
    this.pos.y += this.velY * dt;
    if (this.pos.y <= groundY) {
      const landedAirT = Math.max(rv.leapT || 0, rv.airT || 0);
      if (landedAirT > 0.35 && preY < -6) { this._land(-preY, rv.peakAirH || 0); rv.spin = 0; }
      this.pos.y = groundY;
      rv.airHopUsed = false;

      // Mk.III+ Downslope Momentum Conversion: landing onto a downhill slope converts drop energy into forward surge!
      const ahead = this.getHeight(this.pos.x + _RV_NF.x * 1.5, this.pos.z + _RV_NF.z * 1.5);
      const slopeDelta = ahead - groundY;
      if (tune.downslopeBoost && landedAirT > 0.28 && preY < -4.0 && slopeDelta < -0.10) {
        const bonus = clamp((-preY) * (-slopeDelta) * 1.45, 3.0, tune.top * 0.48);
        vF += bonus;
        rv.vel.copy(_RV_NF).multiplyScalar(vF).addScaledVector(_RV_NR, vR);
        this.vel.copy(rv.vel);
        rv.driftSurgeT = Math.max(rv.driftSurgeT, 0.72);
        rv.ventralPulse = Math.max(rv.ventralPulse, 0.75);
        _RV_POS.set(this.pos.x, groundY + 0.35, this.pos.z);
        this.fx.burst(_RV_POS, { count: 14, speed: 5.8, size: 0.40, life: 0.55, colors: [0x6ee7ff, 0xffd85e, 0xffffff] });
        audio?.slingshot?.();
      }

      // Low-G Rover Air-Time Stunt payoff on clean touchdown
      if (rv.leapActive) {
        const leapT = rv.leapT;
        const leapDist = Math.hypot(this.pos.x - rv.airX, this.pos.z - rv.airZ);
        const peakH = rv.peakAirH;
        rv.leapActive = false;
        rv.leapT = 0;
        rv.peakAirH = 0;
        if ((leapT >= 1.7 || leapDist >= 22) && peakH >= 0.8 && rv.stuntCd <= 0) {
          rv.stuntCd = 12.0;
          const dustCol = this._dustColor();
          const ringN = 18;
          for (let i = 0; i < ringN; i++) {
            const a = (i / ringN) * Math.PI * 2;
            _RV_POS.set(this.pos.x + Math.cos(a) * 0.9, groundY + 0.18, this.pos.z + Math.sin(a) * 0.9);
            _RV_VEL.set(Math.cos(a) * 6.5, 1.3 + Math.random() * 1.4, Math.sin(a) * 6.5);
            this.fx.spawn(_RV_POS, { color: dustCol, size: 0.56, life: 0.95, normal: true, opacity: 0.62, drag: 1.8, vel: _RV_VEL });
          }
          _RV_POS.set(this.pos.x, groundY + 0.4, this.pos.z);
          this.fx.burst(_RV_POS, { count: 16, speed: 6.2, size: 0.42, life: 0.72, colors: [0xffd85e, m.glowCol, 0xffffff] });
          audio?.crystal?.(true);
          if (typeof _awardSurfaceCrystals === 'function') _awardSurfaceCrystals(4);
          else if (typeof SAVE !== 'undefined') {
            SAVE.crystals = (SAVE.crystals || 0) + 4;
            if (typeof persistSave === 'function') persistSave();
            if (typeof updateHudReadouts === 'function') updateHudReadouts();
          }
          const gBase = (typeof REAL_G_EARTH !== 'undefined' && REAL_G_EARTH[this.bodyId]) ? REAL_G_EARTH[this.bodyId] : (spec.gravity / 18.0);
          const gEff = gBase * gravScale;
          const gStr = gEff < 0.01 ? gEff.toFixed(4) : gEff < 0.1 ? gEff.toFixed(3) : gEff.toFixed(2);
          if (typeof showBanner === 'function') {
            showBanner(`🚗 <b>Low-G Rover Jump:</b> ${leapT.toFixed(1)}s · ${Math.round(leapDist)} m leap in ${gStr}g! (+4 ◆)`, 3.2);
          }
        }
      }
      const slopeV = (slopeDelta / 1.5) * vF;
      this.velY = Math.max(0, slopeV * (tune.boulderCushion ? 0.92 : 0.85)); // crest launch keeps upward momentum
      rv.airT = 0;
    } else if (this.pos.y < groundY + 0.35 && this.velY < 2 && !rv.leapActive) {
      rv.airT = 0;
    } else {
      rv.airT += dt;
      const hAbove = this.pos.y - groundY;
      if (!rv.leapActive && hAbove > 0.45) {
        rv.leapActive = true;
        rv.leapT = 0;
        rv.airX = this.pos.x;
        rv.airZ = this.pos.z;
        rv.peakAirH = hAbove;
      }
      if (rv.leapActive) {
        rv.leapT += dt;
        if (hAbove > rv.peakAirH) rv.peakAirH = hAbove;
      }
    }
    const maxAirCeil = groundY + 30 * Math.max(1, jumpMul);
    if (this.pos.y > maxAirCeil) { this.pos.y = maxAirCeil; this.velY = Math.min(0, this.velY); }
    this.grounded = rv.airT < 0.08;

    // Model: hover bob, Mk.IV boulder graviton cushion, terrain pitch / roll, bank into turns
    const baseHoverH = tune.boulderCushion ? 0.78 : 0.55;
    const hb = baseHoverH + Math.sin(t * 6) * (tune.boulderCushion ? 0.065 : 0.05);
    const targetModelY = this.pos.y + hb;
    rv.hoverCushion = tune.boulderCushion
      ? damp(rv.hoverCushion || targetModelY, targetModelY, 9.5, dt)
      : targetModelY;
    m.root.position.set(this.pos.x, Math.max(this.pos.y + 0.48, rv.hoverCushion), this.pos.z);
    m.root.rotation.set(0, rv.heading, 0);
    const hF = this.getHeight(this.pos.x + _RV_NF.x * 1.4, this.pos.z + _RV_NF.z * 1.4) - this.getHeight(this.pos.x - _RV_NF.x * 1.4, this.pos.z - _RV_NF.z * 1.4);
    const hR = this.getHeight(this.pos.x + _RV_NR.x * 1.1, this.pos.z + _RV_NR.z * 1.1) - this.getHeight(this.pos.x - _RV_NR.x * 1.1, this.pos.z - _RV_NR.z * 1.1);
    const tiltDamp = tune.boulderCushion ? 0.52 : 0.72;
    const pitchGoal = grounded ? clamp(-Math.atan2(hF, 2.8) * tiltDamp, -0.34, 0.34) : clamp(-this.velY * 0.028, -0.36, 0.36);
    const rollGoal = clamp((grounded ? Math.atan2(hR, 2.2) * (tiltDamp - 0.06) : 0) + rv.steer * speedK * 0.18 + clamp(vR * 0.025, -0.16, 0.16), -0.36, 0.36);
    m.body.rotation.x = damp(m.body.rotation.x, pitchGoal, 6.2, dt);
    m.body.rotation.z = damp(m.body.rotation.z, rollGoal, 6.2, dt);

    // Diegetic hover-pod emissive glow shift: cyan -> amber -> molten gold -> Supernova White!
    const charge = rv.driftCharge || 0;
    const surgeK = clamp((rv.driftSurgeT || 0) / (rv.driftStage >= 2 ? 1.95 : 1.4), 0, 1);
    _RV_COL_BASE.setHex(m.glowCol);
    if (surgeK > 0) {
      const shimmer = 0.5 + 0.5 * Math.sin(t * 28);
      if (rv.driftStage >= 2) {
        _RV_COL_CUR.copy(_RV_COL_SUPERNOVA).lerp(_RV_COL_GOLD, shimmer * 0.35);
      } else {
        _RV_COL_CUR.copy(_RV_COL_GOLD).lerp(_RV_COL_HOT, shimmer * 0.55);
      }
      if (surgeK < 0.35) _RV_COL_CUR.lerp(_RV_COL_BASE, 1 - surgeK / 0.35);
    } else if (charge > 0.02) {
      if (charge < 0.55) {
        const u = charge / 0.55;
        _RV_COL_CUR.copy(_RV_COL_BASE).lerp(_RV_COL_CYAN, clamp(charge * 4, 0, 0.5)).lerp(_RV_COL_AMBER, u);
      } else if (charge < 1.0) {
        const u = (charge - 0.55) / 0.45;
        _RV_COL_CUR.copy(_RV_COL_AMBER).lerp(_RV_COL_GOLD, u);
        if (charge >= 0.72) _RV_COL_CUR.lerp(_RV_COL_HOT, 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 22)));
      } else {
        // Stage 2 Supernova White charge!
        const u = clamp((charge - 1.0) / 0.35, 0, 1);
        _RV_COL_CUR.copy(_RV_COL_GOLD).lerp(_RV_COL_SUPERNOVA, u);
        if (charge >= 1.25) _RV_COL_CUR.lerp(_RV_COL_CYAN, 0.25 * (0.5 + 0.5 * Math.sin(t * 32)));
      }
    } else {
      _RV_COL_CUR.copy(_RV_COL_BASE);
    }
    if (m.padGlow) m.padGlow.color.copy(_RV_COL_CUR);
    if (m.glowM) m.glowM.color.copy(_RV_COL_CUR);
    if (m.plumeM?.uniforms?.uColor) {
      m.plumeM.uniforms.uColor.value.copy(_RV_COL_CUR);
      if (m.plumeM.uniforms.uBoost) m.plumeM.uniforms.uBoost.value = (surging || boosting) ? 1.0 : clamp(charge * 0.65, 0, 1);
    }

    const padA = grounded ? 0.45 + 0.25 * Math.abs(thr) + (boosting ? 0.25 : 0) + (surging ? 0.35 : charge * 0.30) + Math.sin(t * 9) * 0.08 : 0.9;
    m.pads[0].material.opacity = clamp(padA, 0, 1); // shared by all 4 pads
    const fwdSpd = Math.abs(vF);
    const magAlpha = 1.0 + (surging ? 0.75 : clamp(charge * 0.65, 0, 0.85));
    for (const pd of m.pods) {
      pd.mag.rotation.z = t * (4.5 + fwdSpd * 0.22 + (surging ? 6.0 : charge * 3.5)) * pd.side;
      if (pd.mag.material?.uniforms?.uColor) pd.mag.material.uniforms.uColor.value.copy(_RV_COL_CUR);
      if (pd.mag.material?.uniforms?.uAlpha) pd.mag.material.uniforms.uAlpha.value = magAlpha;
      pd.pod.rotation.x = clamp(vF * 0.012, -0.25, 0.32) + (boosting || surging ? 0.22 : 0);
      pd.pod.rotation.y = pd.front ? -rv.steer * 0.35 : 0;
    }
    if (m.ventralRing?.material?.uniforms?.uAlpha) {
      m.ventralRing.material.uniforms.uAlpha.value = 0.25 + (rv.ventralPulse || 0) * 1.65;
      m.ventralRing.scale.setScalar(0.76 + (rv.ventralPulse || 0) * 0.42);
    }
    if (m.lidarMast) m.lidarMast.rotation.y = t * (tune.tier >= 4 ? 4.4 : 1.8);
    if (m.gravitonRings) {
      for (const gr of m.gravitonRings) {
        if (gr.grp.visible) {
          gr.outer.rotation.z = t * (3.6 + fwdSpd * 0.14) * gr.side;
          gr.inner.rotation.z = -t * (5.2 + fwdSpd * 0.18) * gr.side;
        }
      }
    }
    m.radar.rotation.y = t * 1.8;
    const thrK = Math.max(0, thr);
    const plumeLen = surging ? (rv.driftStage >= 2 ? 2.55 : 2.15) : boosting ? 1.6 : 0.08 + thrK * 0.8;
    const plumeW = surging ? (rv.driftStage >= 2 ? 0.34 : 0.28) : boosting ? 0.22 : 0.06 + thrK * 0.1;
    for (const p of m.plumes) { p.visible = surging || boosting || thrK > 0.05; p.scale.set(plumeW, plumeW, plumeLen * (0.9 + Math.sin(t * 40) * 0.1)); }
    m.pool.position.set(this.pos.x + _RV_NF.x * 5.5, groundY + 0.08, this.pos.z + _RV_NF.z * 5.5);
    m.pool.rotation.z = -rv.heading;
    m.shadow.visible = true;
    m.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
    m.shadow.rotation.z = -rv.heading;
    m.shadow.material.opacity = clamp(1 - (this.pos.y - groundY) * 0.06, 0.15, 1);

    // Pooled 28-mote surface dust/ice wake ring-buffer behind rear thrusters (proportional to speed & Drift-Surge!)
    const wake = this._ensureRoverWake();
    const altNow = this.pos.y - groundY;
    if (wake && altNow < 2.8 && (spd > 2.2 || surging || boosting)) {
      const spdFrac = clamp(spd / Math.max(1, tune.top), 0, 1.5);
      const surgeMul = surging ? (rv.driftStage >= 2 ? 2.4 : 1.95) : (boosting ? 1.55 : (drifting ? 1.45 : 1.0));
      const emitRate = (7.0 + spdFrac * 18.0) * surgeMul * (1.0 - clamp(altNow / 3.2, 0, 0.85));
      this._roverWakeAcc = (this._roverWakeAcc || 0) + dt * emitRate;
      const icyBody = this.bodyId === 'europa' || this.bodyId === 'enceladus' || this.bodyId === 'triton'
        || this.bodyId === 'pluto' || this.bodyId === 'haumea' || this.bodyId === 'eris';
      _RV_WAKE_COL.setHex(this._dustColor());
      if (icyBody) _RV_WAKE_COL.lerp(_RV_COL_SUPERNOVA, 0.28);
      if (surging) {
        _RV_WAKE_COL.lerp(rv.driftStage >= 2 ? _RV_COL_CYAN : _RV_COL_GOLD, 0.42);
      } else if (drifting && charge > 0.3) {
        _RV_WAKE_COL.lerp(_RV_COL_AMBER, 0.26);
      }
      let emits = 0;
      while (this._roverWakeAcc >= 1.0 && emits < 3) {
        this._roverWakeAcc -= 1.0;
        emits++;
        this._roverWakeSide = -(this._roverWakeSide || 1);
        const side = this._roverWakeSide;
        const jx = (Math.random() - 0.5) * 0.42;
        const jz = (Math.random() - 0.5) * 0.42;
        const wx = this.pos.x - _RV_NF.x * 1.78 + _RV_NR.x * side * 0.86 + jx;
        const wz = this.pos.z - _RV_NF.z * 1.78 + _RV_NR.z * side * 0.86 + jz;
        const wy = Math.max(groundY + 0.16, this.pos.y + 0.20);
        const kickBack = 2.6 + spdFrac * 5.2 + (surging ? 4.2 : 0);
        const spread = side * (1.15 + Math.random() * 1.45) + (drifting ? vR * 0.22 : 0);
        const vx = -_RV_NF.x * kickBack + _RV_NR.x * spread;
        const vz = -_RV_NF.z * kickBack + _RV_NR.z * spread;
        const vy = 0.85 + Math.random() * (1.25 + (icyBody ? 0.45 : 0)) + (surging ? 0.65 : 0);
        const sc = (0.72 + spdFrac * 0.65 + (surging ? 0.35 : 0)) * (0.82 + Math.random() * 0.38);
        const lf = (icyBody ? 0.86 : 0.72) + Math.random() * 0.28;
        wake.emit(wx, wy, wz, vx, vy, vz, sc, lf, _RV_WAKE_COL.r, _RV_WAKE_COL.g, _RV_WAKE_COL.b);
      }
    }

    // Dust plumes from the hover pads; drift-charge sparks & golden/supernova surge exhaust!
    if (grounded && spd > 3 && Math.random() < clamp(spd / 18, 0.2, 0.95)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      _RV_POS.copy(this.pos).addScaledVector(_RV_NF, -1.4).addScaledVector(_RV_NR, side * 1.1);
      _RV_POS.y = groundY + 0.25;
      _RV_VEL.set(-rv.vel.x * 0.15 + (Math.random() - 0.5) * 2, 1.2 + Math.random() * 1.5, -rv.vel.z * 0.15 + (Math.random() - 0.5) * 2);
      this.fx.spawn(_RV_POS, { color: this._dustColor(), size: 0.55 + spd * 0.025, life: 0.8, normal: true, opacity: 0.42, drag: 1.8, vel: _RV_VEL });
    }
    // Diegetic Drift-Charge sparks shooting from outer hover pods
    if (drifting && charge > 0.08 && Math.random() < (0.35 + Math.min(1, charge) * 0.6)) {
      const slideSide = vR >= 0 ? 1 : -1;
      const podZ = Math.random() < 0.65 ? -1.05 : 1.05;
      _RV_POS.copy(this.pos).addScaledVector(_RV_NF, podZ).addScaledVector(_RV_NR, slideSide * 1.32);
      _RV_POS.y = groundY + 0.48;
      _RV_VEL.set(
        -rv.vel.x * 0.35 + _RV_NR.x * slideSide * (2.5 + Math.random() * 2.5),
        1.1 + Math.random() * 2.0,
        -rv.vel.z * 0.35 + _RV_NR.z * slideSide * (2.5 + Math.random() * 2.5)
      );
      const sparkCol = charge >= 1.25
        ? (Math.random() < 0.65 ? 0xffffff : 0x72f4ff)
        : (charge >= 0.72 ? (Math.random() < 0.55 ? 0xffe455 : 0xffffff) : (charge > 0.35 ? 0xffa638 : 0x62f5ff));
      this.fx.spawn(_RV_POS, { color: sparkCol, size: 0.34 + Math.min(1.2, charge) * 0.24, life: 0.32 + Math.min(1.2, charge) * 0.14, drag: 1.4, vel: _RV_VEL });
    }
    // Thruster sparkles: light trickle when cruising, turbo stream, golden/supernova roar on Drift-Surge.
    if (Math.random() < (surging ? 0.96 : boosting ? 0.85 : clamp(spd / 30, 0.08, 0.4))) {
      const side = Math.random() < 0.5 ? -0.5 : 0.5;
      _RV_POS.copy(this.pos).addScaledVector(_RV_NF, -2.0).addScaledVector(_RV_NR, side);
      _RV_POS.y += 1.3;
      const push = surging ? (rv.driftStage >= 2 ? -18 : -14) : boosting ? -10 : -4;
      _RV_VEL.set(_RV_NF.x * push + (Math.random() - 0.5) * 1.8, Math.random() * 1.4, _RV_NF.z * push + (Math.random() - 0.5) * 1.8);
      const spCol = surging
        ? (rv.driftStage >= 2 ? (Math.random() < 0.55 ? 0xffffff : 0x72f4ff) : (Math.random() < 0.65 ? 0xffe048 : (Math.random() < 0.5 ? 0xffa22b : 0xffffff)))
        : (Math.random() < 0.6 ? m.glowCol : 0xffffff);
      this.fx.spawn(_RV_POS, { color: spCol, size: surging ? 0.54 : boosting ? 0.45 : 0.3, life: surging ? 0.46 : boosting ? 0.4 : 0.3, vel: _RV_VEL });
    }

    // Astronaut rides in the open cockpit seat.
    _RV_SEAT_TMP.copy(ROVER_SEAT).applyEuler(m.body.rotation).applyAxisAngle(UP_AXIS, rv.heading);
    this.astronaut.root.position.copy(m.root.position).add(_RV_SEAT_TMP);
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
