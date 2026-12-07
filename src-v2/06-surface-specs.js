// ============================================================================
// 06-surface-worlds.js — Full 3D Open-World Planetary Surface Exploration Engine!
// Walk, jump (with authentic relative gravity), jetpack, and scan real 3D
// geological features & landmarks inside ALL 18 Celestial Bodies!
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
// Bespoke Open-World Definitions for ALL 18 Celestial Bodies!
// Each world defines: gravity (scaled playable physics), atmosphere sky colors,
// terrain palette & style ('solid' or 'clouddeck'), skyBody (what looms overhead!),
// weather particles, and 3 walkable real-world 3D geological features!
// ============================================================================
const SURFACE_SPECS = {
  mars: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.5,
    skyTop: 0x30120c, skyMid: 0x993e24, skyHoriz: 0x6ba2cc, // Real Martian dusty sky with blue sunset horizon!
    fogColor: 0x8f432b, fogNear: 45, fogFar: 175,
    groundA: 0xb54b28, groundB: 0x7d2d16, rockCol: 0x6e2a18,
    skyProp: 'martianMoons', weather: 'dust',
    features: [
      { id: 'olympus', name: 'Olympus Mons', kind: 'volcano', x: 0, z: -38, r: 19, h: 16, col: 0x8c3018, glow: 0xff6e30,
        fact: 'Olympus Mons rises 22 km above the Martian plains — nearly three times the height of Mount Everest and as wide as Arizona!' },
      { id: 'valles', name: 'Valles Marineris', kind: 'canyon', x: 34, z: -8, r: 16, h: -6.5, col: 0x5c1d0d, glow: 0x55d8ff,
        fact: 'Valles Marineris is a colossal tectonic canyon system 4,000 km long — wide enough to stretch across the entire United States!' },
      { id: 'jezero', name: 'Jezero Crater Rover Site', kind: 'rover', x: -30, z: -12, r: 11, h: 0, col: 0xd9905c, glow: 0x52ff9b,
        fact: 'NASA’s Perseverance rover and Ingenuity helicopter explored Jezero Crater, an ancient river delta where liquid water flowed 3.5 billion years ago!' }
    ]
  },
  venus: {
    mode: 'solid', gravity: 21.0, jumpVel: 10.8,
    skyTop: 0x542c08, skyMid: 0xb8701d, skyHoriz: 0xf0be59,
    fogColor: 0xc98528, fogNear: 28, fogFar: 130,
    groundA: 0x4f3220, groundB: 0x2e1b12, rockCol: 0x3b2419,
    skyProp: 'venusClouds', weather: 'embers',
    features: [
      { id: 'maat', name: 'Maat Mons Volcano', kind: 'volcano', x: 2, z: -36, r: 18, h: 14, col: 0x3d1c10, glow: 0xff5a1f,
        fact: 'Maat Mons is Venus’s tallest shield volcano (8 km high)! Radar data from NASA’s Magellan orbiter revealed signs of active lava vents here!' },
      { id: 'maxwell', name: 'Maxwell Montes Peak', kind: 'spire', x: -34, z: -14, r: 14, h: 12, col: 0x736252, glow: 0xffe078,
        fact: 'Maxwell Montes rises 11 km high — its freezing mountaintops are coated in shiny metallic frost made of pyrite ("fool’s gold")!' },
      { id: 'aerostat', name: 'Cloud-Deck Aerostat Tether', kind: 'beacon', x: 32, z: -10, r: 10, h: 1, col: 0xf5c869, glow: 0x62f5ff,
        fact: 'While Venus’s surface roasts at 465 °C under crushing pressure, 50 km up in the clouds temperatures are Earth-like — ideal for floating research balloons!' }
    ]
  },
  ceres: {
    mode: 'solid', gravity: 5.5, jumpVel: 9.2, // Authentic tiny dwarf-planet gravity (0.03g) -> epic low-G leaps!
    skyTop: 0x03050c, skyMid: 0x0b1024, skyHoriz: 0x1b2238,
    fogColor: 0x111626, fogNear: 55, fogFar: 195,
    groundA: 0x62666e, groundB: 0x454850, rockCol: 0x52555e,
    skyProp: 'asteroidBeltSky', weather: 'sparkle',
    features: [
      { id: 'occator', name: 'Occator Crater White Salt Spots', kind: 'saltcrater', x: 0, z: -34, r: 18, h: -3.2, col: 0xf2feff, glow: 0x70f0ff,
        fact: 'Cerealia Facula inside Occator Crater is a dazzling bright white dome of sodium-carbonate salt left behind when salty underground brine erupted and evaporated!' },
      { id: 'ahuna', name: 'Ahuna Mons Cryovolcano', kind: 'icedome', x: 34, z: -14, r: 14, h: 10, col: 0x8a95a6, glow: 0x80dfff,
        fact: 'Ahuna Mons is a lonely 4-km-tall icy cryovolcano! Instead of hot lava, it erupted thick slushy salty water-ice mud from deep inside Ceres.' },
      { id: 'vinalia', name: 'Vinalia Faculae Brine Vents', kind: 'saltcrater', x: -32, z: -14, r: 12, h: -2, col: 0xe6fbff, glow: 0x55e2ff,
        fact: 'NASA’s Dawn orbiter mapped shimmering white salt streaks across Vinalia Faculae, proving Ceres still harbors deep pockets of briny liquid beneath its crust!' }
    ]
  },
  moon: {
    mode: 'solid', gravity: 7.2, jumpVel: 9.6, // True 1/6th Lunar low-G bounce!
    skyTop: 0x020308, skyMid: 0x060914, skyHoriz: 0x12182b,
    fogColor: 0x0c101d, fogNear: 65, fogFar: 210,
    groundA: 0xb0b5bf, groundB: 0x7e838f, rockCol: 0x8b909c,
    skyProp: 'earthRise', weather: 'none',
    features: [
      { id: 'tranquility', name: 'Sea of Tranquility Lander', kind: 'lander', x: -24, z: -20, r: 10, h: 0, col: 0xffc83d, glow: 0xffd24a,
        fact: 'In July 1969, Apollo 11’s gold-foil Lunar Module Eagle landed right here in the Sea of Tranquility — with no wind or rain, the astronauts’ bootprints remain intact!' },
      { id: 'tycho', name: 'Tycho Crater Central Peak', kind: 'craterpeak', x: 4, z: -38, r: 19, h: 9.5, col: 0xcbd0db, glow: 0x62f0ff,
        fact: 'Tycho is a dramatic young 85-km crater whose bright powdery ejecta rays stretch over 1,500 km across the Moon’s face!' },
      { id: 'southpole', name: 'South Pole Ice Crater', kind: 'saltcrater', x: 34, z: -12, r: 14, h: -3.5, col: 0xaadfff, glow: 0x55d8ff,
        fact: 'Deep craters near the Lunar South Pole never see direct sunlight, trapping frozen water ice that future Artemis astronauts will turn into drinking water and rocket fuel!' }
    ]
  },
  mercury: {
    mode: 'solid', gravity: 13.5, jumpVel: 10.5,
    skyTop: 0x020206, skyMid: 0x090a14, skyHoriz: 0x241d1c,
    fogColor: 0x16141a, fogNear: 60, fogFar: 205,
    groundA: 0x8a867f, groundB: 0x5e5b56, rockCol: 0x706c66,
    skyProp: 'giantSun', weather: 'none',
    features: [
      { id: 'caloris', name: 'Caloris Basin Crater Rim', kind: 'craterpeak', x: 0, z: -36, r: 20, h: 9, col: 0x9c968e, glow: 0xffb830,
        fact: 'Caloris Basin is a 1,550-km wide impact basin ringed by 2-km-tall mountains — the shockwave from its formation even jumbled terrain on the exact opposite side of Mercury!' },
      { id: 'rupes', name: 'Discovery Rupes Tectonic Cliff', kind: 'spire', x: -34, z: -14, r: 14, h: 11, col: 0x736f6a, glow: 0xff9f45,
        fact: 'As Mercury’s gigantic iron core slowly cooled over billions of years, the whole planet shrank by 14 km, buckling its crust into towering cliffs called lobate scarps!' },
      { id: 'polarice', name: 'Shadowed Polar Water Ice', kind: 'saltcrater', x: 34, z: -12, r: 13, h: -3, col: 0xb8f0ff, glow: 0x55e2ff,
        fact: 'Even though Mercury’s sunlit equator reaches 430 °C, its 0.03° tilt keeps polar crater floors in eternal shadow at -180 °C — preserving real water ice!' }
    ]
  },
  earth: {
    mode: 'solid', gravity: 22.0, jumpVel: 11.2,
    skyTop: 0x061430, skyMid: 0x13386b, skyHoriz: 0x2b7a9e,
    fogColor: 0x183c63, fogNear: 55, fogFar: 190,
    groundA: 0x358c56, groundB: 0x246142, rockCol: 0x5e6975,
    skyProp: 'aurora', weather: 'sparkle',
    features: [
      { id: 'aurora_obs', name: 'Aurora Borealis Observatory', kind: 'beacon', x: 0, z: -34, r: 12, h: 4, col: 0x52ff9b, glow: 0x52ff9b,
        fact: 'Earth’s strong magnetic field channels charged solar-wind particles toward the poles, exciting oxygen and nitrogen atoms into shimmering green and violet auroras!' },
      { id: 'alpine', name: 'Tectonic Mountain Ridge', kind: 'spire', x: -34, z: -16, r: 16, h: 14, col: 0x62707d, glow: 0xdceeff,
        fact: 'Earth is the only known planet with active plate tectonics — slowly colliding continents to push up dramatic mountain ranges like the Himalayas!' },
      { id: 'oceanbay', name: 'Liquid Ocean Tidepool Bay', kind: 'lake', x: 34, z: -12, r: 16, h: -2.2, col: 0x1f82e6, glow: 0x55e2ff,
        fact: 'Over 71% of Earth is covered by liquid water oceans — stabilized by our Goldilocks Zone distance from the Sun and stirred into tides by our Moon’s gravity!' }
    ]
  },
  pluto: {
    mode: 'solid', gravity: 6.2, jumpVel: 9.4,
    skyTop: 0x040717, skyMid: 0x142042, skyHoriz: 0x45699e, // Pluto's real hazy blue nitrogen sky!
    fogColor: 0x233352, fogNear: 55, fogFar: 190,
    groundA: 0xb89684, groundB: 0x6e4338, rockCol: 0x825548,
    skyProp: 'charonBig', weather: 'snow',
    features: [
      { id: 'tombaugh', name: 'Tombaugh Regio (Heart Glacier)', kind: 'heartglacier', x: 0, z: -34, r: 20, h: -1.2, col: 0xf7efe8, glow: 0xffa6d0,
        fact: 'Sputnik Planitia — the left lobe of Pluto’s giant heart-shaped Tombaugh Regio — is a vast convecting glacier of soft frozen nitrogen ice constantly renewing itself!' },
      { id: 'norgay', name: 'Norgay Montes Water-Ice Peaks', kind: 'spire', x: -34, z: -14, r: 15, h: 13, col: 0xc2d5e6, glow: 0x80dfff,
        fact: 'At -229 °C on Pluto, ordinary water ice freezes as hard as solid granite — forming jagged 3.5-km-tall mountains named Norgay Montes!' },
      { id: 'wright', name: 'Wright Mons Ice Cryovolcano', kind: 'volcano', x: 34, z: -14, r: 16, h: 11, col: 0x99878a, glow: 0x6ee7ff,
        fact: 'Wright Mons is a massive 4-km-tall ice volcano with a deep summit depression, suggesting Pluto’s interior stayed warm enough to erupt icy slush!' }
    ]
  },
  haumea: {
    mode: 'solid', gravity: 5.8, jumpVel: 9.2,
    skyTop: 0x030714, skyMid: 0x0c1936, skyHoriz: 0x1f3863,
    fogColor: 0x122240, fogNear: 60, fogFar: 200,
    groundA: 0xdcebf7, groundB: 0xaac4db, rockCol: 0xb8d2e8,
    skyProp: 'haumeaRingSky', weather: 'sparkle',
    features: [
      { id: 'redspot', name: 'Haumea Dark Red Mineral Spot', kind: 'saltcrater', x: 0, z: -34, r: 17, h: -2.5, col: 0xb34739, glow: 0xff7b66,
        fact: 'Standing out sharply against Haumea’s blindingly white crystalline water-ice crust is a vast dark red iron-rich mineral patch — likely scarred by an ancient impact!' },
      { id: 'iceridge', name: 'Crystalline Water-Ice Spires', kind: 'spire', x: -34, z: -14, r: 14, h: 11, col: 0xe8f6ff, glow: 0x70f0ff,
        fact: 'Haumea spins once every 3.9 hours — the fastest rotation of any large world in the Solar System — stretching the dwarf planet into an oval egg!' },
      { id: 'ringwatch', name: 'Ring-Shadow Overlook', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0x9ce8ff, glow: 0xff74c6,
        fact: 'In 2017, astronomers watching Haumea cross in front of a distant star discovered a crisp 70-km-wide icy ring circling this tiny Kuiper Belt world!' }
    ]
  },
  makemake: {
    mode: 'solid', gravity: 6.0, jumpVel: 9.3,
    skyTop: 0x06040f, skyMid: 0x1b1024, skyHoriz: 0x3b1f24,
    fogColor: 0x24141c, fogNear: 55, fogFar: 195,
    groundA: 0xb56647, groundB: 0x7d3f29, rockCol: 0x914c33,
    skyProp: 'mk2Sky', weather: 'snow',
    features: [
      { id: 'methaneplains', name: 'Frozen Methane Snow Plains', kind: 'saltcrater', x: 0, z: -34, r: 18, h: -1.8, col: 0xebb596, glow: 0xff9f45,
        fact: 'Makemake’s surface is blanketed in frozen pellets of methane and ethane snow — baked over eons by cosmic rays into warm reddish-brown organic tholins!' },
      { id: 'tholindunes', name: 'Red Tholin Frost Ridges', kind: 'spire', x: -34, z: -14, r: 15, h: 10, col: 0xa34d31, glow: 0xffb36b,
        fact: 'Named after the Rapa Nui creator deity of Easter Island, Makemake orbits 45.8 AU from the Sun and takes 306 Earth years for a single orbit!' },
      { id: 'mk2beacon', name: 'MK 2 Moon Tracker Array', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0xd9855e, glow: 0x55e2ff,
        fact: 'Makemake’s tiny moon MK 2 is as dark as charcoal — reflecting just 4% of sunlight — which kept it hidden until Hubble spotted it in 2016!' }
    ]
  },
  eris: {
    mode: 'solid', gravity: 6.8, jumpVel: 9.6,
    skyTop: 0x010208, skyMid: 0x080f24, skyHoriz: 0x182747,
    fogColor: 0x0f182e, fogNear: 60, fogFar: 205,
    groundA: 0xe6effa, groundB: 0xb8cae0, rockCol: 0xcbd8eb,
    skyProp: 'dysnomiaSky', weather: 'snow',
    features: [
      { id: 'frostridge', name: '96%-Albedo Methane Frost Ridge', kind: 'icedome', x: 0, z: -36, r: 17, h: 12, col: 0xffffff, glow: 0x70f0ff,
        fact: 'Eris is one of the brightest reflective worlds in the Solar System! At 68 AU from the Sun, its thin atmosphere freezes solid and falls as fresh glittering white frost.' },
      { id: 'dysnomia_obs', name: 'Dysnomia Overlook Beacon', kind: 'beacon', x: 32, z: -12, r: 11, h: 2, col: 0x99b8e6, glow: 0x55e2ff,
        fact: 'Tracking the 16-day orbit of Eris’s moon Dysnomia revealed that Eris is 27% more massive than Pluto — sparking the 2006 definition of "Dwarf Planet"!' },
      { id: 'scattered_glacier', name: 'Scattered Disc Glacier Basin', kind: 'saltcrater', x: -32, z: -14, r: 15, h: -2.5, col: 0xdceeff, glow: 0x9be2ff,
        fact: 'Eris travels along a wildly stretched 559-year orbit out in the Scattered Disc — swinging as far as 97 AU from the Sun, where sunlight is 9,400× fainter than on Earth!' }
    ]
  },
  europa: {
    mode: 'solid', gravity: 8.0, jumpVel: 9.8,
    skyTop: 0x02050d, skyMid: 0x081529, skyHoriz: 0x1b3759,
    fogColor: 0x10233d, fogNear: 55, fogFar: 195,
    groundA: 0xd9eefc, groundB: 0x9fc2de, rockCol: 0x9e634b,
    skyProp: 'jupiterBig', weather: 'sparkle',
    features: [
      { id: 'borehole', name: 'Subsurface Ocean Cryobot Drill', kind: 'lake', x: 0, z: -34, r: 16, h: -2.2, col: 0x2cb4f0, glow: 0x62f5ff,
        fact: 'Beneath Europa’s 15–25 km thick frozen water-ice crust lies a global salty liquid ocean containing twice as much water as all of Earth’s oceans combined!' },
      { id: 'lineae', name: 'Reddish Tectonic Lineae Ridges', kind: 'spire', x: -34, z: -14, r: 15, h: 9, col: 0xa66349, glow: 0xffaa80,
        fact: 'Jupiter’s enormous gravity flexes Europa as it orbits, cracking its icy shell into thousands of crisscrossing reddish salt-mineral fractures called lineae!' },
      { id: 'plume', name: 'Active Water-Vapor Ice Geyser', kind: 'icedome', x: 32, z: -12, r: 13, h: 8, col: 0xe6f8ff, glow: 0x55e2ff,
        fact: 'Hubble spotted towering plumes of water vapor erupting 200 km high from Europa — letting future flyby spacecraft sample its hidden ocean without even drilling!' }
    ]
  },
  titan: {
    mode: 'solid', gravity: 8.2, jumpVel: 9.8,
    skyTop: 0x452206, skyMid: 0x9e5614, skyHoriz: 0xe09638,
    fogColor: 0xb56d22, fogNear: 30, fogFar: 135,
    groundA: 0x7d5836, groundB: 0x4f3622, rockCol: 0x695443,
    skyProp: 'saturnHaze', weather: 'rain',
    features: [
      { id: 'kraken', name: 'Kraken Mare Methane Shoreline', kind: 'lake', x: 0, z: -34, r: 20, h: -2.2, col: 0x243b45, glow: 0x62f5ff,
        fact: 'Kraken Mare is a vast liquid methane and ethane sea larger than Earth’s Caspian Sea — complete with calm waves, islands, and misty shorelines at -179 °C!' },
      { id: 'huygens', name: 'Huygens Probe Landing Site', kind: 'lander', x: -30, z: -14, r: 11, h: 0, col: 0xe8a045, glow: 0xffd24a,
        fact: 'In 2005, the ESA Huygens lander parachuted onto Titan’s riverbed — photographing smooth, rounded pebbles made of water ice frozen as hard as stone!' },
      { id: 'dragonfly', name: 'Dragonfly Rotorcraft Dune Pad', kind: 'beacon', x: 32, z: -12, r: 11, h: 1.5, col: 0x55e2ff, glow: 0x52ff9b,
        fact: 'Titan’s thick nitrogen atmosphere and gentle gravity make flight remarkably easy — NASA’s nuclear octocopter Dragonfly will hop from dune to dune exploring organic chemistry!' }
    ]
  },
  jupiter: {
    mode: 'clouddeck', gravity: 15.0, jumpVel: 10.6,
    skyTop: 0x3b1a0c, skyMid: 0x9c4d26, skyHoriz: 0xe6b585,
    fogColor: 0xa65932, fogNear: 45, fogFar: 165,
    deckA: 0xc97342, deckB: 0xe8cfa8, accent: 0xff9e5e, weather: 'embers',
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
    skyTop: 0x16142e, skyMid: 0x5e4d3a, skyHoriz: 0xdcc48c,
    fogColor: 0x8f7a56, fogNear: 48, fogFar: 175,
    deckA: 0xd9c084, deckB: 0xb89658, accent: 0xffd878, skyProp: 'saturnRingsOverhead', weather: 'sparkle',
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
    skyTop: 0x062030, skyMid: 0x1b637a, skyHoriz: 0x72dbe8,
    fogColor: 0x3c9fb0, fogNear: 48, fogFar: 175,
    deckA: 0x62d1e0, deckB: 0x3b9fb3, accent: 0x8af5ff, skyProp: 'uranusVerticalRings', weather: 'snow',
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
    skyTop: 0x050e38, skyMid: 0x163599, skyHoriz: 0x3b74ff,
    fogColor: 0x1c41ad, fogNear: 45, fogFar: 165,
    deckA: 0x2652db, deckB: 0x152f8c, accent: 0x70f0ff, weather: 'diamonds',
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
    skyTop: 0x240700, skyMid: 0x802400, skyHoriz: 0xff8c1a,
    fogColor: 0x8f3300, fogNear: 42, fogFar: 160,
    deckA: 0xff8800, deckB: 0xffd24a, accent: 0xffe478, weather: 'embers',
    features: [
      { id: 'corona_arch', name: 'Magnetic Coronal Loop Arch', kind: 'volcano', x: 0, z: -36, r: 16, h: 12, col: 0xff6a00, glow: 0xffe066,
        fact: 'Towering magnetic arches loop glowing plasma tens of thousands of kilometers above the Sun’s surface — snapping suddenly to trigger brilliant solar flares!' },
      { id: 'parker_shield', name: 'Parker Carbon Heat-Shield Deck', kind: 'beacon', x: -32, z: -14, r: 11, h: 2, col: 0xdce6f5, glow: 0x55e2ff,
        fact: 'NASA’s Parker Solar Probe flies directly through the Sun’s million-degree corona protected by an 11.4-cm carbon-composite heat shield keeping its instruments at room temperature!' },
      { id: 'sunspot_overlook', name: 'Magnetic Sunspot Overlook', kind: 'vortex', x: 32, z: -14, r: 14, h: 0, col: 0x5c1800, glow: 0xff9933,
        fact: 'Sunspots look dark only because intense magnetic fields cool them to ~3,500 °C — still hot enough to glow brighter than an arc welder if seen alone!' }
    ]
  },
  comet: {
    mode: 'solid', gravity: 4.5, jumpVel: 8.8, // Ultra-low comet microgravity!
    skyTop: 0x020512, skyMid: 0x081938, skyHoriz: 0x1a4b7a,
    fogColor: 0x0d2442, fogNear: 50, fogFar: 185,
    groundA: 0x3b4454, groundB: 0x1f2533, rockCol: 0x4d5d73,
    skyProp: 'cometIonSky', weather: 'sparkle',
    features: [
      { id: 'ion_jet', name: 'Active Sublimation Gas Jet', kind: 'icedome', x: 0, z: -34, r: 14, h: 10, col: 0x62f0ff, glow: 0x55e2ff,
        fact: 'As Halley’s Comet warms near the Sun, frozen water and CO₂ ice turn directly from solid to gas (sublimation), blasting luminous jets straight into space!' },
      { id: 'dust_vent', name: 'Meteor-Shower Dust Vent', kind: 'saltcrater', x: -30, z: -14, r: 13, h: -2.2, col: 0xffe8b0, glow: 0xffd24a,
        fact: 'Tiny dust grains shed from Halley’s Comet linger along its orbit — whenever Earth passes through them, we get the Eta Aquariids and Orionids meteor showers!' },
      { id: 'rosetta_site', name: 'Comet Nucleus Anchoring Beacon', kind: 'lander', x: 30, z: -12, r: 10, h: 0, col: 0x70f0ff, glow: 0x52ff9b,
        fact: 'A comet’s gravity is tens of thousands of times weaker than Earth’s — real comet landers like ESA’s Philae needed ice screws and harpoons just to stay anchored!' }
    ]
  }
};
