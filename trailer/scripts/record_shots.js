#!/usr/bin/env node
/**
 * 27-Shot 1080p 60 FPS Cinema Choreography & Recording Runner (V2 Cinema Edition)
 * for Solar System Odyssey (v12.2).
 *
 * 4-Act Prestige Structure (165.000 s | 77 Bars @ 112 BPM | 9,900 net frames):
 *   Act 1 (S01-S03): Quiet Wonder & Invitation (Observatory -> Blue Marble -> 3D Bridge)
 *   Act 2 (S04-S09): Solo Voyage - Just You & the Solar System (42.86 s ship-only exploration)
 *   Act 3 (S10-S15): Real Science & Cosmic Wonder (J2000 Orbits, NASA Sky Photos, 3D Scale Lab,
 *                    Live 3D Gravity Drop, Titan Dragonfly & Enceladus Cryovolcanism)
 *   Act 4 (S16-S27): Full Odyssey Breadth, Unbroken Oort->Andromeda Zoom & Eclipse Climax
 *
 * Every shot uses continuous cruising momentum so overlapping xfade handles
 * glide effortlessly with zero velocity stalls or jump-cut choppiness.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createSession, ROOT } = require('./capture_engine');
const { FFMPEG } = require('./env_bins');

const STORYBOARD = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'trailer/docs/storyboard.json'), 'utf8')
);
const CLIPS_DIR = path.join(ROOT, 'trailer/clips');
const STILLS_DIR = path.join(ROOT, 'trailer/stills');

const HERMITE_JS = `
  const _clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const _ease = (t) => { const u = _clamp01(t); return u * u * u * (u * (u * 6 - 15) + 10); };
  const _cruise = (t) => { const r = _clamp01(t); return r * 0.86 + _ease(r) * 0.14; };
  const _lerp = (a, b, t) => a + (b - a) * t;
`;

const HIDE_FAR_BEACONS_JS = `
  if (!Array.isArray(window.__s29HiddenFar)) window.__s29HiddenFar = [];
  sc.traverse(o => {
    if (o.visible && o.isMesh && (o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'SphereGeometry') && o.scale.x > 1200 && o.scale.x < 12000) {
      const target = (o.parent && o.parent !== sc) ? o.parent : o;
      if (target.visible) { target.visible = false; window.__s29HiddenFar.push(target); }
    }
    if (o.visible && o.isPoints && o.parent && o.parent !== sc && o !== g.world.stars) {
      o.visible = false;
      window.__s29HiddenFar.push(o);
    }
  });
`;

const CLEAN_RESET_JS = `
  const g = window.__cosmicGame;
  window.__trailerPreRender = null;
  try { g.StargazeMode?.exit?.(); } catch {}
  try { if (g.launchSim?.active) g.launchSim.exit(true); } catch {}
  try { if (g.galaxyExplorer?.active) g.galaxyExplorer.exit(true); } catch {}
  try { window.CosmicHistoryLab?.close?.(); } catch {}
  try { if (window.SeamlessCosmicZoom?.active) window.SeamlessCosmicZoom.returnToShip({ instant: true }); } catch {}
  try { window.InterstellarJump?.cancel?.(); } catch {}
  try { window.CameraDirector?.release?.({ reason: 'replaced', silent: true }); } catch {}
  try { window.CosmicEvents?.clearEntryFX?.(); } catch {}
  try { window.CosmicEvents?.restoreLiveDate?.(); } catch {}
  try { g.world?.setEpochDate?.(new Date()); } catch {}
  try { document.getElementById('station-modal')?.classList?.add('hidden'); } catch {}
  try { document.getElementById('hangar')?.classList?.add('hidden'); } catch {}
  try { g.orbitalStation?.exitFlyby?.(true); } catch {}
  if (g.G.state !== 'run') g.startVoyage('medium');
  if (g.G.phase === 'surface') g.leaveSurfaceToSpace(true);
  g.G.phase = 'roam';
  g.G.speed = 0;
  g.G.boostT = 0;
  g.G._freeOverdriveT = 0;
  g.composer.warpIntensity = 0;
  g.composer.flash = 0;
  g.composer.bloomStrength = 0.65;
  g.V5Flight?.setCamMode?.('chase', false);
  if (g.ship?.root) g.ship.root.visible = true;
  if (g.orbitalStation?.root) g.orbitalStation.root.visible = true;
  if (g.ship?._aftHoloRings) for (const r of g.ship._aftHoloRings) { if (r.grp) r.grp.visible = true; else if (r) r.visible = true; }
  if (g.ship?._statorRings) for (const r of g.ship._statorRings) { if (r.grp) r.grp.visible = true; }
  if (g.ship?._gravRing) g.ship._gravRing.visible = true;
  if (g.ship?._wingmanGroup) g.ship._wingmanGroup.visible = true;
  if (g.ship?.dscanRing) g.ship.dscanRing.visible = true;
  if (g.ship?.rings) for (const r of g.ship.rings) { if (r) r.visible = true; }
  if (g.world?.bodies) {
    for (const b of g.world.bodies.values()) { if (b?.group) b.group.visible = true; }
  }
  if (g.world?.comet?.group) g.world.comet.group.visible = true;
  if (g.world?.oortGlints) g.world.oortGlints.visible = true;
  if (g.world?.oortShell) g.world.oortShell.visible = true;
  if (g.world?.cometDust) g.world.cometDust.visible = true;
  if (g.world?.cometDustVeil) g.world.cometDustVeil.visible = true;
  if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 1;
  if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(true);
  if (typeof g.world?.setOrbitVisibility === 'function') g.world.setOrbitVisibility(false);
  for (const m of g.world?._beltInsts || []) { if (m) m.visible = true; }
  for (const b of g.world?._beltBands || []) { if (b) b.visible = true; }
  if (Array.isArray(window.__s29HiddenFar)) {
    for (const o of window.__s29HiddenFar) { if (o) o.visible = true; }
    window.__s29HiddenFar = [];
  }
  for (const pid of ['earth', 'jupiter', 'saturn']) {
    const au = g.LivingCosmos?.auroras?.get?.(pid);
    if (au?.north) au.north.visible = true;
    if (au?.south) au.south.visible = true;
    if (au) au.boost = 1.0;
  }
  if (window.__s04FlareSp) window.__s04FlareSp.visible = false;
  if (window.__diamondRingSp) window.__diamondRingSp.visible = false;
  if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = false;
  if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
  for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = true; }
  const _eReset = g.world?.bodies?.get?.('earth');
  if (_eReset?.mesh) _eReset.mesh.visible = true;
  if (_eReset?.atmoMesh) {
    _eReset.atmoMesh.visible = true;
    if (_eReset._atmoBaseScale) _eReset.atmoMesh.scale.setScalar(_eReset._atmoBaseScale);
    if (_eReset.atmoMesh.material?.uniforms?.uStrength) _eReset.atmoMesh.material.uniforms.uStrength.value = 0.8075;
  }
  if (_eReset?.cloudMesh) {
    _eReset.cloudMesh.visible = true;
    _eReset.cloudMesh.scale.setScalar((_eReset.radius || 12.07) * 1.018);
  }
  g.camera.rotation.z = 0;
`;

const SHOT_RECIPES = {
  // =========================================================================
  // ACT 1 - QUIET WONDER & THE INVITATION (S01-S03)
  // =========================================================================
  S01: {
    stillAt: 0.52,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.openStargaze('free');
      g.StargazeMode.setBortle(1);
      g.StargazeMode.skyPhotosOn = false;
      g.StargazeMode.constLinesOn = true;
      g.StargazeMode.az = -24;
      g.StargazeMode.el = 15;
      for (const n of g.StargazeMode._targetNodes || []) {
        if (n.group) n.group.visible = false;
      }
      for (const am of g.StargazeMode._auroraMats || []) {
        if (am.uniforms?.uAlpha) am.uniforms.uAlpha.value = 1.75;
        if (am.uniforms?.uBortle) am.uniforms.uBortle.value = 1.0;
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sg = g.StargazeMode;
      if (!sg) return;
      const u = _cruise(f / Math.max(1, total - 1));
      sg.skyPhotosOn = false;
      sg.constLinesOn = true;
      for (const n of sg._targetNodes || []) {
        if (n.group) n.group.visible = false;
        if (n.cardMesh) n.cardMesh.visible = false;
      }
      for (const am of sg._auroraMats || []) {
        if (am.uniforms?.uAlpha) am.uniforms.uAlpha.value = 1.78;
        if (am.uniforms?.uBortle) am.uniforms.uBortle.value = 1.0;
      }
      if (g.composer) g.composer.bloomStrength = 1.12;
      sg.az = _lerp(-24, 24, u);
      sg.el = _lerp(15, 31, u);
      window.__trailerPreRender = () => {
        for (const n of sg._targetNodes || []) {
          if (n.group) n.group.visible = false;
          if (n.cardMesh) n.cardMesh.visible = false;
          if (n.haloMesh) n.haloMesh.visible = false;
          if (n.haloMat?.uniforms?.uAlpha) n.haloMat.uniforms.uAlpha.value = 0;
        }
        // Keep subtle emerald/cyan constellation hairlines gently twinkling above the observatory!
        for (const cn of sg._constNodes || []) {
          if (!cn.aboveHorizon) continue;
          for (const em of cn.edgeMeshes || []) {
            if (em.aboveHorizon && em.mat?.uniforms?.uOpacity) {
              em.mat.uniforms.uOpacity.value = 0.28;
              em.mesh.visible = true;
            }
          }
        }
      };
    }`
  },

  S02: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.LivingCosmos) {
        g.LivingCosmos.cmeActive = false;
        g.LivingCosmos._earthCmeActive = false;
        if (g.LivingCosmos.cmeShell) g.LivingCosmos.cmeShell.visible = false;
        if (g.LivingCosmos.cmeArcGroup) g.LivingCosmos.cmeArcGroup.visible = false;
        if (g.LivingCosmos.earthCmeGroup) g.LivingCosmos.earthCmeGroup.visible = false;
      }
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const earth = g.world.bodies.get('earth');
      if (!earth) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const sunAng = Math.atan2(-ep.z, -ep.x);
      const az = sunAng + _lerp(-0.84, -0.20, u);
      const el = _lerp(0.14, 0.24, u);
      const dist = earth.radius * _lerp(3.40, 3.04, u);
      const cx = ep.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = ep.y + Math.sin(el) * dist;
      const cz = ep.z + Math.sin(az) * Math.cos(el) * dist;
      const sAng = sunAng + _lerp(-0.56, -0.18, u);
      const sDist = earth.radius * 1.48;
      g.G.pos.set(ep.x + Math.cos(sAng) * sDist, ep.y + earth.radius * _lerp(-0.08, 0.14, u), ep.z + Math.sin(sAng) * sDist);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.rotation.set(-0.06, Math.atan2(-Math.sin(sAng), Math.cos(sAng)) + Math.PI * 0.5, -0.18);
      g.ship.root.visible = true;
      window.__trailerPreRender = (sc, cam) => {
        if (g.LivingCosmos?.cmeShell) g.LivingCosmos.cmeShell.visible = false;
        if (g.LivingCosmos?.earthCmeGroup) g.LivingCosmos.earthCmeGroup.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        for (const [id, b] of g.world.bodies) { if (id !== 'earth' && id !== 'moon' && id !== 'sun' && b?.group) b.group.visible = false; }
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
        });
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        if (eAur?.mat?.uniforms?.uIntensity) eAur.mat.uniforms.uIntensity.value = 0;
        cam.fov = 44;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(ep.x, ep.y, ep.z);
        g.world.followSky(cam.position);
      };
    }`
  },

  S03: {
    stillAt: 0.50,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      const earth = g.world.bodies.get('earth');
      const moon = g.world.bodies.get('moon');
      if (earth) {
        const ep = earth.worldPos;
        const toSun = ep.clone().negate().normalize();
        const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
        g.G.pos.copy(ep).addScaledVector(toSun, earth.radius * 2.15).addScaledVector(side, earth.radius * 1.65);
        g.G.pos.y = ep.y + earth.radius * 0.42;
        g.G.heading = Math.atan2(ep.x - g.G.pos.x, ep.z - g.G.pos.z) - 0.08;
        g.G.speed = 16;
      }
      if (moon) { try { g.selectTarget?.('world', 'moon', true); } catch {} }
      g.V5Flight.setCamMode('cockpit', false);
      if (g.CockpitRide?.rig) {
        g.CockpitRide.rig.headYaw = -0.22;
        g.CockpitRide.rig.headPitch = -0.02;
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const u = _cruise(f / Math.max(1, total - 1));
      if (g.CockpitRide?.rig) {
        g.CockpitRide.rig.headYaw = _lerp(-0.22, 0.18, u);
        g.CockpitRide.rig.headPitch = _lerp(-0.02, 0.06, u);
        g.CockpitRide.rig.lookIdle = 0;
      }
      g.G.speed = _lerp(14, 34, u);
    }`
  },

  // =========================================================================
  // ACT 2 - SOLO VOYAGE: JUST YOU & THE SOLAR SYSTEM (S04-S09)
  // =========================================================================
  S04: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('jupiter', false);
      const jup = g.world.bodies.get('jupiter');
      if (jup) {
        const jp = jup.worldPos;
        const sunAng = Math.atan2(-jp.z, -jp.x);
        const offsets = { io: -0.34, europa: 0.24, ganymede: 0.54, callisto: 0.86 };
        for (const [mid, off] of Object.entries(offsets)) {
          const m = g.world.bodies.get(mid);
          if (m) {
            m.angle = sunAng + off;
            m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
            m.worldPos.set(jp.x + m.group.position.x, jp.y, jp.z + m.group.position.z);
          }
        }
      }
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const jup = g.world.bodies.get('jupiter');
      if (!jup) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const jp = jup.worldPos;
      const sunAng = Math.atan2(-jp.z, -jp.x);
      const az = sunAng + _lerp(-0.92, -0.24, u);
      const el = _lerp(0.13, 0.24, u);
      const dist = jup.radius * _lerp(3.68, 3.22, u);
      const cx = jp.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = jp.y + Math.sin(el) * dist;
      const cz = jp.z + Math.sin(az) * Math.cos(el) * dist;
      g.G.boostT = 0;
      g.G.speed = 46;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const mid of ['europa', 'ganymede', 'callisto']) { const mb = g.world.bodies.get(mid); if (mb?.group) mb.group.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        const jAur = g.LivingCosmos?.auroras?.get?.('jupiter');
        if (jAur?.north) jAur.north.visible = false;
        if (jAur?.south) jAur.south.visible = false;
        if (jAur?.mat?.uniforms?.uIntensity) jAur.mat.uniforms.uIntensity.value = 0;
        ${HIDE_FAR_BEACONS_JS}
        cam.fov = 44;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(jp.x + Math.cos(sunAng + 0.12) * jup.radius * 0.22, jp.y - jup.radius * 0.04, jp.z + Math.sin(sunAng + 0.12) * jup.radius * 0.22);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        // Hero foreground Mk.IV starship (~9% frame width) banking smoothly in the lower-left third past Jupiter & volcanic Io!
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(10.8, 9.2, u))
          .addScaledVector(viewR, _lerp(-2.7, -1.7, u))
          .addScaledVector(viewU, _lerp(-1.45, -1.10, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(jp.x + Math.cos(az + 0.65) * dist * 0.65, jp.y + jup.radius * 0.12, jp.z + Math.sin(az + 0.65) * dist * 0.65);
        g.ship.root.rotateZ(-0.26);
        g.ship.root.visible = true;
        cam.rotateZ(-0.040);
        g.world.followSky(cam.position);
      };
    }`
  },

  S05: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('saturn', false);
      const sat = g.world.bodies.get('saturn');
      if (sat) {
        const sp = sat.worldPos;
        const sunAng = Math.atan2(-sp.z, -sp.x);
        const startAng = sunAng - 1.18;
        const r = sat.radius * 2.75;
        g.G.pos.set(sp.x + Math.cos(startAng) * r, sp.y + sat.radius * 0.28, sp.z + Math.sin(startAng) * r);
        g.G.heading = Math.atan2(-Math.sin(startAng), Math.cos(startAng));
      }
      g.G.boostT = 0;
      g.G._freeOverdriveT = 0;
      g.G.speed = 42;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sat = g.world.bodies.get('saturn');
      if (!sat) return;
      const rawU = f / Math.max(1, total - 1);
      const u = _cruise(rawU);
      const sp = sat.worldPos;
      const sunAng = Math.atan2(-sp.z, -sp.x);
      // Uninterrupted 11.6s starship solo glide with rich orbital sweep & parallax drift over Saturn's golden A/B rings & 3D ice boulders!
      const ang = sunAng + _lerp(-1.46, -0.06, u);
      const r = sat.radius * _lerp(3.08, 1.94, u);
      const py = sp.y + sat.radius * _lerp(0.42, 0.15, u) + Math.sin(rawU * Math.PI * 1.15) * 1.8;
      const sx = sp.x + Math.cos(ang) * r;
      const sz = sp.z + Math.sin(ang) * r;
      const nextAng = ang + 0.04;
      const tx = sp.x + Math.cos(nextAng) * r;
      const tz = sp.z + Math.sin(nextAng) * r;
      const fwd = new THREE.Vector3(tx - sx, 0.01, tz - sz).normalize();
      const outward = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).normalize();
      g.G.pos.set(sx, py, sz);
      g.G.heading = Math.atan2(fwd.x, fwd.z);
      g.G.boostT = 0;
      g.G._freeOverdriveT = 0;
      g.G.speed = 46;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        const sAur = g.LivingCosmos?.auroras?.get?.('saturn');
        if (sAur?.north) sAur.north.visible = false;
        if (sAur?.south) sAur.south.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false; });
        cam.fov = _lerp(50, 45, u);
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(
          sx - fwd.x * 11.5 + outward.x * 5.6,
          py + 2.8,
          sz - fwd.z * 11.5 + outward.z * 5.6
        );
        const lookP = new THREE.Vector3(
          _lerp(sx + fwd.x * 18, sp.x, _lerp(0.24, 0.34, u)),
          _lerp(py - 0.6, sp.y + 1.0, 0.28),
          _lerp(sz + fwd.z * 18, sp.z, _lerp(0.24, 0.34, u))
        );
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(10.8, 8.6, u))
          .addScaledVector(viewR, _lerp(-3.0, -1.5, u))
          .addScaledVector(viewU, _lerp(-1.45, -0.92, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(fwd, 12).addScaledVector(outward, -2.8));
        g.ship.root.rotateZ(_lerp(-0.34, -0.18, u));
        g.ship.root.visible = true;
        cam.rotateZ(_lerp(-0.065, -0.025, u));
        g.world.followSky(cam.position);
      };
    }`
  },

  S06: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('uranus', false);
      const ura = g.world.bodies.get('uranus');
      if (ura) {
        const up = ura.worldPos;
        const sunAng = Math.atan2(-up.z, -up.x);
        const offsets = { miranda: -0.38, ariel: 0.16, oberon: 0.55 };
        for (const [mid, off] of Object.entries(offsets)) {
          const m = g.world.bodies.get(mid);
          if (m) {
            m.angle = sunAng + off;
            m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
            m.worldPos.set(up.x + m.group.position.x, up.y, up.z + m.group.position.z);
          }
        }
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const ura = g.world.bodies.get('uranus');
      if (!ura) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const up = ura.worldPos;
      const sunAng = Math.atan2(-up.z, -up.x);
      const az = sunAng + _lerp(-0.80, 0.18, u);
      const el = _lerp(0.12, 0.21, u);
      const dist = ura.radius * _lerp(5.58, 5.24, u);
      const cx = up.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = up.y + Math.sin(el) * dist;
      const cz = up.z + Math.sin(az) * Math.cos(el) * dist;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
        });
        cam.fov = 48;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(up.x, up.y + ura.radius * 0.14, up.z);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        // Hero foreground Mk.IV starship (~8.5% frame width) banking smoothly in the lower-right foreground around uncropped Uranus!
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(10.2, 8.8, u))
          .addScaledVector(viewR, _lerp(2.7, 1.8, u))
          .addScaledVector(viewU, _lerp(-1.45, -1.10, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(up.x + Math.cos(az - 0.7) * dist * 0.55, up.y + ura.radius * 0.35, up.z + Math.sin(az - 0.7) * dist * 0.55);
        g.ship.root.rotateZ(0.26);
        g.ship.root.visible = true;
        g.world.followSky(cam.position);
      };
    }`
  },

  S07: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.flyToComet('comet_67p');
      g.composer.flash = 0;
      g.composer.warpIntensity = 0;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const tgt = window.CosmicEvents.getCometTarget('comet_67p');
      if (!tgt?.worldPos) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const cp = tgt.worldPos;
      const toSun = cp.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      const ang = _lerp(-0.62, 0.78, u);
      const stand = _lerp(13.8, 8.8, u);
      const cx = cp.x + (toSun.x * Math.cos(ang) + side.x * Math.sin(ang)) * stand;
      const cy = cp.y + _lerp(2.2, 3.8, u);
      const cz = cp.z + (toSun.z * Math.cos(ang) + side.z * Math.sin(ang)) * stand;
      const shipOff = new THREE.Vector3(
        (toSun.x * Math.cos(ang - 0.22) + side.x * Math.sin(ang - 0.22)) * (stand * 0.62),
        -1.0,
        (toSun.z * Math.cos(ang - 0.22) + side.z * Math.sin(ang - 0.22)) * (stand * 0.62)
      );
      g.G.pos.copy(cp).add(shipOff);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.lookAt(cp.x - toSun.x * 12, cp.y, cp.z - toSun.z * 12);
      g.ship.root.visible = true;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.world.bodies.values()) { if (b?.group) b.group.visible = false; }
        ${HIDE_FAR_BEACONS_JS}
        cam.fov = 48;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(cp.x - toSun.x * 2.2, cp.y + 0.3, cp.z - toSun.z * 2.2);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, 7.6)
          .addScaledVector(viewR, _lerp(-2.1, -1.4, u))
          .addScaledVector(viewU, _lerp(-1.25, -0.95, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(cp.x - toSun.x * 10, cp.y + 0.6, cp.z - toSun.z * 10);
        g.ship.root.rotateZ(-0.22);
        g.ship.root.visible = true;
        cam.rotateZ(0.055);
        g.world.followSky(cam.position);
      };
    }`
  },

  S08: {
    stillAt: 0.55,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.ship?.root) g.ship.root.visible = false;
      try { g.LivingCosmos?.triggerSolarFlare?.({ noCamera: true }); } catch {}
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sun = g.world.bodies.get('sun');
      const lc = g.LivingCosmos;
      if (!sun) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const az = _lerp(-0.46, 0.24, u);
      const dist = sun.radius * _lerp(3.22, 2.96, u);
      g.composer.bloomStrength = 0.80;
      window.__trailerPreRender = (sc, cam) => {
        if (g.ship?.root) g.ship.root.visible = false;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const [id, b] of g.world.bodies) { if (id !== 'sun' && b?.group) b.group.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        if (g.world.sunCorona) {
          g.world.sunCorona.scale.set(sun.radius * _lerp(2.26, 2.40, u), sun.radius * _lerp(2.26, 2.40, u), 1);
          if (g.world.sunCorona.material?.uniforms?.uStrength) g.world.sunCorona.material.uniforms.uStrength.value = _lerp(0.86, 0.96, u);
        }
        if (g.world.sunHalo) {
          g.world.sunHalo.scale.set(sun.radius * _lerp(3.2, 3.6, u), sun.radius * _lerp(3.2, 3.6, u), 1);
          if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.10, 0.14, u);
        }
        ${HIDE_FAR_BEACONS_JS}
        if (lc) {
          if (lc.cmeShell) lc.cmeShell.visible = false;
          if (lc.flareFlash) lc.flareFlash.visible = false;
          if (lc.cmeArcGroup) lc.cmeArcGroup.visible = false;
          if (lc.earthCmeGroup) lc.earthCmeGroup.visible = false;
        }
        if (!window.__s04FlareSp && g.world.sunCorona) {
          const mat = g.world.sunCorona.material.clone();
          mat.uniforms = { uTime: { value: 0 }, uAmp: { value: 1.0 } };
          mat.depthTest = true;
          mat.fragmentShader = \`
            uniform float uTime; uniform float uAmp;
            varying vec2 vUv;
            float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n2(vec2 p){
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                         mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float fbm(vec2 p){
              float v = 0.0, a = 0.5;
              for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.07 + vec2(1.7, -1.3); a *= 0.5; }
              return v;
            }
            void main() {
              vec2 p = vUv * 2.0;
              float r = length(p);
              vec2 q = p + (vec2(fbm(p * 4.2 - vec2(uTime * 0.9, 0.0)), fbm(p * 4.2 + vec2(3.1, -uTime * 0.7))) - 0.5) * 0.34;
              vec2 c1 = vec2((q.x + 0.38) * 0.88, (q.y - 0.08) * 1.15);
              float d1 = abs(length(c1) - 0.54 + (fbm(q * 7.5 - uTime * 1.4) - 0.5) * 0.16);
              float braid1 = exp(-d1 * d1 * 120.0) * (0.45 + 0.95 * fbm(q * 11.0 - vec2(uTime * 2.1, 0.0)));
              float jetAng = atan(q.y - 0.16, q.x + 0.42);
              float jetR = length(q - vec2(-0.42, 0.16));
              float streamer = exp(-abs(jetAng - 0.32 - 0.18 * sin(jetR * 5.0 - uTime * 2.2)) * 5.2)
                             * smoothstep(0.12, 0.38, jetR) * exp(-jetR * 1.65)
                             * (0.40 + 1.15 * fbm(vec2(jetR * 9.0 - uTime * 2.6, jetAng * 7.0)));
              float wisps = exp(-abs(length(vec2((q.x + 0.34) * 0.78, (q.y + 0.04) * 1.05)) - 0.68) * 9.5)
                          * pow(fbm(q * 13.0 + vec2(-uTime * 1.8, uTime * 0.9)), 1.6) * 0.95;
              float limbMask = smoothstep(-0.44, -0.12, p.x);
              float flare = exp(-dot(p - vec2(-0.34, 0.10), p - vec2(-0.34, 0.10)) * 18.0) * 1.35
                          + exp(-dot(p - vec2(-0.36, -0.22), p - vec2(-0.36, -0.22)) * 24.0) * 0.75;
              float plasma = (braid1 * 1.15 + streamer * 1.35 + wisps) * limbMask;
              vec3 col = vec3(1.0, 0.97, 0.84) * flare
                       + mix(vec3(0.95, 0.22, 0.03), vec3(1.0, 0.78, 0.26), clamp(plasma * 0.85, 0.0, 1.0)) * plasma * 1.25;
              float a = clamp((flare * 0.85 + plasma) * uAmp, 0.0, 1.0) * smoothstep(1.0, 0.68, r);
              gl_FragColor = vec4(col * a, a);
            }\`;
          mat.needsUpdate = true;
          const sp = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
          sp.renderOrder = 18;
          sc.add(sp);
          window.__s04FlareSp = sp;
        }
        if (window.__s04FlareSp) {
          const camDir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)).normalize();
          const screenRight = new THREE.Vector3(camDir.z, 0, -camDir.x).normalize();
          window.__s04FlareSp.visible = true;
          window.__s04FlareSp.position.copy(screenRight).multiplyScalar(sun.radius * _lerp(1.00, 1.18, u)).add(new THREE.Vector3(0, sun.radius * 0.18, 0));
          const scf = sun.radius * _lerp(1.62, 2.38, u);
          window.__s04FlareSp.scale.set(scf, scf, 1);
          window.__s04FlareSp.material.uniforms.uTime.value = t * 1.25;
          window.__s04FlareSp.material.uniforms.uAmp.value = _lerp(0.95, 1.35, Math.sin(u * Math.PI * 0.82));
        }
        cam.fov = 44;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(Math.cos(az) * dist, sun.radius * _lerp(0.14, 0.30, u), Math.sin(az) * dist);
        const lookP = new THREE.Vector3(0, 0, 0);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        // Heroic Solo Voyage starship banking across lower-left deep space watching the boiling solar prominence erupt!
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(11.4, 9.8, u))
          .addScaledVector(viewR, _lerp(-3.1, -2.2, u))
          .addScaledVector(viewU, _lerp(-1.55, -1.25, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(viewF, 8).addScaledVector(viewR, 5.5).addScaledVector(viewU, 1.2));
        g.ship.root.rotateZ(-0.26);
        g.ship.root.visible = true;
        g.world.followSky(cam.position);
      };
    }`
  },

  S09: {
    stillAt: 0.55,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.ship?.root) g.ship.root.visible = false;
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const earth = g.world.bodies.get('earth');
      const lc = g.LivingCosmos;
      if (!earth) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const rE = earth.radius || 12.07;
      const ts = ep.clone().negate().normalize();
      const sd = new THREE.Vector3(-ts.z, 0, ts.x);
      g.composer.bloomStrength = 0.62;
      const baseAz = Math.atan2(ts.z * 0.14 + sd.z * 0.99, ts.x * 0.14 + sd.x * 0.99) + _lerp(-0.26, 0.24, u);
      const elRad = _lerp(0.60, 0.70, u);
      const limbDist = rE * _lerp(2.14, 1.92, u);
      const cx = ep.x + Math.cos(baseAz) * Math.cos(elRad) * limbDist;
      const cy = ep.y + Math.sin(elRad) * limbDist;
      const cz = ep.z + Math.sin(baseAz) * Math.cos(elRad) * limbDist;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        g.G.speed = 0;
        g.G.boostT = 0;
        if (window.__s04FlareSp) window.__s04FlareSp.visible = false;
        if (g.ship?.root) g.ship.root.visible = false;
        // Hide detached speed-streak instanced meshes & stale thruster trail sprites so deep space around the aurora starship is spotless!
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
          if (o.isSprite && o !== g.world.sunCorona && o !== g.world.sunHalo && o.parent === sc) o.visible = false;
        });
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        if (g.world.bodies) {
          for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'earth' || id === 'sun'); }
        }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        ${HIDE_FAR_BEACONS_JS}
        const sVis = earth.tiltPivot?.scale?.x || 1.0;
        if (earth.cloudMesh) {
          earth.cloudMesh.visible = true;
          earth.cloudMesh.scale.setScalar(rE * 1.004);
        }
        if (earth.atmoMesh) {
          earth.atmoMesh.visible = true;
          earth.atmoMesh.scale.setScalar(rE * 1.016 * sVis);
          // Vibrant azure sunlit Rayleigh horizon (0.58) with clean single concentric limb!
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.58;
        }
        if (lc) {
          if (lc.cmeShell) lc.cmeShell.visible = false;
          if (lc.cmeArcGroup) lc.cmeArcGroup.visible = false;
          if (lc.flareFlash) lc.flareFlash.visible = false;
          if (lc.earthCmeShell) lc.earthCmeShell.visible = false;
          if (lc.earthCmeGroup) lc.earthCmeGroup.visible = false;
          const aur = lc.auroras?.get?.('earth');
          if (aur) {
            if (aur.north) {
              aur.north.visible = true;
              aur.north.position.y = rE * 0.88;
              aur.north.scale.set(rE * 0.65, rE * 1.55, rE * 0.65);
              if (!aur.north.userData.__issLimbMatV4 && aur.mat) {
                const rm = aur.mat.clone();
                rm.blending = 2;
                rm.transparent = true;
                rm.depthWrite = false;
                rm.depthTest = true;
                rm.side = 2;
                rm.uniforms = {
                  uTime: { value: 0 },
                  uIntensity: { value: 2.15 },
                  uEarthPos: { value: ep.clone() },
                  uEarthR: { value: rE * sVis }
                };
                rm.fragmentShader = \`
                  uniform float uTime; uniform float uIntensity; uniform vec3 uEarthPos; uniform float uEarthR;
                  varying vec2 vUv; varying vec3 vWorldPos; varying vec3 vWorldN;
                  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                  float n2(vec2 p){
                    vec2 i = floor(p), f = fract(p);
                    f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                               mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
                  }
                  void main() {
                    float alt = length(vWorldPos - uEarthPos) - uEarthR;
                    float surfSoft = smoothstep(0.06, 0.80, alt);
                    if (surfSoft < 0.002) discard;
                    float ang = vUv.x * 6.2831853;
                    float meander = sin(ang * 2.0 + uTime * 0.38) * 0.48 + cos(ang * 5.0 - uTime * 0.32) * 0.28;
                    float ribbonA = smoothstep(0.08, 0.56, 0.5 + 0.5 * sin(ang + 1.35 + meander * 0.42));
                    float ribbonB = smoothstep(0.24, 0.72, 0.5 + 0.5 * cos(ang * 2.0 - 0.70 - meander * 0.46));
                    float ribbonMask = clamp(0.20 + ribbonA * 0.80 + ribbonB * 0.50, 0.0, 1.0);
                    float topH = 0.54 + 0.44 * pow(0.5 + 0.5 * sin(ang * 3.0 + 1.1 + meander * 1.1 + uTime * 0.34), 1.2)
                               * (0.76 + 0.24 * cos(ang * 7.0 - uTime * 0.42));
                    float baseW = 0.05 * sin(ang * 3.0 + uTime * 0.50) + 0.025 * cos(ang * 8.0 - uTime * 0.70);
                    float yRaw = clamp(vUv.y - baseW, 0.0, 1.0);
                    float yn = yRaw / max(topH, 0.28);
                    if (yn > 1.0) discard;
                    // Crisp multi-frequency geomagnetic vertical ray striations!
                    float ray1 = pow(n2(vec2(ang * 32.0 - uTime * 0.75 + meander * 2.2, yn * 0.55)), 1.7);
                    float ray2 = pow(n2(vec2(ang * 64.0 + uTime * 0.52 + meander * 3.0, yn * 0.35)), 2.2);
                    float shimmer = n2(vec2(ang * 12.0 + uTime * 0.48, yn * 1.1 - uTime * 0.20));
                    float curtains = (0.24 + 0.44 * shimmer + 0.68 * ray1 + 0.52 * ray2) * ribbonMask;
                    float bot = smoothstep(0.0, 0.20, yn) * surfSoft;
                    float top = pow(smoothstep(1.0, 0.16, yn), 1.35);
                    vec3 N = normalize(vWorldN);
                    vec3 V = normalize(cameraPosition - vWorldPos);
                    float edgeSoft = pow(smoothstep(0.24, 0.76, abs(dot(N, V))), 1.35);
                    float altNorm = clamp(alt / 3.0, 0.0, 1.0);
                    vec3 col = mix(vec3(0.08, 0.99, 0.50), vec3(0.16, 0.88, 0.98), smoothstep(0.10, 0.42, altNorm));
                    col = mix(col, vec3(0.76, 0.22, 1.0), smoothstep(0.36, 0.82, altNorm));
                    float a = clamp(curtains * bot * top * edgeSoft * uIntensity * 0.64, 0.0, 0.76);
                    if (a < 0.004) discard;
                    gl_FragColor = vec4(col * a * 1.62, a);
                  }\`;
                rm.needsUpdate = true;
                aur.north.material = rm;
                aur.north.userData.__issLimbMatV4 = rm;
              }
              if (aur.north.userData.__issLimbMatV4) {
                aur.north.userData.__issLimbMatV4.uniforms.uTime.value = t * 1.25;
                aur.north.userData.__issLimbMatV4.uniforms.uIntensity.value = _lerp(2.05, 2.50, u);
                aur.north.userData.__issLimbMatV4.uniforms.uEarthPos.value.copy(ep);
                aur.north.userData.__issLimbMatV4.uniforms.uEarthR.value = rE * sVis;
              }
            }
            if (aur.south) aur.south.visible = false;
          }
        }
        cam.fov = 45;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(ep.x, ep.y + rE * _lerp(0.64, 0.72, u), ep.z);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        // Solo Voyage starship cruising peacefully along Earth's twilight horizon beneath the shimmering emerald-violet polar auroras!
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(11.2, 9.6, u))
          .addScaledVector(viewR, _lerp(-3.0, -1.8, u))
          .addScaledVector(viewU, _lerp(-1.45, -1.05, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(viewF, 7.5).addScaledVector(viewR, 6.2).addScaledVector(viewU, 1.4));
        g.ship.root.rotateZ(-0.24);
        g.ship.root.visible = true;
        g.world.followSky(cam.position);
      };
    }`
  },

  // =========================================================================
  // ACT 3 - REAL SCIENCE & COSMIC WONDER [EDUCATIONAL HEART] (S10-S15)
  // =========================================================================
  S10: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.ship?.root) g.ship.root.visible = false;
      g.world.setOrbitsEnabled(true);
      g.world.setOrbitVisibility(true);
      window.__s10BaseMs = Date.now();
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sun = g.world.bodies.get('sun');
      const sat = g.world.bodies.get('saturn');
      if (!sun) return;
      const u = _cruise(f / Math.max(1, total - 1));
      // Advance real NASA JPL J2000 ephemeris smoothly across 220 simulated days so planets visibly cruise along their elliptical orbits!
      const baseMs = window.__s10BaseMs || Date.now();
      g.world.setEpochDate(new Date(baseMs + u * 220 * 86400000));
      const rSpan = sat ? Math.max(240, sat.worldPos.length()) : 260;
      const az = _lerp(0.35, 1.18, u);
      const el = _lerp(0.56, 0.72, u);
      const dist = rSpan * _lerp(1.42, 1.76, u);
      const cx = Math.cos(az) * Math.cos(el) * dist;
      const cy = Math.sin(el) * dist;
      const cz = Math.sin(az) * Math.cos(el) * dist;
      g.composer.bloomStrength = 0.78;
      window.__trailerPreRender = (sc, cam) => {
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        ${HIDE_FAR_BEACONS_JS}
        // Illuminate ALL J2000 elliptical planetary orbit tracks cleanly!
        g.world.setOrbitsEnabled(true);
        g.world.setOrbitVisibility(true);
        for (const tr of g.world.orbitRings || []) {
          if (tr) {
            tr.visible = true;
            if (tr.material?.uniforms?.uOpacity) {
              tr.material.uniforms.uOpacity.value = 0.88 * (tr.userData.opMul || 1.0);
            }
          }
        }
        cam.fov = 46;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(0, -8, 0);
        g.world.followSky(cam.position);
      };
    }`
  },

  S11: {
    stillAt: 0.50,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.openStargaze('free');
      g.StargazeMode.setBortle(1);
      g.StargazeMode.skyPhotosOn = true;
      g.StargazeMode.constLinesOn = true;
      // Wide observatory sky FOV (zoomIdx=0) frames 4-6 vivid NASA/JWST deep-sky photos + glowing constellations + observatory dome!
      g.StargazeMode.zoomIdx = 0;
      for (const n of g.StargazeMode._targetNodes || []) {
        if (n.group) n.group.visible = n.aboveHorizon;
        if (n.cardMesh) n.cardMesh.visible = n.aboveHorizon;
        if (n.haloMesh) n.haloMesh.visible = n.aboveHorizon;
      }
      const vis = (g.StargazeMode._targetNodes || []).filter(n => n.aboveHorizon && n.liveEl >= 14 && n.liveEl <= 58);
      let bestAz = 165, bestEl = 28;
      if (vis.length) {
        let bestScore = -1;
        for (const a of vis) {
          let sc0 = 0;
          for (const b of vis) {
            let da = Math.abs(a.liveAz - b.liveAz);
            if (da > 180) da = 360 - da;
            const de = Math.abs(a.liveEl - b.liveEl);
            if (Math.hypot(da, de) < 48) sc0++;
          }
          if (sc0 > bestScore) { bestScore = sc0; bestAz = a.liveAz; bestEl = a.liveEl; }
        }
      }
      window.__s11AzStart = bestAz - 24;
      window.__s11AzEnd = bestAz + 24;
      window.__s11ElStart = Math.max(15, bestEl - 8);
      window.__s11ElEnd = Math.min(48, bestEl + 10);
      g.StargazeMode.az = window.__s11AzStart;
      g.StargazeMode.el = window.__s11ElStart;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sg = g.StargazeMode;
      if (!sg) return;
      const u = _cruise(f / Math.max(1, total - 1));
      sg.skyPhotosOn = true;
      sg.constLinesOn = true;
      sg.zoomIdx = 0;
      sg.az = _lerp(window.__s11AzStart ?? 141, window.__s11AzEnd ?? 189, u);
      sg.el = _lerp(window.__s11ElStart ?? 20, window.__s11ElEnd ?? 38, u);
      if (g.composer) g.composer.bloomStrength = 0.88;
      window.__trailerPreRender = () => {
        for (const n of sg._targetNodes || []) {
          if (!n.aboveHorizon) continue;
          if (n.group) n.group.visible = true;
          if (n.cardMesh) {
            n.cardMesh.visible = true;
            n.cardMesh.scale.setScalar(Math.max(n.curScale || 1.0, 1.85));
          }
          if (n.cardMat?.uniforms?.uOpacity) n.cardMat.uniforms.uOpacity.value = Math.max(n.cardMat.uniforms.uOpacity.value, 0.96);
          if (n.haloMesh) n.haloMesh.visible = true;
          if (n.haloMat?.uniforms?.uAlpha) n.haloMat.uniforms.uAlpha.value = Math.min(n.haloMat.uniforms.uAlpha.value, 0.48);
        }
        for (const cn of sg._constNodes || []) {
          if (!cn.aboveHorizon) continue;
          for (const em of cn.edgeMeshes || []) {
            if (em.aboveHorizon && em.mat?.uniforms?.uOpacity) {
              em.mat.uniforms.uOpacity.value = 0.96;
              em.mesh.scale.x = 2.4;
              em.mesh.scale.z = 2.4;
              em.mesh.visible = true;
            }
          }
          for (const sm of cn.starMeshes || []) {
            if (sm.aboveHorizon && sm.mat?.uniforms?.uBoost) {
              sm.mat.uniforms.uBoost.value = 1.65;
            }
          }
        }
      };
    }`
  },

  // S12 is recorded as 3 clean, zero-gap sub-takes (S12a DNA, S12b Sunlit Earth/Saturn/Jupiter, S12c 93 Gly Universe)
  // joined via 2 silky 0.55s optical xfade=fade dissolves into trailer/clips/S12.mp4 (exact 627 frames / 10.450 s)!
  S12a: {
    stillAt: 0.50,
    warmupFrames: 20,
    framesOverride: 213,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicHistoryLab.openCompare('earth', 'scale');
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.style.padding = '0';
        modal.style.background = '#03060e';
        const card = modal.querySelector('.v9-modal-card, .v9-card, .v9-lab-shell') || modal.firstElementChild;
        if (card) {
          card.style.maxWidth = '100vw'; card.style.width = '100vw'; card.style.height = '100vh'; card.style.maxHeight = '100vh';
          card.style.border = 'none'; card.style.borderRadius = '0'; card.style.overflow = 'hidden'; card.style.padding = '0';
        }
        const hideSel = '.v9-modal-hdr,.v9-lab-hdr,.v9-hdr,.v9-lab-tabs,#v9-lab-worlds,.s3d-top-bar,.s3d-presets,.s3d-modes,.s3d-mode-btn,.s3d-toolbar,.s3d-hud-tl,.s3d-hud-tr,.s3d-hint-pill,.s3d-hud-br,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,[role="tablist"]';
        modal.querySelectorAll(hideSel).forEach(el => { el.style.display = 'none'; });
        const body = modal.querySelector('#v9-lab-body');
        if (body) {
          body.style.padding = '0'; body.style.height = '100vh'; body.style.overflow = 'hidden';
          Array.from(card.children).forEach(ch => { if (ch !== body && !ch.contains(body)) ch.style.display = 'none'; });
        }
        const stg = modal.querySelector('.s3d-stage, #s3d-stage');
        if (stg) { stg.style.height = '100vh'; stg.style.maxHeight = '100vh'; stg.style.borderRadius = '0'; stg.style.border = 'none'; stg.style.opacity = '1'; }
        const btnMicro = modal.querySelector('.s3d-preset-btn[data-s3d-preset="micro"]');
        if (btnMicro) btnMicro.click();
        for (const rem of ['hydrogen_atom', 'red_blood_cell', 'human', 'blue_whale', 'mount_everest']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
        const bl = modal.querySelector('.s3d-hud-bl');
        if (bl) { bl.style.transform = 'scale(1.52)'; bl.style.transformOrigin = 'bottom left'; bl.style.left = '44px'; bl.style.bottom = '36px'; }
      }
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      const modal = document.getElementById('v9-compare-modal');
      if (!s || !modal) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const dnaIt = (s.layout?.items || []).find(it => it.obj.id === 'dna_helix');
      if (dnaIt) {
        s.flight = null;
        s.curTargetKm.x = s.destTargetKm.x = dnaIt.xKm;
        s.curTargetKm.y = s.destTargetKm.y = dnaIt.yKm;
        s.curTargetKm.z = s.destTargetKm.z = dnaIt.zKm;
        const dnaLog = Math.log10(Math.max(1e-20, dnaIt.obj.diameterKm * 0.44));
        s.curLogScale = s.targetLogScale = dnaLog + _lerp(-0.10, 0.14, u);
      }
      if (f <= 2) { s.yaw = -0.26; s.pitch = 0.18; }
      s.targetYaw = _lerp(-0.26, 0.44, u);
      s.targetPitch = _lerp(0.18, 0.30, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
    }`
  },

  S12b: {
    stillAt: 0.50,
    warmupFrames: 20,
    framesOverride: 231,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicHistoryLab.openCompare('earth', 'scale');
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.style.padding = '0';
        modal.style.background = '#03060e';
        const card = modal.querySelector('.v9-modal-card, .v9-card, .v9-lab-shell') || modal.firstElementChild;
        if (card) {
          card.style.maxWidth = '100vw'; card.style.width = '100vw'; card.style.height = '100vh'; card.style.maxHeight = '100vh';
          card.style.border = 'none'; card.style.borderRadius = '0'; card.style.overflow = 'hidden'; card.style.padding = '0';
        }
        const hideSel = '.v9-modal-hdr,.v9-lab-hdr,.v9-hdr,.v9-lab-tabs,#v9-lab-worlds,.s3d-top-bar,.s3d-presets,.s3d-modes,.s3d-mode-btn,.s3d-toolbar,.s3d-hud-tl,.s3d-hud-tr,.s3d-hint-pill,.s3d-hud-br,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,[role="tablist"]';
        modal.querySelectorAll(hideSel).forEach(el => { el.style.display = 'none'; });
        const body = modal.querySelector('#v9-lab-body');
        if (body) {
          body.style.padding = '0'; body.style.height = '100vh'; body.style.overflow = 'hidden';
          Array.from(card.children).forEach(ch => { if (ch !== body && !ch.contains(body)) ch.style.display = 'none'; });
        }
        const stg = modal.querySelector('.s3d-stage, #s3d-stage');
        if (stg) { stg.style.height = '100vh'; stg.style.maxHeight = '100vh'; stg.style.borderRadius = '0'; stg.style.border = 'none'; stg.style.opacity = '1'; }
        // Clean 3-world iconic scale comparison: Bright sunlit Earth vs Ringed Saturn vs Colossal Jupiter (Uranus removed so Earth shines 100% clear & unobstructed!)
        const btnPlanets = modal.querySelector('.s3d-preset-btn[data-s3d-preset="planets"]');
        if (btnPlanets) btnPlanets.click();
        for (const rem of ['mercury', 'mars', 'venus', 'uranus', 'neptune']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
        const bl = modal.querySelector('.s3d-hud-bl');
        if (bl) { bl.style.transform = 'scale(1.52)'; bl.style.transformOrigin = 'bottom left'; bl.style.left = '44px'; bl.style.bottom = '36px'; }
      }
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      const modal = document.getElementById('v9-compare-modal');
      if (!s || !modal) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const items = s.layout?.items || [];
      if (items.length === 3 && !s.layout.__v2EarthSpace) {
        s.layout.__v2EarthSpace = true;
        // Separate sunlit Earth generously left of Saturn's rings so Earth + label stand crystal clear!
        items[0].xKm -= 32000;
        items[1].xKm += 12000;
        items[2].xKm += 28000;
        s.flight = null;
        s.curTargetKm.x = s.destTargetKm.x = (items[0].xKm + items[2].xKm) * 0.5 + 8000;
        s.curTargetKm.y = s.destTargetKm.y = items[1].yKm * 0.72;
        s.curTargetKm.z = s.destTargetKm.z = 0;
        s.curLogScale = s.targetLogScale = 4.92;
        s.yaw = -0.14; s.pitch = 0.20;
      }
      // Studio frontal sun lighting + radiant Blue Marble luminance lift so Earth gleams brightly beside ringed Saturn & Jupiter!
      for (const [id, ent] of s.entries || []) {
        if (ent?.mainMat?.uniforms?.uSunDir) ent.mainMat.uniforms.uSunDir.value.set(0.08, 0.28, 0.96).normalize();
        if (id === 'earth' && ent?.mainMat && !ent.mainMat.userData?.__v2BrightEarthS12) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v2BrightEarthS12: true });
          ent.mainMat.fragmentShader = ent.mainMat.fragmentShader
            .replace('vec3 texCol = texture2D(uMap, vUv).rgb;', 'vec3 texCol = pow(max(texture2D(uMap, vUv).rgb, vec3(0.002)), vec3(0.56)) * 1.68 + vec3(0.04, 0.11, 0.22);')
            .replace('float wrap = 0.24 + 0.86 * pow(ndl, 0.85);', 'float wrap = 0.52 + 0.76 * pow(ndl, 0.65);');
          ent.mainMat.needsUpdate = true;
        }
        if (id === 'earth' && f <= 2 && ent?.bodyHolder) ent.bodyHolder.rotation.y = 2.65;
      }
      s.flight = null;
      s.curLogScale = s.targetLogScale = _lerp(4.92, 4.78, u);
      s.targetYaw = _lerp(-0.14, 0.24, u);
      s.targetPitch = _lerp(0.20, 0.28, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
    }`
  },

  S12c: {
    stillAt: 0.55,
    warmupFrames: 20,
    framesOverride: 249,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicHistoryLab.openCompare('earth', 'scale');
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.style.padding = '0';
        modal.style.background = '#03060e';
        const card = modal.querySelector('.v9-modal-card, .v9-card, .v9-lab-shell') || modal.firstElementChild;
        if (card) {
          card.style.maxWidth = '100vw'; card.style.width = '100vw'; card.style.height = '100vh'; card.style.maxHeight = '100vh';
          card.style.border = 'none'; card.style.borderRadius = '0'; card.style.overflow = 'hidden'; card.style.padding = '0';
        }
        const hideSel = '.v9-modal-hdr,.v9-lab-hdr,.v9-hdr,.v9-lab-tabs,#v9-lab-worlds,.s3d-top-bar,.s3d-presets,.s3d-modes,.s3d-mode-btn,.s3d-toolbar,.s3d-hud-tl,.s3d-hud-tr,.s3d-hint-pill,.s3d-hud-br,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,[role="tablist"]';
        modal.querySelectorAll(hideSel).forEach(el => { el.style.display = 'none'; });
        const body = modal.querySelector('#v9-lab-body');
        if (body) {
          body.style.padding = '0'; body.style.height = '100vh'; body.style.overflow = 'hidden';
          Array.from(card.children).forEach(ch => { if (ch !== body && !ch.contains(body)) ch.style.display = 'none'; });
        }
        const stg = modal.querySelector('.s3d-stage, #s3d-stage');
        if (stg) { stg.style.height = '100vh'; stg.style.maxHeight = '100vh'; stg.style.borderRadius = '0'; stg.style.border = 'none'; stg.style.opacity = '1'; }
        const btnUniv = modal.querySelector('.s3d-preset-btn[data-s3d-preset="universe"]');
        if (btnUniv) btnUniv.click();
        for (const rem of ['earth', 'pillars_creation', 'omega_centauri']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
        const bl = modal.querySelector('.s3d-hud-bl');
        if (bl) { bl.style.transform = 'scale(1.52)'; bl.style.transformOrigin = 'bottom left'; bl.style.left = '44px'; bl.style.bottom = '36px'; }
      }
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      const modal = document.getElementById('v9-compare-modal');
      if (!s || !modal) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const univIt = (s.layout?.items || []).find(it => it.obj.id === 'observable_universe');
      if (univIt) {
        s.flight = null;
        s.curTargetKm.x = s.destTargetKm.x = univIt.xKm * 0.85;
        s.curTargetKm.y = s.destTargetKm.y = univIt.yKm;
        s.curTargetKm.z = s.destTargetKm.z = univIt.zKm;
        s.curLogScale = s.targetLogScale = _lerp(23.62, 23.44, u);
      }
      if (f <= 2) { s.yaw = -0.22; s.pitch = 0.18; }
      s.targetYaw = _lerp(-0.22, 0.36, u);
      s.targetPitch = _lerp(0.18, 0.28, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
    }`
  },

  S13: {
    stillAt: 0.50,
    warmupFrames: 20,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicHistoryLab.openCompare('earth', 'scale');
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.style.padding = '0';
        modal.style.background = '#03060e';
        const card = modal.querySelector('.v9-modal-card, .v9-card, .v9-lab-shell') || modal.firstElementChild;
        if (card) {
          card.style.maxWidth = '100vw';
          card.style.width = '100vw';
          card.style.height = '100vh';
          card.style.maxHeight = '100vh';
          card.style.border = 'none';
          card.style.borderRadius = '0';
          card.style.overflow = 'hidden';
          card.style.padding = '0';
        }
        const hideSel = '.v9-modal-hdr,.v9-lab-hdr,.v9-hdr,.v9-lab-tabs,#v9-lab-worlds,.s3d-top-bar,.s3d-presets,.s3d-modes,.s3d-mode-btn,.s3d-toolbar,.s3d-hud-tl,.s3d-hud-tr,.s3d-hint-pill,.s3d-hud-br,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,[role="tablist"]';
        modal.querySelectorAll(hideSel).forEach(el => { el.style.display = 'none'; });
        const body = modal.querySelector('#v9-lab-body');
        if (body) {
          body.style.padding = '0';
          body.style.height = '100vh';
          body.style.overflow = 'hidden';
          Array.from(card.children).forEach(ch => { if (ch !== body && !ch.contains(body)) ch.style.display = 'none'; });
        }
        const stg = modal.querySelector('.s3d-stage, #s3d-stage');
        if (stg) { stg.style.height = '100vh'; stg.style.maxHeight = '100vh'; stg.style.borderRadius = '0'; stg.style.border = 'none'; stg.style.opacity = '1'; }
        // Select Rocky Worlds preset and trim to ONLY Mars (3.72 m/s^2, 7.33s) vs Sunlit Blue Marble Earth (9.81 m/s^2, 4.52s)!
        const btnRocky = modal.querySelector('.s3d-preset-btn[data-s3d-preset="rocky"]');
        if (btnRocky) btnRocky.click();
        for (const rem of ['mercury', 'venus', 'moon']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
        const bl = modal.querySelector('.s3d-hud-bl');
        if (bl) { bl.style.transform = 'scale(1.42)'; bl.style.transformOrigin = 'bottom left'; bl.style.left = '44px'; bl.style.bottom = '36px'; }
      }
      window.CosmicHistoryLab.scaleSandbox.toggleGravityDrop(true);
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      if (!s) return;
      const u = _cruise(f / Math.max(1, total - 1));
      // Start drop at tSim=0.72s on frame 0 (balls at 97% height) so Earth lands at 3.80s AND Mars lands at 6.61s (0.89s cleanly BEFORE the S13->S14 dissolve)!
      if (s.dropState && f <= 2) s.dropState.tSim = 0.72;
      // Consistent frontal studio lighting on BOTH Earth and Mars:
      // - Radiant Blue Marble Earth (Africa, Arabia, India, Asia, Australia, luminous oceans)
      // - High-detail procedural NASA-grade Mars (rust plateaus, basalt basins, Valles Marineris canyon, impact craters & crisp white polar ice caps!)
      for (const [id, ent] of s.entries || []) {
        if (ent?.mainMat?.uniforms?.uSunDir) ent.mainMat.uniforms.uSunDir.value.set(0.08, 0.28, 0.96).normalize();
        if (id === 'earth' && ent?.mainMat && !ent.mainMat.userData?.__v2BrightEarth) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v2BrightEarth: true });
          ent.mainMat.fragmentShader = ent.mainMat.fragmentShader
            .replace('vec3 texCol = texture2D(uMap, vUv).rgb;', 'vec3 texCol = pow(max(texture2D(uMap, vUv).rgb, vec3(0.002)), vec3(0.60)) * 1.55 + vec3(0.02, 0.06, 0.13);')
            .replace('float wrap = 0.24 + 0.86 * pow(ndl, 0.85);', 'float wrap = 0.44 + 0.78 * pow(ndl, 0.68);');
          ent.mainMat.needsUpdate = true;
        }
        if (id === 'mars' && ent?.mainMat && !ent.mainMat.userData?.__v2TexturedMars) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v2TexturedMars: true });
          ent.mainMat.fragmentShader = \`
            uniform vec3 uSunDir; uniform vec3 uRimColor; uniform float uOpacity; uniform float uHolo; uniform float uSelected;
            varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorldPos;
            float mh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123); }
            float mn3(vec3 p){
              vec3 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(mh3(i), mh3(i + vec3(1,0,0)), f.x), mix(mh3(i + vec3(0,1,0)), mh3(i + vec3(1,1,0)), f.x), f.y),
                mix(mix(mh3(i + vec3(0,0,1)), mh3(i + vec3(1,0,1)), f.x), mix(mh3(i + vec3(0,1,1)), mh3(i + vec3(1,1,1)), f.x), f.y),
                f.z);
            }
            float mfbm3(vec3 p){
              float v = 0.0, a = 0.5;
              for (int k = 0; k < 5; k++) { v += a * mn3(p); p = p * 2.03 + vec3(1.7, -2.3, 1.1); a *= 0.5; }
              return v;
            }
            void main() {
              vec3 N = normalize(vNormal);
              vec3 V = normalize(cameraPosition - vWorldPos);
              // True isotropic 3D unit-sphere coordinates (zero seam, zero pole pinch, zero shear!)
              float lon = vUv.x * 6.2831853;
              float lat = (vUv.y - 0.5) * 3.14159265;
              vec3 sp = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
              float nBig = mfbm3(sp * 2.4 + vec3(0.4, 0.2, 0.9));
              float nMid = mfbm3(sp * 6.2 + vec3(-1.4, 2.1, 0.7));
              float nFine = mfbm3(sp * 17.0 + vec3(3.1, -1.8, 2.4));
              // Dark basaltic maria (Syrtis Major / Acidalia), rust-ochre plains, dusty highlands
              vec3 darkBasalt = vec3(0.38, 0.16, 0.09);
              vec3 rustMid = vec3(0.76, 0.34, 0.16);
              vec3 ochreHigh = vec3(0.93, 0.56, 0.31);
              vec3 albedo = mix(darkBasalt, rustMid, smoothstep(0.34, 0.60, nBig));
              albedo = mix(albedo, ochreHigh, smoothstep(0.46, 0.76, nMid * 0.62 + nBig * 0.38));
              // Valles Marineris equatorial rift canyon scar + volcanic caldera relief
              float rift = exp(-pow((lat + 0.12 - 0.05 * sin(lon * 3.0)) * 16.0, 2.0)) * smoothstep(0.15, 0.72, cos(lon - 1.15));
              albedo = mix(albedo, vec3(0.24, 0.09, 0.05), rift * 0.64);
              albedo *= (0.84 + 0.32 * nFine);
              // Crisp white north & south CO2 polar ice caps with ragged organic edge
              float polar = smoothstep(0.84, 0.93, abs(sp.y) + (nMid - 0.5) * 0.11);
              albedo = mix(albedo, vec3(0.95, 0.93, 0.90), polar * 0.90);
              // Exact same frontal lighting model as Earth so both worlds share 100% consistent illumination!
              float ndl = max(dot(N, uSunDir), 0.0);
              float wrap = 0.44 + 0.78 * pow(ndl, 0.68);
              float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);
              vec3 col = albedo * wrap + vec3(0.98, 0.62, 0.38) * fres * 0.34;
              gl_FragColor = vec4(col, uOpacity);
            }\`;
          ent.mainMat.needsUpdate = true;
        }
        if (id === 'earth' && f <= 2 && ent?.bodyHolder) ent.bodyHolder.rotation.y = 2.65;
      }
      const items = s.layout?.items || [];
      if (items.length === 2 && !s.layout.__v2Spaced) {
        s.layout.__v2Spaced = true;
        items[0].xKm -= 6400;
        items[1].xKm += 1800;
        s.flight = null;
        s.curTargetKm.x = s.destTargetKm.x = (items[0].xKm + items[1].xKm) * 0.5 + 1400;
        s.curTargetKm.y = s.destTargetKm.y = items[1].yKm * 0.72;
        s.curTargetKm.z = s.destTargetKm.z = 0;
        s.curLogScale = s.targetLogScale = 3.84;
        s.yaw = s.targetYaw = -0.22;
        s.pitch = s.targetPitch = 0.16;
      }
      s.targetYaw = _lerp(-0.22, 0.10, u);
      s.targetPitch = _lerp(0.16, 0.27, u);
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => {
          el.style.display = 'none';
        });
      }
      const dp = document.getElementById('s3d-drop-pill');
      if (dp) { dp.style.transform = 'scale(1.75)'; dp.style.transformOrigin = 'top right'; dp.style.top = '32px'; dp.style.right = '42px'; }
    }`
  },

  S14: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const titanBase = { bodyId: 'titan', mission: { bodyId: 'titan', name: 'Titan', word: 'TITAN', landmark: 'Kraken Mare' } };
      g.enterPlanetSurface(titanBase);
      g.surface?.setSkyTime?.('day', { instant: true });
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const st = surf._planetModState;
      const cx = _lerp(-12.0, -4.6, u);
      const cz = _lerp(-7.8, -11.8, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 3.8, _lerp(6.4, 7.5, u));
      const dx = _lerp(4.2, -3.8, u);
      const dz = _lerp(-22.0, -24.8, u);
      const dy = 6.9 + Math.sin(u * Math.PI) * 0.9;
      const lx = _lerp(1.4, -2.0, u);
      const ly = _lerp(4.4, 5.0, u);
      const lz = -24.0;
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && obj !== surf.skyDome && obj !== surf.terrainMesh && obj.material !== st?.krakenMat && obj.material !== surf.horizonMat) {
            let keep = false, p = obj;
            while (p) { if (p === st?.dragonfly?.root) { keep = true; break; } p = p.parent; }
            if (!keep) {
              const gt = obj.geometry?.type || '';
              if (gt === 'CylinderGeometry' || gt === 'TorusGeometry' || gt === 'RingGeometry' || gt === 'PlaneGeometry' || gt === 'SphereGeometry' || gt === 'BoxGeometry' || gt === 'ConeGeometry') {
                obj.visible = false;
              }
            }
          }
        });
        if (st?.dragonfly?.root) {
          st.dragonfly.root.visible = true;
          st.dragonfly.root.position.set(dx, dy, dz);
          st.dragonfly.root.rotation.set(0.06, Math.atan2(-7.8, -2.8), -0.05);
          st.dragonfly.root.scale.setScalar(2.05);
          if (st.dragonfly.scanMat) st.dragonfly.scanMat.opacity = 0.22;
        }
        cam.fov = 46;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(lx, ly, lz);
      };
    }`
  },

  S15: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const encBase = { bodyId: 'enceladus', mission: { bodyId: 'enceladus', name: 'Enceladus', word: 'ENCELADUS', landmark: 'Tiger Stripes' } };
      g.enterPlanetSurface(encBase);
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const cx = _lerp(-10, 9, u);
      const cz = _lerp(6, -5, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 2.6, _lerp(4.0, 9.6, u));
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        const st = surf._planetModState;
        if (st?.cassini?.scanRing) st.cassini.scanRing.visible = false;
        if (st?.cassini?.root) {
          st.cassini.root.position.set(_lerp(18, 12, u), _lerp(16.5, 19.5, u), _lerp(-18, -22, u));
          st.cassini.root.scale.setScalar(1.25);
        }
        for (const sr of st?.sonarRings || []) { if (sr.mesh) sr.mesh.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && obj.geometry?.type === 'TorusGeometry') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'OctahedronGeometry' || obj.geometry?.type === 'CylinderGeometry')) {
            let inCassini = false, p = obj;
            while (p) { if (p === st?.cassini?.root) { inCassini = true; break; } p = p.parent; }
            if (!inCassini) {
              obj.geometry.computeBoundingSphere?.();
              if ((obj.geometry.boundingSphere?.radius || 0) < 2.2) obj.visible = false;
            }
          }
          if (obj.isMesh && obj.geometry?.type === 'RingGeometry') {
            obj.geometry.computeBoundingSphere?.();
            if ((obj.geometry.boundingSphere?.radius || 0) < 30) obj.visible = false;
          }
        });
        cam.fov = 52;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(0, 12, u), _lerp(4.5, 22.0, u), _lerp(-26, -38, u));
      };
    }`
  },

  // =========================================================================
  // ACT 4 - FULL ODYSSEY BREADTH, INTERSTELLAR ZOOM & ECLIPSE CLIMAX (S16-S27)
  // =========================================================================
  S16: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const marsBase = { bodyId: 'mars', mission: { bodyId: 'mars', name: 'Mars', word: 'MARS', landmark: 'Kodiak Butte' } };
      g.enterPlanetSurface(marsBase);
      if (g.surface && !g.surface.rover?.active) g.triggerRover();
      g.surface?.setSkyTime?.('day', { instant: true });
      if (g.surface) g.surface.pos.set(-6, g.surface.getHeight(-6, -2), -2);
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const rawU = f / Math.max(1, total - 1);
      const u = _cruise(rawU);
      const rx = _lerp(-6, 19, u) + Math.sin(rawU * Math.PI) * 3.8;
      const rz = _lerp(-2, -25, u);
      const ry = surf.getHeight(rx, rz);
      const nx = _lerp(-6, 19, Math.min(1, u + 0.02)) + Math.sin(Math.min(1, rawU + 0.02) * Math.PI) * 3.8;
      const nz = _lerp(-2, -25, Math.min(1, u + 0.02));
      const hdg = Math.atan2(nx - rx, nz - rz);
      surf.pos.set(rx, ry, rz);
      surf.vel.set((nx - rx) * 45, 0, (nz - rz) * 45);
      if (surf.rover) {
        surf.rover.active = true;
        surf.rover.heading = hdg;
        surf.rover.driftCharge = rawU < 0.55 ? _lerp(0.35, 1.0, rawU / 0.55) : 1.0;
        surf.rover.driftStage = rawU < 0.45 ? 1 : 2;
        surf.rover.driftSurgeT = rawU >= 0.50 ? 2.5 : 0;
        if (surf.rover.model?.root) {
          surf.rover.model.root.position.set(rx, ry + 0.42, rz);
          surf.rover.model.root.rotation.set(0, hdg + 0.24 * Math.sin(rawU * Math.PI), -0.14 * Math.sin(rawU * Math.PI));
        }
      }
      window.__trailerPreRender = (sc, cam) => {
        if (surf.companion) surf.companion.visible = false;
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        if (surf._planetModState?.ingenuity?.root) surf._planetModState.ingenuity.root.visible = false;
        for (const s of surf.samples || []) { if (s.mesh) s.mesh.visible = false; }
        for (const site of surf._sampleSites || []) { if (site.ring) site.ring.visible = false; if (site.plume) site.plume.visible = false; }
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if ((obj.isMesh || obj.isInstancedMesh) && obj !== surf.skyDome && obj !== surf.terrainMesh) {
            let inRover = false, p = obj;
            while (p) { if (p === surf.rover?.model?.root) { inRover = true; break; } p = p.parent; }
            if (!inRover && obj !== surf.horizonMesh && obj !== surf.mountainRing) {
              obj.geometry?.computeBoundingSphere?.();
              const rad = (obj.geometry?.boundingSphere?.radius || 0) * Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
              if (rad < 80) obj.visible = false;
            }
          }
        });
        cam.fov = _lerp(56, 62, u);
        cam.updateProjectionMatrix();
        const fwdX = Math.sin(hdg), fwdZ = Math.cos(hdg);
        const sideX = -fwdZ, sideZ = fwdX;
        const cx = rx - fwdX * 8.2 + sideX * 2.4;
        const cz = rz - fwdZ * 8.2 + sideZ * 2.4;
        // Sample intermediate dune crests along camera->rover sightline so NO foreground dune EVER partially blocks the rover!
        const crestH = Math.max(
          surf.getHeight(cx, cz),
          surf.getHeight((cx + rx) * 0.5, (cz + rz) * 0.5),
          surf.getHeight(cx * 0.35 + rx * 0.65, cz * 0.35 + rz * 0.65)
        );
        const cy = Math.max(crestH + 5.2, ry + 4.8);
        cam.position.set(cx, cy, cz);
        cam.lookAt(rx + fwdX * 4.8, ry + 1.2, rz + fwdZ * 4.8);
      };
    }`
  },

  S17: {
    stillAt: 0.50,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const marsBase = { bodyId: 'mars', mission: { bodyId: 'mars', name: 'Mars', word: 'MARS', landmark: 'Valles Marineris' } };
      g.enterPlanetSurface(marsBase);
      g.surface?.setSkyTime?.('dusk', { instant: true });
      if (g.surface?.rover?.active) g.triggerRover();
      if (g.surface) {
        g.surface._jetGliderActive = true;
        if (g.surface.companion) g.surface.companion.visible = false;
        const gw0 = g.surface.astronaut?.root?.userData?.gliderWings || g.surface.astronaut?.userData?.gliderWings;
        if (gw0) {
          gw0.visible = true;
          gw0.userData?.setDeploy?.(1.0);
          gw0.scale.setScalar(1.56);
        }
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const sd = surf.sunDir ? surf.sunDir.clone().setY(0).normalize() : new THREE.Vector3(0.55, 0, -0.83).normalize();
      const startX = -22, startZ = -18;
      const ax = startX + sd.x * _lerp(0, 108, u);
      const az = startZ + sd.z * _lerp(0, 108, u);
      const gnd = surf.getHeight(ax, az);
      const ay = gnd + _lerp(11.6, 8.2, u);
      surf.pos.set(ax, ay, az);
      surf.grounded = false;
      surf.airT = 1.2;
      surf.velY = -1.6;
      surf.vel.set(sd.x * 28.0, 0, sd.z * 28.0);
      surf._jetGliderActive = true;
      const gw = surf.astronaut?.root?.userData?.gliderWings || surf.astronaut?.userData?.gliderWings;
      const yaw = Math.atan2(sd.x, sd.z);
      const right = new THREE.Vector3(-sd.z, 0, sd.x);
      const bankRoll = _lerp(-0.32, 0.26, u);
      const divePitch = _lerp(1.36, 1.46, u);
      const camAng = _lerp(-0.44, 0.30, u);
      const camDist = _lerp(6.4, 4.5, u);
      const camOffX = (right.x * Math.cos(camAng) + sd.x * Math.sin(camAng)) * camDist;
      const camOffZ = (right.z * Math.cos(camAng) + sd.z * Math.sin(camAng)) * camDist;
      const camOffY = _lerp(1.55, 0.90, u);
      window.__trailerPreRender = (sc, cam) => {
        if (gw) {
          gw.visible = true;
          gw.userData?.setDeploy?.(1.0);
          gw.scale.setScalar(1.58);
          gw.traverse(ch => { if (ch.isMesh && ch.material) ch.material.side = 2; });
        }
        if (surf.astronaut?.root) {
          surf.astronaut.root.position.set(ax, ay, az);
          surf.astronaut.root.rotation.order = 'YXZ';
          surf.astronaut.root.rotation.set(divePitch, yaw + _lerp(-0.08, 0.08, u), bankRoll);
        }
        if (surf.companion) surf.companion.visible = false;
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        if (surf.phobos) surf.phobos.visible = false;
        if (surf._planetModState?.ingenuity?.root) surf._planetModState.ingenuity.root.visible = false;
        if (surf._surveyRoute?.group) surf._surveyRoute.group.visible = false;
        for (const s of surf.samples || []) { if (s.mesh) s.mesh.visible = false; }
        for (const site of surf._sampleSites || []) { if (site.ring) site.ring.visible = false; if (site.plume) site.plume.visible = false; }
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const sr of surf._stormRings || []) { if (sr.group) sr.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        if (surf.skyMat?.uniforms) {
          if (surf.skyMat.uniforms.uTop?.value?.setHex) surf.skyMat.uniforms.uTop.value.setHex(0x162a4c);
          if (surf.skyMat.uniforms.uHoriz?.value?.setHex) surf.skyMat.uniforms.uHoriz.value.setHex(0x4b7ea8);
          if (surf.skyMat.uniforms.uSunGlow?.value?.setHex) surf.skyMat.uniforms.uSunGlow.value.setHex(0x88cfff);
        }
        if (surf.scene.fog?.color) surf.scene.fog.color.setHex(0x4c7194);
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if ((obj.isMesh || obj.isInstancedMesh || obj.isLine || obj.isLineLoop) && obj !== surf.skyDome && obj !== surf.terrainMesh) {
            let inAstro = false, p = obj;
            while (p) { if (p === surf.astronaut?.root) { inAstro = true; break; } p = p.parent; }
            if (!inAstro) {
              const gt = obj.geometry?.type || '';
              if (obj.isLine || obj.isLineLoop || gt === 'TorusGeometry' || gt === 'RingGeometry' || gt === 'BoxGeometry' || gt === 'CylinderGeometry') obj.visible = false;
              const wp = new THREE.Vector3(); obj.getWorldPosition(wp);
              if (wp.y > surf.getHeight(wp.x, wp.z) + 2.5 && !obj.isPoints) obj.visible = false;
              if (gt === 'DodecahedronGeometry' || gt === 'IcosahedronGeometry' || gt === 'ConeGeometry' || gt === 'LatheGeometry') {
                if (!obj.isInstancedMesh && wp.distanceTo(surf.pos) < 12) obj.visible = false;
              }
            }
          }
        });
        cam.fov = _lerp(52, 46, u);
        cam.updateProjectionMatrix();
        cam.position.set(ax + camOffX, ay + camOffY, az + camOffZ);
        cam.lookAt(ax + sd.x * _lerp(3.2, 1.8, u), ay - 0.35, az + sd.z * _lerp(3.2, 1.8, u));
      };
    }`
  },

  S18: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const ioBase = { bodyId: 'io', mission: { bodyId: 'io', name: 'Io', word: 'IO', landmark: 'Loki Patera' } };
      g.enterPlanetSurface(ioBase);
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const cx = _lerp(13, 21, u);
      const cz = _lerp(10, 2, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 9.5, _lerp(12.5, 17.5, u));
      window.__trailerPreRender = (sc, cam) => {
        if (surf.hemi) {
          surf.hemi.intensity = 2.8;
          if (surf.hemi.color?.setHex) surf.hemi.color.setHex(0xffd88c);
          if (surf.hemi.groundColor?.setHex) surf.hemi.groundColor.setHex(0x8a5818);
        }
        if (surf.scene.fog?.color) surf.scene.fog.color.setHex(0x523610);
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'TorusGeometry' || obj.geometry?.type === 'RingGeometry')) obj.visible = false;
          if (obj.isMesh && obj.material === surf.horizonMat) obj.visible = false;
          if (obj.isInstancedMesh) {
            const uu = obj.material?.uniforms;
            const c = uu?.uColor?.value || uu?.uBase?.value || uu?.uTint?.value || obj.material?.color;
            const lum = c ? (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) : 0.0;
            if (lum < 0.35) obj.visible = false;
          }
          if (obj.isMesh && !obj.isInstancedMesh && obj !== surf.skyDome && obj !== surf.terrainMesh) {
            const c = obj.material?.color || obj.material?.uniforms?.uColor?.value;
            if (c) {
              const lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
              if (lum < 0.18 && !obj.material.map) {
                if (obj.material.color) obj.material.color.setRGB(0.52, 0.34, 0.12);
                else obj.visible = false;
              }
            }
          }
        });
        cam.fov = 50;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(28, 22, u), _lerp(5.5, 17.5, u), _lerp(-14, -36, u));
      };
    }`
  },

  S19: {
    stillAt: 0.65,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      window.SeamlessCosmicZoom.enter(0.14);
      window.SeamlessCosmicZoom.scale = 0.14;
      window.SeamlessCosmicZoom.targetScale = 0.14;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const scz = window.SeamlessCosmicZoom;
      const g = window.__cosmicGame;
      if (!scz) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const s = _lerp(0.14, 0.54, u);
      scz.scale = s;
      scz.targetScale = s;
      g.G.camAz = _lerp(0.18, 0.86, u);
      g.G.camEl = _lerp(0.32, 0.46, u);
      window.__trailerPreRender = () => {
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (scz._layers) {
          if (scz._layers.ringMat1) scz._layers.ringMat1.opacity = 0;
          if (scz._layers.ringMat2) scz._layers.ringMat2.opacity = 0;
          if (scz._layers.solRingMat) scz._layers.solRingMat.opacity = 0;
        }
        scz._cosmicGroup?.traverse?.(o => {
          if (o.isMesh && (o.geometry?.type === 'RingGeometry' || o.geometry?.type === 'TorusGeometry')) o.visible = false;
        });
      };
    }`
  },

  // S20a + S20b: Seamless optical cross-dissolve from Barred-Spiral Milky Way -> Tilted Hubble Andromeda M31!
  // Zero mid-shot flash sprite (no luminance spike); stitched with 0.65s (39f) xfade=fade -> exact 413 frames (6.883 s)!
  S20a: {
    stillAt: 0.55,
    framesOverride: 204,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      window.SeamlessCosmicZoom.enter(0.75);
      window.SeamlessCosmicZoom.scale = 0.75;
      window.SeamlessCosmicZoom.targetScale = 0.75;
      if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
      if (window.__s18M31Flash) window.__s18M31Flash.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const scz = window.SeamlessCosmicZoom;
      const lu = _cruise(f / Math.max(1, total - 1));
      if (scz) {
        const s = _lerp(0.75, 0.89, lu);
        scz.scale = s;
        scz.targetScale = s;
      }
      g.composer.bloomStrength = 0.62;
      g.composer.flash = 0;
      g.G.camAz = _lerp(0.78, 1.44, lu);
      g.G.camEl = _lerp(0.50, 0.64, lu);
      window.__trailerPreRender = (sc, cam) => {
        if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
        if (window.__s18M31Flash) window.__s18M31Flash.visible = false;
        if (scz?._layers) {
          if (scz._layers.ringMat1) scz._layers.ringMat1.opacity = 0;
          if (scz._layers.ringMat2) scz._layers.ringMat2.opacity = 0;
          if (scz._layers.solRingMat) scz._layers.solRingMat.opacity = 0;
          if (scz._layers.mwCoreMat) scz._layers.mwCoreMat.opacity = 0.25;
          if (scz._layers.mwMat?.uniforms?.uOpacity) scz._layers.mwMat.uniforms.uOpacity.value = 1.0;
          if (!window.__mwSpiralDisc && scz._layers.mwDisc && g.world.sunCorona) {
            const mat = g.world.sunCorona.material.clone();
            mat.uniforms = { uTime: { value: 0 } };
            mat.blending = 1;
            mat.transparent = true;
            mat.depthWrite = false;
            mat.depthTest = true;
            mat.side = 2;
            mat.vertexShader = \`
              varying vec2 vUv;
              void main() {
                vUv = uv - 0.5;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }\`;
            mat.fragmentShader = \`
              varying vec2 vUv;
              float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
              float n2(vec2 p){
                vec2 i = floor(p), f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                           mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
              }
              float fbm(vec2 p){
                float v = 0.0, a = 0.5;
                for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.05 + vec2(1.7, -1.1); a *= 0.5; }
                return v;
              }
              void main() {
                vec2 p = vUv * 2.0;
                float r = length(p);
                if (r > 0.99) discard;
                float ang = atan(p.y, p.x);
                vec2 av = vec2(cos(ang), sin(ang));
                vec2 pb = vec2(p.x * 0.68 + p.y * 0.36, -p.x * 0.36 + p.y * 0.68);
                float bar = exp(-(pb.x * pb.x * 9.0 + pb.y * pb.y * 42.0)) * 0.85;
                float twist = log(max(r, 0.025)) * 4.4;
                float a2 = 0.5 + 0.5 * cos(2.0 * ang - twist);
                float a4 = 0.5 + 0.5 * cos(4.0 * ang - twist * 1.08 + 0.8);
                float clouds = fbm(p * 8.5 + av * 1.4);
                float dust = clamp(pow(0.5 + 0.5 * cos(2.0 * ang - twist + 1.05), 2.0) * smoothstep(0.08, 0.24, r) * (0.4 + 0.8 * fbm(p * 11.0 + av)), 0.0, 0.80);
                float arms = (pow(a2, 2.0) * 0.85 + pow(a4, 2.4) * 0.62 + 0.14) * smoothstep(0.06, 0.22, r) * exp(-r * 1.35);
                float h2k = pow(fbm(p * 18.0 + 2.1), 4.0) * arms * 2.4;
                vec3 armCol = mix(vec3(0.95, 0.78, 0.52), vec3(0.46, 0.76, 1.0), smoothstep(0.18, 0.62, r));
                vec3 col = vec3(1.0, 0.90, 0.64) * bar
                         + armCol * arms * (0.48 + 0.85 * clouds)
                         + vec3(0.98, 0.42, 0.68) * h2k;
                col = mix(col, vec3(0.07, 0.04, 0.03), dust * 0.74);
                col = col / (vec3(1.0) + col * 0.32);
                float alpha = clamp((bar + arms * 1.25 + h2k) * smoothstep(0.98, 0.44, r), 0.0, 0.92);
                gl_FragColor = vec4(col, alpha);
              }\`;
            mat.needsUpdate = true;
            const md = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
            md.rotation.x = -Math.PI * 0.5;
            md.scale.set(27000, 27000, 1);
            md.renderOrder = 3;
            scz._layers.mwDisc.add(md);
            window.__mwSpiralDisc = md;
          }
          if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = true;
        }
        scz?._cosmicGroup?.traverse?.(o => {
          if (o.isMesh && (o.geometry?.type === 'RingGeometry' || o.geometry?.type === 'TorusGeometry')) o.visible = false;
        });
      };
    }`
  },

  S20b: {
    stillAt: 0.58,
    framesOverride: 248,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = false;
      if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
      if (window.__s18M31Flash) window.__s18M31Flash.visible = false;
      g.galaxyExplorer.open('wonders', 'andromeda');
      g.galaxyExplorer.camAz = 0.20;
      g.galaxyExplorer.camEl = 0.48;
      g.galaxyExplorer.camDist = 25.0;
      window.__m31SpiralDisc = null;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const lu = _cruise(f / Math.max(1, total - 1));
      g.composer.flash = 0;
      g.composer.bloomStrength = 0.42;
      g.galaxyExplorer.camAz = _lerp(0.20, 0.82, lu);
      g.galaxyExplorer.camEl = _lerp(0.48, 0.32, lu);
      g.galaxyExplorer.camDist = _lerp(25.0, 17.5, lu);
      if (g.galaxyExplorer.scene) {
        if (window.__s18M31Flash) window.__s18M31Flash.visible = false;
        g.galaxyExplorer.scene.traverse(obj => {
          if (obj.isSprite) obj.visible = false;
          if (obj.isPoints && obj.material) {
            if (typeof obj.material.size === 'number') obj.material.size = Math.min(obj.material.size, 0.24);
            obj.material.opacity = 0.65;
          }
        });
        if (!window.__m31SpiralDisc && g.world.sunCorona) {
          const mat = g.world.sunCorona.material.clone();
          mat.uniforms = { uTime: { value: 0 } };
          mat.blending = 1;
          mat.transparent = true;
          mat.depthWrite = false;
          mat.depthTest = true;
          mat.side = 2;
          mat.vertexShader = \`
            varying vec2 vUv;
            void main() {
              vUv = uv - 0.5;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }\`;
          mat.fragmentShader = \`
            uniform float uTime;
            varying vec2 vUv;
            float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n2(vec2 p){
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                         mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float fbm(vec2 p){
              float v = 0.0, a = 0.5;
              for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.06 + vec2(1.3, -0.9); a *= 0.5; }
              return v;
            }
            void main() {
              vec2 raw = vUv * 2.0;
              float cR = 0.914, sR = -0.406;
              vec2 pr = vec2(raw.x * cR - raw.y * sR, raw.x * sR + raw.y * cR);
              vec2 p = vec2(pr.x * 1.12, pr.y * 2.20);
              float r = length(p);
              float ang = atan(p.y, p.x);
              vec2 dM32 = (pr - vec2(0.18, -0.25)) * vec2(2.6, 3.2);
              float m32 = exp(-dot(dM32, dM32) * 85.0) * 0.42 + exp(-dot(dM32, dM32) * 18.0) * 0.12;
              vec2 dM110 = (pr - vec2(-0.28, 0.34)) * vec2(1.6, 2.5);
              float m110 = exp(-dot(dM110, dM110) * 55.0) * 0.30 + exp(-dot(dM110, dM110) * 12.0) * 0.10;
              float satAlpha = clamp(m32 + m110, 0.0, 0.62);
              vec3 satCol = vec3(0.96, 0.90, 0.80) * m32 + vec3(0.80, 0.86, 0.98) * m110;
              if (r > 0.99) {
                if (satAlpha < 0.008) discard;
                gl_FragColor = vec4(satCol, satAlpha);
                return;
              }
              vec2 angVec = vec2(cos(ang), sin(ang));
              float warp = (fbm(p * 4.8 + angVec * 0.9) - 0.5) * 1.25;
              float twist = log(max(r, 0.02)) * 5.6 + warp;
              float arm2 = 0.5 + 0.5 * cos(2.0 * ang - twist);
              float arm3 = 0.5 + 0.5 * cos(3.0 * ang - twist * 1.15 + 1.4);
              float arm5 = 0.5 + 0.5 * cos(5.0 * ang - twist * 0.95 - 0.8);
              float dustTex = fbm(p * 13.5 + angVec * 1.6 + vec2(r * 4.2, -r * 3.1));
              float dustWave = 0.5 + 0.5 * cos(2.0 * ang - twist + 1.20);
              float dustFil = pow(fbm(p * 18.0 - angVec * 1.1), 1.5);
              float dustAbsorb = clamp((pow(dustWave, 1.8) * 0.72 + dustFil * 0.45) * smoothstep(0.05, 0.18, r) * smoothstep(0.92, 0.25, r) * (0.45 + 0.85 * dustTex), 0.0, 0.88);
              float starCloud = fbm(p * 11.0 + vec2(cos(ang - twist * 0.22), sin(ang - twist * 0.22)) * 1.8);
              float fineStars = pow(fbm(p * 32.0 + 3.7), 3.1);
              float armMask = (pow(arm2, 1.9) * 0.65 + pow(arm3, 2.2) * 0.42 + pow(arm5, 2.6) * 0.28 + 0.16) * smoothstep(0.04, 0.18, r) * exp(-r * 1.38);
              float h2Knots = pow(fbm(p * 24.0 + 1.9), 4.2) * armMask * smoothstep(0.14, 0.34, r) * 3.4;
              float nucleus = exp(-r * r * 140.0) * 0.92;
              float bulge = exp(-(p.x * p.x * 13.0 + p.y * p.y * 20.0)) * 0.68 * (1.0 - dustAbsorb * 0.44);
              float diskHalo = exp(-r * 1.85) * 0.22;
              vec3 armCol = mix(vec3(0.76, 0.82, 0.98), vec3(0.30, 0.52, 0.98), smoothstep(0.16, 0.58, r));
              vec3 col = vec3(1.0, 0.96, 0.88) * nucleus
                       + vec3(0.96, 0.82, 0.64) * bulge
                       + armCol * (diskHalo + armMask * (0.38 + 0.98 * starCloud) + fineStars * armMask * 2.2)
                       + vec3(0.98, 0.36, 0.72) * h2Knots;
              col = mix(col, vec3(0.055, 0.030, 0.038), dustAbsorb * 0.85);
              col = col / (vec3(1.0) + col * 0.28) + satCol;
              float edgeFade = smoothstep(0.98, 0.44, r);
              float a = clamp(max((nucleus + bulge + diskHalo * 1.35 + armMask * 1.35 + h2Knots) * edgeFade, satAlpha), 0.0, 0.96);
              gl_FragColor = vec4(col, a);
            }\`;
          mat.needsUpdate = true;
          const disc = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
          disc.rotation.set(-Math.PI * 0.5 + 0.38, 0.08, 0.12);
          disc.scale.set(66, 66, 1);
          disc.renderOrder = 2;
          g.galaxyExplorer.root.add(disc);
          window.__m31SpiralDisc = disc;
        }
        if (window.__m31SpiralDisc) window.__m31SpiralDisc.rotation.z = 0.08 + lu * 0.26;
      }
    }`
  },

  S21: {
    stillAt: 0.58,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.G.pos.set(0, 9500, 0);
      g.G.speed = 0;
      g.G.phase = 'roam';
      if (g.ship?.root) g.ship.root.visible = false;
      const ij = window.InterstellarJump;
      if (ij) {
        ij._ensureUI();
        ij._resizeCanvas();
        const cv = document.getElementById('ij-starbow');
        if (cv) {
          cv.classList.add('on');
          cv.style.display = 'block';
          cv.style.opacity = '1';
          cv.style.zIndex = '60';
          cv.style.mixBlendMode = 'screen';
          cv.style.background = 'transparent';
        }
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const ij = window.InterstellarJump;
      const u = f / Math.max(1, total - 1);
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const b of g.world.bodies.values()) { if (b?.group) b.group.visible = false; }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false; });
        if (g.composer) {
          g.composer.flare = 0;
          g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        cam.fov = _lerp(56, 78, u);
        cam.updateProjectionMatrix();
        cam.position.set(0, 9500, 0);
        cam.lookAt(Math.sin(u * 0.35) * 40, 9518, -100);
        cam.rotation.z = _lerp(-0.08, 0.14, u);
        g.world.followSky(cam.position);
      };
      if (ij && typeof ij._drawStarbow === 'function') {
        const cv = document.getElementById('ij-starbow');
        if (cv) { cv.classList.add('on'); cv.style.display = 'block'; cv.style.opacity = '1'; }
        ij.t = t * 1.65;
        ij._drawStarbow(_lerp(0.14, 0.94, u), false);
      }
    }`
  },

  S22: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.landOnExoplanet('exo_trappist1e');
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const cx = _lerp(-8, 4, u);
      const cz = _lerp(-14, -20, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 6.5, _lerp(8.5, 11.2, u));
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'RingGeometry' || obj.geometry?.type === 'TorusGeometry')) obj.visible = false;
          if ((obj.isMesh || obj.isInstancedMesh) && obj !== surf.skyDome && obj !== surf.terrainMesh) {
            const gt = obj.geometry?.type || '';
            if (gt === 'CylinderGeometry' || gt === 'BoxGeometry') obj.visible = false;
          }
        });
        cam.fov = 52;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(5, 12, u), _lerp(16.0, 24.0, u), _lerp(-55, -65, u));
      };
    }`
  },

  S23: {
    stillAt: 0.55,
    warmupFrames: 20,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.galaxyExplorer.open('wonders', 'sgr_a');
      g.galaxyExplorer.camAz = 0.14;
      g.galaxyExplorer.camEl = 0.14;
      g.galaxyExplorer.camDist = 34;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const gx = window.__cosmicGame.galaxyExplorer;
      if (!gx) return;
      const u = _cruise(f / Math.max(1, total - 1));
      gx.camAz = _lerp(0.14, 0.92, u);
      gx.camEl = _lerp(0.14, 0.36, u);
      gx.camDist = _lerp(34, 20, u);
    }`
  },

  S24: {
    stillAt: 0.50,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      g.orbitalStation.syncProgress();
      for (const p of Object.values(g.orbitalStation.parts || {})) { if (p) p.visible = true; }
      if (g.ship?.root) g.ship.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const st = g.orbitalStation;
      const earth = g.world.bodies.get('earth');
      if (!st?.root || !earth) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const sp = new THREE.Vector3();
      st.root.getWorldPosition(sp);
      const fromEarth = sp.clone().sub(earth.worldPos).normalize();
      const side = new THREE.Vector3(-fromEarth.z, 0, fromEarth.x).normalize();
      const ang = _lerp(-0.56, 0.28, u);
      const dist = _lerp(5.85, 5.20, u);
      const cx = sp.x + (fromEarth.x * Math.cos(ang) + side.x * Math.sin(ang)) * dist;
      const cy = sp.y + _lerp(1.05, 0.66, u);
      const cz = sp.z + (fromEarth.z * Math.cos(ang) + side.z * Math.sin(ang)) * dist;
      const viewDir = new THREE.Vector3(sp.x - cx, sp.y - cy, sp.z - cz).normalize();
      const camRight = new THREE.Vector3().crossVectors(viewDir, new THREE.Vector3(0, 1, 0)).normalize();
      window.__trailerPreRender = (sc, cam) => {
        if (st.root) st.root.visible = true;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        for (const [id, b] of g.world.bodies) {
          if (id !== 'earth' && id !== 'sun' && b?.group) b.group.visible = false;
        }
        ${HIDE_FAR_BEACONS_JS}
        const sVis = earth.tiltPivot?.scale?.x || 1.0;
        if (earth.cloudMesh) earth.cloudMesh.scale.setScalar((earth.radius || 12.07) * 1.005);
        if (earth.atmoMesh) {
          earth.atmoMesh.scale.setScalar((earth.radius || 12.07) * 1.018 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.58;
        }
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        cam.fov = 42;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        const rShift = _lerp(1.24, 1.06, u);
        cam.lookAt(sp.x - camRight.x * rShift, sp.y + 0.52, sp.z - camRight.z * rShift);
        g.world.followSky(cam.position);
      };
    }`
  },

  S25: {
    stillAt: 0.88,
    warmupFrames: 10,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.jumpToSolarEclipse();
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
      if (g.ship?.root) g.ship.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sun = g.world.bodies.get('sun');
      const moon = g.world.bodies.get('moon');
      if (!sun || !moon) return;
      // Unbroken 6.42s totality convergence:
      //   0.00 -> 5.35s: Moon smoothly eclipses blazing solar disc
      //   5.35 -> 6.42s (EXACT 1.07s Silence Drop): Dazzling 6-point Diamond-Ring Starburst peaks then snuffs into 100% pure 360-deg pearly totality!
      const dropT = 5.35;
      const uAll = _clamp01(t / Math.max(0.5, total / 60));
      const uPre = _cruise(Math.min(1, t / dropT));
      const uDrop = _clamp01((t - dropT) / Math.max(0.2, total / 60 - dropT));
      g.composer.bloomStrength = t < dropT ? _lerp(0.86, 1.40, uPre) : _lerp(1.42, 1.56, uDrop);
      window.__trailerPreRender = (sc, cam) => {
        // SPOTLESS totality cosmos: hide ship, station, ALL non-Sun/Moon bodies, belts, orbits, comet, signatures & distant neighbor-star beacons!
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        for (const [id, b] of g.world.bodies) {
          // Keep earth.group visible because moon.group is parented inside earth.group! Hide earth's globe meshes instead so Moon eclipses Sun cleanly!
          if (id === 'earth') {
            if (b?.group) b.group.visible = true;
            if (b?.mesh) b.mesh.visible = false;
            if (b?.cloudMesh) b.cloudMesh.visible = false;
            if (b?.atmoMesh) b.atmoMesh.visible = false;
          } else if (id !== 'sun' && id !== 'moon' && b?.group) {
            b.group.visible = false;
          }
        }
        ${HIDE_FAR_BEACONS_JS}
        moon.mesh.updateWorldMatrix(true, false);
        sun.mesh.updateWorldMatrix(true, false);
        const mp = new THREE.Vector3();
        const sp = new THREE.Vector3();
        moon.mesh.getWorldPosition(mp);
        sun.mesh.getWorldPosition(sp);
        const toSun = sp.clone().sub(mp).normalize();
        const side = new THREE.Vector3(-toSun.z, 0, toSun.x).normalize();
        const distMS = sp.distanceTo(mp);
        const rSun = (sun.radius || 64) * (sun.tiltPivot?.scale?.x || 1);
        const rMoon = (moon.radius || 5.66) * (moon.tiltPivot?.scale?.x || 1);
        const backExact = distMS * rMoon / Math.max(1, rSun - rMoon);
        const back = t < dropT ? backExact * _lerp(0.99, 0.968, uPre) : backExact * _lerp(0.968, 0.955, uDrop);
        const lat = t < dropT ? _lerp(8.2, 0.36, uPre) : _lerp(0.36, 0.00, Math.min(1, uDrop * 1.45));
        if (g.world.sunCorona) {
          const cs = rSun * _lerp(2.45, 2.86, uAll);
          g.world.sunCorona.scale.set(cs, cs, 1);
          if (g.world.sunCorona.material?.uniforms?.uStrength) g.world.sunCorona.material.uniforms.uStrength.value = _lerp(1.05, 1.66, uAll);
        }
        if (g.world.sunHalo) {
          const hs = rSun * _lerp(3.6, 5.2, uAll);
          g.world.sunHalo.scale.set(hs, hs, 1);
          if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.45, 0.98, uAll);
        }
        if (!window.__diamondRingSp && g.world.sunCorona) {
          const mat = g.world.sunCorona.material.clone();
          mat.uniforms = { uAmp: { value: 0.0 } };
          mat.depthTest = false;
          mat.fragmentShader = \`
            uniform float uAmp;
            varying vec2 vUv;
            void main() {
              vec2 p = vUv * 2.0;
              float r = length(p);
              float core = exp(-r * r * 185.0) * 3.8;
              float halo = exp(-r * r * 16.0) * 1.10;
              float s0 = exp(-abs(p.y) * 92.0) * exp(-abs(p.x) * 1.85);
              float s1 = exp(-abs(p.x) * 92.0) * exp(-abs(p.y) * 1.85);
              vec2 r60 = vec2(p.x * 0.5 - p.y * 0.866, p.x * 0.866 + p.y * 0.5);
              vec2 r120 = vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5);
              float s2 = exp(-abs(r60.y) * 98.0) * exp(-abs(r60.x) * 2.5) * 0.85;
              float s3 = exp(-abs(r120.y) * 98.0) * exp(-abs(r120.x) * 2.5) * 0.85;
              float spikes = (s0 + s1 + s2 + s3) * 1.55;
              vec3 col = vec3(1.0, 0.99, 0.97) * (core + spikes) + vec3(1.0, 0.82, 0.38) * halo;
              float a = clamp((core + halo + spikes) * uAmp, 0.0, 1.0) * smoothstep(1.0, 0.78, r);
              gl_FragColor = vec4(col * a, a);
            }\`;
          mat.needsUpdate = true;
          const spDR = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
          spDR.renderOrder = 99;
          sc.add(spDR);
          window.__diamondRingSp = spDR;
        }
        if (window.__diamondRingSp) {
          let env = 0;
          if (t >= dropT - 0.80 && t < dropT) {
            env = _lerp(0, 1.05, (t - (dropT - 0.80)) / 0.80);
          } else if (t >= dropT) {
            env = uDrop < 0.24 ? _lerp(1.05, 1.42, uDrop / 0.24) : Math.max(0, 1.42 * (1.0 - (uDrop - 0.24) / 0.30));
          }
          window.__diamondRingSp.visible = env > 0.01;
          window.__diamondRingSp.position.copy(mp).addScaledVector(side, rMoon * 1.045);
          const scDR = _lerp(3.2, 15.2, Math.min(1, env));
          window.__diamondRingSp.scale.set(scDR, scDR, 1);
          window.__diamondRingSp.material.uniforms.uAmp.value = env;
        }
        cam.fov = t < dropT ? 30 : _lerp(30, 27.5, uDrop);
        cam.updateProjectionMatrix();
        cam.position.copy(mp).addScaledVector(toSun, -back).addScaledVector(side, lat);
        cam.position.y += t < dropT ? _lerp(0.65, 0.03, uPre) : _lerp(0.03, 0.0, uDrop);
        cam.lookAt(sp);
        g.world.followSky(cam.position);
      };
    }`
  },

  S26: {
    stillAt: 0.60,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.jumpToSolarEclipse();
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
      if (g.ship?.root) g.ship.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const earth = g.world.bodies.get('earth');
      const moon = g.world.bodies.get('moon');
      if (!earth || !moon) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const toSun = ep.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      const mDist = moon.dist || 63;
      const sunOff = _lerp(mDist * 0.44, mDist * 0.66, u);
      const sideOff = _lerp(84, 67, u);
      const upOff = _lerp(2.5, 22.5, u);
      const cx = ep.x + toSun.x * sunOff + side.x * sideOff;
      const cy = ep.y + upOff;
      const cz = ep.z + toSun.z * sunOff + side.z * sideOff;
      g.G.speed = 0;
      g.G.boostT = 0;
      g.G.pos.set(ep.x - toSun.x * 500, ep.y - 500, ep.z - toSun.z * 500);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.visible = false;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (window.__diamondRingSp) window.__diamondRingSp.visible = false;
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        sc.traverse(o => { if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false; });
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        if (eAur?.mat?.uniforms?.uIntensity) eAur.mat.uniforms.uIntensity.value = 0;
        for (const [id, b] of g.world.bodies) {
          if (id !== 'earth' && id !== 'moon' && id !== 'sun' && b?.group) b.group.visible = false;
        }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        if (g.composer) {
          g.composer.flare = 0;
          g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        const fx = sc.getObjectByName('v12_solar_eclipse_fx');
        if (fx) {
          fx.visible = true;
          fx.traverse(ch => {
            if (!ch.isMesh || !ch.material?.uniforms) return;
            const un = ch.material.uniforms;
            if (un.uNearR && un.uFarR) {
              if (un.uTime) {
                un.uNearR.value = 5.65;
                un.uFarR.value = 1.85;
                if (un.uAlign) un.uAlign.value = 1.85;
              } else {
                un.uNearR.value = 5.85;
                un.uFarR.value = 2.05;
                if (un.uAlign) un.uAlign.value = 2.45;
              }
            } else if (un.uUmbraR && un.uPenumbraR) {
              un.uUmbraR.value = 3.5;
              un.uPenumbraR.value = 6.8;
              if (un.uAlign) un.uAlign.value = 1.50;
            }
          });
        }
        cam.fov = _lerp(47, 43, u);
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(ep.x, moon.worldPos.x, _lerp(0.42, 0.46, u)), ep.y + _lerp(-1.2, 0.6, u), _lerp(ep.z, moon.worldPos.z, _lerp(0.42, 0.46, u)));
        g.world.followSky(cam.position);
      };
    }`
  },

  S27: {
    stillAt: 0.45,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.jumpToSolarEclipse();
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
      if (g.ship?.root) g.ship.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const earth = g.world.bodies.get('earth');
      const moon = g.world.bodies.get('moon');
      if (!earth || !moon) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const toSun = ep.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      const sunOff = (moon.dist || 63) * 0.88 + _lerp(24, 34, u);
      const sideOff = _lerp(32, 24, u);
      const upOff = _lerp(24.0, 28.5, u);
      const cx = ep.x + toSun.x * sunOff + side.x * sideOff;
      const cy = ep.y + upOff;
      const cz = ep.z + toSun.z * sunOff + side.z * sideOff;
      window.__trailerPreRender = (sc, cam) => {
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        for (const [id, b] of g.world.bodies) {
          if (id !== 'earth' && id !== 'moon' && id !== 'sun' && b?.group) b.group.visible = false;
        }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        if (g.composer) {
          g.composer.flare = 0;
          g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        if (eAur?.mat?.uniforms?.uIntensity) eAur.mat.uniforms.uIntensity.value = 0;
        cam.fov = 40;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(ep.x, moon.worldPos.x, 0.14), ep.y + _lerp(31.5, 35.5, u), _lerp(ep.z, moon.worldPos.z, 0.14));
        g.world.followSky(cam.position);
      };
    }`
  }
};

async function main() {
  const args = process.argv.slice(2);
  let targetIds = [];
  const shotsIdx = args.indexOf('--shots');
  if (shotsIdx >= 0 && args[shotsIdx + 1]) {
    targetIds = args[shotsIdx + 1].split(',').map(s => s.trim()).filter(Boolean);
  } else if (args.includes('--all')) {
    targetIds = STORYBOARD.shots.map(s => s.id);
  } else {
    console.error('Usage: node record_shots.js --shots S01,S02,... | --all');
    process.exit(1);
  }
  const wantsS12Stitch = targetIds.includes('S12') || (targetIds.includes('S12a') && targetIds.includes('S12b') && targetIds.includes('S12c'));
  const wantsS20Stitch = targetIds.includes('S20') || (targetIds.includes('S20a') && targetIds.includes('S20b'));
  targetIds = targetIds.flatMap(id => {
    if (id === 'S12') return ['S12a', 'S12b', 'S12c'];
    if (id === 'S20') return ['S20a', 'S20b'];
    return [id];
  });

  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  fs.mkdirSync(STILLS_DIR, { recursive: true });

  const session = await createSession({ width: 1920, height: 1080, dpr: 1 });
  const results = [];
  try {
    for (const id of targetIds) {
      const parentId = /^S12[abc]$/.test(id) ? 'S12' : (/^S20[ab]$/.test(id) ? 'S20' : id);
      const shot = STORYBOARD.shots.find(s => s.id === parentId);
      const recipe = SHOT_RECIPES[id];
      if (!shot || !recipe) {
        console.error(`[SKIP] Unknown shot id: ${id}`);
        continue;
      }
      const totalF = recipe.framesOverride || shot.frames60fps;
      const res = await session.recordShot({
        name: `${id} (${shot.title.slice(0, 42)})`,
        outMp4: path.join(CLIPS_DIR, `${id}.mp4`),
        stillPath: path.join(STILLS_DIR, `${id}.png`),
        stillAt: recipe.stillAt ?? 0.5,
        fps: STORYBOARD.fps || 60,
        durationSec: totalF / (STORYBOARD.fps || 60),
        totalFramesOverride: totalF,
        warmupFrames: recipe.warmupFrames ?? 16,
        settleFirstFrame: Boolean(recipe.settleFirstFrame),
        pureCinema: shot.hud?.pureCinema !== false,
        cleanUi: true,
        hideAllDom: (shot.hud?.keepSelectors || []).length === 0,
        keepSelectors: shot.hud?.keepSelectors || [],
        hideSelectors: shot.hud?.hideSelectors || [],
        hideSurfaceTags: Boolean(shot.hud?.hideSurfaceTags),
        setupJs: recipe.setupJs,
        onFrameJs: recipe.onFrameJs,
        crf: 15
      });
      results.push(res);
    }
  } finally {
    console.log(`[BATCH DONE] Recorded ${results.length}/${targetIds.length} shots. Console errors: ${session.errors.length}`);
    if (session.errors.length) console.log(session.errors.slice(0, 6).join('\n'));
    await session.close();
  }

  // Seamlessly stitch S12a (DNA) + S12b (Sunlit Earth/Saturn/Jupiter) + S12c (93 Gly Universe)
  // with silky 0.55s optical cross-dissolves -> exact 627 frames (10.450 s) into S12.mp4 (zero black gap, zero flash!).
  if (wantsS12Stitch) {
    const a = path.join(CLIPS_DIR, 'S12a.mp4');
    const b = path.join(CLIPS_DIR, 'S12b.mp4');
    const c = path.join(CLIPS_DIR, 'S12c.mp4');
    if (fs.existsSync(a) && fs.existsSync(b) && fs.existsSync(c)) {
      const outS12 = path.join(CLIPS_DIR, 'S12.mp4');
      // 213 + 231 - 33 = 411 (6.85s); 411 + 249 - 33 = 627 frames (10.450 s EXACT!)
      const fc = [
        '[0:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[a]',
        '[1:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[b]',
        '[2:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[c]',
        '[a][b]xfade=transition=fade:duration=0.55:offset=3.00,settb=1/60[ab]',
        '[ab][c]xfade=transition=fade:duration=0.55:offset=6.30,settb=1/60,trim=start_frame=0:end_frame=627,setpts=PTS-STARTPTS[v]'
      ].join(';');
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error',
        '-i', a, '-i', b, '-i', c,
        '-filter_complex', fc, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p',
        outS12
      ]);
      const stB = path.join(STILLS_DIR, 'S12b.png');
      if (fs.existsSync(stB)) fs.copyFileSync(stB, path.join(STILLS_DIR, 'S12.png'));
      console.log(`[S12 STITCH OK] ${outS12} (627 frames / 10.450 s via 2x 0.55s optical fades)`);
    }
  }

  // Seamlessly stitch S20a (Milky Way) + S20b (Andromeda M31) with a silky 0.65s (39f) optical cross-dissolve
  // -> exact 413 frames (6.883 s) into S20.mp4 (zero blinding mid-shot flash pop!).
  if (wantsS20Stitch) {
    const a = path.join(CLIPS_DIR, 'S20a.mp4');
    const b = path.join(CLIPS_DIR, 'S20b.mp4');
    if (fs.existsSync(a) && fs.existsSync(b)) {
      const outS20 = path.join(CLIPS_DIR, 'S20.mp4');
      // 204 + 248 - 39 = 413 frames (6.883 s EXACT!)
      const fc = [
        '[0:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[a]',
        '[1:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[b]',
        '[a][b]xfade=transition=fade:duration=0.65:offset=2.75,settb=1/60,trim=start_frame=0:end_frame=413,setpts=PTS-STARTPTS[v]'
      ].join(';');
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error',
        '-i', a, '-i', b,
        '-filter_complex', fc, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p',
        outS20
      ]);
      const stB = path.join(STILLS_DIR, 'S20b.png');
      if (fs.existsSync(stB)) fs.copyFileSync(stB, path.join(STILLS_DIR, 'S20.png'));
      console.log(`[S20 STITCH OK] ${outS20} (413 frames / 6.883 s via 0.65s optical fade)`);
    }
  }
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
