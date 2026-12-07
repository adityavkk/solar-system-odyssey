// ============================================================================
// 01-data.js — Complete Solar System (8 Planets + ALL 5 IAU Dwarf Planets +
// Moons + Comet), Real Landmarks, Mini-Game Configs, Multi-Format Challenges
// (Trivia, Reading Comprehension, Math, Word Bonus) & Starter-Unlocked Gear
// ============================================================================

const SOLAR_BODIES = [
  {
    id: 'sun', name: 'The Sun', icon: '☀️', kind: 'G-Type Star', category: 'star',
    orbitR: 0, radius: 14, tilt: 7.25, rotSpeed: 0.14, orbitSpeed: 0,
    color: 0xffb830, accent: 0xff6a00,
    au: '0 AU', diameter: '1,392,700 km', moonsCount: '8 Planets, 5 Dwarf Planets',
    dayLen: '25 Earth days', yearLen: '230M yr (Galactic)', gravity: '27.9g', temp: '5,500 °C',
    landmark: 'Solar Corona & Magnetic Loops',
    fact: 'The Sun holds 99.86% of all mass in our Solar System — over one million Earths could fit inside it!'
  },
  {
    id: 'mercury', name: 'Mercury', icon: '☿️', kind: 'Rocky Planet', category: 'planet',
    orbitR: 34, radius: 2.3, tilt: 0.03, rotSpeed: 0.18, orbitSpeed: 0.042, startAngle: 0.7,
    color: 0x9c9994, accent: 0x6f6c68,
    au: '0.39 AU', diameter: '4,879 km', moonsCount: '0',
    dayLen: '59 Earth days', yearLen: '88 Earth days', gravity: '0.38g', temp: '-180 to 430 °C',
    landmark: 'Caloris Basin & Polar Ice Craters',
    fact: 'Mercury is the smallest and fastest-orbiting planet — zipping around the Sun in just 88 Earth days!'
  },
  {
    id: 'venus', name: 'Venus', icon: '🟡', kind: 'Rocky Planet', category: 'planet',
    orbitR: 50, radius: 3.4, tilt: 177.4, rotSpeed: -0.09, orbitSpeed: 0.031, startAngle: 2.15,
    color: 0xe8c47a, accent: 0xd49642,
    au: '0.72 AU', diameter: '12,104 km', moonsCount: '0',
    dayLen: '243 Earth days (retrograde)', yearLen: '225 Earth days', gravity: '0.90g', temp: '465 °C',
    landmark: 'Maat Mons Shield Volcano',
    fact: 'Venus spins backwards compared to most planets, and its 8-km tall Maat Mons volcano shows signs of recent lava activity!'
  },
  {
    id: 'earth', name: 'Earth', icon: '🌍', kind: 'Rocky Planet', category: 'planet',
    orbitR: 70, radius: 3.7, tilt: 23.4, rotSpeed: 0.45, orbitSpeed: 0.024, startAngle: -0.65,
    color: 0x2d8be6, accent: 0x45b864,
    au: '1.00 AU', diameter: '12,742 km', moonsCount: '1 (The Moon)',
    dayLen: '24 hours', yearLen: '365.25 days', gravity: '1.00g', temp: '15 °C avg',
    landmark: 'Aurora Borealis & Orbital Ring',
    fact: 'Earth is the only known world with liquid surface oceans, plate tectonics, and a protective magnetic shield creating glowing auroras!',
    moons: [
      {
        id: 'moon', name: 'The Moon', icon: '🌙', kind: 'Natural Satellite', category: 'moon',
        dist: 7.4, radius: 1.15, orbitSpeed: 0.36, startAngle: 0.8,
        color: 0xc8ccd4, accent: 0x8e939e,
        au: '1.00 AU (384,400 km from Earth)', diameter: '3,474 km', moonsCount: '0',
        dayLen: '27.3 days', yearLen: '27.3 days', gravity: '0.165g', temp: '-130 to 120 °C',
        landmark: 'Sea of Tranquility & Tycho Crater',
        fact: 'The Moon has 1/6th of Earth’s gravity, so astronauts bounce six times higher! The same side always faces Earth.'
      }
    ]
  },
  {
    id: 'mars', name: 'Mars', icon: '🔴', kind: 'Rocky Planet', category: 'planet',
    orbitR: 92, radius: 2.9, tilt: 25.2, rotSpeed: 0.43, orbitSpeed: 0.019, startAngle: 0.95,
    color: 0xd95f36, accent: 0xa63c1e,
    au: '1.52 AU', diameter: '6,779 km', moonsCount: '2 (Phobos & Deimos)',
    dayLen: '24.6 hours', yearLen: '687 Earth days', gravity: '0.38g', temp: '-65 °C avg',
    landmark: 'Olympus Mons Volcano (22 km tall!)',
    fact: 'Mars is home to Olympus Mons — the tallest volcano in the Solar System, nearly three times higher than Mount Everest!',
    moons: [
      { id: 'phobos', name: 'Phobos', kind: 'Martian Moon', dist: 5.2, radius: 0.55, orbitSpeed: 0.62, startAngle: 1.2, potato: true, color: 0x99877a, accent: 0x6e5f55 },
      { id: 'deimos', name: 'Deimos', kind: 'Martian Moon', dist: 7.1, radius: 0.4, orbitSpeed: 0.38, startAngle: 3.9, potato: true, color: 0xa89a8e, accent: 0x7c7066 }
    ]
  },
  {
    id: 'ceres', name: 'Ceres', icon: '🪨', kind: 'Dwarf Planet (Main Asteroid Belt)', category: 'dwarf',
    orbitR: 115, radius: 1.85, tilt: 4.0, rotSpeed: 0.55, orbitSpeed: 0.015, startAngle: -1.75,
    color: 0x8d8f94, accent: 0xd9eef5,
    au: '2.77 AU', diameter: '940 km', moonsCount: '0',
    dayLen: '9 hours', yearLen: '4.6 Earth years', gravity: '0.03g', temp: '-105 °C',
    landmark: 'Occator Crater White Salt Spots',
    fact: 'Ceres is the largest object in the Main Asteroid Belt! Inside Occator Crater sit dazzling white salt spots left by ancient salty brine!'
  },
  {
    id: 'jupiter', name: 'Jupiter', icon: '🟠', kind: 'Gas Giant', category: 'planet',
    orbitR: 146, radius: 8.6, tilt: 3.1, rotSpeed: 0.85, orbitSpeed: 0.011, startAngle: 2.75,
    color: 0xd9a878, accent: 0xc45a36,
    au: '5.20 AU', diameter: '139,820 km', moonsCount: '95 known',
    dayLen: '9.9 hours', yearLen: '11.9 Earth years', gravity: '2.53g', temp: '-110 °C clouds',
    landmark: 'The Great Red Spot Storm',
    fact: 'Jupiter is the largest planet and spins the fastest — a full day lasts under 10 hours! Its Great Red Spot is a storm wider than Earth.',
    moons: [
      { id: 'io', name: 'Io', kind: 'Volcanic Moon', dist: 12.6, radius: 0.95, orbitSpeed: 0.52, startAngle: 0.4, color: 0xf0d658, accent: 0xd96b27 },
      {
        id: 'europa', name: 'Europa', icon: '🧊', kind: 'Icy Ocean Moon', category: 'moon',
        dist: 15.8, radius: 1.1, orbitSpeed: 0.38, startAngle: 2.1, color: 0xdcebf5, accent: 0xa66f53,
        au: '5.20 AU (Orbits Jupiter)', diameter: '3,121 km', moonsCount: '0',
        dayLen: '3.55 days', yearLen: '3.55 days', gravity: '0.13g', temp: '-160 °C',
        landmark: 'Cracked Ice Crust & Hidden Ocean',
        fact: 'Beneath Europa’s smooth cracked water-ice crust lies a global salty ocean with twice as much water as all of Earth’s oceans!'
      },
      { id: 'ganymede', name: 'Ganymede', kind: 'Largest Moon', dist: 19.2, radius: 1.35, orbitSpeed: 0.27, startAngle: 4.3, color: 0xa69c92, accent: 0x7a7066 }
    ]
  },
  {
    id: 'saturn', name: 'Saturn', icon: '🪐', kind: 'Gas Giant', category: 'planet',
    orbitR: 186, radius: 7.3, tilt: 26.7, rotSpeed: 0.78, orbitSpeed: 0.0085, startAngle: -0.25,
    color: 0xe8d094, accent: 0xc7a362,
    rings: { inner: 9.2, outer: 16.5, color: 0xe8d8b0 },
    au: '9.58 AU', diameter: '116,460 km', moonsCount: '146+ known',
    dayLen: '10.7 hours', yearLen: '29.5 Earth years', gravity: '1.07g', temp: '-140 °C clouds',
    landmark: 'Cassini Division Icy Rings',
    fact: 'Saturn’s dazzling rings stretch over 280,000 km wide yet are thinner than a football field in most places!',
    moons: [
      {
        id: 'titan', name: 'Titan', icon: '🌫️', kind: 'Hazy Giant Moon', category: 'moon',
        dist: 20.5, radius: 1.32, orbitSpeed: 0.28, startAngle: 1.4, color: 0xe0a148, accent: 0xb87628,
        au: '9.58 AU (Orbits Saturn)', diameter: '5,150 km', moonsCount: '0',
        dayLen: '15.9 days', yearLen: '15.9 days', gravity: '0.14g', temp: '-179 °C',
        landmark: 'Kraken Mare Liquid Methane Sea',
        fact: 'Titan is the only moon with a thick golden atmosphere, complete with clouds, rain, rivers, and huge seas of liquid methane!'
      },
      { id: 'enceladus', name: 'Enceladus', kind: 'Icy Geyser Moon', dist: 18.2, radius: 0.75, orbitSpeed: 0.44, startAngle: 4.5, color: 0xf0f8ff, accent: 0x8cc9f0 }
    ]
  },
  {
    id: 'uranus', name: 'Uranus', icon: '🩵', kind: 'Ice Giant', category: 'planet',
    orbitR: 224, radius: 5.1, tilt: 97.8, rotSpeed: -0.58, orbitSpeed: 0.0062, startAngle: 1.75,
    color: 0x7de0ea, accent: 0x52b8cc,
    rings: { inner: 6.8, outer: 9.1, color: 0x9ce8f2, faint: true },
    au: '19.2 AU', diameter: '50,724 km', moonsCount: '28 known',
    dayLen: '17.2 hours', yearLen: '84 Earth years', gravity: '0.89g', temp: '-195 °C',
    landmark: '98° Sideways Vertical Rings',
    fact: 'Uranus rolls on its side at a 97.8° tilt! Because of this extreme tilt, its faint icy rings stand straight up and down.',
    moons: [
      { id: 'titania', name: 'Titania', kind: 'Uranian Moon', dist: 11.2, radius: 0.85, orbitSpeed: 0.34, startAngle: 0.9, color: 0xbec7cc, accent: 0x899299 }
    ]
  },
  {
    id: 'neptune', name: 'Neptune', icon: '🔵', kind: 'Ice Giant', category: 'planet',
    orbitR: 258, radius: 4.9, tilt: 28.3, rotSpeed: 0.62, orbitSpeed: 0.0048, startAngle: -2.35,
    color: 0x3866f2, accent: 0x1d3db5,
    au: '30.1 AU', diameter: '49,244 km', moonsCount: '16 known',
    dayLen: '16.1 hours', yearLen: '165 Earth years', gravity: '1.14g', temp: '-200 °C',
    landmark: 'Great Dark Spot & Diamond Rain',
    fact: 'Neptune has supersonic methane winds up to 2,100 km/h — and scientists think deep inside its atmosphere, extreme pressure makes diamonds rain down!',
    moons: [
      { id: 'triton', name: 'Triton', kind: 'Retrograde Icy Moon', dist: 10.6, radius: 0.95, orbitSpeed: -0.35, startAngle: 2.7, color: 0xd9c7d4, accent: 0x998499 }
    ]
  },
  // ---- ALL 5 IAU DWARF PLANETS (Ceres above + Pluto, Haumea, Makemake, Eris below!) ----
  {
    id: 'pluto', name: 'Pluto', icon: '🤍', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 290, radius: 2.15, tilt: 122.5, rotSpeed: -0.25, orbitSpeed: 0.0036, startAngle: 0.45,
    color: 0xd8c3b0, accent: 0x8f6956,
    au: '39.5 AU', diameter: '2,377 km', moonsCount: '5 (Charon + 4)',
    dayLen: '6.4 Earth days', yearLen: '248 Earth years', gravity: '0.06g', temp: '-229 °C',
    landmark: 'Tombaugh Regio (Heart Glacier)',
    fact: 'Pluto wears a giant bright heart-shaped glacier of frozen nitrogen called Tombaugh Regio, and dances with its huge moon Charon!',
    moons: [
      { id: 'charon', name: 'Charon', kind: 'Binary Partner Moon', dist: 5.5, radius: 1.0, orbitSpeed: 0.35, startAngle: 3.1, color: 0x9e9794, accent: 0x735952 }
    ]
  },
  {
    id: 'haumea', name: 'Haumea', icon: '🥚', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 320, radius: 1.95, ellipsoid: [1.55, 0.85, 1.05], tilt: 28, rotSpeed: 2.4, orbitSpeed: 0.0031, startAngle: 2.4,
    color: 0xe6f0f7, accent: 0xb85244,
    rings: { inner: 3.6, outer: 4.35, color: 0xd9f2ff, faint: true },
    au: '43.1 AU', diameter: '1,632 km avg (oval!)', moonsCount: '2 (Hiʻiaka & Namaka)',
    dayLen: '3.9 hours (fastest!)', yearLen: '284 Earth years', gravity: '0.04g', temp: '-241 °C',
    landmark: 'Rapid-Spin Icy Ring & Red Spot',
    fact: 'Haumea spins so fast — once every 3.9 hours — that gravity stretched it into a giant cosmic egg! It is also the first Kuiper Belt object found with a ring.',
    moons: [
      { id: 'hiiaka', name: 'Hiʻiaka', kind: 'Icy Moon', dist: 6.2, radius: 0.45, orbitSpeed: 0.48, startAngle: 0.7, color: 0xe8f5ff, accent: 0xaaccdd },
      { id: 'namaka', name: 'Namaka', kind: 'Inner Icy Moon', dist: 4.8, radius: 0.32, orbitSpeed: 0.72, startAngle: 3.4, color: 0xd4e8f5, accent: 0x8eaabb }
    ]
  },
  {
    id: 'makemake', name: 'Makemake', icon: '🤎', kind: 'Dwarf Planet (Kuiper Belt)', category: 'dwarf',
    orbitR: 350, radius: 1.85, tilt: 29, rotSpeed: 0.38, orbitSpeed: 0.0026, startAngle: -1.15,
    color: 0xc97b59, accent: 0x8c472e,
    au: '45.8 AU', diameter: '1,430 km', moonsCount: '1 (MK 2)',
    dayLen: '22.8 hours', yearLen: '306 Earth years', gravity: '0.05g', temp: '-243 °C',
    landmark: 'Frozen Methane & Ethane Plains',
    fact: 'Named after the Rapa Nui creator god of Easter Island, Makemake glows reddish-brown from frozen methane snow baked by cosmic rays!',
    moons: [
      { id: 'mk2', name: 'MK 2', kind: 'Dark Charcoal Moon', dist: 5.0, radius: 0.34, orbitSpeed: 0.42, startAngle: 1.9, color: 0x524b48, accent: 0x332e2c }
    ]
  },
  {
    id: 'eris', name: 'Eris', icon: '⚪', kind: 'Dwarf Planet (Scattered Disc)', category: 'dwarf',
    orbitR: 382, radius: 2.1, tilt: 44, rotSpeed: 0.3, orbitSpeed: 0.0021, startAngle: 1.1,
    color: 0xf0f4fa, accent: 0xb9c7db,
    au: '67.8 AU', diameter: '2,326 km', moonsCount: '1 (Dysnomia)',
    dayLen: '25.9 hours', yearLen: '559 Earth years', gravity: '0.08g', temp: '-243 °C',
    landmark: 'Bright Methane Frost Ridge',
    fact: 'Eris is the most massive dwarf planet — its discovery in 2005 inspired astronomers to create the official "Dwarf Planet" category! Its icy surface reflects 96% of sunlight.',
    moons: [
      { id: 'dysnomia', name: 'Dysnomia', kind: 'Icy Moon of Eris', dist: 5.8, radius: 0.58, orbitSpeed: 0.36, startAngle: 2.6, color: 0x9aa4b5, accent: 0x6b7485 }
    ]
  }
];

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
  }
];

// Keep COSMIC_FRIENDS alias for Codex / Portraits compatibility (maps all 18 iconic Solar System worlds!)
const COSMIC_FRIENDS = WORLD_MISSIONS.map(m => {
  const b = SOLAR_BODIES.find(x => x.id === m.bodyId) ||
    SOLAR_BODIES.flatMap(x => x.moons || []).find(x => x.id === m.bodyId) ||
    { fact: m.challenges.easy[0].explain, name: m.word };
  return {
    ...m,
    fact: b.fact || m.challenges.easy[0].explain,
    worldName: b.name || m.word,
    sentence: `Explore ${m.miniGame.landmark} on ${b.name || m.word}!`
  };
});

// ============================================================================
// Expanded Hangar Customization Catalog — MOST UPGRADES UNLOCKED FROM START!
// (Items marked starter: true are immediately available without grinding!)
// ============================================================================
const CATALOG = {
  suit: {
    label: 'Suit', icon: '🧑‍🚀',
    items: [
      { id: 'apollo', name: 'Apollo White', color: 0xf4f7fc, starter: true },
      { id: 'mars', name: 'Mars Orange', color: 0xff7b42, starter: true },
      { id: 'cyan', name: 'Comet Cyan', color: 0x55d8ff, starter: true },
      { id: 'nebula', name: 'Nebula Pink', color: 0xff7ec8, starter: true },
      { id: 'emerald', name: 'Emerald Nova', color: 0x52de97, starter: true },
      { id: 'violet', name: 'Solar Violet', color: 0xa378ff, starter: true },
      { id: 'midnight', name: 'Starlight Gold', color: 0x283154, trim: 0xffd24a, starter: false },
      { id: 'crimson', name: 'Supernova Red', color: 0xff4769, trim: 0xffe066, starter: false }
    ]
  },
  visor: {
    label: 'Visor', icon: '🥽',
    items: [
      { id: 'gold', name: 'Apollo Gold', color: 0xffc83d, starter: true },
      { id: 'cyan', name: 'Holo Cyan', color: 0x45e6ff, starter: true },
      { id: 'rose', name: 'Starlight Rose', color: 0xff7eb6, starter: true },
      { id: 'amber', name: 'Titan Amber', color: 0xff9233, starter: true },
      { id: 'violet', name: 'Deep Violet', color: 0x8b6eff, starter: true },
      { id: 'prism', name: 'Prism Nova', color: 0x70ffdd, prism: true, starter: true }
    ]
  },
  hull: {
    label: 'Ship', icon: '🚀',
    items: [
      { id: 'white', name: 'Star Shuttle', color: 0xf2f6ff, accent: 0x4f9cff, starter: true },
      { id: 'crimson', name: 'Mars Rocket', color: 0xff5e6c, accent: 0xffd24a, starter: true },
      { id: 'cobalt', name: 'Neptune Jet', color: 0x4580ff, accent: 0x7df0ff, starter: true },
      { id: 'gold', name: 'Solar Cruiser', color: 0xffc847, accent: 0xff6e42, starter: true },
      { id: 'mint', name: 'Europa Glider', color: 0x5be3b8, accent: 0x3b6eff, starter: true },
      { id: 'galaxy', name: 'Galaxy Wing', color: 0x885eff, accent: 0xff7ec8, starter: true },
      { id: 'obsidian', name: 'Quantum Stealth', color: 0x28304d, accent: 0x55f0ff, starter: false }
    ]
  },
  wings: {
    label: 'Wings', icon: '🛸',
    items: [
      { id: 'delta', name: 'Classic Delta', emoji: '🔺', starter: true },
      { id: 'dart', name: 'Comet Dart', emoji: '⚡', starter: true },
      { id: 'solar', name: 'Solar Arrays', emoji: '☀️', starter: true },
      { id: 'ring', name: 'Warp Ring', emoji: '🪐', starter: true },
      { id: 'cruiser', name: 'Star Cruiser', emoji: '✨', starter: true }
    ]
  },
  hat: {
    label: 'Helmet', icon: '👑',
    items: [
      { id: 'none', name: 'Clean Dome', emoji: '⭕', starter: true },
      { id: 'antenna', name: 'Comm Dish', emoji: '📡', starter: true },
      { id: 'catears', name: 'Astro Ears', emoji: '🐱', starter: true },
      { id: 'crown', name: 'Star Crown', emoji: '👑', starter: true },
      { id: 'halo', name: 'Saturn Halo', emoji: '🪐', starter: true },
      { id: 'radar', name: 'Exo-Scanner', emoji: '🔭', starter: false }
    ]
  },
  thruster: {
    label: 'Flame', icon: '🔥',
    items: [
      { id: 'ion', name: 'Blue Ion', emoji: '💙', colors: [0x55d8ff, 0x70a8ff, 0xffffff], shape: 'dot', starter: true },
      { id: 'solar', name: 'Solar Plasma', emoji: '🔥', colors: [0xffd24a, 0xff8833, 0xffffff], shape: 'star', starter: true },
      { id: 'nebula', name: 'Pink Nebula', emoji: '💖', colors: [0xff7ec8, 0xb37cff, 0xffffff], shape: 'star', starter: true },
      { id: 'comet', name: 'Comet Ice', emoji: '❄️', colors: [0x99f3ff, 0x5fc4ff, 0xe8ffff], shape: 'dot', starter: true },
      { id: 'emerald', name: 'Warp Green', emoji: '💚', colors: [0x52de97, 0x9bff70, 0xffffff], shape: 'star', starter: true },
      { id: 'rainbow', name: 'Supernova', emoji: '🌈', colors: [0xff6b9d, 0xffd24a, 0x5fd68b, 0x5fc4ff, 0xb08cff], shape: 'star', starter: true }
    ]
  }
};

const DEFAULT_LOOK = {
  suit: 'apollo', visor: 'gold', hull: 'white', wings: 'delta', hat: 'antenna', thruster: 'ion'
};

// ALL 4 Starship Powers UNLOCKED FROM THE START for instant full cosmic fun!
const COSMIC_POWERS = [
  { id: 'boost', icon: '⚡', name: 'Plasma Afterburner', how: 'Press Shift or tap ⚡ for blazing turbo speed & smash asteroid debris!', key: 'Shift' },
  { id: 'altitude', icon: '🛸', name: '3D Altitude Flight', how: 'Press F or tap 🛸 to soar above the ecliptic plane & Saturn’s rings!', key: 'F' },
  { id: 'magnet', icon: '🧲', name: 'Tractor Beam Magnet', how: 'Automatically pulls nearby Star Crystals right into your ship!', key: '' },
  { id: 'warp', icon: '🌀', name: 'Instant Warp Drive', how: 'Press E, tap 🌀, or pick ANY world in the Star Chart to warp there instantly!', key: 'E' }
];

const DIFF_CONFIG = {
  easy: { id: 'easy', label: 'Space Cadet', icon: '🛰️', desc: 'Fun trivia • easy math • relaxed mini-games', speedScale: 0.85, warpGates: 5 },
  medium: { id: 'medium', label: 'Star Pilot', icon: '🚀', desc: 'Reading logs • trivia & math • classic mini-games', speedScale: 1.0, warpGates: 6 },
  hard: { id: 'hard', label: 'Commander', icon: '🪐', desc: 'Deep astronomy • science math • pro mini-games', speedScale: 1.22, warpGates: 7 }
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

// Fly-Through Cosmic Math & Trivia Warp Gate generator
const TRIVIA_MATH_GATES = [
  { text: 'Major planets in our Solar System?', answer: 8, opts: [7, 8, 9] },
  { text: 'Official IAU Dwarf Planets?', answer: 5, opts: [3, 5, 7] },
  { text: 'Earth’s moons?', answer: 1, opts: [0, 1, 2] },
  { text: 'Mars’s moons (Phobos & Deimos)?', answer: 2, opts: [1, 2, 4] },
  { text: 'Rocky inner planets?', answer: 4, opts: [3, 4, 5] },
  { text: 'Galilean moons of Jupiter?', answer: 4, opts: [3, 4, 6] },
  { text: 'Pluto’s total moons?', answer: 5, opts: [1, 3, 5] },
  { text: 'Hours for Haumea to spin once?', answer: 4, opts: [4, 12, 24] }
];

function generateWarpGateQuestion(diff, rng = Math.random) {
  if (rng() < 0.4) {
    const t = pickOne(TRIVIA_MATH_GATES, rng);
    const options = shuffled(t.opts, rng);
    return { prompt: t.text, answer: t.answer, options, isTrivia: true };
  }
  let prompt, answer;
  if (diff === 'easy') {
    const a = randInt(1, 6, rng), b = randInt(1, 6, rng);
    prompt = `${a} + ${b} = ?`; answer = a + b;
  } else if (diff === 'medium') {
    if (rng() < 0.55) {
      const a = randInt(5, 12, rng), b = randInt(2, 9, rng);
      prompt = `${a} + ${b} = ?`; answer = a + b;
    } else {
      const a = randInt(9, 18, rng), b = randInt(2, a - 1, rng);
      prompt = `${a} − ${b} = ?`; answer = a - b;
    }
  } else {
    const r = rng();
    if (r < 0.5) {
      const a = randInt(2, 8, rng), b = randInt(2, 7, rng);
      prompt = `${a} × ${b} = ?`; answer = a * b;
    } else {
      const a = randInt(14, 28, rng), b = randInt(5, 15, rng);
      prompt = `${a} + ${b} = ?`; answer = a + b;
    }
  }
  const wrongSet = new Set([answer]);
  while (wrongSet.size < 3) {
    const cand = answer + pickOne([-3, -2, -1, 1, 2, 3, 4], rng);
    if (cand >= 0 && !wrongSet.has(cand)) wrongSet.add(cand);
  }
  return { prompt, answer, options: shuffled([...wrongSet], rng), isTrivia: false };
}
