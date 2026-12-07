// ============================================================================
// 06-surface-specs.js — v3 High-Contrast Open-World Definitions for ALL 18
// Celestial Bodies! Every world has tuned horizon fog (zero grey fog soup!),
// dramatic cross/rim sunDir lighting, and bespoke hero spawn camera framing
// looking straight at its signature 3D landmark silhouette & sky spectacle.
// ============================================================================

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

const SURFACE_SPECS = {
  mars: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.6,
    // Crisp Curiosity/Perseverance sunset: deep garnet zenith, rich dusty rust mid, cool blue Mie sunset band!
    skyTop: 0x1d0a09, skyMid: 0x8a3820, skyHoriz: 0xd98052, sunsetBlue: 0x5c9ad6,
    fogColor: 0x7e3722, fogNear: 96, fogFar: 265,
    sunDir: [0.68, 0.34, -0.65], sunCol: 0xffe4c4, sunSize: 1.0,
    camYaw: 0.0, camPitch: 0.14, camDist: 11.5,
    groundA: 0xdc824a, groundB: 0x9e4b28, rockCol: 0x78381d,
    skyProp: 'martianMoons', weather: 'dust', toy: 'dustDevils',
    features: [
      { id: 'olympus', name: 'Olympus Mons', kind: 'volcano', x: 0, z: -40, r: 22, h: 21, col: 0x8f3319, glow: 0xff6b2e,
        fact: 'Olympus Mons rises 22 km above the Martian plains — nearly three times the height of Mount Everest and as wide as Arizona!' },
      { id: 'valles', name: 'Valles Marineris', kind: 'canyon', x: 36, z: -10, r: 17, h: -7.5, col: 0x541a0b, glow: 0x55d8ff,
        fact: 'Valles Marineris is a colossal tectonic canyon system 4,000 km long — wide enough to stretch across the entire United States!' },
      { id: 'jezero', name: 'Jezero Crater Rover Site', kind: 'rover', x: -29, z: -12, r: 11, h: 0, col: 0xd9905c, glow: 0x52ff9b,
        fact: 'NASA’s Perseverance rover and Ingenuity helicopter explored Jezero Crater, an ancient river delta where liquid water flowed 3.5 billion years ago!' }
    ]
  },
  venus: {
    mode: 'solid', gravity: 20.5, jumpVel: 10.8,
    skyTop: 0x3b1b05, skyMid: 0xa65c14, skyHoriz: 0xf2bc54,
    fogColor: 0x9e5917, fogNear: 82, fogFar: 228,
    sunDir: [-0.55, 0.42, -0.72], sunCol: 0xffdc92, sunSize: 1.8,
    camYaw: 0.0, camPitch: 0.15, camDist: 11.5,
    groundA: 0x5c3720, groundB: 0x26140c, rockCol: 0x3a2014,
    skyProp: 'venusClouds', weather: 'embers', toy: 'thermalVents',
    features: [
      { id: 'maat', name: 'Maat Mons Volcano', kind: 'volcano', x: 1, z: -38, r: 20, h: 17.5, col: 0x3b180c, glow: 0xff5518,
        fact: 'Maat Mons is Venus’s tallest shield volcano (8 km high)! Radar data from NASA’s Magellan orbiter revealed signs of active lava vents here!' },
      { id: 'maxwell', name: 'Maxwell Montes Peak', kind: 'spire', x: -34, z: -14, r: 15, h: 14, col: 0x806c55, glow: 0xffe078,
        fact: 'Maxwell Montes rises 11 km high — its freezing mountaintops are coated in shiny metallic frost made of pyrite ("fool’s gold")!' },
      { id: 'aerostat', name: 'Cloud-Deck Aerostat Tether', kind: 'beacon', x: 32, z: -10, r: 10, h: 1, col: 0xf5c869, glow: 0x62f5ff,
        fact: 'While Venus’s surface roasts at 465 °C under crushing pressure, 50 km up in the clouds temperatures are Earth-like — ideal for floating research balloons!' }
    ]
  },
  ceres: {
    mode: 'solid', gravity: 5.5, jumpVel: 9.2,
    skyTop: 0x02040a, skyMid: 0x070d1e, skyHoriz: 0x162038,
    fogColor: 0x0c1222, fogNear: 105, fogFar: 270,
    sunDir: [0.72, 0.36, -0.59], sunCol: 0xf4f7ff, sunSize: 0.65,
    camYaw: 0.0, camPitch: 0.17, camDist: 11.5,
    groundA: 0x686d78, groundB: 0x3a3e47, rockCol: 0x4c505a,
    skyProp: 'asteroidBeltSky', weather: 'sparkle', toy: 'cryoGeysers',
    features: [
      { id: 'occator', name: 'Occator Crater White Salt Spots', kind: 'saltcrater', x: 0, z: -34, r: 18, h: -3.2, col: 0xf4feff, glow: 0x70f0ff,
        fact: 'Cerealia Facula inside Occator Crater is a dazzling bright white dome of sodium-carbonate salt left behind when salty underground brine erupted and evaporated!' },
      { id: 'ahuna', name: 'Ahuna Mons Cryovolcano', kind: 'icedome', x: 33, z: -14, r: 15, h: 12, col: 0x8f9db0, glow: 0x80dfff,
        fact: 'Ahuna Mons is a lonely 4-km-tall icy cryovolcano! Instead of hot lava, it erupted thick slushy salty water-ice mud from deep inside Ceres.' },
      { id: 'vinalia', name: 'Vinalia Faculae Brine Vents', kind: 'saltcrater', x: -32, z: -14, r: 12, h: -2, col: 0xe6fbff, glow: 0x55e2ff,
        fact: 'NASA’s Dawn orbiter mapped shimmering white salt streaks across Vinalia Faculae, proving Ceres still harbors deep pockets of briny liquid beneath its crust!' }
    ]
  },
  moon: {
    mode: 'solid', gravity: 7.2, jumpVel: 9.6,
    skyTop: 0x010206, skyMid: 0x03060f, skyHoriz: 0x0b1122,
    fogColor: 0x070b17, fogNear: 115, fogFar: 280,
    sunDir: [-0.74, 0.32, -0.59], sunCol: 0xfffaf0, sunSize: 0.85,
    camYaw: -0.05, camPitch: 0.15, camDist: 11.5,
    groundA: 0xbac0cc, groundB: 0x6f7582, rockCol: 0x838996,
    skyProp: 'earthRise', weather: 'none',
    features: [
      { id: 'tranquility', name: 'Sea of Tranquility Lander', kind: 'lander', x: -24, z: -20, r: 10, h: 0, col: 0xffc83d, glow: 0xffd24a,
        fact: 'In July 1969, Apollo 11’s gold-foil Lunar Module Eagle landed right here in the Sea of Tranquility — with no wind or rain, the astronauts’ bootprints remain intact!' },
      { id: 'tycho', name: 'Tycho Crater Central Peak', kind: 'craterpeak', x: 2, z: -38, r: 20, h: 12, col: 0xd0d6e2, glow: 0x62f0ff,
        fact: 'Tycho is a dramatic young 85-km crater whose bright powdery ejecta rays stretch over 1,500 km across the Moon’s face!' },
      { id: 'southpole', name: 'South Pole Ice Crater', kind: 'saltcrater', x: 34, z: -12, r: 14, h: -3.5, col: 0xaadfff, glow: 0x55d8ff,
        fact: 'Deep craters near the Lunar South Pole never see direct sunlight, trapping frozen water ice that future Artemis astronauts will turn into drinking water and rocket fuel!' }
    ]
  },
  mercury: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.5,
    skyTop: 0x010104, skyMid: 0x05060d, skyHoriz: 0x1b1514,
    fogColor: 0x100e13, fogNear: 112, fogFar: 275,
    sunDir: [0.35, 0.38, -0.85], sunCol: 0xfff1cc, sunSize: 2.8,
    camYaw: 0.0, camPitch: 0.14, camDist: 11.5,
    groundA: 0x999288, groundB: 0x524e48, rockCol: 0x6b655e,
    skyProp: 'giantSun', weather: 'none',
    features: [
      { id: 'caloris', name: 'Caloris Basin Crater Rim', kind: 'craterpeak', x: 0, z: -38, r: 21, h: 12, col: 0xa8a096, glow: 0xffb830,
        fact: 'Caloris Basin is a 1,550-km wide impact basin ringed by 2-km-tall mountains — the shockwave from its formation even jumbled terrain on the exact opposite side of Mercury!' },
      { id: 'rupes', name: 'Discovery Rupes Tectonic Cliff', kind: 'spire', x: -34, z: -14, r: 15, h: 13, col: 0x7a746d, glow: 0xff9f45,
        fact: 'As Mercury’s gigantic iron core slowly cooled over billions of years, the whole planet shrank by 14 km, buckling its crust into towering cliffs called lobate scarps!' },
      { id: 'polarice', name: 'Shadowed Polar Water Ice', kind: 'saltcrater', x: 34, z: -12, r: 13, h: -3, col: 0xb8f0ff, glow: 0x55e2ff,
        fact: 'Even though Mercury’s sunlit equator reaches 430 °C, its 0.03° tilt keeps polar crater floors in eternal shadow at -180 °C — preserving real water ice!' }
    ]
  },
  earth: {
    mode: 'solid', gravity: 21.5, jumpVel: 11.2,
    skyTop: 0x030c22, skyMid: 0x0b264e, skyHoriz: 0x1e6088,
    fogColor: 0x103052, fogNear: 100, fogFar: 265,
    sunDir: [-0.62, 0.35, -0.70], sunCol: 0xe4f2ff, sunSize: 0.7,
    camYaw: 0.0, camPitch: 0.12, camDist: 11.5,
    groundA: 0x358c56, groundB: 0x1b4e38, rockCol: 0x536270,
    skyProp: 'aurora', weather: 'sparkle',
    features: [
      { id: 'aurora_obs', name: 'Aurora Borealis Observatory', kind: 'beacon', x: 0, z: -34, r: 12, h: 4, col: 0x52ff9b, glow: 0x52ff9b,
        fact: 'Earth’s strong magnetic field channels charged solar-wind particles toward the poles, exciting oxygen and nitrogen atoms into shimmering green and violet auroras!' },
      { id: 'alpine', name: 'Tectonic Mountain Ridge', kind: 'spire', x: -34, z: -16, r: 16, h: 16, col: 0x62707d, glow: 0xdceeff,
        fact: 'Earth is the only known planet with active plate tectonics — slowly colliding continents to push up dramatic mountain ranges like the Himalayas!' },
      { id: 'oceanbay', name: 'Liquid Ocean Tidepool Bay', kind: 'lake', x: 34, z: -12, r: 16, h: -2.2, col: 0x197ae0, glow: 0x55e2ff,
        fact: 'Over 71% of Earth is covered by liquid water oceans — stabilized by our Goldilocks Zone distance from the Sun and stirred into tides by our Moon’s gravity!' }
    ]
  },
  pluto: {
    mode: 'solid', gravity: 6.2, jumpVel: 9.4,
    // New Horizons authentic thin layered blue nitrogen twilight sky!
    skyTop: 0x020512, skyMid: 0x0d1c3d, skyHoriz: 0x4b80c4,
    fogColor: 0x1e355c, fogNear: 98, fogFar: 265,
    sunDir: [0.58, 0.28, -0.76], sunCol: 0xdcecff, sunSize: 0.3,
    camYaw: 0.0, camPitch: 0.14, camDist: 11.5,
    groundA: 0xc29e8a, groundB: 0x5a3028, rockCol: 0x6e4238,
    skyProp: 'charonBig', weather: 'snow', toy: 'cryoGeysers',
    features: [
      { id: 'tombaugh', name: 'Tombaugh Regio (Heart Glacier)', kind: 'heartglacier', x: 0, z: -34, r: 21, h: -1.2, col: 0xfaf2eb, glow: 0xffa6d0,
        fact: 'Sputnik Planitia — the left lobe of Pluto’s giant heart-shaped Tombaugh Regio — is a vast convecting glacier of soft frozen nitrogen ice constantly renewing itself!' },
      { id: 'norgay', name: 'Norgay Montes Water-Ice Peaks', kind: 'spire', x: -34, z: -14, r: 15, h: 15, col: 0xc5d8ea, glow: 0x80dfff,
        fact: 'At -229 °C on Pluto, ordinary water ice freezes as hard as solid granite — forming jagged 3.5-km-tall mountains named Norgay Montes!' },
      { id: 'wright', name: 'Wright Mons Ice Cryovolcano', kind: 'volcano', x: 34, z: -14, r: 16, h: 13, col: 0x99878a, glow: 0x6ee7ff,
        fact: 'Wright Mons is a massive 4-km-tall ice volcano with a deep summit depression, suggesting Pluto’s interior stayed warm enough to erupt icy slush!' }
    ]
  },
  haumea: {
    mode: 'solid', gravity: 5.8, jumpVel: 9.2,
    skyTop: 0x020510, skyMid: 0x091632, skyHoriz: 0x1d3b6b,
    fogColor: 0x0e1f3e, fogNear: 105, fogFar: 270,
    sunDir: [0.64, 0.36, -0.68], sunCol: 0xeef7ff, sunSize: 0.25,
    camYaw: 0.0, camPitch: 0.14, camDist: 11.5,
    groundA: 0xe2effa, groundB: 0x9ebcd8, rockCol: 0xb0cde6,
    skyProp: 'haumeaRingSky', weather: 'sparkle', toy: 'cryoGeysers',
    features: [
      { id: 'redspot', name: 'Haumea Dark Red Mineral Spot', kind: 'saltcrater', x: 0, z: -34, r: 17, h: -2.5, col: 0xb34234, glow: 0xff7b66,
        fact: 'Standing out sharply against Haumea’s blindingly white crystalline water-ice crust is a vast dark red iron-rich mineral patch — likely scarred by an ancient impact!' },
      { id: 'iceridge', name: 'Crystalline Water-Ice Spires', kind: 'spire', x: -34, z: -14, r: 14, h: 13, col: 0xeaf7ff, glow: 0x70f0ff,
        fact: 'Haumea spins once every 3.9 hours — the fastest rotation of any large world in the Solar System — stretching the dwarf planet into an oval egg!' },
      { id: 'ringwatch', name: 'Ring-Shadow Overlook', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0x9ce8ff, glow: 0xff74c6,
        fact: 'In 2017, astronomers watching Haumea cross in front of a distant star discovered a crisp 70-km-wide icy ring circling this tiny Kuiper Belt world!' }
    ]
  },
  makemake: {
    mode: 'solid', gravity: 6.0, jumpVel: 9.3,
    skyTop: 0x04030c, skyMid: 0x170c22, skyHoriz: 0x3b1e24,
    fogColor: 0x1e111a, fogNear: 105, fogFar: 270,
    sunDir: [-0.60, 0.38, -0.70], sunCol: 0xffe8d6, sunSize: 0.25,
    camYaw: 0.0, camPitch: 0.15, camDist: 11.5,
    groundA: 0xbf6a48, groundB: 0x6e321e, rockCol: 0x87432b,
    skyProp: 'mk2Sky', weather: 'snow',
    features: [
      { id: 'methaneplains', name: 'Frozen Methane Snow Plains', kind: 'saltcrater', x: 0, z: -34, r: 18, h: -1.8, col: 0xf0bda0, glow: 0xff9f45,
        fact: 'Makemake’s surface is blanketed in frozen pellets of methane and ethane snow — baked over eons by cosmic rays into warm reddish-brown organic tholins!' },
      { id: 'tholindunes', name: 'Red Tholin Frost Ridges', kind: 'spire', x: -34, z: -14, r: 15, h: 12, col: 0xa34d31, glow: 0xffb36b,
        fact: 'Named after the Rapa Nui creator deity of Easter Island, Makemake orbits 45.8 AU from the Sun and takes 306 Earth years for a single orbit!' },
      { id: 'mk2beacon', name: 'MK 2 Moon Tracker Array', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0xd9855e, glow: 0x55e2ff,
        fact: 'Makemake’s tiny moon MK 2 is as dark as charcoal — reflecting just 4% of sunlight — which kept it hidden until Hubble spotted it in 2016!' }
    ]
  },
  eris: {
    mode: 'solid', gravity: 6.8, jumpVel: 9.6,
    skyTop: 0x010207, skyMid: 0x070d22, skyHoriz: 0x192a4d,
    fogColor: 0x0d172d, fogNear: 110, fogFar: 275,
    sunDir: [0.62, 0.40, -0.68], sunCol: 0xf2f8ff, sunSize: 0.2,
    camYaw: 0.0, camPitch: 0.15, camDist: 11.5,
    groundA: 0xeef5fc, groundB: 0xaec2dc, rockCol: 0xc5d4e8,
    skyProp: 'dysnomiaSky', weather: 'snow', toy: 'cryoGeysers',
    features: [
      { id: 'frostridge', name: '96%-Albedo Methane Frost Ridge', kind: 'icedome', x: 0, z: -36, r: 18, h: 14, col: 0xffffff, glow: 0x70f0ff,
        fact: 'Eris is one of the brightest reflective worlds in the Solar System! At 68 AU from the Sun, its thin atmosphere freezes solid and falls as fresh glittering white frost.' },
      { id: 'dysnomia_obs', name: 'Dysnomia Overlook Beacon', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0x99b8e6, glow: 0x55e2ff,
        fact: 'Tracking the 16-day orbit of Eris’s moon Dysnomia revealed that Eris is 27% more massive than Pluto — sparking the 2006 definition of "Dwarf Planet"!' },
      { id: 'scattered_glacier', name: 'Scattered Disc Glacier Basin', kind: 'saltcrater', x: -32, z: -14, r: 15, h: -2.5, col: 0xdceeff, glow: 0x9be2ff,
        fact: 'Eris travels along a wildly stretched 559-year orbit out in the Scattered Disc — swinging as far as 97 AU from the Sun, where sunlight is 9,400× fainter than on Earth!' }
    ]
  },
  europa: {
    mode: 'solid', gravity: 8.0, jumpVel: 9.8,
    skyTop: 0x01040b, skyMid: 0x061224, skyHoriz: 0x1c3a5e,
    fogColor: 0x0d2038, fogNear: 105, fogFar: 270,
    sunDir: [-0.66, 0.36, -0.66], sunCol: 0xf4f9ff, sunSize: 0.45,
    camYaw: -0.04, camPitch: 0.12, camDist: 11.5,
    groundA: 0xe3f2fc, groundB: 0x9abed9, rockCol: 0x99583e,
    skyProp: 'jupiterBig', weather: 'sparkle', toy: 'cryoGeysers',
    features: [
      { id: 'borehole', name: 'Subsurface Ocean Cryobot Drill', kind: 'lake', x: 0, z: -34, r: 16, h: -2.2, col: 0x22aef0, glow: 0x62f5ff,
        fact: 'Beneath Europa’s 15–25 km thick frozen water-ice crust lies a global salty liquid ocean containing twice as much water as all of Earth’s oceans combined!' },
      { id: 'lineae', name: 'Reddish Tectonic Lineae Ridges', kind: 'spire', x: -34, z: -14, r: 15, h: 11, col: 0xa35a3e, glow: 0xffaa80,
        fact: 'Jupiter’s enormous gravity flexes Europa as it orbits, cracking its icy shell into thousands of crisscrossing reddish salt-mineral fractures called lineae!' },
      { id: 'plume', name: 'Active Water-Vapor Ice Geyser', kind: 'icedome', x: 26, z: -22, r: 13, h: 9.5, col: 0xeafaff, glow: 0x55e2ff,
        fact: 'Hubble spotted towering plumes of water vapor erupting 200 km high from Europa — letting future flyby spacecraft sample its hidden ocean without even drilling!' }
    ]
  },
  titan: {
    mode: 'solid', gravity: 8.2, jumpVel: 9.8,
    skyTop: 0x2c1504, skyMid: 0x874810, skyHoriz: 0xe69f3e,
    fogColor: 0x8f5217, fogNear: 88, fogFar: 245,
    sunDir: [0.58, 0.34, -0.74], sunCol: 0xffd28c, sunSize: 0.9,
    camYaw: 0.0, camPitch: 0.12, camDist: 11.5,
    groundA: 0x8c6036, groundB: 0x452b18, rockCol: 0x5f4836,
    skyProp: 'saturnHaze', weather: 'rain', toy: 'methaneSeeps',
    features: [
      { id: 'kraken', name: 'Kraken Mare Methane Shoreline', kind: 'lake', x: 0, z: -34, r: 20, h: -2.2, col: 0x1b3744, glow: 0x62f5ff,
        fact: 'Kraken Mare is a vast liquid methane and ethane sea larger than Earth’s Caspian Sea — complete with calm waves, islands, and misty shorelines at -179 °C!' },
      { id: 'huygens', name: 'Huygens Probe Landing Site', kind: 'lander', x: -30, z: -14, r: 11, h: 0, col: 0xe8a045, glow: 0xffd24a,
        fact: 'In 2005, the ESA Huygens lander parachuted onto Titan’s riverbed — photographing smooth, rounded pebbles made of water ice frozen as hard as stone!' },
      { id: 'dragonfly', name: 'Dragonfly Rotorcraft Dune Pad', kind: 'beacon', x: 32, z: -12, r: 11, h: 1.5, col: 0x55e2ff, glow: 0x52ff9b,
        fact: 'Titan’s thick nitrogen atmosphere and gentle gravity make flight remarkably easy — NASA’s nuclear octocopter Dragonfly will hop from dune to dune exploring organic chemistry!' }
    ]
  },
  jupiter: {
    mode: 'clouddeck', gravity: 15.0, jumpVel: 10.6,
    skyTop: 0x240e06, skyMid: 0x8c421e, skyHoriz: 0xeab684,
    fogColor: 0x8f4824, fogNear: 95, fogFar: 260,
    sunDir: [0.65, 0.42, -0.63], sunCol: 0xffe4c0, sunSize: 0.6,
    camYaw: 0.0, camPitch: 0.16, camDist: 12.2,
    deckA: 0xc26536, deckB: 0xf0d8b4, accent: 0xffa45e, skyProp: 'galileanMoonsSky', weather: 'embers',
    features: [
      { id: 'redspot_obs', name: 'Great Red Spot Overlook', kind: 'vortex', x: 0, z: -36, r: 18, h: 0, col: 0xc43c1e, glow: 0xff7043,
        fact: 'You are hovering above Jupiter’s Great Red Spot — a 430 km/h anticyclonic storm wider than Earth that has raged for over 300 years!' },
      { id: 'metallic_probe', name: 'Metallic Hydrogen Deep Probe', kind: 'beacon', x: 32, z: -14, r: 10, h: 0, col: 0x55d8ff, glow: 0x55e2ff,
        fact: 'Jupiter has no solid ground! Deep beneath these ammonia clouds, crushing pressure squeezes hydrogen into an electrically conducting liquid metal ocean!' },
      { id: 'galilean_deck', name: 'Galilean Moons Telescope Deck', kind: 'spire', x: -32, z: -14, r: 10, h: 7, col: 0xf0d658, glow: 0xffd24a,
        fact: 'From Jupiter’s cloud tops, its four giant Galilean moons — volcanic Io, icy Europa, magnetic Ganymede, and cratered Callisto — sweep rapidly across the sky!' }
    ]
  },
  saturn: {
    mode: 'clouddeck', gravity: 13.5, jumpVel: 10.6,
    skyTop: 0x0e0f26, skyMid: 0x4f4132, skyHoriz: 0xe4cb92,
    fogColor: 0x7a6849, fogNear: 100, fogFar: 265,
    sunDir: [-0.55, 0.44, -0.71], sunCol: 0xfff0cc, sunSize: 0.45,
    camYaw: 0.0, camPitch: 0.12, camDist: 12.2,
    deckA: 0xdec486, deckB: 0xb28e50, accent: 0xffdc78, skyProp: 'saturnRingsOverhead', weather: 'sparkle',
    features: [
      { id: 'cassini_deck', name: 'Cassini Division Ring Overlook', kind: 'beacon', x: 0, z: -36, r: 12, h: 0, col: 0xffe08a, glow: 0xffd24a,
        fact: 'Look up! Saturn’s dazzling rings span 280,000 km across the sky — made of billions of sparkling ice boulders sculpted by tiny shepherd moons into gaps like the Cassini Division!' },
      { id: 'hexagon', name: 'North Pole Hexagon Storm Deck', kind: 'vortex', x: -32, z: -14, r: 13, h: 0, col: 0x72c8d9, glow: 0x62f5ff,
        fact: 'Around Saturn’s north pole swirls a bizarre six-sided hexagonal jet stream wider than two Earths — a fluid-dynamics wonder seen nowhere else in the Solar System!' },
      { id: 'enceladus_relay', name: 'Enceladus Ice-Plume Relay', kind: 'icedome', x: 32, z: -14, r: 11, h: 6, col: 0xe8f6ff, glow: 0x70f0ff,
        fact: 'Saturn’s snowy moon Enceladus blasts giant geysers of salty water from its south pole, constantly feeding fresh ice crystals right into Saturn’s outer E Ring!' }
    ]
  },
  uranus: {
    mode: 'clouddeck', gravity: 12.5, jumpVel: 10.6,
    skyTop: 0x041826, skyMid: 0x13566e, skyHoriz: 0x7ae2f0,
    fogColor: 0x2b8698, fogNear: 100, fogFar: 265,
    sunDir: [0.52, 0.48, -0.70], sunCol: 0xe6fbff, sunSize: 0.35,
    camYaw: 0.0, camPitch: 0.12, camDist: 12.2,
    deckA: 0x62d4e3, deckB: 0x2e8da3, accent: 0x8af5ff, skyProp: 'uranusVerticalRings', weather: 'snow',
    features: [
      { id: 'tilt_arch', name: '98° Vertical Ring Observation Deck', kind: 'beacon', x: 0, z: -36, r: 12, h: 0, col: 0x8af5ff, glow: 0x62f5ff,
        fact: 'Because Uranus lies knocked over at a 97.8° tilt, its dark icy rings arch vertically straight over the horizon like cosmic bridges!' },
      { id: 'ice_mantle', name: 'Superionic Ice Mantle Scanner', kind: 'icedome', x: -32, z: -14, r: 12, h: 6, col: 0x55c4ff, glow: 0x7df0ff,
        fact: 'Unlike gas giants Jupiter and Saturn, most of Uranus’s mass is a hot, dense slushy ocean of water, ammonia, and methane ices swirling beneath its methane clouds!' },
      { id: 'miranda_deck', name: 'Miranda Canyon Relay', kind: 'spire', x: 32, z: -14, r: 10, h: 7, col: 0xbec7cc, glow: 0x9ce8f2,
        fact: 'Uranus’s tiny moon Miranda boasts Verona Rupes — a sheer 20-km-tall icy cliff so high a dropped rock would take 12 full minutes to fall to the bottom!' }
    ]
  },
  neptune: {
    mode: 'clouddeck', gravity: 14.5, jumpVel: 10.6,
    skyTop: 0x030926, skyMid: 0x102b86, skyHoriz: 0x3b7aff,
    fogColor: 0x143391, fogNear: 95, fogFar: 260,
    sunDir: [-0.58, 0.42, -0.70], sunCol: 0xd8ecff, sunSize: 0.3,
    camYaw: 0.0, camPitch: 0.15, camDist: 12.2,
    deckA: 0x224fd9, deckB: 0x0f257a, accent: 0x70f0ff, skyProp: 'tritonSky', weather: 'diamonds',
    features: [
      { id: 'darkspot', name: 'Great Dark Spot Wind Deck', kind: 'vortex', x: 0, z: -36, r: 15, h: 0, col: 0x102270, glow: 0x55d8ff,
        fact: 'Neptune whips up the fastest winds in the Solar System — supersonic methane gusts howling at 2,100 km/h around churning dark anticyclonic storms!' },
      { id: 'diamond_rain', name: 'Deep Diamond-Rain Collector', kind: 'icedome', x: 32, z: -14, r: 12, h: 6, col: 0xb8f8ff, glow: 0xffffff,
        fact: 'Laboratory laser experiments suggest that deep inside Neptune’s crushing methane interior, carbon atoms squeeze into real sparkling diamonds raining toward the core!' },
      { id: 'triton_deck', name: 'Retrograde Triton Observatory', kind: 'beacon', x: -32, z: -14, r: 11, h: 2, col: 0xd9c7d4, glow: 0xff9ec8,
        fact: 'Neptune’s giant icy moon Triton orbits backwards and erupts dark nitrogen geysers — strong proof it was once a free-roaming Kuiper Belt dwarf planet!' }
    ]
  },
  sun: {
    mode: 'clouddeck', gravity: 12.0, jumpVel: 10.6,
    skyTop: 0x180400, skyMid: 0x701e00, skyHoriz: 0xff9220,
    fogColor: 0x6e2300, fogNear: 95, fogFar: 255,
    sunDir: [0.25, 0.55, -0.80], sunCol: 0xffe8a0, sunSize: 2.0,
    camYaw: 0.0, camPitch: 0.13, camDist: 12.4,
    deckA: 0xff7000, deckB: 0xffe066, accent: 0xffe478, skyProp: 'solarProminences', weather: 'embers',
    features: [
      { id: 'corona_arch', name: 'Magnetic Coronal Loop Arch', kind: 'plasmaArch', x: 0, z: -36, r: 16, h: 14, col: 0xff6a00, glow: 0xffe066,
        fact: 'Towering magnetic arches loop glowing plasma tens of thousands of kilometers above the Sun’s surface — snapping suddenly to trigger brilliant solar flares!' },
      { id: 'parker_shield', name: 'Parker Carbon Heat-Shield Deck', kind: 'beacon', x: -32, z: -14, r: 11, h: 2, col: 0xdce6f5, glow: 0x55e2ff,
        fact: 'NASA’s Parker Solar Probe flies directly through the Sun’s million-degree corona protected by an 11.4-cm carbon-composite heat shield keeping its instruments at room temperature!' },
      { id: 'sunspot_overlook', name: 'Magnetic Sunspot Overlook', kind: 'vortex', x: 32, z: -14, r: 14, h: 0, col: 0x5c1800, glow: 0xff9933,
        fact: 'Sunspots look dark only because intense magnetic fields cool them to ~3,500 °C — still hot enough to glow brighter than an arc welder if seen alone!' }
    ]
  },
  comet: {
    mode: 'solid', gravity: 4.5, jumpVel: 8.8,
    skyTop: 0x01040e, skyMid: 0x061634, skyHoriz: 0x194d80,
    fogColor: 0x091d38, fogNear: 105, fogFar: 270,
    sunDir: [0.60, 0.42, -0.68], sunCol: 0xe6f8ff, sunSize: 0.75,
    camYaw: 0.0, camPitch: 0.13, camDist: 11.5,
    groundA: 0x434d5e, groundB: 0x1e2432, rockCol: 0x52647c,
    skyProp: 'cometIonSky', weather: 'sparkle', toy: 'cryoGeysers',
    features: [
      { id: 'ion_jet', name: 'Active Sublimation Gas Jet', kind: 'icedome', x: 0, z: -34, r: 14, h: 11, col: 0x62f0ff, glow: 0x55e2ff,
        fact: 'As Halley’s Comet warms near the Sun, frozen water and CO₂ ice turn directly from solid to gas (sublimation), blasting luminous jets straight into space!' },
      { id: 'dust_vent', name: 'Meteor-Shower Dust Vent', kind: 'saltcrater', x: -30, z: -14, r: 13, h: -2.2, col: 0xffe8b0, glow: 0xffd24a,
        fact: 'Tiny dust grains shed from Halley’s Comet linger along its orbit — whenever Earth passes through them, we get the Eta Aquariids and Orionids meteor showers!' },
      { id: 'rosetta_site', name: 'Comet Nucleus Anchoring Beacon', kind: 'lander', x: 30, z: -12, r: 10, h: 0, col: 0x70f0ff, glow: 0x52ff9b,
        fact: 'A comet’s gravity is tens of thousands of times weaker than Earth’s — real comet landers like ESA’s Philae needed ice screws and harpoons just to stay anchored!' }
    ]
  }
};
