// ============================================================================
// 10-eve-signatures.js — Directional Scanner (D-Scan) expanding holographic
// pulse + 8 authentic deep-space Cosmic Signatures with bespoke 3D models
// (zero ConeGeometry), live signal telemetry, Golden Record lore, and rewards:
//   1. James Webb Space Telescope (Sun-Earth L2)
//   2. Parker Solar Probe (Solar Corona perihelion)
//   3. Halley's Comet Core (links directly into tail-surfing ice collection)
//   4. Ceres Occator Salt Anomaly (Dawn ion relay + brine plume)
//   5. 16 Psyche Mineral Vein (exposed metallic iron-nickel core in Main Belt)
//   6. Saturn's Enceladus Plume (south-polar GPU water-ice geyser)
//   7. Voyager 1 (outer heliosphere + Golden Record + radio telemetry)
//   8. Voyager 2 (southern heliosphere Grand Tour probe + Golden Record)
// ============================================================================

const COSMIC_SIGNATURES = [
  {
    id: 'jwst',
    code: 'L2A-018',
    name: 'James Webb Telescope',
    shortName: 'JWST (L2)',
    kind: 'Infrared Space Observatory',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / ESA / CSA',
    launched: 'Dec 25, 2021',
    au: '1.01 AU (Sun–Earth L2)',
    telemetry: '1.5M km · 40 K mirror · Ka-band 28 Mbps',
    signalFreq: '25.9 GHz Ka-Band',
    rewardCrystals: 25,
    rewardStars: 1,
    color: 0xf6c85f,
    orbitRadius: 6.2,
    scanRange: 26,
    anchor: 'earth_l2',
    summary: 'Orbiting the Sun–Earth L2 balance point 1.5 million km beyond Earth, JWST shields its 18 gold-coated beryllium mirror segments behind a five-layer tennis-court-sized Kapton sunshield cooled to -233 °C.',
    lore: [
      'Captures faint infrared light stretched across 13.5 billion years to image the universe’s very first galaxies.',
      'Each hexagonal mirror weighs 20 kg and adjusts in steps smaller than 1/10,000th the width of a human hair.',
      'Sniffs the chemical fingerprints of exoplanet atmospheres—detecting water vapor, carbon dioxide, and methane.'
    ]
  },
  {
    id: 'parker',
    code: 'SOL-001',
    name: 'Parker Solar Probe',
    shortName: 'Parker Probe',
    kind: 'Heliophysics Corona Skimmer',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JHU-APL',
    launched: 'Aug 12, 2018',
    au: '0.046 AU (Solar Corona)',
    telemetry: '692,000 km/h · Shield 1,370 °C · Core 29 °C',
    signalFreq: '8.4 GHz X-Band',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0xffa84c,
    orbitRadius: 6.5,
    scanRange: 28,
    anchor: 'sun_corona',
    summary: 'The fastest human-made object in history, diving directly through the Sun’s scorching million-degree corona protected by an 11.4 cm white-ceramic carbon-composite heat shield.',
    lore: [
      'Uses seven gravity assists past Venus to spiral down to just 6.1 million km above the solar photosphere.',
      'Peak speed of 192 km/s—fast enough to fly from New York to Tokyo in under one minute.',
      'Discovered magnetic "switchbacks"—violent zig-zags in the solar wind that help superheat the corona.'
    ]
  },
  {
    id: 'halley_core',
    code: 'COM-1P',
    name: 'Halley’s Comet Jet',
    shortName: 'Halley Jet',
    kind: 'Active Cometary Anomaly',
    sigClass: 'ANOMALY',
    agency: 'Deep-Space Astrometry',
    launched: 'Next perihelion: 2061',
    au: '0.59 – 35 AU (Eccentric)',
    telemetry: 'Outgassing H₂O/CO · Dual anti-sunward tails',
    signalFreq: 'OH 1.667 GHz Maser',
    rewardCrystals: 20,
    rewardStars: 1,
    color: 0x6ee7ff,
    orbitRadius: 8.5,
    scanRange: 30,
    anchor: 'comet',
    linkedBody: 'comet',
    summary: 'Solar warmth vaporizes ancient water and carbon-monoxide ice inside Halley’s coal-dark nucleus, blasting glowing ion and dust tails straight away from the Sun. Fly through the tail to scoop combo ice shards!',
    lore: [
      'Hint: Exit orbit and fly manually inside the luminous cyan tail to surf the solar wind and harvest ice shards!',
      'Its nucleus reflects only 4% of sunlight—darker than fresh asphalt—until sunlight ignites its icy jets.',
      'Debris shed by Halley creates two annual Earth meteor showers: the Eta Aquariids and the Orionids.'
    ]
  },
  {
    id: 'occator',
    code: 'CER-204',
    name: 'Occator Salt Anomaly',
    shortName: 'Occator Anomaly',
    kind: 'Cryo-Brine Deposit & Dawn Relay',
    sigClass: 'ANOMALY',
    agency: 'NASA / JPL (Dawn)',
    launched: 'Orbited 2015–2018',
    au: '2.77 AU (Main Belt)',
    telemetry: 'Cerealia Facula · Na₂CO₃ bright brine',
    signalFreq: 'Xenon Ion / Albedo 0.5',
    rewardCrystals: 22,
    rewardStars: 1,
    color: 0x9cf0ff,
    orbitRadius: 5.8,
    scanRange: 25,
    anchor: 'ceres',
    linkedBody: 'ceres',
    summary: 'Inside Ceres’s Occator Crater gleams Cerealia Facula—fresh reflective sodium-carbonate salt erupted from a deep subsurface brine reservoir, monitored by the dormant Dawn ion-drive orbiter.',
    lore: [
      'NASA’s Dawn was the first spacecraft ever to orbit two distinct extraterrestrial worlds: Vesta and Ceres.',
      'Its blue xenon ion thrusters pushed with the force of a sheet of paper, yet fired for 5.9 years total!',
      'Dawn stays in high sterile orbit around Ceres for decades to protect its potentially habitable deep brine.'
    ]
  },
  {
    id: 'psyche',
    code: 'BELT-016',
    name: '16 Psyche Mineral Vein',
    shortName: '16 Psyche Vein',
    kind: 'Rare Metallic Protoplanet Core',
    sigClass: 'MINERAL',
    agency: 'NASA / ASU (Psyche)',
    launched: 'Oct 13, 2023 (Arr. 2029)',
    au: '2.92 AU (Main Asteroid Belt)',
    telemetry: '226 km · Fe–Ni Alloy · Radar albedo 0.34',
    signalFreq: '3.2 GHz Radar Reflection',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0xd8c29d,
    orbitRadius: 6.4,
    scanRange: 26,
    anchor: 'belt_psyche',
    summary: 'A gleaming iron-nickel-rich asteroid in the Main Belt thought to be the battered partial core of an ancient planetary building block—offering a rare glimpse of what hides inside Earth’s own unreachable core.',
    lore: [
      'Dense concentrations of iron, nickel, and rocky silicates scatter dazzling radar echoes across the belt.',
      'NASA’s Psyche mission carries a Deep Space Optical Communications laser that beamed HD data from millions of km away.',
      'Harvesting data from metallic asteroids unlocks the violent early history of planet formation 4.5 billion years ago.'
    ]
  },
  {
    id: 'enceladus_plume',
    code: 'SAT-E02',
    name: 'Enceladus Cryo-Plume',
    shortName: 'Enceladus Plume',
    kind: 'Subsurface Ocean Geyser Jet',
    sigClass: 'ANOMALY',
    agency: 'NASA / ESA (Cassini)',
    launched: 'Discovered 2005',
    au: '9.58 AU (Saturn E-Ring)',
    telemetry: '300 kg/s H₂O ice · Hydrothermal H₂ detected',
    signalFreq: '1.4 GHz Ice-Grain Echo',
    rewardCrystals: 26,
    rewardStars: 1,
    color: 0x8ef2ff,
    orbitRadius: 5.5,
    scanRange: 26,
    anchor: 'enceladus',
    summary: 'Over 100 supersonic water-ice geysers erupt from warm "tiger stripe" fractures at Enceladus’s south pole—feeding Saturn’s entire outer E-ring straight from a hidden global saltwater ocean.',
    lore: [
      'Cassini flew right through these icy plumes and tasted water vapor, salt, silica dust, complex organics, and hydrogen gas.',
      'The molecular hydrogen hints at active warm hydrothermal vents on Enceladus’s rocky ocean floor—just like Earth’s deep sea!',
      'Fresh falling ice crystals make Enceladus the most reflective world in our Solar System, bouncing back 99% of sunlight.'
    ]
  },
  {
    id: 'voyager1',
    code: 'VGR-001',
    name: 'Voyager 1',
    shortName: 'Voyager 1',
    kind: 'Interstellar Space Probe',
    sigClass: 'RELIC',
    agency: 'NASA / JPL',
    launched: 'Sep 5, 1977',
    au: '166 AU (Interstellar Space)',
    telemetry: '24.8B km · 23h 01m light-time · 22.4 W TX',
    signalFreq: '8.415 GHz X-Band · 160 bps',
    rewardCrystals: 35,
    rewardStars: 2,
    color: 0xffe082,
    orbitRadius: 6.2,
    scanRange: 28,
    anchor: 'outer_v1',
    summary: 'Humanity’s farthest emissary—sailing beyond the heliopause through the cold plasma between stars. Mounted to its bus sits a gleaming gold-plated copper phonograph record: Earth’s bottle cast into the cosmic ocean.',
    lore: [
      'GOLDEN RECORD: 12-inch gold-plated copper disc holding greetings in 55 languages, whale songs, Bach, Chuck Berry, and 116 photographs of Earth.',
      'Captured the iconic 1990 "Pale Blue Dot" portrait of Earth suspended as a tiny mote in a sunbeam from 6 billion km away.',
      'Its 22.4-watt transmitter arrives at NASA’s Deep Space Network with less than a billionth of a billionth of a watt—and still answers home!'
    ]
  },
  {
    id: 'voyager2',
    code: 'VGR-002',
    name: 'Voyager 2',
    shortName: 'Voyager 2',
    kind: 'Grand Tour Interstellar Probe',
    sigClass: 'RELIC',
    agency: 'NASA / JPL',
    launched: 'Aug 20, 1977',
    au: '139 AU (Southern Heliosphere)',
    telemetry: '20.8B km · 19h 16m light-time · 22.4 W TX',
    signalFreq: '8.420 GHz X-Band · 160 bps',
    rewardCrystals: 35,
    rewardStars: 2,
    color: 0x76f0c8,
    orbitRadius: 6.2,
    scanRange: 28,
    anchor: 'outer_v2',
    summary: 'The only spacecraft in history to visit all four giant planets—Jupiter, Saturn, Uranus, and Neptune—riding a once-in-176-year planetary alignment before diving south into interstellar space.',
    lore: [
      'GOLDEN RECORD TWIN: Carries an identical engraved map showing our Sun’s direction from 14 spinning pulsars, plus a diamond stylus to play Earth’s sounds.',
      'Discovered active geysers on Neptune’s moon Triton, 10 new moons at Uranus, and Jupiter’s gossamer rings.',
      'Crossed the heliopause on November 5, 2018—and still measures interstellar magnetic fields and cosmic rays 49+ years after launch!'
    ]
  }
];
