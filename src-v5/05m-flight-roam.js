// ============================================================================
// 05m-flight-roam.js — space roam update (orbit, warp follow, camera auto-compose), descent, liftoff
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

const _kin = { pos: new THREE.Vector3(), heading: 0, speed: 0, bank: 0, pitch: 0, fov: 50, boost: false };
const _orbCenter = new THREE.Vector3();
const _selPos = new THREE.Vector3();
const _descDir = new THREE.Vector3();

function updateRoam(dt, t) {
  const mv = readMove();
  const manualInput = mv.mag > 0.14;
  const climbTouch = Math.abs(pointer.climbInput || 0) > 0.1;
  if (manualInput || climbTouch) {
    if (G.tapFlyActive && typeof clearTapFly === 'function') clearTapFly();
    if (G.targetPos) clearAutopilot();
    if (orbitPilot.active) stopOrbit();
    if (warpDrive.stage === 'align') cancelWarpDrive();
  }
  if ((warpDrive.active || orbitPilot.active) && G.tapFlyActive) {
    if (typeof clearTapFly === 'function') clearTapFly();
    else { G.tapFlyActive = false; G.tapFlyPos = null; }
  }

  // 3-zone smooth manual cruise envelope (ship-relative camera eliminates lag at all speeds!):
  //   1) Near planets/moons/stations: nimble 64 u/s (fast) / 38 u/s (cruise)
  //   2) Open interplanetary space: brisk 135 u/s (fast) / 74 u/s (cruise)
  //   3) Beyond Oort Cloud or high above ecliptic: Interstellar Cruise up to 1,650 u/s!
  let nearSurfD = 99999;
  for (const rec of world.bodies.values()) {
    if (!rec.worldPos) continue;
    const d = G.pos.distanceTo(rec.worldPos) - (rec.radius || 0);
    if (d < nearSurfD) nearSurfD = d;
  }
  const _st = clamp((nearSurfD - 36) / 170, 0, 1);
  const openSpaceT = _st * _st * (3 - 2 * _st);
  const r3 = G.pos.length();
  const _it = clamp((r3 - 5200) / 5800, 0, 1);
  const _ht = clamp((Math.abs(G.pos.y) - 380) / 2400, 0, 1);
  const deepT = Math.max(_it * _it * (3 - 2 * _it), _ht * _ht * (3 - 2 * _ht) * 0.85);
  const localFast = lerp(64, 135, openSpaceT);
  const localCruise = lerp(38, 74, openSpaceT);
  const baseMaxSpd = G.speedMode === 'fast'
    ? lerp(localFast, 1650, deepT)
    : lerp(localCruise, 850, deepT);
  const boostMul = G.boostT > 0 ? Math.min(1.55, gearTuning().boostMul) : 1.0;
  let maxSpd = baseMaxSpd * boostMul;
  let warpVisual = 0;

  if (warpDrive.active) {
    _kin.pos.copy(G.pos);
    _kin.heading = G.heading;
    _kin.speed = G.speed;
    _kin.bank = G.bank;
    _kin.pitch = G.pitch;
    _kin.fov = G.fovTarget;
    const evt = warpDrive.update(dt, world, signatures, _kin);
    G.pos.copy(_kin.pos);
    G.alt = G.pos.y;
    G.heading = _kin.heading;
    G.speed = _kin.speed;
    G.bank = _kin.bank;
    G.pitch = _kin.pitch;
    G.fovTarget = _kin.fov;
    warpVisual = warpDrive.tunnelAmt;

    const apHud = $('autopilot-hud');
    const nm = (warpDrive.arrival?.name || '').toUpperCase();
    const rem = G.pos.distanceTo(warpDrive.endPos);
    apHud?.classList.add('warp');
    if (warpDrive.stage === 'align') setText($('ap-label'), `ALIGNING → ${nm} · ${Math.round(warpDrive.spoolFrac * 100)}%`);
    else if (warpDrive.stage === 'spool') setText($('ap-label'), `WARP DRIVE SPOOLING → ${nm}`);
    else if (warpDrive.stage === 'warp') setText($('ap-label'), `WARP TUNNEL → ${nm} · ${warpDrive.auPerSec.toFixed(1)} AU/s · ${fmtSpaceGap(G.pos, warpDrive.endPos)}`);
    else if (warpDrive.stage === 'decel') setText($('ap-label'), `DECELERATING → ${nm} ORBIT`);
    show('autopilot-hud', warpDrive.active);
    show('btn-ap-land', warpDrive.target?.kind === 'world' && !warpDrive.autoLand);

    // Subtle soft camera follow behind warp axis unless the player is orbiting camera freely
    if (G.camFollowSoft && !pointer.dragging) {
      const targetAz = G.heading + Math.PI;
      let da = targetAz - G.camAz;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      G.camAz += da * clamp(dt * 3.0, 0, 1);
      G.camEl = damp(G.camEl, 0.14, 2.8, dt);
      G.camDist = damp(G.camDist, CAM_DIST.warp, 2.5, dt);
    }

    if (evt === 'spool') {
      G.capacitor = Math.max(0.12, G.capacitor - 0.22);
      audio.warpSpool(0.65);
    } else if (evt === 'enter') {
      audio.warpEnter();
      G.shake = Math.max(G.shake, 0.34);
      composer.flash = Math.max(composer.flash, 0.22);
    } else if (evt === 'exit') {
      audio.warpExit();
      composer.flash = Math.max(composer.flash, 0.16);
      G.camFollowSoft = false;
    } else if (evt === 'arrived') {
      apHud?.classList.remove('warp');
      show('autopilot-hud', false);
      const arrivedRef = warpDrive.target ? { ...warpDrive.target } : null;
      const shouldLand = warpDrive.autoLand;
      const shouldOrbit = warpDrive.autoOrbit;
      const center = warpDrive.arrival?.center?.clone();
      warpDrive.target = null;

      if (arrivedRef && shouldLand && arrivedRef.kind === 'world') {
        const base = findBaseByBody(arrivedRef.id);
        if (base) { beginAtmosphericDescent(base); return; }
      }
      if (arrivedRef && center && !pointer.dragging) {
        frameSpaceCameraOn(center, camDistFor(arrivedRef), arrivedRef.id === 'saturn' ? 0.30 : 0.22);
      }
      if (arrivedRef && shouldOrbit) {
        orbitPilot.engage(arrivedRef, G.pos, world, signatures);
        if (arrivedRef.kind === 'world') missionEvent('orbit', { bodyId: arrivedRef.id });
      }
      if (arrivedRef?.kind === 'sig') {
        const it = signatures.get(arrivedRef.id);
        if (it) showBanner(`Arrived at <b>${esc(it.def.name)}</b> (${it.def.code}) · Press <b>T / E</b> to deep-scan telemetry`, 4.2);
      } else if (arrivedRef?.kind === 'world') {
        const meta = getBodyMeta(arrivedRef.id);
        const orbKind = meta.id === 'sun' ? 'solar orbit' : 'terminator orbit';
        showBanner(`Entered <b>${meta.name}</b> ${orbKind} · <b>T</b> Telescope photo · <b>E</b> Land`, 3.6);
      }
    }
  } else if (orbitPilot.active) {
    _kin.pos.copy(G.pos);
    _kin.heading = G.heading;
    _kin.speed = G.speed;
    _kin.bank = G.bank;
    _kin.pitch = G.pitch;
    _kin.boost = G.boostT > 0;
    orbitPilot.update(dt, world, signatures, _kin);
    G.pos.copy(_kin.pos);
    G.alt = G.pos.y;
    G.heading = _kin.heading;
    G.speed = _kin.speed;
    G.bank = _kin.bank;
    G.pitch = _kin.pitch;
    G.fovTarget = 50 + (G.boostT > 0 ? 6 : 0);

    const apHud = $('autopilot-hud');
    apHud?.classList.remove('warp');
    const tg = orbitPilot.target;
    const tName = tg.kind === 'sig' ? (signatures.get(tg.id)?.def.shortName || '') : getBodyMeta(tg.id).name;
    const orbRadius = tg.kind === 'world' ? (world.bodies.get(tg.id)?.radius || 0) : 0;
    const orbLbl = orbitPilot.getCenter(world, signatures, _orbCenter) ? fmtSpaceGap(G.pos, _orbCenter, orbRadius) : fmtSpaceDist(orbitPilot.radius);
    setText($('ap-label'), `ORBITING ${tName.toUpperCase()} · ${orbLbl}`);
    // Cinematic flyby: once the pilot leaves the camera alone for a few seconds,
    // drift the azimuth so the orbited world stays framed beside the frigate.
    if (!pointer.dragging && (G.camIdleT || 0) > 3.2 && _orbCenter) {
      const ideal = Math.atan2(G.pos.x - _orbCenter.x, G.pos.z - _orbCenter.z) + camFrameAz(G.pos.distanceTo(_orbCenter));
      let da = ideal - G.camAz;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      G.camAz += da * clamp(dt * 0.45 * clamp((G.camIdleT - 3.2) / 2, 0, 1), 0, 1);
    }
    show('autopilot-hud', true);
    show('btn-ap-land', tg.kind === 'world');
  } else if (G.tapFlyActive && G.tapFlyPos) {
    // 3D Tap-to-Fly smooth steering & arrival
    const dx = G.tapFlyPos.x - G.pos.x;
    const dy = G.tapFlyPos.y - G.pos.y;
    const dz = G.tapFlyPos.z - G.pos.z;
    const dist3 = Math.hypot(dx, dy, dz);
    if (dist3 < 8.0) {
      if (typeof clearTapFly === 'function') clearTapFly();
      else { G.tapFlyActive = false; G.tapFlyPos = null; }
      G.speed = damp(G.speed, 0, 3.2, dt);
      G.bank = damp(G.bank, 0, 5, dt);
      G.pitch = damp(G.pitch, 0, 5, dt);
      show('autopilot-hud', false);
    } else {
      const wantYaw = Math.atan2(dx, dz);
      let diff = wantYaw - G.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      G.heading += clamp(diff, -2.5 * dt, 2.5 * dt);
      G.bank = damp(G.bank, clamp(-diff * 0.45, -0.40, 0.40), 5.5, dt);
      const wantSpd = clamp(dist3 * 0.68, 6.5, maxSpd) * clamp(Math.cos(diff), 0.32, 1);
      G.speed = damp(G.speed, wantSpd, 2.4, dt);
      const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
      const vy = clamp(dy * 0.95, -lerp(34, 480, deepT), lerp(34, 480, deepT));
      G.pos.x += fx_ * G.speed * dt;
      G.pos.z += fz * G.speed * dt;
      G.pos.y = clamp(G.pos.y + vy * dt, -16000, 16000);
      G.alt = G.pos.y;
      G.pitch = damp(G.pitch, clamp(-vy * 0.015, -0.32, 0.32), 4.5, dt);
      if (typeof V5Flight !== 'undefined') {
        V5Flight.vel3.set(fx_ * G.speed, vy, fz * G.speed);
        V5Flight.climbRate = vy;
        V5Flight.applySpaceAutoChase(dt, true, false);
      }
      $('autopilot-hud')?.classList.remove('warp');
      setText($('ap-label'), `FLYING TO WAYPOINT · ${fmtSpaceDist(dist3)}`);
      show('autopilot-hud', true);
      show('btn-ap-land', false);
    }
    G.fovTarget = 50 + clamp((G.speed - 20) * 0.10, 0, 7.5) + (G.boostT > 0 ? 4.0 : 0);
  } else if (G.targetPos) {
    // Manual open-space click approach
    const dx = G.targetPos.x - G.pos.x, dz = G.targetPos.z - G.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.5) {
      clearAutopilot();
    } else {
      const wantYaw = Math.atan2(dx, dz);
      let diff = wantYaw - G.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      G.heading += clamp(diff, -2.8 * dt, 2.8 * dt);
      G.bank = damp(G.bank, clamp(-diff * 0.50, -0.44, 0.44), 5.8, dt);
      const wantSpd = clamp(dist * 0.78, 8, maxSpd) * clamp(Math.cos(diff), 0.35, 1);
      G.speed = damp(G.speed, wantSpd, 2.5, dt);
      G.pos.x += Math.sin(G.heading) * G.speed * dt;
      G.pos.z += Math.cos(G.heading) * G.speed * dt;
      const targetAlt = G.highAlt ? 8.5 : 0.8;
      const prevAlt = G.alt;
      G.alt = damp(G.alt, targetAlt, 3.0, dt);
      G.pos.y = G.alt;
      G.pitch = clamp((prevAlt - G.alt) * 2.4, -0.28, 0.28);

      $('autopilot-hud')?.classList.remove('warp');
      setText($('ap-label'), `APPROACH WAYPOINT · ${fmtSpaceDist(dist)}`);
      show('autopilot-hud', true);
      show('btn-ap-land', false);
    }
    G.fovTarget = 50 + clamp((G.speed - 20) * 0.10, 0, 7.5) + (G.boostT > 0 ? 4.0 : 0);
  } else {
    // v5 True 3D Manual Free Flight (WASD / Arrows / Thumbstick / Cursor-Steer / Gamepad)
    show('autopilot-hud', false);
    const cs = typeof V5Flight !== 'undefined' ? V5Flight.readCursorSteer() : { yaw: 0, pitch: 0, active: false };
    const gp = typeof V5Flight !== 'undefined' ? V5Flight.gp : null;
    const keyClimb = (keysDown.has(' ') ? 1 : 0) - (keysDown.has('f') ? 1 : 0);
    const climbIn = clamp(keyClimb + (pointer.climbInput || 0) + (gp?.climb || 0) + (cs.active ? cs.pitch * 0.9 : 0), -1, 1);
    const steer = clamp(-mv.x + (cs.active ? cs.yaw * 1.05 : 0), -1.2, 1.2);
    const strafeIn = (keysDown.has('.') ? 1 : 0) - (keysDown.has(',') ? 1 : 0);
    const thrust = mv.y >= 0 ? mv.y : mv.y * 0.55;
    if ((gp?.boost || pointer.boostHeld) && G.boostCD <= 0) triggerBoost();

    // Smooth angular velocity eliminates digital keyboard tap jerk while staying nimble
    G.yawVel = damp(G.yawVel || 0, steer * 1.90, 8.2, dt);
    G.heading += G.yawVel * dt;
    const bankTarget = clamp(-G.yawVel * 0.24 - strafeIn * 0.20, -0.54, 0.54);
    let desiredSpd = thrust * maxSpd;
    if (G.boostT > 0 && desiredSpd <= 0) desiredSpd = maxSpd;
    if (cs.active && Math.abs(mv.y) < 0.05 && G.speed > 5) desiredSpd = G.speed * 0.995; // smooth cursor cruise hold

    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    const rx = Math.cos(G.heading), rz = -Math.sin(G.heading);
    const fa = typeof V5Flight === 'undefined' || V5Flight.flightAssist;
    const climbCap = lerp(lerp(24, 65, openSpaceT), 720, deepT) * (G.boostT > 0 ? 1.45 : 1.0);
    const climbGoal = climbIn * climbCap;
    const strafeCap = lerp(24, 180, deepT);
    const wantVx = fx_ * desiredSpd + rx * strafeIn * strafeCap;
    const wantVz = fz * desiredSpd + rz * strafeIn * strafeCap;
    if (typeof V5Flight !== 'undefined') {
      if (fa) {
        // Responsive yet smooth acceleration ramp + crisp comfortable braking
        const curH = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z);
        const wantH = Math.hypot(wantVx, wantVz);
        const accelK = wantH > curH + 0.5 ? (G.boostT > 0 ? 3.5 : 2.75) : 3.6;
        V5Flight.vel3.x = damp(V5Flight.vel3.x, wantVx, accelK, dt);
        V5Flight.vel3.z = damp(V5Flight.vel3.z, wantVz, accelK, dt);
        V5Flight.vel3.y = damp(V5Flight.vel3.y, climbGoal, 3.2, dt);
      } else {
        // Newtonian momentum drift: apply acceleration along ship axes with tiny deep-space damping
        if (Math.abs(thrust) > 0.02 || G.boostT > 0) {
          const acc = (G.boostT > 0 ? 88 : 48) * lerp(1, 8, deepT) * (G.boostT > 0 && thrust <= 0 ? 1 : thrust);
          V5Flight.vel3.x += fx_ * acc * dt;
          V5Flight.vel3.z += fz * acc * dt;
        }
        if (Math.abs(strafeIn) > 0.02) {
          V5Flight.vel3.x += rx * strafeIn * 30 * lerp(1, 5, deepT) * dt;
          V5Flight.vel3.z += rz * strafeIn * 30 * lerp(1, 5, deepT) * dt;
        }
        V5Flight.vel3.y += climbIn * 28 * lerp(1, 8, deepT) * dt;
        const mag3 = V5Flight.vel3.length();
        const cap3 = maxSpd * 1.15;
        if (mag3 > cap3) V5Flight.vel3.multiplyScalar(cap3 / mag3);
        V5Flight.vel3.multiplyScalar(Math.exp(-0.08 * dt));
      }
      G.pos.addScaledVector(V5Flight.vel3, dt);
      G.pos.y = clamp(G.pos.y, -16000, 16000);
      if (Math.abs(G.pos.y) >= 16000) V5Flight.vel3.y *= 0.2;
      G.alt = G.pos.y;
      V5Flight.climbRate = V5Flight.vel3.y;
      G.speed = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z) * (V5Flight.vel3.x * fx_ + V5Flight.vel3.z * fz < -2 ? -1 : 1);
      const pitchNorm = Math.max(18, climbCap * 0.85);
      G.pitch = damp(G.pitch, clamp(-V5Flight.vel3.y / pitchNorm * 0.36, -0.38, 0.38), 5.2, dt);
      V5Flight.emitRCS(dt, steer + strafeIn * 0.8, climbIn);
      const isMoving = manualInput || cs.active || Math.abs(climbIn) > 0.1 || Math.abs(strafeIn) > 0.1;
      V5Flight.applySpaceAutoChase(dt, isMoving, false);
    } else {
      G.speed = damp(G.speed, desiredSpd, 2.75, dt);
      G.pos.x += fx_ * G.speed * dt;
      G.pos.z += fz * G.speed * dt;
    }
    G.bank = damp(G.bank, bankTarget, 6.0, dt);
    G.fovTarget = 50 + clamp((Math.abs(G.speed) - 24) / Math.max(1, baseMaxSpd) * 7.5, 0, 7.5) + (G.boostT > 0 ? 4.2 : 0);
  }
  // Keep 3D velocity synced while on autopilot / orbit / warp so exiting into drift feels seamless
  if (typeof V5Flight !== 'undefined' && (warpDrive.active || orbitPilot.active || G.targetPos)) {
    V5Flight.vel3.set(Math.sin(G.heading) * G.speed, 0, Math.cos(G.heading) * G.speed);
    V5Flight.climbRate = 0;
    if (G.targetPos) V5Flight.applySpaceAutoChase(dt, false, false);
  }

  // World boundary (3D interstellar sphere) & solid 3D spherical clearance for all bodies including moons
  if (!warpDrive.active) {
    const r3Now = G.pos.length();
    if (r3Now > WORLD_EDGE) {
      G.pos.multiplyScalar(WORLD_EDGE / r3Now);
      G.alt = G.pos.y;
    }
    for (const rec of world.bodies.values()) {
      if (rec.id === 'comet' || !rec.worldPos) continue;
      const minR = (rec.def?.potato ? rec.radius * 1.25 : rec.radius) + 1.85;
      const dx = G.pos.x - rec.worldPos.x;
      const dy = G.pos.y - rec.worldPos.y;
      const dz = G.pos.z - rec.worldPos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < minR) {
        if (d > 0.001) {
          const push = (minR - d) / d;
          G.pos.x += dx * push;
          G.pos.y += dy * push;
          G.pos.z += dz * push;
        } else {
          G.pos.y += minR;
        }
        G.alt = G.pos.y;
      }
    }
  }

  // Update 3D volumetric warp tunnel & post-process relativistic stretch
  warpTunnel.update(dt, G.pos, G.heading, warpDrive.tunnelAmt, warpDrive.bubbleAmt);
  const wantWarpPost = Math.max(warpDrive.tunnelAmt, G.boostT > 0 ? 0.32 : 0, G.inTail ? 0.28 : 0);
  composer.warpIntensity = damp(composer.warpIntensity, wantWarpPost, 6.0, dt);

  // Update Exploration Frigate mesh & restrained ion trail
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  const thrAmt = clamp(Math.abs(G.speed) / 32, 0.08, 1.15);
  ship.update(t, {
    thrust: thrAmt,
    bank: G.bank,
    pitch: G.pitch,
    landed: false,
    boost: G.boostT > 0,
    warp: warpVisual
  });

  // Responsive continuous starship engine / fly whir in space (including cruise, orbit & boost)
  const spd3 = typeof V5Flight !== 'undefined' && V5Flight.vel3 ? V5Flight.vel3.length() : Math.abs(G.speed);
  const spdRatio = clamp(Math.max(Math.abs(G.speed), spd3) / Math.max(1, baseMaxSpd), 0, 1.45);
  const activeThrust = (manualInput || climbTouch || G.tapFlyActive || !!G.targetPos)
    ? clamp(Math.max(mv.mag, Math.abs(pointer.climbInput || 0), (G.tapFlyActive || G.targetPos) ? 0.65 : 0), 0, 1)
    : orbitPilot.active ? 0.32 : 0;
  audio.updateEngineHum({
    active: G.state === 'run' && G.phase === 'roam' && !G.challengeOpen && !G.starChartOpen,
    speedRatio: spdRatio,
    thrust: activeThrust,
    boost: G.boostT > 0 || !!G.inTail,
    turn: Math.abs(G.bank) * 1.45 + Math.abs(G.pitch) * 0.7,
    inCockpit: typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit',
    warp: warpVisual
  });

  G.trailT -= dt;
  if (!warpDrive.active && G.trailT <= 0 && Math.abs(G.speed) > 8) {
    G.trailT = (G.boostT > 0 ? 0.03 : 0.075) / quality.tier.particles;
    const L = resolveLook(SAVE.look);
    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    fx.spawn(ship.getExhaustWorld(), {
      color: pickOne(L.thruster.colors),
      size: G.boostT > 0 ? 0.16 : 0.09,
      life: G.boostT > 0 ? 0.42 : 0.28,
      opacity: G.boostT > 0 ? 0.62 : 0.34,
      drag: 2.6,
      vel: new THREE.Vector3(-fx_ * 2.5, 0, -fz * 2.5)
    });
  }

  // Gravity assists (manual flight only)
  const isManual = !warpDrive.active && !orbitPilot.active && !G.targetPos && !G.tapFlyActive;
  assists.update(dt, t, { pos: G.pos, heading: G.heading, speed: G.speed, manual: isManual }, onGravityAssist);
  if (assists.hint && !G.assistHinted.has(assists.hint.rec.id) && G.bannerTimer <= 0) {
    G.assistHinted.add(assists.hint.rec.id);
    showBanner(`Skim the <b>gold arc</b> past ${assists.hint.rec.def.name} for a speed boost`, 2.6);
  }

  // Space Telescope framing & Signature deep-scan framing
  const scopeEvt = scope.update(dt, G.pos);
  if (scope.state === 'framing') $('vf-bar').style.transform = `scaleX(${scope.progress.toFixed(3)})`;
  if (scopeEvt === 'captured') onTelescopeCapture(scope.target);
  else if (scopeEvt === 'lost') { showViewfinder(false); showBanner('Target drifted out of telescope range.', 2.2); }

  const sigEvt = signatures.updateScan(dt, G.pos);
  if (sigEvt?.event === 'progress') $('vf-bar').style.transform = `scaleX(${sigEvt.progress.toFixed(3)})`;
  else if (sigEvt?.event === 'done') onSignatureScanned(sigEvt.item, sigEvt.isNew);
  else if (sigEvt?.event === 'lost') { showViewfinder(false); showBanner('Signal lost · Fly closer to complete deep scan.', 2.2); }

  // Manual docking prompt when parked near an orbital beacon ring
  let candidate = null, candD = Infinity;
  if (!warpDrive.active) {
    for (const base of G.bases) {
      if (base === G.curBase && G.phaseT < 2.2) continue;
      const br = world.bodies.get(base.bodyId)?.radius || 4;
      const maxD = Math.max(12, Math.min(28, br * 0.55 + 8));
      const d = G.pos.distanceTo(base.root.position);
      if (d < maxD && d < candD) { candD = d; candidate = base; }
    }
  }
  const suppressLand = orbitPilot.active || !!(typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode);
  if (candidate !== G.landCandidate) {
    G.landCandidate = candidate;
    if (candidate) setText($('land-label'), `Land on ${getBodyMeta(candidate.bodyId).name}`);
    show('land-prompt', !!candidate && !suppressLand);
    if (candidate && !suppressLand) audio.tick();
  }
  if (candidate && suppressLand) show('land-prompt', false);

  // Update optional 3D Tactical Overlay (only drawn when O toggle is ON)
  if (tacticalOverlay.enabled) {
    const selWp = eveHud?.getSelectedWorldPos(_selPos) || null;
    const hasOrb = orbitPilot.active && orbitPilot.getCenter(world, signatures, _orbCenter);
    tacticalOverlay.update(G.pos, G.heading, G.speed, selWp, hasOrb ? _orbCenter : null, hasOrb ? orbitPilot.radius : 0);
  }
}

function updateDescent(dt, t) {
  const dq = typeof V5Learning !== 'undefined' && V5Learning.descent;
  if (dq) V5Learning.updateDescent(dt);
  const u = dq ? clamp(G.phaseT / (DESCENT_TIME * 3.8), 0, 0.58) : clamp(G.phaseT / DESCENT_TIME, 0, 1);
  const e = u * u * (3 - 2 * u);
  const p = ship.root.position;
  const rec = G.curBase ? world.bodies.get(G.curBase.bodyId) : null;
  const bodyR = rec?.radius || 4;
  _descDir.copy(G.descentFrom).sub(G.descentTo);
  const startD = _descDir.length();
  if (startD > bodyR * 1.02) {
    _descDir.divideScalar(startD);
    const goalD = lerp(startD, bodyR * 0.92, e);
    p.copy(G.descentTo).addScaledVector(_descDir, goalD);
  } else {
    p.lerpVectors(G.descentFrom, G.descentTo, e * 0.82);
  }
  p.y += Math.sin(u * Math.PI) * 1.4 - e * 1.4;
  const heading = Math.atan2(G.descentTo.x - G.descentFrom.x, G.descentTo.z - G.descentFrom.z);
  G.heading = damp(G.heading, heading, 4, dt);
  ship.root.rotation.set(0, G.heading, 0);
  ship.update(t, { thrust: 1.2, bank: Math.sin(t * 2.8) * 0.12, pitch: 0.30 * e, landed: false, boost: true });
  audio.updateEngineHum({ active: true, speedRatio: 0.65 + e * 0.55, thrust: 0.9, boost: true, turn: 0.25, inCockpit: typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit', warp: 0.25 });
  if (Math.random() < 0.65 * quality.tier.particles) {
    fx.spawn(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.85)), {
      color: Math.random() < 0.5 ? 0xffb066 : 0xff6a3a, size: 0.22 + e * 0.22, life: 0.34, drag: 1.5,
      vel: new THREE.Vector3(0, 1.2, 0)
    });
  }
  composer.flash = dq ? Math.max(composer.flash * 0.9, 0.04) : Math.max(composer.flash, clamp((u - 0.62) / 0.38, 0, 1));
  G.shake = Math.max(G.shake, (dq ? 0.06 : 0.16) * e);
  G.fovTarget = 50 + e * (dq ? 14 : 24);
  if (!dq && u >= 1) enterPlanetSurface(G.curBase);
}

function updateLiftoff(dt, t) {
  const u = clamp(G.phaseT / 0.55, 0, 1);
  const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
  G.pos.x += fwdX * 18 * dt; G.pos.z += fwdZ * 18 * dt;
  ship.root.position.copy(G.pos);
  ship.update(t, { thrust: 1.1, pitch: -0.16 * (1 - u), landed: false, boost: true });
  if (u >= 1) {
    G.phase = 'roam'; G.phaseT = 0; G.speed = 16;
    if (G.curBase) orbitPilot.engage({ kind: 'world', id: G.curBase.bodyId }, G.pos, world, signatures);
    updateControlVisibility();
  }
}

const worldCallbacks = {
  onCrystal: () => {},
  onCometTail,
  onShard: onCometShard,
  onSmashDebris: () => {},
  onBumpDebris: () => {}
};

// ============================================================================
// Space Camera — True 360° Free-Orbit EVE Camera around the Exploration Frigate
// ============================================================================
const tmpVec = new THREE.Vector3();
const camGoalPos = new THREE.Vector3();
const camGoalLook = new THREE.Vector3();
const showcaseCenter = new THREE.Vector3();

function updateSpaceCamera(dt, t) {
  if (G.state === 'title' || G.state === 'diffpick' || G.state === 'codex') {
    const earthPos = world.getBodyWorldPos('earth');
    const shipP = ship.root.position;
    const baseAz = Math.atan2(shipP.x - earthPos.x, shipP.z - earthPos.z);
    const sway = PLATFORM.reducedMotion ? 0 : Math.sin(t * 0.12) * 0.24;
    const az = baseAz - 0.28 + sway;
    const dist = 4.4;
    camGoalPos.set(
      shipP.x + Math.sin(az) * dist,
      shipP.y + 0.55 + Math.sin(t * 0.18) * 0.12,
      shipP.z + Math.cos(az) * dist
    );
    // Aim slightly below the frigate so both giant Earth and the sleek ship float cleanly above the Title card!
    camGoalLook.copy(shipP).lerp(earthPos, 0.22);
    camGoalLook.y -= 1.05;
    G.fovTarget = 46;
  } else if (G.state === 'hangar') {
    showcaseCenter.copy(ship.root.position).lerp(astronaut.root.position, 0.42);
    camGoalPos.copy(showcaseCenter).add(tmpVec.set(4.8, 2.2, 6.8));
    camGoalLook.copy(showcaseCenter).add(tmpVec.set(1.2, 0.65, 0));
    G.fovTarget = 42;
  } else if (G.state === 'run' && G.phase === 'descent') {
    const sp = ship.root.position;
    tmpVec.copy(G.descentTo).sub(sp);
    if (tmpVec.lengthSq() > 0.0001) tmpVec.normalize();
    else tmpVec.set(0, 0, 1);
    camGoalPos.copy(sp).addScaledVector(tmpVec, -4.8);
    camGoalPos.y += 2.1;
    camGoalLook.copy(sp).lerp(G.descentTo, 0.38);
  } else if (G.state === 'run') {
    const isInspectSt = G.phase === 'roam' && typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode && !warpDrive.active;
    const isCockpit = !isInspectSt && typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit' && scope.state === 'idle' && !signatures.scanState;
    if (ship?.root) ship.root.visible = !isCockpit;
    if (isInspectSt) {
      const wp = orbitalStation.worldPos;
      const ep = world.getBodyWorldPos('earth');
      const out = tmpVec.copy(wp).sub(ep).normalize();
      const cosEl = Math.cos(G.camEl), sinEl = Math.sin(G.camEl);
      const d = clamp(G.camDist, 3.0, 14);
      camGoalPos.set(wp.x + Math.sin(G.camAz) * cosEl * d, wp.y + sinEl * d, wp.z + Math.cos(G.camAz) * cosEl * d);
      camGoalLook.copy(wp).lerp(ep, 0.14);
      G.fovTarget = 46;
    } else if (isCockpit) {
      const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
      const climbTilt = -G.pitch * 0.85;
      camGoalPos.set(G.pos.x + fx_ * 0.56, G.pos.y + 0.38, G.pos.z + fz * 0.56);
      camGoalLook.set(G.pos.x + fx_ * 42, G.pos.y + 0.38 + Math.sin(climbTilt) * 24, G.pos.z + fz * 42);
      G.camPos.copy(camGoalPos);
      G.camLook.copy(camGoalLook);
      G.camReady = true;
    } else {
      const cosEl = Math.cos(G.camEl);
      const sinEl = Math.sin(G.camEl);
      // Bounded subtle dynamic pullback during thrust/boost/warp so ship NEVER flees from camera
      const speedPull = (!warpDrive.active && !orbitPilot.active)
        ? 1.0 + clamp(Math.abs(G.speed) / 145, 0, 0.15)
        : 1.0;
      const boostPull = G.boostT > 0 ? 1.08 : 1.0;
      const warpPull = warpDrive.stage === 'warp' ? 1.08 : 1.0;
      const d = G.camDist * speedPull * boostPull * warpPull;
      camGoalPos.set(
        G.pos.x + Math.sin(G.camAz) * cosEl * d,
        G.pos.y + 0.24 + sinEl * d,
        G.pos.z + Math.cos(G.camAz) * cosEl * d
      );
      // Keep the frigate cleanly composed slightly below-center / clear of the bottom HUD arc
      camGoalLook.set(G.pos.x, G.pos.y + 0.30 + d * 0.055, G.pos.z);
      // Subtle forward look-ahead during manual chase flight (kept gentle so hull stays well framed)
      if (typeof V5Flight !== 'undefined' && (V5Flight.camMode === 'chase' || V5Flight.camMode === 'cursor') && !orbitPilot.active && !warpDrive.active && !pointer.dragging) {
        const fwdAmt = clamp(Math.abs(G.speed) * 0.018, 0, 1.25);
        camGoalLook.x += Math.sin(G.heading) * fwdAmt;
        camGoalLook.z += Math.cos(G.heading) * fwdAmt;
        // Gentle target-lock framing bias when a locked target is in the forward arc
        const selWp = eveHud?.getSelectedWorldPos(tmpVec);
        if (selWp) {
          const toX = selWp.x - G.pos.x, toZ = selWp.z - G.pos.z;
          const dist = Math.hypot(toX, toZ);
          if (dist > 6 && dist < 420) {
            const dot = (toX * Math.sin(G.heading) + toZ * Math.cos(G.heading)) / dist;
            if (dot > 0.55) {
              const w = (dot - 0.55) * 0.16;
              camGoalLook.x = lerp(camGoalLook.x, G.pos.x + (toX / dist) * 10, w);
              camGoalLook.z = lerp(camGoalLook.z, G.pos.z + (toZ / dist) * 10, w);
            }
          }
        }
      }
    }

    if (scope.state === 'framing' && scope.target) {
      const k = clamp(scope.t / 0.42, 0, 1);
      const e = k * k * (3 - 2 * k);
      camGoalLook.lerp(scope.target.worldPos, e);
      G.fovTarget = 50 - 24 * e;
    } else if (signatures.scanState?.item) {
      const k = clamp(signatures.scanState.t / 0.42, 0, 1);
      const e = k * k * (3 - 2 * k);
      camGoalLook.lerp(signatures.scanState.item.worldPos, e);
      G.fovTarget = 50 - 20 * e;
    }
  }

  // Ship-relative camera offset damping during spaceflight eliminates speed-proportional
  // world-space lag (v / kp), keeping the spacecraft crisply locked at the intended distance!
  const relAnchor = G.state === 'run'
    ? (G.phase === 'descent' ? ship.root.position
      : (G.phase === 'roam' && typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode && !warpDrive.active)
        ? orbitalStation.worldPos
        : G.pos)
    : null;
  const relMode = relAnchor ? (G.phase + ':' + (relAnchor === orbitalStation?.worldPos ? 'st' : 'ship')) : 'world';

  if (!G.camReady) {
    G.camPos.copy(camGoalPos); G.camLook.copy(camGoalLook);
    if (relAnchor) {
      G.camRelPos.copy(camGoalPos).sub(relAnchor);
      G.camRelLook.copy(camGoalLook).sub(relAnchor);
    }
    G.camRelMode = relMode;
    G.camReady = true;
  } else if (relAnchor) {
    if (G.camRelMode !== relMode) {
      G.camRelPos.copy(G.camPos).sub(relAnchor);
      G.camRelLook.copy(G.camLook).sub(relAnchor);
      G.camRelMode = relMode;
    }
    const gRx = camGoalPos.x - relAnchor.x, gRy = camGoalPos.y - relAnchor.y, gRz = camGoalPos.z - relAnchor.z;
    const lRx = camGoalLook.x - relAnchor.x, lRy = camGoalLook.y - relAnchor.y, lRz = camGoalLook.z - relAnchor.z;
    const kp = G.phase === 'descent' ? 7.5 : pointer.dragging ? 18 : 9.5;
    const kl = pointer.dragging ? 18 : 11.5;
    G.camRelPos.x = damp(G.camRelPos.x, gRx, kp, dt);
    G.camRelPos.y = damp(G.camRelPos.y, gRy, kp, dt);
    G.camRelPos.z = damp(G.camRelPos.z, gRz, kp, dt);
    G.camRelLook.x = damp(G.camRelLook.x, lRx, kl, dt);
    G.camRelLook.y = damp(G.camRelLook.y, lRy, kl, dt);
    G.camRelLook.z = damp(G.camRelLook.z, lRz, kl, dt);
    G.camPos.copy(relAnchor).add(G.camRelPos);
    G.camLook.copy(relAnchor).add(G.camRelLook);
  } else {
    G.camRelMode = 'world';
    const kp = pointer.dragging ? 16 : 6.2;
    G.camPos.x = damp(G.camPos.x, camGoalPos.x, kp, dt);
    G.camPos.y = damp(G.camPos.y, camGoalPos.y, kp, dt);
    G.camPos.z = damp(G.camPos.z, camGoalPos.z, kp, dt);
    const kl = pointer.dragging ? 16 : 7.5;
    G.camLook.x = damp(G.camLook.x, camGoalLook.x, kl, dt);
    G.camLook.y = damp(G.camLook.y, camGoalLook.y, kl, dt);
    G.camLook.z = damp(G.camLook.z, camGoalLook.z, kl, dt);
  }
  if (Math.abs(camera.fov - G.fovTarget) > 0.04) {
    camera.fov = damp(camera.fov, G.fovTarget, 4.8, dt);
    camera.updateProjectionMatrix();
  }
  camera.position.copy(G.camPos);
  if (G.shake > 0 && !PLATFORM.reducedMotion) {
    const s = G.shake * 0.48;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }
  camera.lookAt(G.camLook);
  // Subtle camera roll + true 3D interactive Cockpit interior inside bridge/ride mode!
  const activeCockpit = G.state === 'run' && G.phase === 'roam' && typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit' && scope.state === 'idle' && !signatures.scanState && !(typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode);
  if (activeCockpit) {
    camera.rotation.z += clamp(G.bank * 0.42, -0.26, 0.26);
    if (typeof CockpitRide !== 'undefined' && CockpitRide.rig) {
      CockpitRide.rig.attachToScene(scene);
      const sel = eveHud?.selected;
      const selWp = eveHud?.getSelectedWorldPos(tmpVec);
      const meta = sel?.kind === 'world' ? getBodyMeta(sel.id) : null;
      const sigDef = sel?.kind === 'sig' ? signatures.get(sel.id)?.def : null;
      CockpitRide.rig.syncCamera(camera, dt, t, {
        pos: G.pos, heading: G.heading, pitch: G.pitch, bank: G.bank,
        speed: G.speed, thrust: clamp(Math.abs(G.speed) / 48, 0, 1.4),
        boost: G.boostT > 0, warpStage: warpDrive.active ? warpDrive.stage : null,
        faOn: V5Flight.flightAssist, alt: G.pos.y, capacitor: G.capacitor,
        world, selId: sel?.id || null,
        targetName: meta?.name || sigDef?.shortName || 'Open Space',
        targetKind: meta?.kind || sigDef?.code || 'Sol System',
        targetDist: selWp ? fmtSpaceGap(G.pos, selWp, sel?.kind === 'world' ? (world.bodies.get(sel.id)?.radius || 0) : 0) : '--',
        targetSub: meta ? `${meta.gravity} · ${meta.temp}` : (sigDef?.au || ''),
        tourStatus: CockpitRide.getStatus ? CockpitRide.getStatus() : null,
        isLaunch: false
      });
    }
  } else if (typeof CockpitRide !== 'undefined' && CockpitRide.rig && G.phase !== 'launch') {
    CockpitRide.rig.hide();
  }
}

// ============================================================================
// Space Overlays (Throttled Overview Distances + Smooth 60fps Ship HUD/Brackets)
// ============================================================================
function updateOverlays(dt) {
  let tapRet = $('tap-fly-reticle');
  if (G.state !== 'run' || G.phase !== 'roam') {
    eveHud?.updateBrackets(camera);
    pip.hide();
    if (tapRet) tapRet.classList.add('hidden');
    return;
  }
  if (G.phase === 'roam' && G.tapFlyActive && G.tapFlyPos) {
    if (!tapRet) {
      tapRet = document.createElement('div');
      tapRet.id = 'tap-fly-reticle';
      tapRet.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tapRet);
    }
    const p = tmpVec.copy(G.tapFlyPos).project(camera);
    if (p.z < 1 && Math.abs(p.x) <= 1.05 && Math.abs(p.y) <= 1.05) {
      const sx = (p.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-p.y * 0.5 + 0.5) * window.innerHeight;
      tapRet.style.transform = `translate3d(${sx.toFixed(0)}px, ${sy.toFixed(0)}px, 0)`;
      tapRet.classList.remove('hidden');
    } else {
      tapRet.classList.add('hidden');
    }
  } else if (tapRet) {
    tapRet.classList.add('hidden');
  }
  G.scanT -= dt;
  if (G.scanT <= 0) {
    G.scanT = 0.25;
    G.nextBase = findNextUnexploredBase();
    const cand = scope.state === 'idle' ? scope.findCandidate(G.pos) : scope.target;
    const candId = cand ? cand.id : null;
    if (candId !== G.scopeShown) {
      G.scopeShown = candId;
      if (cand && !G.seenInRange.has(candId) && !(SAVE.photos && SAVE.photos[candId]) && G.bannerTimer <= 0 && !warpDrive.active) {
        G.seenInRange.add(candId);
        showBanner(`<b>${cand.def.name}</b> in telescope range · ${pointer.touchUI ? 'Tap PHOTO' : 'Press T'} to capture its real photo`, 3.0);
      }
    }
    eveHud?.renderOverview(false);
  }

  eveHud?.updateShipHud();
  eveHud?.updateBrackets(camera);
  if (typeof V5Flight !== 'undefined') V5Flight.updateOverlays();

  // Off-screen directional edge chevron ONLY when selected target is outside screen
  const selWp = eveHud?.getSelectedWorldPos(_selPos);
  if (selWp && scope.state === 'idle' && !signatures.scanState) {
    const v = tmpVec.copy(selWp).project(camera);
    const off = v.z > 1 || Math.abs(v.x) > 0.88 || Math.abs(v.y) > 0.82;
    if (off) {
      pip.update(camera, selWp, `${eveHud.getSelectedName()} · ${fmtSpaceGap(G.pos, selWp, eveHud.selected?.kind === 'world' ? (world.bodies.get(eveHud.selected.id)?.radius || 0) : 0)}`);
    } else {
      pip.hide();
    }
  } else {
    pip.hide();
  }
}
