// ============================================================================
// 19-v6-physics-sandbox.js — Solar System Odyssey v6.5 Live Physics Sandbox
//   1. Diegetic Live Gravity-Assist Trajectory Predictor (48 instanced glowing
//      beads, 2-body Velocity-Verlet hyperbolic curvature preview activated at
//      SOI * 3.5 around Mercury–Neptune + Pluto/Ceres, radiant gold prograde
//      slingshot corridor with +25% speed impulse & +10 ◆ reward, strict
//      arcVisible guard on gold-arc hints).
//   2. Interactive Oort Cloud Comet Launcher (real 4x Velocity Verlet 2-body
//      solar gravity, Kepler's 2nd Law live speed-up, dramatic 1/au^1.35 solar
//      heating visible from 6.0 AU inward with glowing cyan-white coma, straight
//      blue ion tail & sweeping warm-gold curved dust tail, direct cinematic
//      comet framing via CameraDirector with seamless fallback, and sleek
//      #v6-comet-pill with Follow & Dismiss).
// ============================================================================

class PhysicsSandboxSystem {
  constructor() {
    // --- Gravity-Assist Trajectory Predictor state ---
    this._arcCount = 48;
    this._arcInst = null;
    this._arcMat = null;
    this._arcPts = Array.from({ length: 48 }, () => new THREE.Vector3());
    this._slingshotCD = new Map();
    this._manualFlightT = 0;
    this._orbitExitGuardT = 0;
    this.arcVisible = false;
    this.arcGold = false;
    this.arcBodyId = null;
    this.arcBendDeg = 0;

    // --- Interactive Oort Cloud Comet state ---
    this.cometActive = false;
    this.cometFollow = false;
    this._usingDirector = false;
    this._shipWasHidden = false;
    this._preFollow = null;
    this._comaTex = null;
    this._cometRoot = null;
    this._cometBody = null;
    this._cometNucleus = null;
    this._cometNucMat = null;
    this._cometJetMat = null;
    this._cometJets = [];
    this._cometComaIn = null;
    this._cometComaOut = null;
    this._cometJetCore = null;
    this._cometTailPivot = null;
    this._cometIon = null;
    this._cometDust = null;
    this._cometSparkles = null;
    this._cometTrailInst = null;
    this._cometTrailCount = 44;
    this._cometTrailPts = Array.from({ length: 44 }, () => new THREE.Vector3());
    this._cometTrailLen = 0;
    this._cometTrailHead = 0;
    this._cometTrailDist = 0;
    this._cometPos = new THREE.Vector3();
    this._cometVel = new THREE.Vector3();
    this._cometPrevRadial = -1;
    this._cometAU = 0;
    this._cometKms = 0;
    this._cometGM = 1.5887e7; // elliptical dive aphelion (~1980 u) -> perihelion (~300 u) ~= 30 s
    this._cometPill = null;
    this._cometPillText = null;
    this._cometPillFollow = null;
    this._pillTick = 0;
    this._cssInjected = false;

    // Frame de-duplication guards (safe whether update() or sub-methods are called)
    this._lastArcT = -1;
    this._lastCometT = -1;

    // Pre-allocated scratch math objects (ZERO per-frame allocations)
    this._vPos = new THREE.Vector3();
    this._vVel = new THREE.Vector3();
    this._vAcc0 = new THREE.Vector3();
    this._vAcc1 = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vStartDir = new THREE.Vector3();
    this._vEndDir = new THREE.Vector3();
    this._vAway = new THREE.Vector3();
    this._vFlank = new THREE.Vector3();
    this._vCurFlank = new THREE.Vector3();
    this._vUp = new THREE.Vector3(0, 1, 0);
    this._vTmp = new THREE.Vector3();
    this._vCamDir = new THREE.Vector3();
    this._camFramePos = new THREE.Vector3();
    this._camFrameLook = new THREE.Vector3();
    this._camDesiredPos = new THREE.Vector3();
    this._camDesiredLook = new THREE.Vector3();
    this._dirPrevPos = new THREE.Vector3();
    this._dirPrevLook = new THREE.Vector3();
    this._mat4 = new THREE.Matrix4();
    this._quat = new THREE.Quaternion();
    this._scale = new THREE.Vector3();
    this._col = new THREE.Color();
    this._colCyan = new THREE.Color(0x5be4ff);
    this._colCyanHot = new THREE.Color(0xbef6ff);
    this._colGold = new THREE.Color(0xffc940);
    this._colGoldHot = new THREE.Color(0xfff7c2);
    this._colCometLo = new THREE.Color(0x2292dc);
    this._colCometHi = new THREE.Color(0x9af6ff);
  }

  _isCinematicBusy() {
    return !!(typeof window !== 'undefined' && (window.CameraDirector?.busy || window.FirstLight?.active));
  }

  _bodySOI(rec) {
    if (!rec) return 26;
    const rad = rec.radius || 2;
    const ringOut = rec.def?.rings?.outer || 0;
    return Math.max(rad * 3.4, ringOut * 1.35, 26);
  }

  _injectCss() {
    if (this._cssInjected || typeof document === 'undefined') return;
    this._cssInjected = true;
    if (document.getElementById('v6-physics-css')) return;
    const st = document.createElement('style');
    st.id = 'v6-physics-css';
    st.textContent = `
      #v6-comet-pill {
        position: fixed;
        left: 50%;
        bottom: calc(154px + var(--safe-b, 0px));
        transform: translateX(-50%);
        z-index: 17;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 8px 5px 12px;
        border-radius: 99px;
        background: rgba(5, 13, 28, 0.88);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(110, 231, 255, 0.48);
        box-shadow: 0 8px 26px rgba(0, 0, 0, 0.55), 0 0 18px rgba(91, 228, 255, 0.22);
        color: #eaf6ff;
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11px;
        white-space: nowrap;
        max-width: calc(100vw - 24px);
        transition: bottom 0.2s ease;
      }
      body.v7-director-active #v6-comet-pill,
      #v6-comet-pill.v6-director-slot {
        bottom: calc(88px + var(--safe-b, 0px));
      }
      #v6-comet-pill.hidden { display: none !important; }
      body:not(.phase-roam) #v6-comet-pill,
      body.modal-open #v6-comet-pill { display: none !important; }
      #v6-comet-pill .v6-cp-txt { color: #d8f4ff; font-weight: 600; letter-spacing: 0.2px; }
      #v6-comet-pill .v6-cp-btn {
        padding: 4px 10px;
        border-radius: 99px;
        border: 1px solid rgba(110, 231, 255, 0.45);
        background: rgba(20, 52, 92, 0.82);
        color: #eaf6ff;
        font-family: inherit;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      #v6-comet-pill .v6-cp-btn:hover { border-color: #8df2ff; background: rgba(32, 82, 138, 0.92); }
      #v6-comet-pill .v6-cp-btn.on {
        border-color: #ffd166;
        background: rgba(112, 78, 16, 0.86);
        color: #fff6d4;
        box-shadow: 0 0 12px rgba(255, 209, 102, 0.35);
      }
      #v6-comet-pill .v6-cp-x {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 1px solid rgba(160, 200, 235, 0.28);
        background: rgba(255, 255, 255, 0.08);
        color: #b7d6f0;
        font-size: 11px;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }
      #v6-comet-pill .v6-cp-x:hover { background: rgba(248, 113, 113, 0.28); border-color: #f87171; color: #fff; }
      @media (max-width: 680px) {
        #v6-comet-pill { bottom: calc(126px + var(--safe-b, 0px)); font-size: 10px; gap: 6px; padding: 4px 6px 4px 10px; }
        body.v7-director-active #v6-comet-pill,
        #v6-comet-pill.v6-director-slot { bottom: calc(84px + var(--safe-b, 0px)); }
      }
    `;
    document.head.appendChild(st);
  }

  _ensureGravityArc() {
    if (this._arcInst || typeof scene === 'undefined' || !scene || typeof GEO === 'undefined') return;
    this._arcMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      fog: false
    });
    const inst = new THREE.InstancedMesh(GEO.sphereLo, this._arcMat, this._arcCount);
    inst.frustumCulled = false;
    inst.visible = false;
    inst.renderOrder = 10;
    this._scale.set(0, 0, 0);
    this._mat4.compose(this._vPos.set(0, 0, 0), this._quat.identity(), this._scale);
    for (let i = 0; i < this._arcCount; i++) {
      inst.setMatrixAt(i, this._mat4);
      inst.setColorAt(i, this._colCyan);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    this._arcInst = inst;
  }

  _ensurePill() {
    this._injectCss();
    if (this._cometPill && this._cometPill.isConnected) return;
    if (typeof document === 'undefined' || !document.body) return;
    let el = document.getElementById('v6-comet-pill');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v6-comet-pill';
      el.className = 'hidden';
      el.innerHTML =
        `<span class="v6-cp-txt" id="v6-comet-txt">☄ Oort Comet · 5.75 AU · 12 km/s</span>` +
        `<button type="button" class="v6-cp-btn" id="v6-comet-follow">Follow</button>` +
        `<button type="button" class="v6-cp-x" id="v6-comet-close" aria-label="Dismiss Oort Comet">✕</button>`;
      document.body.appendChild(el);
    }
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => e.stopPropagation());
    const fBtn = el.querySelector('#v6-comet-follow');
    const xBtn = el.querySelector('#v6-comet-close');
    if (fBtn) fBtn.onclick = e => { e.stopPropagation(); this.followComet(!this.cometFollow); };
    if (xBtn) xBtn.onclick = e => { e.stopPropagation(); this.clearOortComet(); };
    this._cometPill = el;
    this._cometPillText = el.querySelector('#v6-comet-txt');
    this._cometPillFollow = fBtn;
  }

  _setShipHidden(hidden) {
    if (typeof ship !== 'undefined' && ship && ship.root) {
      if (hidden) {
        ship.root.visible = false;
        this._shipWasHidden = true;
      } else if (this._shipWasHidden) {
        ship.root.visible = true;
        this._shipWasHidden = false;
      }
    }
  }

  // ==========================================================================
  // Main per-frame entry point
  // ==========================================================================
  update(dt, t) {
    if (!isFinite(dt) || dt <= 0) return;
    this.updateGravityArc(dt, t);
    this.updateOortComet(dt, t);
  }

  // ==========================================================================
  // 1. Diegetic Live Gravity-Assist Trajectory Predictor (F15)
  // ==========================================================================
  updateGravityArc(dt, t) {
    if (t !== undefined && this._lastArcT === t) return;
    if (t !== undefined) this._lastArcT = t;
    const nowT = t !== undefined ? t : (typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : 0);

    // Tick down per-body slingshot cooldowns
    if (this._slingshotCD.size > 0) {
      for (const [id, cd] of this._slingshotCD) {
        const next = cd - dt;
        if (next <= 0) this._slingshotCD.delete(id);
        else this._slingshotCD.set(id, next);
      }
    }

    this._ensureGravityArc();
    const inst = this._arcInst;
    if (!inst) return;

    const cinBusy = this._isCinematicBusy();
    const autoFlight = !!(
      cinBusy
      || (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active)
      || (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active)
      || (typeof window !== 'undefined' && window.ObjectTracker?.active)
      || (typeof G !== 'undefined' && G && (G.tapFlyActive || G.targetPos))
      || this.cometFollow
    );
    if (autoFlight) {
      this._manualFlightT = 0;
      this._orbitExitGuardT = Math.max(this._orbitExitGuardT, 1.4);
      if (typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot.target?.kind === 'world' && orbitPilot.target.id) {
        if (typeof G !== 'undefined' && G) G._slingshotDepartedBodyId = orbitPilot.target.id;
      } else if (typeof window !== 'undefined' && window.ObjectTracker?.active && window.ObjectTracker.target?.id) {
        if (typeof G !== 'undefined' && G) G._slingshotDepartedBodyId = window.ObjectTracker.target.id;
      }
    }

    const eligible = typeof G !== 'undefined' && G && G.state === 'run' && G.phase === 'roam'
      && !autoFlight
      && !G.challengeOpen
      && !G.starChartOpen
      && typeof world !== 'undefined' && world && world.bodies;

    if (!eligible) {
      inst.visible = false;
      this.arcVisible = false;
      this.arcGold = false;
      this.arcBodyId = null;
      return;
    }

    this._manualFlightT += dt;
    this._orbitExitGuardT = Math.max(0, this._orbitExitGuardT - dt);

    // Current 3D velocity vector (no allocation; falls back seamlessly to G.speed/G.heading right after orbit exit!)
    const v3Len = (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) ? V5Flight.vel3.length() : 0;
    const gSpd = Math.abs(G.speed || 0);
    if (v3Len >= 1.2 && v3Len >= gSpd * 0.5) {
      this._vVel.copy(V5Flight.vel3);
    } else if (gSpd >= 1.2) {
      const h = G.heading || 0;
      const sp = G.speed || 0;
      const vy = (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) ? V5Flight.vel3.y : 0;
      this._vVel.set(Math.sin(h) * sp, vy, Math.cos(h) * sp);
    } else if (v3Len > 0) {
      this._vVel.copy(V5Flight.vel3);
    } else {
      this._vVel.set(0, 0, 0);
    }
    const spd = this._vVel.length();
    if (spd < 1.2) {
      inst.visible = false;
      this.arcVisible = false;
      this.arcGold = false;
      this.arcBodyId = null;
      return;
    }

    // Locate nearest major planet (Mercury–Neptune), Pluto/Ceres, dwarf, or large moon
    let nearRec = null;
    let nearDist = Infinity;
    let nearThreshold = 90;
    for (const rec of world.bodies.values()) {
      if (!rec || !rec.worldPos || rec.id === 'sun' || rec.id === 'comet') continue;
      const cat = rec.def?.category;
      const rad = rec.radius || 0;
      const isMajorTarget = cat === 'planet' || rec.id === 'pluto' || rec.id === 'ceres'
        || cat === 'dwarf' || (cat === 'moon' && rad >= 2.0);
      if (!isMajorTarget) continue;
      const d = G.pos.distanceTo(rec.worldPos);
      const soi = this._bodySOI(rec);
      const thresh = Math.max(soi * 4.5, (rec.radius || 5) * 10 + 40);
      if (d < thresh && d < nearDist) {
        nearDist = d;
        nearRec = rec;
        nearThreshold = thresh;
      }
    }

    if (!nearRec) {
      inst.visible = false;
      this.arcVisible = false;
      this.arcGold = false;
      this.arcBodyId = null;
      return;
    }

    // Forward-integrate 48 Velocity-Verlet timesteps with clear hyperbolic curvature around the body
    const R = Math.max(1.5, nearRec.radius || 5);
    const ringOut = nearRec.def?.rings?.outer || 0;
    const rEff = Math.max(R, ringOut * 0.88);
    const bodyPos = nearRec.worldPos;
    const N = this._arcCount;

    // Adaptive horizon & vis-viva gravitational coupling so curves clearly bend at both low and high speeds
    const travelSpan = clamp(Math.max(nearDist * 1.55, rEff * 5.2), 54, 580);
    const dtStep = clamp(travelSpan / (Math.max(spd, 4) * N), 0.06, 0.52);
    const vNorm = clamp(spd / 24, 0.16, 2.35);
    const mu = Math.max(rEff, 4.5) * (380 + 16 * rEff) * vNorm * clamp(spd / 22, 0.25, 2.0);
    const soft = (R * 0.42) * (R * 0.42);

    this._vStartDir.copy(this._vVel).divideScalar(spd);
    this._vPos.copy(G.pos).addScaledVector(this._vStartDir, 1.5); // start cleanly ahead of nose
    this._vEndDir.copy(this._vStartDir);

    let minR = this._vPos.distanceTo(bodyPos);
    let impactIdx = -1;

    for (let i = 0; i < N; i++) {
      this._vDir.copy(bodyPos).sub(this._vPos);
      const r2 = this._vDir.lengthSq();
      const r = Math.sqrt(r2);
      if (r < minR) minR = r;
      if (impactIdx < 0 && r < R * 0.96) {
        impactIdx = i;
      }
      if (impactIdx < 0) {
        const invDen0 = mu / ((r2 + soft) * Math.max(r, 0.001));
        this._vAcc0.copy(this._vDir).multiplyScalar(invDen0);

        // Velocity-Verlet integration for smooth, physically accurate hyperbolic curvature
        this._vPos.addScaledVector(this._vVel, dtStep).addScaledVector(this._vAcc0, 0.5 * dtStep * dtStep);

        this._vDir.copy(bodyPos).sub(this._vPos);
        const r2n = this._vDir.lengthSq();
        const rn = Math.sqrt(r2n);
        if (rn < minR) minR = rn;
        const invDen1 = mu / ((r2n + soft) * Math.max(rn, 0.001));
        this._vAcc1.copy(this._vDir).multiplyScalar(invDen1);

        this._vVel.addScaledVector(this._vAcc0, 0.5 * dtStep).addScaledVector(this._vAcc1, 0.5 * dtStep);
        const vLen = this._vVel.length();
        if (vLen > 0.001) this._vEndDir.copy(this._vVel).divideScalar(vLen);
      }
      this._arcPts[i].copy(this._vPos);
    }

    const bendRad = Math.acos(clamp(this._vStartDir.dot(this._vEndDir), -1, 1));
    const bendDeg = bendRad * 57.2957795;

    // Prograde orbital direction around the Sun: tangent = (-sin(ang), 0, cos(ang))
    const orbAng = Math.atan2(bodyPos.z, bodyPos.x);
    const progradeDot = (-Math.sin(orbAng) * this._vEndDir.x) + (Math.cos(orbAng) * this._vEndDir.z);
    const capR = ringOut
      ? (ringOut + clamp(R * 0.8, 5.5, 22))
      : (nearRec.parentId ? clamp(R * 2.15, 4.8, 12.2) : clamp(R * 2.75, 5.4, 155));
    const corrMin = rEff * 1.06;
    const corrMax = Math.max(rEff * 2.55, R + 24, capR + clamp(R * 0.65, 16, 48));
    const isBoostPass = !!(G.boostT > 0 || (G.overdriveT || 0) > 0.05);
    const inCorridor = impactIdx < 0 && minR >= corrMin && minR <= corrMax && bendDeg > (isBoostPass ? 3.5 : 6.0) && progradeDot > -0.35;

    this.arcVisible = true;
    this.arcGold = inCorridor;
    this.arcBodyId = nearRec.id;
    this.arcBendDeg = bendDeg;

    // Update 48 glowing sphere beads (luminous cyan -> radiant gold in prograde corridor -> blazing white-gold during Oberth boost!)
    const camPos = (typeof camera !== 'undefined' && camera) ? camera.position : G.pos;
    const nearFade = clamp(1.0 - (nearDist / Math.max(nearThreshold, 1)) * 0.58, 0.38, 1.0);
    const isBoostingNow = !!(G.boostT > 0 || (G.overdriveT || 0) > 0.05);
    const oberthHot = inCorridor && isBoostingNow;
    this._quat.identity();

    for (let i = 0; i < N; i++) {
      if (impactIdx >= 0 && i >= impactIdx) {
        this._scale.set(0, 0, 0);
        this._mat4.compose(this._arcPts[i], this._quat, this._scale);
        inst.setMatrixAt(i, this._mat4);
        continue;
      }
      const pt = this._arcPts[i];
      const u = i / (N - 1);
      const wave = 0.80 + 0.20 * Math.sin(nowT * (oberthHot ? 11.5 : 7.6) - i * 0.42);
      const beadDist = camPos.distanceTo(pt);
      const baseBead = clamp(0.11 + beadDist * 0.0042, 0.13, 0.62);
      const sz = baseBead * lerp(1.08, 0.42, u) * (0.92 + 0.14 * wave) * (oberthHot ? 1.32 : inCorridor ? 1.18 : 1.0);
      this._scale.set(sz, sz, sz);
      this._mat4.compose(pt, this._quat, this._scale);
      inst.setMatrixAt(i, this._mat4);

      const taper = (1.0 - u * 0.68) * wave * nearFade;
      if (inCorridor) {
        this._col.copy(this._colGoldHot).lerp(this._colGold, clamp(u * (oberthHot ? 0.85 : 1.25), 0, 1)).multiplyScalar(taper * (oberthHot ? 1.68 : 1.32));
      } else {
        this._col.copy(this._colCyanHot).lerp(this._colCyan, clamp(u * 1.15, 0, 1)).multiplyScalar(taper * 1.12);
      }
      inst.setColorAt(i, this._col);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.visible = true;

    // Show gold-arc hint ONLY when this.arcVisible === true (and never while CameraDirector/FirstLight is busy!)
    if (this.arcVisible && inCorridor && !cinBusy && G.assistHinted && !G.assistHinted.has(nearRec.id) && (G.bannerTimer || 0) <= 0) {
      G.assistHinted.add(nearRec.id);
      if (typeof showBanner === 'function') {
        const nm = typeof esc === 'function' ? esc(nearRec.def?.name || nearRec.id) : (nearRec.def?.name || nearRec.id);
        showBanner(`Skim the <b>gold arc</b> past ${nm} — hold <b>Shift Boost</b> at periapsis for an ⚡ Oberth Slingshot!`, 3.2);
      }
    }

    // Grant silky gravity-slingshot / Oberth periapsis impulse during genuine manual passes
    // (envelope-relative speed gate works around EVERY planet & large moon; NEVER fires on orbit exit!)
    const curR = G.pos.distanceTo(bodyPos);
    let departedLocked = false;
    if (typeof G !== 'undefined' && G && G._slingshotDepartedBodyId === nearRec.id) {
      const rearmR = Math.max(corrMax + 42, capR + 64, rEff * 3.0 + 36, R * 3.6 + 32);
      if (curR > rearmR) G._slingshotDepartedBodyId = null;
      else departedLocked = true;
    }
    const baseEnv = (typeof G !== 'undefined' && G && G._lastBaseMaxSpd) ? G._lastBaseMaxSpd : 4.85;
    const minSlingshotSpd = Math.min(8.0, Math.max(2.4, baseEnv * 0.30));
    const bodyLockUntil = (typeof G !== 'undefined' && G && G._slingshotBodyUntil) ? (G._slingshotBodyUntil[nearRec.id] || 0) : 0;
    const canSlingshot = !departedLocked && this._manualFlightT > 1.2 && this._orbitExitGuardT <= 0 && spd >= minSlingshotSpd && performance.now() >= bodyLockUntil;
    if (canSlingshot && inCorridor && curR >= corrMin && curR <= corrMax && !(this._slingshotCD.get(nearRec.id) > 0)) {
      this._vDir.copy(G.pos).sub(bodyPos).divideScalar(Math.max(curR, 0.001));
      const radialDot = this._vStartDir.dot(this._vDir);
      if (Math.abs(radialDot) < 0.72) {
        const periapsisRatio = clamp(1 - (curR - corrMin) / Math.max(1, corrMax - corrMin), 0, 1);
        this._triggerSlingshot(nearRec, { oberth: isBoostingNow, periapsisRatio, dist: curR, bendDeg });
      }
    }
  }

  _triggerSlingshot(rec, opts = {}) {
    this._slingshotCD.set(rec.id, 18);
    if (typeof onGravityAssist === 'function') {
      onGravityAssist(rec, opts);
      return;
    }
    const isOberth = !!(opts?.oberth || G.boostT > 0 || (G.overdriveT || 0) > 0.05);
    G._slingshotBodyUntil = G._slingshotBodyUntil || {};
    G._slingshotBodyUntil[rec.id] = performance.now() + 20000;
    const surgeMul = isOberth ? 1.45 : 1.25;
    const dur = isOberth ? 2.6 : 1.8;
    G.boostT = Math.max(G.boostT || 0, dur);
    if (isOberth) {
      G._oberthT = Math.max(G._oberthT || 0, 2.6);
      G.capacitor = Math.min(1, (G.capacitor ?? 1) + 0.35);
      G.boostCD = 0;
    }
    const baseEnv = (typeof G !== 'undefined' && G && G._lastBaseMaxSpd) ? G._lastBaseMaxSpd : 5.0;
    const impulseCap = Math.max(12, baseEnv * 3.5);
    G.speed = Math.min(impulseCap, Math.max((G.speed || 0) * surgeMul, baseEnv * surgeMul));
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
      V5Flight.vel3.multiplyScalar(surgeMul);
      const len3 = V5Flight.vel3.length();
      if (len3 > impulseCap) V5Flight.vel3.multiplyScalar(impulseCap / len3);
    }
    const rm = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
    const shakeScale = typeof window !== 'undefined' ? (window.EngineConfig?.v?.shakeScale ?? 1) : 1;
    if (!rm) G.shake = Math.max(G.shake || 0, (isOberth ? 0.42 : 0.32) * shakeScale);
    if (typeof composer !== 'undefined' && composer && !rm) {
      composer.warpIntensity = Math.max(composer.warpIntensity || 0, isOberth ? 0.46 : 0.38);
    }
    if (typeof fx !== 'undefined' && fx && fx.burst) {
      this._vTmp.copy(G.pos);
      fx.burst(this._vTmp, {
        count: isOberth ? 44 : 32, speed: isOberth ? 10 : 8.5, size: 0.46, life: 0.85,
        colors: [0xffd166, 0xfff3b8, 0xffa833]
      });
    }
    if (typeof audio !== 'undefined' && audio) {
      if (isOberth && audio.oberthSlingshot) audio.oberthSlingshot();
      else audio.slingshot?.();
      audio.crystal?.(true);
    }
    if (typeof SAVE !== 'undefined' && SAVE) {
      SAVE.crystals = (SAVE.crystals || 0) + (isOberth ? 12 : 10);
      SAVE.assists = (SAVE.assists || 0) + 1;
      if (typeof persistSave === 'function') persistSave();
      if (typeof updateHudReadouts === 'function') updateHudReadouts();
    }
    if (typeof missionEvent === 'function') missionEvent('assist', { bodyId: rec.id, oberth: isOberth });
    if (typeof showBanner === 'function' && !this._isCinematicBusy()) {
      const name = typeof esc === 'function' ? esc(rec.def?.name || rec.id) : (rec.def?.name || rec.id);
      showBanner(isOberth ? `<b>⚡ OBERTH SLINGSHOT · ${name}</b> (+45% surge · +12 ◆)` : `<b>Gravity Slingshot around ${name}!</b> +25% Speed · +10 ◆`, 3.6);
    }
  }

  // ==========================================================================
  // 2. Interactive Oort Cloud Comet Launcher (Keplerian 2-Body Dive — F16)
  // ==========================================================================
  _buildCometNucleus() {
    // Deterministic 3D value-noise FBM for craggy multi-lobe icy potato sculpting
    const hash3 = (x, y, z) => {
      const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
      return h - Math.floor(h);
    };
    const noise3 = (x, y, z) => {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx = x - ix, fy = y - iy, fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
      const lerp1 = (a, b, t) => a + (b - a) * t;
      const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz);
      const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
      const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
      const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
      return lerp1(
        lerp1(lerp1(n000, n100, ux), lerp1(n010, n110, ux), uy),
        lerp1(lerp1(n001, n101, ux), lerp1(n011, n111, ux), uy),
        uz
      );
    };
    const fbm3 = (x, y, z) =>
      noise3(x, y, z) * 0.56
      + noise3(x * 2.13 + 3.7, y * 2.13 - 1.9, z * 2.13 + 2.3) * 0.29
      + noise3(x * 4.41 - 2.1, y * 4.41 + 4.3, z * 4.41 - 3.1) * 0.15;

    // Smooth high-segment indexed sphere displaced into a sculpted Rosetta 67P bilobed craggy icy nucleus
    // (welded vertices + smooth logistic lobe transition ensure silky normals with zero facets or neck steps!)
    const geo = new THREE.SphereGeometry(1.15, 64, 44);
    const posAttr = geo.attributes.position;
    const pits = [
      [0.64, 0.45, -0.62, 0.22],
      [-0.58, 0.52, 0.62, 0.19],
      [0.32, -0.78, 0.54, 0.17],
      [-0.74, -0.35, -0.57, 0.21]
    ];
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i), vy = posAttr.getY(i), vz = posAttr.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len, ny = vy / len, nz = vz / len;
      // Multi-lobe bilobed silhouette (Rosetta 67P / Halley potato waist + smooth asymmetric lobes)
      const neck = 1.0 - 0.24 * Math.exp(-Math.pow((nz - 0.14) / 0.29, 2));
      const lobeT = 1.0 / (1.0 + Math.exp(-(nz - 0.14) / 0.14));
      const lobe = 1.08 - 0.22 * lobeT;
      const ridge = 0.82 + 0.38 * fbm3(nx * 2.45 + 1.3, ny * 2.45 - 0.7, nz * 2.45 + 2.1);
      let crater = 1.0;
      for (let k = 0; k < pits.length; k++) {
        const dx = nx - pits[k][0], dy = ny - pits[k][1], dz = nz - pits[k][2];
        const d2 = dx * dx + dy * dy + dz * dz;
        crater -= pits[k][3] * Math.exp(-d2 * 9.0) * (1.0 - 0.35 * Math.exp(-d2 * 26.0));
      }
      const rScale = ridge * crater;
      posAttr.setXYZ(
        i,
        vx * 1.24 * lobe * neck * rScale,
        vy * 0.96 * lobe * neck * rScale,
        vz * 1.68 * rScale
      );
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    // Photorealistic dark carbonaceous dust crust + exposed crystalline water-ice cliffs & glowing vents
    const nucMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 },
        uHeat: { value: 0.45 }
      },
      vertexShader: `
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        varying vec3 vWorldN;
        void main() {
          vLocal = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uHeat;
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        varying vec3 vWorldN;
        float h3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float n3(vec3 x) {
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(h3(i), h3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(h3(i + vec3(0.0, 1.0, 0.0)), h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
            mix(mix(h3(i + vec3(0.0, 0.0, 1.0)), h3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(h3(i + vec3(0.0, 1.0, 1.0)), h3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
            f.z
          );
        }
        float fbm(vec3 p) {
          return n3(p) * 0.55 + n3(p * 2.2 + vec3(2.3, -1.7, 1.9)) * 0.30 + n3(p * 4.7 - vec3(1.4, 3.1, -2.5)) * 0.15;
        }
        void main() {
          vec3 N = normalize(vWorldN);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(-vWorldPos); // Sun sits at world origin (0, 0, 0)
          float f1 = fbm(vLocal * 1.9 + vec3(1.1, -0.5, 0.8));
          float f2 = fbm(vLocal * 5.2 - vec3(2.4, 1.2, -1.8));
          // Dark charred silicate regolith crust vs exposed bright crystalline water-ice cliffs
          vec3 dustDark = vec3(0.10, 0.12, 0.16);
          vec3 dustMid  = vec3(0.26, 0.29, 0.35);
          vec3 icePatch = vec3(0.76, 0.94, 1.0);
          float iceMask = smoothstep(0.58, 0.78, f1 * 0.72 + f2 * 0.28);
          float frostVein = smoothstep(0.68, 0.84, f2);
          vec3 albedo = mix(mix(dustDark, dustMid, smoothstep(0.28, 0.72, f1)), icePatch, clamp(iceMask * 0.78 + frostVein * 0.45, 0.0, 1.0));
          float ndl = max(dot(N, L), 0.0);
          float lit = 0.16 + ndl * 1.12;
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.8);
          // Sublimating cyan-white outgassing glow concentrated on sunlit ice veins (no artificial rim shell)
          float ventPulse = 0.82 + 0.18 * sin(uTime * 4.6 + f1 * 12.0);
          vec3 ventGlow = vec3(0.55, 0.92, 1.0) * frostVein * (0.35 + 0.65 * ndl) * uHeat * 0.90 * ventPulse;
          vec3 rimGlow  = vec3(0.42, 0.88, 1.0) * fres * 0.24 * (0.40 + 0.60 * uHeat) * (0.30 + 0.70 * ndl);
          vec3 col = albedo * lit + ventGlow + rimGlow;
          gl_FragColor = vec4(col, 1.0);
        }`
    });

    const nucGrp = new THREE.Group();
    const nucMesh = new THREE.Mesh(geo, nucMat);
    nucGrp.add(nucMesh);

    // Zero faceted translucent cone/shell meshes around the bilobed nucleus:
    // ONLY the sculpted craggy icy bilobed nucleus + soft Gaussian radial coma sprites + silky ion & dust tails render!
    return { group: nucGrp, mat: nucMat, jetMat: null, jets: [] };
  }

  // Sleek crossed 3-plane tapered volumetric plasma/dust ribbon shader mesh (zero blotchy circles!)
  _buildCometRibbonTail(kind = 'ion') {
    const isIon = kind === 'ion';
    const planes = isIon ? [0, Math.PI / 3, (2 * Math.PI) / 3] : [0.12, 1.08, 2.08];
    const segZ = 48;
    const segW = 4;
    const vertsPerPlane = (segZ + 1) * (segW + 1);
    const totalVerts = planes.length * vertsPerPlane;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const indices = [];

    let vOff = 0;
    for (let pIdx = 0; pIdx < planes.length; pIdx++) {
      const ang = planes[pIdx];
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = -sa, ny = ca;
      const baseVertex = pIdx * vertsPerPlane;
      for (let iz = 0; iz <= segZ; iz++) {
        const u = iz / segZ; // 0 = nucleus/coma root, 1 = far tail tip
        for (let iw = 0; iw <= segW; iw++) {
          const s = (iw / segW) * 2 - 1; // -1 .. +1 across ribbon width
          positions[vOff * 3] = ca * s;
          positions[vOff * 3 + 1] = sa * s;
          positions[vOff * 3 + 2] = u;
          normals[vOff * 3] = nx;
          normals[vOff * 3 + 1] = ny;
          normals[vOff * 3 + 2] = 0;
          uvs[vOff * 2] = u;
          uvs[vOff * 2 + 1] = s * 0.5 + 0.5;
          vOff++;
        }
      }
      for (let iz = 0; iz < segZ; iz++) {
        for (let iw = 0; iw < segW; iw++) {
          const a = baseVertex + iz * (segW + 1) + iw;
          const b = a + 1;
          const c = a + (segW + 1);
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uTime: typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 },
        uLen: { value: isIon ? 140.0 : 115.0 },
        uWidth: { value: isIon ? 1.0 : 1.35 },
        uCurve: { value: isIon ? 0.0 : 0.0048 },
        uBright: { value: isIon ? 1.15 : 1.45 },
        uColorCore: { value: new THREE.Color(isIon ? 0xdffbff : 0xfff4d4) },
        uColorMid: { value: new THREE.Color(isIon ? 0x3ecbff : 0xf6c36a) },
        uColorEdge: { value: new THREE.Color(isIon ? 0x1a68e8 : 0xd07c2e) },
        uIsIon: { value: isIon ? 1.0 : 0.0 }
      },
      vertexShader: `
        uniform float uTime, uLen, uWidth, uCurve, uIsIon;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldN;
        void main() {
          vUv = uv;
          float u = position.z;
          float z = 1.05 + u * uLen;
          // Smooth physical flare: narrow luminous plasma beam vs broad graceful sweeping dust fan
          float halfW = (uIsIon > 0.5)
            ? (1.15 + pow(max(u, 0.0001), 0.85) * uLen * 0.058) * uWidth
            : (2.10 + pow(max(u, 0.0001), 0.92) * uLen * 0.165) * uWidth;
          vec3 p = vec3(position.x * halfW, position.y * halfW, z);
          if (uIsIon > 0.5) {
            // Subtle solar-wind Alfven wave filament ripple along the straight blue plasma tail
            float wave = sin(u * 14.0 - uTime * 3.4) * 0.55 + sin(u * 27.0 - uTime * 5.2) * 0.25;
            p.x += wave * u * 1.65;
            p.y += cos(u * 11.0 - uTime * 2.8) * u * 0.95;
          } else {
            // Graceful Keplerian radiation-pressure curve fanning cleanly in 3D (+Y & +X) so twin tails separate crisply!
            float bend = uCurve * z * z;
            p.x += bend * 0.58;
            p.y += bend * 0.78;
          }
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime, uBright, uIsIon;
        uniform vec3 uColorCore, uColorMid, uColorEdge;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldN;
        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        void main() {
          float u = vUv.x;
          float s = vUv.y * 2.0 - 1.0;
          float r2 = s * s;
          // Ultra-soft Gaussian cross-section (ZERO hard edges or circular blotches)
          float crossEnv = (uIsIon > 0.5)
            ? exp(-r2 * 7.8) + 0.36 * exp(-r2 * 24.0)
            : exp(-r2 * 4.4) * (1.0 - 0.18 * smoothstep(0.0, 1.0, s));
          // Seamless root attachment right out of the glowing cyan coma -> silky long exponential tail fade-out
          float axialEnv = smoothstep(0.0, 0.028, u) * pow(max(1.0 - u, 0.0001), uIsIon > 0.5 ? 1.45 : 1.55);

          float flowSpd = uIsIon > 0.5 ? 1.55 : 0.34;
          float nA = noise2(vec2(u * (uIsIon > 0.5 ? 6.5 : 3.2) - uTime * flowSpd, s * (uIsIon > 0.5 ? 9.5 : 4.2)));
          float nB = noise2(vec2(u * (uIsIon > 0.5 ? 15.0 : 7.5) - uTime * flowSpd * 1.6, s * (uIsIon > 0.5 ? 19.0 : 8.5) + 3.1));
          float filaments = (uIsIon > 0.5)
            ? (0.58 + 0.55 * nA * (0.65 + 0.35 * nB) + 0.25 * exp(-abs(s) * 14.0))
            : (0.72 + 0.34 * nA + 0.16 * nB);

          // View-angle normalization across the 3 intersecting planes eliminates edge-on seams
          vec3 N = normalize(vWorldN);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float viewSoft = 0.28 + 0.72 * pow(max(abs(dot(N, V)), 0.0001), 0.55);

          float intensity = crossEnv * axialEnv * filaments * viewSoft * uBright * (uIsIon > 0.5 ? 0.42 : 0.34);
          vec3 col = mix(uColorMid, uColorCore, exp(-r2 * 16.0) * (1.0 - u * 0.65));
          col = mix(col, uColorEdge, clamp(u * 0.72 + abs(s) * 0.45, 0.0, 1.0));
          gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
        }`
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = isIon ? 9 : 8;
    return mesh;
  }

  // Subtle pinpoint starlight dust & ionized motes inside the tails (strictly <= 4px — zero giant blobs!)
  _buildCometSparkles(count = 320) {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seed[i * 4] = Math.random();
      seed[i * 4 + 1] = Math.random() * Math.PI * 2;
      seed[i * 4 + 2] = Math.pow(Math.random(), 1.4);
      seed[i * 4 + 3] = 0.5 + Math.random() * 0.9; // <0.95 -> ion/dust mix
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 },
        uLen: { value: 120.0 },
        uCurve: { value: 0.0042 },
        uBright: { value: 0.9 }
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform float uTime, uLen, uCurve;
        varying float vA;
        varying float vGold;
        void main() {
          float isDust = step(0.45, aSeed.w - 0.5);
          vGold = isDust;
          float u = fract(aSeed.x + uTime * (isDust > 0.5 ? 0.022 : 0.055) * aSeed.w);
          float z = 2.0 + u * uLen * (isDust > 0.5 ? 0.85 : 1.0);
          float r = (0.8 + z * (isDust > 0.5 ? 0.11 : 0.045)) * aSeed.z;
          float bend = isDust > 0.5 ? uCurve * z * z : 0.0;
          vec3 p = vec3(cos(aSeed.y) * r + bend * 0.58, sin(aSeed.y) * r + bend * 0.78, z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = smoothstep(0.0, 0.07, u) * pow(max(1.0 - u, 0.0001), 1.35) * (0.55 + 0.45 * sin(uTime * 5.0 + aSeed.y * 7.0));
          gl_PointSize = clamp((1.5 + (1.0 - aSeed.z) * 2.2), 1.0, 4.2);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uBright;
        varying float vA;
        varying float vGold;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = exp(-r * r * 26.0) * vA * uBright * 0.75;
          vec3 col = mix(vec3(0.68, 0.94, 1.0), vec3(1.0, 0.88, 0.62), vGold);
          gl_FragColor = vec4(col * a, a);
        }`
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    return pts;
  }

  // Dedicated 128x128 smooth radial Gaussian coma texture (alpha = exp(-r*r*5.8) * smoothstep(1.0, 0.72, r))
  // Hitting exact 0.0 well before the texture border eliminates any visible circular outer shell rim!
  _getComaTex() {
    if (this._comaTex) return this._comaTex;
    if (typeof document === 'undefined') return null;
    const size = 128;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5) / half - 1.0;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5) / half - 1.0;
        const r = Math.hypot(nx, ny);
        const t = clamp((1.0 - r) / (1.0 - 0.72), 0.0, 1.0); // smoothstep(1.0, 0.72, r)
        const edge = t * t * (3.0 - 2.0 * t);
        const alpha = r >= 1.0 ? 0.0 : Math.exp(-r * r * 5.8) * edge;
        const idx = (y * size + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(clamp(alpha, 0.0, 1.0) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    if (typeof markShared === 'function') {
      markShared(tex);
      this._comaTex = tex;
    }
    return tex;
  }

  _hideAutopilotHud() {
    if (typeof show === 'function') show('autopilot-hud', false);
    if (typeof document !== 'undefined') document.getElementById('autopilot-hud')?.classList.add('hidden');
  }

  _restorePreFollow(opts = {}) {
    const snap = this._preFollow;
    if (!snap) return false;
    this._preFollow = null;
    if (opts.skipRestore) {
      if (typeof G !== 'undefined' && G && !(typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active)) {
        G.speed = 0;
        G.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
      }
      return false;
    }
    if (typeof G === 'undefined' || !G || !G.pos) return false;

    const wRef = typeof world !== 'undefined' ? world : null;
    const sRef = typeof signatures !== 'undefined' ? signatures : null;
    let hostCenter = null;
    if (snap.hostId) {
      if (snap.hostKind === 'sig') {
        const it = sRef?.get(snap.hostId);
        if (it?.worldPos) hostCenter = it.worldPos;
      } else if (wRef) {
        const rec = wRef.bodies?.get(snap.hostId);
        if (rec?.worldPos) hostCenter = rec.worldPos;
      }
    }
    if (!hostCenter && snap.orbitTarget && wRef) {
      if (snap.orbitTarget.kind === 'world') {
        const rec = wRef.bodies?.get(snap.orbitTarget.id);
        if (rec?.worldPos) hostCenter = rec.worldPos;
      } else if (snap.orbitTarget.kind === 'sig') {
        const it = sRef?.get(snap.orbitTarget.id);
        if (it?.worldPos) hostCenter = it.worldPos;
      }
    }

    // Restore exact host-relative pose at the host planet/moon's CURRENT orbital position
    // (NEVER dropping the ship behind an orbiting planet outside its SOI!)
    const offset = snap.relOffset || snap.orbitOffset;
    if (hostCenter && offset) {
      G.pos.copy(hostCenter).add(offset);
    } else {
      G.pos.copy(snap.pos);
    }
    G.alt = G.pos.y;
    G.heading = snap.heading;
    G.speed = 0;
    G.yawVel = 0;
    G.bank = 0;
    G.pitch = 0;
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
      V5Flight.vel3.set(0, 0, 0);
      V5Flight.climbRate = 0;
    }
    if (typeof ship !== 'undefined' && ship && ship.root) {
      ship.root.position.copy(G.pos);
      ship.root.rotation.set(0, G.heading, 0);
    }
    if (typeof eveHud !== 'undefined' && eveHud) {
      eveHud._hasPrevShipPos = false;
      eveHud._emaSpeedKms = 0;
      if (eveHud._prevShipPos) eveHud._prevShipPos.copy(G.pos);
    }

    const inRoam = G.state === 'run' && G.phase === 'roam';
    if (inRoam && snap.selected && typeof selectTarget === 'function') {
      selectTarget(snap.selected.kind, snap.selected.id, true);
    }

    let frameCenter = hostCenter;
    if (inRoam && snap.orbitTarget && typeof orbitPilot !== 'undefined' && orbitPilot && typeof orbitPilot.engage === 'function' && wRef) {
      const arr = orbitPilot.engage(snap.orbitTarget, G.pos, wRef, sRef);
      if (arr && arr.center) frameCenter = arr.center;
    } else {
      this._hideAutopilotHud();
    }

    if (!frameCenter && snap.selected && wRef) {
      if (snap.selected.kind === 'world') frameCenter = wRef.bodies?.get(snap.selected.id)?.worldPos || null;
      else if (snap.selected.kind === 'sig') frameCenter = sRef?.get(snap.selected.id)?.worldPos || null;
    }

    const camD = snap.camDist || (typeof CAM_DIST !== 'undefined' ? CAM_DIST.world : 5.8);
    const camEl = snap.camEl !== undefined ? snap.camEl : 0.22;
    if (frameCenter && typeof frameSpaceCameraOn === 'function') {
      frameSpaceCameraOn(frameCenter, camD, camEl);
    } else {
      if (snap.camAz !== undefined) G.camAz = snap.camAz;
      G.camEl = camEl;
      G.camDist = camD;
      G.camAzVel = 0;
      G.camElVel = 0;
    }
    if (typeof camera !== 'undefined' && camera) {
      const cosEl = Math.cos(G.camEl || 0.22), sinEl = Math.sin(G.camEl || 0.22), d = G.camDist || camD;
      camera.position.set(
        G.pos.x + Math.sin(G.camAz || 0) * cosEl * d,
        G.pos.y + 0.24 + sinEl * d,
        G.pos.z + Math.cos(G.camAz || 0) * cosEl * d
      );
      camera.lookAt(G.pos.x, G.pos.y + 0.30 + d * 0.055, G.pos.z);
    }
    G.camReady = false;
    return true;
  }

  launchOortComet(opts = {}) {
    if (typeof scene === 'undefined' || !scene || typeof GEO === 'undefined') return false;
    this.clearOortComet(true);
    this._ensurePill();

    // Elliptical Keplerian orbit: aphelion r_a = 1980 u (~5.75 AU — right inside 6.0 AU so tails blaze immediately!),
    // perihelion r_p = 300 u (~0.32 AU), half-period ~= 30 seconds!
    const rA = opts.aphelion || 1980;
    const rP = opts.perihelion || 300;
    const a = (rA + rP) * 0.5;
    const mu = this._cometGM;
    const vA = Math.sqrt(Math.max(10, mu * (2 / rA - 1 / a)));

    // Choose azimuth near current player quadrant so approach feels dramatic & scenic
    const baseAz = (typeof G !== 'undefined' && G && G.pos && (G.pos.x * G.pos.x + G.pos.z * G.pos.z) > 100)
      ? Math.atan2(G.pos.z, G.pos.x) + 0.36
      : 0.48;
    const inc = 0.20; // ~11.5 deg inclination above ecliptic for dramatic 3D dive
    const cInc = Math.cos(inc), sInc = Math.sin(inc);
    const cAz = Math.cos(baseAz), sAz = Math.sin(baseAz);

    // uR = (cAz * cInc, sInc, sAz * cInc), uT = (-sAz, 0, cAz) (exact orthogonal unit pair)
    this._cometPos.set(cAz * cInc * rA, sInc * rA, sAz * cInc * rA);
    this._cometVel.set(-sAz * vA, 0, cAz * vA);
    this._cometPrevRadial = -1;

    // Build comet scene hierarchy (all non-shared resources live under _cometRoot -> clean disposeTree!)
    const root = new THREE.Group();
    root.name = 'v6-oort-comet-root';
    const body = new THREE.Group();
    body.position.copy(this._cometPos);
    root.add(body);

    // Sculpted craggy multi-lobe icy potato nucleus + glowing cyan-white sublimating ice jets
    const nucBuilt = this._buildCometNucleus();
    const nucleus = nucBuilt.group;
    body.add(nucleus);

    // Soft Gaussian cyan-white coma halo strictly offset behind the entire ±2.3 u bilobed nucleus
    // along -camDir (both per-frame AND at render time) so ZERO back lobe can ever poke behind it!
    const comaTex = this._getComaTex();
    const comaIn = new THREE.Sprite(new THREE.SpriteMaterial({
      map: comaTex, color: 0xe6fdff, transparent: true, opacity: 0.58,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, fog: false
    }));
    comaIn.scale.set(10.5, 10.5, 1);
    const comaOut = new THREE.Sprite(new THREE.SpriteMaterial({
      map: comaTex, color: 0x4ad8ff, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, fog: false
    }));
    comaOut.scale.set(24, 24, 1);
    const placeComaBehind = (sp, backDist) => (_r, _s, cam) => {
      if (!cam || !this._cometBody) return;
      this._vCamDir.copy(cam.position).sub(this._cometPos);
      if (this._vCamDir.lengthSq() > 1e-6) this._vCamDir.normalize();
      else this._vCamDir.set(0, 0, 1);
      sp.position.copy(this._vCamDir).multiplyScalar(-backDist);
      sp.updateMatrix();
      sp.matrixWorld.multiplyMatrices(this._cometBody.matrixWorld, sp.matrix);
    };
    comaIn.onBeforeRender = placeComaBehind(comaIn, 3.8);
    comaOut.onBeforeRender = placeComaBehind(comaOut, 4.5);
    body.add(comaOut, comaIn);

    // Anti-sunward twin silky tapered volumetric ribbon tails (straight blue ION + curved warm-gold DUST)
    const tailPivot = new THREE.Group();
    body.add(tailPivot);

    const ionTail = this._buildCometRibbonTail('ion');
    const dustTail = this._buildCometRibbonTail('dust');
    const sparkles = this._buildCometSparkles(320);
    tailPivot.add(dustTail, ionTail, sparkles);

    // Pooled InstancedMesh of delicate cyan orbital telemetry beads (reuses shared GEO.sphereLo!)
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const trailInst = new THREE.InstancedMesh(GEO.sphereLo, trailMat, this._cometTrailCount);
    trailInst.frustumCulled = false;
    trailInst.renderOrder = 7;
    this._scale.set(0, 0, 0);
    this._mat4.compose(this._vTmp.set(0, 0, 0), this._quat.identity(), this._scale);
    for (let i = 0; i < this._cometTrailCount; i++) {
      trailInst.setMatrixAt(i, this._mat4);
      trailInst.setColorAt(i, this._colCometHi);
    }
    trailInst.instanceMatrix.needsUpdate = true;
    if (trailInst.instanceColor) trailInst.instanceColor.needsUpdate = true;
    root.add(trailInst);

    scene.add(root);

    this._cometRoot = root;
    this._cometBody = body;
    this._cometNucleus = nucleus;
    this._cometNucMat = nucBuilt.mat;
    this._cometJetMat = nucBuilt.jetMat;
    this._cometJets = nucBuilt.jets;
    this._cometComaIn = comaIn;
    this._cometComaOut = comaOut;
    this._cometJetCore = null;
    this._cometTailPivot = tailPivot;
    this._cometIon = ionTail;
    this._cometDust = dustTail;
    this._cometSparkles = sparkles;
    this._cometTrailInst = trailInst;
    this._cometTrailLen = 0;
    this._cometTrailHead = 0;
    this._cometTrailDist = 0;
    this._cometAU = typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(rA) : (rA / 814);
    this._cometKms = Math.max(4, vA * 0.255);
    this.cometActive = true;
    this.cometFollow = false;
    this._usingDirector = false;

    // Seed visible Oort origin trail extending outward behind spawn point
    const seedCount = 14;
    for (let i = seedCount; i >= 0; i--) {
      const f = i / seedCount;
      const distBack = f * 720;
      const sideBack = f * 200;
      this._vTmp.set(
        this._cometPos.x + cAz * cInc * distBack + sAz * sideBack,
        this._cometPos.y + sInc * distBack,
        this._cometPos.z + sAz * cInc * distBack - cAz * sideBack
      );
      this._pushCometTrailPoint(this._vTmp);
    }

    this._syncCometVisuals(0.016, typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : 0);
    this._updateCometPill(true);

    if (typeof audio !== 'undefined' && audio) {
      audio.sigLock?.(2);
    }
    if (opts.follow) {
      this.followComet(true);
    } else if (typeof showBanner === 'function' && !this._isCinematicBusy()) {
      showBanner('<b>☄ Oort Cloud Comet launched!</b> Watch it plunge &amp; ignite — tap <b>Follow</b> to ride alongside.', 4.0);
    }
    return true;
  }

  _pushCometTrailPoint(pos) {
    const N = this._cometTrailCount;
    this._cometTrailPts[this._cometTrailHead].copy(pos);
    this._cometTrailHead = (this._cometTrailHead + 1) % N;
    if (this._cometTrailLen < N) this._cometTrailLen++;
  }

  _computeCometCamPos(out) {
    // Tight sunlit co-moving 3/4 framing: craggy icy nucleus stays locked squarely in the left third
    // while twin straight blue ion + curved warm-gold dust tails stream across the right two-thirds!
    const p = this._cometPos;
    const r = Math.max(p.length(), 1);
    this._vAway.copy(p).divideScalar(r); // anti-sunward tailDir
    this._vTmp.set(-this._vAway.z, 0, this._vAway.x); // tailDir x up (broadside -> nucleus on left)
    if (this._vTmp.lengthSq() < 0.001) this._vTmp.set(1, 0, 0);
    this._vTmp.normalize();
    return out.copy(p)
      .addScaledVector(this._vTmp, 9.5)
      .addScaledVector(this._vAway, -6.2)
      .addScaledVector(this._vUp, 2.8);
  }

  _computeCometLookAt(out) {
    // Lead lookAt slightly tail-ward along +tailDir so the nucleus stays locked cleanly in the left third
    const p = this._cometPos;
    const r = Math.max(p.length(), 1);
    this._vAway.copy(p).divideScalar(r);
    return out.copy(p)
      .addScaledVector(this._vAway, 3.2)
      .addScaledVector(this._vUp, 0.35);
  }

  followComet(on) {
    if (!this.cometActive) {
      this.cometFollow = false;
      if (this._usingDirector) {
        this._usingDirector = false;
        window.CameraDirector?.release?.({ reason: 'comet_inactive' });
      }
      this._setShipHidden(false);
      this._restorePreFollow();
      this._updateCometPill(true);
      return false;
    }
    const want = on === undefined ? !this.cometFollow : !!on;
    if (!want) {
      this.cometFollow = false;
      if (this._usingDirector) {
        this._usingDirector = false;
        window.CameraDirector?.release?.({ reason: 'follow_off' });
      }
      this._setShipHidden(false);
      this._restorePreFollow();
      if (typeof G !== 'undefined' && G) G.camReady = false;
      this._updateCometPill(true);
      if (typeof audio !== 'undefined') audio?.tick?.();
      return false;
    }
    if (this.cometFollow) return true;
    if (typeof G === 'undefined' || G.state !== 'run') return false;
    if (G.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
    if (G.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
    if (typeof launchSim !== 'undefined' && launchSim && launchSim.active) launchSim.exit(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer.active) galaxyExplorer.exit(true);
    if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }

    // Snapshot pre-follow ship pose, host-relative offset & orbital lock BEFORE stopping orbitPilot
    // so releasing Follow ALWAYS returns to the host world's CURRENT orbital position!
    if (!this._preFollow && G.pos) {
      const wRef = typeof world !== 'undefined' ? world : null;
      const sRef = typeof signatures !== 'undefined' ? signatures : null;
      const orbTgt = (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active && orbitPilot.target)
        ? { ...orbitPilot.target }
        : null;
      let hostKind = null;
      let hostId = null;
      let relOffset = null;
      if (orbTgt && wRef) {
        const cPos = orbTgt.kind === 'world'
          ? wRef.bodies?.get(orbTgt.id)?.worldPos
          : sRef?.get(orbTgt.id)?.worldPos;
        if (cPos) {
          hostKind = orbTgt.kind;
          hostId = orbTgt.id;
          relOffset = G.pos.clone().sub(cPos);
        }
      }
      if (!hostId && wRef && wRef.bodies) {
        // Identify nearest planet/moon whose SOI contains the ship (radius-normalized so a passing moon never hijacks Earth)
        let bestRec = null;
        let bestScore = Infinity;
        for (const rec of wRef.bodies.values()) {
          if (!rec || !rec.worldPos || rec.id === 'comet') continue;
          const soi = typeof getBodySoiUnits === 'function' ? getBodySoiUnits(rec) : this._bodySOI(rec);
          const d = G.pos.distanceTo(rec.worldPos);
          const maxCap = rec.parentId ? Math.min(soi, Math.max((rec.radius || 1) * 5.0, 22)) : soi;
          if (d <= maxCap) {
            const score = d / Math.max(rec.radius || 1, 1);
            if (score < bestScore) {
              bestScore = score;
              bestRec = rec;
            }
          }
        }
        if (bestRec) {
          hostKind = 'world';
          hostId = bestRec.id;
          relOffset = G.pos.clone().sub(bestRec.worldPos);
        }
      }
      this._preFollow = {
        pos: G.pos.clone(),
        heading: G.heading || 0,
        alt: G.alt !== undefined ? G.alt : G.pos.y,
        speed: 0,
        camAz: G.camAz !== undefined ? G.camAz : 0,
        camEl: G.camEl !== undefined ? G.camEl : 0.22,
        camDist: G.camDist || (typeof CAM_DIST !== 'undefined' ? CAM_DIST.world : 5.8),
        hostKind,
        hostId,
        relOffset,
        orbitTarget: orbTgt,
        orbitOffset: relOffset,
        selected: (typeof eveHud !== 'undefined' && eveHud && eveHud.selected)
          ? { ...eveHud.selected }
          : null
      };
    }

    if (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active) warpDrive.cancel();
    if (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active) orbitPilot.stop();
    if (typeof clearTapFly === 'function') clearTapFly();
    if (typeof clearAutopilot === 'function') clearAutopilot();
    this._hideAutopilotHud();

    this.cometFollow = true;
    this._computeCometFlank(this._vFlank);
    this._vCurFlank.copy(this._vFlank);
    // Keep player ship tucked safely nearby (invisible during comet cinema) with zero residual velocity
    G.pos.copy(this._cometPos).add(this._vCurFlank);
    G.alt = G.pos.y;
    G.heading = Math.atan2(this._cometVel.x, this._cometVel.z);
    G.speed = 0;
    G.yawVel = 0;
    G.bank = 0;
    G.pitch = 0;
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
      V5Flight.vel3.set(0, 0, 0);
      V5Flight.climbRate = 0;
    }

    // Primary: frame the COMET directly via CameraDirector (shipAlpha: 0) with 1:1 zero-lag co-moving lock!
    const initPos = this._computeCometCamPos(this._camDesiredPos);
    const initLook = this._computeCometLookAt(this._camDesiredLook);
    this._dirPrevPos.copy(initPos);
    this._dirPrevLook.copy(initLook);
    if (typeof camera !== 'undefined' && camera) {
      camera.position.copy(initPos);
      camera.lookAt(initLook);
    }
    if (G.camPos) G.camPos.copy(initPos);
    if (G.camLook) G.camLook.copy(initLook);
    G.camReady = true;

    const hasDirector = typeof window !== 'undefined' && window.CameraDirector && typeof window.CameraDirector.frame === 'function';
    if (hasDirector) {
      this._usingDirector = true;
      const updSrc = typeof window.CameraDirector.update === 'function' ? window.CameraDirector.update.toString() : '';
      const frmSrc = window.CameraDirector.frame.toString();
      const nativeSnap = /\bsnap\b/.test(updSrc) || /\bsnap\b/.test(frmSrc);
      const posRateM = updSrc.match(/_curPos\.lerp\([^,]+,\s*1\s*-\s*Math\.exp\(-([\d.]+)/);
      const lookRateM = updSrc.match(/_curLook\.lerp\([^,]+,\s*1\s*-\s*Math\.exp\(-([\d.]+)/);
      const posRate = posRateM ? parseFloat(posRateM[1]) : 4.6;
      const lookRate = lookRateM ? parseFloat(lookRateM[1]) : 5.4;

      const onDirectorDone = (relOpts) => {
        const wasFollowing = this.cometFollow || !!this._preFollow;
        this.cometFollow = false;
        this._usingDirector = false;
        this._setShipHidden(false);
        const skipRestore = relOpts?.reason === 'phase'
          || relOpts?.reason === 'powers10'
          || relOpts?.reason === 'replaced'
          || (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active);
        if (wasFollowing) this._restorePreFollow({ skipRestore });
        if (typeof G !== 'undefined' && G) G.camReady = false;
        this._updateCometPill(true);
      };
      window.CameraDirector.frame({
        snap: true,
        camPos: (elapsed, safeDt) => {
          const desired = this._computeCometCamPos(this._camDesiredPos);
          if (nativeSnap || !safeDt || safeDt <= 1e-5) return this._camFramePos.copy(desired);
          // Exact discrete feedforward inversion of CameraDirector's exponential lerp -> 0.000 lag!
          const aP = 1 - Math.exp(-posRate * safeDt);
          return this._camFramePos.copy(desired).sub(this._dirPrevPos).divideScalar(Math.max(aP, 1e-4)).add(this._dirPrevPos);
        },
        lookAt: (elapsed, safeDt) => {
          const desired = this._computeCometLookAt(this._camDesiredLook);
          if (nativeSnap || !safeDt || safeDt <= 1e-5) return this._camFrameLook.copy(desired);
          const aL = 1 - Math.exp(-lookRate * safeDt);
          return this._camFrameLook.copy(desired).sub(this._dirPrevLook).divideScalar(Math.max(aL, 1e-4)).add(this._dirPrevLook);
        },
        onUpdate: (safeDt, elapsed, cam, gRef) => {
          if (gRef?.camPos) this._dirPrevPos.copy(gRef.camPos);
          else this._dirPrevPos.copy(this._camDesiredPos);
          if (gRef?.camLook) this._dirPrevLook.copy(gRef.camLook);
          else this._dirPrevLook.copy(this._camDesiredLook);
        },
        shipAlpha: 0,
        caption: 'Oort Cloud Comet · Live Keplerian Dive',
        sub: 'Twin ion & dust tails igniting as it plunges sunward',
        duration: 28,
        onRelease: onDirectorDone
      });
    } else {
      // Clean fallback when CameraDirector isn't present: directly point camera at comet & hide ship!
      this._usingDirector = false;
      this._setShipHidden(true);
      if (typeof showBanner === 'function') {
        showBanner('<b>☄ Oort Cloud Comet</b> · Twin ion &amp; dust tails igniting as it plunges sunward (WASD to break free)', 3.8);
      }
    }

    if (typeof composer !== 'undefined' && composer) composer.flash = Math.max(composer.flash || 0, 0.16);
    if (typeof audio !== 'undefined') audio?.orbitEngage?.();
    this._updateCometPill(true);
    return true;
  }

  _computeCometFlank(out) {
    // Keep ship co-moving cleanly beside the comet camera (sunlit side) for seamless lighting, audio & release
    const p = this._cometPos;
    const r = Math.max(p.length(), 1);
    this._vAway.copy(p).divideScalar(r);
    out.set(-this._vAway.z, 0, this._vAway.x);
    if (out.lengthSq() < 0.001) out.set(1, 0, 0);
    out.normalize().multiplyScalar(14.0).addScaledVector(this._vAway, -5.0);
    out.y += 3.2;
    return out;
  }

  updateOortComet(dt, t) {
    if (t !== undefined && this._lastCometT === t) return;
    if (t !== undefined) this._lastCometT = t;
    if (!this.cometActive || !this._cometRoot) return;

    const nowT = t !== undefined ? t : (typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : 0);

    // 4x sub-stepped symplectic Velocity Verlet 2-body solar gravity integration (rock-solid Keplerian ellipse!)
    const mu = this._cometGM;
    const subDt = Math.min(dt, 0.05) * 0.25;
    const halfDt2 = 0.5 * subDt * subDt;
    const halfDt = 0.5 * subDt;
    const p = this._cometPos;
    const v = this._cometVel;

    for (let s = 0; s < 4; s++) {
      const r2_0 = p.lengthSq() + 4.0;
      const invR3_0 = -mu / (r2_0 * Math.sqrt(r2_0));
      const ax0 = p.x * invR3_0, ay0 = p.y * invR3_0, az0 = p.z * invR3_0;

      p.x += v.x * subDt + ax0 * halfDt2;
      p.y += v.y * subDt + ay0 * halfDt2;
      p.z += v.z * subDt + az0 * halfDt2;

      const r2_1 = p.lengthSq() + 4.0;
      const invR3_1 = -mu / (r2_1 * Math.sqrt(r2_1));
      const ax1 = p.x * invR3_1, ay1 = p.y * invR3_1, az1 = p.z * invR3_1;

      v.x += (ax0 + ax1) * halfDt;
      v.y += (ay0 + ay1) * halfDt;
      v.z += (az0 + az1) * halfDt;
    }

    // Track perihelion passage (radial velocity crosses from inward < 0 to outward >= 0)
    const r = p.length();
    const spd = v.length();
    const radialVel = r > 0.01 ? (p.x * v.x + p.y * v.y + p.z * v.z) / r : 0;
    this._cometAU = typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(r) : (r / 814);
    this._cometKms = Math.max(4, spd * 0.255);

    if (this._cometPrevRadial < 0 && radialVel >= 0 && r < 460) {
      if (this.cometFollow || (typeof G !== 'undefined' && G.pos && G.pos.distanceTo(p) < 900)) {
        if (typeof showBanner === 'function' && !this._isCinematicBusy()) {
          showBanner(`<b>☄ Perihelion Whip!</b> Oort Comet blazing at ${Math.round(this._cometKms)} km/s (${this._cometAU.toFixed(2)} AU) — Kepler’s 2nd Law!`, 4.2);
        }
        if (typeof audio !== 'undefined') audio?.crystal?.(true);
      }
    }
    this._cometPrevRadial = radialVel;

    // Append Keplerian orbital breadcrumb bead every ~40 u of travel
    this._cometTrailDist += spd * dt;
    if (this._cometTrailDist >= 40) {
      this._cometTrailDist = 0;
      this._pushCometTrailPoint(p);
    }

    this._syncCometVisuals(dt, nowT);

    // Direct Comet Follow Mode: cinematic camera rides beside the comet nucleus; manual input breaks free cleanly
    if (this.cometFollow && typeof G !== 'undefined' && G) {
      const inRoam = G.state === 'run' && G.phase === 'roam';
      const mv = typeof readMove === 'function' ? readMove() : { mag: 0 };
      const userNavigating = !inRoam
        || (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active)
        || (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active)
        || G.tapFlyActive
        || !!G.targetPos;
      const override = userNavigating || mv.mag > 0.14;
      if (override) {
        this.cometFollow = false;
        if (this._usingDirector) {
          this._usingDirector = false;
          window.CameraDirector?.release?.({ reason: userNavigating ? 'phase' : 'input' });
        }
        this._setShipHidden(false);
        this._restorePreFollow({ skipRestore: userNavigating });
        G.camReady = false;
        this._updateCometPill(true);
      } else {
        this._hideAutopilotHud();
        this._computeCometFlank(this._vFlank);
        this._vCurFlank.lerp(this._vFlank, clamp(dt * 4.5, 0, 1));
        G.pos.copy(p).add(this._vCurFlank);
        G.alt = G.pos.y;
        const targetH = Math.atan2(v.x, v.z);
        let dh = targetH - G.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        G.heading += dh * clamp(dt * 6, 0, 1);
        G.speed = 0;
        G.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        if (typeof ship !== 'undefined' && ship && ship.root) {
          ship.root.position.copy(G.pos);
          ship.root.rotation.set(0, G.heading, 0);
        }
        // Fallback direct camera framing when CameraDirector isn't driving the camera
        if (this._usingDirector) {
          if (!window.CameraDirector?.busy) {
            this.cometFollow = false;
            this._usingDirector = false;
            this._setShipHidden(false);
            this._restorePreFollow();
            G.camReady = false;
            this._updateCometPill(true);
          }
        } else {
          this._setShipHidden(true);
          if (typeof camera !== 'undefined' && camera) {
            camera.position.copy(this._computeCometCamPos(this._camFramePos));
            camera.lookAt(this._computeCometLookAt(this._camFrameLook));
          }
        }
      }
    }

    // Throttle DOM readout update to ~10 Hz
    this._pillTick += dt;
    if (this._pillTick >= 0.10) {
      this._pillTick = 0;
      this._updateCometPill(false);
    }
  }

  _syncCometVisuals(dt, t) {
    const p = this._cometPos;
    const r = Math.max(p.length(), 1);
    this._cometBody.position.copy(p);

    // Slowly tumbling craggy multi-lobe nucleus & pulsing sublimating ice jets
    if (this._cometNucleus) {
      this._cometNucleus.rotation.x += dt * 0.34;
      this._cometNucleus.rotation.y += dt * 0.52;
      this._cometNucleus.rotation.z += dt * 0.21;
    }

    // Real inverse-power solar heating: 1 / Math.pow(Math.max(0.22, au), 1.35)
    // Clearly visible glowing coma + blue ion tail + warm-gold dust tail starting from 6.0 AU inward!
    const au = Math.max(0.22, this._cometAU || (typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(r) : r / 814));
    const solarFlux = 1 / Math.pow(au, 1.35);
    const onset = clamp((6.8 - au) / 0.8, 0.38, 1.0); // already luminous at 6.0 AU!
    const heatNorm = clamp(Math.log(1 + solarFlux * 4.5) / Math.log(1 + 7.72 * 4.5), 0.20, 1.0) * onset;

    if (this._cometNucMat?.uniforms?.uHeat) this._cometNucMat.uniforms.uHeat.value = heatNorm;
    if (this._cometJetMat?.uniforms?.uHeat) this._cometJetMat.uniforms.uHeat.value = heatNorm;
    if (this._cometJets && this._cometJets.length) {
      for (let i = 0; i < this._cometJets.length; i++) {
        const jm = this._cometJets[i];
        const ud = jm.userData;
        const pulse = 0.86 + 0.14 * Math.sin(t * 4.2 + ud.phase);
        const lenScale = lerp(0.55, 1.65, heatNorm) * pulse;
        const wScale = lerp(0.72, 1.28, heatNorm);
        jm.scale.set(ud.baseW * wScale, ud.baseLen * lenScale, ud.baseW * wScale);
      }
    }

    // Place both additive coma sprites strictly BEHIND the ±2.3 u tumbling nucleus from the camera's perspective
    // so opaque nucMesh (depthWrite: true) ALWAYS sits cleanly in front with ZERO ghost-shell bleed at any tumble angle!
    if (this.cometFollow) {
      this._computeCometCamPos(this._vCamDir).sub(p);
    } else if (typeof camera !== 'undefined' && camera) {
      this._vCamDir.copy(camera.position).sub(p);
    } else {
      this._vCamDir.set(0, 0, 1);
    }
    if (this._vCamDir.lengthSq() > 1e-6) this._vCamDir.normalize();
    else this._vCamDir.set(0, 0, 1);

    if (this._cometComaIn) {
      const sIn = lerp(8.2, 19.5, heatNorm) * (0.95 + 0.05 * Math.sin(t * 5.2));
      this._cometComaIn.position.copy(this._vCamDir).multiplyScalar(-3.8);
      this._cometComaIn.scale.set(sIn, sIn, 1);
      this._cometComaIn.material.opacity = lerp(0.48, 0.78, heatNorm);
    }
    if (this._cometComaOut) {
      const sOut = lerp(19.5, 44.0, heatNorm) * (0.96 + 0.04 * Math.cos(t * 3.4));
      this._cometComaOut.position.copy(this._vCamDir).multiplyScalar(-4.5);
      this._cometComaOut.scale.set(sOut, sOut, 1);
      this._cometComaOut.material.opacity = lerp(0.26, 0.50, heatNorm);
    }

    // Anti-sunward alignment: +Z of tailPivot ALWAYS streams directly away from the Sun (0,0,0)!
    if (this._cometTailPivot) {
      this._vAway.copy(p).multiplyScalar(1 + 24 / r);
      this._cometTailPivot.lookAt(this._vAway);
    }

    const ionLen = lerp(82, 265, heatNorm);
    const dustLen = lerp(68, 215, heatNorm);
    const dustCurve = 0.0062 * (110 / Math.max(70, dustLen));
    if (this._cometIon?.material?.uniforms) {
      const u = this._cometIon.material.uniforms;
      u.uLen.value = ionLen;
      u.uBright.value = lerp(0.95, 1.85, heatNorm);
      u.uWidth.value = lerp(0.88, 1.28, heatNorm);
      if (u.uCurve) u.uCurve.value = 0.0; // straight blue solar-wind plasma ion tail
    }
    if (this._cometDust?.material?.uniforms) {
      const u = this._cometDust.material.uniforms;
      u.uLen.value = dustLen;
      u.uBright.value = lerp(1.30, 2.25, heatNorm);
      u.uWidth.value = lerp(1.02, 1.54, heatNorm);
      if (u.uCurve) u.uCurve.value = dustCurve; // graceful curved warm-gold dust plume
    }
    if (this._cometSparkles?.material?.uniforms) {
      const u = this._cometSparkles.material.uniforms;
      u.uLen.value = dustLen;
      u.uCurve.value = dustCurve;
      u.uBright.value = lerp(0.62, 1.25, heatNorm);
    }

    // Update fading cyan orbital breadcrumb beads tracing the live Keplerian ellipse
    const tInst = this._cometTrailInst;
    if (tInst) {
      const N = this._cometTrailCount;
      const len = this._cometTrailLen;
      const startIdx = (this._cometTrailHead - len + N) % N;
      const camPos = (typeof camera !== 'undefined' && camera) ? camera.position : p;
      this._quat.identity();

      for (let i = 0; i < N; i++) {
        if (i >= len) {
          this._scale.set(0, 0, 0);
          this._mat4.compose(this._vTmp.set(0, 0, 0), this._quat, this._scale);
          tInst.setMatrixAt(i, this._mat4);
          continue;
        }
        const pt = this._cometTrailPts[(startIdx + i) % N];
        const ageFrac = (i + 1) / len; // 0 = oldest, 1 = newest
        // Delicate orbital telemetry dots (0.14..0.26 radius) instead of distracting giant cyan balls
        const beadR = lerp(0.14, 0.26, ageFrac);
        this._scale.set(beadR, beadR, beadR);
        this._mat4.compose(pt, this._quat, this._scale);
        tInst.setMatrixAt(i, this._mat4);

        const fade = ageFrac * ageFrac * (0.28 + 0.55 * ageFrac);
        this._col.copy(this._colCometLo).lerp(this._colCometHi, ageFrac).multiplyScalar(fade);
        tInst.setColorAt(i, this._col);
      }
      tInst.instanceMatrix.needsUpdate = true;
      if (tInst.instanceColor) tInst.instanceColor.needsUpdate = true;
    }
  }

  _updateCometPill(syncBtn = false) {
    if (!this._cometPill) return;
    const showPill = this.cometActive
      && typeof G !== 'undefined' && G && G.state === 'run' && G.phase === 'roam';
    this._cometPill.classList.toggle('hidden', !showPill);
    if (!showPill) return;
    const dirBusy = !!(typeof window !== 'undefined' && window.CameraDirector?.busy);
    this._cometPill.classList.toggle('v6-director-slot', dirBusy);
    if (this._cometPillText) {
      const tl = this.cometFollow ? ' · Time-Lapse' : '';
      const txt = `☄ Oort Comet · ${this._cometAU.toFixed(2)} AU · ${Math.round(this._cometKms)} km/s${tl}`;
      if (this._cometPillText.textContent !== txt) this._cometPillText.textContent = txt;
    }
    if (syncBtn && this._cometPillFollow) {
      this._cometPillFollow.textContent = this.cometFollow ? 'Following ✓' : 'Follow';
      this._cometPillFollow.classList.toggle('on', this.cometFollow);
    }
  }

  clearOortComet(silent = false) {
    const wasFollowing = this.cometFollow || !!this._preFollow;
    this.cometFollow = false;
    if (this._usingDirector) {
      this._usingDirector = false;
      window.CameraDirector?.release?.({ reason: 'comet_clear' });
    }
    this._setShipHidden(false);
    if (wasFollowing) this._restorePreFollow();
    this.cometActive = false;
    if (this._cometRoot) {
      if (this._cometRoot.parent) this._cometRoot.parent.remove(this._cometRoot);
      if (typeof disposeTree === 'function') disposeTree(this._cometRoot);
      this._cometRoot = null;
    }
    this._cometBody = null;
    this._cometNucleus = null;
    this._cometNucMat = null;
    this._cometJetMat = null;
    this._cometJets = [];
    this._cometComaIn = null;
    this._cometComaOut = null;
    this._cometJetCore = null;
    this._cometTailPivot = null;
    this._cometIon = null;
    this._cometDust = null;
    this._cometSparkles = null;
    this._cometTrailInst = null;
    this._cometTrailLen = 0;
    this._cometTrailHead = 0;
    this._cometTrailDist = 0;
    if (this._cometPill) this._cometPill.classList.add('hidden');
    if (!silent && typeof audio !== 'undefined') audio?.tick?.();
  }

  hideAll() {
    if (this._arcInst) this._arcInst.visible = false;
    this.arcVisible = false;
    this.arcGold = false;
    this.arcBodyId = null;
    if (this._cometPill) this._cometPill.classList.add('hidden');
  }

  clear() {
    this.clearOortComet(true);
    this._slingshotCD.clear();
    if (this._arcInst) {
      if (this._arcInst.parent) this._arcInst.parent.remove(this._arcInst);
      if (typeof disposeTree === 'function') disposeTree(this._arcInst);
      this._arcInst = null;
      this._arcMat = null;
    }
    this.arcVisible = false;
    this.arcGold = false;
    this.arcBodyId = null;
  }

  dispose() {
    this.clear();
  }

  getStatus() {
    return {
      arcVisible: this.arcVisible,
      arcGold: this.arcGold,
      arcBodyId: this.arcBodyId,
      arcBendDeg: Math.round(this.arcBendDeg * 10) / 10,
      cometActive: this.cometActive,
      cometFollow: this.cometFollow,
      cometAU: Number(this._cometAU.toFixed(2)),
      cometKms: Math.round(this._cometKms)
    };
  }
}

const PhysicsSandbox = new PhysicsSandboxSystem();

// Guard legacy GravityAssists hint so "Skim the gold arc" NEVER appears unless
// PhysicsSandbox.arcVisible === true and neither CameraDirector nor FirstLight is active!
if (typeof GravityAssists !== 'undefined' && GravityAssists.prototype && !GravityAssists.prototype.__v65ArcGuarded) {
  GravityAssists.prototype.__v65ArcGuarded = true;
  const _origGravityAssistUpdate = GravityAssists.prototype.update;
  GravityAssists.prototype.update = function (dt, t, ship, onAssist) {
    _origGravityAssistUpdate.call(this, dt, t, ship, onAssist);
    const cinBusy = !!(typeof window !== 'undefined' && (window.CameraDirector?.busy || window.FirstLight?.active));
    if (cinBusy || !PhysicsSandbox.arcVisible) {
      this.hint = null;
    }
  };
}
