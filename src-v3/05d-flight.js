// ============================================================================
// 05d-flight.js — Per-frame simulation: spaceflight, autopilot, cinematic
// descent / liftoff, surface walking input, cameras and space overlays.
// ============================================================================
const keysDown = new Set();
const KEY_FWD = ['w', 'ArrowUp'], KEY_BACK = ['s', 'ArrowDown'];
const KEY_LEFT = ['a', 'ArrowLeft'], KEY_RIGHT = ['d', 'ArrowRight'];
const anyKey = list => list.some(k => keysDown.has(k));

// Unified analog move vector (screen space: x right, y forward), keyboard or stick.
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
  if (next) flyAutopilotToWorld(next.bodyId);
}
function toggleSpeedMode() {
  G.speedMode = G.speedMode === 'fast' ? 'cruise' : 'fast';
  SAVE.speed = G.speedMode; persistSave(); updateControlVisibility();
}
function triggerBoost() {
  if (G.state !== 'run' || G.phase !== 'roam' || G.boostCD > 0) return;
  G.boostT = typeof getGearBonus === 'function' ? getGearBonus('boostDur') : 2.0;
  G.boostCD = typeof getGearBonus === 'function' ? getGearBonus('boostCD') : 2.3;
  G.shake = Math.max(G.shake, 0.35);
  audio.boost();
  fx.burst(ship.getExhaustWorld(), { count: 24, speed: 7, size: 0.42, life: 0.6, colors: resolveLook(SAVE.look).thruster.colors });
  updateControlVisibility();
}
function toggleAltitude() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  G.highAlt = !G.highAlt;
  audio.tone(G.highAlt ? 520 : 340, { type: 'sine', dur: 0.2, vol: 0.1, slide: G.highAlt ? 780 : 240 });
  updateControlVisibility();
}
// E / Land button: land on the base in range, else warp to the current target.
function triggerLandOrWarp() {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  if (G.landCandidate) { beginAtmosphericDescent(G.landCandidate); return; }
  const next = G.targetBase || findNextUnexploredBase();
  if (next) warpToWorld(next.bodyId, true);
}

// --- Player look / zoom (drag + pinch + wheel) ------------------------------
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
  G.camYawOff = clamp(G.camYawOff - look.dx * 0.006, -2.6, 2.6);
  G.camPitchOff = clamp(G.camPitchOff + look.dy * 0.004, -0.35, 0.65);
  G.camZoom = clamp(G.camZoom * zoom, 0.6, 1.8);
  // Spring the orbit back behind the ship once the player lets go.
  if (!pointer.dragging && performance.now() - pointer.lastLookAt > 1600) {
    G.camYawOff = damp(G.camYawOff, 0, 1.6, dt);
    G.camPitchOff = damp(G.camPitchOff, 0, 1.6, dt);
  }
}

// ============================================================================
// Main run update
// ============================================================================
function updateRun(dt, t) {
  G.phaseT += dt;
  G.shake = Math.max(0, G.shake - dt * 1.4);
  if (G.boostT > 0) G.boostT = Math.max(0, G.boostT - dt);
  if (G.boostCD > 0) {
    G.boostCD = Math.max(0, G.boostCD - dt);
    if (G.boostCD === 0) $('c-boost').classList.remove('cool');
  }
  if (G.bannerTimer > 0) {
    G.bannerTimer -= dt;
    if (G.bannerTimer <= 0) hideBanner();
  }
  if (G.photoCardT > 0) {
    G.photoCardT -= dt;
    if (G.photoCardT <= 0) hidePhotoCard();
  }
  if (G.discoveryTimer > 0) {
    G.discoveryTimer -= dt;
    if (G.discoveryTimer <= 0) show('discovery-card', false);
  }
  if (G.probeHudT > 0) {
    G.probeHudT -= dt;
    if (G.probeHudT <= 0) closeProbeHud();
  }
  missions?.update(dt);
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

  world.update(dt, t, { active: G.phase === 'roam', freezeOrbits: G.phase !== 'roam', pos: G.pos, magnet: true, boosting: G.boostT > 0 }, worldCallbacks);
}

function updateSurfacePhase(dt, t) {
  const canMove = !G.challengeOpen && !G.starChartOpen;
  if (canMove) {
    if (keysDown.has('q')) surface.camYaw += 2.0 * dt;
    if (keysDown.has('e') && !surface.nearFeature && !surface.nearBase && !surface.nearShip) surface.camYaw -= 2.0 * dt;
  }
  const mv = readMove();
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
    },
    onGeyserRide: (g, firstRide) => {
      audio.geyserWhoosh(g.isThermal);
      if (firstRide) {
        SAVE.crystals = (SAVE.crystals || 0) + 5;
        persistSave();
        updateHudReadouts();
      }
      const kindLbl = g.isThermal ? 'Volcanic thermal updraft' : g.isMethane ? 'Methane mist geyser' : 'Cryovolcano ice geyser';
      showBanner(`<b>${kindLbl} launch!</b>${firstRide ? ' · <b>+5 Star Crystals</b>' : ''}`, 2.6);
      missions?.report(g.isThermal ? 'thermal' : 'geyser', { bodyId: surface.bodyId });
    },
    onDustDevil: () => {
      audio.dustSwirl();
      SAVE.crystals = (SAVE.crystals || 0) + 4;
      persistSave();
      updateHudReadouts();
      showBanner('<b>Martian Dust Devil vortex!</b> Caught a swirling low-G updraft · <b>+4 crystals</b>', 2.8);
      missions?.report('dust_devil', { bodyId: surface.bodyId });
    },
    onFell: () => showBanner('Whoa! The cloud deck could not hold you. Back to the landing pad.', 2.6)
  });
  G.surfJumpQueued = false;
  surface.updateCamera(camera, dt);
  updateSurfaceFrameHud();
}

function updateRoam(dt, t) {
  const mv = readMove();
  const steer = -mv.x;                         // left = +heading (v1 convention)
  const thrust = mv.y >= 0 ? mv.y : mv.y * 0.65;
  if (mv.mag > 0.15 && G.targetPos) clearAutopilot();

  // Tuned for the 1.75x spacious layout + Ion Afterburner upgrade!
  const baseMaxSpd = G.speedMode === 'fast' ? 66 : 38;
  const boostMult = typeof getGearBonus === 'function' ? getGearBonus('boostMult') : 1.72;
  let maxSpd = G.boostT > 0 ? baseMaxSpd * boostMult : baseMaxSpd;
  let desiredSpd = 0, bankTarget = 0;
  let supercruising = false;

  if (G.targetPos) {
    if (G.targetBase) {
      G.targetPos.copy(G.targetBase.root.position);
      waypointRing.position.set(G.targetPos.x, G.targetPos.y + 0.2, G.targetPos.z);
    }
    const dx = G.targetPos.x - G.pos.x, dz = G.targetPos.z - G.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 5.0 && !G.targetBase) {
      clearAutopilot();
    } else {
      // Obstacle-avoidance: curve around the Sun and intermediate planets.
      let steerX = dx / Math.max(dist, 0.001);
      let steerZ = dz / Math.max(dist, 0.001);
      for (const rec of world.bodies.values()) {
        if (rec.parentId || rec.id === 'comet') continue;
        if (G.targetBase && rec.id === G.targetBase.bodyId) continue;
        const ox = G.pos.x - rec.worldPos.x, oz = G.pos.z - rec.worldPos.z;
        const od = Math.hypot(ox, oz);
        const safeR = rec.radius + 9.5;
        if (od < safeR * 1.8 && od > 0.01) {
          const weight = Math.pow(1 - od / (safeR * 1.8), 1.6) * 2.4;
          const nx = ox / od, nz = oz / od;
          steerX += (nx - nz * 0.55) * weight;
          steerZ += (nz + nx * 0.55) * weight;
        }
      }
      const wantYaw = Math.atan2(steerX, steerZ);
      let diff = wantYaw - G.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      G.heading += clamp(diff, -4.6 * dt, 4.6 * dt);
      bankTarget = clamp(-diff * 0.72, -0.62, 0.62);

      if (dist > 50) { supercruising = true; maxSpd = clamp(70 + dist * 0.62, 90, 290); }
      else maxSpd = clamp(dist * 1.7, 16, 72);
      desiredSpd = maxSpd * clamp(Math.cos(diff), 0.35, 1.0);

      for (let i = 0; i < navDots.length; i++) {
        const u = clamp((i + 1) / (navDots.length + 1) + (t * 0.35) % (1 / navDots.length), 0.06, 0.96);
        const d = navDots[i];
        d.position.copy(G.pos).lerp(G.targetPos, u);
        d.position.y += Math.sin(u * Math.PI) * Math.min(8, dist * 0.06);
        d.scale.setScalar(0.85 + Math.sin(t * 5 - i) * 0.25);
        d.visible = dist > 12;
      }

      const destName = G.targetBase ? getBodyMeta(G.targetBase.bodyId).name : 'Waypoint';
      setText($('ap-label'), `AUTOPILOT → ${destName.toUpperCase()} · ${Math.round(dist * 2.4 / ORBIT_SCALE)}M km · ${supercruising ? 'SUPERCRUISE' : 'APPROACH'}`);
      show('autopilot-hud', true);
      show('btn-ap-land', !!G.targetBase);
    }
  } else {
    G.heading += steer * 2.6 * dt;
    bankTarget = -steer * 0.45;
    desiredSpd = thrust * maxSpd;
    if (G.boostT > 0 && desiredSpd <= 0) desiredSpd = maxSpd;
  }

  G.speed = damp(G.speed, desiredSpd, 4.2, dt);
  G.bank = damp(G.bank, bankTarget, 7, dt);

  const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
  G.pos.x += fwdX * G.speed * dt;
  G.pos.z += fwdZ * G.speed * dt;

  // Supercruise star-streaks + radial warp
  const warpNorm = clamp((G.speed - 75) / 170, 0, 1);
  composer.warpIntensity = damp(composer.warpIntensity, Math.max(warpNorm, G.boostT > 0 ? 0.55 : 0), 5, dt);
  if (warpNorm > 0.1 && Math.random() < 0.75 * quality.tier.particles) {
    const sideX = -fwdZ, sideZ = fwdX;
    const spread = (Math.random() - 0.5) * 26;
    const elev = (Math.random() - 0.5) * 14;
    fx.spawn(new THREE.Vector3(G.pos.x + fwdX * 36 + sideX * spread, G.pos.y + elev, G.pos.z + fwdZ * 36 + sideZ * spread), {
      color: Math.random() < 0.5 ? 0x8ce8ff : 0xffffff, size: 0.42 + warpNorm * 0.35, life: 0.32, drag: 0.2,
      vel: new THREE.Vector3(-fwdX * (G.speed * 1.4), 0, -fwdZ * (G.speed * 1.4))
    });
  }

  const targetAlt = G.highAlt ? 7.5 : 0.6;
  const prevAlt = G.alt;
  G.alt = damp(G.alt, targetAlt, 3.5, dt);
  G.pos.y = G.alt;
  G.pitch = clamp((prevAlt - G.alt) * 3.5, -0.35, 0.35);

  const radial = Math.hypot(G.pos.x, G.pos.z);
  if (radial > WORLD_EDGE) { G.pos.x *= WORLD_EDGE / radial; G.pos.z *= WORLD_EDGE / radial; }
  for (const rec of world.bodies.values()) {
    if (rec.parentId || rec.id === 'comet') continue;
    const minR = rec.radius + 2.8;
    const dx = G.pos.x - rec.worldPos.x, dz = G.pos.z - rec.worldPos.z;
    const d = Math.hypot(dx, dz);
    if (d < minR && d > 0.001) {
      const push = (minR - d) / d;
      G.pos.x += dx * push; G.pos.z += dz * push;
    }
  }

  ship.root.position.copy(G.pos);
  ship.root.rotation.set(0, G.heading, 0);
  ship.update(t, { thrust: clamp(Math.abs(G.speed) / 30, 0.1, 1.2), bank: G.bank, pitch: G.pitch, landed: false, boost: G.boostT > 0 });

  G.trailT -= dt;
  if (G.trailT <= 0 && Math.abs(G.speed) > 4) {
    G.trailT = (G.boostT > 0 ? 0.025 : 0.055) / quality.tier.particles;
    const L = resolveLook(SAVE.look);
    fx.spawn(ship.getExhaustWorld(), {
      color: pickOne(L.thruster.colors), size: G.boostT > 0 ? 0.5 : 0.3, life: G.boostT > 0 ? 0.5 : 0.34, drag: 2.2,
      vel: new THREE.Vector3(-fwdX * 3, 0, -fwdZ * 3)
    });
  }

  // Gravity assists (manual flight only), Halley's Comet tail surfing, and telescope framing.
  assists.update(dt, t, { pos: G.pos, heading: G.heading, speed: G.speed, manual: !G.targetPos }, onGravityAssist);
  if (assists.hint && !G.assistHinted.has(assists.hint.rec.id) && G.bannerTimer <= 0) {
    G.assistHinted.add(assists.hint.rec.id);
    showBanner(`Skim the <b>golden arc</b> around ${assists.hint.rec.def.name} sideways for a gravity assist`, 3.2);
  }
  cometSurf.update(dt, t, G.pos, true, onCometShard);
  if (cometSurf.inTail) {
    if (!cometSurf.hinted && G.bannerTimer <= 0) {
      cometSurf.hinted = true;
      showBanner('<b>Surfing Halley’s Comet tail!</b> Scoop the shimmering ice shards for combo crystals!', 3.2);
    }
    if (Math.random() < 0.6 * quality.tier.particles) {
      fx.spawn(G.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8)), {
        color: Math.random() < 0.7 ? 0x7cf5ff : 0xffe8b0, size: 0.36, life: 0.35, shape: 'star', drag: 0.4,
        vel: new THREE.Vector3(-fwdX * 14, 0, -fwdZ * 14)
      });
    }
  }
  const scopeEvt = scope.update(dt, G.pos);
  if (scope.state === 'framing') $('vf-bar').style.transform = `scaleX(${scope.progress.toFixed(3)})`;
  if (scopeEvt === 'captured') onTelescopeCapture(scope.target);
  else if (scopeEvt === 'lost') { showViewfinder(false); showBanner('Target drifted out of telescope range. Fly closer!', 2.2); }

  // Docking: autopilot docks automatically at its target. Manual flight only
  // offers a Land prompt (v1 hijacked anyone who flew past a base, B3).
  let candidate = null, candD = 10;
  for (const base of G.bases) {
    if (base === G.curBase && G.phaseT < 2.4) continue;
    const d = Math.hypot(G.pos.x - base.root.position.x, G.pos.z - base.root.position.z);
    if (G.targetBase === base && d < 8.2) { beginAtmosphericDescent(base); return; }
    if (!G.targetBase && d < candD) { candD = d; candidate = base; }
  }
  if (candidate !== G.landCandidate) {
    G.landCandidate = candidate;
    if (candidate) setText($('land-label'), `Land on ${getBodyMeta(candidate.bodyId).name}`);
    show('land-prompt', !!candidate);
    if (candidate) audio.tick();
  }

  G.fovTarget = 52 + clamp((G.speed - 40) * 0.14, 0, 18) + (G.boostT > 0 ? 8 : 0);
}

function updateDescent(dt, t) {
  const u = clamp(G.phaseT / DESCENT_TIME, 0, 1);
  const e = u * u * (3 - 2 * u);
  const p = ship.root.position;
  p.lerpVectors(G.descentFrom, G.descentTo, e * 0.82);
  p.y = G.descentFrom.y + Math.sin(u * Math.PI) * 2.5 - e * 3;
  const heading = Math.atan2(G.descentTo.x - G.descentFrom.x, G.descentTo.z - G.descentFrom.z);
  G.heading = damp(G.heading, heading, 4, dt);
  ship.root.rotation.set(0, G.heading, 0);
  ship.update(t, { thrust: 1.2, bank: Math.sin(u * 6) * 0.15, pitch: 0.35 * e, landed: false, boost: true });
  if (Math.random() < 0.7 * quality.tier.particles) {
    fx.spawn(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2)), {
      color: Math.random() < 0.5 ? 0xffb066 : 0xff6a3a, size: 0.5 + e * 0.5, life: 0.35, drag: 1.5,
      vel: new THREE.Vector3(0, 1.5, 0)
    });
  }
  composer.flash = Math.max(composer.flash, clamp((u - 0.74) / 0.26, 0, 0.52));
  G.shake = Math.max(G.shake, 0.18 * e);
  G.fovTarget = 52 + e * 24;
  if (u >= 1) enterPlanetSurface(G.curBase);
}

function updateLiftoff(dt, t) {
  const u = clamp(G.phaseT / 0.6, 0, 1);
  const fwdX = Math.sin(G.heading), fwdZ = Math.cos(G.heading);
  G.pos.x += fwdX * 22 * dt; G.pos.z += fwdZ * 22 * dt;
  ship.root.position.copy(G.pos);
  ship.update(t, { thrust: 1.2, pitch: -0.2 * (1 - u), landed: false, boost: true });
  if (u >= 1) { G.phase = 'roam'; G.phaseT = 0; G.speed = 22; updateControlVisibility(); }
}

const worldCallbacks = {
  onCrystal: c => {
    audio.crystal(c.highOrbit);
    SAVE.crystals = (SAVE.crystals || 0) + (c.highOrbit ? 3 : 1);
    setText($('crystal-count'), String(SAVE.crystals));
    persistSave();
    fx.burst(c.mesh.position.clone(), { count: 10, speed: 3.5, size: 0.3, life: 0.45, colors: [0xffe066, 0x55f0ff] });
  },
  onSmashDebris: deb => {
    audio.smash(); SAVE.crystals = (SAVE.crystals || 0) + 5; setText($('crystal-count'), String(SAVE.crystals));
    persistSave();
    G.shake = Math.max(G.shake, 0.4);
    fx.burst(deb.pos.clone(), { count: 26, speed: 8, size: 0.4, life: 0.65, colors: [0xffd24a, 0xff8844] });
    showBanner('Meteoroid Cluster Cleared · +5 Crystals', 2.0);
  },
  onBumpDebris: deb => {
    audio.boop();
    const away = G.pos.clone().sub(deb.pos).setY(0).normalize();
    G.pos.addScaledVector(away, 2.5); G.speed = -6;
    G.shake = Math.max(G.shake, 0.3);
    showBanner(pointer.touchUI ? 'Tap BOOST to smash through meteoroids' : 'Use Shift afterburner to smash meteoroids', 2.2);
  }
};

// ============================================================================
// Space camera
// ============================================================================
const tmpVec = new THREE.Vector3();
const camGoalPos = new THREE.Vector3();
const camGoalLook = new THREE.Vector3();
const showcaseCenter = new THREE.Vector3();

function updateSpaceCamera(dt, t) {
  if (G.state === 'title' || G.state === 'diffpick' || G.state === 'codex') {
    const ep = world.getBodyWorldPos('earth');
    showcaseCenter.copy(ship.root.position).lerp(astronaut.root.position, 0.48);
    // Position camera looking across the hero ship & astronaut straight at sunlit Blue Marble Earth!
    const awayEarth = showcaseCenter.clone().sub(ep).setY(0).normalize();
    const orbitOff = PLATFORM.reducedMotion ? 0 : Math.sin(t * 0.22) * 0.22;
    const baseAng = Math.atan2(awayEarth.x, awayEarth.z) + orbitOff;
    camGoalPos.set(showcaseCenter.x + Math.sin(baseAng) * 10.6, showcaseCenter.y + 3.0, showcaseCenter.z + Math.cos(baseAng) * 10.6);
    camGoalLook.copy(showcaseCenter).lerp(ep, 0.16);
    camGoalLook.y += 0.25;
    G.fovTarget = 46;
  } else if (G.state === 'hangar') {
    const ep = world.getBodyWorldPos('earth');
    showcaseCenter.copy(ship.root.position).lerp(astronaut.root.position, 0.5);
    const awayEarth = showcaseCenter.clone().sub(ep).setY(0).normalize();
    const right = new THREE.Vector3(awayEarth.z, 0, -awayEarth.x);
    camGoalPos.copy(showcaseCenter).addScaledVector(awayEarth, 9.2).addScaledVector(right, 0.4);
    camGoalPos.y += 2.2;
    camGoalLook.copy(showcaseCenter).addScaledVector(right, 2.3);
    camGoalLook.y += 0.45;
    G.fovTarget = 42;
  } else if (G.state === 'run' && G.phase === 'descent') {
    const sp = ship.root.position;
    tmpVec.copy(G.descentTo).sub(sp).setY(0).normalize();
    camGoalPos.copy(sp).addScaledVector(tmpVec, -9).y += 4.5;
    camGoalLook.copy(sp).lerp(G.descentTo, 0.35);
  } else if (G.state === 'run') {
    const yaw = G.heading + G.camYawOff;
    const fx_ = Math.sin(yaw), fz = Math.cos(yaw);
    const pullBack = (G.boostT > 0 ? 15.5 : 13.0) * G.camZoom;
    const height = (6.2 + G.camPitchOff * 12) * G.camZoom;
    camGoalPos.set(G.pos.x - fx_ * pullBack, G.pos.y + height, G.pos.z - fz * pullBack);
    const ahead = 9.0 * (1 - Math.min(1, Math.abs(G.camYawOff) / 1.2) * 0.9);
    camGoalLook.set(G.pos.x + Math.sin(G.heading) * ahead, G.pos.y + 0.5, G.pos.z + Math.cos(G.heading) * ahead);
    if (scope.state === 'framing') {
      // Telescope: swing the view onto the target and zoom in.
      const k = clamp(scope.t / 0.45, 0, 1);
      const e = k * k * (3 - 2 * k);
      camGoalLook.lerp(scope.target.worldPos, e);
      G.fovTarget = 52 - 24 * e;
    }
  }

  if (!G.camReady) {
    G.camPos.copy(camGoalPos); G.camLook.copy(camGoalLook); G.camReady = true;
  } else {
    const kp = G.phase === 'descent' ? 6 : 3.8;
    G.camPos.x = damp(G.camPos.x, camGoalPos.x, kp, dt);
    G.camPos.y = damp(G.camPos.y, camGoalPos.y, kp, dt);
    G.camPos.z = damp(G.camPos.z, camGoalPos.z, kp, dt);
    G.camLook.x = damp(G.camLook.x, camGoalLook.x, 5.2, dt);
    G.camLook.y = damp(G.camLook.y, camGoalLook.y, 5.2, dt);
    G.camLook.z = damp(G.camLook.z, camGoalLook.z, 5.2, dt);
  }
  if (Math.abs(camera.fov - G.fovTarget) > 0.05) {
    camera.fov = damp(camera.fov, G.fovTarget, 4.5, dt);
    camera.updateProjectionMatrix();
  }
  camera.position.copy(G.camPos);
  if (G.shake > 0 && !PLATFORM.reducedMotion) {
    const s = G.shake * 0.6;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }
  camera.lookAt(G.camLook);
}

// ============================================================================
// Space overlays (throttled; DOM only written on change)
// ============================================================================
let radarFrame = 0;
function updateOverlays(dt) {
  if (G.state !== 'run' || G.phase !== 'roam') return;
  G.scanT -= dt;
  if (G.scanT <= 0) {
    G.scanT = 0.25;
    G.nextBase = findNextUnexploredBase();
    setText($('c-find').querySelector('.left'), String(Math.max(0, WORLD_MISSIONS.length - countCompletedWorlds())));

    // Telescope availability (prefers UNPHOTOGRAPHED worlds in range first!)
    const cand = scope.state === 'idle' ? scope.findCandidate(G.pos) : scope.target;
    const isCap = !!(cand && SAVE.photos && SAVE.photos[cand.id]);
    const candKey = cand ? `${cand.id}:${isCap ? 1 : 0}` : null;
    if (candKey !== G.scopeShown) {
      G.scopeShown = candKey;
      const btn = $('c-scope');
      show('c-scope', !!cand);
      if (cand && btn) {
        btn.classList.toggle('captured', isCap);
        setText(btn.querySelector('.lbl'), isCap ? 'PHOTO ✓' : 'PHOTO');
        setText(btn.querySelector('.sub'), cand.def.name);
      }
      if (cand && !isCap && !G.seenInRange.has(cand.id) && G.bannerTimer <= 0) {
        G.seenInRange.add(cand.id);
        showBanner(`<b>${cand.def.name}</b> is in telescope range · ${pointer.touchUI ? 'tap PHOTO' : 'press T'} to capture its real photo`, 3.2);
      }
    }

    let nearBody = null, nearDist = 45;
    for (const rec of world.bodies.values()) {
      if (rec.parentId) continue;
      const d = G.pos.distanceTo(rec.worldPos) - rec.radius;
      if (d < nearDist) { nearDist = d; nearBody = rec; }
    }
    const tel = $('telemetry');
    if (nearBody && nearBody.def.au && tel.dataset.body !== nearBody.id) {
      tel.dataset.body = nearBody.id;
      const thumb = WORLD_PHOTOS[nearBody.id] ? `<img class="tel-thumb" src="${photoUrl(nearBody.id)}" alt="" />` : '';
      tel.innerHTML = `${thumb}<span>${esc(nearBody.def.name)} · ${esc(nearBody.def.au)} · ${esc(nearBody.def.landmark || nearBody.def.kind)}</span>`;
    }
    if (!(nearBody && nearBody.def.au)) tel.dataset.body = '';
    show('telemetry', !!(nearBody && nearBody.def.au));
  }
  const next = G.nextBase;
  if (next) {
    camera.getWorldDirection(tmpVec).setY(0).normalize();
    const ang = Math.atan2(next.root.position.x - G.pos.x, next.root.position.z - G.pos.z) - Math.atan2(tmpVec.x, tmpVec.z);
    $('c-find').querySelector('.arrow').style.transform = `rotate(${(-ang).toFixed(2)}rad)`;
  }
  // Destination pip: autopilot target, else the next unexplored base.
  const pipBase = G.targetBase || (G.targetPos ? null : next);
  const pipPos = pipBase ? pipBase.root.position : G.targetPos;
  if (pipPos && scope.state === 'idle') {
    const d = Math.hypot(pipPos.x - G.pos.x, pipPos.z - G.pos.z);
    if (d < 14) pip.hide();
    else {
      const name = pipBase ? getBodyMeta(pipBase.bodyId).name : 'Waypoint';
      const eta = G.speed > 8 ? ` · ${Math.max(1, Math.round(d / G.speed))}s` : '';
      pip.update(camera, pipPos, name + eta);
    }
  } else pip.hide();

  if ((radarFrame++ & 1) === 0) {
    world.drawRadar($('radar-canvas'), G.pos, G.heading, G.bases, G.targetBase, b => worldProgress(b.bodyId).complete);
  }
}
