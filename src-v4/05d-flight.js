// ============================================================================
// 05d-flight.js — v4 Per-frame simulation: EVE Warp Drive (Align->Spool->Warp->
// Terminator Decel), Automated Orbital Flyby, manual flight, capacitor pool,
// true 360° free-orbit spherical space camera, tactical overlay & overlays.
// ============================================================================
const keysDown = new Set();
const KEY_FWD = ['w', 'ArrowUp'], KEY_BACK = ['s', 'ArrowDown'];
const KEY_LEFT = ['a', 'ArrowLeft'], KEY_RIGHT = ['d', 'ArrowRight'];
const anyKey = list => list.some(k => keysDown.has(k));

function readMove() {
  let x = (anyKey(KEY_RIGHT) ? 1 : 0) - (anyKey(KEY_LEFT) ? 1 : 0);
  let y = (anyKey(KEY_FWD) ? 1 : 0) - (anyKey(KEY_BACK) ? 1 : 0);
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  const s = pointer.move;
  if (s.mag > 0) { x = s.x; y = s.y; }
  return { x, y, mag: Math.min(1, Math.hypot(x, y)) };
}

function lockOntoNextBase() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  const next = findNextUnexploredBase();
  if (next) {
    selectTarget('world', next.bodyId);
    showBanner(`Target locked → <b>${getBodyMeta(next.bodyId).name}</b> · Press <b>Q</b> to Warp or <b>E</b> to Land`, 2.6);
  }
}

function toggleSpeedMode() {
  G.speedMode = G.speedMode === 'fast' ? 'cruise' : 'fast';
  SAVE.speed = G.speedMode; persistSave();
  audio.tick();
  showBanner(`Engine throttle profile: <b>${G.speedMode === 'fast' ? 'MAX THRUST' : 'CRUISE'}</b>`, 1.6);
}

function triggerBoost() {
  if (G.state !== 'run' || G.phase !== 'roam' || G.boostCD > 0 || warpDrive.active) return;
  if (G.capacitor < 0.16) {
    audio.boop();
    showBanner('Capacitor recharging…', 1.4);
    return;
  }
  const gt = gearTuning();
  G.capacitor = Math.max(0, G.capacitor - 0.34);
  G.boostT = gt.boostDur;
  G.boostCD = gt.boostCD;
  G.shake = Math.max(G.shake, 0.28);
  audio.boost();
  fx.burst(ship.getExhaustWorld(), { count: 20, speed: 6.5, size: 0.36, life: 0.55, colors: resolveLook(SAVE.look).thruster.colors });
}

function toggleAltitude() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  G.highAlt = !G.highAlt;
  audio.tone(G.highAlt ? 520 : 340, { type: 'sine', dur: 0.18, vol: 0.08, slide: G.highAlt ? 760 : 250 });
}

// E / LAND button: land on nearby base, scan nearby non-landable signature, or warp+land on selected world
function triggerLandOrWarp() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  if (G.landCandidate) { beginAtmosphericDescent(G.landCandidate); return; }
  const sel = eveHud?.selected;
  if (sel?.kind === 'sig') {
    const it = signatures.get(sel.id);
    if (it && G.pos.distanceTo(it.worldPos) <= it.def.scanRange) {
      triggerSignatureOrScope(sel.id);
      return;
    }
    if (it?.def.linkedBody) {
      triggerLandTarget(it.def.linkedBody);
      return;
    }
    if (it) {
      beginWarpTo(sel, { autoLand: false, autoOrbit: true });
      return;
    }
  }
  if (sel?.kind === 'world') {
    triggerLandTarget(sel.id);
    return;
  }
  const next = findNextUnexploredBase();
  if (next) triggerLandTarget(next.bodyId);
}

// --- True 360° Free-Orbit Camera Input (Drag + Inertia + Pinch + Wheel) ----
function applyLookInput(dt) {
  const look = pointer.consumeLook();
  const zoom = pointer.consumeZoom();
  if (G.state !== 'run') return;

  if (G.phase === 'surface') {
    if (G.challengeOpen) return;
    surface.camYaw -= look.dx * 0.0065;
    surface.camPitch = clamp(surface.camPitch + look.dy * 0.005, 0.08, 0.88);
    surface.camDist = clamp(surface.camDist * zoom, 6, 22);
    return;
  }

  // Space: Unlimited 360° azimuth orbit around spacecraft, smooth elevation, wide zoom
  if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
    const daz = -look.dx * 0.0058;
    const del = look.dy * 0.0046;
    G.camAz += daz;
    G.camEl = clamp(G.camEl + del, -1.16, 1.18);
    const invDt = 1 / Math.max(dt, 0.012);
    G.camAzVel = clamp(lerp(G.camAzVel, daz * invDt, 0.42), -6, 6);
    G.camElVel = clamp(lerp(G.camElVel, del * invDt, 0.42), -4, 4);
    G.camFollowSoft = false; // user always wins camera control immediately!
    G.camIdleT = 0;
  } else if (!pointer.dragging) {
    G.camIdleT = (G.camIdleT || 0) + dt;
    // Silky EVE rotational inertia decay (NO annoying auto-spring snap back!)
    G.camAz += G.camAzVel * dt;
    G.camEl = clamp(G.camEl + G.camElVel * dt, -1.16, 1.18);
    const dragK = Math.exp(-5.8 * dt);
    G.camAzVel *= dragK;
    G.camElVel *= dragK;
    if (Math.abs(G.camAzVel) < 0.002) G.camAzVel = 0;
    if (Math.abs(G.camElVel) < 0.002) G.camElVel = 0;
  }

  if (zoom !== 1) {
    G.camDist = clamp(G.camDist * zoom, 4.8, 46.0);
  }
}

// ============================================================================
// Main run update
// ============================================================================
function updateRun(dt, t) {
  G.frameDt = dt;
  G.phaseT += dt;
  G.shake = Math.max(0, G.shake - dt * 1.6);

  // EVE Capacitor passive recharge (classic faster recharge around mid-cap!)
  const capRate = hasGear('afterburner') ? 0.24 : 0.16;
  if (G.boostT <= 0 && warpDrive.stage !== 'spool') {
    G.capacitor = Math.min(1, G.capacitor + capRate * dt);
  }
  if (G.boostT > 0) G.boostT = Math.max(0, G.boostT - dt);
  if (G.boostCD > 0) G.boostCD = Math.max(0, G.boostCD - dt);
  if (G.bannerTimer > 0) {
    G.bannerTimer -= dt;
    if (G.bannerTimer <= 0) hideBanner();
  }
  if (G.photoCardT > 0) {
    G.photoCardT -= dt;
    if (G.photoCardT <= 0) hidePhotoCard();
  }
  if (G.sigCardT > 0) {
    G.sigCardT -= dt;
    if (G.sigCardT <= 0) hideSignatureCard();
  }
  if (G.discoveryTimer > 0) {
    G.discoveryTimer -= dt;
    if (G.discoveryTimer <= 0) show('discovery-card', false);
  }
  applyLookInput(dt);

  if (G.phase === 'surface') { updateSurfacePhase(dt, t); return; }

  for (const base of G.bases) {
    if (G.phase === 'roam') {
      const targetPos = world.getBasePositionForBody(base.bodyId, 0);
      base.root.position.lerp(targetPos, clamp(dt * 3, 0, 1));
    }
    base.update(dt, t);
  }

  if (G.phase === 'roam') updateRoam(dt, t);
  else if (G.phase === 'descent') updateDescent(dt, t);
  else if (G.phase === 'liftoff') updateLiftoff(dt, t);

  world.update(dt, t, {
    active: G.phase === 'roam' && !warpDrive.active,
    freezeOrbits: G.phase !== 'roam' || warpDrive.stage === 'warp',
    pos: G.pos,
    magnet: true,
    magnetR: gearTuning().spaceMagnet,
    boosting: G.boostT > 0
  }, worldCallbacks);

  signatures.update(dt, t, G.phase !== 'roam' || warpDrive.stage === 'warp');

  // Dynamic authentic Sun lighting on the frigate & orbital probes in space!
  if (G.pos.lengthSq() > 4) {
    GLOBAL_LIGHT_DIR.value.copy(G.pos).negate().normalize();
    // Slight upward fill tilt so top armor plates always read crisply even on equatorial plane
    GLOBAL_LIGHT_DIR.value.y += 0.24;
    GLOBAL_LIGHT_DIR.value.normalize();
  }
  GLOBAL_SKY_COL.value.setHex(0x6d98c4);
  GLOBAL_GROUND_COL.value.setHex(0x101826);
}

function updateSurfacePhase(dt, t) {
  const canMove = !G.challengeOpen && !G.starChartOpen;
  if (canMove) {
    if (keysDown.has('q')) surface.camYaw += 2.0 * dt;
    if (keysDown.has('e') && !surface.nearFeature && !surface.nearBase && !surface.nearShip) surface.camYaw -= 2.0 * dt;
  }
  const mv = readMove();
  surface.lookHeld = pointer.dragging;
  surface.update(dt, t, {
    mx: canMove ? mv.x : 0,
    my: canMove ? mv.y : 0,
    jump: canMove && G.surfJumpQueued,
    jetpack: canMove && (keysDown.has('Shift') || G.surfJetHeld)
  }, {
    onSample: (taken, total) => {
      audio.crystal(true);
      SAVE.crystals = (SAVE.crystals || 0) + 3;
      if (taken === total) {
        SAVE.crystals += 10;
        showBanner(`All ${total} samples collected · <b>+10 bonus crystals</b>`, 3);
      }
      persistSave();
      updateHudReadouts();
      renderSurfaceProgress();
      missionEvent('sample', {});
    },
    onToy: onSurfaceToy,
    onFell: () => showBanner('Cloud deck buoyancy exceeded · Returned to orbital platform.', 2.4)
  });
  G.surfJumpQueued = false;
  surface.updateCamera(camera, dt);
  updateSurfaceFrameHud();
}

const _kin = { pos: new THREE.Vector3(), heading: 0, speed: 0, bank: 0, pitch: 0, fov: 50, boost: false };
const _orbCenter = new THREE.Vector3();
const _selPos = new THREE.Vector3();

function updateRoam(dt, t) {
  const mv = readMove();
  const manualInput = mv.mag > 0.14;
  if (manualInput) {
    if (G.targetPos) clearAutopilot();
    if (orbitPilot.active) stopOrbit();
    if (warpDrive.stage === 'align') cancelWarpDrive();
  }

  const baseMaxSpd = G.speedMode === 'fast' ? 66 : 38;
  let maxSpd = G.boostT > 0 ? baseMaxSpd * gearTuning().boostMul : baseMaxSpd;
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
        showBanner(`Entered <b>${meta.name}</b> terminator orbit · <b>T</b> Telescope photo · <b>E</b> Land`, 3.6);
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
      G.heading += clamp(diff, -4.4 * dt, 4.4 * dt);
      G.bank = damp(G.bank, clamp(-diff * 0.65, -0.52, 0.52), 7, dt);
      const wantSpd = clamp(dist * 1.8, 12, maxSpd) * clamp(Math.cos(diff), 0.35, 1);
      G.speed = damp(G.speed, wantSpd, 4.0, dt);
      G.pos.x += Math.sin(G.heading) * G.speed * dt;
      G.pos.z += Math.cos(G.heading) * G.speed * dt;
      const targetAlt = G.highAlt ? 8.5 : 0.8;
      const prevAlt = G.alt;
      G.alt = damp(G.alt, targetAlt, 3.2, dt);
      G.pos.y = G.alt;
      G.pitch = clamp((prevAlt - G.alt) * 3.0, -0.32, 0.32);

      $('autopilot-hud')?.classList.remove('warp');
      setText($('ap-label'), `APPROACH WAYPOINT · ${fmtSpaceDist(dist)}`);
      show('autopilot-hud', true);
      show('btn-ap-land', false);
    }
    G.fovTarget = 50 + clamp((G.speed - 38) * 0.14, 0, 14) + (G.boostT > 0 ? 7 : 0);
  } else {
    // Manual free flight (WASD / Arrow keys / left thumbstick)
    show('autopilot-hud', false);
    const steer = -mv.x;
    const thrust = mv.y >= 0 ? mv.y : mv.y * 0.6;
    G.heading += steer * 2.5 * dt;
    const bankTarget = -steer * 0.44;
    let desiredSpd = thrust * maxSpd;
    if (G.boostT > 0 && desiredSpd <= 0) desiredSpd = maxSpd;
    G.speed = damp(G.speed, desiredSpd, 3.8, dt);
    G.bank = damp(G.bank, bankTarget, 6.5, dt);
    G.pos.x += Math.sin(G.heading) * G.speed * dt;
    G.pos.z += Math.cos(G.heading) * G.speed * dt;
    const targetAlt = G.highAlt ? 8.5 : 0.8;
    const prevAlt = G.alt;
    G.alt = damp(G.alt, targetAlt, 3.2, dt);
    G.pos.y = G.alt;
    G.pitch = clamp((prevAlt - G.alt) * 3.0, -0.32, 0.32);
    G.fovTarget = 50 + clamp((G.speed - 38) * 0.14, 0, 14) + (G.boostT > 0 ? 7 : 0);
  }

  // World boundary & solid planetary clearance (skipped mid-warp tunnel)
  if (!warpDrive.active) {
    const radial = Math.hypot(G.pos.x, G.pos.z);
    if (radial > WORLD_EDGE) { G.pos.x *= WORLD_EDGE / radial; G.pos.z *= WORLD_EDGE / radial; }
    for (const rec of world.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      const minR = rec.radius + 2.6;
      const dx = G.pos.x - rec.worldPos.x, dz = G.pos.z - rec.worldPos.z;
      const d = Math.hypot(dx, dz);
      if (d < minR && d > 0.001) {
        const push = (minR - d) / d;
        G.pos.x += dx * push; G.pos.z += dz * push;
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
  ship.update(t, {
    thrust: clamp(Math.abs(G.speed) / 32, 0.08, 1.15),
    bank: G.bank,
    pitch: G.pitch,
    landed: false,
    boost: G.boostT > 0,
    warp: warpVisual
  });

  G.trailT -= dt;
  if (!warpDrive.active && G.trailT <= 0 && Math.abs(G.speed) > 8) {
    G.trailT = (G.boostT > 0 ? 0.03 : 0.075) / quality.tier.particles;
    const L = resolveLook(SAVE.look);
    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    fx.spawn(ship.getExhaustWorld(), {
      color: pickOne(L.thruster.colors),
      size: G.boostT > 0 ? 0.36 : 0.2,
      life: G.boostT > 0 ? 0.42 : 0.28,
      opacity: G.boostT > 0 ? 0.62 : 0.34,
      drag: 2.6,
      vel: new THREE.Vector3(-fx_ * 2.5, 0, -fz * 2.5)
    });
  }

  // Gravity assists (manual flight only)
  const isManual = !warpDrive.active && !orbitPilot.active && !G.targetPos;
  assists.update(dt, t, { pos: G.pos, heading: G.heading, speed: G.speed, manual: isManual }, onGravityAssist);
  if (assists.hint && !G.assistHinted.has(assists.hint.rec.id) && G.bannerTimer <= 0) {
    G.assistHinted.add(assists.hint.rec.id);
    showBanner(`Skim the <b>golden tangential arc</b> past ${assists.hint.rec.def.name} for a gravity assist`, 3.2);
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
  let candidate = null, candD = 12;
  if (!warpDrive.active) {
    for (const base of G.bases) {
      if (base === G.curBase && G.phaseT < 2.2) continue;
      const d = Math.hypot(G.pos.x - base.root.position.x, G.pos.z - base.root.position.z);
      if (d < candD) { candD = d; candidate = base; }
    }
  }
  if (candidate !== G.landCandidate) {
    G.landCandidate = candidate;
    if (candidate) setText($('land-label'), `Land on ${getBodyMeta(candidate.bodyId).name}`);
    show('land-prompt', !!candidate && !orbitPilot.active);
    if (candidate && !orbitPilot.active) audio.tick();
  }
  if (candidate && orbitPilot.active) show('land-prompt', false);

  // Update optional 3D Tactical Overlay (only drawn when O toggle is ON)
  if (tacticalOverlay.enabled) {
    const selWp = eveHud?.getSelectedWorldPos(_selPos) || null;
    const hasOrb = orbitPilot.active && orbitPilot.getCenter(world, signatures, _orbCenter);
    tacticalOverlay.update(G.pos, G.heading, G.speed, selWp, hasOrb ? _orbCenter : null, hasOrb ? orbitPilot.radius : 0);
  }
}

function updateDescent(dt, t) {
  const u = clamp(G.phaseT / DESCENT_TIME, 0, 1);
  const e = u * u * (3 - 2 * u);
  const p = ship.root.position;
  p.lerpVectors(G.descentFrom, G.descentTo, e * 0.82);
  p.y = G.descentFrom.y + Math.sin(u * Math.PI) * 2.2 - e * 2.8;
  const heading = Math.atan2(G.descentTo.x - G.descentFrom.x, G.descentTo.z - G.descentFrom.z);
  G.heading = damp(G.heading, heading, 4, dt);
  ship.root.rotation.set(0, G.heading, 0);
  ship.update(t, { thrust: 1.2, bank: Math.sin(u * 6) * 0.14, pitch: 0.34 * e, landed: false, boost: true });
  if (Math.random() < 0.65 * quality.tier.particles) {
    fx.spawn(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8)), {
      color: Math.random() < 0.5 ? 0xffb066 : 0xff6a3a, size: 0.45 + e * 0.45, life: 0.34, drag: 1.5,
      vel: new THREE.Vector3(0, 1.4, 0)
    });
  }
  composer.flash = Math.max(composer.flash, clamp((u - 0.62) / 0.38, 0, 1));
  G.shake = Math.max(G.shake, 0.16 * e);
  G.fovTarget = 50 + e * 24;
  if (u >= 1) enterPlanetSurface(G.curBase);
}

function updateLiftoff(dt, t) {
  const u = clamp(G.phaseT / 0.55, 0, 1);
  const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
  G.pos.x += fwdX * 14 * dt; G.pos.z += fwdZ * 14 * dt;
  ship.root.position.copy(G.pos);
  ship.update(t, { thrust: 1.1, pitch: -0.16 * (1 - u), landed: false, boost: true });
  if (u >= 1) {
    G.phase = 'roam'; G.phaseT = 0; G.speed = 12;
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
    const dist = 7.4;
    camGoalPos.set(
      shipP.x + Math.sin(az) * dist,
      shipP.y + 2.05 + Math.sin(t * 0.18) * 0.25,
      shipP.z + Math.cos(az) * dist
    );
    // Look slightly past the frigate toward Earth's glowing terminator!
    camGoalLook.copy(shipP).lerp(earthPos, 0.28);
    camGoalLook.y += 0.35;
    G.fovTarget = 46;
  } else if (G.state === 'hangar') {
    showcaseCenter.copy(ship.root.position).lerp(astronaut.root.position, 0.42);
    camGoalPos.copy(showcaseCenter).add(tmpVec.set(4.8, 2.2, 6.8));
    camGoalLook.copy(showcaseCenter).add(tmpVec.set(1.2, 0.65, 0));
    G.fovTarget = 42;
  } else if (G.state === 'run' && G.phase === 'descent') {
    const sp = ship.root.position;
    tmpVec.copy(G.descentTo).sub(sp).setY(0).normalize();
    camGoalPos.copy(sp).addScaledVector(tmpVec, -9).y += 4.2;
    camGoalLook.copy(sp).lerp(G.descentTo, 0.38);
  } else if (G.state === 'run') {
    const cosEl = Math.cos(G.camEl);
    const sinEl = Math.sin(G.camEl);
    const boostPull = G.boostT > 0 ? 1.14 : 1.0;
    const warpPull = warpDrive.stage === 'warp' ? 1.08 : 1.0;
    const d = G.camDist * boostPull * warpPull;
    camGoalPos.set(
      G.pos.x + Math.sin(G.camAz) * cosEl * d,
      G.pos.y + 0.55 + sinEl * d,
      G.pos.z + Math.cos(G.camAz) * cosEl * d
    );
    // Keep the frigate cleanly composed slightly below-center / clear of the bottom HUD arc
    camGoalLook.set(G.pos.x, G.pos.y + 0.85 + d * 0.07, G.pos.z);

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

  if (!G.camReady) {
    G.camPos.copy(camGoalPos); G.camLook.copy(camGoalLook); G.camReady = true;
  } else {
    const kp = G.phase === 'descent' ? 6 : pointer.dragging ? 16 : 6.2;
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
}

// ============================================================================
// Space Overlays (Throttled Overview Distances + Smooth 60fps Ship HUD/Brackets)
// ============================================================================
function updateOverlays(dt) {
  if (G.state !== 'run' || G.phase !== 'roam') {
    eveHud?.updateBrackets(camera);
    pip.hide();
    return;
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
