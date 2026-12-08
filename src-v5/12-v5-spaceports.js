// ============================================================================
// 12-v5-spaceports.js — Earth Spaceports & Historical Rockets Catalog +
// Procedural 3D Multi-Stage Rocket & Launch Pad Builders (LatheGeometry ogives)
// ============================================================================

const EARTH_SPACEPORTS = [
  { id: 'ksc', name: 'Kennedy Space Center (LC-39A)', shortName: 'Kennedy LC-39A', pad: 'LC-39A', location: 'Florida, USA', agency: 'NASA / SpaceX',
    lat: 28.6, lon: -80.6, rotBoostKmh: 1470, biome: 'coast', groundCol: 0x3a523c, accentCol: 0x3b729c, towerCol: 0xb83b32,
    fact: 'America’s storied moonport on Merritt Island: launched Apollo 11, 82 Space Shuttles, and Falcon 9 crew missions eastward over the Atlantic Ocean.' },
  { id: 'baikonur', name: 'Baikonur Cosmodrome (Site 1/5)', shortName: 'Baikonur Site 1/5', pad: 'Site 1/5', location: 'Kazakhstan', agency: 'OKB-1 / Roscosmos',
    lat: 45.9, lon: 63.3, rotBoostKmh: 1165, biome: 'steppe', groundCol: 0x7c6f58, accentCol: 0x5c5345, towerCol: 0x5c727e,
    fact: 'The world’s first orbital launch complex, nicknamed “Gagarin’s Start”—launched Sputnik 1 in 1957 and the first human in space in 1961.' },
  { id: 'kourou', name: 'Guiana Space Centre (ELA-3)', shortName: 'Kourou ELA-3', pad: 'ELA-3', location: 'Kourou, French Guiana', agency: 'ESA / CNES',
    lat: 5.2, lon: -52.8, rotBoostKmh: 1663, biome: 'jungle', groundCol: 0x264b2e, accentCol: 0x2b6b78, towerCol: 0x6f7c8a,
    fact: 'Just 5.2° north of the equator, Kourou gives eastward rockets a massive 1,663 km/h slingshot boost from Earth’s spin—ideal for heavy deep-space launches.' },
  { id: 'sriharikota', name: 'Satish Dhawan Space Centre', shortName: 'Sriharikota SLP', pad: 'Second Launch Pad', location: 'Sriharikota, India', agency: 'ISRO',
    lat: 13.7, lon: 80.2, rotBoostKmh: 1622, biome: 'coast', groundCol: 0x3c5a3c, accentCol: 0x2e6f94, towerCol: 0x9b4d38,
    fact: 'Built on a spindle-shaped barrier island along the Bay of Bengal, its low 13.7° latitude saves huge fuel on lunar and interplanetary flights.' },
  { id: 'tanegashima', name: 'Tanegashima Space Center', shortName: 'Tanegashima YLP', pad: 'Yoshinobu Pad 1', location: 'Kagoshima, Japan', agency: 'JAXA',
    lat: 30.4, lon: 131.0, rotBoostKmh: 1442, biome: 'island', groundCol: 0x2e593a, accentCol: 0x245e8e, towerCol: 0x7b8896,
    fact: 'Nicknamed the “world’s most beautiful rocket range,” perched on a subtropical Pacific headland launching asteroid sample-return explorers.' },
  { id: 'canaveral', name: 'Cape Canaveral (SLC-41)', shortName: 'Canaveral SLC-41', pad: 'SLC-41', location: 'Florida, USA', agency: 'NASA / USAF / ULA',
    lat: 28.6, lon: -80.6, rotBoostKmh: 1470, biome: 'coast', groundCol: 0x425640, accentCol: 0x366d98, towerCol: 0xa64836,
    fact: 'Earth’s busy interplanetary departure gate: sent Viking, Voyager 1 & 2, Curiosity, Perseverance, New Horizons, and Parker Solar Probe outward.' }
];

const HISTORICAL_MISSIONS = [
  { id: 'apollo11', name: 'Saturn V · Apollo 11', rocket: 'Saturn V', mission: 'Apollo 11', spaceport: 'ksc', year: 1969, agency: 'NASA', height: '110.6 m',
    targetWorld: 'moon', stages: 2, boosterLand: false, rewardCrystals: 30,
    s1Burn: 22, s2Burn: 18, maxQAlt: 13.5, fairingAlt: 62, targetAlt: 190, targetVel: 7.8, accentHex: 0xffb347, srbSide: false, style: 'saturn',
    summary: 'Ride five mighty F-1 engines through Max-Q and inject Apollo 11 onto a historic trajectory toward the Sea of Tranquility.',
    funFact: 'At liftoff, Saturn V’s five F-1 engines burned 12.9 metric tons of kerosene and liquid oxygen every single second—34.5 MN of thrust!' },
  { id: 'falcon9', name: 'Falcon 9 · Crew / Starlink', rocket: 'Falcon 9', mission: 'Crew / Starlink', spaceport: 'ksc', year: 2020, agency: 'SpaceX / NASA', height: '70 m',
    targetWorld: 'earth', stages: 2, boosterLand: true, rewardCrystals: 32,
    s1Burn: 19, s2Burn: 15, maxQAlt: 12.5, fairingAlt: 58, targetAlt: 185, targetVel: 7.8, accentHex: 0x6ee7ff, srbSide: false, style: 'falcon',
    summary: 'Launch a reusable nine-engine orbital booster, deploy the payload to LEO, then optionally fly a precision hover-slam booster landing!',
    funFact: 'Falcon 9’s four titanium grid fins steer hypersonically during reentry before a single center Merlin engine times touchdown to zero speed.' },
  { id: 'vostok1', name: 'Vostok-K · Yuri Gagarin', rocket: 'Vostok-K', mission: 'Vostok 1', spaceport: 'baikonur', year: 1961, agency: 'OKB-1', height: '38.4 m',
    targetWorld: 'earth', stages: 2, boosterLand: false, rewardCrystals: 26,
    s1Burn: 17, s2Burn: 15, maxQAlt: 11.5, fairingAlt: 52, targetAlt: 180, targetVel: 7.8, accentHex: 0xff8c42, srbSide: true, style: 'r7',
    summary: 'Ignite the iconic tulip-clustered R-7 rocket from the Kazakh steppe to carry humanity’s first cosmonaut into orbit around Earth.',
    funFact: 'When Vostok’s four tapered strap-on boosters separate, they tumble away in a symmetrical pinwheel called the “Korolev Cross.”' },
  { id: 'jwst_ariane', name: 'Ariane 5 · James Webb Telescope', rocket: 'Ariane 5', mission: 'James Webb (L2)', spaceport: 'kourou', year: 2021, agency: 'ESA / NASA / CSA', height: '50.5 m',
    targetSig: 'jwst', stages: 2, boosterLand: false, rewardCrystals: 34,
    s1Burn: 21, s2Burn: 17, maxQAlt: 13.8, fairingAlt: 60, targetAlt: 205, targetVel: 8.4, accentHex: 0xf6c85f, srbSide: true, style: 'ariane',
    summary: 'Soar off equatorial Kourou with twin solid boosters carrying JWST’s folded gold hexagonal mirror toward the Sun–Earth L2 balance point.',
    funFact: 'Ariane 5’s Christmas Day 2021 injection was so remarkably accurate that it roughly doubled JWST’s planned fuel lifetime to over 20 years!' },
  { id: 'chandrayaan3', name: 'LVM3 · Chandrayaan-3', rocket: 'LVM3', mission: 'Chandrayaan-3', spaceport: 'sriharikota', year: 2023, agency: 'ISRO', height: '43.5 m',
    targetWorld: 'moon', stages: 2, boosterLand: false, rewardCrystals: 28,
    s1Burn: 20, s2Burn: 16, maxQAlt: 13.0, fairingAlt: 56, targetAlt: 185, targetVel: 7.9, accentHex: 0xffa63a, srbSide: true, style: 'lvm3',
    summary: 'Blast above the Bay of Bengal atop twin S200 solid boosters to send the Vikram lander and Pragyan rover toward the lunar south pole.',
    funFact: 'Chandrayaan-3 made India the first nation ever to achieve a soft touchdown near the rugged, ice-shadowed south polar region of the Moon.' },
  { id: 'hayabusa2', name: 'H-IIA · Hayabusa2', rocket: 'H-IIA', mission: 'Hayabusa2', spaceport: 'tanegashima', year: 2014, agency: 'JAXA', height: '53 m',
    targetWorld: 'ceres', stages: 2, boosterLand: false, rewardCrystals: 28,
    s1Burn: 20, s2Burn: 17, maxQAlt: 13.2, fairingAlt: 58, targetAlt: 195, targetVel: 8.2, accentHex: 0x7dd3fc, srbSide: true, style: 'h2a',
    summary: 'Climb off Japan’s Pacific island pad carrying JAXA’s deep-space sample-return explorer bound for carbon-rich asteroid frontiers.',
    funFact: 'Hayabusa2 dropped hopping rovers onto asteroid Ryugu, fired a copper impactor to expose pristine subsurface rock, and returned 5.4 grams to Earth.' },
  { id: 'voyager1_titan', name: 'Titan IIIE · Voyager 1', rocket: 'Titan IIIE', mission: 'Voyager 1', spaceport: 'canaveral', year: 1977, agency: 'NASA / JPL', height: '48.8 m',
    targetSig: 'voyager1', stages: 2, boosterLand: false, rewardCrystals: 36,
    s1Burn: 21, s2Burn: 18, maxQAlt: 14.0, fairingAlt: 60, targetAlt: 210, targetVel: 8.8, accentHex: 0xf4a261, srbSide: true, style: 'titan',
    summary: 'Launch the Centaur-boosted Titan IIIE to dispatch Voyager 1 and its Golden Record on the grand tour beyond the Solar System.',
    funFact: 'Launched in 1977, Voyager 1 became the first human-made spacecraft to cross into interstellar space—over 24 billion km from home.' },
  { id: 'parker_delta', name: 'Delta IV Heavy · Parker Solar Probe', rocket: 'Delta IV Heavy', mission: 'Parker Solar Probe', spaceport: 'canaveral', year: 2018, agency: 'NASA / ULA', height: '72 m',
    targetSig: 'parker', stages: 2, boosterLand: false, rewardCrystals: 36,
    s1Burn: 23, s2Burn: 18, maxQAlt: 14.5, fairingAlt: 62, targetAlt: 220, targetVel: 9.2, accentHex: 0xff9f43, srbSide: true, style: 'delta',
    summary: 'Unleash three burnt-orange hydrogen cores at once—delivering colossal energy to send Parker Solar Probe plunging into the Sun’s corona.',
    funFact: 'Reaching the Sun takes 55 times more energy than flying to Mars, because a probe must shed almost all of Earth’s 107,000 km/h orbital speed!' }
];

const getSpaceportById = id => EARTH_SPACEPORTS.find(p => p.id === id) || EARTH_SPACEPORTS[0];
const getMissionById = id => HISTORICAL_MISSIONS.find(m => m.id === id) || HISTORICAL_MISSIONS[0];

// --- Cached smooth LatheGeometry & volumetric plume helpers -----------------
const RKT_GEO_CACHE = new Map();
function rktCachedGeo(key, fn) {
  if (!RKT_GEO_CACHE.has(key)) { const g = fn(); g.computeVertexNormals(); RKT_GEO_CACHE.set(key, markShared(g)); }
  return RKT_GEO_CACHE.get(key);
}
const rktOgiveGeo = (r, h, segs = 22) => rktCachedGeo(`og_${r}_${h}_${segs}`, () => new THREE.LatheGeometry(
  Array.from({ length: 13 }, (_, i) => new THREE.Vector2(Math.max(0.002, r * Math.pow(1 - Math.pow(i / 12, 1.55), 0.72)), (i / 12) * h)), segs));
const rktFairingHalfGeo = (r, cH, nH, bR = r, bH = 0, segs = 14) => rktCachedGeo(`fh_${r}_${cH}_${nH}_${bR}_${bH}_${segs}`, () => {
  const pts = [new THREE.Vector2(Math.max(0.02, bR * 0.86), 0), new THREE.Vector2(bR, 0)];
  if (bH > 0) pts.push(new THREE.Vector2(r, bH));
  pts.push(new THREE.Vector2(r, bH + cH));
  for (let i = 1; i <= 11; i++) pts.push(new THREE.Vector2(Math.max(0.003, r * Math.pow(1 - Math.pow(i / 11, 1.5), 0.72)), bH + cH + (i / 11) * nH));
  return new THREE.LatheGeometry(pts, segs, 0, Math.PI);
});
const rktBellGeo = (rT, rE, h, segs = 16) => rktCachedGeo(`bl_${rT}_${rE}_${h}_${segs}`, () => new THREE.LatheGeometry(
  Array.from({ length: 9 }, (_, i) => new THREE.Vector2(lerp(rE, rT, Math.pow(i / 8, 1.45)) + (i === 0 ? rE * 0.05 : 0), (i / 8) * h)), segs));
const rktFrustumGeo = (rB, rT, h, segs = 20) => rktCachedGeo(`fr_${rB}_${rT}_${h}_${segs}`, () => new THREE.LatheGeometry([
  new THREE.Vector2(Math.max(0.003, rB), 0), new THREE.Vector2(Math.max(0.003, (rB + rT) * 0.5), h * 0.5), new THREE.Vector2(Math.max(0.003, rT), h)], segs));
const rktRollQuadGeo = (r, h) => rktCachedGeo(`rq_${r}_${h}`, () => new THREE.CylinderGeometry(r, r, h, 8, 1, true, 0, Math.PI * 0.5));
function rktPlume(parent, pos, r, len, outerCol, coreCol = 0xfff8e6) {
  const fg = new THREE.Group(); fg.position.set(pos[0], pos[1], pos[2]); fg.userData = { baseScale: len, baseRadius: r };
  addPart(fg, GEO_PLUME, plumeMat(outerCol), [0, 0, 0], { scale: [r, r, len], rot: [-Math.PI / 2, 0, 0] });
  addPart(fg, GEO_PLUME, plumeMat(coreCol), [0, 0, 0], { scale: [r * 0.48, r * 0.48, len * 0.6], rot: [-Math.PI / 2, 0, 0] });
  fg.scale.set(0.001, 0.001, 0.001); parent.add(fg); return fg;
}

function rktAddSRB(s1, fl1, side, xOff, r, h, bodyM, darkM, bandM, bellM, sy1, sy2) {
  const x = side * xOff, bH = r * 1.45;
  addPart(s1, rktBellGeo(r * 0.42, r * 0.86, bH, 16), bellM, [x, 0, 0]);
  addPart(s1, GEO.cyl, bodyM, [x, bH + h * 0.5, 0], { scale: [r, h, r] });
  addPart(s1, GEO.cyl, darkM, [x, bH + 0.14, 0], { scale: [r * 1.04, 0.24, r * 1.04] });
  addPart(s1, GEO.cyl, bandM, [x, bH + h * 0.78, 0], { scale: [r * 1.03, 0.22, r * 1.03] });
  for (let k = 1; k <= 3; k++) addPart(s1, GEO.torusThin, darkM, [x, bH + h * k * 0.24, 0], { scale: r * 1.01, rot: [Math.PI / 2, 0, 0] });
  addPart(s1, rktOgiveGeo(r, r * 3.1, 18), bodyM, [x, bH + h, 0]);
  for (const sy of [sy1, sy2]) addPart(s1, GEO.box, darkM, [side * xOff * 0.52, sy, 0], { scale: [xOff * 0.72, 0.09, 0.09] });
  fl1.push(rktPlume(s1, [x, 0.04, 0], r * 1.22, r * 11.2, 0xffbe52, 0xfff8dc));
}

function rktBuildPayload(style, M) {
  const p = new THREE.Group();
  if (style === 'ariane') {
    const hexG = rktCachedGeo('pl_hex', () => new THREE.CylinderGeometry(0.11, 0.11, 0.045, 6));
    addPart(p, GEO.box, M.dark, [0, 0.25, 0], { scale: [0.32, 0.42, 0.26] });
    for (let i = 0; i < 3; i++) addPart(p, GEO.box, i ? M.chrome : M.accent, [0, 0.56 + i * 0.06, -0.06], { scale: [0.44 - i * 0.04, 0.024, 0.36] });
    for (const [ox, oy] of [[0,0],[0.19,0],[-0.19,0],[0.095,0.17],[-0.095,0.17],[0.095,-0.17],[-0.095,-0.17]]) addPart(p, hexG, M.gold, [ox, 1.08 + oy, 0.06], { rot: [Math.PI / 2, 0, 0] });
    addPart(p, GEO.cyl, M.dark, [0, 1.38, 0.12], { scale: [0.018, 0.42, 0.018], rot: [0.5, 0, 0] });
  } else if (style === 'titan') {
    const dishG = rktCachedGeo('pl_dish', () => new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(0.02 + (i / 8) * 0.42, (i / 8) ** 2 * 0.14)), 20));
    addPart(p, GEO.cyl, M.dark, [0, 0.42, 0], { scale: [0.22, 0.34, 0.22] });
    addPart(p, GEO.cyl, M.gold, [0.23, 0.42, 0], { scale: [0.09, 0.02, 0.09], rot: [0, 0, Math.PI / 2] });
    addPart(p, dishG, M.white, [0, 0.72, 0]);
    addPart(p, GEO.cyl, M.chrome, [0, 0.96, 0], { scale: [0.025, 0.34, 0.025] });
    addPart(p, GEO.cyl, M.dark, [-0.22, 0.28, 0.14], { scale: [0.045, 0.56, 0.045], rot: [0, 0, 0.3] });
  } else if (style === 'delta') {
    addPart(p, GEO.cyl, M.gold, [0, 0.42, 0], { scale: [0.2, 0.56, 0.2] });
    addPart(p, GEO.cyl, M.dark, [0, 0.76, 0], { scale: [0.28, 0.1, 0.28] });
    addPart(p, rktCachedGeo('pl_tps', () => new THREE.CylinderGeometry(0.38, 0.38, 0.07, 6)), M.white, [0, 0.92, 0]);
    for (const s of [-1, 1]) addPart(p, GEO.box, M.blue, [s * 0.26, 0.42, 0], { scale: [0.05, 0.36, 0.16] });
  } else if (style === 'lvm3') {
    addPart(p, GEO.cyl, M.chrome, [0, 0.22, 0], { scale: [0.26, 0.36, 0.26] });
    addPart(p, GEO.box, M.gold, [0, 0.66, 0], { scale: [0.42, 0.38, 0.42] });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI * 0.5 + 0.78; addPart(p, GEO.cyl, M.dark, [Math.cos(a) * 0.25, 0.44, Math.sin(a) * 0.25], { scale: [0.022, 0.32, 0.022], rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] }); }
  } else if (style === 'h2a') {
    addPart(p, GEO.box, M.gold, [0, 0.52, 0], { scale: [0.3, 0.44, 0.3] });
    for (const s of [-1, 1]) addPart(p, GEO.box, M.blue, [s * 0.22, 0.54, 0], { scale: [0.03, 0.62, 0.28] });
    addPart(p, GEO.cyl, M.white, [0, 0.84, 0], { scale: [0.22, 0.06, 0.22] });
    addPart(p, GEO.cyl, M.chrome, [0, 0.18, 0], { scale: [0.05, 0.26, 0.05] });
  } else if (style === 'r7') {
    addPart(p, GEO.cyl, M.dark, [0, 0.22, 0], { scale: [0.24, 0.3, 0.24] });
    addPart(p, GEO.sphere, M.chrome, [0, 0.58, 0], { scale: 0.28 });
    addPart(p, GEO.torusThin, M.gold, [0, 0.38, 0], { scale: 0.26, rot: [Math.PI / 2, 0, 0] });
  } else if (style === 'saturn') {
    addPart(p, GEO.box, M.gold, [0, 0.42, 0], { scale: [0.36, 0.44, 0.36] });
    addPart(p, GEO.sphere, M.chrome, [0, 0.78, 0], { scale: [0.22, 0.18, 0.22] });
  } else {
    addPart(p, GEO.cyl, M.white, [0, 0.34, 0], { scale: [0.34, 0.58, 0.34] }); addPart(p, GEO.box, M.blue, [0, 0.34, 0.34], { scale: [0.42, 0.46, 0.03] });
    addPart(p, rktOgiveGeo(0.34, 0.78, 20), M.white, [0, 0.63, 0]); addPart(p, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x7df0ff }), [0, 0.94, 0.26], { scale: [0.07, 0.045, 0.03] });
  }
  return p;
}

// --- buildRocketModel(mission): grounded at y = 0, vertical along +y --------
function buildRocketModel(mission) {
  const m = typeof mission === 'string' ? getMissionById(mission) : (mission || HISTORICAL_MISSIONS[0]);
  const style = m.style || 'falcon';
  const M = {
    white: sciFiMat(0xedf2f8, { roughness: 0.28, metalness: 0.14, rimColor: 0xbde2ff, rimStrength: 0.24, env: 0.28 }),
    fair:  sciFiMat(0xf2f6fb, { roughness: 0.26, metalness: 0.12, side: THREE.DoubleSide, env: 0.26 }),
    dark:  sciFiMat(0x1b212d, { roughness: 0.42, metalness: 0.68, rimColor: 0x6ea6d4, rimStrength: 0.2, env: 0.36 }),
    soot:  sciFiMat(0x404652, { roughness: 0.58, metalness: 0.32, env: 0.14 }), bell: sciFiMat(0x2d3442, { roughness: 0.26, metalness: 0.92, env: 0.72 }),
    chrome: sciFiMat(0xc0ccd8, { roughness: 0.18, metalness: 0.92, env: 0.75 }), blue: sciFiMat(0x1e4a8a, { roughness: 0.22, metalness: 0.75, env: 0.55 }),
    gold:  sciFiMat(0xffcf4a, { roughness: 0.12, metalness: 0.96, emissive: 0x6b4506, emissiveIntensity: 0.28, env: 0.95 }),
    rust:  sciFiMat(0xc86026, { roughness: 0.64, metalness: 0.08, rimColor: 0xffb87a, rimStrength: 0.22, env: 0.1 }),
    bronze: sciFiMat(0x8c5032, { roughness: 0.46, metalness: 0.52, env: 0.35 }), olive: sciFiMat(0x526058, { roughness: 0.48, metalness: 0.34, env: 0.22 }),
    orange: sciFiMat(0xf27024, { roughness: 0.36, metalness: 0.18, env: 0.2 }), red: sciFiMat(0xc8382e, { roughness: 0.35, metalness: 0.18, env: 0.2 }),
    accent: sciFiMat(m.accentHex || 0x70c8ff, { roughness: 0.28, metalness: 0.5, env: 0.4 })
  };
  const root = new THREE.Group(), stage1 = new THREE.Group(), stage2 = new THREE.Group();
  const fairingL = new THREE.Group(), fairingR = new THREE.Group(), flames1 = [], flames2 = [], legs = [];
  root.add(stage1, stage2);
  let stageSepY = 6.2, fairBaseY = 2.4, totalH = 12.0;
  const cyl = (par, mat, y, r, h, x = 0, z = 0) => addPart(par, GEO.cyl, mat, [x, y, z], { scale: [r, h, r] });
  const addFairing = (r, cH, nH, bR, bH, bandM, mat = M.fair) => {
    const g = rktFairingHalfGeo(r, cH, nH, bR, bH, 14);
    fairingL.position.y = fairingR.position.y = fairBaseY;
    addPart(fairingR, g, mat); addPart(fairingL, g, mat, [0, 0, 0], { rot: [0, Math.PI, 0] });
    if (bandM) {
      const sg = rktCachedGeo(`fs_${r}`, () => new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.14, 12, 1, true, 0, Math.PI));
      addPart(fairingR, sg, bandM, [0, bH + cH * 0.22, 0]);
      addPart(fairingL, sg, bandM, [0, bH + cH * 0.22, 0], { rot: [0, Math.PI, 0] });
    }
    stage2.add(fairingL, fairingR);
  };

  if (style === 'saturn') {
    stageSepY = 6.85; fairBaseY = 4.65; totalH = 15.2;
    const r1 = 0.72;
    for (const [ex, ez] of [[0,0],[0.46,0.46],[-0.46,0.46],[0.46,-0.46],[-0.46,-0.46]]) {
      addPart(stage1, rktBellGeo(0.11, 0.24, 0.62), M.bell, [ex, 0, ez]);
      flames1.push(rktPlume(stage1, [ex, 0.05, ez], 0.34, 3.9, 0xff922a, 0xfff4c8));
    }
    cyl(stage1, M.dark, 0.74, r1 * 1.03, 0.32); cyl(stage1, M.white, 3.55, r1, 5.35);
    cyl(stage1, M.red, 3.85, r1 + 0.008, 0.14); cyl(stage1, M.dark, 6.52, r1 + 0.01, 0.72);
    for (let q = 0; q < 4; q += 2) {
      addPart(stage1, rktRollQuadGeo(r1 + 0.009, 2.05), M.dark, [0, 1.9, 0], { rot: [0, q * Math.PI * 0.5, 0] });
      addPart(stage1, rktRollQuadGeo(r1 + 0.009, 0.72), M.dark, [0, 5.65, 0], { rot: [0, (q + 1) * Math.PI * 0.5, 0] });
    }
    for (let i = 0; i < 4; i++) {
      const fg = new THREE.Group(); fg.rotation.y = i * Math.PI * 0.5 + Math.PI * 0.25;
      addPart(fg, rktFrustumGeo(0.24, 0.08, 1.15, 10), M.dark, [0, 0.52, r1 * 0.88]);
      addPart(fg, GEO.box, M.white, [0, 0.92, r1 + 0.34], { scale: [0.055, 0.72, 0.52], rot: [0.22, 0, 0] });
      stage1.add(fg);
    }
    addPart(stage2, rktBellGeo(0.09, 0.24, 0.56), M.bell, [0, -0.45, 0]);
    flames2.push(rktPlume(stage2, [0, -0.42, 0], 0.42, 3.2, 0x7acbff, 0xf2fbff));
    cyl(stage2, M.white, 1.4, 0.7, 2.75); cyl(stage2, M.dark, 2.68, 0.71, 0.26);
    addPart(stage2, rktFrustumGeo(0.7, 0.49, 0.65, 22), M.white, [0, 2.78, 0]);
    cyl(stage2, M.white, 3.98, 0.49, 1.25); cyl(stage2, M.dark, 4.5, 0.5, 0.22);
    const slaG = rktCachedGeo('sat_sla', () => new THREE.LatheGeometry([new THREE.Vector2(0.49, 0), new THREE.Vector2(0.36, 1.15)], 14, 0, Math.PI));
    fairingL.position.y = fairingR.position.y = fairBaseY;
    addPart(fairingR, slaG, M.fair); addPart(fairingL, slaG, M.fair, [0, 0, 0], { rot: [0, Math.PI, 0] });
    stage2.add(fairingL, fairingR);
    cyl(stage2, M.chrome, 6.22, 0.35, 0.86); addPart(stage2, rktFrustumGeo(0.35, 0.1, 0.56, 20), M.white, [0, 6.65, 0]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI * 0.5; addPart(stage2, GEO.cyl, M.white, [Math.cos(a) * 0.08, 7.34, Math.sin(a) * 0.08], { scale: [0.016, 0.5, 0.016], rot: [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18] }); }
    cyl(stage2, M.white, 7.86, 0.055, 0.72); addPart(stage2, rktOgiveGeo(0.06, 0.28, 12), M.red, [0, 8.2, 0]);
  } else if (style === 'falcon') {
    stageSepY = 7.4; fairBaseY = 2.35; totalH = 12.9;
    const r1 = 0.44;
    addPart(stage1, rktBellGeo(0.055, 0.125, 0.38, 14), M.bell);
    flames1.push(rktPlume(stage1, [0, 0.04, 0], 0.28, 3.8, 0xffa43b, 0xfff8de));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(stage1, rktBellGeo(0.045, 0.105, 0.34, 12), M.bell, [Math.cos(a) * 0.28, 0.02, Math.sin(a) * 0.28]);
      if (i % 2 === 0) flames1.push(rktPlume(stage1, [Math.cos(a) * 0.26, 0.04, Math.sin(a) * 0.26], 0.18, 3.1, 0xff9830, 0xfff0c2));
    }
    cyl(stage1, M.dark, 0.56, r1 * 1.03, 0.46); cyl(stage1, M.soot, 1.35, r1 + 0.002, 1.2);
    cyl(stage1, M.white, 4.18, r1, 4.6); cyl(stage1, M.dark, 6.95, r1 + 0.01, 1.02);
    addPart(stage1, GEO.box, M.dark, [r1 * 0.98, 3.6, 0], { scale: [0.06, 5.8, 0.07] });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(); g.rotation.y = i * Math.PI * 0.5;
      addPart(g, GEO.box, M.bell, [0, 6.26, r1 + 0.14], { scale: [0.24, 0.05, 0.28] });
      addPart(g, GEO.box, M.dark, [0, 6.26, r1 + 0.04], { scale: [0.1, 0.14, 0.08] });
      stage1.add(g);
      const a = i * Math.PI * 0.5 + Math.PI * 0.25, mt = new THREE.Group(), leg = new THREE.Group();
      mt.rotation.y = a; leg.position.set(0, 0.62, r1 + 0.03);
      leg.userData = { deployAxis: 'x', stowed: 0, deployed: 2.08, angle: a };
      addPart(leg, rktFrustumGeo(0.14, 0.045, 1.88, 6), M.dark, [0, 0, 0.02], { scale: [1.15, 1, 0.42] });
      addPart(leg, GEO.cyl, M.chrome, [0, 0.92, -0.02], { scale: [0.022, 1.5, 0.022] });
      addPart(leg, GEO.cyl, M.dark, [0, 1.88, 0.02], { scale: [0.11, 0.04, 0.11] });
      mt.add(leg); stage1.add(mt); legs.push(leg);
    }
    addPart(stage2, rktBellGeo(0.08, 0.28, 0.72, 18), M.bell, [0, -0.62, 0]);
    flames2.push(rktPlume(stage2, [0, -0.58, 0], 0.36, 3.0, 0x8fd8ff, 0xf2fbff));
    cyl(stage2, M.white, 1.18, r1, 2.32); cyl(stage2, M.dark, 2.3, r1 + 0.01, 0.14);
    addFairing(0.56, 1.42, 1.48, r1, 0.32, M.blue);
  } else if (style === 'r7') {
    stageSepY = 5.65; fairBaseY = 2.05; totalH = 10.6;
    addPart(stage1, rktBellGeo(0.08, 0.22, 0.42), M.bell);
    flames1.push(rktPlume(stage1, [0, 0.04, 0], 0.3, 3.4, 0xff8c28, 0xfff5d0));
    addPart(stage1, rktFrustumGeo(0.31, 0.44, 4.9, 20), M.olive, [0, 0.4, 0]);
    cyl(stage1, M.white, 3.85, 0.425, 0.78); cyl(stage1, M.orange, 4.95, 0.448, 0.36);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; addPart(stage1, GEO.cyl, M.chrome, [Math.cos(a) * 0.38, 5.42, Math.sin(a) * 0.38], { scale: [0.022, 0.56, 0.022], rot: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2] }); }
    const bGeo = rktCachedGeo('r7_b', () => new THREE.LatheGeometry([
      new THREE.Vector2(0.32, 0), new THREE.Vector2(0.27, 1.4), new THREE.Vector2(0.18, 3.1), new THREE.Vector2(0.09, 4.15), new THREE.Vector2(0.004, 4.45)
    ], 16));
    for (let i = 0; i < 4; i++) {
      const bg = new THREE.Group(); bg.rotation.y = i * Math.PI * 0.5 + Math.PI * 0.25;
      addPart(bg, bGeo, M.olive, [0, 0.36, 0.68], { rot: [-0.075, 0, 0] });
      addPart(bg, GEO.cyl, M.orange, [0, 0.62, 0.66], { scale: [0.322, 0.26, 0.322], rot: [-0.075, 0, 0] });
      addPart(bg, GEO.box, M.orange, [0, 0.68, 1.02], { scale: [0.04, 0.48, 0.28], rot: [0.35, 0, 0] });
      addPart(bg, rktBellGeo(0.07, 0.2, 0.38, 14), M.bell, [0, 0, 0.72]);
      flames1.push(rktPlume(bg, [0, 0.04, 0.72], 0.28, 3.2, 0xff9632, 0xfff5ce));
      stage1.add(bg);
    }
    addPart(stage2, rktBellGeo(0.07, 0.2, 0.46, 14), M.bell, [0, -0.36, 0]);
    flames2.push(rktPlume(stage2, [0, -0.34, 0], 0.28, 2.5, 0x9be2ff, 0xf2fbff));
    cyl(stage2, M.olive, 0.98, 0.42, 1.9); cyl(stage2, M.orange, 1.88, 0.43, 0.18);
    addFairing(0.43, 0.95, 1.32, 0.42, 0.1, M.white, sciFiMat(0xd2dae2, { roughness: 0.32, metalness: 0.45, side: THREE.DoubleSide, env: 0.45 }));
  } else if (style === 'delta') {
    stageSepY = 6.6; fairBaseY = 2.45; totalH = 12.8;
    for (const cx of [-0.96, 0, 0.96]) {
      addPart(stage1, rktBellGeo(0.11, 0.28, 0.56), M.bell, [cx, 0, 0]);
      cyl(stage1, M.dark, 0.72, 0.47, 0.36, cx); cyl(stage1, M.rust, 3.45, 0.46, 5.15, cx); cyl(stage1, M.white, 5.88, 0.468, 0.24, cx);
      if (cx) { addPart(stage1, rktOgiveGeo(0.46, 1.25, 18), M.rust, [cx, 6.0, 0]); for (const sy of [1.4, 5.2]) addPart(stage1, GEO.box, M.dark, [cx * 0.5, sy, 0], { scale: [0.22, 0.12, 0.14] }); }
      flames1.push(rktPlume(stage1, [cx, 0.04, 0], 0.42, 4.1, 0xffd288, 0xd8f4ff));
    }
    cyl(stage1, M.white, 6.32, 0.47, 0.62);
    addPart(stage2, rktBellGeo(0.08, 0.28, 0.68), M.bell, [0, -0.56, 0]);
    flames2.push(rktPlume(stage2, [0, -0.52, 0], 0.38, 3.1, 0x8fd6ff, 0xf2fbff));
    cyl(stage2, M.rust, 0.95, 0.47, 1.65); cyl(stage2, M.white, 2.08, 0.48, 0.68);
    addFairing(0.56, 1.72, 1.58, 0.48, 0.32, M.dark);
  } else {
    const c = {
      ariane: { r1: 0.55, s1H: 5.5, srbX: 1.02, srbR: 0.30, srbH: 6.1, coreM: M.rust,   bandM: M.blue,   s2M: M.white,  fR: 0.62, cCol: 0x82d8ff, s2H: 1.95 },
      lvm3:   { r1: 0.53, s1H: 5.1, srbX: 0.99, srbR: 0.32, srbH: 5.9, coreM: M.white,  bandM: M.orange, s2M: M.white,  fR: 0.61, cCol: 0xff9a38, s2H: 2.05 },
      h2a:    { r1: 0.48, s1H: 5.4, srbX: 0.87, srbR: 0.24, srbH: 4.5, coreM: M.rust,   bandM: M.red,    s2M: M.white,  fR: 0.55, cCol: 0x88dcff, s2H: 2.05 },
      titan:  { r1: 0.44, s1H: 5.2, srbX: 0.90, srbR: 0.29, srbH: 5.7, coreM: M.bronze, bandM: M.red,    s2M: M.chrome, fR: 0.57, cCol: 0xffb86c, s2H: 2.15 }
    }[style];
    stageSepY = Math.round((c.s1H + 0.72) * 100) / 100; fairBaseY = Math.round((c.s2H + 0.1) * 100) / 100;
    totalH = Math.round((stageSepY + fairBaseY + 3.2) * 100) / 100;
    addPart(stage1, rktBellGeo(0.09, 0.25, 0.52), M.bell); flames1.push(rktPlume(stage1, [0, 0.04, 0], 0.34, 3.4, c.cCol, 0xf6fcff));
    cyl(stage1, M.dark, 0.64, c.r1 * 1.02, 0.32); cyl(stage1, c.coreM, 0.78 + c.s1H * 0.5, c.r1, c.s1H);
    cyl(stage1, M.white, 0.78 + c.s1H * 0.62, c.r1 + 0.008, 0.48); cyl(stage1, c.bandM, 0.78 + c.s1H * 0.62, c.r1 + 0.012, 0.14);
    cyl(stage1, M.dark, stageSepY - 0.18, c.r1 + 0.01, 0.38);
    for (const s of [-1, 1]) rktAddSRB(stage1, flames1, s, c.srbX, c.srbR, c.srbH, M.white, M.dark, c.bandM, M.bell, 1.35, Math.min(c.srbH * 0.82, c.s1H - 0.2));
    addPart(stage2, rktBellGeo(0.07, 0.24, 0.56), M.bell, [0, -0.46, 0]); flames2.push(rktPlume(stage2, [0, -0.44, 0], 0.34, 2.8, 0x94dbff, 0xf2fbff));
    cyl(stage2, c.s2M, c.s2H * 0.5, c.r1, c.s2H); cyl(stage2, M.dark, c.s2H - 0.04, c.r1 + 0.01, 0.16);
    addFairing(c.fR, 1.48, 1.42, c.r1, 0.28, c.bandM);
  }
  stage2.position.y = stageSepY;
  const payload = rktBuildPayload(style, M); payload.position.set(0, fairBaseY + 0.15, 0); stage2.add(payload);
  root.userData = { missionId: m.id, style, height: totalH, stageSepY, fairBaseY };
  return { root, stage1, stage2, fairingL, fairingR, payload, flames1, flames2, legs };
}

// --- Cached Lit Concrete Launch Pad Marking Material ------------------------
let _PAD_DECK_MAT = null;
function getPadDeckMat() {
  if (_PAD_DECK_MAT) return _PAD_DECK_MAT;
  const tex = markShared(makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5;
    ctx.fillStyle = '#6f747a'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(40,44,50,0.45)'; ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48); ctx.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250); ctx.stroke(); }
    for (const rr of [92, 152, 212]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
    for (let i = 0; i < 36; i++) { ctx.strokeStyle = i % 2 ? '#22262c' : '#e8b931'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, 128, (i / 36) * Math.PI * 2, ((i + 0.96) / 36) * Math.PI * 2); ctx.stroke(); }
    const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, 95);
    g.addColorStop(0, 'rgba(14,15,18,0.96)'); g.addColorStop(0.55, 'rgba(38,34,30,0.65)'); g.addColorStop(1, 'rgba(38,34,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 95, 0, Math.PI * 2); ctx.fill();
  }));
  _PAD_DECK_MAT = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uLightDir: GLOBAL_LIGHT_DIR, uSkyCol: GLOBAL_SKY_COL, uGroundCol: GLOBAL_GROUND_COL },
    vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uLightDir,uSkyCol,uGroundCol; varying vec2 vUv; varying vec3 vN;
      void main(){ vec3 a=texture2D(uMap,vUv).rgb; float w=max((dot(normalize(vN),normalize(uLightDir))+0.4)/1.4,0.0); gl_FragColor=vec4(a*(mix(uGroundCol,uSkyCol,0.72)*0.55+w*0.92),1.0); }`
  });
  return markShared(_PAD_DECK_MAT);
}

// --- buildLaunchPadScene(spaceport): scenic low-horizon pad complex ---------
function buildLaunchPadScene(spaceport) {
  const sp = typeof spaceport === 'string' ? getSpaceportById(spaceport) : (spaceport || EARTH_SPACEPORTS[0]);
  const group = new THREE.Group(), umbilicalArms = [], holdClamps = [], padLights = [];
  const groundM = sciFiMat(sp.groundCol, { roughness: 0.92, metalness: 0.02, rimStrength: 0.08 });
  const concM = sciFiMat(0x73787e, { roughness: 0.85, metalness: 0.06, rimStrength: 0.1 });
  const darkM = sciFiMat(0x232830, { roughness: 0.56, metalness: 0.62, env: 0.25 });
  const steelM = sciFiMat(0x636e7a, { roughness: 0.42, metalness: 0.72, env: 0.35 });
  const towerM = sciFiMat(sp.towerCol || 0xb83b32, { roughness: 0.46, metalness: 0.42, rimColor: 0xffbfa8, rimStrength: 0.18, env: 0.22 });
  const whiteM = sciFiMat(0xe6ebf0, { roughness: 0.36, metalness: 0.18, env: 0.25 }), hazardM = sciFiMat(0xe8b931, { roughness: 0.4, metalness: 0.2 });

  addPart(group, rktCachedGeo('pad_gnd', () => new THREE.CircleGeometry(300, 48)), groundM, [0, -1.65, 0], { rot: [-Math.PI / 2, 0, 0] });
  addPart(group, GEO.box, sciFiMat(0x5b5d60, { roughness: 0.9 }), [0, -1.58, 52], { scale: [9.5, 0.12, 78] });
  addPart(group, rktCachedGeo('pad_oct', () => new THREE.CylinderGeometry(16.5, 20.5, 1.48, 8)), concM, [0, -0.91, 0], { rot: [0, Math.PI / 8, 0] });
  addPart(group, rktCachedGeo('pad_mk', () => new THREE.CircleGeometry(15.2, 32)), getPadDeckMat(), [0, -0.155, 0], { rot: [-Math.PI / 2, 0, 0] });
  addPart(group, GEO.box, concM, [0, -0.94, 19.5], { scale: [8.4, 0.45, 11.2], rot: [0.13, 0, 0] });
  addPart(group, GEO.box, darkM, [0, -0.86, 0], { scale: [4.2, 1.44, 24.0] });
  addPart(group, GEO.box, steelM, [0, -0.12, 0], { scale: [3.2, 0.14, 1.9], rot: [0.22, 0, 0] });
  addPart(group, rktCachedGeo('pad_ring', () => new THREE.TorusGeometry(2.45, 0.26, 10, 28)), darkM, [0, -0.16, 0], { rot: [Math.PI / 2, 0, 0] });
  addPart(group, rktCachedGeo('pad_mring', () => new THREE.CylinderGeometry(2.15, 2.48, 0.22, 8, 1, true)), steelM, [0, -0.12, 0]);
  for (const s of [-1, 1]) {
    addPart(group, GEO.box, concM, [s * 2.38, -0.1, 0], { scale: [0.56, 0.16, 22.0] });
    addPart(group, GEO.cyl, whiteM, [s * 5.2, 0.08, 2.8], { scale: [0.18, 5.2, 0.18], rot: [0, 0, Math.PI / 2] });
    addPart(group, GEO.cyl, hazardM, [s * 2.65, 0.08, 2.6], { scale: [0.22, 0.4, 0.22], rot: [0.6, 0, s * 0.4] });
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + Math.PI * 0.25, mt = new THREE.Group(), cl = new THREE.Group();
    mt.rotation.y = a; cl.position.set(0, -0.08, 1.55); cl.userData = { restX: 0, releaseX: 0.95, angle: a };
    addPart(cl, GEO.box, darkM, [0, 0.34, 0], { scale: [0.24, 0.72, 0.32] }); addPart(cl, GEO.box, hazardM, [0, 0.62, -0.26], { scale: [0.18, 0.16, 0.48] });
    mt.add(cl); group.add(mt); holdClamps.push(cl);
  }
  // Crimson/grey lattice gantry service tower + 3 hinged retracting umbilical arms
  const tx = -5.8, tz = -1.0, tw = 2.4, tH = 15.8, dy = tH / 7, dLen = Math.hypot(tw, dy), dAng = Math.atan2(tw, dy);
  const tGrp = new THREE.Group(); tGrp.position.set(tx, -0.16, tz);
  for (const cx of [-1.2, 1.2]) for (const cz of [-1.2, 1.2]) addPart(tGrp, GEO.cyl, towerM, [cx, tH * 0.5, cz], { scale: [0.14, tH, 0.14] });
  addPart(tGrp, GEO.box, steelM, [-0.25, tH * 0.5, 0], { scale: [0.78, tH - 0.2, 0.78] });
  for (let lv = 1; lv <= 7; lv++) {
    addPart(tGrp, GEO.box, steelM, [0, lv * dy, 0], { scale: [tw + 0.36, 0.18, tw + 0.36] });
    for (const s of [-1, 1]) for (const fz of [-1.2, 1.2]) addPart(tGrp, GEO.box, towerM, [0, lv * dy - dy * 0.5, fz], { scale: [0.065, dLen, 0.065], rot: [0, 0, s * dAng] });
  }
  addPart(tGrp, GEO.box, hazardM, [0.9, tH + 0.45, 0], { scale: [4.2, 0.28, 0.36] });
  const tb = navLight(0xff3b30, 1.15); tb.position.set(tx - 1.1, tH + 0.85, tz); tb.userData = { kind: 'strobe', phase: 0.2 };
  group.add(tGrp, tb); padLights.push(tb);
  for (let i = 0; i < 3; i++) {
    const len = 3.75 + i * 0.1, arm = new THREE.Group();
    arm.position.set(tx + 1.2, [4.4, 8.2, 11.7][i], tz); arm.userData = { restY: 0, retractY: -1.45, index: i };
    addPart(arm, GEO.box, steelM, [len * 0.5, 0, 0], { scale: [len, 0.22, 0.26] });
    addPart(arm, GEO.box, towerM, [len * 0.5, 0.2, 0], { scale: [len * 0.94, 0.08, 0.32] });
    addPart(arm, GEO.box, i === 2 ? whiteM : darkM, [len, 0.04, 0.52], { scale: [0.36, 0.34, 1.04] });
    group.add(arm); umbilicalArms.push(arm);
  }
  // Twin lightning masts (blinking red strobes), perimeter floods, cryo spheres & VAB
  for (const [mx, mz, ph] of [[14.5, -11.5, 0], [-15.0, 11.0, 0.5]]) {
    addPart(group, rktFrustumGeo(0.55, 0.14, 24.5, 8), steelM, [mx, -1.65, mz]);
    addPart(group, GEO.cyl, whiteM, [mx, 23.6, mz], { scale: [0.05, 2.2, 0.05] }); addPart(group, GEO.torusThin, towerM, [mx, 18.2, mz], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
    const st = navLight(0xff3228, 1.35); st.position.set(mx, 24.8, mz); st.userData = { kind: 'strobe', phase: ph }; group.add(st); padLights.push(st);
  }
  for (const [fx, fz] of [[10.5, 8.8], [-10.5, 8.8], [10.5, -8.8], [-10.5, -8.8]]) {
    addPart(group, GEO.cyl, steelM, [fx, 1.4, fz], { scale: [0.09, 3.2, 0.09] });
    const fl = navLight(0xffe9be, 1.85); fl.position.set(fx, 3.05, fz); fl.userData = { kind: 'flood', phase: 0 }; group.add(fl); padLights.push(fl);
  }
  for (const [sx, sz, sr] of [[17.5, -3.5, 2.3], [22.2, 1.8, 1.85]]) {
    addPart(group, GEO.sphere, whiteM, [sx, sr - 0.9, sz], { scale: sr });
    for (let k = 0; k < 4; k++) addPart(group, GEO.cyl, steelM, [sx + Math.cos(k * Math.PI * 0.5) * sr * 0.72, -0.5, sz + Math.sin(k * Math.PI * 0.5) * sr * 0.72], { scale: [0.14, 2.4, 0.14] });
  }
  const vab = new THREE.Group(); vab.position.set(18, -1.65, 92);
  addPart(vab, GEO.box, sciFiMat(0xd4dce4, { roughness: 0.65 }), [0, 14, 0], { scale: [26, 28, 22] });
  addPart(vab, GEO.box, darkM, [0, 14, -11.1], { scale: [5.5, 25, 0.4] }); addPart(vab, GEO.box, towerM, [-8, 20, -11.1], { scale: [3.2, 4.4, 0.35] });
  group.add(vab);
  // Biome-matched distant horizon scenery
  const waterM = sciFiMat(sp.accentCol, { roughness: 0.18, metalness: 0.58, rimColor: 0x9ce2ff, rimStrength: 0.35, env: 0.75 });
  if (sp.biome === 'coast' || sp.biome === 'island') {
    const span = sp.biome === 'island' ? 320 : 280;
    addPart(group, rktCachedGeo(`sea_${span}`, () => new THREE.PlaneGeometry(span * 2, 220)), waterM, [0, -1.52, -148], { rot: [-Math.PI / 2, 0, 0] });
    if (sp.biome === 'island') {
      addPart(group, rktCachedGeo('sea_e', () => new THREE.PlaneGeometry(200, 420)), waterM, [155, -1.52, 0], { rot: [-Math.PI / 2, 0, 0] });
      const hillM = sciFiMat(0x284e34, { roughness: 0.88 });
      for (const [hx, hz, rx, ry, rz] of [[-78, -58, 36, 16, 28], [-115, 20, 46, 22, 40], [68, -42, 26, 11, 22]]) addPart(group, GEO.sphereLo, hillM, [hx, -2.5, hz], { scale: [rx, ry, rz] });
      addPart(group, GEO.sphere, whiteM, [-78, 12.8, -58], { scale: 2.8 });
    } else addPart(group, GEO.box, sciFiMat(0x9a8f74, { roughness: 0.94 }), [0, -1.42, -39], { scale: [240, 0.85, 8.5] });
  } else if (sp.biome === 'steppe') {
    const mesaM = sciFiMat(0x6e604c, { roughness: 0.92 });
    for (const [mx, mz, r, h] of [[-85, -88, 34, 14], [75, -102, 44, 18], [-125, 18, 38, 12], [112, -18, 30, 10]]) addPart(group, rktFrustumGeo(r, r * 0.62, h, 9), mesaM, [mx, -1.7, mz]);
    addPart(group, GEO.cyl, whiteM, [-42, 1.8, -36], { scale: [1.4, 7.0, 1.4] }); addPart(group, GEO.sphere, whiteM, [-42, 6.2, -36], { scale: 2.6 });
  } else if (sp.biome === 'jungle') {
    const tM1 = sciFiMat(0x1f4729, { roughness: 0.9 }), tM2 = sciFiMat(0x2d5c33, { roughness: 0.88 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2; if (Math.abs(a - Math.PI * 0.5) < 0.35) continue;
      const d = 48 + (i % 3) * 16, s = 7.5 + (i % 4) * 2.8;
      addPart(group, GEO.sphereLo, i % 2 ? tM1 : tM2, [Math.cos(a) * d, s * 0.35 - 1.6, Math.sin(a) * d], { scale: [s * 1.4, s * 0.85, s * 1.3] });
    }
    addPart(group, rktCachedGeo('sea_k', () => new THREE.PlaneGeometry(420, 120)), waterM, [0, -1.52, -185], { rot: [-Math.PI / 2, 0, 0] });
  }
  group.userData = { spaceportId: sp.id, biome: sp.biome };
  return { group, umbilicalArms, holdClamps, padLights };
}
