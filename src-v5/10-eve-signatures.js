// ============================================================================
// 10-eve-signatures.js — Directional Scanner (D-Scan) expanding holographic
// pulse + 32 authentic deep-space Cosmic Signatures with bespoke 3D models,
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
//  17. International Space Station (Low Earth Orbit)
//  18. BepiColombo Mercury Stack (Mercury Orbit)
//  19. Akatsuki Venus Orbiter (Venus Cloud Orbit)
//  20. Rosetta & Comet 67P (Outer Main Belt)
//  21. NASA Lucy & Eurybates (Jupiter L4 Trojans)
//  22. Europa Clipper Flagship (Europa Flyby Orbit)
//  23. Shepherd Moon Daphnis (Saturn A-Ring Keeler Gap)
//  24. 2I/Borisov Interstellar Comet (Outbound Interstellar)
//  25. DART & Didymos–Dimorphos (Near-Earth Binary Impact)
//  26. Hayabusa2 & 162173 Ryugu (Near-Earth Carbonaceous Top)
//  27. Chandra X-Ray Observatory (High Elliptical Earth Orbit)
//  28. NASA Dawn Ion Orbiter (4 Vesta Orbit)
//  29. Pioneer 10 & Golden Plaque (Outer Heliosphere)
//  30. 99942 Apophis & OSIRIS-APEX (Near-Earth 2029 Approach)
//  31. Lunar Reconnaissance Orbiter (Lunar Polar Orbit)
//  32. ESA JUICE Icy Moons Explorer (Ganymede Orbit)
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
    orbitRadius: 3.6,
    scanRange: 18,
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
    orbitRadius: 4.4,
    scanRange: 18,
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
    orbitRadius: 5.9,
    scanRange: 22,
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
    orbitRadius: 3.6,
    scanRange: 18,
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
    orbitRadius: 8.1,
    scanRange: 31,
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
    orbitRadius: 7.9,
    scanRange: 30,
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
    orbitRadius: 4.6,
    scanRange: 18,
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
    orbitRadius: 4.6,
    scanRange: 18,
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
    orbitRadius: 3.6,
    scanRange: 18,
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
    orbitRadius: 4.5,
    scanRange: 18,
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
    orbitRadius: 5.2,
    scanRange: 20,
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
    orbitRadius: 4.7,
    scanRange: 18,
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
    orbitRadius: 4.1,
    scanRange: 18,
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
    orbitRadius: 3.7,
    scanRange: 18,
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
    orbitRadius: 7.4,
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
    orbitRadius: 7.2,
    scanRange: 27,
    anchor: 'outer_oumuamua',
    summary: 'Humanity’s first confirmed visitor from another star system—a dark-crimson, starkly elongated body tumbling end-over-end as it climbs obliquely out of the Solar System toward Pegasus.',
    lore: [
      'Its Hawaiian name means "a scout or messenger sent from the distant past to reach out to us," discovered by Pan-STARRS1 on Maui.',
      'Dramatic 10-to-1 brightness swings every few hours revealed an extreme ~6:1 elongated cigar or flattened-pancake profile unlike typical local asteroids.',
      'Picked up a tiny extra outbound push with no visible dusty coma—likely gentle outgassing of trapped molecular hydrogen warmed by our Sun.'
    ]
  },
  {
    id: 'iss',
    code: 'LEO-002',
    name: 'International Space Station',
    shortName: 'ISS',
    kind: 'Crewed Orbital Research Laboratory',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / Roscosmos / ESA / JAXA / CSA',
    launched: 'Nov 20, 1998',
    au: '1.00 AU (Low Earth Orbit)',
    telemetry: '408 km alt · 109 m span · 27,600 km/h',
    signalFreq: '14.5 GHz Ku-Band · 600 Mbps',
    rewardCrystals: 22,
    rewardStars: 1,
    color: 0xffd580,
    orbitRadius: 4.9,
    scanRange: 19,
    anchor: 'earth_iss',
    summary: 'Spanning the length of a football field across eight gleaming golden-copper solar wings and a central truss spine, the International Space Station links pressurized Destiny, Columbus, Kibo, and Zvezda labs as humanity’s continuously inhabited home in orbit.',
    lore: [
      'Circling Earth every 90 minutes at 7.66 km/s, astronauts aboard the ISS witness 16 breathtaking sunrises and sunsets every single day.',
      'Its seven-window domed Cupola grants a sweeping 360-degree view of Earth’s glowing blue limb, swirling hurricanes, dancing auroras, and approaching spacecraft.',
      'Assembled piece by piece over more than 40 orbital flights, the 420-metric-ton outpost has hosted over 3,000 microgravity science experiments from 100+ nations.'
    ]
  },
  {
    id: 'bepicolombo',
    code: 'MER-003',
    name: 'BepiColombo Mercury Stack',
    shortName: 'BepiColombo',
    kind: 'Dual-Orbiter Mercury Explorer',
    sigClass: 'SPACECRAFT',
    agency: 'ESA / JAXA',
    launched: 'Oct 20, 2018',
    au: '0.39 AU (Mercury Orbit)',
    telemetry: 'MPO + Mio stack · 9 flybys · Xe ion drive',
    signalFreq: '8.4 / 32 GHz X & Ka-Band',
    rewardCrystals: 24,
    rewardStars: 1,
    color: 0xaad8ff,
    orbitRadius: 3.6,
    scanRange: 18,
    anchor: 'mercury_bepi',
    summary: 'A daring joint ESA–JAXA cruise stack riding twin blue xenon ion thrusters to the Sun’s innermost planet—pairing Europe’s ceramic-wrapped MPO mapper with Japan’s octagonal gold Mio magnetometer tucked inside a bright sunshield collar.',
    lore: [
      'Braking into Mercury’s orbit takes more energy than flying to Pluto—requiring nine precision gravity-assist flybys past Earth, Venus, and Mercury itself.',
      'Wrapped in high-temperature white ceramic insulation to endure over 350 °C heat from sunlight ten times fiercer than at Earth.',
      'Once separated in polar orbit, MPO and spinning Mio will simultaneously probe Mercury’s lopsided magnetic field and search shadowed polar craters for water ice.'
    ]
  },
  {
    id: 'akatsuki',
    code: 'VEN-004',
    name: 'Akatsuki Venus Orbiter',
    shortName: 'Akatsuki',
    kind: 'Venus Atmospheric Climate Orbiter',
    sigClass: 'SPACECRAFT',
    agency: 'JAXA',
    launched: 'May 20, 2010',
    au: '0.72 AU (Venus Cloud Orbit)',
    telemetry: 'Super-rotation · 5 IR/UV cameras · SiN nozzle',
    signalFreq: '8.4 GHz X-Band · Flat Slot Array',
    rewardCrystals: 24,
    rewardStars: 1,
    color: 0xffe094,
    orbitRadius: 3.6,
    scanRange: 18,
    anchor: 'venus_akatsuki',
    summary: 'Clad in gleaming gold thermal foil with a flat white slotted high-gain paddle antenna, Japan’s first planetary orbiter—"Dawn"—skims high above Venus’s glowing sulfuric-acid cloud decks to decode its runaway greenhouse weather.',
    lore: [
      'Pulled off one of spaceflight’s greatest comebacks: after its ceramic main thruster failed in 2010, engineers used tiny attitude jets five years later to slip into Venus orbit.',
      'Imaged a colossal 10,000-kilometer bow-shaped gravity wave standing stationary above Venus’s Aphrodite Terra highlands despite ferocious upper-level winds.',
      'Revealed how solar thermal tides continuously pump momentum into Venus’s atmosphere, whipping clouds around the planet 60 times faster than the ground spins.'
    ]
  },
  {
    id: 'rosetta',
    code: 'COM-67P',
    name: 'Rosetta & Comet 67P',
    shortName: 'Comet 67P',
    kind: 'Bilobed Comet & Historic Orbiter',
    sigClass: 'ANOMALY',
    agency: 'ESA (Orbited 2014–2016)',
    launched: 'Mar 2, 2004',
    au: '3.15 AU (Outer Main Belt)',
    telemetry: '4.3 × 4.1 km · 12.4 h spin · 32 m wings',
    signalFreq: '8.4 GHz X-Band · Philae S-Band',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0x8be8ff,
    orbitRadius: 7.5,
    scanRange: 29,
    anchor: 'belt_rosetta',
    summary: 'Escorting the coal-dark, rubber-duck-shaped nucleus of Comet 67P/Churyumov–Gerasimenko, ESA’s Rosetta spacecraft unfurls twin 32-meter deep-blue solar wings through wispy icy coma dust drifting off towering bilobed cliffs.',
    lore: [
      'Became the first spacecraft ever to orbit an active comet and deployed the Philae lander for humanity’s first soft touchdown on a comet nucleus in November 2014.',
      'Its twin bilobed shape—a larger body linked by a narrow frosty neck to a tilted smaller head—formed when two separate ancient icy bodies gently docked billions of years ago.',
      'Sniffed out free molecular oxygen, phosphorus, and the amino acid glycine inside 67P’s pristine vapors—key chemical building blocks of life.'
    ]
  },
  {
    id: 'lucy',
    code: 'JUP-L4',
    name: 'NASA Lucy & Eurybates',
    shortName: 'Lucy Probe',
    kind: 'Jupiter Trojan Fossil Explorer',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / SwRI',
    launched: 'Oct 16, 2021',
    au: '5.20 AU (Jupiter L4 Trojans)',
    telemetry: '2× 7.3 m circular fans · 64 km Eurybates',
    signalFreq: '8.4 GHz X-Band · 2 m High-Gain Dish',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0x70d6ff,
    orbitRadius: 4.6,
    scanRange: 18,
    anchor: 'jupiter_trojan_lucy',
    summary: 'Powered by twin colossal 7.3-meter circular pleated Ultraflex solar fans, NASA’s Lucy cruises inside Jupiter’s leading L4 Greek Trojan camp beside dark carbonaceous asteroid 3548 Eurybates—a frozen fossil of early planet building.',
    lore: [
      'Named after the 3.2-million-year-old hominin fossil "Lucy," because Jupiter’s trapped Trojan asteroids preserve untouched clues from the dawn of the Solar System.',
      'First spacecraft ever sent to explore both the leading L4 and trailing L5 Trojan swarms—charting an epic 12-year tour past 11 asteroids on a single looping orbit.',
      'Grayish C-type Eurybates is the largest remnant of a catastrophic ancient collision and carries a tiny 1-kilometer companion moonlet named Queta.'
    ]
  },
  {
    id: 'europa_clipper',
    code: 'JUP-E07',
    name: 'Europa Clipper Flagship',
    shortName: 'Europa Clipper',
    kind: 'Ocean-World Ice-Radar Flagship',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JPL',
    launched: 'Oct 14, 2024',
    au: '5.20 AU (Europa Flyby Orbit)',
    telemetry: '30.5 m span · 49 flybys · REASON ice radar',
    signalFreq: '8.4 / 32 GHz · 9/60 MHz Radar',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0x9ef0ff,
    orbitRadius: 3.8,
    scanRange: 18,
    anchor: 'europa_clipper_orb',
    summary: 'NASA’s largest planetary exploration spacecraft—stretching over 30 meters across five-segment deep-blue solar wings armed with gleaming REASON ice-penetrating radar dipoles built to peer into Europa’s hidden global ocean.',
    lore: [
      'Instead of lingering inside Jupiter’s brutal radiation belt, Clipper sweeps past Europa on 49 daring close flybys diving as low as 25 kilometers above the cracked ice.',
      'Its long REASON antenna booms fire dual-frequency radio pulses straight through kilometers of solid ice to hunt buried liquid lakes and measure shell thickness.',
      'A commemorative tantalum vault plate carries engraved sound waveforms of the word "water" spoken in 103 human languages alongside a poem dedicated to Europa.'
    ]
  },
  {
    id: 'dragonfly_cruise',
    code: 'SAT-D03',
    name: 'Shepherd Moon Daphnis',
    shortName: 'Daphnis',
    kind: 'Ring-Gap Shepherd Moon Anomaly',
    sigClass: 'ANOMALY',
    agency: 'Saturn Keeler Gap',
    launched: 'Discovered May 2005',
    au: '9.58 AU (Saturn A-Ring Gap)',
    telemetry: '8 km oval · 42 km Keeler Gap · 1.5 km wakes',
    signalFreq: 'Optical Albedo 0.5 · Ring Wake Echo',
    rewardCrystals: 26,
    rewardStars: 1,
    color: 0xf0e4c8,
    orbitRadius: 7.4,
    scanRange: 28,
    anchor: 'saturn_daphnis',
    summary: 'Gliding through the razor-narrow 42-kilometer Keeler Gap near Saturn’s outer A-ring edge, bright sculpted moonlet Daphnis stirs up graceful scalloped gravitational waves along both shimmering golden-cream ring rims.',
    lore: [
      'Measuring barely 8 kilometers across, Daphnis still exerts enough subtle gravity to tug icy ring edges into scalloped crests rising 1.5 kilometers above the ring plane.',
      'Because inner ring particles orbit faster than Daphnis while outer ones lag behind, its wakes race ahead along the inner rim and trail gracefully along the outer rim.',
      'Its smooth pale equatorial ridge built up over eons as the tiny moon swept fine frost grains straight out of Saturn’s neighboring A-ring.'
    ]
  },
  {
    id: 'borisov',
    code: 'ISO-002',
    name: '2I/Borisov Interstellar Comet',
    shortName: '2I/Borisov',
    kind: 'Hyperbolic Interstellar Comet',
    sigClass: 'ANOMALY',
    agency: 'Interstellar Visitor',
    launched: 'Detected Aug 30, 2019',
    au: '120+ AU (Outbound Interstellar)',
    telemetry: '~0.5 km core · e = 3.36 · CO-rich coma',
    signalFreq: 'CN 388 nm · CO 230 GHz Emission',
    rewardCrystals: 38,
    rewardStars: 2,
    color: 0x62f5d4,
    orbitRadius: 16.5,
    scanRange: 63,
    anchor: 'outer_borisov',
    summary: 'Humanity’s first confirmed interstellar comet—a pristine frosty messenger ejected from a distant star system, wrapped in a glowing cyan-mint coma and sweeping a long carbon-monoxide and cyanide-tinted dust fan as it plunges southward past the heliosphere.',
    lore: [
      'Discovered in August 2019 by amateur astronomer Gennadiy Borisov using a custom 0.65-meter telescope he designed and built himself.',
      'Its dramatic hyperbolic orbital eccentricity of 3.36 proved it arrived straight from interstellar space, hurtling through our Solar System at up to 177,000 km/h.',
      'Telescopes measured far higher carbon-monoxide ice ratios than in most native comets—a chemical fingerprint of forming far out in a freezing alien protoplanetary disc.'
    ]
  },
  {
    id: 'dart_dimorphos',
    code: 'NEA-005',
    name: 'DART & Didymos–Dimorphos',
    shortName: 'DART Impact',
    kind: 'Planetary Defense Binary Impact',
    sigClass: 'ANOMALY',
    agency: 'NASA / JHU-APL / ASI',
    launched: 'Nov 24, 2021 (Impact Sep 2022)',
    au: '1.24 AU (Near-Earth Cruise)',
    telemetry: '780 m + 160 m · -33 min orbit · 10,000 km plume',
    signalFreq: '8.4 GHz X-Band · LICIACube Echo',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0xffb454,
    orbitRadius: 12.1,
    scanRange: 46,
    anchor: 'earth_dart',
    summary: 'In humanity’s first planetary defense test, NASA’s DART spacecraft intentionally slammed into asteroid moonlet Dimorphos as it orbited spinning primary Didymos—blasting a dazzling 10,000-kilometer sunlit plume of boulders and dust straight across space.',
    lore: [
      'Striking Dimorphos head-on at 22,500 kilometers per hour shortened its orbit around Didymos by 33 minutes—over four times more than needed for success.',
      'More than a million kilograms of sunlit gravel and house-sized boulders burst backward from the crater, acting like a giant natural rocket push.',
      'Italy’s companion CubeSat LICIACube snapped close-up photos of the fiery ejecta rays, and Europe’s Hera mission is flying out to survey the reshaped rubble moonlet.'
    ]
  },
  {
    id: 'hayabusa2_ryugu',
    code: 'NEA-006',
    name: 'Hayabusa2 & 162173 Ryugu',
    shortName: 'Ryugu & Hayabusa2',
    kind: 'Diamond Rubble-Pile & Sample Probe',
    sigClass: 'SPACECRAFT',
    agency: 'JAXA (Sample Returned 2020)',
    launched: 'Dec 3, 2014',
    au: '1.19 AU (Near-Earth Orbit)',
    telemetry: '900 m top · 7.6 h spin · 5.4 g sample',
    signalFreq: '8.4 / 32 GHz X & Ka-Band',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0x8ef5c8,
    orbitRadius: 6.1,
    scanRange: 23,
    anchor: 'mars_ryugu',
    summary: 'Hovering above the spinning diamond-top rubble-pile asteroid 162173 Ryugu, Japan’s gold-wrapped Hayabusa2 orbiter lowers its tapered sampling horn past gleaming twin white dishes and cobalt solar paddles.',
    lore: [
      'Fired a copper impactor plate to carve an artificial crater on Ryugu, letting Hayabusa2 scoop pristine underground gravel never baked by sunlight.',
      'Dropped tiny hopping MINERVA-II micro-rovers and the German-French MASCOT lander that bounced gently across Ryugu’s jagged charcoal boulders.',
      'Returned 5.4 grams of untouched asteroid dust to Earth in December 2020—packed with water-bearing clay, over 20 amino acids, and vitamin B3.'
    ]
  },
  {
    id: 'chandra',
    code: 'HEO-007',
    name: 'Chandra X-Ray Observatory',
    shortName: 'Chandra X-Ray',
    kind: 'Grazing-Incidence X-Ray Telescope',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / SAO',
    launched: 'Jul 23, 1999',
    au: '1.00 AU (High Elliptical Orbit)',
    telemetry: '139,000 km apogee · 4 nested Ir mirrors',
    signalFreq: '2.25 GHz S-Band (DSN)',
    rewardCrystals: 26,
    rewardStars: 1,
    color: 0x9cd6ff,
    orbitRadius: 3.8,
    scanRange: 18,
    anchor: 'earth_chandra',
    summary: 'Gliding high above Earth in a sweeping elliptical orbit, NASA’s long gleaming silver Chandra X-Ray Observatory funnels searing high-energy X-rays off four nested gold-and-iridium barrel mirrors to unveil black holes and exploded stars.',
    lore: [
      'Ordinary flat mirrors swallow X-rays like bullets, so Chandra’s ultra-smooth nested iridium barrels skip them gently at shallow angles—just like skipping stones across a pond.',
      'Its soaring 64-hour orbit climbs more than a third of the way to the Moon, staying far outside Earth’s noisy radiation belts for crisp deep exposures.',
      'Captured glowing X-ray rings rippling around black holes, painted the colorful shockwaves of the Crab and Cassiopeia A supernovae, and weighed invisible dark matter.'
    ]
  },
  {
    id: 'dawn_vesta',
    code: 'BEL-008',
    name: 'NASA Dawn Ion Orbiter',
    shortName: 'Dawn Probe',
    kind: 'Dual-World Xenon Ion Explorer',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JPL / DLR / ASI',
    launched: 'Sep 27, 2007',
    au: '2.36 AU (4 Vesta Orbit)',
    telemetry: '19.7 m span · 3× Xe ion · 11.5 km/s Δv',
    signalFreq: '8.4 GHz X-Band · 1.5 m Dish',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0x7ce8ff,
    orbitRadius: 3.8,
    scanRange: 18,
    anchor: 'vesta_dawn',
    summary: 'Unfurling nearly 20 meters of ultra-wide cobalt-blue solar wings, NASA’s Dawn became the first spacecraft ever to orbit two distinct worlds beyond Earth—cruising from giant protoplanet Vesta to dwarf planet Ceres on triple blue xenon ion engines.',
    lore: [
      'Its three glowing blue xenon ion engines pushed as gently as a single sheet of paper resting on your palm, yet fired steadily for years to change speed by over 41,000 kilometers per hour.',
      'Orbiting 4 Vesta for 14 months revealed an iron-cored rocky protoplanet scarred by Rheasilvia—a colossal south-polar basin with a central peak rivaling Olympus Mons.',
      'Proved that bright basalt meteorites found here on Earth actually chipped straight off ancient Vesta during giant asteroid impacts billions of years ago.'
    ]
  },
  {
    id: 'pioneer10',
    code: 'HEL-009',
    name: 'Pioneer 10 & Golden Plaque',
    shortName: 'Pioneer 10',
    kind: 'Interstellar Pioneer & Plaque Relic',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / Ames',
    launched: 'Mar 3, 1972',
    au: '136 AU (Toward Aldebaran)',
    telemetry: '20.3B km · 4× SNAP-19 RTG · Gold Plaque',
    signalFreq: '2.292 GHz S-Band (Last TX 2003)',
    rewardCrystals: 38,
    rewardStars: 2,
    color: 0xffd97d,
    orbitRadius: 4.3,
    scanRange: 18,
    anchor: 'outer_pioneer10',
    summary: 'Launched in 1972 as humanity’s first trailblazer past Jupiter, spinning Pioneer 10 sails silently through the outer heliosphere at 136 AU carrying a gleaming anodized-gold greeting plaque bound toward the red star Aldebaran.',
    lore: [
      'Became the very first spacecraft to cross the Main Asteroid Belt safely and brave Jupiter’s fierce radiation belts in December 1973, beaming home our first close-ups of the Great Red Spot.',
      'Bolted to its strut frame shines a gold-anodized aluminum plaque engraved with a hydrogen atom clock, a 14-pulsar map pointing to our Sun, and a drawing of our Solar System.',
      'Its faint radio whisper was last heard on Earth in January 2003, and it will coast across interstellar space toward Aldebaran in Taurus over the next two million years.'
    ]
  },
  {
    id: 'apophis',
    code: 'NEA-010',
    name: '99942 Apophis & OSIRIS-APEX',
    shortName: 'Apophis 2029',
    kind: '2029 Earth-Flyby Bilobed NEO',
    sigClass: 'ANOMALY',
    agency: 'NASA / UA (OSIRIS-APEX)',
    launched: 'Flyby Apr 13, 2029',
    au: '0.92 AU (Near-Earth Approach)',
    telemetry: '370 m peanut · 31,600 km pass · Zero risk',
    signalFreq: '8.4 GHz X-Band · S-Type Radar',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0xff9b7a,
    orbitRadius: 6.1,
    scanRange: 23,
    anchor: 'earth_apophis',
    summary: 'Gently tumbling like a reddish-buff silicate peanut, asteroid 99942 Apophis will glide safely inside Earth’s geostationary satellite ring on April 13, 2029—chased into orbit by NASA’s renamed OSIRIS-APEX spacecraft.',
    lore: [
      'Passing just 31,600 kilometers above Earth’s surface, Apophis will shine like a moving star visible to two billion people without a telescope—with zero risk of hitting Earth.',
      'Earth’s tugging gravity is expected to twist Apophis’s slow tumble and set off tiny micro-quakes and dusty landslides across its bilobed rocky hills.',
      'Shortly after the flyby, OSIRIS-APEX will spend 18 months mapping Apophis and even fire its thrusters near the ground to blow away loose dust and expose fresh rock beneath.'
    ]
  },
  {
    id: 'lro_apollo',
    code: 'LUN-011',
    name: 'Lunar Reconnaissance Orbiter',
    shortName: 'LRO Orbiter',
    kind: 'Polar Lunar Laser Mapper',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / GSFC',
    launched: 'Jun 18, 2009',
    au: '1.00 AU (Lunar Polar Orbit)',
    telemetry: '50 km polar · 0.5 m LROC · LOLA laser',
    signalFreq: '25.6 GHz Ka-Band · 100 Mbps',
    rewardCrystals: 24,
    rewardStars: 1,
    color: 0xe6eef8,
    orbitRadius: 3.9,
    scanRange: 18,
    anchor: 'moon_lro',
    summary: 'Sweeping from pole to pole just kilometers above the Moon, NASA’s gold-clad Lunar Reconnaissance Orbiter snaps razor-sharp images of Apollo astronaut footprints and maps shadowy polar water-ice craters with pulsing laser altimetry.',
    lore: [
      'Its twin LROC telephoto cameras are sharp enough to spot Apollo lunar lander bases, parked Moon buggies, and dark boot-track trails untouched for over fifty years.',
      'Fires five crisp LOLA laser pulses 28 times every second to sculpt the most detailed 3D elevation map ever built for another world.',
      'Measured permanently shadowed craters near the Moon’s south pole plunging below minus 240 degrees Celsius—cold traps storing ancient water ice for Artemis explorers.'
    ]
  },
  {
    id: 'juice',
    code: 'JUP-E12',
    name: 'ESA JUICE Icy Moons Explorer',
    shortName: 'ESA JUICE',
    kind: 'Cruciform Icy-Moons Orbiter',
    sigClass: 'SPACECRAFT',
    agency: 'ESA / Airbus',
    launched: 'Apr 14, 2023 (Arr. 2031)',
    au: '5.20 AU (Ganymede Orbit)',
    telemetry: '85 m² cross wings · 10 panels · RIME radar',
    signalFreq: '8.4 / 32 GHz · 9 MHz Ice Radar',
    rewardCrystals: 32,
    rewardStars: 1,
    color: 0x74caff,
    orbitRadius: 3.8,
    scanRange: 18,
    anchor: 'ganymede_juice',
    summary: 'Unfurling unmistakable twin giant cross-shaped solar wings made of ten massive deep-blue panels totaling 85 square meters, Europe’s JUICE flagship is bound to become the very first spacecraft to orbit another planet’s moon: Ganymede.',
    lore: [
      'Because sunlight at Jupiter is 25 times dimmer than at Earth, JUICE spreads two colossal plus-shaped solar wings stretching 27 meters wide to power its ten science instruments.',
      'Its 16-meter RIME ice-penetrating radar boom peers up to nine kilometers beneath frozen crusts to chart vast hidden saltwater oceans inside Ganymede, Callisto, and Europa.',
      'After 35 gravity-assist flybys around Jupiter’s icy moons, JUICE will slip into dedicated orbit around Ganymede—the only moon in our Solar System with its own magnetic field.'
    ]
  }
];
