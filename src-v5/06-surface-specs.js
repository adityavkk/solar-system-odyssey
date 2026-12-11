// ============================================================================
// 06-surface-specs.js — Full 3D Open-World Planetary Surface Exploration Specs
// Walk, jump (with authentic relative gravity), jetpack, and discover real 3D
// geological features & landmarks across ALL 32 Celestial Bodies!
// ============================================================================

// Deterministic 2D value noise for sculpted planetary heightfields
function hash2(ix, iz) {
  let n = ix * 374761393 + iz * 668265263;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm2(x, z, oct = 4) {
  let v = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    v += noise2(x * freq, z * freq) * amp;
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return v / norm;
}

// ============================================================================
// Anisotropic & Parametric Geological SDF Helpers (shared by 06b & 06c)
// ============================================================================
function surfaceCanyonEval(x, z, f) {
  const cx = f.cx !== undefined ? f.cx : f.x;
  const cz = f.cz !== undefined ? f.cz : f.z;
  const dir = f.dir || 0;
  const ca = Math.cos(dir), sa = Math.sin(dir);
  const dx = x - cx, dz = z - cz;
  // along = length axis of chasm, across = perpendicular width axis
  const along = dx * sa + dz * ca;
  const across = dx * ca - dz * sa;
  const halfL = (f.len || 86) * 0.5;
  if (Math.abs(along) > halfL * 1.15) return null;
  const curveAmp = f.curve || 5.8;
  const curveOff = Math.sin(along * 0.068) * curveAmp + Math.cos(along * 0.031) * (curveAmp * 0.36);
  const ac = across - curveOff;
  const endU = clamp(Math.abs(along) / halfL, 0, 1.15);
  const endMask = clamp(1 - Math.pow(Math.min(endU, 1), 3.6), 0, 1);
  const halfW = (f.w || 13.0) * (0.82 + 0.18 * Math.sin(along * 0.13 + 0.9)) * (0.28 + 0.72 * Math.sqrt(endMask));
  const absAc = Math.abs(ac);
  const u = absAc / Math.max(2.2, halfW);
  if (u > 2.2) return null;

  // 3 stepped sedimentary strata benches down the canyon walls
  let depth = 0;
  if (u < 1.0) {
    const t0 = 1 - Math.pow(u, 2.8);
    // Smooth 3-tier staircasing along steep cliff walls
    const bench = Math.sin(t0 * Math.PI * 6.0) * 0.048 * (1 - t0 * 0.35);
    const floorNoise = fbm2(x * 0.12, z * 0.12, 2) * 0.04;
    depth = clamp(t0 + bench + floorNoise, 0, 1.05) * endMask * (f.h || -14.5);
  }
  // Tributary side gullies branching off both walls
  let gully = 0;
  if (u > 0.65 && u < 1.85 && endMask > 0.15) {
    const gWave = Math.pow(Math.max(0, Math.sin(along * 0.24 + (ac > 0 ? 0.8 : -0.7))), 6);
    const gFade = Math.exp(-Math.pow((u - 1.12) * 2.4, 2));
    gully = gWave * gFade * endMask * (f.h || -14.5) * 0.36;
  }
  // Subtle uplifted tectonic rim escarpment lip
  const rim = Math.exp(-Math.pow((u - 1.14) * 4.2, 2)) * endMask * 1.15;
  return { depth: depth + gully, rim, u, along, ac, endMask, gully: Math.abs(gully) };
}

function surfaceLinearEval(x, z, f) {
  const dir = f.dir || 0;
  const ca = Math.cos(dir), sa = Math.sin(dir);
  const dx = x - f.x, dz = z - f.z;
  const along = dx * sa + dz * ca;
  const across = dx * ca - dz * sa;
  const halfL = (f.len || f.r * 2.4) * 0.5;
  const w = f.w || f.r * 0.72;
  if (Math.abs(along) > halfL * 1.35 || Math.abs(across) > w * 2.4) return null;
  const curve = Math.sin(along * 0.085) * (f.curve || 3.2);
  const ac = across - curve;
  const endMask = clamp(1 - Math.pow(clamp(Math.abs(along) / halfL, 0, 1), 2.8), 0, 1);
  return { along, ac, halfL, w, endMask };
}

function surfaceHeartEval(x, z, f) {
  const s = (f.r || 20) * 0.86;
  const nx = (x - f.x) / s;
  const nz = -(z - f.z) / s; // heart lobes toward -z, point toward +z (landing zone)
  const r2 = nx * nx + nz * nz;
  if (r2 > 2.6) return null;
  const q = r2 - 1.0;
  const hv = q * q * q - nx * nx * nz * nz * nz;
  return { hv, nx, nz, r2 };
}

// ============================================================================
// Bespoke Open-World Definitions for ALL 32 Celestial Bodies!
// Each world defines: gravity (scaled playable physics), atmosphere sky colors,
// terrain palette & style ('solid' or 'clouddeck'), skyProp (what looms overhead!),
// weather particles, and 3 walkable real-world 3D geological features!
// ============================================================================
const SURFACE_SPECS = {
  mars: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.5,
    skyTop: 0x8c553b, skyMid: 0xc97b55, skyHoriz: 0xe6a57a, // Bright midday Martian butterscotch-salmon sky!
    fogColor: 0xd99268, fogNear: 68, fogFar: 280,
    groundA: 0xb67e60, groundB: 0x8b5d44, rockCol: 0x704a38,
    skyProp: 'martianMoons', weather: 'dust',
    features: [
      { id: 'olympus', name: 'Olympus Mons', kind: 'volcano', x: -6, z: -60, r: 46, h: 11.8, scarp: 0.85, calderaR: 0.26, shieldWide: true, ringR: 5.2, col: 0x8f432b, glow: 0xff7c40,
        fact: 'Olympus Mons rises 22 km above the Martian plains — nearly three times the height of Mount Everest and as wide as Arizona!' },
      { id: 'valles', name: 'Valles Marineris', kind: 'canyon', x: 33, z: -10, cx: 47, cz: -12, r: 16, h: -14.5, len: 86, w: 13.0, dir: 0.18, curve: 5.5, ringR: 4.8, col: 0x7a2b16, glow: 0x55d8ff,
        fact: 'Valles Marineris is a colossal tectonic canyon system 4,000 km long — wide enough to stretch across the entire United States!' },
      { id: 'jezero', name: 'Jezero Crater Rover Site', kind: 'rover', x: -32, z: -12, r: 15, h: -2.0, ringR: 4.5, col: 0xe8a472, glow: 0x52ff9b,
        fact: 'NASA’s Perseverance rover and Ingenuity helicopter explored Jezero Crater, an ancient river delta where liquid water flowed 3.5 billion years ago!' }
    ]
  },
  venus: {
    mode: 'solid', gravity: 21.0, jumpVel: 10.8,
    skyTop: 0x855014, skyMid: 0xd98f2b, skyHoriz: 0xfad478,
    fogColor: 0xe3a642, fogNear: 48, fogFar: 220,
    groundA: 0x875c3c, groundB: 0x5c3c26, rockCol: 0x6b4730,
    skyProp: 'venusClouds', weather: 'embers',
    features: [
      { id: 'maat', name: 'Maat Mons Volcano', kind: 'volcano', x: 2, z: -40, r: 24, h: 14.5, scarp: 0.80, calderaR: 0.26, lavaGlow: true, ringR: 4.5, col: 0x592b1a, glow: 0xff6b2b,
        fact: 'Maat Mons is Venus’s tallest shield volcano (8 km high)! Radar data from NASA’s Magellan orbiter revealed signs of active lava vents here!' },
      { id: 'maxwell', name: 'Maxwell Montes Peak', kind: 'ridge', x: -34, z: -16, r: 16, h: 13, len: 38, w: 11, dir: 0.55, pyriteFrost: true, ringR: 4.5, col: 0x998772, glow: 0xffe078,
        fact: 'Maxwell Montes rises 11 km high — its freezing mountaintops are coated in shiny metallic frost made of pyrite ("fool’s gold")!' },
      { id: 'aerostat', name: 'Cloud-Deck Aerostat Tether', kind: 'beacon', x: 32, z: -10, r: 10, h: 1, ringR: 4.5, col: 0xf5c869, glow: 0x62f5ff,
        fact: 'While Venus’s surface roasts at 465 °C under crushing pressure, 50 km up in the clouds temperatures are Earth-like — ideal for floating research balloons!' }
    ]
  },
  ceres: {
    mode: 'solid', gravity: 5.5, jumpVel: 9.2, // Authentic tiny dwarf-planet gravity (0.03g) -> epic low-G leaps!
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712,
    fogColor: 0x040712, fogNear: 120, fogFar: 390,
    groundA: 0x8d929c, groundB: 0x676b75, rockCol: 0x767a85,
    skyProp: 'asteroidBeltSky', weather: 'sparkle',
    features: [
      { id: 'occator', name: 'Occator Crater White Salt Spots', kind: 'saltcrater', x: 0, z: -36, r: 19, h: -3.4, saltDome: true, ringR: 4.8, col: 0xf5feff, glow: 0x70f0ff,
        fact: 'Cerealia Facula inside Occator Crater is a dazzling bright white dome of sodium-carbonate salt left behind when salty underground brine erupted and evaporated!' },
      { id: 'ahuna', name: 'Ahuna Mons Cryovolcano', kind: 'icedome', x: 34, z: -14, r: 14, h: 10.5, flatTop: true, ringR: 4.5, col: 0x9fb0c4, glow: 0x80dfff,
        fact: 'Ahuna Mons is a lonely 4-km-tall icy cryovolcano! Instead of hot lava, it erupted thick slushy salty water-ice mud from deep inside Ceres.' },
      { id: 'vinalia', name: 'Vinalia Faculae Brine Vents', kind: 'saltcrater', x: -32, z: -14, r: 13, h: -2.2, ringR: 4.5, col: 0xeafbff, glow: 0x55e2ff,
        fact: 'NASA’s Dawn orbiter mapped shimmering white salt streaks across Vinalia Faculae, proving Ceres still harbors deep pockets of briny liquid beneath its crust!' }
    ]
  },
  moon: {
    mode: 'solid', gravity: 7.2, jumpVel: 9.6, // True 1/6th Lunar low-G bounce!
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712,
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xa4a9b2, groundB: 0x595e68, rockCol: 0x6c717a,
    skyProp: 'earthRise', weather: 'none',
    features: [
      { id: 'tranquility', name: 'Sea of Tranquility Lander', kind: 'lander', x: -24, z: -20, r: 10, h: 0, ringR: 4.5, col: 0xffc83d, glow: 0xffd24a,
        fact: 'In July 1969, Apollo 11’s gold-foil Lunar Module Eagle landed right here in the Sea of Tranquility — with no wind or rain, the astronauts’ bootprints remain intact!' },
      { id: 'tycho', name: 'Tycho Crater Central Peak', kind: 'craterpeak', x: 4, z: -40, r: 21, h: 9.5, ejecta: true, ringR: 4.8, col: 0xc2c6ce, glow: 0x62f0ff,
        fact: 'Tycho is a dramatic young 85-km crater whose bright powdery ejecta rays stretch over 1,500 km across the Moon’s face!' },
      { id: 'southpole', name: 'South Pole Ice Crater', kind: 'saltcrater', x: 34, z: -12, r: 15, h: -3.6, icePool: true, ringR: 4.5, col: 0xbae8ff, glow: 0x55d8ff,
        fact: 'Deep craters near the Lunar South Pole never see direct sunlight, trapping frozen water ice that future Artemis astronauts will turn into drinking water and rocket fuel!' }
    ]
  },
  mercury: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.5,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x050712,
    fogColor: 0x050712, fogNear: 130, fogFar: 410,
    groundA: 0xb5afa6, groundB: 0x87827a, rockCol: 0x99938b,
    skyProp: 'giantSun', weather: 'none',
    features: [
      { id: 'caloris', name: 'Caloris Basin Crater Rim', kind: 'craterpeak', x: 0, z: -40, r: 23, h: 9.5, multiRing: true, ejecta: true, ringR: 4.8, col: 0xc4beb4, glow: 0xffb830,
        fact: 'Caloris Basin is a 1,550-km wide impact basin ringed by 2-km-tall mountains — the shockwave from its formation even jumbled terrain on the exact opposite side of Mercury!' },
      { id: 'rupes', name: 'Discovery Rupes Tectonic Cliff', kind: 'cliff', x: -34, z: -14, r: 16, h: 9.5, len: 46, w: 12, dir: -0.4, ringR: 4.5, col: 0x9c968e, glow: 0xff9f45,
        fact: 'As Mercury’s gigantic iron core slowly cooled over billions of years, the whole planet shrank by 14 km, buckling its crust into towering cliffs called lobate scarps!' },
      { id: 'polarice', name: 'Shadowed Polar Water Ice', kind: 'saltcrater', x: 34, z: -12, r: 14, h: -3.2, icePool: true, ringR: 4.5, col: 0xc2f2ff, glow: 0x55e2ff,
        fact: 'Even though Mercury’s sunlit equator reaches 430 °C, its 0.03° tilt keeps polar crater floors in eternal shadow at -180 °C — preserving real water ice!' }
    ]
  },
  earth: {
    mode: 'solid', gravity: 22.0, jumpVel: 11.2,
    skyTop: 0x2b7de9, skyMid: 0x5ea9f5, skyHoriz: 0xa9dcff, // Bright sunny blue Earth daylight!
    fogColor: 0x8ec9f5, fogNear: 95, fogFar: 360,
    groundA: 0x5c8c58, groundB: 0x426a44, rockCol: 0x6f7b85,
    skyProp: 'aurora', weather: 'sparkle',
    features: [
      { id: 'aurora_obs', name: 'Aurora Borealis Observatory', kind: 'beacon', x: 0, z: -34, r: 12, h: 3.5, ringR: 4.5, col: 0x52ff9b, glow: 0x52ff9b,
        fact: 'Earth’s strong magnetic field channels charged solar-wind particles toward the poles, exciting oxygen and nitrogen atoms into shimmering green and violet auroras!' },
      { id: 'alpine', name: 'Tectonic Mountain Ridge', kind: 'ridge', x: -36, z: -18, r: 22, h: 16.5, len: 58, w: 16, dir: 0.45, snowCap: true, ringR: 4.8, col: 0x768694, glow: 0xdceeff,
        fact: 'Earth is the only known planet with active plate tectonics — slowly colliding continents to push up dramatic mountain ranges like the Himalayas!' },
      { id: 'oceanbay', name: 'Liquid Ocean Tidepool Bay', kind: 'lake', x: 34, z: -12, r: 25, h: -3.0, ringR: 4.8, col: 0x1ca0dc, glow: 0x55e2ff,
        fact: 'Over 71% of Earth is covered by liquid water oceans — stabilized by our Goldilocks Zone distance from the Sun and stirred into tides by our Moon’s gravity!' }
    ]
  },
  pluto: {
    mode: 'solid', gravity: 6.2, jumpVel: 9.4,
    skyTop: 0x0c1430, skyMid: 0x243b6e, skyHoriz: 0x6b95cc, // Pluto's luminous hazy blue nitrogen sky!
    fogColor: 0x3c5685, fogNear: 80, fogFar: 310,
    groundA: 0xd4b29f, groundB: 0x8f5d4f, rockCol: 0xa37263,
    skyProp: 'charonBig', weather: 'snow',
    features: [
      { id: 'tombaugh', name: 'Tombaugh Regio (Heart Glacier)', kind: 'heartglacier', x: 0, z: -36, r: 22, h: -1.4, ringR: 5.0, col: 0xfbf5ef, glow: 0xffa6d0,
        fact: 'Sputnik Planitia — the left lobe of Pluto’s giant heart-shaped Tombaugh Regio — is a vast convecting glacier of soft frozen nitrogen ice constantly renewing itself!' },
      { id: 'norgay', name: 'Norgay Montes Water-Ice Peaks', kind: 'ridge', x: -34, z: -16, r: 16, h: 13.5, len: 40, w: 11, dir: 0.35, icePeaks: true, ringR: 4.5, col: 0xd4e8fa, glow: 0x80dfff,
        fact: 'At -229 °C on Pluto, ordinary water ice freezes as hard as solid granite — forming jagged 3.5-km-tall mountains named Norgay Montes!' },
      { id: 'wright', name: 'Wright Mons Ice Cryovolcano', kind: 'volcano', x: 34, z: -16, r: 18, h: 10.5, cryo: true, calderaR: 0.36, ringR: 4.5, col: 0xb8a8ad, glow: 0x6ee7ff,
        fact: 'Wright Mons is a massive 4-km-tall ice volcano with a deep summit depression, suggesting Pluto’s interior stayed warm enough to erupt icy slush!' }
    ]
  },
  haumea: {
    mode: 'solid', gravity: 5.8, jumpVel: 9.2,
    skyTop: 0x091329, skyMid: 0x1a305c, skyHoriz: 0x3b5e96,
    fogColor: 0x263f6b, fogNear: 85, fogFar: 320,
    groundA: 0xeef7ff, groundB: 0xc4dcf0, rockCol: 0xd0e4f5,
    skyProp: 'haumeaRingSky', weather: 'sparkle',
    features: [
      { id: 'redspot', name: 'Haumea Dark Red Mineral Spot', kind: 'saltcrater', x: 0, z: -34, r: 17, h: -2.4, ringR: 4.5, col: 0xc45445, glow: 0xff7b66,
        fact: 'Standing out sharply against Haumea’s blindingly white crystalline water-ice crust is a vast dark red iron-rich mineral patch — likely scarred by an ancient impact!' },
      { id: 'iceridge', name: 'Crystalline Water-Ice Spires', kind: 'ridge', x: -34, z: -14, r: 15, h: 11.5, len: 36, w: 10, dir: -0.3, icePeaks: true, ringR: 4.5, col: 0xf0f9ff, glow: 0x70f0ff,
        fact: 'Haumea spins once every 3.9 hours — the fastest rotation of any large world in the Solar System — stretching the dwarf planet into an oval egg!' },
      { id: 'ringwatch', name: 'Ring-Shadow Overlook', kind: 'cliff', x: 32, z: -12, r: 13, h: 6.5, len: 34, w: 10, dir: 0.4, ringR: 4.5, col: 0xb5efff, glow: 0xff74c6,
        fact: 'In 2017, astronomers watching Haumea cross in front of a distant star discovered a crisp 70-km-wide icy ring circling this tiny Kuiper Belt world!' }
    ]
  },
  makemake: {
    mode: 'solid', gravity: 6.0, jumpVel: 9.3,
    skyTop: 0x140d24, skyMid: 0x331f42, skyHoriz: 0x693a42,
    fogColor: 0x452633, fogNear: 80, fogFar: 310,
    groundA: 0xd48361, groundB: 0x9e593e, rockCol: 0xb0684b,
    skyProp: 'mk2Sky', weather: 'snow',
    features: [
      { id: 'methaneplains', name: 'Frozen Methane Snow Plains', kind: 'saltcrater', x: 0, z: -34, r: 18, h: -1.8, ringR: 4.5, col: 0xf7cbb0, glow: 0xff9f45,
        fact: 'Makemake’s surface is blanketed in frozen pellets of methane and ethane snow — baked over eons by cosmic rays into warm reddish-brown organic tholins!' },
      { id: 'tholindunes', name: 'Red Tholin Frost Ridges', kind: 'cliff', x: -34, z: -14, r: 15, h: 9.0, len: 40, w: 11, dir: 0.3, ringR: 4.5, col: 0xc26546, glow: 0xffb36b,
        fact: 'Named after the Rapa Nui creator deity of Easter Island, Makemake orbits 45.8 AU from the Sun and takes 306 Earth years for a single orbit!' },
      { id: 'mk2beacon', name: 'MK 2 Moon Tracker Array', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, ringR: 4.5, col: 0xe69873, glow: 0x55e2ff,
        fact: 'Makemake’s tiny moon MK 2 is as dark as charcoal — reflecting just 4% of sunlight — which kept it hidden until Hubble spotted it in 2016!' }
    ]
  },
  eris: {
    mode: 'solid', gravity: 6.8, jumpVel: 9.6,
    skyTop: 0x060b1c, skyMid: 0x142247, skyHoriz: 0x314a7d,
    fogColor: 0x203257, fogNear: 85, fogFar: 320,
    groundA: 0xf4f9ff, groundB: 0xd0e0f5, rockCol: 0xdeebfa,
    skyProp: 'dysnomiaSky', weather: 'snow',
    features: [
      { id: 'frostridge', name: '96%-Albedo Methane Frost Ridge', kind: 'icedome', x: 0, z: -36, r: 17, h: 12, ringR: 4.5, col: 0xffffff, glow: 0x70f0ff,
        fact: 'Eris is one of the brightest reflective worlds in the Solar System! At 68 AU from the Sun, its thin atmosphere freezes solid and falls as fresh glittering white frost.' },
      { id: 'dysnomia_obs', name: 'Dysnomia Overlook Beacon', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, ringR: 4.5, col: 0xb0ccf5, glow: 0x55e2ff,
        fact: 'Tracking the 16-day orbit of Eris’s moon Dysnomia revealed that Eris is 27% more massive than Pluto — sparking the 2006 definition of "Dwarf Planet"!' },
      { id: 'scattered_glacier', name: 'Scattered Disc Glacier Basin', kind: 'saltcrater', x: -32, z: -14, r: 15, h: -2.5, ringR: 4.5, col: 0xe8f5ff, glow: 0x9be2ff,
        fact: 'Eris travels along a wildly stretched 559-year orbit out in the Scattered Disc — swinging as far as 97 AU from the Sun, where sunlight is 9,400× fainter than on Earth!' }
    ]
  },
  europa: {
    mode: 'solid', gravity: 8.0, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712,
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xebf6ff, groundB: 0xbcdaf2, rockCol: 0xc2e6ff,
    skyProp: 'jupiterBig', weather: 'sparkle',
    features: [
      { id: 'borehole', name: 'Subsurface Ocean Cryobot Drill', kind: 'lake', x: 0, z: -34, r: 16, h: -2.2, cryobot: true, ringR: 4.8, col: 0x38c8ff, glow: 0x62f5ff,
        fact: 'Beneath Europa’s 15–25 km thick frozen water-ice crust lies a global salty liquid ocean containing twice as much water as all of Earth’s oceans combined!' },
      { id: 'lineae', name: 'Reddish Tectonic Lineae Ridges', kind: 'ridge', x: -34, z: -14, r: 16, h: 8.5, len: 46, w: 12, dir: 0.4, doubleRidge: true, ringR: 4.5, col: 0xb87356, glow: 0xffaa80,
        fact: 'Jupiter’s enormous gravity flexes Europa as it orbits, cracking its icy shell into thousands of crisscrossing reddish salt-mineral fractures called lineae!' },
      { id: 'plume', name: 'Active Water-Vapor Ice Geyser', kind: 'icedome', x: 32, z: -12, r: 13, h: 8.5, geyserVent: true, ringR: 4.5, col: 0xf0fbff, glow: 0x55e2ff,
        fact: 'Hubble spotted towering plumes of water vapor erupting 200 km high from Europa — letting future flyby spacecraft sample its hidden ocean without even drilling!' }
    ]
  },
  titan: {
    mode: 'solid', gravity: 8.2, jumpVel: 9.8,
    skyTop: 0x3b1e08, skyMid: 0x7c4314, skyHoriz: 0xb86e28,
    fogColor: 0x8f521e, fogNear: 26, fogFar: 135,
    groundA: 0x9c744c, groundB: 0x6b4c30, rockCol: 0xaabac4,
    skyProp: 'saturnHaze', skyBodyVisibility: 0, opaqueHaze: true, weather: 'rain',
    features: [
      { id: 'kraken', name: 'Kraken Mare Methane Shoreline', kind: 'lake', x: 0, z: -34, r: 21, h: -2.3, methane: true, ringR: 4.8, col: 0x24190c, glow: 0xffc862,
        fact: 'Kraken Mare is a vast liquid methane and ethane sea larger than Earth’s Caspian Sea — complete with calm waves, islands, and misty shorelines at -179 °C!' },
      { id: 'huygens', name: 'Huygens Probe Landing Site', kind: 'lander', x: -30, z: -14, r: 11, h: 0, ringR: 4.5, col: 0xf0ad54, glow: 0xffd24a,
        fact: 'In 2005, the ESA Huygens lander parachuted onto Titan’s riverbed — photographing smooth, rounded pebbles made of water ice frozen as hard as stone!' },
      { id: 'dragonfly', name: 'Dragonfly Rotorcraft Dune Pad', kind: 'beacon', x: 32, z: -12, r: 11, h: 1.5, ringR: 4.5, col: 0x55e2ff, glow: 0x52ff9b,
        fact: 'Titan’s thick nitrogen atmosphere and gentle gravity make flight remarkably easy — NASA’s nuclear octocopter Dragonfly will hop from dune to dune exploring organic chemistry!' }
    ]
  },
  jupiter: {
    mode: 'clouddeck', gravity: 15.0, jumpVel: 10.6,
    skyTop: 0x5c2b14, skyMid: 0xc46b39, skyHoriz: 0xf7cfa0,
    fogColor: 0xc97a49, fogNear: 60, fogFar: 240,
    deckA: 0xd98452, deckB: 0xf5dfc0, accent: 0xffa86b, weather: 'embers',
    features: [
      { id: 'redspot_obs', name: 'Great Red Spot Overlook', kind: 'vortex', x: 0, z: -36, r: 18, h: 0, ringR: 4.8, col: 0xd94826, glow: 0xff7043,
        fact: 'You are hovering above Jupiter’s Great Red Spot — a 430 km/h anticyclonic storm wider than Earth that has raged for over 300 years!' },
      { id: 'metallic_probe', name: 'Metallic Hydrogen Deep Probe', kind: 'beacon', x: 32, z: -14, r: 10, h: 0, ringR: 4.5, col: 0x55d8ff, glow: 0x55e2ff,
        fact: 'Jupiter has no solid ground! Deep beneath these ammonia clouds, crushing pressure squeezes hydrogen into an electrically conducting liquid metal ocean!' },
      { id: 'galilean_deck', name: 'Galilean Moons Telescope Deck', kind: 'spire', x: -32, z: -14, r: 10, h: 7, ringR: 4.5, col: 0xf5dc6e, glow: 0xffd24a,
        fact: 'From Jupiter’s cloud tops, its four giant Galilean moons — volcanic Io, icy Europa, magnetic Ganymede, and cratered Callisto — sweep rapidly across the sky!' }
    ]
  },
  saturn: {
    mode: 'clouddeck', gravity: 13.5, jumpVel: 10.6,
    skyTop: 0x2a274f, skyMid: 0x877256, skyHoriz: 0xf2dda6,
    fogColor: 0xb59f75, fogNear: 65, fogFar: 260,
    deckA: 0xe6cf95, deckB: 0xc9a86b, accent: 0xffe088, skyProp: 'saturnRingsOverhead', weather: 'sparkle',
    features: [
      { id: 'cassini_deck', name: 'Cassini Division Ring Overlook', kind: 'beacon', x: 0, z: -36, r: 12, h: 0, ringR: 4.5, col: 0xffe496, glow: 0xffd24a,
        fact: 'Look up! Saturn’s dazzling rings span 280,000 km across the sky — made of billions of sparkling ice boulders sculpted by tiny shepherd moons into gaps like the Cassini Division!' },
      { id: 'hexagon', name: 'North Pole Hexagon Storm Deck', kind: 'vortex', x: -32, z: -14, r: 13, h: 0, hexStorm: true, ringR: 4.5, col: 0x72c8d9, glow: 0x62f5ff,
        fact: 'Around Saturn’s north pole swirls a bizarre six-sided hexagonal jet stream wider than two Earths — a fluid-dynamics wonder seen nowhere else in the Solar System!' },
      { id: 'enceladus_relay', name: 'Enceladus Ice-Plume Relay', kind: 'icedome', x: 32, z: -14, r: 11, h: 6, geyserVent: true, ringR: 4.5, col: 0xf0f9ff, glow: 0x70f0ff,
        fact: 'Saturn’s snowy moon Enceladus blasts giant geysers of salty water from its south pole, constantly feeding fresh ice crystals right into Saturn’s outer E Ring!' }
    ]
  },
  uranus: {
    mode: 'clouddeck', gravity: 12.5, jumpVel: 10.6,
    skyTop: 0x103c54, skyMid: 0x2e8ca6, skyHoriz: 0x99effa,
    fogColor: 0x5cc4d4, fogNear: 65, fogFar: 260,
    deckA: 0x7ae2f0, deckB: 0x52b8cc, accent: 0x9ef8ff, skyProp: 'uranusVerticalRings', weather: 'snow',
    features: [
      { id: 'tilt_arch', name: '98° Vertical Ring Observation Deck', kind: 'beacon', x: 0, z: -36, r: 12, h: 0, ringR: 4.5, col: 0x9ef8ff, glow: 0x62f5ff,
        fact: 'Because Uranus lies knocked over at a 97.8° tilt, its dark icy rings arch vertically straight over the horizon like cosmic bridges!' },
      { id: 'ice_mantle', name: 'Superionic Ice Mantle Scanner', kind: 'icedome', x: -32, z: -14, r: 12, h: 6, ringR: 4.5, col: 0x6cd0ff, glow: 0x7df0ff,
        fact: 'Unlike gas giants Jupiter and Saturn, most of Uranus’s mass is a hot, dense slushy ocean of water, ammonia, and methane ices swirling beneath its methane clouds!' },
      { id: 'miranda_deck', name: 'Miranda Canyon Relay', kind: 'spire', x: 32, z: -14, r: 10, h: 7, ringR: 4.5, col: 0xd0dae0, glow: 0x9ce8f2,
        fact: 'Uranus’s tiny moon Miranda boasts Verona Rupes — a sheer 20-km-tall icy cliff so high a dropped rock would take 12 full minutes to fall to the bottom!' }
    ]
  },
  neptune: {
    mode: 'clouddeck', gravity: 14.5, jumpVel: 10.6,
    skyTop: 0x0e2066, skyMid: 0x2854c4, skyHoriz: 0x6b9eff,
    fogColor: 0x3562d4, fogNear: 60, fogFar: 250,
    deckA: 0x3b6ef0, deckB: 0x2447ad, accent: 0x80f4ff, weather: 'diamonds',
    features: [
      { id: 'darkspot', name: 'Great Dark Spot Wind Deck', kind: 'vortex', x: 0, z: -36, r: 15, h: 0, ringR: 4.8, col: 0x18349e, glow: 0x6be0ff,
        fact: 'Neptune whips up the fastest winds in the Solar System — supersonic methane gusts howling at 2,100 km/h around churning dark anticyclonic storms!' },
      { id: 'diamond_rain', name: 'Deep Diamond-Rain Collector', kind: 'icedome', x: 32, z: -14, r: 12, h: 6, diamondRain: true, ringR: 4.5, col: 0xc8faff, glow: 0xffffff,
        fact: 'Laboratory laser experiments suggest that deep inside Neptune’s crushing methane interior, carbon atoms squeeze into real sparkling diamonds raining toward the core!' },
      { id: 'triton_deck', name: 'Retrograde Triton Observatory', kind: 'beacon', x: -32, z: -14, r: 11, h: 2, ringR: 4.5, col: 0xe6d6e1, glow: 0xff9ec8,
        fact: 'Neptune’s giant icy moon Triton orbits backwards and erupts dark nitrogen geysers — strong proof it was once a free-roaming Kuiper Belt dwarf planet!' }
    ]
  },
  sun: {
    mode: 'clouddeck', gravity: 12.0, jumpVel: 10.6,
    skyTop: 0x3a1000, skyMid: 0x993005, skyHoriz: 0xd97d22,
    fogColor: 0x993807, fogNear: 58, fogFar: 230,
    deckA: 0xd46a14, deckB: 0xe3a030, accent: 0xffe078, weather: 'embers',
    features: [
      { id: 'corona_arch', name: 'Magnetic Coronal Loop Arch', kind: 'coronalloop', x: 0, z: -36, r: 16, h: 12, ringR: 4.8, col: 0xff7814, glow: 0xffe678,
        fact: 'Towering magnetic arches loop glowing plasma tens of thousands of kilometers above the Sun’s surface — snapping suddenly to trigger brilliant solar flares!' },
      { id: 'parker_shield', name: 'Parker Carbon Heat-Shield Deck', kind: 'beacon', x: -32, z: -14, r: 11, h: 2, ringR: 4.5, col: 0xe6eefc, glow: 0x55e2ff,
        fact: 'NASA’s Parker Solar Probe flies directly through the Sun’s million-degree corona protected by an 11.4-cm carbon-composite heat shield keeping its instruments at room temperature!' },
      { id: 'sunspot_overlook', name: 'Magnetic Sunspot Overlook', kind: 'vortex', x: 32, z: -14, r: 14, h: 0, sunspot: true, ringR: 4.5, col: 0x702200, glow: 0xffaa44,
        fact: 'Sunspots look dark only because intense magnetic fields cool them to ~3,500 °C — still hot enough to glow brighter than an arc welder if seen alone!' }
    ]
  },
  comet: {
    mode: 'solid', gravity: 4.5, jumpVel: 8.8, // Ultra-low comet microgravity!
    skyTop: 0x071026, skyMid: 0x143061, skyHoriz: 0x326ca3,
    fogColor: 0x1c3d69, fogNear: 70, fogFar: 270,
    groundA: 0x626f85, groundB: 0x3e475c, rockCol: 0x7385a1,
    skyProp: 'cometIonSky', weather: 'sparkle',
    features: [
      { id: 'ion_jet', name: 'Active Sublimation Gas Jet', kind: 'icedome', x: 0, z: -34, r: 14, h: 9.5, geyserVent: true, ringR: 4.5, col: 0x78f4ff, glow: 0x55e2ff,
        fact: 'As Halley’s Comet warms near the Sun, frozen water and CO₂ ice turn directly from solid to gas (sublimation), blasting luminous jets straight into space!' },
      { id: 'dust_vent', name: 'Meteor-Shower Dust Vent', kind: 'saltcrater', x: -30, z: -14, r: 13, h: -2.2, ringR: 4.5, col: 0xfff0c2, glow: 0xffd24a,
        fact: 'Tiny dust grains shed from Halley’s Comet linger along its orbit — whenever Earth passes through them, we get the Eta Aquariids and Orionids meteor showers!' },
      { id: 'rosetta_site', name: 'Comet Nucleus Anchoring Beacon', kind: 'lander', x: 30, z: -12, r: 10, h: 0, ringR: 4.5, col: 0x70f0ff, glow: 0x52ff9b,
        fact: 'A comet’s gravity is tens of thousands of times weaker than Earth’s — real comet landers like ESA’s Philae needed ice screws and harpoons just to stay anchored!' }
    ]
  },
  io: {
    mode: 'solid', gravity: 9.2, jumpVel: 10.0,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Jovian space sky
    fogColor: 0x040712, fogNear: 125, fogFar: 400,
    groundA: 0xd9b84a, groundB: 0xa67328, rockCol: 0x6e4722,
    skyProp: 'jupiterSky', weather: 'embers',
    features: [
      { id: 'loki_patera', name: 'Loki Patera Lava Lake', kind: 'lake', x: 33, z: -12, r: 20, h: -2.3, methane: true, ringR: 4.8, col: 0x3b2416, glow: 0xff7c1f,
        fact: 'Loki Patera is the largest active lava lake in the Solar System — a 200-km-wide volcanic depression filled with churning dark basalt crust and glowing molten orange magma rims!' },
      { id: 'pele_plume', name: 'Pele Volcanic Caldera', kind: 'volcano', x: -4, z: -44, r: 26, h: 14.8, scarp: 0.78, calderaR: 0.30, lavaGlow: true, ringR: 4.8, col: 0x6b3a1a, glow: 0xff621a,
        fact: 'Jupiter’s relentless tidal squeezing heats Io’s interior until volcanoes like Pele blast giant umbrella-shaped sulfur plumes 300 km straight into space!' },
      { id: 'boosaule', name: 'Boösaule Montes', kind: 'ridge', x: -36, z: -16, r: 18, h: 16.5, len: 44, w: 12, dir: 0.44, pyriteFrost: true, ringR: 4.6, col: 0x8f6626, glow: 0xffe066,
        fact: 'Rising over 17 km tall — nearly twice the height of Mount Everest — Boösaule Montes is a jagged non-volcanic mountain block thrust upward as Io’s crust compresses under constant resurfacing!' }
    ]
  },
  enceladus: {
    mode: 'solid', gravity: 4.5, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 125, fogFar: 400,
    groundA: 0xeaf4fc, groundB: 0xb8d4e8, rockCol: 0x9fc2db,
    skyProp: 'saturnSky', weather: 'sparkle',
    features: [
      { id: 'baghdad_sulcus', name: 'Baghdad Sulcus Tiger Stripe', kind: 'canyon', x: 33, z: -12, cx: 45, cz: -14, r: 15, h: -12.0, len: 78, w: 11.5, dir: 0.16, curve: 4.8, ringR: 4.8, col: 0x4ba8db, glow: 0x62f0ff,
        fact: 'Baghdad Sulcus is one of four parallel warm "tiger stripe" fractures slashing across Enceladus’s south pole — venting heat and salty ocean spray directly from below the ice shell!' },
      { id: 'damascus_geyser', name: 'Damascus Sulcus Cryo-Geyser', kind: 'icedome', x: 0, z: -38, r: 15, h: 10.0, geyserVent: true, ringR: 4.6, col: 0xf4fbff, glow: 0x70f4ff,
        fact: 'Supersonic jets of water ice and organic molecules erupt from Damascus Sulcus into space, coating Enceladus in dazzling 99%-reflective fresh snow and feeding Saturn’s entire E Ring!' },
      { id: 'samarkand_cliff', name: 'Samarkand Ice Escarpment', kind: 'cliff', x: -35, z: -14, r: 16, h: 10.5, len: 46, w: 12, dir: -0.36, curve: 3.4, icePeaks: true, ringR: 4.5, col: 0xcde6f7, glow: 0x88e8ff,
        fact: 'Samarkand Sulci sweeps across Enceladus in terraced 1-km-high water-ice fault scarps, dividing ancient cratered highlands from smooth, freshly resurfaced frozen plains!' }
    ]
  },
  triton: {
    mode: 'solid', gravity: 5.8, jumpVel: 9.8,
    skyTop: 0x0c132e, skyMid: 0x242f59, skyHoriz: 0x827599, // Faint luminous bluish-pink nitrogen twilight horizon
    fogColor: 0x4e4b69, fogNear: 90, fogFar: 340,
    groundA: 0xd8c2c6, groundB: 0xa88f96, rockCol: 0x8a757e,
    skyProp: 'neptuneSky', weather: 'sparkle',
    features: [
      { id: 'mahilani_geyser', name: 'Mahilani Nitrogen Geyser', kind: 'icedome', x: 0, z: -38, r: 15, h: 9.8, geyserVent: true, ringR: 4.6, col: 0xb09aa6, glow: 0x8ee2ff,
        fact: 'Even at -235 °C, faint sunlight penetrates Triton’s clear nitrogen ice to boil pockets underneath — erupting dark carbon-dusted cryo-geysers 8 km high into winds that smear them into streaks!' },
      { id: 'tuonela_lake', name: 'Tuonela Planitia Cryo-Basin', kind: 'lake', x: 34, z: -12, r: 20, h: -2.4, ringR: 4.8, col: 0x8fb2cf, glow: 0x8ad8ff,
        fact: 'Tuonela Planitia is a vast sunken walled plain flooded long ago by smooth ammonia-water "cryo-lava" — proving Triton’s interior was intensely heated after Neptune captured it from the Kuiper Belt!' },
      { id: 'bubembe_ridge', name: 'Bubembe Cantaloupe Terrain', kind: 'ridge', x: -35, z: -16, r: 17, h: 10.2, len: 44, w: 12, dir: 0.38, curve: 4.8, icePeaks: true, ringR: 4.5, col: 0xc9b1b8, glow: 0xf7b8d4,
        fact: 'Nicknamed "cantaloupe terrain" for its dimpled melon-rind wrinkles, Bubembe Regio formed as rising warm ice blobs (diapirs) slowly overturned Triton’s ancient frozen crust!' }
    ]
  },
  ganymede: {
    mode: 'solid', gravity: 8.6, jumpVel: 10.0,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Jovian space sky
    fogColor: 0x040712, fogNear: 125, fogFar: 400,
    groundA: 0xb5aba0, groundB: 0x7d746b, rockCol: 0x8f857b,
    skyProp: 'jupiterSky', weather: 'none',
    features: [
      { id: 'galileo_regio', name: 'Galileo Regio Furrow Basin', kind: 'craterpeak', x: 0, z: -42, r: 23, h: 10.0, multiRing: true, ejecta: true, ringR: 4.8, col: 0x857b72, glow: 0x8cd8ff,
        fact: 'Larger than the planet Mercury, Ganymede preserves 4-billion-year-old dark clay-dusted crust in Galileo Regio — scarred by concentric multi-ring furrows from a colossal ancient impact!' },
      { id: 'uruk_sulcus', name: 'Uruk Sulcus Grooved Ridge', kind: 'ridge', x: -36, z: -15, r: 17, h: 9.5, len: 48, w: 13, dir: 0.40, doubleRidge: true, ringR: 4.6, col: 0xdce4ec, glow: 0xa8e6ff,
        fact: 'Bright belts of parallel tectonic grooves like Uruk Sulcus stretch thousands of kilometers across Ganymede where fresher, cleaner water ice fractured and faulted upward!' },
      { id: 'ganymede_aurora', name: 'Ganymede Aurora Station', kind: 'beacon', x: 32, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0x8ce8ff, glow: 0x62ffba,
        fact: 'Ganymede is the ONLY moon in the Solar System known to generate its own magnetic field — creating shimmering polar auroras whose subtle wobble helped Hubble confirm a deep salty ocean!' }
    ]
  },
  phobos: {
    mode: 'solid', gravity: 3.6, jumpVel: 10.2, // Ultra-low gravity for epic soaring leaps!
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, // Authentic airless jet-black space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xa89b90, groundB: 0x7a6e64, rockCol: 0x8a7d72,
    skyProp: 'marsSky', weather: 'none',
    features: [
      { id: 'stickney', name: 'Stickney Crater Basin', kind: 'craterpeak', x: -2, z: -42, r: 24, h: 9.2, ejecta: true, ringR: 4.8, col: 0xb0a398, glow: 0xffb870,
        fact: 'At 9 km wide, colossal Stickney Crater covers nearly half the width of Phobos! The ancient impact came remarkably close to shattering Mars’s inner moon completely apart.' },
      { id: 'phobos_monolith', name: 'Phobos Monolith', kind: 'cliff', x: -34, z: -14, r: 14, h: 11.5, len: 30, w: 10, dir: -0.32, curve: 1.4, ringR: 4.5, col: 0x9c8f84, glow: 0xffd084,
        fact: 'Jutting ~85 meters high like a giant rectangular skyscraper near Stickney Crater, the Phobos Monolith is a massive ejecta boulder cast out during an ancient impact — a favorite future lander target!' },
      { id: 'tidal_grooves', name: 'Tidal Stress Grooves', kind: 'canyon', x: 33, z: -10, cx: 44, cz: -12, r: 14, h: -6.5, len: 64, w: 9.8, dir: 0.20, curve: 4.6, ringR: 4.8, col: 0x7c7066, glow: 0x8ad8ff,
        fact: 'Orbiting just 6,000 km above Mars, Phobos is slowly spiraling inward under Mars’s tidal gravity — stretching long shallow linear grooves across its surface (in ~50 million years it may form a ring!).' }
    ]
  },
  vesta: {
    mode: 'solid', gravity: 4.8, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, // Authentic airless jet-black Asteroid Belt sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xc2bcae, groundB: 0x918a7c, rockCol: 0x9e978a,
    skyProp: 'asteroidBeltSky', weather: 'none',
    features: [
      { id: 'rheasilvia', name: 'Rheasilvia Central Peak', kind: 'craterpeak', x: -2, z: -44, r: 25, h: 15.0, multiRing: true, ejecta: true, ringR: 4.8, col: 0xd4cec0, glow: 0xffe082,
        fact: 'Inside Vesta’s 505-km-wide Rheasilvia south-pole basin towers a 22-km central rebound peak rivaling Mars’s Olympus Mons — blasted free rocks even fell to Earth as HED meteorites!' },
      { id: 'divalia_fossae', name: 'Divalia Fossae Trough', kind: 'canyon', x: 34, z: -10, cx: 46, cz: -12, r: 15, h: -10.5, len: 68, w: 11.0, dir: 0.16, curve: 4.4, ringR: 4.8, col: 0x8e8678, glow: 0x70e4ff,
        fact: 'Divalia Fossae is an immense equatorial graben trough 465 km long and wider than the Grand Canyon — cracked open across Vesta’s waist by the shockwave of the Rheasilvia impact!' },
      { id: 'snowman_craters', name: 'Snowman Crater Trio', kind: 'saltcrater', x: -34, z: -14, r: 16, h: -3.2, ringR: 4.6, col: 0xe6e4da, glow: 0x8ee8ff,
        fact: 'NASA’s Dawn orbiter photographed three neatly stacked northern craters — Marcia, Calpurnia, and Minucia — forming a cheerful "Snowman" lined with bright hydrated mineral streaks!' }
    ]
  },
  callisto: {
    mode: 'solid', gravity: 7.8, jumpVel: 9.9,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Jovian space sky
    fogColor: 0x040712, fogNear: 125, fogFar: 400,
    groundA: 0x9b948c, groundB: 0x6b655e, rockCol: 0x7e7870,
    skyProp: 'jupiterSky', weather: 'none',
    features: [
      { id: 'valhalla_basin', name: 'Valhalla Multi-Ring Basin', kind: 'craterpeak', x: -2, z: -46, r: 26, h: 11.5, multiRing: true, ejecta: true, ringR: 4.8, col: 0xb0a9a1, glow: 0x9ee2ff,
        fact: 'Valhalla is the largest multi-ring impact basin in the Solar System — its bright concentric frost ripples spread nearly 3,800 km across Callisto’s ancient 4-billion-year-old crust!' },
      { id: 'asgard_craters', name: 'Asgard Bright Crater Chain', kind: 'saltcrater', x: 34, z: -12, r: 16, h: -3.2, ringR: 4.6, col: 0xe6edf4, glow: 0x7ce6ff,
        fact: 'Asgard Basin and Callisto’s straight crater chains (catenae) formed when Jupiter’s gravity tore apart passing comets — excavating dazzling clean water ice beneath dark dusty rock!' },
      { id: 'gipul_cliff', name: 'Gipul Ice-Capped Spire', kind: 'cliff', x: -36, z: -14, r: 16, h: 9.5, len: 44, w: 12, dir: -0.34, curve: 3.0, icePeaks: true, ringR: 4.5, col: 0xcbd8e6, glow: 0x92e4ff,
        fact: 'Over billions of years, subtle sublimation eroded Callisto’s crater rims into jagged 100-meter-tall ice-capped spires crowned in bright frost above dark powdery slopes!' }
    ]
  },
  mimas: {
    mode: 'solid', gravity: 3.4, jumpVel: 10.3, // Wild ultra-low-G icy moon bounces!
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xd8dfe8, groundB: 0xaab4c2, rockCol: 0xb8c2cf,
    skyProp: 'saturnSky', weather: 'none',
    features: [
      { id: 'herschel_crater', name: 'Herschel Giant Crater', kind: 'craterpeak', x: -4, z: -48, r: 28, h: 14.5, ejecta: true, ringR: 5.0, col: 0xe4ebf5, glow: 0x80e8ff,
        fact: 'Spanning 130 km — one-third of Mimas’s entire diameter — colossal Herschel Crater holds a 6-km-tall central peak and gives Mimas its famous "Death Star" silhouette!' },
      { id: 'oeta_chasma', name: 'Oeta Chasma Ice Trench', kind: 'canyon', x: 33, z: -10, cx: 45, cz: -12, r: 15, h: -10.0, len: 64, w: 10.8, dir: 0.16, curve: 4.2, ringR: 4.8, col: 0x9cb4c9, glow: 0x6ef0ff,
        fact: 'Oeta Chasma slices over 100 km across Mimas’s frozen shell — scientists think seismic shockwaves from the Herschel impact fractured the opposite hemisphere into deep icy trenches!' },
      { id: 'arthurian_plains', name: 'Arthurian Crater Plains', kind: 'saltcrater', x: -36, z: -12, r: 15, h: -2.8, ringR: 4.5, col: 0xeef5fc, glow: 0x8ae8ff,
        fact: 'Mimas’s crisp frosty plains are packed with craters named after King Arthur’s legends — and tiny wobbles measured by Cassini revealed a young liquid ocean hiding deep beneath the ice!' }
    ]
  },
  iapetus: {
    mode: 'solid', gravity: 4.4, jumpVel: 9.9,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xc8c2b8, groundB: 0x5c4f46, rockCol: 0x6d5f54,
    skyProp: 'saturnSky', weather: 'none',
    features: [
      { id: 'equatorial_wall', name: 'Equatorial Mountain Ridge', kind: 'ridge', x: 0, z: -44, r: 22, h: 16.5, len: 72, w: 14, dir: 1.48, curve: 3.2, snowCap: true, ringR: 4.8, col: 0xb8b0a4, glow: 0xf2f7ff,
        fact: 'Rising up to 20 km high and spanning 1,300 km right around Iapetus’s waist, this colossal mountain wall makes the moon look like a giant cosmic walnut — perhaps built by a collapsed ancient ring!' },
      { id: 'cassini_regio', name: 'Cassini Regio Dark Scarp', kind: 'cliff', x: -36, z: -12, r: 16, h: 9.0, len: 46, w: 12, dir: -0.35, curve: 3.0, ringR: 4.5, col: 0x5c4c42, glow: 0xffc482,
        fact: 'Iapetus’s leading face, Cassini Regio, sweeps up dark reddish dust drifting inward from Saturn’s distant moon Phoebe — warming the dark patches until water ice evaporates away!' },
      { id: 'roncevaux_frost', name: 'Roncevaux Bright Frost', kind: 'saltcrater', x: 34, z: -12, r: 16, h: -2.8, icePool: true, ringR: 4.6, col: 0xf0f7ff, glow: 0x86e8ff,
        fact: 'While Cassini Regio stays as dark as charcoal, water vapor migrating off the warm dark side refreezes across Roncevaux Terra as dazzling snow-bright frost — ten times more reflective!' }
    ]
  },
  miranda: {
    mode: 'solid', gravity: 3.6, jumpVel: 10.2, // Epic low-G leaps overlooking the tallest cliff in the Solar System!
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Uranian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xc2d0dc, groundB: 0x8ea0b2, rockCol: 0x9aaec0,
    skyProp: 'uranusSky', weather: 'sparkle',
    features: [
      { id: 'verona_rupes', name: 'Verona Rupes 20-km Cliff', kind: 'canyon', x: 33, z: -10, cx: 46, cz: -12, r: 16, h: -16.5, len: 78, w: 11.8, dir: 0.16, curve: 4.4, ringR: 4.8, col: 0x7aa4bf, glow: 0x7cf5ff,
        fact: 'Plunging roughly 20 km straight down — more than ten times deeper than the Grand Canyon — Verona Rupes is the tallest known cliff in the Solar System! In Miranda’s tiny gravity, a fall takes 12 minutes!' },
      { id: 'inverness_corona', name: 'Inverness Corona Chevron', kind: 'ridge', x: -2, z: -42, r: 18, h: 12.0, len: 52, w: 13, dir: 0.92, curve: 4.5, doubleRidge: true, icePeaks: true, ringR: 4.8, col: 0xd6ecfc, glow: 0x8cf4ff,
        fact: 'Nicknamed the "Chevron," bright striped Inverness Corona is a giant V-shaped tectonic crown punched upward when warm buoyant water-ammonia ice rose beneath Miranda’s ancient crust!' },
      { id: 'elsinore_plateau', name: 'Elsinore Ice Plateau', kind: 'cliff', x: -36, z: -14, r: 15, h: 10.0, len: 42, w: 12, dir: -0.34, curve: 2.8, icePeaks: true, ringR: 4.5, col: 0xbcd6e8, glow: 0x90f0ff,
        fact: 'Elsinore Corona looks like a patchwork quilt of parallel icy ridges and faulted plateaus — evidence that intense tidal flexing once resurfaced tiny Miranda like a jigsaw puzzle!' }
    ]
  },
  charon: {
    mode: 'solid', gravity: 4.9, jumpVel: 9.8,
    skyTop: 0x090f22, skyMid: 0x1c2642, skyHoriz: 0x5c5b70, // Crisp starry Kuiper sky lifted by warm-cool Pluto-shine
    fogColor: 0x3b3d52, fogNear: 98, fogFar: 370,
    groundA: 0xb6b2b0, groundB: 0x867c79, rockCol: 0x918886,
    skyProp: 'plutoSky', weather: 'none',
    features: [
      { id: 'serenity_chasma', name: 'Serenity Chasma Super-Canyon', kind: 'canyon', x: 33, z: -10, cx: 46, cz: -12, r: 16, h: -14.0, len: 78, w: 11.8, dir: 0.16, curve: 4.6, ringR: 4.8, col: 0x877b78, glow: 0x7ae8ff,
        fact: 'Part of a 1,800-km-long equatorial canyon belt up to 7.5 km deep, Serenity Chasma ripped open when Charon’s ancient subsurface water ocean froze solid and expanded!' },
      { id: 'mordor_macula', name: 'Mordor Macula Red Pole', kind: 'saltcrater', x: -2, z: -40, r: 18, h: -2.8, ringR: 4.8, col: 0x8c4232, glow: 0xff8a65,
        fact: 'Charon’s dark crimson north pole, Mordor Macula, is painted by methane gas escaping Pluto’s thin atmosphere — frozen onto Charon’s winter pole and baked red by ultraviolet sunlight!' },
      { id: 'kubrick_mons', name: 'Kubrick Mons Moat Peak', kind: 'icedome', x: -35, z: -14, r: 15, h: 11.5, flatTop: true, ringR: 4.6, col: 0xc2bcb9, glow: 0xa6e0ff,
        fact: 'NASA’s New Horizons spotted Kubrick Mons standing like a mysterious 4-km-tall icy mountain castle inside its own sunken moat — likely forged by dense cryovolcanic ice erupting onto Vulcan Planitia!' }
    ]
  },
  quaoar: {
    mode: 'solid', gravity: 4.6, jumpVel: 9.8,
    skyTop: 0x0b1026, skyMid: 0x22264a, skyHoriz: 0x6b586e, // Luminous dusty rose-indigo Kuiper twilight
    fogColor: 0x453a4f, fogNear: 98, fogFar: 365,
    groundA: 0xb88e7c, groundB: 0x876254, rockCol: 0x967062,
    skyProp: 'kuiperRingSky', weather: 'sparkle',
    features: [
      { id: 'roche_overlook', name: 'Beyond-Roche Ring Overlook', kind: 'cliff', x: -35, z: -14, r: 15, h: 10.0, len: 44, w: 12, dir: -0.32, curve: 3.0, ringR: 4.6, col: 0xc49c8c, glow: 0x9ceeff,
        fact: 'In 2023, astronomers discovered an icy ring circling Quaoar at over 7 planetary radii — far outside the classical Roche limit where textbooks predicted ring particles should clump into a moon!' },
      { id: 'quaoar_cryo', name: 'Crystalline Ice Volcano', kind: 'volcano', x: -2, z: -42, r: 19, h: 11.5, cryo: true, calderaR: 0.34, ringR: 4.8, col: 0xd0d8e4, glow: 0x78eeff,
        fact: 'At -230 °C, Quaoar’s surface surprisingly contains crystalline water ice and ammonia hydrate — hints that past impacts or gentle cryovolcanism warmed fresh slush onto its dusty rose plains!' },
      { id: 'weywot_beacon', name: 'Weywot Moon Relay', kind: 'beacon', x: 32, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0xdcb4a2, glow: 0x6ae8ff,
        fact: 'Quaoar’s 170-km-wide moon Weywot orbits once every 12.4 days — named after the sky-god son of Quaoar in Tongva mythology, and its gravity helps track Quaoar’s unusually dense rocky core!' }
    ]
  },
  gonggong: {
    mode: 'solid', gravity: 5.0, jumpVel: 9.8,
    skyTop: 0x0b0e24, skyMid: 0x241d3f, skyHoriz: 0x6e4756, // Deep starry twilight with soft plum-rose horizon bounce
    fogColor: 0x47303e, fogNear: 98, fogFar: 365,
    groundA: 0xb46958, groundB: 0x80463a, rockCol: 0x8f5346,
    skyProp: 'oortSky', weather: 'sparkle',
    features: [
      { id: 'gonggong_ridge', name: 'Red Methane Frost Ridge', kind: 'ridge', x: -35, z: -15, r: 17, h: 12.5, len: 48, w: 12, dir: 0.36, curve: 3.4, ringR: 4.6, col: 0xc97b68, glow: 0xffb38a,
        fact: 'Gonggong is one of the reddest large worlds in the Kuiper Belt — cosmic rays slowly cook its thin blankets of frozen methane frost into rich ruby-terracotta organic tholins!' },
      { id: 'gonggong_basin', name: 'Scattered Disc Basin', kind: 'craterpeak', x: -2, z: -43, r: 22, h: 10.5, multiRing: true, ringR: 4.8, col: 0xc47e6c, glow: 0xffc09c,
        fact: 'Swinging along a stretched 554-year orbit from 34 to 101 AU in a 3:10 resonance with Neptune, 1,230-km-wide Gonggong is the fifth-largest known dwarf planet candidate beyond Neptune!' },
      { id: 'xiangliu_array', name: 'Xiangliu Tracker Array', kind: 'beacon', x: 32, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0xdda090, glow: 0x72e8ff,
        fact: 'Spotted in Hubble images, Gonggong’s small moon Xiangliu circles once every 25 days — likely blasted free in a giant ancient collision that also slowed Gonggong’s spin to 22.4 hours!' }
    ]
  },
  sedna: {
    mode: 'solid', gravity: 5.2, jumpVel: 9.8,
    skyTop: 0x0a0d26, skyMid: 0x261c47, skyHoriz: 0x7a4e6e, // Deep starry indigo sky w/ luminous soft violet-rose horizon glow
    fogColor: 0x4d344f, fogNear: 98, fogFar: 365,
    groundA: 0xb56252, groundB: 0x7c3e34, rockCol: 0x8e4b40,
    skyProp: 'oortSky', weather: 'sparkle',
    features: [
      { id: 'sedna_tholin', name: 'Crimson Tholin Highlands', kind: 'ridge', x: -2, z: -43, r: 18, h: 13.0, len: 50, w: 13, dir: 1.25, curve: 3.8, ringR: 4.8, col: 0xc7705e, glow: 0xffa694,
        fact: 'Nearly as red as Mars, Sedna’s ancient highlands have baked under galactic cosmic rays for billions of years out in the lonely inner Oort Cloud — forming deep crimson organic tholin ridges!' },
      { id: 'sedna_nitrogen', name: 'Frozen Nitrogen Basin', kind: 'lake', x: 34, z: -12, r: 20, h: -2.4, ringR: 4.8, col: 0x92bcd8, glow: 0xa8e0ff,
        fact: 'At around -240 to -261 °C, infrared telescopes detected hints of frozen nitrogen and methane ice pooling inside Sedna’s cold basins — staying solid except briefly near its 76 AU closest approach!' },
      { id: 'oort_beacon', name: 'Inner Oort Frontier Beacon', kind: 'beacon', x: -33, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0xd9a8c8, glow: 0x8ce8ff,
        fact: 'Sedna follows an astonishing 11,400-year orbit reaching 937 AU from the Sun! Last time it stood near its 2076 perihelion, Earth’s Ice Age was ending — from here the Sun looks like a blazing star!' }
    ]
  },
  deimos: {
    mode: 'solid', gravity: 3.1, jumpVel: 10.4, // Ultra-low outer-Martian moon microgravity for soaring leaps!
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, // Authentic airless jet-black space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xc8baab, groundB: 0x988b7d, rockCol: 0xa89b8d,
    skyProp: 'marsSky', weather: 'none',
    features: [
      { id: 'swift_crater', name: 'Swift Dust-Filled Crater', kind: 'craterpeak', x: -2, z: -42, r: 22, h: 6.2, ringR: 4.8, col: 0xd4c7b8, glow: 0xffc684,
        fact: 'Swift Crater is a 3-kilometer-wide basin softened by a thick blanket of fine dust! Named after author Jonathan Swift — who imagined two Martian moons 150 years before their discovery — its slopes stay smooth and rounded.' },
      { id: 'voltaire_basin', name: 'Voltaire Regolith Basin', kind: 'saltcrater', x: -35, z: -14, r: 17, h: -2.2, ringR: 4.6, col: 0xe0d5c8, glow: 0x9ee6ff,
        fact: 'Voltaire Crater sits buried beneath tens of meters of bright, powdery regolith drifting across Deimos! Named for the French writer who also guessed Mars had two moons, it shows far softer rims than craters on Phobos.' },
      { id: 'mars_eclipse_ridge', name: 'Mars-Rise Overlook Ridge', kind: 'ridge', x: 34, z: -12, r: 16, h: 9.2, len: 42, w: 13, dir: -0.32, curve: 3.0, ringR: 4.6, col: 0xc2b3a3, glow: 0xffa870,
        fact: 'Because Deimos is tidally locked to Mars, Mars hangs frozen over this quiet ridge at twenty times the width of Earth’s full Moon! In Deimos’s feather-light gravity, a vigorous jump could lift you higher than a skyscraper.' }
    ]
  },
  pallas: {
    mode: 'solid', gravity: 4.6, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02040b, skyHoriz: 0x040712, // Authentic airless jet-black Main Belt space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xb6b9c2, groundB: 0x828691, rockCol: 0x9599a4,
    skyProp: 'beltSky', weather: 'none',
    features: [
      { id: 'pallas_golfball', name: '“Golf-Ball” Crater Plains', kind: 'craterpeak', x: -2, z: -44, r: 24, h: 10.5, multiRing: true, ejecta: true, ringR: 4.8, col: 0xc8ccd6, glow: 0x8ce8ff,
        fact: 'Steeply tilted at 35 degrees to the Solar System, 2 Pallas plunges repeatedly through the Asteroid Belt at blistering speed! That wild cosmic hailstorm hammered its silver-slate surface into a densely dimpled "golf-ball" of overlapping craters.' },
      { id: 'pallas_family_basin', name: 'Collisional Family Scar', kind: 'canyon', x: 33, z: -10, cx: 45.5, cz: -12, r: 15, h: -11.5, len: 68, w: 10.8, dir: 0.16, curve: 4.2, ringR: 4.8, col: 0x8d919e, glow: 0x70e8ff,
        fact: 'Long ago, a giant collision carved a 400-kilometer equatorial basin right out of Pallas, blasting a whole family of sibling asteroids into space! Some rocky fragments even spawned the yearly Geminid meteor shower seen from Earth.' },
      { id: 'hydrated_clay_scarp', name: 'Silicate-Salt Escarpment', kind: 'cliff', x: -35, z: -14, r: 16, h: 10.0, len: 46, w: 12, dir: -0.34, curve: 3.0, ringR: 4.6, col: 0xd0d6e0, glow: 0xffe094,
        fact: 'Bright veins along Pallas’s faulted scarps expose hydrated clay minerals and sparkling salty deposits! At 512 km wide, Pallas is the third-largest body in the Asteroid Belt and holds water locked inside ancient rock.' }
    ]
  },
  tethys: {
    mode: 'solid', gravity: 4.2, jumpVel: 10.0, // Pure water-ice low-G moon
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xeef5fc, groundB: 0xc2d5e8, rockCol: 0xd2e2f0,
    skyProp: 'saturnSky', weather: 'sparkle',
    features: [
      { id: 'odysseus_crater', name: 'Odysseus Giant Basin', kind: 'craterpeak', x: -3, z: -46, r: 27, h: 12.0, multiRing: true, ejecta: true, ringR: 5.0, col: 0xf4f9ff, glow: 0x80eeff,
        fact: 'Odysseus Crater spans 450 kilometers — over two-fifths the entire diameter of Tethys! Over billions of years, Tethys’s pure water-ice shell slowly sagged to flatten the giant basin’s floor and central peak cluster.' },
      { id: 'ithaca_chasma', name: 'Ithaca Chasma Great Rift', kind: 'canyon', x: 33, z: -10, cx: 46, cz: -12, r: 16, h: -13.5, len: 78, w: 11.6, dir: 0.16, curve: 4.4, ringR: 4.8, col: 0x9ec4e0, glow: 0x70f2ff,
        fact: 'Ithaca Chasma is a colossal frozen canyon stretching 2,000 kilometers — three-quarters of the way around Tethys! Up to 5 km deep, this grand tectonic rift tore open as an ancient subsurface ocean froze and expanded.' },
      { id: 'red_arcs_plains', name: 'Mysterious Red Arc Streaks', kind: 'ridge', x: -35, z: -14, r: 16, h: 8.8, len: 46, w: 12, dir: 0.36, curve: 3.4, doubleRidge: true, ringR: 4.6, col: 0xd99a8e, glow: 0xffa696,
        fact: 'NASA’s Cassini orbiter spotted puzzling narrow reddish arcs sweeping hundreds of kilometers across Tethys’s bright ivory plains! Scientists think they may be young fractures stained by rusty ice or dust drifting in Saturn’s rings.' }
    ]
  },
  dione: {
    mode: 'solid', gravity: 4.7, jumpVel: 9.9,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xe2eaf2, groundB: 0xaab8c8, rockCol: 0xbecad6,
    skyProp: 'saturnSky', weather: 'sparkle',
    features: [
      { id: 'eurotas_chasmata', name: 'Eurotas Wispy Ice Cliffs', kind: 'cliff', x: -35, z: -14, r: 17, h: 12.5, len: 50, w: 12.5, dir: -0.34, curve: 3.2, icePeaks: true, ringR: 4.8, col: 0xf2f8ff, glow: 0x8cf2ff,
        fact: 'Eurotas Chasmata gleams with vertical water-ice fault cliffs hundreds of meters tall slicing across Dione’s trailing face! Earlier telescopes thought these luminous lines were frost wisps until Cassini revealed sheer tectonic canyons.' },
      { id: 'evander_basin', name: 'Evander Cryo-Crater', kind: 'craterpeak', x: -2, z: -44, r: 24, h: 11.0, multiRing: true, ejecta: true, ringR: 4.8, col: 0xd8e4f0, glow: 0x80e6ff,
        fact: 'At 350 kilometers wide, Evander is the largest impact basin on Dione, sculpted into thick frozen water ice over a dense rocky core! Its crisp stepped rim preserves hints of ancient flexing from Saturn’s gravity.' },
      { id: 'dione_oxygen_beacon', name: 'Faint Oxygen Exosphere Probe', kind: 'beacon', x: 33, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0xd8f0ff, glow: 0x62f5ff,
        fact: 'Cassini discovered an ultra-thin oxygen exosphere clinging to Dione — roughly as tenuous as Earth’s air 480 km above the ground! Energetic particles trapped in Saturn’s magnetic belt knock oxygen molecules straight out of the ice.' }
    ]
  },
  rhea: {
    mode: 'solid', gravity: 5.0, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Saturnian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xdce0e6, groundB: 0xa4aab4, rockCol: 0xb6bcc6,
    skyProp: 'saturnSky', weather: 'none',
    features: [
      { id: 'tirawa_basin', name: 'Tirawa Multi-Ring Basin', kind: 'craterpeak', x: -2, z: -45, r: 25, h: 11.8, multiRing: true, ejecta: true, ringR: 4.8, col: 0xe4e8ee, glow: 0x98e6ff,
        fact: 'Tirawa is an ancient 360-kilometer impact basin scarred across Rhea, Saturn’s second-largest moon! Packed with younger overlapping craters, its bright dirty-snow crust is about three-quarters water ice and one-quarter rock.' },
      { id: 'inktomi_splat', name: 'Inktomi Fresh Blue-Ice Ray Crater', kind: 'saltcrater', x: -35, z: -14, r: 17, h: -3.2, icePool: true, ringR: 4.6, col: 0xd2f4ff, glow: 0x62f0ff,
        fact: 'Nicknamed "The Splat," young 47-kilometer Inktomi Crater blasted dazzling fresh blue-white water ice straight across Rhea’s dusty plains! Because its bright rays haven’t faded yet, Inktomi is one of the newest major craters in the Saturn system.' },
      { id: 'kumlai_chasmata', name: 'Wispy Fracture Canyons', kind: 'canyon', x: 33, z: -10, cx: 45.5, cz: -12, r: 15, h: -11.8, len: 72, w: 11.2, dir: 0.17, curve: 4.2, ringR: 4.8, col: 0xb4c2d0, glow: 0x7ceeff,
        fact: 'Bright wispy fracture canyons carve across Rhea’s trailing hemisphere where ancient geologic stresses cracked open clean subsurface ice! Cassini also tasted trace oxygen and carbon dioxide clinging softly above these icy walls.' }
    ]
  },
  chariklo: {
    mode: 'solid', gravity: 3.3, jumpVel: 10.3, // Ultra-low Centaur gravity beneath twin icy rings!
    skyTop: 0x090e26, skyMid: 0x1b244c, skyHoriz: 0x56648a, // Deep indigo Centaur sky lifted by twin-ring ice bounce
    fogColor: 0x384260, fogNear: 100, fogFar: 375,
    groundA: 0x96857d, groundB: 0x6a5c56, rockCol: 0x8f99a8,
    skyProp: 'charikloRingSky', weather: 'sparkle',
    features: [
      { id: 'oiapoque_overlook', name: 'Twin-Ring Horizon Overlook', kind: 'cliff', x: -35, z: -14, r: 16, h: 10.5, len: 46, w: 12, dir: -0.34, curve: 2.8, icePeaks: true, ringR: 4.8, col: 0xb4c8de, glow: 0x88f2ff,
        fact: 'Discovered in 2013 during a star eclipse, 10199 Chariklo was the very first asteroid or Centaur ever found wearing rings! Look skyward to see its razor-sharp twin icy bands, Oiapoque and Chuí, separated by a crisp 9-kilometer dark gap.' },
      { id: 'centaur_ice_vent', name: 'Buried Water-Ice Cryo-Dome', kind: 'icedome', x: -2, z: -42, r: 16, h: 10.2, geyserVent: true, ringR: 4.8, col: 0xd4eaf8, glow: 0x74f0ff,
        fact: 'Beneath Chariklo’s dark carbon-rich chocolate-slate dust lies frozen water ice revealed by the James Webb Space Telescope! Wandering between Saturn and Uranus, this 250-kilometer Centaur links icy Kuiper Belt worlds to active comets.' },
      { id: 'chariklo_shepherd_beacon', name: 'Ring-Arc Laser Relay', kind: 'beacon', x: 33, z: -12, r: 11, h: 2.0, ringR: 4.5, col: 0xc2d8ee, glow: 0x6ef2ff,
        fact: 'Astronomers suspect tiny kilometer-sized shepherd moons keep Chariklo’s narrow 7-kilometer and 3-kilometer rings from spreading apart! This laser relay sweeps the twin arcs for subtle waves sculpted by hidden moonlets.' }
    ]
  },
  ariel: {
    mode: 'solid', gravity: 4.8, jumpVel: 9.9,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Uranian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xdcebf2, groundB: 0xa4bccb, rockCol: 0xb4cad8,
    skyProp: 'uranusSky', weather: 'sparkle',
    features: [
      { id: 'kachina_chasmata', name: 'Kachina Chasmata Rift', kind: 'canyon', x: 33, z: -10, cx: 46, cz: -12, r: 16, h: -13.2, len: 76, w: 11.5, dir: 0.16, curve: 4.4, ringR: 4.8, col: 0x8eb8cf, glow: 0x74f5ff,
        fact: 'Kachina Chasmata is Ariel’s longest canyon system, slashing 620 kilometers across the bright, youthful moon! Its broad terraced walls drop several kilometers to smooth valley floors flooded by past icy eruptions.' },
      { id: 'kewpie_plains', name: 'Smooth Cryolava Valley', kind: 'icedome', x: -2, z: -42, r: 16, h: 9.6, flatTop: true, ringR: 4.8, col: 0xe6f4fa, glow: 0x88f4ff,
        fact: 'Ariel is the brightest and geologically youngest of Uranus’s five major moons! Broad sinuous valleys like Kewpie Chasma were resurfaced by thick, slushy flows of water, ammonia, and carbon-dioxide ice rising from below.' },
      { id: 'yangoor_crater', name: 'Yangoor Bright Frost Crater', kind: 'saltcrater', x: -35, z: -14, r: 17, h: -3.0, icePool: true, ringR: 4.6, col: 0xf0fbff, glow: 0x70f4ff,
        fact: 'At 78 kilometers wide, Yangoor is the largest named crater mapped on Ariel by Voyager 2 in 1986! Its bright powdery rim exposes crisp water ice and frozen dry ice (CO₂) excavated from deep beneath the plains.' }
    ]
  },
  oberon: {
    mode: 'solid', gravity: 5.4, jumpVel: 9.8,
    skyTop: 0x010308, skyMid: 0x02050d, skyHoriz: 0x040712, // Authentic airless jet-black Uranian space sky
    fogColor: 0x040712, fogNear: 130, fogFar: 410,
    groundA: 0xc2b2b0, groundB: 0x8a7b79, rockCol: 0x9b8c8a,
    skyProp: 'uranusSky', weather: 'none',
    features: [
      { id: 'hamlet_crater', name: 'Hamlet Dark-Floored Crater', kind: 'saltcrater', x: -2, z: -43, r: 22, h: -3.4, ringR: 4.8, col: 0x4b4244, glow: 0xffb8a6,
        fact: 'Spanning 206 kilometers, Hamlet Crater is Oberon’s grandest landmark — ringed by bright icy ejecta rays yet floored with mysterious dark charcoal material! Scientists think dirty, carbon-rich icy slush flooded up into its basin long ago.' },
      { id: 'mommur_chasma', name: 'Mommur Fault Chasm', kind: 'canyon', x: 33, z: -10, cx: 46, cz: -12, r: 16, h: -13.0, len: 74, w: 11.4, dir: 0.16, curve: 4.4, ringR: 4.8, col: 0x7a6c6e, glow: 0x8ce8ff,
        fact: 'Mommur Chasma cuts over 500 kilometers across Oberon’s ancient, heavily cratered rose-grey crust! Named after the enchanted forest king’s home in Shakespearean folklore, this deep fault opened as Oberon’s frozen interior expanded.' },
      { id: 'oberon_limb_peak', name: '11-km Limb Mountain Spire', kind: 'ridge', x: -35, z: -15, r: 18, h: 15.5, len: 46, w: 13, dir: 0.38, curve: 3.0, snowCap: true, ringR: 4.8, col: 0xc8baba, glow: 0xffd0c2,
        fact: 'During its brief 1986 flyby, Voyager 2 caught a towering 11-kilometer mountain poking straight off Oberon’s edge — taller than Mount Everest! It is likely the giant central rebound peak of an enormous hidden impact basin.' }
    ]
  },

  // ==========================================================================
  // Bespoke Landable Exoplanet Worlds (v12.0 — Galaxy Explorer Landable Worlds)
  // Canonical IDs shared 100% across 06-surface-specs.js, planets/exoplanets.js,
  // 13-v5-galaxy.js, and window.__cosmicGame.landOnExoplanet(exoId)!
  // ==========================================================================
  exo_trappist1e: {
    mode: 'solid', gravity: 19.5, jumpVel: 10.8, isExoplanet: true,
    skyTop: 0x14081d, skyMid: 0x5c1c30, skyHoriz: 0xd45a44, // Perpetual crimson-violet M-dwarf twilight!
    fogColor: 0x7a2b34, fogNear: 68, fogFar: 300,
    groundA: 0x4b5c6e, groundB: 0x2b3a4a, rockCol: 0x3b4858,
    skyProp: 'exoTrappist1eSky', weather: 'sparkle',
    features: [
      { id: 't1e_archipelago_bay', name: 'Twilight Archipelago Lagoon', kind: 'lake', x: 0, z: -34, r: 22, h: -2.6, ringR: 5.0, col: 0x166b85, glow: 0x5ef2e6,
        fact: 'TRAPPIST-1e orbits in the sweet spot of its ultra-cool red dwarf’s habitable zone — where a temperate liquid ocean can pool across volcanic island archipelagos beneath perpetual twilight!' },
      { id: 't1e_basalt_atoll', name: 'Eyeball-Ocean Basalt Spire', kind: 'ridge', x: -34, z: -14, r: 17, h: 13.5, len: 44, w: 12, dir: 0.42, ringR: 4.8, col: 0x45586b, glow: 0xff8a65,
        fact: 'Because TRAPPIST-1e is tidally locked with a 6.1-day year, warm winds flow continuously from the sunlit ocean sea toward icy nightside glaciers, sculpting dramatic basalt sea-stacks!' },
      { id: 't1e_resonance_beacon', name: '7-World Resonance Observatory', kind: 'beacon', x: 32, z: -12, r: 11, h: 2.5, ringR: 4.6, col: 0xff7b66, glow: 0x6ef2ff,
        fact: 'All seven Earth-sized TRAPPIST-1 worlds pack inside Mercury’s orbit in a musical resonance chain — from here, sibling planets d, f, and g loom across the sky bigger than Earth’s full Moon!' }
    ]
  },
  exo_proxima_b: {
    mode: 'solid', gravity: 21.5, jumpVel: 11.0, isExoplanet: true,
    skyTop: 0x0b0418, skyMid: 0x3b0e2e, skyHoriz: 0xa82e3e, // Tidally locked crimson-aurora terminator sky!
    fogColor: 0x58182b, fogNear: 68, fogFar: 295,
    groundA: 0x593a47, groundB: 0x2d1c2e, rockCol: 0x45283a,
    skyProp: 'exoProximaBSky', weather: 'sparkle',
    features: [
      { id: 'proxb_terminator_ridge', name: 'Terminator Twilight Divide', kind: 'ridge', x: 0, z: -38, r: 18, h: 14.0, len: 50, w: 13, dir: 0.14, ringR: 4.8, col: 0x6e3a54, glow: 0xff5286,
        fact: 'Just 4.24 light-years away, Proxima Centauri b is the closest known exoplanet to Earth! Along this narrow terminator ring between endless day and night, temperatures stay mild enough for liquid water.' },
      { id: 'proxb_aurora_spire', name: 'Superflare Magneto-Spire', kind: 'spire', x: -34, z: -14, r: 14, h: 12.5, ringR: 4.6, col: 0x8b4675, glow: 0xd966ff,
        fact: 'Proxima Centauri unleashes fierce magnetic superflares that sweep charged plasma across Proxima b — painting its twilight skies with blazing crimson, violet, and magenta auroral ribbons!' },
      { id: 'proxb_glacier_chasm', name: 'Nightside Shadow-Ice Rift', kind: 'canyon', x: 33, z: -10, cx: 45, cz: -12, r: 15, h: -12.0, len: 72, w: 11.2, dir: 0.18, curve: 4.4, ringR: 4.8, col: 0x38284a, glow: 0x70c8ff,
        fact: 'Look into the dark violet sky beyond this rift to spot Alpha Centauri A and B gleaming like twin golden stars — Proxima b orbits their companion red dwarf every 11.2 Earth days!' }
    ]
  },
  exo_kepler186f: {
    mode: 'solid', gravity: 20.5, jumpVel: 10.9, isExoplanet: true,
    skyTop: 0x381512, skyMid: 0x943b20, skyHoriz: 0xeb8a46, // Perpetual warm amber-red M1V sunset sky!
    fogColor: 0xb0532a, fogNear: 68, fogFar: 295,
    groundA: 0x8c4530, groundB: 0x52261c, rockCol: 0x633126,
    skyProp: 'exoKepler186fSky', weather: 'embers',
    features: [
      { id: 'k186f_rededge_mesa', name: 'Red-Edge Basalt Plateau', kind: 'cliff', x: 0, z: -38, r: 18, h: 12.0, len: 50, w: 14, dir: 0.15, curve: 3.0, ringR: 4.8, col: 0x8a3a26, glow: 0xff7043,
        fact: 'Discovered in 2014 in Cygnus (582 light-years away), Kepler-186f was the very first validated Earth-sized planet ever found orbiting inside another star’s habitable zone!' },
      { id: 'k186f_crimson_grove', name: 'Crimson Crystal Garden Basin', kind: 'saltcrater', x: -34, z: -14, r: 16, h: -2.4, ringR: 4.6, col: 0xb8382e, glow: 0xff5252,
        fact: 'Kepler-186 is a cool M1V red dwarf that bathes Kepler-186f in warm sunset-red starlight — astrobiologists predict any photosynthetic organisms here might evolve rich crimson or amber pigments!' },
      { id: 'k186f_amber_arch', name: 'Cygnus Sunset Overlook', kind: 'ridge', x: 32, z: -12, r: 16, h: 13.0, len: 44, w: 12, dir: -0.35, curve: 3.2, ringR: 4.6, col: 0x7a3424, glow: 0xffb74d,
        fact: 'Orbiting near the outer edge of its habitable zone every 129.9 days, Kepler-186f receives about one-third as much sunlight as Earth — keeping high noon glowing like a warm golden-amber hour!' }
    ]
  }
};

// Rich Exoplanet Surface World Metadata, Mission Cards & Trivia (shared by Galaxy Explorer & Game Flow)
const EXOPLANET_SURFACE_META = {
  exo_trappist1e: {
    id: 'exo_trappist1e',
    bodyId: 'exo_trappist1e',
    sysId: 'trappist1',
    planetName: 'TRAPPIST-1 e',
    name: 'TRAPPIST-1e',
    icon: '🌊',
    category: 'exoplanet',
    color: 0x4fd1c5,
    accent: 0xff7b66,
    distLy: 40.7,
    spectral: 'M8V',
    gravityG: 0.93,
    landmark: 'Twilight Archipelago & 5 Giant Sibling Crescents',
    summary: 'A temperate ocean-archipelago twilight world circled by a huge crimson M-dwarf star and five giant sibling planets hanging across the sky.',
    facts: [
      'TRAPPIST-1e is nearly Earth-sized (0.92 Earth radii) with a dense iron-rich core and 0.93g surface gravity.',
      'All 7 TRAPPIST-1 worlds orbit closer to their ultra-cool red dwarf than Mercury orbits our Sun!',
      'From TRAPPIST-1e’s beaches, neighboring planets d, f, and g shine bigger in the sky than Earth’s full Moon.'
    ],
    trivia: [
      { q: 'How do neighboring TRAPPIST-1 planets look in the sky from TRAPPIST-1e?',
        options: ['Invisible without a giant telescope', 'As huge glowing crescents bigger than our full Moon', 'Smaller than distant stars', 'Only visible once a century'],
        ans: 1, explain: 'Because all 7 worlds orbit so tightly together, siblings like TRAPPIST-1d and 1f appear larger than Earth’s full Moon!' },
      { q: 'How long is one full year (orbit) on TRAPPIST-1e?',
        options: ['365 Earth days', '6.1 Earth days', '12 Earth years', '100 Earth days'],
        ans: 1, explain: 'Hugging its cool M8V red dwarf closely, TRAPPIST-1e completes a full temperate orbit in just 6.1 Earth days!' }
    ],
    mission: {
      bodyId: 'exo_trappist1e',
      word: 'TRAPPIST',
      name: 'TRAPPIST-1e',
      color: 0x4fd1c5,
      landmark: 'Twilight Archipelago Lagoon',
      facts: [
        'TRAPPIST-1e orbits in the heart of its ultra-cool red dwarf’s habitable zone 40.7 light-years away.',
        'Five glowing sibling worlds cross the twilight sky like giant planetary moons!'
      ]
    }
  },
  exo_proxima_b: {
    id: 'exo_proxima_b',
    bodyId: 'exo_proxima_b',
    sysId: 'proxima',
    planetName: 'Proxima b',
    name: 'Proxima Centauri b',
    icon: '🌌',
    category: 'exoplanet',
    color: 0xd966ff,
    accent: 0xff5286,
    distLy: 4.24,
    spectral: 'M5.5Ve',
    gravityG: 1.10,
    landmark: 'Crimson-Aurora Terminator Ridge',
    summary: 'Our closest exoplanet neighbor (4.24 ly) — a tidally locked world with iridescent crystal formations, blazing crimson-violet auroras, and twin golden Alpha Centauri A & B stars.',
    facts: [
      'At 4.24 light-years away, Proxima Centauri b is the closest known exoplanet outside our Solar System.',
      'Tidally locked to its flaring M5.5Ve red dwarf, it boasts a permanent twilight terminator ring between eternal day and endless night.',
      'Bright twin golden stars Alpha Centauri A and B gleam together in Proxima b’s twilight sky.'
    ],
    trivia: [
      { q: 'Why does Proxima Centauri b have a permanent twilight "terminator" ring?',
        options: ['It is tidally locked so one face always points at its star', 'It has ten suns surrounding it', 'It stops spinning once a week', 'Its sky is made of mirrors'],
        ans: 0, explain: 'Strong tidal gravity locks one hemisphere in permanent crimson daylight and the other in endless night — with mild twilight right along the dividing ridge!' },
      { q: 'Which famous bright twin stars shine in Proxima Centauri b’s sky?',
        options: ['Betelgeuse and Rigel', 'Alpha Centauri A and B', 'Sirius B and Vega', 'Polaris and Antares'],
        ans: 1, explain: 'Proxima Centauri is the third, faintest member of the Alpha Centauri triple-star system, so golden stars A and B gleam brilliantly overhead!' }
    ],
    mission: {
      bodyId: 'exo_proxima_b',
      word: 'PROXIMA',
      name: 'Proxima Centauri b',
      color: 0xd966ff,
      landmark: 'Terminator Twilight Divide',
      facts: [
        'Just 4.24 light-years away, Proxima Centauri b is humanity’s nearest habitable-zone exoplanet.',
        'Superflares ignite sweeping crimson-violet auroras beneath twin golden stars Alpha Centauri A and B!'
      ]
    }
  },
  exo_kepler186f: {
    id: 'exo_kepler186f',
    bodyId: 'exo_kepler186f',
    sysId: 'kepler186',
    planetName: 'Kepler-186 f',
    name: 'Kepler-186f',
    icon: '🍁',
    category: 'exoplanet',
    color: 0xff7043,
    accent: 0xffb74d,
    distLy: 582,
    spectral: 'M1V',
    gravityG: 1.05,
    landmark: 'Amber Basalt Plateaus & Red-Edge Crystal Gardens',
    summary: 'The first validated Earth-sized planet discovered in another star’s habitable zone — bathed in perpetual warm amber-red sunset light over rusty-crimson mineral gardens.',
    facts: [
      'Kepler-186f sits 582 light-years away in Cygnus and was the first Earth-sized world confirmed in a habitable zone (2014).',
      'Because its cool M1V red dwarf peaks in orange-red wavelengths, any plant-like life could evolve crimson or amber "red-edge" pigments.',
      'High noon on Kepler-186f shines about as brightly as Earth’s sky one hour before sunset.'
    ],
    trivia: [
      { q: 'Why was Kepler-186f a historic discovery in 2014?',
        options: ['First Earth-sized planet found in another star’s habitable zone', 'Largest gas giant ever seen', 'Closest moon to Saturn', 'First asteroid with rings'],
        ans: 0, explain: 'Kepler-186f proved that truly Earth-sized rocky worlds exist inside the habitable zones of distant stars!' },
      { q: 'Under Kepler-186’s warm reddish sunlight, what color might leaves or mineral flora appear?',
        options: ['Transparent glass', 'Rich crimson, rust-red, or warm amber', 'Pure neon blue', 'Pitch black charcoal'],
        ans: 1, explain: 'Red-dwarf stars emit more red and orange photons, shifting the photosynthetic "red edge" toward crimson and amber hues!' }
    ],
    mission: {
      bodyId: 'exo_kepler186f',
      word: 'KEPLER',
      name: 'Kepler-186f',
      color: 0xff7043,
      landmark: 'Red-Edge Basalt Plateau',
      facts: [
        'Kepler-186f orbits 582 light-years away in Cygnus as the first validated Earth-sized habitable-zone exoplanet.',
        'Warm amber-red M1V starlight illuminates stepped basalt plateaus and shimmering crimson crystal gardens!'
      ]
    }
  }
};

function resolveExoplanetSurfaceId(rawId) {
  if (!rawId) return null;
  const s = String(rawId).trim().toLowerCase();
  if (EXOPLANET_SURFACE_META[s]) return s;
  const compact = s.replace(/[^a-z0-9]/g, '');
  if (compact === 'trappist1e' || compact === 'exotrappist1e' || compact.endsWith('trappist1e')) return 'exo_trappist1e';
  if (compact === 'proximab' || compact === 'proximacentaurib' || compact === 'exoproximab' || compact.endsWith('proximab')) return 'exo_proxima_b';
  if (compact === 'kepler186f' || compact === 'exokepler186f' || compact.endsWith('kepler186f')) return 'exo_kepler186f';
  return null;
}

if (typeof window !== 'undefined') {
  window.EXOPLANET_SURFACE_META = EXOPLANET_SURFACE_META;
  window.resolveExoplanetSurfaceId = resolveExoplanetSurfaceId;
  window.WORLD_BY_ID = window.WORLD_BY_ID || {};
  for (const [exoKey, exoVal] of Object.entries(EXOPLANET_SURFACE_META)) {
    window.WORLD_BY_ID[exoKey] = exoVal;
  }
}
if (typeof WORLD_BY_ID !== 'undefined' && WORLD_BY_ID) {
  for (const [exoKey, exoVal] of Object.entries(EXOPLANET_SURFACE_META)) {
    if (!WORLD_BY_ID[exoKey]) WORLD_BY_ID[exoKey] = exoVal;
  }
}
