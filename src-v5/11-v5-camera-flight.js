// ============================================================================
// 11-v5-camera-flight.js — Modern Game-Grade Camera Modes, True 3D Space
// Flight, Cursor-Steer (Freelancer style), Cockpit Bridge HUD, Pointer-Lock,
// Newtonian Flight Assist, RCS Puffs, and Native Gamepad API support.
// ============================================================================

const CAM_MODES = ['chase', 'cursor', 'cockpit', 'orbit'];
const CAM_MODE_META = {
  chase:   { label: 'CAM: CHASE',   short: 'CHASE',   hint: 'Auto-follow behind nose with turn lead-ahead (drag anytime to peek)' },
  cursor:  { label: 'CAM: CURSOR',  short: 'CURSOR',  hint: 'Move mouse cursor to steer frigate smoothly — zero click-drag needed' },
  cockpit: { label: 'CAM: BRIDGE',  short: 'BRIDGE',  hint: 'First-person armored bridge canopy view with live pitch & heading tape' },
  orbit:   { label: 'CAM: ORBIT',   short: 'ORBIT',   hint: 'Free 360° EVE orbital camera with inertial spin' }
};

const V5Flight = {
  camMode: (typeof SAVE !== 'undefined' && CAM_MODES.includes(SAVE.camMode)) ? SAVE.camMode : 'chase',
  flightAssist: true,          // false = Newtonian momentum drift
  pointerLocked: false,
  cursorX: 0,                  // normalized -1..1 from screen center
  cursorY: 0,
  cursorActive: false,
  cursorPxX: 0,
  cursorPxY: 0,
  vel3: new THREE.Vector3(),   // true 3D space velocity vector
  climbRate: 0,
  rcsTimer: 0,
  targetLockBlend: 0,
  MIN_FLIGHT_CAM_DIST: 2.2,
  MAX_FLIGHT_CAM_DIST: 32.0,
  COSMIC_HANDOFF_RATIO: 0.96,
  COSMIC_ZOOM_GAIN: 0.24,
  gp: { lx: 0, ly: 0, rx: 0, ry: 0, boost: false, climb: 0, jump: false, interact: false, connected: false, _prevBtn: [] },

  init(canvas) {
    // Wrap pointer.consumeZoom once so wheel + universal iPad pinch zoom scale
    // flight/orbit camDist smoothly and hand off seamlessly into SeamlessCosmicZoom!
    if (typeof pointer !== 'undefined' && pointer && typeof pointer.consumeZoom === 'function' && !pointer._v5CosmicZoomHooked) {
      pointer._v5CosmicZoomHooked = true;
      const origConsumeZoom = pointer.consumeZoom.bind(pointer);
      pointer.consumeZoom = () => this.processSpaceZoom(origConsumeZoom());
    }

    window.addEventListener('pointermove', e => {
      if (this.pointerLocked) {
        pointer.lookDX += (e.movementX || 0) * 0.92;
        pointer.lookDY += (e.movementY || 0) * 0.92;
        pointer.lastLookAt = performance.now();
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
      this.cursorPxX = e.clientX;
      this.cursorPxY = e.clientY;
      this.cursorX = clamp((e.clientX / w - 0.5) * 2, -1, 1);
      this.cursorY = clamp((e.clientY / h - 0.5) * 2, -1, 1);
      this.cursorActive = true;
    }, { passive: true });

    window.addEventListener('mouseleave', () => { this.cursorActive = false; });

    // Optional right-click / middle-click drag OR hold on canvas enters quick mouse-look
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      document.body.classList.toggle('ptr-lock', this.pointerLocked);
      $('btn-ptrlock')?.classList.toggle('on', this.pointerLocked);
    });

    this.syncHud();
  },

  // Unified wheel & iPad pinch zoom router for space flight, orbit & SeamlessCosmicZoom
  processSpaceZoom(rawZoom, gArg = null, sczArg = null) {
    if (!Number.isFinite(rawZoom) || Math.abs(rawZoom - 1) < 1e-6) return 1;
    const g = gArg || (typeof G !== 'undefined' ? G : null);
    if (!g) return rawZoom;

    const _clampFn = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

    // Hangar showcase zoom support
    if (g.state === 'hangar') {
      g.hangarZoom = _clampFn((g.hangarZoom || 1) * rawZoom, 0.58, 1.55);
      return rawZoom;
    }

    // Pass zoom straight through for surface, galaxy, launch, stargaze, etc.
    if (g.state !== 'run' || g.phase !== 'roam') return rawZoom;

    const scz = sczArg || (typeof window !== 'undefined' ? window.SeamlessCosmicZoom : (typeof SeamlessCosmicZoom !== 'undefined' ? SeamlessCosmicZoom : null));

    // Do not hijack zoom during blocking modals, station inspection, warp, telescope, photo studio, or cockpit view
    const blocked = !!(
      g.challengeOpen || g.starChartOpen ||
      (typeof LB !== 'undefined' && LB?.open) ||
      (typeof warpDrive !== 'undefined' && warpDrive?.active) ||
      (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) ||
      (typeof scope !== 'undefined' && scope?.state && scope.state !== 'idle') ||
      (typeof InterstellarJump !== 'undefined' && InterstellarJump?.active) ||
      (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) ||
      this.camMode === 'cockpit'
    );
    if (blocked && !(scz && scz.active)) return rawZoom;

    const minDist = this.MIN_FLIGHT_CAM_DIST;
    const maxDist = this.MAX_FLIGHT_CAM_DIST;

    // Active SeamlessCosmicZoom: route all zoom deltas directly into continuous scale continuum
    if (scz && scz.active && typeof scz.nudgeZoom === 'function') {
      const delta = Math.log(rawZoom) * this.COSMIC_ZOOM_GAIN;
      const res = scz.nudgeZoom(delta, { rawZoom, source: 'camera' });
      if (res && res.exitedToFlight) {
        const nextD = (g.camDist || (maxDist * 0.92)) * (res.residualZoom || 1);
        g.camDist = _clampFn(nextD, minDist, maxDist);
      }
      return 1;
    }

    // Normal flight / planet orbit: scale camDist smoothly, and seamlessly cross into
    // SeamlessCosmicZoom once zooming OUT past maxDist * 0.96!
    const curDist = (typeof g.camDist === 'number' && Number.isFinite(g.camDist)) ? g.camDist : 5.4;
    if (rawZoom > 1 && (curDist >= maxDist * this.COSMIC_HANDOFF_RATIO || curDist * rawZoom > maxDist)) {
      const toMax = Math.max(1, maxDist / Math.max(0.1, curDist));
      const excessRatio = curDist >= maxDist * this.COSMIC_HANDOFF_RATIO ? rawZoom : (rawZoom / toMax);
      g.camDist = maxDist;
      if (excessRatio > 1.001 && scz && typeof scz.nudgeZoom === 'function') {
        const delta = Math.log(excessRatio) * this.COSMIC_ZOOM_GAIN;
        scz.nudgeZoom(delta, { rawZoom: excessRatio, source: 'camera' });
      }
      return 1;
    }

    g.camDist = _clampFn(curDist * rawZoom, minDist, maxDist);
    return 1;
  },

  setCamMode(mode, announce = true) {
    if (!CAM_MODES.includes(mode)) return;
    this.camMode = mode;
    SAVE.camMode = mode;
    persistSave();
    this.syncHud();
    if (mode === 'chase' || mode === 'cursor' || mode === 'cockpit') {
      this.snapBehindShip(false);
    }
    if (announce && G.state === 'run' && G.phase === 'roam') {
      const m = CAM_MODE_META[mode];
      showBanner(`<b>${m.label}</b> · ${m.hint}`, 2.6);
    }
  },

  cycleCamMode() {
    const i = (CAM_MODES.indexOf(this.camMode) + 1) % CAM_MODES.length;
    this.setCamMode(CAM_MODES[i], true);
    audio?.tick();
  },

  toggleFlightAssist() {
    this.flightAssist = !this.flightAssist;
    audio?.tick();
    $('btn-fa')?.classList.toggle('on', !this.flightAssist);
    showBanner(
      this.flightAssist
        ? '<b>Flight Assist ON</b> · Stabilized inertial damping'
        : '<b>Flight Assist OFF</b> · Newtonian drift enabled (rotate freely while gliding)',
      2.6
    );
  },

  togglePointerLock() {
    const c = renderer?.domElement;
    if (!c || !c.requestPointerLock) return;
    if (this.pointerLocked) {
      document.exitPointerLock?.();
    } else {
      try { c.requestPointerLock(); } catch {}
    }
  },

  snapBehindShip(instant = false) {
    if (G.phase === 'surface') {
      surface.camYaw = surface.yaw + Math.PI;
      surface.camPitch = 0.22;
      return;
    }
    G.camAz = G.heading + Math.PI;
    G.camEl = 0.19;
    G.camAzVel = 0;
    G.camElVel = 0;
    G.camIdleT = 99;
    if (instant) G.camReady = false;
  },

  syncHud() {
    const m = CAM_MODE_META[this.camMode] || CAM_MODE_META.chase;
    const btn = $('btn-cammode');
    if (btn) setText(btn, m.short);
    if (btn) btn.classList.toggle('on', this.camMode !== 'chase');
    const inSpace = G.state === 'run' && G.phase === 'roam';
    document.body.classList.toggle('cam-cockpit', inSpace && this.camMode === 'cockpit');
    document.body.classList.toggle('cam-cursor', inSpace && this.camMode === 'cursor' && !pointer?.touchUI);
    show('cockpit-hud', inSpace && this.camMode === 'cockpit');
    show('cursor-reticle', inSpace && this.camMode === 'cursor' && !pointer?.touchUI && !G.starChartOpen && !G.challengeOpen);
    if (ship?.root) {
      ship.root.visible = !(inSpace && this.camMode === 'cockpit');
    }
  },

  // Read standard HTML5 Gamepad API (Xbox / DualSense / 8BitDo)
  pollGamepad(dt) {
    let pads = null;
    try {
      pads = (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') ? navigator.getGamepads() : null;
    } catch (_) {
      pads = null;
    }
    const g = this.gp;
    g.lx = g.ly = g.rx = g.ry = g.climb = 0;
    g.boost = g.jump = g.interact = false;
    g.connected = false;
    if (!pads) return g;
    let p = null;
    for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { p = pads[i]; break; }
    if (!p) return g;
    g.connected = true;
    const dz = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86;
    g.lx = dz(p.axes[0] || 0);
    g.ly = -dz(p.axes[1] || 0);
    g.rx = dz(p.axes[2] || 0);
    g.ry = dz(p.axes[3] || 0);
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
    const edge = i => b(i) && !g._prevBtn[i];
    g.boost = b(7) || (p.buttons[7]?.value > 0.35);
    g.climb = (b(5) ? 1 : 0) - (b(4) ? 1 : 0);
    g.jump = edge(0);
    g.interact = edge(2);
    if (Math.abs(g.rx) > 0 || Math.abs(g.ry) > 0) {
      pointer.lookDX += g.rx * 320 * dt;
      pointer.lookDY += g.ry * 230 * dt;
      pointer.lastLookAt = performance.now();
    }
    if (G.state === 'run' && !G.challengeOpen && !G.starChartOpen) {
      if (G.phase === 'roam') {
        if (edge(0) && eveHud?.selected) beginWarpTo(eveHud.selected);
        if (edge(1)) toggleOrbitTarget(eveHud?.selected);
        if (edge(2)) triggerDScan();
        if (edge(3)) this.cycleCamMode();
      } else if (G.phase === 'surface') {
        if (edge(0)) G.surfJumpQueued = true;
        if (edge(2)) triggerSurfaceInteract();
        if (edge(3)) triggerRover();
      }
    }
    for (let i = 0; i < Math.min(16, p.buttons.length); i++) g._prevBtn[i] = b(i);
    return g;
  },

  // Read Freelancer-style cursor steer input (gentle deadzone in center)
  readCursorSteer() {
    if (this.camMode !== 'cursor' || !this.cursorActive || pointer.touchUI || pointer.dragging || this.pointerLocked) {
      return { yaw: 0, pitch: 0, active: false };
    }
    const r = Math.hypot(this.cursorX, this.cursorY);
    if (r < 0.08) return { yaw: 0, pitch: 0, active: false };
    const k = clamp((r - 0.08) / 0.72, 0, 1);
    const curve = k * k * (0.45 + 0.55 * k);
    return {
      yaw: -(this.cursorX / r) * curve,
      pitch: -(this.cursorY / r) * curve,
      active: true
    };
  },

  // Crisp cold-gas RCS maneuvering thruster puffs (bow + aft counter-ports + nose retro-brake) + subtle hiss
  emitRCS(dt, steer, climb, braking = false) {
    if (this.camMode === 'cockpit' || warpDrive.active) return;
    const mag = Math.abs(steer) + Math.abs(climb) + (braking ? 0.85 : 0);
    if (mag < 0.22) return;
    this.rcsTimer -= dt;
    if (this.rcsTimer > 0) return;
    this.rcsTimer = 0.055 / Math.max(0.4, quality.tier.particles);
    const ss = typeof SPACE_SHIP_SCALE !== 'undefined' ? SPACE_SHIP_SCALE : 0.40;
    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    const rx = Math.cos(G.heading), rz = -Math.sin(G.heading);
    if (Math.abs(steer) >= 0.20 || Math.abs(climb) >= 0.20) {
      const side = steer >= 0 ? -1 : 1;
      const bowP = new THREE.Vector3(
        G.pos.x + fx_ * 1.25 * ss + rx * side * 0.46 * ss,
        G.pos.y + 0.56 * ss + (climb > 0.2 ? -0.22 : climb < -0.2 ? 0.22 : 0) * ss,
        G.pos.z + fz * 1.25 * ss + rz * side * 0.46 * ss
      );
      fx.spawn(bowP, {
        color: 0xdff6ff,
        size: 0.11,
        life: 0.28,
        opacity: 0.68,
        drag: 3.2,
        vel: new THREE.Vector3(rx * side * 4.8 * ss, -climb * 3.8 * ss, rz * side * 4.8 * ss)
      });
      // Counter-opposing aft port for authentic torque couple during yaw
      if (Math.abs(steer) >= 0.35) {
        const aftP = new THREE.Vector3(
          G.pos.x - fx_ * 1.05 * ss - rx * side * 0.65 * ss,
          G.pos.y + 0.52 * ss,
          G.pos.z - fz * 1.05 * ss - rz * side * 0.65 * ss
        );
        fx.spawn(aftP, {
          color: 0xdff6ff,
          size: 0.095,
          life: 0.24,
          opacity: 0.58,
          drag: 3.2,
          vel: new THREE.Vector3(-rx * side * 4.2 * ss, 0, -rz * side * 4.2 * ss)
        });
      }
    }
    // Forward retro-braking cold-gas puffs from twin prow vents when holding S
    if (braking) {
      for (const s of [-1, 1]) {
        const rp = new THREE.Vector3(
          G.pos.x + fx_ * 1.85 * ss + rx * s * 0.28 * ss,
          G.pos.y + 0.56 * ss,
          G.pos.z + fz * 1.85 * ss + rz * s * 0.28 * ss
        );
        fx.spawn(rp, {
          color: 0xe8f9ff,
          size: 0.11,
          life: 0.26,
          opacity: 0.64,
          drag: 3.0,
          vel: new THREE.Vector3(fx_ * 4.6 * ss + rx * s * 0.8 * ss, 0, fz * 4.6 * ss + rz * s * 0.8 * ss)
        });
      }
    }
    audio?.rcsPuff?.(clamp(mag * 0.72, 0.25, 1.0));
  },

  // Update diegetic SVG Cockpit Bridge overlay & Cursor-Steer reticle
  updateOverlays() {
    const inCosmic = typeof window !== 'undefined' && !!window.SeamlessCosmicZoom?.active;
    const inSpace = G.state === 'run' && G.phase === 'roam' && !inCosmic;
    const showCockpit = inSpace && this.camMode === 'cockpit';
    show('cockpit-hud', showCockpit);
    if (showCockpit) {
      const hdgDeg = ((Math.round((-G.heading * 180 / Math.PI) % 360) + 360) % 360);
      setText($('cp-hdg'), String(hdgDeg).padStart(3, '0') + '°');
      setText($('cp-alt'), `Y ${(G.pos.y >= 0 ? '+' : '') + G.pos.y.toFixed(1)}`);
      setText($('cp-fa'), this.flightAssist ? 'FA: ON' : 'FA: DRIFT');
      const ladder = $('cp-ladder');
      if (ladder) {
        const py = clamp(G.pitch * 90, -34, 34);
        const rz = clamp(G.bank * 45, -24, 24);
        ladder.style.transform = `translate(-50%, calc(-50% + ${py.toFixed(1)}px)) rotate(${rz.toFixed(1)}deg)`;
      }
    }

    const showRet = inSpace && this.camMode === 'cursor' && !pointer.touchUI && !G.starChartOpen && !G.challengeOpen && !warpDrive.active;
    show('cursor-reticle', showRet);
    if (showRet) {
      const dot = $('cr-dot'), line = $('cr-line');
      const cx = window.innerWidth * 0.5, cy = window.innerHeight * 0.5;
      const tx = this.cursorActive ? this.cursorPxX : cx;
      const ty = this.cursorActive ? this.cursorPxY : cy;
      if (dot) dot.style.transform = `translate3d(${tx.toFixed(0)}px, ${ty.toFixed(0)}px, 0)`;
      if (line) {
        const dx = tx - cx, dy = ty - cy, len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        line.style.width = `${Math.max(0, len - 14).toFixed(0)}px`;
        line.style.transform = `translate3d(${cx}px, ${cy}px, 0) rotate(${ang.toFixed(3)}rad)`;
        line.style.opacity = len > 26 ? '0.55' : '0';
      }
    }
  },

  // Compute smooth auto-follow camera alignment during manual, joystick, or tap-to-fly flight
  applySpaceAutoChase(dt, isManualMoving, isOrbiting) {
    if (typeof window !== 'undefined' && window.SeamlessCosmicZoom?.active) return;
    if (this.camMode === 'cockpit' || this.camMode === 'orbit') return;
    if (pointer.dragging || this.pointerLocked) return;
    // In orbit mode around a planet, let the scenic planet+ship auto-compose run instead
    if (isOrbiting) return;
    const tapFlying = !!G.tapFlyActive;
    const activeChase = isManualMoving || tapFlying || this.camMode === 'cursor' || Math.abs(G.speed) > 3.5 || !!G.targetPos;
    if (!activeChase) return;

    // Brief grace window after a manual camera drag so peeking still works without fighting the player
    const waitT = this.camMode === 'cursor' ? 0.22 : (isManualMoving || tapFlying ? 0.45 : 0.85);
    if ((G.camIdleT || 0) < waitT) return;

    // Turn lead-ahead: gently anticipate bank direction so you see into the curve with kinetic weight
    const lead = clamp(-G.bank * 0.30, -0.22, 0.22);
    const goalAz = G.heading + Math.PI + lead;
    let da = goalAz - G.camAz;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const spdK = clamp(Math.max(Math.abs(G.speed) / 4.5, isManualMoving ? 0.85 : 0.55), 0.55, 1.35);
    const k = (this.camMode === 'cursor' ? 5.8 : 4.2) * spdK;
    G.camAz += da * (1 - Math.exp(-k * dt));

    const goalEl = clamp(0.17 - this.climbRate * 0.011, -0.20, 0.46);
    G.camEl = damp(G.camEl, goalEl, 2.8, dt);
  }
};
