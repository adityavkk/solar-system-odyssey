// ============================================================================
// 05m-flight-roam.js — space roam update (orbit, warp follow, camera auto-compose), descent, liftoff
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

const _kin = { pos: new THREE.Vector3(), heading: 0, speed: 0, bank: 0, pitch: 0, fov: 50, boost: false };
const _orbCenter = new THREE.Vector3();
const _selPos = new THREE.Vector3();
const _descDir = new THREE.Vector3();
const _nozzlePos = new THREE.Vector3();
const _fieldVel = new THREE.Vector3();
const _assistState = { pos: null, heading: 0, speed: 0, manual: false, boost: false };
// Massive worlds that elicit a subtle warm D-Lydian sub-octave fifth proximity swell during close flybys
const _PROX_HARMONIC_WORLDS = [
  { id: 'sun',     pitch: 0.75,  outerMul: 8.5, innerMul: 2.8, minOuter: 220, weight: 1.00 },
  { id: 'jupiter', pitch: 0.667, outerMul: 6.5, innerMul: 2.2, minOuter: 120, weight: 1.00 },
  { id: 'saturn',  pitch: 1.00,  outerMul: 6.5, innerMul: 2.5, minOuter: 120, weight: 1.00 },
  { id: 'uranus',  pitch: 0.841, outerMul: 5.5, innerMul: 2.2, minOuter: 75,  weight: 0.65 },
  { id: 'neptune', pitch: 0.841, outerMul: 5.5, innerMul: 2.2, minOuter: 75,  weight: 0.65 }
];
let spaceSpeedField = null;
let _harmonicesAccum = 0.1;

function updateRoam(dt, t) {
  if (_descentFX?.visible || _descentState.active) hideDescentFX();
  const mv = readMove();
  const manualInput = mv.mag > 0.14;
  const climbTouch = Math.abs(pointer.climbInput || 0) > 0.1;
  // Release fresh orbital capture latch as soon as the player lifts forward thrust, steers away, reverses, or climbs
  if (G._captureHoldLatch) {
    if (!manualInput || Math.abs(mv.x) > 0.35 || mv.y < -0.15 || climbTouch) {
      G._captureHoldLatch = false;
    }
  }
  const canBreakOrbit = !G._captureHoldLatch;
  if ((manualInput || climbTouch) && canBreakOrbit) {
    if (G.tapFlyActive && typeof clearTapFly === 'function') clearTapFly();
    if (G.targetPos) clearAutopilot();
    if (orbitPilot.active) {
      // Capture prior orbital speed before stopOrbit() zeroes velocity so Frame 1 of manual W
      // spools smoothly from 4.8 km/s -> ~6-12 km/s with zero 78x jump!
      let priorOrbKmS = 0;
      let localKmPerU = typeof LOCAL_KM_PER_UNIT !== 'undefined' ? LOCAL_KM_PER_UNIT : 528;
      const orbTg = orbitPilot.target;
      G._captureReleaseBodyId = orbTg?.kind === 'world' ? orbTg.id : null;
      G._captureReleaseUntil = performance.now() + 2800;
      G._captureDepartedBodyId = orbTg?.kind === 'world' ? orbTg.id : null;
      if (orbTg?.kind === 'world' && orbTg.id) G._slingshotDepartedBodyId = orbTg.id;
      if (orbTg && typeof computeOrbitSpeedKmS === 'function') {
        priorOrbKmS = computeOrbitSpeedKmS(orbTg, G.pos, world, signatures, G.boostT > 0 ? 1.32 : 1.0);
      }
      if (orbTg?.kind === 'world' && world?.bodies) {
        const orbRec = world.bodies.get(orbTg.id);
        if (orbRec && orbRec.worldPos) {
          if (orbRec.id === 'comet') {
            localKmPerU = 12.5;
          } else if (orbRec.parentId) {
            const rKm = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[orbRec.id]) || 1737.4;
            localKmPerU = rKm / Math.max(0.2, orbRec.radius || 1);
          } else if (typeof isotropicKmPerUnit === 'function') {
            localKmPerU = isotropicKmPerUnit(orbRec, G.pos.distanceTo(orbRec.worldPos), world);
          }
        }
      } else if (orbTg?.kind === 'sig' && orbTg.id === 'halley_core') {
        localKmPerU = 12.5;
      }
      stopOrbit();
      const seedU = priorOrbKmS > 0
        ? clamp(priorOrbKmS / Math.max(1, localKmPerU), 0.0001, 2.5)
        : 0;
      if (typeof V5Flight !== 'undefined') {
        V5Flight._wThrottle = 0;
        V5Flight._orbitSeedU = seedU;
        V5Flight._orbitSeedKmS = priorOrbKmS;
        if (V5Flight.vel3) {
          V5Flight.vel3.set(Math.sin(G.heading) * seedU, 0, Math.cos(G.heading) * seedU);
        }
      }
      G.speed = seedU;
    }
    if (warpDrive.stage === 'align') {
      cancelWarpDrive();
      if (window.ObjectTracker?.active && window.ObjectTracker.viaWarp) {
        window.ObjectTracker.release({ reason: 'warpCancel', silent: true });
      }
    }
    if (window.ObjectTracker?.active && !window.ObjectTracker.viaWarp && window.ObjectTracker.phase === 'approaching' && mv.y < -0.55) {
      window.ObjectTracker.release({ reason: 'manual' });
    }
  }
  if (window.ObjectTracker?.active) {
    const _ot = window.ObjectTracker;
    if (orbitPilot.active) {
      _ot.release({ reason: 'orbitPilot', silent: true });
    } else if (warpDrive.active) {
      if (!_ot.viaWarp || (warpDrive.target && _ot.target && warpDrive.target.id !== _ot.target.id)) {
        _ot.release({ reason: 'warp', silent: true });
      }
    } else if (_ot.viaWarp) {
      _ot.release({ reason: 'warpCancel', silent: true });
    } else if (G.tapFlyActive || G.targetPos) {
      _ot.release({ reason: 'waypoint', silent: true });
    }
  }
  if ((warpDrive.active || orbitPilot.active || window.ObjectTracker?.active) && G.tapFlyActive) {
    if (typeof clearTapFly === 'function') clearTapFly();
    else { G.tapFlyActive = false; G.tapFlyPos = null; }
  }

  // Live v10 EngineConfig tuning hooks (graceful defaults when absent)
  const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const cruiseMul = ec?.cruiseSpeed ?? 1;
  const boostPow = ec?.boostPower ?? 1;
  const thrustResp = ec?.thrustResponse ?? 1;
  const turnAgil = ec?.turnAgility ?? 1;
  const driftDamp = ec?.driftDamping ?? 0.08;
  const baseFov = ec?.baseFov ?? 50;
  const fovSurgeMul = ec?.boostFovSurge ?? 1;
  const shakeScale = ec?.shakeScale ?? 1;
  const photoActive = typeof PhotoStudio !== 'undefined' && !!PhotoStudio.active;
  const rmRoam = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();

  // 3-zone isotropic manual cruise envelope (ship-relative camera eliminates lag at all speeds!):
  //   1) Near parent planets & Earth-Moon cislunar space (dSurf <= 48 u):
  //      crisp sub-light 5.0 u/s (fast) / 3.6 u/s (cruise) -> ~0.343 c (< 0.35 c) at Moon orbit (384,400 km)!
  //      Parent-body-only clearance ensures flying past the Moon NEVER creates directional dips.
  //   2) C1 low-slope geometric ramp past cislunar into open interplanetary space (dSurf 48 -> 146 u):
  //      smoothly accelerates 5.0 -> 185 u/s (fast) / 3.6 -> 115 u/s (cruise).
  //   3) Beyond Oort Cloud or high above ecliptic: Interstellar Cruise up to 2,200 u/s (fast) / 1,250 u/s (cruise)!
  let nearSurfD = 99999;
  for (const rec of world.bodies.values()) {
    if (!rec.worldPos || rec.parentId) continue;
    const d = G.pos.distanceTo(rec.worldPos) - (rec.radius || 0);
    if (d < nearSurfD) nearSurfD = d;
  }
  const _st = clamp((nearSurfD - 48) / 98, 0, 1);
  const _dSlope = 0.22;
  const openSpaceT = _st <= _dSlope
    ? (_st * _st) / (2 * _dSlope * (1 - _dSlope))
    : _st >= 1 - _dSlope
      ? 1 - ((1 - _st) * (1 - _st)) / (2 * _dSlope * (1 - _dSlope))
      : (_st - _dSlope * 0.5) / (1 - _dSlope);
  const r3 = G.pos.length();
  const _it = clamp((r3 - 5200) / 5800, 0, 1);
  const _ht = clamp((Math.abs(G.pos.y) - 380) / 2400, 0, 1);
  const deepT = Math.max(_it * _it * (3 - 2 * _it), _ht * _ht * (3 - 2 * _ht) * 0.85);
  const localFast = 4.85 * Math.pow(185 / 4.85, openSpaceT);
  const localCruise = 3.5 * Math.pow(115 / 3.5, openSpaceT);
  const baseMaxSpd = (G.speedMode === 'fast'
    ? lerp(localFast, 2200, deepT)
    : lerp(localCruise, 1250, deepT)) * cruiseMul;
  G._lastBaseMaxSpd = baseMaxSpd;
  const rawBoostMul = gearTuning().boostMul;
  const scaledBoostMul = 1 + (rawBoostMul - 1) * boostPow;
  const odT = clamp(G.overdriveT || 0, 0, 1);
  const overdriveMul = 1 + 0.15 * odT;
  const oberthMul = (G._oberthT || 0) > 0 ? 1.45 : 1.0;
  const boostMul = (G.boostT > 0 ? scaledBoostMul * overdriveMul : 1.0) * oberthMul;
  const flMul = (typeof FirstLight !== 'undefined' && typeof FirstLight.getSpeedMultiplier === 'function')
    ? FirstLight.getSpeedMultiplier() : 1.0;
  let maxSpd = baseMaxSpd * boostMul * flMul;

  // Comet proximity inspection envelope (Comet 67P/C-G & Halley):
  // Within 48 u (when NOT holding Shift Boost / Overdrive), smoothly taper manual cruise speed
  // down to ~14–25 u/s near 10–25 u so inspecting the nucleus & cryo-jets never overshoots.
  // Holding Shift boost lifts the envelope immediately for clean breakaway. Zero Vector3 allocs!
  let cometDist = 99999;
  const _ceRef = typeof window !== 'undefined' ? window.CosmicEvents : null;
  const _c67p = _ceRef?.getCometTarget?.('comet_67p') || world?.comet67PRec || null;
  if (_c67p?.worldPos && _c67p.group?.visible !== false) {
    const cdx = G.pos.x - _c67p.worldPos.x;
    const cdy = G.pos.y - _c67p.worldPos.y;
    const cdz = G.pos.z - _c67p.worldPos.z;
    const cd = Math.hypot(cdx, cdy, cdz);
    if (cd < cometDist) cometDist = cd;
  }
  const _cHalley = _ceRef?.getCometTarget?.('comet') || world?.cometRec || null;
  if (_cHalley?.worldPos && _cHalley.group?.visible !== false) {
    const hdx = G.pos.x - _cHalley.worldPos.x;
    const hdy = G.pos.y - _cHalley.worldPos.y;
    const hdz = G.pos.z - _cHalley.worldPos.z;
    const hd = Math.hypot(hdx, hdy, hdz);
    if (hd < cometDist) cometDist = hd;
  }
  const cometBoostHeld = !!(
    G.boostT > 0
    || (G.overdriveT || 0) > 0.05
    || keysDown.has('Shift')
    || pointer?.boostHeld
    || (typeof V5Flight !== 'undefined' && V5Flight.gp?.boost)
  );
  let cometSpeedCap = Infinity;
  if (cometDist < 140 && !cometBoostHeld) {
    const uIn = clamp((cometDist - 10) / 46, 0, 1);
    const sIn = uIn * uIn * (3 - 2 * uIn);
    const innerSpd = lerp(14, 24, sIn) * cruiseMul * flMul;
    if (cometDist <= 56) {
      cometSpeedCap = innerSpd;
    } else {
      const uOut = clamp((cometDist - 56) / 84, 0, 1);
      const sOut = uOut * uOut * (3 - 2 * uOut);
      cometSpeedCap = maxSpd > innerSpd
        ? innerSpd * Math.pow(maxSpd / Math.max(1, innerSpd), sOut)
        : maxSpd;
    }
    if (cometSpeedCap < maxSpd) maxSpd = cometSpeedCap;
  }
  const speedEnvRef = cometSpeedCap < baseMaxSpd ? cometSpeedCap : baseMaxSpd;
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
    else if (warpDrive.stage === 'warp') {
      const wt = warpDrive.target;
      const wRec = wt?.kind === 'world' ? world.bodies.get(wt.id) : null;
      const wCenter = wRec ? world.getBodyWorldPos(wt.id, _orbCenter) : warpDrive.endPos;
      const wDistLbl = fmtSpaceGap(G.pos, wCenter, wRec?.radius || 0, wRec || null);
      const wFmt = eveHud?._lastTrueSpeedFmt;
      const wSpdPart = (wFmt && wFmt.val && Number(String(wFmt.val).replace(/,/g, '')) > 0) ? ` · ${wFmt.val} ${wFmt.unit}` : '';
      setText($('ap-label'), `WARP → ${nm}${wSpdPart} · ${wDistLbl}`);
    }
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
      hideBanner(); // Clear "Aligning warp vector" toast cleanly on warp tunnel entry
      audio.warpEnter();
      if (!rmRoam) {
        G.shake = Math.max(G.shake, 0.34 * shakeScale);
        composer.flash = Math.max(composer.flash, 0.22);
      }
    } else if (evt === 'exit') {
      audio.warpExit();
      if (!rmRoam) composer.flash = Math.max(composer.flash, 0.16);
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
        if (window.ObjectTracker?.active) window.ObjectTracker.release({ reason: 'land', silent: true });
        const base = findBaseByBody(arrivedRef.id);
        if (base) { beginAtmosphericDescent(base); return; }
      }
      if (arrivedRef && window.ObjectTracker?.active && window.ObjectTracker.viaWarp) {
        window.ObjectTracker.onWarpArrived(arrivedRef, {
          G, world, signatures,
          orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null,
          audio, showBanner, missionEvent
        });
      } else {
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
    if (!photoActive) {
      G.fovTarget = baseFov + (G.boostT > 0 ? 6.5 * fovSurgeMul * (rmRoam ? 0.4 : 1.0) : 0);
    }

    const apHud = $('autopilot-hud');
    apHud?.classList.remove('warp');
    const tg = orbitPilot.target;
    const tName = tg.kind === 'sig' ? (signatures.get(tg.id)?.def.shortName || '') : getBodyMeta(tg.id).name;
    const orbRadius = tg.kind === 'world' ? (world.bodies.get(tg.id)?.radius || 0) : 0;
    const orbBodyId = tg.kind === 'world' ? tg.id : null;
    const orbLbl = orbitPilot.getCenter(world, signatures, _orbCenter)
      ? fmtSpaceGap(G.pos, _orbCenter, orbRadius, orbBodyId)
      : fmtSpaceDist(orbitPilot.radius);
    setText($('ap-label'), `ORBITING ${tName.toUpperCase()} · ${orbLbl}`);
    // Cinematic flyby: once the pilot leaves the camera alone for a few seconds,
    // drift the azimuth so the orbited world stays framed beside the frigate.
    if (!pointer.dragging && !window.PlanetariumTour?.paused && (G.camIdleT || 0) > 3.2 && _orbCenter) {
      const ideal = Math.atan2(G.pos.x - _orbCenter.x, G.pos.z - _orbCenter.z) + camFrameAz(G.pos.distanceTo(_orbCenter));
      let da = ideal - G.camAz;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      G.camAz += da * clamp(dt * 0.45 * clamp((G.camIdleT - 3.2) / 2, 0, 1), 0, 1);
    }
    show('autopilot-hud', true);
    show('btn-ap-land', tg.kind === 'world');
  } else if (window.ObjectTracker?.active && !window.ObjectTracker.viaWarp) {
    // v11 Double-Click Object Tracking: Tangential Auto-Approach & Pseudogravity Orbit Follow
    const gp = typeof V5Flight !== 'undefined' ? V5Flight.gp : null;
    const keyClimb = (keysDown.has(' ') ? 1 : 0) - (keysDown.has('f') ? 1 : 0);
    const climbIn = clamp(keyClimb + (pointer.climbInput || 0) + (gp?.climb || 0), -1, 1);
    const boostHeld = keysDown.has('Shift') || !!pointer?.boostHeld || !!gp?.boost;
    const stillActive = window.ObjectTracker.update(dt, t, {
      G,
      world,
      signatures,
      orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null,
      V5Flight: typeof V5Flight !== 'undefined' ? V5Flight : null,
      mv,
      climbIn,
      boostHeld,
      boostActive: boostHeld,
      maxSpd,
      baseMaxSpd,
      audio,
      fx,
      ship,
      showBanner,
      missionEvent,
      selectTarget,
      warpDrive,
      orbitPilot,
      pointer,
      camera,
      renderer
    });
    show('autopilot-hud', false);
    if (stillActive && window.ObjectTracker.active) {
      if (window.ObjectTracker.phase === 'approaching') {
        if (typeof V5Flight !== 'undefined') V5Flight.applySpaceAutoChase(dt, true, false);
        if (!photoActive) {
          const apSurge = clamp((clamp((G.speed - 16) * 0.11, 0, 8.0) + (G.boostT > 0 ? 5.5 : 0)) * fovSurgeMul, 0, 17.5) * (rmRoam ? 0.4 : 1.0);
          G.fovTarget = baseFov + apSurge;
        }
      } else {
        const otCenter = window.ObjectTracker.getTargetCenter(_orbCenter, {
          world,
          signatures,
          orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null
        });
        if (!pointer.dragging && !window.PlanetariumTour?.paused && (G.camIdleT || 0) > 3.2 && otCenter) {
          const ideal = Math.atan2(G.pos.x - otCenter.x, G.pos.z - otCenter.z) + camFrameAz(G.pos.distanceTo(otCenter));
          let da = ideal - G.camAz;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          G.camAz += da * clamp(dt * 0.45 * clamp((G.camIdleT - 3.2) / 2, 0, 1), 0, 1);
        }
        if (!photoActive) {
          const escSurge = (G.boostT > 0 ? (6.5 + 3.0 * odT) : 0) * fovSurgeMul * (rmRoam ? 0.4 : 1.0);
          G.fovTarget = baseFov + escSurge;
        }
      }
    }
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
    if (!photoActive) {
      const wpSurge = clamp((clamp((G.speed - 20) * 0.10, 0, 7.5) + (G.boostT > 0 ? 5.5 : 0)) * fovSurgeMul, 0, 17.5) * (rmRoam ? 0.4 : 1.0);
      G.fovTarget = baseFov + wpSurge;
    }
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
    if (!photoActive) {
      const apSurge = clamp((clamp((G.speed - 20) * 0.10, 0, 7.5) + (G.boostT > 0 ? 5.5 : 0)) * fovSurgeMul, 0, 17.5) * (rmRoam ? 0.4 : 1.0);
      G.fovTarget = baseFov + apSurge;
    }
  } else {
    // v5 True 3D Manual Free Flight (WASD / Arrows / Thumbstick / Cursor-Steer / Gamepad)
    show('autopilot-hud', false);
    setText($('ap-label'), '');
    const cs = typeof V5Flight !== 'undefined' ? V5Flight.readCursorSteer() : { yaw: 0, pitch: 0, active: false };
    const gp = typeof V5Flight !== 'undefined' ? V5Flight.gp : null;
    const keyClimb = (keysDown.has(' ') ? 1 : 0) - (keysDown.has('f') ? 1 : 0);
    const climbIn = clamp(keyClimb + (pointer.climbInput || 0) + (gp?.climb || 0) + (cs.active ? cs.pitch * 0.9 : 0), -1, 1);
    const steer = clamp(-mv.x + (cs.active ? cs.yaw * 1.05 : 0), -1.2, 1.2);
    const strafeIn = (keysDown.has('.') ? 1 : 0) - (keysDown.has(',') ? 1 : 0);
    const thrust = mv.y >= 0 ? mv.y : mv.y * 0.55;

    // Smooth angular velocity eliminates digital keyboard tap jerk while staying crisp & nimble
    G.yawVel = damp(G.yawVel || 0, steer * 2.20 * turnAgil, 9.0, dt);
    G.heading += G.yawVel * dt;
    const bankTarget = clamp(-G.yawVel * 0.24 - strafeIn * 0.20, -0.56, 0.56);

    // Snappy manual engine spool-up V5Flight._wThrottle (0 -> 1 over 0.72 s / thrustResponse,
    // fast decay on release) so takeoff from orbit or standstill feels immediate yet silky!
    const thrustHeld = Math.abs(thrust) > 0.05 || G.boostT > 0;
    let wEase = 1;
    if (typeof V5Flight !== 'undefined') {
      const curWt = V5Flight._wThrottle || 0;
      const spoolDur = Math.max(0.18, 0.72 / Math.max(0.25, thrustResp));
      const nextWt = thrustHeld
        ? clamp(curWt + dt / spoolDur, 0, 1)
        : Math.max(0, curWt - dt * (3.6 * clamp(thrustResp, 0.5, 2.0)));
      V5Flight._wThrottle = nextWt;
      if (!thrustHeld && nextWt <= 0.001) {
        V5Flight._orbitSeedU = 0;
        V5Flight._orbitSeedKmS = 0;
      }
      wEase = nextWt * nextWt * (3 - 2 * nextWt);
    }

    let desiredSpd = 0;
    if (thrustHeld) {
      const rawSpd = (G.boostT > 0 && thrust <= 0) ? maxSpd : thrust * maxSpd;
      const dirSign = rawSpd >= 0 ? 1 : -1;
      const magTarget = Math.abs(rawSpd);
      const seedFloor = (dirSign > 0 && typeof V5Flight !== 'undefined' && (V5Flight._orbitSeedU || 0) > 0)
        ? Math.min(V5Flight._orbitSeedU, magTarget)
        : 0;
      desiredSpd = dirSign * (seedFloor + (magTarget - seedFloor) * wEase);
    } else if (cs.active && Math.abs(mv.y) < 0.05 && G.speed > 5) {
      desiredSpd = G.speed * 0.995; // smooth cursor cruise hold
    }

    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    const rx = Math.cos(G.heading), rz = -Math.sin(G.heading);
    const fa = typeof V5Flight === 'undefined' || V5Flight.flightAssist;
    const climbCap = lerp(lerp(6, 65, openSpaceT), 720, deepT) * (G.boostT > 0 ? 1.45 : 1.0);
    let climbGoal = climbIn * climbCap;
    const strafeCap = lerp(lerp(6, 36, openSpaceT), 180, deepT);
    let wantVx = fx_ * desiredSpd + rx * strafeIn * strafeCap;
    let wantVz = fz * desiredSpd + rz * strafeIn * strafeCap;

    // Directional head-on proximity braking, local SOI target-chip handoff & smooth orbital capture:
    //   • Strictly directional (closing > 0.42 & collision-course missD): flying AWAY or SIDEWAYS past
    //     Earth or the Moon is 100% untouched (0.00% dips, 0.00% isotropy distortion!).
    //   • Flying straight AT a moon or planet smoothly decelerates over ~18 u, switches #v7-target-chip
    //     to the approached world, and glides into a stable circular capture orbit instead of slamming!
    let approachBrakeK = 0;
    let captureRec = null;
    let captureDist = Infinity;
    const _witnessHolding = !!(window.WitnessPoints?.active || window.WitnessPoints?.pickerOpen);
    if (!_witnessHolding) {
      const nowMs = performance.now();
      const vCurX = typeof V5Flight !== 'undefined' && V5Flight.vel3 ? V5Flight.vel3.x : fx_ * G.speed;
      const vCurY = typeof V5Flight !== 'undefined' && V5Flight.vel3 ? V5Flight.vel3.y : 0;
      const vCurZ = typeof V5Flight !== 'undefined' && V5Flight.vel3 ? V5Flight.vel3.z : fz * G.speed;
      const vCurLen = Math.hypot(vCurX, vCurY, vCurZ);
      const vDirX = vCurLen > 0.05 ? vCurX / vCurLen : fx_;
      const vDirY = vCurLen > 0.05 ? vCurY / vCurLen : 0;
      const vDirZ = vCurLen > 0.05 ? vCurZ / vCurLen : fz;
      const wLen = Math.hypot(wantVx, climbGoal, wantVz);
      const wDirX = wLen > 0.05 ? wantVx / wLen : vDirX;
      const wDirY = wLen > 0.05 ? climbGoal / wLen : vDirY;
      const wDirZ = wLen > 0.05 ? wantVz / wLen : vDirZ;

      let bestApproachCap = Infinity;
      let soiRec = null;
      let soiScore = Infinity;

      for (const rec of world.bodies.values()) {
        if (rec.id === 'comet' || !rec.worldPos) continue;
        const toX = rec.worldPos.x - G.pos.x;
        const toY = rec.worldPos.y - G.pos.y;
        const toZ = rec.worldPos.z - G.pos.z;
        const dist = Math.hypot(toX, toY, toZ);
        if (dist < 1e-4) continue;
        const r = rec.radius || 3;
        const dSurf = dist - r;
        const hasRings = !!(rec.def && rec.def.rings);
        const capR = rec.id === 'sun'
          ? r * 2.65
          : (hasRings
            ? (rec.def.rings.outer + clamp(r * 0.8, 5.5, 22))
            : (rec.parentId ? clamp(r * 2.15, 4.8, 12.2) : clamp(r * 2.75, 5.4, 155)));
        const stopGap = Math.max(1.8, capR - r);
        const brakeSurf = rec.parentId
          ? Math.max(stopGap + 8.5, r * 2.7)
          : Math.max(stopGap * 1.65, 22);
        // Re-arm capture for a recently departed world BEFORE the dSurf >= brakeSurf skip!
        if (rec.id === G._captureDepartedBodyId && dSurf > brakeSurf + 2.0) {
          G._captureDepartedBodyId = null;
        }
        if (dSurf >= brakeSurf) continue;

        const invD = 1 / dist;
        const tX = toX * invD, tY = toY * invD, tZ = toZ * invD;
        const closeVel = vDirX * tX + vDirY * tY + vDirZ * tZ;
        const closeWant = wDirX * tX + wDirY * tY + wDirZ * tZ;
        const closing = Math.max(closeVel, closeWant);

        // Local SOI target chip auto-switch when approaching a moon or close non-Sun world
        const soiLim = rec.parentId ? Math.max(stopGap + 10, r * 3.0) : (rec.id !== 'sun' ? Math.max(stopGap * 1.35, 18) : 0);
        if (soiLim > 0 && dSurf < soiLim && closing > 0.25 && dSurf < soiScore) {
          soiScore = dSurf;
          soiRec = rec;
        }

        const isReleased = rec.id === G._captureDepartedBodyId
          || (rec.id === G._captureReleaseBodyId && nowMs < (G._captureReleaseUntil || 0));
        if (isReleased || closing <= 0.42) continue;

        const alignCos = clamp(closeVel > 0.42 ? closeVel : closeWant, 0, 1);
        const missD = dist * Math.sqrt(Math.max(0, 1 - alignCos * alignCos));
        const isBoostingSkim = !!(G.boostT > 0 || (G.overdriveT || 0) > 0.05);
        const missLim = isBoostingSkim
          ? Math.max(r * 1.22, capR * 0.72)
          : Math.max(capR * 0.98, r * 2.0);
        if (missD >= missLim) continue;

        const u = clamp((dSurf - stopGap) / Math.max(2.5, brakeSurf - stopGap), 0, 1);
        const s = u * u * (3 - 2 * u);
        const approachFloor = rec.parentId ? 0.42 : 0.72;
        const capSpd = lerp(approachFloor, maxSpd, Math.pow(s, 0.85));
        if (capSpd < bestApproachCap) {
          bestApproachCap = capSpd;
          approachBrakeK = Math.max(approachBrakeK, lerp(6.2, 3.6, s));
        }

        if (rec.id !== 'sun' && dist <= capR + 0.85 && dist < captureDist) {
          captureDist = dist;
          captureRec = rec;
        }
      }

      // Head-on approach braking for live Comet 67P & Halley nuclei so steering straight at the rock
      // slows smoothly to a safe hover outside the nucleus rather than slamming through it!
      for (const cRec of [_c67p, _cHalley]) {
        if (!cRec?.worldPos || cRec.group?.visible === false) continue;
        const toX = cRec.worldPos.x - G.pos.x;
        const toY = cRec.worldPos.y - G.pos.y;
        const toZ = cRec.worldPos.z - G.pos.z;
        const dist = Math.hypot(toX, toY, toZ);
        if (dist < 1e-4 || dist >= 16) continue;
        const cMinR = (cRec.radius || 1.68) * 1.45 + 1.85;
        const invD = 1 / dist;
        const tX = toX * invD, tY = toY * invD, tZ = toZ * invD;
        const closeVel = vDirX * tX + vDirY * tY + vDirZ * tZ;
        const closeWant = wDirX * tX + wDirY * tY + wDirZ * tZ;
        const closing = Math.max(closeVel, closeWant);
        if (closing <= 0.45) continue;
        const alignCos = clamp(closeVel > 0.45 ? closeVel : closeWant, 0, 1);
        const missD = dist * Math.sqrt(Math.max(0, 1 - alignCos * alignCos));
        // Only brake true head-on collision trajectories aimed inside the rock clearance cone (never stalls tangential flybys!)
        if (missD >= cMinR * 0.72) continue;
        const u = clamp((dist - (cMinR + 0.2)) / Math.max(2.0, 13.5 - cMinR), 0, 1);
        const s = u * u * (3 - 2 * u);
        const capSpd = lerp(0.0, maxSpd, Math.pow(s, 0.85));
        if (capSpd < bestApproachCap) {
          bestApproachCap = capSpd;
          approachBrakeK = Math.max(approachBrakeK, lerp(7.2, 3.8, s));
        }
      }

      if (soiRec && (eveHud?.selected?.kind !== 'world' || eveHud?.selected?.id !== soiRec.id)) {
        selectTarget('world', soiRec.id, true);
        // Immediately switch speedometer reference from host planet to lunar local scale on SOI handoff!
        if (eveHud && soiRec.parentId) eveHud._lastOrbitBodyId = null;
      }

      if (bestApproachCap < Infinity) {
        const curWantMag = Math.hypot(wantVx, climbGoal, wantVz);
        if (curWantMag > bestApproachCap && curWantMag > 1e-4) {
          const sc = bestApproachCap / curWantMag;
          wantVx *= sc;
          wantVz *= sc;
          climbGoal *= sc;
        }
      }
    }

    if (captureRec && !_witnessHolding) {
      const preCapKms = eveHud?._emaSpeedKms || eveHud?._lastTrueSpeedKms || 0;
      selectTarget('world', captureRec.id, true);
      if (eveHud && captureRec.parentId) eveHud._lastOrbitBodyId = null;
      orbitPilot.engage({ kind: 'world', id: captureRec.id }, G.pos, world, signatures);
      if (eveHud && preCapKms > 1.5) {
        eveHud._captureFromKms = preCapKms;
        eveHud._captureEaseDur = 0.90;
        eveHud._captureEaseT = 0.90;
      }
      if (typeof V5Flight !== 'undefined') {
        V5Flight._wThrottle = 0;
        V5Flight._orbitSeedU = 0;
        V5Flight._orbitSeedKmS = 0;
      }
      G._captureHoldLatch = manualInput;
      G._captureDepartedBodyId = null;
      G.camIdleT = Math.max(G.camIdleT || 0, 3.4);
      audio.orbitEngage();
      const cMeta = getBodyMeta(captureRec.id);
      showBanner(`Captured in <b>${cMeta.name}</b> orbit · Release &amp; press <b>W</b> to depart · <b>E</b> Land`, 3.6);
      missionEvent('orbit', { bodyId: captureRec.id });
    } else if (typeof V5Flight !== 'undefined') {
      if (fa) {
        // Track cubic throttle spool cleanly during takeoff, then crisp responsive cruise, boost & braking
        const curH = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z);
        const wantH = Math.hypot(wantVx, wantVz);
        const spooling = thrustHeld && (V5Flight._wThrottle || 0) < 0.99;
        const cometBrakeK = (cometSpeedCap < Infinity && curH > cometSpeedCap * 1.25) ? 7.5 : 0;
        const accelK = wantH > curH + 1e-4
          ? (G.boostT > 0 ? 9.0 * thrustResp : (spooling ? Math.max(8.5, 5.0 * thrustResp) : 5.0 * thrustResp))
          : Math.max(6.0 * thrustResp, approachBrakeK, cometBrakeK);
        V5Flight.vel3.x = damp(V5Flight.vel3.x, wantVx, accelK, dt);
        V5Flight.vel3.z = damp(V5Flight.vel3.z, wantVz, accelK, dt);
        V5Flight.vel3.y = damp(V5Flight.vel3.y, climbGoal, Math.max(5.0 * thrustResp, approachBrakeK), dt);
      } else {
        // Newtonian momentum drift: smooth spool-scaled thrust along ship axes with tunable deep-space damping
        if (Math.abs(thrust) > 0.02 || G.boostT > 0) {
          const accScale = lerp(0.08, 1.0, wEase);
          const acc = (G.boostT > 0 ? 110 : 58) * thrustResp * accScale * lerp(1, 8, deepT) * (G.boostT > 0 && thrust <= 0 ? 1 : thrust);
          V5Flight.vel3.x += fx_ * acc * dt;
          V5Flight.vel3.z += fz * acc * dt;
        }
        if (Math.abs(strafeIn) > 0.02) {
          V5Flight.vel3.x += rx * strafeIn * 34 * thrustResp * lerp(1, 5, deepT) * dt;
          V5Flight.vel3.z += rz * strafeIn * 34 * thrustResp * lerp(1, 5, deepT) * dt;
        }
        V5Flight.vel3.y += climbIn * 32 * thrustResp * lerp(1, 8, deepT) * dt;
        const mag3 = V5Flight.vel3.length();
        const cap3 = maxSpd * 1.15;
        if (mag3 > cap3) V5Flight.vel3.multiplyScalar(cap3 / mag3);
        V5Flight.vel3.multiplyScalar(Math.exp(-Math.max(0, driftDamp) * dt));
      }
      G.pos.addScaledVector(V5Flight.vel3, dt);
      G.pos.y = clamp(G.pos.y, -16000, 16000);
      if (Math.abs(G.pos.y) >= 16000) V5Flight.vel3.y *= 0.2;
      G.alt = G.pos.y;
      V5Flight.climbRate = V5Flight.vel3.y;
      G.speed = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z) * (V5Flight.vel3.x * fx_ + V5Flight.vel3.z * fz < -2 ? -1 : 1);
      const pitchNorm = Math.max(18, climbCap * 0.85);
      G.pitch = damp(G.pitch, clamp(-V5Flight.vel3.y / pitchNorm * 0.36, -0.38, 0.38), 5.2, dt);
      const fwdSpdSigned = V5Flight.vel3.x * fx_ + V5Flight.vel3.z * fz;
      const isBraking = mv.y < -0.15 && fwdSpdSigned > 0.25;
      V5Flight.emitRCS(dt, steer + strafeIn * 0.8, climbIn, isBraking);
      const isMoving = manualInput || cs.active || Math.abs(climbIn) > 0.1 || Math.abs(strafeIn) > 0.1;
      V5Flight.applySpaceAutoChase(dt, isMoving, false);
    } else {
      G.speed = damp(G.speed, desiredSpd, 2.75, dt);
      G.pos.x += fx_ * G.speed * dt;
      G.pos.z += fz * G.speed * dt;
    }
    G.bank = damp(G.bank, bankTarget, 6.4, dt);
    const isReversing = mv.y < -0.10 && G.boostT <= 0;
    const manSpdRatio = isReversing ? 0 : clamp(Math.max(0, G.speed) / Math.max(0.5, speedEnvRef), 0, 1.45);
    const manThrDrive = (!isReversing && thrustHeld) ? clamp(Math.max(Math.max(0, thrust), G.boostT > 0 ? 1 : 0), 0.25, 1) : 0;
    const boostFovKick = G.boostT > 0 ? (10.5 + 3.0 * odT) : 0;
    const oberthFovKick = (G._oberthT || 0) > 0 ? 4.0 * clamp(G._oberthT / 0.8, 0, 1) : 0;
    const rawFovSurge = clamp(manSpdRatio * 4.2 + manThrDrive * 2.0 + boostFovKick + oberthFovKick, 0, 17.5);
    const fovSurge = clamp(rawFovSurge * fovSurgeMul * (rmRoam ? 0.4 : 1.0), 0, 24);
    if (!photoActive) {
      G.fovTarget = baseFov + fovSurge;
    }
  }
  // Keep 3D velocity synced while on autopilot / orbit / warp so exiting into drift feels seamless
  if (typeof V5Flight !== 'undefined' && (warpDrive.active || orbitPilot.active || G.targetPos || G.tapFlyActive)) {
    V5Flight._wThrottle = 0;
    V5Flight._orbitSeedU = 0;
    V5Flight._orbitSeedKmS = 0;
    if (warpDrive.active || orbitPilot.active || G.targetPos) {
      V5Flight.vel3.set(Math.sin(G.heading) * G.speed, 0, Math.cos(G.heading) * G.speed);
      V5Flight.climbRate = 0;
      if (G.targetPos) V5Flight.applySpaceAutoChase(dt, false, false);
    }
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
        let nx = 0, ny = 1, nz = 0;
        if (d > 0.001) {
          nx = dx / d; ny = dy / d; nz = dz / d;
          const push = minR - d;
          G.pos.x += nx * push;
          G.pos.y += ny * push;
          G.pos.z += nz * push;
        } else {
          G.pos.y += minR;
        }
        G.alt = G.pos.y;
        // Project out inward radial velocity so touching a clearance shell slides cleanly
        // and NEVER displays "MAX THRUST 340 km/s" while pinned!
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          const vn = V5Flight.vel3.x * nx + V5Flight.vel3.y * ny + V5Flight.vel3.z * nz;
          if (vn < 0) {
            V5Flight.vel3.x -= nx * vn;
            V5Flight.vel3.y -= ny * vn;
            V5Flight.vel3.z -= nz * vn;
          }
          V5Flight.vel3.multiplyScalar(0.82);
          V5Flight._wThrottle = Math.min(V5Flight._wThrottle || 0, 0.15);
          G.speed = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z);
        } else {
          G.speed = Math.min(Math.abs(G.speed), 0.2);
        }
      }
    }
    // Solid 3D spherical clearance around Comet 67P & Halley nuclei so the ship never clips solid rock!
    for (const cRec of [_c67p, _cHalley]) {
      if (!cRec?.worldPos || cRec.group?.visible === false) continue;
      const cMinR = (cRec.radius || 1.68) * 1.45 + 1.85;
      const dx = G.pos.x - cRec.worldPos.x;
      const dy = G.pos.y - cRec.worldPos.y;
      const dz = G.pos.z - cRec.worldPos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < cMinR) {
        let nx = 0, ny = 1, nz = 0;
        if (d > 0.001) {
          nx = dx / d; ny = dy / d; nz = dz / d;
          const push = cMinR - d;
          G.pos.x += nx * push;
          G.pos.y += ny * push;
          G.pos.z += nz * push;
        } else {
          G.pos.y += cMinR;
        }
        G.alt = G.pos.y;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          const vn = V5Flight.vel3.x * nx + V5Flight.vel3.y * ny + V5Flight.vel3.z * nz;
          if (vn < 0) {
            V5Flight.vel3.x -= nx * vn;
            V5Flight.vel3.y -= ny * vn;
            V5Flight.vel3.z -= nz * vn;
          }
          V5Flight.vel3.multiplyScalar(0.84);
          G.speed = Math.hypot(V5Flight.vel3.x, V5Flight.vel3.z);
        } else {
          G.speed = Math.min(Math.abs(G.speed), 0.2);
        }
      }
    }
  }

  // Update 3D volumetric warp tunnel & post-process relativistic stretch (Stage 2 Overdrive ramps to 0.46)
  warpTunnel.update(dt, G.pos, G.heading, warpDrive.tunnelAmt, warpDrive.bubbleAmt);
  const oberthDrive = (G._oberthT || 0) > 0 ? clamp(G._oberthT / 1.2, 0, 1) : 0;
  const boostWarpPost = G.boostT > 0 ? lerp(0.32, 0.46, odT) : 0;
  const oberthWarpPost = oberthDrive * 0.44;
  const manualWarpPost = Math.max(boostWarpPost, oberthWarpPost, G.inTail ? 0.28 : 0) * (rmRoam ? 0.35 : 1.0);
  const wantWarpPost = Math.max(warpDrive.tunnelAmt, manualWarpPost);
  composer.warpIntensity = damp(composer.warpIntensity, wantWarpPost, 6.5, dt);

  // Update Exploration Frigate mesh, visceral volumetric plumes & multi-nozzle ion wake
  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  const spd3 = typeof V5Flight !== 'undefined' && V5Flight.vel3 ? V5Flight.vel3.length() : Math.abs(G.speed);
  const shipFwdX = Math.sin(G.heading), shipFwdZ = Math.cos(G.heading);
  const fwdVelNow = (typeof V5Flight !== 'undefined' && V5Flight.vel3)
    ? (V5Flight.vel3.x * shipFwdX + V5Flight.vel3.z * shipFwdZ)
    : G.speed;
  const _otActive = !!(window.ObjectTracker?.active && !window.ObjectTracker.viaWarp);
  const _otOrbiting = !!(_otActive && window.ObjectTracker.phase === 'orbiting');
  const _otApproaching = !!(_otActive && window.ObjectTracker.phase === 'approaching');
  const isBacking = !warpDrive.active && !orbitPilot.active && !_otActive && !G.tapFlyActive && !G.targetPos && G.boostT <= 0 && (mv.y < -0.10 || fwdVelNow < -0.18);
  const spdRatio = isBacking ? 0 : clamp(Math.max(Math.max(0, G.speed), Math.max(0, fwdVelNow), spd3 * (fwdVelNow >= -0.05 ? 1 : 0)) / Math.max(0.5, speedEnvRef), 0, 1.45);
  const isManualThrust = !warpDrive.active && !orbitPilot.active && !_otActive && !isBacking && (mv.y > 0.08 || climbTouch || G.boostT > 0 || (manualInput && Math.abs(mv.x) > 0.15));
  const activeThrust = isBacking ? 0
    : _otApproaching ? clamp(G.boostT > 0 ? 1.0 : 0.80, 0, 1)
    : _otOrbiting ? clamp(0.28 + (G.boostT > 0 ? 0.72 : 0) + mv.mag * 0.42 + Math.abs(pointer.climbInput || 0) * 0.35, 0.25, 1.0)
    : (isManualThrust || G.tapFlyActive || !!G.targetPos)
      ? clamp(Math.max(mv.y > 0.08 ? mv.y : Math.abs(mv.x) * 0.28, Math.abs(pointer.climbInput || 0) * 0.65, G.boostT > 0 ? 1.0 : 0, (G.tapFlyActive || G.targetPos) ? 0.78 : 0), 0, 1)
      : orbitPilot.active ? 0.28 : 0;

  // Tactile ignition swell on thruster engagement from idle/orbit
  const thrustNow = !warpDrive.active && !orbitPilot.active && !_otActive && !isBacking && (mv.y > 0.18 || G.boostT > 0);
  if (thrustNow && !G._wasThrusting) {
    audio.thrustOnset?.(G.boostT > 0 ? 1.15 : 0.92);
    G._ignitionKick = 1.0;
  }
  G._wasThrusting = thrustNow;
  G._ignitionKick = damp(G._ignitionKick || 0, 0, 4.5, dt);

  // Kinesthetic camera surge & subtle turn sway state (used in updateSpaceCamera)
  const brakePull = (!warpDrive.active && !orbitPilot.active && !_otActive && mv.y < -0.15) ? -0.055 : 0;
  const boostPull = G.boostT > 0 ? (0.22 + 0.06 * odT) : (oberthDrive * 0.16);
  const surgeGoal = warpDrive.active
    ? 0.08
    : orbitPilot.active
      ? 0.0
      : _otOrbiting
        ? (G.boostT > 0 ? boostPull * 0.65 : 0.0)
        : clamp(activeThrust * 0.11 + spdRatio * 0.07 + (G._ignitionKick || 0) * 0.05 + boostPull + brakePull, -0.06, 0.35);
  G._thrustSurge = damp(G._thrustSurge || 0, surgeGoal, G.boostT > 0 ? 5.8 : 4.2, dt);
  G._camSpdRatio = spdRatio;
  G._camActiveThrust = activeThrust;

  const thrAmt = isBacking ? 0.08 : clamp(Math.max(spdRatio * 0.92, activeThrust * 1.08), 0.08, 1.35);
  const isDrifting = typeof V5Flight !== 'undefined' && !V5Flight.flightAssist && spd3 > 1.2;
  ship.update(t, {
    thrust: thrAmt,
    activeThrust,
    bank: G.bank,
    pitch: G.pitch,
    yawVel: G.yawVel || 0,
    landed: false,
    boost: G.boostT > 0 || oberthDrive > 0.1,
    overdrive: odT,
    oberth: oberthDrive,
    drifting: isDrifting,
    warp: warpVisual,
    dt
  });

  // Update 3D parallax space velocity streaks (visceral sense of motion at EVERY speed, including cislunar!)
  if (!spaceSpeedField && typeof SpaceSpeedField !== 'undefined' && typeof scene !== 'undefined') {
    spaceSpeedField = new SpaceSpeedField(scene, 260);
  }
  if (spaceSpeedField) {
    const L = resolveLook(SAVE.look);
    if (typeof V5Flight !== 'undefined' && V5Flight.vel3 && V5Flight.vel3.lengthSq() > 1e-4) {
      _fieldVel.copy(V5Flight.vel3);
    } else {
      _fieldVel.set(Math.sin(G.heading) * G.speed, 0, Math.cos(G.heading) * G.speed);
    }
    const fieldVis = G.state === 'run' && G.phase === 'roam' && !G.starChartOpen && warpDrive.stage !== 'warp'
      && !(typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode);
    spaceSpeedField.update(dt, {
      pos: G.pos,
      vel: _fieldVel,
      speedRatio: spdRatio,
      thrust: activeThrust,
      boost: G.boostT > 0 || !!G.inTail || oberthDrive > 0.1,
      overdrive: Math.max(odT, oberthDrive),
      visible: fieldVis,
      accentHex: L.thruster.colors[0]
    });
  }

  // Responsive continuous starship engine / fly whir + subtle slipstream whoosh in space
  const engActive = G.state === 'run' && G.phase === 'roam' && !G.challengeOpen && !G.starChartOpen;
  let proxStrength = 0;
  let proxPitch = 1.0;
  if (engActive && !warpDrive.active && world?.bodies) {
    for (let i = 0; i < _PROX_HARMONIC_WORLDS.length; i++) {
      const pw = _PROX_HARMONIC_WORLDS[i];
      const rec = world.bodies.get(pw.id);
      if (!rec || !rec.worldPos) continue;
      const dx = G.pos.x - rec.worldPos.x;
      const dy = G.pos.y - rec.worldPos.y;
      const dz = G.pos.z - rec.worldPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const r = rec.radius || 10;
      const outer = Math.max(pw.minOuter, r * pw.outerMul);
      if (dist < outer) {
        const inner = r * pw.innerMul;
        const u = clamp(1 - (dist - inner) / Math.max(1, outer - inner), 0, 1);
        const k = u * pw.weight;
        if (k > proxStrength) {
          proxStrength = k;
          proxPitch = pw.pitch;
        }
      }
    }
  }
  audio.updateEngineHum({
    active: engActive,
    speedRatio: spdRatio,
    thrust: activeThrust,
    boost: G.boostT > 0 || !!G.inTail || oberthDrive > 0.1,
    overdrive: Math.max(odT, oberthDrive),
    turn: Math.abs(G.bank) * 1.45 + Math.abs(G.pitch) * 0.7,
    inCockpit: typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit',
    warp: warpVisual,
    proximityStrength: proxStrength,
    proximityPitch: proxPitch
  });

  // Harmonices Mundi real orbital-resonance soundtrack telemetry hook (~10 Hz, zero GC allocations)
  _harmonicesAccum += dt;
  if (_harmonicesAccum >= 0.1 && typeof audio !== 'undefined' && typeof audio.updateHarmonices === 'function') {
    _harmonicesAccum = 0;
    const rScene = G.pos.length();
    const helioAU = typeof sceneRadiusToRealAU === 'function' ? sceneRadiusToRealAU(rScene) : (rScene / 814);
    let nearestBodyId = null;
    if (orbitPilot.active && orbitPilot.target?.kind === 'world' && orbitPilot.target.id) {
      nearestBodyId = orbitPilot.target.id;
    } else if (world?.bodies) {
      let bestNorm = 1.0;
      for (const rec of world.bodies.values()) {
        if (!rec.worldPos) continue;
        const id = rec.id;
        const dx = G.pos.x - rec.worldPos.x;
        const dy = G.pos.y - rec.worldPos.y;
        const dz = G.pos.z - rec.worldPos.z;
        const d = Math.hypot(dx, dy, dz);
        if (id === 'comet' && d > 60) continue;
        const r = rec.radius || 5;
        let soiR;
        if (id === 'jupiter') soiR = Math.max(480, r * 9.5);
        else if (id === 'saturn') soiR = Math.max(460, r * 9.5);
        else if (id === 'uranus' || id === 'neptune') soiR = Math.max(360, r * 11.0);
        else if (id === 'pluto') soiR = Math.max(320, r * 16.0);
        else if (id === 'sun') soiR = Math.max(340, r * 4.8);
        else if (rec.parentId) soiR = Math.max(85, r * 8.5);
        else soiR = Math.max(180, r * 10.0);
        if (d < soiR) {
          const norm = d / soiR;
          if (norm < bestNorm) {
            bestNorm = norm;
            nearestBodyId = id;
          }
        }
      }
    }
    let activeExoSysId = null;
    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active
      && (galaxyExplorer.view === 'exoplanets' || galaxyExplorer.view === 'wonders')) {
      activeExoSysId = galaxyExplorer.subId || null;
    } else if (rScene > 9500 && typeof SCZ_INTERSTELLAR_STARS !== 'undefined' && Array.isArray(SCZ_INTERSTELLAR_STARS)) {
      let bestExoD = 3600;
      for (let i = 0; i < SCZ_INTERSTELLAR_STARS.length; i++) {
        const s = SCZ_INTERSTELLAR_STARS[i];
        if (!s || s.kind !== 'exoplanet' || !s.sysId || !s.pos) continue;
        const ed = Math.hypot(G.pos.x - s.pos[0], G.pos.y - s.pos[1], G.pos.z - s.pos[2]);
        if (ed < bestExoD) {
          bestExoD = ed;
          activeExoSysId = s.sysId;
        }
      }
    }
    const jd = (typeof window !== 'undefined' && window.ODYSSEY_CLOCK && Number.isFinite(window.ODYSSEY_CLOCK.jd))
      ? window.ODYSSEY_CLOCK.jd
      : (world?.simUtcMs ? (world.simUtcMs / 86400000 + 2440587.5) : (Date.now() / 86400000 + 2440587.5));
    audio.updateHarmonices(G.pos, nearestBodyId, helioAU, jd, activeExoSysId);
  }

  // Triple-nozzle continuous silky ion vapor wake (active at ALL forward speeds including cislunar 1-3 u/s; suppressed while reversing!)
  G.trailT -= dt;
  const wakeDrive = isBacking ? 0 : Math.max(activeThrust, spdRatio * 0.85, G.boostT > 0 ? 1.2 : 0);
  if (!warpDrive.active && !isBacking && G.trailT <= 0 && wakeDrive > 0.24) {
    const rate = G.boostT > 0 ? 0.018 : lerp(0.036, 0.022, clamp(wakeDrive, 0, 1));
    G.trailT = rate / Math.max(0.45, quality.tier.particles);
    const L = resolveLook(SAVE.look);
    const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
    const jetSpd = 1.45 + wakeDrive * 2.1 + (G.boostT > 0 ? 2.4 : 0);
    const nIdx = (G._nozzleCycle = ((G._nozzleCycle || 0) + 1) % 3);
    const nozzlesToEmit = (G.boostT > 0 || wakeDrive > 0.60) ? [0, 1, 2] : [nIdx];
    ship.root.updateMatrixWorld(true);
    for (let k = 0; k < nozzlesToEmit.length; k++) {
      const ni = nozzlesToEmit[k];
      const posW = ship.getEngineNozzleWorld ? ship.getEngineNozzleWorld(ni, _nozzlePos, true) : ship.getExhaustWorld(_nozzlePos);
      const isCenter = ni === 2;
      const jitterBack = Math.random() * 0.16;
      const sp = posW.clone();
      sp.x -= fx_ * jitterBack;
      sp.z -= fz * jitterBack;
      fx.spawn(sp, {
        color: pickOne(L.thruster.colors),
        size: (G.boostT > 0 ? 0.24 : 0.15 + wakeDrive * 0.06) * (isCenter ? 0.82 : 1.0),
        life: G.boostT > 0 ? 0.34 : 0.25,
        opacity: clamp(0.18 + wakeDrive * 0.16 + (G.boostT > 0 ? 0.12 : 0), 0.16, 0.42),
        drag: 2.8,
        vel: new THREE.Vector3(
          -fx_ * jetSpd + (Math.random() - 0.5) * 0.22,
          (Math.random() - 0.5) * 0.18,
          -fz * jetSpd + (Math.random() - 0.5) * 0.22
        )
      });
    }
  }

  // Gravity assists (manual flight only; suppressed during CameraDirector, Powers of Ten, or First Light)
  const directorBusy = !!(window.CameraDirector?.busy || (typeof PowersOfTen !== 'undefined' && PowersOfTen.active) || (typeof FirstLight !== 'undefined' && FirstLight.active));
  const isManual = !directorBusy && !warpDrive.active && !orbitPilot.active && !_otActive && !G.targetPos && !G.tapFlyActive;
  if (directorBusy) {
    assists.hideAll();
  } else {
    _assistState.pos = G.pos;
    _assistState.heading = G.heading;
    _assistState.speed = Math.max(Math.abs(G.speed || 0), spd3);
    _assistState.manual = isManual;
    _assistState.boost = G.boostT > 0 || odT > 0.05;
    assists.update(dt, t, _assistState, onGravityAssist);
    if (assists.hint && window.PhysicsSandbox?.arcVisible && !G.assistHinted.has(assists.hint.rec.id) && G.bannerTimer <= 0) {
      G.assistHinted.add(assists.hint.rec.id);
      showBanner(`Skim the <b>gold arc</b> past ${assists.hint.rec.def.name} — fire <b>Shift Boost</b> at periapsis for an Oberth Slingshot!`, 3.0);
    }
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

  // Manual docking prompt when parked near an orbital beacon ring (never latch passing moons while orbiting)
  let candidate = null, candD = Infinity;
  if (!warpDrive.active && !orbitPilot.active && !_otActive) {
    for (const base of G.bases) {
      if (base === G.curBase && G.phaseT < 2.2) continue;
      const br = world.bodies.get(base.bodyId)?.radius || 4;
      const maxD = Math.max(12, Math.min(28, br * 0.55 + 8));
      const d = G.pos.distanceTo(base.root.position);
      if (d < maxD && d < candD) { candD = d; candidate = base; }
    }
  }
  const suppressLand = orbitPilot.active || _otActive || !!(typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode);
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
    const hasOtOrb = !hasOrb && _otActive && window.ObjectTracker.getTargetCenter(_orbCenter, {
      world, signatures, orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null
    });
    tacticalOverlay.update(
      G.pos, G.heading, G.speed, selWp,
      (hasOrb || hasOtOrb) ? _orbCenter : null,
      hasOrb ? orbitPilot.radius : (hasOtOrb ? window.ObjectTracker.currentR : 0)
    );
  }
}

// ============================================================================
// v6.0 Cinematic Atmospheric Re-Entry, Supersonic Parachute & Retro-Landing FX
// ============================================================================
const DESCENT_ATMO_WORLDS = new Set(['earth', 'mars', 'venus', 'titan', 'jupiter', 'saturn', 'uranus', 'neptune']);
const _descentState = {
  active: false, base: null, bodyId: null, lastPhaseT: -1, u: 0,
  hasAtmo: true, flared: false, flareAnim: 0, chutePopped: false
};
let _descentFX = null;
let _flareChipEl = null;

function _ensureFlareChip() {
  if (typeof document === 'undefined') return null;
  if (!document.getElementById('v6-descent-style')) {
    const st = document.createElement('style');
    st.id = 'v6-descent-style';
    st.textContent = `
      #v6-flare-chip {
        position: fixed; left: 50%; bottom: calc(88px + var(--safe-b, 0px));
        transform: translateX(-50%); z-index: 26;
        padding: 9px 18px; border-radius: 999px;
        background: rgba(6, 16, 36, 0.88); backdrop-filter: blur(10px);
        border: 1.5px solid rgba(110, 231, 255, 0.78);
        color: #eef9ff; font: 700 13px/1.2 Fredoka, system-ui, sans-serif;
        letter-spacing: 0.02em; cursor: pointer; user-select: none;
        box-shadow: 0 0 22px rgba(96, 224, 255, 0.42), 0 8px 24px rgba(0, 0, 0, 0.52);
        animation: v6FlarePulse 0.85s ease-in-out infinite alternate;
        transition: transform 0.16s ease, border-color 0.18s ease, background 0.18s ease;
        white-space: nowrap;
      }
      #v6-flare-chip.flared {
        border-color: #ffd166; background: rgba(34, 52, 24, 0.92); color: #fff4b8;
        box-shadow: 0 0 26px rgba(255, 209, 102, 0.65), 0 8px 24px rgba(0, 0, 0, 0.52);
        animation: none;
      }
      #v6-flare-chip.hidden { display: none !important; }
      @keyframes v6FlarePulse {
        from { transform: translateX(-50%) scale(0.98); box-shadow: 0 0 14px rgba(96, 224, 255, 0.32), 0 6px 18px rgba(0,0,0,0.45); }
        to   { transform: translateX(-50%) scale(1.04); box-shadow: 0 0 28px rgba(255, 209, 102, 0.55), 0 10px 26px rgba(0,0,0,0.55); }
      }
    `;
    document.head.appendChild(st);
  }
  if (!_flareChipEl) {
    _flareChipEl = document.createElement('button');
    _flareChipEl.type = 'button';
    _flareChipEl.id = 'v6-flare-chip';
    _flareChipEl.className = 'hidden';
    _flareChipEl.setAttribute('aria-live', 'polite');
    _flareChipEl.textContent = 'SPACE / TAP · Soft Landing Flare (+10 ◆)';
    _flareChipEl.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      triggerDescentFlare();
    });
    document.body.appendChild(_flareChipEl);
  }
  return _flareChipEl;
}

function _ensureDescentFX() {
  if (_descentFX) {
    if (ship?.root && _descentFX.parent !== ship.root) ship.root.add(_descentFX);
    return _descentFX;
  }
  const root = new THREE.Group();
  root.name = 'v6_descent_fx';
  root.visible = false;

  // Hull-locked anchor (mirrors ship.shipBody pitch/bank so bow shock & retro plume hug hull)
  const hullAnchor = new THREE.Group();
  root.add(hullAnchor);

  // 1. Atmospheric Re-Entry Plasma Heat-Shield Bow Cap
  const plasmaGeo = markShared(new THREE.SphereGeometry(2.6, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48));
  const plasmaMat = markShared(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: {
      uTime: GLOBAL_TIME,
      uIntensity: { value: 0 },
      uHotCol: { value: new THREE.Color(0xfff5cf) },
      uMidCol: { value: new THREE.Color(0xff8424) },
      uEdgeCol: { value: new THREE.Color(0xe62e08) }
    },
    vertexShader: `
      varying vec3 vLocalDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uIntensity;
      uniform vec3 uHotCol, uMidCol, uEdgeCol;
      varying vec3 vLocalDir, vNormalW, vWorldPos;
      void main() {
        if (uIntensity <= 0.004) discard;
        vec3 d = normalize(vLocalDir);
        float nose = clamp(d.y, 0.0, 1.0);
        float ang = atan(d.z, d.x);
        float flow = (1.0 - nose) * 9.0 - uTime * 15.0;
        float s1 = sin(ang * 7.0 + flow + sin(ang * 3.0 - uTime * 6.0) * 1.3) * 0.5 + 0.5;
        float s2 = sin(ang * 13.0 + flow * 1.45 - uTime * 4.0) * 0.5 + 0.5;
        float streaks = 0.52 + 0.48 * (s1 * 0.62 + s2 * 0.38);
        float stag = pow(max(nose, 0.0), 2.8);
        float tailFade = smoothstep(0.05, 0.38, nose);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fres = pow(clamp(1.0 - abs(dot(normalize(vNormalW), V)), 0.0, 1.0), 1.6);
        float energy = (stag * 1.35 + streaks * tailFade * (0.58 + fres * 0.78)) * uIntensity;
        vec3 col = mix(uEdgeCol, uMidCol, smoothstep(0.12, 0.65, nose * 0.75 + s1 * 0.35));
        col = mix(col, uHotCol, clamp(stag * 1.15 + streaks * stag * 0.45, 0.0, 1.0));
        float flick = 0.88 + 0.12 * sin(uTime * 38.0 + ang * 4.0);
        gl_FragColor = vec4(col * energy * flick * 1.35, clamp(energy * tailFade, 0.0, 1.0));
      }
    `
  }));
  const plasmaMesh = new THREE.Mesh(plasmaGeo, plasmaMat);
  plasmaMesh.rotation.x = Math.PI / 2;
  plasmaMesh.position.set(0, 0.56, 0.76);
  plasmaMesh.scale.set(0.84, 1.04, 0.76);
  plasmaMesh.visible = false;
  hullAnchor.add(plasmaMesh);

  // 2. Supersonic 3D Parachute Canopy (striped orange-white dome + 4 cylinder suspension struts)
  const chuteGroup = new THREE.Group();
  chuteGroup.position.set(0, 0.85, -1.35);
  chuteGroup.visible = false;
  root.add(chuteGroup);

  const chuteRig = new THREE.Group();
  // Tilt canopy rig aft (-Z) and upward (+Y) along drag vector, safely clear of chase camera
  chuteRig.rotation.x = -1.08;
  chuteGroup.add(chuteRig);

  const canopyR = 2.05;
  const canopyBaseY = 3.95;
  const canopyGeo = markShared(new THREE.SphereGeometry(canopyR, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.54));
  const canopyMat = markShared(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uLightDir: GLOBAL_LIGHT_DIR, uTime: GLOBAL_TIME },
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vNormalW;
      void main() {
        vLocal = normalize(position);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform float uTime;
      varying vec3 vLocal, vNormalW;
      void main() {
        vec3 d = normalize(vLocal);
        float ang = atan(d.z, d.x);
        float gore = step(0.0, sin(ang * 6.0));
        vec3 orangeC = vec3(1.0, 0.36, 0.11);
        vec3 whiteC = vec3(0.97, 0.98, 1.0);
        vec3 col = mix(whiteC, orangeC, gore);
        // Classic NASA supersonic concentric stability band & vent crown
        float band = smoothstep(0.50, 0.53, d.y) * (1.0 - smoothstep(0.66, 0.69, d.y));
        col = mix(col, mix(orangeC, whiteC, gore), band);
        float vent = smoothstep(0.90, 0.95, d.y);
        col = mix(col, vec3(0.18, 0.22, 0.30), vent * 0.72);
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uLightDir);
        float lit = 0.58 + 0.42 * abs(dot(N, L));
        float flutter = 0.96 + 0.04 * sin(uTime * 22.0 + ang * 6.0);
        gl_FragColor = vec4(col * lit * flutter, 1.0);
      }
    `
  }));
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.y = canopyBaseY;
  chuteRig.add(canopyMesh);

  // 4 sleek suspension strut cylinders connecting aft deck anchor to canopy rim
  const strutGeo = markShared(new THREE.CylinderGeometry(0.032, 0.026, 1, 6));
  const strutMat = markShared(sciFiMat(0xe2ecf8, { roughness: 0.32, metalness: 0.65, emissive: 0x3b4d68, emissiveIntensity: 0.25 }));
  const rimY = canopyBaseY + Math.cos(Math.PI * 0.54) * canopyR;
  const rimR = Math.sin(Math.PI * 0.54) * canopyR * 0.94;
  const upAxis = new THREE.Vector3(0, 1, 0);
  const strutEnd = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    strutEnd.set(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR);
    const len = strutEnd.length();
    const strut = new THREE.Mesh(strutGeo, strutMat);
    strut.position.copy(strutEnd).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(upAxis, strutEnd.clone().normalize());
    strut.scale.set(1, len, 1);
    chuteRig.add(strut);
  }

  // 3. Airless Powered Retro-Thruster Braking Rings & Plume
  const retroGroup = new THREE.Group();
  retroGroup.position.set(0, 0.52, -1.85);
  retroGroup.visible = false;
  hullAnchor.add(retroGroup);

  const retroRingGeo = markShared(new THREE.TorusGeometry(0.92, 0.09, 10, 32));
  const retroRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = markShared(new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xffffff : 0x7ceeff,
      transparent: true, opacity: 0.82,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    const ring = new THREE.Mesh(retroRingGeo, rMat);
    retroGroup.add(ring);
    retroRings.push(ring);
  }
  const retroPlumeOuterMat = markShared(new THREE.MeshBasicMaterial({
    color: 0x62d9ff, transparent: true, opacity: 0.65,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
  }));
  const retroPlumeCoreMat = markShared(new THREE.MeshBasicMaterial({
    color: 0xf0fbff, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
  }));
  const retroPlumeOuter = new THREE.Mesh(GEO_PLUME, retroPlumeOuterMat);
  retroPlumeOuter.scale.set(0.95, 0.95, 3.8);
  const retroPlumeCore = new THREE.Mesh(GEO_PLUME, retroPlumeCoreMat);
  retroPlumeCore.scale.set(0.46, 0.46, 2.5);
  retroGroup.add(retroPlumeOuter, retroPlumeCore);

  root.userData = {
    hullAnchor, plasmaMesh, plasmaMat,
    chuteGroup, chuteRig,
    retroGroup, retroRings, retroPlumeOuter, retroPlumeCore
  };
  _descentFX = root;
  if (ship?.root) ship.root.add(root);
  return root;
}

function hideDescentFX() {
  if (_descentFX) {
    _descentFX.visible = false;
    const ud = _descentFX.userData;
    if (ud?.plasmaMesh) ud.plasmaMesh.visible = false;
    if (ud?.chuteGroup) ud.chuteGroup.visible = false;
    if (ud?.retroGroup) ud.retroGroup.visible = false;
  }
  _descentState.active = false;
  _descentState.base = null;
  _descentState.lastPhaseT = -1;
  _descentState.u = 0;
  _descentState.flared = false;
  _descentState.flareAnim = 0;
  _descentState.chutePopped = false;
  if (_flareChipEl) {
    _flareChipEl.classList.add('hidden');
    _flareChipEl.classList.remove('flared');
  }
}

function triggerDescentFlare() {
  if (G.state !== 'run' || G.phase !== 'descent') return false;
  if (typeof V5Learning !== 'undefined' && V5Learning.descent) return false;
  if (_descentState.flared) return false;
  if (_descentState.u < 0.56 || _descentState.u > 0.97) return false;

  _descentState.flared = true;
  _descentState.flareAnim = 0.78;
  SAVE.crystals = (SAVE.crystals || 0) + 10;
  if (typeof persistSave === 'function') persistSave();
  if (typeof updateHudReadouts === 'function') updateHudReadouts();

  audio?.crystal?.(true);
  audio?.noise?.({ dur: 0.28, vol: 0.14, freq: 560, type: 'lowpass' });
  const p = ship.root.position;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    fx.spawn(p.clone().add(new THREE.Vector3(Math.cos(a) * 0.35, -0.15, Math.sin(a) * 0.35)), {
      color: i % 2 === 0 ? 0x7ef6ff : 0xffd166,
      size: 0.30, life: 0.55, drag: 2.2,
      vel: new THREE.Vector3(Math.cos(a) * 3.8, -1.6 + Math.random() * 0.6, Math.sin(a) * 3.8)
    });
  }
  const chip = _ensureFlareChip();
  if (chip) {
    chip.textContent = '★ SOFT LANDING FLARE! +10 ◆';
    chip.classList.add('flared');
    chip.classList.remove('hidden');
  }
  return true;
}

if (typeof window !== 'undefined' && !window.__v6DescentFlareBound) {
  window.__v6DescentFlareBound = true;
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (G.state !== 'run' || G.phase !== 'descent') return;
    if (e.code === 'Space' || e.key === ' ') {
      if (triggerDescentFlare()) e.preventDefault();
    }
  });
  window.addEventListener('pointerdown', e => {
    if (G.state !== 'run' || G.phase !== 'descent') return;
    if (e.target && e.target.closest && e.target.closest('button, a, input, #descent-quiz')) return;
    triggerDescentFlare();
  });
}

function updateDescent(dt, t) {
  if (window.ObjectTracker?.active) window.ObjectTracker.release({ reason: 'descent', silent: true });
  const dq = typeof V5Learning !== 'undefined' && V5Learning.descent;
  if (dq) V5Learning.updateDescent(dt);
  if (G.phase !== 'descent') {
    if (typeof CosmicEvents !== 'undefined') CosmicEvents.clearEntryFX?.();
    return;
  }

  const bodyId = G.curBase?.bodyId || 'mars';
  const hasAtmo = DESCENT_ATMO_WORLDS.has(bodyId);
  const descentDur = Math.max(typeof DESCENT_TIME !== 'undefined' ? DESCENT_TIME : 1.35, 2.75);

  // Detect fresh descent start and reset one-shot flags cleanly
  if (!_descentState.active || _descentState.base !== G.curBase || G.phaseT < _descentState.lastPhaseT) {
    _descentState.active = true;
    _descentState.base = G.curBase;
    _descentState.bodyId = bodyId;
    _descentState.hasAtmo = hasAtmo;
    _descentState.flared = false;
    _descentState.flareAnim = 0;
    _descentState.chutePopped = false;
  }
  _descentState.lastPhaseT = G.phaseT;

  const u = dq ? clamp(G.phaseT / (DESCENT_TIME * 3.8), 0, 0.58) : clamp(G.phaseT / descentDur, 0, 1);
  _descentState.u = u;

  // Smooth descent easing: parachute or powered retro-burn noticeably cushions final touchdown!
  const baseE = u * u * (3 - 2 * u);
  const chuteBrake = hasAtmo && u > 0.58 ? clamp((u - 0.58) / 0.42, 0, 1) : 0;
  const retroBrake = !hasAtmo && u > 0.55 ? clamp((u - 0.55) / 0.45, 0, 1) : 0;
  const flareCushion = _descentState.flared ? 0.035 * Math.sin(clamp((u - 0.6) / 0.4, 0, 1) * Math.PI) : 0;
  const e = clamp(baseE - chuteBrake * 0.04 * (1 - chuteBrake) - retroBrake * 0.03 * (1 - retroBrake) - flareCushion, 0, 1);

  if (ship?.root) ship.root.visible = true;
  const p = ship.root.position;
  const rec = G.curBase ? world.bodies.get(bodyId) : null;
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
  p.y += Math.sin(u * Math.PI) * 1.4 - e * 1.4 + (_descentState.flareAnim > 0 ? Math.sin(_descentState.flareAnim * Math.PI) * 0.25 : 0);

  const heading = Math.atan2(G.descentTo.x - G.descentFrom.x, G.descentTo.z - G.descentFrom.z);
  G.heading = damp(G.heading, heading, 4, dt);
  ship.root.rotation.set(0, G.heading, 0);
  if (typeof CosmicEvents !== 'undefined' && CosmicEvents.updateEntryFX) {
    CosmicEvents.updateEntryFX(bodyId, u, ship.root, camera);
  }

  // Attitude choreography: aerodynamic nose-forward re-entry -> chute sway OR nose-up powered retro-burn!
  let pitchAmt, bankAmt, thrustAmt, boostOn;
  if (hasAtmo) {
    const chuteK = clamp((u - 0.58) / 0.14, 0, 1);
    pitchAmt = lerp(0.32 * Math.min(1, u * 1.8), -0.06, chuteK);
    bankAmt = lerp(Math.sin(t * 5.2) * 0.14, Math.sin(t * 3.4) * 0.16, chuteK);
    thrustAmt = lerp(1.15, 0.25, chuteK);
    boostOn = u < 0.60;
  } else {
    const retroK = clamp((u - 0.15) / 0.30, 0, 1);
    const touchK = clamp((u - 0.84) / 0.14, 0, 1);
    pitchAmt = lerp(0.18, lerp(-0.74, -0.34, touchK), retroK);
    bankAmt = Math.sin(t * 2.4) * 0.05 * (1 - touchK);
    thrustAmt = 0.85 + retroK * 0.85 + (_descentState.flareAnim > 0 ? 0.6 : 0);
    boostOn = retroK > 0.08;
  }
  ship.update(t, { thrust: thrustAmt, bank: bankAmt, pitch: pitchAmt, landed: false, boost: boostOn });

  // Update reusable zero-leak descentFX group attached to ship.root
  const dfx = _ensureDescentFX();
  const ud = dfx.userData;
  dfx.visible = true;
  ud.hullAnchor.position.copy(ship.shipBody.position);
  ud.hullAnchor.rotation.copy(ship.shipBody.rotation);

  if (hasAtmo) {
    ud.retroGroup.visible = false;

    // A) Fiery plasma heat-shield bow cap: u in [0.05, 0.62]
    const plasmaIn = clamp((u - 0.05) / 0.11, 0, 1);
    const plasmaOut = 1 - clamp((u - 0.48) / 0.14, 0, 1);
    const plasmaAmt = (u >= 0.05 && u <= 0.62) ? plasmaIn * plasmaOut : 0;
    ud.plasmaMesh.visible = plasmaAmt > 0.005;
    if (ud.plasmaMesh.visible) {
      ud.plasmaMat.uniforms.uIntensity.value = plasmaAmt * (0.95 + Math.sin(t * 24) * 0.12);
      if (bodyId === 'uranus' || bodyId === 'neptune') {
        ud.plasmaMat.uniforms.uHotCol.value.setHex(0xe8fdff);
        ud.plasmaMat.uniforms.uMidCol.value.setHex(0xff9c3b);
        ud.plasmaMat.uniforms.uEdgeCol.value.setHex(0x38bdf8);
      } else if (bodyId === 'titan' || bodyId === 'venus') {
        ud.plasmaMat.uniforms.uHotCol.value.setHex(0xfff2b8);
        ud.plasmaMat.uniforms.uMidCol.value.setHex(0xff9622);
        ud.plasmaMat.uniforms.uEdgeCol.value.setHex(0xd9380a);
      } else {
        ud.plasmaMat.uniforms.uHotCol.value.setHex(0xfff5cf);
        ud.plasmaMat.uniforms.uMidCol.value.setHex(0xff7a1c);
        ud.plasmaMat.uniforms.uEdgeCol.value.setHex(0xe62908);
      }
      if (Math.random() < 0.85 * plasmaAmt * quality.tier.particles) {
        const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
        fx.spawn(p.clone().add(new THREE.Vector3(fx_ * 0.9 + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.7, fz * 0.9 + (Math.random() - 0.5) * 0.8)), {
          color: Math.random() < 0.45 ? 0xffe082 : Math.random() < 0.7 ? 0xff8528 : 0xff4518,
          size: 0.22 + plasmaAmt * 0.24, life: 0.34, drag: 1.4,
          vel: new THREE.Vector3(-fx_ * 5.2 + (Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.4, -fz * 5.2 + (Math.random() - 0.5) * 2.2)
        });
      }
    }

    // B) Supersonic 3D Parachute Canopy: u in [0.58, 0.98]
    const chuteOn = u >= 0.58 && u <= 0.98;
    ud.chuteGroup.visible = chuteOn;
    if (chuteOn) {
      if (!_descentState.chutePopped) {
        _descentState.chutePopped = true;
        G.shake = Math.max(G.shake, 0.22);
        audio?.noise?.({ dur: 0.22, vol: 0.16, freq: 420, type: 'bandpass' });
        audio?.pop?.();
      }
      const openU = clamp((u - 0.58) / 0.13, 0, 1);
      // Elastic supersonic deployment inflation overshoot
      const openScale = openU < 1 ? (1 - Math.pow(1 - openU, 3)) * (1 + Math.sin(openU * Math.PI) * 0.16) : 1.0;
      const radialInflate = lerp(0.18, 1.0, clamp(openScale, 0, 1.15));
      ud.chuteRig.scale.set(radialInflate, clamp(openU * 1.25, 0.15, 1), radialInflate);
      // Gentle swinging pendulum motion under canopy
      ud.chuteGroup.rotation.z = Math.sin(t * 3.8) * 0.18 * openU;
      ud.chuteGroup.rotation.x = Math.cos(t * 2.7) * 0.08 * openU;
    }
  } else {
    // Airless world: Powered Retro-Thruster Landing Burn (u in [0.15, 0.98])
    ud.plasmaMesh.visible = false;
    ud.chuteGroup.visible = false;
    const retroOn = u >= 0.15 && u <= 0.98;
    ud.retroGroup.visible = retroOn;
    if (retroOn) {
      const retroIn = clamp((u - 0.15) / 0.16, 0, 1);
      const flareBoost = _descentState.flareAnim > 0 ? 1.45 : 1.0;
      const pulsePlume = (0.88 + Math.sin(t * 42) * 0.12) * retroIn * flareBoost;
      ud.retroPlumeOuter.scale.set(0.92 * flareBoost, 0.92 * flareBoost, 3.6 * pulsePlume);
      ud.retroPlumeCore.scale.set(0.45 * flareBoost, 0.45 * flareBoost, 2.4 * pulsePlume);
      for (let i = 0; i < ud.retroRings.length; i++) {
        const ring = ud.retroRings[i];
        const cyc = (t * 3.6 + i / ud.retroRings.length) % 1;
        ring.position.z = -0.35 - cyc * 3.4 * flareBoost;
        const sc = (0.55 + cyc * 1.95) * retroIn * (0.95 + (flareBoost - 1) * 0.5);
        ring.scale.setScalar(sc);
        ring.material.opacity = (1 - cyc) * 0.85 * retroIn;
      }
      if (Math.random() < 0.72 * retroIn * quality.tier.particles) {
        const fx_ = Math.sin(G.heading), fz = Math.cos(G.heading);
        fx.spawn(p.clone().add(new THREE.Vector3(-fx_ * 0.65 + (Math.random() - 0.5) * 0.45, -0.35, -fz * 0.65 + (Math.random() - 0.5) * 0.45)), {
          color: Math.random() < 0.5 ? 0xb4f4ff : 0x56d4ff,
          size: 0.22 + retroIn * 0.18, life: 0.30, drag: 1.6,
          vel: new THREE.Vector3(-fx_ * 2.5 + (Math.random() - 0.5) * 1.6, -3.2 - Math.random() * 1.5, -fz * 2.5 + (Math.random() - 0.5) * 1.6)
        });
      }
    }
  }

  // Optional Soft Landing Flare hint chip (u in [0.60, 0.94] when quiz isn't blocking)
  if (_descentState.flareAnim > 0) _descentState.flareAnim = Math.max(0, _descentState.flareAnim - dt);
  const chip = _ensureFlareChip();
  if (chip) {
    const showHint = !dq && !_descentState.flared && u >= 0.60 && u <= 0.94;
    const showWon = !dq && _descentState.flared && _descentState.flareAnim > 0;
    if (showHint) {
      chip.textContent = 'SPACE / TAP · Soft Landing Flare (+10 ◆)';
      chip.classList.remove('flared', 'hidden');
    } else if (showWon) {
      chip.classList.remove('hidden');
    } else {
      chip.classList.add('hidden');
    }
  }

  audio.updateEngineHum({
    active: true,
    speedRatio: hasAtmo && u > 0.58 ? 0.35 : 0.72 + e * 0.52,
    thrust: hasAtmo && u > 0.58 ? 0.32 : 0.95,
    boost: hasAtmo ? u < 0.60 : u >= 0.15,
    turn: 0.22,
    inCockpit: typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit',
    warp: hasAtmo && u < 0.58 ? 0.32 : 0.12,
    proximityStrength: 0
  });

  const ecDesc = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const descBaseFov = ecDesc?.baseFov ?? 50;
  const descShakeScale = ecDesc?.shakeScale ?? 1;
  composer.flash = dq ? Math.max(composer.flash * 0.9, 0.04) : Math.max(composer.flash, clamp((u - 0.84) / 0.16, 0, 1));
  const shakeK = hasAtmo ? (u < 0.60 ? 0.18 * clamp(u * 2, 0, 1) : 0.06) : (u >= 0.15 ? 0.14 : 0.06);
  G.shake = Math.max(G.shake, (dq ? 0.06 : shakeK) * descShakeScale);
  if (!(typeof PhotoStudio !== 'undefined' && PhotoStudio.active)) {
    G.fovTarget = descBaseFov + (hasAtmo && u > 0.58 ? lerp(18, 6, clamp((u - 0.58) / 0.35, 0, 1)) : e * (dq ? 14 : 22));
  }

  if (!dq && u >= 1) {
    hideDescentFX();
    enterPlanetSurface(G.curBase);
  }
}

function updateLiftoff(dt, t) {
  if (window.ObjectTracker?.active) window.ObjectTracker.release({ reason: 'liftoff', silent: true });
  if (_descentFX?.visible || _descentState.active) hideDescentFX();
  const isMicroComet = G.curBase?.bodyId === 'comet_67p';
  const u = clamp(G.phaseT / 0.55, 0, 1);
  const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
  const liftSpd = isMicroComet ? 4.5 : 18;
  G.pos.x += fwdX * liftSpd * dt; G.pos.z += fwdZ * liftSpd * dt;
  ship.root.position.copy(G.pos);
  ship.update(t, { thrust: isMicroComet ? 0.45 : 1.1, pitch: -0.16 * (1 - u), landed: false, boost: !isMicroComet });
  if (u >= 1) {
    G.phase = 'roam'; G.phaseT = 0; G.speed = isMicroComet ? 0 : 16;
    if (isMicroComet) {
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
        V5Flight._wThrottle = 0;
      }
      if (typeof eveHud !== 'undefined' && eveHud) {
        if (eveHud._prevShipPos) eveHud._prevShipPos.copy(G.pos);
        if (eveHud._adjPrevPos) eveHud._adjPrevPos.copy(G.pos);
        eveHud._hasPrevShipPos = true;
        eveHud._emaSpeedKms = 0;
        eveHud._lastTrueSpeedKms = 0;
        eveHud._lastSpeedFrameT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;
      }
    } else if (G.curBase) {
      orbitPilot.engage({ kind: 'world', id: G.curBase.bodyId }, G.pos, world, signatures);
    }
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
  // Exact same-frame post-world/signatures/station co-moving lock before camera & render!
  if (G.state === 'run' && G.phase === 'roam' && window.ObjectTracker?.active && !window.ObjectTracker.viaWarp) {
    window.ObjectTracker.syncPostWorld?.(dt, {
      G, world, signatures, ship,
      orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null
    });
  }
  const ecCam = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const camBaseFov = ecCam?.baseFov ?? 50;
  const chaseDistMul = ecCam?.chaseDistance ?? 1;
  const horizonSwayMul = ecCam?.horizonSway ?? 1;
  const shakeScale = ecCam?.shakeScale ?? 1;
  const photoActive = typeof PhotoStudio !== 'undefined' && !!PhotoStudio.active;
  if ((G.state !== 'run' || G.phase !== 'descent') && (_descentFX?.visible || _descentState.active)) hideDescentFX();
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
    const hp = hangar.getCameraPreset?.();
    const hZoom = clamp(G.hangarZoom || 1, 0.55, 1.85);
    const isPortrait = typeof window !== 'undefined' && window.innerWidth <= 820;
    const hAnchor = hp?.anchor === 'rover' && typeof hangarRover !== 'undefined' && hangarRover
      ? hangarRover.root.position
      : hp?.anchor === 'astronaut' ? astronaut.root.position
      : hp?.anchor === 'ship' ? ship.root.position
      : showcaseCenter.copy(ship.root.position).lerp(astronaut.root.position, 0.28);
    const po = hp?.posOffset || [4.9, 2.35, 7.6];
    const lo = hp?.lookOffset || [1.35, 0.62, -0.45];
    if (isPortrait) {
      // Portrait bottom-sheet layout: center horizontally and aim lower so the ENTIRE craft
      // floats cleanly in the open upper 44% viewport above the sheet with zero cropping!
      const pMul = (hp?.focus === 'rover' ? 1.38 : hp?.focus === 'astronaut' ? 1.32 : 1.48) * hZoom;
      const dropY = hp?.focus === 'astronaut' ? -0.78 : hp?.focus === 'rover' ? -1.45 : -1.75;
      camGoalPos.copy(hAnchor).add(tmpVec.set(po[0] * pMul * 0.72, (po[1] + 0.45) * pMul, po[2] * pMul));
      camGoalLook.copy(hAnchor).add(tmpVec.set(0, lo[1] + dropY, 0));
      G.fovTarget = (hp?.fov || 42) + 5;
    } else if (typeof window !== 'undefined' && window.innerWidth <= 1180 && (hp?.focus === 'ship' || hp?.focus === 'drone')) {
      // Compact landscape (e.g. iPad 1024x768): pull slightly back & center cleanly in the open left 60% bay
      const lMul = 1.24 * hZoom;
      camGoalPos.copy(hAnchor).add(tmpVec.set(po[0] * lMul, po[1] * lMul, po[2] * lMul));
      camGoalLook.copy(hAnchor).add(tmpVec.set(lo[0] + 0.48, lo[1], lo[2] - 0.34));
      G.fovTarget = (hp?.fov || 43) + 3;
    } else if (typeof window !== 'undefined' && window.innerWidth <= 1180 && hp?.focus === 'all') {
      // Compact landscape All-bay view: frame Hover-Rover, Frigate, and Astronaut 100% uncropped left of panel!
      const aMul = 1.28 * hZoom;
      camGoalPos.copy(hAnchor).add(tmpVec.set(po[0] * aMul, po[1] * aMul, po[2] * aMul));
      camGoalLook.copy(hAnchor).add(tmpVec.set(lo[0] - 0.55, lo[1], lo[2] + 0.45));
      G.fovTarget = (hp?.fov || 46) + 4;
    } else {
      camGoalPos.copy(hAnchor).add(tmpVec.set(po[0] * hZoom, po[1] * hZoom, po[2] * hZoom));
      camGoalLook.copy(hAnchor).add(tmpVec.set(lo[0], lo[1], lo[2]));
      G.fovTarget = hp?.fov || 42;
    }
  } else if (G.state === 'run' && G.phase === 'descent') {
    const sp = ship.root.position;
    tmpVec.copy(G.descentTo).sub(sp);
    if (tmpVec.lengthSq() > 0.0001) tmpVec.normalize();
    else tmpVec.set(0, 0, 1);
    const chuteBack = _descentState.hasAtmo && _descentState.u > 0.56 ? 1.15 : 0;
    camGoalPos.copy(sp).addScaledVector(tmpVec, -(4.8 + chuteBack));
    camGoalPos.y += 2.1 + chuteBack * 0.35;
    camGoalLook.copy(sp).lerp(G.descentTo, 0.34);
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
      const rmCam = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
      const otOrbCam = !!(window.ObjectTracker?.active && !window.ObjectTracker.viaWarp && window.ObjectTracker.phase === 'orbiting');
      // Kinesthetic dynamic spring pullback during acceleration/cruise/boost & lean-in on braking
      const surgePull = (!warpDrive.active && !orbitPilot.active && (!otOrbCam || G.boostT > 0))
        ? 1.0 + (G._thrustSurge || 0) * (rmCam ? 0.4 : 1.0)
        : 1.0;
      const warpPull = warpDrive.stage === 'warp' ? 1.08 : 1.0;
      const d = G.camDist * chaseDistMul * surgePull * warpPull;
      // Subtle lateral turn swing so carving turns feels weighty and dynamic
      const isFreeChase = !warpDrive.active && !orbitPilot.active && !otOrbCam && !pointer.dragging;
      const latSwayGoal = (isFreeChase && !rmCam) ? clamp(-G.bank * 0.95 * horizonSwayMul, -0.78, 0.78) : 0;
      G._latSway = damp(G._latSway || 0, latSwayGoal, 4.8, dt);
      const rightX = Math.cos(G.heading), rightZ = -Math.sin(G.heading);
      camGoalPos.set(
        G.pos.x + Math.sin(G.camAz) * cosEl * d + rightX * G._latSway,
        G.pos.y + 0.24 + sinEl * d - clamp((G._thrustSurge || 0) * 0.35, -0.05, 0.10),
        G.pos.z + Math.cos(G.camAz) * cosEl * d + rightZ * G._latSway
      );
      // Keep the frigate cleanly composed slightly below-center / clear of the bottom HUD arc
      camGoalLook.set(G.pos.x, G.pos.y + 0.30 + d * 0.055, G.pos.z);
      // Subtle forward look-ahead during manual chase flight (scaled to normalized speed so cislunar feels alive!)
      if (typeof V5Flight !== 'undefined' && (V5Flight.camMode === 'chase' || V5Flight.camMode === 'cursor') && !orbitPilot.active && !otOrbCam && !warpDrive.active && !pointer.dragging) {
        const fwdAmt = clamp((G._camSpdRatio || 0) * 0.85 + (G._camActiveThrust || 0) * 0.45, 0, 1.35);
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
      if (!photoActive) G.fovTarget = Math.max(22, camBaseFov - 24 * e);
    } else if (signatures.scanState?.item) {
      const k = clamp(signatures.scanState.t / 0.42, 0, 1);
      const e = k * k * (3 - 2 * k);
      camGoalLook.lerp(signatures.scanState.item.worldPos, e);
      if (!photoActive) G.fovTarget = Math.max(22, camBaseFov - 20 * e);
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
  if (!photoActive && Math.abs(camera.fov - G.fovTarget) > 0.04) {
    const fovRate = G.fovTarget > camera.fov ? 7.6 : 4.0;
    camera.fov = damp(camera.fov, G.fovTarget, fovRate, dt);
    camera.updateProjectionMatrix();
  }
  // Prevent chase camera from ever sweeping inside Comet 67P / Halley solid nuclei during close flybys
  if (G.state === 'run' && G.phase === 'roam' && !warpDrive.active) {
    const _c67Cam = world?.comet67PRec;
    if (_c67Cam?.worldPos && _c67Cam.group?.visible !== false) {
      const cCamMin = (_c67Cam.radius || 1.68) * 1.45 + 1.45;
      const cdx = G.camPos.x - _c67Cam.worldPos.x;
      const cdy = G.camPos.y - _c67Cam.worldPos.y;
      const cdz = G.camPos.z - _c67Cam.worldPos.z;
      const cd = Math.hypot(cdx, cdy, cdz);
      if (cd < cCamMin) {
        if (cd > 0.001) {
          const inv = cCamMin / cd;
          G.camPos.set(_c67Cam.worldPos.x + cdx * inv, _c67Cam.worldPos.y + cdy * inv, _c67Cam.worldPos.z + cdz * inv);
        } else {
          G.camPos.y += cCamMin;
        }
      }
    }
  }
  camera.position.copy(G.camPos);
  const rmShake = PLATFORM.reducedMotion || (typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.());
  if (!rmShake && shakeScale > 0.001) {
    // Crisp boost/overdrive/ignition micro-tremor (zero when parked/orbiting, scaled by EngineConfig.shakeScale)
    const odVib = clamp(G.overdriveT || 0, 0, 1) * 0.012;
    const engVib = (G.state === 'run' && G.phase === 'roam' && !orbitPilot.active && !warpDrive.active)
      ? ((G._ignitionKick || 0) * 0.016 + (G.boostT > 0 ? 0.014 : 0) + odVib) * shakeScale
      : 0;
    if (G.shake > 0 || engVib > 0.001) {
      const s = G.shake * 0.48 * shakeScale;
      camera.position.x += (Math.random() - 0.5) * s + Math.sin(t * 73) * engVib;
      camera.position.y += (Math.random() - 0.5) * s + Math.cos(t * 89) * engVib;
    }
  }
  camera.lookAt(G.camLook);
  // Subtle chase-camera horizon bank roll during active flight turns + full 3D Cockpit bridge roll
  const otOrbShake = !!(window.ObjectTracker?.active && !window.ObjectTracker.viaWarp && window.ObjectTracker.phase === 'orbiting');
  const activeCockpit = G.state === 'run' && G.phase === 'roam' && typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit' && scope.state === 'idle' && !signatures.scanState && !(typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode);
  const chaseRollGoal = (!activeCockpit && !rmShake && G.state === 'run' && G.phase === 'roam' && !orbitPilot.active && !otOrbShake && !warpDrive.active && !pointer.dragging)
    ? clamp(G.bank * 0.14 * horizonSwayMul, -0.14, 0.14)
    : 0;
  G._chaseRoll = damp(G._chaseRoll || 0, chaseRollGoal, 5.2, dt);
  if (!activeCockpit && Math.abs(G._chaseRoll) > 0.0005) {
    camera.rotation.z += G._chaseRoll;
  }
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
        targetDist: selWp ? fmtSpaceGap(G.pos, selWp, sel?.kind === 'world' ? (world.bodies.get(sel.id)?.radius || 0) : 0, sel?.kind === 'world' ? sel.id : null) : '--',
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
  if ((G.state !== 'run' || G.phase !== 'descent') && (_descentFX?.visible || _descentState.active)) hideDescentFX();
  let tapRet = $('tap-fly-reticle');
  if (G.state !== 'run' || G.phase !== 'roam') {
    window.ObjectTracker?.updateUI?.(dt, {
      G, camera, world, signatures, renderer, eveHud, warpDrive, scope,
      orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null,
      PhotoStudio: typeof PhotoStudio !== 'undefined' ? PhotoStudio : null,
      CameraDirector: typeof CameraDirector !== 'undefined' ? CameraDirector : null,
      PowersOfTen: typeof PowersOfTen !== 'undefined' ? PowersOfTen : null,
      FirstLight: typeof FirstLight !== 'undefined' ? FirstLight : null,
      LB: typeof LB !== 'undefined' ? LB : null
    });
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
  window.ObjectTracker?.updateUI?.(dt, {
    G, camera, world, signatures, renderer, eveHud, warpDrive, scope,
    orbitalStation: typeof orbitalStation !== 'undefined' ? orbitalStation : null,
    PhotoStudio: typeof PhotoStudio !== 'undefined' ? PhotoStudio : null,
    CameraDirector: typeof CameraDirector !== 'undefined' ? CameraDirector : null,
    PowersOfTen: typeof PowersOfTen !== 'undefined' ? PowersOfTen : null,
    FirstLight: typeof FirstLight !== 'undefined' ? FirstLight : null,
    LB: typeof LB !== 'undefined' ? LB : null
  });
  // Sync Orbit & Warp Banner distance AFTER world.update() & eveHud.updateShipHud() so Banner,
  // Target Chip, Speed Gauge, Bridge MFD & Tactical Bracket display exact synced values every frame.
  if (warpDrive.active && warpDrive.stage === 'warp') {
    const nm = (warpDrive.arrival?.name || '').toUpperCase();
    const wt = warpDrive.target;
    const wRec = wt?.kind === 'world' ? world.bodies.get(wt.id) : null;
    const wCenter = wRec ? world.getBodyWorldPos(wt.id, _orbCenter) : warpDrive.endPos;
    const wDistLbl = fmtSpaceGap(G.pos, wCenter, wRec?.radius || 0, wRec || null);
    const wFmt = eveHud?._lastTrueSpeedFmt;
    const wSpdPart = (wFmt && wFmt.val && Number(String(wFmt.val).replace(/,/g, '')) > 0) ? ` · ${wFmt.val} ${wFmt.unit}` : '';
    setText($('ap-label'), `WARP → ${nm}${wSpdPart} · ${wDistLbl}`);
  } else if (orbitPilot.active && orbitPilot.target && !warpDrive.active) {
    const tg = orbitPilot.target;
    const tName = tg.kind === 'sig' ? (signatures.get(tg.id)?.def.shortName || '') : getBodyMeta(tg.id).name;
    const orbRadius = tg.kind === 'world' ? (world.bodies.get(tg.id)?.radius || 0) : 0;
    const orbBodyId = tg.kind === 'world' ? tg.id : null;
    const orbLbl = orbitPilot.getCenter(world, signatures, _orbCenter)
      ? fmtSpaceGap(G.pos, _orbCenter, orbRadius, orbBodyId)
      : fmtSpaceDist(orbitPilot.radius);
    setText($('ap-label'), `ORBITING ${tName.toUpperCase()} · ${orbLbl}`);
  }
  if (typeof V5Flight !== 'undefined') V5Flight.updateOverlays();

  // Off-screen directional edge chevron ONLY when selected target is outside screen
  const selWp = eveHud?.getSelectedWorldPos(_selPos);
  if (selWp && scope.state === 'idle' && !signatures.scanState) {
    const v = tmpVec.copy(selWp).project(camera);
    const off = v.z > 1 || Math.abs(v.x) > 0.88 || Math.abs(v.y) > 0.82;
    if (off) {
      pip.update(camera, selWp, `${eveHud.getSelectedName()} · ${fmtSpaceGap(G.pos, selWp, eveHud.selected?.kind === 'world' ? (world.bodies.get(eveHud.selected.id)?.radius || 0) : 0, eveHud.selected?.kind === 'world' ? eveHud.selected.id : null)}`);
    } else {
      pip.hide();
    }
  } else {
    pip.hide();
  }
}
