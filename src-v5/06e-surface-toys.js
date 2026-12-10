// ============================================================================
// 06e-surface-toys.js — Physical Planetary Toys, Interactive World Science
// Stations, Low-G Gravity-Jump Arcs, Cloud-Deck Storm Conduits & Authentic
// Geological Specimens across ALL 40 Celestial Bodies!
//   • Cryo-geysers + High-Altitude Plume Sample Rings (14 worlds)
//   • Dust Devils / Titan Methane Squalls + Airborne Glide Rings (mars, titan)
//   • Thermal / Volcanic Magma / Solar Spicule Updrafts + Thermal Rings
//   • Low-G Parabolic 3-Ring Gravity-Jump Arcs calibrated to real gravity
//   • Cloud-Deck Sky-Catcher Storm/Conduit Rings + Drop-Probes (5 worlds)
//   • Interactive Signature World Experiment Station on EVERY ONE of 40 worlds
//   • Authentic Named Geological Specimens on all 14 collectible samples/world
// Toys report through callbacks.onToy(kind, info); everything lives in
// worldGroup and is cleanly disposed by exit().
// ============================================================================

const TOY_SPECS = {
  // Scientifically grounded Cryo-Geyser / Outgassing Worlds (5) — real observed plumes or active hydrothermal vents!
  europa:    { geysers: [[24, -4, 1.0], [18, -22, 0.85], [-14, -4, 0.75]], arcs: [{ sx: -16, sz: 5, dir: 0.42 }] },
  enceladus: { geysers: [[0, -28, 1.15], [18, -14, 0.90], [-18, -8, 0.80]], arcs: [{ sx: 16, sz: 6, dir: -0.50 }] },
  triton:    { geysers: [[0, -26, 1.05], [10, -18, 0.85], [-16, -6, 0.75]], arcs: [{ sx: -16, sz: 6, dir: 0.46 }] },
  ceres:     { geysers: [[24, -4, 0.92], [10, -8, 0.72]], arcs: [{ sx: -15, sz: 5, dir: 0.44 }] },
  earth:     { geysers: [[-16, -4, 0.95], [-12, -26, 0.82]] },
  // Pluto & Halley's Comet (dormant at 35 AU) -> authentic Low-G parabolic gravity-jump arcs (no unconfirmed geysers!)
  pluto:     { arcs: [{ sx: -16, sz: 5, dir: 0.36 }, { sx: 18, sz: -10, dir: -0.42 }] },
  comet:     { arcs: [{ sx: -14, sz: 6, dir: 0.38 }, { sx: 15, sz: -6, dir: -0.44 }] },

  // Swirling Dust Devils & Titan Methane Squall Vortices (2) + bonus Low-G Arcs
  mars:      { devils: 3, arcs: [{ sx: -15, sz: 5, dir: 0.42 }] },
  titan:     { devils: 2, squall: true, arcs: [{ sx: 18, sz: 6, dir: 0.28 }] },

  // Volcanic / Thermal / Solar Updrafts (3 — airless Mercury uses 0.38g jump arcs instead of gas vents!)
  io:        { vents: [[8, -16], [-16, -8], [14, 0], [-10, -28]], arcs: [{ sx: -16, sz: 5, dir: 0.36 }] },
  venus:     { vents: [[2, -22], [-14, -8], [18, -2], [-4, -36]] },
  mercury:   { arcs: [{ sx: -16, sz: 5, dir: 0.44 }, { sx: 14, sz: -14, dir: -0.38 }] },
  sun:       { vents: [[0, -14], [-18, -2], [18, -2]], stormRings: true },

  // Low-G Parabolic Gravity-Jump Arc Worlds (23 airless rocky, icy, Kuiper & Oort worlds — no invented geysers!)
  eris:      { arcs: [{ sx: -15, sz: 6, dir: 0.44 }, { sx: 16, sz: -8, dir: -0.42 }] },
  dione:     { arcs: [{ sx: 16, sz: 5, dir: -0.48 }, { sx: -16, sz: -6, dir: 0.44 }] },
  tethys:    { arcs: [{ sx: -16, sz: 5, dir: 0.46 }, { sx: 16, sz: -6, dir: -0.44 }] },
  ariel:     { arcs: [{ sx: -15, sz: 5, dir: 0.42 }, { sx: 16, sz: -8, dir: -0.45 }] },
  quaoar:    { arcs: [{ sx: 15, sz: 6, dir: -0.46 }, { sx: -16, sz: -8, dir: 0.44 }] },
  sedna:     { arcs: [{ sx: -16, sz: 5, dir: 0.40 }, { sx: 15, sz: -7, dir: -0.42 }] },
  gonggong:  { arcs: [{ sx: -16, sz: 6, dir: 0.45 }, { sx: 16, sz: -8, dir: -0.45 }] },
  moon:      { arcs: [{ sx: 14, sz: 4, dir: -0.44 }, { sx: -18, sz: -4, dir: 0.56 }] },
  phobos:    { arcs: [{ sx: 15, sz: 4, dir: -0.46 }, { sx: -16, sz: -6, dir: 0.52 }] },
  deimos:    { arcs: [{ sx: 15, sz: 4, dir: -0.44 }, { sx: -16, sz: -5, dir: 0.50 }] },
  vesta:     { arcs: [{ sx: 15, sz: 5, dir: -0.45 }, { sx: -16, sz: -6, dir: 0.48 }] },
  pallas:    { arcs: [{ sx: -16, sz: 5, dir: 0.46 }, { sx: 16, sz: -6, dir: -0.48 }] },
  ganymede:  { arcs: [{ sx: 16, sz: 5, dir: -0.45 }, { sx: -16, sz: -6, dir: 0.46 }] },
  callisto:  { arcs: [{ sx: -16, sz: 5, dir: 0.44 }, { sx: 16, sz: -8, dir: -0.46 }] },
  mimas:     { arcs: [{ sx: 15, sz: 5, dir: -0.45 }, { sx: -18, sz: -6, dir: 0.52 }] },
  rhea:      { arcs: [{ sx: 16, sz: 5, dir: -0.44 }, { sx: -16, sz: -6, dir: 0.46 }] },
  iapetus:   { arcs: [{ sx: -16, sz: 5, dir: 0.42 }, { sx: 16, sz: -6, dir: -0.44 }] },
  miranda:   { arcs: [{ sx: 14, sz: 4, dir: -0.35 }, { sx: -16, sz: -4, dir: 0.48 }] },
  oberon:    { arcs: [{ sx: -16, sz: 5, dir: 0.44 }, { sx: 16, sz: -8, dir: -0.44 }] },
  charon:    { arcs: [{ sx: -16, sz: 5, dir: 0.46 }, { sx: 16, sz: -6, dir: -0.44 }] },
  chariklo:  { arcs: [{ sx: 16, sz: 5, dir: -0.45 }, { sx: -16, sz: -6, dir: 0.48 }] },
  haumea:    { arcs: [{ sx: 15, sz: 5, dir: -0.42 }, { sx: -16, sz: -6, dir: 0.46 }] },
  makemake:  { arcs: [{ sx: -16, sz: 5, dir: 0.45 }, { sx: 16, sz: -6, dir: -0.45 }] },

  // Cloud-Deck Sky-Catcher Storm & Diamond-Rain Conduit Worlds (4 + sun above = 5)
  jupiter:   { stormRings: true },
  saturn:    { stormRings: true },
  uranus:    { stormRings: true },
  neptune:   { stormRings: true }
};

// Authentic per-world geological specimens on collectible sample canisters (ALL 40 worlds!)
const WORLD_SPECIMENS = {
  moon:      ['Anorthosite Highland Rock', 'Vesicular Mare Basalt', 'Orange Pyroclastic Glass', 'Impact Breccia'],
  mars:      ['Hematite Blueberry Concretion', 'Olivine Basalt', 'Ancient Delta Mudstone', 'Subsurface Water-Ice Lens'],
  titan:     ['Water-Ice River Cobble', 'Tholin Organic Dune Grain', 'Hydrocarbon Evaporite', 'Benzene Cryo-Crystal'],
  europa:    ['Irradiated Salt Crust', 'Cryo-Plume Frost', 'Magnesium Sulfate Vein', 'Sub-Ice Brine Slush'],
  enceladus: ['Tiger-Stripe Plume Frost', 'Silica Nanoparticle Grain', 'Saline Ocean Ice Core', 'Organic Carbon Crystal'],
  io:        ['Sulfur Dioxide Frost', 'Silicate Lava Glass', 'Pyroclastic Ash Clast', 'Sodium Plume Salt'],
  venus:     ['Pyrite Mountain Frost', 'Vesicular Flood Basalt', 'Tessera Metamorphic Rock', 'Sulfuric Basalt Crust'],
  mercury:   ['Graphite-Rich Dark Crust', 'Shadowed Polar Water Ice', 'Sulfur Hollow Deposit', 'Shocked Impact Melt'],
  earth:     ['Coastal Granite Quartz', 'Marine Limestone Fossil', 'Alpine Basalt Cobble', 'Biogenic Amber Soil'],
  pluto:     ['Sputnik Nitrogen Glacier Ice', 'Methane Frost Crystal', 'Red Tholin Organic Grain', 'Granite-Hard Water Ice'],
  ceres:     ['Sodium Carbonate Facula Salt', 'Ammoniated Clay Regolith', 'Cryovolcanic Brine Ice', 'Carbonaceous Chondrite'],
  triton:    ['Pink Nitrogen Ice Crystal', 'Dark Geyser Carbon Soot', 'Frozen CO₂ Frost Grain', 'Ammonia-Water Cryo-Lava'],
  ganymede:  ['Grooved Sulcus Water Ice', 'Dark Clay-Dusted Regolith', 'Hydrated Salt Frost', 'Magneto-Sputtered Ice'],
  callisto:  ['Ancient Carbon-Rich Dust', 'Bright Crater-Ray Ice', 'Hydrated Silicate Clast', 'Valhalla Impact Frost'],
  phobos:    ['Stickney Ejecta Breccia', 'Porous Carbonaceous Regolith', 'Groove-Wall Dust Clast', 'D-Type Asteroid Grain'],
  deimos:    ['Deep Fluffy Dust Blanket', 'Smooth Crater Regolith', 'Porous Chondritic Pebble', 'Martian-Capture Clast'],
  vesta:     ['Howardite Surface Regolith', 'Eucrite Basaltic Lava', 'Diogenite Deep Mantle Rock', 'Rheasilvia Olivine Grain'],
  pallas:    ['Hydrated Phyllosilicate Clay', 'Saline Brine-Altered Breccia', 'Shocked Silicate Grain', 'B-Type Asteroid Clast'],
  mimas:     ['Herschel Basin Ejecta Ice', 'Crystalline Frost Grain', 'Cold Sintered Snow Clast', 'Tidal-Flex Ice Shard'],
  iapetus:   ['Cassini Regio Dark Dust', 'Roncevaux Bright Frost', 'Equatorial Ridge Ice Block', 'Phoebe-Ring Organic Grain'],
  miranda:   ['Verona Rupes Fault Breccia', 'Inverness Corona Ice', 'Ammonia-Water Cryo-Slush', 'Bright Silver Frost'],
  charon:    ['Mordor Macula Red Tholin', 'Ammonia-Hydrate Cryo-Ice', 'Serenity Chasma Frost', 'Crystalline Water-Ice Shard'],
  quaoar:    ['Beyond-Roche Ring Frost', 'Crystalline Water-Ice Grain', 'Dusty Rose Tholin Crust', 'Frozen Methane Pellet'],
  gonggong:  ['Ruby Irradiated Tholin', 'Frozen Methane Frost', 'Dark Crystalline Water Ice', 'Scattered-Disc Ice Grain'],
  sedna:     ['Crimson Oort Tholin Crust', 'Frozen Nitrogen Basin Ice', 'Methane-Methanol Frost', 'Primordial Oort Ice Grain'],
  tethys:    ['Pure Water-Ice Snow Core', 'Red-Arc Stained Ice', 'Odysseus Basin Frost', 'Ithaca Rift Ice Crystal'],
  dione:     ['Eurotas Ice-Cliff Shard', 'Trailing-Face Bright Frost', 'Sputtered Oxygen-Rich Ice', 'Evander Ejecta Crystal'],
  rhea:      ['Inktomi Blue-Ice Ray Shard', 'Ancient Dirty-Snow Core', 'Tirawa Basin Regolith', 'Trace-CO₂ Frost Grain'],
  chariklo:  ['Oiapoque Ring-Ice Grain', 'Carbon-Tholin Dust Clast', 'Buried Crystalline Water Ice', 'Centaur Organic Breccia'],
  ariel:     ['Smooth Cryolava Ice Core', 'Frozen Dry-Ice (CO₂) Frost', 'Kachina Rift Ice Crystal', 'Ammonia-Hydrate Veneer'],
  oberon:    ['Hamlet Dark-Floor Carbon', 'Rose-Grey Irradiated Ice', 'Mommur Fault Ice Block', 'Bright Ejecta Frost Shard'],
  haumea:    ['Crystalline Water-Ice Shard', 'Red Impact Mineral Grain', 'Ring-Shadow Frost Pellet', 'Spin-Flattened Ice Core'],
  makemake:  ['Frozen Methane Snow Pellet', 'Ethane Frost Crystal', 'Warm Red Tholin Grain', 'Kuiper Organic Aggregate'],
  eris:      ['96%-Albedo Methane Frost', 'Nitrogen Snow Crystal', 'Scattered-Disc Ice Core', 'Deep-Freeze Tholin Speck'],
  comet:     ['Primordial Water-Ice Grain', 'Sublimating Dry-Ice Clast', 'Organic Carbon Dust Fluff', 'Pre-Solar Silicate Speck'],
  jupiter:   ['Ammonia Ice Crystal', 'Hydrosulfide Storm Aerosol', 'Metallic-H₂ Flux Reading', 'Upper-Cloud Phosphine Sample'],
  saturn:    ['Golden Ammonia Haze Sample', 'E-Ring Ice Grain', 'Hexagon Jetstream Aerosol', 'Ring-Rain Water Molecule'],
  uranus:    ['Frigid Methane Cloud Crystal', 'Hydrogen Sulfide Aerosol', 'Superionic Mantle Trace', 'Vertical-Ring Ice Speck'],
  neptune:   ['Supersonic Methane Cirrus', 'Deep Diamond-Rain Micro-Gem', 'Cobalt Storm Aerosol', 'Triton-Capture Dust Grain'],
  sun:       ['Coronal Plasma Sample', 'Solar-Wind Helium Ion', 'Magnetic Flux Telemetry', 'Photosphere Granule Spectrum']
};

const PLUME_RING_MSGS = {
  enceladus: 'Captured Enceladus H₂ & organic plume sample!',
  europa:    'Sampled Europa subsurface ocean water-vapor plume!',
  triton:    'Collected Triton dark nitrogen-geyser aerosol!',
  pluto:     'Captured Pluto cryovolcanic nitrogen-methane frost!',
  ceres:     'Collected Ceres Occator salty brine vapor!',
  eris:      'Sampled Eris sublimating methane frost plume!',
  comet:     'Caught Halley’s Comet primordial CO₂ & water-ice jet!',
  earth:     'Rode Old Faithful geothermal steam plume!',
  dione:     'Sampled Dione oxygen-rich cryo-vent mist!',
  tethys:    'Caught Tethys pure water-ice plume crystal!',
  ariel:     'Collected Ariel dry-ice & ammonia cryo-plume!',
  quaoar:    'Sampled Quaoar crystalline water-ice vent!',
  sedna:     'Caught Sedna Oort nitrogen-methane frost jet!',
  gonggong:  'Collected Gonggong ruby methane-ice sublimation plume!',
  mars:      'Rode Martian dust devil updraft into high glide!',
  titan:     'Surfed Titan dense nitrogen-methane squall vortex!',
  io:        'Sampled Io SO₂ & silicate magma thermal updraft!',
  venus:     'Surfed Venus 92-bar supercritical volcanic updraft!',
  mercury:   'Rode Mercury solar-heated crater thermal!',
  sun:       'Surfed incandescent solar coronal spicule updraft!'
};

const STORM_CONDUIT_MSGS = {
  jupiter: 'Surfed Jupiter ammonia storm conduit!',
  saturn:  'Harvested Saturn icy ring-current conduit!',
  uranus:  'Captured Uranus superionic cryo-wind conduit!',
  neptune: 'Caught Neptune supersonic diamond-rain conduit!',
  sun:     'Tapped solar coronal magnetic flux conduit!'
};

// Real surface gravity in Earth g's for live Low-G Gravity-Jump Arc telemetry
const REAL_G_EARTH = {
  moon: 0.165, mars: 0.379, mercury: 0.378, venus: 0.904, earth: 1.0, titan: 0.138,
  europa: 0.134, io: 0.183, ganymede: 0.146, callisto: 0.126, enceladus: 0.011,
  triton: 0.079, pluto: 0.063, ceres: 0.029, vesta: 0.025, pallas: 0.021,
  phobos: 0.0006, deimos: 0.0003, mimas: 0.0065, tethys: 0.015, dione: 0.024,
  rhea: 0.027, iapetus: 0.023, miranda: 0.008, ariel: 0.025, oberon: 0.036,
  charon: 0.030, haumea: 0.041, makemake: 0.051, eris: 0.084, quaoar: 0.046,
  gonggong: 0.051, sedna: 0.037, chariklo: 0.004, comet: 0.0001
};

// Interactive Signature World Experiment Station config per world (ALL 40 worlds!)
function getWorldStationSpec(bodyId) {
  const S = {
    moon: {
      kind: 'retroreflector', label: 'Apollo Laser Retroreflector', accent: 0x34ff8a,
      msg: '🟢 Apollo Laser Retroreflector: Emerald bounce to Earth (384,400 km · 2.56 s round-trip)!'
    },
    mars: {
      kind: 'supercam', label: 'SuperCam Rock-Zapper', accent: 0x55f8ff,
      msg: '⚡ SuperCam LIBS Spectrum: Fe₂O₃ 18% · SiO₂ 45% · Ancient hydrated clay detected!'
    },
    titan: {
      kind: 'sonar', label: 'Kraken Mare Sonar Buoy', accent: 0xffc854,
      msg: '📡 Kraken Mare Sonar Echo: 162 m liquid CH₄/C₂H₆ depth · −179 °C glassy sea!'
    },
    earth: {
      kind: 'aurora', label: 'Aurora Magnetometer', accent: 0x52ff9b,
      msg: '🌿 Magnetosphere Sensor: 50 µT solar-wind shield active · Polar aurora rippling!'
    },
    // Sub-Ice Radar Sounders (Ocean Worlds)
    europa:    { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x55e2ff, msg: '📡 Ice-Penetrating Radar: Global salty ocean detected 18 km below crust!' },
    enceladus: { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x70f4ff, msg: '📡 Sub-Ice Radar: Warm hydrothermal ocean detected 22 km below tiger stripes!' },
    ganymede:  { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x8ce8ff, msg: '📡 Sub-Ice Radar: Stacked saltwater ocean 100 km deep under magnetic shell!' },
    callisto:  { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x7ce6ff, msg: '📡 Sub-Ice Radar: Deep briny subsurface ocean detected 150 km below crust!' },
    triton:    { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0xa6e0ff, msg: '📡 Sub-Ice Radar: Ammonia-water subsurface ocean echo at 45 km depth!' },
    mimas:     { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x80e8ff, msg: '📡 Sub-Ice Radar: Young hidden liquid ocean detected 25 km under Herschel ice!' },
    dione:     { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x62f5ff, msg: '📡 Sub-Ice Radar: Subsurface liquid ocean signature detected 100 km below!' },
    pluto:     { kind: 'radar', label: 'Sub-Ice Radar Sounder', accent: 0x80dfff, msg: '📡 Sub-Ice Radar: Slushy ammonia-rich ocean detected beneath Sputnik Planitia!' },
    // Thermal Magma / Solar Spectrometers
    io:        { kind: 'thermal', label: 'Magma IR Spectrometer', accent: 0xff7c24, msg: '🔥 Infrared Peak: 1,320 K active silicate lava vent detected on Io!' },
    venus:     { kind: 'thermal', label: 'Thermal Barometer', accent: 0xffa838, msg: '🔥 Venus Barometer: 737 K (465 °C) · Crushing 92-bar supercritical CO₂!' },
    mercury:   { kind: 'thermal', label: 'Solar Flux Spectrometer', accent: 0xffd25a, msg: '🔥 Solar Flux Peak: 9,100 W/m² noon sunlight (6.6× Earth) · +430 °C!' },
    sun:       { kind: 'thermal', label: 'Coronal Magnetograph', accent: 0xffe46b, msg: '☀ Solar Corona: 1,500,000 K plasma loop · 3,000 Gauss magnetic flux!' },
    // Gas & Ice Giant Collector Spires
    jupiter:   { kind: 'spire', label: 'Lightning Collector Spire', accent: 0x6ef2ff, msg: '⚡ Barometer: 620 km/h ammonia jet stream · 10× Earth super-lightning!' },
    saturn:    { kind: 'spire', label: 'Ring-Wind Collector Spire', accent: 0xffe288, msg: '⚡ Barometer: 1,650 km/h equatorial jet stream beneath icy ring rain!' },
    uranus:    { kind: 'spire', label: 'Cryo-Diamond Spire', accent: 0x8ef8ff, msg: '💎 Cryo-Spire: −224 °C coldest planetary air · Superionic ice mantle!' },
    neptune:   { kind: 'spire', label: 'Diamond-Rain Collector Spire', accent: 0x9ef8ff, msg: '💎 Barometer: 2,100 km/h supersonic winds · Deep carbon diamond flux!' },
    // Small Bodies, Outer Moons & Kuiper/Oort Escape-Velocity Mass-Drivers & Spectrophotometers
    phobos:    { kind: 'massdriver', label: 'Escape-Velocity Launcher', accent: 0xffc864, msg: '🚀 Escape Velocity: 11.4 m/s — you could throw a baseball into orbit on Phobos!' },
    deimos:    { kind: 'massdriver', label: 'Escape-Velocity Launcher', accent: 0xffd07a, msg: '🚀 Escape Velocity: 5.6 m/s — a fast bicycle sprint could launch you into space!' },
    vesta:     { kind: 'massdriver', label: 'HED Meteorite Mass-Driver', accent: 0xffe082, msg: '🚀 Escape Velocity: 360 m/s — real rocks blasted from Vesta fell to Earth as meteorites!' },
    pallas:    { kind: 'massdriver', label: 'Asteroid Clay Spectrometer', accent: 0x8ce8ff, msg: '🚀 Escape Velocity: 320 m/s — hydrated clay & salty brine locked inside Pallas!' },
    ceres:     { kind: 'massdriver', label: 'Brine-Ice Spectrometer', accent: 0x70f0ff, msg: '🚀 Escape Velocity: 510 m/s — Occator salt domes prove ancient underground brine!' },
    comet:     { kind: 'massdriver', label: 'Micro-G Escape Launcher', accent: 0x78f4ff, msg: '🚀 Escape Velocity: ~2 m/s — one strong jump off Halley’s Comet floats into deep space!' },
    tethys:    { kind: 'massdriver', label: 'Pure-Ice Density Sensor', accent: 0x80eeff, msg: '🚀 Escape Velocity: 394 m/s — Tethys is 94% pure water ice (0.98 g/cm³)!' },
    rhea:      { kind: 'massdriver', label: 'Ice-Ray Spectrophotometer', accent: 0x98e6ff, msg: '🚀 Escape Velocity: 635 m/s — fresh blue water-ice rays from young Inktomi Crater!' },
    iapetus:   { kind: 'massdriver', label: 'Two-Tone Albedo Scanner', accent: 0xf2e4c8, msg: '🚀 Escape Velocity: 573 m/s — Roncevaux snow is 10× brighter than dark Cassini Regio!' },
    miranda:   { kind: 'massdriver', label: 'Verona Cliff Drop-Lidar', accent: 0x8cf4ff, msg: '🚀 Escape Velocity: 193 m/s — a rock dropped off 20-km Verona Rupes falls for 12 minutes!' },
    ariel:     { kind: 'massdriver', label: 'Cryolava Rift Scanner', accent: 0x88f4ff, msg: '🚀 Escape Velocity: 559 m/s — smooth frozen CO₂ & ammonia flows paved Ariel’s valleys!' },
    oberon:    { kind: 'massdriver', label: 'Outer-Moon Mass-Driver', accent: 0xffc8b8, msg: '🚀 Escape Velocity: 727 m/s — dark carbon slush floors ancient 206-km Hamlet Crater!' },
    charon:    { kind: 'massdriver', label: 'Tholin-Pole Spectrometer', accent: 0xff9a7a, msg: '🚀 Escape Velocity: 590 m/s — Pluto’s escaping methane paints Charon’s red north pole!' },
    chariklo:  { kind: 'massdriver', label: 'Twin-Ring Spectrophotometer', accent: 0x88f2ff, msg: '🚀 Escape Velocity: 110 m/s — water-ice rings Oiapoque & Chuí locked in crisp twin bands!' },
    haumea:    { kind: 'massdriver', label: 'Fast-Spin & Ring Sensor', accent: 0x70f0ff, msg: '🚀 Escape Velocity: 810 m/s — 3.9-hour spin stretches Haumea into an icy egg with a ring!' },
    quaoar:    { kind: 'massdriver', label: 'Beyond-Roche Ring Scanner', accent: 0x9ceeff, msg: '🚀 Escape Velocity: 450 m/s — Quaoar’s ring orbits outside the classical Roche limit!' },
    makemake:  { kind: 'massdriver', label: 'Methane-Snow Spectrometer', accent: 0xffb36b, msg: '🚀 Escape Velocity: 740 m/s — frozen methane & ethane pellets bake into warm red tholins!' },
    eris:      { kind: 'massdriver', label: '96%-Albedo Frost Scanner', accent: 0x9be2ff, msg: '🚀 Escape Velocity: 1,380 m/s — Eris’s frozen nitrogen-methane snow reflects 96% of light!' },
    gonggong:  { kind: 'massdriver', label: 'Scattered-Disc Launcher', accent: 0xffb38a, msg: '🚀 Escape Velocity: 780 m/s — swings from 34 to 101 AU on a 554-year resonant orbit!' },
    sedna:     { kind: 'massdriver', label: 'Inner Oort Frontier Beacon', accent: 0xd4a8ff, msg: '🚀 Escape Velocity: 620 m/s — 11,400-year orbit reaches 937 AU into the Oort Cloud!' }
  };
  return S[bodyId] || {
    kind: 'massdriver', label: 'Planetary Field Scanner', accent: 0x6ee7ff,
    msg: '🚀 Planetary Field Scanner: Surface composition & escape velocity logged!'
  };
}

// Descent profiles (Galileo / Cassini / Parker style): depth at signal loss,
// pressure (field strength on the Sun), peak wind, temperature range and the
// 3 cloud layers the probe breaks through, at fractions of the full depth.
const PROBE_PROFILES = {
  jupiter: { title: 'JUPITER', maxKm: 220, p0: 0.3, p1: 24, wind: 620, t0: -145, t1: 152, layers: [
    { at: 0.2, name: 'Ammonia ice clouds', note: 'White NH3 crystal decks at -110 °C' },
    { at: 0.56, name: 'Ammonium hydrosulfide layer', note: 'Rust-gold storm bands' },
    { at: 0.9, name: 'Water clouds and lightning', note: 'Towering storm cells far below the tops' }] },
  saturn: { title: 'SATURN', maxKm: 300, p0: 0.3, p1: 18, wind: 1650, t0: -175, t1: 110, layers: [
    { at: 0.2, name: 'Upper ammonia haze', note: 'Pale-gold haze in 1,600 km/h jets' },
    { at: 0.56, name: 'Hydrosulfide storm deck', note: 'Dense ochre clouds under the ring shadow' },
    { at: 0.9, name: 'Water ice clouds', note: 'Deep, warm and crushing pressure' }] },
  uranus: { title: 'URANUS', maxKm: 260, p0: 0.2, p1: 28, wind: 900, t0: -224, t1: 45, layers: [
    { at: 0.2, name: 'Methane haze', note: 'Coldest planetary air measured: -224 °C' },
    { at: 0.56, name: 'Hydrogen sulfide clouds', note: 'H2S decks below the frozen methane' },
    { at: 0.9, name: 'Ammonia and water clouds', note: 'Above a hot, icy, electric mantle' }] },
  neptune: { title: 'NEPTUNE', maxKm: 280, p0: 0.2, p1: 42, wind: 2100, t0: -214, t1: 185, layers: [
    { at: 0.2, name: 'Methane ice cirrus', note: 'Fastest winds in the Solar System' },
    { at: 0.56, name: 'Hydrogen sulfide storm deck', note: 'Dark vortex currents from inner heat' },
    { at: 0.9, name: 'Deep high-pressure zone', note: 'Where methane may squeeze into diamond rain' }] },
  sun: { title: 'THE SUN', maxKm: 4800, p0: 1, p1: 3000, pressLabel: 'FIELD', pressUnit: 'G', wind: 700000, t0: 1200000, t1: 5500, layers: [
    { at: 0.2, name: 'Million-degree corona', note: 'Thin magnetic plasma over 1,000,000 °C' },
    { at: 0.56, name: 'Chromosphere transition', note: 'Spicule jets along magnetic loops' },
    { at: 0.9, name: 'Photosphere granules', note: '5,500 °C convection cells that make sunlight' }] }
};

const PROBE_DESCENT_T = 9;   // s of streamed telemetry after the probe clears the rim
const PROBE_REWARD = 12;     // paid by onSurfaceToy('probe') in 05j
const _TOY_PLAYER_MID = new THREE.Vector3();
const _TOY_LOOK_DIR = new THREE.Vector3();
const _TOY_TO_SKY = new THREE.Vector3();

function _awardSurfaceCrystals(amount) {
  if (!amount || amount <= 0) return;
  if (typeof SAVE !== 'undefined') {
    SAVE.crystals = (SAVE.crystals || 0) + amount;
    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();
  }
}

function geyserPointsMat(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uErupt: { value: 0 }, uH: { value: 22 }, uColor: { value: new THREE.Color(color) }, uScale: { value: window.innerHeight * 0.5 }, uSwirl: { value: 0 } },
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uErupt, uH, uScale, uSwirl; varying float vA;
      void main() {
        float u = fract(aSeed.x + uTime * (0.28 + aSeed.w * 0.2));
        float h = u * uH * (0.35 + 0.65 * uErupt);
        float r = (0.25 + u * u * 3.2) * aSeed.z * (0.4 + 0.6 * uErupt) + uSwirl * (0.6 + u * 2.5);
        float a = aSeed.y + uTime * (1.0 + uSwirl * 5.0) * (aSeed.w - 0.5 + uSwirl);
        vec3 p = vec3(cos(a) * r, h, sin(a) * r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.08, u) * (1.0 - u) * (0.15 + 0.85 * uErupt);
        gl_PointSize = clamp((1.2 + u * 5.0) * uScale / -mv.z, 1.0, 160.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 12.0) * vA * 0.5;
        gl_FragColor = vec4(uColor * a, a);
      }`
  });
}

function geyserColumn(color, n = 420) {
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random() * 6.283;
    seed[i * 4 + 2] = Math.pow(Math.random(), 0.7); seed[i * 4 + 3] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const pts = new THREE.Points(g, geyserPointsMat(color));
  pts.frustumCulled = false;
  return pts;
}

// Sleek holographic aerial sample gate (delicate sci-fi hairline torus — never blocks planetary vistas!)
function _makeAerialRing(radius, colOuter, colInner = 0xffffff, horizontal = true) {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({
    color: colOuter, transparent: true, opacity: 0.56,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: colInner, transparent: true, opacity: 0.30,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const outer = new THREE.Mesh(GEO.torusThin, outerMat);
  outer.scale.set(radius * 0.92, radius * 0.92, radius * 0.65);
  const inner = new THREE.Mesh(GEO.torusThin, innerMat);
  inner.scale.set(radius * 0.80, radius * 0.80, radius * 0.45);
  const coreMat = new THREE.SpriteMaterial({
    map: TEX_DOT, color: colOuter, transparent: true, opacity: 0.14,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const core = new THREE.Sprite(coreMat);
  core.scale.setScalar(radius * 0.72);
  if (horizontal) {
    outer.rotation.x = Math.PI / 2;
    inner.rotation.x = Math.PI / 2;
  }
  g.add(outer, inner, core);
  return { g, outer, inner, core, outerMat, innerMat, coreMat };
}

function makeTriviaOrbBadge() {
  const tex = makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 56);
    g.addColorStop(0, 'rgba(255, 224, 102, 0.96)');
    g.addColorStop(0.62, 'rgba(85, 226, 255, 0.88)');
    g.addColorStop(1, 'rgba(85, 226, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10, 22, 46, 0.88)';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd85e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = '700 48px Fredoka, system-ui, sans-serif';
    ctx.fillStyle = '#fff9db';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', w / 2, h / 2 + 2);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(1.45, 1.45, 1);
  return sp;
}

const GEO_SAMPLE_ICY = new Set([
  'europa', 'enceladus', 'pluto', 'triton', 'ganymede', 'callisto',
  'mimas', 'tethys', 'dione', 'rhea', 'iapetus', 'miranda', 'ariel', 'oberon',
  'haumea', 'eris', 'charon', 'quaoar', 'makemake', 'gonggong', 'sedna', 'chariklo', 'comet'
]);

function surfaceSampleArchetype(bodyId, spec) {
  if (spec?.mode === 'clouddeck') return 'clouddeck';
  if (bodyId === 'titan') return 'hydrocarbon';
  if (GEO_SAMPLE_ICY.has(bodyId)) return 'icy';
  return 'rocky';
}

function makeSampleCanister(archetype) {
  const accent = archetype === 'hydrocarbon' ? 0xffb84a : archetype === 'icy' ? 0x8ef2ff : 0x55e8ff;
  const g = new THREE.Group();
  const titaniumM = sciFiMat(0xe4edf7, { roughness: 0.14, metalness: 0.90, env: 1, rimColor: accent, rimStrength: 0.45 });
  const capM = sciFiMat(0x28344a, { roughness: 0.36, metalness: 0.78, env: 0.7 });
  const goldM = sciFiMat(0xffc94d, { roughness: 0.18, metalness: 0.88, env: 1 });
  const ledM = new THREE.MeshBasicMaterial({ color: accent });
  // Compact NASA-style cylindrical core-sample tube/canister + handle + telemetry collar
  addPart(g, GEO.cyl, titaniumM, [0, 0, 0], { scale: [0.16, 0.56, 0.16] });
  addPart(g, GEO.cyl, capM, [0, 0.29, 0], { scale: [0.18, 0.08, 0.18] });
  addPart(g, GEO.cyl, capM, [0, -0.29, 0], { scale: [0.18, 0.08, 0.18] });
  addPart(g, GEO.cyl, goldM, [0, 0.12, 0], { scale: [0.17, 0.07, 0.17] });
  addPart(g, GEO.torusThin, ledM, [0, -0.02, 0], { scale: 0.19, rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, titaniumM, [0, 0.37, 0], { scale: 0.09, rot: [0, 0, 0] });
  addPart(g, GEO.sphereLo, ledM, [0, 0.45, 0], { scale: 0.045 });
  return { group: g, accent };
}

function makeGeoSampleSite(archetype, spec, rng, scale = 1.0) {
  const base = new THREE.Group();
  let accent = 0x55e8ff;
  let plume = null;

  if (archetype === 'hydrocarbon') {
    // Titan: Organic Tholin Nodule Cluster seated on pale water-ice gravel + warm amber ping
    accent = 0xffb84a;
    const tholinDark = sciFiMat(0x4f2c14, { roughness: 0.44, metalness: 0.14, rimColor: 0xffb84a, rimStrength: 0.32 });
    const tholinWarm = sciFiMat(0x7c451e, { roughness: 0.38, metalness: 0.18, rimColor: 0xffd078, rimStrength: 0.36 });
    const gravelM = sciFiMat(0xb6c8d4, { roughness: 0.52, metalness: 0.10 });
    addPart(base, GEO.sphereLo, gravelM, [0, 0.04 * scale, 0], { scale: [0.92 * scale, 0.16 * scale, 0.86 * scale] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng() * 0.5;
      const r = (i === 0 ? 0.08 : 0.34 + rng() * 0.22) * scale;
      const ns = (i === 0 ? 0.34 : 0.18 + rng() * 0.14) * scale;
      addPart(base, GEO.sphereLo, i % 2 === 0 ? tholinDark : tholinWarm, [Math.cos(a) * r, ns * 0.65, Math.sin(a) * r], {
        scale: [ns * 1.15, ns * 0.85, ns * 1.05]
      });
    }
  } else if (archetype === 'icy') {
    // Icy Moons / Dwarfs: Glacial Ice-Core Crystalline Vent + subtle pale frost plume
    accent = 0x88f0ff;
    const iceBody = sciFiMat(0xcceeff, { roughness: 0.14, metalness: 0.12, env: 0.9, rimColor: 0xeafaff, rimStrength: 0.52 });
    const iceCore = sciFiMat(0x78c8f0, { roughness: 0.10, metalness: 0.18, env: 1, rimColor: 0xffffff, rimStrength: 0.62 });
    addPart(base, GEO.dodeca, iceBody, [0, 0.22 * scale, 0], { scale: [0.76 * scale, 0.44 * scale, 0.72 * scale], rot: [0.1, rng() * 6, 0.1] });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng() * 0.6;
      addPart(base, GEO.octa, iceCore, [Math.cos(a) * 0.32 * scale, 0.34 * scale, Math.sin(a) * 0.32 * scale], {
        scale: [0.22 * scale, 0.46 * scale, 0.20 * scale], rot: [Math.cos(a) * 0.25, a, -Math.sin(a) * 0.25]
      });
    }
    const plumeMat = new THREE.SpriteMaterial({
      map: TEX_DOT, color: 0xe4f8ff, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    plume = new THREE.Sprite(plumeMat);
    plume.position.set(0, 1.05 * scale, 0);
    plume.scale.set(0.95 * scale, 1.65 * scale, 1);
    base.add(plume);
  } else if (archetype === 'clouddeck') {
    // Gas Giants / Sun observation decks: compact metallic aerosol-sample tripod pod
    accent = spec?.accent || 0x58e4ff;
    const padM = sciFiMat(0x32405c, { roughness: 0.36, metalness: 0.72, env: 0.8 });
    addPart(base, GEO.cyl, padM, [0, 0.10 * scale, 0], { scale: [0.68 * scale, 0.20 * scale, 0.68 * scale] });
    addPart(base, GEO.torusThin, sciFiMat(0xdce6f4, { roughness: 0.24, metalness: 0.82 }), [0, 0.22 * scale, 0], { scale: 0.56 * scale, rot: [Math.PI / 2, 0, 0] });
  } else {
    // Rocky Worlds: Core-Sample Basalt/Mineral Outcrop + metallic bore collar
    accent = 0x55e8ff;
    const baseHex = spec?.rockCol || 0x6b4f3e;
    const rockMain = sciFiMat(baseHex, { roughness: 0.84, metalness: 0.08 });
    const rockDark = sciFiMat(0x3b2c26, { roughness: 0.86, metalness: 0.10 });
    const collarM = sciFiMat(0xc8d8ea, { roughness: 0.24, metalness: 0.84, env: 0.8 });
    addPart(base, GEO.dodeca, rockMain, [0, 0.24 * scale, 0], { scale: [0.82 * scale, 0.46 * scale, 0.76 * scale], rot: [0.15, rng() * 6, 0.12] });
    addPart(base, GEO.dodeca, rockDark, [0.42 * scale, 0.16 * scale, -0.24 * scale], { scale: [0.46 * scale, 0.30 * scale, 0.40 * scale], rot: [0.2, 1.4, 0.1] });
    addPart(base, GEO.dodeca, rockMain, [-0.38 * scale, 0.14 * scale, 0.28 * scale], { scale: [0.40 * scale, 0.24 * scale, 0.36 * scale], rot: [0.1, 2.7, 0.2] });
    addPart(base, GEO.cyl, collarM, [0, 0.48 * scale, 0], { scale: [0.22 * scale, 0.10 * scale, 0.22 * scale] });
  }

  // Clean subtle holographic NASA-cyan / glacial / amber survey beacon ring
  const ringM = new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.52,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const ring = new THREE.Mesh(GEO.torusThin, ringM);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.10;
  ring.scale.setScalar(1.05 * scale);
  base.add(ring);

  return { base, ring, ringM, plume, accent };
}

Object.assign(PlanetSurfaceWorld.prototype, {
  // Authentic world-archetype Geological Science Sample Nodes with real named
  // specimens per world (preserving all collision radii, magnet pull, sample
  // counters, crystal rewards & sound effects 100%).
  _buildCollectibleSamples() {
    this._sampleSites = [];
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const archetype = surfaceSampleArchetype(this.bodyId, this.spec);
    const deck = this.spec.mode === 'clouddeck';
    const specList = WORLD_SPECIMENS[this.bodyId] || (
      archetype === 'icy' ? ['Crystalline Water-Ice Core', 'Cryo-Frost Shard', 'Subsurface Brine Deposit', 'Irradiated Ice Grain']
        : archetype === 'clouddeck' ? ['Upper-Cloud Aerosol', 'Jetstream Crystal', 'Atmospheric Flux Sample', 'Deep-Deck Condensate']
        : ['Planetary Regolith Core', 'Shocked Basalt Clast', 'Impact Breccia Fragment', 'Silicate Mineral Vein']
    );
    for (let i = 0; i < 14; i++) {
      let x, z;
      if (deck) {
        const f = this.spec.features[i % this.spec.features.length];
        const u = 0.25 + (Math.floor(i / this.spec.features.length) / 5) * 0.75 + rng() * 0.05;
        x = lerp(0, f.x, u); z = lerp(14, f.z, u);
      } else {
        const a = (i / 14) * Math.PI * 2;
        const r = 16 + rng() * 30;
        x = Math.cos(a) * r; z = Math.sin(a) * r - 10;
        // Keep Titan samples strictly on dry land outside Kraken Mare shoreline!
        if (this.bodyId === 'titan' && typeof this._clampLakeShorePos === 'function') {
          const sh = this._clampLakeShorePos(x, z, 2.2);
          if (sh.clamped) { x = sh.x; z = sh.z; }
        } else if (this.bodyId === 'earth') {
          const bay = this.spec.features.find(f => f.id === 'oceanbay');
          if (bay && Math.hypot(x - bay.x, z - bay.z) < bay.r * 0.96) {
            const ang = Math.atan2(z - bay.z, x - bay.x);
            x = bay.x + Math.cos(ang) * (bay.r * 1.04);
            z = bay.z + Math.sin(ang) * (bay.r * 1.04);
          }
        }
      }
      const gy = this.getHeight(x, z);
      const site = makeGeoSampleSite(archetype, this.spec, rng, 0.92);
      site.base.position.set(x, gy, z);
      this.worldGroup.add(site.base);

      const can = makeSampleCanister(archetype);
      const y = gy + 0.92;
      can.group.position.set(x, y, z);
      can.group.scale.setScalar(1.15);
      this.worldGroup.add(can.group);

      const specimen = specList[i % specList.length];
      const sampleRec = { mesh: can.group, baseY: y, taken: false, k: i, specimen, accent: site.accent };
      this.samples.push(sampleRec);
      this._sampleSites.push({ sample: sampleRec, ring: site.ring, ringM: site.ringM, plume: site.plume, x, z, k: i });
    }
  },

  _buildToys() {
    this.toys = [];
    this.triviaOrbs = [];
    this._gravityArcs = [];
    this._stormRings = [];
    this._stormCombo = { count: 0, timer: 0 };
    this._worldStation = null;
    this.nearStation = false;
    this.updraft = 0;
    this.probe = null;
    this._skySightingAwarded = false;
    this._pendingSightingBanner = null;
    this._lastPhotoUrl = (typeof window !== 'undefined' && window.PhotoStudio) ? (window.PhotoStudio.lastDataUrl || null) : null;
    this.magnetR = hasGear('sweeper') ? 8.5 : 4.2;

    const ts = TOY_SPECS[this.bodyId] || (this.spec.mode === 'clouddeck'
      ? { stormRings: true }
      : { arcs: [{ sx: 15, sz: 5, dir: -0.45 }] });
    const lift = hasGear('geyserJets') ? 1.4 : 1;

    // 1. Cryo-Geysers + Hovering High-Altitude Plume Sample Rings
    for (const [x, z, k] of ts.geysers || []) {
      const y = this.getHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const pCol = this.bodyId === 'earth' ? 0xe8f4ff : this.bodyId === 'triton' ? 0xe6d4f0 : 0xcfefff;
      const col = geyserColumn(pCol);
      col.material.uniforms.uH.value = 18 + k * 10;
      g.add(col);
      const vent = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, map: TEX_DOT, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      vent.rotation.x = -Math.PI / 2; vent.position.y = 0.12; vent.scale.setScalar(2.6);
      g.add(vent);

      const ringH = clamp(7.5 + k * 4.2, 7.2, 13.5);
      const sampleRing = _makeAerialRing(2.15, 0x62f5ff, 0xffdf72, true);
      sampleRing.g.position.y = ringH;
      g.add(sampleRing.g);

      this.worldGroup.add(g);
      this.toys.push({
        kind: 'geyser', g, col, vent, x, z, baseY: y, k,
        period: 7 + k * 2, phase: Math.random() * 7, erupt: 0,
        lift: 15 * lift * (0.85 + k * 0.2), r: 3.4 + (lift > 1 ? 1.5 : 0),
        rewarded: false,
        ring: sampleRing, ringH, ringCd: 0, ringRewarded: false
      });
    }

    // 2. Swirling Dust Devils (Mars) & Methane Squall Vortices (Titan) + Airborne Glide Rings
    for (let i = 0; i < (ts.devils || 0); i++) {
      const g = new THREE.Group();
      const isSquall = !!ts.squall;
      const col = geyserColumn(isSquall ? 0xdc9a42 : 0xd88a5a, 460);
      col.material.blending = THREE.NormalBlending;
      col.material.uniforms.uSwirl.value = 1;
      col.material.uniforms.uErupt.value = 1;
      col.material.uniforms.uH.value = isSquall ? 22 : 26;
      g.add(col);
      const ringH = 8.4;
      const glideRing = _makeAerialRing(2.3, isSquall ? 0xffc854 : 0xffb35c, 0xffffff, true);
      glideRing.g.position.y = ringH;
      g.add(glideRing.g);
      this.worldGroup.add(g);
      const a = i * 2.3 + (isSquall ? 0.5 : 0);
      let sx = Math.cos(a) * 28, sz = Math.sin(a) * 24 + (isSquall ? 10 : -10);
      if (isSquall && typeof this._clampLakeShorePos === 'function') {
        const sh = this._clampLakeShorePos(sx, sz, 4.5);
        if (sh.clamped) { sx = sh.x; sz = sh.z; }
      }
      g.position.set(sx, this.getHeight(sx, sz), sz);
      this.toys.push({
        kind: 'devil', squall: isSquall, g, col, x: sx, z: sz,
        vx: Math.cos(a + 1.6) * 2.8, vz: Math.sin(a + 1.6) * 2.8,
        lift: (isSquall ? 11.2 : 12.2) * lift, r: 3.8 + (lift > 1 ? 1.2 : 0),
        rewarded: false, ring: glideRing, ringH, ringCd: 0, ringRewarded: false
      });
    }

    // 3. Thermal / Volcanic Magma / Solar Spicule Updrafts + Hovering Thermal Rings
    for (const [x, z] of ts.vents || []) {
      const y = this.getHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const isSun = this.bodyId === 'sun';
      const isMerc = this.bodyId === 'mercury';
      const fCol = isSun ? 0xffe46b : isMerc ? 0xffd066 : 0xff6a20;
      const fis = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: fCol, map: TEX_DOT, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      fis.rotation.x = -Math.PI / 2; fis.position.y = 0.15; fis.scale.set(1.4, 3.6, 1);
      g.add(fis);
      const col = geyserColumn(isSun ? 0xffcf4a : isMerc ? 0xffe094 : 0xff8a3a, 240);
      col.material.uniforms.uErupt.value = 0.65;
      col.material.uniforms.uH.value = 17;
      g.add(col);
      const ringH = 8.0;
      const thermRing = _makeAerialRing(2.1, fCol, 0xffffff, true);
      thermRing.g.position.y = ringH;
      g.add(thermRing.g);
      this.worldGroup.add(g);
      this.toys.push({
        kind: 'vent', g, col, fis, x, z, baseY: y,
        lift: (isSun ? 12.0 : 10.5) * lift, r: 3.2 + (lift > 1 ? 1 : 0),
        rewarded: false, ring: thermRing, ringH, ringCd: 0, ringRewarded: false
      });
    }

    // 4. Low-G Parabolic 3-Ring Gravity-Jump Arcs (calibrated to real world gravity!)
    if (ts.arcs?.length && this.spec.mode !== 'clouddeck') {
      this._buildGravityArcs(ts.arcs);
    }

    // 5. Cloud-Deck Sky-Catcher Storm / Diamond-Rain / Solar-Wind Conduit Rings
    if (ts.stormRings && this.spec.mode === 'clouddeck') {
      this._buildStormConduitRings();
    }

    // 6. Interactive Signature World Experiment Station (ALL 40 Worlds!)
    this._buildWorldStation();

    // 7. 3 Stumble-Upon Field Discovery "?" Geological Survey Stations along sightlines to landmarks!
    const feats = this.spec.features || [];
    const archetype = surfaceSampleArchetype(this.bodyId, this.spec);
    const orbRng = makeRng(this.bodyId.charCodeAt(0) * 89 + 41);
    for (let i = 0; i < Math.min(3, feats.length); i++) {
      const f = feats[i];
      const u = 0.62 + (i % 2) * 0.06;
      let ox = lerp(0, f.x, u);
      let oz = lerp(14, f.z, u);
      if (this.bodyId === 'titan' && typeof this._clampLakeShorePos === 'function') {
        const sh = this._clampLakeShorePos(ox, oz, 2.0);
        if (sh.clamped) { ox = sh.x; oz = sh.z; }
      }
      const oy = this.getHeight(ox, oz);
      const og = new THREE.Group();
      og.position.set(ox, oy, oz);
      const site = makeGeoSampleSite(archetype, this.spec, orbRng, 1.18);
      og.add(site.base);
      const can = makeSampleCanister(archetype);
      const crystal = can.group;
      crystal.position.y = 1.28;
      crystal.scale.setScalar(1.38);
      og.add(crystal);
      const badge = makeTriviaOrbBadge();
      badge.position.y = 2.55;
      og.add(badge);
      this.worldGroup.add(og);
      this.triviaOrbs.push({
        g: og, crystal, badge, ring: site.ring, ringM: site.ringM, plume: site.plume,
        accent: site.accent, x: ox, z: oz, baseY: oy, k: i * 1.9, collected: false
      });
    }
  },

  // --- Low-G Parabolic 3-Ring Gravity-Jump Arcs -----------------------------
  _buildGravityArcs(arcDefs) {
    const grav = this.spec.gravity || 9.8;
    const jv = this.spec.jumpVel || 9.8;
    const rawApex = (jv * jv) / (2 * grav);
    const hangIdeal = (2 * jv) / grav;
    const apexH = clamp(rawApex * 0.70, 3.3, 8.0);
    const span = clamp(hangIdeal * 5.6, 13.5, 24.5);

    for (let ai = 0; ai < arcDefs.length; ai++) {
      const def = arcDefs[ai];
      const dx = Math.sin(def.dir || 0), dz = -Math.cos(def.dir || 0);
      let x0 = def.sx, z0 = def.sz;
      let x2 = x0 + dx * span, z2 = z0 + dz * span;
      if (this.bodyId === 'titan' && typeof this._clampLakeShorePos === 'function') {
        const s0 = this._clampLakeShorePos(x0, z0, 3.0); if (s0.clamped) { x0 = s0.x; z0 = s0.z; }
        const s2 = this._clampLakeShorePos(x2, z2, 3.0); if (s2.clamped) { x2 = s2.x; z2 = s2.z; }
      }
      const x1 = (x0 + x2) * 0.5, z1 = (z0 + z2) * 0.5;
      const y0 = this.getHeight(x0, z0);
      const y1g = this.getHeight(x1, z1);
      const y2 = this.getHeight(x2, z2);
      const peakY = Math.max(y0, y1g, y2) + apexH;

      const pts = [
        new THREE.Vector3(x0, y0 + 2.0, z0),
        new THREE.Vector3(x1, peakY, z1),
        new THREE.Vector3(x2, y2 + 2.1, z2)
      ];
      const yaw = Math.atan2(x2 - x0, z2 - z0);
      const grp = new THREE.Group();
      const rings = [];
      for (let ri = 0; ri < 3; ri++) {
        const col = ri === 2 ? 0xffd24a : ri === 1 ? 0x62f5ff : 0x52ff9b;
        const rObj = _makeAerialRing(2.15, col, 0xffffff, false);
        rObj.g.position.copy(pts[ri]);
        rObj.g.rotation.y = yaw;
        grp.add(rObj.g);
        rings.push({ ...rObj, pos: pts[ri], baseCol: col, hit: false });
      }
      // Graceful glowing ballistic trajectory guide dots connecting Ring 1 -> 2 -> 3 (1 Points draw call)
      const nDots = 24;
      const dPos = new Float32Array(nDots * 3);
      for (let i = 0; i < nDots; i++) {
        const u = i / (nDots - 1);
        const px = lerp(x0, x2, u);
        const pz = lerp(z0, z2, u);
        const baseL = lerp(pts[0].y, pts[2].y, u);
        const liftY = Math.max(0, peakY - (pts[0].y + pts[2].y) * 0.5);
        const py = baseL + 4 * u * (1 - u) * liftY;
        dPos[i * 3] = px; dPos[i * 3 + 1] = py; dPos[i * 3 + 2] = pz;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      const dMat = new THREE.PointsMaterial({
        color: 0x8ef4ff, size: 0.42, map: TEX_DOT,
        transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const dots = new THREE.Points(dGeo, dMat);
      grp.add(dots);
      this.worldGroup.add(grp);
      this._gravityArcs.push({
        grp, rings, dots, dMat,
        groundRefY: Math.min(y0, y2),
        order: 0, // 0=idle, 1=forward (0->1->2), -1=reverse (2->1->0)
        nextIdx: -1,
        timer: 0,
        hangT: 0,
        peakH: 0,
        resetCd: 0,
        completedOnce: false
      });
    }
  },

  // --- Cloud-Deck Sky-Catcher Storm / Diamond-Rain / Solar Conduit Rings ----
  _buildStormConduitRings() {
    const id = this.bodyId;
    const colA = id === 'neptune' || id === 'uranus' ? 0xbef8ff
      : id === 'sun' ? 0xffe066
      : id === 'saturn' ? 0xffe496
      : 0xffa858;
    const colB = id === 'neptune' || id === 'uranus' ? 0xffffff : 0x62f5ff;
    const hub = new THREE.Vector3(0, 0, 14);
    for (const f of this.spec.features || []) {
      const to = new THREE.Vector3(f.x, 0, f.z);
      const dir = to.clone().sub(hub);
      const yaw = Math.atan2(dir.x, dir.z);
      for (const [u, h, isHigh] of [[0.42, 2.6, false], [0.64, 5.2, true]]) {
        const p = hub.clone().lerp(to, u);
        p.y = h;
        const rObj = _makeAerialRing(2.1, isHigh ? colB : colA, 0xffffff, false);
        rObj.g.position.copy(p);
        rObj.g.rotation.y = yaw;
        this.worldGroup.add(rObj.g);
        this._stormRings.push({
          ...rObj, pos: p, x: p.x, z: p.z, isHigh,
          col: isHigh ? colB : colA, cd: 0, rewardedOnce: false, k: u * 11 + f.x
        });
      }
    }
  },

  // --- Interactive Signature World Experiment Station (ALL 40 Worlds!) ------
  _buildWorldStation() {
    const cfg = getWorldStationSpec(this.bodyId);
    const deck = this.spec.mode === 'clouddeck';
    // Varied per-world scenic placement (so stations never feel stamped in the same spot on every planet!)
    const hHash = Array.from(String(this.bodyId || 'w')).reduce((a, c) => (a * 33 + c.charCodeAt(0)) & 0x7fff, 7);
    let sx, sz;
    if (deck) {
      const side = (hHash % 2 === 0) ? -1 : 1;
      sx = side * 8.8;
      sz = 20.5; // Aft-side rim of hub deck (clear of planet-module interactables at z ~ 7)
    } else if (this.bodyId === 'titan') {
      // Place Titan's Kraken Mare Sonar Relay right on the real Kraken Mare shoreline!
      const kraken = this.spec.features.find(f => this._isTitanSea?.(f));
      if (kraken) {
        const ang = 0.28; // slightly east of center shore facing landing pad
        const rMod = this._lakeShapeMod ? this._lakeShapeMod(kraken, Math.PI * 0.5 - ang) : 1.0;
        const shoreR = kraken.r * rMod + 2.2;
        sx = kraken.x + Math.sin(ang) * shoreR;
        sz = kraken.z + Math.cos(ang) * shoreR;
      } else {
        sx = 8.5; sz = -10.5;
      }
    } else if (this.bodyId === 'moon') {
      sx = -9.2; sz = 3.2;
    } else {
      // Place in varied mid-scenic arcs 10–14 m from spawn (clear of landing pad & planet interactables)
      const sectorAngles = [-2.35, -1.95, 2.25, 1.85, -2.65, 2.55];
      const ang = sectorAngles[hHash % sectorAngles.length];
      const rad = 11.2 + (hHash % 5) * 0.9;
      sx = Math.sin(ang) * rad;
      sz = 13 + Math.cos(ang) * rad;
    }
    const sy = this.getHeight(sx, sz);
    const g = new THREE.Group();
    g.position.set(sx, sy, sz);

    const steelM = sciFiMat(0xdce6f5, { roughness: 0.22, metalness: 0.78, env: 1 });
    const darkM = sciFiMat(0x222c46, { roughness: 0.42, metalness: 0.68 });
    const goldM = sciFiMat(0xffc947, { roughness: 0.16, metalness: 0.92, env: 1, rimColor: 0xffeaa0, rimStrength: 0.48 });
    const accM = new THREE.MeshBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.92 });
    const fxObjs = {};

    // Base plinth + pulsing interaction halo ring
    addPart(g, GEO.cyl, darkM, [0, 0.22, 0], { scale: [1.15, 0.44, 1.15] });
    const haloMat = new THREE.MeshBasicMaterial({
      color: cfg.accent, transparent: true, opacity: 0.68,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const halo = addPart(g, GEO.torusThin, haloMat, [0, 0.14, 0], { scale: 2.35, rot: [Math.PI / 2, 0, 0] });

    if (cfg.kind === 'retroreflector') {
      // Moon: Angled Apollo Corner-Cube Laser Retroreflector Prism Array aimed right at Earth!
      addPart(g, GEO.cyl, goldM, [0, 0.65, 0], { scale: [0.14, 0.65, 0.14] });
      addPart(g, GEO.sphereLo, accM, [0, 0.56, 0.24], { scale: 0.08 });
      const panel = new THREE.Group();
      panel.position.set(0, 1.05, 0);
      addPart(panel, GEO.box, goldM, [0, 0, 0], { scale: [1.55, 0.12, 1.05] });
      const prismM = sciFiMat(0xe8fff2, { roughness: 0.05, metalness: 0.95, env: 1, rimColor: 0x34ff8a, rimStrength: 0.7 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          addPart(panel, GEO.octa, prismM, [ix * 0.28, 0.10, iz * 0.30], { scale: 0.095 });
        }
      }
      // Tilt panel toward Earth in the Moon's sky (or crisp upward-left angle)
      const aimDir = this._moonEarthPos ? this._moonEarthPos.clone().sub(new THREE.Vector3(sx, sy + 1.1, sz)).normalize() : new THREE.Vector3(-0.36, 0.16, -0.92).normalize();
      panel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimDir);
      g.add(panel);

      // Reusable bright emerald laser beam straight up toward Earth!
      const beamLen = 180;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x34ff8a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const beam = new THREE.Mesh(GEO.cyl, beamMat);
      beam.position.set(0, 1.1, 0).addScaledVector(aimDir, beamLen * 0.5);
      beam.scale.set(0.085, beamLen, 0.085);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimDir);
      beam.visible = false;
      g.add(beam);
      fxObjs.beam = beam; fxObjs.beamMat = beamMat;
    } else if (cfg.kind === 'supercam') {
      // Mars: SuperCam Tripod Optical Laser Mast + authentic dark olivine target boulder!
      addPart(g, GEO.cyl, steelM, [0, 1.25, 0], { scale: [0.10, 1.9, 0.10] });
      addPart(g, GEO.box, sciFiMat(0xf4f7fc, { roughness: 0.25, metalness: 0.3, env: 0.8 }), [0, 2.25, 0], { scale: [0.68, 0.36, 0.44] });
      addPart(g, GEO.sphereLo, accM, [0.36, 2.25, 0.14], { scale: 0.10 });
      const rx = 2.9, rz = 1.2;
      const ry = this.getHeight(sx + rx, sz + rz) - sy;
      addPart(g, GEO.dodeca, sciFiMat(0x462d24, { roughness: 0.82, metalness: 0.12 }), [rx, ry + 0.36, rz], { scale: [0.78, 0.52, 0.68], rot: [0.2, 0.9, 0.1] });
      const pA = new THREE.Vector3(0.36, 2.25, 0.14);
      const pB = new THREE.Vector3(rx, ry + 0.52, rz);
      const dV = pB.clone().sub(pA);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x55f8ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const beam = new THREE.Mesh(GEO.cyl, beamMat);
      beam.position.copy(pA).lerp(pB, 0.5);
      beam.scale.set(0.045, dV.length(), 0.045);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dV.normalize());
      beam.visible = false;
      g.add(beam);
      fxObjs.beam = beam; fxObjs.beamMat = beamMat;
      fxObjs.targetWorld = new THREE.Vector3(sx + rx, sy + ry + 0.55, sz + rz);
    } else if (cfg.kind === 'sonar') {
      // Titan: Coastal Bathymetry Sonar Relay + Floating Golden Buoy inside Kraken Mare emitting 3 expanding sea ripples!
      addPart(g, GEO.cyl, goldM, [0, 1.05, 0], { scale: [0.22, 1.4, 0.22] });
      addPart(g, GEO.sphere, steelM, [0, 1.95, 0], { scale: [0.56, 0.14, 0.56], rot: [-0.45, 0.2, 0] });
      addPart(g, GEO.sphereLo, accM, [0, 2.25, 0], { scale: 0.16 });
      const kraken = this.spec.features.find(f => this._isTitanSea?.(f));
      const bx = kraken ? kraken.x : 0;
      const bz = kraken ? (kraken.z + kraken.r * 0.45) : -24;
      const by = kraken ? this._lakeMetrics(kraken).waterY : -0.10;
      const buoyGrp = new THREE.Group();
      buoyGrp.position.set(bx, by + 0.08, bz);
      addPart(buoyGrp, GEO.cyl, goldM, [0, 0.25, 0], { scale: [0.68, 0.36, 0.68] });
      addPart(buoyGrp, GEO.cyl, steelM, [0, 0.95, 0], { scale: [0.06, 1.2, 0.06] });
      addPart(buoyGrp, GEO.sphereLo, accM, [0, 1.62, 0], { scale: 0.18 });
      const ripples = [];
      for (let i = 0; i < 3; i++) {
        const rm = new THREE.MeshBasicMaterial({ color: 0xffd260, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 48), rm);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.y = 0.08;
        rMesh.visible = false;
        buoyGrp.add(rMesh);
        ripples.push({ mesh: rMesh, mat: rm });
      }
      this.worldGroup.add(buoyGrp);
      fxObjs.buoy = buoyGrp; fxObjs.buoyY = by + 0.08; fxObjs.waves = ripples;
    } else if (cfg.kind === 'radar' || cfg.kind === 'thermal') {
      // Sub-Ice Radar Sounder (twin dipole boom) OR Thermal Magma / Solar Spectrometer (armored gold IR dome)
      const isRadar = cfg.kind === 'radar';
      addPart(g, GEO.cyl, isRadar ? steelM : goldM, [0, 1.1, 0], { scale: [0.22, 1.6, 0.22] });
      if (isRadar) {
        addPart(g, GEO.box, steelM, [0, 1.85, 0], { scale: [2.8, 0.08, 0.08] });
        for (const ex of [-1.4, 1.4]) addPart(g, GEO.sphereLo, accM, [ex, 1.85, 0], { scale: 0.14 });
      } else {
        addPart(g, GEO.sphere, goldM, [0, 2.0, 0], { scale: [0.62, 0.56, 0.62] });
        addPart(g, GEO.torusThin, accM, [0, 2.0, 0], { scale: 0.85, rot: [Math.PI / 2, 0, 0] });
      }
      const waves = [];
      for (let i = 0; i < 3; i++) {
        const wm = new THREE.MeshBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const wMesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.18, 48), wm);
        wMesh.rotation.x = -Math.PI / 2;
        wMesh.position.y = 0.22;
        wMesh.visible = false;
        g.add(wMesh);
        waves.push({ mesh: wMesh, mat: wm });
      }
      fxObjs.waves = waves;
    } else if (cfg.kind === 'spire') {
      // Gas/Ice Giant Lightning / Diamond-Rain Collector Spire discharging dazzling safe upward plasma arc!
      addPart(g, GEO.cyl, steelM, [0, 2.0, 0], { scale: [0.16, 3.6, 0.16] });
      const spinRing = addPart(g, GEO.torusThin, accM, [0, 2.6, 0], { scale: 0.92, rot: [Math.PI / 2, 0, 0] });
      addPart(g, GEO.octa, goldM, [0, 4.0, 0], { scale: 0.34 });
      const arcMat = new THREE.MeshBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const arc = new THREE.Mesh(GEO.cyl, arcMat);
      arc.position.set(0, 12.5, 0);
      arc.scale.set(0.24, 17.0, 0.24);
      arc.visible = false;
      g.add(arc);
      fxObjs.spinRing = spinRing; fxObjs.beam = arc; fxObjs.beamMat = arcMat;
    } else if (cfg.kind === 'aurora') {
      // Living Earth: Aurora Magnetometer & Wildlife Chime with overhead arching emerald-violet aurora wave!
      addPart(g, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.12, 2.2, 0.12] });
      const orb = addPart(g, GEO.torusThin, accM, [0, 2.55, 0], { scale: 0.56 });
      addPart(g, GEO.sphereLo, accM, [0, 2.55, 0], { scale: 0.18 });
      const ribGeo = new THREE.PlaneGeometry(18, 4.6, 20, 1);
      const rp = ribGeo.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const rx = rp.getX(i);
        rp.setZ(i, Math.sin(rx * 0.38) * 2.2);
        rp.setY(i, rp.getY(i) + Math.cos(rx * 0.25) * 0.8);
      }
      const ribMat = new THREE.MeshBasicMaterial({ color: 0x52ff9b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(0, 9.5, -2.0);
      rib.visible = false;
      g.add(rib);
      fxObjs.spinRing = orb; fxObjs.ribbon = rib; fxObjs.ribMat = ribMat;
    } else {
      // Escape-Velocity Mass-Driver / Ring-Ice Spectrophotometer launching sparkling skyward tracer orb!
      addPart(g, GEO.cyl, steelM, [-0.28, 1.2, 0], { scale: [0.06, 2.1, 0.06] });
      addPart(g, GEO.cyl, steelM, [0.28, 1.2, 0], { scale: [0.06, 2.1, 0.06] });
      addPart(g, GEO.torusThin, goldM, [0, 1.9, 0], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
      addPart(g, GEO.torusThin, accM, [0, 1.15, 0], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
      const tracerMat = new THREE.MeshBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const tracer = new THREE.Mesh(GEO.octa, tracerMat);
      tracer.scale.setScalar(0.42);
      tracer.visible = false;
      const trailMat = new THREE.MeshBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      const trail = new THREE.Mesh(GEO.cyl, trailMat);
      trail.visible = false;
      g.add(tracer, trail);
      fxObjs.tracer = tracer; fxObjs.tracerMat = tracerMat;
      fxObjs.trail = trail; fxObjs.trailMat = trailMat;
    }

    const hexStr = '#' + cfg.accent.toString(16).padStart(6, '0');
    const stId = 'station_' + (cfg.kind || 'lab');
    const stKnown = !window.DiscoveryFog
      || window.DiscoveryFog.isEducatorRevealAll?.()
      || !!(typeof SAVE !== 'undefined' && (SAVE.worldStations?.[this.bodyId] || SAVE.scannedExps?.[this.bodyId]?.[stId]));
    const stInitTxt = stKnown ? `✦ ${cfg.label}` : '◌ Uncharted Field Station';
    const badge = makeSurfaceBadgeSprite(stInitTxt, 'rgba(7,15,34,0.86)', hexStr, 0.62, 'station');
    badge.userData._fogMeta = {
      kind: 'station',
      id: stId,
      realText: `✦ ${cfg.label}`,
      maskedText: '◌ Uncharted Field Station',
      bg: 'rgba(7,15,34,0.86)',
      accent: hexStr,
      worldH: 0.62,
      badgeKind: 'station',
      shownText: stInitTxt
    };
    badge.position.set(0, cfg.kind === 'spire' ? 4.9 : 3.25, 0);
    if (badge.material) badge.material.depthTest = false;
    badge.renderOrder = 8;
    g.add(badge);
    this._trackSurfaceTag?.(badge);
    this.worldGroup.add(g);

    this._worldStation = {
      g, halo, haloMat, cfg, fxObjs, badge,
      x: sx, y: sy, z: sz,
      cd: 0, animT: 0, animDur: 3.2, rewarded: false
    };
  },

  triggerWorldStation() {
    const st = this._worldStation;
    if (!st || st.cd > 0) return false;
    st.cd = 6.0;
    st.animT = st.animDur;
    const isFirst = !st.rewarded;
    st.rewarded = true;
    if (typeof SAVE !== 'undefined') {
      SAVE.worldStations = SAVE.worldStations || {};
      SAVE.worldStations[this.bodyId] = true;
    }
    if (st.badge?.userData?._fogMeta && typeof updateSurfaceBadgeSprite === 'function') {
      const m = st.badge.userData._fogMeta;
      if (m.shownText !== m.realText) {
        updateSurfaceBadgeSprite(st.badge, m.realText, m.bg, m.accent, m.worldH, m.badgeKind);
        m.shownText = m.realText;
      }
    }
    const rewardTxt = isFirst ? ' · <b>+6 ◆</b>' : '';
    if (isFirst) _awardSurfaceCrystals(6);

    const wp = new THREE.Vector3(st.x, st.y + 1.6, st.z);
    this.fx.burst(wp, { count: 28, speed: 6.4, size: 0.42, life: 0.85, colors: [st.cfg.accent, 0xffffff, 0xffd24a] });

    if (st.cfg.kind === 'retroreflector') {
      audio?.tone?.(980, { type: 'sine', dur: 0.55, vol: 0.13, slide: 1960, echo: true });
      audio?.tone?.(490, { type: 'triangle', dur: 0.45, vol: 0.08, at: 0.12, slide: 1480, echo: true });
    } else if (st.cfg.kind === 'supercam') {
      audio?.tone?.(1320, { type: 'sawtooth', dur: 0.22, vol: 0.11, slide: 420, lp: 2800 });
      if (st.fxObjs.targetWorld) {
        this.fx.burst(st.fxObjs.targetWorld, { count: 32, speed: 6.8, size: 0.44, life: 0.78, colors: [0x55f8ff, 0xffb84a, 0xffffff] });
      }
    } else if (st.cfg.kind === 'sonar' || st.cfg.kind === 'radar') {
      audio?.tone?.(420, { type: 'sine', dur: 0.65, vol: 0.14, slide: 210, echo: true });
      audio?.tone?.(840, { type: 'sine', dur: 0.45, vol: 0.07, at: 0.25, slide: 620, echo: true });
    } else if (st.cfg.kind === 'aurora') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        audio?.tone?.(f, { type: 'sine', dur: 0.9, vol: 0.08, at: i * 0.09, echo: true }));
    } else if (st.cfg.kind === 'spire') {
      audio?.noise?.({ dur: 0.35, vol: 0.14, freq: 2400, type: 'bandpass', q: 2.2 });
      audio?.tone?.(680, { type: 'triangle', dur: 0.4, vol: 0.11, slide: 1520, echo: true });
    } else if (st.cfg.kind === 'thermal') {
      audio?.tone?.(196, { type: 'triangle', dur: 0.6, vol: 0.14, slide: 392, echo: true });
    } else {
      audio?.tone?.(340, { type: 'sine', dur: 0.55, vol: 0.12, slide: 1280, echo: true });
    }
    if (typeof showBanner === 'function') showBanner(`${st.cfg.msg}${rewardTxt}`, 3.6);
    return true;
  },

  _exitToys() {
    this.toys = [];
    this.triviaOrbs = [];
    this._sampleSites = [];
    this._gravityArcs = [];
    this._stormRings = [];
    this._stormCombo = { count: 0, timer: 0 };
    this._worldStation = null;
    this.nearStation = false;
    this.updraft = 0;
    this.probe = null;
    this._skySightingAwarded = false;
    this._pendingSightingBanner = null;
    this._lastPhotoUrl = null;
    if (this.rover) { this.rover.active = false; this.rover.model = null; }
  },

  _awardSkySighting(sighting) {
    if (this._skySightingAwarded || !sighting) return false;
    this._skySightingAwarded = true;
    _awardSurfaceCrystals(10);
    audio?.crystal?.(true);
    const lbl = sighting.label || 'Cosmic Phenomenon';
    const art = /^[AEIOU]/i.test(lbl) ? 'an' : 'a';
    const msg = `✨ <b>Cosmic Sighting!</b> Spotted ${art} ${lbl} (+10 ◆)`;
    if (typeof showBanner === 'function') showBanner(msg, 4.2);
    if (typeof window !== 'undefined' && window.PhotoStudio?.active) {
      this._pendingSightingBanner = msg;
    }
    return true;
  },

  _checkSkySighting(forcePhoto = false) {
    if (!this.active) return false;
    const ps = typeof window !== 'undefined' ? window.PhotoStudio : null;
    if (this._pendingSightingBanner && (!ps || !ps.active)) {
      if (typeof showBanner === 'function') showBanner(this._pendingSightingBanner, 3.6);
      this._pendingSightingBanner = null;
    }
    if (this._skySightingAwarded || typeof this.getActiveSkySighting !== 'function') return false;
    const curPhotoUrl = ps ? (ps.lastDataUrl || null) : null;
    const photoCaptured = forcePhoto || !!(curPhotoUrl && curPhotoUrl !== this._lastPhotoUrl);
    if (curPhotoUrl && curPhotoUrl !== this._lastPhotoUrl) this._lastPhotoUrl = curPhotoUrl;
    const visorOn = !!(typeof window !== 'undefined' && window.SurfaceExpedition?.visorOpen);
    if (!visorOn && !photoCaptured) return false;
    const sighting = this.getActiveSkySighting();
    if (!sighting || !sighting.worldPos) return false;

    const camObj = (typeof camera !== 'undefined' && camera) ? camera : null;
    let origin;
    if (camObj && typeof camObj.getWorldDirection === 'function') {
      camObj.getWorldDirection(_TOY_LOOK_DIR);
      origin = camObj.position;
    } else {
      _TOY_LOOK_DIR.copy(this.camLook).sub(this.camPos);
      if (_TOY_LOOK_DIR.lengthSq() > 1e-6) _TOY_LOOK_DIR.normalize();
      else _TOY_LOOK_DIR.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      origin = this.camPos;
    }
    _TOY_TO_SKY.copy(sighting.worldPos).sub(origin);
    if (_TOY_TO_SKY.lengthSq() <= 1e-6) return false;
    _TOY_TO_SKY.normalize();
    if (_TOY_LOOK_DIR.dot(_TOY_TO_SKY) > 0.72) {
      return this._awardSkySighting(sighting);
    }
    return false;
  },

  _updateToys(dt, t, callbacks) {
    this.updraft = 0;
    const inDrone = !!this.drone?.active;
    const playerMid = _TOY_PLAYER_MID.set(this.pos.x, this.pos.y + 1.0, this.pos.z);

    // 1. Geysers, Dust Devils / Squalls & Thermal Vents (+ Hovering Sample Rings!)
    for (const ty of this.toys || []) {
      if (ty.kind === 'geyser') {
        const c = ((t + ty.phase) % ty.period) / ty.period;
        const goal = c < 0.45 ? 1 : c < 0.55 ? 0.35 : 0.06;
        ty.erupt = damp(ty.erupt, goal, goal > ty.erupt ? 6 : 2, dt);
        ty.col.material.uniforms.uErupt.value = ty.erupt;
        ty.vent.material.opacity = 0.35 + ty.erupt * 0.6;
      } else if (ty.kind === 'devil') {
        ty.vx += (Math.random() - 0.5) * dt * 4; ty.vz += (Math.random() - 0.5) * dt * 4;
        if (Math.hypot(ty.x, ty.z + 10) > 48) { ty.vx -= ty.x * dt * 0.05; ty.vz -= (ty.z + 10) * dt * 0.05; }
        const sp = Math.hypot(ty.vx, ty.vz); if (sp > 4.2) { ty.vx *= 4.2 / sp; ty.vz *= 4.2 / sp; }
        ty.x += ty.vx * dt; ty.z += ty.vz * dt;
        // Keep Titan methane squalls strictly outside Kraken Mare shoreline!
        if (ty.squall && typeof this._clampLakeShorePos === 'function') {
          const sh = this._clampLakeShorePos(ty.x, ty.z, 3.8);
          if (sh.clamped) {
            ty.x = sh.x; ty.z = sh.z;
            ty.vx = sh.nx * 2.4; ty.vz = sh.nz * 2.4;
          }
        }
        ty.g.position.set(ty.x, this.getHeight(ty.x, ty.z), ty.z);
        ty.erupt = 1;
      } else if (ty.kind === 'vent') {
        ty.erupt = 0.7 + Math.sin(t * 2 + ty.x) * 0.2;
        ty.fis.material.opacity = 0.6 + Math.sin(t * 7 + ty.z) * 0.25;
      }
      const d = Math.hypot(this.pos.x - ty.x, this.pos.z - ty.z);
      const baseY = ty.kind === 'devil' ? ty.g.position.y : ty.baseY;
      if (!inDrone && d < ty.r && ty.erupt > 0.5 && this.pos.y < baseY + 24) {
        this.updraft = Math.max(this.updraft, ty.lift * (1 - d / (ty.r * 1.6)));
        if (Math.random() < 0.5) this.fx.spawn(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), { color: ty.kind === 'vent' ? 0xffb070 : 0xe8f8ff, size: 0.5, life: 0.5, vel: new THREE.Vector3(0, 8, 0) });
        if (!ty.rewarded) {
          ty.rewarded = true;
          audio.boost();
          callbacks.onToy?.(ty.kind, { bodyId: this.bodyId });
        }
      }

      // Hovering Plume / Glide / Thermal Sample Ring logic
      if (ty.ring) {
        if (ty.ringCd > 0) {
          ty.ringCd = Math.max(0, ty.ringCd - dt);
          ty.ring.g.visible = false;
        } else {
          ty.ring.g.visible = true;
          ty.ring.g.position.y = ty.ringH + Math.sin(t * 2.6 + ty.x) * 0.35;
          ty.ring.outer.rotation.z = t * 1.4;
          ty.ring.inner.rotation.z = -t * 2.1;
          const pScale = 0.96 + Math.sin(t * 4.2 + ty.z) * 0.08;
          ty.ring.g.scale.setScalar(pScale);
          const ringY = baseY + ty.ring.g.position.y;
          if (!inDrone && Math.hypot(this.pos.x - ty.x, playerMid.y - ringY, this.pos.z - ty.z) < 3.4) {
            ty.ringCd = 18.0;
            const gain = ty.ringRewarded ? 3 : 8;
            ty.ringRewarded = true;
            _awardSurfaceCrystals(gain);
            this.fx.burst(new THREE.Vector3(ty.x, ringY, ty.z), { count: 32, speed: 7.4, size: 0.46, life: 0.9, colors: [0x62f5ff, 0xffd85e, 0xffffff] });
            [659.25, 880, 1174.66].forEach((f, idx) => audio?.tone?.(f, { type: 'triangle', dur: 0.24, vol: 0.11, at: idx * 0.06, echo: true }));
            const msg = PLUME_RING_MSGS[this.bodyId] || 'Captured high-altitude atmospheric plume sample!';
            if (typeof showBanner === 'function') showBanner(`<b>${msg}</b> +${gain} ◆`, 3.0);
          }
        }
      }
    }

    // 2. Low-G Parabolic 3-Ring Gravity-Jump Arcs
    for (const arc of this._gravityArcs || []) {
      if (arc.resetCd > 0) {
        arc.resetCd -= dt;
        if (arc.resetCd <= 0) {
          arc.order = 0; arc.nextIdx = -1; arc.timer = 0; arc.hangT = 0; arc.peakH = 0;
          for (const r of arc.rings) { r.hit = false; r.g.visible = true; r.outerMat.color.setHex(r.baseCol); }
        }
        continue;
      }
      if (arc.order !== 0) {
        arc.timer += dt;
        arc.hangT += dt;
        arc.peakH = Math.max(arc.peakH, Math.max(0, this.pos.y - arc.groundRefY));
        if (arc.timer > 8.5) {
          arc.order = 0; arc.nextIdx = -1; arc.timer = 0;
          for (const r of arc.rings) { r.hit = false; r.g.visible = true; }
        }
      }
      arc.dMat.opacity = arc.order !== 0 ? (0.72 + 0.22 * Math.sin(t * 7)) : (0.38 + 0.16 * Math.sin(t * 2.5));
      for (let i = 0; i < arc.rings.length; i++) {
        const r = arc.rings[i];
        if (r.hit) continue;
        const isNext = arc.order === 0 ? (i === 0 || i === 2) : (i === arc.nextIdx);
        r.outer.rotation.z = t * (isNext ? 1.8 : 0.7);
        r.inner.rotation.z = -t * (isNext ? 2.4 : 1.0);
        r.g.scale.setScalar(isNext ? (1.04 + Math.sin(t * 5.2) * 0.08) : 0.88);
        r.outerMat.opacity = isNext ? 0.92 : 0.45;
        if (!inDrone && playerMid.distanceTo(r.pos) < 3.25) {
          if (arc.order === 0 && (i === 0 || i === 2)) {
            arc.order = i === 0 ? 1 : -1;
            arc.nextIdx = 1;
            arc.timer = 0; arc.hangT = 0;
            arc.peakH = Math.max(0, this.pos.y - arc.groundRefY);
            r.hit = true; r.g.visible = false;
            const g1 = arc.completedOnce ? 2 : 4;
            _awardSurfaceCrystals(g1);
            audio?.tone?.(523.25, { type: 'triangle', dur: 0.22, vol: 0.12, slide: 659.25, echo: true });
            this.fx.burst(r.pos, { count: 22, speed: 6.0, size: 0.40, life: 0.72, colors: [0x52ff9b, 0x62f5ff, 0xffffff] });
          } else if (arc.order !== 0 && i === arc.nextIdx) {
            r.hit = true; r.g.visible = false;
            if (i === 1) {
              arc.nextIdx = arc.order === 1 ? 2 : 0;
              arc.timer = 0;
              const g2 = arc.completedOnce ? 3 : 6;
              _awardSurfaceCrystals(g2);
              audio?.tone?.(659.25, { type: 'triangle', dur: 0.24, vol: 0.13, slide: 880, echo: true });
              this.fx.burst(r.pos, { count: 28, speed: 6.8, size: 0.44, life: 0.8, colors: [0x62f5ff, 0xffd85e, 0xffffff] });
            } else {
              // Arc Complete!
              const g3 = arc.completedOnce ? 6 : 12;
              arc.completedOnce = true;
              arc.resetCd = 10.0;
              _awardSurfaceCrystals(g3);
              [783.99, 1046.5, 1318.51, 1567.98].forEach((f, k) =>
                audio?.tone?.(f, { type: 'triangle', dur: 0.30, vol: 0.11, at: k * 0.065, echo: true }));
              this.fx.burst(r.pos, { count: 44, speed: 8.2, size: 0.48, life: 1.0, colors: [0xffd24a, 0x62f5ff, 0x52ff9b, 0xffffff] });
              const gRel = REAL_G_EARTH[this.bodyId] ?? 0.16;
              const gStr = gRel < 0.01 ? gRel.toFixed(4) : gRel < 0.1 ? gRel.toFixed(3) : gRel.toFixed(2);
              const wName = typeof getBodyMeta === 'function' ? getBodyMeta(this.bodyId).name : this.bodyId;
              if (typeof showBanner === 'function') {
                showBanner(`<b>${gStr}g ${wName} Arc Complete!</b> Peak ${arc.peakH.toFixed(1)} m · Hang time ${arc.hangT.toFixed(1)} s · <b>+${g3} ◆</b>`, 3.5);
              }
            }
          }
        }
      }
    }

    // 3. Cloud-Deck Sky-Catcher Storm / Diamond-Rain / Solar-Wind Conduit Rings
    if (this._stormCombo?.timer > 0) {
      this._stormCombo.timer = Math.max(0, this._stormCombo.timer - dt);
      if (this._stormCombo.timer === 0) this._stormCombo.count = 0;
    }
    for (const sr of this._stormRings || []) {
      // Gentle storm-gust boost updraft beneath high conduit rings so players surf storm gusts effortlessly!
      if (sr.isHigh && !inDrone && Math.hypot(this.pos.x - sr.x, this.pos.z - sr.z) < 3.0 && this.pos.y < sr.pos.y + 1.5) {
        this.updraft = Math.max(this.updraft, 9.5);
      }
      if (sr.cd > 0) {
        sr.cd = Math.max(0, sr.cd - dt);
        sr.g.visible = false;
        continue;
      }
      sr.g.visible = true;
      sr.outer.rotation.z = t * 1.6 + sr.k;
      sr.inner.rotation.z = -t * 2.2;
      sr.g.scale.setScalar(0.96 + Math.sin(t * 4.0 + sr.k) * 0.08);
      if (!inDrone && playerMid.distanceTo(sr.pos) < 3.2) {
        sr.cd = 14.0;
        this._stormCombo.count = (this._stormCombo.count || 0) + 1;
        this._stormCombo.timer = 14.0;
        const baseGain = sr.rewardedOnce ? 2 : 5;
        sr.rewardedOnce = true;
        const streakBonus = this._stormCombo.count === 3 ? 10 : 0;
        if (streakBonus) this._stormCombo.count = 0;
        const total = baseGain + streakBonus;
        _awardSurfaceCrystals(total);
        const pitch = 587.33 + (this._stormCombo.count % 3) * 140;
        audio?.tone?.(pitch, { type: 'triangle', dur: 0.24, vol: 0.12, slide: pitch * 1.35, echo: true });
        if (streakBonus) audio?.fanfare?.();
        this.fx.burst(sr.pos, { count: streakBonus ? 42 : 26, speed: 7.4, size: 0.45, life: 0.85, colors: [sr.col, 0xffd85e, 0xffffff] });
        const msg = STORM_CONDUIT_MSGS[this.bodyId] || 'Captured Sky-Catcher storm conduit!';
        if (typeof showBanner === 'function') {
          showBanner(streakBonus ? `<b>⚡ 3-Conduit Storm Streak!</b> ${msg} <b>+${total} ◆</b>` : `<b>${msg}</b> +${total} ◆`, 2.8);
        }
      }
    }

    // 4. Interactive Signature World Experiment Station (walk-up auto-trigger + E key!)
    const st = this._worldStation;
    if (st) {
      if (st.cd > 0) st.cd = Math.max(0, st.cd - dt);
      const ready = st.cd <= 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * (ready ? 3.4 : 1.5));
      st.halo.scale.setScalar((ready ? 2.25 : 1.85) + pulse * 0.22);
      st.haloMat.opacity = ready ? (0.42 + pulse * 0.36) : 0.18;
      if (st.fxObjs.spinRing) st.fxObjs.spinRing.rotation.z = t * 1.6;
      if (st.fxObjs.buoy) st.fxObjs.buoy.position.y = st.fxObjs.buoyY + Math.sin(t * 2.2) * 0.08;

      const dSt = Math.hypot(this.pos.x - st.x, this.pos.z - st.z);
      if (st.badge?.material) {
        const prox = clamp(1 - (dSt - 11) / 16, 0, 0.95);
        st.badge.material.opacity = prox;
        st.badge.visible = prox > 0.04;
      }
      this.nearStation = !inDrone && dSt < 7.5;
      if (!inDrone && ready && dSt < 3.5) this.triggerWorldStation();

      // Animate active station FX (zero allocations!)
      if (st.animT > 0) {
        st.animT = Math.max(0, st.animT - dt);
        const u = 1 - st.animT / st.animDur; // 0 -> 1
        const env = Math.sin(clamp(u * Math.PI, 0, Math.PI));
        if (st.fxObjs.beam) {
          st.fxObjs.beam.visible = st.animT > 0;
          st.fxObjs.beamMat.opacity = clamp(env * (0.78 + 0.22 * Math.sin(t * 36)), 0, 0.96);
        }
        if (st.fxObjs.waves) {
          for (let i = 0; i < st.fxObjs.waves.length; i++) {
            const wu = clamp((u * 1.45) - i * 0.22, 0, 1);
            const w = st.fxObjs.waves[i];
            w.mesh.visible = wu > 0.01 && wu < 0.99;
            w.mesh.scale.setScalar(1 + wu * (st.cfg.kind === 'sonar' ? 18 : 24));
            w.mat.opacity = Math.sin(wu * Math.PI) * 0.82;
          }
        }
        if (st.fxObjs.ribbon) {
          st.fxObjs.ribbon.visible = st.animT > 0;
          st.fxObjs.ribbon.position.y = 9.5 + Math.sin(t * 2.4) * 0.7;
          st.fxObjs.ribMat.opacity = env * 0.75;
        }
        if (st.fxObjs.tracer) {
          const h = 1.6 + u * 34;
          st.fxObjs.tracer.visible = st.animT > 0;
          st.fxObjs.tracer.position.set(0, h, 0);
          st.fxObjs.tracer.rotation.y = t * 5;
          st.fxObjs.tracerMat.opacity = env;
          st.fxObjs.trail.visible = st.animT > 0;
          st.fxObjs.trail.position.set(0, 1.6 + (h - 1.6) * 0.5, 0);
          st.fxObjs.trail.scale.set(0.08, Math.max(0.2, h - 1.6), 0.08);
          st.fxObjs.trailMat.opacity = env * 0.65;
        }
      } else {
        if (st.fxObjs.beam) st.fxObjs.beam.visible = false;
        if (st.fxObjs.ribbon) st.fxObjs.ribbon.visible = false;
        if (st.fxObjs.tracer) { st.fxObjs.tracer.visible = false; st.fxObjs.trail.visible = false; }
        if (st.fxObjs.waves) for (const w of st.fxObjs.waves) w.mesh.visible = false;
      }
    } else {
      this.nearStation = false;
    }

    if (this.probe) this._updateProbe(dt, t, callbacks);

    // 5. Animate geological sample site beacon rings & glacial frost plumes (with gentle proximity shimmer!)
    for (const site of this._sampleSites || []) {
      const taken = !!site.sample?.taken;
      if (site.ring) {
        site.ring.visible = !taken;
        if (!taken) {
          const near = Math.hypot(this.pos.x - site.x, this.pos.z - site.z) < 14;
          const pulse = 0.5 + 0.5 * Math.sin(t * (near ? 5.2 : 2.8) + site.k);
          site.ring.scale.setScalar((near ? 1.08 : 0.96) + pulse * (near ? 0.22 : 0.14));
          site.ringM.opacity = (near ? 0.48 : 0.34) + pulse * (near ? 0.34 : 0.24);
        }
      }
      if (site.plume) {
        site.plume.visible = !taken;
        if (!taken) {
          const drift = 0.5 + 0.5 * Math.sin(t * 2.1 + site.k);
          site.plume.position.y = 0.92 + drift * 0.24;
          site.plume.material.opacity = 0.24 + drift * 0.22;
        }
      }
    }

    // 6. Stumble-upon "?" Geological Field Discovery stations (walk or drive within 3.6m to collect & open quick trivia!)
    for (const orb of this.triviaOrbs || []) {
      if (orb.collected) continue;
      const dOrb = Math.hypot(this.pos.x - orb.x, this.pos.z - orb.z);
      const bob = Math.sin(t * 2.4 + orb.k) * 0.14;
      orb.crystal.rotation.y = t * 1.5 + orb.k;
      orb.crystal.position.y = 1.28 + bob;
      orb.badge.position.y = 2.55 + bob;
      if (orb.badge?.material) orb.badge.material.opacity = clamp(1 - (dOrb - 14) / 20, 0.24, 0.94);
      orb.ring.scale.setScalar(1.22 + Math.sin(t * 3.0 + orb.k) * 0.16);
      orb.ringM.opacity = 0.42 + 0.26 * (0.5 + 0.5 * Math.sin(t * 3.0 + orb.k));
      if (orb.plume) {
        const drift = 0.5 + 0.5 * Math.sin(t * 2.2 + orb.k);
        orb.plume.position.y = 1.15 + drift * 0.25;
        orb.plume.material.opacity = 0.26 + drift * 0.22;
      }
      if (!inDrone && dOrb < 3.6) {
        orb.collected = true;
        orb.g.visible = false;
        this.fx.burst(new THREE.Vector3(orb.x, orb.baseY + 1.4, orb.z), { count: 28, speed: 6.2, size: 0.42, life: 0.85, colors: [orb.accent || 0x55e8ff, 0xffd85e, 0xffffff] });
        audio?.tone?.(880, { type: 'triangle', dur: 0.22, vol: 0.12, slide: 1320, echo: true });
        if (typeof window !== 'undefined' && typeof window.__openQuickTrivia === 'function') {
          window.__openQuickTrivia({ bodyId: this.bodyId, title: 'Field Discovery!', fact: '' });
        }
      }
    }

    // 7. Living Planetary Skies Cosmic Sighting (Field Analysis Visor or Photo Studio capture!)
    this._checkSkySighting(false);
  },

  // --- Drop-probe (cloud-deck worlds) ---------------------------------------
  canLaunchProbe() {
    return !!(this.active && this.spec.mode === 'clouddeck' && !this.probe && PROBE_PROFILES[this.bodyId]);
  },

  // Decks as [cx, cz, r]: the hub and one platform per landmark (see _onDeck).
  _decks() { return [[0, 14, 17], ...this.spec.features.map(f => [f.x, f.z, 12])]; },

  // Shortest way off the deck the player stands on (or the nearest one) whose
  // landing point is open cloud, not another deck or bridge. Returns
  // { dir, rimDist } in the xz plane.
  _probeExit() {
    const P = this.pos;
    let deck = null, best = Infinity;
    for (const d of this._decks()) {
      const k = Math.hypot(P.x - d[0], P.z - d[1]) - d[2];
      if (k < best) { best = k; deck = d; }
    }
    const [cx, cz, r] = deck;
    const ox = P.x - cx, oz = P.z - cz, o2 = ox * ox + oz * oz;
    let pick = null;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const ux = Math.sin(a), uz = Math.cos(a);
      const b = ox * ux + oz * uz;
      const disc = b * b - (o2 - r * r);
      const t = disc > 0 ? Math.max(0.5, -b + Math.sqrt(disc)) : 0.5;
      // Open cloud just past the rim and a little further out.
      const open = !this._onDeck(P.x + ux * (t + 3), P.z + uz * (t + 3)) && !this._onDeck(P.x + ux * (t + 7), P.z + uz * (t + 7));
      const score = t + (open ? 0 : 1000);
      if (!pick || score < pick.score) pick = { score, dir: new THREE.Vector3(ux, 0, uz), rimDist: t };
    }
    return pick;
  },

  // true | 'busy' | false
  launchProbe() {
    if (this.probe) return 'busy';
    if (!this.canLaunchProbe()) return false;
    const prof = PROBE_PROFILES[this.bodyId];
    const { dir, rimDist } = this._probeExit();
    const acc = this.spec.accent || 0x58dcff;
    const g = new THREE.Group();
    const shellM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.8, env: 1 });
    const goldM = sciFiMat(0xffc847, { roughness: 0.18, metalness: 0.9, env: 1, rimStrength: 0.5 });
    addPart(g, GEO.sphere, shellM, [0, -0.32, 0], { scale: [0.8, 0.34, 0.8] });           // heat shield
    addPart(g, GEO.cyl, goldM, [0, 0.1, 0], { scale: [0.52, 0.62, 0.52] });               // instrument drum
    addPart(g, GEO.torusThin, goldM, [0, 0.42, 0], { scale: 0.5, rot: [Math.PI / 2, 0, 0] });
    const beacon = addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: acc }), [0, 0.55, 0], { scale: 0.17 });
    const ring = addPart(g, GEO.torusThin, holoRingMat(acc), [0, 0.12, 0], { scale: 0.9, rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addPart(g, GEO.box, shellM, [Math.cos(a) * 0.6, 0.18, Math.sin(a) * 0.6], { scale: [0.05, 0.5, 0.3], rot: [0, -a, 0] });
    }
    const glow = addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), [0, -0.45, 0], { scale: [1.05, 0.55, 1.05] });
    const strobe = navLight(acc, 1.1);
    strobe.position.y = 0.6;
    g.add(strobe);
    g.scale.setScalar(1.25);

    // Ballistic arc from the player's hands to just past the rim.
    const start = this.pos.clone().addScaledVector(dir, 0.9).add(new THREE.Vector3(0, 1.6, 0));
    const flat = rimDist + 4.5, endY = -2.5, apex = 3.2 + flat * 0.12, grav = 15;
    const vy = Math.sqrt(2 * grav * apex);
    const tArc = vy / grav + Math.sqrt(2 * (start.y + apex - endY) / grav);
    g.position.copy(start);
    this.worldGroup.add(g);
    this.fx.burst(start.clone(), { count: 28, speed: 7, size: 0.45, life: 0.7, colors: [acc, 0xffffff, 0xffd24a] });
    this.probe = {
      g, glow, ring, beacon, strobe, prof, dir: dir.clone(), grav, tArc,
      vel: dir.clone().multiplyScalar(flat / tArc).add(new THREE.Vector3(0, vy, 0)),
      t: 0, km: 0, frac: 0, hits: [false, false, false], phase: 'arc', done: false, paid: false
    };
    this.walkTarget = null;
    audio.liftoff();
    return true;
  },

  // Telemetry for the LIVE DEEP PROBE card: null when no probe is out.
  getProbeTelemetry() {
    const p = this.probe;
    if (!p) return null;
    const P = p.prof, f = p.frac;
    return {
      title: P.title, phase: p.phase, done: p.done, paid: p.paid, reward: PROBE_REWARD,
      km: p.km, frac: f,
      bar: lerp(P.p0, P.p1, f * f),
      pressLabel: P.pressLabel || 'PRESSURE', pressUnit: P.pressUnit || 'bar',
      wind: P.wind * (0.25 + 0.75 * Math.sin(Math.min(1, f * 1.2) * Math.PI / 2)),
      tempC: lerp(P.t0, P.t1, Math.pow(f, 1.2)),
      layers: P.layers, hits: p.hits.slice()
    };
  },

  // World position the camera should glance at (null when nothing to watch).
  probeFocus() {
    const p = this.probe;
    return p && !p.done && p.t < p.tArc + 4.5 ? p.g.position : null;
  },

  _updateProbe(dt, t, callbacks) {
    const p = this.probe;
    p.t += dt;
    if (p.phase === 'arc') {
      p.vel.y -= p.grav * dt;
      p.g.position.addScaledVector(p.vel, dt);
      p.g.rotation.y += dt * 5;
      p.g.rotation.z = Math.sin(p.t * 6) * 0.25;
      if (p.t >= p.tArc) { p.phase = 'descent'; p.descT = 0; p.vel.set(p.dir.x * 2.2, -4.5, p.dir.z * 2.2); audio.tone(440, { dur: 0.14, vol: 0.06, slide: 880 }); }
    } else if (!p.done) {
      // Parachute descent: sinks toward the cloud sea and fades into it while
      // the virtual depth follows the telemetry clock.
      p.descT += dt;
      p.vel.y = damp(p.vel.y, -3.2, 1.5, dt);
      p.g.position.addScaledVector(p.vel, dt);
      p.g.rotation.y += dt * 2.4;
      p.g.rotation.z = damp(p.g.rotation.z, 0, 3, dt);
      p.frac = clamp(p.descT / PROBE_DESCENT_T, 0, 1);
      p.km = p.prof.maxKm * Math.pow(p.frac, 1.15);
      p.glow.material.opacity = clamp(p.frac * 1.4, 0, 0.9);
      for (let i = 0; i < p.prof.layers.length; i++) {
        if (!p.hits[i] && p.frac >= p.prof.layers[i].at) {
          p.hits[i] = true;
          this.fx.burst(p.g.position.clone(), { count: 30, speed: 7, size: 0.6, life: 0.9, colors: [0xffffff, this.spec.accent || 0x58dcff, 0xffb070] });
          callbacks.onToy?.('probeLayer', { bodyId: this.bodyId, i, name: p.prof.layers[i].name });
        }
      }
      if (p.g.position.y < -16) p.g.visible = false; // swallowed by the clouds
      if (p.frac >= 1) {
        p.done = true; p.paid = true; p.doneT = 0;
        p.g.visible = false;
        audio.fanfare();
        callbacks.onToy?.('probe', { bodyId: this.bodyId, km: Math.round(p.prof.maxKm) });
      }
    } else {
      p.doneT += dt;
      if (p.doneT > 3.5) { disposeTree(p.g); this.worldGroup.remove(p.g); this.probe = null; }
      return;
    }
    p.strobe.visible = Math.sin(t * 14) > 0;
    p.ring.scale.setScalar(0.9 + Math.sin(t * 12) * 0.12);
    if (p.g.visible && Math.random() < 0.8) {
      this.fx.spawn(p.g.position.clone().add(new THREE.Vector3(0, 0.5, 0)), {
        color: p.km > 20 ? 0xffa050 : (Math.random() < 0.5 ? (this.spec.accent || 0x58e8ff) : 0xffffff),
        size: 0.5, life: 0.8, drag: 0.5,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.6, (Math.random() - 0.5) * 1.2)
      });
    }
  }
});
