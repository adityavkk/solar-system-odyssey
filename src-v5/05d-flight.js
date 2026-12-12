// ============================================================================
// 05d-flight.js — v4 Per-frame simulation: EVE Warp Drive (Align->Spool->Warp->
// Terminator Decel), Automated Orbital Flyby, manual flight, capacitor pool,
// true 360° free-orbit spherical space camera, tactical overlay & overlays.
// ============================================================================
const keysDown = new Set();
const KEY_FWD = ['w', 'ArrowUp'], KEY_BACK = ['s', 'ArrowDown'];
const KEY_LEFT = ['a', 'ArrowLeft'], KEY_RIGHT = ['d', 'ArrowRight'];
const anyKey = list => list.some(k => keysDown.has(k));

const SLIPSTREAM_ATMO_IDS = new Set(['earth', 'mars', 'venus', 'titan', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'triton', 'sun']);
let _surfSpaceHeld = false;
if (typeof window !== 'undefined' && !window.__v11SpaceHoldBound) {
  window.__v11SpaceHoldBound = true;
  window.addEventListener('keydown', e => { if (e.key === ' ') _surfSpaceHeld = true; }, { passive: true });
  window.addEventListener('keyup', e => { if (e.key === ' ') _surfSpaceHeld = false; }, { passive: true });
  window.addEventListener('blur', () => { _surfSpaceHeld = false; }, { passive: true });
}

function readMove() {
  let x = (anyKey(KEY_RIGHT) ? 1 : 0) - (anyKey(KEY_LEFT) ? 1 : 0);
  let y = (anyKey(KEY_FWD) ? 1 : 0) - (anyKey(KEY_BACK) ? 1 : 0);
  const gp = typeof V5Flight !== 'undefined' ? V5Flight.gp : null;
  if (gp && gp.connected && (Math.abs(gp.lx) > 0 || Math.abs(gp.ly) > 0)) {
    x += gp.lx; y += gp.ly;
  }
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
  if (G.state !== 'run' || G.phase !== 'roam' || warpDrive.active) return false;
  const minResumeCap = 0.16;
  if (G.boostCD > 0 || (G.boostT <= 0 && G.capacitor < minResumeCap)) {
    audio.boop();
    showBanner('Capacitor recharging…', 1.2);
    return false;
  }
  if (G.boostT > 0.25) return false;
  const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const gt = gearTuning();
  const capDrainMul = ec?.capDrain ?? 1;
  const rpgDrainMul = gt.capDrainMul ?? 1;
  window.FirstLight?.clearGovernor?.();
  G.capacitor = Math.max(0, G.capacitor - 0.13 * rpgDrainMul * capDrainMul);
  G.boostT = Math.max(G.boostT || 0, gt.boostDur);
  G._capGraceT = 0.38;

  // Ship Mk.II Vector Afterburner: tap-Shift vector-snap drift cancel
  if (gt.vectorSnap && typeof V5Flight !== 'undefined' && V5Flight.vel3 && !orbitPilot.active) {
    const vx = V5Flight.vel3.x, vy = V5Flight.vel3.y, vz = V5Flight.vel3.z;
    const hSpd = Math.hypot(vx, vz);
    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    const fwdDot = vx * fx_ + vz * fz;
    const lat = Math.abs(-vx * fz + vz * fx_);
    if (hSpd > 0.6 && (lat > hSpd * 0.14 || !V5Flight.flightAssist || fwdDot < hSpd * 0.85)) {
      const snapSpd = Math.max(hSpd * 1.06, (G._lastBaseMaxSpd || 4.85) * 0.85);
      V5Flight.vel3.set(fx_ * snapSpd, vy * 0.35, fz * snapSpd);
      G.speed = snapSpd;
      G._vectorSnapT = 0.35;
      fx.burst(ship.getExhaustWorld(), { count: 16, speed: 7.2, size: 0.24, life: 0.42, colors: [0x6ef4ff, 0xffe066, 0xffffff] });
    }
  }

  if (G.capacitor <= 0.001) {
    G.capacitor = 0;
    G.boostCD = gt.boostCD;
  }
  const rm = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
  if (!rm) {
    G.shake = Math.max(G.shake, 0.26 * (ec?.shakeScale ?? 1));
  }
  audio.boost();
  fx.burst(ship.getExhaustWorld(), { count: 20, speed: 5.5, size: 0.22, life: 0.55, colors: resolveLook(SAVE.look).thruster.colors });
  return true;
}

function toggleAltitude() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  G.highAlt = !G.highAlt;
  audio.tone(G.highAlt ? 520 : 340, { type: 'sine', dur: 0.18, vol: 0.08, slide: G.highAlt ? 760 : 250 });
}

// E / LAND button: land on selected world (preferred if selected & in range or orbited),
// nearby base, scan nearby non-landable signature, or warp+land on selected world
function triggerLandOrWarp() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  const sel = eveHud?.selected;
  // 1. Honor explicitly selected world FIRST when genuinely within physical landing range
  //    (prevents a passing moon like Phobos from hijacking Mars landings AND prevents
  //    Earth-orbit ships 365,000 km from the Moon from teleport-descending onto the Moon!).
  if (sel?.kind === 'world') {
    const selBase = findBaseByBody(sel.id);
    if (selBase && isWithinDirectLandRange(sel.id)) {
      beginAtmosphericDescent(selBase);
      return;
    }
  }
  // 2. If orbiting a world without a different world selected, land on the orbited world.
  if (orbitPilot.active && orbitPilot.target?.kind === 'world' && (!sel || sel.kind !== 'world')) {
    const orbBase = findBaseByBody(orbitPilot.target.id);
    if (orbBase) { beginAtmosphericDescent(orbBase); return; }
  }
  // 3. Manual docking near an orbital beacon ring (only when not selecting another world).
  if (G.landCandidate && !orbitPilot.active && (!sel || sel.kind !== 'world' || sel.id === G.landCandidate.bodyId)) {
    beginAtmosphericDescent(G.landCandidate);
    return;
  }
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
  if (G.landCandidate) { beginAtmosphericDescent(G.landCandidate); return; }
  const next = findNextUnexploredBase();
  if (next) triggerLandTarget(next.bodyId);
}

// --- True 360° Free-Orbit Camera Input (Drag + Inertia + Pinch + Wheel) ----
function applyLookInput(dt) {
  const look = pointer.consumeLook();
  const zoom = pointer.consumeZoom();
  if (G.state === 'hangar') {
    if (Math.abs(look.dx) > 0.01) G.hangarSpin = (G.hangarSpin || 0) + look.dx * 0.009;
    return;
  }
  if (G.state !== 'run') return;

  if (G.phase === 'roam' && typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit' && typeof CockpitRide !== 'undefined' && CockpitRide.rig) {
    if (Math.abs(look.dx) > 0.01 || Math.abs(look.dy) > 0.01) {
      CockpitRide.rig.addLook(look.dx, look.dy);
    }
    return;
  }

  if (G.phase === 'surface') {
    if (G.challengeOpen) return;
    surface.camYaw -= look.dx * 0.0065;
    surface.camPitch = clamp(surface.camPitch + look.dy * 0.005, 0.08, 0.88);
    surface.camDist = clamp(surface.camDist * zoom, 6, 36);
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
    G.camDist = clamp(G.camDist * zoom, 2.2, 120.0);
  }
}

// ============================================================================
// Main run update
// ============================================================================
function updateRun(dt, t) {
  G.frameDt = dt;
  G.phaseT += dt;
  G.shake = Math.max(0, G.shake - dt * 1.6);

  if (typeof V5Flight !== 'undefined') V5Flight.pollGamepad(dt);

  // Hybrid Hold + Tap Dual-Stage Afterburner Overdrive & EVE peak-curve capacitor pool
  const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const gt = gearTuning();
  const minResumeCap = 0.16;
  const capDrainMul = ec?.capDrain ?? 1;
  const capRegenMul = ec?.capRegen ?? 1;
  const inRoamFree = G.state === 'run' && G.phase === 'roam' && !warpDrive.active && !G.challengeOpen && !G.starChartOpen;
  const gpBoostNow = typeof V5Flight !== 'undefined' && !!V5Flight.gp?.boost;
  const boostHeld = inRoamFree && (keysDown.has('Shift') || !!pointer?.boostHeld || gpBoostNow);

  if (G.boostCD > 0) G.boostCD = Math.max(0, G.boostCD - dt);
  if ((G._oberthT || 0) > 0) G._oberthT = Math.max(0, G._oberthT - dt);
  if ((G._freeOverdriveT || 0) > 0) G._freeOverdriveT = Math.max(0, G._freeOverdriveT - dt);
  if ((G._vectorSnapT || 0) > 0) G._vectorSnapT = Math.max(0, G._vectorSnapT - dt);
  if ((G._slipstreamBannerCd || 0) > 0) G._slipstreamBannerCd = Math.max(0, G._slipstreamBannerCd - dt);
  if ((G._hyperBannerCd || 0) > 0) G._hyperBannerCd = Math.max(0, G._hyperBannerCd - dt);
  if ((G._warpCarryT || 0) > 0) G._warpCarryT = Math.max(0, G._warpCarryT - dt);

  // Ship Mk.III Slipstream Plasma Foil: skimming atmospheres, rings or comet tails refills cap to 100%
  G._slipstreamActive = false;
  if (inRoamFree && !orbitPilot.active && gt.slipstreamRefill && world?.bodies) {
    let skimming = !!G.inTail;
    if (!skimming) {
      for (const rec of world.bodies.values()) {
        if (!rec || !rec.worldPos) continue;
        const dx = G.pos.x - rec.worldPos.x;
        const dy = G.pos.y - rec.worldPos.y;
        const dz = G.pos.z - rec.worldPos.z;
        const d3 = Math.hypot(dx, dy, dz);
        const r = rec.radius || 3;
        if (SLIPSTREAM_ATMO_IDS.has(rec.id) && (d3 - r) < Math.max(8, r * 0.42)) {
          skimming = true;
          break;
        }
        if (rec.def?.rings) {
          const dHoriz = Math.hypot(dx, dz);
          if (dHoriz >= rec.def.rings.inner * 0.82 && dHoriz <= rec.def.rings.outer * 1.18 && Math.abs(dy) < Math.max(6, r * 0.35)) {
            skimming = true;
            break;
          }
        }
      }
    }
    if (skimming) {
      G._slipstreamActive = true;
      const neededRefill = (G.capacitor < 0.96 || G.boostCD > 0);
      G.capacitor = 1.0;
      G.boostCD = 0;
      if (neededRefill && (G._slipstreamBannerCd || 0) <= 0) {
        G._slipstreamBannerCd = 6.5;
        audio.tone(739.99, { type: 'sine', dur: 0.36, vol: 0.09, slide: 1174.66, echo: true });
        fx.burst(ship.getExhaustWorld(), { count: 18, speed: 6.0, size: 0.28, life: 0.55, colors: [0x6ef4ff, 0xffd24a, 0xffffff] });
        showBanner('⚡ <b>Slipstream Plasma Foil</b> · Capacitor recharged to 100%', 2.2);
      }
    }
  }

  if (boostHeld && G.boostT <= 0 && G.boostCD <= 0 && G.capacitor >= minResumeCap) {
    triggerBoost();
  }

  const freeOdActive = inRoamFree && (G._freeOverdriveT || 0) > 0;
  let sustainingHold = false;
  if (boostHeld && G.boostCD <= 0 && G.capacitor > 0.001 && (G.boostT > 0 || G.capacitor >= minResumeCap)) {
    sustainingHold = true;
    window.FirstLight?.clearGovernor?.();
    G.boostHoldT = (G.boostHoldT || 0) + dt;
    const rpgDrain = gt.capDrainMul ?? (hasGear('afterburner') ? 0.73 : 1.0);
    const holdDrain = freeOdActive ? 0 : (0.26 * rpgDrain * capDrainMul);
    G.capacitor = Math.max(0, G.capacitor - holdDrain * dt);
    G.boostT = Math.max(G.boostT - dt, 0.12);
    G._capGraceT = 0.38;
    if (G.capacitor <= 0.001) {
      G.capacitor = 0;
      G.boostT = 0;
      G.boostCD = gt.boostCD;
      G.boostHoldT = 0;
      G._overdriveActive = false;
      G._overdriveCracked = false;
      sustainingHold = false;
      audio.boop();
    }
  } else {
    if (freeOdActive) {
      G.boostT = Math.max(G.boostT || 0, Math.min(0.25, G._freeOverdriveT));
    } else if (G.boostT > 0) {
      G.boostT = Math.max(0, G.boostT - dt);
      G._capGraceT = 0.38;
    }
    G.boostHoldT = 0;
    if (!freeOdActive) {
      G._overdriveActive = false;
      G._overdriveCracked = false;
    }
  }

  // Stage 2 Mach/Plasma Overdrive: Mk.I 0.70s -> Mk.II 0.45s -> Mk.III 0.40s -> Mk.IV 0.35s (or free Oberth Overdrive!)
  const odDelay = gt.overdriveDelay ?? 0.70;
  const wantOverdrive = freeOdActive || (sustainingHold && (G.boostHoldT || 0) > odDelay && G.capacitor > 0.14);
  if (wantOverdrive) {
    if (!G._overdriveActive) {
      G._overdriveActive = true;
      if (!G._overdriveCracked) {
        G._overdriveCracked = true;
        audio.overdriveCrack?.();
        const rmOd = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
        if (!rmOd) G.shake = Math.max(G.shake, 0.24 * (ec?.shakeScale ?? 1));
      }
    }
    G.overdriveT = damp(G.overdriveT || 0, 1.0, 8.5, dt);
  } else {
    G._overdriveActive = false;
    G.overdriveT = damp(G.overdriveT || 0, 0.0, 6.5, dt);
    if (G.overdriveT < 0.005) G.overdriveT = 0;
  }
  G.overdriveActive = !!G._overdriveActive;

  // Ship Mk.IV Stage 3 Deep-Space Hyper-Cruise (>3 AU while in sustained Overdrive)
  const helioAU = typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(G.pos.length()) : (G.pos.length() / 814);
  const wantHyperCruise = inRoamFree && !orbitPilot.active && !G.tapFlyActive && !G.targetPos
    && !!gt.hyperCruise && helioAU > 3.0 && G.overdriveActive
    && (freeOdActive || (G.boostHoldT || 0) > (odDelay + 0.85));
  if (wantHyperCruise) {
    if (!G.hyperCruiseActive) {
      G.hyperCruiseActive = true;
      audio.overdriveCrack?.();
      if ((G._hyperBannerCd || 0) <= 0) {
        G._hyperBannerCd = 10.0;
        showBanner('✦ <b>HYPER-CRUISE ENGAGED</b> · Stage 3 Alcubierre Deep-Space Drive (&gt;3 AU)', 2.8);
      }
    }
    G.hyperCruiseT = damp(G.hyperCruiseT || 0, 1.0, 3.2, dt);
  } else {
    G.hyperCruiseActive = false;
    G.hyperCruiseT = damp(G.hyperCruiseT || 0, 0.0, 4.5, dt);
    if (G.hyperCruiseT < 0.005) G.hyperCruiseT = 0;
  }

  // EVE-style peak-curve capacitor recharge after 0.38 s post-boost grace delay
  if (!sustainingHold && G.boostT <= 0 && warpDrive.stage !== 'spool') {
    if ((G._capGraceT || 0) > 0) {
      G._capGraceT = Math.max(0, G._capGraceT - dt);
    } else if (G.capacitor < 1) {
      const rpgRegen = gt.capRegenMul ?? (hasGear('afterburner') ? 1.46 : 1.0);
      const capRate = 0.26 * rpgRegen * (1 + 0.40 * Math.sin(Math.PI * clamp(G.capacitor, 0, 1))) * capRegenMul;
      G.capacitor = Math.min(1, G.capacitor + capRate * dt);
    }
  }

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
  pointer.syncControlsVisibility?.();
  if (typeof HUDFocus !== 'undefined') HUDFocus.update(G);
  if (typeof FirstLight !== 'undefined') FirstLight.update?.(dt, G);

  if (G.phase !== 'roam' && typeof spaceSpeedField !== 'undefined' && spaceSpeedField?.mesh) {
    spaceSpeedField.mesh.visible = false;
  }
  if (G.phase !== 'surface') audio.updateSurfaceAmbience?.(null, false);
  if (G.phase === 'launch') { document.body.classList.remove('drone-active'); audio.updateEngineHum({ active: false }); launchSim.update(dt, t, camera); return; }
  if (G.phase === 'stargaze') { document.body.classList.remove('drone-active'); audio.updateEngineHum({ active: false }); if (typeof StargazeMode !== 'undefined') StargazeMode.update(dt, t); return; }
  if (G.phase === 'galaxy') {
    document.body.classList.remove('drone-active');
    galaxyExplorer.update(dt, t, camera);
    const exoFly = !!galaxyExplorer?.flyMode;
    const exoVel = exoFly && galaxyExplorer._flyVel ? galaxyExplorer._flyVel.length() : 0;
    audio.updateEngineHum({
      active: exoFly && !G.challengeOpen,
      speedRatio: clamp(exoVel / 22, 0, 1.3),
      thrust: exoFly && (exoVel > 1.2) ? clamp(exoVel / 18, 0.25, 1) : 0,
      boost: exoFly && !!(keysDown.has('Shift') || pointer?.boostHeld),
      turn: 0,
      inCockpit: !!galaxyExplorer?.flyCockpit,
      soft: true
    });
    return;
  }
  if (G.phase === 'surface') { updateSurfacePhase(dt, t); return; }
  document.body.classList.remove('drone-active');

  for (const base of G.bases) {
    if (G.phase === 'roam') {
      const targetPos = world.getBasePositionForBody(base.bodyId, 0);
      base.root.position.lerp(targetPos, clamp(dt * 3, 0, 1));
    }
    base.update(dt, t);
  }

  if (G.phase === 'roam' && typeof CockpitRide !== 'undefined') CockpitRide.update(dt, t);
  if (G.phase === 'roam' && orbitalStation?.inspectMode) {
    const mv = readMove();
    if (mv.mag > 0.1 || warpDrive.active) orbitalStation.exitFlyby?.(true);
  }
  // Ship Mk.IV Alcubierre Harmonic Core: 45% faster warp spool (align & spool stages)
  const wasWarpingBefore = !!warpDrive.active;
  if (G.phase === 'roam' && warpDrive.active && (warpDrive.stage === 'align' || warpDrive.stage === 'spool') && gt.warpSpoolMul && gt.warpSpoolMul < 0.99) {
    const extraSpoolDt = dt * (1 / Math.max(0.25, gt.warpSpoolMul) - 1);
    warpDrive.t = Math.min(Math.max(0, (warpDrive.dur || 0.65) - 0.001), (warpDrive.t || 0) + extraSpoolDt);
  }
  const preRoamOberthT = G._oberthT || 0;

  if (G.phase === 'roam') updateRoam(dt, t);
  else if (G.phase === 'descent') updateDescent(dt, t);
  else if (G.phase === 'liftoff') updateLiftoff(dt, t);

  // Ship Mk.III Oberth Slingshot -> free 3.5s Golden Overdrive on fresh Oberth trigger!
  if (G.phase === 'roam' && gt.slipstreamRefill && (G._oberthT || 0) > preRoamOberthT + 0.5) {
    const freeDur = gt.oberthFreeOverdriveDur || 3.5;
    G._oberthT = Math.max(G._oberthT || 0, freeDur);
    G._freeOverdriveT = Math.max(G._freeOverdriveT || 0, freeDur);
    G.boostT = Math.max(G.boostT || 0, freeDur);
    G.capacitor = 1.0;
    G.boostCD = 0;
  }

  // Ship Mk.IV Relativistic Glide Carry out of Warp (2.5s) & Stage 3 Hyper-Cruise thrust carry
  if (wasWarpingBefore && !warpDrive.active && gt.warpExitCarry > 0) {
    G._warpCarryT = gt.warpExitCarry;
  }
  if (G.phase === 'roam' && !warpDrive.active && !orbitPilot.active && !G.tapFlyActive && !G.targetPos) {
    const rmPost = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
    const cruiseCfg = ec?.cruiseSpeed ?? 1;
    const boostCfg = ec?.boostPower ?? 1;
    if ((G.hyperCruiseT || 0) > 0.01) {
      const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
      const extraSpd = Math.max(Math.abs(G.speed || 0), 165) * 1.35 * G.hyperCruiseT * cruiseCfg * boostCfg;
      G.pos.x += fx_ * extraSpd * dt;
      G.pos.z += fz * extraSpd * dt;
      const rEdge = G.pos.length();
      if (typeof WORLD_EDGE !== 'undefined' && rEdge > WORLD_EDGE) G.pos.multiplyScalar(WORLD_EDGE / rEdge);
      G.alt = G.pos.y;
      ship.root.position.copy(G.pos);
      composer.warpIntensity = Math.max(composer.warpIntensity, 0.58 * G.hyperCruiseT * (rmPost ? 0.35 : 1.0));
      if (!(typeof PhotoStudio !== 'undefined' && PhotoStudio.active)) {
        G.fovTarget = Math.min(78, (G.fovTarget || 50) + 5.5 * G.hyperCruiseT * (ec?.boostFovSurge ?? 1) * (rmPost ? 0.4 : 1.0));
      }
    } else if ((G._warpCarryT || 0) > 0 && gt.warpExitCarry > 0) {
      const carryFrac = clamp(G._warpCarryT / gt.warpExitCarry, 0, 1);
      const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
      const carrySpd = Math.max(12, (G._lastBaseMaxSpd || 10) * 1.45) * carryFrac * cruiseCfg;
      G.pos.x += fx_ * carrySpd * dt;
      G.pos.z += fz * carrySpd * dt;
      G.alt = G.pos.y;
      ship.root.position.copy(G.pos);
      composer.warpIntensity = Math.max(composer.warpIntensity, 0.24 * carryFrac * (rmPost ? 0.35 : 1.0));
    }
  }

  world.update(dt, t, {
    active: G.phase === 'roam' && !warpDrive.active,
    freezeOrbits: G.phase !== 'roam' || warpDrive.stage === 'warp',
    pos: G.pos,
    magnet: true,
    magnetR: gearTuning().spaceMagnet,
    boosting: G.boostT > 0
  }, worldCallbacks);
  if (typeof CosmicEvents !== 'undefined' && CosmicEvents.syncComet67POrbit) {
    CosmicEvents.syncComet67POrbit(dt, world, scene);
  }

  // Exact same-frame SOI inertial station-keeping after world.update():
  // share the containing planet/moon/comet's exact frame displacement so leaving orbit leaves the ship
  // calmly parked at 0.0 km/s relative to the body with 0 km drift!
  G._soiStepX = 0; G._soiStepY = 0; G._soiStepZ = 0; G._soiStepT = -1;
  const _dirBusy = !!(window.CameraDirector?.busy || (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active));
  if (G.phase === 'roam' && !warpDrive.active && !orbitPilot.active && !G.tapFlyActive && !G.targetPos && !_dirBusy && world?.bodies) {
    let holdBody = null;
    let holdW = 0;
    // Prioritize close moon or Halley's Comet local station-keeping over host planet SOI
    for (const rec of world.bodies.values()) {
      if (!rec || !rec.worldPos || !rec._prevWorldPos || rec.id === 'sun') continue;
      if (rec.id === 'comet') {
        const dC = G.pos.distanceTo(rec.worldPos);
        if (dC < 48) {
          holdBody = rec;
          holdW = clamp(1 - (dC - 28) / 20, 0, 1);
          break;
        }
      } else if (rec.parentId) {
        const mOuter = typeof _moonCloseOuterUnits === 'function' ? _moonCloseOuterUnits(rec) : 28;
        const mInner = typeof _moonCloseInnerUnits === 'function' ? _moonCloseInnerUnits(rec, mOuter) : 16;
        const dM = G.pos.distanceTo(rec.worldPos);
        if (dM < mOuter) {
          holdBody = rec;
          holdW = clamp(1 - (dM - mInner) / Math.max(1, mOuter - mInner), 0, 1);
          break;
        }
      }
    }
    if (!holdBody && world.comet67PRec?.worldPos && world.comet67PRec?.prevWorldPos) {
      const d67 = G.pos.distanceTo(world.comet67PRec.worldPos);
      if (d67 < 64) {
        holdBody = { worldPos: world.comet67PRec.worldPos, _prevWorldPos: world.comet67PRec.prevWorldPos };
        holdW = clamp(1 - (d67 - 44) / 20, 0, 1);
      }
    }
    if (!holdBody && typeof _findContainingParentSOI === 'function') {
      const soiBody = _findContainingParentSOI(G.pos, world);
      if (soiBody && soiBody._prevWorldPos && soiBody.worldPos) {
        const dSoi = G.pos.distanceTo(soiBody.worldPos);
        const soiR = typeof getBodySoiUnits === 'function' ? getBodySoiUnits(soiBody) : 140;
        holdBody = soiBody;
        holdW = clamp(1 - (dSoi - soiR * 0.55) / Math.max(10, soiR * 0.45), 0, 1);
      }
    }
    if (holdBody && holdW > 0.001) {
      const dpx = (holdBody.worldPos.x - holdBody._prevWorldPos.x) * holdW;
      const dpy = (holdBody.worldPos.y - holdBody._prevWorldPos.y) * holdW;
      const dpz = (holdBody.worldPos.z - holdBody._prevWorldPos.z) * holdW;
      if (dpx * dpx + dpy * dpy + dpz * dpz < 1600) {
        G.pos.x += dpx;
        G.pos.y += dpy;
        G.pos.z += dpz;
        G._soiStepX = dpx;
        G._soiStepY = dpy;
        G._soiStepZ = dpz;
        G._soiStepT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
        G.alt = G.pos.y;
        ship.root.position.copy(G.pos);
      }
    }
  }

  signatures.update(dt, t, G.phase !== 'roam' || warpDrive.stage === 'warp');

  // Exact post-world.update() & post-signatures.update() co-moving lock for OrbitPilot & WarpDrive decel:
  // guarantees rock-steady Moon/Halley/planet orbit altitude (±0 km lag) and strictly decreasing decel distance!
  if (G.phase === 'roam' && !_dirBusy) {
    if (orbitPilot.active && typeof orbitPilot.syncPostWorld === 'function') {
      if (orbitPilot.syncPostWorld(world, signatures, G.pos)) {
        const od = orbitPilot._lastDelta;
        if (od && (od.x * od.x + od.y * od.y + od.z * od.z) > 1e-12) {
          if (G.camPos && G.camReady) {
            G.camPos.add(od);
            if (G.camLook) G.camLook.add(od);
            if (!(typeof PhotoStudio !== 'undefined' && PhotoStudio.active)) {
              camera.position.add(od);
              if (G.camLook) camera.lookAt(G.camLook);
              world.followSky?.(camera.position);
              if (typeof constellationSky !== 'undefined' && constellationSky?.follow) constellationSky.follow(camera.position);
            }
          }
          if (orbitPilot.orbRing?.position) orbitPilot.orbRing.position.add(od);
        }
        G.alt = G.pos.y;
        ship.root.position.copy(G.pos);
      }
    } else if (warpDrive.active && warpDrive.stage === 'decel' && typeof warpDrive.syncPostWorld === 'function') {
      if (warpDrive.syncPostWorld(world, signatures, G.pos)) {
        G.alt = G.pos.y;
        ship.root.position.copy(G.pos);
        if (typeof warpTunnel !== 'undefined' && warpTunnel?.root?.visible) {
          warpTunnel.root.position.copy(G.pos);
        }
      }
    }
  }
  orbitalStation.update(dt, t);
  solarExtras.update(dt, t, camera.position);
  if (typeof LivingCosmos !== 'undefined') LivingCosmos.update(dt, t, world, G);
  if (typeof PhysicsSandbox !== 'undefined') PhysicsSandbox.update(dt, t);
  if (typeof InterstellarJump !== 'undefined') InterstellarJump.update(dt, t, world, G, camera);
  if (typeof SeamlessCosmicZoom !== 'undefined') SeamlessCosmicZoom.update(dt, t);
  if (typeof CameraDirector !== 'undefined') CameraDirector.update(dt, camera, G);

  // Dynamic authentic Sun lighting on the frigate & orbital probes in space!
  if (G.pos.lengthSq() > 4) {
    GLOBAL_LIGHT_DIR.value.copy(G.pos).negate().normalize();
    // Slight upward fill tilt so top armor plates always read crisply even on equatorial plane
    GLOBAL_LIGHT_DIR.value.y += 0.24;
    GLOBAL_LIGHT_DIR.value.normalize();
  }
  GLOBAL_SKY_COL.value.setHex(0x7ca8d6);
  GLOBAL_GROUND_COL.value.setHex(0x2c4268);
}

function updateSurfacePhase(dt, t) {
  const canMove = !G.challengeOpen && !G.starChartOpen;
  document.body.classList.toggle('drone-active', !!surface.drone?.active);
  if (canMove) {
    if (keysDown.has('q')) surface.camYaw += 2.0 * dt;
    if (keysDown.has('e') && !surface.nearFeature && !surface.nearInteractable && !surface.nearStation && !surface.nearBase && !surface.nearShip) surface.camYaw -= 2.0 * dt;
  }
  const mv = readMove();
  const inMx = canMove ? mv.x : 0;
  const inMy = canMove ? mv.y : 0;
  // Clear walkTarget only on true manual stick/key input; 06b steers both walking and Hover-Rover tap-to-drive directly!
  if (canMove && mv.mag > 0.12 && (surface.walkTarget || surface._walkTargetFeature)) {
    surface.walkTarget = null;
    surface._walkTargetFeature = null;
  }
  const gpBoost = typeof V5Flight !== 'undefined' && V5Flight.gp.boost;
  const climbIn = canMove ? clamp(((keysDown.has(' ') ? 1 : 0) - (keysDown.has('f') ? 1 : 0)) + (pointer.climbInput || 0), -1, 1) : 0;
  const jetNow = canMove && (keysDown.has('Shift') || G.surfJetHeld || gpBoost || !!pointer.boostHeld);
  const jetEdge = !!(jetNow && !G._prevSurfJet);
  G._prevSurfJet = jetNow;
  const scJumpHeld = !!(typeof document !== 'undefined' && document.getElementById('sc-jump')?.classList.contains('press'));
  const jumpHeldNow = canMove && (_surfSpaceHeld || scJumpHeld || keysDown.has(' '));
  surface.lookHeld = pointer.dragging || (typeof V5Flight !== 'undefined' && V5Flight.pointerLocked);
  surface.update(dt, t, {
    mx: inMx,
    my: inMy,
    jump: canMove && G.surfJumpQueued,
    jumpHeld: jumpHeldNow,
    jetpack: jetNow,
    jetpackEdge: jetEdge,
    climb: climbIn
  }, {
    onSample: (taken, total, specimen) => {
      audio.crystal(true);
      SAVE.crystals = (SAVE.crystals || 0) + 3;
      if (taken === total) {
        SAVE.crystals += 10;
        showBanner(`All ${total} geological specimens collected · <b>+10 bonus ◆</b>`, 3);
        window.RPGProgression?.awardXP?.(25, 'All World Specimens Collected');
      } else {
        window.RPGProgression?.awardXP?.(8, specimen ? `Specimen: ${specimen}` : 'Geological Specimen');
        if (specimen && typeof specimen === 'string' && G.bannerTimer <= 0.4) {
          showBanner(`Collected <b>${esc(specimen)}</b> (${taken}/${total}) · +3 ◆`, 2.0);
        }
      }
      persistSave();
      updateHudReadouts();
      renderSurfaceProgress();
      missionEvent('sample', {});
    },
    onToy: onSurfaceToy,
    onRoute: onSurveyRoute,
    onFell: () => showBanner('Cloud deck buoyancy exceeded · Returned to orbital platform.', 2.4)
  });
  // Auto-open landmark discovery card upon arriving from a tap-to-walk landmark target
  if (canMove && surface._walkTargetFeature && !surface.walkTarget && !surface.rover?.active) {
    const feat = surface._walkTargetFeature;
    if (Math.hypot(feat.pos.x - surface.pos.x, feat.pos.z - surface.pos.z) < 7.5) {
      surface._walkTargetFeature = null;
      if (typeof window.__openFeatureDiscovery === 'function') window.__openFeatureDiscovery(feat);
    }
  }
  G.surfJumpQueued = false;
  // Soft hover hum only when piloting Hover-Rover or aerial Scout Drone; quiet on foot
  const roverOn = !!surface.rover?.active;
  const droneOn = !!surface.drone?.active;
  if (canMove && (roverOn || droneOn)) {
    const vSpd = roverOn ? Math.abs(surface.rover.speed || 0) / 26 : (Math.hypot(inMx, inMy, climbIn) * 0.75);
    audio.updateEngineHum({ active: true, speedRatio: clamp(vSpd, 0, 1.0), thrust: clamp(Math.hypot(inMx, inMy), 0, 0.8), boost: roverOn && (keysDown.has('Shift') || !!pointer.boostHeld), soft: true });
  } else {
    audio.updateEngineHum({ active: false });
  }
  surface.updateCamera(camera, dt);
  updateSurfaceFrameHud();
}
