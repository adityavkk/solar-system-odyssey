#!/usr/bin/env node
/**
 * 30-Shot 1080p 60 FPS Gameplay Choreography & Recording Runner (Explorer's Cut)
 * for Solar System Odyssey (v12.2).
 *
 * Focuses on lingering Solar System exploration, Jovian planet orbits & moons,
 * living cosmic events (Solar Flares/CMEs, Polar Auroras, Total Solar Eclipse,
 * Comet 67P), and seamless cosmic zooming OUT & BACK IN past the 3D Oort Cloud
 * to Interstellar Space & the Milky Way - with crisp, uncluttered gameplay accents.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { createSession, ROOT } = require('./capture_engine');

const STORYBOARD = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'trailer/docs/storyboard.json'), 'utf8')
);
const CLIPS_DIR = path.join(ROOT, 'trailer/clips');
const STILLS_DIR = path.join(ROOT, 'trailer/stills');

const HERMITE_JS = `
  const _clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const _ease = (t) => { const u = _clamp01(t); return u * u * u * (u * (u * 6 - 15) + 10); };
  const _lerp = (a, b, t) => a + (b - a) * t;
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
  g.V5Flight?.setCamMode?.('chase', false);
  if (g.ship?.root) g.ship.root.visible = true;
  if (g.orbitalStation?.root) g.orbitalStation.root.visible = true;
  if (g.ship?._aftHoloRings) for (const r of g.ship._aftHoloRings) { if (r.grp) r.grp.visible = true; else if (r) r.visible = true; }
  if (g.ship?._statorRings) for (const r of g.ship._statorRings) { if (r.grp) r.grp.visible = true; }
  if (g.ship?._gravRing) g.ship._gravRing.visible = true;
  if (g.ship?._wingmanGroup) g.ship._wingmanGroup.visible = true;
  if (g.ship?.dscanRing) g.ship.dscanRing.visible = true;
  if (g.ship?.rings) for (const r of g.ship.rings) { if (r) r.visible = true; }
  // Restore ALL solar bodies, asteroid/Kuiper belts & auroras so no prior shot's hiding ever leaks across a batch!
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
  // ACT 1 - WONDER, LIVING COSMOS & LIFTOFF (S01-S05)
  // =========================================================================
  S01: {
    stillAt: 0.50,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      g.orbitalStation?.syncProgress?.();
      for (const p of Object.values(g.orbitalStation?.parts || {})) { if (p) p.visible = true; }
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
      const u = _ease(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const sunAng = Math.atan2(-ep.z, -ep.x);
      const az = sunAng + _lerp(-0.82, -0.24, u);
      const el = _lerp(0.14, 0.24, u);
      // Generous headroom across ALL 257 frames so Earth's atmosphere never clips bottom or top edge!
      const dist = earth.radius * _lerp(3.38, 3.06, u);
      const cx = ep.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = ep.y + Math.sin(el) * dist;
      const cz = ep.z + Math.sin(az) * Math.cos(el) * dist;
      const sAng = sunAng + _lerp(-0.54, -0.20, u);
      const sDist = earth.radius * 1.48;
      g.G.pos.set(ep.x + Math.cos(sAng) * sDist, ep.y + earth.radius * _lerp(-0.08, 0.14, u), ep.z + Math.sin(sAng) * sDist);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.rotation.set(-0.06, Math.atan2(-Math.sin(sAng), Math.cos(sAng)) + Math.PI * 0.5, -0.18);
      g.ship.root.visible = true;
      window.__trailerPreRender = (sc, cam) => {
        if (g.LivingCosmos?.cmeShell) g.LivingCosmos.cmeShell.visible = false;
        if (g.LivingCosmos?.earthCmeGroup) g.LivingCosmos.earthCmeGroup.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        // Hide edge-on Asteroid/Kuiper belt pebble stripe, orbit lines & foreground horizontal speed-streaks so ZERO lines slice across NASA 2K Earth!
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const [id, b] of g.world.bodies) { if (id !== 'earth' && id !== 'moon' && id !== 'sun' && b?.group) b.group.visible = false; }
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
        });
        // Hide green aurora halo dots on Earth's limb in S01 (keep clean blue Rayleigh atmosphere; Earth auroras shine in S04!)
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

  S02: {
    stillAt: 0.55,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.openStargaze('free');
      g.StargazeMode.setBortle(1);
      g.StargazeMode.skyPhotosOn = false;
      g.StargazeMode.az = -18;
      g.StargazeMode.el = 16;
      // Remove ALL circular sky target billboards/halos from the Stargaze scene so ZERO floating orbs appear inside the aurora!
      for (const n of g.StargazeMode._targetNodes || []) {
        if (n.group?.parent) n.group.parent.remove(n.group);
      }
      // Vividly amplify the 3D Northern Aurora curtains so the opening sky glows lushly over the observatory dome!
      for (const am of g.StargazeMode._auroraMats || []) {
        if (am.uniforms?.uAlpha) am.uniforms.uAlpha.value = 1.65;
        if (am.uniforms?.uBortle) am.uniforms.uBortle.value = 1.0;
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sg = g.StargazeMode;
      if (!sg) return;
      const u = _ease(f / Math.max(1, total - 1));
      sg.skyPhotosOn = false;
      for (const n of sg._targetNodes || []) {
        if (n.group) n.group.visible = false;
        if (n.cardMesh) n.cardMesh.visible = false;
      }
      for (const am of sg._auroraMats || []) {
        if (am.uniforms?.uAlpha) am.uniforms.uAlpha.value = 1.75;
        if (am.uniforms?.uBortle) am.uniforms.uBortle.value = 1.0;
      }
      if (g.composer) g.composer.bloomStrength = 1.15;
      sg.az = _lerp(-18, 22, u);
      sg.el = _lerp(16, 30, u);
      window.__trailerPreRender = () => {
        for (const n of sg._targetNodes || []) {
          if (n.group) n.group.visible = false;
          if (n.cardMesh) n.cardMesh.visible = false;
          if (n.haloMesh) n.haloMesh.visible = false;
          if (n.haloMat?.uniforms?.uAlpha) n.haloMat.uniforms.uAlpha.value = 0;
        }
        // Also hide any stray sky target node billboards in StargazeMode scene!
        sg.scene?.traverse?.(o => {
          if (o.material?.uniforms?.uAlpha && o.material?.uniforms?.uColor) o.visible = false;
        });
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
        g.CockpitRide.rig.headYaw = -0.20;
        g.CockpitRide.rig.headPitch = -0.02;
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const u = _ease(f / Math.max(1, total - 1));
      if (g.CockpitRide?.rig) {
        g.CockpitRide.rig.headYaw = _lerp(-0.20, 0.16, u);
        g.CockpitRide.rig.headPitch = _lerp(-0.02, 0.06, u);
        g.CockpitRide.rig.lookIdle = 0;
      }
      g.G.speed = _lerp(14, 30, u);
    }`
  },

  S04: {
    stillAt: 0.68,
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
      const earth = g.world.bodies.get('earth');
      const lc = g.LivingCosmos;
      if (!sun || !earth) return;
      // Part A (0 -> 2.55s): Turbulent NASA-SDO-style coronal plasma prominence eruption off the Sun's limb (crisp corona, ZERO hard white ring!)
      // Part B (2.55s -> 6.43s): Twilight-terminator northern Blue Marble Earth with crisp, uncropped 3D emerald-violet polar aurora curtains well inside frame!
      if (t < 2.55) {
        const lu = _ease(t / 2.55);
        const az = _lerp(-0.40, 0.16, lu);
        // Subtle heroic dolly-IN toward the erupting solar prominence (never shrinking away!)
        const dist = sun.radius * _lerp(3.18, 3.04, lu);
        g.composer.bloomStrength = 0.80;
        window.__trailerPreRender = (sc, cam) => {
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
          for (const tr of g.world.orbitRings || []) { if (tr) tr.visible = false; }
          for (const tr of g.world.moonOrbitRings || []) { if (tr) tr.visible = false; }
          for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
          if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
          if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
          // Controlled golden corona strength (0.86 -> 0.96) so ZERO hard-edged white bloom ring forms around the Sun's limb!
          if (g.world.sunCorona) {
            g.world.sunCorona.scale.set(sun.radius * _lerp(2.26, 2.38, lu), sun.radius * _lerp(2.26, 2.38, lu), 1);
            if (g.world.sunCorona.material?.uniforms?.uStrength) g.world.sunCorona.material.uniforms.uStrength.value = _lerp(0.86, 0.96, lu);
          }
          if (g.world.sunHalo) {
            g.world.sunHalo.scale.set(sun.radius * _lerp(3.2, 3.6, lu), sun.radius * _lerp(3.2, 3.6, lu), 1);
            if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.10, 0.14, lu);
          }
          // Hide distant neighbor-star beacons so the erupting solar prominence has a clean dark deep-space backdrop
          if (!Array.isArray(window.__s29HiddenFar)) window.__s29HiddenFar = [];
          sc.traverse(o => {
            if (o.visible && o.isMesh && (o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'SphereGeometry') && o.scale.x > 1200 && o.scale.x < 12000) {
              const target = (o.parent && o.parent !== sc) ? o.parent : o;
              if (target.visible) { target.visible = false; window.__s29HiddenFar.push(target); }
            }
          });
          if (lc) {
            if (lc.cmeShell) lc.cmeShell.visible = false;
            if (lc.flareFlash) lc.flareFlash.visible = false;
            if (lc.cmeArcGroup) lc.cmeArcGroup.visible = false;
            if (lc.earthCmeGroup) lc.earthCmeGroup.visible = false;
          }
          // Domain-warped turbulent coronal plasma prominence eruption & braided magnetic wisps (authentic NASA SDO 304A feel!)
          if (!window.__s04FlareSp && g.world.sunCorona) {
            const mat = g.world.sunCorona.material.clone();
            mat.uniforms = {
              uTime: { value: 0 },
              uAmp: { value: 1.0 }
            };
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
                // Domain-warp coordinates with boiling plasma turbulence so filaments twist organically (never geometric arcs!)
                vec2 q = p + (vec2(fbm(p * 4.2 - vec2(uTime * 0.9, 0.0)), fbm(p * 4.2 + vec2(3.1, -uTime * 0.7))) - 0.5) * 0.34;
                // Asymmetric erupting prominence plume arching upward and outward from active region at (-0.36, -0.10) -> (-0.32, +0.36)
                vec2 c1 = vec2((q.x + 0.38) * 0.88, (q.y - 0.08) * 1.15);
                float d1 = abs(length(c1) - 0.54 + (fbm(q * 7.5 - uTime * 1.4) - 0.5) * 0.16);
                float braid1 = exp(-d1 * d1 * 120.0) * (0.45 + 0.95 * fbm(q * 11.0 - vec2(uTime * 2.1, 0.0)));
                // Secondary twisting coronal streamer breaking open outward into space (CME blowout!)
                float jetAng = atan(q.y - 0.16, q.x + 0.42);
                float jetR = length(q - vec2(-0.42, 0.16));
                float streamer = exp(-abs(jetAng - 0.32 - 0.18 * sin(jetR * 5.0 - uTime * 2.2)) * 5.2)
                               * smoothstep(0.12, 0.38, jetR) * exp(-jetR * 1.65)
                               * (0.40 + 1.15 * fbm(vec2(jetR * 9.0 - uTime * 2.6, jetAng * 7.0)));
                // Fine filament spray wisps around the eruptive core
                float wisps = exp(-abs(length(vec2((q.x + 0.34) * 0.78, (q.y + 0.04) * 1.05)) - 0.68) * 9.5)
                            * pow(fbm(q * 13.0 + vec2(-uTime * 1.8, uTime * 0.9)), 1.6) * 0.95;
                float limbMask = smoothstep(-0.44, -0.12, p.x);
                // Incandescent magnetic active-region flare brightening on the solar limb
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
            window.__s04FlareSp.position.copy(screenRight).multiplyScalar(sun.radius * _lerp(1.02, 1.18, lu)).add(new THREE.Vector3(0, sun.radius * 0.18, 0));
            const scf = sun.radius * _lerp(1.65, 2.35, lu);
            window.__s04FlareSp.scale.set(scf, scf, 1);
            window.__s04FlareSp.material.uniforms.uTime.value = t * 1.35;
            window.__s04FlareSp.material.uniforms.uAmp.value = _lerp(0.95, 1.35, Math.sin(lu * Math.PI * 0.82));
          }
          cam.fov = 44;
          cam.updateProjectionMatrix();
          cam.position.set(Math.cos(az) * dist, sun.radius * _lerp(0.16, 0.30, lu), Math.sin(az) * dist);
          cam.lookAt(0, 0, 0);
          g.world.followSky(cam.position);
        };
      } else {
        const rawLu = (t - 2.55) / (total / 60 - 2.55);
        const lu = rawLu * 0.68 + _ease(rawLu) * 0.32;
        const ep = earth.worldPos;
        const rE = earth.radius || 12.07;
        const ts = ep.clone().negate().normalize();
        const sd = new THREE.Vector3(-ts.z, 0, ts.x);
        g.composer.bloomStrength = 0.62;
        // High-orbital twilight-terminator limb pass: sunlit continents on the right, night city lights on the left,
        // and emerald-to-violet aurora curtains rooted inside the polar atmosphere rising into starry space.
        const baseAz = Math.atan2(ts.z * 0.14 + sd.z * 0.99, ts.x * 0.14 + sd.x * 0.99) + _lerp(-0.22, 0.20, lu);
        const elRad = _lerp(0.62, 0.70, lu);
        const limbDist = rE * _lerp(2.12, 1.94, lu);
        const cx = ep.x + Math.cos(baseAz) * Math.cos(elRad) * limbDist;
        const cy = ep.y + Math.sin(elRad) * limbDist;
        const cz = ep.z + Math.sin(baseAz) * Math.cos(elRad) * limbDist;
        window.__trailerPreRender = (sc, cam) => {
          if (window.__s04FlareSp) window.__s04FlareSp.visible = false;
          if (g.ship?.root) g.ship.root.visible = false;
          if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
          if (g.world.bodies) {
            for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'earth' || id === 'sun'); }
          }
          for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
          for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
          if (g.world.comet?.group) g.world.comet.group.visible = false;
          if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
          for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
          if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
          if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
          for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
          // Hide distant neighbor-star beacons (Sirius/Alpha Centauri) so only subtle background stars shine behind the aurora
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
          // Keep cloud shell flush (1.004 * rE) and atmosphere shell tight (1.016 * rE) around earth.mesh (1.000 * rE)
          // so only one clean concentric horizon limb renders (no detached low-poly cloud facet or double rim).
          const sVis = earth.tiltPivot?.scale?.x || 1.0;
          if (earth.cloudMesh) {
            earth.cloudMesh.visible = true;
            earth.cloudMesh.scale.setScalar(rE * 1.004);
          }
          if (earth.atmoMesh) {
            earth.atmoMesh.visible = true;
            earth.atmoMesh.scale.setScalar(rE * 1.016 * sVis);
            if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.42;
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
                // Root aurora base inside Earth's upper atmosphere while altitude fade in the fragment shader smoothly
                // dissolves alpha to 0.0 above Earth's surface (rE + 0.08 -> rE + 0.85) so no depth-clip line appears.
                aur.north.position.y = rE * 0.88;
                aur.north.scale.set(rE * 0.65, rE * 1.55, rE * 0.65);
                if (!aur.north.userData.__issLimbMatV3 && aur.mat) {
                  const rm = aur.mat.clone();
                  rm.blending = 2; // AdditiveBlending
                  rm.transparent = true;
                  rm.depthWrite = false;
                  rm.depthTest = true;
                  rm.side = 2;
                  rm.uniforms = {
                    uTime: { value: 0 },
                    uIntensity: { value: 2.0 },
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
                      // Radial altitude above Earth's surface: smoothly fade to 0 before reaching the surface so no hard depth-clip line forms
                      float alt = length(vWorldPos - uEarthPos) - uEarthR;
                      float surfSoft = smoothstep(0.06, 0.82, alt);
                      if (surfSoft < 0.002) discard;
                      float ang = vUv.x * 6.2831853;
                      float meander = sin(ang * 2.0 + uTime * 0.40) * 0.50 + cos(ang * 5.0 - uTime * 0.34) * 0.30;
                      float ribbonA = smoothstep(0.08, 0.58, 0.5 + 0.5 * sin(ang + 1.35 + meander * 0.42));
                      float ribbonB = smoothstep(0.24, 0.74, 0.5 + 0.5 * cos(ang * 2.0 - 0.70 - meander * 0.46));
                      float ribbonMask = clamp(0.22 + ribbonA * 0.78 + ribbonB * 0.48, 0.0, 1.0);
                      float topH = 0.56 + 0.42 * pow(0.5 + 0.5 * sin(ang * 3.0 + 1.1 + meander * 1.1 + uTime * 0.36), 1.2)
                                 * (0.76 + 0.24 * cos(ang * 7.0 - uTime * 0.45));
                      float baseW = 0.05 * sin(ang * 3.0 + uTime * 0.52) + 0.025 * cos(ang * 8.0 - uTime * 0.72);
                      float yRaw = clamp(vUv.y - baseW, 0.0, 1.0);
                      float yn = yRaw / max(topH, 0.28);
                      if (yn > 1.0) discard;
                      vec2 rayUv = vec2(ang * 7.5 + meander * 1.5, yn * 1.2 - uTime * 0.22);
                      float shimmer = n2(rayUv * vec2(3.6, 1.0) + vec2(uTime * 0.55, 0.0));
                      float fineRay = pow(n2(vec2(ang * 24.0 - uTime * 0.80 + meander * 2.0, yn * 0.70)), 1.5);
                      float curtains = (0.32 + 0.52 * shimmer + 0.64 * fineRay) * ribbonMask;
                      float bot = smoothstep(0.0, 0.22, yn) * surfSoft;
                      float top = pow(smoothstep(1.0, 0.18, yn), 1.35);
                      vec3 N = normalize(vWorldN);
                      vec3 V = normalize(cameraPosition - vWorldPos);
                      // Wide grazing-angle silhouette fade (0 at |N.V| <= 0.24) so cylinder ends never appear on screen
                      float edgeSoft = pow(smoothstep(0.24, 0.76, abs(dot(N, V))), 1.35);
                      // Altitude-driven emerald -> cyan -> luminous violet-magenta spectrum
                      float altNorm = clamp(alt / 3.1, 0.0, 1.0);
                      vec3 col = mix(vec3(0.08, 0.98, 0.48), vec3(0.16, 0.88, 0.96), smoothstep(0.10, 0.42, altNorm));
                      col = mix(col, vec3(0.76, 0.22, 1.0), smoothstep(0.36, 0.82, altNorm));
                      float a = clamp(curtains * bot * top * edgeSoft * uIntensity * 0.62, 0.0, 0.72);
                      if (a < 0.004) discard;
                      gl_FragColor = vec4(col * a * 1.60, a);
                    }\`;
                  rm.needsUpdate = true;
                  aur.north.material = rm;
                  aur.north.userData.__issLimbMatV3 = rm;
                }
                if (aur.north.userData.__issLimbMatV3) {
                  aur.north.userData.__issLimbMatV3.uniforms.uTime.value = t * 1.40;
                  aur.north.userData.__issLimbMatV3.uniforms.uIntensity.value = _lerp(2.05, 2.45, lu);
                  aur.north.userData.__issLimbMatV3.uniforms.uEarthPos.value.copy(ep);
                  aur.north.userData.__issLimbMatV3.uniforms.uEarthR.value = rE * sVis;
                }
              }
              if (aur.south) aur.south.visible = false;
            }
          }
          cam.fov = 45;
          cam.updateProjectionMatrix();
          cam.position.set(cx, cy, cz);
          cam.lookAt(ep.x, ep.y + rE * _lerp(0.64, 0.72, lu), ep.z);
          g.world.followSky(cam.position);
        };
      }
    }`
  },

  S05: {
    stillAt: 0.68,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.launchSim.autoGuide = true;
      g.launchSim.startMission('apollo11', 'kennedy');
      g.launchSim.ignite();
      g.launchSim.tCount = 0.05;
      window.__s05OrbSwitched = false;
      window.__s05SepDone = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const ls = g.launchSim;
      if (!ls) return;
      // Continuously strip tiny bottom telemetry strip & top nav buttons; show ONLY crisp 1.32x 2D Keplerian ORBITAL ARC widget!
      const lhud = document.getElementById('launch-hud');
      if (lhud) {
        lhud.querySelectorAll('.lh-top, .lh-bot, .lh-center, .lh-msg, .lh-acts').forEach(el => { el.style.display = 'none'; });
        const orbBox = lhud.querySelector('.lh-orb-box');
        if (orbBox) {
          orbBox.classList.remove('collapsed');
          orbBox.style.transform = 'scale(1.32)';
          orbBox.style.transformOrigin = 'top right';
          orbBox.style.top = '26px';
          orbBox.style.right = '26px';
          orbBox.style.display = t >= 2.15 ? '' : 'none';
        }
      }
      if (t < 2.15) {
        const lu = _ease(t / 2.15);
        const rktY = ls.rkt?.root?.position?.y || 0;
        const shake = 0.14 * (1 - lu * 0.3);
        window.__trailerPreRender = (sc, cam) => {
          cam.fov = _lerp(50, 56, lu);
          cam.updateProjectionMatrix();
          cam.position.set(_lerp(18, 25, lu) + Math.sin(f * 2.5) * shake, rktY + _lerp(4.2, 8.5, lu), _lerp(20, 27, lu));
          cam.lookAt(0, rktY + 8.5, 0);
        };
      } else {
        if (!window.__s05OrbSwitched) {
          window.__s05OrbSwitched = true;
          window.__trailerPreRender = null;
          // True circular LEO orbital insertion (215 km, 7.82 km/s -> positive periapsis & closed ORBIT badge!) matching V04 "Orbital insertion nominal."!
          ls.setAscentState(215, 7.82, 89, 2);
          ls.fuel2 = 0.42;
        }
        if (!window.__s05SepDone && t >= 4.25) {
          window.__s05SepDone = true;
          try { ls.separateStage(true); } catch {}
        }
        const lu = _ease((t - 2.15) / (total / 60 - 2.15));
        ls.camAz = _lerp(0.68, 1.28, lu);
        ls.camEl = _lerp(0.16, 0.28, lu);
        ls.camDist = _lerp(24, 30, lu);
      }
    }`
  },

  // =========================================================================
  // ACT 2 - LINGERING SOLAR SYSTEM FLIGHT, JOVIAN ORBITS, MOONS & WORLDS (S06-S16)
  // =========================================================================
  S06: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('jupiter', false);
      const jup = g.world.bodies.get('jupiter');
      if (jup) {
        // Arrange the 4 iconic Galilean moons (Io, Europa, Ganymede, Callisto) cleanly across the sunlit flank so they gleam in Jupiter's orbit!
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
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const jp = jup.worldPos;
      const sunAng = Math.atan2(-jp.z, -jp.x);
      // Lingering majestic orbital glide sweeping around sunlit Jupiter & Io with >= 60px headroom and uncropped Io!
      const az = sunAng + _lerp(-0.88, -0.32, ue);
      const el = _lerp(0.14, 0.24, ue);
      const dist = jup.radius * _lerp(3.64, 3.28, ue);
      const cx = jp.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = jp.y + Math.sin(el) * dist;
      const cz = jp.z + Math.sin(az) * Math.cos(el) * dist;
      // Mk.IV frigate banking smoothly along Jupiter's luminous equatorial orbit
      const sAz = az + 0.17;
      const sDist = dist * 0.78;
      const sx = jp.x + Math.cos(sAz) * sDist;
      const sy = jp.y + Math.sin(el) * dist * 0.58 - 2.0;
      const sz = jp.z + Math.sin(sAz) * sDist;
      const nextAz = sAz + 0.05;
      const tx = jp.x + Math.cos(nextAz) * sDist;
      const tz = jp.z + Math.sin(nextAz) * sDist;
      g.G.pos.set(sx, sy, sz);
      g.G.boostT = 4;
      g.G.speed = 64;
      g.ship.root.position.set(sx, sy, sz);
      g.ship.root.lookAt(tx, sy + 0.5, tz);
      g.ship.root.rotateZ(-0.24);
      g.ship.root.visible = true;
      window.__trailerPreRender = (sc, cam) => {
        // Hide stray spacecraft icons, base pads, horizontal belt stripe, edge-border outer moons & clipped UV aurora arcs for spotless cinema!
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const mid of ['europa', 'ganymede', 'callisto']) { const mb = g.world.bodies.get(mid); if (mb?.group) mb.group.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        const jAur = g.LivingCosmos?.auroras?.get?.('jupiter');
        if (jAur?.north) jAur.north.visible = false;
        if (jAur?.south) jAur.south.visible = false;
        if (jAur?.mat?.uniforms?.uIntensity) jAur.mat.uniforms.uIntensity.value = 0;
        cam.fov = 44;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(jp.x + Math.cos(sunAng + 0.12) * jup.radius * 0.22, jp.y - jup.radius * 0.04, jp.z + Math.sin(sunAng + 0.12) * jup.radius * 0.22);
        cam.rotateZ(-0.040);
        g.world.followSky(cam.position);
      };
    }`
  },

  S07: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('saturn', false);
      const sat = g.world.bodies.get('saturn');
      if (sat) {
        const sp = sat.worldPos;
        const sunAng = Math.atan2(-sp.z, -sp.x);
        const startAng = sunAng - 0.85;
        const r = sat.radius * 1.72;
        g.G.pos.set(sp.x + Math.cos(startAng) * r, sp.y + 1.8, sp.z + Math.sin(startAng) * r);
        g.G.heading = Math.atan2(-Math.sin(startAng), Math.cos(startAng));
      }
      g.G.boostT = 12;
      g.G._freeOverdriveT = 12;
      g.G.speed = 82;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sat = g.world.bodies.get('saturn');
      if (!sat) return;
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const sp = sat.worldPos;
      const sunAng = Math.atan2(-sp.z, -sp.x);
      // Lingering sunlit ring-skim weaving gracefully over Saturn's sprawling golden ring plane & icy boulders!
      const ang = sunAng + _lerp(-1.12, -0.34, ue);
      const r = sat.radius * _lerp(2.12, 1.72, ue);
      const py = sp.y + Math.sin(u * Math.PI * 1.1) * 2.6 + 2.8;
      const sx = sp.x + Math.cos(ang) * r;
      const sz = sp.z + Math.sin(ang) * r;
      const nextAng = ang + 0.04;
      const tx = sp.x + Math.cos(nextAng) * r;
      const tz = sp.z + Math.sin(nextAng) * r;
      const fwd = new THREE.Vector3(tx - sx, 0.03, tz - sz).normalize();
      g.G.pos.set(sx, py, sz);
      g.G.heading = Math.atan2(fwd.x, fwd.z);
      g.G.boostT = 6;
      g.G._freeOverdriveT = 6;
      g.G.speed = 88;
      g.ship.root.position.set(sx, py, sz);
      g.ship.root.rotation.set(0.05, g.G.heading, -0.32);
      g.ship.root.visible = true;
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      window.__trailerPreRender = (sc, cam) => {
        cam.fov = 52;
        cam.updateProjectionMatrix();
        cam.position.set(
          sx - fwd.x * 7.8 + right.x * 3.0,
          py + 2.1,
          sz - fwd.z * 7.8 + right.z * 3.0
        );
        // Frame BOTH the banking Mk.IV starship in lower-left foreground AND Saturn + sprawling sunlit rings & ice boulders!
        cam.lookAt(
          _lerp(sx + fwd.x * 14, sp.x, 0.34),
          _lerp(py - 0.3, sp.y + 1.5, 0.34),
          _lerp(sz + fwd.z * 14, sp.z, 0.34)
        );
        cam.rotateZ(-0.075);
        g.world.followSky(cam.position);
      };
    }`
  },

  S08: {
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
      const u = _ease(f / Math.max(1, total - 1));
      const up = ura.worldPos;
      const sunAng = Math.atan2(-up.z, -up.x);
      // Serene outer-system orbital sweep framing 100% UNCROPPED sideways-ringed Uranus (generous top & bottom margins around outermost vertical rings!) & banking starship!
      const az = sunAng + _lerp(-0.76, 0.14, u);
      const el = _lerp(0.12, 0.20, u);
      const dist = ura.radius * _lerp(5.55, 5.30, u);
      const cx = up.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = up.y + Math.sin(el) * dist;
      const cz = up.z + Math.sin(az) * Math.cos(el) * dist;
      const sAz = az - 0.14;
      const sDist = dist * 0.74;
      g.G.pos.set(up.x + Math.cos(sAz) * sDist, up.y + Math.sin(el) * dist * 0.18 - 0.3, up.z + Math.sin(sAz) * sDist);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.lookAt(up.x + Math.cos(sAz + 0.5) * sDist, up.y + 0.6, up.z + Math.sin(sAz + 0.5) * sDist);
      g.ship.root.rotateZ(0.22);
      g.ship.root.visible = true;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
        });
        cam.fov = 48;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(up.x, up.y + ura.radius * 0.14, up.z);
        g.world.followSky(cam.position);
      };
    }`
  },

  S09: {
    stillAt: 0.60,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('saturn', false);
      const sat = g.world.bodies.get('saturn');
      const jup = g.world.bodies.get('jupiter');
      if (sat && jup) {
        g.G.pos.copy(sat.worldPos).add(new THREE.Vector3(sat.radius * 3.5, 18, sat.radius * 3.5));
        g.G.heading = Math.atan2(jup.worldPos.x - g.G.pos.x, jup.worldPos.z - g.G.pos.z);
      }
      g.G.boostT = 10;
      g.G._freeOverdriveT = 10;
      g.G.speed = 180;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const fwd = new THREE.Vector3(Math.sin(g.G.heading), 0, Math.cos(g.G.heading));
      g.G.pos.addScaledVector(fwd, 5.5 + ue * 9.0);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.rotation.set(0, g.G.heading, Math.sin(u * Math.PI) * 0.14);
      g.ship.root.visible = true;
      g.warpTunnel?.update?.(dt, g.G.pos, g.G.heading, _lerp(0.45, 1.0, ue), _lerp(0.35, 1.0, ue));
      g.composer.warpIntensity = _lerp(0.45, 1.0, ue);
      if (u > 0.91) g.composer.flash = Math.min(0.85, (u - 0.91) / 0.09 * 0.85);
      window.__trailerPreRender = (sc, cam) => {
        cam.fov = _lerp(58, 74, ue);
        cam.updateProjectionMatrix();
        cam.position.copy(g.G.pos).addScaledVector(fwd, -5.8).add(new THREE.Vector3(0, 1.35, 0));
        cam.lookAt(g.G.pos.x + fwd.x * 26, g.G.pos.y + 0.5, g.G.pos.z + fwd.z * 26);
        g.world.followSky(cam.position);
      };
    }`
  },

  S10: {
    stillAt: 0.50,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.flyToComet('comet_67p');
      g.composer.flash = 0.35;
      g.composer.warpIntensity = 0;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const tgt = window.CosmicEvents.getCometTarget('comet_67p');
      if (!tgt?.worldPos) return;
      const u = _ease(f / Math.max(1, total - 1));
      const cp = tgt.worldPos;
      const toSun = cp.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      const ang = _lerp(-0.58, 0.74, u);
      const stand = _lerp(13.8, 9.0, u);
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
        cam.fov = 48;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(cp.x - toSun.x * 2.8, cp.y + 0.3, cp.z - toSun.z * 2.8);
        cam.rotateZ(0.065);
        g.world.followSky(cam.position);
      };
    }`
  },

  S11: {
    stillAt: 0.50,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('mars', false);
      const mars = g.world.bodies.get('mars');
      if (mars) {
        const mp = mars.worldPos;
        const toSun = mp.clone().negate().normalize();
        const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
        window.__s11Start = mp.clone().addScaledVector(toSun, mars.radius * 2.15).addScaledVector(side, mars.radius * 0.90).add(new THREE.Vector3(0, mars.radius * 0.82, 0));
        window.__s11End = mp.clone().addScaledVector(toSun, mars.radius * 1.26).addScaledVector(side, mars.radius * 0.34).add(new THREE.Vector3(0, mars.radius * 0.22, 0));
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const mars = g.world.bodies.get('mars');
      if (!mars || !window.__s11Start) return;
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const pos = window.__s11Start.clone().lerp(window.__s11End, ue);
      const dir = window.__s11End.clone().sub(window.__s11Start).normalize();
      g.G.pos.copy(pos);
      g.ship.root.position.copy(pos);
      g.ship.root.lookAt(pos.clone().add(dir));
      g.ship.root.visible = true;
      // Stay strictly inside PEAK incandescent plasma bow-shock window (0.16 -> 0.56) for continuous roaring fire across ALL 3.21s!
      const progress = _lerp(0.16, 0.56, ue);
      window.CosmicEvents.triggerEntryFX('mars', progress, g.ship.root, g.camera);
      g.composer.bloomStrength = 0.85;
      const shake = 0.06 + u * 0.14;
      if (u > 0.92) g.composer.flash = Math.min(0.85, (u - 0.92) / 0.08 * 0.85);
      window.__trailerPreRender = (sc, cam) => {
        // Hide space landing base reticles & stray signatures so zero floating HUD/reticle rings appear beside Mars!
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        cam.fov = _lerp(52, 60, ue);
        cam.updateProjectionMatrix();
        const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        // Dynamic 3/4 chase perspective showing blazing plasma bow-shock wrapping cleanly around the plunging nose!
        cam.position.copy(pos)
          .addScaledVector(dir, -4.8)
          .addScaledVector(right, 3.0)
          .add(new THREE.Vector3(Math.sin(f * 3.9) * shake, 1.9 + Math.cos(f * 4.7) * shake, 0));
        cam.lookAt(
          _lerp(pos.x, mars.worldPos.x, 0.20),
          _lerp(pos.y - 0.1, mars.worldPos.y, 0.20),
          _lerp(pos.z, mars.worldPos.z, 0.20)
        );
        g.world.followSky(cam.position);
      };
    }`
  },

  S12: {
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
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const rx = _lerp(-6, 17, ue) + Math.sin(u * Math.PI) * 3.8;
      const rz = _lerp(-2, -23, ue);
      const ry = surf.getHeight(rx, rz);
      const nx = _lerp(-6, 17, Math.min(1, ue + 0.02)) + Math.sin(Math.min(1, u + 0.02) * Math.PI) * 3.8;
      const nz = _lerp(-2, -23, Math.min(1, ue + 0.02));
      const hdg = Math.atan2(nx - rx, nz - rz);
      surf.pos.set(rx, ry, rz);
      surf.vel.set((nx - rx) * 45, 0, (nz - rz) * 45);
      if (surf.rover) {
        surf.rover.active = true;
        surf.rover.heading = hdg;
        surf.rover.driftCharge = u < 0.55 ? _lerp(0.35, 1.0, u / 0.55) : 1.0;
        surf.rover.driftStage = u < 0.45 ? 1 : 2;
        surf.rover.driftSurgeT = u >= 0.52 ? 2.5 : 0;
        if (surf.rover.model?.root) {
          surf.rover.model.root.position.set(rx, ry + 0.42, rz);
          surf.rover.model.root.rotation.set(0, hdg + 0.24 * Math.sin(u * Math.PI), -0.14 * Math.sin(u * Math.PI));
        }
      }
      window.__trailerPreRender = (sc, cam) => {
        // Hide companion robot pod, Mars props/clutter, sample canisters, waypoint rings, trivia orbs & foreground boulders obstructing the rover!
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
            // Keep ONLY the Hover-Rover, sculpted Martian terrain, distant horizon mountain ring, skyDome & swirling dust-devil particles (zero flat-shaded boulders/slabs blocking the rover!)
            if (!inRover && obj !== surf.horizonMesh && obj !== surf.mountainRing) {
              obj.geometry?.computeBoundingSphere?.();
              const rad = (obj.geometry?.boundingSphere?.radius || 0) * Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
              if (rad < 80) obj.visible = false;
            }
          }
        });
        cam.fov = _lerp(56, 62, ue);
        cam.updateProjectionMatrix();
        const fwdX = Math.sin(hdg), fwdZ = Math.cos(hdg);
        const sideX = -fwdZ, sideZ = fwdX;
        // Elevated smooth chase angle well above Martian hills so NO terrain wall slab ever clips the left frame edge!
        const cx = rx - fwdX * 8.2 + sideX * 2.4;
        const cz = rz - fwdZ * 8.2 + sideZ * 2.4;
        const cy = Math.max(surf.getHeight(cx, cz) + 4.2, ry + 3.8);
        cam.position.set(cx, cy, cz);
        cam.lookAt(rx + fwdX * 5.2, ry + 1.4, rz + fwdZ * 5.2);
      };
    }`
  },

  S13: {
    stillAt: 0.50,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const marsBase = { bodyId: 'mars', mission: { bodyId: 'mars', name: 'Mars', word: 'MARS', landmark: 'Valles Marineris' } };
      g.enterPlanetSurface(marsBase);
      g.surface?.setSkyTime?.('dusk', { instant: true });
      if (g.surface?.rover?.active) g.triggerRover();
      // Deploy Jet-Glider wings wide open BEFORE warmup so wings are 100% unfolded on frame 0!
      if (g.surface) {
        g.surface._jetGliderActive = true;
        if (g.surface.companion) g.surface.companion.visible = false;
        const gw0 = g.surface.astronaut?.root?.userData?.gliderWings || g.surface.astronaut?.userData?.gliderWings;
        if (gw0) {
          gw0.visible = true;
          gw0.userData?.setDeploy?.(1.0);
          gw0.scale.setScalar(1.52);
        }
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const rawU = f / Math.max(1, total - 1);
      // Blend linear velocity (78%) + ease (22%) so the Mars glider keeps soaring dynamically right through the cut with zero late-frame stall!
      const u = rawU * 0.78 + _ease(rawU) * 0.22;
      // Exhilarating fast ridge-skimming glide over open Martian dunes toward Mars's Mie-scattered pale steel-blue dusk horizon glow!
      const sd = surf.sunDir ? surf.sunDir.clone().setY(0).normalize() : new THREE.Vector3(0.55, 0, -0.83).normalize();
      const startX = -22, startZ = -18;
      const ax = startX + sd.x * _lerp(0, 96, u);
      const az = startZ + sd.z * _lerp(0, 96, u);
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
      // Dynamic banking roll & 45-deg sweeping orbital chase camera so terrain rushes past beneath open blue Martian twilight!
      const bankRoll = _lerp(-0.32, 0.26, u);
      const divePitch = _lerp(1.36, 1.46, u);
      const camAng = _lerp(-0.44, 0.30, u);
      const camDist = _lerp(6.4, 4.5, u);
      const camOffX = (right.x * Math.cos(camAng) + sd.x * Math.sin(camAng)) * camDist;
      const camOffZ = (right.z * Math.cos(camAng) + sd.z * Math.sin(camAng)) * camDist;
      const camOffY = _lerp(1.55, 0.90, u);
      window.__trailerPreRender = (sc, cam) => {
        // Apply aerodynamic wingsuit pitch INSIDE preRender (AFTER surf.update!) & force DoubleSide on BOTH cyan wing panels!
        if (gw) {
          gw.visible = true;
          gw.userData?.setDeploy?.(1.0);
          gw.scale.setScalar(1.58);
          gw.traverse(ch => {
            if (ch.isMesh && ch.material) ch.material.side = 2; // DoubleSide so BOTH left & right cyan wings shine cleanly from every angle!
          });
        }
        if (surf.astronaut?.root) {
          surf.astronaut.root.position.set(ax, ay, az);
          surf.astronaut.root.rotation.order = 'YXZ';
          // True prone horizontal aerodynamic wingsuit flight banking dynamically across Martian dunes!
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
        // Sweeping side-chase camera tracking the banking horizontal wingsuit as Martian ridges race below!
        cam.position.set(ax + camOffX, ay + camOffY, az + camOffZ);
        cam.lookAt(ax + sd.x * _lerp(3.2, 1.8, u), ay - 0.35, az + sd.z * _lerp(3.2, 1.8, u));
      };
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
      const u = _ease(f / Math.max(1, total - 1));
      const st = surf._planetModState;
      // Closer heroic Steadicam framing BOTH shimmering golden Kraken Mare AND a bold ~25%-width 8-rotor NASA Dragonfly!
      const cx = _lerp(-11.5, -5.0, u);
      const cz = _lerp(-8.0, -11.5, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 3.8, _lerp(6.4, 7.4, u));
      const dx = _lerp(3.8, -3.6, u);
      const dz = _lerp(-22.0, -24.5, u);
      const dy = 6.9 + Math.sin(u * Math.PI) * 0.9;
      const lx = _lerp(1.2, -1.8, u);
      const ly = _lerp(4.4, 5.0, u);
      const lz = -24.0;
      window.__trailerPreRender = (sc, cam) => {
        // Hide ALL gameplay beacons, yellow-ring pedestals, Kraken Mare buoys, sample sites, Huygens pads & badge sprites!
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
              // Hide all buoy cylinders, yellow disc bases, sample posts & rock prop clusters on/around Kraken Mare!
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
          st.dragonfly.root.rotation.set(0.06, Math.atan2(-7.4, -2.5), -0.05);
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
      const ioBase = { bodyId: 'io', mission: { bodyId: 'io', name: 'Io', word: 'IO', landmark: 'Loki Patera' } };
      g.enterPlanetSurface(ioBase);
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _ease(f / Math.max(1, total - 1));
      // Elevated sweeping crane glide high above ALL obsidian rocks -> luminous sulfur plains, glowing Loki Patera lava lake, Prometheus plume & UNOBSTRUCTED colossal Jupiter!
      const cx = _lerp(13, 21, u);
      const cz = _lerp(10, 2, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 9.5, _lerp(12.5, 17.5, u));
      window.__trailerPreRender = (sc, cam) => {
        // Warm sunlit fill so far terrain ridges glow golden-ochre (NEVER pure-black silhouette slicing Jupiter!)
        if (surf.hemi) {
          surf.hemi.intensity = 2.8;
          if (surf.hemi.color?.setHex) surf.hemi.color.setHex(0xffd88c);
          if (surf.hemi.groundColor?.setHex) surf.hemi.groundColor.setHex(0x8a5818);
        }
        if (surf.scene.fog?.color) surf.scene.fog.color.setHex(0x523610);
        // Hide cyan landmark rings, sprites & any dark unlit far-horizon obsidian silhouettes or near-camera slabs!
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'TorusGeometry' || obj.geometry?.type === 'RingGeometry')) obj.visible = false;
          if (obj.isMesh && obj.material === surf.horizonMat) obj.visible = false;
          // Hide dark unlit obsidian crag InstancedMeshes (rockInstancedMat uses custom ShaderMaterial uniforms)
          if (obj.isInstancedMesh) {
            const u = obj.material?.uniforms;
            const c = u?.uColor?.value || u?.uBase?.value || u?.uTint?.value || obj.material?.color;
            const lum = c ? (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) : 0.0;
            if (lum < 0.35) obj.visible = false;
          }
          // Also brighten or hide any dark obsidian rock/caldera monolith mesh so ZERO pure-#000 slabs appear anywhere on Io!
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

  S16: {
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
      const u = _ease(f / Math.max(1, total - 1));
      const cx = _lerp(-10, 8, u);
      const cz = _lerp(6, -4, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 2.6, _lerp(4.0, 9.5, u));
      window.__trailerPreRender = (sc, cam) => {
        // Hide ALL floating cyan waypoint rings, hydrothermal sonar rings, landmark tags & yellow ringed Cassini scan halo!
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        const st = surf._planetModState;
        if (st?.cassini?.scanRing) st.cassini.scanRing.visible = false;
        // Bring Cassini cleanly into frame (never cropped at top edge!)
        if (st?.cassini?.root) {
          st.cassini.root.position.set(_lerp(18, 12, u), _lerp(16.5, 19.5, u), _lerp(-18, -22, u));
          st.cassini.root.scale.setScalar(1.25);
        }
        for (const sr of st?.sonarRings || []) { if (sr.mesh) sr.mesh.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && obj.geometry?.type === 'TorusGeometry') obj.visible = false;
          // Hide small cyan diamond crystal markers & sample beacon posts while keeping Enceladus ice terrain, geysers, Cassini & Saturn!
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
  // ACT 3 - SEAMLESS COSMIC ZOOM OUT & BACK IN PAST OORT CLOUD TO INTERSTELLAR SPACE (S17-S26)
  // =========================================================================
  S17: {
    stillAt: 0.65,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      window.SeamlessCosmicZoom.enter(0.10);
      window.SeamlessCosmicZoom.scale = 0.10;
      window.SeamlessCosmicZoom.targetScale = 0.10;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const scz = window.SeamlessCosmicZoom;
      const g = window.__cosmicGame;
      if (!scz) return;
      const u = _ease(f / Math.max(1, total - 1));
      // Continuous silky zoom OUT from glowing planetary orbits -> 3D Spherical Oort Cloud (settled from frame 0, ZERO belt stripe, ZERO selection rings!)
      const s = _lerp(0.14, 0.50, u);
      scz.scale = s;
      scz.targetScale = s;
      g.G.camAz = _lerp(0.18, 0.78, u);
      g.G.camEl = _lerp(0.32, 0.44, u);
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

  S18: {
    stillAt: 0.72,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      // Start directly in the lush barred-spiral Milky Way (0.76 -> 0.85) -> ZERO dark gap / ZERO selection rings!
      window.SeamlessCosmicZoom.enter(0.76);
      window.SeamlessCosmicZoom.scale = 0.76;
      window.SeamlessCosmicZoom.targetScale = 0.76;
      window.__s18SwitchedM31 = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const scz = window.SeamlessCosmicZoom;
      // Exact Bar 38 Beat 1 cut point: 77.679 + 2.143 = 79.821 s!
      // Part A (0 -> 2.143s): Barred-spiral Milky Way accelerating into a silky 14-frame beat-synced luminous flash transition!
      // Part B (2.143s -> 4.821s): Luminous flash resolves into tilted Hubble-grade Andromeda M31 filling >65% of frame!
      const cutT = 2.143;
      const flashWin = 0.14;
      if (t < cutT) {
        const lu = _ease(t / cutT);
        if (scz) {
          const s = _lerp(0.75, 0.90, lu);
          scz.scale = s;
          scz.targetScale = s;
        }
        const fIn = Math.max(0, (t - (cutT - flashWin)) / flashWin);
        // Pure warm golden radial star-bloom (ZERO flat grey/teal composer.flash wash!)
        g.composer.bloomStrength = _lerp(0.62, 1.95, fIn * fIn);
        g.composer.flash = 0;
        g.G.camAz = _lerp(0.78, 1.38, lu);
        g.G.camEl = _lerp(0.52, 0.64, lu);
        window.__trailerPreRender = (sc, cam) => {
          // Warm golden-amber radial bloom sprite anchored in front of camera peaking right on Bar 38 Beat 1 (79.821 s)!
          if (fIn > 0.005 && g.world.sunCorona) {
            if (!window.__s18GoldFlash) {
              const fm = g.world.sunCorona.material.clone();
              fm.uniforms = { uAmp: { value: 0 } };
              fm.blending = 2; // AdditiveBlending so deep-space blacks stay pure black outside the golden bloom!
              fm.transparent = true;
              fm.depthTest = false;
              fm.depthWrite = false;
              fm.fragmentShader = \`
                uniform float uAmp;
                varying vec2 vUv;
                void main() {
                  vec2 p = vUv * 2.0;
                  float r = length(p);
                  float core = exp(-r * r * 3.8);
                  float halo = exp(-r * r * 1.15) * 0.62;
                  vec3 col = mix(vec3(1.0, 0.64, 0.14), vec3(1.0, 0.95, 0.72), clamp(core * 1.2, 0.0, 1.0));
                  float a = clamp((core + halo) * uAmp, 0.0, 1.0) * smoothstep(1.0, 0.12, r);
                  gl_FragColor = vec4(col * a * 1.45, a);
                }\`;
              fm.needsUpdate = true;
              const fsp = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, fm);
              fsp.renderOrder = 99;
              sc.add(fsp);
              window.__s18GoldFlash = fsp;
            }
            const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
            window.__s18GoldFlash.visible = true;
            window.__s18GoldFlash.position.copy(cam.position).addScaledVector(fwd, 120);
            window.__s18GoldFlash.scale.set(220, 220, 1);
            window.__s18GoldFlash.material.uniforms.uAmp.value = fIn * fIn * 1.25;
          } else if (window.__s18GoldFlash) {
            window.__s18GoldFlash.visible = false;
          }
          if (scz?._layers) {
            if (scz._layers.ringMat1) scz._layers.ringMat1.opacity = 0;
            if (scz._layers.ringMat2) scz._layers.ringMat2.opacity = 0;
            if (scz._layers.solRingMat) scz._layers.solRingMat.opacity = 0;
            if (scz._layers.mwCoreMat) scz._layers.mwCoreMat.opacity = 0.25;
            if (scz._layers.mwMat?.uniforms?.uOpacity) scz._layers.mwMat.uniforms.uOpacity.value = 1.0;
            // Layer a lush barred-spiral Milky Way volumetric star-cloud & dust-lane disc directly inside mwDisc!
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
                  // Elongated warm golden Galactic Bar + 4 sweeping Perseus/Scutum-Centaurus/Orion-Cygnus spiral arms!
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
      } else {
        if (!window.__s18SwitchedM31) {
          window.__s18SwitchedM31 = true;
          window.__trailerPreRender = null;
          if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = false;
          if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
          try { scz?.exitToExternal?.(); } catch {}
          g.galaxyExplorer.open('wonders', 'andromeda');
          g.galaxyExplorer.camAz = 0.20;
          g.galaxyExplorer.camEl = 0.48;
          g.galaxyExplorer.camDist = 25.0;
          window.__m31SpiralDisc = null;
          window.__s18M31Flash = null;
        }
        const rawLu = (t - cutT) / (total / 60 - cutT);
        // Smooth linear + ease blend so Andromeda glides & zooms continuously right up to 82.5s (zero late-shot freeze!)
        const lu = rawLu * 0.72 + _ease(rawLu) * 0.28;
        const flashOut = Math.max(0, 1.0 - (t - cutT) / 0.20);
        g.composer.flash = 0;
        g.galaxyExplorer.camAz = _lerp(0.20, 0.76, lu);
        g.galaxyExplorer.camEl = _lerp(0.48, 0.34, lu);
        g.galaxyExplorer.camDist = _lerp(25.0, 18.0, lu);
        g.composer.bloomStrength = _lerp(0.38, 1.65, flashOut * flashOut);
        if (g.galaxyExplorer.scene) {
          // Warm golden-amber bloom fade-out directly over M31's core during the first 12 frames (pure gold, zero grey wash!)
          if (flashOut > 0.005 && g.world.sunCorona) {
            if (!window.__s18M31Flash) {
              const fm = g.world.sunCorona.material.clone();
              fm.uniforms = { uAmp: { value: 0 } };
              fm.blending = 2;
              fm.transparent = true;
              fm.depthTest = false;
              fm.depthWrite = false;
              fm.fragmentShader = \`
                uniform float uAmp;
                varying vec2 vUv;
                void main() {
                  vec2 p = vUv * 2.0;
                  float r = length(p);
                  float core = exp(-r * r * 3.4);
                  float halo = exp(-r * r * 1.1) * 0.58;
                  vec3 col = mix(vec3(1.0, 0.64, 0.14), vec3(1.0, 0.95, 0.72), clamp(core * 1.2, 0.0, 1.0));
                  float a = clamp((core + halo) * uAmp, 0.0, 1.0) * smoothstep(1.0, 0.10, r);
                  gl_FragColor = vec4(col * a * 1.45, a);
                }\`;
              fm.needsUpdate = true;
              const fsp = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, fm);
              fsp.renderOrder = 99;
              g.galaxyExplorer.root.add(fsp);
              window.__s18M31Flash = fsp;
            }
            window.__s18M31Flash.visible = true;
            window.__s18M31Flash.position.set(0, 0, 0);
            window.__s18M31Flash.scale.set(42, 42, 1);
            window.__s18M31Flash.material.uniforms.uAmp.value = flashOut * flashOut * 1.25;
          } else if (window.__s18M31Flash) {
            window.__s18M31Flash.visible = false;
          }
          g.galaxyExplorer.scene.traverse(obj => {
            // Hide EVERY hazy sprite (core bulge wash, foggy nebula circles, M110/M32 orbs & label chips!) so ZERO white blowout!
            if (obj.isSprite) obj.visible = false;
            // Keep crisp pinpoint background & halo starfield Points sparkling softly around our sculpted M31 spiral!
            if (obj.isPoints && obj.material) {
              if (typeof obj.material.size === 'number') obj.material.size = Math.min(obj.material.size, 0.24);
              obj.material.opacity = 0.65;
            }
          });
          // Authentic tilted Hubble Andromeda M31: sweeping diagonal elliptical disk, ivory-gold core, organic flocculent sapphire-indigo spiral arms, braided dark umber dust lanes, and subtle M32/M110 companion glows!
          if (!window.__m31SpiralDisc && g.world.sunCorona) {
            const mat = g.world.sunCorona.material.clone();
            mat.uniforms = { uTime: { value: 0 } };
            mat.blending = 1; // NormalBlending so dark dust lanes & rich tonal contrast never additively clip white!
            mat.transparent = true;
            mat.depthWrite = false;
            mat.depthTest = true;
            mat.side = 2; // DoubleSide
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
                // Classic diagonal Hubble Andromeda M31 framing (tilted ~24 deg on sky, steep ~70 deg disk inclination!)
                vec2 raw = vUv * 2.0;
                float cR = 0.914, sR = -0.406;
                vec2 pr = vec2(raw.x * cR - raw.y * sR, raw.x * sR + raw.y * cR);
                vec2 p = vec2(pr.x * 1.12, pr.y * 2.20);
                float r = length(p);
                float ang = atan(p.y, p.x);
                // Delicate, Hubble-accurate companion dwarf ellipticals M32 & M110 (subtle ivory smudges, never giant bright blobs!)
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
                // Flocculent multi-arm spiral with organic fbm warp (ZERO concentric target rings!)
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
                // Soft elliptical ivory-gold central bulge + deep sapphire-indigo & twilight-violet outer star clouds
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
          if (window.__m31SpiralDisc) window.__m31SpiralDisc.rotation.z = 0.08 + lu * 0.24;
        }
      }
    }`
  },

  S19: {
    stillAt: 0.58,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      // Position far in deep interstellar void (NOT over Earth!) & cancel any intro fly-in so pure deep-space nebula + Doppler Starbow Hyper-Warp leads seamlessly into TRAPPIST-1e!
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
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const b of g.world.bodies.values()) { if (b?.group) b.group.visible = false; }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        // Also hide distant neighbor-star beacon groups & lens flare so zero stray orange/double star dots photobomb the interstellar starbow!
        if (!Array.isArray(window.__s29HiddenFar)) window.__s29HiddenFar = [];
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
          if (o.visible && o.isMesh && (o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'SphereGeometry') && o.scale.x > 1200 && o.scale.x < 12000) {
            const target = (o.parent && o.parent !== sc) ? o.parent : o;
            if (target.visible) { target.visible = false; window.__s29HiddenFar.push(target); }
          }
          if (o.visible && o.isPoints && o.parent && o.parent !== sc && o !== g.world.stars) {
            o.visible = false;
            window.__s29HiddenFar.push(o);
          }
        });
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
        // Advance internal starbow clock continuously + linear u so relativistic star streaks race across ALL 100% of frames with ZERO freeze!
        ij.t = t * 1.65;
        ij._drawStarbow(_lerp(0.14, 0.92, u), false);
      }
    }`
  },

  S20: {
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
      const u = _ease(f / Math.max(1, total - 1));
      // Clean unobstructed open alien vista framing glowing crimson M-dwarf star & giant crescent neighbor worlds!
      const cx = _lerp(-8, 4, u);
      const cz = _lerp(-14, -20, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 6.5, _lerp(8.5, 11.2, u));
      window.__trailerPreRender = (sc, cam) => {
        // Hide ALL monolith columns, cyan ring markers, foreground white blobs, trivia orbs & text sprites!
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'RingGeometry' || obj.geometry?.type === 'TorusGeometry')) obj.visible = false;
          // Hide black basalt monolith pillars (vertical boxes/cylinders/instanced columns) & white beacon props!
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

  S21: {
    stillAt: 0.55,
    warmupFrames: 20,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.galaxyExplorer.open('wonders', 'sgr_a');
      g.galaxyExplorer.camAz = 0.16;
      g.galaxyExplorer.camEl = 0.14;
      g.galaxyExplorer.camDist = 34;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const gx = window.__cosmicGame.galaxyExplorer;
      if (!gx) return;
      const u = _ease(f / Math.max(1, total - 1));
      gx.camAz = _lerp(0.16, 0.86, u);
      gx.camEl = _lerp(0.14, 0.34, u);
      gx.camDist = _lerp(34, 21, u);
    }`
  },

  S22: {
    stillAt: 0.52,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      // Dive smoothly from luminous 3D Spherical Oort Cloud shell (0.50) past giant orbits straight into the glowing Solar System (0.00s blackdetect, ZERO selection rings, ZERO belt stripe!)
      window.SeamlessCosmicZoom.enter(0.50);
      window.SeamlessCosmicZoom.scale = 0.50;
      window.SeamlessCosmicZoom.targetScale = 0.50;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const scz = window.SeamlessCosmicZoom;
      const g = window.__cosmicGame;
      if (!scz) return;
      const u = _ease(f / Math.max(1, total - 1));
      const s = _lerp(0.50, 0.14, u);
      scz.scale = s;
      scz.targetScale = s;
      g.composer.bloomStrength = 1.24;
      g.G.camAz = _lerp(1.22, 0.30, u);
      g.G.camEl = _lerp(0.46, 0.30, u);
      window.__trailerPreRender = () => {
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (scz._layers) {
          if (scz._layers.ringMat1) scz._layers.ringMat1.opacity = 0;
          if (scz._layers.ringMat2) scz._layers.ringMat2.opacity = 0;
          if (scz._layers.solRingMat) scz._layers.solRingMat.opacity = 0;
          if (scz._layers.localMat?.uniforms?.uOpacity && s > 0.28) scz._layers.localMat.uniforms.uOpacity.value = Math.max(scz._layers.localMat.uniforms.uOpacity.value, 0.98);
          if (scz._layers.speckMat?.uniforms?.uOpacity) scz._layers.speckMat.uniforms.uOpacity.value = Math.max(scz._layers.speckMat.uniforms.uOpacity.value, 0.90);
        }
        scz._cosmicGroup?.traverse?.(o => {
          if (o.isMesh && (o.geometry?.type === 'RingGeometry' || o.geometry?.type === 'TorusGeometry')) o.visible = false;
        });
      };
    }`
  },

  S23: {
    stillAt: 0.50,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicHistoryLab.openCompare('earth', 'scale');
      // Strip ALL modal chrome, scrollbar, mode tab bar & crowded rocky pills -> pure 100% full-bleed 3D Scale & Gravity Drop showcase!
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
        const hideSel = '.v9-modal-hdr,.v9-lab-hdr,.v9-hdr,.v9-lab-tabs,#v9-lab-worlds,.s3d-presets,.s3d-mode-bar,.s3d-mode-btn,.s3d-toolbar,.s3d-hud-tl,.s3d-hint-pill,.s3d-hud-br,.s3d-catalog-wrap,.s3d-catalog,.s3d-active-row,.s3d-search-row,.s3d-controls,[role="tablist"]';
        modal.querySelectorAll(hideSel).forEach(el => { el.style.display = 'none'; });
        modal.querySelectorAll('.s3d-mode-btn').forEach(btn => { if (btn.parentElement) btn.parentElement.style.display = 'none'; });
        const body = modal.querySelector('#v9-lab-body');
        if (body) {
          body.style.padding = '0';
          body.style.height = '100vh';
          body.style.overflow = 'hidden';
          if (body.previousElementSibling) body.previousElementSibling.style.display = 'none';
          Array.from(card.children).forEach(ch => { if (ch !== body && !ch.contains(body)) ch.style.display = 'none'; });
        }
        const stg = modal.querySelector('.s3d-stage, #s3d-stage');
        if (stg) { stg.style.height = '100vh'; stg.style.maxHeight = '100vh'; stg.style.borderRadius = '0'; stg.style.border = 'none'; }
        for (const rem of ['mercury', 'venus', 'mars', 'neptune']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
        const dp = modal.querySelector('#s3d-drop-pill');
        if (dp) { dp.style.transform = 'scale(1.42)'; dp.style.transformOrigin = 'top right'; dp.style.top = '32px'; dp.style.right = '42px'; }
      }
      window.CosmicHistoryLab.scaleSandbox.toggleGravityDrop(true);
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      if (!s) return;
      const u = _ease(f / Math.max(1, total - 1));
      s.targetYaw = _lerp(0.22, 0.58, u);
      s.targetPitch = _lerp(0.20, 0.30, u);
      const modal = document.getElementById('v9-compare-modal');
      if (modal) {
        modal.querySelectorAll('.s3d-mode-btn, [role="tablist"]').forEach(el => {
          el.style.display = 'none';
          if (el.classList?.contains('s3d-mode-btn') && el.parentElement) el.parentElement.style.display = 'none';
        });
      }
      const dp = document.getElementById('s3d-drop-pill');
      if (dp) { dp.style.transform = 'scale(1.92)'; dp.style.transformOrigin = 'top right'; dp.style.top = '28px'; dp.style.right = '36px'; }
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
      const u = _ease(f / Math.max(1, total - 1));
      const sp = new THREE.Vector3();
      st.root.getWorldPosition(sp);
      const fromEarth = sp.clone().sub(earth.worldPos).normalize();
      const side = new THREE.Vector3(-fromEarth.z, 0, fromEarth.x).normalize();
      const ang = _lerp(-0.56, 0.26, u);
      const dist = _lerp(5.85, 5.25, u);
      const cx = sp.x + (fromEarth.x * Math.cos(ang) + side.x * Math.sin(ang)) * dist;
      const cy = sp.y + _lerp(1.05, 0.68, u);
      const cz = sp.z + (fromEarth.z * Math.cos(ang) + side.z * Math.sin(ang)) * dist;
      const viewDir = new THREE.Vector3(sp.x - cx, sp.y - cy, sp.z - cz).normalize();
      const camRight = new THREE.Vector3().crossVectors(viewDir, new THREE.Vector3(0, 1, 0)).normalize();
      window.__trailerPreRender = (sc, cam) => {
        if (st.root) st.root.visible = true;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        // Hide all cosmic signature asteroids/spacecraft & comet so no stray debris floats near the title or Earth's limb
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        for (const [id, b] of g.world.bodies) {
          if (id !== 'earth' && id !== 'sun' && b?.group) b.group.visible = false;
        }
        // Hide distant neighbor-star beacons (Alpha Centauri A/B/Proxima triple-star blob!) so deep space behind the title is spotless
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
        // Keep cloud shell flush and atmosphere shell tight so Earth renders a single thin Rayleigh horizon rim
        const sVis = earth.tiltPivot?.scale?.x || 1.0;
        if (earth.cloudMesh) {
          earth.cloudMesh.scale.setScalar((earth.radius || 12.07) * 1.005);
        }
        if (earth.atmoMesh) {
          earth.atmoMesh.scale.setScalar((earth.radius || 12.07) * 1.018 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.56;
        }
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        cam.fov = 42;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        // Power-third framing keeping top-left "BUILD YOUR ODYSSEY" over dark space early & station torus clear of bottom edge
        const rShift = _lerp(1.26, 1.08, u);
        cam.lookAt(
          sp.x - camRight.x * rShift,
          sp.y + 0.52,
          sp.z - camRight.z * rShift
        );
        g.world.followSky(cam.position);
      };
    }`
  },

  S25: {
    stillAt: 0.50,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.openHangar();
      if (g.hangar) g.hangar.activeDemo = null;
      const hEl = document.getElementById('hangar');
      if (hEl) hEl.style.display = 'none';
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const u = _ease(f / Math.max(1, total - 1));
      if (g.hangar) g.hangar.activeDemo = null;
      const earth = g.world.bodies.get('earth');
      const ep = earth?.worldPos || new THREE.Vector3();
      const rE = earth?.radius || 12.07;
      // Place fleet showcase squarely on Earth's SUNLIT Blue Marble hemisphere so vibrant sunlit oceans & clouds glow behind all 3 hero models!
      const sunAng = Math.atan2(-ep.z, -ep.x);
      const aSun = sunAng + 0.42;
      const dockPos = new THREE.Vector3(ep.x + Math.cos(aSun) * (rE + 25), ep.y + 1.4, ep.z + Math.sin(aSun) * (rE + 25));
      const fromEarth = dockPos.clone().sub(ep).normalize();
      const side = new THREE.Vector3(-fromEarth.z, 0, fromEarth.x).normalize();
      // Gently sweep around the generously spaced 3-piece Mk.IV fleet showcase (Explorer Suit, Starship, Hover-Rover) with ZERO overlap, ZERO hoops & ZERO orbit lines!
      const ang = _lerp(-0.15, 0.15, u);
      const dist = _lerp(14.8, 13.4, u);
      const cx = dockPos.x + (fromEarth.x * Math.cos(ang) + side.x * Math.sin(ang)) * dist;
      const cy = dockPos.y + _lerp(2.4, 1.8, u);
      const cz = dockPos.z + (fromEarth.z * Math.cos(ang) + side.z * Math.sin(ang)) * dist;
      const faceYaw = Math.atan2(fromEarth.x, fromEarth.z);
      window.__trailerPreRender = (sc, cam) => {
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        const eAur = g.LivingCosmos?.auroras?.get?.('earth');
        if (eAur?.north) eAur.north.visible = false;
        if (eAur?.south) eAur.south.visible = false;
        // Wide 5.2-unit spacing along side axis guarantees >= 140px clean air between all 3 hero models across every frame!
        if (g.ship?.root) {
          g.ship.root.position.copy(dockPos);
          g.ship.root.rotation.set(0.04, faceYaw + 0.24, 0);
        }
        if (g.hangarRover?.root) {
          g.hangarRover.root.visible = true;
          g.hangarRover.root.position.copy(dockPos).addScaledVector(side, -5.2).addScaledVector(fromEarth, 0.5);
          g.hangarRover.root.position.y = dockPos.y - 0.15;
          g.hangarRover.root.rotation.set(0, faceYaw + 0.52, 0);
        }
        if (g.astronaut?.root) {
          g.astronaut.root.visible = true;
          g.astronaut.root.position.copy(dockPos).addScaledVector(side, 5.2).addScaledVector(fromEarth, 0.9);
          g.astronaut.root.position.y = dockPos.y - 0.25;
          g.astronaut.root.rotation.set(0, faceYaw - 0.30, 0);
        }
        // Hide ALL holographic aft/warp/stator/dscan gold & cyan rings + energy shields + floating bits on the Mk.IV ship/rover!
        if (g.ship?._aftHoloRings) for (const r of g.ship._aftHoloRings) { if (r.grp) r.grp.visible = false; else if (r) r.visible = false; }
        if (g.ship?._statorRings) for (const r of g.ship._statorRings) { if (r.grp) r.grp.visible = false; }
        if (g.ship?._gravRing) g.ship._gravRing.visible = false;
        if (g.ship?._wingmanGroup) g.ship._wingmanGroup.visible = false;
        if (g.ship?.dscanRing) g.ship.dscanRing.visible = false;
        if (g.ship?.rings) for (const r of g.ship.rings) { if (r) r.visible = false; }
        sc.traverse(o => {
          if (o.isMesh && o.material?.transparent && (o.geometry?.type === 'SphereGeometry' || o.geometry?.type === 'IcosahedronGeometry')) {
            o.geometry.computeBoundingSphere?.();
            const worldR = (o.geometry.boundingSphere?.radius || 1) * Math.max(o.scale.x, o.scale.y, o.scale.z);
            if (worldR > 1.8 && worldR < 40) o.visible = false;
          }
          if (o.isMesh && (o.geometry?.type === 'TorusGeometry' || o.geometry?.type === 'RingGeometry')) {
            o.geometry.computeBoundingSphere?.();
            const worldR = (o.geometry.boundingSphere?.radius || 1) * Math.max(o.scale.x, o.scale.y, o.scale.z);
            if (worldR > 0.35 && worldR < 25) o.visible = false;
          }
        });
        cam.fov = 40;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(dockPos.x, dockPos.y + 0.10, dockPos.z);
        g.world.followSky(cam.position);
      };
    }`
  },

  S26: {
    stillAt: 0.50,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('venus', false);
      g.G.pos.set(420, 38, 220);
      g.G.heading = Math.atan2(-g.G.pos.x, -g.G.pos.z);
      g.G.boostT = 10;
      g.G._freeOverdriveT = 10;
      g.G.speed = 115;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const u = f / Math.max(1, total - 1);
      const ue = _ease(u);
      const fwd = new THREE.Vector3(-g.G.pos.x, -g.G.pos.y * 0.4, -g.G.pos.z).normalize();
      g.G.pos.addScaledVector(fwd, 3.8 + ue * 2.4);
      g.G.heading = Math.atan2(fwd.x, fwd.z);
      g.G.boostT = 6;
      g.G._freeOverdriveT = 6;
      g.G.speed = 135;
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.rotation.set(-0.08, g.G.heading, 0.36);
      g.ship.root.visible = true;
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      window.__trailerPreRender = (sc, cam) => {
        // Hide belt stripe, orbit lines & translucent overdrive energy bubble shield around the Mk.IV starship!
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        g.ship.root.traverse(o => {
          if (o.isMesh && o.material?.transparent && (o.geometry?.type === 'SphereGeometry' || o.geometry?.type === 'IcosahedronGeometry')) {
            o.geometry.computeBoundingSphere?.();
            const r = (o.geometry.boundingSphere?.radius || 1) * Math.max(o.scale.x, o.scale.y, o.scale.z);
            if (r > 0.7) o.visible = false;
          }
        });
        sc.traverse(o => {
          if (o.isMesh && o.material?.transparent && (o.geometry?.type === 'SphereGeometry' || o.geometry?.type === 'IcosahedronGeometry')) {
            o.geometry.computeBoundingSphere?.();
            const worldR = (o.geometry.boundingSphere?.radius || 1) * Math.max(o.scale.x, o.scale.y, o.scale.z);
            if (worldR > 1.8 && worldR < 40) o.visible = false;
          }
        });
        cam.fov = _lerp(58, 68, ue);
        cam.updateProjectionMatrix();
        cam.position.copy(g.G.pos).addScaledVector(fwd, -6.2).addScaledVector(right, -1.6).add(new THREE.Vector3(0, 1.5, 0));
        cam.lookAt(0, 8, 0);
        cam.rotateZ(0.10);
        g.world.followSky(cam.position);
      };
    }`
  },

  // =========================================================================
  // CLIMAX: 1:1 TOTALITY RISER, SILENCE DROP DIAMOND RING, TOTAL SOLAR ECLIPSE & END SLATE (S27-S30)
  // =========================================================================
  S27: {
    stillAt: 0.90,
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
      const u = _ease(f / Math.max(1, total - 1));
      g.composer.bloomStrength = _lerp(0.86, 1.38, u);
      window.__trailerPreRender = (sc, cam) => {
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        // Hide Mercury & Venus so ZERO stray dark planet silhouette specks beside the corona!
        for (const id of ['mercury', 'venus']) { const b = g.world.bodies.get(id); if (b?.group) b.group.visible = false; }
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
        const back = backExact * _lerp(0.99, 0.96, u);
        const lat = _lerp(7.8, 0.38, u);
        if (g.world.sunCorona) {
          const cs = rSun * _lerp(2.45, 2.72, u);
          g.world.sunCorona.scale.set(cs, cs, 1);
          if (g.world.sunCorona.material?.uniforms?.uStrength) g.world.sunCorona.material.uniforms.uStrength.value = _lerp(1.05, 1.55, u);
        }
        if (g.world.sunHalo) {
          const hs = rSun * _lerp(3.6, 4.4, u);
          g.world.sunHalo.scale.set(hs, hs, 1);
          if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.45, 0.78, u);
        }
        // Pure GLSL 6-point optical diffraction Diamond-Ring Starburst cloned from sunCorona's billboard ShaderMaterial!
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
              // Long razor-sharp 6-point optical diffraction starburst rays (reads as brilliant diamond starburst, never a notch!)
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
          const drFade = _clamp01((u - 0.80) / 0.20);
          window.__diamondRingSp.visible = drFade > 0.01;
          window.__diamondRingSp.position.copy(mp).addScaledVector(side, rMoon * 1.045);
          const scDR = _lerp(3.2, 13.8, drFade);
          window.__diamondRingSp.scale.set(scDR, scDR, 1);
          window.__diamondRingSp.material.uniforms.uAmp.value = drFade * 1.25;
        }
        cam.fov = 30;
        cam.updateProjectionMatrix();
        cam.position.copy(mp).addScaledVector(toSun, -back).addScaledVector(side, lat);
        cam.position.y += _lerp(0.65, 0.04, u);
        cam.lookAt(sp);
        g.world.followSky(cam.position);
      };
    }`
  },

  S28: {
    stillAt: 0.22,
    warmupFrames: 8,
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
      const u = _ease(f / Math.max(1, total - 1));
      g.composer.bloomStrength = _lerp(1.42, 1.56, u);
      window.__trailerPreRender = (sc, cam) => {
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        for (const id of ['mercury', 'venus']) { const b = g.world.bodies.get(id); if (b?.group) b.group.visible = false; }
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
        const back = backExact * _lerp(0.968, 0.955, u);
        const lat = _lerp(0.36, 0.00, Math.min(1, u * 1.45));
        if (g.world.sunCorona) {
          const cs = rSun * _lerp(2.58, 2.86, u);
          g.world.sunCorona.scale.set(cs, cs, 1);
          if (g.world.sunCorona.material?.uniforms?.uStrength) g.world.sunCorona.material.uniforms.uStrength.value = 1.65;
        }
        if (g.world.sunHalo) {
          const hs = rSun * _lerp(4.0, 5.2, u);
          g.world.sunHalo.scale.set(hs, hs, 1);
          if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.75, 0.98, u);
        }
        // DAZZLING GLSL DIAMOND-RING STARBURST peaks across frames 0..20 (109.82s - 110.15s) then snuffs cleanly into 100% pure 360-deg totality!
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
          const env = u < 0.24 ? _lerp(0.95, 1.38, u / 0.24) : Math.max(0, 1.38 * (1.0 - (u - 0.24) / 0.30));
          window.__diamondRingSp.visible = env > 0.01;
          window.__diamondRingSp.position.copy(mp).addScaledVector(side, rMoon * 1.045);
          const scDR = _lerp(3.5, 15.2, Math.min(1, env));
          window.__diamondRingSp.scale.set(scDR, scDR, 1);
          window.__diamondRingSp.material.uniforms.uAmp.value = env;
        }
        cam.fov = _lerp(30, 27.5, u);
        cam.updateProjectionMatrix();
        cam.position.copy(mp).addScaledVector(toSun, -back).addScaledVector(side, lat);
        cam.position.y += _lerp(0.03, 0.0, u);
        cam.lookAt(sp);
        g.world.followSky(cam.position);
      };
    }`
  },

  S29: {
    stillAt: 0.62,
    warmupFrames: 12,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.jumpToSolarEclipse();
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
      g.orbitalStation?.syncProgress?.();
      for (const p of Object.values(g.orbitalStation?.parts || {})) { if (p) p.visible = true; }
      if (g.ship?.root) g.ship.root.visible = true;
  if (g.orbitalStation?.root) g.orbitalStation.root.visible = true;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const earth = g.world.bodies.get('earth');
      const moon = g.world.bodies.get('moon');
      if (!earth || !moon) return;
      const u = _ease(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const toSun = ep.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      // Sweeping heroic orbital crane & push-in framing 100% UNCROPPED Earth (left) with dark umbra spot, 100% UNCROPPED Moon (right), and dramatically tapered volumetric shadow cone growing boldly across the frame!
      const mDist = moon.dist || 63;
      const sunOff = _lerp(mDist * 0.44, mDist * 0.64, u);
      const sideOff = _lerp(84, 68, u);
      const upOff = _lerp(2.5, 22.0, u);
      const cx = ep.x + toSun.x * sunOff + side.x * sideOff;
      const cy = ep.y + upOff;
      const cz = ep.z + toSun.z * sunOff + side.z * sideOff;
      // Keep ship parked far out of view & speedStreaks disabled so ZERO thruster dot or micrometeoroid dash cloud appears above the shadow cone!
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
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        sc.traverse(o => {
          if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false;
        });
        // Hide ALL Asteroid/Kuiper belt bands, orbit lines, Comet 67P, Earth aurora specks, distant exoplanet beacons (scale 1500..9000) & ALL distant planets so 100% pure starry cosmos surrounds the Total Solar Eclipse!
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
        // Eliminate the ENTIRE Barnard's Star / distant neighbor-star Group (star disc + sphere + Oort speckle Points cloud!) plus global Oort/comet dust clouds!
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        if (!Array.isArray(window.__s29HiddenFar)) window.__s29HiddenFar = [];
        sc.traverse(o => {
          if (o.visible && o.isMesh && (o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'SphereGeometry') && o.scale.x > 1500 && o.scale.x < 9000) {
            const target = (o.parent && o.parent !== sc) ? o.parent : o;
            if (target.visible) { target.visible = false; window.__s29HiddenFar.push(target); }
          }
          if (o.visible && o.isPoints && o.parent && o.parent !== sc && o !== g.world.stars) {
            o.visible = false;
            window.__s29HiddenFar.push(o);
          }
        });
        // Kill stray screen-space sun lens-flare starburst on lower-left!
        if (g.composer) {
          g.composer.flare = 0;
          g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        // Taper BOTH umbral & penumbral cones dramatically (uNearR=5.7 -> uFarR=1.9) straight into Earth's dark eclipse umbra decal!
        const fx = sc.getObjectByName('v12_solar_eclipse_fx');
        if (fx) {
          fx.visible = true;
          fx.traverse(ch => {
            if (!ch.isMesh || !ch.material?.uniforms) return;
            const un = ch.material.uniforms;
            if (un.uNearR && un.uFarR) {
              if (un.uTime) {
                // Dark velvety indigo umbral core cone
                un.uNearR.value = 5.65;
                un.uFarR.value = 1.85;
                if (un.uAlign) un.uAlign.value = 1.85;
              } else {
                // Warm twilight amber penumbral volumetric sheath tapering cleanly into Earth's umbra spot (never parallel!)
                un.uNearR.value = 5.85;
                un.uFarR.value = 2.05;
                if (un.uAlign) un.uAlign.value = 2.45;
              }
            } else if (un.uUmbraR && un.uPenumbraR) {
              // Projected dark umbra & amber penumbra spot on Earth's sunlit hemisphere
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

  S30: {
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
      const u = _ease(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const toSun = ep.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x);
      // Serene horizon continuation settling NASA 2K Earth cleanly into the bottom 23% of frame (>= 75px dark starry space below the End Slate URL at y=730px across ALL frames!)
      const sunOff = (moon.dist || 63) * 0.88 + _lerp(24, 34, u);
      const sideOff = _lerp(32, 24, u);
      const upOff = _lerp(24.0, 28.5, u);
      const cx = ep.x + toSun.x * sunOff + side.x * sideOff;
      const cy = ep.y + upOff;
      const cz = ep.z + toSun.z * sunOff + side.z * sideOff;
      window.__trailerPreRender = (sc, cam) => {
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (g.world.signaturesGroup) g.world.signaturesGroup.visible = false;
        if (g.world.signatures) for (const s of g.world.signatures) if (s.group) s.group.visible = false;
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        // Hide horizontal Asteroid/Kuiper belt stripe, orbit lines & distant planets/beacons behind the End Slate URL for 100% pure starry velvet sky!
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
        if (!Array.isArray(window.__s29HiddenFar)) window.__s29HiddenFar = [];
        sc.traverse(o => {
          if (o.visible && o.isMesh && (o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'SphereGeometry') && o.scale.x > 1500 && o.scale.x < 9000) {
            const target = (o.parent && o.parent !== sc) ? o.parent : o;
            if (target.visible) { target.visible = false; window.__s29HiddenFar.push(target); }
          }
          if (o.visible && o.isPoints && o.parent && o.parent !== sc && o !== g.world.stars) {
            o.visible = false;
            window.__s29HiddenFar.push(o);
          }
        });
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
        // High aim (+31.5..+35.5 above Earth center) guarantees Earth's top limb stays >= 75px clear BELOW the End Slate URL from t=0 to end!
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

  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  fs.mkdirSync(STILLS_DIR, { recursive: true });

  const session = await createSession({ width: 1920, height: 1080, dpr: 1 });
  const results = [];
  try {
    for (const id of targetIds) {
      const shot = STORYBOARD.shots.find(s => s.id === id);
      const recipe = SHOT_RECIPES[id];
      if (!shot || !recipe) {
        console.error(`[SKIP] Unknown shot id: ${id}`);
        continue;
      }
      const res = await session.recordShot({
        name: `${shot.id} (${shot.title.slice(0, 42)})`,
        outMp4: path.join(CLIPS_DIR, `${shot.id}.mp4`),
        stillPath: path.join(STILLS_DIR, `${shot.id}.png`),
        stillAt: recipe.stillAt ?? 0.5,
        fps: STORYBOARD.fps || 60,
        durationSec: shot.durSec,
        totalFramesOverride: shot.frames60fps,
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
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
