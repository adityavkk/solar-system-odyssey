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

// ============================================================================
// 3D Open-World Planetary Surface Scene Builder & Controller
// ============================================================================
class PlanetSurfaceWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.active = false;
    this.bodyId = null;
    this.spec = null;
    this.mission = null;

    // Surface lighting
    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x2b2440, 1.3);
    this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight(0xfff4d6, 2.2);
    this.sunL.position.set(40, 65, 35);
    this.scene.add(this.sunL);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.astronaut = null;
    this.ship = null;
    this.companion = null;
    this.fx = new ParticleSystem(this.scene, 260);

    // Exploration state
    this.pos = new THREE.Vector3(0, 0, 14);
    this.velY = 0;
    this.grounded = true;
    this.yaw = Math.PI; // facing -Z toward landmarks!
    this.camYaw = Math.PI;
    this.camPitch = 0.28;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.walkTarget = null;
    this.features = [];     // { def, pos, ring, scanned, beacon }
    this.samples = [];      // Collectible mineral/ice samples
    this.weatherPts = null;
    this.skyAnims = [];
    this.basePos = new THREE.Vector3(-12, 0, 12);
    this.shipPos = new THREE.Vector3(11, 0, 15);
    this.nearFeature = null;
    this.nearBase = false;
    this.nearShip = false;
    this.scanBeam = null;
    this.scanBeamT = 0;
  }

  // Analytical terrain height including sculpted volcanoes, craters, canyons & platforms!
  getHeight(x, z) {
    if (!this.spec) return 0;
    if (this.spec.mode === 'clouddeck') {
      // Interconnected elevated sky-walk platforms & bridges at y = 0!
      return 0;
    }
    // Gentle flat landing zone around (0, 14)
    const dLanding = Math.hypot(x, z - 14);
    const flatMask = clamp((dLanding - 10) / 14, 0, 1);

    let h = (fbm2(x * 0.032, z * 0.032, 4) * 3.8 + fbm2(x * 0.09, z * 0.09, 2) * 0.7) * flatMask;

    // Blend in each bespoke sculpted geological landmark!
    for (const f of this.spec.features) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d > f.r * 1.65) continue;
      const u = clamp(d / f.r, 0, 1.65);
      if (f.kind === 'volcano') {
        // Broad shield volcano slope with real sunken summit caldera!
        const cone = Math.max(0, 1 - u * 0.78);
        const shield = Math.pow(cone, 1.35) * f.h;
        const caldera = u < 0.24 ? (1 - u / 0.24) * 3.2 : 0;
        h = lerp(h, shield - caldera, clamp(1.35 - u, 0, 1));
      } else if (f.kind === 'saltcrater' || f.kind === 'heartglacier' || f.kind === 'lake') {
        // Raised crater rim + flat inner floor!
        const rim = Math.exp(-Math.pow((u - 0.92) * 5.2, 2)) * 2.4;
        const bowl = u < 0.92 ? f.h * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        h += rim + bowl;
      } else if (f.kind === 'craterpeak') {
        const rim = Math.exp(-Math.pow((u - 0.92) * 4.5, 2)) * 3.0;
        const bowl = u < 0.92 ? -3.4 * Math.cos((u / 0.92) * Math.PI * 0.5) : 0;
        const peak = u < 0.3 ? Math.pow(1 - u / 0.3, 1.4) * f.h : 0;
        h += rim + bowl + peak;
      } else if (f.kind === 'canyon') {
        // Deep sculpted tectonic trench (Valles Marineris!)
        const trench = Math.exp(-Math.pow((x - f.x) / 9, 2)) * Math.exp(-Math.pow((z - f.z) / 22, 2)) * f.h;
        h += trench;
      } else if (f.kind === 'spire' || f.kind === 'icedome') {
        const peak = Math.pow(Math.max(0, 1 - u), 1.6) * f.h;
        h += peak;
      }
    }
    return h;
  }

  enter(bodyId, mission, look) {
    this.worldGroup.clear();
    this.features = [];
    this.samples = [];
    this.skyAnims = [];
    this.bodyId = bodyId;
    this.mission = mission;
    this.spec = SURFACE_SPECS[bodyId] || SURFACE_SPECS.mars;
    this.active = true;
    this.walkTarget = null;
    this.nearFeature = null;

    // Configure lighting & atmospheric fog to match this world!
    this.scene.background = new THREE.Color(this.spec.skyTop);
    this.scene.fog = new THREE.Fog(this.spec.fogColor, this.spec.fogNear, this.spec.fogFar);
    GLOBAL_SKY_COL.value.setHex(this.spec.skyHoriz);
    GLOBAL_GROUND_COL.value.setHex(this.spec.groundB || this.spec.deckB || 0x22263d);
    GLOBAL_LIGHT_DIR.value.set(0.55, 0.72, 0.42).normalize();

    this._buildSkyDome();
    this._buildSkyProps();
    if (this.spec.mode === 'clouddeck') this._buildCloudDeckWorld();
    else this._buildSolidTerrainWorld();

    this._buildLandmarks();
    this._buildLandingZone(look);
    this._buildCollectibleSamples();
    this._buildWeather();

    // Spawn astronaut right beside the landed spaceship facing the iconic landmarks!
    const sy = this.getHeight(0, 13);
    this.pos.set(0, sy, 13);
    this.velY = 0;
    this.grounded = true;
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.24;
    this.camPos.set(0, sy + 4.5, 22);
    this.camLook.set(0, sy + 1.4, 8);
  }

  exit() {
    this.active = false;
    this.walkTarget = null;
    GLOBAL_SKY_COL.value.setHex(0x9ecbff);
    GLOBAL_GROUND_COL.value.setHex(0x1f2440);
  }

  _buildSkyDome() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(this.spec.skyTop) },
        uMid: { value: new THREE.Color(this.spec.skyMid) },
        uHoriz: { value: new THREE.Color(this.spec.skyHoriz) }
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHoriz; varying vec3 vD;
        void main() {
          float y = clamp(vD.y, 0.0, 1.0);
          vec3 col = y < 0.28 ? mix(uHoriz, uMid, y / 0.28) : mix(uMid, uTop, (y - 0.28) / 0.72);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.worldGroup.add(new THREE.Mesh(new THREE.SphereGeometry(280, 28, 18), mat));

    // Add stars for airless / thin-atmosphere worlds (not thick Venus/Titan overcast!)
    if (!['venus', 'titan', 'jupiter', 'sun'].includes(this.bodyId)) {
      const rng = makeRng(this.bodyId.charCodeAt(0) * 91);
      const n = 750, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const th = rng() * Math.PI * 2, ph = rng() * Math.PI * 0.48;
        const r = 240;
        pos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
        pos[i * 3 + 1] = Math.sin(ph) * r + 8;
        pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xebf4ff, size: 1.6, map: TEX_DOT, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
      this.worldGroup.add(pts);
      if (this.bodyId === 'haumea') this.skyAnims.push({ obj: pts, spinY: 0.14 }); // Fast 3.9-hour spin sky!
    }
  }

  _buildSkyProps() {
    const p = this.spec.skyProp;
    if (p === 'earthRise') {
      const earth = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('earth'), 0x55b8ff, { atmoStrength: 0.85 }));
      earth.position.set(55, 78, -145); earth.scale.setScalar(22);
      this.worldGroup.add(earth); this.skyAnims.push({ obj: earth, spinY: 0.08 });
    } else if (p === 'jupiterBig') {
      const jup = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('jupiter'), 0xe6a874, { atmoStrength: 0.5 }));
      jup.position.set(25, 72, -140); jup.scale.setScalar(48);
      this.worldGroup.add(jup); this.skyAnims.push({ obj: jup, spinY: 0.12 });
    } else if (p === 'charonBig') {
      const ch = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('charon'), 0x99aabb, { atmoStrength: 0.15 }));
      ch.position.set(-45, 72, -135); ch.scale.setScalar(26);
      this.worldGroup.add(ch);
    } else if (p === 'giantSun') {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_CORONA, color: 0xffe490, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(42, 65, -140); s.scale.setScalar(72);
      this.worldGroup.add(s);
    } else if (p === 'saturnRingsOverhead' || p === 'haumeaRingSky' || p === 'uranusVerticalRings') {
      const faint = p !== 'saturnRingsOverhead';
      const rGeo = new THREE.RingGeometry(110, 175, 72);
      const posA = rGeo.attributes.position, uvA = rGeo.attributes.uv;
      for (let i = 0; i < posA.count; i++) {
        const d = Math.hypot(posA.getX(i), posA.getY(i));
        uvA.setXY(i, clamp((d - 110) / 65, 0, 1), 0.5);
      }
      const ring = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ map: makeRingTexture(faint), transparent: true, opacity: faint ? 0.55 : 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      ring.position.set(0, -15, -40);
      ring.rotation.set(p === 'uranusVerticalRings' ? 0.15 : 1.15, p === 'uranusVerticalRings' ? 0.35 : 0.1, 0.25);
      this.worldGroup.add(ring);
    } else if (p === 'aurora') {
      // Shimmering 3D Aurora Borealis ribbons across the night sky!
      for (let i = 0; i < 3; i++) {
        const rib = new THREE.Mesh(
          new THREE.PlaneGeometry(180, 26, 24, 2),
          new THREE.MeshBasicMaterial({ color: i % 2 ? 0x52ff9b : 0x8a70ff, transparent: true, opacity: 0.26, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        );
        rib.position.set((i - 1) * 35, 62 + i * 8, -110 - i * 16);
        rib.rotation.y = (i - 1) * 0.25;
        this.worldGroup.add(rib);
        this.skyAnims.push({ obj: rib, wave: i + 1 });
      }
    } else if (p === 'dysnomiaSky' || p === 'mk2Sky') {
      // Tiny piercing pinprick Sun at 45–68 AU + icy moon!
      const sunDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_DOT, color: 0xffffff, blending: THREE.AdditiveBlending, fog: false }));
      sunDot.position.set(55, 85, -160); sunDot.scale.setScalar(6);
      this.worldGroup.add(sunDot);
      const m = new THREE.Mesh(GEO.sphere, sciFiMat(p === 'mk2Sky' ? 0x453e3c : 0xaab4c4));
      m.position.set(-48, 66, -135); m.scale.setScalar(11);
      this.worldGroup.add(m);
    } else if (p === 'martianMoons') {
      const ph = new THREE.Mesh(GEO.dodeca, sciFiMat(0x99877a)); ph.position.set(42, 74, -140); ph.scale.set(5, 3.6, 4);
      this.worldGroup.add(ph);
    }
  }

  _buildSolidTerrainWorld() {
    const size = 160, segs = 76;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(this.spec.groundA);
    const cB = new THREE.Color(this.spec.groundB);
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);

      const t = clamp((y + 4) / 14, 0, 1);
      tmpC.copy(cB).lerp(cA, t);

      // Paint realistic geological landmark colors directly onto terrain vertices!
      for (const f of this.spec.features) {
        const d = Math.hypot(x - f.x, z - f.z);
        if (d < f.r * 0.95) {
          const blend = clamp(1 - d / (f.r * 0.95), 0, 1);
          if (f.kind === 'saltcrater' || f.kind === 'heartglacier') {
            tmpC.lerp(new THREE.Color(f.col), Math.pow(blend, 0.7) * 0.92);
          } else if (f.kind === 'volcano' && d < f.r * 0.25) {
            tmpC.lerp(new THREE.Color(f.glow), (1 - d / (f.r * 0.25)) * 0.85);
          }
        }
      }
      colors[i * 3] = tmpC.r; colors[i * 3 + 1] = tmpC.g; colors[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const icyWorld = ['europa', 'pluto', 'haumea', 'eris', 'ceres', 'comet'].includes(this.bodyId);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uCliffCol: { value: new THREE.Color(this.spec.rockCol) },
        uSpec: { value: icyWorld ? 0.42 : 0.14 }
      },
      vertexShader: `
        attribute vec3 color;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vColor = color;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor, uCliffCol;
        uniform float uFogNear, uFogFar, uSpec;
        varying vec3 vColor, vNormalW, vWorldPos;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          // Procedural multi-scale rock/regolith micro-detail grain & strata!
          float g1 = n2(vWorldPos.xz * 0.45);
          float g2 = n2(vWorldPos.xz * 2.1);
          float strata = sin(vWorldPos.y * 3.8 + g1 * 2.5) * 0.5 + 0.5;
          float micro = (g1 * 0.65 + g2 * 0.35) - 0.5;
          // Perturb normal slightly for tactile rocky relief
          vec3 Np = normalize(N + vec3(micro * 0.24, 0.0, (g2 - 0.5) * 0.24));
          // Blend exposed cliff rock on steeper slopes!
          float slope = 1.0 - smoothstep(0.62, 0.90, N.y);
          vec3 albedo = mix(vColor * (0.90 + micro * 0.24), uCliffCol * (0.78 + strata * 0.32), slope * 0.72);
          float diff = max(dot(Np, L), 0.0);
          vec3 hemi = mix(uGroundCol, uSkyCol, Np.y * 0.5 + 0.5) * 0.42;
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(Np, H), 0.0), 26.0) * uSpec * diff;
          vec3 col = albedo * (hemi + diff * 0.98) + vec3(spec);
          // Smooth atmospheric aerial perspective fog
          float dist = length(cameraPosition - vWorldPos);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogF);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.name = 'surface_ground';
    this.worldGroup.add(terrain);

    // Scatter natural boulders & crater rocks (scaled realistically, keeping landing zone clear)
    const rng = makeRng(this.bodyId.charCodeAt(0) * 131 + 7);
    const rockMat = sciFiMat(this.spec.rockCol, { roughness: 0.78, metalness: 0.08 });
    const count = 85;
    const inst = new THREE.InstancedMesh(GEO.dodeca, rockMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 130, z = (rng() - 0.5) * 130;
      if (Math.hypot(x, z - 14) < 15) { dummy.scale.setScalar(0.001); }
      else {
        const y = this.getHeight(x, z);
        const s = 0.28 + Math.pow(rng(), 2.2) * 1.45;
        dummy.position.set(x, y + s * 0.35, z);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(s * 1.2, s * 0.75, s);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(inst);
  }

  _buildCloudDeckWorld() {
    // Swirling volumetric cloud / plasma sea below floating research sky-platforms!
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: new THREE.Color(this.spec.deckA) },
        uB: { value: new THREE.Color(this.spec.deckB) },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uA, uB; uniform float uTime; varying vec2 vUv;
        void main() {
          float w = sin(vUv.x * 22.0 + uTime * 0.35) * 0.5 + cos(vUv.y * 16.0 - uTime * 0.25) * 0.5;
          vec3 col = mix(uA, uB, clamp(w * 0.5 + 0.5, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), cloudMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -14;
    this.worldGroup.add(sea);

    // Interconnected Floating Sci-Fi Sky-Walk Deck & Energy Bridges linking Landing Pad & all 3 Landmarks!
    const deckMat = sciFiMat(0x26314d, { roughness: 0.32, metalness: 0.65 });
    const trimMat = sciFiMat(this.spec.accent, { emissive: this.spec.accent, emissiveIntensity: 0.35 });

    // Central Landing Platform
    const hub = addPart(this.worldGroup, GEO.cyl, deckMat, [0, -0.35, 14], { scale: [17, 0.7, 17] });
    hub.name = 'surface_ground';
    addPart(this.worldGroup, GEO.torusThin, trimMat, [0, 0.04, 14], { scale: 16.6, rot: [Math.PI / 2, 0, 0] });

    // Feature Observation Decks + Luminous Energy Bridges!
    for (const f of this.spec.features) {
      const plat = addPart(this.worldGroup, GEO.cyl, deckMat, [f.x, -0.35, f.z], { scale: [12, 0.7, 12] });
      plat.name = 'surface_ground';
      addPart(this.worldGroup, GEO.torusThin, trimMat, [f.x, 0.04, f.z], { scale: 11.6, rot: [Math.PI / 2, 0, 0] });

      const from = new THREE.Vector3(0, 0, 14), to = new THREE.Vector3(f.x, 0, f.z);
      const mid = from.clone().lerp(to, 0.5);
      const len = from.distanceTo(to);
      const ang = Math.atan2(to.x - from.x, to.z - from.z);
      const bridge = addPart(this.worldGroup, GEO.box, sciFiMat(0x3a527a, { opacity: 0.82, transparent: true }), [mid.x, -0.2, mid.z], { scale: [4.4, 0.35, len], rot: [0, ang, 0] });
      bridge.name = 'surface_ground';
    }
  }

  _buildLandmarks() {
    for (const f of this.spec.features) {
      const g = new THREE.Group();
      const y = this.getHeight(f.x, f.z);
      const pos = new THREE.Vector3(f.x, y, f.z);
      g.position.copy(pos);

      const glowM = new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.85 });
      const mat = sciFiMat(f.col, { roughness: 0.42, metalness: 0.22 });

      if (f.kind === 'volcano') {
        // Glowing lava/plasma summit caldera + rising glow ring
        addPart(g, GEO.sphere, glowM, [0, -0.6, 0], { scale: [3.2, 0.8, 3.2] });
        addPart(g, GEO.torusThin, glowM, [0, 0.4, 0], { scale: 4.5, rot: [Math.PI / 2, 0, 0] });
      } else if (f.kind === 'saltcrater') {
        // Dazzling bright crystalline white sodium-carbonate salt domes!
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = i === 0 ? 0 : 2.6 + (i % 2) * 1.4;
          addPart(g, GEO.octa, sciFiMat(f.col, { roughness: 0.15, metalness: 0.2, emissive: f.col, emissiveIntensity: 0.38 }), [Math.cos(a) * r, 0.8, Math.sin(a) * r], { scale: i === 0 ? [2.8, 1.4, 2.8] : [1.1, 0.9, 1.1] });
        }
      } else if (f.kind === 'rover') {
        // 3D Mars Perseverance-style Rover!
        const rv = new THREE.Group();
        addPart(rv, GEO.box, sciFiMat(0xf0f4fc, { roughness: 0.3 }), [0, 1.1, 0], { scale: [1.6, 0.7, 2.2] });
        addPart(rv, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.7 }), [0, 1.85, 0.7], { scale: [0.1, 1.0, 0.1] });
        addPart(rv, GEO.box, sciFiMat(0xdce6f5), [0, 2.35, 0.7], { scale: [0.65, 0.35, 0.45] });
        addPart(rv, GEO.sphere, glowM, [0, 2.35, 0.95], { scale: 0.12 });
        for (const sx of [-1.05, 1.05]) for (const sz of [-0.9, 0, 0.9]) {
          addPart(rv, GEO.cyl, sciFiMat(0x1f2536, { metalness: 0.7 }), [sx, 0.42, sz], { scale: [0.36, 0.3, 0.36], rot: [0, 0, Math.PI / 2] });
        }
        g.add(rv);
      } else if (f.kind === 'lander') {
        // Gold-foil Apollo / Huygens Science Lander!
        addPart(g, GEO.cyl, sciFiMat(0xffc23d, { roughness: 0.22, metalness: 0.85 }), [0, 1.2, 0], { scale: [1.8, 1.4, 1.8] });
        addPart(g, GEO.box, sciFiMat(0xdce6f5, { roughness: 0.35 }), [0, 2.3, 0], { scale: [1.4, 1.1, 1.4] });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          addPart(g, GEO.cyl, sciFiMat(0x9aa4b5, { metalness: 0.7 }), [Math.cos(a) * 2.1, 0.7, Math.sin(a) * 2.1], { scale: [0.08, 1.6, 0.08], rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] });
        }
      } else if (f.kind === 'lake') {
        // Shimmering liquid water / methane lake surface!
        const pool = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.82, 36), sciFiMat(f.col, { roughness: 0.06, metalness: 0.85, opacity: 0.88, transparent: true }));
        pool.rotation.x = -Math.PI / 2; pool.position.y = 0.65;
        g.add(pool);
      } else if (f.kind === 'vortex') {
        // Swirling glowing atmospheric vortex display above observation deck!
        const r1 = addPart(g, GEO.torusThin, glowM, [0, 1.8, 0], { scale: 4.2, rot: [Math.PI / 2, 0, 0] });
        const r2 = addPart(g, GEO.torusThin, sciFiMat(f.col, { emissive: f.col, emissiveIntensity: 0.5 }), [0, 2.6, 0], { scale: 2.8, rot: [Math.PI / 2, 0, 0] });
        this.skyAnims.push({ obj: r1, spinZ: 0.8 }, { obj: r2, spinZ: -1.3 });
      } else if (f.kind === 'icedome') {
        // Glowing icy cryovolcano / water-plume fountain!
        addPart(g, GEO.cone, sciFiMat(f.col, { roughness: 0.18, metalness: 0.3, emissive: f.glow, emissiveIntensity: 0.25 }), [0, 2.2, 0], { scale: [2.6, 4.5, 2.6] });
      } else if (f.kind === 'heartglacier') {
        // Bright smooth Tombaugh heart ice crystal spire
        addPart(g, GEO.octa, sciFiMat(0xfff5f0, { roughness: 0.15, emissive: 0xffb3d6, emissiveIntensity: 0.25 }), [0, 1.6, 0], { scale: [1.8, 2.6, 1.8] });
      } else {
        // Research Beacon Spire / Observatory
        addPart(g, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.5 }), [0, 2.2, 0], { scale: [0.35, 4.4, 0.35] });
        const orb = addPart(g, GEO.octa, glowM, [0, 4.9, 0], { scale: 0.75 });
        this.skyAnims.push({ obj: orb, spinY: 1.5 });
      }

      // Sleek Pulsing Ground Scan Ring & Floating Distance Marker
      const ring = addPart(g, GEO.torusThin, glowM, [0, 0.35, 0], { scale: 5.2, rot: [Math.PI / 2, 0, 0] });
      const tag = makeBadgeSprite(f.name, 'rgba(10,16,38,0.82)', '#' + f.glow.toString(16).padStart(6, '0'));
      tag.position.set(0, f.kind === 'volcano' ? 5.2 : 6.2, 0);
      tag.scale.set(7.2, 1.45, 1);
      g.add(tag);

      this.worldGroup.add(g);
      const scanned = !!(SAVE.scannedLandmarks?.[this.bodyId]?.[f.id]);
      this.features.push({ def: f, pos, group: g, ring, tag, scanned });
    }
  }

  _buildLandingZone(look) {
    // Landed 3D Spaceship parked right at Landing Zone!
    const shipY = this.getHeight(this.shipPos.x, this.shipPos.z);
    this.shipPos.y = shipY;
    this.ship = new SpaceshipModel(look);
    this.ship.root.position.copy(this.shipPos);
    this.ship.root.rotation.set(0, -2.5, 0);
    this.ship.setPilotVisible(false);
    this.ship.update(0, { landed: true });
    this.worldGroup.add(this.ship.root);

    const shipTag = makeBadgeSprite('Starship — Launch to Space', 'rgba(10,20,46,0.82)', '#55e2ff');
    shipTag.position.set(this.shipPos.x, shipY + 3.4, this.shipPos.z);
    shipTag.scale.set(6.0, 1.2, 1);
    this.worldGroup.add(shipTag);

    // Local Space Base & Research Companion Droid!
    const baseY = this.getHeight(this.basePos.x, this.basePos.z);
    this.basePos.y = baseY;
    const baseGroup = new THREE.Group();
    baseGroup.position.copy(this.basePos);
    const domeM = sciFiMat(0x70d8ff, { roughness: 0.1, metalness: 0.8, opacity: 0.32, transparent: true });
    addPart(baseGroup, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.65 }), [0, 0.2, 0], { scale: [3.2, 0.4, 3.2] });
    addPart(baseGroup, GEO.sphere, domeM, [0, 0.4, 0], { scale: [2.8, 2.1, 2.8] });
    addPart(baseGroup, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [0, 1.0, 0], { scale: 0.85 });
    this.companion = buildCosmicFriend(this.mission);
    this.companion.position.set(3.2, 0.15, 2.2);
    this.companion.lookAt(0, 0.15, 14);
    baseGroup.add(this.companion);
    const bTag = makeBadgeSprite(`${this.mission.friendName} • Challenges`, 'rgba(18,16,48,0.84)', '#ffd24a');
    bTag.position.set(0, 4.2, 0); bTag.scale.set(6.4, 1.3, 1);
    baseGroup.add(bTag);
    this.worldGroup.add(baseGroup);

    // Playable 3D Astronaut!
    this.astronaut = new AstronautModel(look);
    this.worldGroup.add(this.astronaut.root);

    // Holographic Scan Laser Beam (shown briefly when scanning a landmark!)
    this.scanBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.45, 1, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.scanBeam.visible = false;
    this.worldGroup.add(this.scanBeam);
  }

  _buildCollectibleSamples() {
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const col = this.spec.features[0]?.glow || 0x55e2ff;
    const mat = sciFiMat(col, { roughness: 0.15, metalness: 0.4, emissive: col, emissiveIntensity: 0.45 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 16 + rng() * 30;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 10;
      const y = this.getHeight(x, z) + 1.0;
      const m = new THREE.Mesh(GEO.octa, mat);
      m.position.set(x, y, z); m.scale.set(0.4, 0.65, 0.4);
      this.worldGroup.add(m);
      this.samples.push({ mesh: m, baseY: y, taken: false, k: i });
    }
  }

  _buildWeather() {
    if (!this.spec.weather || this.spec.weather === 'none') return;
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colMap = { dust: 0xe6956c, embers: 0xffaa44, snow: 0xebf6ff, rain: 0xf5ba62, diamonds: 0xb8f8ff, sparkle: 0x70f0ff };
    this.weatherPts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: colMap[this.spec.weather] || 0xffffff, size: this.spec.weather === 'diamonds' ? 0.65 : 0.45,
      map: TEX_DOT, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.worldGroup.add(this.weatherPts);
  }

  scanActiveFeature(onScanned) {
    const f = this.nearFeature;
    if (!f) return;
    // Fire glowing holographic scan beam from astronaut to landmark!
    const from = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const to = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const mid = from.clone().lerp(to, 0.5);
    const len = Math.max(0.5, from.distanceTo(to));
    this.scanBeam.position.copy(mid);
    this.scanBeam.scale.set(1, len, 1);
    this.scanBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    this.scanBeam.visible = true;
    this.scanBeamT = 0.85;

    this.fx.burst(to, { count: 32, speed: 6, size: 0.45, colors: [f.def.glow, 0xffffff, 0x55e2ff] });
    audio.fanfare();
    f.scanned = true;
    onScanned(f.def);
  }

  walkToFeature(featId) {
    const f = this.features.find(x => x.def.id === featId);
    if (!f) return;
    this.walkTarget = f.pos.clone();
  }

  update(dt, t, input, callbacks) {
    if (!this.active) return;

    // 1. Player Open-World Movement (WASD / Arrows / Click-to-Walk + Real Gravity Jump + Jetpack!)
    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    let moveX = 0, moveZ = 0;
    const fIn = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const rIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    if (fIn !== 0 || rIn !== 0) {
      this.walkTarget = null;
      moveX = forward.x * fIn + right.x * rIn;
      moveZ = forward.z * fIn + right.z * rIn;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.pos.x, dz = this.walkTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) this.walkTarget = null;
      else { moveX = dx / dist; moveZ = dz / dist; }
    }

    const moving = Math.hypot(moveX, moveZ) > 0.05;
    const speed = input.jetpack ? 16.5 : 11.2;
    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len; moveZ /= len;
      this.pos.x = clamp(this.pos.x + moveX * speed * dt, -68, 68);
      this.pos.z = clamp(this.pos.z + moveZ * speed * dt, -68, 68);
      const wantYaw = Math.atan2(moveX, moveZ);
      let d = wantYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * clamp(dt * 10, 0, 1);
    }

    // Authentic relative planetary gravity jump + smooth Jetpack boost!
    const groundY = this.getHeight(this.pos.x, this.pos.z);
    if (input.jump && this.grounded) {
      this.velY = this.spec.jumpVel;
      this.grounded = false;
      audio.slingshot();
    }
    if (input.jetpack) {
      this.velY = lerp(this.velY, 6.2, clamp(dt * 6, 0, 1));
      this.grounded = false;
      if (Math.random() < 0.45) {
        this.fx.spawn(this.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), { color: 0x55e2ff, size: 0.35, life: 0.35 });
      }
    } else {
      this.velY -= this.spec.gravity * dt;
    }
    this.pos.y += this.velY * dt;
    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      this.velY = 0;
      this.grounded = true;
    }
    if (this.pos.y > groundY + 26) { this.pos.y = groundY + 26; this.velY = Math.min(0, this.velY); }

    // Update Astronaut mesh & animation
    this.astronaut.root.position.copy(this.pos);
    this.astronaut.root.rotation.set(0, this.yaw, 0);
    const animMode = input.jetpack || !this.grounded ? 'jet' : moving ? 'walk' : 'idle';
    this.astronaut.update(t, animMode);

    if (this.companion) this.companion.userData.update(t, 'idle');
    if (this.scanBeamT > 0) {
      this.scanBeamT -= dt;
      if (this.scanBeamT <= 0) this.scanBeam.visible = false;
    }

    // Animate sky props & weather particles
    for (const sa of this.skyAnims) {
      if (sa.spinY) sa.obj.rotation.y += sa.spinY * dt;
      if (sa.spinZ) sa.obj.rotation.z += sa.spinZ * dt;
      if (sa.wave) sa.obj.position.y += Math.sin(t * 1.4 + sa.wave) * 0.04;
    }
    if (this.weatherPts) {
      const a = this.weatherPts.geometry.attributes.position;
      const fall = this.spec.weather === 'embers' ? -2.4 : this.spec.weather === 'diamonds' ? 7.5 : 3.2;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - fall * dt;
        if (y < 0) y = 34;
        if (y > 34) y = 0;
        a.setY(i, y);
      }
      a.needsUpdate = true;
    }

    // Collectible surface samples
    for (const s of this.samples) {
      if (s.taken) continue;
      s.mesh.rotation.y = t * 2 + s.k;
      s.mesh.position.y = s.baseY + Math.sin(t * 3 + s.k) * 0.2;
      if (s.mesh.position.distanceTo(this.pos) < 2.2) {
        s.taken = true;
        s.mesh.visible = false;
        this.fx.burst(s.mesh.position, { count: 14, speed: 4, size: 0.35 });
        callbacks.onSample();
      }
    }

    // Feature proximity detection (auto-highlight nearest landmark!)
    let bestF = null, bestFD = 9.5;
    for (const f of this.features) {
      f.ring.scale.setScalar(5.0 + Math.sin(t * 3) * 0.25);
      const d = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
      if (d < bestFD) { bestFD = d; bestF = f; }
    }
    this.nearFeature = bestF;
    this.nearBase = Math.hypot(this.pos.x - this.basePos.x, this.pos.z - this.basePos.z) < 7.0;
    this.nearShip = Math.hypot(this.pos.x - this.shipPos.x, this.pos.z - this.shipPos.z) < 6.5;

    this.fx.update(dt);
  }

  updateCamera(camera, dt) {
    const dist = 11.5;
    const goalPos = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      this.pos.y + 2.4 + Math.sin(this.camPitch) * dist,
      this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
    );
    const minCamY = this.getHeight(goalPos.x, goalPos.z) + 1.8;
    if (goalPos.y < minCamY) goalPos.y = minCamY;
    const goalLook = new THREE.Vector3(this.pos.x, this.pos.y + 1.8, this.pos.z);

    this.camPos.x = damp(this.camPos.x, goalPos.x, 7.5, dt);
    this.camPos.y = damp(this.camPos.y, goalPos.y, 7.5, dt);
    this.camPos.z = damp(this.camPos.z, goalPos.z, 7.5, dt);
    this.camLook.x = damp(this.camLook.x, goalLook.x, 9, dt);
    this.camLook.y = damp(this.camLook.y, goalLook.y, 9, dt);
    this.camLook.z = damp(this.camLook.z, goalLook.z, 9, dt);

    camera.fov = damp(camera.fov, 54, 5, dt);
    camera.updateProjectionMatrix();
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
}
