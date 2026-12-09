// ============================================================================
// 19-v6-physics-sandbox.js — Solar System Odyssey v6.0 Live Physics Sandbox
//   1. Diegetic Live Gravity-Assist Trajectory Predictor (30 instanced glowing
//      beads, 2-body hyperbolic curvature preview, gold slingshot corridor
//      detection + velocity impulse & +10 ◆ reward, zero extra HUD clutter).
//   2. Interactive Oort Cloud Comet Launcher (real 4x Velocity Verlet 2-body
//      solar gravity, Kepler's 2nd Law live speed-up, dynamic 1/r solar heating
//      with GPU ion + dust anti-sunward tails, 40-bead Keplerian breadcrumb
//      trail, and sleek #v6-comet-pill with Follow & Dismiss).
// ============================================================================

class PhysicsSandboxSystem {
  constructor() {
    // --- Gravity-Assist Trajectory Predictor state ---
    this._arcCount = 30;
    this._arcInst = null;
    this._arcMat = null;
    this._arcPts = Array.from({ length: 30 }, () => new THREE.Vector3());
    this._slingshotCD = new Map();
    this.arcVisible = false;
    this.arcGold = false;
    this.arcBodyId = null;
    this.arcBendDeg = 0;

    // --- Interactive Oort Cloud Comet state ---
    this.cometActive = false;
    this.cometFollow = false;
    this._cometRoot = null;
    this._cometBody = null;
    this._cometNucleus = null;
    this._cometComaIn = null;
    this._cometComaOut = null;
    this._cometTailPivot = null;
    this._cometIon = null;
    this._cometDust = null;
    this._cometTrailInst = null;
    this._cometTrailCount = 40;
    this._cometTrailPts = Array.from({ length: 40 }, () => new THREE.Vector3());
    this._cometTrailLen = 0;
    this._cometTrailHead = 0;
    this._cometTrailDist = 0;
    this._cometPos = new THREE.Vector3();
    this._cometVel = new THREE.Vector3();
    this._cometPrevRadial = -1;
    this._cometAU = 0;
    this._cometKms = 0;
    this._cometGM = 1.5887e7; // half-period aphelion (2150 u) -> perihelion (310 u) ~= 34 s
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
    this._mat4 = new THREE.Matrix4();
    this._quat = new THREE.Quaternion();
    this._scale = new THREE.Vector3();
    this._col = new THREE.Color();
    this._colCyan = new THREE.Color(0x5be4ff);
    this._colGold = new THREE.Color(0xffd166);
    this._colGoldHot = new THREE.Color(0xfff3b8);
    this._colCometLo = new THREE.Color(0x1f82c4);
    this._colCometHi = new THREE.Color(0x88f4ff);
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
        bottom: calc(122px + var(--safe-b, 0px));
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
        #v6-comet-pill { bottom: calc(108px + var(--safe-b, 0px)); font-size: 10px; gap: 6px; padding: 4px 6px 4px 10px; }
      }
    `;
    document.head.appendChild(st);
  }

  _ensureGravityArc() {
    if (this._arcInst || typeof scene === 'undefined' || !scene || typeof GEO === 'undefined') return;
    this._arcMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    const inst = new THREE.InstancedMesh(GEO.sphereLo, this._arcMat, this._arcCount);
    inst.frustumCulled = false;
    inst.visible = false;
    inst.renderOrder = 8;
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
        `<span class="v6-cp-txt" id="v6-comet-txt">☄ Oort Comet · 6.80 AU · 11 km/s</span>` +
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

  // ==========================================================================
  // Main per-frame entry point
  // ==========================================================================
  update(dt, t) {
    if (!isFinite(dt) || dt <= 0) return;
    this.updateGravityArc(dt, t);
    this.updateOortComet(dt, t);
  }

  // ==========================================================================
  // 1. Diegetic Live Gravity-Assist Trajectory Predictor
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

    const eligible = typeof G !== 'undefined' && G && G.state === 'run' && G.phase === 'roam'
      && !(typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active)
      && !(typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active)
      && !G.tapFlyActive
      && !G.targetPos
      && !this.cometFollow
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

    // Current 3D velocity vector (no allocation)
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3 && V5Flight.vel3.lengthSq() > 0.25) {
      this._vVel.copy(V5Flight.vel3);
    } else {
      const h = G.heading || 0;
      const sp = G.speed || 0;
      this._vVel.set(Math.sin(h) * sp, 0, Math.cos(h) * sp);
    }
    const spd = this._vVel.length();
    if (spd <= 8) {
      inst.visible = false;
      this.arcVisible = false;
      this.arcGold = false;
      this.arcBodyId = null;
      return;
    }

    // Locate nearest planet or major moon within proximity threshold
    let nearRec = null;
    let nearSurfD = Infinity;
    let nearThreshold = 45;
    for (const rec of world.bodies.values()) {
      if (!rec || !rec.worldPos || rec.id === 'sun' || rec.id === 'comet') continue;
      const cat = rec.def?.category;
      const rad = rec.radius || 0;
      if (cat !== 'planet' && cat !== 'dwarf' && !(cat === 'moon' && rad >= 2.0)) continue;
      const d = G.pos.distanceTo(rec.worldPos);
      const surfD = d - rad;
      const thresh = Math.max(45, rad * 4.2);
      if (surfD < thresh && surfD < nearSurfD) {
        nearSurfD = surfD;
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

    // Forward-integrate 30 timesteps under smooth 2-body pull from nearest body
    const R = Math.max(1.5, nearRec.radius || 5);
    const bodyPos = nearRec.worldPos;
    const mu = R * (1250 + 28 * R);
    const soft = (R * 0.45) * (R * 0.45);
    const dtStep = 0.14;
    const N = this._arcCount;

    this._vStartDir.copy(this._vVel).divideScalar(spd);
    this._vPos.copy(G.pos).addScaledVector(this._vStartDir, 1.4); // start cleanly ahead of nose
    this._vEndDir.copy(this._vStartDir);

    let minR = this._vPos.distanceTo(bodyPos);
    let impactIdx = -1;

    for (let i = 0; i < N; i++) {
      // Acceleration at current position: a = -mu * dir / (r^2 + soft)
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

        // Velocity Verlet step for smooth hyperbolic curvature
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
    const inCorridor = minR >= R * 1.15 && minR <= R * 2.35 && bendDeg > 12;

    this.arcVisible = true;
    this.arcGold = inCorridor;
    this.arcBodyId = nearRec.id;
    this.arcBendDeg = bendDeg;

    // Update 30 glowing sphere beads (tapered cyan -> luminous gold in slingshot corridor)
    const camD = (typeof camera !== 'undefined' && camera) ? camera.position.distanceTo(G.pos) : 12;
    const baseR = clamp(0.15 + R * 0.011 + camD * 0.0055, 0.16, 0.92);
    const nearFade = clamp(1.0 - (nearSurfD / Math.max(nearThreshold, 1)) * 0.72, 0.24, 1.0);
    this._quat.identity();

    for (let i = 0; i < N; i++) {
      if (impactIdx >= 0 && i >= impactIdx) {
        this._scale.set(0, 0, 0);
        this._mat4.compose(this._arcPts[i], this._quat, this._scale);
        inst.setMatrixAt(i, this._mat4);
        continue;
      }
      const u = i / (N - 1);
      const wave = 0.80 + 0.20 * Math.sin(nowT * 7.2 - i * 0.52);
      const sz = baseR * lerp(1.06, 0.26, u) * (0.90 + 0.16 * wave) * (inCorridor ? 1.18 : 1.0);
      this._scale.set(sz, sz, sz);
      this._mat4.compose(this._arcPts[i], this._quat, this._scale);
      inst.setMatrixAt(i, this._mat4);

      const taper = (1.0 - u * 0.76) * wave * nearFade;
      if (inCorridor) {
        this._col.copy(this._colGoldHot).lerp(this._colGold, clamp(u * 1.35, 0, 1)).multiplyScalar(taper * 1.18);
      } else {
        this._col.copy(this._colCyan).multiplyScalar(taper);
      }
      inst.setColorAt(i, this._col);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.visible = true;

    // Grant silky gravity-slingshot impulse when actually skimming inside the gold corridor!
    const curR = G.pos.distanceTo(bodyPos);
    if (inCorridor && curR >= R * 1.15 && curR <= R * 2.35 && spd > 10 && !(this._slingshotCD.get(nearRec.id) > 0)) {
      this._vDir.copy(G.pos).sub(bodyPos).divideScalar(Math.max(curR, 0.001));
      const radialDot = this._vStartDir.dot(this._vDir);
      if (Math.abs(radialDot) < 0.68) {
        this._triggerSlingshot(nearRec);
      }
    }
  }

  _triggerSlingshot(rec) {
    this._slingshotCD.set(rec.id, 18);
    // +25% silky speed surge
    G.boostT = Math.max(G.boostT || 0, 1.8);
    G.speed = Math.max((G.speed || 0) * 1.25, 28);
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
      V5Flight.vel3.multiplyScalar(1.25);
    }
    G.shake = Math.max(G.shake || 0, 0.36);
    if (typeof composer !== 'undefined' && composer) {
      composer.warpIntensity = Math.max(composer.warpIntensity || 0, 0.48);
    }
    if (typeof fx !== 'undefined' && fx && fx.burst) {
      this._vTmp.copy(G.pos);
      fx.burst(this._vTmp, {
        count: 34, speed: 8.5, size: 0.46, life: 0.85,
        colors: [0xffd166, 0xfff3b8, 0xffa833]
      });
    }
    if (typeof audio !== 'undefined' && audio) {
      audio.slingshot?.();
      audio.crystal?.(true);
    }
    if (typeof SAVE !== 'undefined' && SAVE) {
      SAVE.crystals = (SAVE.crystals || 0) + 10;
      SAVE.assists = (SAVE.assists || 0) + 1;
      if (typeof persistSave === 'function') persistSave();
      if (typeof updateHudReadouts === 'function') updateHudReadouts();
    }
    if (typeof missionEvent === 'function') missionEvent('assist', { bodyId: rec.id });
    if (typeof showBanner === 'function') {
      const name = typeof esc === 'function' ? esc(rec.def?.name || rec.id) : (rec.def?.name || rec.id);
      showBanner(`<b>Gravity Slingshot around ${name}!</b> +10 ◆`, 3.6);
    }
  }

  // ==========================================================================
  // 2. Interactive Oort Cloud Comet Launcher (Keplerian 2-Body Dive)
  // ==========================================================================
  launchOortComet(opts = {}) {
    if (typeof scene === 'undefined' || !scene || typeof GEO === 'undefined') return false;
    this.clearOortComet(true);
    this._ensurePill();

    // Elliptical Keplerian orbit: aphelion r_a = 2150 u, perihelion r_p = 310 u
    // Semi-major axis a = 1230 u, e = 0.748, half-period ~= 34 seconds!
    const rA = opts.aphelion || 2150;
    const rP = opts.perihelion || 310;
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

    // Dark frosted potato nucleus (reuses shared GEO.dodeca & cached sciFiMat)
    const nucMat = typeof sciFiMat === 'function'
      ? sciFiMat(0x465260, { roughness: 0.86, metalness: 0.08, rimColor: 0x9cf0ff, rimStrength: 0.62 })
      : new THREE.MeshBasicMaterial({ color: 0x627488 });
    const nucleus = new THREE.Mesh(GEO.dodeca, nucMat);
    nucleus.scale.set(1.35, 0.95, 1.75);
    body.add(nucleus);

    // Glowing icy coma sprites (reuses shared TEX_STAR -> zero texture allocations!)
    const starTex = typeof TEX_STAR !== 'undefined' ? TEX_STAR : null;
    const comaIn = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, color: 0xe6fcff, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    comaIn.scale.set(6.5, 6.5, 1);
    const comaOut = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, color: 0x52d8ff, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    comaOut.scale.set(14, 14, 1);
    body.add(comaOut, comaIn);

    // Anti-sunward dual GPU particle tails (reuses buildCometTail from 03b-space-fx.js!)
    const tailPivot = new THREE.Group();
    body.add(tailPivot);
    const ionTail = typeof buildCometTail === 'function' ? buildCometTail('ion', 650) : null;
    const dustTail = typeof buildCometTail === 'function' ? buildCometTail('dust', 500) : null;
    if (ionTail) tailPivot.add(ionTail);
    if (dustTail) tailPivot.add(dustTail);

    // Pooled InstancedMesh of 40 fading cyan orbital breadcrumb beads (reuses shared GEO.sphereLo!)
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.88,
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
    this._cometComaIn = comaIn;
    this._cometComaOut = comaOut;
    this._cometTailPivot = tailPivot;
    this._cometIon = ionTail;
    this._cometDust = dustTail;
    this._cometTrailInst = trailInst;
    this._cometTrailLen = 0;
    this._cometTrailHead = 0;
    this._cometTrailDist = 0;
    this._cometAU = typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(rA) : (rA / 814);
    this._cometKms = Math.max(4, vA * 0.255);
    this.cometActive = true;
    this.cometFollow = false;

    // Seed visible Oort origin trail extending outward behind spawn point
    const seedCount = 14;
    for (let i = seedCount; i >= 0; i--) {
      const f = i / seedCount;
      const distBack = f * 780;
      const sideBack = f * 220;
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
    } else if (typeof showBanner === 'function') {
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

  followComet(on) {
    if (!this.cometActive) {
      this.cometFollow = false;
      this._updateCometPill(true);
      return false;
    }
    const want = on === undefined ? !this.cometFollow : !!on;
    if (!want) {
      this.cometFollow = false;
      this._updateCometPill(true);
      if (typeof audio !== 'undefined') audio?.tick?.();
      return false;
    }
    if (typeof G === 'undefined' || G.state !== 'run') return false;
    if (G.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
    if (G.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
    if (typeof launchSim !== 'undefined' && launchSim && launchSim.active) launchSim.exit(true);
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer.active) galaxyExplorer.exit(true);
    if (G.phase !== 'roam') { G.phase = 'roam'; G.phaseT = 0; }
    if (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active) warpDrive.cancel();
    if (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active) orbitPilot.stop();
    if (typeof clearTapFly === 'function') clearTapFly();
    if (typeof clearAutopilot === 'function') clearAutopilot();

    this.cometFollow = true;
    this._computeCometFlank(this._vFlank);
    this._vCurFlank.copy(this._vFlank);
    G.pos.copy(this._cometPos).add(this._vCurFlank);
    G.alt = G.pos.y;
    G.heading = Math.atan2(this._cometVel.x, this._cometVel.z);
    G.speed = 18;
    G.bank = 0;
    G.pitch = 0;
    if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
      V5Flight.vel3.set(Math.sin(G.heading) * 18, 0, Math.cos(G.heading) * 18);
      V5Flight.climbRate = 0;
    }
    // Frame the comet + streaming anti-sunward tails majestically right beside the frigate
    G.camDist = 14;
    G.camAz = Math.atan2(this._vFlank.x, this._vFlank.z) + 0.45;
    G.camEl = 0.24;
    G.camReady = false;
    if (typeof ship !== 'undefined' && ship && ship.root) {
      ship.root.position.copy(G.pos);
      ship.root.rotation.set(0, G.heading, 0);
    }
    if (typeof composer !== 'undefined' && composer) composer.flash = Math.max(composer.flash || 0, 0.16);
    if (typeof audio !== 'undefined') audio?.orbitEngage?.();
    if (typeof showBanner === 'function') {
      showBanner('<b>☄ Following Oort Comet</b> · Watch Kepler’s 2nd Law &amp; solar tail ignition live! (WASD to break free)', 3.6);
    }
    this._updateCometPill(true);
    return true;
  }

  _computeCometFlank(out) {
    // Place ship cleanly beside the comet, slightly sunward & above so both glowing coma & anti-sunward tails shine!
    const vLen = this._cometVel.length();
    if (vLen > 0.01) {
      this._vDir.copy(this._cometVel).divideScalar(vLen);
    } else {
      this._vDir.set(0, 0, 1);
    }
    out.crossVectors(this._vUp, this._vDir);
    if (out.lengthSq() < 0.001) out.set(1, 0, 0);
    out.normalize().multiplyScalar(22);
    // Slight inward bias toward the Sun so we look past the coma down the long anti-sunward tail
    const r = this._cometPos.length();
    if (r > 1) {
      out.x -= (this._cometPos.x / r) * 8;
      out.z -= (this._cometPos.z / r) * 8;
    }
    out.y += 5.5;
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
        if (typeof showBanner === 'function') {
          showBanner(`<b>☄ Perihelion Whip!</b> Oort Comet blazing at ${Math.round(this._cometKms)} km/s (${this._cometAU.toFixed(2)} AU) — Kepler’s 2nd Law!`, 4.2);
        }
        if (typeof audio !== 'undefined') audio?.crystal?.(true);
      }
    }
    this._cometPrevRadial = radialVel;

    // Append Keplerian orbital breadcrumb bead every ~42 u of travel
    this._cometTrailDist += spd * dt;
    if (this._cometTrailDist >= 42) {
      this._cometTrailDist = 0;
      this._pushCometTrailPoint(p);
    }

    this._syncCometVisuals(dt, nowT);

    // Ship Follow Mode: glide seamlessly beside the diving comet; manual input breaks free cleanly
    if (this.cometFollow && typeof G !== 'undefined' && G) {
      const inRoam = G.state === 'run' && G.phase === 'roam';
      const mv = typeof readMove === 'function' ? readMove() : { mag: 0 };
      const override = !inRoam
        || mv.mag > 0.14
        || (typeof warpDrive !== 'undefined' && warpDrive && warpDrive.active)
        || (typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active)
        || G.tapFlyActive
        || !!G.targetPos;
      if (override) {
        this.cometFollow = false;
        this._updateCometPill(true);
      } else {
        this._computeCometFlank(this._vFlank);
        this._vCurFlank.lerp(this._vFlank, clamp(dt * 4.5, 0, 1));
        // Anchor directly to comet + smoothed flank so framing stays silky & zero-lag even at 300 u/s perihelion!
        G.pos.copy(p).add(this._vCurFlank);
        G.alt = G.pos.y;
        const targetH = Math.atan2(v.x, v.z);
        let dh = targetH - G.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        G.heading += dh * clamp(dt * 6, 0, 1);
        G.speed = clamp(spd * 0.22, 12, 65);
        if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
          V5Flight.vel3.set(Math.sin(G.heading) * G.speed, 0, Math.cos(G.heading) * G.speed);
        }
        if (typeof ship !== 'undefined' && ship && ship.root) {
          ship.root.position.copy(G.pos);
          ship.root.rotation.set(0, G.heading, 0);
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

    // Slowly tumbling frosted nucleus
    if (this._cometNucleus) {
      this._cometNucleus.rotation.x += dt * 0.55;
      this._cometNucleus.rotation.y += dt * 0.82;
      this._cometNucleus.rotation.z += dt * 0.34;
    }

    // Dynamic solar heating (~1/r^1.32) — cold snowball out past Jupiter -> blazing inferno near Sun!
    const heat = clamp(Math.pow(900 / Math.max(r, 180), 1.32), 0.16, 3.2);
    const heatNorm = clamp((heat - 0.16) / 2.8, 0, 1);

    if (this._cometComaIn) {
      const sIn = clamp(3.8 + heat * 5.2, 4.0, 22.0) * (0.94 + 0.06 * Math.sin(t * 5.5));
      this._cometComaIn.scale.set(sIn, sIn, 1);
      this._cometComaIn.material.opacity = clamp(0.42 + heat * 0.24, 0.40, 0.98);
    }
    if (this._cometComaOut) {
      const sOut = clamp(9.5 + heat * 12.0, 9.5, 48.0) * (0.95 + 0.05 * Math.cos(t * 3.8));
      this._cometComaOut.scale.set(sOut, sOut, 1);
      this._cometComaOut.material.opacity = clamp(0.24 + heat * 0.22, 0.22, 0.85);
    }

    // Anti-sunward alignment: +Z of tailPivot ALWAYS streams directly away from the Sun (0,0,0)!
    if (this._cometTailPivot) {
      this._vAway.copy(p).multiplyScalar(1 + 24 / r);
      this._cometTailPivot.lookAt(this._vAway);
    }

    const hScale = typeof window !== 'undefined' ? window.innerHeight * 0.5 : 400;
    if (this._cometIon?.material?.uniforms) {
      const u = this._cometIon.material.uniforms;
      u.uLen.value = lerp(24, 160, heatNorm);
      u.uBright.value = clamp(0.28 + heat * 0.52, 0.25, 1.85);
      u.uWidth.value = clamp(0.48 + heat * 0.22, 0.48, 1.18);
      u.uScale.value = hScale;
    }
    if (this._cometDust?.material?.uniforms) {
      const u = this._cometDust.material.uniforms;
      const dustLen = lerp(18, 132, heatNorm);
      u.uLen.value = dustLen;
      u.uBright.value = clamp(0.18 + heat * 0.44, 0.18, 1.48);
      u.uWidth.value = clamp(0.76 + heat * 0.30, 0.76, 1.68);
      if (u.uCurve) u.uCurve.value = 0.012 * (72 / Math.max(72, dustLen));
      u.uScale.value = hScale;
    }

    // Update 40 fading cyan orbital breadcrumb beads tracing the live Keplerian ellipse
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
        const camDist = camPos.distanceTo(pt);
        const beadR = clamp(camDist * 0.0085, 0.65, 13.5) * lerp(0.32, 1.0, ageFrac);
        this._scale.set(beadR, beadR, beadR);
        this._mat4.compose(pt, this._quat, this._scale);
        tInst.setMatrixAt(i, this._mat4);

        const fade = ageFrac * ageFrac * (0.35 + 0.65 * ageFrac);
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
    if (this._cometPillText) {
      const txt = `☄ Oort Comet · ${this._cometAU.toFixed(2)} AU · ${Math.round(this._cometKms)} km/s`;
      if (this._cometPillText.textContent !== txt) this._cometPillText.textContent = txt;
    }
    if (syncBtn && this._cometPillFollow) {
      this._cometPillFollow.textContent = this.cometFollow ? 'Following ✓' : 'Follow';
      this._cometPillFollow.classList.toggle('on', this.cometFollow);
    }
  }

  clearOortComet(silent = false) {
    this.cometActive = false;
    this.cometFollow = false;
    if (this._cometRoot) {
      if (this._cometRoot.parent) this._cometRoot.parent.remove(this._cometRoot);
      if (typeof disposeTree === 'function') disposeTree(this._cometRoot);
      this._cometRoot = null;
    }
    this._cometBody = null;
    this._cometNucleus = null;
    this._cometComaIn = null;
    this._cometComaOut = null;
    this._cometTailPivot = null;
    this._cometIon = null;
    this._cometDust = null;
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
