// ============================================================================
// 01-data.js — Complete Solar System (8 Planets + ALL 5 IAU Dwarf Planets +
// Moons + Comet), Real Landmarks, Mini-Game Configs, Multi-Format Challenges
// (Trivia, Reading Comprehension, Math, Word Bonus) & Starter-Unlocked Gear
// ============================================================================

const SOLAR_BODIES = [
  {
    id: 'sun', name: 'The Sun', icon: '☀️', kind: 'G-Type Star', category: 'star',
    orbitR: 0, radius: 64, tilt: 7.25, rotSpeed: 0.14, orbitSpeed: 0,
    color: 0xffb830, accent: 0xff6a00,
    au: '0 AU', diameter: '1,392,700 km', moonsCount: '8 Planets, 5 Dwarf Planets',
    dayLen: '25 Earth days', yearLen: '230M yr (Galactic)', gravity: '27.9g', temp: '5,500 °C',
    landmark: 'Solar Corona & Magnetic Loops',
    fact: 'The Sun holds 99.86% of all mass in our Solar System — over one million Earths could fit inside it!'
  },
  {
    id: 'mercury', name: 'Mercury', icon: '☿️', kind: 'Rocky Planet', category: 'planet',
    orbitR: 34, radius: 6.87, tilt: 0.03, rotSpeed: 0.18, orbitSpeed: 0.042, startAngle: 0.7,
    color: 0x9c9994, accent: 0x6f6c68,
    au: '0.39 AU', diameter: '4,879 km', moonsCount: '0',
    dayLen: '59 Earth days', yearLen: '88 Earth days', gravity: '0.38g', temp: '-180 to 430 °C',
    landmark: 'Caloris Basin & Polar Ice Craters',
    fact: 'Mercury is the smallest and fastest-orbiting planet — zipping around the Sun in just 88 Earth days!'
  },
  {
    id: 'venus', name: 'Venus', icon: '🟡', kind: 'Rocky Planet', category: 'planet',
    orbitR: 52, radius: 11.71, tilt: 177.4, rotSpeed: -0.09, orbitSpeed: 0.031, startAngle: 2.15,
    color: 0xe8c47a, accent: 0xd49642,
    au: '0.72 AU', diameter: '12,104 km', moonsCount: '0',
    dayLen: '243 Earth days (retrograde)', yearLen: '225 Earth days', gravity: '0.90g', temp: '465 °C',
    landmark: 'Maat Mons Shield Volcano',
    fact: 'Venus spins backwards compared to most planets, and its 8-km tall Maat Mons volcano shows signs of recent lava activity!'
  },
  {
    id: 'earth', name: 'Earth', icon: '🌍', kind: 'Rocky Planet', category: 'planet',
    orbitR: 74, radius: 12.07, tilt: 23.4, rotSpeed: 0.45, orbitSpeed: 0.024, startAngle: -0.65,
    color: 0x2d8be6, accent: 0x45b864,
    au: '1.00 AU', diameter: '12,742 km', moonsCount: '1 (The Moon)',
    dayLen: '24 hours', yearLen: '365.25 days', gravity: '1.00g', temp: '15 °C avg',
    landmark: 'Aurora Borealis & Orbital Ring',
    fact: 'Earth is the only known world with liquid surface oceans, plate tectonics, and a protective magnetic shield creating glowing auroras!',
    moons: [
      {
        id: 'moon', name: 'The Moon', icon: '🌙', kind: 'Natural Satellite', category: 'moon',
        dist: 17.5, radius: 5.66, orbitSpeed: 0.36, startAngle: 0.8,
        color: 0xc8ccd4, accent: 0x8e939e,
        au: '384,400 km from Earth', diameter: '3,474 km', moonsCount: '0',
        dayLen: '27.3 days', yearLen: '27.3 days', gravity: '0.165g', temp: '-130 to 120 °C',
        landmark: 'Sea of Tranquility & Tycho Crater',
        fact: 'The Moon has 1/6th of Earth’s gravity, so astronauts bounce six times higher! The same side always faces Earth.'
      }
    ]
  },
  {
    id: 'mars', name: 'Mars', icon: '🔴', kind: 'Rocky Planet', category: 'planet',
    orbitR: 98, radius: 8.32, tilt: 25.2, rotSpeed: 0.43, orbitSpeed: 0.019, startAngle: 0.95,
    color: 0xd95f36, accent: 0xa63c1e,
    au: '1.52 AU', diameter: '6,779 km', moonsCount: '2 (Phobos & Deimos)',
    dayLen: '24.6 hours', yearLen: '687 Earth days', gravity: '0.38g', temp: '-65 °C avg',
    landmark: 'Olympus Mons Volcano (22 km tall!)',
    fact: 'Mars is home to Olympus Mons — the tallest volcano in the Solar System, nearly three times higher than Mount Everest!',
    moons: [
      {
        id: 'phobos', name: 'Phobos', icon: '🪨', kind: 'Martian Moon', category: 'moon',
        dist: 6.2, radius: 1.35, orbitSpeed: 0.62, startAngle: 1.2, potato: true,
        color: 0x99877a, accent: 0x6e5f55,
        au: '1.52 AU (Orbits Mars)', diameter: '22.5 km avg', moonsCount: '0',
        dayLen: '7.66 hours', yearLen: '7.66 hours', gravity: '0.0006g', temp: '-4 to -112 °C',
        landmark: 'Stickney Crater & Groove Chains',
        fact: 'Phobos zooms around Mars three times a day — faster than Mars itself spins — so it rises in the west and sets in the east!'
      },
      {
        id: 'deimos', name: 'Deimos', icon: '🪨', kind: 'Martian Moon', category: 'moon',
        dist: 9.2, radius: 1.33, orbitSpeed: 0.38, startAngle: 3.9, potato: true,
        color: 0xa89a8e, accent: 0x7c7066,
        au: '1.52 AU (Orbits Mars)', diameter: '12.4 km avg', moonsCount: '0',
        dayLen: '30.3 hours', yearLen: '30.3 hours', gravity: '0.0003g', temp: '-40 °C avg',
        landmark: 'Swift & Voltaire Craters',
        fact: 'Deimos is the smaller, smoother outer moon of Mars — buried under a thick blanket of loose dust and drifting slowly outward over millions of years!'
      }
    ]
  },
  {
    id: 'vesta', name: '4 Vesta', icon: '🪨', kind: 'Giant Protoplanet (Main Asteroid Belt)', category: 'dwarf',
    orbitR: 126, radius: 2.21, ellipsoid: [1.14, 0.90, 1.08], tilt: 29, rotSpeed: 0.92, orbitSpeed: 0.0165, startAngle: 1.9,
    color: 0xbab3aa, accent: 0x7d766e,
    au: '2.36 AU', diameter: '525 km', moonsCount: '0',
    dayLen: '5.34 hours', yearLen: '3.63 Earth years', gravity: '0.025g', temp: '-85 °C',
    landmark: 'Rheasilvia Peak & Divalia Canyons',
    fact: '4 Vesta is a surviving rocky protoplanet with an iron core and Rheasilvia — a 505-km crater whose central mountain rises 22 km high, rivaling Olympus Mons!'
  },
  {
    id: 'ceres', name: 'Ceres', icon: '🪨', kind: 'Dwarf Planet (Main Asteroid Belt)', category: 'dwarf',
    orbitR: 135, radius: 2.84, tilt: 4.0, rotSpeed: 0.55, orbitSpeed: 0.015, startAngle: -1.75,
    color: 0x8d8f94, accent: 0xd9eef5,
    au: '2.77 AU', diameter: '940 km', moonsCount: '0',
    dayLen: '9 hours', yearLen: '4.6 Earth years', gravity: '0.03g', temp: '-105 °C',
    landmark: 'Occator Crater White Salt Spots',
    fact: 'Ceres is the largest object in the Main Asteroid Belt! Inside Occator Crater sit dazzling white salt spots left by ancient salty brine!'
  },
  {
    id: 'pallas', name: '2 Pallas', icon: '🪨', kind: 'Tilted Protoplanet (Main Asteroid Belt)', category: 'dwarf',
    orbitR: 136, radius: 2.19, ellipsoid: [1.1, 0.96, 0.92], tilt: 34.8, rotSpeed: 0.72, orbitSpeed: 0.0142, startAngle: -0.35,
    color: 0x9b9ca4, accent: 0x6b6d76,
    au: '2.77 AU', diameter: '512 km', moonsCount: '0',
    dayLen: '7.8 hours', yearLen: '4.62 Earth years', gravity: '0.021g', temp: '-109 °C',
    landmark: 'Golf-Ball Cratered Silicate Crust',
    fact: '2 Pallas is the third-largest object in the Main Asteroid Belt and travels along a steeply tilted 34.8° orbit, scarred by so many overlapping craters that telescopes nicknamed it a cosmic golf ball!'
  },
  {
    id: 'hygiea', name: '10 Hygiea', icon: '🌑', kind: 'Dwarf Candidate (Main Asteroid Belt)', category: 'dwarf',
    orbitR: 144, radius: 2.06, tilt: 3.8, rotSpeed: 0.48, orbitSpeed: 0.0131, startAngle: 0.85,
    color: 0x686b73, accent: 0x42444c,
    au: '3.14 AU', diameter: '434 km', moonsCount: '0',
    dayLen: '13.8 hours', yearLen: '5.57 Earth years', gravity: '0.018g', temp: '-109 °C',
    landmark: 'Smooth Carbon-Rich Spherical Crust',
    fact: '10 Hygiea is the fourth-largest body in the Main Asteroid Belt — a dark carbon-rich world pulled nearly round after a colossal ancient collision shattered and reformed its parent body!'
  },
  {
    id: 'jupiter', name: 'Jupiter', icon: '🟠', kind: 'Gas Giant', category: 'planet',
    orbitR: 172, radius: 50.53, tilt: 3.1, rotSpeed: 0.85, orbitSpeed: 0.011, startAngle: 2.75,
    color: 0xd9a878, accent: 0xc45a36,
    au: '5.20 AU', diameter: '139,820 km', moonsCount: '97 known',
    dayLen: '9.9 hours', yearLen: '11.9 Earth years', gravity: '2.53g', temp: '-110 °C clouds',
    landmark: 'The Great Red Spot Storm',
    fact: 'Jupiter is the largest planet and spins the fastest — a full day lasts under 10 hours! Its Great Red Spot is a storm wider than Earth.',
    moons: [
      {
        id: 'io', name: 'Io', icon: '🌋', kind: 'Volcanic Moon', category: 'moon',
        dist: 25, radius: 5.81, orbitSpeed: 0.52, startAngle: 0.4, color: 0xf0d658, accent: 0xd96b27,
        au: '5.20 AU (Orbits Jupiter)', diameter: '3,643 km', moonsCount: '0',
        dayLen: '1.77 days', yearLen: '1.77 days', gravity: '0.183g', temp: '-143 °C (lava 1,600 °C)',
        landmark: 'Loki Patera Lava Lake & Pele Plume',
        fact: 'Io is the most volcanically active world in our Solar System, with over 400 active volcanoes blasting golden sulfur plumes hundreds of kilometers into space!'
      },
      {
        id: 'europa', name: 'Europa', icon: '🧊', kind: 'Icy Ocean Moon', category: 'moon',
        dist: 32, radius: 5.33, orbitSpeed: 0.38, startAngle: 2.1, color: 0xdcebf5, accent: 0xa66f53,
        au: '5.20 AU (Orbits Jupiter)', diameter: '3,121 km', moonsCount: '0',
        dayLen: '3.55 days', yearLen: '3.55 days', gravity: '0.13g', temp: '-160 °C',
        landmark: 'Cracked Ice Crust & Hidden Ocean',
        fact: 'Beneath Europa’s smooth cracked water-ice crust lies a global salty ocean with twice as much water as all of Earth’s oceans!'
      },
      {
        id: 'ganymede', name: 'Ganymede', icon: '🧲', kind: 'Largest Moon', category: 'moon',
        dist: 40.5, radius: 7.19, orbitSpeed: 0.27, startAngle: 4.3, color: 0xa69c92, accent: 0x7a7066,
        au: '5.20 AU (Orbits Jupiter)', diameter: '5,268 km', moonsCount: '0',
        dayLen: '7.15 days', yearLen: '7.15 days', gravity: '0.146g', temp: '-163 °C',
        landmark: 'Galileo Regio & Grooved Ice Bands',
        fact: 'Ganymede is the largest moon in the Solar System — bigger than planet Mercury — and the only moon known to generate its own magnetic field and glowing auroras!'
      },
      {
        id: 'callisto', name: 'Callisto', icon: '🌑', kind: 'Ancient Cratered Moon', category: 'moon',
        dist: 49, radius: 6.83, orbitSpeed: 0.19, startAngle: 5.5, color: 0x6e6862, accent: 0x45403c,
        au: '5.20 AU (Orbits Jupiter)', diameter: '4,821 km', moonsCount: '0',
        dayLen: '16.7 days', yearLen: '16.7 days', gravity: '0.126g', temp: '-139 °C',
        landmark: 'Valhalla Multi-Ring Impact Basin',
        fact: 'Callisto wears the oldest, most heavily cratered surface in the Solar System — its ancient Valhalla impact basin ripples outward nearly 3,800 km wide!'
      }
    ]
  },
  {
    id: 'saturn', name: 'Saturn', icon: '🪐', kind: 'Gas Giant', category: 'planet',
    orbitR: 236, radius: 45.28, tilt: 26.7, rotSpeed: 0.78, orbitSpeed: 0.0085, startAngle: -0.25,
    color: 0xe8d094, accent: 0xc7a362,
    rings: { inner: 56.1, outer: 106, color: 0xe8d8b0 },
    au: '9.58 AU', diameter: '116,460 km', moonsCount: '274 known',
    dayLen: '10.7 hours', yearLen: '29.5 Earth years', gravity: '1.07g', temp: '-140 °C clouds',
    landmark: 'Cassini Division Icy Rings',
    fact: 'Saturn’s dazzling rings stretch over 280,000 km wide yet are thinner than a football field in most places!',
    moons: [
      {
        id: 'mimas', name: 'Mimas', icon: '⚪', kind: 'Icy Cratered Moon', category: 'moon',
        dist: 36.5, radius: 2, orbitSpeed: 0.54, startAngle: 2.3, color: 0xd0d6de, accent: 0x8f96a0,
        au: '9.58 AU (Orbits Saturn)', diameter: '396 km', moonsCount: '0',
        dayLen: '22.6 hours', yearLen: '22.6 hours', gravity: '0.006g', temp: '-200 °C',
        landmark: 'Herschel Crater (130 km Wide)',
        fact: 'Mimas sports the massive 130-km Herschel Crater — one-third as wide as the whole moon — and its gravity sweeps out the dark Cassini Division in Saturn’s rings!'
      },
      {
        id: 'enceladus', name: 'Enceladus', icon: '❄️', kind: 'Icy Geyser Moon', category: 'moon',
        dist: 40.5, radius: 2.17, orbitSpeed: 0.44, startAngle: 4.5, color: 0xf0f8ff, accent: 0x8cc9f0,
        au: '9.58 AU (Orbits Saturn)', diameter: '504 km', moonsCount: '0',
        dayLen: '1.37 days', yearLen: '1.37 days', gravity: '0.011g', temp: '-198 °C',
        landmark: 'South Polar Tiger Stripes & Plumes',
        fact: 'Bright snowy Enceladus reflects nearly 100% of sunlight and erupts towering salty water geysers from its warm underground ocean, feeding Saturn’s outer E Ring!'
      },
      {
        id: 'tethys', name: 'Tethys', icon: '🧊', kind: 'Pure-Ice Cratered Moon', category: 'moon',
        dist: 45, radius: 3.01, orbitSpeed: 0.39, startAngle: 0.5, color: 0xe2eaf2, accent: 0x9aa9b8,
        au: '9.58 AU (Orbits Saturn)', diameter: '1,062 km', moonsCount: '0',
        dayLen: '1.89 days', yearLen: '1.89 days', gravity: '0.015g', temp: '-187 °C',
        landmark: 'Odysseus Crater & Ithaca Chasma',
        fact: 'Made almost purely of bright water ice, Tethys hosts the colossal 445-km Odysseus Crater and Ithaca Chasma — a sprawling 2,000-km canyon wrapping three-quarters of the way around the moon!'
      },
      {
        id: 'dione', name: 'Dione', icon: '❄️', kind: 'Wispy Ice-Cliff Moon', category: 'moon',
        dist: 49.5, radius: 3.09, orbitSpeed: 0.35, startAngle: 3.1, color: 0xd8e0e8, accent: 0x8793a0,
        au: '9.58 AU (Orbits Saturn)', diameter: '1,123 km', moonsCount: '0',
        dayLen: '2.74 days', yearLen: '2.74 days', gravity: '0.024g', temp: '-186 °C',
        landmark: 'Eurotas Chasmata Bright Ice Cliffs',
        fact: 'What Voyager first nicknamed "wispy terrain" on Dione turned out in Cassini close-ups to be dazzling Eurotas Chasmata — braided tectonic cliffs of fresh water ice towering hundreds of meters high!'
      },
      {
        id: 'rhea', name: 'Rhea', icon: '⚪', kind: 'Giant Icy Moon', category: 'moon',
        dist: 54.5, radius: 3.61, orbitSpeed: 0.31, startAngle: 5.7, color: 0xd4dbe3, accent: 0x8c949e,
        au: '9.58 AU (Orbits Saturn)', diameter: '1,528 km', moonsCount: '0',
        dayLen: '4.52 days', yearLen: '4.52 days', gravity: '0.027g', temp: '-174 to -220 °C',
        landmark: 'Tirawa Basin & Wispy Ice Canyons',
        fact: 'Saturn’s second-largest moon, Rhea is a heavily cratered icy world scarred by bright wispy fracture canyons, the 360-km Tirawa Basin, and a whisper-thin oxygen and carbon dioxide exosphere!'
      },
      {
        id: 'titan', name: 'Titan', icon: '🌫️', kind: 'Hazy Giant Moon', category: 'moon',
        dist: 61, radius: 7.09, orbitSpeed: 0.28, startAngle: 1.4, color: 0xe0a148, accent: 0xb87628,
        au: '9.58 AU (Orbits Saturn)', diameter: '5,150 km', moonsCount: '0',
        dayLen: '15.9 days', yearLen: '15.9 days', gravity: '0.14g', temp: '-179 °C',
        landmark: 'Kraken Mare Liquid Methane Sea',
        fact: 'Titan is the only moon with a thick golden atmosphere, complete with clouds, rain, rivers, and huge seas of liquid methane!'
      },
      {
        id: 'hyperion', name: 'Hyperion', icon: '🧽', kind: 'Chaotic Sponge Moon', category: 'moon',
        dist: 66.5, radius: 1.78, orbitSpeed: 0.22, startAngle: 3.9, potato: true, color: 0xc8b89f, accent: 0x6e5c46,
        au: '9.58 AU (Orbits Saturn)', diameter: '270 km avg', moonsCount: '0',
        dayLen: 'Chaotic tumbling!', yearLen: '21.3 days', gravity: '0.002g', temp: '-180 °C',
        landmark: 'Deep Sponge-Like Porous Craters',
        fact: 'Hyperion is a bizarre low-density cosmic sponge over 40% empty space inside! Tugs from giant neighbor Titan keep Hyperion tumbling chaotically so no two days ever repeat the same sunrise.'
      },
      {
        id: 'iapetus', name: 'Iapetus', icon: '🌗', kind: 'Two-Tone Icy Moon', category: 'moon',
        dist: 72, radius: 3.54, orbitSpeed: 0.18, startAngle: 5.1, color: 0xd8dce0, accent: 0x3b2c26,
        au: '9.58 AU (Orbits Saturn)', diameter: '1,469 km', moonsCount: '0',
        dayLen: '79.3 days', yearLen: '79.3 days', gravity: '0.023g', temp: '-163 °C',
        landmark: 'Equatorial Ridge & Two-Tone Hemispheres',
        fact: 'Iapetus looks painted in two colors — one hemisphere is dark as soot while the other gleams like snow — with a 20-km-tall mountain ridge wrapping right around its equator!'
      }
    ]
  },
  {
    id: 'chiron', name: '2060 Chiron', icon: '☄️', kind: 'Ringed Comet-Centaur', category: 'dwarf',
    orbitR: 274, radius: 1.67, tilt: 19, rotSpeed: 0.96, orbitSpeed: 0.0076, startAngle: -1.85,
    color: 0x768594, accent: 0x4a5562,
    rings: { inner: 3.4, outer: 4.5, color: 0xbcd8ee, faint: true },
    au: '13.7 AU', diameter: '210 km', moonsCount: '0 known',
    dayLen: '5.92 hours', yearLen: '50.7 Earth years', gravity: '0.003g', temp: '-198 °C',
    landmark: 'Evolving Icy Ring Disc & Cometary Coma',
    fact: 'Discovered in 1977 as the very first Centaur, 2060 Chiron holds dual status as both asteroid and comet (95P/Chiron) — sporting an evolving halo of delicate icy rings and occasional glowing dust outbursts between Saturn and Uranus!'
  },
  {
    id: 'chariklo', name: '10199 Chariklo', icon: '🪐', kind: 'Ringed Centaur Asteroid', category: 'dwarf',
    orbitR: 286, radius: 1.74, tilt: 23, rotSpeed: 0.88, orbitSpeed: 0.0072, startAngle: 0.55,
    color: 0x857f7a, accent: 0x5c5753,
    rings: { inner: 3.6, outer: 4.8, color: 0xd0e8f5, faint: true },
    au: '15.8 AU', diameter: '250 km', moonsCount: '0 known',
    dayLen: '7.0 hours', yearLen: '63 Earth years', gravity: '0.004g', temp: '-203 °C',
    landmark: 'Oiapoque & Chuí Twin Icy Rings',
    fact: 'Orbiting between Saturn and Uranus, 10199 Chariklo is the smallest known body with rings — two narrow, delicate icy bands named Oiapoque and Chuí discovered when it blinked in front of a distant star in 2013!'
  },
  {
    id: 'uranus', name: 'Uranus', icon: '🩵', kind: 'Ice Giant', category: 'planet',
    orbitR: 310, radius: 27.52, tilt: 97.8, rotSpeed: -0.58, orbitSpeed: 0.0062, startAngle: 1.75,
    color: 0x7de0ea, accent: 0x52b8cc,
    rings: { inner: 38, outer: 51.7, color: 0x9ce8f2, faint: true },
    au: '19.2 AU', diameter: '50,724 km', moonsCount: '29 known',
    dayLen: '17.2 hours', yearLen: '84 Earth years', gravity: '0.89g', temp: '-195 °C',
    landmark: '98° Sideways Vertical Rings',
    fact: 'Uranus rolls on its side at a 97.8° tilt! Because of this extreme tilt, its faint icy rings stand straight up and down.',
    moons: [
      {
        id: 'ariel', name: 'Ariel', icon: '🧊', kind: 'Bright Canyon Moon', category: 'moon',
        dist: 22.8, radius: 3.14, orbitSpeed: 0.58, startAngle: 1.7, color: 0xd8e2ea, accent: 0x9aa8b4,
        au: '19.2 AU (Orbits Uranus)', diameter: '1,158 km', moonsCount: '0',
        dayLen: '2.52 days', yearLen: '2.52 days', gravity: '0.025g', temp: '-213 °C',
        landmark: 'Kachina Chasmata Ice Valleys',
        fact: 'Ariel is the brightest and youngest-looking of Uranus’s major moons, sliced by sprawling icy canyons hundreds of kilometers long where smooth frozen plains once flowed!'
      },
      {
        id: 'miranda', name: 'Miranda', icon: '🏔️', kind: 'Fractured Icy Moon', category: 'moon',
        dist: 19.2, radius: 2.12, orbitSpeed: 0.48, startAngle: 3.8, color: 0xbac3ca, accent: 0x768089,
        au: '19.2 AU (Orbits Uranus)', diameter: '472 km', moonsCount: '0',
        dayLen: '1.41 days', yearLen: '1.41 days', gravity: '0.008g', temp: '-213 °C',
        landmark: 'Verona Rupes (20-km Ice Cliff)',
        fact: 'Miranda looks like a cosmic jigsaw puzzle of icy canyons and is home to Verona Rupes — a sheer 20-km-tall cliff, the highest known cliff in the Solar System!'
      },
      {
        id: 'umbriel', name: 'Umbriel', icon: '🌑', kind: 'Dark Cratered Moon', category: 'moon',
        dist: 26.6, radius: 3.15, orbitSpeed: 0.40, startAngle: 2.6, color: 0x707782, accent: 0x454a54,
        au: '19.2 AU (Orbits Uranus)', diameter: '1,169 km', moonsCount: '0',
        dayLen: '4.14 days', yearLen: '4.14 days', gravity: '0.025g', temp: '-198 °C',
        landmark: 'Wunda Bright Frost-Ring Crater',
        fact: 'Umbriel is the darkest, oldest-looking major moon of Uranus — reflecting only half as much light as bright neighbor Ariel, yet crowned by Wunda, a mysterious 131-km crater glowing with a crisp ring of bright ice!'
      },
      { id: 'titania', name: 'Titania', kind: 'Uranian Moon', dist: 30.8, radius: 3.67, orbitSpeed: 0.34, startAngle: 0.9, color: 0xbec7cc, accent: 0x899299 },
      {
        id: 'oberon', name: 'Oberon', icon: '🌑', kind: 'Outer Uranian Moon', category: 'moon',
        dist: 35.2, radius: 3.6, orbitSpeed: 0.22, startAngle: 5.0, color: 0xa69c99, accent: 0x695f5c,
        au: '19.2 AU (Orbits Uranus)', diameter: '1,523 km', moonsCount: '0',
        dayLen: '13.5 days', yearLen: '13.5 days', gravity: '0.036g', temp: '-200 °C',
        landmark: 'Hamlet Crater & Dark-Floored Basins',
        fact: 'Oberon is the outermost and second-largest moon of Uranus, wearing an ancient reddish cratered crust whose deepest bowls like Hamlet Crater are flooded with mysterious dark material!'
      }
    ]
  },
  {
    id: 'neptune', name: 'Neptune', icon: '🔵', kind: 'Ice Giant', category: 'planet',
    orbitR: 348, radius: 27.04, tilt: 28.3, rotSpeed: 0.62, orbitSpeed: 0.0048, startAngle: -2.35,
    color: 0x3866f2, accent: 0x1d3db5,
    au: '30.1 AU', diameter: '49,244 km', moonsCount: '16 known',
    dayLen: '16.1 hours', yearLen: '165 Earth years', gravity: '1.14g', temp: '-200 °C',
    landmark: 'Great Dark Spot & Diamond Rain',
    fact: 'Neptune has supersonic methane winds up to 2,100 km/h — and scientists think deep inside its atmosphere, extreme pressure makes diamonds rain down!',
    moons: [
      {
        id: 'proteus', name: 'Proteus', icon: '🪨', kind: 'Irregular Dark Moon', category: 'moon',
        dist: 15, radius: 2.03, orbitSpeed: 0.65, startAngle: 0.4, potato: true, color: 0x6f737a, accent: 0x45484e,
        au: '30.1 AU (Orbits Neptune)', diameter: '420 km avg', moonsCount: '0',
        dayLen: '26.9 hours', yearLen: '26.9 hours', gravity: '0.007g', temp: '-222 °C',
        landmark: 'Pharos Crater (255 km Wide)',
        fact: 'Dark as soot and boxy instead of round, Proteus is the largest irregularly shaped moon in our Solar System — right at the size limit where gravity starts pulling rock and ice into a sphere!'
      },
      {
        id: 'triton', name: 'Triton', icon: '🧊', kind: 'Retrograde Icy Moon', category: 'moon',
        dist: 22, radius: 4.92, orbitSpeed: -0.35, startAngle: 2.7, color: 0xd9c7d4, accent: 0x998499,
        au: '30.1 AU (Orbits Neptune)', diameter: '2,707 km', moonsCount: '0',
        dayLen: '5.88 days (retrograde)', yearLen: '5.88 days', gravity: '0.079g', temp: '-235 °C',
        landmark: 'Cantaloupe Terrain & Nitrogen Geysers',
        fact: 'Triton orbits Neptune backwards and erupts dark geysers of nitrogen gas 8 km high — a strong clue that it was once a free-roaming Kuiper Belt dwarf planet!'
      },
      {
        id: 'nereid', name: 'Nereid', icon: '🪨', kind: 'Eccentric Outer Moon', category: 'moon',
        dist: 32, radius: 1.93, orbitSpeed: 0.08, startAngle: 4.9, color: 0x9ea3ad, accent: 0x626770,
        au: '30.1 AU (Orbits Neptune)', diameter: '357 km', moonsCount: '0',
        dayLen: '11.6 hours', yearLen: '360.1 days', gravity: '0.007g', temp: '-223 °C',
        landmark: 'Wildly Stretched 0.75-Eccentricity Orbit',
        fact: 'Nereid follows one of the most wildly stretched moon orbits in the Solar System — swinging from 1.4 million to 9.7 million km around Neptune every 360 days, likely flung outward when Neptune captured Triton!'
      }
    ]
  },
  // ---- ALL 5 IAU DWARF PLANETS (Ceres above + Pluto, Haumea, Makemake, Eris below!) ----
  {
    id: 'pluto', name: 'Pluto', icon: '🤍', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 380, radius: 4.58, tilt: 122.5, rotSpeed: -0.25, orbitSpeed: 0.0036, startAngle: 0.45,
    color: 0xd8c3b0, accent: 0x8f6956,
    au: '39.5 AU', diameter: '2,377 km', moonsCount: '5 (Charon + 4)',
    dayLen: '6.4 Earth days', yearLen: '248 Earth years', gravity: '0.06g', temp: '-229 °C',
    landmark: 'Tombaugh Regio (Heart Glacier)',
    fact: 'Pluto wears a giant bright heart-shaped glacier of frozen nitrogen called Tombaugh Regio, and dances with its huge moon Charon!',
    moons: [
      {
        id: 'charon', name: 'Charon', icon: '🌑', kind: 'Binary Partner Moon', category: 'moon',
        dist: 6, radius: 3.21, orbitSpeed: 0.35, startAngle: 3.1, color: 0x9e9794, accent: 0x735952,
        au: '39.5 AU (Orbits Pluto)', diameter: '1,212 km', moonsCount: '0',
        dayLen: '6.4 Earth days', yearLen: '6.4 Earth days', gravity: '0.029g', temp: '-220 °C',
        landmark: 'Mordor Macula & Serenity Chasma',
        fact: 'Charon is half as wide as Pluto — so big that both worlds are mutually tidally locked and orbit a point in empty space between them! Its north pole wears a dark crimson cap called Mordor Macula.'
      }
    ]
  },
  {
    id: 'orcus', name: '90482 Orcus', icon: '🪨', kind: 'Dwarf Candidate (Kuiper Belt)', category: 'dwarf',
    orbitR: 396, radius: 2.79, tilt: 20.6, rotSpeed: 0.46, orbitSpeed: 0.0034, startAngle: -2.65,
    color: 0xc2ccd6, accent: 0x83909e,
    au: '39.4 AU', diameter: '910 km', moonsCount: '1 (Vanth)',
    dayLen: '10.5 hours', yearLen: '245 Earth years', gravity: '0.028g', temp: '-229 °C',
    landmark: 'Crystalline Water-Ice & Ammonia Frost',
    fact: 'Nicknamed the "anti-Pluto," 90482 Orcus shares Pluto’s exact 2:3 orbital resonance with Neptune but always sits on the opposite side of its loop! Like Pluto and Charon, Orcus dances with a huge moon named Vanth.',
    moons: [
      {
        id: 'vanth', name: 'Vanth', icon: '🌑', kind: 'Binary Partner Moon', category: 'moon',
        dist: 4.5, radius: 2.07, orbitSpeed: 0.42, startAngle: 1.1, color: 0x9b867a, accent: 0x625148,
        au: '39.4 AU (Orbits Orcus)', diameter: '443 km', moonsCount: '0',
        dayLen: '9.54 days', yearLen: '9.54 days', gravity: '0.011g', temp: '-229 °C',
        landmark: 'Reddish-Gray Cratered Plains',
        fact: 'Vanth is nearly half as wide as Orcus yet much darker and redder — suggesting the two icy worlds paired after an ancient Kuiper Belt collision!'
      }
    ]
  },
  {
    id: 'haumea', name: 'Haumea', icon: '🥚', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 414, radius: 3.74, ellipsoid: [1.55, 0.85, 1.05], tilt: 28, rotSpeed: 2.4, orbitSpeed: 0.0031, startAngle: 2.4,
    color: 0xe6f0f7, accent: 0xb85244,
    rings: { inner: 7.7, outer: 9.3, color: 0xd9f2ff, faint: true },
    au: '43.1 AU', diameter: '1,632 km avg (oval!)', moonsCount: '2 (Hiʻiaka & Namaka)',
    dayLen: '3.9 hours (fastest!)', yearLen: '284 Earth years', gravity: '0.04g', temp: '-241 °C',
    landmark: 'Rapid-Spin Icy Ring & Red Spot',
    fact: 'Haumea spins so fast — once every 3.9 hours — that gravity stretched it into a giant cosmic egg! It is also the first Kuiper Belt object found with a ring.',
    moons: [
      { id: 'hiiaka', name: 'Hiʻiaka', kind: 'Icy Moon', dist: 8.4, radius: 1.86, orbitSpeed: 0.48, startAngle: 0.7, color: 0xe8f5ff, accent: 0xaaccdd },
      { id: 'namaka', name: 'Namaka', kind: 'Inner Icy Moon', dist: 6, radius: 1.6, orbitSpeed: 0.72, startAngle: 3.4, color: 0xd4e8f5, accent: 0x8eaabb }
    ]
  },
  {
    id: 'quaoar', name: '50000 Quaoar', icon: '🪐', kind: 'Ringed Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 430, radius: 3.05, tilt: 14, rotSpeed: 0.41, orbitSpeed: 0.0029, startAngle: -0.45,
    color: 0xb88672, accent: 0x7a4e3e,
    rings: { inner: 7.6, outer: 9.1, color: 0xdceeff, faint: true },
    au: '43.7 AU', diameter: '1,090 km', moonsCount: '1 (Weywot)',
    dayLen: '17.7 hours', yearLen: '288 Earth years', gravity: '0.036g', temp: '-230 °C',
    landmark: 'Beyond-Roche Distant Icy Ring',
    fact: 'In 2023 astronomers made a rule-breaking discovery around 50000 Quaoar: a lumpy icy ring orbiting MORE than seven radii out — far beyond the Roche limit where scientists expected ring debris to clump into a moon!',
    moons: [
      {
        id: 'weywot', name: 'Weywot', icon: '⚪', kind: 'Outer Kuiper Moon', category: 'moon',
        dist: 6, radius: 1.6, orbitSpeed: 0.32, startAngle: 2.8, color: 0xa89288, accent: 0x6c5a52,
        au: '43.7 AU (Orbits Quaoar)', diameter: '170 km', moonsCount: '0',
        dayLen: '12.4 days', yearLen: '12.4 days', gravity: '0.004g', temp: '-230 °C',
        landmark: 'Frost-Dusted Impact Fragment',
        fact: 'Named after the sky god son of Quaoar in Tongva mythology, tiny icy Weywot orbits 14,500 km outside Quaoar’s famous rule-breaking rings!'
      }
    ]
  },
  {
    id: 'makemake', name: 'Makemake', icon: '🤎', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 446, radius: 3.49, tilt: 29, rotSpeed: 0.38, orbitSpeed: 0.0026, startAngle: -1.15,
    color: 0xc97b59, accent: 0x8c472e,
    au: '45.8 AU', diameter: '1,430 km', moonsCount: '1 (MK 2)',
    dayLen: '22.8 hours', yearLen: '306 Earth years', gravity: '0.05g', temp: '-243 °C',
    landmark: 'Frozen Methane & Ethane Plains',
    fact: 'Named after the Rapa Nui creator god of Easter Island, Makemake glows reddish-brown from frozen methane snow baked by cosmic rays!',
    moons: [
      { id: 'mk2', name: 'MK 2', kind: 'Dark Charcoal Moon', dist: 4.6, radius: 1.61, orbitSpeed: 0.42, startAngle: 1.9, color: 0x524b48, accent: 0x332e2c }
    ]
  },
  {
    id: 'eris', name: 'Eris', icon: '⚪', kind: 'Dwarf Planet (Scattered Disc)', category: 'dwarf',
    orbitR: 476, radius: 4.52, tilt: 44, rotSpeed: 0.3, orbitSpeed: 0.0021, startAngle: 1.1,
    color: 0xf0f4fa, accent: 0xb9c7db,
    au: '67.8 AU', diameter: '2,326 km', moonsCount: '1 (Dysnomia)',
    dayLen: '25.9 hours', yearLen: '559 Earth years', gravity: '0.08g', temp: '-243 °C',
    landmark: 'Bright Methane Frost Ridge',
    fact: 'Eris is the most massive dwarf planet — its discovery in 2005 inspired astronomers to create the official "Dwarf Planet" category! Its icy surface reflects 96% of sunlight.',
    moons: [
      { id: 'dysnomia', name: 'Dysnomia', kind: 'Icy Moon of Eris', dist: 5.5, radius: 2.48, orbitSpeed: 0.36, startAngle: 2.6, color: 0x9aa4b5, accent: 0x6b7485 }
    ]
  },
  {
    id: 'gonggong', name: '225088 Gonggong', icon: '🔴', kind: 'Dwarf Planet (Scattered Disc)', category: 'dwarf',
    orbitR: 494, radius: 3.23, tilt: 31, rotSpeed: 0.24, orbitSpeed: 0.0019, startAngle: -1.95,
    color: 0xb05442, accent: 0x6b281e,
    au: '67.4 AU', diameter: '1,230 km', moonsCount: '1 (Xiangliu)',
    dayLen: '22.4 hours', yearLen: '554 Earth years', gravity: '0.047g', temp: '-243 °C',
    landmark: 'Crimson Tholin & Methane Frost Plains',
    fact: 'Named after the red-haired Chinese water god, 225088 Gonggong is one of the largest known Scattered Disc dwarf planets — coated in deep crimson tholin frost and bright patches of water ice!',
    moons: [
      {
        id: 'xiangliu', name: 'Xiangliu', icon: '🌑', kind: 'Icy Moon of Gonggong', category: 'moon',
        dist: 4.5, radius: 1.47, orbitSpeed: 0.29, startAngle: 0.6, color: 0x7d655e, accent: 0x4c3b36,
        au: '67.4 AU (Orbits Gonggong)', diameter: '100 km', moonsCount: '0',
        dayLen: '25.2 days', yearLen: '25.2 days', gravity: '0.002g', temp: '-243 °C',
        landmark: 'Tidal-Brake Dark Cratered Crust',
        fact: 'Named after Gonggong’s nine-headed serpent minister, small dark moon Xiangliu orbits far enough out that its gentle tides help slow Gonggong’s spin to 22.4 hours!'
      }
    ]
  },
  {
    id: 'sedna', name: 'Sedna', icon: '🔴', kind: 'Inner Oort Cloud Dwarf Candidate', category: 'dwarf',
    orbitR: 516, radius: 2.91, tilt: 12, rotSpeed: 0.42, orbitSpeed: 0.0014, startAngle: -0.95,
    color: 0xb84632, accent: 0x6e2018,
    au: '84.0 AU', diameter: '995 km', moonsCount: '0 known',
    dayLen: '10.3 hours', yearLen: '11,400 Earth years', gravity: '0.03g', temp: '-261 °C',
    landmark: 'Crimson Inner Oort Plains',
    fact: 'Sedna is one of the reddest, most distant worlds ever found — its vast elongated orbit swings out to 937 AU and takes about 11,400 Earth years to circle the Sun once!'
  },
  {
    id: 'planet_nine', name: 'Planet Nine? (Hypothetical)', icon: '🌌', kind: 'Hypothetical Distant Super-Earth', category: 'candidate',
    orbitR: 636, radius: 23.15, tilt: 18, rotSpeed: 0.52, orbitSpeed: 0.0005, startAngle: 1.85,
    color: 0x4b74c8, accent: 0x8ab4ff,
    au: '280 AU (Hypothetical)', diameter: '~38,000 km (est.)', moonsCount: 'Unknown',
    dayLen: '~15 hours (est.)', yearLen: '~4,700 Earth years (est.)', gravity: '~1.4g (est.)', temp: '-226 °C (est.)',
    landmark: 'Clustered Extreme Kuiper Belt Gravity Well',
    fact: 'Planet Nine has NOT been directly spotted yet! Some astronomers hypothesize a hidden distant icy super-Earth far beyond Neptune because several extreme Kuiper Belt orbits appear clustered together — future sky surveys will test whether it really exists.'
  }
];


// Monumental Planetary Scale Overhaul: realistic power-law body hierarchy,
// vast interplanetary distances, and moons orbiting cleanly outside planetary rings.
const ORBIT_SCALE = 11.0;
const MOON_SCALE = 3.6;
const SOLAR_RADIUS = 660 * ORBIT_SCALE + 160; // 7420.0 — Sol's outer Oort frontier
const WORLD_EDGE = 26000;                     // Interstellar sandbox radius (fly well outside Sol's Oort Cloud!)
const SPACE_SHIP_SCALE = 0.40;
for (const def of SOLAR_BODIES) {
  def.orbitR = (def.orbitR || 0) * ORBIT_SCALE;
  for (const m of def.moons || []) m.dist *= MOON_SCALE;
}

// ============================================================================
// 18 Visitable Cosmic Worlds — Each has its own:
//  - Space Base & Cosmic Friend
//  - Dedicated Interactive Landmark Mini-Game!
//  - Rich Multi-Format Educational Challenges (Trivia, Reading Comp, Math) across Easy/Med/Hard!
// ============================================================================
const WORLD_MISSIONS = [
  {
    bodyId: 'sun', word: 'sun', friendName: 'Sol-Bot', species: 'solbot',
    baseName: 'Parker Solar Probe Dock', color: 0xffb830,
    miniGame: {
      engine: 'spintime', title: 'Solar Corona Flare Catcher',
      landmark: 'Solar Photosphere & Corona',
      desc: 'Tap / press Space when the golden magnetic loop passes the scanner arc to collect plasma — watch out for red solar flares!',
      goal: 6, sky: ['#2e0b00', '#7a1f00', '#ff6a00'], accent: '#ffd24a', coreColor: '#ffaa22', targetLabel: 'Magnetic Loop'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What kind of cosmic object is our Sun?', options: ['A giant glowing star', 'A rocky planet', 'An icy comet', 'A shiny moon'], ans: 0, explain: 'The Sun is a G-type main-sequence star at the center of our Solar System!' },
        { type: 'math', q: 'Sunlight takes about 8 minutes to reach Earth. If 2 solar flares happen 4 minutes apart, how many total minutes is 8 + 4?', options: ['10 minutes', '12 minutes', '14 minutes', '16 minutes'], ans: 1, explain: '8 + 4 = 12 minutes! Sunlight travels at 300,000 km every second.' }
      ],
      medium: [
        { type: 'reading', passage: 'The Sun is made mostly of hot hydrogen and helium gas. Deep in its core, nuclear fusion turns hydrogen into helium, releasing huge amounts of light and heat that keep Earth warm.', q: 'What process inside the Sun’s core creates its light and heat?', options: ['Wind storms', 'Nuclear fusion', 'Volcano eruptions', 'Freezing ice'], ans: 1, explain: 'Nuclear fusion fuses hydrogen atoms into helium, powering the Sun for billions of years!' },
        { type: 'trivia', q: 'Roughly how long does light from the Sun take to travel 1 AU to reach Earth?', options: ['8 seconds', '8 minutes', '8 hours', '8 days'], ans: 1, explain: 'Light travels 150 million km from the Sun to Earth in about 8 minutes and 20 seconds!' }
      ],
      hard: [
        { type: 'reading', passage: 'Even though the Sun’s visible surface (the photosphere) is about 5,500 °C, its outer wispy atmosphere — called the corona — mysteriously blazes at over 1,000,000 °C! NASA’s Parker Solar Probe flies directly through the corona to solve this mystery.', q: 'Which layer of the Sun is surprisingly MUCH hotter than its visible surface?', options: ['The photosphere', 'The corona', 'A sunspot', 'The asteroid belt'], ans: 1, explain: 'The Sun’s outer corona reaches over a million degrees Celsius!' },
        { type: 'math', q: 'About 109 Earths lined up side-by-side match the Sun’s width. If you lined up 3 groups of 10 Earths, how many Earths is that?', options: ['13', '30', '33', '109'], ans: 1, explain: '3 × 10 = 30 Earths — and you would still need 79 more to stretch across the Sun!' }
      ]
    }
  },
  {
    bodyId: 'mercury', word: 'mercury', friendName: 'Swift-Lynx', species: 'spacefox',
    baseName: 'Caloris Basin Outpost', color: 0xb5afa8,
    miniGame: {
      engine: 'climber', title: 'Caloris Basin Thermal Dash',
      landmark: 'Caloris Basin (1,550 km Crater)',
      desc: 'Press Space / Tap to jump your sun-shield rover across scorching ridges & grab cool polar ice crystals!',
      goal: 7, sky: ['#050610', '#181828', '#302b36'], ground: '#8c8882', accent: '#6beeff', itemEmoji: '🧊', obstacleEmoji: '🪨', gravity: 0.52
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet orbits closest to the Sun?', options: ['Venus', 'Mercury', 'Mars', 'Pluto'], ans: 1, explain: 'Mercury is the first and closest planet to the Sun!' },
        { type: 'math', q: 'Mercury has 0 moons and Venus has 0 moons. Earth has 1 moon. How many moons do Mercury, Venus, and Earth have altogether?', options: ['0', '1', '2', '3'], ans: 1, explain: '0 + 0 + 1 = 1 moon! Only Earth among the first three planets has a moon.' }
      ],
      medium: [
        { type: 'reading', passage: 'Mercury has almost no atmosphere to trap heat like a blanket. During the day, temperatures soar to 430 °C, but at night heat escapes into space and temperatures plunge to -180 °C!', q: 'Why does Mercury get freezing cold at night even though it is closest to the Sun?', options: ['It is made of snow', 'It has almost no atmosphere to hold heat', 'It is farther than Neptune', 'It has giant oceans'], ans: 1, explain: 'Without a thick atmosphere to trap warmth, Mercury’s night side freezes rapidly!' },
        { type: 'trivia', q: 'How long does it take speedy Mercury to orbit once around the Sun?', options: ['88 Earth days', '365 Earth days', '687 Earth days', '10 Earth years'], ans: 0, explain: 'Mercury completes a full year in just 88 Earth days!' }
      ],
      hard: [
        { type: 'reading', passage: 'Caloris Basin on Mercury is one of the largest impact craters in the Solar System, measuring 1,550 km across. Remarkably, inside permanently shadowed craters at Mercury’s poles, spacecraft discovered real water ice!', q: 'How can water ice survive on scorching-hot Mercury?', options: ['Inside permanently shadowed polar craters', 'Under thick rain clouds', 'Inside lava rivers', 'Floating in its rings'], ans: 0, explain: 'Because Mercury’s tilt is nearly 0°, deep polar crater floors never receive direct sunlight!' },
        { type: 'math', q: 'Earth’s year is about 365 days and Mercury’s year is 88 days. About how many Mercury years fit inside 1 Earth year?', options: ['About 1', 'About 2', 'About 4', 'About 12'], ans: 2, explain: '4 × 88 = 352 days, so you would celebrate about 4 birthdays on Mercury every Earth year!' }
      ]
    }
  },
  {
    bodyId: 'venus', word: 'venus', friendName: 'Cloud-Bee', species: 'cloudbee',
    baseName: 'Maat Mons Aerostat Buoy', color: 0xf5c869,
    miniGame: {
      engine: 'buoyancy', title: 'Maat Mons Aerostat Probe',
      landmark: 'Maat Mons (8-km Shield Volcano)',
      desc: 'Hold Space or Press/Hold screen to float your aerostat balloon upward over Maat Mons’s lava glow! Grab golden gas samples and dodge sulfuric lightning!',
      goal: 7, sky: ['#61360a', '#b56e1b', '#f2bd5c'], volcanoColor: '#421a09', accent: '#ffe878', itemEmoji: '🧪', hazardEmoji: '⚡'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet is the HOTTEST planet in our entire Solar System?', options: ['Mercury', 'Venus', 'Mars', 'Jupiter'], ans: 1, explain: 'Venus is even hotter than Mercury because its super-thick clouds trap heat!' },
        { type: 'trivia', q: 'What famous towering shield volcano did we just float over on Venus?', options: ['Maat Mons', 'Mount Everest', 'Tycho Crater', 'Great Red Spot'], ans: 0, explain: 'Maat Mons rises 8 kilometers high above Venus’s volcanic plains!' }
      ],
      medium: [
        { type: 'reading', passage: 'Unlike almost every other planet, Venus spins backwards from east to west — so the Sun rises in the west! Even wilder, Venus rotates so slowly that one Venus day (243 Earth days) is longer than its entire year (225 Earth days).', q: 'What is unusual about the length of a day on Venus?', options: ['It lasts only 2 hours', 'One day is longer than one year', 'It has no sunrise', 'It is the exact same as Earth'], ans: 1, explain: 'Venus takes 243 Earth days to spin once, but only 225 Earth days to orbit the Sun!' },
        { type: 'math', q: 'Maat Mons on Venus is about 8 km tall. If our research balloon floats 5 km higher above the summit, how high above the plains is the balloon?', options: ['11 km', '12 km', '13 km', '15 km'], ans: 2, explain: '8 + 5 = 13 km above the plains!' }
      ],
      hard: [
        { type: 'reading', passage: 'Venus’s atmosphere is 96% carbon dioxide with clouds of sulfuric acid droplets. This extreme runaway greenhouse effect heats the rocky surface to 465 °C — hot enough to melt lead! Yet 50 km up in the clouds, air pressure and temperature are surprisingly Earth-like.', q: 'Why do space scientists design floating aerostat balloons rather than long-lived rovers for Venus?', options: ['There is no ground on Venus', '50 km up in the clouds is much cooler and gentler than the crushing hot surface', 'Balloons fly faster than rockets', 'Venus has too much water'], ans: 1, explain: 'At 50 km altitude, Venus’s clouds are around room temperature and Earth-like pressure!' },
        { type: 'math', q: 'Venus’s day is 243 Earth days and its year is 225 Earth days. How many days longer is a Venus day than a Venus year?', options: ['12 days', '18 days', '24 days', '28 days'], ans: 1, explain: '243 − 225 = 18 Earth days longer!' }
      ]
    }
  },
  {
    bodyId: 'earth', word: 'earth', friendName: 'Terra-Bear', species: 'terrabear',
    baseName: 'Blue Marble Orbital Station', color: 0x3b9eff,
    miniGame: {
      engine: 'slalom', title: 'Aurora Borealis Satellite Rescue',
      landmark: 'Polar Aurora & Low Earth Orbit',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap sides) through shimmering green auroras to charge satellites and dodge space junk!',
      goal: 8, sky: ['#051029', '#0e2c59', '#1e7be0'], aurora: true, accent: '#52ff9b', itemEmoji: '🛰️', hazardEmoji: '🔩'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'About how much of Earth’s surface is covered by liquid water oceans?', options: ['About 10%', 'About 30%', 'About 71%', '100%'], ans: 2, explain: 'Over 70% of Earth is covered by blue oceans — that’s why astronauts call it the Blue Marble!' },
        { type: 'math', q: 'The International Space Station zooms around Earth 16 times every day. If you watched 7 sunrises already today, how many more will you see?', options: ['7', '8', '9', '10'], ans: 2, explain: '16 − 7 = 9 more sunrises! Astronauts see a sunrise every 90 minutes!' }
      ],
      medium: [
        { type: 'reading', passage: 'Earth is tilted at 23.4 degrees as it orbits the Sun. When the Northern Hemisphere tilts toward the Sun, it gets longer, warmer summer days while the Southern Hemisphere enjoys winter!', q: 'What causes Earth’s seasons (Spring, Summer, Fall, Winter)?', options: ['Earth’s 23.4° axial tilt', 'The Moon blocking the Sun', 'Earth stopping its spin', 'Clouds changing color'], ans: 0, explain: 'Earth’s 23.4-degree tilt changes how directly sunlight hits each hemisphere during the year!' },
        { type: 'trivia', q: 'What creates the glowing green and violet Aurora Borealis (Northern Lights) in Earth’s sky?', options: ['City streetlights', 'Charged solar wind particles meeting Earth’s magnetic field & atmosphere', 'Reflected ocean waves', 'Volcano smoke'], ans: 1, explain: 'Earth’s magnetic shield guides solar particles toward the poles where they make atmospheric gases glow!' }
      ],
      hard: [
        { type: 'reading', passage: 'Earth orbits in the Sun’s "Goldilocks Zone" — not so hot that oceans boil away like Venus, and not so cold that all water freezes solid like Mars. Meanwhile, our strong magnetic field generated by Earth’s liquid iron core protects our air from being stripped by solar wind.', q: 'Which TWO features work together to keep Earth’s oceans and atmosphere safe for life?', options: ['Goldilocks Zone distance & magnetic field', 'Saturn’s rings & asteroid belt', 'Retrograde spin & sulfuric clouds', 'Zero gravity & polar craters'], ans: 0, explain: 'Liquid-water temperature plus a magnetic shield make Earth uniquely habitable!' },
        { type: 'math', q: 'Earth orbits the Sun once every 365.25 days. Every 4 years those extra 0.25 days add up to how many full Leap Days?', options: ['1 day', '2 days', '4 days', '10 days'], ans: 0, explain: '0.25 × 4 = 1 whole extra day — February 29th!' }
      ]
    }
  },
  {
    bodyId: 'moon', word: 'moon', friendName: 'Luna-Hop', species: 'lunabunny',
    baseName: 'Tranquility Lunar Base', color: 0xdce6f5,
    miniGame: {
      engine: 'climber', title: 'Tranquility Low-G Crater Hop',
      landmark: 'Sea of Tranquility & Tycho Crater',
      desc: 'Feel 1/6th Lunar gravity! Tap / Space to float in giant low-gravity bounds over moon boulders and scoop Apollo rock samples!',
      goal: 7, sky: ['#03040a', '#0a0d1c', '#181e30'], ground: '#b8bec9', accent: '#ffe066', itemEmoji: '💎', obstacleEmoji: '🪨', gravity: 0.28, showEarth: true
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Why do astronaut footprints from 1969 STILL stay on the Moon today?', options: ['They used super glue', 'The Moon has no wind or rain to erase them', 'They are made of metal', 'Robots repaint them'], ans: 1, explain: 'With no air, wind, or rain on the Moon, footprints can last millions of years!' },
        { type: 'math', q: 'An astronaut picked up 4 glowing moon rocks on the left crater and 5 more near the Lunar Base. How many moon rocks in all?', options: ['7', '8', '9', '10'], ans: 2, explain: '4 + 5 = 9 moon rocks!' }
      ],
      medium: [
        { type: 'reading', passage: 'The Moon’s gravity is only one-sixth as strong as Earth’s. That means a kid who weighs 30 kilograms on Earth would feel as light as just 5 kilograms on the Moon — and could jump six times higher!', q: 'If you weighed 24 kg on Earth, about how light would you feel in the Moon’s 1/6th gravity?', options: ['2 kg', '4 kg', '12 kg', '24 kg'], ans: 1, explain: '24 ÷ 6 = 4 kg! That’s why Apollo astronauts bunny-hopped across the lunar dust.' },
        { type: 'trivia', q: 'What are the big dark flat patches visible on the Moon’s face called?', options: ['Liquid oceans', 'Maria (ancient hardened lava plains)', 'Forests', 'Cloud shadows'], ans: 1, explain: 'Early astronomers called them "maria" (Latin for seas), but they are actually ancient solidified lava plains!' }
      ],
      hard: [
        { type: 'reading', passage: 'The Moon takes 27.3 days to orbit Earth AND exactly 27.3 days to spin once on its own axis. Because those two times match — called tidal locking — people on Earth always see the same "near side" of the Moon!', q: 'Why does the same side of the Moon always face Earth?', options: ['The Moon does not spin at all', 'Its spin time matches its orbit time (tidal locking)', 'Earth’s clouds hide the other side', 'The Sun pushes only one side'], ans: 1, explain: 'Tidal locking makes the Moon’s rotation period match its orbital period!' },
        { type: 'trivia', q: 'What happens during a Total Solar Eclipse?', options: ['Earth’s shadow covers Mars', 'The Moon passes directly between the Sun and Earth', 'The Sun turns off at night', 'Jupiter passes in front of Earth'], ans: 1, explain: 'The Sun is 400× wider and 400× farther than the Moon, so the Moon can cover it almost perfectly!' }
      ]
    }
  },
  {
    bodyId: 'mars', word: 'mars', friendName: 'Rover-Red', species: 'roverpup',
    baseName: 'Olympus Mons Basecamp', color: 0xe6643a,
    miniGame: {
      engine: 'climber', title: 'Olympus Mons Summit Climber',
      landmark: 'Olympus Mons (22-km Shield Volcano)',
      desc: 'Press Space / Tap to jump your 6-wheel Mars Rover up the rusty slopes of Olympus Mons! Collect Martian rock cores and leap over basalt boulders!',
      goal: 8, sky: ['#3b150e', '#8c3520', '#d97248'], ground: '#b84825', accent: '#55f0ff', itemEmoji: '🔴', obstacleEmoji: '🌋', gravity: 0.44, showVolcano: true
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Why does Mars look rusty orange-red?', options: ['It is covered in spicy sauce', 'Its soil is full of rusty iron oxide dust', 'It is on fire', 'It has red oceans'], ans: 1, explain: 'Iron in Martian rocks rusted long ago, coating the Red Planet in orange-red iron oxide dust!' },
        { type: 'trivia', q: 'What is the name of the tallest volcano in the entire Solar System, right here on Mars?', options: ['Olympus Mons', 'Maat Mons', 'Mount Fuji', 'Caloris Basin'], ans: 0, explain: 'Olympus Mons is 22 km tall — nearly three times the height of Mount Everest!' }
      ],
      medium: [
        { type: 'reading', passage: 'Mars has two tiny, potato-shaped moons named Phobos and Deimos. Unlike Earth’s round Moon, these tiny moons are too small for their gravity to pull them into smooth spheres, and they may be captured asteroids!', q: 'Why are Mars’s moons Phobos and Deimos lumpy like potatoes instead of round?', options: ['Rovers carved them', 'Their gravity is too weak to pull them into spheres', 'They melted near the Sun', 'Mars squished them'], ans: 1, explain: 'Only larger worlds have enough self-gravity to pull rock and ice into a round sphere!' },
        { type: 'math', q: 'Mount Everest on Earth is about 9 km tall, and Olympus Mons on Mars is about 22 km tall. How many kilometers taller is Olympus Mons?', options: ['9 km', '11 km', '13 km', '15 km'], ans: 2, explain: '22 − 9 = 13 km taller than Mount Everest!' }
      ],
      hard: [
        { type: 'reading', passage: 'In 2021, NASA’s Perseverance rover landed in Jezero Crater, an ancient dried-up river delta that once held a lake billions of years ago. It even brought along a tiny 1.8-kg helicopter named Ingenuity, which achieved the first powered flight on another planet!', q: 'Why did NASA choose Jezero Crater as the landing site for Perseverance?', options: ['It is an ancient river delta where water once flowed', 'It is the tallest volcano', 'It has liquid methane seas', 'It is closest to Earth'], ans: 0, explain: 'Ancient lakebeds and river deltas are prime spots to search for signs of past microbial life!' },
        { type: 'trivia', q: 'What color does a sunset look when viewed from the surface of Mars?', options: ['Bright green', 'Cool dusty blue', 'Neon purple', 'Pitch black'], ans: 1, explain: 'Fine Martian dust scatters red light away and lets cool blue light shine around the setting Sun!' }
      ]
    }
  },
  {
    bodyId: 'ceres', word: 'ceres', friendName: 'Pebble-Bot', species: 'craterbot',
    baseName: 'Occator Crater Science Station', color: 0xb8c4cf,
    miniGame: {
      engine: 'scanner', title: 'Occator White Salt Crater Scanner',
      landmark: 'Occator Crater (Cerealia Facula White Spots)',
      desc: 'Click / Tap the shimmering WHITE sodium-carbonate salt spots inside Occator Crater before they dim to scan Ceres’s hidden salty crust!',
      goal: 8, sky: ['#0c1021', '#1a2038', '#333b4d'], surface: '#5c606b', spotColor: '#f0fdff', spotGlow: '#7df0ff', label: 'White Salt Spot'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Where in the Solar System does the dwarf planet Ceres orbit?', options: ['Inside the Sun', 'In the Main Asteroid Belt between Mars and Jupiter', 'Beyond Pluto', 'Around Earth'], ans: 1, explain: 'Ceres is the largest object — and only dwarf planet — in the Main Asteroid Belt!' },
        { type: 'trivia', q: 'What are the famous bright WHITE spots inside Ceres’s Occator Crater made of?', options: ['White paint', 'Shiny salt crystals left by salty water', 'Cotton clouds', 'Snowmen'], ans: 1, explain: 'Salty brine rose from beneath Ceres’s crust and evaporated into space, leaving bright white sodium-carbonate salt!' }
      ],
      medium: [
        { type: 'reading', passage: 'When NASA’s Dawn spacecraft arrived at Ceres in 2015, scientists were amazed by blindingly bright white spots shining inside Occator Crater. Spectral scans proved the spots are bright salt domes left behind when salty underground water bubbled up and froze!', q: 'Which NASA spacecraft visited Ceres and solved the mystery of its bright white craters?', options: ['Apollo 11', 'Dawn', 'Voyager 2', 'Juno'], ans: 1, explain: 'NASA’s Dawn spacecraft orbited both Vesta and Ceres in the Main Asteroid Belt!' },
        { type: 'math', q: 'A full day on Ceres takes just 9 Earth hours. How many Earth hours are in 3 full days on Ceres?', options: ['18 hours', '24 hours', '27 hours', '36 hours'], ans: 2, explain: '3 × 9 = 27 Earth hours!' }
      ],
      hard: [
        { type: 'reading', passage: 'Ceres makes up nearly one-third of the total mass of the entire Main Asteroid Belt! Because Ceres has enough gravity to pull itself into a round sphere — yet shares its orbit with thousands of neighboring asteroids — astronomers classify it as a dwarf planet.', q: 'Why is Ceres classified as a dwarf planet instead of a full major planet?', options: ['It is not round', 'It does not orbit the Sun', 'It shares its orbital neighborhood with thousands of asteroids', 'It has no moons'], ans: 2, explain: 'A dwarf planet orbits the Sun and is round, but has not cleared neighboring debris from its orbital belt!' },
        { type: 'math', q: 'Ceres orbits at about 2.8 AU from the Sun, while Mars is at 1.5 AU. Roughly how many AU farther from the Sun is Ceres than Mars?', options: ['0.5 AU', '1.3 AU', '2.8 AU', '4.3 AU'], ans: 1, explain: '2.8 − 1.5 = 1.3 AU farther out into the Asteroid Belt!' }
      ]
    }
  },
  {
    bodyId: 'jupiter', word: 'jupiter', friendName: 'Storm-Lion', species: 'starlion',
    baseName: 'Jovian Red Spot Observatory', color: 0xe69f5c,
    miniGame: {
      engine: 'buoyancy', title: 'Great Red Spot Storm Surfer',
      landmark: 'The Great Red Spot (Giant Anticyclone)',
      desc: 'Hold Space or Press/Hold to surf Jupiter’s swirling jet streams over the Great Red Spot! Catch weather probes and dodge lightning cyclones!',
      goal: 8, sky: ['#693018', '#b8643a', '#e8c499'], volcanoColor: '#a82d1b', accent: '#ffe066', itemEmoji: '🎈', hazardEmoji: '🌪️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet is the BIGGEST planet in our Solar System?', options: ['Saturn', 'Earth', 'Jupiter', 'Neptune'], ans: 2, explain: 'Jupiter is king of the planets — over 1,300 Earths could fit inside it!' },
        { type: 'math', q: 'Galileo discovered Jupiter’s 4 largest moons (Io, Europa, Ganymede, Callisto). If we already visited 1 of them, how many Galilean moons are left to explore?', options: ['2', '3', '4', '5'], ans: 1, explain: '4 − 1 = 3 Galilean moons left!' }
      ],
      medium: [
        { type: 'reading', passage: 'Jupiter’s Great Red Spot is a gigantic spinning high-pressure storm that has raged for hundreds of years. Winds around its edges howl at over 430 km/h, and the storm itself is wide enough to swallow all of planet Earth!', q: 'What is Jupiter’s famous Great Red Spot?', options: ['A giant red volcano', 'A massive swirling storm wider than Earth', 'A red desert', 'A shadow from Europa'], ans: 1, explain: 'The Great Red Spot is a colossal anticyclonic storm swirling in Jupiter’s southern hemisphere!' },
        { type: 'trivia', q: 'Even though Jupiter is huge, it spins faster than any other planet! About how long is one day on Jupiter?', options: ['About 10 hours', '24 hours', '10 days', '100 days'], ans: 0, explain: 'Jupiter whirls once every 9 hours and 55 minutes!' }
      ],
      hard: [
        { type: 'reading', passage: 'Jupiter has no solid rocky ground to stand on! Beneath its swirling colorful ammonia clouds, crushing pressure squeezes hydrogen gas into a vast global ocean of liquid metallic hydrogen, generating the strongest planetary magnetic field in the Solar System.', q: 'What generates Jupiter’s super-powerful magnetic field?', options: ['Iron mountains', 'Swirling liquid metallic hydrogen deep inside Jupiter', 'Its rings', 'Sunlight reflecting off Io'], ans: 1, explain: 'Extreme interior pressure turns hydrogen into an electrically conducting liquid metal!' },
        { type: 'math', q: 'If one day on Jupiter is 10 Earth hours, how many Earth hours pass during 6 full Jupiter days?', options: ['30 hours', '48 hours', '60 hours', '72 hours'], ans: 2, explain: '6 × 10 = 60 Earth hours (about 2.5 Earth days)!' }
      ]
    }
  },
  {
    bodyId: 'europa', word: 'europa', friendName: 'Frost-Owl', species: 'iceowl',
    baseName: 'Europa Ice-Crust Lab', color: 0x99e6ff,
    miniGame: {
      engine: 'slalom', title: 'Subsurface Ocean Cryobot Dive',
      landmark: 'Cracked Water-Ice Shell & Hidden Ocean',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap sides) to guide your heated cryobot down through Europa’s icy fractures into its warm hidden ocean!',
      goal: 8, sky: ['#0a2540', '#1c5c8a', '#8cd9f5'], accent: '#7df0ff', itemEmoji: '🫧', hazardEmoji: '🧊'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which giant planet does the icy moon Europa orbit?', options: ['Mars', 'Jupiter', 'Neptune', 'Mercury'], ans: 1, explain: 'Europa is one of Jupiter’s four big Galilean moons!' },
        { type: 'trivia', q: 'What exciting thing is hidden beneath Europa’s thick frozen ice shell?', options: ['A giant salty liquid ocean', 'A sandy desert', 'A forest of pine trees', 'A candy factory'], ans: 0, explain: 'Europa hides a deep global ocean of liquid salty water beneath its icy crust!' }
      ],
      medium: [
        { type: 'reading', passage: 'Europa is far from the warm Sun, so its surface is a freezing -160 °C shell of solid ice. Yet Jupiter’s mighty gravity stretches and flexes Europa as it orbits, warming its rocky core enough to keep a vast underground ocean liquid!', q: 'What keeps Europa’s hidden ocean warm and liquid so far from the Sun?', options: ['Campfires', 'Tidal flexing from Jupiter’s powerful gravity', 'Lightning bolts', 'Warm wind'], ans: 1, explain: 'Tidal heating from Jupiter’s gravity kneads Europa’s interior like squeezing a clay ball!' },
        { type: 'math', q: 'Scientists estimate Europa’s hidden ocean holds TWICE as much water as Earth. If Earth had 5 units of ocean water, how many units would Europa have?', options: ['7', '10', '12', '15'], ans: 1, explain: '2 × 5 = 10 units — twice as much liquid water as all Earth’s oceans combined!' }
      ],
      hard: [
        { type: 'reading', passage: 'NASA’s Europa Clipper mission was built to make dozens of close flybys past Europa. Using ice-penetrating radar and spectrometers, it will measure the thickness of the icy shell and sample water plumes to check if Europa’s ocean has the ingredients for life!', q: 'How does Europa Clipper study the hidden ocean without landing?', options: ['By using ice-penetrating radar and analyzing icy plumes during close flybys', 'By melting the whole moon', 'By taking photographs from Earth only', 'By dropping anchors'], ans: 0, explain: 'Close flybys let Europa Clipper scan beneath the ice while avoiding Jupiter’s intense radiation belts!' },
        { type: 'trivia', q: 'Why does Europa’s icy surface have so few old impact craters compared to our Moon?', options: ['Asteroids never hit it', 'Its young shifting ice crust constantly refreshes and resurfaces itself', 'Jupiter blocks every rock', 'It is made of gas'], ans: 1, explain: 'Geologically active ice tectonics erase old craters and create reddish fractures!' }
      ]
    }
  },
  {
    bodyId: 'saturn', word: 'saturn', friendName: 'Ring-Cat', species: 'astrocat',
    baseName: 'Cassini Ring Promenade', color: 0xf2d28b,
    miniGame: {
      engine: 'slalom', title: 'Cassini Division Ring Slalom',
      landmark: 'Saturn’s Icy Rings & Cassini Division',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) through Saturn’s glittering ring highway! Scoop golden ice crystals and dodge tumbling ring boulders!',
      goal: 9, sky: ['#141028', '#33284f', '#8c7248'], accent: '#ffd24a', itemEmoji: '✨', hazardEmoji: '☄️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What are Saturn’s famous bright rings mostly made of?', options: ['Solid gold metal', 'Billions of chunks of water ice and rock', 'Yellow paint', 'Cotton candy'], ans: 1, explain: 'Saturn’s rings are made of billions of sparkling ice particles from dust-grain size to house-sized boulders!' },
        { type: 'math', q: 'Saturn is the 6th planet from the Sun, and Earth is the 3rd. How many planets farther out is Saturn than Earth?', options: ['2', '3', '4', '5'], ans: 1, explain: '6 − 3 = 3 planets farther out (Mars, Jupiter, Saturn)!' }
      ],
      medium: [
        { type: 'reading', passage: 'Saturn is the least dense planet in the Solar System — its average density is actually lower than liquid water! Even though Saturn is 9 times wider than Earth, if you could build a cosmic bathtub big enough, Saturn would float!', q: 'Why would giant Saturn float in a giant bathtub of water?', options: ['Its rings act like floaties', 'Its average density is lower than liquid water', 'It is filled with helium balloons', 'It has no gravity'], ans: 1, explain: 'Because Saturn is made mostly of light hydrogen and helium gas, its density is only 0.69 g/cm³!' },
        { type: 'trivia', q: 'What strange geometric shape swirls as a giant jet-stream storm around Saturn’s north pole?', options: ['A perfect square', 'A six-sided hexagon', 'A star', 'A triangle'], ans: 1, explain: 'Saturn’s north pole features a mesmerizing six-sided hexagon wider than two Earths!' }
      ],
      hard: [
        { type: 'reading', passage: 'Between Saturn’s bright B Ring and outer A Ring sits a dark 4,800-km gap called the Cassini Division. It isn’t completely empty — instead, the gravitational tug of Saturn’s icy moon Mimas keeps sweeping ring particles out of that lane through orbital resonance!', q: 'What causes the wide dark Cassini Division gap in Saturn’s rings?', options: ['A giant spaceship cut through it', 'Gravitational resonance from Saturn’s moon Mimas', 'Sunlight melted that strip', 'Saturn’s magnetic field'], ans: 1, explain: 'Ring particles in the Cassini Division orbit twice for every one orbit of Mimas, getting tugged out of the gap!' },
        { type: 'math', q: 'Saturn takes about 29.5 Earth years to orbit the Sun once. Roughly how many Earth years is TWO Saturn years?', options: ['29.5 years', '45 years', '59 years', '88 years'], ans: 2, explain: '29.5 × 2 = 59 Earth years!' }
      ]
    }
  },
  {
    bodyId: 'titan', word: 'titan', friendName: 'Haze-Owl', species: 'hazeowl',
    baseName: 'Kraken Mare Methane Dock', color: 0xe8a045,
    miniGame: {
      engine: 'buoyancy', title: 'Kraken Mare Methane Skimmer',
      landmark: 'Kraken Mare (Liquid Methane Sea)',
      desc: 'Hold Space or Press/Hold to skim your hover-drone above Titan’s orange liquid methane waves, scooping organic molecules under golden haze!',
      goal: 7, sky: ['#4a2508', '#a85c1b', '#e6a045'], volcanoColor: '#2e1c14', accent: '#62f5ff', itemEmoji: '💧', hazardEmoji: '🌊'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which ringed planet does the hazy orange moon Titan orbit?', options: ['Earth', 'Mars', 'Saturn', 'Pluto'], ans: 2, explain: 'Titan is Saturn’s largest moon — bigger than planet Mercury!' },
        { type: 'trivia', q: 'What fills the chilly rivers and seas on Titan instead of liquid water?', options: ['Liquid methane & ethane', 'Orange juice', 'Melted chocolate', 'Lava'], ans: 0, explain: 'At -179 °C on Titan, methane turns into a cold liquid that rains from clouds and fills lakes!' }
      ],
      medium: [
        { type: 'reading', passage: 'Titan is the ONLY moon in our Solar System with a thick atmosphere — even denser than Earth’s air! Because Titan’s gravity is so gentle and its air is so thick, NASA is sending a car-sized nuclear rotorcraft called Dragonfly to fly from dune to dune across Titan!', q: 'Why is flying a drone helicopter like Dragonfly actually EASIER on Titan than on Earth?', options: ['Thick air + weak gravity gives huge lift', 'There is no wind', 'Titan is super hot', 'Saturn pulls the drone upward'], ans: 0, explain: 'Dense nitrogen air plus low gravity makes flying on Titan remarkably easy!' },
        { type: 'math', q: 'A Titan day lasts about 16 Earth days. If Dragonfly flies for 2 full Titan days, how many Earth days is that?', options: ['18 days', '24 days', '32 days', '40 days'], ans: 2, explain: '2 × 16 = 32 Earth days!' }
      ],
      hard: [
        { type: 'reading', passage: 'In 2005, the European Huygens probe parachuted through Titan’s orange nitrogen-methane haze and landed safely on icy pebbles — the farthest landing on any world in the outer Solar System! Its cameras revealed rounded river-worn rocks made of water ice as hard as granite.', q: 'What are the "rocks" on Titan’s freezing surface actually made of?', options: ['Solid water ice frozen hard as stone', 'Soft sand', 'Iron metal', 'Pure gold'], ans: 0, explain: 'At -179 °C, ordinary water ice behaves just like solid bedrock and river stones!' },
        { type: 'trivia', q: 'What is the name of the largest liquid methane sea discovered on Titan?', options: ['Kraken Mare', 'Sea of Tranquility', 'Valles Marineris', 'Tombaugh Regio'], ans: 0, explain: 'Kraken Mare is bigger than Earth’s Caspian Sea!' }
      ]
    }
  },
  {
    bodyId: 'uranus', word: 'uranus', friendName: 'Tilt-Peng', species: 'icepenguin',
    baseName: 'Sideways Cloud-Drift Buoy', color: 0x7de4ed,
    miniGame: {
      engine: 'spintime', title: '98° Sideways Ring Alignment',
      landmark: 'Vertical Rings of Tilted Uranus',
      desc: 'Tap / press Space as Uranus’s vertical sideways rings line up with the glowing cyan gate to collect ice-giant telemetry!',
      goal: 7, sky: ['#072636', '#165a73', '#5ecce0'], accent: '#7df0ff', coreColor: '#72e3ed', targetLabel: 'Vertical Ring Gate'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What makes Uranus’s spin super goofy compared to every other planet?', options: ['It rolls sideways on its side!', 'It bounces like a ball', 'It is shaped like a cube', 'It glows bright red'], ans: 0, explain: 'Uranus is tilted nearly 98 degrees on its side — rolling around the Sun like a cosmic bowling ball!' },
        { type: 'trivia', q: 'What gas in Uranus’s chilly atmosphere gives it a cool pale blue-green color?', options: ['Methane gas', 'Steam', 'Blueberry fog', 'Neon signs'], ans: 0, explain: 'Methane gas absorbs red sunlight and reflects cool cyan-blue light back to space!' }
      ],
      medium: [
        { type: 'reading', passage: 'Uranus takes 84 Earth years to circle the Sun once. Because it lies completely on its side, one pole points toward the Sun for 42 straight years of continuous summer daylight, while the opposite pole stays in 42 years of dark winter!', q: 'How long does one continuous sunlit summer last at Uranus’s north pole?', options: ['6 months', '12 years', '42 Earth years', '84 Earth years'], ans: 2, explain: 'Half of Uranus’s 84-year orbit equals 42 straight years of sunlight!' },
        { type: 'math', q: 'Uranus has 28 known moons — named after characters from William Shakespeare and Alexander Pope! If we scan 12 moons today, how many remain?', options: ['14', '16', '18', '20'], ans: 1, explain: '28 − 12 = 16 moons left to scan!' }
      ],
      hard: [
        { type: 'reading', passage: 'Unlike Jupiter and Saturn, which are mostly hydrogen and helium "gas giants," Uranus and Neptune are called "ice giants." Most of their mass is a hot, dense, slushy mantle of water, ammonia, and methane ices swirling above a small rocky core.', q: 'Why do astronomers call Uranus and Neptune "ice giants" rather than "gas giants"?', options: ['They are covered in snowmen', 'Most of their interior mass is dense water, ammonia, and methane ices', 'They orbit inside the Kuiper Belt', 'They have no atmosphere'], ans: 1, explain: 'Scientists call volatile molecules like water, ammonia, and methane "ices" in planetary interiors!' },
        { type: 'trivia', q: 'Which was the very first planet discovered using a telescope (by William Herschel in 1781)?', options: ['Mars', 'Saturn', 'Uranus', 'Mercury'], ans: 2, explain: 'Ancient skywatchers could see Mercury through Saturn by eye, so Uranus was the first telescope-discovered planet!' }
      ]
    }
  },
  {
    bodyId: 'neptune', word: 'neptune', friendName: 'Gale-Whale', species: 'spacewhale',
    baseName: 'Triton Deep-Space Relay', color: 0x4575ff,
    miniGame: {
      engine: 'buoyancy', title: 'Supersonic Diamond-Rain Rider',
      landmark: 'Great Dark Spot & Diamond Rain',
      desc: 'Hold Space or Press/Hold to ride Neptune’s 2,100 km/h supersonic blue winds, catching sparkling diamond-rain crystals while dodging dark vortices!',
      goal: 8, sky: ['#08144a', '#163599', '#3870ff'], volcanoColor: '#0c1b66', accent: '#99f6ff', itemEmoji: '💎', hazardEmoji: '🌀'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet is the 8th and farthest major planet from the Sun?', options: ['Saturn', 'Uranus', 'Neptune', 'Venus'], ans: 2, explain: 'Neptune orbits 30 times farther from the Sun than Earth!' },
        { type: 'trivia', q: 'Neptune holds the Solar System record for the fastest what?', options: ['Fastest winds (over 2,100 km/h!)', 'Fastest rivers', 'Tallest trees', 'Biggest volcano'], ans: 0, explain: 'Neptune’s supersonic methane winds whip faster than the speed of sound!' }
      ],
      medium: [
        { type: 'reading', passage: 'Neptune was the very first planet discovered by MATH before anyone ever spotted it in a telescope! Astronomers noticed something invisible was tugging on Uranus’s orbit, calculated exactly where to look, and found Neptune right there in 1846!', q: 'How was Neptune originally discovered in 1846?', options: ['By accidentally crashing a rocket into it', 'By using math to predict what was tugging on Uranus’s orbit', 'By seeing it with bare eyes', 'By radio signals from Triton'], ans: 1, explain: 'Urbain Le Verrier and John Couch Adams predicted Neptune’s position purely with gravity math!' },
        { type: 'math', q: 'Neptune is about 30 AU from the Sun. Earth is 1 AU from the Sun. How many times farther from the Sun is Neptune than Earth?', options: ['10 times', '20 times', '30 times', '60 times'], ans: 2, explain: '30 ÷ 1 = 30 times farther away from the Sun!' }
      ],
      hard: [
        { type: 'reading', passage: 'Neptune’s largest moon, Triton, orbits Neptune BACKWARDS — opposite the direction Neptune spins! Because of this retrograde orbit and its icy nitrogen geysers, astronomers believe Triton started as a dwarf planet in the Kuiper Belt before Neptune’s gravity captured it.', q: 'What big clue tells scientists that Triton was probably a captured Kuiper Belt world?', options: ['It orbits Neptune backwards (retrograde)', 'It is hotter than Venus', 'It has green forests', 'It is made of solid iron'], ans: 0, explain: 'Moons formed alongside their planet orbit forwards; a huge backwards moon points to gravitational capture!' },
        { type: 'math', q: 'Neptune was discovered in 1846 and finished its very first full orbit in 2011. How many Earth years is one Neptune year?', options: ['84 years', '120 years', '165 years', '248 years'], ans: 2, explain: '2011 − 1846 = 165 Earth years!' }
      ]
    }
  },
  {
    bodyId: 'pluto', word: 'pluto', friendName: 'Heart-Pup', species: 'kuiperpup',
    baseName: 'Tombaugh Heart Outpost', color: 0xe6b8a2,
    miniGame: {
      engine: 'scanner', title: 'Tombaugh Regio Heart Glacier Scan',
      landmark: 'Tombaugh Regio (Heart-Shaped Glacier)',
      desc: 'Click / Tap the shimmering nitrogen frost geysers pulsing across Pluto’s iconic heart-shaped glacier while huge Charon hangs in the sky!',
      goal: 8, sky: ['#050614', '#16142e', '#382a38'], surface: '#cfb4a3', spotColor: '#fff5f0', spotGlow: '#ff9ec8', label: 'Nitrogen Geyser', heartShape: true
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What adorable shape is the giant bright frozen nitrogen glacier on Pluto?', options: ['A giant heart!', 'A banana', 'A checkerboard', 'A spiral'], ans: 0, explain: 'Tombaugh Regio is a vast bright heart-shaped plain of frozen nitrogen ice!' },
        { type: 'math', q: 'Pluto has 5 moons: Charon, Styx, Nix, Kerberos, and Hydra. If Charon is the biggest, how many smaller moons orbit Pluto too?', options: ['2', '3', '4', '5'], ans: 2, explain: '5 − 1 = 4 smaller moons!' }
      ],
      medium: [
        { type: 'reading', passage: 'In 2015, NASA’s New Horizons spacecraft zoomed past Pluto after a 9.5-year journey! Instead of a boring dead ice ball, it discovered towering mountains made of water ice, hazy blue skies, and a giant smooth heart-shaped glacier of frozen nitrogen.', q: 'What surprising landscape did New Horizons discover on Pluto in 2015?', options: ['Towering water-ice mountains & a nitrogen heart glacier', 'Tropical jungles', 'Liquid lava oceans', 'Green grass hills'], ans: 0, explain: 'Pluto turned out to be an active, scenic world with nitrogen glaciers and water-ice mountains!' },
        { type: 'trivia', q: 'Why do astronomers call Pluto and its biggest moon Charon a "double dwarf planet" system?', options: ['Charon is half as wide as Pluto, so they orbit a point in space between them!', 'They are touching', 'They are both green', 'They orbit Earth'], ans: 0, explain: 'Charon is so large relative to Pluto that their shared center of mass sits in empty space outside Pluto!' }
      ],
      hard: [
        { type: 'reading', passage: 'Pluto orbits out in the Kuiper Belt — a huge ring of icy worlds beyond Neptune. Its oval orbit is tilted 17 degrees and even crosses slightly inside Neptune’s orbital distance for 20 years out of every 248-year orbit, though orbital resonance ensures they never collide!', q: 'Why will Pluto and Neptune NEVER collide even though their orbital distances overlap?', options: ['Orbital tilt and a 2:3 orbital resonance keep them safely far apart', 'Pluto uses thrusters', 'Neptune moves out of the way', 'They orbit opposite directions'], ans: 0, explain: 'Pluto completes 2 orbits for every 3 of Neptune, plus its 17° tilt keeps them millions of km apart!' },
        { type: 'math', q: 'One full year on Pluto takes 248 Earth years. If a probe stays for half a Pluto year, how many Earth years is that?', options: ['62 years', '124 years', '165 years', '200 years'], ans: 1, explain: '248 ÷ 2 = 124 Earth years!' }
      ]
    }
  },
  {
    bodyId: 'haumea', word: 'haumea', friendName: 'Spin-Bot', species: 'gyrobot',
    baseName: 'Haumea Spin-Ring Station', color: 0x9de6ff,
    miniGame: {
      engine: 'spintime', title: 'Haumea 3.9-Hour Rapid-Spin Catch',
      landmark: 'Egg-Shaped Dwarf Planet & Icy Ring',
      desc: 'Haumea whirls once every 3.9 hours! Tap / press Space right as its Dark Red Spot & Icy Ring pass through the golden camera lock!',
      goal: 7, sky: ['#050a1e', '#0f1c3d', '#243a69'], accent: '#ff74c6', coreColor: '#e6f4ff', eggShape: true, targetLabel: 'Dark Red Spot'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Why is the dwarf planet Haumea shaped like a giant cosmic EGG instead of a round ball?', options: ['It spins super fast — once every 3.9 hours!', 'A giant space bird laid it', 'It bumped into Saturn', 'It melted in the Sun'], ans: 0, explain: 'Haumea spins so rapidly that centrifugal force stretches its middle outward into an oval egg!' },
        { type: 'math', q: 'Haumea has 2 icy moons named Hiʻiaka and Namaka, plus 1 icy ring. If you count 2 moons + 1 ring + 1 dwarf planet, how many objects is that?', options: ['3', '4', '5', '6'], ans: 1, explain: '2 + 1 + 1 = 4 awesome cosmic objects in the Haumea system!' }
      ],
      medium: [
        { type: 'reading', passage: 'Haumea is one of the five official dwarf planets and races through a full spin in under 4 hours — the fastest rotation of any large world in the Solar System! In 2017, astronomers watching Haumea pass in front of a distant star discovered it also has a thin icy ring!', q: 'How did astronomers discover Haumea’s faint icy ring in 2017?', options: ['By watching starlight dip as Haumea passed in front of a distant star', 'By flying a rover there', 'By listening to radio music', 'By seeing it without a telescope'], ans: 0, explain: 'Stellar occultation — watching a star blink as a ring passes in front — revealed Haumea’s ring!' },
        { type: 'trivia', q: 'Where does the name Haumea come from?', options: ['The Hawaiian goddess of childbirth and fertility', 'A Roman emperor', 'A kind of comet', 'A telescope brand'], ans: 0, explain: 'Haumea and its moons Hiʻiaka and Namaka are named from Hawaiian mythology!' }
      ],
      hard: [
        { type: 'reading', passage: 'Scientists think billions of years ago, a massive oblique collision struck young Haumea, knocking off most of its outer ice mantle into fragments — creating its two moons, its thin ring, a whole family of icy Kuiper Belt objects, AND its wild 3.9-hour spin!', q: 'What dramatic ancient event explains Haumea’s fast spin, icy ring, and two moons?', options: ['A gigantic glancing cosmic collision billions of years ago', 'Volcanic eruptions from Mars', 'Neptune’s winds', 'Passing through Earth’s orbit'], ans: 0, explain: 'One giant impact spun Haumea up and flung icy chunks into orbit as moons and a ring!' },
        { type: 'math', q: 'One day on Haumea is about 4 Earth hours. How many full Haumea days happen during ONE 24-hour Earth day?', options: ['3 days', '4 days', '6 days', '8 days'], ans: 2, explain: '24 ÷ 4 = 6 full sunrises and sunsets on Haumea in a single Earth day!' }
      ]
    }
  },
  {
    bodyId: 'makemake', word: 'makemake', friendName: 'Red-Frost', species: 'spacefox',
    baseName: 'Makemake Methane Station', color: 0xd9855e,
    miniGame: {
      engine: 'scanner', title: 'Makemake Methane Frost Spectro-Scan',
      landmark: 'Frozen Methane & Ethane Plains',
      desc: 'Click / Tap the glowing reddish methane-frost crystals across Makemake’s frozen plains to analyze its tholin chemistry!',
      goal: 8, sky: ['#090614', '#261420', '#4a2320'], surface: '#a65d40', spotColor: '#ffccb0', spotGlow: '#ff914d', label: 'Methane Crystal'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Makemake is one of the 5 official dwarf planets! Where does it orbit?', options: ['In the icy Kuiper Belt beyond Neptune', 'Right next to the Sun', 'Between Earth and Mars', 'Around Jupiter'], ans: 0, explain: 'Makemake orbits way out in the frosty Kuiper Belt at 45.8 AU!' },
        { type: 'trivia', q: 'What gives Makemake’s icy surface its warm reddish-brown color?', options: ['Frozen methane snow baked by sunlight into reddish molecules', 'Rusty cars', 'Autumn leaves', 'Hot lava'], ans: 0, explain: 'Cosmic rays and sunlight turn frozen methane into reddish organic molecules called tholins!' }
      ],
      medium: [
        { type: 'reading', passage: 'Discovered right around Easter in 2005, Makemake was named after the creator deity of the Rapa Nui people of Easter Island. For a decade astronomers thought Makemake had no moons, until the Hubble Space Telescope spotted a tiny dark charcoal-colored moon nicknamed MK 2 in 2016!', q: 'Which famous space telescope discovered Makemake’s tiny dark moon MK 2?', options: ['Hubble Space Telescope', 'Apollo Telescope', 'Curiosity Rover', 'Cassini Probe'], ans: 0, explain: 'Hubble spotted faint MK 2 orbiting right beside bright Makemake!' },
        { type: 'math', q: 'There are 5 official IAU dwarf planets: Ceres, Pluto, Haumea, Makemake, and Eris. How many of those 5 live out beyond Neptune (not in the Asteroid Belt)?', options: ['2', '3', '4', '5'], ans: 2, explain: '4 of them (Pluto, Haumea, Makemake, Eris) live beyond Neptune; only Ceres is in the Asteroid Belt!' }
      ],
      hard: [
        { type: 'reading', passage: 'When astronomers watched Makemake pass in front of a faint star, the star blinked out sharply instead of fading gradually. That clever observation proved Makemake currently has no substantial global atmosphere — unlike Pluto’s hazy nitrogen air!', q: 'How did watching a star blink sharply behind Makemake tell scientists it lacks a thick atmosphere?', options: ['A thick atmosphere would bend and fade starlight gradually instead of a sharp cutoff', 'The star exploded', 'Atmospheres always glow bright green', 'Stars cannot shine past 40 AU'], ans: 0, explain: 'Stellar occultation reveals atmospheres by whether background starlight dims gently or snaps off sharply!' },
        { type: 'math', q: 'One year on Makemake lasts 306 Earth years, while a Pluto year is 248 Earth years. How many years longer is Makemake’s year?', options: ['42 years', '58 years', '68 years', '74 years'], ans: 1, explain: '306 − 248 = 58 Earth years longer!' }
      ]
    }
  },
  {
    bodyId: 'eris', word: 'eris', friendName: 'Prism-Jelly', species: 'spacejelly',
    baseName: 'Dysnomia Frost Relay', color: 0xd4e6ff,
    miniGame: {
      engine: 'scanner', title: 'Eris Bright Frost Beacon Relay',
      landmark: 'Bright Methane Frost Ridge (68 AU!)',
      desc: 'At 68 AU from the Sun, Eris reflects 96% of faint starlight! Tap the glittering diamond-frost mirrors to bounce light to Dysnomia Relay!',
      goal: 8, sky: ['#02030a', '#0a1026', '#1b2747'], surface: '#d4dfed', spotColor: '#ffffff', spotGlow: '#55e2ff', label: 'Frost Mirror'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which of the five official dwarf planets is the MOST MASSIVE (heaviest)?', options: ['Ceres', 'Eris', 'Haumea', 'Makemake'], ans: 1, explain: 'Eris is about 27% more massive than Pluto because it holds a denser rocky core!' },
        { type: 'trivia', q: 'Eris is covered in fresh gleaming white frost that reflects almost all sunlight like what?', options: ['Freshly fallen bright snow!', 'Black coal', 'Mud puddles', 'Dark charcoal'], ans: 0, explain: 'Eris has one of the brightest reflective surfaces in the Solar System — reflecting 96% of sunlight!' }
      ],
      medium: [
        { type: 'reading', passage: 'When astronomers discovered Eris far beyond Pluto in 2005 and realized it was even more massive than Pluto, it sparked a huge scientific debate! In 2006, the International Astronomical Union created the new "Dwarf Planet" class for Eris, Pluto, Ceres, Haumea, and Makemake.', q: 'How did the discovery of Eris change astronomy textbooks in 2006?', options: ['It inspired the official "Dwarf Planet" category', 'It proved the Sun is a planet', 'It added 50 rings to Earth', 'It moved Mars closer'], ans: 0, explain: 'Finding Eris led astronomers to define what separates major planets from dwarf planets!' },
        { type: 'math', q: 'Eris takes 559 Earth years to orbit the Sun once, and is roughly 68 AU away. Sunlight takes 8 minutes per AU — roughly how many hours does sunlight take to reach Eris? (Hint: 68 × 8 ≈ 544 minutes!)', options: ['About 1 hour', 'About 9 hours', 'About 9 days', 'About 9 years'], ans: 1, explain: '544 minutes ÷ 60 ≈ 9 full hours just for sunlight to reach distant Eris!' }
      ],
      hard: [
        { type: 'reading', passage: 'Eris travels along a wildly tilted, stretched-out orbit in the Scattered Disc — swinging from 38 AU out to 97 AU from the Sun! When Eris gets farthest away, its thin methane atmosphere freezes and falls onto the ground as glittering white snow; centuries later when it swings closer, the frost warms back into thin gas!', q: 'What happens to Eris’s atmosphere as it swings far away from the Sun to 97 AU?', options: ['It freezes solid and falls onto the surface as bright frost!', 'It floats away to Earth', 'It turns into liquid lava', 'It ignites into a star'], ans: 0, explain: 'Seasonal freeze-out coats Eris in super-reflective bright methane frost!' },
        { type: 'trivia', q: 'What is the name of Eris’s icy moon, which allowed astronomers to measure Eris’s mass accurately?', options: ['Dysnomia', 'Phobos', 'Titan', 'Europa'], ans: 0, explain: 'Tracking Dysnomia’s 16-day orbit let scientists weigh Eris using Kepler’s laws!' }
      ]
    }
  },
  {
    bodyId: 'comet', word: 'comet', friendName: 'Tail-Kit', species: 'cometcat',
    baseName: 'Halley Comet Chaser', color: 0x6ee7ff,
    miniGame: {
      engine: 'slalom', title: 'Halley’s Comet Tail Collector',
      landmark: 'Anti-Sunward Ion & Dust Tails',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) inside Halley’s shimmering blue ion tail to collect cosmic stardust and dodge ejected ice chunks!',
      goal: 8, sky: ['#04091f', '#0d264d', '#246699'], accent: '#6ee7ff', itemEmoji: '💫', hazardEmoji: '🧊'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which direction does a comet’s glowing tail ALWAYS point?', options: ['Directly AWAY from the Sun', 'Straight toward Earth', 'Always north', 'In a circle'], ans: 0, explain: 'The Sun’s solar wind always blows a comet’s glowing gas and dust tail directly away from the Sun!' },
        { type: 'trivia', q: 'What are comets mostly made of?', options: ['Ice, frozen gases, and space dust ("dirty snowballs")', 'Solid steel', 'Liquid ocean water', 'Cheese'], ans: 0, explain: 'Comets are frozen time capsules of ice and dust left over from the birth of the Solar System!' }
      ],
      medium: [
        { type: 'reading', passage: 'Halley’s Comet orbits the Sun every 75 to 76 years, making it the most famous periodic comet visible from Earth! It last visited in 1986 and will return to light up Earth’s night sky again in the year 2061!', q: 'In what future year will Halley’s Comet next return to the inner Solar System?', options: ['2030', '2061', '2150', '3000'], ans: 1, explain: '1986 + 75 = 2061 — mark your star calendar!' },
        { type: 'math', q: 'Halley’s Comet visits every 75 years. How many years pass between TWO full orbits of Halley’s Comet?', options: ['100 years', '125 years', '150 years', '175 years'], ans: 2, explain: '75 × 2 = 150 years!' }
      ],
      hard: [
        { type: 'reading', passage: 'When a comet approaches the Sun, it actually grows TWO distinct tails: a straight electric-blue "ion tail" pushed directly back by solar wind particles, and a wider curved whitish-gold "dust tail" left along its path — which creates meteor showers when Earth passes through it!', q: 'What happens when Earth orbits through a trail of tiny dust grains left behind by a comet?', options: ['A dazzling meteor shower ("shooting stars")!', 'A solar eclipse', 'Earth stops spinning', 'A new moon forms'], ans: 0, explain: 'Comet Halley’s dust trail gives Earth BOTH the Eta Aquariids and Orionids meteor showers every year!' },
        { type: 'trivia', q: 'Which ESA spacecraft successfully landed the Philae probe onto a comet (67P) in 2014?', options: ['Rosetta', 'Voyager 1', 'New Horizons', 'Apollo 17'], ans: 0, explain: 'Rosetta orbited Comet 67P and deployed the historic Philae lander!' }
      ]
    }
  },
  // ---- 6 NEW v5.3 LANDABLE WORLDS (18 -> 24 total; appended strictly after comet!) ----
  {
    bodyId: 'vesta', word: 'vesta', friendName: 'Peak-Bot', species: 'craterbot',
    baseName: 'Rheasilvia Summit Station', color: 0xc4bcb2,
    miniGame: {
      engine: 'climber', title: 'Rheasilvia 22-km Peak Ascent',
      landmark: 'Rheasilvia Peak & Divalia Canyons',
      desc: 'Press Space / Tap to hop your low-gravity rover across Divalia Canyon ridges and collect ancient basalt meteorites from Rheasilvia!',
      goal: 7, sky: ['#05060e', '#171926', '#2e303d'], ground: '#8c867e', accent: '#ffd24a', itemEmoji: '🪨', obstacleEmoji: '⛰️', gravity: 0.24
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Where in our Solar System does the giant rocky protoplanet 4 Vesta orbit?', options: ['Inside the Main Asteroid Belt between Mars and Jupiter', 'Closer than Mercury', 'Around Saturn', 'Beyond Eris'], ans: 0, explain: '4 Vesta is the second-most-massive body in the Main Asteroid Belt, right alongside Ceres!' },
        { type: 'math', q: 'Rheasilvia’s central mountain on 4 Vesta rises about 22 km high. If your rover climbs 9 km today, how many km remain to reach the summit?', options: ['11 km', '13 km', '15 km', '18 km'], ans: 1, explain: '22 − 9 = 13 km left — Rheasilvia Peak rivals Olympus Mons on Mars!' }
      ],
      medium: [
        { type: 'reading', passage: 'Unlike loose rubble-pile asteroids, 4 Vesta grew large enough in the early Solar System to melt inside and separate into a metallic iron-nickel core, rocky mantle, and basalt crust — just like Earth and Mars!', q: 'Why do planetary scientists call 4 Vesta a "protoplanet" instead of an ordinary asteroid?', options: ['It has blue liquid oceans', 'It separated into an iron core, rocky mantle, and crust like a baby planet', 'It has thick orange clouds', 'It orbits Jupiter'], ans: 1, explain: 'Vesta is an intact rocky building block left over from the era of planet formation!' },
        { type: 'trivia', q: 'Which massive impact basin dominates Vesta’s south pole with a 22-km central peak?', options: ['Rheasilvia', 'Caloris Basin', 'Sea of Tranquility', 'Kraken Mare'], ans: 0, explain: 'Rheasilvia is 505 km wide — nearly as wide as Vesta itself!' }
      ],
      hard: [
        { type: 'reading', passage: 'Billions of years ago, two colossal impacts blasted deep basins at Vesta’s south pole, flinging thousands of rocky fragments across the Asteroid Belt. Some of those fragments later fell to Earth as HED meteorites, giving scientists real hand-samples of Vesta!', q: 'How have scientists on Earth actually touched pieces of 4 Vesta without a sample-return mission?', options: ['Astronauts walked on Vesta in 1972', 'Ancient impacts knocked rocks off Vesta that landed on Earth as HED meteorites', 'Vesta brushes Earth’s atmosphere every year', 'Volcanoes on Mars threw them'], ans: 1, explain: 'NASA’s Dawn orbiter matched Vesta’s mineral spectrum directly to howardite-eucrite-diogenite (HED) meteorites!' },
        { type: 'math', q: 'Ceres is 940 km wide and 4 Vesta is 525 km wide. How many kilometers wider is Ceres than Vesta?', options: ['315 km', '415 km', '425 km', '515 km'], ans: 1, explain: '940 − 525 = 415 km wider!' }
      ]
    }
  },
  {
    bodyId: 'phobos', word: 'phobos', friendName: 'Stickney-Pup', species: 'roverpup',
    baseName: 'Stickney Crater Micro-Dock', color: 0xa89588,
    miniGame: {
      engine: 'climber', title: 'Stickney Micro-Gravity Leap',
      landmark: 'Stickney Crater & Groove Chains',
      desc: 'In Phobos’s ultra-tiny gravity, tap / Space to glide over shadowed boulder ridges around Stickney Crater while huge rusty Mars looms overhead!',
      goal: 7, sky: ['#05050d', '#180d12', '#381915'], ground: '#75665c', accent: '#ff9666', itemEmoji: '🛰️', obstacleEmoji: '🪨', gravity: 0.18
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet does the tiny potato-shaped moon Phobos orbit?', options: ['Venus', 'Mars', 'Uranus', 'Mercury'], ans: 1, explain: 'Phobos is the larger and closer of Mars’s two tiny moons, Phobos and Deimos!' },
        { type: 'math', q: 'Speedy Phobos orbits Mars 3 times every Earth day! How many orbits does Phobos complete in 4 Earth days?', options: ['7 orbits', '9 orbits', '12 orbits', '15 orbits'], ans: 2, explain: '3 × 4 = 12 full orbits around Mars in just 4 Earth days!' }
      ],
      medium: [
        { type: 'reading', passage: 'Phobos orbits only 6,000 km above Mars — closer to its planet than any other major moon in our Solar System! Because it finishes one orbit in just 7.7 hours, much faster than Mars’s 24.6-hour spin, an astronaut on Mars sees Phobos rise in the WEST and set in the EAST.', q: 'Why does Phobos rise in the west and set in the east from the surface of Mars?', options: ['Mars spins upside down', 'Phobos orbits Mars faster than Mars rotates on its axis', 'Phobos orbits backwards', 'Strong winds push it'], ans: 1, explain: 'Phobos laps Mars more than three times each Martian day!' },
        { type: 'trivia', q: 'What is the name of the giant 9-km crater that covers a huge chunk of Phobos?', options: ['Stickney Crater', 'Occator Crater', 'Tycho Crater', 'Herschel Crater'], ans: 0, explain: 'Stickney Crater is named after Angeline Stickney, who encouraged Asaph Hall to keep searching for Mars’s moons in 1877!' }
      ],
      hard: [
        { type: 'reading', passage: 'Mars’s gravity steadily tugs Phobos inward by about 1.8 meters every century. In roughly 30 to 50 million years, Phobos will spiral so close to Mars that tidal forces will either crash it into the planet or tear it apart into a dusty new Martian ring!', q: 'What dramatic long-term fate awaits Phobos in about 30 to 50 million years?', options: ['It will fly out past Neptune', 'Mars’s tidal gravity will pull it down or shred it into a ring', 'It will turn into a star', 'It will grow liquid oceans'], ans: 1, explain: 'Inside Mars’s Roche limit, tidal stretching breaks a fragile rubble moon into a ring of debris!' },
        { type: 'math', q: 'Phobos orbits about 6,000 km from Mars, while our Moon orbits about 384,000 km from Earth. How many times farther away is our Moon? (Hint: 384 ÷ 6)', options: ['16 times', '32 times', '64 times', '128 times'], ans: 2, explain: '384 ÷ 6 = 64 times farther away!' }
      ]
    }
  },
  {
    bodyId: 'io', word: 'io', friendName: 'Lava-Lion', species: 'starlion',
    baseName: 'Loki Patera Thermal Rig', color: 0xf5d451,
    miniGame: {
      engine: 'buoyancy', title: 'Pele Sulfur Plume Glider',
      landmark: 'Loki Patera Lava Lake & Pele Plume',
      desc: 'Hold Space or Press/Hold to float your heat-shielded drone over Io’s glowing silicate lava lake! Catch golden sulfur crystals and dodge volcanic bombs!',
      goal: 8, sky: ['#1f0d03', '#5c2508', '#c46c14'], volcanoColor: '#2b0b04', accent: '#ffe866', itemEmoji: '🟡', hazardEmoji: '🌋'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What extreme record does Jupiter’s golden-yellow moon Io hold?', options: ['Most volcanically active world in the Solar System', 'Biggest liquid water ocean', 'Thickest icy rings', 'Farthest moon from the Sun'], ans: 0, explain: 'Io erupts constantly with over 400 active volcanoes covering it in sulfur and fresh lava!' },
        { type: 'math', q: 'Io has over 400 active volcanoes! If our probe maps 150 on the day side and 120 on the night side, how many volcanoes did it map in total?', options: ['250', '270', '290', '310'], ans: 1, explain: '150 + 120 = 270 volcanoes mapped!' }
      ],
      medium: [
        { type: 'reading', passage: 'Unlike Earth’s volcanoes heated mainly by radioactive decay, Io is kept molten by a relentless gravitational tug-of-war! Caught between colossal Jupiter and sibling moons Europa and Ganymede, Io’s solid rock surface flexes up and down by as much as 100 meters every orbit!', q: 'What energy source melts Io’s interior rock to power its 400+ volcanoes?', options: ['Intense sunlight', 'Tidal flexing from Jupiter, Europa, and Ganymede', 'Burning coal underground', 'Comet impacts every week'], ans: 1, explain: 'Extreme tidal friction generates ferocious heat deep inside Io!' },
        { type: 'trivia', q: 'What gives Io its wild yellow, orange, red, and white "pizza-like" surface colors?', options: ['Colorful sulfur compounds sprayed by volcanoes', 'Autumn forests', 'Rusty seawater', 'Colored icebergs'], ans: 0, explain: 'Different temperatures of erupted sulfur and sulfur dioxide frost paint Io in yellow, orange, and crimson!' }
      ],
      hard: [
        { type: 'reading', passage: 'In 1979, navigation engineer Linda Morabito examined a Voyager 1 image of Io and spotted a faint glowing umbrella arching 270 km above Io’s limb — the very first active extraterrestrial volcano ever discovered! Today we know eruptions like Loki Patera form lava lakes 200 km wide.', q: 'Which spacecraft mission captured the first proof of active volcanoes on Io in 1979?', options: ['Voyager 1', 'Apollo 17', 'New Horizons', 'Dawn'], ans: 0, explain: 'Linda Morabito’s Voyager 1 discovery transformed planetary science overnight!' },
        { type: 'math', q: 'Io, Europa, and Ganymede orbit in a 4:2:1 resonance: Io completes 4 orbits for every 1 orbit of Ganymede. How many orbits does Io finish during 7 Ganymede orbits?', options: ['14 orbits', '21 orbits', '28 orbits', '35 orbits'], ans: 2, explain: '4 × 7 = 28 orbits of Io!' }
      ]
    }
  },
  {
    bodyId: 'ganymede', word: 'ganymede', friendName: 'Flux-Bot', species: 'gyrobot',
    baseName: 'Galileo Regio Magneto-Lab', color: 0xb8aea2,
    miniGame: {
      engine: 'spintime', title: 'Ganymede Aurora Compass Lock',
      landmark: 'Galileo Regio & Grooved Ice Bands',
      desc: 'Tap / press Space when Ganymede’s glowing magnetic aurora band crosses the sensor gate to map its hidden global iron-core field!',
      goal: 7, sky: ['#050a1c', '#142042', '#31446b'], accent: '#6effc8', coreColor: '#b5aba0', targetLabel: 'Aurora Flux Gate'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which moon is the LARGEST moon in our entire Solar System?', options: ['Earth’s Moon', 'Titan', 'Ganymede', 'Europa'], ans: 2, explain: 'At 5,268 km wide, Jupiter’s moon Ganymede is even bigger than the planet Mercury!' },
        { type: 'math', q: 'Your probe scans 6 bright grooved ice ridges in the morning and 8 dark ancient craters in Galileo Regio later. How many features did it scan in all?', options: ['10', '12', '14', '16'], ans: 2, explain: '6 + 8 = 14 geological features scanned!' }
      ],
      medium: [
        { type: 'reading', passage: 'When NASA’s Galileo spacecraft flew past Ganymede in 1996, its magnetometer recorded a huge surprise: Ganymede generates its very own magnetic field — the ONLY moon in our entire Solar System known to do so! That mini-magnetosphere even produces shimmering auroras around Ganymede’s poles.', q: 'What unique feature makes Ganymede stand out from every other moon in the Solar System?', options: ['It generates its own internal magnetic field', 'It has the tallest volcano', 'It orbits closest to the Sun', 'It is shaped like an egg'], ans: 0, explain: 'A swirling liquid iron-rich core deep inside Ganymede powers its intrinsic magnetic field!' },
        { type: 'trivia', q: 'How does Ganymede’s surface look from orbit?', options: ['Solid golden lava', 'A patchwork of dark ancient cratered regions and lighter grooved icy bands', 'Pure blue liquid water', 'Bright green plains'], ans: 1, explain: 'Dark heavily cratered regions like Galileo Regio sit beside younger bright tectonic grooves!' }
      ],
      hard: [
        { type: 'reading', passage: 'Using the Hubble Space Telescope, astronomers watched Ganymede’s polar auroras rock back and forth less than expected under Jupiter’s mighty magnetic field. That damped wobble revealed an electrically conducting salty ocean buried roughly 150 km beneath Ganymede’s thick ice crust!', q: 'How did Hubble detect evidence of a deep salty ocean under Ganymede’s ice without drilling?', options: ['By measuring how a conductive salty ocean dampens the rocking of Ganymede’s auroras', 'By listening to waves crashing', 'By melting a hole with a laser', 'By seeing fish swim near the equator'], ans: 0, explain: 'ESA’s JUICE spacecraft is now en route to enter orbit around Ganymede and study that buried ocean up close!' },
        { type: 'math', q: 'Ganymede is 5,268 km wide and planet Mercury is 4,879 km wide. How many kilometers wider is Ganymede than Mercury?', options: ['289 km', '389 km', '411 km', '489 km'], ans: 1, explain: '5,268 − 4,879 = 389 km wider — though rocky Mercury is more than twice as massive!' }
      ]
    }
  },
  {
    bodyId: 'enceladus', word: 'enceladus', friendName: 'Plume-Owl', species: 'iceowl',
    baseName: 'Tiger Stripe Geyser Buoy', color: 0xaef0ff,
    miniGame: {
      engine: 'slalom', title: 'South Polar Geyser Flythrough',
      landmark: 'South Polar Tiger Stripes & Plumes',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) straight through Enceladus’s sparkling south-polar water plumes to sample ocean droplets and dodge ice shards!',
      goal: 8, sky: ['#041326', '#0e3559', '#6ac8e8'], accent: '#99f6ff', itemEmoji: '💧', hazardEmoji: '❄️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What shoots out from the bright cyan "Tiger Stripe" cracks at Enceladus’s south pole?', options: ['Giant geysers of salty water ice and vapor', 'Streams of melted gold', 'Clouds of sand', 'Purple lightning'], ans: 0, explain: 'Over 100 geysers blast tiny water-ice crystals straight out of Enceladus’s hidden ocean into space!' },
        { type: 'math', q: 'Enceladus has 4 famous Tiger Stripe canyons at its south pole. If each canyon erupts 5 active plumes, how many plumes is that in all?', options: ['9 plumes', '15 plumes', '20 plumes', '25 plumes'], ans: 2, explain: '4 × 5 = 20 sparkling icy plumes!' }
      ],
      medium: [
        { type: 'reading', passage: 'Tiny Enceladus is only 504 km across, yet it reflects nearly 100% of the sunlight that hits it — brighter than freshly fallen snow! Every day its south-polar geysers coat the moon in fresh ice frost AND spray leftover crystals outward to build Saturn’s wispy blue E Ring.', q: 'Which of Saturn’s rings is constantly supplied with fresh ice crystals by Enceladus’s geysers?', options: ['The dark Cassini Division', 'The wispy outer E Ring', 'Jupiter’s halo ring', 'Haumea’s ring'], ans: 1, explain: 'Cassini proved Enceladus is the active snow-machine feeding Saturn’s huge outer E Ring!' },
        { type: 'trivia', q: 'Which famous spacecraft flew straight through Enceladus’s icy plumes to taste its buried ocean?', options: ['Cassini', 'Viking 1', 'MESSENGER', 'Apollo 11'], ans: 0, explain: 'NASA/ESA’s Cassini orbiter dove right through the plumes and analyzed their chemistry!' }
      ],
      hard: [
        { type: 'reading', passage: 'When Cassini sampled Enceladus’s plumes, its instruments detected water, salt, silica nanoparticles, complex organic molecules, molecular hydrogen, and phosphorus — strong signs of warm hydrothermal vents bubbling on the rocky seafloor far beneath the ice!', q: 'What exciting underwater feature on Enceladus’s seafloor does Cassini’s silica and hydrogen discovery suggest?', options: ['Coral reefs lit by sunlight', 'Warm hydrothermal vents where water reacts with hot rock', 'Sunken submarines', 'Frozen nitrogen glaciers'], ans: 1, explain: 'On Earth, deep-sea hydrothermal vents nourish thriving ecosystems without needing any sunlight!' },
        { type: 'math', q: 'Enceladus erupts about 300 kg of water vapor into space every second. How many kilograms does it spray in 1 minute (60 seconds)?', options: ['1,800 kg', '6,000 kg', '18,000 kg', '36,000 kg'], ans: 2, explain: '300 × 60 = 18,000 kg of water sprayed into orbit every single minute!' }
      ]
    }
  },
  {
    bodyId: 'triton', word: 'triton', friendName: 'Frost-Fox', species: 'spacefox',
    baseName: 'Cantaloupe Ice Station', color: 0xe3cadb,
    miniGame: {
      engine: 'scanner', title: 'Triton Nitrogen Geyser Scanner',
      landmark: 'Cantaloupe Terrain & Nitrogen Geysers',
      desc: 'Click / Tap the dark nitrogen-ice geyser vents erupting across Triton’s pink cantaloupe plains before frosty winds blow the plumes away!',
      goal: 8, sky: ['#030614', '#141733', '#332840'], surface: '#cfb6c2', spotColor: '#fff2f8', spotGlow: '#a8d8ff', label: 'Nitrogen Vent'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which distant blue ice giant does the retrograde moon Triton orbit?', options: ['Mars', 'Saturn', 'Neptune', 'Jupiter'], ans: 2, explain: 'Triton is Neptune’s largest moon and the only giant moon in our Solar System that orbits backwards!' },
        { type: 'math', q: 'Triton’s nitrogen geysers shoot dark plumes 8 km straight up. How tall would a plume TWICE as high reach?', options: ['12 km', '16 km', '18 km', '24 km'], ans: 1, explain: '8 × 2 = 16 km high!' }
      ],
      medium: [
        { type: 'reading', passage: 'When Voyager 2 zipped past freezing -235 °C Triton in 1989, cameras revealed weird dimpled hills nicknamed "cantaloupe terrain" because they look just like melon skin — plus dark sooty streaks where faint sunlight warms subsurface nitrogen ice into erupting geysers!', q: 'Why did scientists nickname one of Triton’s strangest landscapes "cantaloupe terrain"?', options: ['Melons grow there', 'Its overlapping pits and ridges resemble the dimpled skin of a cantaloupe', 'It smells sweet', 'It is bright green inside'], ans: 1, explain: 'Slow overturning blobs of icy layers (diapirism) likely sculpted Triton’s dimpled melon-like crust!' },
        { type: 'trivia', q: 'What does it mean that Triton has a "retrograde" orbit around Neptune?', options: ['It orbits in the opposite direction to Neptune’s spin', 'It stands completely still', 'It orbits in a square', 'It jumps between planets'], ans: 0, explain: 'Triton’s retrograde orbit is the strongest clue that Neptune captured it from the Kuiper Belt!' }
      ],
      hard: [
        { type: 'reading', passage: 'Just like Phobos at Mars, Triton’s backwards orbit causes Neptune’s tidal gravity to slowly drain Triton’s orbital energy. Over the next ~3.6 billion years, Triton will spiral inward until tidal forces shatter it into a spectacular ring system around Neptune — possibly rivaling Saturn’s!', q: 'Why is Triton gradually spiraling closer to Neptune instead of drifting away like Earth’s Moon?', options: ['Solar wind blows it inward', 'Its retrograde orbit causes tidal drag to slow it down instead of pushing it out', 'Its nitrogen geysers aim backwards', 'Pluto pushes it inward'], ans: 1, explain: 'A moon orbiting opposite its planet’s rotation gets pulled slightly backward by tidal bulges, shrinking its orbit!' },
        { type: 'math', q: 'Rounding Triton’s 5.88-day orbit to 6 Earth days, about how many full orbits does Triton complete around Neptune in 48 Earth days?', options: ['6 orbits', '8 orbits', '10 orbits', '12 orbits'], ans: 1, explain: '48 ÷ 6 = 8 retrograde orbits!' }
      ]
    }
  },
  // ---- 8 NEW v5.4 LANDABLE WORLDS (24 -> 32 total; appended strictly after triton!) ----
  {
    bodyId: 'callisto', word: 'callisto', friendName: 'Valhalla-Bot', species: 'craterbot',
    baseName: 'Valhalla Basin Listening Post', color: 0x8f877e,
    miniGame: {
      engine: 'scanner', title: 'Valhalla Multi-Ring Basin Scan',
      landmark: 'Valhalla Multi-Ring Impact Basin',
      desc: 'Click / Tap the sparkling fresh-ice crater rims rippling across Callisto’s ancient Valhalla multi-ring bullseye before dusk falls!',
      goal: 8, sky: ['#04050c', '#12131f', '#28262b'], surface: '#5c554f', spotColor: '#f2f6fa', spotGlow: '#a8d4ff', label: 'Ice-Rim Crater'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which giant planet does the ancient cratered moon Callisto orbit?', options: ['Saturn', 'Jupiter', 'Uranus', 'Mars'], ans: 1, explain: 'Callisto is the outermost of Jupiter’s four big Galilean moons!' },
        { type: 'math', q: 'Your probe scans 12 bright icy craters along Valhalla’s inner ring and 15 more along its outer rings. How many craters did it scan in all?', options: ['23 craters', '25 craters', '27 craters', '30 craters'], ans: 2, explain: '12 + 15 = 27 ancient craters mapped!' }
      ],
      medium: [
        { type: 'reading', passage: 'Callisto wears the oldest, most heavily cratered surface in the Solar System — untouched by volcanoes or plate tectonics for about 4 billion years! Even better for future astronauts, it orbits outside Jupiter’s harshest radiation belts.', q: 'Why do mission planners consider Callisto one of the safest moons near Jupiter for a future crewed base?', options: ['It has warm sandy beaches', 'It orbits outside Jupiter’s most intense radiation belts', 'It is closer to Earth than our Moon', 'It has breathable air'], ans: 1, explain: 'Callisto’s distant orbit receives far less deadly radiation than Io or Europa!' },
        { type: 'trivia', q: 'What is the name of the colossal 3,800-km-wide multi-ring impact basin on Callisto?', options: ['Valhalla', 'Caloris Basin', 'Olympus Mons', 'Kraken Mare'], ans: 0, explain: 'Valhalla’s concentric icy shock-rings ripple across a huge chunk of Callisto!' }
      ],
      hard: [
        { type: 'reading', passage: 'Even though Callisto looks frozen and dead on the outside, NASA’s Galileo spacecraft measured tiny induced ripples in Jupiter’s magnetic field as it swept past Callisto — strong evidence of an electrically conducting salty ocean hidden over 100 km beneath its battered ice-rock crust!', q: 'What hidden feature did Galileo’s magnetic measurements reveal deep beneath Callisto’s ancient crust?', options: ['A molten gold core', 'A buried salty liquid water ocean', 'Hollow caves full of oxygen', 'Giant iron volcanoes'], ans: 1, explain: 'Salty liquid water conducts electricity, reacting slightly to Jupiter’s sweeping magnetic field!' },
        { type: 'math', q: 'Planet Mercury is 4,879 km wide and Callisto is 4,821 km wide. How many kilometers wider is Mercury than Callisto?', options: ['38 km', '48 km', '58 km', '78 km'], ans: 2, explain: '4,879 − 4,821 = 58 km — Callisto is nearly the exact same size as Mercury!' }
      ]
    }
  },
  {
    bodyId: 'mimas', word: 'mimas', friendName: 'Gap-Cat', species: 'astrocat',
    baseName: 'Herschel Rim Observatory', color: 0xd0d6de,
    miniGame: {
      engine: 'climber', title: 'Herschel Rim Crater Leap',
      landmark: 'Herschel Crater (130 km Wide)',
      desc: 'In Mimas’s ultra-light gravity, tap / Space to bound along the giant 5-km-tall walls of Herschel Crater and scoop fresh ring frost!',
      goal: 7, sky: ['#040714', '#131c33', '#2d3748'], ground: '#b6bec9', accent: '#ffe07d', itemEmoji: '❄️', obstacleEmoji: '🪨', gravity: 0.19
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What dramatic landmark makes Saturn’s icy moon Mimas look like a giant sci-fi space station?', options: ['The massive 130-km Herschel Crater', 'Bright green jungles', 'Tall lava volcanoes', 'A golden heart glacier'], ans: 0, explain: 'Herschel Crater stretches one-third of the way across Mimas, complete with a tall central peak!' },
        { type: 'math', q: 'Herschel Crater is 130 km wide — about one-third of Mimas’s whole width! What is 130 × 3?', options: ['260 km', '360 km', '390 km', '430 km'], ans: 2, explain: '130 × 3 = 390 km — right next to Mimas’s real 396 km diameter!' }
      ],
      medium: [
        { type: 'reading', passage: 'Although tiny Mimas is only 396 km across, its gravity acts like a cosmic broom inside Saturn’s rings! Any icy particle orbiting in the 4,800-km-wide Cassini Division circles Saturn exactly twice for every one orbit of Mimas, getting repeatedly tugged out of that lane.', q: 'Which famous dark gap in Saturn’s rings is swept clear by Mimas’s 2:1 gravitational resonance?', options: ['The Cassini Division', 'Valles Marineris', 'Occator Crater', 'Serenity Chasma'], ans: 0, explain: 'Orbital resonance multiplies tiny gravitational nudges into a huge clean gap across the rings!' },
        { type: 'trivia', q: 'What is Mimas mostly made of, giving it a low density close to liquid water?', options: ['Solid water ice with a small amount of rock', 'Pure iron metal', 'Liquid methane', 'Glowing plasma'], ans: 0, explain: 'At only 1.15 g/cm³, Mimas is mostly frozen water ice!' }
      ],
      hard: [
        { type: 'reading', passage: 'For years, battered cratered Mimas looked completely frozen solid. Then in 2024, precise studies of Mimas’s slight orbital wobble recorded by Cassini surprised scientists: the moon’s rotation best fits a young global ocean hidden 20 to 30 km under its icy shell!', q: 'How did scientists spot clues of a possible young hidden ocean inside cratered Mimas?', options: ['By measuring subtle wobbles in Mimas’s rotation and orbit from Cassini data', 'By seeing tall palm trees', 'By drilling 30 km with a rover', 'By spotting red lava rivers'], ans: 0, explain: 'An icy shell floating over liquid water shifts slightly differently than a completely solid ball!' },
        { type: 'math', q: 'In the Cassini Division’s 2:1 resonance, ring ice completes 2 orbits for every 1 orbit of Mimas. How many orbits does that ice finish during 6 Mimas orbits?', options: ['8 orbits', '10 orbits', '12 orbits', '18 orbits'], ans: 2, explain: '2 × 6 = 12 ring orbits!' }
      ]
    }
  },
  {
    bodyId: 'iapetus', word: 'iapetus', friendName: 'Ridge-Owl', species: 'hazeowl',
    baseName: 'Equatorial Ridge Outpost', color: 0xd8dce0,
    miniGame: {
      engine: 'climber', title: '20-km Equatorial Ridge Climb',
      landmark: 'Equatorial Ridge & Two-Tone Hemispheres',
      desc: 'Tap / Space to bound your rover along Iapetus’s razor-backed 20-km equatorial mountain belt from dark soot plains to gleaming snow!',
      goal: 8, sky: ['#05050d', '#1c1518', '#383034'], ground: '#786c66', accent: '#99e6ff', itemEmoji: '💎', obstacleEmoji: '⛰️', gravity: 0.22
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Why do astronomers call Saturn’s moon Iapetus the "yin-yang" two-tone moon?', options: ['One side is dark as soot while the other gleams bright as snow', 'It is striped neon green and pink', 'It changes into a star at night', 'It glows bright yellow like Io'], ans: 0, explain: 'Iapetus’s leading hemisphere (Cassini Regio) is coal-dark, while its trailing side is bright snowy ice!' },
        { type: 'math', q: 'Iapetus’s giant equatorial mountain ridge rises up to 20 km high, while Mount Everest is about 9 km tall. How many km taller is Iapetus’s ridge?', options: ['7 km', '9 km', '11 km', '14 km'], ans: 2, explain: '20 − 9 = 11 km taller than Mount Everest!' }
      ],
      medium: [
        { type: 'reading', passage: 'How did Iapetus get painted two different colors? As it travels around Saturn, its front face sweeps up dark reddish dust drifting inward from Saturn’s distant outer moon Phoebe. That darker face absorbs more sunlight, gently warming water ice so it evaporates and refreezes onto the colder bright back side!', q: 'Where does the dark dust coating Iapetus’s leading hemisphere originally come from?', options: ['Drifting dark dust shed by Saturn’s distant outer moon Phoebe', 'Volcanoes on Mercury', 'Earth’s atmosphere', 'Halley’s Comet tail'], ans: 0, explain: 'Thermal migration then amplifies the contrast between warm dark Cassini Regio and snowy poles!' },
        { type: 'trivia', q: 'What bizarre walnut-like landform runs for over 1,300 km right around Iapetus’s middle?', options: ['A massive equatorial mountain ridge up to 20 km tall', 'A river of melted lava', 'A liquid ocean canal', 'A belt of methane clouds'], ans: 0, explain: 'The colossal ridge gives Iapetus the unmistakable silhouette of a giant cosmic walnut!' }
      ],
      hard: [
        { type: 'reading', passage: 'Because Iapetus takes 79.3 Earth days to spin just once — matching its 79.3-day orbit around Saturn — its dark dusty hemisphere bakes continuously under sunlight for nearly 40 Earth days at a stretch! That extra warmth drives water ice off dark patches faster than on faster-spinning moons.', q: 'How does Iapetus’s super-slow 79-day rotation boost its dramatic dark-and-bright color contrast?', options: ['Long 40-day sunlit afternoons warm dark patches enough to drive water ice onto colder bright zones', 'Slow spin makes the moon fall into Saturn’s rings', 'Slow spin turns rocks into blue gas', 'It stops sunlight from ever reaching the equator'], ans: 0, explain: 'Slow rotation plus Phoebe dust creates a runaway ice-sublimation contrast!' },
        { type: 'math', q: 'Rounding Iapetus’s full 79.3-day day-night cycle to 80 Earth days, about how many Earth days does continuous DAYLIGHT last at one spot?', options: ['20 days', '30 days', '40 days', '60 days'], ans: 2, explain: '80 ÷ 2 = 40 straight Earth days of daylight followed by 40 days of night!' }
      ]
    }
  },
  {
    bodyId: 'miranda', word: 'miranda', friendName: 'Cliff-Peng', species: 'icepenguin',
    baseName: 'Verona Rupes Sky-Anchor', color: 0xbac3ca,
    miniGame: {
      engine: 'buoyancy', title: 'Verona Rupes Slow-Fall Glide',
      landmark: 'Verona Rupes (20-km Ice Cliff)',
      desc: 'Hold Space or Press/Hold to fire micro-thrusters while gliding down Verona Rupes — a sheer 20-km icy cliff! Grab frost cores & dodge rock ledges!',
      goal: 7, sky: ['#051324', '#14334a', '#4a7a96'], volcanoColor: '#1f2b38', accent: '#8ef0ff', itemEmoji: '🧊', hazardEmoji: '⛰️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which sideways-tilted ice giant does the jigsaw-puzzle moon Miranda orbit?', options: ['Mars', 'Uranus', 'Jupiter', 'Venus'], ans: 1, explain: 'Miranda is the smallest and innermost of Uranus’s five classic round moons!' },
        { type: 'trivia', q: 'What astonishing Solar System record does Verona Rupes on Miranda hold?', options: ['Tallest known cliff (~20 km straight down!)', 'Hottest lava lake', 'Biggest sand dune', 'Deepest liquid ocean'], ans: 0, explain: 'Verona Rupes towers roughly 20 km high — over ten times deeper than Earth’s Grand Canyon!' }
      ],
      medium: [
        { type: 'reading', passage: 'When Voyager 2 zipped just 29,000 km past Miranda in January 1986, scientists expected a dull, tiny, cratered ice ball. Instead, photos revealed dramatic racing-track ovals called coronae, giant crisscross canyons, and a bright white V-shaped ice chevron!', q: 'Which spacecraft photographed Miranda’s dramatic patchwork canyons up close in 1986?', options: ['Voyager 2', 'Apollo 11', 'Dawn', 'New Horizons'], ans: 0, explain: 'Voyager 2 remains the only spacecraft ever to fly past Uranus and Miranda!' },
        { type: 'math', q: 'Because Miranda’s gravity is tiny (0.008g), gently dropping a sensor capsule down 20-km Verona Rupes takes about 12 minutes! How many total minutes for 3 separate drops?', options: ['24 minutes', '30 minutes', '36 minutes', '48 minutes'], ans: 2, explain: '12 × 3 = 36 minutes of thrilling slow-motion free fall!' }
      ],
      hard: [
        { type: 'reading', passage: 'At first astronomers wondered if a giant impact shattered Miranda into pieces that later glued back together. Today many planetary geologists favor internal heating: temporary orbital resonances with sibling Uranian moons stretched Miranda, sending warm buoyant plumes of softer ice rising upward to crack its rigid crust!', q: 'What newer internal process explains Miranda’s giant coronae without shattering the whole moon?', options: ['Rising plumes of warm buoyant ice driven by ancient tidal heating', 'Ocean waves from Earth', 'Strong solar flares melting only the south pole', 'Saturn’s gravity pulling pieces over'], ans: 0, explain: 'Icy diapir upwelling naturally explains the oval coronae and giant rift scarps like Verona Rupes!' },
        { type: 'math', q: 'Miranda orbits Uranus once every 1.4 Earth days. How many Earth days does it take to complete 5 full orbits?', options: ['5.4 days', '6.2 days', '7.0 days', '8.4 days'], ans: 2, explain: '1.4 × 5 = 7.0 Earth days — exactly one Earth week!' }
      ]
    }
  },
  {
    bodyId: 'charon', word: 'charon', friendName: 'Twin-Pup', species: 'kuiperpup',
    baseName: 'Mordor Macula Relay', color: 0xa89b96,
    miniGame: {
      engine: 'scanner', title: 'Mordor Macula Frost Scan',
      landmark: 'Mordor Macula & Serenity Chasma',
      desc: 'Click / Tap the crimson tholin frost pools across Charon’s Mordor Macula north polar cap and bright canyon walls along Serenity Chasma!',
      goal: 8, sky: ['#03040c', '#141220', '#2e2226'], surface: '#8c837f', spotColor: '#ffd4c7', spotGlow: '#ff6e59', label: 'Tholin Frost'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which famous Kuiper Belt dwarf planet does Charon dance with as a binary partner?', options: ['Ceres', 'Pluto', 'Eris', 'Makemake'], ans: 1, explain: 'Pluto and Charon are so close in size that astronomers often call them a double dwarf planet!' },
        { type: 'math', q: 'Pluto is roughly 2,400 km wide and Charon is half as wide. About how wide is Charon?', options: ['600 km', '800 km', '1,200 km', '1,800 km'], ans: 2, explain: '2,400 ÷ 2 = 1,200 km (exact diameter is 1,212 km)!' }
      ],
      medium: [
        { type: 'reading', passage: 'Charon’s north pole wears a dramatic dark reddish-brown cap nicknamed Mordor Macula! Scientists realized it comes from Pluto itself: wisps of methane gas escape Pluto’s thin sky, drift across space, freeze onto Charon’s freezing winter pole, and slowly cook under ultraviolet starlight into dark red tholins.', q: 'Where does the methane that paints Charon’s dark red north polar cap originally come from?', options: ['Escaping wisps of methane gas drifting over from Pluto’s atmosphere', 'Volcanoes on Jupiter', 'Neptune’s rings', 'Earth’s clouds'], ans: 0, explain: 'Pluto literally shares atmospheric gas with its giant partner moon across the gap between them!' },
        { type: 'trivia', q: 'What happens because Pluto and Charon are MUTUALLY tidally locked?', options: ['The exact same face of each world always stares directly at the other', 'Both worlds stopped orbiting the Sun', 'They spin backwards every Tuesday', 'Charon crashes into Pluto'], ans: 0, explain: 'From one side of Pluto, Charon hangs completely motionless in the sky forever — and from the far side it is never visible!' }
      ],
      hard: [
        { type: 'reading', passage: 'Stretching more than 1,000 km across Charon’s middle is a gigantic belt of deep canyons called Serenity Chasma — up to 7 to 9 km deep! Geologists think Charon once held an underground liquid water ocean; as that ocean froze solid long ago, the expanding ice literally cracked the whole moon’s outer shell open.', q: 'What physical property of freezing water helped split open Serenity Chasma on Charon?', options: ['Water expands in volume when it freezes into solid ice', 'Ice shrinks to zero size when cold', 'Frozen water turns into hot gas', 'Water stops feeling gravity below 0 °C'], ans: 0, explain: 'Just like a frozen water bottle bulging in a freezer, a freezing global ocean expands and cracks its crust!' },
        { type: 'math', q: 'Pluto and Charon orbit each other once every 6.4 Earth days. How many Earth days pass during 5 full orbits?', options: ['24 days', '28 days', '32 days', '36 days'], ans: 2, explain: '6.4 × 5 = 32.0 Earth days!' }
      ]
    }
  },
  {
    bodyId: 'quaoar', word: 'quaoar', friendName: 'Ring-Bot', species: 'gyrobot',
    baseName: 'Weywot Outer-Ring Dock', color: 0xc9937e,
    miniGame: {
      engine: 'spintime', title: 'Beyond-Roche Ring Occultation Lock',
      landmark: 'Beyond-Roche Distant Icy Ring',
      desc: 'Tap / press Space right as Quaoar’s rule-breaking outer icy ring crosses a background star to lock the occultation reading!',
      goal: 7, sky: ['#040614', '#16142e', '#38252b'], accent: '#9ae8ff', coreColor: '#c28c76', targetLabel: 'Outer Ring Arc'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What astonishing rule-breaking feature did astronomers discover orbiting far outside 50000 Quaoar in 2023?', options: ['A distant icy ring far past the Roche limit', 'A flaming solar flare', 'Three lush green forests', 'A giant blue ocean'], ans: 0, explain: 'Quaoar’s lumpy icy ring sits more than seven planetary radii away — where textbooks predicted a moon should form!' },
        { type: 'math', q: 'Astronomers have found 2 faint icy rings around Quaoar plus 1 small icy moon named Weywot. How many orbiting features is 2 + 1?', options: ['2', '3', '4', '5'], ans: 1, explain: '2 + 1 = 3 awesome orbiting features in the distant Quaoar system!' }
      ],
      medium: [
        { type: 'reading', passage: 'In 2023, an international team using ESA’s CHEOPS space telescope and ground observatories watched Quaoar pass in front of distant stars. Tiny dips of starlight on either side revealed a dense, lumpy icy ring orbiting at 4,100 km — more than twice as far out as Quaoar’s classical Roche limit!', q: 'How did astronomers detect Quaoar’s faint rings from 43.7 AU away?', options: ['By measuring brief dips in starlight during stellar occultations', 'By landing a six-wheel rover', 'By flying Voyager 1 directly through them', 'By viewing them with bare eyes'], ans: 0, explain: 'Stellar occultation turns distant background stars into cosmic flashlights revealing tiny outer-system rings!' },
        { type: 'trivia', q: 'What is the name of Quaoar’s small outer moon, named from Tongva mythology of Southern California?', options: ['Weywot', 'Phobos', 'Titan', 'Io'], ans: 0, explain: 'Quaoar is the Tongva creator force, and Weywot is the sky god!' }
      ],
      hard: [
        { type: 'reading', passage: 'Inside a world’s Roche limit, tidal forces pull icy chunks apart so they stay a ring; outside it, gravity normally pulls them into a moon. Around frigid -230 °C Quaoar, scientists think super-cold elastic icy particles bounce apart like billiard balls instead of sticking, helped by a spin-orbit resonance!', q: 'What helps keep Quaoar’s far-out ring from clumping together into a moon?', options: ['Elastic icy collisions at ultra-cold temperatures plus orbital resonance stirring', 'Intense heat boiling the ice away', 'Earth’s magnetic field', 'Thick orange nitrogen winds'], ans: 0, explain: 'Quaoar proved that real planetary rings can survive much farther from their host than classical rules assumed!' },
        { type: 'math', q: 'Quaoar’s classical Roche limit is around 1,780 km from its center, while its main ring orbits at about 4,100 km. How many kilometers BEYOND the Roche limit is that ring?', options: ['1,920 km', '2,120 km', '2,320 km', '2,520 km'], ans: 2, explain: '4,100 − 1,780 = 2,320 km outside the classical Roche limit!' }
      ]
    }
  },
  {
    bodyId: 'gonggong', word: 'gonggong', friendName: 'Ruby-Fox', species: 'spacefox',
    baseName: 'Xiangliu Crimson Outpost', color: 0xc2624e,
    miniGame: {
      engine: 'slalom', title: 'Scattered Disc Ruby Frost Run',
      landmark: 'Crimson Tholin & Methane Frost Plains',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) across Gonggong’s crimson Scattered Disc plains to scoop bright methane frost & dodge ice crags!',
      goal: 8, sky: ['#05030b', '#1c0b12', '#421917'], accent: '#ff9680', itemEmoji: '❄️', hazardEmoji: '🪨'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What striking color coats the icy plains of the distant dwarf planet 225088 Gonggong?', options: ['Deep crimson-red', 'Bright lime-green', 'Neon yellow', 'Pure sky-blue'], ans: 0, explain: 'Gonggong is one of the reddest large objects in the outer Solar System thanks to cosmic-ray-baked tholins!' },
        { type: 'trivia', q: 'Which vast, stretched-orbit outer zone is home to BOTH Eris and Gonggong?', options: ['The Scattered Disc beyond the Kuiper Belt', 'The space between Mercury and Venus', 'Earth’s orbital ring', 'Inside Jupiter’s cloud tops'], ans: 0, explain: 'Both Eris and Gonggong travel along elongated, tilted orbits in the distant Scattered Disc!' }
      ],
      medium: [
        { type: 'reading', passage: 'Discovered in 2007, 225088 Gonggong waited more than a decade for its official name! In 2019 astronomers held a worldwide public vote, and the winner honored Gonggong — the legendary red-haired Chinese water god. Its small dark moon was named Xiangliu after his companion.', q: 'How was 225088 Gonggong’s official name chosen in 2019–2020?', options: ['Through a global public vote naming it after a Chinese water god', 'By drawing random letters from a hat', 'After a brand of telescope', 'After the Apollo 17 rocket'], ans: 0, explain: 'The IAU officially adopted the name Gonggong in February 2020!' },
        { type: 'math', q: 'One full spin (day) on Gonggong lasts about 22 Earth hours, compared to 24 hours on Earth. How many hours shorter is Gonggong’s day?', options: ['1 hour', '2 hours', '4 hours', '6 hours'], ans: 1, explain: '24 − 22 = 2 hours shorter — surprisingly close to an Earth day!' }
      ],
      hard: [
        { type: 'reading', passage: 'Gonggong swings along a stretched 554-year orbit in a 3:10 orbital resonance with Neptune, coming as close as 34 AU and drifting out to 101 AU! Because Gonggong is large (~1,230 km wide) and frigid, its gravity holds onto lingering patches of bright water ice and frozen methane.', q: 'Why can large cold worlds like Gonggong hang onto methane ice longer than tiny nearby comets?', options: ['Stronger gravity and frigid temperatures slow down gas escape into space', 'Gonggong orbits right next to the Sun', 'Comets have too much water ocean', 'Neptune refills it every week'], ans: 0, explain: 'Higher escape velocity plus ultra-low temperatures trap volatile methane frost for billions of years!' },
        { type: 'math', q: 'Gonggong sweeps from 34 AU at its closest (perihelion) out to 101 AU at its farthest (aphelion). How many AU wide is that swing?', options: ['57 AU', '67 AU', '77 AU', '135 AU'], ans: 1, explain: '101 − 34 = 67 AU between perihelion and aphelion!' }
      ]
    }
  },
  {
    bodyId: 'sedna', word: 'sedna', friendName: 'Oort-Jelly', species: 'spacejelly',
    baseName: 'Inner Oort Deep-Horizon Buoy', color: 0xc9543c,
    miniGame: {
      engine: 'slalom', title: 'Inner Oort Starlight Drift',
      landmark: 'Crimson Inner Oort Plains',
      desc: 'At 84 AU where the Sun shrinks to a piercing star, steer Left/Right to capture drifting Oort ice crystals and dodge shadowed boulders!',
      goal: 8, sky: ['#010208', '#0f0814', '#2e1112'], accent: '#ffb099', itemEmoji: '✨', hazardEmoji: '☄️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Where in the far outer reaches of our Solar System does deep-red Sedna travel?', options: ['The Inner Oort Cloud far beyond the main Kuiper Belt', 'Inside Venus’s orbit', 'Between Mars and Jupiter', 'Inside Saturn’s rings'], ans: 0, explain: 'Sedna belongs to the distant detached frontier bridging the Kuiper Belt and the Inner Oort Cloud!' },
        { type: 'math', q: 'Sedna currently sits about 84 AU from the Sun, while Neptune is at 30 AU. How many AU farther out is Sedna right now?', options: ['44 AU', '54 AU', '64 AU', '114 AU'], ans: 1, explain: '84 − 30 = 54 AU farther out than Neptune!' }
      ],
      medium: [
        { type: 'reading', passage: 'Discovered in 2003 from Palomar Observatory and named after the Inuit goddess of the sea, Sedna is one of the reddest worlds ever measured. Even at its very closest approach to the Sun (76 AU), Sedna stays more than twice as far away as Neptune — then swings out toward a staggering 937 AU!', q: 'How close to the Sun does Sedna EVER get along its giant oval orbit?', options: ['About 76 AU (over twice Neptune’s distance)', 'Right next to Earth at 1 AU', 'Inside the Asteroid Belt at 3 AU', 'Touching Saturn at 10 AU'], ans: 0, explain: 'Because it never comes near Neptune, astronomers call Sedna a "detached" extreme trans-Neptunian object!' },
        { type: 'trivia', q: 'Roughly how long does it take Sedna to finish ONE single orbit around the Sun?', options: ['About 11,400 Earth years', '88 Earth days', '12 Earth years', '165 Earth years'], ans: 0, explain: 'The last time Sedna was this close to the Sun, Earth’s last Ice Age was ending!' }
      ],
      hard: [
        { type: 'reading', passage: 'Since Sedna stays far beyond Neptune’s gravitational reach, how did it ever get lifted into such a huge detached orbit? Astronomers propose two thrilling possibilities: an ancient passing star inside the Sun’s birth cluster tugged it outward, OR an undiscovered distant giant (hypothetical Planet Nine) sculpted its path!', q: 'Why does Sedna’s detached orbit fascinate astronomers hunting for early Solar System history?', options: ['Neptune alone cannot explain it, hinting at an ancient passing star or unseen distant planet', 'It proves the Sun has no gravity past 50 AU', 'Sedna orbits backwards inside Mercury', 'It emits bright radio music'], ans: 0, explain: 'Sedna is a frozen fossil preserving a gravitational nudge from billions of years ago!' },
        { type: 'math', q: 'Sedna’s elongated orbit reaches from 76 AU at closest approach all the way out to 937 AU at aphelion. What is 937 − 76?', options: ['841 AU', '851 AU', '861 AU', '871 AU'], ans: 2, explain: '937 − 76 = 861 AU — a breathtaking cosmic journey!' }
      ]
    }
  },
  // ---- 8 NEW v5.5 LANDABLE WORLDS (32 -> 40 total; appended strictly after sedna!) ----
  {
    bodyId: 'deimos', word: 'deimos', friendName: 'Dust-Hop', species: 'lunabunny',
    baseName: 'Voltaire Dust Micro-Pad', color: 0xb8aa9e,
    miniGame: {
      engine: 'climber', title: 'Voltaire Micro-Gravity Drift',
      landmark: 'Swift & Voltaire Craters',
      desc: 'In Deimos’s feather-light gravity, tap / Space to drift softly across smooth dust-filled craters and scoop regolith cores!',
      goal: 7, sky: ['#04050c', '#160f12', '#301d19'], ground: '#8c7f74', accent: '#ffb88c', itemEmoji: '🧪', obstacleEmoji: '🪨', gravity: 0.16
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which planet does the tiny smooth moon Deimos orbit?', options: ['Venus', 'Mars', 'Saturn', 'Neptune'], ans: 1, explain: 'Deimos is the smaller and farther of Mars’s two tiny moons, alongside inner sibling Phobos!' },
        { type: 'math', q: 'Phobos is about 22 km wide and Deimos is 12 km wide. How many km wider is Phobos?', options: ['8 km', '10 km', '12 km', '14 km'], ans: 1, explain: '22 − 12 = 10 km! Deimos is tiny enough to fit across a single city.' }
      ],
      medium: [
        { type: 'reading', passage: 'Unlike rugged, grooved Phobos, Deimos looks surprisingly smooth from orbit! Whenever small space rocks hit Deimos, its dusty blankets slide downhill and fill in old crater bowls, softening sharp edges. Its only two named craters honor authors Jonathan Swift and Voltaire.', q: 'Why does Deimos look much smoother than its heavily grooved sibling Phobos?', options: ['Liquid rain washes it flat', 'Thick blankets of loose dust fill in and soften its craters', 'Thick orange clouds hide it', 'Lava oceans cover it weekly'], ans: 1, explain: 'Deep regolith dust up to 100 meters thick softens almost every crater on Deimos!' },
        { type: 'trivia', q: 'How are the two named craters on Deimos — Swift and Voltaire — famous?', options: ['Named after authors who wrote fictional tales of two Martian moons before their discovery', 'Named after Apollo rockets', 'Named after two ocean storms', 'Named after Martian volcanoes'], ans: 0, explain: 'Both writers imagined Mars having two moons over a century before Asaph Hall discovered them in 1877!' }
      ],
      hard: [
        { type: 'reading', passage: 'While close-in Phobos orbits faster than Mars spins and slowly spirals downward, distant Deimos takes 30.3 hours to circle Mars — longer than a 24.6-hour Martian day! From the Martian surface, Deimos rises lazily in the east and stays in the sky for over two and a half days.', q: 'Which direction does Deimos rise from when viewed by an astronaut standing on Mars?', options: ['The west, like Phobos', 'The east, crossing slowly across the sky', 'Straight up from the north pole', 'It never moves at all'], ans: 1, explain: 'Because Deimos orbits slower than Mars rotates, it rises in the east — just like Earth’s Moon!' },
        { type: 'math', q: 'Deimos takes about 30 hours to orbit Mars once. How many hours do 4 full orbits take?', options: ['90 hours', '100 hours', '120 hours', '150 hours'], ans: 2, explain: '30 × 4 = 120 hours — exactly 5 Earth days!' }
      ],
      adult: [
        { type: 'trivia', q: 'In Greek myth and astronomy word roots, what does the name "Deimos" mean?', options: ['Swiftness', 'Dread or terror', 'Silver dust', 'Twilight'], ans: 1, explain: 'Mars (Ares) was accompanied by sons Phobos (fear) and Deimos (dread) — fitting names chosen in 1877!' },
        { type: 'reading', passage: 'Deimos orbits at 23,460 km from Mars’s center — just beyond Mars’s synchronous orbit radius (~20,427 km). That subtle geometry reverses the tidal torque compared to Phobos: Mars’s rotational tidal bulge runs slightly ahead of Deimos, pulling it forward and boosting its orbital energy.', q: 'What long-term orbital fate does tidal torque cause for Deimos?', options: ['It spirals inward to crash into Mars', 'It drifts gradually outward, eventually escaping Mars’s gravity', 'It freezes inside Mars’s north pole', 'It reverses into a retrograde orbit'], ans: 1, explain: 'Just like Earth’s Moon, orbiting outside the synchronous radius makes Deimos slowly migrate outward!' }
      ]
    }
  },
  {
    bodyId: 'pallas', word: 'pallas', friendName: 'Tilt-Bot', species: 'craterbot',
    baseName: 'Inclined Belt Survey Post', color: 0xa8aab4,
    miniGame: {
      engine: 'scanner', title: 'Golf-Ball Crater Rim Survey',
      landmark: 'Golf-Ball Cratered Silicate Crust',
      desc: 'Click / Tap the overlapping bright-rimmed impact craters across Pallas’s steeply tilted crust before your flyby window closes!',
      goal: 8, sky: ['#04050c', '#121524', '#262b3b'], surface: '#7c808c', spotColor: '#eef2fa', spotGlow: '#9ec4ff', label: 'Impact Basin'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Why did astronomers nickname 2 Pallas a cosmic "golf ball"?', options: ['It is bright neon white with green grass', 'Its surface is dimpled with dozens of overlapping craters', 'It is the size of a real golf ball', 'It orbits inside Saturn’s rings'], ans: 1, explain: 'Sharp telescope photos in 2020 revealed Pallas packed tightly with deep overlapping impact craters!' },
        { type: 'math', q: '2 Pallas was discovered in 1802. How many years passed between 1802 and 2002?', options: ['100 years', '150 years', '200 years', '250 years'], ans: 2, explain: '2002 − 1802 = 200 years! It was the second asteroid ever found, right after Ceres.' }
      ],
      medium: [
        { type: 'reading', passage: 'Most Main Belt asteroids travel near the flat plane of Earth’s orbit, called the ecliptic. Not 2 Pallas! It slices up and down through the belt along a steep 34.8-degree tilt — making it slam into neighboring asteroids at much higher speeds than Ceres or Vesta.', q: 'Why has 2 Pallas suffered more violent, high-speed impacts than nearby Ceres?', options: ['Its steep 34.8° tilted orbit plunges rapidly across the main asteroid plane', 'It sits right next to the Sun', 'Jupiter shoots rocks straight at it', 'It has huge magnetic poles'], ans: 0, explain: 'Crossing the flat belt plane at a steep angle turns routine encounters into fierce head-on impacts!' },
        { type: 'trivia', q: 'Where does 2 Pallas rank in size among all Main Asteroid Belt objects?', options: ['Largest (1st)', 'Third-largest, after Ceres and Vesta', 'Smallest known pebble', 'Outside the Kuiper Belt'], ans: 1, explain: 'At about 512 km wide, Pallas is the third-largest Main Belt world — right behind Ceres and Vesta!' }
      ],
      hard: [
        { type: 'reading', passage: 'For more than two centuries, no spacecraft has ever flown past 2 Pallas! Even though Pallas orbits at 2.77 AU — the exact same average distance as Ceres — matching its huge 34.8° orbital tilt requires a massive burn of rocket fuel (delta-v) that pushes missions beyond most budgets.', q: 'What makes sending an orbiter to 2 Pallas much harder than visiting Ceres at the same distance?', options: ['Extreme heat like Mercury', 'The huge fuel penalty needed to tilt a spacecraft’s orbit by 34.8°', 'Crushing surface atmosphere', 'Dense rings blocking every approach'], ans: 1, explain: 'Changing orbital inclination in deep space costs tremendous delta-v compared to staying near the ecliptic!' },
        { type: 'math', q: 'Pallas spins once every 7.8 hours. Rounding to 8 hours, how many spins fit in 24 hours?', options: ['2 spins', '3 spins', '4 spins', '6 spins'], ans: 1, explain: '24 ÷ 8 = 3 full rotations on Pallas during a single Earth day!' }
      ],
      adult: [
        { type: 'trivia', q: 'Which precious metal element discovered in 1803 was named directly after 2 Pallas?', options: ['Platinum', 'Palladium', 'Titanium', 'Iridium'], ans: 1, explain: 'Chemist William Hyde Wollaston named palladium (atomic number 46) after newly found Pallas — just as cerium honored Ceres!' },
        { type: 'math', q: 'Ceres is 940 km wide and Pallas is 512 km wide. How many km wider is Ceres than Pallas?', options: ['388 km', '418 km', '428 km', '448 km'], ans: 2, explain: '940 − 512 = 428 km wider, and Pallas also likely holds bright salt-rich deposits excavated in its southern hemisphere!' }
      ]
    }
  },
  {
    bodyId: 'tethys', word: 'tethys', friendName: 'Chasm-Cat', species: 'astrocat',
    baseName: 'Odysseus Basin Frost Dock', color: 0xe2eaf2,
    miniGame: {
      engine: 'slalom', title: 'Ithaca Chasma Ice-Canyon Run',
      landmark: 'Odysseus Crater & Ithaca Chasma',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) along Tethys’s 2,000-km Ithaca Chasma rift to collect pure water-ice prisms and dodge frost crags!',
      goal: 8, sky: ['#040b1c', '#102642', '#3a6285'], accent: '#b8f0ff', itemEmoji: '🧊', hazardEmoji: '⛰️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which ringed gas giant does the bright pure-ice moon Tethys orbit?', options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], ans: 1, explain: 'Tethys is one of Saturn’s classic mid-sized icy moons, orbiting between Enceladus and Dione!' },
        { type: 'math', q: 'Odysseus Crater spans about 450 km across Tethys. What is 450 × 2?', options: ['750 km', '800 km', '900 km', '950 km'], ans: 2, explain: '450 × 2 = 900 km — Odysseus Crater alone covers over two-fifths of Tethys’s 1,062 km diameter!' }
      ],
      medium: [
        { type: 'reading', passage: 'Stretching roughly 2,000 kilometers across Tethys is Ithaca Chasma — a breathtaking icy canyon up to 100 km wide and 3 to 5 km deep! It wraps about three-quarters of the way around the entire moon, likely formed as an ancient subsurface ocean froze and expanded.', q: 'How far around Tethys does the giant canyon Ithaca Chasma stretch?', options: ['Only 10 kilometers', 'About three-quarters of the way around the whole moon (~2,000 km)', 'Only inside one small crater', 'Into Saturn’s cloud tops'], ans: 1, explain: 'Ithaca Chasma is one of the longest valleys in the entire Solar System relative to its world’s size!' },
        { type: 'trivia', q: 'What is the name of the colossal 445-km impact basin stamped into Tethys’s leading side?', options: ['Odysseus Crater', 'Stickney Crater', 'Valhalla Basin', 'Caloris Basin'], ans: 0, explain: 'Named after the Greek hero of Ithaca, Odysseus softened over time as warm ice slowly relaxed its floor!' }
      ],
      hard: [
        { type: 'reading', passage: 'Tethys does not travel around Saturn completely alone! Locked safely 60 degrees ahead of Tethys sits the tiny moon Telesto, and 60 degrees behind sits Calypso. These stable gravitational balance points are known as Lagrange points L4 and L5.', q: 'What are the two tiny Trojan moons sharing Tethys’s exact orbit at L4 and L5?', options: ['Phobos and Deimos', 'Telesto and Calypso', 'Io and Europa', 'Charon and Vanth'], ans: 1, explain: 'Telesto leads 60° ahead and Calypso trails 60° behind in Tethys’s co-orbital Trojan lanes!' },
        { type: 'math', q: 'Rounding Tethys’s 1.89-day orbit to 2 days, about how many orbits does it finish in 30 days?', options: ['10 orbits', '12 orbits', '15 orbits', '20 orbits'], ans: 2, explain: '30 ÷ 2 = 15 full laps around Saturn in a single Earth month!' }
      ],
      adult: [
        { type: 'trivia', q: 'Tethys’s bulk density is just 0.98 g/cm³ — slightly less than liquid water. What does that imply?', options: ['It is almost pure water ice with under ~6% rock and slight porosity', 'It has a huge solid iron core', 'It is hollow steel', 'It is made of liquid sulfuric acid'], ans: 0, explain: 'Tethys has the lowest density of any major round moon in the Solar System — nearly pure H₂O ice!' },
        { type: 'reading', passage: 'In 2015, enhanced-color Cassini mosaics revealed mysterious narrow red arcs hundreds of kilometers long painted across Tethys’s snowy northern plains. Scientists think they are geologically young — because bright E-ring ice snow from Enceladus steadily coats and erases older color stains.', q: 'Why do Cassini scientists know Tethys’s faint red arcs must be relatively young?', options: ['Fresh white ice particles from Enceladus’s E Ring constantly dust over and fade old surface markings', 'Rainstorms wash them away yearly', 'Sunlight turns ice bright blue in a week', 'Tethys melts completely every orbit'], ans: 0, explain: 'Continuous E-ring sandblasting keeps Tethys super-bright (~1.23 geometric albedo) and buries older stains!' }
      ]
    }
  },
  {
    bodyId: 'dione', word: 'dione', friendName: 'Wisp-Owl', species: 'iceowl',
    baseName: 'Eurotas Cliff Relay', color: 0xd8e0e8,
    miniGame: {
      engine: 'buoyancy', title: 'Eurotas Ice-Cliff Skimmer',
      landmark: 'Eurotas Chasmata Bright Ice Cliffs',
      desc: 'Hold Space or Press/Hold to float your probe alongside Dione’s shimmering bright Eurotas Chasmata ice cliffs! Grab frost crystals and dodge canyon ledges!',
      goal: 8, sky: ['#050d1e', '#142a47', '#4b6c8c'], volcanoColor: '#253242', accent: '#a8f0ff', itemEmoji: '💎', hazardEmoji: '⛰️'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What did Cassini discover Dione’s bright white "wispy" streaks actually are?', options: ['Towering tectonic cliffs of exposed fresh water ice', 'Fluffy rain clouds', 'Painted highway stripes', 'Green moss trails'], ans: 0, explain: 'Bright fractured ice walls up to hundreds of meters tall cut across Dione’s darker trailing side!' },
        { type: 'math', q: 'Dione is 1,123 km wide and neighbor Tethys is 1,062 km wide. How many km wider is Dione?', options: ['41 km', '51 km', '61 km', '71 km'], ans: 2, explain: '1,123 − 1,062 = 61 km wider — yet Dione is almost twice as massive because it holds far more rock!' }
      ],
      medium: [
        { type: 'reading', passage: 'When Voyager 1 flew past Saturn in 1980, distant photos showed hazy white streaks draping Dione’s trailing hemisphere, and scientists guessed they were frost sprayed from old ice volcanoes. In 2004, Cassini zoomed close and solved the mystery: crisp bright canyons like Eurotas Chasmata!', q: 'Which spacecraft zoomed in during 2004–2015 to prove Dione’s wisps were bright ice cliffs?', options: ['Cassini', 'Apollo 11', 'MESSENGER', 'New Horizons'], ans: 0, explain: 'Cassini’s sharp imaging revealed steep fault scarps where dark surface dust slides away to expose gleaming ice!' },
        { type: 'trivia', q: 'Why is Dione’s density (1.48 g/cm³) noticeably higher than Tethys’s (0.98 g/cm³)?', options: ['Dione contains a much larger share of dense silicate rock inside', 'Dione is filled with helium gas', 'Dione orbits closer to the Sun than Mars', 'Dione is made of pure snow'], ans: 0, explain: 'Roughly half of Dione’s mass is rocky silicate wrapped inside a thick mantle of water ice!' }
      ],
      hard: [
        { type: 'reading', passage: 'Dione acts as a cosmic metronome for active neighbor Enceladus! For every ONE orbit Dione makes (2.74 days), Enceladus completes TWO orbits (1.37 days). Those regular gravitational nudges keep Enceladus’s orbit slightly oval so Saturn’s tides continuously flex and heat its geyser ocean!', q: 'How does Dione help keep neighbor Enceladus’s south-polar geysers erupting?', options: ['A 2:1 orbital resonance nudges Enceladus into a tidal-heating oval orbit', 'Dione shines hot sunlight onto it', 'Dione sprays warm water onto it', 'Dione blocks Saturn’s wind'], ans: 0, explain: 'Without Dione’s rhythmic 2:1 tug, Enceladus’s orbit would circularize and its geysers could eventually freeze!' },
        { type: 'math', q: 'Enceladus loops twice per Dione orbit (2:1 resonance). In 14 Enceladus loops, how many does Dione make?', options: ['5 loops', '7 loops', '14 loops', '28 loops'], ans: 1, explain: '14 ÷ 2 = 7 full orbits of Dione!' }
      ],
      adult: [
        { type: 'trivia', q: 'Which pair of Trojan moons share Dione’s orbit at its L4 and L5 Lagrange points?', options: ['Telesto and Calypso', 'Helene and Polydeuces', 'Janus and Epimetheus', 'Atlas and Prometheus'], ans: 1, explain: 'Smooth icy Helene rides 60° ahead at L4, while tiny Polydeuces (only ~3 km wide) librates near L5!' },
        { type: 'reading', passage: 'Gravity measurements taken during Cassini’s close flybys showed that Dione’s ~100-km-thick outer ice shell bends slightly beneath a 1.5-km-tall mountain ridge called Janiculum Dorsa. Combined with libration models, scientists suspect a quiet global ocean may still lie hidden beneath Dione’s ice.', q: 'What geological clue on Dione alongside Cassini gravity data supports a possible buried ocean?', options: ['A thick ice shell flexing smoothly under the weight of the mountain ridge Janiculum Dorsa', 'Active liquid-water rivers on the equator', 'Tall basalt volcanoes erupting red lava', 'Bright auroral cities near the pole'], ans: 0, explain: 'Flexure models indicate heat flowed through Dione’s crust as it floated over a deep decoupling liquid layer!' }
      ]
    }
  },
  {
    bodyId: 'rhea', word: 'rhea', friendName: 'Tirawa-Bear', species: 'terrabear',
    baseName: 'Tirawa Basin Beacon', color: 0xd4dbe3,
    miniGame: {
      engine: 'scanner', title: 'Tirawa Ray-Crater Scanner',
      landmark: 'Tirawa Basin & Wispy Ice Canyons',
      desc: 'Click / Tap the dazzling bright blue-white ice rays around Rhea’s Tirawa Basin and young Inktomi crater before starlight shifts!',
      goal: 8, sky: ['#040712', '#131d30', '#2b394d'], surface: '#9ca5b0', spotColor: '#ffffff', spotGlow: '#8ee8ff', label: 'Ice Ray Crater'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Where does Rhea rank in size among Saturn’s 270+ known moons?', options: ['Smallest moon', 'Second-largest, right after giant Titan', 'Larger than Saturn itself', 'Tenth-largest'], ans: 1, explain: 'At 1,528 km wide, Rhea is Saturn’s second-largest moon and the ninth-largest moon in the whole Solar System!' },
        { type: 'math', q: 'Titan is 5,150 km wide and Rhea is 1,528 km wide. How many km wider is Titan?', options: ['3,422 km', '3,522 km', '3,622 km', '3,722 km'], ans: 2, explain: '5,150 − 1,528 = 3,622 km wider! Titan holds over 96% of all mass orbiting Saturn.' }
      ],
      medium: [
        { type: 'reading', passage: 'Rhea wears an ancient, heavily battered white ice crust marked by giant basins like 360-km-wide Tirawa. Yet one bright star-like splash named Inktomi stands out sharply: its blazing rays of freshly excavated blue-white water ice stretch across hundreds of kilometers, earning it the nickname "The Splat"!', q: 'Why does the young crater Inktomi ("The Splat") shine so much brighter than older craters on Rhea?', options: ['It blasted up clean, fresh water ice that has not yet been darkened by space weathering', 'It glows with hot magma', 'It holds a pool of blue paint', 'Astronauts polished it'], ans: 0, explain: 'Freshly exposed ice reflects far more sunlight than ancient dust-coated crater floors!' },
        { type: 'trivia', q: 'What whisper-thin gases did Cassini sniff right around Rhea during a 2010 close flyby?', options: ['Oxygen and carbon dioxide', 'Pure neon and gold vapor', 'Sulfuric acid rain', 'Thick orange methane smog'], ans: 0, explain: 'Cassini directly sampled a fragile exosphere of O₂ and CO₂ — trillions of times thinner than Earth’s air!' }
      ],
      hard: [
        { type: 'reading', passage: 'How does frozen, airless Rhea produce oxygen molecules without a single tree or blade of grass? Energetic charged particles trapped inside Saturn’s magnetic field slam relentlessly into Rhea’s water-ice surface, splitting H₂O molecules apart into hydrogen and oxygen — a process called radiolysis.', q: 'What process creates the tiny trace of oxygen gas hovering above icy Rhea?', options: ['Photosynthesis by hidden ice algae', 'Charged magnetospheric particles splitting surface water-ice molecules (radiolysis)', 'Oxygen leaking from Saturn’s core', 'Comets boiling inside lava caves'], ans: 1, explain: 'Radiolysis proves oxygen gas can form naturally on icy worlds without life — vital context when studying exoplanets!' },
        { type: 'math', q: 'Rhea is about 75% water ice and 25% rock by mass. In a 400 kg sample, how many kg are rock?', options: ['50 kg', '100 kg', '200 kg', '300 kg'], ans: 1, explain: '25% is one-quarter, and 400 ÷ 4 = 100 kg of silicate rock!' }
      ],
      adult: [
        { type: 'trivia', q: 'In 2008 Cassini briefly hinted Rhea might host faint rings. What did follow-up optical searches find?', options: ['Three thick rocky rings wider than Saturn’s', 'No confirmed rings — leaving only a curious narrow blue-ice equatorial streak', 'A liquid helium ring', 'A metal satellite swarm'], ans: 1, explain: 'Direct imaging at multiple phase angles found no ring, though tiny discrete bluish smudges along the equator may mark old de-orbited debris!' },
        { type: 'reading', passage: 'Astronomer Giovanni Domenico Cassini discovered four Saturnian moons between 1671 and 1684: Iapetus, Rhea, Tethys, and Dione. He originally grouped them as the "Sidera Lodoicea" (Stars of Louis) honoring King Louis XIV, before John Herschel later gave them the mythological Titan names we use today.', q: 'Which famous 17th-century astronomer discovered Rhea, Tethys, Dione, and Iapetus?', options: ['Galileo Galilei', 'Giovanni Domenico Cassini', 'Edwin Hubble', 'Clyde Tombaugh'], ans: 1, explain: 'The NASA/ESA Cassini orbiter was named in his honor — returning to map all four of his discovered moons in HD!' }
      ]
    }
  },
  {
    bodyId: 'chariklo', word: 'chariklo', friendName: 'Twin-Bot', species: 'gyrobot',
    baseName: 'Oiapoque Ring Station', color: 0x9cb8cc,
    miniGame: {
      engine: 'spintime', title: 'Twin-Ring Occultation Lock',
      landmark: 'Oiapoque & Chuí Twin Icy Rings',
      desc: 'Tap / press Space right as Chariklo’s twin narrow icy rings cross a distant star to capture sharp stellar occultation dips!',
      goal: 7, sky: ['#040814', '#101d33', '#243a52'], accent: '#a8e8ff', coreColor: '#857f7a', targetLabel: 'Oiapoque Ring'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What astonishing record does the 250-km Centaur asteroid 10199 Chariklo hold?', options: ['Smallest known object in our Solar System with rings', 'Hottest rocky planet', 'Closest asteroid to Earth', 'Brightest star in the sky'], ans: 0, explain: 'Until Chariklo’s rings were spotted in 2013, astronomers thought only the four giant planets had rings!' },
        { type: 'math', q: 'Chariklo’s inner ring is 7 km wide and its outer ring is 3 km wide. How wide are both combined?', options: ['8 km', '9 km', '10 km', '12 km'], ans: 2, explain: '7 + 3 = 10 km total — razor-thin icy ribbons separated by a crisp 9-km dark gap!' }
      ],
      medium: [
        { type: 'reading', passage: 'Centaurs are icy wanderers orbiting in the unstable zone between the giant planets. 10199 Chariklo — the largest known Centaur at ~250 km wide — loops between Saturn and Uranus at an average distance of 15.8 AU. Because giant planets tug on Centaurs, their orbits typically last only millions of years.', q: 'Which two giant planets frame the orbit of 10199 Chariklo?', options: ['Mercury and Venus', 'Earth and Mars', 'Saturn and Uranus', 'Mars and Jupiter'], ans: 2, explain: 'Chariklo circles at 15.8 AU, right between Saturn (9.6 AU) and Uranus (19.2 AU)!' },
        { type: 'trivia', q: 'How did South American observatories discover Chariklo’s twin rings in June 2013?', options: ['By seeing two brief extra blinks of starlight before and after Chariklo blocked a star', 'By landing a rover on it', 'From a Voyager 2 photo', 'Through binoculars in daylight'], ans: 0, explain: 'Watching a distant star blink during a stellar occultation exposed rings way too faint to see directly!' }
      ],
      hard: [
        { type: 'reading', passage: 'Chariklo’s rings are razor-sharp: inner Oiapoque is ~7 km wide, followed by a clean 9-km gap, then outer Chuí at ~3 km wide. Left alone, colliding ice pebbles would quickly spread out into a blurry sheet — so astronomers suspect tiny unseen "shepherd moons" only a kilometer or two across may keep the edges tidy!', q: 'What hidden helpers might keep Chariklo’s two narrow icy rings from spreading out?', options: ['Tiny unseen icy shepherd moons gravitationally corralling the ring edges', 'Solar flares freezing the gap', 'Thick nitrogen rainclouds', 'Jupiter’s magnetic belt'], ans: 0, explain: 'Just like Prometheus and Pandora around Saturn’s F Ring, tiny moons can sculpt crisp narrow rings!' },
        { type: 'math', q: 'Chariklo orbits the Sun once every 63 Earth years. How many Earth years do 3 orbits take?', options: ['169 years', '179 years', '189 years', '199 years'], ans: 2, explain: '63 × 3 = 189 Earth years!' }
      ],
      adult: [
        { type: 'trivia', q: 'After what geographic landmarks were Chariklo’s twin rings Oiapoque and Chuí nicknamed?', options: ['Two volcanoes in Iceland', 'The northernmost and southernmost coastal rivers of Brazil', 'Two craters on Earth’s Moon', 'Two stars in Centaurus'], ans: 1, explain: 'The Brazilian-led discovery team honored the two rivers flanking Brazil’s coastline from north to south!' },
        { type: 'reading', passage: 'In October 2022, the James Webb Space Telescope observed its very first stellar occultation by tracking Chariklo — then aimed its NIRSpec spectrometer straight at the system, revealing three clear absorption bands of crystalline water ice belonging to the rings and body.', q: 'Why did earlier ground spectra notice Chariklo’s water-ice signature fading when its rings turned edge-on?', options: ['Much of the crystalline water ice resides in the rings, whose visible cross-section shrinks edge-on', 'The ice completely evaporated every winter', 'Saturn blocked the telescope', 'Chariklo swapped places with Chiron'], ans: 0, explain: 'Seeing the water-ice bands wax and wane with viewing tilt became classic proof of icy ring composition!' }
      ]
    }
  },
  {
    bodyId: 'ariel', word: 'ariel', friendName: 'Canyon-Peng', species: 'icepenguin',
    baseName: 'Kachina Valley Outpost', color: 0xd8e6f2,
    miniGame: {
      engine: 'slalom', title: 'Kachina Chasmata Frost Glide',
      landmark: 'Kachina Chasmata Ice Valleys',
      desc: 'Steer Left/Right (A/D, Arrows, or Drag/Tap) down Ariel’s gleaming bright Kachina Chasmata canyons to collect CO₂ frost samples and dodge ice walls!',
      goal: 8, sky: ['#051324', '#14334d', '#5d95b0'], accent: '#c4f5ff', itemEmoji: '❄️', hazardEmoji: '🧊'
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'What standout look separates Ariel from Uranus’s other four big moons?', options: ['It is the brightest and youngest-looking, sliced by wide icy canyons', 'It is covered in red sand dunes', 'It is bright yellow with lava lakes', 'It has huge thick orange clouds'], ans: 0, explain: 'Ariel reflects nearly 40% of sunlight — twice as bright as dark neighbor Umbriel!' },
        { type: 'math', q: 'Ariel circles Uranus once every 2.5 Earth days. How many Earth days do 4 orbits take?', options: ['8 days', '10 days', '12 days', '15 days'], ans: 1, explain: '2.5 × 4 = 10.0 Earth days!' }
      ],
      medium: [
        { type: 'reading', passage: 'Voyager 2’s 1986 flyby caught Ariel split open by dramatic steep-walled valleys called graben — the grandest being Kachina Chasmata, running over 620 km long! Smooth ridged plains fill the canyon floors, showing that slushy warm ice once oozed upward to resurface the moon.', q: 'What geological clues inside Ariel’s valleys show the moon was once geologically active?', options: ['Smooth frozen plains where slushy icy material once flooded canyon floors', 'Tall green redwood forests', 'Active iron mines', 'Ocean coral reefs'], ans: 0, explain: 'Cryovolcanic resurfacing erased Ariel’s oldest giant craters and paved its deep fault troughs!' },
        { type: 'trivia', q: 'Where does the name "Ariel" — along with Uranus’s other major moons — come from?', options: ['Characters from William Shakespeare and Alexander Pope', 'Types of Earth clouds', 'Ancient Egyptian rivers', 'Names of rocket fuels'], ans: 0, explain: 'Ariel honors the bright spirit in Pope’s "The Rape of the Lock" and Shakespeare’s "The Tempest"!' }
      ],
      hard: [
        { type: 'reading', passage: 'Because Uranus rolls sideways at a 97.8° tilt, its equatorial moons share that extreme season cycle! When Voyager 2 zipped through in January 1986, Ariel’s southern hemisphere faced the Sun while its northern hemisphere was locked in decades-long winter night — so only ~35% of Ariel has ever been photographed!', q: 'Why has humanity mapped only about 35% of Ariel’s surface so far?', options: ['Thick dust storms hid the rest', 'Uranus’s 97.8° tilt plunged Ariel’s northern hemisphere into pitch-black winter during Voyager 2’s flyby', 'Voyager 2 ran out of film after one photo', 'Rings covered the north pole'], ans: 1, explain: 'A future Uranus orbiter mission would finally map the unseen northern hemispheres of all five big moons!' },
        { type: 'math', q: 'Ariel is 1,158 km wide and Miranda is 472 km wide. How many km wider is Ariel than Miranda?', options: ['586 km', '646 km', '686 km', '716 km'], ans: 2, explain: '1,158 − 472 = 686 km wider!' }
      ],
      adult: [
        { type: 'trivia', q: 'Which frozen carbon-bearing gases did the James Webb Space Telescope highlight on Ariel’s trailing side?', options: ['Carbon dioxide and carbon monoxide ices', 'Pure helium and neon snow', 'Liquid gasoline lakes', 'Solid chlorine clouds'], ans: 0, explain: 'JWST detected strikingly rich CO₂ and CO deposits plus carbonate hints — sparking fresh interest in a buried ocean!' },
        { type: 'reading', passage: 'In 2024, researchers studying Ariel’s JWST spectra noted that carbon monoxide should rapidly escape or erode at Ariel’s distance unless replenished or trapped below. One exciting hypothesis proposes chemical products bubbling up through Ariel’s vast chasmata cracks from an ancient subsurface ocean!', q: 'Why do abundant CO₂ and CO ices concentrated on Ariel’s trailing side intrigue ocean-world scientists?', options: ['They may be continuously fed from radiolysis or upwelling out of a hidden internal ocean beneath fractured crust', 'They prove Ariel drifted inward from Venus', 'They show sunlight is warmer at 19 AU than at 1 AU', 'They turn solid rock into copper'], ans: 0, explain: 'Ariel now ranks high on NASA’s priority target list for a flagship Uranus Orbiter and Probe!' }
      ]
    }
  },
  {
    bodyId: 'oberon', word: 'oberon', friendName: 'Hamlet-Fox', species: 'spacefox',
    baseName: 'Hamlet Basin Listening Post', color: 0xb4a8a4,
    miniGame: {
      engine: 'climber', title: 'Hamlet Crater Rim Ascent',
      landmark: 'Hamlet Crater & Dark-Floored Basins',
      desc: 'Tap / Space to bound across Oberon’s ancient reddish crater rims and jump over dark flooded bowls inside 206-km Hamlet Crater!',
      goal: 7, sky: ['#04050c', '#18141a', '#382e30'], ground: '#786d6a', accent: '#ffd0b8', itemEmoji: '🪨', obstacleEmoji: '⛰️', gravity: 0.23
    },
    challenges: {
      easy: [
        { type: 'trivia', q: 'Which position does Oberon hold among Uranus’s five classic major moons?', options: ['Closest and smallest', 'Outermost and second-largest', 'Orbiting backwards around Neptune', 'Sitting inside Earth’s orbit'], ans: 1, explain: 'At 1,523 km wide, Oberon is the farthest out and second-largest of Uranus’s five major moons!' },
        { type: 'math', q: 'Titania is 1,578 km wide and Oberon is 1,523 km wide. How many km wider is Titania?', options: ['35 km', '45 km', '55 km', '65 km'], ans: 2, explain: '1,578 − 1,523 = 55 km! Titania and Oberon are nearly twin-sized icy worlds.' }
      ],
      medium: [
        { type: 'reading', passage: 'Oberon wears the most heavily cratered ancient crust of Uranus’s five major moons. Inside the deepest bowls of huge craters like Hamlet and Othello sit smooth pools of mysterious dark reddish-black material — possibly dirty carbonaceous cryo-lava that welled up after giant impacts long ago!', q: 'What unusual feature coats the flat floors of Oberon’s largest craters like Hamlet and Othello?', options: ['Puddles of mysterious dark reddish-black material', 'Bright neon-yellow sulfur springs', 'Liquid blue seawater', 'Rings of green crystal'], ans: 0, explain: 'Dark deposits flooding ancient crater floors contrast vividly against bright white fresh impact rays!' },
        { type: 'trivia', q: 'During Voyager 2’s flyby, an icy peak roughly 11 km tall poked off Oberon’s edge. What likely built it?', options: ['A massive impact crater’s central peak or rim wall', 'An underwater coral reef', 'A stack of sand dunes', 'An astronaut tower'], ans: 0, explain: 'Though barely on the limb in 1986 photos, that ~11-km mountain rivals tall peaks across the outer Solar System!' }
      ],
      hard: [
        { type: 'reading', passage: 'On the very same winter night — January 11, 1787 — astronomer William Herschel peered through his handmade reflecting telescope and spotted TWO new moons orbiting Uranus: Titania and Oberon! That came six years after he discovered Uranus itself in 1781.', q: 'Which pair of Uranian moons did William Herschel discover together on January 11, 1787?', options: ['Titania and Oberon', 'Miranda and Ariel', 'Phobos and Deimos', 'Triton and Proteus'], ans: 0, explain: 'Titania and Oberon were the first two moons ever discovered at Uranus, 64 years before Ariel and Umbriel!' },
        { type: 'math', q: 'Oberon finishes one orbit around Uranus every 13.5 Earth days. How many days do 2 orbits take?', options: ['24 days', '25 days', '27 days', '29 days'], ans: 2, explain: '13.5 × 2 = 27.0 Earth days — almost identical to Earth’s Moon!' }
      ],
      adult: [
        { type: 'trivia', q: 'Oberon’s surface craters — Hamlet, Othello, Macbeth, and Romeo — share what literary naming theme?', options: ['Heroes of ancient Greek myths', 'Tragic characters from William Shakespeare’s plays', 'Characters from Norse sagas', 'Renaissance astronomers'], ans: 1, explain: 'Oberon itself is the fairy king in "A Midsummer Night’s Dream", and its craters honor Shakespearean characters!' },
        { type: 'reading', passage: 'Orbiting at 583,500 km from Uranus, Oberon spends part of its orbit OUTSIDE Uranus’s tilted magnetosphere! That means its dusty leading hemisphere sweeps up dark reddish debris drifting inward from irregular outer moons while also experiencing direct solar-wind bombardment.', q: 'Why is Oberon’s leading hemisphere noticeably redder than its trailing side?', options: ['It sweeps up dark reddish dust spiraling inward from Uranus’s tiny irregular outer moons', 'Red volcanoes erupt only on the front side', 'Sunlight hits only the front hemisphere', 'Mars’s dust storms blow all the way to Uranus'], ans: 0, explain: 'A gentler cousin of the Phoebe-to-Iapetus effect gently tints Oberon’s leading face slightly redder!' }
      ]
    }
  }
];

// Keep COSMIC_FRIENDS alias for Codex / Portraits compatibility (maps all 40 iconic Solar System worlds!)
const COSMIC_FRIENDS = WORLD_MISSIONS.map(m => {
  const b = SOLAR_BODIES.find(x => x.id === m.bodyId) ||
    SOLAR_BODIES.flatMap(x => x.moons || []).find(x => x.id === m.bodyId) ||
    { fact: m.challenges.easy[0].explain, name: m.word };
  return {
    ...m,
    fact: b.fact || m.challenges.easy[0].explain,
    worldName: b.name || m.word, // narration key: keep matching the 267 recorded clips
    displayName: m.bodyId === 'comet' ? 'Halley\u2019s Comet' : (b.name || m.word),
    sentence: `Explore ${m.miniGame.landmark} on ${b.name || m.word}!`
  };
});

// ============================================================================
// Aerospace Hangar Cosmetic Catalog — Purely Cosmetic Finishes, Silhouettes
// & Optical Modules (100% backward-compatible with existing saved IDs!)
// ============================================================================
const CATALOG = {
  hull: {
    label: 'Hull', sub: 'Frigate Finish', icon: '▲', cosmetic: true, focus: 'ship',
    items: [
      { id: 'white',    name: 'Orbital Ceramic',   color: 0xedf2f8, accent: 0x3bc8e8, stripe: 0xb8323e, finish: 'Ceramic',    starter: true },
      { id: 'obsidian', name: 'Stealth Graphite',  color: 0x1c2433, accent: 0x55e6ff, stripe: 0x2c3c54, finish: 'Graphite',   starter: true },
      { id: 'titanium', name: 'Brushed Titanium',  color: 0x9aa8b8, accent: 0x4bc5e8, stripe: 0x2a3548, finish: 'Brushed',    starter: true },
      { id: 'cobalt',   name: 'Deep-Space Navy',   color: 0x21498f, accent: 0x6ee7ff, stripe: 0xd9a848, finish: 'Naval',      starter: true },
      { id: 'heritage', name: 'Heritage Orange',   color: 0xd96832, accent: 0xf4f7fc, stripe: 0x1e293b, finish: 'NASA-Spec',  starter: true },
      { id: 'mint',     name: 'Research Emerald',  color: 0x2c9c7c, accent: 0x7ef5d8, stripe: 0x173b3a, finish: 'Survey',     starter: true },
      { id: 'gold',     name: 'Solar Gold',        color: 0xd9a848, accent: 0x1f2b3f, stripe: 0xfff0b5, finish: 'Kapton',     starter: true },
      { id: 'galaxy',   name: 'Nebula Iridescent', color: 0x5a46b8, accent: 0x6ee7ff, stripe: 0xd478ff, prism: true, finish: 'Iridescent', starter: true },
      { id: 'carbon',   name: 'Obsidian Carbon',   color: 0x121722, accent: 0xe9b44c, stripe: 0x6ee7ff, finish: 'Prestige',   starter: false },
      { id: 'crimson',  name: 'Vanguard Crimson',  color: 0xb82c3e, accent: 0xf0be52, stripe: 0xf4f7fc, finish: 'Prestige',   starter: false }
    ]
  },
  wings: {
    label: 'Wings', sub: 'Airframe Silhouette', icon: '⟐', cosmetic: true, focus: 'ship',
    items: [
      { id: 'delta',    name: 'Delta Interceptor',   glyph: '△', code: 'DLT-01', starter: true },
      { id: 'dart',     name: 'Forward-Swept Dart',  glyph: '⟐', code: 'FSD-02', starter: true },
      { id: 'cruiser',  name: 'Twin-Boom Explorer',  glyph: '╬', code: 'TBE-03', starter: true },
      { id: 'gull',     name: 'Gull-Wing Voyager',   glyph: '⋈', code: 'GWV-04', starter: true },
      { id: 'ring',     name: 'Ring-Shroud Orbital', glyph: '◎', code: 'RSO-05', starter: true },
      { id: 'canard',   name: 'Swept-Canard Recon',  glyph: '❖', code: 'SCR-06', starter: true },
      { id: 'vanguard', name: 'Split-Fin Vanguard',  glyph: '⧗', code: 'SFV-07', starter: true }
    ]
  },
  thruster: {
    label: 'Plasma', sub: 'Exhaust Spectrum', icon: '◈', cosmetic: true, focus: 'ship',
    items: [
      { id: 'ion',     name: 'Cryo-Ion Cyan',       colors: [0x55d8ff, 0x70a8ff, 0xffffff], shape: 'dot',  starter: true },
      { id: 'violet',  name: 'Hall-Effect Violet',  colors: [0x9c6bff, 0x61d2ff, 0xf2e8ff], shape: 'dot',  starter: true },
      { id: 'comet',   name: 'Methalox Blue-Gold',  colors: [0x5cc8ff, 0xf6c85f, 0xffffff], shape: 'dot',  starter: true },
      { id: 'solar',   name: 'Solar Amber',         colors: [0xffb83d, 0xff7828, 0xfff4c4], shape: 'star', starter: true },
      { id: 'emerald', name: 'Fusion Emerald',      colors: [0x42e098, 0x8dff7a, 0xe8fff5], shape: 'star', starter: true },
      { id: 'nebula',  name: 'Antimatter Rose',     colors: [0xff5ca8, 0xb26bff, 0xffe4f5], shape: 'star', starter: true },
      { id: 'cobalt',  name: 'Deep Cobalt',         colors: [0x3378ff, 0x62d2ff, 0xd8ecff], shape: 'dot',  starter: true },
      { id: 'rainbow', name: 'Starlight Prismatic', colors: [0x58dcff, 0xffd24a, 0x52de97, 0xff6fa8, 0xa378ff], shape: 'star', prism: true, starter: true }
    ]
  },
  suit: {
    label: 'Suit', sub: 'EVA Chassis Livery', icon: '⬡', cosmetic: true, focus: 'astronaut',
    items: [
      { id: 'apollo',   name: 'Artemis Ceramic',   color: 0xf2f5fa, trim: 0x55d8ff, finish: 'Ceramic',    starter: true },
      { id: 'stealth',  name: 'Carbon Stealth',    color: 0x1e2534, trim: 0x58e2ff, finish: 'Carbon',     starter: true },
      { id: 'titanium', name: 'Titanium Alloy',    color: 0x9aa9bc, trim: 0xd8ecff, finish: 'Alloy',      starter: true },
      { id: 'cobalt',   name: 'Deep-Sea Cobalt',   color: 0x2254a8, trim: 0x6ee7ff, finish: 'Anodized',   starter: true },
      { id: 'solar',    name: 'Solar Flare',       color: 0xf09632, trim: 0xffe37d, finish: 'Thermal',    starter: true },
      { id: 'mars',     name: 'Martian Ochre',     color: 0xc95f3a, trim: 0xf0be78, finish: 'Regolith',   starter: true },
      { id: 'emerald',  name: 'Cryo-Mint',         color: 0x4cd4b0, trim: 0xb6fff0, finish: 'Cryo-Coat',  starter: true },
      { id: 'nebula',   name: 'Nebula Iridescent', color: 0x7e68ff, trim: 0x6ee7ff, prism: true, finish: 'Iridescent', starter: true },
      { id: 'midnight', name: 'Midnight Obsidian', color: 0x121826, trim: 0xf2c652, finish: 'Prestige',   starter: false },
      { id: 'crimson',  name: 'Supernova Crimson', color: 0xc82848, trim: 0xffda6b, finish: 'Prestige',   starter: false }
    ]
  },
  visor: {
    label: 'Visor', sub: 'Optical Coating', icon: '◐', cosmetic: true, focus: 'astronaut',
    items: [
      { id: 'gold',     name: 'Kapton Gold',           color: 0xf2be42, finish: 'Thermal Foil', starter: true },
      { id: 'cyan',     name: 'Sapphire AR',           color: 0x38b6ff, finish: 'Anti-Glare',   starter: true },
      { id: 'emerald',  name: 'Emerald Lidar',         color: 0x3de09a, finish: 'Lidar Tint',   starter: true },
      { id: 'amber',    name: 'Amber Solar-Filter',    color: 0xf28d2b, finish: 'UV-Cut',       starter: true },
      { id: 'obsidian', name: 'Smoked Obsidian',       color: 0x1d2638, finish: 'Stealth ND',   starter: true },
      { id: 'prism',    name: 'Spectral Prism',        color: 0x70ffdd, prism: true, finish: 'Dichroic', starter: true },
      { id: 'rose',     name: 'Polarized Rose-Quartz', color: 0xe66fa8, finish: 'Polarized',    starter: true }
    ]
  },
  hat: {
    label: 'Helmet', sub: 'Optics & Modules', icon: '⌖', cosmetic: true, focus: 'astronaut',
    items: [
      { id: 'none',       name: 'Clean Standard',             glyph: '◯', code: 'STD-00', starter: true },
      { id: 'floodlight', name: 'Dual-Beam Floodlight Array', glyph: '◫', code: 'OPT-02', starter: true },
      { id: 'monocle',    name: 'HUD Tactical Monocle',       glyph: '◉', code: 'HUD-03', starter: true },
      { id: 'antenna',    name: 'Twin Deep-Space Comms',      glyph: '☍', code: 'COM-04', starter: true },
      { id: 'sunvisor',   name: 'Solar Rim-Visor',            glyph: '◠', code: 'SLR-05', starter: true },
      { id: 'halo',       name: 'Bio-Lidar Halo',             glyph: '◎', code: 'LDR-06', starter: true },
      { id: 'radar',      name: 'Orbital Telemetry Fin',      glyph: '⊿', code: 'TLM-07', starter: true },
      { id: 'crown',      name: 'Starlight Crown',            glyph: '✦', code: 'PRG-08', starter: false }
    ]
  }
};

const DEFAULT_LOOK = {
  suit: 'apollo', visor: 'gold', hull: 'white', wings: 'delta', hat: 'antenna', thruster: 'ion'
};

// ALL core exploration modules online from the start
const COSMIC_POWERS = [
  { id: 'warp', icon: '◈', name: 'Warp Drive', how: 'Align, spool, and punch through relativistic warp tunnels to any world or cosmic signature.', key: 'E' },
  { id: 'dscan', icon: '◎', name: 'Directional Scanner', how: 'Pulse subspace radar (X) to locate Voyager 1 & 2, JWST, Parker Solar Probe, and hidden anomalies.', key: 'X' },
  { id: 'orbit', icon: '↻', name: 'Orbital Flyby', how: 'Lock into an automated cinematic orbit (C) around any planet, ring system, or spacecraft.', key: 'C' },
  { id: 'scope', icon: '⌖', name: 'Space Telescope', how: 'Frame nearby worlds (T) to unlock all 18 real NASA & ESA photographs.', key: 'T' },
  { id: 'boost', icon: '⚡', name: 'Ion Afterburner', how: 'Burn capacitor energy (Shift) for high-thrust tactical maneuvers and comet tail surfing.', key: 'Shift' },
  { id: 'tactical', icon: '⊕', name: 'Tactical Overlay', how: 'Toggle concentric AU range rings & orbital vectors (O) whenever you need precision telemetry.', key: 'O' }
];

const DIFF_CONFIG = {
  easy: { id: 'easy', label: 'Space Cadet', icon: '🛰️', desc: 'Fun trivia • easy math • relaxed mini-games', speedScale: 0.85 },
  medium: { id: 'medium', label: 'Star Pilot', icon: '🚀', desc: 'Reading logs • trivia & math • classic mini-games', speedScale: 1.0 },
  hard: { id: 'hard', label: 'Commander', icon: '🪐', desc: 'Deep astronomy • science math • pro mini-games', speedScale: 1.22 },
  adult: { id: 'adult', label: 'Deep Dive', icon: '🌌', desc: 'Fermi physics • history • cross-subject challenges', speedScale: 1.32 }
};

function randInt(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1));
}
function pickOne(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}
// Unbiased Fisher-Yates shuffle (v1 used sort(() => rng() - 0.5), which is biased).
function shuffled(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
