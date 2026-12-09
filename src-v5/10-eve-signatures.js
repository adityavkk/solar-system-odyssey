// ============================================================================
// 10-eve-signatures.js — Directional Scanner (D-Scan) expanding holographic
// pulse + 16 authentic deep-space Cosmic Signatures with bespoke 3D models,
// live signal telemetry, Golden Record lore, and rewards:
//   1. James Webb Space Telescope (Sun-Earth L2)
//   2. Parker Solar Probe (Solar Corona perihelion)
//   3. Halley's Comet Core (links directly into tail-surfing ice collection)
//   4. Ceres Occator Salt Anomaly (Dawn ion relay + brine plume)
//   5. 16 Psyche Mineral Vein (exposed metallic iron-nickel core in Main Belt)
//   6. Saturn's Enceladus Plume (south-polar GPU water-ice geyser)
//   7. Voyager 1 (outer heliosphere + Golden Record + radio telemetry)
//   8. Voyager 2 (southern heliosphere Grand Tour probe + Golden Record)
//   9. Hubble Space Telescope (Low Earth Orbit)
//  10. Lunar Gateway Outpost (Lunar Halo Orbit)
//  11. 101955 Bennu & OSIRIS-REx (Near-Earth Orbit)
//  12. Juno Polar Orbiter (Jupiter Polar Orbit)
//  13. Cassini–Huygens Relay (Saturn Outer Rings)
//  14. New Horizons Explorer (Kuiper Belt)
//  15. 486958 Arrokoth (Cold Classical Kuiper Belt)
//  16. 1I/ʻOumuamua (Outbound Interstellar)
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
  },
  {
    id: 'hubble',
    code: 'LEO-001',
    name: 'Hubble Space Telescope',
    shortName: 'Hubble',
    kind: 'Optical & UV Space Observatory',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / ESA',
    launched: 'Apr 24, 1990',
    au: '1.00 AU (Low Earth Orbit)',
    telemetry: '528 km alt · 2.4 m mirror · 27,300 km/h',
    signalFreq: '2.255 GHz S-Band (TDRS)',
    rewardCrystals: 22,
    rewardStars: 1,
    color: 0xb8e0ff,
    orbitRadius: 5.8,
    scanRange: 25,
    anchor: 'earth_hubble',
    summary: 'Gliding above Earth’s blurring atmosphere since 1990, Hubble aims its 2.4-meter mirror across ultraviolet, visible, and near-infrared light to log over 1.6 million cosmic observations.',
    lore: [
      'Stared at a seemingly blank grain-of-sand patch of sky for 10 days to capture the Hubble Deep Field—packed with thousands of ancient galaxies.',
      'Upgraded five times in orbit by spacewalking Space Shuttle astronauts who installed sharper cameras, spectrographs, and corrective optics.',
      'Measured distant Cepheid variable stars and supernovae to pin down the universe’s 13.8-billion-year age and accelerating expansion.'
    ]
  },
  {
    id: 'iss_gateway',
    code: 'LUN-004',
    name: 'Lunar Gateway Outpost',
    shortName: 'Lunar Gateway',
    kind: 'Cislunar Orbital Space Station',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / ESA / JAXA / CSA',
    launched: 'Artemis Program',
    au: '1.00 AU (Lunar Halo Orbit)',
    telemetry: '7-day NRHO · 60 kW solar-electric · HALO/I-HAB',
    signalFreq: '26.5 GHz Ka-Band Relay',
    rewardCrystals: 24,
    rewardStars: 1,
    color: 0x7ef0ff,
    orbitRadius: 6.0,
    scanRange: 26,
    anchor: 'moon_gateway',
    summary: 'Humanity’s first deep-space orbital outpost loops around the Moon in a skewed polar halo orbit, serving as a modular staging station for Artemis lunar-south-pole landings and future Mars voyages.',
    lore: [
      'Powered by 60-kilowatt roll-out solar arrays driving whisper-quiet xenon Hall-effect ion thrusters for efficient deep-space propulsion.',
      'Links the pressurized HALO and Lunar I-Hab living modules with Canada’s autonomous Canadarm3 robotics and a multi-window cupola.',
      'Its lofty 7-day near-rectilinear halo orbit maintains near-continuous line of sight to Earth for lunar south-pole communications.'
    ]
  },
  {
    id: 'bennu',
    code: 'NEO-101',
    name: '101955 Bennu & OSIRIS-REx',
    shortName: 'Bennu Asteroid',
    kind: 'Carbonaceous Rubble-Pile NEO',
    sigClass: 'MINERAL',
    agency: 'NASA / UA (Sample Returned 2023)',
    launched: 'Sep 8, 2016',
    au: '1.13 AU (Near-Earth Orbit)',
    telemetry: '490 m wide · 4.3 h spin · 121.6 g sample',
    signalFreq: '8.4 GHz X-Band · LIDAR Altimetry',
    rewardCrystals: 24,
    rewardStars: 1,
    color: 0xd4a46a,
    orbitRadius: 6.2,
    scanRange: 26,
    anchor: 'inner_bennu',
    summary: 'A spinning-top diamond rubble pile loosely bound by microgravity, Bennu was tagged in 2020 by NASA’s OSIRIS-REx probe—returning the largest pristine asteroid sample ever delivered to Earth.',
    lore: [
      'OSIRIS-REx’s TAGSAM arm briefly kissed Bennu’s gravel surface with a puff of nitrogen gas, sinking nearly half a meter into fluffy boulders to scoop 121.6 grams.',
      'Lab tests of the 2023 Utah-recovered capsule confirmed abundant carbon, water-bearing clays, and prebiotic organic compounds older than Earth.',
      'After dropping its sample capsule past Earth, the healthy spacecraft flew on as OSIRIS-APEX to study asteroid Apophis in 2029.'
    ]
  },
  {
    id: 'juno',
    code: 'JUP-005',
    name: 'Juno Polar Orbiter',
    shortName: 'Juno Probe',
    kind: 'Solar-Powered Giant Planet Orbiter',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JPL',
    launched: 'Aug 5, 2011',
    au: '5.20 AU (Jupiter Polar Orbit)',
    telemetry: '3× 9 m solar blades · 2 rpm spin · Ti vault',
    signalFreq: '8.4 / 32 GHz X & Ka-Band',
    rewardCrystals: 26,
    rewardStars: 1,
    color: 0x62c8ff,
    orbitRadius: 6.8,
    scanRange: 28,
    anchor: 'jupiter_juno',
    summary: 'Spinning gracefully like a three-bladed windmill above Jupiter’s stormy poles, Juno dives inside lethal radiation belts to map the gas giant’s deep interior, aurorae, and swirling cyclones.',
    lore: [
      'Relies on three massive 9-meter solar wing blades to harvest sunlight that is 25 times fainter at Jupiter than at Earth.',
      'A 200-kilogram titanium radiation vault shields Juno’s flight computer against intense trapped electrons whipping through Jupiter’s magnetic field.',
      'Unveiled surreal geometric rings of Earth-sized cyclones around both poles and buzzed close past volcanic Io, icy Europa, and Ganymede.'
    ]
  },
  {
    id: 'cassini',
    code: 'SAT-006',
    name: 'Cassini–Huygens Relay',
    shortName: 'Cassini Relay',
    kind: 'Historic Saturn System Orbiter',
    sigClass: 'RELIC',
    agency: 'NASA / ESA / ASI',
    launched: 'Oct 15, 1997',
    au: '9.58 AU (Saturn Outer Rings)',
    telemetry: '294 orbits · 453,048 images · 13 yr tour',
    signalFreq: '8.425 GHz X-Band · Huygens S-Band',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0xf5d078,
    orbitRadius: 6.6,
    scanRange: 28,
    anchor: 'saturn_cassini',
    summary: 'Preserved here as a gleaming outer-ring telemetry relay, the legendary Cassini flagship spent 13 years revolutionizing our view of Saturn’s intricate rings, Enceladus’s ocean, and hazy Titan.',
    lore: [
      'Released ESA’s Huygens probe in January 2005 for humanity’s farthest landing—touching down beside liquid-methane drainage channels on Titan.',
      'Captured the breathtaking 2013 "Day the Earth Smiled" mosaic showing our planet sparkling beneath Saturn’s backlit golden rings.',
      'Threaded the narrow gap between Saturn and its inner rings 22 times before its 2017 Grand Finale plunge to keep Enceladus pristine.'
    ]
  },
  {
    id: 'new_horizons',
    code: 'KBO-009',
    name: 'New Horizons Explorer',
    shortName: 'New Horizons',
    kind: 'Kuiper Belt Reconnaissance Probe',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JHU-APL',
    launched: 'Jan 19, 2006',
    au: '60.2 AU (Kuiper Belt)',
    telemetry: '9.0B km · 8h 20m light-time · 1× RTG',
    signalFreq: '8.438 GHz X-Band · 1.2 kbps',
    rewardCrystals: 32,
    rewardStars: 1,
    color: 0xffd166,
    orbitRadius: 6.4,
    scanRange: 28,
    anchor: 'kuiper_nh',
    summary: 'Shaped like a gold-wrapped grand piano crowned by a huge radio dish, plutonium-powered New Horizons raced to Pluto in 2015 and now cruises deep through the sunlit fringes of the Kuiper Belt.',
    lore: [
      'Crossed the Moon’s orbit just 9 hours after launch—then snapped Pluto’s iconic heart-shaped nitrogen-ice glacier, blue haze, and water-ice mountains.',
      'Completed the farthest close flyby in spaceflight history on New Year’s Day 2019 when its LORRI telescope imaged contact binary Arrokoth.',
      'Carries a small container holding an ounce of ashes from astronomer Clyde Tombaugh, who discovered Pluto in 1930.'
    ]
  },
  {
    id: 'arrokoth',
    code: 'KBO-486',
    name: '486958 Arrokoth',
    shortName: 'Arrokoth',
    kind: 'Cold Classical Contact Binary',
    sigClass: 'ANOMALY',
    agency: 'Cold Classical Kuiper Belt',
    launched: 'Flyby Jan 1, 2019',
    au: '44.6 AU (Kuiper Belt)',
    telemetry: '36 × 20 × 10 km · ~30 K · Tholin crust',
    signalFreq: 'Optical Albedo 0.21 · Red Slope',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0xd46a52,
    orbitRadius: 6.6,
    scanRange: 28,
    anchor: 'kuiper_arrokoth',
    summary: 'An ancient rusty-red snowman contact binary forged from two flattened icy pancake lobes—Wenu and Weeyo—that spiraled together and docked at walking speed 4.5 billion years ago.',
    lore: [
      'Named after the Powhatan/Algonquian word for "sky," preserving an undisturbed blueprint of how tiny pebbles coalesce into planetesimals.',
      'Its rich reddish-rust hue comes from tholins—complex organic sugars and hydrocarbons sculpted from methanol ice by cosmic rays.',
      'A bright pale collar of fine, high-albedo icy grains rings the gentle neck crease linking its larger and smaller flattened lobes.'
    ]
  },
  {
    id: 'oumuamua',
    code: 'ISO-001',
    name: '1I/ʻOumuamua',
    shortName: 'ʻOumuamua',
    kind: 'Hyperbolic Interstellar Object',
    sigClass: 'ANOMALY',
    agency: 'Interstellar Visitor',
    launched: 'Detected Oct 19, 2017',
    au: '95+ AU (Outbound Interstellar)',
    telemetry: '~230 × 35 m · e = 1.20 · Tumbling 7.3 h',
    signalFreq: '10:1 Light-Curve Flux Modulation',
    rewardCrystals: 36,
    rewardStars: 2,
    color: 0xff7b66,
    orbitRadius: 7.0,
    scanRange: 30,
    anchor: 'outer_oumuamua',
    summary: 'Humanity’s first confirmed visitor from another star system—a dark-crimson, starkly elongated body tumbling end-over-end as it climbs obliquely out of the Solar System toward Pegasus.',
    lore: [
      'Its Hawaiian name means "a scout or messenger sent from the distant past to reach out to us," discovered by Pan-STARRS1 on Maui.',
      'Dramatic 10-to-1 brightness swings every few hours revealed an extreme ~6:1 elongated cigar or flattened-pancake profile unlike typical local asteroids.',
      'Picked up a tiny extra outbound push with no visible dusty coma—likely gentle outgassing of trapped molecular hydrogen warmed by our Sun.'
    ]
  }
];
