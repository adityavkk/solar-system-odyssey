// ============================================================================
// 15-v5-cockpit-ride.js — True 3D Interactive Spacecraft Cockpit Interior +
// Guided Scenic Grand Tour Ride-Along Mode (15 stops across Sol System).
// Keeps upper-center 72%+ of windshield wide open; every interior vertex sits
// strictly inside local z in [-0.55, -2.6] (never clips camera.near = 0.25).
// ============================================================================

const _cpUpY = new THREE.Vector3(0, 1, 0);

function _cpMesh(parent, geo, mat, pos, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  m.frustumCulled = false;
  if (parent) parent.add(m);
  return m;
}
const _cpBox = (parent, s, pos, mat, rot) => _cpMesh(parent, new THREE.BoxGeometry(s[0], s[1], s[2]), mat, pos, rot);
function _cpStrut(parent, p0, p1, r0, r1, mat, segs = 6) {
  const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), segs), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_cpUpY, d.normalize());
  m.frustumCulled = false;
  parent.add(m);
  return m;
}
const _cpHex = (hex, fb = '#6ee7ff') => (typeof hex === 'number' && isFinite(hex)) ? '#' + (hex & 0xffffff).toString(16).padStart(6, '0') : fb;

// ============================================================================
// 1. CockpitRig — First-Person 3D Armored Spacecraft Bridge Interior
// ============================================================================
class CockpitRig {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'cockpit-rig';
    this.root.visible = false;
    this.headYaw = this.headPitch = this.curYaw = this.curPitch = this.lookIdle = 0;
    this._wasVisible = false;
    this._mfdTimer = 0;
    this._stickPitch = this._stickBank = this._orbitBlend = this._orbitYaw = 0;
    this._throttleVal = 0.15;
    this._shipQuat = new THREE.Quaternion();
    this._orbQuat = new THREE.Quaternion();
    this._pitchQuat = new THREE.Quaternion();
    this._headQuat = new THREE.Quaternion();
    this._headEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._bob = new THREE.Vector3();
    this._orbPos = new THREE.Vector3();
    this._leds = [];
    this._mfds = {};
    this._buildMaterials();
    this._buildHullAndCanopy();
    this._buildOverheadConsole();
    this._buildMfds();
    this._buildHotas();
    this._buildGlassGlints();
    this.updateSuitColor(typeof SAVE !== 'undefined' ? SAVE.look : null);
  }

  _buildMaterials() {
    this._matArmor = sciFiMat(0x162235, { roughness: 0.36, metalness: 0.52, emissive: 0x0a1626, emissiveIntensity: 0.48, rimColor: 0x5ccdf7, rimStrength: 0.45, env: 0.24 });
    this._matTrim  = sciFiMat(0x283a54, { roughness: 0.26, metalness: 0.72, emissive: 0x0f1f34, emissiveIntensity: 0.40, rimColor: 0x8be2ff, rimStrength: 0.52, env: 0.34 });
    this._matPad   = sciFiMat(0x101724, { roughness: 0.78, metalness: 0.12, emissive: 0x070d17, emissiveIntensity: 0.42, rimColor: 0x3b6088, rimStrength: 0.18 });
    this._matGrip  = sciFiMat(0x1b2432, { roughness: 0.54, metalness: 0.32, emissive: 0x0c1420, emissiveIntensity: 0.44, rimColor: 0x70d8ff, rimStrength: 0.35 });
    this._matBezel = sciFiMat(0x0d1522, { roughness: 0.32, metalness: 0.65, emissive: 0x06101c, emissiveIntensity: 0.55, rimColor: 0x4fc4f0, rimStrength: 0.32 });
    this._matSuit  = sciFiMat(0xf4f7fc, { roughness: 0.38, metalness: 0.22, emissive: 0x203044, emissiveIntensity: 0.28, rimColor: 0x99e8ff, rimStrength: 0.42, unique: true });
    this._matCyan     = new THREE.MeshBasicMaterial({ color: 0x5be4ff, transparent: true, opacity: 0.85, fog: false });
    this._matCyanSoft = new THREE.MeshBasicMaterial({ color: 0x5be4ff, transparent: true, opacity: 0.52, fog: false });
    this._matAmber    = new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.84, fog: false });
  }

  _buildHullAndCanopy() {
    const r = this.root, A = this._matArmor, T = this._matTrim, P = this._matPad;
    // Lower dashboard deck, HOTAS console tray, glare shield hood & sloped exterior nose cowl
    _cpBox(r, [1.88, 0.30, 0.52], [0, -0.71, -1.38], A);
    _cpBox(r, [1.56, 0.08, 0.42], [0, -0.67, -0.96], P);
    _cpBox(r, [0.46, 0.024, 0.36], [0, -0.625, -0.98], T);
    _cpBox(r, [0.76, 0.036, 0.20], [0, -0.354, -1.46], A, [-0.05, 0, 0]);
    _cpBox(r, [0.74, 0.008, 0.012], [0, -0.332, -1.36], this._matCyan);
    _cpBox(r, [1.14, 0.055, 0.54], [0, -0.72, -2.06], A, [-0.18, 0, 0]);

    for (const s of [-1, 1]) {
      // Angled glare-shield wings, side sills, armrests & exterior sensor strakes
      _cpBox(r, [0.60, 0.036, 0.20], [s * 0.58, -0.342, -1.39], A, [-0.04, -s * 0.27, s * 0.02]);
      _cpBox(r, [0.54, 0.008, 0.012], [s * 0.57, -0.320, -1.29], this._matCyan, [0, -s * 0.27, s * 0.02]);
      _cpBox(r, [0.22, 0.072, 0.72], [s * 1.18, -0.468, -1.07], A, [0, s * 0.44, -s * 0.08]);
      _cpBox(r, [0.014, 0.009, 0.66], [s * 1.09, -0.430, -1.06], this._matCyanSoft, [0, s * 0.44, 0]);
      _cpBox(r, [0.14, 0.38, 0.68], [s * 1.26, -0.67, -1.03], P, [0, s * 0.44, 0]);
      _cpBox(r, [0.17, 0.07, 0.42], [s * 0.80, -0.60, -0.84], A, [0, s * 0.12, 0]);
      _cpMesh(r, new THREE.CapsuleGeometry(0.030, 0.32, 4, 8), P, [s * 0.80, -0.555, -0.84], [Math.PI / 2, 0, -s * 0.12]);
      _cpBox(r, [0.012, 0.008, 0.28], [s * 0.715, -0.572, -0.85], this._matAmber, [0, s * 0.12, 0]);
      _cpBox(r, [0.055, 0.040, 0.50], [s * 0.42, -0.67, -2.04], T, [-0.16, -s * 0.06, 0]);
      // Twin swept armored A-pillars + inner bevel + fine cyan piping + gussets
      const pBase = [s * 0.90, -0.45, -1.44], pTop = [s * 0.78, 0.59, -1.20];
      _cpStrut(r, pBase, pTop, 0.036, 0.029, A, 6);
      _cpStrut(r, [s * 0.875, -0.44, -1.40], [s * 0.758, 0.58, -1.17], 0.013, 0.011, T, 6);
      _cpStrut(r, [s * 0.862, -0.40, -1.39], [s * 0.748, 0.55, -1.17], 0.004, 0.0036, this._matCyanSoft, 5);
      _cpStrut(r, [s * 0.81, -0.43, -1.42], [s * 0.88, -0.29, -1.40], 0.016, 0.012, T, 6);
      _cpStrut(r, [s * 0.68, 0.59, -1.21], [s * 0.79, 0.49, -1.22], 0.014, 0.011, T, 6);
      // Outer panoramic side-window armored ribs & header rails (visible when looking left/right)
      const oBase = [s * 1.48, -0.48, -0.80], oTop = [s * 1.20, 0.59, -0.87];
      _cpStrut(r, oBase, oTop, 0.038, 0.030, A, 6);
      _cpStrut(r, pTop, oTop, 0.031, 0.028, A, 6);
      _cpStrut(r, [s * 0.78, 0.575, -1.17], [s * 1.17, 0.575, -0.88], 0.004, 0.004, this._matCyanSoft, 5);
    }
  }

  _buildOverheadConsole() {
    const r = this.root, A = this._matArmor, T = this._matTrim;
    _cpBox(r, [1.62, 0.082, 0.22], [0, 0.608, -1.21], A, [-0.16, 0, 0]);
    _cpBox(r, [1.28, 0.007, 0.010], [0, 0.564, -1.12], this._matCyan);
    for (const s of [-1, 1]) _cpBox(r, [0.30, 0.068, 0.16], [s * 0.70, 0.594, -1.19], T, [-0.14, 0, -s * 0.12]);

    const ov = new THREE.Group();
    ov.position.set(0, 0.68, -1.02); ov.rotation.x = 0.40;
    r.add(ov);
    _cpBox(ov, [0.96, 0.11, 0.30], [0, 0.02, 0], A);
    _cpBox(ov, [0.88, 0.014, 0.23], [0, -0.036, 0.005], this._matBezel);
    _cpBox(ov, [0.84, 0.006, 0.008], [0, -0.044, -0.095], this._matAmber);

    const pal = [0x5be4ff, 0x3ef0a0, 0xffc857];
    const ledGeo = new THREE.BoxGeometry(0.024, 0.009, 0.014);
    for (let i = 0; i < 12; i++) {
      const col = pal[i % 3], row = i < 6 ? 0 : 1;
      const mat = new THREE.MeshBasicMaterial({ color: col, fog: false });
      _cpMesh(ov, ledGeo, mat, [((i % 6) - 2.5) * 0.125 + (row ? 0.025 : -0.025), -0.045, row ? 0.005 : -0.055]);
      this._leds.push({ mat, base: new THREE.Color(col), phase: i * 1.17, rate: 1.4 + (i % 4) * 1.15, blink: i % 3 === 2 });
    }
    const togGeo = new THREE.CylinderGeometry(0.0045, 0.006, 0.028, 6);
    for (let i = 0; i < 10; i++) _cpMesh(ov, togGeo, i === 9 ? this._matAmber : T, [(i - 4.5) * 0.078, -0.052, 0.068], [i % 2 ? -0.34 : 0.34, 0, 0]);
  }

  _buildMfds() {
    const specs = [
      { key: 'left',   pos: [-0.440, -0.448, -1.27], rot: [-0.14,  0.27, 0], w: 0.340, h: 0.178 },
      { key: 'center', pos: [ 0.000, -0.456, -1.33], rot: [-0.15,  0.00, 0], w: 0.354, h: 0.182 },
      { key: 'right',  pos: [ 0.440, -0.448, -1.27], rot: [-0.14, -0.27, 0], w: 0.340, h: 0.178 }
    ];
    for (const sp of specs) {
      const grp = new THREE.Group();
      grp.position.set(...sp.pos); grp.rotation.set(...sp.rot);
      this.root.add(grp);
      _cpBox(grp, [sp.w + 0.034, sp.h + 0.030, 0.026], [0, 0, -0.015], this._matBezel);
      _cpBox(grp, [sp.w + 0.020, 0.006, 0.008], [0, sp.h * 0.5 + 0.010, 0.001], this._matCyanSoft);
      for (let b = -2; b <= 2; b++) _cpBox(grp, [0.022, 0.005, 0.006], [b * 0.056, -sp.h * 0.5 - 0.010, 0.001], this._matTrim);
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 144;
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.colorSpace = THREE.SRGBColorSpace;
      _cpMesh(grp, new THREE.PlaneGeometry(sp.w, sp.h), new THREE.MeshBasicMaterial({ map: tex, fog: false }), [0, 0, 0.001]);
      this._mfds[sp.key] = { canvas, ctx: canvas.getContext('2d'), tex };
    }
  }

  _buildHotas() {
    const r = this.root, T = this._matTrim, G = this._matGrip;
    // Center-right animated HOTAS Flight Stick + warm cyan/amber instrument glow plate
    const sBase = new THREE.Group(); sBase.position.set(0.215, -0.600, -0.96); r.add(sBase);
    _cpMesh(sBase, new THREE.RingGeometry(0.044, 0.068, 24), new THREE.MeshBasicMaterial({ color: 0x5be4ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, fog: false }), [0, -0.008, 0], [-Math.PI / 2, 0, 0]);
    _cpMesh(sBase, new THREE.CircleGeometry(0.044, 18), new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.16, fog: false }), [0, -0.009, 0], [-Math.PI / 2, 0, 0]);
    _cpMesh(sBase, new THREE.CylinderGeometry(0.022, 0.044, 0.040, 12), this._matPad, [0, 0.012, 0]);
    this._stickPivot = new THREE.Group(); this._stickPivot.position.set(0, 0.022, 0); sBase.add(this._stickPivot);
    _cpMesh(this._stickPivot, new THREE.TorusGeometry(0.024, 0.007, 8, 18), this._matSuit, [0, 0.016, 0], [Math.PI / 2, 0, 0]);
    _cpMesh(this._stickPivot, new THREE.CapsuleGeometry(0.018, 0.120, 5, 10), G, [0, 0.098, -0.008], [-0.14, 0, 0]);
    _cpBox(this._stickPivot, [0.046, 0.036, 0.040], [0, 0.170, -0.018], T, [0.18, 0, 0]);
    _cpBox(this._stickPivot, [0.014, 0.012, 0.014], [-0.008, 0.191, -0.014], this._matAmber);
    _cpBox(this._stickPivot, [0.012, 0.008, 0.012], [0.011, 0.190, -0.014], this._matCyan);
    _cpBox(this._stickPivot, [0.009, 0.032, 0.014], [0, 0.128, -0.030], this._matAmber, [0.22, 0, 0]);

    // Left-side animated Dual Throttle Lever Quadrant
    const tBase = new THREE.Group(); tBase.position.set(-0.49, -0.585, -0.95); r.add(tBase);
    _cpBox(tBase, [0.15, 0.044, 0.22], [0, 0, 0], this._matBezel);
    _cpBox(tBase, [0.010, 0.005, 0.18], [0.064, 0.024, 0], this._matAmber);
    _cpBox(tBase, [0.010, 0.005, 0.18], [-0.064, 0.024, 0], this._matCyanSoft);
    _cpBox(tBase, [0.092, 0.014, 0.024], [0, 0.024, 0.088], this._matSuit);
    this._throttleGroup = new THREE.Group(); this._throttleGroup.position.set(0, 0.018, 0.02); tBase.add(this._throttleGroup);
    for (const s of [-1, 1]) {
      _cpBox(this._throttleGroup, [0.016, 0.136, 0.024], [s * 0.033, 0.070, 0], T, [-0.14, 0, 0]);
      _cpMesh(this._throttleGroup, new THREE.CylinderGeometry(0.016, 0.017, 0.056, 10), G, [s * 0.033, 0.138, -0.014], [0, 0, Math.PI / 2]);
    }
    _cpBox(this._throttleGroup, [0.086, 0.007, 0.009], [0, 0.155, -0.018], this._matCyan);
  }

  _buildGlassGlints() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xa6ecff, transparent: true, opacity: 0.036, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (const s of [-1, 1]) _cpMesh(this.root, new THREE.PlaneGeometry(0.088, 0.78), mat, [s * 0.76, 0.10, -1.30], [0.08, -s * 0.18, s * 0.16]);
    _cpMesh(this.root, new THREE.PlaneGeometry(0.86, 0.042), mat, [-0.18, 0.52, -1.21], [-0.22, 0, 0.04]);
  }

  updateSuitColor(look) {
    if (!this._matSuit) return;
    const L = typeof resolveLook === 'function' ? resolveLook(look || (typeof DEFAULT_LOOK !== 'undefined' ? DEFAULT_LOOK : {})) : null;
    const hex = L?.suit?.color ?? 0xf4f7fc;
    this._matSuit.uniforms.uColor.value.setHex(hex);
    this._matSuit.uniforms.uEmissive.value.setHex(hex).multiplyScalar(0.18);
  }
  addLook(dx, dy) {
    this.headYaw = clamp(this.headYaw - dx * 0.0056, -1.28, 1.28);
    this.headPitch = clamp(this.headPitch - dy * 0.0046, -0.38, 0.72);
    this.lookIdle = 0;
  }
  centerLook() { this.headYaw = 0; this.headPitch = 0; this.lookIdle = 0; }
  attachToScene(targetScene) {
    if (!targetScene || this.root.parent === targetScene) return;
    if (this.root.parent) this.root.parent.remove(this.root);
    targetScene.add(this.root);
  }
  hide() { this.root.visible = false; this._wasVisible = false; }

  syncCamera(camera, dt, t, info = {}) {
    const step = clamp(dt || 0.016, 0.001, 0.1);
    const first = !this._wasVisible;
    this._wasVisible = this.root.visible = true;
    this._shipQuat.copy(camera.quaternion);

    // During orbital flyby, gently swivel bridge yaw toward orbited world so it fills the windshield
    const wRef = info.world || (typeof world !== 'undefined' ? world : null);
    const orbOk = typeof orbitPilot !== 'undefined' && orbitPilot.active && !info.warpStage && !info.isLaunch &&
      wRef && typeof signatures !== 'undefined' && orbitPilot.getCenter(wRef, signatures, this._orbPos);
    if (orbOk) {
      this._fwd.set(0, 0, -1).applyQuaternion(this._shipQuat);
      const odx = this._orbPos.x - camera.position.x;
      const ody = this._orbPos.y - camera.position.y;
      const odz = this._orbPos.z - camera.position.z;
      let da = Math.atan2(odx, odz) + 0.06 - Math.atan2(this._fwd.x, this._fwd.z);
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const curPitch = Math.asin(clamp(this._fwd.y, -1, 1));
      const elToTarget = Math.atan2(ody, Math.max(0.01, Math.hypot(odx, odz)));
      // Pitch slightly below target elevation (-0.06 rad) so both giant worlds & snug spacecraft sit squarely
      // in the open upper-center windshield above the -13.7° dashboard glare shield!
      const targetPitch = clamp(elToTarget - 0.06 - curPitch, -0.62, 0.42);
      this._orbitBlend = first ? 1 : damp(this._orbitBlend, 1, 3.8, step);
      let yawErr = da - this._orbitYaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      this._orbitYaw = first ? da : this._orbitYaw + yawErr * (1 - Math.exp(-6.2 * step));
      this._orbitPitch = first ? targetPitch : damp(this._orbitPitch || 0, targetPitch, 5.0, step);
    } else {
      this._orbitBlend = first ? 0 : damp(this._orbitBlend, 0, 5.0, step);
      this._orbitYaw = first ? 0 : damp(this._orbitYaw, 0, 5.0, step);
      this._orbitPitch = first ? 0 : damp(this._orbitPitch || 0, 0, 5.0, step);
    }
    if (this._orbitBlend > 0.002) {
      this._shipQuat.premultiply(this._orbQuat.setFromAxisAngle(_cpUpY, this._orbitYaw * this._orbitBlend));
      this._shipQuat.multiply(this._pitchQuat.setFromEuler(this._headEuler.set((this._orbitPitch || 0) * this._orbitBlend, 0, 0, 'YXZ')));
    }

    // Free head-look: auto-recenters after 4.2s idle in manual mode, stays put during scenic tour
    this.lookIdle += step;
    if (!info.tourStatus?.active && !info.isLaunch && this.lookIdle > 4.2) {
      this.headYaw = damp(this.headYaw, 0, 1.8, step);
      this.headPitch = damp(this.headPitch, 0, 1.8, step);
    }
    this.curYaw = damp(this.curYaw, this.headYaw, 11, step);
    this.curPitch = damp(this.curPitch, this.headPitch, 11, step);

    // Subtle inertial G-bob & boost/warp/launch rumble (clamped tiny; zero near-clip)
    const calm = typeof PLATFORM !== 'undefined' && PLATFORM.reducedMotion;
    const rmb = calm ? 0 : (info.isLaunch ? 0.008 : info.warpStage === 'warp' ? 0.006 : info.boost ? 0.0045 : 0);
    const kickZ = calm ? 0 : (info.warpStage === 'warp' ? -0.020 : info.boost ? -0.014 : info.isLaunch ? -0.012 : 0);
    this._bob.set(
      (calm ? 0 : clamp(-(info.bank || 0) * 0.018, -0.014, 0.014)) + Math.sin(t * 29) * rmb,
      (calm ? 0 : Math.sin(t * 1.6) * 0.0035 + clamp((info.pitch || 0) * 0.012, -0.01, 0.01)) + Math.cos(t * 37) * rmb,
      kickZ
    ).applyQuaternion(this._shipQuat);
    this.root.position.copy(camera.position).add(this._bob);
    this.root.quaternion.copy(this._shipQuat);

    // Apply head-look atop shipQuat so player looks around INSIDE the 3D cockpit
    this._headEuler.set(this.curPitch, this.curYaw, 0, 'YXZ');
    camera.quaternion.copy(this._shipQuat).multiply(this._headQuat.setFromEuler(this._headEuler));

    // Animate HOTAS stick, throttle lever & overhead LEDs
    this._stickPitch = damp(this._stickPitch, clamp((info.pitch || 0) * 0.85, -0.28, 0.28), 10, step);
    this._stickBank = damp(this._stickBank, clamp(-(info.bank || 0) * 0.92, -0.34, 0.34), 10, step);
    this._stickPivot.rotation.set(this._stickPitch, 0, this._stickBank);
    this._throttleVal = damp(this._throttleVal, info.warpStage ? 1.15 : info.boost ? 1.05 : clamp(info.thrust ?? 0.2, 0, 1), 6.5, step);
    const tf = clamp(this._throttleVal / 1.15, 0, 1);
    this._throttleGroup.position.z = lerp(0.055, -0.068, tf);
    this._throttleGroup.rotation.x = lerp(0.22, -0.32, tf);
    const ex = (info.warpStage || info.boost || info.isLaunch) ? 2.1 : 1.0;
    for (let i = 0; i < this._leds.length; i++) {
      const l = this._leds[i], w = Math.sin(t * l.rate * ex + l.phase);
      l.mat.color.copy(l.base).multiplyScalar(l.blink ? (w > 0.15 ? 1 : 0.18) : (0.52 + 0.48 * w));
    }

    // Throttled live 256×144 MFD CanvasTexture redraw (~4 Hz, instant on entry)
    this._mfdTimer -= step;
    if (first || this._mfdTimer <= 0) { this._mfdTimer = 0.25; this._drawMfds(t, info); }
  }

  _mfdFrame(c, title, badge, badgeCol = '#5be4ff') {
    c.fillStyle = '#040d1a'; c.fillRect(0, 0, 256, 144);
    c.fillStyle = 'rgba(91,228,255,0.035)';
    for (let y = 0; y < 144; y += 4) c.fillRect(0, y, 256, 1);
    c.strokeStyle = 'rgba(91,228,255,0.44)'; c.lineWidth = 1.5; c.strokeRect(3, 3, 250, 138);
    c.fillStyle = 'rgba(18,48,84,0.70)'; c.fillRect(4, 4, 248, 19);
    c.font = 'bold 10px monospace'; c.fillStyle = '#8cecff'; c.textAlign = 'left'; c.fillText(title, 10, 17);
    if (badge) { c.fillStyle = badgeCol; c.textAlign = 'right'; c.fillText(badge, 246, 17); c.textAlign = 'left'; }
  }

  _fmtExoDist(surfU, bodyR = 1.2) {
    if (!isFinite(surfU) || surfU < 0) return '--';
    const kmPerU = 6371 / Math.max(0.65, bodyR || 1.2);
    const localKm = Math.max(240, surfU * kmPerU);
    const farKm = (surfU / 28) * 0.45 * 149.6e6;
    const s = clamp((surfU - 8) / 24, 0, 1);
    const k = s * s * (3 - 2 * s);
    const km = Math.exp(Math.log(localKm) * (1 - k) + Math.log(Math.max(localKm, farKm)) * k);
    if (km < 1e6) return `${Math.round(km).toLocaleString()} km`;
    if (km < 14.96e6) return `${(km / 1e6).toFixed(1)}M km`;
    const au = km / 149.6e6;
    return `${au < 10 ? au.toFixed(2) : au.toFixed(1)} AU`;
  }

  _drawMfds(t, info) {
    this._fwd.set(0, 0, -1).applyQuaternion(this._shipQuat);
    this._right.set(1, 0, 0).applyQuaternion(this._shipQuat);
    const hdg = ((Math.round((Math.atan2(this._fwd.x, this._fwd.z) * 180 / Math.PI) % 360) + 360) % 360);

    // Detect active Exoplanet Star-System Cockpit Flight (galaxyExplorer.active && galaxyExplorer.flyMode)
    const gx = (typeof galaxyExplorer !== 'undefined' && galaxyExplorer)
      ? galaxyExplorer
      : (typeof window !== 'undefined' ? window.galaxyExplorer : null);
    const exoMode = !!(gx && gx.active && gx.flyMode && !info.isLaunch);
    const exoSys = exoMode
      ? (gx._exoSys || gx._activeSys || (typeof EXOPLANET_SYSTEMS !== 'undefined' && EXOPLANET_SYSTEMS.find(e => e.id === gx.subId)) || null)
      : null;
    const exoSysShort = exoSys
      ? (exoSys.id === 'proxima' ? 'ALPHA CENTAURI' : String(exoSys.name || 'EXO SYSTEM').toUpperCase())
      : 'EXO SYSTEM';
    const exoDistLyStr = exoSys && exoSys.distLy != null ? `${exoSys.distLy} LY` : '';
    let exoTarget = null;
    let exoTargetDistStr = '';
    const exoShipPos = info.pos || gx?._shipPos || null;

    if (exoMode && exoShipPos) {
      const bodies = Array.isArray(gx._exoBodies) ? gx._exoBodies : [];
      if (gx._autopilot?.body) {
        const b = gx._autopilot.body;
        const bp = b.pm ? b.pm.position : null;
        const d = bp ? Math.max(0, exoShipPos.distanceTo(bp) - (b.r || 1)) : 0;
        exoTarget = { body: b, name: b.name, r: b.r || 1.2, surfU: d, habitable: !!b.p?.habitable, hot: !!b.p?.hot };
      } else {
        let best = null, bestD = Infinity;
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (!b?.pm?.position) continue;
          const d = Math.max(0, exoShipPos.distanceTo(b.pm.position) - (b.r || 1));
          if (d < bestD) { bestD = d; best = b; }
        }
        if (best) {
          exoTarget = { body: best, name: best.name, r: best.r || 1.2, surfU: bestD, habitable: !!best.p?.habitable, hot: !!best.p?.hot };
        } else if (gx._exoStar) {
          const sd = Math.max(0, exoShipPos.length() - (gx._exoStar.r || 5));
          exoTarget = { body: gx._exoStar, name: gx._exoStar.name || exoSys?.name || 'Host Star', r: gx._exoStar.r || 5, surfU: sd, isStar: true };
        }
      }
      if (exoTarget) {
        exoTargetDistStr = this._fmtExoDist(exoTarget.surfU, exoTarget.r);
      } else if (typeof info.targetDist === 'string') {
        const m = info.targetDist.match(/^([\d.]+)\s*u$/i);
        exoTargetDistStr = m ? this._fmtExoDist(parseFloat(m[1]), 1.2) : info.targetDist;
      }
    }

    // Left MFD: NAV RADAR (concentric rings, live Sol-system OR exoplanet-system dots, gold lock ping)
    const lm = this._mfds.left;
    if (lm) {
      const c = lm.ctx, cx = 80, cy = 83, R = 48;
      this._mfdFrame(c, 'NAV RADAR', info.isLaunch ? 'ASCENT' : `HDG ${String(hdg).padStart(3, '0')}°`);
      for (const f of [0.35, 0.68, 1]) {
        c.beginPath(); c.arc(cx, cy, R * f, 0, Math.PI * 2);
        c.strokeStyle = f === 1 ? 'rgba(91,228,255,0.44)' : 'rgba(91,228,255,0.20)'; c.lineWidth = 1; c.stroke();
      }
      c.strokeStyle = 'rgba(91,228,255,0.16)';
      c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.fillStyle = 'rgba(91,228,255,0.08)';
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, -Math.PI * 0.72, -Math.PI * 0.28); c.closePath(); c.fill();
      const sw = (t * 1.45) % (Math.PI * 2);
      c.strokeStyle = 'rgba(91,228,255,0.54)'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(sw) * R, cy + Math.sin(sw) * R); c.stroke();
      let cnt = 0;
      if (exoMode && exoShipPos) {
        const logEdge = Math.log1p(78 / 6);
        const plotExo = (wx, wz, col, rad, isSel) => {
          const dx = wx - exoShipPos.x, dz = wz - exoShipPos.z, d = Math.hypot(dx, dz);
          const lx = dx * this._right.x + dz * this._right.z, lf = dx * this._fwd.x + dz * this._fwd.z;
          const rn = d > 0.01 ? clamp(Math.log1p(d / 6) / logEdge, 0.08, 0.94) : 0;
          const px = cx + (d > 0.01 ? (lx / d) * rn * R : 0), py = cy - (d > 0.01 ? (lf / d) * rn * R : 0);
          c.fillStyle = isSel ? '#ffd166' : col;
          c.beginPath(); c.arc(px, py, isSel ? 3.5 : rad, 0, Math.PI * 2); c.fill();
          if (isSel) { c.strokeStyle = '#ffd166'; c.lineWidth = 1.4; c.beginPath(); c.arc(px, py, 5.5 + Math.sin(t * 6) * 2, 0, Math.PI * 2); c.stroke(); }
        };
        // Host star at origin (0,0,0)
        plotExo(0, 0, _cpHex(exoSys?.color, '#ffb830'), 3.8, !!exoTarget?.isStar);
        const bodies = Array.isArray(gx._exoBodies) ? gx._exoBodies : [];
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (!b?.pm?.position) continue;
          cnt++;
          const isSel = !!(exoTarget && exoTarget.body === b);
          plotExo(b.pm.position.x, b.pm.position.z, _cpHex(b.p?.color, '#7fd8ff'), 2.3, isSel);
        }
      } else if (!info.isLaunch && info.world?.bodies && info.pos) {
        const edge = typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420;
        const logEdge = Math.log1p(edge / 55);
        info.world.bodies.forEach((rec, id) => {
          if (!rec?.worldPos) return;
          cnt++;
          const dx = rec.worldPos.x - info.pos.x, dz = rec.worldPos.z - info.pos.z, d = Math.hypot(dx, dz);
          const lx = dx * this._right.x + dz * this._right.z, lf = dx * this._fwd.x + dz * this._fwd.z;
          const rn = d > 0.01 ? clamp(Math.log1p(d / 55) / logEdge, 0.08, 0.94) : 0;
          const px = cx + (d > 0.01 ? (lx / d) * rn * R : 0), py = cy - (d > 0.01 ? (lf / d) * rn * R : 0);
          const sel = id === info.selId, sun = id === 'sun';
          c.fillStyle = sel ? '#ffd166' : sun ? '#ffb830' : _cpHex(rec.def?.color, '#7fd8ff');
          c.beginPath(); c.arc(px, py, sel ? 3.5 : sun ? 3.8 : 2.1, 0, Math.PI * 2); c.fill();
          if (sel) { c.strokeStyle = '#ffd166'; c.lineWidth = 1.4; c.beginPath(); c.arc(px, py, 5.5 + Math.sin(t * 6) * 2, 0, Math.PI * 2); c.stroke(); }
        });
      } else if (info.isLaunch) {
        c.strokeStyle = '#ffd166'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy + R * 0.7); c.quadraticCurveTo(cx + 8, cy, cx + R * 0.68, cy - R * 0.62); c.stroke();
      }
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - 4); c.lineTo(cx - 3, cy + 3); c.lineTo(cx + 3, cy + 3); c.closePath(); c.fill();
      c.font = '8.5px monospace';
      if (exoMode) {
        c.fillStyle = '#7ea8cc'; c.fillText('SYSTEM', 140, 38); c.fillText('CONTACTS', 140, 77); c.fillText('LOCK PING', 140, 108);
        c.fillStyle = '#e8f6ff'; c.fillText(exoSysShort.slice(0, 15), 140, 49);
        c.fillStyle = '#ffd166'; c.fillText(exoDistLyStr || 'DEEP SPACE', 140, 60);
        c.fillStyle = '#5be4ff'; c.fillText(cnt > 0 ? `CONT: ${cnt} ${cnt === 1 ? 'WORLD' : 'WORLDS'}` : 'CONT: 1 STAR', 140, 89);
        c.fillStyle = '#ffd166'; c.fillText(String(exoTarget?.name || exoSysShort).toUpperCase().slice(0, 15), 140, 120);
      } else {
        c.font = '9px monospace';
        c.fillStyle = '#7ea8cc'; c.fillText('SYSTEM', 148, 44); c.fillText('CONTACTS', 148, 76); c.fillText('LOCK PING', 148, 108);
        c.fillStyle = '#e8f6ff'; c.fillText(info.isLaunch ? 'EARTH PAD' : 'SOL LOG', 148, 56);
        c.fillStyle = '#5be4ff'; c.fillText(info.isLaunch ? 'ORBIT ARC' : `${cnt} BODIES`, 148, 88);
        c.fillStyle = '#ffd166'; c.fillText(String(info.selId || 'NONE').toUpperCase().slice(0, 11), 148, 120);
      }
      lm.tex.needsUpdate = true;
    }

    // Center MFD: FLIGHT TELEMETRY (speed/warp, altitude, FA, horizon wave, thrust/cap bars)
    const cm = this._mfds.center;
    if (cm) {
      const c = cm.ctx;
      this._mfdFrame(c, 'FLIGHT TELEMETRY', info.isLaunch ? 'LAUNCH' : (info.faOn === false ? 'FA: DRIFT' : 'FA: ON'), info.isLaunch ? '#ffd166' : (info.faOn === false ? '#ff9f43' : '#3ef0a0'));
      c.font = 'bold 20px monospace'; c.fillStyle = info.warpStage ? '#ffd166' : info.boost ? '#7ff7ff' : '#eef8ff';
      let speedLabel = '';
      if (info.warpStage) {
        speedLabel = String(info.warpStage).toUpperCase();
      } else if (info.isLaunch) {
        speedLabel = `${Math.abs(info.speed || 0).toFixed(2)} km/s`;
      } else if (exoMode) {
        speedLabel = `${Math.round(Math.abs(info.speed || 0) * 12.5).toLocaleString()} km/s`;
      } else {
        const hudRef = (typeof eveHud !== 'undefined' && eveHud) || (typeof window !== 'undefined' ? window.__cosmicGame?.eveHud : null);
        const fmtFn = (typeof ScaleUnits !== 'undefined' && ScaleUnits?.fmtTrueSpeed)
          ? ScaleUnits.fmtTrueSpeed
          : (typeof fmtTrueSpeed === 'function' ? fmtTrueSpeed : null);
        let fmt = (hudRef && hudRef._lastTrueSpeedFmt && hudRef._lastTrueSpeedFmt.val != null)
          ? hudRef._lastTrueSpeedFmt
          : null;
        if (!fmt && hudRef && typeof hudRef._lastTrueSpeedKms === 'number' && isFinite(hudRef._lastTrueSpeedKms)) {
          fmt = fmtFn ? fmtFn(hudRef._lastTrueSpeedKms) : { val: Math.round(hudRef._lastTrueSpeedKms).toLocaleString(), unit: 'km/s' };
        }
        if (!fmt && typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot.target?.kind === 'world' && typeof BODY_GM_KM3_S2 !== 'undefined' && BODY_GM_KM3_S2[orbitPilot.target.id] && info.world?.bodies && info.pos) {
          const orbRec = info.world.bodies.get(orbitPilot.target.id);
          const gm = BODY_GM_KM3_S2[orbitPilot.target.id];
          const altKm = (orbRec && typeof computeSpaceGapKm === 'function')
            ? computeSpaceGapKm(info.pos, orbRec.worldPos, orbRec.radius, orbRec)
            : 1000;
          const rKm = ((typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[orbitPilot.target.id]) || 6371) + altKm;
          const vOrb = Math.sqrt(gm / Math.max(rKm, 50));
          fmt = fmtFn ? fmtFn(vOrb) : { val: vOrb < 10 ? vOrb.toFixed(1) : Math.round(vOrb).toLocaleString(), unit: 'km/s' };
        }
        if (fmt) {
          speedLabel = fmt.unit === 'LIGHT' ? `${fmt.val}` : `${fmt.val} ${fmt.unit}`;
        } else {
          speedLabel = '0.0 km/s';
        }
      }
      c.fillText(speedLabel, 12, 50);
      const alt = info.alt ?? 0;
      c.font = '10px monospace'; c.fillStyle = '#92c4e8'; c.textAlign = 'right';
      c.fillText(info.isLaunch ? `ALT ${alt.toFixed(0)} km` : `Y ${alt >= 0 ? '+' : ''}${alt.toFixed(1)}`, 244, 46); c.textAlign = 'left';
      c.fillStyle = 'rgba(8,22,42,0.85)'; c.fillRect(10, 60, 236, 30);
      c.strokeStyle = 'rgba(91,228,255,0.22)'; c.strokeRect(10, 60, 236, 30);
      const hy = 75 + clamp((info.pitch || 0) * 18, -10, 10), tilt = clamp((info.bank || 0) * 14, -10, 10);
      c.strokeStyle = 'rgba(255,209,102,0.62)'; c.lineWidth = 1; c.beginPath(); c.moveTo(14, hy - tilt); c.lineTo(242, hy + tilt); c.stroke();
      c.strokeStyle = '#5be4ff'; c.lineWidth = 1.4; c.beginPath();
      const amp = info.warpStage ? 7.5 : info.boost ? 5.5 : 2.8;
      for (let x = 0; x <= 228; x += 6) {
        const wy = 75 + Math.sin(x * 0.09 + t * 5.2) * amp * Math.sin((x / 228) * Math.PI);
        x === 0 ? c.moveTo(14 + x, wy) : c.lineTo(14 + x, wy);
      }
      c.stroke();
      const bar = (y, lbl, f, col) => {
        c.font = '9px monospace'; c.fillStyle = '#8eb6d8'; c.fillText(lbl, 12, y + 8);
        c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(58, y, 148, 9);
        c.fillStyle = col; c.fillRect(58, y, Math.round(148 * f), 9);
        c.fillStyle = '#e8f6ff'; c.textAlign = 'right'; c.fillText(`${Math.round(f * 100)}%`, 244, y + 8); c.textAlign = 'left';
      };
      const cap = clamp(info.capacitor ?? 1, 0, 1);
      bar(101, 'THRUST', clamp(info.warpStage ? 1 : (info.thrust ?? 0), 0, 1), info.warpStage || info.boost ? '#ffd166' : '#5be4ff');
      bar(119, 'CAPAC.', cap, cap < 0.25 ? '#ff6b6b' : '#3ef0a0');
      cm.tex.needsUpdate = true;
    }

    // Right MFD: DESTINATION BRIEF (target name, kind, realistic km/AU distance, gravity/temp, tour progress)
    const rm = this._mfds.right;
    if (rm) {
      const c = rm.ctx, ts = info.tourStatus;
      const rmBadge = exoMode ? (exoDistLyStr || 'EXO') : (ts?.active ? `STOP ${ts.stopNum}/${ts.total}` : 'LOCK');
      this._mfdFrame(c, 'DEST BRIEF', rmBadge, (exoMode || ts?.active) ? '#ffd166' : '#5be4ff');
      const dispName = exoMode ? (exoTarget?.name || info.targetName || exoSys?.name || 'Star System') : (info.targetName || 'Open Space');
      const dispKind = exoMode
        ? (exoSys ? `${exoSysShort} · ${exoDistLyStr}` : (info.targetKind || 'Exoplanets'))
        : (info.targetKind || 'Sol System');
      const dispDist = exoMode ? (exoTargetDistStr || '--') : (info.targetDist || '--');
      const dispSub = exoMode
        ? (exoTarget?.habitable ? 'Habitable Zone Candidate' : exoTarget?.hot ? 'Close-In Scorching World' : (exoSys?.spectral ? `Class ${exoSys.spectral} · ${exoSys.tempK || ''}K` : 'Exoplanet Flyby'))
        : (info.targetSub || 'Drag to look around');
      c.font = 'bold 16px monospace'; c.fillStyle = '#fff'; c.fillText(String(dispName).slice(0, 19), 12, 46);
      c.font = '10px monospace'; c.fillStyle = '#6ee7ff'; c.fillText(String(dispKind).slice(0, 29), 12, 62);
      c.font = 'bold 14px monospace'; c.fillStyle = '#ffd166'; c.fillText(`DIST  ${String(dispDist).slice(0, 15)}`, 12, 84);
      c.font = '10px monospace'; c.fillStyle = '#b4d4ee'; c.fillText(String(dispSub).slice(0, 32), 12, 100);
      c.fillStyle = 'rgba(12,30,54,0.9)'; c.fillRect(10, 111, 236, 22);
      c.strokeStyle = 'rgba(91,228,255,0.28)'; c.strokeRect(10, 111, 236, 22);
      if (exoMode) {
        c.font = '9.5px monospace'; c.fillStyle = '#8cc8e8';
        c.fillText(gx._autopilot ? 'AUTOPILOT FLYBY ENGAGED' : 'EXOPLANET BRIDGE · V EXIT COCKPIT', 16, 125);
      } else if (ts?.active) {
        c.fillStyle = 'rgba(91,228,255,0.26)'; c.fillRect(11, 112, Math.round(234 * clamp(ts.progress || 0, 0, 1)), 20);
        c.font = 'bold 9.5px monospace'; c.fillStyle = '#ffe599'; c.fillText(`TOUR STOP ${ts.stopNum}/${ts.total}`, 16, 125);
        c.textAlign = 'right'; c.fillStyle = '#e8f7ff';
        c.fillText(ts.phase === 'warp' ? 'WARPING…' : ts.phase === 'paused' ? 'PAUSED' : `ORBIT · ${ts.remaining}s`, 240, 125); c.textAlign = 'left';
      } else {
        c.font = '9.5px monospace'; c.fillStyle = '#8cc8e8'; c.fillText('MANUAL BRIDGE · PRESS Y TOUR', 16, 125);
      }
      rm.tex.needsUpdate = true;
    }
  }
}

// ============================================================================
// 2. CockpitRide — Guided Scenic Grand Tour Ride-Along Controller (15 Stops)
// ============================================================================
const CockpitRide = {
  STOPS: [
    'earth', { kind: 'sig', id: 'iss' }, { kind: 'sig', id: 'chandra' }, 'moon', { kind: 'sig', id: 'lro_apollo' }, { kind: 'sig', id: 'hubble' },
    { kind: 'sig', id: 'dart_dimorphos' }, 'mars', 'phobos', 'deimos',
    'vesta', { kind: 'sig', id: 'dawn_vesta' }, 'ceres', 'pallas', { kind: 'sig', id: 'rosetta' },
    { kind: 'sig', id: 'lucy' }, 'jupiter', 'io', 'europa', 'ganymede', { kind: 'sig', id: 'juice' }, 'callisto',
    'saturn', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus',
    'chariklo', 'uranus', 'miranda', 'ariel', 'oberon', 'neptune', 'triton',
    'pluto', 'charon', 'quaoar', 'sedna', { kind: 'sig', id: 'borisov' }, { kind: 'sig', id: 'pioneer10' }, { kind: 'sig', id: 'voyager1' }, 'sun'
  ],
  active: false, paused: false, stopIdx: 0, dwellT: 0, dwellDur: 11.5,
  rig: new CockpitRig(),
  launchCockpit: false,
  _narratedIdx: -1, _hudKey: '', _hudWired: false,

  _normStop(e) { return typeof e === 'string' ? { kind: 'world', id: e } : { kind: e?.kind || 'world', id: e?.id || 'earth' }; },

  _stopInfo(ref) {
    if (ref.kind === 'sig') {
      const d = (typeof signatures !== 'undefined' && signatures.get(ref.id)?.def) ||
        (typeof COSMIC_SIGNATURES !== 'undefined' && COSMIC_SIGNATURES.find(s => s.id === ref.id));
      return { ref, name: d?.shortName || d?.name || ref.id, kind: d?.kind || 'Cosmic Signature', fact: d?.summary || d?.name || '', landable: false };
    }
    const m = typeof getBodyMeta === 'function' ? getBodyMeta(ref.id) : { name: ref.id, kind: 'World', fact: '' };
    return { ref, name: m?.name || ref.id, kind: m?.kind || 'World', fact: m?.fact || '', landable: typeof findBaseByBody === 'function' ? !!findBaseByBody(ref.id) : false };
  },

  start({ fromTitle = false, stopIdx = 0, manual = false } = {}) {
    if (G.state !== 'run') startVoyage(G.diff || 'medium');
    if (typeof launchSim !== 'undefined') { if (launchSim.active) launchSim.exit(true); if (launchSim.pickerOpen) launchSim.closePicker(); }
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer.active) galaxyExplorer.exit(true);
    if (typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode) orbitalStation.inspectMode = false;
    if (G.phase === 'surface') leaveSurfaceToSpace(true);
    if (G.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
    show('station-modal', false);
    if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }

    V5Flight.setCamMode('cockpit', false);
    this.rig.attachToScene(scene);
    this.rig.updateSuitColor(SAVE.look);
    this.rig.centerLook();
    this.active = !manual; this.paused = false; this._narratedIdx = -1; this._hudKey = '';

    if (!manual) {
      this.goStop(stopIdx, fromTitle);
      window.ModalStack?.push?.('cockpit-ride', () => this.stop(true));
      show('cockpit-tour-hud', true); show('autopilot-hud', false);
      this.renderHud(true);
    } else {
      window.ModalStack?.remove?.('cockpit-ride');
      show('cockpit-tour-hud', false);
      showBanner('<b>3D Cockpit Bridge</b> · Drag to look around · Double-click to center', 2.8);
    }
    if (typeof updateControlVisibility === 'function') updateControlVisibility();
  },

  stop(returnToChase = false) {
    const wasActive = this.active;
    this.active = false; this.paused = false; this.dwellT = 0; this._narratedIdx = -1; this._hudKey = '';
    window.ModalStack?.remove?.('cockpit-ride');
    if (returnToChase && typeof cancelWarpDrive === 'function' && typeof warpDrive !== 'undefined' && warpDrive?.active) {
      cancelWarpDrive();
    }
    if (wasActive && returnToChase && typeof speech !== 'undefined') speech.stop();
    show('cockpit-tour-hud', false); $('btn-ride')?.classList.remove('on');
    if (returnToChase && typeof V5Flight !== 'undefined') { V5Flight.setCamMode('chase', false); this.rig.hide(); }
    if (typeof updateControlVisibility === 'function') updateControlVisibility();
  },

  disengage(returnToChase = true) {
    this.stop(returnToChase);
  },

  toggle() { if (this.active) this.stop(true); else this.start(); audio?.tick(); },

  takeControls() {
    this.active = false; this.paused = false; this.dwellT = 0; this._narratedIdx = -1; this._hudKey = '';
    window.ModalStack?.remove?.('cockpit-ride');
    if (typeof stopOrbit === 'function') stopOrbit();
    if (typeof cancelWarpDrive === 'function' && typeof warpDrive !== 'undefined' && warpDrive?.active) cancelWarpDrive();
    show('cockpit-tour-hud', false); $('btn-ride')?.classList.remove('on');
    if (typeof V5Flight !== 'undefined' && V5Flight.camMode !== 'cockpit') V5Flight.setCamMode('cockpit', false);
    audio?.tick();
    showBanner('Manual stick active inside cockpit · Press Y to resume Grand Tour', 3.4);
  },

  goStop(idx, silentIfClose = false) {
    const n = this.STOPS.length;
    this.stopIdx = ((idx % n) + n) % n;
    this.dwellT = 0; this._narratedIdx = -1; this._hudKey = '';
    if (typeof speech !== 'undefined') speech.stop();
    const ref = this._normStop(this.STOPS[this.stopIdx]);
    if (ref.kind === 'sig') {
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      if (!SAVE.discoveredSigs[ref.id]) {
        SAVE.discoveredSigs[ref.id] = Date.now();
        if (typeof persistSave === 'function') persistSave();
        eveHud?.renderOverview?.(true);
      }
    }
    const arr = typeof computeArrivalPose === 'function' ? computeArrivalPose(world, signatures, ref) : null;
    const closeThresh = arr ? Math.min(arr.orbitR * 2.8, arr.orbitR + 90) : 0;
    if (arr && G.pos.distanceTo(arr.center) <= closeThresh) {
      if (silentIfClose && orbitPilot.active && orbitPilot.target?.kind === ref.kind && orbitPilot.target?.id === ref.id) selectTarget(ref.kind, ref.id, true);
      else beginOrbit(ref);
    } else beginWarpTo(ref, { autoLand: false, autoOrbit: true });
    show('autopilot-hud', false);
    const info = this._stopInfo(ref);
    showBanner(`<b>Grand Tour ${this.stopIdx + 1}/${n}</b> · ${esc(info.name)} — ${esc(info.kind)}`, 3.0);
    this.renderHud(true);
  },

  nextStop() { audio?.tick(); this.goStop(this.stopIdx + 1); },
  prevStop() { audio?.tick(); this.goStop(this.stopIdx - 1); },
  togglePause() {
    this.paused = !this.paused; audio?.tick(); this.renderHud(true);
    if (this.paused) showBanner('<b>Orbit Here</b> · Grand Tour paused (drag to look around cockpit)', 2.4);
  },
  landHere() {
    const ref = this._normStop(this.STOPS[this.stopIdx]);
    if (ref.kind !== 'world' || (typeof findBaseByBody === 'function' && !findBaseByBody(ref.id))) {
      showBanner('Orbital flyby target — no landing zone here · Press ⏭ for next stop', 2.4); return;
    }
    this.stop(true); triggerLandTarget(ref.id);
  },
  snapPhoto() { const ref = this._normStop(this.STOPS[this.stopIdx]); audio?.tick(); triggerSignatureOrScope(ref.kind === 'sig' ? ref.id : null); },

  update(dt) {
    if (!this.active || G.state !== 'run' || G.phase !== 'roam') return;
    show('autopilot-hud', false);
    const ref = this._normStop(this.STOPS[this.stopIdx]);
    const inOrbit = !warpDrive.active && orbitPilot.active && orbitPilot.target?.kind === ref.kind && orbitPilot.target?.id === ref.id;
    if (inOrbit) {
      if (this._narratedIdx !== this.stopIdx) {
        this._narratedIdx = this.stopIdx;
        const info = this._stopInfo(ref);
        if (info.fact && typeof speech !== 'undefined') speech.say(info.fact, { pitch: 1.08 });
      }
      if (!this.paused) {
        this.dwellT += clamp(dt, 0, 0.1);
        const bar = $('ct-prog'); if (bar) bar.style.width = `${(clamp(this.dwellT / this.dwellDur, 0, 1) * 100).toFixed(1)}%`;
        if (this.dwellT >= this.dwellDur) { this.goStop(this.stopIdx + 1); return; }
      }
    } else if (!warpDrive.active && !this.paused && !G.targetPos) beginOrbit(ref);
    this.renderHud(false);
  },

  _wireHud(el) {
    if (this._hudWired || !el) return;
    this._hudWired = true;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => {
      const act = e.target.closest('[data-ct]')?.getAttribute('data-ct');
      if (!act) return;
      e.stopPropagation();
      ({ prev: () => this.prevStop(), pause: () => this.togglePause(), next: () => this.nextStop(),
         photo: () => this.snapPhoto(), land: () => this.landHere(), manual: () => this.takeControls(),
         exit: () => this.stop(true) })[act]?.();
    });
  },

  renderHud(force = false) {
    const el = $('cockpit-tour-hud');
    if (!el || !this.active) return;
    this._wireHud(el);
    const st = this.getStatus();
    const key = `${st.stopIdx}|${st.paused ? 1 : 0}|${st.landable ? 1 : 0}`;
    const phaseTxt = st.phase === 'warp' ? 'WARPING…' : st.phase === 'paused' ? 'PAUSED' : `SCENIC ORBIT · ${st.remaining}s`;
    if (force || this._hudKey !== key) {
      this._hudKey = key;
      el.innerHTML =
        `<div class="ct-row">` +
          `<span class="ct-title">STOP ${st.stopNum}/${st.total} · ${esc(st.name.toUpperCase())}</span>` +
          `<span class="ct-phase" id="ct-phase">${esc(phaseTxt)}</span>` +
          `<span class="ct-btns">` +
            `<button class="ct-btn" data-ct="prev" title="Previous stop">⏮</button>` +
            `<button class="ct-btn" data-ct="pause" title="${st.paused ? 'Resume tour' : 'Orbit here'}">${st.paused ? '▶' : '⏸'}</button>` +
            `<button class="ct-btn" data-ct="next" title="Next stop">⏭</button>` +
            `<button class="ct-btn accent" data-ct="photo" title="Capture photo / scan">⌖ Photo</button>` +
            (st.landable ? `<button class="ct-btn" data-ct="land" title="Land on this world">▾ Land</button>` : '') +
            `<button class="ct-btn" data-ct="manual" title="Fly manually inside cockpit">🕹 Fly Manual</button>` +
            `<button class="ct-btn" data-ct="exit" title="Exit tour">✕ Exit</button>` +
          `</span></div>` +
        `<div class="ct-bar"><i id="ct-prog" style="width:${(st.progress * 100).toFixed(1)}%"></i></div>` +
        `<div class="ct-hint">Drag to look around cockpit · Double-click to center</div>`;
    } else {
      setText($('ct-phase'), phaseTxt);
      const bar = $('ct-prog'); if (bar) bar.style.width = `${(st.progress * 100).toFixed(1)}%`;
    }
  },

  getStatus() {
    const ref = this._normStop(this.STOPS[this.stopIdx] || 'earth');
    const info = this._stopInfo(ref);
    const warping = typeof warpDrive !== 'undefined' && !!warpDrive.active;
    const phase = !this.active ? 'idle' : this.paused ? 'paused' : warping ? 'warp' : 'orbit';
    return {
      active: this.active, paused: this.paused, stopIdx: this.stopIdx, stopNum: this.stopIdx + 1,
      total: this.STOPS.length, ref, name: info.name, kind: info.kind, landable: info.landable,
      phase, dwellT: this.dwellT, dwellDur: this.dwellDur,
      progress: phase === 'warp' ? 0 : clamp(this.dwellT / this.dwellDur, 0, 1),
      remaining: Math.max(0, Math.ceil(this.dwellDur - this.dwellT)),
      headYaw: this.rig.headYaw, headPitch: this.rig.headPitch, launchCockpit: this.launchCockpit
    };
  }
};
