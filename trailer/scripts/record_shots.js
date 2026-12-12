#!/usr/bin/env node
/**
 * 25-Shot 1080p 60 FPS Cinema Choreography & Recording Runner (V3 Cinema Edition)
 * for Odyssey (v14.0).
 *
 * 4-Act Poetic Structure (150.000 s | 70 Bars @ 112 BPM | 9,000 net frames):
 *   Act 1 (S01-S04): The Quiet Blue Horizon (Volumetric Aurora -> Solar Flare -> Mars & Phobos -> Constellations)
 *   Act 2 (S05-S10): Drifting Through the Giants (Jupiter Storms & Io, Wordless Saturn Rings, Comet 67P,
 *                    Bespoke Ceres & Dawn Orbiter, Neptune Cobalt Bands, Bespoke Triton & Colossal Neptune)
 *   Act 3 (S11-S15): Real Science & The Scale of Everything (J2000 Orbits, One True Sky Observatory,
 *                    Live 3D 100m Gravity Drop, 4-Stage 3D Scale Lab DNA->93 Gly, Witness Points: Earthrise & Pale Blue Dot)
 *   Act 4 (S16-S25): Beyond the Sun & Totality Climax (Titan Re-Entry Bow-Shock, Titan Kraken Mare & Dragonfly,
 *                    Oort Cloud, Milky Way->M31, Doppler Starbow, TRAPPIST-1e, Sagittarius A*, Eclipse Silence Drop,
 *                    Sunlit Umbral Cone Bloom & Odyssey End Slate)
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

const HIDE_SHIP_RINGS_JS = `
  if (g.ship?._aftHoloRings) for (const r of g.ship._aftHoloRings) { if (r.grp) r.grp.visible = false; else if (r) r.visible = false; }
  if (g.ship?._statorRings) for (const r of g.ship._statorRings) { if (r.grp) r.grp.visible = false; }
  if (g.ship?._gravRing) g.ship._gravRing.visible = false;
  if (g.ship?._wingmanGroup) g.ship._wingmanGroup.visible = false;
  if (g.ship?.dscanRing) g.ship.dscanRing.visible = false;
  if (g.ship?.rings) for (const r of g.ship.rings) { if (r) r.visible = false; }
  if (g.ship?.trailGroup) g.ship.trailGroup.visible = false;
  for (const tr of g.ship?._trailRibbons || []) { if (tr?.mesh) tr.mesh.visible = false; }
  for (const bm of g.ship?._interfBeams || []) { if (bm) bm.visible = false; }
  if (g.ship?.bowShock) g.ship.bowShock.visible = false;
`;

const HIDE_STREAKS_AND_ORBITS_JS = `
  if (window.EngineConfig?.v) window.EngineConfig.v.speedStreaks = 0;
  if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
  if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
  for (const tr of g.world?.orbitRings || []) { if (tr) tr.visible = false; }
  for (const tr of g.world?.moonOrbitRings || []) { if (tr) tr.visible = false; }
  sc.traverse(o => {
    if (o.isInstancedMesh && (o.material?.uniforms?.uOverdrive || (o.count >= 200 && o.count <= 320) || o.count === 560)) o.visible = false;
    if ((o.isLine || o.isLineSegments) && (!g.constellationSky || !g.constellationSky.group?.children?.includes?.(o))) o.visible = false;
  });
`;

const EARTH_AURORA_UPGRADE_JS = `
  if (earth.aurora) {
    const _sVisA = earth.tiltPivot?.scale?.x || 1;
    earth.aurora.group.visible = true;
    earth.aurora.group.rotation.set(0.24, 0, 0.12);
    if (earth.aurora.south) earth.aurora.south.visible = false;
    if (earth.aurora.north) {
      earth.aurora.north.visible = true;
      earth.aurora.north.position.set(0, rE * 0.995, 0);
      earth.aurora.north.scale.set(rE * 0.38, rE * 0.78, rE * 0.38);
    }
    if (!earth.aurora.mat.uniforms.uPlanetCenter) {
      earth.aurora.mat.uniforms.uPlanetCenter = { value: ep.clone() };
      earth.aurora.mat.uniforms.uPlanetR = { value: rE * _sVisA };
    }
    earth.aurora.mat.uniforms.uPlanetCenter.value.copy(ep);
    earth.aurora.mat.uniforms.uPlanetR.value = rE * _sVisA;
    if (!earth.aurora.mat.userData?.__v3IssAurora2) {
      earth.aurora.mat.userData = Object.assign({}, earth.aurora.mat.userData, { __v3IssAurora2: true });
      earth.aurora.mat.fragmentShader = \`
        uniform float uTime;
        uniform vec4 uSun;
        uniform vec3 uColorBot;
        uniform vec3 uColorTop;
        uniform float uOpacity;
        uniform float uBoost;
        uniform float uSeed;
        uniform vec3 uPlanetCenter;
        uniform float uPlanetR;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldN;
        varying vec3 vPoleAxisW;
        varying float vOvalR;
        vec3 sunDirAt(vec4 s, vec3 wp){ return s.w > 0.5 ? normalize(s.xyz - wp) : normalize(s.xyz); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
            mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        void main() {
          float camDist = length(cameraPosition - vWorldPos);
          float distInOvals = camDist / max(vOvalR, 0.001);
          float distFade = smoothstep(46.0 + uBoost * 24.0, 14.0, distInOvals);
          if (distFade < 0.003) discard;

          float ang = vUv.x * 6.2831853;
          vec2 ringP = vec2(cos(ang), sin(ang));
          float t = uTime;
          float w1 = sin(ang * 3.0 + t * 0.32 + uSeed);
          float w2 = cos(ang * 5.0 - t * 0.24 + uSeed * 1.7);
          float rip1 = n2(ringP * 3.4 + vec2(t * 0.14 + uSeed, vUv.y * 1.6 - t * 0.10));
          float rip2 = n2(ringP * 7.2 - vec2(t * 0.18, vUv.y * 2.4 + uSeed));
          float pAng = ang + w1 * 0.16 + w2 * 0.09 + (rip1 - 0.5) * 0.24;

          float ray1 = 0.5 + 0.5 * sin(pAng * 12.0 + t * 0.68 + uSeed);
          float ray2 = 0.5 + 0.5 * sin(pAng * 21.0 - t * 0.54 + w1 * 1.4);
          float ray3 = 0.5 + 0.5 * cos(pAng * 34.0 + t * 0.42 + w2 * 1.1 - vUv.y * 1.6);
          float striations = (0.44 + 0.56 * ray1) * (0.64 + 0.36 * ray2) * (0.76 + 0.24 * ray3);
          float arcMod = 0.50 + 0.50 * smoothstep(0.16, 0.86, rip1 * 0.62 + rip2 * 0.38);
          float curtain = striations * arcMod;

          // Physical ISS upper-atmosphere altitude envelope: starts softly at altR = 1.004 (kissing the blue airglow with zero void gap & zero hard horizon knife-cut!)
          float altR = length(vWorldPos - uPlanetCenter) / max(uPlanetR, 0.001);
          float altBot = pow(smoothstep(1.004, 1.044, altR), 1.45);
          float uvBot = pow(smoothstep(0.06, 0.38, vUv.y), 1.55);
          float topFade = pow(max(smoothstep(1.0, 0.20, vUv.y), 0.0001), 1.32) * smoothstep(1.0, 0.88, vUv.y);
          float vEnv = altBot * uvBot * topFade;

          // Generously dissolve grazing left/right cylinder folds so zero stray vertical edge or blip ever appears at the ends of the oval
          vec3 N = normalize(vWorldN);
          vec3 poleW = normalize(vPoleAxisW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = abs(dot(N, V));
          float edgeSoft = pow(smoothstep(0.20, 0.66, ndv), 1.55);

          vec3 L = sunDirAt(uSun, vWorldPos);
          vec3 outDirW = normalize(poleW * 0.90 + N * 0.43);
          float ndl = dot(outDirW, L);
          float nightBias = mix(1.32, 0.56, smoothstep(-0.24, 0.40, ndl));
          float effOp = uOpacity * nightBias + uBoost * 0.44;
          float a = curtain * vEnv * edgeSoft * distFade * effOp;
          if (a < 0.003) discard;

          vec3 col = mix(uColorBot, uColorTop, smoothstep(0.24, 0.78, vUv.y));
          col = mix(col, min(col * 1.24 + vec3(0.06), vec3(1.0)), smoothstep(0.54, 0.90, curtain) * 0.34);
          gl_FragColor = vec4(col * a * 1.88, clamp(a, 0.0, 0.88));
        }\`;
      earth.aurora.mat.needsUpdate = true;
    }
  }
`;

const SCALE_MODAL_SETUP_JS = `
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
    const bl = modal.querySelector('.s3d-hud-bl');
    if (bl) { bl.style.transform = 'scale(1.50)'; bl.style.transformOrigin = 'bottom left'; bl.style.left = '44px'; bl.style.bottom = '36px'; }
  }
`;

const CLEAN_RESET_JS = `
  const g = window.__cosmicGame;
  window.__trailerPreRender = null;
  window.__s12HookActive = false;
  if (window.__v3SunCorona) window.__v3SunCorona.visible = false;
  if (window.__v3FlareLoops) window.__v3FlareLoops.visible = false;
  if (window.__v3TitanHaze) window.__v3TitanHaze.visible = false;
  if (window.__v3TitanLimb) window.__v3TitanLimb.visible = false;
  if (window.__v3EntryStreaks) window.__v3EntryStreaks.visible = false;
  if (g.LivingCosmos) {
    g.LivingCosmos.cmeActive = false;
    g.LivingCosmos._earthCmeActive = false;
    if (g.LivingCosmos.cmeShell) g.LivingCosmos.cmeShell.visible = false;
    if (g.LivingCosmos.cmeArcGroup) g.LivingCosmos.cmeArcGroup.visible = false;
    if (g.LivingCosmos.flareFlash) g.LivingCosmos.flareFlash.visible = false;
    if (g.LivingCosmos.earthCmeGroup) g.LivingCosmos.earthCmeGroup.visible = false;
  }
  try { window.WitnessPoints?.close?.(); } catch {}
  try { document.getElementById('v14-trailer-wp-css')?.remove(); } catch {}
  try { window.PhotoStudio?.close?.(); } catch {}
  if (g.composer) {
    g.composer.flash = 0;
    if (g.composer.finalMat?.uniforms?.uFlash) g.composer.finalMat.uniforms.uFlash.value = 0;
    if (g.composer.finalMat?.uniforms?.uExposure && typeof window.__s15SavedExposure === 'number') {
      g.composer.finalMat.uniforms.uExposure.value = window.__s15SavedExposure;
    }
  }
  if (window.__s15SavedSun) {
    const _eSun = g.world?.bodies?.get?.('earth')?.mesh?.material?.uniforms?.uSun;
    if (_eSun?.value) _eSun.value.copy(window.__s15SavedSun);
    window.__s15SavedSun = null;
  }
  try { g.constellationSky?.setVisible?.(false); } catch {}
  try { g.constellationSky?.highlight?.(null); } catch {}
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
  try { window.EngineConfig?.set?.('starBrightness', 1.24); } catch {}
  try { window.EngineConfig?.set?.('nebulaRichness', 1.15); } catch {}
  if (g.world?.stars?.material?.uniforms?.uDpr) g.world.stars.material.uniforms.uDpr.value = 1.22;
  if (g.G.state !== 'run') g.startVoyage('medium');
  if (g.G.phase === 'surface') g.leaveSurfaceToSpace(true);
  g.G.phase = 'roam';
  g.G.speed = 0;
  g.G.boostT = 0;
  g.G._freeOverdriveT = 0;
  g.composer.warpIntensity = 0;
  g.composer.flash = 0;
  g.composer.bloomStrength = 0.62;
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
  if (g.ship?.trailGroup) g.ship.trailGroup.visible = true;
  if (window.EngineConfig?.v) window.EngineConfig.v.speedStreaks = 1;
  if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 1;
  if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(true);
  if (typeof g.world?.setOrbitVisibility === 'function') g.world.setOrbitVisibility(false);
  for (const m of g.world?._beltInsts || []) { if (m) m.visible = true; }
  for (const b of g.world?._beltBands || []) { if (b) b.visible = true; }
  if (Array.isArray(window.__s29HiddenFar)) {
    for (const o of window.__s29HiddenFar) { if (o) o.visible = true; }
    window.__s29HiddenFar = [];
  }
  // Keep legacy LivingCosmos auroras hidden so v13.1 native volumetric g.world.auroras NEVER double-stack!
  for (const pid of ['earth', 'jupiter', 'saturn', 'uranus', 'neptune']) {
    const au = g.LivingCosmos?.auroras?.get?.(pid);
    if (au?.north) au.north.visible = false;
    if (au?.south) au.south.visible = false;
    if (au) au.boost = 0.0;
  }
  if (Array.isArray(g.world?.auroras)) {
    for (const a of g.world.auroras) {
      if (a?.group) a.group.visible = true;
      if (a?.mat?.uniforms?.uOpacity) a.mat.uniforms.uOpacity.value = a.baseOpacity;
      if (a?.mat?.uniforms?.uBoost) a.mat.uniforms.uBoost.value = 0.0;
    }
  }
  if (window.__s04FlareSp) window.__s04FlareSp.visible = false;
  if (window.__diamondRingSp) window.__diamondRingSp.visible = false;
  if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = false;
  if (window.__s18GoldFlash) window.__s18GoldFlash.visible = false;
  for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = true; }
  const _eReset = g.world?.bodies?.get?.('earth');
  if (_eReset?.mesh) {
    _eReset.mesh.visible = true;
    if (_eReset.mesh.material?.uniforms?.uAtmoStr) _eReset.mesh.material.uniforms.uAtmoStr.value = 0.85;
  }
  if (_eReset?.atmoMesh) {
    _eReset.atmoMesh.visible = true;
    if (_eReset._atmoBaseScale) _eReset.atmoMesh.scale.setScalar(_eReset._atmoBaseScale);
    if (_eReset.atmoMesh.material?.uniforms?.uStrength) _eReset.atmoMesh.material.uniforms.uStrength.value = 0.8075;
    if (_eReset.atmoMesh.material?.uniforms?.uTwilightAmt) _eReset.atmoMesh.material.uniforms.uTwilightAmt.value = 1.0;
  }
  if (_eReset?.cloudMesh) {
    _eReset.cloudMesh.visible = true;
    _eReset.cloudMesh.scale.setScalar((_eReset.radius || 12.07) * 1.018);
  }
  for (const pid of ['jupiter', 'saturn', 'neptune', 'titan']) {
    const pb = g.world?.bodies?.get?.(pid);
    if (pb?.tiltPivot) pb.tiltPivot.visible = true;
    if (pb?.atmoMesh) {
      pb.atmoMesh.visible = true;
      if (pb._atmoBaseScale) pb.atmoMesh.scale.setScalar(pb._atmoBaseScale);
    }
  }
  const _nReset = g.world?.bodies?.get?.('neptune');
  if (_nReset?.mesh?.material?.uniforms?.uSpot) _nReset.mesh.material.uniforms.uSpot.value = 1.0;
  if (g.world?.sunCorona) {
    g.world.sunCorona.visible = true;
    if (g.world.sunCorona.material?.uniforms?.uColor?.value?.setHex) g.world.sunCorona.material.uniforms.uColor.value.setHex(0xffc860);
  }
  if (g.world?.sunHalo) {
    g.world.sunHalo.visible = true;
    if (g.world.sunHalo.material?.uniforms?.uColor?.value?.setHex) g.world.sunHalo.material.uniforms.uColor.value.setHex(0xffc860);
  }
  g.camera.rotation.z = 0;
`;

const SHOT_RECIPES = {
  // =========================================================================
  // ACT 1 - THE QUIET BLUE HORIZON (S01-S04)
  // =========================================================================
  S01: {
    stillAt: 0.50,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.ship?.root) g.ship.root.visible = false;
      if (g.constellationSky) {
        g.constellationSky.setVisible(true);
        for (const e of g.constellationSky.entries.values()) {
          if (e.rMat?.uniforms?.uOpacity) e.rMat.uniforms.uOpacity.value = 0.42;
          if (e.lMat) e.lMat.opacity = 0;
        }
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
      const rE = earth.radius || 12.07;
      const sunAng = Math.atan2(-ep.z, -ep.x);
      // Sweeping orbital glide across Earth's northern polar terminator:
      // frames glowing v13.1 emerald-violet volumetric polar aurora + golden Black Marble night cities + amber-rose twilight limb + silver-cyan constellations!
      const az = sunAng + _lerp(2.08, 1.48, u);
      const el = _lerp(0.56, 0.72, u);
      const dist = rE * _lerp(3.18, 2.74, u);
      const cx = ep.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = ep.y + Math.sin(el) * dist;
      const cz = ep.z + Math.sin(az) * Math.cos(el) * dist;
      g.composer.bloomStrength = 0.64;
      window.__trailerPreRender = (sc, cam) => {
        ${HIDE_STREAKS_AND_ORBITS_JS}
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'earth' || id === 'sun'); }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        const lc = g.LivingCosmos?.auroras?.get?.('earth');
        if (lc) { lc.boost = 0.85; if (lc.north) lc.north.visible = false; if (lc.south) lc.south.visible = false; }
        ${EARTH_AURORA_UPGRADE_JS}
        if (earth.aurora) {
          earth.aurora.mat.uniforms.uOpacity.value = earth.aurora.baseOpacity * 1.12;
          earth.aurora.mat.uniforms.uBoost.value = 0.72;
        }
        if (earth.mesh) earth.mesh.rotation.y = 2.22 + u * 0.22;
        if (earth.cloudMesh) earth.cloudMesh.scale.setScalar(rE * 1.005);
        if (earth.atmoMesh) {
          const sVis = earth.tiltPivot?.scale?.x || 1;
          // Hug Earth's curved surface tightly so zero detached/doubled atmosphere rim ever appears!
          earth.atmoMesh.scale.setScalar(rE * 1.012 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.68;
        }
        if (g.constellationSky) {
          g.constellationSky.setVisible(true);
          for (const e of g.constellationSky.entries.values()) {
            if (e.rMat?.uniforms?.uOpacity) e.rMat.uniforms.uOpacity.value = 0.42;
            if (e.lMat) e.lMat.opacity = 0;
          }
        }
        cam.fov = 44;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(ep.x, ep.y + rE * 0.24, ep.z);
        g.world.followSky(cam.position);
      };
    }`
  },

  S02: {
    stillAt: 0.54,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('mercury', false);
      if (g.LivingCosmos) {
        try { g.LivingCosmos.triggerSolarFlare({ silent: true, noCamera: true }); } catch {}
      }
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sun = g.world.bodies.get('sun');
      if (!sun) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const rSun = Math.max(58, (sun.mesh?.scale?.x || sun.radius || 64));
      // Sweeping orbital flyby past a blazing incandescent Sun with radiant coronal streamers & erupting magnetic solar flare prominence loops!
      const az = _lerp(-0.48, 0.36, u);
      const el = _lerp(0.18, 0.06, u);
      const dist = rSun * _lerp(3.55, 2.92, u);
      const cx = Math.cos(az) * Math.cos(el) * dist;
      const cy = Math.sin(el) * dist;
      const cz = Math.sin(az) * Math.cos(el) * dist;
      g.composer.bloomStrength = _lerp(0.95, 1.18, Math.sin(u * Math.PI));
      g.G.speed = 76;
      g.G.boostT = 0;
      window.__trailerPreRender = (sc, cam) => {
        ${HIDE_STREAKS_AND_ORBITS_JS}
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'sun'); }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        g.G.trailT = 999;

        // 1. Upgrade Sun photosphere to blazing incandescent white-gold core + fiery molten orange-crimson limb (never cold pale beige!)
        if (sun.mesh?.material?.fragmentShader && !sun.mesh.material.userData?.__v3FierySun) {
          sun.mesh.material.userData = Object.assign({}, sun.mesh.material.userData, { __v3FierySun: true });
          const uT = sun.mesh.material.uniforms?.uTime || { value: 0 };
          sun.mesh.material.uniforms = { uTime: uT };
          sun.mesh.material.vertexShader = \`
            varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
            void main() {
              vObj = normalize(position);
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }\`;
          sun.mesh.material.fragmentShader = \`
            uniform float uTime;
            varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
            float sh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
            float sn(vec3 p){
              vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(sh(i), sh(i+vec3(1,0,0)), f.x), mix(sh(i+vec3(0,1,0)), sh(i+vec3(1,1,0)), f.x), f.y),
                mix(mix(sh(i+vec3(0,0,1)), sh(i+vec3(1,0,1)), f.x), mix(sh(i+vec3(0,1,1)), sh(i+vec3(1,1,1)), f.x), f.y), f.z);
            }
            float sfbm(vec3 p){ float v=0.0, a=0.5; for(int k=0;k<5;k++){ v+=a*sn(p); p=p*2.08+vec3(1.3,-1.7,0.9); a*=0.5; } return v; }
            void main() {
              vec3 N = normalize(vNormalW);
              vec3 V = normalize(cameraPosition - vWorldPos);
              float ndv = clamp(dot(N, V), 0.0, 1.0);
              vec3 p = vObj * 6.5;
              float g1 = sfbm(p + vec3(uTime * 0.14, -uTime * 0.09, uTime * 0.11));
              float g2 = sfbm(p * 2.4 - vec3(uTime * 0.22, uTime * 0.16, 0.0));
              float plasma = clamp(g1 * 0.62 + g2 * 0.38, 0.0, 1.0);
              // Active bright solar flare plage regions
              float activeReg = smoothstep(0.66, 0.86, sfbm(vObj * 3.2 + vec3(0.4, 0.0, uTime * 0.05)));
              // Authentic NASA SDO fiery palette: blinding white-gold center -> rich molten solar orange -> glowing crimson-amber limb
              vec3 deepOrange = vec3(0.95, 0.28, 0.03);
              vec3 moltenGold = vec3(1.00, 0.62, 0.12);
              vec3 whiteHot   = vec3(1.00, 0.96, 0.78);
              vec3 col = mix(deepOrange, moltenGold, smoothstep(0.20, 0.68, plasma));
              col = mix(col, whiteHot, smoothstep(0.54, 0.90, plasma * 0.65 + ndv * 0.45 + activeReg * 0.45));
              // Chromospheric limb glow (fiery luminous edge, never dark dead border)
              float limb = pow(1.0 - ndv, 2.2);
              col = mix(col, vec3(1.0, 0.48, 0.08) * 1.25, limb * 0.55);
              gl_FragColor = vec4(col * 1.18, 1.0);
            }\`;
          sun.mesh.material.needsUpdate = true;
        }
        if (sun.mesh?.material?.uniforms?.uTime) sun.mesh.material.uniforms.uTime.value = t;

        // 2. Crisp fiery additive 3D Solar Corona + Animated Coronal Flare Prominence Jets (view-aligned polar angle -> ZERO pole pinch, deep black space preserved!)
        const earthRef = g.world.bodies.get('earth');
        if (!window.__v3SunCorona && earthRef?.atmoMesh?.material) {
          const corMat = earthRef.atmoMesh.material.clone();
          corMat.transparent = true; corMat.depthWrite = false; corMat.side = 1; corMat.blending = 2; corMat.fog = false;
          corMat.uniforms = { uTime: { value: 0 }, uFlare: { value: 0.5 } };
          corMat.vertexShader = \`
            varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
            void main() {
              vObj = normalize(position);
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }\`;
          corMat.fragmentShader = \`
            uniform float uTime; uniform float uFlare;
            varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
            float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float cn(vec2 p){
              vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y);
            }
            float cfbm(vec2 p){ float v=0.0, a=0.5; for(int k=0;k<4;k++){ v+=a*cn(p); p*=2.05; a*=0.5; } return v; }
            void main() {
              vec3 N = normalize(vNormalW);
              vec3 V = normalize(cameraPosition - vWorldPos);
              // BackSide smooth radial corona peaking tightly at the Sun's chromosphere (high ndv) and fading to ZERO in dark space (ndv -> 0)!
              float ndv = clamp(dot(-N, V), 0.0, 1.0);
              // View-plane polar coordinates strictly periodic around full 360 deg (ZERO atan +-PI branch-cut seam anywhere!)
              vec3 toCam = normalize(cameraPosition);
              vec3 upV = normalize(vec3(0.0, 1.0, 0.0) - toCam * toCam.y);
              vec3 rightV = normalize(cross(toCam, upV));
              float ang = atan(dot(vObj, upV), dot(vObj, rightV));
              vec2 dir2 = vec2(cos(ang), sin(ang));
              float turb = cfbm(dir2 * 2.8 + vec2(ndv * 2.6 - uTime * 0.52, uTime * 0.34));
              // Tight warm solar corona hugging the Sun cleanly while keeping outer space deep velvety black!
              float innerCorona = pow(ndv, 5.2) * 1.45;
              float streamers = pow(ndv, 3.4) * (0.28 + 0.34 * turb) * (0.72 + 0.28 * sin(ang * 7.0 + uTime * 0.4));
              // Two organic turbulent solar flare prominence plumes erupting off the upper-left & upper-right limbs into black space (strictly periodic noise -> zero seams!)
              float dAng1 = abs(atan(sin(ang - 2.48), cos(ang - 2.48)));
              float dAng2 = abs(atan(sin(ang - 0.56), cos(ang - 0.56)));
              float plumeN1 = cfbm(dir2 * 5.2 + vec2(ndv * 4.4 - uTime * 1.35, -uTime * 0.45));
              float plumeN2 = cfbm(dir2 * 6.0 + vec2(3.1 - uTime * 0.55, ndv * 4.8 - uTime * 1.20));
              float arch1 = exp(-pow(dAng1 * 3.4, 2.0)) * smoothstep(0.05, 0.46, ndv) * (0.58 + 0.95 * plumeN1);
              float arch2 = exp(-pow(dAng2 * 3.8, 2.0)) * smoothstep(0.08, 0.48, ndv) * (0.55 + 0.90 * plumeN2);
              float flareJet = (arch1 * 1.28 + arch2 * 1.04) * pow(ndv, 1.32) * (0.58 + 0.85 * uFlare);
              float a = innerCorona + streamers + flareJet;
              if (a < 0.005) discard;
              vec3 deepFlame = vec3(1.00, 0.28, 0.03);
              vec3 solarGold = vec3(1.00, 0.66, 0.14);
              vec3 hotCore   = vec3(1.00, 0.94, 0.68);
              vec3 col = mix(deepFlame, solarGold, smoothstep(0.12, 0.68, ndv + flareJet * 0.35));
              col = mix(col, hotCore, smoothstep(0.62, 1.15, innerCorona + flareJet * 0.55));
              gl_FragColor = vec4(col * a * 0.92, clamp(a * 0.85, 0.0, 0.94));
            }\`;
          corMat.needsUpdate = true;
          const corMesh = earthRef.mesh.clone();
          corMesh.material = corMat;
          corMesh.frustumCulled = false; corMesh.renderOrder = 3;
          sc.add(corMesh);
          window.__v3SunCorona = corMesh;
        }
        if (window.__v3SunCorona) {
          window.__v3SunCorona.visible = true;
          window.__v3SunCorona.position.set(0, 0, 0);
          window.__v3SunCorona.scale.setScalar(rSun * _lerp(1.68, 1.88, Math.sin(u * Math.PI)));
          window.__v3SunCorona.material.uniforms.uTime.value = t;
          window.__v3SunCorona.material.uniforms.uFlare.value = _lerp(0.35, 1.0, Math.sin(Math.min(1, u * 1.12) * Math.PI));
        }
        if (g.world.sunCorona) g.world.sunCorona.visible = false;
        if (g.world.sunHalo) g.world.sunHalo.visible = false;

        // 3. Hide thin wire cmeArcGroup & murky brown cmeShell completely so pure glowing volumetric plasma prominence plumes & arches shine cleanly!
        const lc = g.LivingCosmos;
        if (lc) {
          if (lc.cmeShell) lc.cmeShell.visible = false;
          if (lc.cmeArcGroup) lc.cmeArcGroup.visible = false;
          if (lc.flareFlash) lc.flareFlash.visible = false;
          if (lc.earthCmeGroup) lc.earthCmeGroup.visible = false;
        }
        if (window.__v3FlareLoops) window.__v3FlareLoops.visible = false;
        cam.fov = _lerp(48, 44, u);
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(-Math.sin(az) * rSun * _lerp(0.32, 0.08, u), rSun * 0.08, Math.cos(az) * rSun * _lerp(0.32, 0.08, u));
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        // Genuine dynamic flyby: starship sweeps cleanly across the foreground from lower-left past the blazing prominence plumes all the way to upper-right!
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(13.8, 9.0, u))
          .addScaledVector(viewR, _lerp(-5.6, 4.4, u))
          .addScaledVector(viewU, _lerp(-2.35, 1.95, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(viewF, 12).addScaledVector(viewR, 9.5).addScaledVector(viewU, 3.2));
        g.ship.root.rotateZ(_lerp(-0.34, 0.12, u));
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(_lerp(-0.04, 0.03, u));
        g.world.followSky(cam.position);
      };
    }`
  },

  S03: {
    stillAt: 0.56,
    warmupFrames: 18,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('mars', false);
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const mars = g.world.bodies.get('mars');
      if (!mars) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const mp = mars.worldPos;
      const rM = mars.radius || 8.32;
      const sunAng = Math.atan2(-mp.z, -mp.x);
      // Graceful live-gameplay orbital sweep across Mars' sunlit crimson Valles Marineris rift, white polar ice caps, coral-rose atmospheric rim & orbiting Phobos!
      const az = sunAng + _lerp(1.42, 0.78, u);
      const el = _lerp(0.28, 0.14, u);
      const dist = rM * _lerp(3.26, 2.94, u);
      const cx = mp.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = mp.y + Math.sin(el) * dist;
      const cz = mp.z + Math.sin(az) * Math.cos(el) * dist;
      g.composer.bloomStrength = 0.68;
      g.G.speed = 54;
      g.G.boostT = 0;
      window.__trailerPreRender = (sc, cam) => {
        ${HIDE_STREAKS_AND_ORBITS_JS}
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'mars' || id === 'phobos' || id === 'sun'); }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        g.G.trailT = 999;
        // Preserve Odyssey's native 3D bump-mapped Mars shader (analytical crater gradients, Olympus Mons, Syrtis Major, Hellas Basin, Valles Marineris 3-tap normal relief)
        // while widening Valles Marineris into a warm sunlit terracotta canyon system & giving the polar cap an organic scalloped chasma border (zero dark maroon rim)!
        if (mars.mesh?.material?.fragmentShader && !mars.mesh.material.userData?.__v3BumpMars3) {
          mars.mesh.material.userData = Object.assign({}, mars.mesh.material.userData, { __v3BumpMars3: true });
          mars.mesh.material.fragmentShader = mars.mesh.material.fragmentShader
            .replaceAll(
              'float vmWidth = 0.017 + 0.015 * exp(-(vx * vx) * 12.0);',
              'float vmWidth = 0.038 + 0.028 * exp(-(vx * vx) * 8.0);'
            )
            .replace(
              'albedo = mix(albedo, vec3(0.20, 0.085, 0.048), vm * 0.80);',
              'albedo = mix(albedo, vec3(0.36, 0.145, 0.078), vm * 0.56);'
            )
            .replace(
              'float cap = smoothstep(0.865, 0.905, abs(p.y) + snoise(p * 7.0) * 0.03 + capTrough + (p.y > 0.0 ? 0.0 : 0.025));',
              'float cap = smoothstep(0.872, 0.918, abs(p.y) + fbm(p * 4.5, 4) * 0.062 + snoise(p * 11.0) * 0.024 + capTrough + (p.y > 0.0 ? 0.0 : 0.018));'
            )
            .replace(
              'bumpK = 0.46;',
              'bumpK = 0.68;'
            );
          mars.mesh.material.needsUpdate = true;
        }
        // Hide outer mars.atmoMesh completely so zero dark maroon border outline ever appears (native shader marsTw supplies crisp coral-peach sunlit limb scatter)!
        if (mars.atmoMesh) mars.atmoMesh.visible = false;
        // Align Valles Marineris & dark Syrtis/Acidalia highlands squarely on the sunlit terminator face so raking sunlight reveals crisp 3D canyon walls & craters!
        if (mars.mesh) mars.mesh.rotation.y = -sunAng - 0.12 + u * 0.14;
        // Place potato-shaped Phobos in upper-left space with 3-tap normal-mapped crater relief, crisp terminator shading, ZERO stripes & camera-facing Stickney Crater!
        const phobos = g.world.bodies.get('phobos');
        if (phobos?.group) {
          const pAng = az + _lerp(0.68, 0.56, u);
          const pDist = rM * 1.62;
          phobos.group.position.set(Math.cos(pAng) * pDist, rM * 0.52, Math.sin(pAng) * pDist);
          phobos.group.visible = true;
          if (phobos.mesh) {
            phobos.mesh.scale.set(1.26, 0.82, 0.98);
            phobos.mesh.lookAt(cx, cy, cz);
            if (phobos.mesh.material?.uniforms?.uSun && !phobos.mesh.material.userData?.__v3BumpPhobos2) {
              phobos.mesh.material.userData = Object.assign({}, phobos.mesh.material.userData, { __v3BumpPhobos2: true });
              phobos.mesh.material.fragmentShader = \`
                uniform vec4 uSun; uniform float uTime;
                varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
                float phh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
                float phn(vec3 p){
                  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                  return mix(
                    mix(mix(phh(i), phh(i+vec3(1,0,0)), f.x), mix(phh(i+vec3(0,1,0)), phh(i+vec3(1,1,0)), f.x), f.y),
                    mix(mix(phh(i+vec3(0,0,1)), phh(i+vec3(1,0,1)), f.x), mix(phh(i+vec3(0,1,1)), phh(i+vec3(1,1,1)), f.x), f.y), f.z);
                }
                float phfbm(vec3 p){ float v=0.0, a=0.5; for(int k=0;k<5;k++){ v+=a*phn(p); p=p*2.14+vec3(1.5,-1.1,0.7); a*=0.5; } return v; }
                float phCrater(vec3 sp, vec3 cDir, float r) {
                  float d = length(sp - normalize(cDir)) / r;
                  float bowl = -0.65 * (1.0 - smoothstep(0.0, 0.95, d * d));
                  float rim  = 0.28 * exp(-pow((d - 1.05) * 4.2, 2.0));
                  return bowl + rim;
                }
                float phHeight(vec3 sp) {
                  float h = (phfbm(sp * 4.5) - 0.5) * 0.48 + (phfbm(sp * 13.0) - 0.5) * 0.22;
                  // Prominent camera-facing Stickney Crater (deep bowl + raised ejecta rim catching raking sunlight!)
                  h += phCrater(sp, vec3(0.22, 0.10, 0.97), 0.38) * 1.45;
                  // Secondary rocky impact craters across the potato-shaped body (ZERO stripe bands!)
                  h += phCrater(sp, vec3(-0.46, 0.34, 0.82), 0.22);
                  h += phCrater(sp, vec3(-0.32, -0.44, 0.84), 0.25);
                  h += phCrater(sp, vec3(0.56, -0.28, 0.78), 0.19);
                  h += phCrater(sp, vec3(0.04, 0.62, 0.78), 0.20);
                  h += phCrater(sp, vec3(-0.68, -0.08, 0.72), 0.18);
                  h += phCrater(sp, vec3(0.42, 0.52, 0.74), 0.15);
                  return h;
                }
                void main() {
                  vec3 N = normalize(vNormalW);
                  vec3 L = uSun.w > 0.5 ? normalize(uSun.xyz - vWorldPos) : normalize(uSun.xyz);
                  vec3 sp = normalize(vObj);
                  // Tangent-space 3-tap finite-difference bump mapping for tactile rocky crater walls & raking terminator shadows!
                  vec3 upRef = abs(sp.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
                  vec3 t1 = normalize(cross(upRef, sp));
                  vec3 t2 = normalize(cross(sp, t1));
                  float eps = 0.014;
                  float h0 = phHeight(sp);
                  float h1 = phHeight(normalize(sp + t1 * eps));
                  float h2 = phHeight(normalize(sp + t2 * eps));
                  vec3 wUp = abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
                  vec3 wt1 = normalize(cross(wUp, N));
                  vec3 wt2 = normalize(cross(N, wt1));
                  vec3 Nb = normalize(N - (wt1 * ((h1 - h0) / eps) + wt2 * ((h2 - h0) / eps)) * 0.22);
                  float reg = phfbm(sp * 9.0);
                  float stD = length(sp - normalize(vec3(0.22, 0.10, 0.97)));
                  float stEjecta = smoothstep(0.28, 0.40, stD) * (1.0 - smoothstep(0.40, 0.54, stD));
                  float stFloor  = 1.0 - smoothstep(0.14, 0.34, stD);
                  vec3 rock = mix(vec3(0.25, 0.22, 0.20), vec3(0.56, 0.50, 0.45), clamp(reg * 0.72 + (h0 + 0.5) * 0.32, 0.0, 1.0));
                  rock = mix(rock, vec3(0.20, 0.18, 0.16), stFloor * 0.36);
                  rock = mix(rock, vec3(0.68, 0.63, 0.58), stEjecta * 0.42);
                  // Crisp day/night terminator matching Mars' exact sunlight direction + strong crater wall shadow contrast!
                  float macroTerm = smoothstep(-0.10, 0.24, dot(N, L));
                  float ndl = max(dot(Nb, L), 0.0);
                  float shade = (0.025 + 0.975 * pow(ndl, 0.82)) * macroTerm;
                  gl_FragColor = vec4(rock * max(shade, 0.022), 1.0);
                }\`;
              phobos.mesh.material.needsUpdate = true;
            }
          }
        }
        cam.fov = _lerp(46, 44, u);
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(mp.x, mp.y + rM * 0.06, mp.z);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(9.8, 8.2, u))
          .addScaledVector(viewR, _lerp(-2.8, -1.6, u))
          .addScaledVector(viewU, _lerp(-1.25, -0.88, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(mp.x + viewR.x * rM * 1.2, mp.y + rM * 0.35, mp.z + viewR.z * rM * 1.2);
        g.ship.root.rotateZ(_lerp(-0.30, -0.14, u));
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(_lerp(-0.04, 0.02, u));
        g.world.followSky(cam.position);
      };
    }`
  },

  S04: {
    stillAt: 0.55,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.constellationSky) {
        g.constellationSky.setVisible(true);
        g.constellationSky.highlight('orion');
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
      const rE = earth.radius || 12.07;
      // Aim directly toward Orion + Taurus + Canis Major all-sky silver-cyan constellations while Earth's glowing twilight crescent frames the left edge!
      const orionDir = g.constellationSky?.entries?.get?.('orion')?.centerDir?.clone?.().normalize() || new THREE.Vector3(0.18, 0.14, -0.97).normalize();
      const sideDir = new THREE.Vector3().crossVectors(orionDir, new THREE.Vector3(0, 1, 0)).normalize();
      const camP = ep.clone()
        .addScaledVector(orionDir, -rE * _lerp(2.75, 2.50, u))
        .addScaledVector(sideDir, rE * _lerp(1.42, 1.62, u))
        .add(new THREE.Vector3(0, rE * _lerp(0.28, 0.42, u), 0));
      const lookP = camP.clone()
        .addScaledVector(orionDir, 120)
        .addScaledVector(sideDir, _lerp(-8, 16, u))
        .add(new THREE.Vector3(0, _lerp(-4, 12, u), 0));
      g.G.speed = 0;
      g.G.boostT = 0;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'earth' || id === 'sun'); }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && ((o.count >= 200 && o.count <= 320) || o.count === 560)) o.visible = false; });
        g.G.trailT = 999;
        const lc = g.LivingCosmos?.auroras?.get?.('earth');
        if (lc) { lc.boost = 0.45; if (lc.north) lc.north.visible = false; if (lc.south) lc.south.visible = false; }
        if (earth.aurora) {
          earth.aurora.group.visible = true;
          earth.aurora.mat.uniforms.uOpacity.value = earth.aurora.baseOpacity * 0.95;
          earth.aurora.mat.uniforms.uBoost.value = 0.45;
        }
        if (earth.atmoMesh) {
          const sVis = earth.tiltPivot?.scale?.x || 1;
          earth.atmoMesh.scale.setScalar(rE * 1.022 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.64;
        }
        if (g.constellationSky) {
          g.constellationSky.setVisible(true);
          for (const e of g.constellationSky.entries.values()) {
            if (e.rMat?.uniforms?.uOpacity) e.rMat.uniforms.uOpacity.value = 0.82;
            if (e.lMat) e.lMat.opacity = 0;
          }
        }
        cam.fov = 56;
        cam.updateProjectionMatrix();
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(10.8, 9.0, u))
          .addScaledVector(viewR, _lerp(-1.4, 0.2, u))
          .addScaledVector(viewU, _lerp(-1.35, -0.95, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(viewF, 18).addScaledVector(viewR, 3.0).addScaledVector(viewU, 1.5));
        g.ship.root.rotateZ(-0.20);
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        g.world.followSky(cam.position);
      };
    }`
  },

  // =========================================================================
  // ACT 2 - DRIFTING THROUGH THE GIANTS (S05-S10)
  // =========================================================================
  S05: {
    stillAt: 0.52,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('jupiter', false);
      const jup = g.world.bodies.get('jupiter');
      if (jup) {
        const jp = jup.worldPos;
        const sunAng = Math.atan2(-jp.z, -jp.x);
        const io = g.world.bodies.get('io');
        if (io) {
          io.angle = sunAng - 0.34;
          io.group.position.set(Math.cos(io.angle) * io.dist, 0, Math.sin(io.angle) * io.dist);
          io.worldPos.set(jp.x + io.group.position.x, jp.y, jp.z + io.group.position.z);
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
      const az = sunAng + _lerp(-1.02, -0.40, u);
      const el = _lerp(0.24, 0.34, u);
      const dist = jup.radius * _lerp(3.42, 3.00, u);
      const cx = jp.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = jp.y + Math.sin(el) * dist;
      const cz = jp.z + Math.sin(az) * Math.cos(el) * dist;
      g.G.boostT = 0;
      g.G.speed = 0;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const mid of ['europa', 'ganymede', 'callisto']) { const mb = g.world.bodies.get(mid); if (mb?.group) mb.group.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        const jLc = g.LivingCosmos?.auroras?.get?.('jupiter');
        if (jLc) { jLc.boost = 0.0; if (jLc.north) jLc.north.visible = false; if (jLc.south) jLc.south.visible = false; }
        if (jup.aurora) jup.aurora.group.visible = false;
        if (jup.atmoMesh) {
          const sVis = jup.tiltPivot?.scale?.x || 1;
          jup.atmoMesh.scale.setScalar((jup.radius || 48) * 1.022 * sVis);
          if (jup.atmoMesh.material?.uniforms?.uStrength) jup.atmoMesh.material.uniforms.uStrength.value = 0.50;
        }
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false; });
        cam.fov = 44;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(jp.x + Math.cos(sunAng + 0.10) * jup.radius * 0.16, jp.y + jup.radius * 0.18, jp.z + Math.sin(sunAng + 0.10) * jup.radius * 0.16);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(10.8, 9.2, u))
          .addScaledVector(viewR, _lerp(-2.7, -1.7, u))
          .addScaledVector(viewU, _lerp(-1.45, -1.10, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(jp.x + Math.cos(az + 0.65) * dist * 0.65, jp.y + jup.radius * 0.25, jp.z + Math.sin(az + 0.65) * dist * 0.65);
        g.ship.root.rotateZ(-0.26);
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(-0.036);
        g.world.followSky(cam.position);
      };
    }`
  },

  S06: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('saturn', false);
      const sat = g.world.bodies.get('saturn');
      if (sat) {
        const sp = sat.worldPos;
        const sunAng = Math.atan2(-sp.z, -sp.x);
        const startAng = sunAng - 1.24;
        const r = sat.radius * 2.85;
        g.G.pos.set(sp.x + Math.cos(startAng) * r, sp.y + sat.radius * 0.45, sp.z + Math.sin(startAng) * r);
        g.G.heading = Math.atan2(-Math.sin(startAng), Math.cos(startAng));
      }
      g.G.boostT = 0;
      g.G._freeOverdriveT = 0;
      g.G.speed = 44;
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
      // 7.7s dramatic Cassini 3/4 terminator glide over Saturn's sunlit golden rings, dark Cassini Division, 3D ice boulders & moons (full planet + rings framed cleanly, zero edge crop!)
      const ang = sunAng + _lerp(-1.92, -1.16, u);
      const r = sat.radius * _lerp(3.58, 3.06, u);
      const py = sp.y + sat.radius * _lerp(0.92, 0.58, u) + Math.sin(rawU * Math.PI * 1.1) * 1.4;
      const sx = sp.x + Math.cos(ang) * r;
      const sz = sp.z + Math.sin(ang) * r;
      const nextAng = ang + 0.04;
      const tx = sp.x + Math.cos(nextAng) * r;
      const tz = sp.z + Math.sin(nextAng) * r;
      const fwd = new THREE.Vector3(tx - sx, 0.01, tz - sz).normalize();
      const outward = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).normalize();
      g.G.pos.set(sx, py, sz);
      g.G.heading = Math.atan2(fwd.x, fwd.z);
      g.G.speed = 46;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        const sLc = g.LivingCosmos?.auroras?.get?.('saturn');
        if (sLc) { sLc.boost = 0.0; if (sLc.north) sLc.north.visible = false; if (sLc.south) sLc.south.visible = false; }
        if (sat.aurora) sat.aurora.group.visible = false;
        if (sat.atmoMesh) {
          const sVis = sat.tiltPivot?.scale?.x || 1;
          sat.atmoMesh.scale.setScalar((sat.radius || 40) * 1.022 * sVis);
        }
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && o.count >= 200 && o.count <= 320) o.visible = false; });
        cam.fov = _lerp(48, 46, u);
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(sx - fwd.x * 13.5 + outward.x * 9.5, py + 3.4, sz - fwd.z * 13.5 + outward.z * 9.5);
        const lookP = new THREE.Vector3(
          _lerp(sp.x + fwd.x * 10, sp.x, _lerp(0.55, 0.72, u)),
          sp.y + _lerp(0.6, 1.2, u),
          _lerp(sp.z + fwd.z * 10, sp.z, _lerp(0.55, 0.72, u))
        );
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(11.6, 9.8, u))
          .addScaledVector(viewR, _lerp(-3.5, -2.3, u))
          .addScaledVector(viewU, _lerp(-1.55, -1.15, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(shipP.clone().addScaledVector(fwd, 12).addScaledVector(outward, -2.8));
        g.ship.root.rotateZ(_lerp(-0.34, -0.18, u));
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(_lerp(-0.06, -0.02, u));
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
      // Smooth proximity glide right beside Comet 67P's bilobed nucleus & glowing twin tails!
      const ang = _lerp(-0.58, 0.72, u);
      const stand = _lerp(13.2, 8.6, u);
      const cx = cp.x + (toSun.x * Math.cos(ang) + side.x * Math.sin(ang)) * stand;
      const cy = cp.y + _lerp(2.1, 3.6, u);
      const cz = cp.z + (toSun.z * Math.cos(ang) + side.z * Math.sin(ang)) * stand;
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
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(0.05);
        g.world.followSky(cam.position);
      };
    }`
  },

  S08: {
    stillAt: 0.54,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const ceresBase = { bodyId: 'ceres', mission: { bodyId: 'ceres', name: 'Ceres', word: 'CERES', landmark: 'Occator Crater White Salt Spots' } };
      g.enterPlanetSurface(ceresBase);
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
      if (g.surface?.companion) g.surface.companion.visible = false;
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const st = surf._planetModState;
      if (st) {
        st.dawnPassT = 1.0;
        st.dawnAng = _lerp(-2.22, -0.78, u);
        st.cerealiaPulseT = 1.0;
        st.ahunaPulseT = 0.85;
      }
      // Graceful dolly overlooking Occator Crater & gleaming white Cerealia Facula (0, -36),
      // Ahuna Mons cryovolcano (34, -14), tumbling Asteroid Belt sky boulders & NASA Dawn xenon-ion orbiter overhead!
      const cx = _lerp(-6.5, 9.5, u);
      const cz = _lerp(-7.5, -15.5, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 6.4, _lerp(9.0, 12.2, u));
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        if (surf.companion) surf.companion.visible = false;
        if (surf.astronaut?.root) surf.astronaut.root.visible = false;
        if (surf.landedShip) surf.landedShip.visible = false;
        if (surf.baseGroup) surf.baseGroup.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const s of surf.samples || []) { if (s.mesh) s.mesh.visible = false; if (s.group) s.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && (obj.geometry?.type === 'TorusGeometry' || obj.geometry?.type === 'RingGeometry' || obj.geometry?.type === 'OctahedronGeometry')) {
            let inDawn = false, p = obj;
            while (p) { if (p === st?.dawnCraft?.root) { inDawn = true; break; } p = p.parent; }
            if (!inDawn) obj.visible = false;
          }
        });
        if (st?.dawnCraft?.root) {
          st.dawnCraft.root.visible = true;
          st.dawnCraft.root.scale.setScalar(1.22);
          st.dawnCraft.root.position.set(_lerp(-8, 13, u), _lerp(13.8, 12.6, u), _lerp(-36, -31, u));
          st.dawnCraft.root.rotation.set(0.06, Math.atan2(21, 5), -0.10);
        }
        cam.fov = 54;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(3.5, 10.0, u), _lerp(7.6, 10.2, u), _lerp(-35.0, -30.5, u));
      };
    }`
  },

  S09: {
    stillAt: 0.52,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('neptune', false);
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const nep = g.world.bodies.get('neptune');
      if (!nep) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const np = nep.worldPos;
      const rN = nep.radius || 27.04;
      const sunAng = Math.atan2(-np.z, -np.x);
      // Majestic orbital glide around Neptune's northern polar terminator:
      // deep-cobalt methane cloud bands, crescent sapphire glow & v13.1 volumetric ice-cyan polar aurora leading into Triton!
      const az = sunAng + _lerp(1.48, 0.88, u);
      const el = _lerp(0.48, 0.62, u);
      const dist = rN * _lerp(3.26, 2.84, u);
      const cx = np.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = np.y + Math.sin(el) * dist;
      const cz = np.z + Math.sin(az) * Math.cos(el) * dist;
      g.G.speed = 0;
      g.G.boostT = 0;
      g.composer.bloomStrength = 0.68;
      window.__trailerPreRender = (sc, cam) => {
        if (window.ENGINE_CONFIG) window.ENGINE_CONFIG.speedStreaks = 0;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const [id, b] of g.world.bodies) { if (b?.group) b.group.visible = (id === 'neptune' || id === 'sun'); }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        sc.traverse(o => { if (o.isInstancedMesh && ((o.count >= 200 && o.count <= 320) || o.count === 560)) o.visible = false; });
        g.G.trailT = 999;
        const nLc = g.LivingCosmos?.auroras?.get?.('neptune');
        if (nLc) { nLc.boost = 0.0; if (nLc.north) nLc.north.visible = false; if (nLc.south) nLc.south.visible = false; }
        if (nep.aurora) nep.aurora.group.visible = false;
        // Upgrade space Neptune to silky NASA Voyager-2 royal-cobalt atmospheric shader (eliminates cartoon high-contrast stripes!)
        if (nep.mesh?.material?.uniforms?.uSun && !nep.mesh.material.userData?.__v3SpaceVoyagerNep) {
          nep.mesh.material.userData = Object.assign({}, nep.mesh.material.userData, { __v3SpaceVoyagerNep: true });
          nep.mesh.material.fragmentShader = \`
            uniform vec4 uSun; uniform float uTime;
            varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
            float snh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
            float snn(vec3 p){
              vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(snh(i), snh(i+vec3(1,0,0)), f.x), mix(snh(i+vec3(0,1,0)), snh(i+vec3(1,1,0)), f.x), f.y),
                mix(mix(snh(i+vec3(0,0,1)), snh(i+vec3(1,0,1)), f.x), mix(snh(i+vec3(0,1,1)), snh(i+vec3(1,1,1)), f.x), f.y), f.z);
            }
            float snfbm(vec3 p){ float v = 0.0, a = 0.5; for(int k = 0; k < 4; k++){ v += a * snn(p); p = p * 2.04 + vec3(1.7, -1.3, 0.9); a *= 0.5; } return v; }
            void main() {
              vec3 N = normalize(vNormalW);
              vec3 V = normalize(cameraPosition - vWorldPos);
              vec3 L = uSun.w > 0.5 ? normalize(uSun.xyz - vWorldPos) : normalize(uSun.xyz);
              vec3 sp = normalize(vObj);
              float turb = (snfbm(vec3(sp.x * 2.4, sp.y * 7.5, sp.z * 2.4)) - 0.5) * 0.09;
              float fine = snfbm(vec3(sp.x * 6.5, sp.y * 18.0, sp.z * 6.5));
              float lat = sp.y + turb;
              float b1 = 0.5 + 0.5 * sin(lat * 9.5 + fine * 0.9);
              float b2 = 0.5 + 0.5 * cos(lat * 19.0 - fine * 1.1);
              vec3 deepRoyal = vec3(0.09, 0.22, 0.62);
              vec3 voyagerCobalt = vec3(0.15, 0.35, 0.78);
              vec3 paleAzure = vec3(0.24, 0.49, 0.89);
              vec3 albedo = mix(deepRoyal, voyagerCobalt, smoothstep(0.22, 0.78, b1) * 0.62);
              albedo = mix(albedo, paleAzure, smoothstep(0.56, 0.92, b2) * 0.26);
              float wispMask = smoothstep(0.72, 0.94, snfbm(vec3(sp.x * 3.4, sp.y * 22.0, sp.z * 3.4))) * smoothstep(0.06, 0.36, abs(sp.y)) * smoothstep(0.82, 0.44, abs(sp.y));
              albedo = mix(albedo, vec3(0.68, 0.86, 0.99), wispMask * 0.26);
              float ndl = dot(N, L);
              float lit = smoothstep(-0.18, 0.68, ndl);
              float limb = pow(max(dot(N, V), 0.0), 0.32);
              float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2) * smoothstep(-0.20, 0.48, ndl);
              vec3 col = albedo * (0.04 + 0.96 * lit) * (0.74 + 0.26 * limb) + vec3(0.42, 0.74, 1.0) * fres * 0.50;
              gl_FragColor = vec4(col, 1.0);
            }\`;
          nep.mesh.material.needsUpdate = true;
        }
        if (nep.atmoMesh) {
          const sVis = nep.tiltPivot?.scale?.x || 1;
          nep.atmoMesh.scale.setScalar(rN * 1.022 * sVis);
          if (nep.atmoMesh.material?.uniforms?.uStrength) nep.atmoMesh.material.uniforms.uStrength.value = 0.64;
        }
        cam.fov = 44;
        cam.updateProjectionMatrix();
        const camP = new THREE.Vector3(cx, cy, cz);
        const lookP = new THREE.Vector3(np.x, np.y + rN * 0.20, np.z);
        cam.position.copy(camP);
        cam.lookAt(lookP);
        const viewF = lookP.clone().sub(camP).normalize();
        const viewR = new THREE.Vector3().crossVectors(viewF, new THREE.Vector3(0, 1, 0)).normalize();
        const viewU = new THREE.Vector3().crossVectors(viewR, viewF).normalize();
        const shipP = camP.clone()
          .addScaledVector(viewF, _lerp(11.0, 9.4, u))
          .addScaledVector(viewR, _lerp(-2.8, -1.8, u))
          .addScaledVector(viewU, _lerp(-1.40, -1.05, u));
        g.G.pos.copy(shipP);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(np.x + Math.cos(az - 0.55) * dist * 0.65, np.y + rN * 0.30, np.z + Math.sin(az - 0.55) * dist * 0.65);
        g.ship.root.rotateZ(-0.24);
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        cam.rotateZ(-0.032);
        g.world.followSky(cam.position);
      };
    }`
  },

  S10: {
    stillAt: 0.55,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      const tritonBase = { bodyId: 'triton', mission: { bodyId: 'triton', name: 'Triton', word: 'TRITON', landmark: 'Mahilani Nitrogen Geyser' } };
      g.enterPlanetSurface(tritonBase);
      if (g.surface?.astronaut?.root) g.surface.astronaut.root.visible = false;
      if (g.surface?.companion) g.surface.companion.visible = false;
      if (g.surface && !g.surface.rover?.active) g.triggerRover();
      // Stamp crisp astronaut bootprints along pink-cream nitrogen-ice cantaloupe foreground!
      const fp = g.surface?.footprints;
      if (fp) {
        if (fp._shader?.uniforms?.uOpacity) fp._shader.uniforms.uOpacity.value = 0.62;
        for (let i = 0; i < 12; i++) {
          fp.stamp(8.6 - i * 0.42, -11.5 - i * 1.05, Math.PI, g.surface, 1.0 + i * 0.15, i % 2 ? 1 : -1);
        }
      }
      if (g.surface?._planetModState) {
        g.surface._planetModState.geyserSurgeT = 14.0;
        g.surface._planetModState.cantaloupePulseT = 1.0;
      }
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const surf = g.surface;
      if (!surf) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const st = surf._planetModState;
      if (st) st.geyserSurgeT = 14.0;
      // Hover-Rover cruising left-to-right across cantaloupe frost, spraying shimmering crystalline ice wake!
      const rx = _lerp(-14.0, 2.5, u);
      const rz = _lerp(-19.5, -26.5, u);
      const ry = surf.getHeight(rx, rz);
      const hdg = Math.atan2(16.5, -7.0);
      surf.pos.set(rx, ry, rz);
      if (surf.rover) {
        surf.rover.active = true;
        surf.rover.heading = hdg;
        if (surf.rover.model?.root) {
          surf.rover.model.root.position.set(rx, ry + 0.42, rz);
          surf.rover.model.root.rotation.set(0, hdg, -0.06);
          surf.rover.model.root.visible = true;
        }
      }
      const wk = surf._ensureRoverWake?.();
      if (wk) {
        for (let k = 0; k < 2; k++) {
          wk.emit(rx - Math.sin(hdg) * 1.4, ry + 0.36, rz - Math.cos(hdg) * 1.4, -Math.sin(hdg) * 3.5, 1.4, -Math.cos(hdg) * 3.5, 0.95, 1.15, 0.88, 0.94, 0.99);
        }
      }
      const cx = _lerp(13.5, 7.2, u);
      const cz = _lerp(-6.5, -14.8, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 4.4, _lerp(5.4, 7.0, u));
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        if (surf.companion) surf.companion.visible = false;
        if (surf.astronaut?.root) surf.astronaut.root.visible = false;
        if (surf.landedShip) surf.landedShip.visible = false;
        if (surf.baseGroup) surf.baseGroup.visible = false;
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const s of surf.samples || []) { if (s.mesh) s.mesh.visible = false; if (s.group) s.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.halo?.group) it.halo.group.visible = false; if (it.badge) it.badge.visible = false; }
        // Hide ALL surface toy geysers (prevents second translucent vertical column & foreground mound vent!)
        for (const toy of surf.toys || []) {
          if (toy.g) toy.g.visible = false;
          if (toy.col) toy.col.visible = false;
          if (toy.vent) toy.vent.visible = false;
          if (toy.ring?.g) toy.ring.g.visible = false;
        }
        // Hide floating Mahilani throat disc & grey sky column (keep ONLY ground-anchored frosty cryogeyser particles shifted cleanly left of Neptune!)
        if (st?.geyserColMesh?.parent) {
          for (const ch of st.geyserColMesh.parent.children) {
            if (ch.isMesh) ch.visible = false;
            if (ch.isPoints) {
              ch.visible = true;
              ch.position.set(-15.5, -2.9, 6.0);
              const cAttr = ch.geometry?.attributes?.color;
              if (cAttr && !ch.userData?.__v3FrostCols) {
                ch.userData = Object.assign({}, ch.userData, { __v3FrostCols: true });
                for (let k = 0; k < cAttr.count; k++) cAttr.setXYZ(k, 0.84, 0.93, 1.0);
                cAttr.needsUpdate = true;
                if (ch.material) { ch.material.opacity = 0.50; ch.material.size = 0.82; }
              }
            }
          }
        }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          // Upgrade looming sky-Neptune planet mesh ONLY (exact scale 96 with uAtmo uniform) to subtle Voyager-2 royal-cobalt atmospheric shader!
          if (obj.isMesh && Math.abs(obj.scale.x - 96) < 0.25 && obj.material?.uniforms?.uSun && obj.material?.uniforms?.uAtmo && !obj.material.userData?.__v3SilkyNeptune) {
            obj.material.userData = Object.assign({}, obj.material.userData, { __v3SilkyNeptune: true });
            obj.material.fragmentShader = \`
              uniform vec4 uSun; uniform float uTime;
              varying vec3 vObj; varying vec3 vNormalW; varying vec3 vWorldPos;
              float nh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
              float nn3(vec3 p){
                vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(
                  mix(mix(nh3(i), nh3(i+vec3(1,0,0)), f.x), mix(nh3(i+vec3(0,1,0)), nh3(i+vec3(1,1,0)), f.x), f.y),
                  mix(mix(nh3(i+vec3(0,0,1)), nh3(i+vec3(1,0,1)), f.x), mix(nh3(i+vec3(0,1,1)), nh3(i+vec3(1,1,1)), f.x), f.y), f.z);
              }
              float nfbm(vec3 p){ float v = 0.0, a = 0.5; for(int k = 0; k < 4; k++){ v += a * nn3(p); p = p * 2.04 + vec3(1.7, -1.3, 0.9); a *= 0.5; } return v; }
              void main() {
                vec3 N = normalize(vNormalW);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L = uSun.w > 0.5 ? normalize(uSun.xyz - vWorldPos) : normalize(uSun.xyz);
                vec3 sp = normalize(vObj);
                // Authentic NASA Voyager-2 palette: silky royal sapphire-cobalt with whisper-soft zonal bands (zero cartoon stripes!)
                float turb = (nfbm(vec3(sp.x * 2.4, sp.y * 7.5, sp.z * 2.4)) - 0.5) * 0.09;
                float fine = nfbm(vec3(sp.x * 6.5, sp.y * 18.0, sp.z * 6.5));
                float lat = sp.y + turb;
                float b1 = 0.5 + 0.5 * sin(lat * 9.5 + fine * 0.9);
                float b2 = 0.5 + 0.5 * cos(lat * 19.0 - fine * 1.1);
                vec3 royalBlue = vec3(0.11, 0.25, 0.66);
                vec3 cobaltMid = vec3(0.16, 0.36, 0.78);
                vec3 paleAzure = vec3(0.24, 0.48, 0.88);
                vec3 albedo = mix(royalBlue, cobaltMid, smoothstep(0.20, 0.80, b1) * 0.62);
                albedo = mix(albedo, paleAzure, smoothstep(0.55, 0.92, b2) * 0.26);
                // Delicate translucent high-altitude methane cirrus filaments
                float wispMask = smoothstep(0.72, 0.94, nfbm(vec3(sp.x * 3.4, sp.y * 22.0, sp.z * 3.4))) * smoothstep(0.06, 0.36, abs(sp.y)) * smoothstep(0.82, 0.44, abs(sp.y));
                albedo = mix(albedo, vec3(0.68, 0.85, 0.98), wispMask * 0.24);
                float ndl = dot(N, L);
                float lit = smoothstep(-0.18, 0.72, ndl);
                float limb = pow(max(dot(N, V), 0.0), 0.32);
                float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4) * smoothstep(-0.20, 0.50, ndl);
                // Natural Triton sky-scatter blend on shadowed hemisphere (never a harsh black silhouette cutout against blue sky!)
                vec3 skyScatter = vec3(0.04, 0.09, 0.22);
                vec3 litCol = albedo * (0.76 + 0.24 * limb) + vec3(0.42, 0.72, 0.98) * fres * 0.46;
                vec3 col = mix(skyScatter, litCol, lit);
                gl_FragColor = vec4(col, 1.0);
              }\`;
            obj.material.needsUpdate = true;
          }
          if (obj.isMesh) {
            let inRover = false, p = obj;
            while (p) { if (p === surf.rover?.model?.root) { inRover = true; break; } p = p.parent; }
            if (!inRover && obj !== surf.skyDome && obj !== surf.terrainMesh) {
              const gt = obj.geometry?.type || '';
              if (gt === 'TorusGeometry' || gt === 'RingGeometry') obj.visible = false;
              if (gt === 'CylinderGeometry' || gt === 'BoxGeometry' || gt === 'ConeGeometry' || gt === 'CircleGeometry') {
                obj.geometry.computeBoundingSphere?.();
                if ((obj.geometry.boundingSphere?.radius || 0) < 12) obj.visible = false;
              }
            }
          }
        });
        cam.fov = 54;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(-6.5, -10.5, u), _lerp(8.5, 13.0, u), _lerp(-44.0, -50.0, u));
      };
    }`
  },

  // =========================================================================
  // ACT 3 - REAL SCIENCE & THE SCALE OF EVERYTHING (S11-S15)
  // =========================================================================
  S11: {
    stillAt: 0.50,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      if (g.ship?.root) g.ship.root.visible = false;
      window.__s11BaseMs = Date.now();
      if (g.constellationSky) {
        g.constellationSky.setVisible(true);
        for (const e of g.constellationSky.entries.values()) {
          if (e.rMat?.uniforms?.uOpacity) e.rMat.uniforms.uOpacity.value = 0.44;
          if (e.lMat) e.lMat.opacity = 0;
        }
      }
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const sun = g.world.bodies.get('sun');
      const sat = g.world.bodies.get('saturn');
      if (!sun) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const baseMs = window.__s11BaseMs || Date.now();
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
        g.world.setOrbitsEnabled(true);
        g.world.setOrbitVisibility(true);
        for (const tr of g.world.orbitRings || []) {
          if (tr) {
            tr.visible = true;
            if (tr.material?.uniforms?.uOpacity) tr.material.uniforms.uOpacity.value = 0.88 * (tr.userData.opMul || 1.0);
          }
        }
        if (g.constellationSky) {
          g.constellationSky.setVisible(true);
          for (const e of g.constellationSky.entries.values()) {
            if (e.rMat?.uniforms?.uOpacity) e.rMat.uniforms.uOpacity.value = 0.42;
            if (e.lMat) e.lMat.opacity = 0;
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

  S12: {
    stillAt: 0.50,
    warmupFrames: 24,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.openStargaze('free');
      g.StargazeMode.localHour = 21.5;
      g.StargazeMode.setSeasonMonth(11, { day: 15, latDeg: 35, panHero: false, silent: true });
      g.StargazeMode.setBortle(1.6);
      g.StargazeMode.skyPhotosOn = true;
      g.StargazeMode.constLinesOn = true;
      // Wide dark-sky view framing the illuminated white 3D Astronomical Observatory Dome & refractor telescope (az 42)
      // on the left hill alongside glowing Taurus/Orion constellations, Milky Way, and multiple real Hubble & Spitzer nebulae!
      g.StargazeMode.setZoom(0);
      // Lift moonlit observatory hill lighting & ground/ridge palette so pines & observatory meadow have rich nocturnal blue dimensionality (never crushed black!)
      for (const ch of g.StargazeMode.scene?.children || []) {
        if (ch.isHemisphereLight) ch.intensity = 1.65;
        if (ch.isDirectionalLight) ch.intensity = 2.1;
      }
      g.StargazeMode._root?.traverse?.(obj => {
        if (obj.isMesh && obj.material?.isMeshBasicMaterial && obj.material.color) {
          const hex = obj.material.color.getHex();
          if (hex === 0x0b162b) obj.material.color.setHex(0x162b4a);
          else if (hex === 0x060e1c) obj.material.color.setHex(0x10223b);
          else if (hex === 0x050d17) obj.material.color.setHex(0x0d1f30);
          else if (hex === 0x081523) obj.material.color.setHex(0x142c42);
        } else if (obj.isMesh && obj.material?.isMeshLambertMaterial && obj.material.color) {
          obj.material.color.setHex(0x12263c);
        }
      });
      window.__s12AzStart = 68;
      window.__s12AzEnd = 82;
      window.__s12ElStart = 18.5;
      window.__s12ElEnd = 22.0;
      g.StargazeMode.az = window.__s12AzStart;
      g.StargazeMode.el = window.__s12ElStart;
      window.__s12HookActive = true;
      if (!g.StargazeMode.__v3RenderWrapped) {
        const _origSgRender = g.StargazeMode.render.bind(g.StargazeMode);
        g.StargazeMode.render = (renderer) => {
          if (window.__s12HookActive) {
            const sg = g.StargazeMode;
            if (sg.camera) sg.camera.updateMatrixWorld(true);
            for (const n of sg._targetNodes || []) {
              const id = String(n.data?.id || '');
              // Show ONLY crisp separated Hubble/Spitzer DSOs (hide horsehead which overlapped orion_nebula & caused a dark brown pop!)
              const skipNonDso = /mars|jupiter|saturn|venus|mercury|moon|eclipse|sun|iss|aurora|horsehead/i.test(id);
              let edgeAlpha = 0;
              if (!skipNonDso && n.aboveHorizon && sg.camera && n.worldPos) {
                const proj = n.worldPos.clone().project(sg.camera);
                if (proj.z < 1 && proj.y >= -0.60 && proj.y <= 0.86) {
                  const ax = Math.abs(proj.x);
                  // Smooth opacity ramp near edges (ZERO abrupt single-frame pop!)
                  edgeAlpha = ax <= 0.78 ? 1.0 : Math.max(0, 1.0 - (ax - 0.78) / 0.16);
                }
              }
              const vis = edgeAlpha > 0.01;
              if (n.group) n.group.visible = vis;
              if (!vis) continue;
              if (n.cardMesh) {
                n.cardMesh.visible = true;
                const wantSc = (id === 'orion_nebula') ? 1.18 : 1.54;
                n.cardMesh.scale.setScalar(wantSc);
              }
              if (n.cardMat?.uniforms?.uOpacity) n.cardMat.uniforms.uOpacity.value = 0.98 * edgeAlpha;
              if (n.cardMat?.uniforms?.uRimGlow) n.cardMat.uniforms.uRimGlow.value = 0.24 * edgeAlpha;
              if (n.haloMesh) n.haloMesh.visible = true;
              if (n.haloMat?.uniforms?.uAlpha) n.haloMat.uniforms.uAlpha.value = Math.max(n.haloMat.uniforms.uAlpha.value || 0.35, 0.42) * edgeAlpha;
            }
            for (const cn of sg._constNodes || []) {
              if (!cn.aboveHorizon) continue;
              for (const em of cn.edgeMeshes || []) {
                if (em.aboveHorizon && em.mat?.uniforms?.uOpacity) {
                  em.mat.uniforms.uOpacity.value = 0.96;
                  em.mesh.scale.x = 1.9;
                  em.mesh.scale.z = 1.9;
                  em.mesh.visible = true;
                }
              }
              for (const sm of cn.starMeshes || []) {
                if (sm.aboveHorizon && sm.mat?.uniforms?.uBoost) sm.mat.uniforms.uBoost.value = 2.05;
              }
            }
            if (sg._starMat?.uniforms) {
              if (sg._starMat.uniforms.uZoomBoost) sg._starMat.uniforms.uZoomBoost.value = 2.05;
              if (sg._starMat.uniforms.uStarBright) sg._starMat.uniforms.uStarBright.value = 2.65;
              if (sg._starMat.uniforms.uSizeScale) sg._starMat.uniforms.uSizeScale.value = 1.60;
              if (sg._starMat.uniforms.uBortle) sg._starMat.uniforms.uBortle.value = 1.0;
            }
          }
          return _origSgRender(renderer);
        };
        g.StargazeMode.__v3RenderWrapped = true;
      }
      try { window.EngineConfig?.set?.('starBrightness', 1.48); } catch {}
      try { window.EngineConfig?.set?.('nebulaRichness', 1.45); } catch {}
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
      sg.az = _lerp(window.__s12AzStart ?? 66, window.__s12AzEnd ?? 82, u);
      sg.el = _lerp(window.__s12ElStart ?? 15.5, window.__s12ElEnd ?? 19.5, u);
      window.__s12HookActive = true;
    }`
  },

  S13: {
    stillAt: 0.56,
    warmupFrames: 20,
    setupJs: `
      ${CLEAN_RESET_JS}
      ${SCALE_MODAL_SETUP_JS}
      if (modal) {
        const btnRocky = modal.querySelector('.s3d-preset-btn[data-s3d-preset="rocky"]');
        if (btnRocky) btnRocky.click();
        for (const rem of ['mercury', 'venus', 'moon']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
      }
      window.CosmicHistoryLab.scaleSandbox.toggleGravityDrop(true);
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      if (!s) return;
      const u = _cruise(f / Math.max(1, total - 1));
      // Exact 100% physically accurate free-fall from tSim=0.05s: Earth hits at 4.47s (4.52s HUD) & Mars hits at 7.28s (7.33s HUD, 0.62s BEFORE S13->S14 dissolve)!
      if (s.dropState && f <= 2) s.dropState.tSim = 0.05;
      for (const [id, ent] of s.entries || []) {
        if (ent?.mainMat?.uniforms?.uSunDir) ent.mainMat.uniforms.uSunDir.value.set(0.08, 0.28, 0.96).normalize();
        if (id === 'earth' && ent?.mainMat && !ent.mainMat.userData?.__v3BrightEarth) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v3BrightEarth: true });
          ent.mainMat.fragmentShader = ent.mainMat.fragmentShader
            .replace('vec3 texCol = texture2D(uMap, vUv).rgb;', 'vec3 texCol = pow(max(texture2D(uMap, vUv).rgb, vec3(0.002)), vec3(0.60)) * 1.55 + vec3(0.02, 0.06, 0.13);')
            .replace('float wrap = 0.24 + 0.86 * pow(ndl, 0.85);', 'float wrap = 0.44 + 0.78 * pow(ndl, 0.68);');
          ent.mainMat.needsUpdate = true;
        }
        if (id === 'mars' && ent?.mainMat && !ent.mainMat.userData?.__v3TexturedMars) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v3TexturedMars: true });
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
              float lon = vUv.x * 6.2831853;
              float lat = (vUv.y - 0.5) * 3.14159265;
              vec3 sp = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
              float nBig = mfbm3(sp * 2.4 + vec3(0.4, 0.2, 0.9));
              float nMid = mfbm3(sp * 6.2 + vec3(-1.4, 2.1, 0.7));
              float nFine = mfbm3(sp * 17.0 + vec3(3.1, -1.8, 2.4));
              vec3 darkBasalt = vec3(0.38, 0.16, 0.09);
              vec3 rustMid = vec3(0.76, 0.34, 0.16);
              vec3 ochreHigh = vec3(0.93, 0.56, 0.31);
              vec3 albedo = mix(darkBasalt, rustMid, smoothstep(0.34, 0.60, nBig));
              albedo = mix(albedo, ochreHigh, smoothstep(0.46, 0.76, nMid * 0.62 + nBig * 0.38));
              float rift = exp(-pow((lat + 0.12 - 0.05 * sin(lon * 3.0)) * 16.0, 2.0)) * smoothstep(0.15, 0.72, cos(lon - 1.15));
              albedo = mix(albedo, vec3(0.24, 0.09, 0.05), rift * 0.64);
              albedo *= (0.84 + 0.32 * nFine);
              float polar = smoothstep(0.84, 0.93, abs(sp.y) + (nMid - 0.5) * 0.11);
              albedo = mix(albedo, vec3(0.95, 0.93, 0.90), polar * 0.90);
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
      if (items.length === 2 && !s.layout.__v3Spaced) {
        s.layout.__v3Spaced = true;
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
        modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
      }
      const dp = document.getElementById('s3d-drop-pill');
      if (dp) { dp.style.transform = 'scale(1.75)'; dp.style.transformOrigin = 'top right'; dp.style.top = '32px'; dp.style.right = '42px'; }
    }`
  },

  // S14: 4-Stage 3D Universe Scale (S14a DNA -> S14b Earth/Saturn/Realistic Jupiter -> S14c Milky Way -> S14d 93 Gly Universe)
  // Stitched via 3 x 0.50s (30f) optical xfade=fade dissolves -> EXACT 614 frames (10.233 s)!
  // S14a (220f = 3.67s, 86.00-89.67s) locks V12a DNA & S14d (204f, starts 92.833s) locks V12b 93 Gly (92.95-95.40s) with ZERO cross-shot bleed!
  S14a: {
    stillAt: 0.50,
    warmupFrames: 20,
    framesOverride: 220,
    setupJs: `
      ${CLEAN_RESET_JS}
      ${SCALE_MODAL_SETUP_JS}
      if (modal) {
        const btnMicro = modal.querySelector('.s3d-preset-btn[data-s3d-preset="micro"]');
        if (btnMicro) btnMicro.click();
        for (const rem of ['hydrogen_atom', 'red_blood_cell', 'human', 'blue_whale', 'mount_everest']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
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
      s.targetYaw = _lerp(-0.26, 0.36, u);
      s.targetPitch = _lerp(0.18, 0.28, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
      const lbl = modal.querySelector('#s3d-labels-layer, .s3d-labels-layer');
      const sb = modal.querySelector('.chl-s3d-scalebar, .s3d-hud-bl');
      const fadeO = String(f >= total - 30 ? 0 : (f > total - 44 ? Math.max(0, (total - 30 - f) / 14) : 1));
      if (lbl) lbl.style.opacity = fadeO;
      if (sb) sb.style.opacity = fadeO;
    }`
  },

  S14b: {
    stillAt: 0.50,
    warmupFrames: 20,
    framesOverride: 144,
    setupJs: `
      ${CLEAN_RESET_JS}
      ${SCALE_MODAL_SETUP_JS}
      if (modal) {
        const btnPlanets = modal.querySelector('.s3d-preset-btn[data-s3d-preset="planets"]');
        if (btnPlanets) btnPlanets.click();
        for (const rem of ['mercury', 'mars', 'venus', 'uranus', 'neptune']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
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
      if (items.length === 3 && !s.layout.__v3EarthSpace) {
        s.layout.__v3EarthSpace = true;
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
      for (const [id, ent] of s.entries || []) {
        if (ent?.mainMat?.uniforms?.uSunDir) ent.mainMat.uniforms.uSunDir.value.set(0.08, 0.28, 0.96).normalize();
        if (id === 'earth' && ent?.mainMat && !ent.mainMat.userData?.__v3BrightEarthS14) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v3BrightEarthS14: true });
          ent.mainMat.fragmentShader = ent.mainMat.fragmentShader
            .replace('vec3 texCol = texture2D(uMap, vUv).rgb;', 'vec3 texCol = pow(max(texture2D(uMap, vUv).rgb, vec3(0.002)), vec3(0.56)) * 1.68 + vec3(0.04, 0.11, 0.22);')
            .replace('float wrap = 0.24 + 0.86 * pow(ndl, 0.85);', 'float wrap = 0.52 + 0.76 * pow(ndl, 0.65);');
          ent.mainMat.needsUpdate = true;
        }
        // Realistic turbulent atmospheric-band Jupiter (replaces stylised candy stripes!)
        if (id === 'jupiter' && ent?.mainMat && !ent.mainMat.userData?.__v3RealJup) {
          ent.mainMat.userData = Object.assign({}, ent.mainMat.userData, { __v3RealJup: true });
          ent.mainMat.fragmentShader = \`
            uniform vec3 uSunDir; uniform vec3 uRimColor; uniform float uOpacity; uniform float uHolo; uniform float uSelected;
            varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorldPos;
            float jh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
            float jn(vec3 p){
              vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(jh(i), jh(i+vec3(1,0,0)), f.x), mix(jh(i+vec3(0,1,0)), jh(i+vec3(1,1,0)), f.x), f.y),
                mix(mix(jh(i+vec3(0,0,1)), jh(i+vec3(1,0,1)), f.x), mix(jh(i+vec3(0,1,1)), jh(i+vec3(1,1,1)), f.x), f.y), f.z);
            }
            float jfbm(vec3 p){ float v=0.0, a=0.5; for(int k=0;k<4;k++){ v+=a*jn(p); p=p*2.05+vec3(1.9,-1.3,0.7); a*=0.5; } return v; }
            void main() {
              vec3 N = normalize(vNormal);
              vec3 V = normalize(cameraPosition - vWorldPos);
              float lon = vUv.x * 6.2831853;
              float lat = (vUv.y - 0.5) * 3.14159265;
              vec3 sp = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon));
              float turb = (jfbm(vec3(sp.x*3.2, sp.y*12.0, sp.z*3.2)) - 0.5) * 0.14;
              float fine = jfbm(vec3(sp.x*9.0, sp.y*28.0, sp.z*9.0));
              float y = sp.y + turb;
              float b1 = 0.5 + 0.5 * sin(y * 19.0 + fine * 1.4);
              float b2 = 0.5 + 0.5 * cos(y * 34.0 - fine * 1.8);
              vec3 cream = vec3(0.91, 0.85, 0.74);
              vec3 ochre = vec3(0.78, 0.56, 0.37);
              vec3 rust = vec3(0.62, 0.34, 0.21);
              vec3 polar = vec3(0.46, 0.44, 0.48);
              vec3 col = mix(ochre, cream, smoothstep(0.28, 0.72, b1));
              col = mix(col, rust, smoothstep(0.55, 0.90, b2) * (1.0 - abs(sp.y)) * 0.72);
              // Great Red Spot oval in southern tropical belt
              vec2 grs = vec2((lon - 4.2) * 1.6, (lat + 0.36) * 4.5);
              float grsM = exp(-dot(grs, grs) * 4.2);
              col = mix(col, vec3(0.76, 0.30, 0.18) * (0.85 + 0.25 * fine), grsM * 0.88);
              col = mix(col, polar, smoothstep(0.70, 0.94, abs(sp.y)));
              float ndl = max(dot(N, uSunDir), 0.0);
              float wrap = 0.44 + 0.78 * pow(ndl, 0.68);
              float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);
              gl_FragColor = vec4(col * wrap + vec3(0.95, 0.82, 0.65) * fres * 0.26, uOpacity);
            }\`;
          ent.mainMat.needsUpdate = true;
        }
        if (id === 'earth' && f <= 2 && ent?.bodyHolder) ent.bodyHolder.rotation.y = 2.65;
      }
      s.flight = null;
      s.curLogScale = s.targetLogScale = _lerp(4.92, 4.78, u);
      s.targetYaw = _lerp(-0.14, 0.22, u);
      s.targetPitch = _lerp(0.20, 0.28, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
      const lbl = modal.querySelector('#s3d-labels-layer, .s3d-labels-layer');
      const sb = modal.querySelector('.chl-s3d-scalebar, .s3d-hud-bl');
      const fadeO = String(f < 30 ? 0 : (f < 44 ? (f - 30) / 14 : (f >= total - 30 ? 0 : (f > total - 44 ? Math.max(0, (total - 30 - f) / 14) : 1))));
      if (lbl) lbl.style.opacity = fadeO;
      if (sb) sb.style.opacity = fadeO;
    }`
  },

  S14c: {
    stillAt: 0.50,
    warmupFrames: 20,
    framesOverride: 136,
    setupJs: `
      ${CLEAN_RESET_JS}
      ${SCALE_MODAL_SETUP_JS}
      if (modal) {
        const btnUniv = modal.querySelector('.s3d-preset-btn[data-s3d-preset="universe"]');
        if (btnUniv) btnUniv.click();
        for (const rem of ['earth', 'sun', 'oort_cloud', 'pillars_creation', 'omega_centauri', 'andromeda', 'observable_universe']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
      }
      window.dispatchEvent(new Event('resize'));
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const s = window.CosmicHistoryLab?.scaleSandbox?.activeInstance;
      const modal = document.getElementById('v9-compare-modal');
      if (!s || !modal) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const mwIt = (s.layout?.items || []).find(it => it.obj.id === 'milky_way');
      if (mwIt) {
        s.flight = null;
        s.curTargetKm.x = s.destTargetKm.x = mwIt.xKm;
        s.curTargetKm.y = s.destTargetKm.y = mwIt.yKm;
        s.curTargetKm.z = s.destTargetKm.z = mwIt.zKm;
        const mwLog = Math.log10(Math.max(1, mwIt.obj.diameterKm * 0.44));
        s.curLogScale = s.targetLogScale = mwLog + _lerp(-0.10, 0.12, u);
      }
      if (f <= 2) { s.yaw = -0.24; s.pitch = 0.24; }
      s.targetYaw = _lerp(-0.24, 0.34, u);
      s.targetPitch = _lerp(0.24, 0.36, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
      const lbl = modal.querySelector('#s3d-labels-layer, .s3d-labels-layer');
      const sb = modal.querySelector('.chl-s3d-scalebar, .s3d-hud-bl');
      const fadeO = String(f < 30 ? 0 : (f < 44 ? (f - 30) / 14 : (f >= total - 30 ? 0 : (f > total - 44 ? Math.max(0, (total - 30 - f) / 14) : 1))));
      if (lbl) lbl.style.opacity = fadeO;
      if (sb) sb.style.opacity = fadeO;
    }`
  },

  S14d: {
    stillAt: 0.55,
    warmupFrames: 20,
    framesOverride: 204,
    setupJs: `
      ${CLEAN_RESET_JS}
      ${SCALE_MODAL_SETUP_JS}
      if (modal) {
        const btnUniv = modal.querySelector('.s3d-preset-btn[data-s3d-preset="universe"]');
        if (btnUniv) btnUniv.click();
        for (const rem of ['earth', 'pillars_creation', 'omega_centauri']) {
          const xbtn = modal.querySelector(\`.s3d-active-chip[data-s3d-focus="\${rem}"] .s3d-x, [data-s3d-remove="\${rem}"]\`);
          if (xbtn) xbtn.click();
        }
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
        s.curLogScale = s.targetLogScale = _lerp(23.62, 23.42, u);
      }
      if (f <= 2) { s.yaw = -0.22; s.pitch = 0.18; }
      s.targetYaw = _lerp(-0.22, 0.36, u);
      s.targetPitch = _lerp(0.18, 0.28, u);
      modal.querySelectorAll('.s3d-top-bar,.s3d-tray-wrap,.s3d-catalog-wrap,.s3d-grav-details,.s3d-hud-tl,.s3d-hud-tr,.s3d-hud-br').forEach(el => { el.style.display = 'none'; });
      const lbl = modal.querySelector('#s3d-labels-layer, .s3d-labels-layer');
      const sb = modal.querySelector('.chl-s3d-scalebar, .s3d-hud-bl');
      const fadeO = String(f < 30 ? 0 : (f < 44 ? (f - 30) / 14 : 1));
      if (lbl) lbl.style.opacity = fadeO;
      if (sb) sb.style.opacity = fadeO;
    }`
  },

  S15a: {
    // Witness Points Part 1: Apollo 8 Earthrise (Christmas Eve 1968, 110 km lunar orbit) - matched half-lit Earth terminator & museum iris surround -> NASA match-dissolve
    framesOverride: 198,
    stillAt: 0.42,
    warmupFrames: 105,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.WitnessPoints.jumpTo('earthrise', { silent: true });
      const _eSunU = g.world?.bodies?.get?.('earth')?.mesh?.material?.uniforms?.uSun;
      if (_eSunU?.value && !window.__s15SavedSun) window.__s15SavedSun = _eSunU.value.clone();
      if (g.composer?.finalMat?.uniforms?.uExposure && typeof window.__s15SavedExposure !== 'number') {
        window.__s15SavedExposure = g.composer.finalMat.uniforms.uExposure.value;
      }
      const st = document.createElement('style');
      st.id = 'v14-trailer-wp-css';
      st.textContent = \`
        body > *:not(#game):not(#v14-wp-stage) { display: none !important; }
        #v14-wp-top, #v14-wp-deck .v14-deck-nav, #v14-wp-realign { display: none !important; }
        #v14-wp-deck { max-width: 880px !important; width: min(880px, calc(100vw - 80px)) !important; }
        #v14-wp-deck .v14-deck-cap { white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
      \`;
      document.head.appendChild(st);
      window.__s15aDis = 0;
      window.__trailerPreRender = (sc, cam) => {
        if (g.composer) {
          g.composer.flash = 0; g.composer.flare = 0; g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlash) g.composer.finalMat.uniforms.uFlash.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
          // Natural photographic exposure so live 3D lunar horizon matches Apollo 8 Hasselblad regolith tone (never chalk-white!)
          if (g.composer.finalMat?.uniforms?.uExposure) g.composer.finalMat.uniforms.uExposure.value = 0.88;
        }
        if (g.world.sunHalo) g.world.sunHalo.visible = false;
        if (g.world.sunCorona) g.world.sunCorona.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        // Align live 3D directional sunlight to William Anders' AS08-14-2383 half-lit upper-right Earth terminator (~52% lit crescent, dark lower-left night half!)
        cam.updateMatrixWorld(true);
        const _cR = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
        const _cU = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
        const _cF = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2).negate().normalize();
        const _sunDir = _cU.clone().multiplyScalar(0.91).addScaledVector(_cR, 0.36).addScaledVector(_cF, -0.06).normalize();
        const _earth = g.world?.bodies?.get?.('earth');
        const _moon = g.world?.bodies?.get?.('moon');
        for (const obj of [_earth?.mesh, _earth?.cloudMesh, _earth?.atmoMesh, _moon?.mesh]) {
          if (obj?.material?.uniforms?.uSun?.value) obj.material.uniforms.uSun.value.set(_sunDir.x, _sunDir.y, _sunDir.z, 0.0);
        }
        // Hide Earth night city lights for authentic 1968 space-film dark crescent limb
        if (_earth?.mesh?.material?.uniforms?.uCityScale) _earth.mesh.material.uniforms.uCityScale.value = 0.0;
      };
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      // Hold matched live 3D half-lit Earth & lunar horizon (0..0.55s), then smoothly match-dissolve into NASA Apollo 8 photograph (0.55..2.25s)
      const disT = _ease((t - 0.55) / 1.70);
      const dis = disT * 0.96;
      window.__s15aDis = dis;
      window.WitnessPoints?.setDissolve?.(dis);
      // Smooth cinema museum-mat surround outside the Hasselblad viewfinder aperture so zero harsh box edge clashes against the outer lunar horizon!
      const ap = document.getElementById('v14-wp-aperture');
      if (ap) {
        const matAlpha = 0.42 + disT * 0.54;
        ap.style.boxShadow = \`0 0 0 200vmax rgba(2, 4, 10, \${matAlpha.toFixed(3)})\`;
      }
      // Cleanly fade caption deck & telemetry bar to 0 BEFORE the S15a->S15b cross-dissolve (f=148..166) so zero text/sliders ever collide!
      const uiAlpha = 1.0 - _ease((f - 148) / 18);
      const deck = document.getElementById('v14-wp-deck');
      const tel = document.querySelector('#v14-wp-aperture .v14-vf-tel');
      if (deck) deck.style.opacity = uiAlpha.toFixed(3);
      if (tel) tel.style.opacity = uiAlpha.toFixed(3);
    }`
  },

  S15b: {
    // Witness Points Part 2: Voyager 1 Pale Blue Dot (14 Feb 1990, 6.0 billion km / 40.5 AU, 0.42 deg NAC) - luminous sunbeam bloom, clear reticle label, zero blackdetect, zero caption overlap!
    framesOverride: 194,
    stillAt: 0.72,
    warmupFrames: 150,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.WitnessPoints.jumpTo('pale_blue_dot', { silent: true });
      const st = document.createElement('style');
      st.id = 'v14-trailer-wp-css';
      st.textContent = \`
        body > *:not(#game):not(#v14-wp-stage) { display: none !important; }
        #v14-wp-top, #v14-wp-deck .v14-deck-nav, #v14-wp-realign { display: none !important; }
        #v14-wp-deck { max-width: 880px !important; width: min(880px, calc(100vw - 80px)) !important; }
        #v14-wp-deck .v14-deck-cap { white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
        /* Drop EARTH 0.12 PX label cleanly below bottom reticle tick (+45px vs +26px) so zero stroke crosses text! */
        #v14-wp-reticle .v14-reticle-cap { top: calc(56.04% + 45px) !important; }
        /* Rich sunbeam luminance lift so Pale Blue Dot reads vividly from frame 0 with zero blackdetect dip! */
        #v14-wp-photo { filter: brightness(1.18) contrast(1.06) !important; }
      \`;
      document.head.appendChild(st);
      window.__trailerPreRender = (sc, cam) => {
        if (g.composer) {
          g.composer.flash = 0; g.composer.flare = 0; g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlash) g.composer.finalMat.uniforms.uFlash.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        if (g.world.sunHalo) g.world.sunHalo.visible = false;
        if (g.world.sunCorona) g.world.sunCorona.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
      };
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      // Open with live 3D glowing pale blue pixel inside golden reticle against a rich visible sunbeam (0.64) -> full NASA photograph (0.99), guaranteeing zero blackdetect even at pix_th=0.12!
      const disT = _ease(t / 1.55);
      window.WitnessPoints?.setDissolve?.(0.64 + disT * 0.35);
      const ap = document.getElementById('v14-wp-aperture');
      if (ap) ap.style.boxShadow = '0 0 0 200vmax rgba(2, 4, 10, 0.94)';
      // Keep caption deck & telemetry hidden during S15a->S15b cross-dissolve (f=0..26), then fade cleanly IN (f=26..44) so zero text/sliders ever collide!
      const uiAlpha = _ease((f - 26) / 18);
      const deck = document.getElementById('v14-wp-deck');
      const tel = document.querySelector('#v14-wp-aperture .v14-vf-tel');
      if (deck) deck.style.opacity = uiAlpha.toFixed(3);
      if (tel) tel.style.opacity = uiAlpha.toFixed(3);
    }`
  },

  // =========================================================================
  // ACT 4 - BEYOND THE SUN & TOTALITY CLIMAX (S16-S25)
  // =========================================================================
  S16: {
    stillAt: 0.56,
    warmupFrames: 16,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('titan', false);
      window.CameraDirector?.release?.({ reason: 'replaced', silent: true });
    `,
    onFrameJs: `(f, t, total, dt) => {
      ${HERMITE_JS}
      const g = window.__cosmicGame;
      const titan = g.world.bodies.get('titan');
      if (!titan) return;
      const u = _cruise(f / Math.max(1, total - 1));
      g.composer.bloomStrength = _lerp(0.84, 1.24, u);
      g.composer.warpIntensity = _lerp(0.06, 0.34, u);
      window.__trailerPreRender = (sc, cam) => {
        ${HIDE_STREAKS_AND_ORBITS_JS}
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        // Keep saturn.group visible ONLY as parent container of Titan, while hiding Saturn itself
        for (const [id, b] of g.world.bodies) {
          if (id === 'saturn') {
            if (b?.group) b.group.visible = true;
            if (b?.tiltPivot) b.tiltPivot.visible = false;
            if (b?.atmoMesh) b.atmoMesh.visible = false;
            if (b?.aurora?.group) b.aurora.group.visible = false;
          } else if (b?.group) {
            b.group.visible = (id === 'titan' || id === 'sun');
          }
        }
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        g.G.trailT = 999;
        titan.mesh.updateWorldMatrix(true, false);
        const tp = new THREE.Vector3();
        titan.mesh.getWorldPosition(tp);
        const sVis = titan.tiltPivot?.scale?.x || 1;
        const rT = (titan.radius || 7.09) * sVis;
        const sunDir = tp.clone().negate().normalize();
        // Genuine Cassini golden-amber Rayleigh atmospheric haze envelope + luminous limb glow hugging Titan's horizon!
        // Cloned cleanly from native engine Earth atmoMesh + Titan sphere mesh (zero global THREE.ShaderMaterial dependency!)
        const earthRef = g.world.bodies.get('earth');
        if (!window.__v3TitanHaze && earthRef?.atmoMesh?.material) {
          const hazeMat = earthRef.atmoMesh.material.clone();
          hazeMat.transparent = true; hazeMat.depthWrite = false; hazeMat.side = 1; hazeMat.blending = 2; hazeMat.fog = false;
          hazeMat.uniforms = { uSunDir: { value: sunDir.clone() } };
          hazeMat.vertexShader = \`
            varying vec3 vNormalW; varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }\`;
          hazeMat.fragmentShader = \`
            uniform vec3 uSunDir;
            varying vec3 vNormalW; varying vec3 vWorldPos;
            void main() {
              vec3 N = normalize(vNormalW);
              vec3 V = normalize(cameraPosition - vWorldPos);
              // Radiant Cassini golden-amber Rayleigh haze envelope hugging Titan's horizon and glowing unmistakably against dark space!
              float ndv = clamp(dot(-N, V), 0.0, 1.0);
              float radial = pow(ndv, 2.05);
              float sunLit = smoothstep(-0.35, 0.50, dot(N, uSunDir));
              float a = radial * (0.48 + 0.52 * sunLit) * 3.1;
              vec3 gold = vec3(1.0, 0.74, 0.26);
              vec3 outerAmber = vec3(1.0, 0.54, 0.14);
              vec3 col = mix(outerAmber, gold, smoothstep(0.12, 0.55, ndv));
              gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.98));
            }\`;
          hazeMat.needsUpdate = true;
          const hazeMesh = titan.mesh.clone();
          hazeMesh.material = hazeMat;
          hazeMesh.frustumCulled = false; hazeMesh.renderOrder = 3;
          sc.add(hazeMesh);
          window.__v3TitanHaze = hazeMesh;

          const limbMat = earthRef.atmoMesh.material.clone();
          limbMat.transparent = true; limbMat.depthWrite = false; limbMat.side = 0; limbMat.blending = 2; limbMat.fog = false;
          limbMat.uniforms = { uSunDir: { value: sunDir.clone() } };
          limbMat.vertexShader = hazeMat.vertexShader;
          limbMat.fragmentShader = \`
            uniform vec3 uSunDir;
            varying vec3 vNormalW; varying vec3 vWorldPos;
            void main() {
              vec3 N = normalize(vNormalW);
              vec3 V = normalize(cameraPosition - vWorldPos);
              float fres = pow(clamp(1.0 - max(0.0, dot(N, V)), 0.0, 1.0), 2.1);
              float sunLit = smoothstep(-0.25, 0.55, dot(N, uSunDir));
              float a = fres * (0.50 + 0.50 * sunLit) * 1.45;
              vec3 col = mix(vec3(1.0, 0.74, 0.24), vec3(1.0, 0.94, 0.66), fres * 0.6);
              gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.95));
            }\`;
          limbMat.needsUpdate = true;
          const limbMesh = titan.mesh.clone();
          limbMesh.material = limbMat;
          limbMesh.frustumCulled = false; limbMesh.renderOrder = 2;
          sc.add(limbMesh);
          window.__v3TitanLimb = limbMesh;
        }
        if (window.__v3TitanHaze) {
          window.__v3TitanHaze.visible = true;
          window.__v3TitanHaze.position.copy(tp);
          window.__v3TitanHaze.scale.setScalar(rT * 1.24);
          window.__v3TitanHaze.material.uniforms.uSunDir.value.copy(sunDir);
        }
        if (window.__v3TitanLimb) {
          window.__v3TitanLimb.visible = true;
          window.__v3TitanLimb.position.copy(tp);
          window.__v3TitanLimb.scale.setScalar(rT * 1.012);
          window.__v3TitanLimb.material.uniforms.uSunDir.value.copy(sunDir);
        }

        const sunAng = Math.atan2(-tp.z, -tp.x);
        // True accelerating atmospheric plunge: Titan swells from ~28% width to filling 95%+ of screen while keeping the ENTIRE starship cleanly framed (never cropped off bottom!)
        const az = sunAng + _lerp(0.20, 0.88, u);
        const el = _lerp(0.36, 0.10, u);
        const shipAlt = rT * _lerp(3.15, 1.26, Math.pow(u, 0.88));
        const shipP = new THREE.Vector3(
          tp.x + Math.cos(az) * Math.cos(el) * shipAlt,
          tp.y + Math.sin(el) * shipAlt,
          tp.z + Math.sin(az) * Math.cos(el) * shipAlt
        );
        const uNext = Math.min(1.06, u + 0.06);
        const nextAz = sunAng + _lerp(0.20, 0.88, uNext);
        const nextEl = _lerp(0.36, 0.10, uNext);
        const nextAlt = rT * _lerp(3.15, 1.26, Math.pow(uNext, 0.88));
        const diveTgt = new THREE.Vector3(
          tp.x + Math.cos(nextAz) * Math.cos(nextEl) * nextAlt,
          tp.y + Math.sin(nextEl) * nextAlt,
          tp.z + Math.sin(nextAz) * Math.cos(nextEl) * nextAlt
        );
        const fwd = diveTgt.clone().sub(shipP).normalize();
        const up = shipP.clone().sub(tp).normalize();
        const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
        g.G.pos.copy(shipP);
        g.G.speed = _lerp(72, 175, u);
        g.G.boostT = _lerp(0.45, 1.0, u);
        g.ship.root.position.copy(shipP);
        g.ship.root.lookAt(diveTgt);
        g.ship.root.rotateZ(_lerp(-0.34, 0.14, u));
        g.ship.root.visible = true;
        ${HIDE_SHIP_RINGS_JS}
        // Sleek translucent feathered aerodynamic plasma sheath hugging the nose prow & leading edges dead-center (zero floating blob, zero wingtip hairlines!)
        window.CosmicEvents.triggerEntryFX('venus', _lerp(0.18, 0.44, u));
        g.ship.root.traverse(ch => {
          if (ch.isMesh && ch.material?.uniforms?.uHotCol && ch.material?.uniforms?.uMidCol) {
            ch.visible = true;
            ch.scale.set(0.84, 0.94, 0.70);
            ch.position.set(0, 0.44, 0.36);
            if (!ch.material.userData?.__v3PlasmaSheath2) {
              ch.material.userData = Object.assign({}, ch.material.userData, { __v3PlasmaSheath2: true });
              ch.material.fragmentShader = \`
                uniform float uTime; uniform float uIntensity;
                uniform vec3 uHotCol; uniform vec3 uMidCol; uniform vec3 uRimCol;
                varying vec3 vLocalDir; varying vec3 vNormalW; varying vec3 vWorldPos;
                float ph(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                float pn(vec2 p){
                  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                  return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y);
                }
                float pfbm(vec2 p){ float v=0.0, a=0.5; for(int k=0;k<4;k++){ v+=a*pn(p); p*=2.1; a*=0.5; } return v; }
                void main() {
                  if (uIntensity <= 0.004) discard;
                  vec3 d = normalize(vLocalDir);
                  float nose = clamp(d.y, 0.0, 1.0);
                  float ang = atan(d.z, d.x);
                  float n1 = pfbm(vec2(ang * 4.5, (1.0 - nose) * 10.0 - uTime * 13.0));
                  float n2 = pfbm(vec2(ang * 9.0 + 2.3, (1.0 - nose) * 18.0 - uTime * 20.0));
                  float filaments = smoothstep(0.32, 0.88, n1 * 0.6 + n2 * 0.4);
                  vec3 V = normalize(cameraPosition - vWorldPos);
                  float ndv = abs(dot(normalize(vNormalW), V));
                  float softShell = pow(smoothstep(0.12, 0.78, ndv), 1.55);
                  float stag = pow(nose, 4.0) * (0.72 + 0.28 * n2);
                  float tail = smoothstep(0.12, 0.68, nose) * (0.16 + 0.84 * filaments);
                  float energy = (stag * 1.10 + tail * 0.78) * softShell * uIntensity;
                  if (energy < 0.012) discard;
                  vec3 col = mix(vec3(1.0, 0.30, 0.05), uMidCol, smoothstep(0.12, 0.58, energy));
                  col = mix(col, uHotCol, smoothstep(0.48, 1.10, stag * 1.15 + energy * 0.32));
                  gl_FragColor = vec4(col * energy * 1.02, clamp(energy * 0.68, 0.0, 0.72));
                }\`;
              ch.material.needsUpdate = true;
            }
          } else if (ch.isMesh && ch.material?.uniforms?.uRimCol && ch.material?.uniforms?.uMidCol && !ch.material?.uniforms?.uHotCol) {
            ch.visible = false;
          } else if (ch.isPoints && ch.material?.uniforms?.uColA && ch.material?.uniforms?.uScale) {
            ch.material.uniforms.uScale.value = 1950;
          }
        });
        // Hold FOV steady (46 -> 42) and keep ENTIRE starship + wingtips comfortably above bottom edge right through f301!
        const camAz = sunAng + _lerp(0.32, 0.78, u);
        const camEl = _lerp(0.32, 0.18, u);
        const camAlt = rT * _lerp(3.68, 1.66, Math.pow(u, 0.85));
        const shakeX = Math.sin(t * 31.0) * 0.045 * u;
        const shakeY = Math.cos(t * 39.0) * 0.040 * u;
        const camP = new THREE.Vector3(
          tp.x + Math.cos(camAz) * Math.cos(camEl) * camAlt,
          tp.y + Math.sin(camEl) * camAlt,
          tp.z + Math.sin(camAz) * Math.cos(camEl) * camAlt
        ).addScaledVector(right, _lerp(2.6, 2.2, u) + shakeX).addScaledVector(up, _lerp(0.90, 0.92, u) + shakeY);
        cam.fov = _lerp(46, 42, u);
        cam.updateProjectionMatrix();
        cam.position.copy(camP);
        cam.lookAt(shipP.clone().lerp(tp, _lerp(0.24, 0.08, u)));
        cam.rotateZ(_lerp(-0.12, 0.09, u));
        g.world.followSky(cam.position);
      };
    }`
  },

  S17: {
    stillAt: 0.52,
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
      // Low, expansive shoreline glide looking across shimmering golden Kraken Mare toward hazy amber mountains (keeps lake border cleanly off-frame!)
      const cx = _lerp(-6.5, 1.5, u);
      const cz = _lerp(-14.5, -18.5, u);
      const cy = Math.max(surf.getHeight(cx, cz) + 2.2, _lerp(3.6, 4.4, u));
      const dx = _lerp(6.5, -3.5, u);
      const dz = _lerp(-29.0, -32.0, u);
      const dy = 5.8 + Math.sin(u * Math.PI) * 0.65;
      const lx = _lerp(1.5, -2.2, u);
      const ly = _lerp(3.0, 3.8, u);
      const lz = -34.0;
      window.__trailerPreRender = (sc, cam) => {
        if (surf.walkBeacon?.g) surf.walkBeacon.g.visible = false;
        if (surf.companion) surf.companion.visible = false;
        for (const toy of surf.toys || []) { if (toy.g) toy.g.visible = false; if (toy.col) toy.col.visible = false; if (toy.ring?.g) toy.ring.g.visible = false; }
        for (const orb of surf.triviaOrbs || []) { if (orb.group) orb.group.visible = false; }
        for (const s of surf.samples || []) { if (s.mesh) s.mesh.visible = false; if (s.group) s.group.visible = false; }
        for (const ft of surf.features || []) { if (ft.group) ft.group.visible = false; if (ft.ring) ft.ring.visible = false; if (ft.tag) ft.tag.visible = false; }
        for (const ss of surf._sampleSites || []) { if (ss.ring) ss.ring.visible = false; if (ss.plume) ss.plume.visible = false; }
        for (const it of surf._planetModInteractables || []) { if (it.root) it.root.visible = false; if (it.badge) it.badge.visible = false; }
        surf.scene.traverse(obj => {
          if (obj.isSprite && obj.material?.map?.image?.tagName === 'CANVAS') obj.visible = false;
          if (obj.isMesh && obj !== surf.skyDome && obj !== surf.terrainMesh && obj.material !== st?.krakenMat && obj.material !== surf.horizonMat && obj.material !== surf._titanHazeMat) {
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
          st.dragonfly.root.rotation.set(0.05, Math.atan2(-10.0, -3.0), -0.05);
          st.dragonfly.root.scale.setScalar(1.28);
          // Hide green LiDAR spotlight cone completely (zero UFO tractor beam!)
          if (st.dragonfly.scanCone) st.dragonfly.scanCone.visible = false;
          if (st.dragonfly.scanMat) st.dragonfly.scanMat.opacity = 0;
        }
        cam.fov = 44;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(lx, ly, lz);
      };
    }`
  },

  S18: {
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

  // S19a + S19b -> S19.mp4 (exact 348 frames / 5.800 s via 0.65s / 39f optical fade!)
  S19a: {
    stillAt: 0.55,
    framesOverride: 180,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      g.warpToWorld('earth', false);
      window.SeamlessCosmicZoom.enter(0.75);
      window.SeamlessCosmicZoom.scale = 0.75;
      window.SeamlessCosmicZoom.targetScale = 0.75;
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
      window.__trailerPreRender = () => {
        if (scz?._layers) {
          if (scz._layers.ringMat1) scz._layers.ringMat1.opacity = 0;
          if (scz._layers.ringMat2) scz._layers.ringMat2.opacity = 0;
          if (scz._layers.solRingMat) scz._layers.solRingMat.opacity = 0;
          if (scz._layers.mwCoreMat) scz._layers.mwCoreMat.opacity = 0.25;
          if (scz._layers.mwMat?.uniforms?.uOpacity) scz._layers.mwMat.uniforms.uOpacity.value = 1.0;
          if (!window.__mwSpiralDisc && scz._layers.mwDisc && g.world.sunCorona) {
            const mat = g.world.sunCorona.material.clone();
            mat.uniforms = { uTime: { value: 0 } };
            mat.blending = 1; mat.transparent = true; mat.depthWrite = false; mat.depthTest = true; mat.side = 2;
            mat.vertexShader = \`varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }\`;
            mat.fragmentShader = \`
              varying vec2 vUv;
              float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
              float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
              float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*n2(p); p=p*2.05+vec2(1.7,-1.1); a*=0.5; } return v; }
              void main() {
                vec2 p = vUv * 2.0; float r = length(p); if (r > 0.99) discard;
                float ang = atan(p.y, p.x); vec2 av = vec2(cos(ang), sin(ang));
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
                vec3 col = vec3(1.0, 0.90, 0.64) * bar + armCol * arms * (0.48 + 0.85 * clouds) + vec3(0.98, 0.42, 0.68) * h2k;
                col = mix(col, vec3(0.07, 0.04, 0.03), dust * 0.74);
                col = col / (vec3(1.0) + col * 0.32);
                float alpha = clamp((bar + arms * 1.25 + h2k) * smoothstep(0.98, 0.44, r), 0.0, 0.92);
                gl_FragColor = vec4(col, alpha);
              }\`;
            mat.needsUpdate = true;
            const md = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
            md.rotation.x = -Math.PI * 0.5; md.scale.set(27000, 27000, 1); md.renderOrder = 3;
            scz._layers.mwDisc.add(md); window.__mwSpiralDisc = md;
          }
          if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = true;
        }
        scz?._cosmicGroup?.traverse?.(o => {
          if (o.isMesh && (o.geometry?.type === 'RingGeometry' || o.geometry?.type === 'TorusGeometry')) o.visible = false;
        });
      };
    }`
  },

  S19b: {
    stillAt: 0.58,
    framesOverride: 207,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      if (window.__mwSpiralDisc) window.__mwSpiralDisc.visible = false;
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
      g.composer.bloomStrength = 0.40;
      g.galaxyExplorer.camAz = _lerp(0.20, 0.82, lu);
      g.galaxyExplorer.camEl = _lerp(0.48, 0.32, lu);
      g.galaxyExplorer.camDist = _lerp(25.0, 17.5, lu);
      if (g.galaxyExplorer.scene) {
        g.galaxyExplorer.scene.traverse(obj => {
          if (obj.isSprite) obj.visible = false;
          if (obj.isPoints && obj.material) {
            if (typeof obj.material.size === 'number') obj.material.size = Math.min(obj.material.size, 0.22);
            obj.material.opacity = 0.78;
          }
        });
        if (!window.__m31SpiralDisc && g.world.sunCorona) {
          const mat = g.world.sunCorona.material.clone();
          mat.uniforms = { uTime: { value: 0 } };
          mat.blending = 1; mat.transparent = true; mat.depthWrite = false; mat.depthTest = true; mat.side = 2;
          mat.vertexShader = \`varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }\`;
          // High-sharpness Hubble M31 spiral with crisp pinpoint OB-association clusters & razor dust lanes!
          mat.fragmentShader = \`
            uniform float uTime; varying vec2 vUv;
            float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
            float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<6;i++){ v+=a*n2(p); p=p*2.08+vec2(1.3,-0.9); a*=0.5; } return v; }
            void main() {
              vec2 raw = vUv * 2.0;
              float cR = 0.914, sR = -0.406;
              vec2 pr = vec2(raw.x * cR - raw.y * sR, raw.x * sR + raw.y * cR);
              vec2 p = vec2(pr.x * 1.12, pr.y * 2.20);
              float r = length(p); float ang = atan(p.y, p.x);
              vec2 dM32 = (pr - vec2(0.18, -0.25)) * vec2(2.6, 3.2);
              float m32 = exp(-dot(dM32, dM32) * 110.0) * 0.48 + exp(-dot(dM32, dM32) * 22.0) * 0.14;
              vec2 dM110 = (pr - vec2(-0.28, 0.34)) * vec2(1.6, 2.5);
              float m110 = exp(-dot(dM110, dM110) * 70.0) * 0.34 + exp(-dot(dM110, dM110) * 14.0) * 0.11;
              float satAlpha = clamp(m32 + m110, 0.0, 0.65);
              vec3 satCol = vec3(0.96, 0.90, 0.80) * m32 + vec3(0.80, 0.86, 0.98) * m110;
              if (r > 0.99) { if (satAlpha < 0.008) discard; gl_FragColor = vec4(satCol, satAlpha); return; }
              vec2 angVec = vec2(cos(ang), sin(ang));
              float warp = (fbm(p * 5.2 + angVec * 0.9) - 0.5) * 1.25;
              float twist = log(max(r, 0.02)) * 5.8 + warp;
              float arm2 = 0.5 + 0.5 * cos(2.0 * ang - twist);
              float arm3 = 0.5 + 0.5 * cos(3.0 * ang - twist * 1.15 + 1.4);
              float arm5 = 0.5 + 0.5 * cos(5.0 * ang - twist * 0.95 - 0.8);
              float dustTex = fbm(p * 18.0 + angVec * 1.8 + vec2(r * 5.0, -r * 3.5));
              float dustWave = 0.5 + 0.5 * cos(2.0 * ang - twist + 1.22);
              float dustFil = pow(fbm(p * 28.0 - angVec * 1.3), 1.65);
              float dustAbsorb = clamp((pow(dustWave, 2.1) * 0.78 + dustFil * 0.52) * smoothstep(0.05, 0.16, r) * smoothstep(0.92, 0.25, r) * (0.45 + 0.90 * dustTex), 0.0, 0.92);
              float starCloud = fbm(p * 16.0 + vec2(cos(ang - twist * 0.22), sin(ang - twist * 0.22)) * 1.8);
              float fineStars = pow(fbm(p * 54.0 + 3.7), 3.4);
              float pinpoint = pow(n2(p * 95.0 + 7.2), 10.0) * 3.8;
              float armMask = (pow(arm2, 2.0) * 0.68 + pow(arm3, 2.3) * 0.44 + pow(arm5, 2.7) * 0.28 + 0.14) * smoothstep(0.04, 0.18, r) * exp(-r * 1.38);
              float h2Knots = pow(fbm(p * 34.0 + 1.9), 4.4) * armMask * smoothstep(0.14, 0.34, r) * 3.8;
              float nucleus = exp(-r * r * 170.0) * 0.95;
              float bulge = exp(-(p.x * p.x * 14.0 + p.y * p.y * 22.0)) * 0.68 * (1.0 - dustAbsorb * 0.46);
              float diskHalo = exp(-r * 1.85) * 0.20;
              vec3 armCol = mix(vec3(0.78, 0.85, 1.0), vec3(0.32, 0.56, 1.0), smoothstep(0.16, 0.58, r));
              vec3 col = vec3(1.0, 0.96, 0.88) * nucleus
                       + vec3(0.96, 0.82, 0.64) * bulge
                       + armCol * (diskHalo + armMask * (0.36 + 1.05 * starCloud) + (fineStars * 2.8 + pinpoint) * armMask)
                       + vec3(0.98, 0.36, 0.72) * h2Knots;
              col = mix(col, vec3(0.045, 0.022, 0.030), dustAbsorb * 0.88);
              col = col / (vec3(1.0) + col * 0.26) + satCol;
              float edgeFade = smoothstep(0.98, 0.44, r);
              float a = clamp(max((nucleus + bulge + diskHalo * 1.35 + armMask * 1.38 + h2Knots) * edgeFade, satAlpha), 0.0, 0.97);
              gl_FragColor = vec4(col, a);
            }\`;
          mat.needsUpdate = true;
          const disc = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
          disc.rotation.set(-Math.PI * 0.5 + 0.38, 0.08, 0.12);
          disc.scale.set(66, 66, 1); disc.renderOrder = 2;
          g.galaxyExplorer.root.add(disc); window.__m31SpiralDisc = disc;
        }
        if (window.__m31SpiralDisc) window.__m31SpiralDisc.rotation.z = 0.08 + lu * 0.26;
      }
    }`
  },

  S20: {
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
          cv.classList.add('on', 'trailer-keep'); cv.style.display = 'block'; cv.style.opacity = '1';
          cv.style.zIndex = '60'; cv.style.mixBlendMode = 'screen'; cv.style.background = 'transparent';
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
          g.composer.flare = 0; g.composer.flareBoost = 0;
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
        // Layer crisp relativistic Doppler Starbow aberration ring & colored radial streaks (blueshift sapphire -> white-gold -> redshift crimson!)
        const ctx = ij._ctx;
        if (ctx && ij._cw > 0 && ij._ch > 0) {
          const w = ij._cw, h = ij._ch, cx = w * 0.5, cy = h * 0.5, diag = Math.hypot(cx, cy);
          const amp = Math.sin(u * Math.PI * 0.92);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // Relativistic Einstein-Doppler aberration ring halo
          const rg = ctx.createRadialGradient(cx, cy, diag * 0.04, cx, cy, diag * 0.56);
          rg.addColorStop(0.00, \`rgba(190,242,255,\${(0.32 * amp).toFixed(3)})\`);
          rg.addColorStop(0.24, \`rgba(76,188,255,\${(0.34 * amp).toFixed(3)})\`);
          rg.addColorStop(0.42, \`rgba(130,115,255,\${(0.26 * amp).toFixed(3)})\`);
          rg.addColorStop(0.64, \`rgba(255,188,82,\${(0.20 * amp).toFixed(3)})\`);
          rg.addColorStop(0.84, \`rgba(255,86,102,\${(0.14 * amp).toFixed(3)})\`);
          rg.addColorStop(1.00, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, w, h);
          // 220 deterministic colored relativistic Doppler streaks
          ctx.lineCap = 'round';
          const palette = [
            '110,231,255', '86,178,255', '156,142,255', '238,248,255',
            '255,214,108', '255,146,72', '255,88,118'
          ];
          for (let i = 0; i < 220; i++) {
            const seedA = Math.sin(i * 127.1 + 311.7) * 43758.5453;
            const fa = seedA - Math.floor(seedA);
            const seedB = Math.sin(i * 269.5 + 183.3) * 43758.5453;
            const fb = seedB - Math.floor(seedB);
            const ang = (i / 220) * Math.PI * 2 + fa * 0.14;
            const p = (fb + t * (0.95 + fa * 0.85)) % 1;
            const r0 = (0.06 + p * p * 0.92) * diag;
            const len = (0.045 + p * 0.24) * diag * (0.65 + amp * 0.75);
            const r1 = r0 + len;
            // Inner streaks blueshifted cyan/violet, mid gold-white, outer redshifted orange/crimson
            const ci = Math.min(palette.length - 1, Math.floor(p * palette.length));
            const al = Math.sin(p * Math.PI) * amp * (0.45 + 0.50 * fa);
            if (al < 0.03) continue;
            ctx.strokeStyle = \`rgba(\${palette[ci]},\${Math.min(0.95, al).toFixed(3)})\`;
            ctx.lineWidth = (1.1 + fa * 2.2) * (0.6 + p * 1.35);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
            ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      if (g.composer) g.composer.warpIntensity = _lerp(0.24, 0.95, Math.sin(u * Math.PI));
    }`
  },

  S21: {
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

  S22: {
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

  S23: {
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
      // 5.35s totality convergence:
      //   0.00 -> 4.283s: Moon eclipses blazing solar disc
      //   4.283 -> 5.350s (EXACT 1.067s Silence Drop 135.000-136.067 s!): Diamond-Ring peaks then snuffs into 100% pure 360-deg totality!
      const dropT = 4.283;
      const uAll = _clamp01(t / Math.max(0.5, total / 60));
      const uPre = _cruise(Math.min(1, t / dropT));
      const uDrop = _clamp01((t - dropT) / Math.max(0.2, total / 60 - dropT));
      g.composer.bloomStrength = t < dropT ? _lerp(0.86, 1.40, uPre) : _lerp(1.42, 1.56, uDrop);
      window.__trailerPreRender = (sc, cam) => {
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
          if (id === 'earth') {
            if (b?.group) b.group.visible = true;
            if (b?.mesh) b.mesh.visible = false;
            if (b?.cloudMesh) b.cloudMesh.visible = false;
            if (b?.atmoMesh) b.atmoMesh.visible = false;
            if (b?.aurora?.group) b.aurora.group.visible = false;
          } else if (id !== 'sun' && id !== 'moon' && b?.group) {
            b.group.visible = false;
          }
        }
        ${HIDE_FAR_BEACONS_JS}
        moon.mesh.updateWorldMatrix(true, false);
        sun.mesh.updateWorldMatrix(true, false);
        const mp = new THREE.Vector3(); const sp = new THREE.Vector3();
        moon.mesh.getWorldPosition(mp); sun.mesh.getWorldPosition(sp);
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
          if (g.world.sunCorona.material?.uniforms?.uColor?.value?.setRGB) {
            g.world.sunCorona.material.uniforms.uColor.value.setRGB(_lerp(1.0, 0.91, uAll), _lerp(0.84, 0.95, uAll), _lerp(0.50, 1.0, uAll));
          }
        }
        if (g.world.sunHalo) {
          const hs = rSun * _lerp(3.6, 5.2, uAll);
          g.world.sunHalo.scale.set(hs, hs, 1);
          if (g.world.sunHalo.material?.uniforms?.uStrength) g.world.sunHalo.material.uniforms.uStrength.value = _lerp(0.45, 0.98, uAll);
          if (g.world.sunHalo.material?.uniforms?.uColor?.value?.setRGB) {
            g.world.sunHalo.material.uniforms.uColor.value.setRGB(_lerp(0.98, 0.84, uAll), _lerp(0.82, 0.91, uAll), _lerp(0.56, 1.0, uAll));
          }
        }
        if (!window.__diamondRingSp && g.world.sunCorona) {
          const mat = g.world.sunCorona.material.clone();
          mat.uniforms = { uAmp: { value: 0.0 } }; mat.depthTest = false;
          mat.fragmentShader = \`
            uniform float uAmp; varying vec2 vUv;
            void main() {
              vec2 p = vUv * 2.0; float r = length(p);
              float core = exp(-r * r * 185.0) * 3.8; float halo = exp(-r * r * 16.0) * 1.10;
              float s0 = exp(-abs(p.y) * 92.0) * exp(-abs(p.x) * 1.85);
              float s1 = exp(-abs(p.x) * 92.0) * exp(-abs(p.y) * 1.85);
              vec2 r60 = vec2(p.x * 0.5 - p.y * 0.866, p.x * 0.866 + p.y * 0.5);
              vec2 r120 = vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5);
              float s2 = exp(-abs(r60.y) * 98.0) * exp(-abs(r60.x) * 2.5) * 0.85;
              float s3 = exp(-abs(r120.y) * 98.0) * exp(-abs(r120.x) * 2.5) * 0.85;
              float spikes = (s0 + s1 + s2 + s3) * 1.55;
              vec3 col = vec3(1.0, 0.99, 1.0) * (core + spikes) + vec3(0.88, 0.94, 1.0) * halo;
              float a = clamp((core + halo + spikes) * uAmp, 0.0, 1.0) * smoothstep(1.0, 0.78, r);
              gl_FragColor = vec4(col * a, a);
            }\`;
          mat.needsUpdate = true;
          const spDR = new g.world.sunCorona.constructor(g.world.sunCorona.geometry, mat);
          spDR.renderOrder = 99; sc.add(spDR); window.__diamondRingSp = spDR;
        }
        if (window.__diamondRingSp) {
          let env = 0;
          if (t >= dropT - 0.75 && t < dropT) env = _lerp(0, 1.05, (t - (dropT - 0.75)) / 0.75);
          else if (t >= dropT) env = uDrop < 0.24 ? _lerp(1.05, 1.42, uDrop / 0.24) : Math.max(0, 1.42 * (1.0 - (uDrop - 0.24) / 0.30));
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

  S24: {
    stillAt: 0.58,
    warmupFrames: 24,
    settleFirstFrame: true,
    setupJs: `
      ${CLEAN_RESET_JS}
      window.CosmicEvents.jumpToSolarEclipse();
      // Advance the 2024-04-08 eclipse transit into its camera-side mid-totality window (update clamps dt<=0.1s -> 120*0.1 = 12.0s!) so Earth's lunar umbra & soft penumbra sit cleanly inset inside sunlit Earth!
      for (let _k = 0; _k < 120; _k++) window.CosmicEvents.update(0.1, { world: g.world, scene: g.scene });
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
      const rE = earth.radius || 12.07;
      const mVec = moon.worldPos.clone().sub(ep);
      const mDist = Math.max(20, mVec.length());
      // Anchor camera basis to true Sun direction (ep -> Sun) so the real +0.048 rad eclipse transit visibly insets the lunar umbra & soft penumbra inside Earth's sunlit Atlantic!
      const toSun = ep.clone().negate().normalize();
      const side = new THREE.Vector3(-toSun.z, 0, toSun.x).normalize();
      // Telephoto astrophysically accurate Solar Eclipse framing (fov 29.5 -> 28.0 deg -> perfectly round Moon stretch <= 1.03!):
      const sunOff = mDist * _lerp(1.06, 1.10, u);
      const sideOff = mDist * _lerp(1.80, 1.72, u);
      const upOff = mDist * _lerp(0.28, 0.34, u);
      const cx = ep.x + toSun.x * sunOff + side.x * sideOff;
      const cy = ep.y + upOff;
      const cz = ep.z + toSun.z * sunOff + side.z * sideOff;
      g.G.speed = 0; g.G.boostT = 0;
      g.G.pos.set(ep.x - toSun.x * 500, ep.y - 500, ep.z - toSun.z * 500);
      g.ship.root.position.copy(g.G.pos);
      g.ship.root.visible = false;
      window.__trailerPreRender = (sc, cam) => {
        ${HIDE_STREAKS_AND_ORBITS_JS}
        // Hide ALL asteroid, Kuiper, Trojan belts, zodiacal dust bands, and stray Points so pure deep starfield & Milky Way frame the eclipse cleanly (zero horizontal dot band!)
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        if (g.world.kuiperBand) g.world.kuiperBand.visible = false;
        if (g.world.neighborGlints) g.world.neighborGlints.visible = false;
        sc.traverse(o => { if (o.isInstancedMesh || (o.isPoints && o !== g.world.stars)) o.visible = false; });
        if (window.__diamondRingSp) window.__diamondRingSp.visible = false;
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        if (earth.aurora?.group) earth.aurora.group.visible = false;
        // Exact S01/S25 NASA 2K Blue Marble Earth look (natural Rayleigh atmosphere scatter + delicate translucent clouds, ZERO blotchy over-saturation!)
        if (earth.mesh) earth.mesh.rotation.y = 2.18 + u * 0.14;
        if (earth.cloudMesh) {
          earth.cloudMesh.rotation.y = 2.18 + u * 0.16;
          earth.cloudMesh.scale.setScalar(rE * 1.005);
          if (earth.cloudMesh.material?.fragmentShader && !earth.cloudMesh.material.userData?.__v3DelicateClouds) {
            earth.cloudMesh.material.userData = Object.assign({}, earth.cloudMesh.material.userData, { __v3DelicateClouds: true });
            earth.cloudMesh.material.fragmentShader = earth.cloudMesh.material.fragmentShader.replace(
              'float cloudAlpha = a * (mix(0.24, 0.80, lit) - edge * 0.42);',
              'float cloudAlpha = a * (mix(0.14, 0.36, lit) - edge * 0.22);'
            );
            earth.cloudMesh.material.needsUpdate = true;
          }
        }
        if (earth.mesh?.material?.uniforms?.uAtmoStr) earth.mesh.material.uniforms.uAtmoStr.value = 0.85;
        // Disable built-in hard uEclipse crush so the soft graduated eclipse decal alone renders Earth's umbra & wide penumbra cleanly (darkest point >= 10 luma, falloff >= 25 px!)
        if (earth.mesh?.material?.uniforms?.uEclipse) earth.mesh.material.uniforms.uEclipse.value.set(0, 0, 0, 0);
        if (earth.cloudMesh?.material?.uniforms?.uEclipse) earth.cloudMesh.material.uniforms.uEclipse.value.set(0, 0, 0, 0);
        if (earth.atmoMesh) {
          const sVis = earth.tiltPivot?.scale?.x || 1;
          earth.atmoMesh.scale.setScalar(rE * 1.012 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.68;
          if (earth.atmoMesh.material?.uniforms?.uTwilightAmt) earth.atmoMesh.material.uniforms.uTwilightAmt.value = 1.0;
        }
        // Subtle cool bluish Earthshine fill on the Moon's dark Earth-facing nightside so craters stay faintly readable against space while staying unmistakably a New Moon!
        if (moon.mesh?.material?.fragmentShader && !moon.mesh.material.userData?.__v3MoonEarthshine) {
          moon.mesh.material.userData = Object.assign({}, moon.mesh.material.userData, { __v3MoonEarthshine: true });
          moon.mesh.material.fragmentShader = moon.mesh.material.fragmentShader.replace(
            'vec3 nightFill = albedo * vec3(0.56, 0.68, 0.96) * 0.052 * (1.0 - day * 0.85);',
            'vec3 nightFill = albedo * vec3(0.56, 0.70, 0.96) * 0.078 * (1.0 - day * 0.85);'
          );
          moon.mesh.material.needsUpdate = true;
        }
        for (const [id, b] of g.world.bodies) {
          if (id !== 'earth' && id !== 'moon' && id !== 'sun' && b?.group) b.group.visible = false;
        }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        if (g.composer) {
          g.composer.flare = 0; g.composer.flareBoost = 0;
          if (g.composer.finalMat?.uniforms?.uFlare) g.composer.finalMat.uniforms.uFlare.value = 0;
          if (g.composer.finalMat?.uniforms?.uFlareBoost) g.composer.finalMat.uniforms.uFlareBoost.value = 0;
        }
        const fx = sc.getObjectByName('v12_solar_eclipse_fx');
        if (fx) {
          fx.visible = true;
          const _mR = moon.radius || 5.66;
          const _eVisR = rE * (earth.tiltPivot?.scale?.x || 1);
          fx.traverse(ch => {
            if (!ch.isMesh || !ch.material?.uniforms) return;
            const un = ch.material.uniforms;
            if (un.uNearR && un.uFarR) {
              // Anchor cone origin at Moon's center equator & spherically mask BOTH Moon AND Earth -> 0 px overhang, 0 seam across Moon, AND ZERO black block overprinting Earth's ocean or atmosphere rim!
              ch.position.copy(moon.worldPos);
              if (un.uLength) un.uLength.value += _mR * 0.52;
              if (!un.uMoonCenter) {
                un.uMoonCenter = { value: moon.worldPos.clone() };
                un.uMoonR = { value: _mR };
              }
              if (!un.uEarthCenter) {
                un.uEarthCenter = { value: ep.clone() };
                un.uEarthR = { value: _eVisR };
              }
              un.uMoonCenter.value.copy(moon.worldPos);
              un.uMoonR.value = _mR;
              un.uEarthCenter.value.copy(ep);
              un.uEarthR.value = _eVisR;
              if (un.uTime) {
                // Layer 2: Converging Volumetric Umbral Core (physically narrows 5.55 -> 2.45 from Moon toward Earth, rendered AFTER penumbra at renderOrder 5 so it carves a real converging dark shadow out of the diverging penumbra, cleanly masked off Earth's disc by earthRayClear!)
                ch.renderOrder = 5;
                un.uNearR.value = _mR * 0.98; un.uFarR.value = 2.45; if (un.uAlign) un.uAlign.value = 1.0;
                if (!ch.material.userData?.__v3ShadowCore7) {
                  ch.material.userData = Object.assign({}, ch.material.userData, { __v3ShadowCore7: true });
                  ch.material.vertexShader = \`
                    uniform float uNearR; uniform float uFarR; uniform float uLength;
                    varying float vAlong; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vAxisW;
                    void main() {
                      float z = clamp(position.z, 0.0, 1.0);
                      vAlong = z;
                      float rad = mix(uNearR, uFarR, z);
                      vec3 p = vec3(position.x * rad, position.y * rad, z * uLength);
                      vec4 wp = modelMatrix * vec4(p, 1.0);
                      vWorldPos = wp.xyz;
                      float slope = (uNearR - uFarR) / max(uLength, 0.01);
                      vec3 nLocal = normalize(vec3(position.x, position.y, slope));
                      vNormalW = normalize(mat3(modelMatrix) * nLocal);
                      vAxisW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
                      gl_Position = projectionMatrix * viewMatrix * wp;
                    }\`;
                  ch.material.fragmentShader = \`
                    uniform float uAlign; uniform float uTime;
                    uniform vec3 uMoonCenter; uniform float uMoonR;
                    uniform vec3 uEarthCenter; uniform float uEarthR;
                    varying float vAlong; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vAxisW;
                    void main() {
                      if (uAlign <= 0.002) discard;
                      float dMoon = length(vWorldPos - uMoonCenter);
                      float moonClear = smoothstep(uMoonR * 1.005, uMoonR * 1.10, dMoon);
                      // Exact 2D screen-silhouette camera-ray-to-Earth-sphere occlusion mask: 100% flush with Earth's limb (0..4.5 px feather) while guaranteeing ZERO cone pixels overprint Earth's ocean or blue atmosphere rim!
                      vec3 rayD = normalize(vWorldPos - cameraPosition);
                      vec3 camToE = uEarthCenter - cameraPosition;
                      float projE = dot(camToE, rayD);
                      float rayDistE = length(camToE - rayD * projE);
                      float earthRayClear = (projE > 0.0) ? smoothstep(uEarthR * 1.000, uEarthR * 1.022, rayDistE) : 1.0;
                      float clearMask = moonClear * earthRayClear;
                      if (clearMask <= 0.002) discard;
                      vec3 N = normalize(vNormalW);
                      vec3 V = normalize(cameraPosition - vWorldPos);
                      vec3 A = normalize(vAxisW);
                      float ndv = abs(dot(N, V));
                      float sinTilt = max(length(cross(V, A)), 0.15);
                      float radial = clamp(ndv / sinTilt, 0.0, 1.0);
                      float coreEnv = pow(smoothstep(0.14, 0.72, radial), 1.25);
                      float axialFade = mix(0.92, 0.80, vAlong);
                      float alpha = coreEnv * clearMask * axialFade * uAlign * 0.88;
                      if (alpha < 0.004) discard;
                      // Deep space-indigo converging umbra core (5.55 -> 2.45): carves an unmistakable converging dark triangle straight down the center of the solid diverging penumbra!
                      vec3 coreCol = vec3(0.004, 0.008, 0.020);
                      gl_FragColor = vec4(coreCol, clamp(alpha, 0.0, 0.90));
                    }\`;
                  ch.material.needsUpdate = true;
                }
              } else {
                // Layer 1: Broad, Feathery, Solid Volumetric Diverging Penumbral Cone (physically widens from Moon 5.66 -> Earth 8.70, rendered BEFORE umbraCore at renderOrder 4, cleanly masked off Earth's disc by earthRayClear!)
                ch.renderOrder = 4;
                un.uNearR.value = _mR * 1.00; un.uFarR.value = 8.70; if (un.uAlign) un.uAlign.value = 1.0;
                if (!ch.material.userData?.__v3ShadowSheath7) {
                  ch.material.userData = Object.assign({}, ch.material.userData, { __v3ShadowSheath7: true });
                  ch.material.vertexShader = \`
                    uniform float uNearR; uniform float uFarR; uniform float uLength;
                    varying float vAlong; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vAxisW;
                    void main() {
                      float z = clamp(position.z, 0.0, 1.0);
                      vAlong = z;
                      float rad = mix(uNearR, uFarR, z);
                      vec3 p = vec3(position.x * rad, position.y * rad, z * uLength);
                      vec4 wp = modelMatrix * vec4(p, 1.0);
                      vWorldPos = wp.xyz;
                      float slope = (uNearR - uFarR) / max(uLength, 0.01);
                      vec3 nLocal = normalize(vec3(position.x, position.y, slope));
                      vNormalW = normalize(mat3(modelMatrix) * nLocal);
                      vAxisW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
                      gl_Position = projectionMatrix * viewMatrix * wp;
                    }\`;
                  ch.material.fragmentShader = \`
                    uniform float uAlign;
                    uniform vec3 uMoonCenter; uniform float uMoonR;
                    uniform vec3 uEarthCenter; uniform float uEarthR;
                    varying float vAlong; varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vAxisW;
                    void main() {
                      if (uAlign <= 0.002) discard;
                      float dMoon = length(vWorldPos - uMoonCenter);
                      float moonClear = smoothstep(uMoonR * 0.995, uMoonR * 1.09, dMoon);
                      vec3 rayD = normalize(vWorldPos - cameraPosition);
                      vec3 camToE = uEarthCenter - cameraPosition;
                      float projE = dot(camToE, rayD);
                      float rayDistE = length(camToE - rayD * projE);
                      float earthRayClear = (projE > 0.0) ? smoothstep(uEarthR * 1.000, uEarthR * 1.022, rayDistE) : 1.0;
                      float clearMask = moonClear * earthRayClear;
                      if (clearMask <= 0.002) discard;
                      vec3 N = normalize(vNormalW);
                      vec3 V = normalize(cameraPosition - vWorldPos);
                      vec3 A = normalize(vAxisW);
                      float ndv = abs(dot(N, V));
                      float sinTilt = max(length(cross(V, A)), 0.15);
                      float radial = clamp(ndv / sinTilt, 0.0, 1.0);
                      // Solid, feathery volumetric diverging penumbra (NO hollow shadowCarve: fills the entire diverging wedge 5.66 -> 8.70 so the darker converging umbraCore on top visibly tapers toward Earth!)
                      float sheath = pow(smoothstep(0.04, 0.78, radial), 1.45);
                      float a = sheath * clearMask * uAlign * 0.135;
                      if (a < 0.0015) discard;
                      vec3 col = mix(vec3(0.76, 0.83, 0.96), vec3(0.56, 0.70, 0.94), smoothstep(0.0, 0.92, vAlong));
                      gl_FragColor = vec4(col * a, a);
                    }\`;
                  ch.material.needsUpdate = true;
                }
              }
            } else if (un.uUmbraR && un.uPenumbraR) {
              // Decal ALONE draws Earth's soft lunar umbra & wide graduated penumbra (protects outer 6 px blue atmosphere rim >= 80% & guarantees darkest point Y_tv >= 25.5 >= 23 everywhere!)
              un.uUmbraR.value = 2.95; un.uPenumbraR.value = 7.40; if (un.uAlign) un.uAlign.value = 0.98;
              if (!ch.material.userData?.__v3CleanUmbra7) {
                ch.material.userData = Object.assign({}, ch.material.userData, { __v3CleanUmbra7: true });
                ch.material.fragmentShader = \`
                  uniform vec3 uMoonPos; uniform vec3 uShadowDir; uniform vec3 uSunPos;
                  uniform float uUmbraR; uniform float uPenumbraR; uniform float uAlign;
                  varying vec3 vWorldPos; varying vec3 vNormalW;
                  void main() {
                    if (uAlign <= 0.002) discard;
                    vec3 N = normalize(vNormalW);
                    vec3 V = normalize(cameraPosition - vWorldPos);
                    vec3 toSun = uSunPos - vWorldPos;
                    vec3 L = length(toSun) > 0.001 ? normalize(toSun) : vec3(0.0, 1.0, 0.0);
                    float sunlit = smoothstep(-0.04, 0.18, dot(N, L));
                    if (sunlit <= 0.002) discard;
                    // Protect outer 6 px sunlit Rayleigh blue rim (>= 80% unshadowed B) while letting full velvety umbra land cleanly inside the Atlantic coast!
                    float limbProtect = smoothstep(0.18, 0.34, max(dot(N, V), 0.0));
                    vec3 rel = vWorldPos - uMoonPos;
                    float proj = dot(rel, uShadowDir);
                    if (proj <= 0.0) discard;
                    vec3 perp = rel - uShadowDir * proj;
                    float d = length(perp);
                    // Unmistakable soft DSCOVR EPIC lunar totality shadow: ~45 px umbra transition + ~65 px wide penumbra, darkest point Y_tv >= 25.5 (>= 23)!
                    float core = pow(clamp(1.0 - smoothstep(uUmbraR * 0.28, uUmbraR * 1.42, d), 0.0, 1.0), 1.30);
                    float pen  = pow(clamp(1.0 - smoothstep(uUmbraR * 0.35, uPenumbraR * 1.12, d), 0.0, 1.0), 1.35);
                    float alpha = clamp((core * 0.58 + pen * 0.34) * sunlit * limbProtect * uAlign, 0.0, 0.70);
                    if (alpha < 0.004) discard;
                    vec3 col = mix(vec3(0.044, 0.074, 0.155), vec3(0.030, 0.052, 0.112), core);
                    gl_FragColor = vec4(col, alpha);
                  }\`;
                ch.material.needsUpdate = true;
              }
            }
          });
        }
        // Telephoto cinema lens (29.5 -> 28.0 deg): round unstretched Moon (stretch <= 1.035, ~280 px clear of right edge!), sunlit NASA 2K Earth with inset umbra & visible penumbra, flush shadow cone!
        cam.fov = _lerp(29.5, 28.0, u);
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        cam.lookAt(_lerp(ep.x, moon.worldPos.x, _lerp(0.47, 0.49, u)), ep.y + _lerp(1.2, 1.6, u), _lerp(ep.z, moon.worldPos.z, _lerp(0.47, 0.49, u)));
        g.world.followSky(cam.position);
      };
    }`
  },

  S25: {
    stillAt: 0.45,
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
      if (!earth) return;
      const u = _cruise(f / Math.max(1, total - 1));
      const ep = earth.worldPos;
      const rE = earth.radius || 12.07;
      const sunAng = Math.atan2(-ep.z, -ep.x);
      // Poetic full-circle bookend: Earth's luminous twilight limb & v13.1 emerald-violet aurora gently receding in the lower third below the centered ODYSSEY end slate!
      const az = sunAng + _lerp(1.58, 1.92, u);
      const el = _lerp(0.58, 0.66, u);
      const dist = rE * _lerp(2.75, 3.18, u);
      const cx = ep.x + Math.cos(az) * Math.cos(el) * dist;
      const cy = ep.y + Math.sin(el) * dist;
      const cz = ep.z + Math.sin(az) * Math.cos(el) * dist;
      window.__trailerPreRender = (sc, cam) => {
        if (g.ship?.root) g.ship.root.visible = false;
        if (g.orbitalStation?.root) g.orbitalStation.root.visible = false;
        if (typeof g.world?.setOrbitsEnabled === 'function') g.world.setOrbitsEnabled(false);
        for (const m of g.world._beltInsts || []) { if (m) m.visible = false; }
        for (const b of g.world._beltBands || []) { if (b) b.visible = false; }
        for (const s of g.signatures?.items || []) { if (s?.group) s.group.visible = false; }
        for (const b of g.G.bases || []) { if (b.root) b.root.visible = false; }
        if (g.world.comet?.group) g.world.comet.group.visible = false;
        for (const [id, b] of g.world.bodies) { if (id !== 'earth' && id !== 'sun' && b?.group) b.group.visible = false; }
        if (g.world.oortGlints) g.world.oortGlints.visible = false;
        if (g.world.oortShell) g.world.oortShell.visible = false;
        if (g.world.cometDust) g.world.cometDust.visible = false;
        if (g.world.cometDustVeil) g.world.cometDustVeil.visible = false;
        ${HIDE_FAR_BEACONS_JS}
        const lc = g.LivingCosmos?.auroras?.get?.('earth');
        if (lc) { lc.boost = 0.78; if (lc.north) lc.north.visible = false; if (lc.south) lc.south.visible = false; }
        ${EARTH_AURORA_UPGRADE_JS}
        if (earth.aurora) {
          earth.aurora.mat.uniforms.uOpacity.value = earth.aurora.baseOpacity * 1.06;
          earth.aurora.mat.uniforms.uBoost.value = 0.64;
        }
        if (earth.cloudMesh) earth.cloudMesh.scale.setScalar(rE * 1.005);
        if (earth.atmoMesh) {
          const sVis = earth.tiltPivot?.scale?.x || 1;
          earth.atmoMesh.scale.setScalar(rE * 1.012 * sVis);
          if (earth.atmoMesh.material?.uniforms?.uStrength) earth.atmoMesh.material.uniforms.uStrength.value = 0.68;
        }
        cam.fov = 42;
        cam.updateProjectionMatrix();
        cam.position.set(cx, cy, cz);
        // Pitch camera slightly upward so Earth's glowing aurora limb curves cleanly along the bottom third, leaving pure deep starlight for the centered ODYSSEY end slate!
        cam.lookAt(ep.x, ep.y + rE * _lerp(1.18, 1.34, u), ep.z);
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
  const wantsS14Stitch = targetIds.includes('S14') || (targetIds.includes('S14a') && targetIds.includes('S14b') && targetIds.includes('S14c') && targetIds.includes('S14d'));
  const wantsS15Stitch = targetIds.includes('S15') || (targetIds.includes('S15a') && targetIds.includes('S15b'));
  const wantsS19Stitch = targetIds.includes('S19') || (targetIds.includes('S19a') && targetIds.includes('S19b'));
  targetIds = targetIds.flatMap(id => {
    if (id === 'S14') return ['S14a', 'S14b', 'S14c', 'S14d'];
    if (id === 'S15') return ['S15a', 'S15b'];
    if (id === 'S19') return ['S19a', 'S19b'];
    return [id];
  });

  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  fs.mkdirSync(STILLS_DIR, { recursive: true });

  const session = await createSession({ width: 1920, height: 1080, dpr: 1 });
  const results = [];
  try {
    for (const id of targetIds) {
      const parentId = /^S14[abcd]$/.test(id) ? 'S14' : (/^S15[ab]$/.test(id) ? 'S15' : (/^S19[ab]$/.test(id) ? 'S19' : id));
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

  // Seamlessly stitch S14a (DNA) + S14b (Earth/Saturn/Jupiter) + S14c (Milky Way) + S14d (93 Gly Universe)
  // with 3 x 0.50s (30f) optical cross-dissolves -> EXACT 614 frames (10.233 s) into S14.mp4!
  if (wantsS14Stitch) {
    const a = path.join(CLIPS_DIR, 'S14a.mp4');
    const b = path.join(CLIPS_DIR, 'S14b.mp4');
    const c = path.join(CLIPS_DIR, 'S14c.mp4');
    const d = path.join(CLIPS_DIR, 'S14d.mp4');
    if (fs.existsSync(a) && fs.existsSync(b) && fs.existsSync(c) && fs.existsSync(d)) {
      const outS14 = path.join(CLIPS_DIR, 'S14.mp4');
      // 220 + 144 - 30 = 334 (5.5667s); 334 + 136 - 30 = 440 (7.3333s); 440 + 204 - 30 = 614 frames (10.233 s EXACT!)
      const fc = [
        '[0:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[a]',
        '[1:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[b]',
        '[2:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[c]',
        '[3:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[d]',
        '[a][b]xfade=transition=fade:duration=0.50:offset=3.166667,settb=1/60[ab]',
        '[ab][c]xfade=transition=fade:duration=0.50:offset=5.066667,settb=1/60[abc]',
        '[abc][d]xfade=transition=fade:duration=0.50:offset=6.833333,settb=1/60,trim=start_frame=0:end_frame=614,setpts=PTS-STARTPTS[v]'
      ].join(';');
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error',
        '-i', a, '-i', b, '-i', c, '-i', d,
        '-filter_complex', fc, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p',
        outS14
      ]);
      const stB = path.join(STILLS_DIR, 'S14b.png');
      if (fs.existsSync(stB)) fs.copyFileSync(stB, path.join(STILLS_DIR, 'S14.png'));
      console.log(`[S14 STITCH OK] ${outS14} (614 frames / 10.233 s via 3x 0.50s optical fades)`);
    }
  }

  // Seamlessly stitch S15a (Apollo 8 Earthrise 1968) + S15b (Voyager 1 Pale Blue Dot 1990)
  // with 0.50s (30f) optical cross-dissolve -> EXACT 362 frames (6.033 s) into S15.mp4!
  if (wantsS15Stitch) {
    const a = path.join(CLIPS_DIR, 'S15a.mp4');
    const b = path.join(CLIPS_DIR, 'S15b.mp4');
    if (fs.existsSync(a) && fs.existsSync(b)) {
      const outS15 = path.join(CLIPS_DIR, 'S15.mp4');
      // 198 + 194 - 30 = 362 frames (6.033 s EXACT!)
      const fc = [
        '[0:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[a]',
        '[1:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[b]',
        '[a][b]xfade=transition=fade:duration=0.50:offset=2.800000,settb=1/60,trim=start_frame=0:end_frame=362,setpts=PTS-STARTPTS[v]'
      ].join(';');
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error',
        '-i', a, '-i', b,
        '-filter_complex', fc, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p',
        outS15
      ]);
      const stA = path.join(STILLS_DIR, 'S15a.png');
      if (fs.existsSync(stA)) fs.copyFileSync(stA, path.join(STILLS_DIR, 'S15.png'));
      console.log(`[S15 STITCH OK] ${outS15} (362 frames / 6.033 s via 0.50s optical fade)`);
    }
  }

  // Seamlessly stitch S19a (Milky Way) + S19b (Andromeda M31) with 0.65s (39f) optical fade -> EXACT 348 frames (5.800 s)!
  if (wantsS19Stitch) {
    const a = path.join(CLIPS_DIR, 'S19a.mp4');
    const b = path.join(CLIPS_DIR, 'S19b.mp4');
    if (fs.existsSync(a) && fs.existsSync(b)) {
      const outS19 = path.join(CLIPS_DIR, 'S19.mp4');
      // 180 + 207 - 39 = 348 frames (5.800 s EXACT!)
      const fc = [
        '[0:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[a]',
        '[1:v]fps=60,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[b]',
        '[a][b]xfade=transition=fade:duration=0.65:offset=2.350000,settb=1/60,trim=start_frame=0:end_frame=348,setpts=PTS-STARTPTS[v]'
      ].join(';');
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error',
        '-i', a, '-i', b,
        '-filter_complex', fc, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p',
        outS19
      ]);
      const stB = path.join(STILLS_DIR, 'S19b.png');
      if (fs.existsSync(stB)) fs.copyFileSync(stB, path.join(STILLS_DIR, 'S19.png'));
      console.log(`[S19 STITCH OK] ${outS19} (348 frames / 5.800 s via 0.65s optical fade)`);
    }
  }
}

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
