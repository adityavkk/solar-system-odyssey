// ============================================================================
// 16b-v5-stargaze-data.js — Earth Stargazing Observatory Catalog & Lore Data
//
// Consumed by 16-v5-stargaze.js AND the Kokoro-82M narration generator.
// Voiceover text collections to scan:
//   - STARGAZE_TARGETS[*].clue
//   - STARGAZE_TARGETS[*].fact
//   - STARGAZE_TARGETS[*].trivia.q
//   - STARGAZE_TARGETS[*].trivia.explain
//   - STARGAZE_CONSTELLATIONS[*].story
//   - STARGAZE_NARRATION (all string values)
//   - STARGAZE_ISS_MEDIA.fact, STARGAZE_ISS_MEDIA.trivia.q, .explain
//
// Coordinates: az in degrees [0..360) where 0=N, 90=E, 180=S, 270=W;
//              el in degrees [18..76] well above the silhouetted meadow hills.
// Media: public-domain NASA/ESA/CSA/STScI photographs & videos in sky-media/.
// ============================================================================

const STARGAZE_TARGETS = [
  {
    id: 'orion_nebula',
    name: 'Orion Nebula',
    shortName: 'Orion M42',
    catalog: 'M42 · NGC 1976',
    category: 'Nebula',
    az: 192,
    el: 34,
    raHours: 5.59,
    decDeg: -5.4,
    bestMonth: 1,
    sizeDeg: 7.4,
    color: '#f472b6',
    mag: 4.0,
    bortleMax: 7,
    photo: 'sky-media/photos/orion_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '1,344 light-years',
    bestTool: 'Binoculars',
    credit: 'NASA/JPL-Caltech/Univ. of Toledo (Spitzer)',
    clue: 'Look south-southwest just below Orion’s glowing three-star belt for a rosy pink cloud.',
    fact: 'The Orion Nebula is the closest giant star nursery to Earth, where hundreds of baby stars ignite inside swirling clouds of hydrogen gas. You can spot its soft glow with your bare eyes on a clear dark night.',
    trivia: {
      q: 'What is actively forming inside the Orion Nebula?',
      choices: ['Hundreds of brand-new stars and planets', 'Rings of pure solid diamond', 'A chain of icy moons orbiting Mars', 'Earth’s northern lights'],
      ans: 0,
      explain: 'Giant clouds of gas and dust inside the Orion Nebula collapse under gravity to spark hundreds of new stars and dusty planet-forming disks.'
    }
  },
  {
    id: 'horsehead_nebula',
    name: 'Horsehead Nebula',
    shortName: 'Horsehead',
    catalog: 'Barnard 33 · IC 434',
    category: 'Nebula',
    az: 201,
    el: 43,
    raHours: 5.68,
    decDeg: -2.4,
    bestMonth: 1,
    sizeDeg: 5.9,
    color: '#fb7185',
    mag: 6.8,
    bortleMax: 4,
    photo: 'sky-media/photos/horsehead_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '1,375 light-years',
    bestTool: 'Telescope',
    credit: 'NASA/ESA/Hubble Heritage Team (GSFC)',
    clue: 'Scan south-southwest right near the eastern star of Orion’s belt for a shadowy crimson ridge.',
    fact: 'The Horsehead Nebula is a towering pillar of thick dark dust sculpted by fierce starlight into the shape of a chess knight. Its dense core blocks background light while sheltering newborn stars inside.',
    trivia: {
      q: 'Why does the Horsehead Nebula look dark in visible light?',
      choices: ['Thick cosmic dust blocks the glowing gas behind it', 'It is a shadow cast by Saturn’s rings', 'It is a giant ocean of liquid iron', 'It has no atoms inside it'],
      ans: 0,
      explain: 'The Horsehead is a dark nebula made of dense, cool dust and gas silhouetted against a bright red curtain of glowing hydrogen behind it.'
    }
  },
  {
    id: 'jupiter_grs',
    planetId: 'jupiter',
    dynamicPlanet: true,
    name: 'Jupiter & Great Red Spot',
    shortName: 'Jupiter',
    catalog: 'Sol V · Gas Giant',
    category: 'Planet',
    az: 173,
    el: 48,
    raHours: 6.40,
    decDeg: 23.1,
    bestMonth: 1,
    sizeDeg: 5.8,
    color: '#fdba74',
    mag: -2.7,
    bortleMax: 9,
    photo: 'sky-media/photos/jupiter_grs.jpg',
    video: null,
    altVideo: null,
    staticFallback: 'jupiter',
    distance: '628 million km',
    bestTool: 'Telescope',
    credit: 'NASA/ESA/Hubble Space Telescope (GSFC)',
    clue: 'Look high in the south for a steady, brilliant cream-gold beacon outshining every star nearby.',
    fact: 'Jupiter is the largest planet in our solar system, striped with roaring jet streams of ammonia clouds. Its famous Great Red Spot is a raging cyclone wider than Earth that has spun for centuries.',
    trivia: {
      q: 'What is Jupiter’s Great Red Spot?',
      choices: ['A giant storm larger than Earth', 'An active volcano made of magma', 'A red desert crater', 'A frozen lake of methane'],
      ans: 0,
      explain: 'The Great Red Spot is a massive high-pressure hurricane in Jupiter’s clouds with winds roaring faster than 400 kilometers per hour.'
    }
  },
  {
    id: 'saturn_rings',
    planetId: 'saturn',
    dynamicPlanet: true,
    name: 'Saturn & Its Rings',
    shortName: 'Saturn',
    catalog: 'Sol VI · Ringed Giant',
    category: 'Planet',
    az: 218,
    el: 37,
    raHours: 23.65,
    decDeg: -4.6,
    bestMonth: 10,
    sizeDeg: 6.4,
    color: '#fde68a',
    mag: 0.4,
    bortleMax: 9,
    photo: 'sky-media/photos/saturn_rings.jpg',
    video: null,
    altVideo: null,
    staticFallback: 'saturn',
    distance: '1.28 billion km',
    bestTool: 'Telescope',
    credit: 'NASA/JPL-Caltech/Space Science Institute (Cassini)',
    clue: 'Pan southwest from Orion at mid-height to find a warm golden planet framed by wide shimmering rings.',
    fact: 'Saturn’s dazzling rings stretch over 280,000 kilometers across yet are often thinner than a two-story house. They are made of billions of sparkling chunks of water ice and frosty rock orbiting together.',
    trivia: {
      q: 'What are Saturn’s iconic rings mostly made of?',
      choices: ['Billions of pieces of water ice and rocky dust', 'Solid rings of melted gold', 'Thick clouds of green fog', 'Long chains of tiny comets stuck together'],
      ans: 0,
      explain: 'Cassini showed that Saturn’s rings are more than 90 percent bright water ice, ranging from tiny frost grains to house-sized boulders.'
    }
  },
  {
    id: 'milky_way_core',
    name: 'Milky Way Galactic Core',
    shortName: 'Milky Way',
    catalog: 'Sagittarius · Sgr A*',
    category: 'Galaxy',
    az: 158,
    el: 27,
    raHours: 17.76,
    decDeg: -29.0,
    bestMonth: 7,
    sizeDeg: 9.0,
    color: '#fcd34d',
    mag: 1.8,
    bortleMax: 5,
    photo: 'sky-media/photos/milky_way_core.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '26,670 light-years',
    bestTool: 'Naked Eye',
    credit: 'NASA/JPL-Caltech/UCLA (WISE)',
    clue: 'Look south-southeast above the horizon hills right beside the curved tail of Scorpius.',
    fact: 'The luminous heart of our Milky Way packs millions of ancient stars, dark dust lanes, and glowing nebulae into the direction of Sagittarius. Deep behind that dust hides Sagittarius A-star, a supermassive black hole.',
    trivia: {
      q: 'What hides at the very center of our Milky Way galaxy?',
      choices: ['A supermassive black hole named Sagittarius A-star', 'A second bright yellow Sun', 'A hollow planet made of ice', 'An empty void with no gravity'],
      ans: 0,
      explain: 'Sagittarius A-star has the mass of about four million Suns and sits roughly 26,670 light-years away inside the galactic core.'
    }
  },
  {
    id: 'pleiades',
    name: 'Pleiades Seven Sisters',
    shortName: 'Pleiades',
    catalog: 'M45 · Open Cluster',
    category: 'Star Cluster',
    az: 236,
    el: 49,
    raHours: 3.79,
    decDeg: 24.1,
    bestMonth: 12,
    sizeDeg: 6.8,
    color: '#7dd3fc',
    mag: 1.6,
    bortleMax: 8,
    photo: 'sky-media/photos/pleiades.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '444 light-years',
    bestTool: 'Binoculars',
    credit: 'NASA/JPL-Caltech (Spitzer)',
    clue: 'Gaze high to the southwest on the shoulder of Taurus for a glittering cluster of icy blue jewels.',
    fact: 'The Pleiades is a young family of over a thousand hot blue stars gliding together through a delicate wisp of interstellar dust. Through binoculars, its brightest seven sisters sparkle like diamonds on dark velvet.',
    trivia: {
      q: 'Why do the stars of the Pleiades glow with a pale blue haze around them?',
      choices: ['Their bright blue starlight reflects off drifting dust clouds', 'They are covered in deep blue oceans', 'Earth’s Moon paints them blue', 'They are frozen colder than ice'],
      ans: 0,
      explain: 'The Pleiades cluster happens to be passing through a thin cloud of cosmic dust that scatters blue light, creating a reflection nebula.'
    }
  },
  {
    id: 'crab_nebula',
    name: 'Crab Nebula',
    shortName: 'Crab M1',
    catalog: 'M1 · NGC 1952',
    category: 'Supernova Remnant',
    az: 252,
    el: 34,
    raHours: 5.58,
    decDeg: 22.0,
    bestMonth: 1,
    sizeDeg: 5.9,
    color: '#a5b4fc',
    mag: 8.4,
    bortleMax: 4,
    photo: 'sky-media/photos/crab_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '6,500 light-years',
    bestTool: 'Telescope',
    credit: 'NASA/ESA/JPL/Arizona State Univ. (Hubble)',
    clue: 'Look west-southwest near the lower horn tip of Taurus for a tangled glowing web.',
    fact: 'The Crab Nebula is the expanding wreckage of a star that exploded as a brilliant supernova witnessed by skywatchers in the year 1054. At its center spins a tiny neutron star flashing thirty times every second.',
    trivia: {
      q: 'How fast does the pulsar at the center of the Crab Nebula spin?',
      choices: ['About 30 times every single second', 'Once every 24 hours like Earth', 'Once every 100 years', 'It does not rotate at all'],
      ans: 0,
      explain: 'The Crab Pulsar is a city-sized neutron star that spins roughly 30 times per second, sweeping beams of energy across space like a lighthouse.'
    }
  },
  {
    id: 'solar_eclipse',
    name: 'Total Solar Eclipse Corona',
    shortName: 'Solar Eclipse',
    catalog: 'Twilight Horizon Event',
    category: 'Solar Event',
    az: 278,
    el: 20,
    raHours: null,
    decDeg: null,
    localHorizon: true,
    sizeDeg: 7.4,
    color: '#fbbf24',
    mag: -12.0,
    bortleMax: 9,
    photo: 'sky-media/photos/solar_eclipse.jpg',
    video: 'sky-media/videos/solar_eclipse.mp4',
    altVideo: 'sky-media/videos/sun_flare.mp4',
    staticFallback: 'sun',
    distance: '150 million km',
    bestTool: 'Naked Eye',
    credit: 'NASA/SDO Goddard Space Flight Center',
    clue: 'Sweep low above the glowing amber west horizon where a pearly crown rings the dark Moon.',
    fact: 'During a total solar eclipse, the Moon slips neatly in front of the Sun and reveals the Sun’s ghostly white outer atmosphere, called the corona. Even though the Sun is 400 times wider, it is also 400 times farther away.',
    trivia: {
      q: 'What ghostly outer layer of the Sun shines during a total solar eclipse?',
      choices: ['The corona', 'The stratosphere', 'The Kuiper Belt', 'The magnetopause'],
      ans: 0,
      explain: 'Blocking the Sun’s dazzling surface lets astronomers see the shimmering pearly corona, which is actually millions of degrees hot.'
    }
  },
  {
    id: 'mars_globe',
    planetId: 'mars',
    dynamicPlanet: true,
    name: 'Mars at Opposition',
    shortName: 'Mars',
    catalog: 'Sol IV · Red Planet',
    category: 'Planet',
    az: 298,
    el: 44,
    raHours: 8.15,
    decDeg: 22.4,
    bestMonth: 2,
    sizeDeg: 5.5,
    color: '#f97316',
    mag: -2.2,
    bortleMax: 9,
    photo: 'sky-media/photos/mars_globe.jpg',
    video: null,
    altVideo: null,
    staticFallback: 'mars',
    distance: '62 million km',
    bestTool: 'Telescope',
    credit: 'NASA/JPL/USGS (Viking/Hubble)',
    clue: 'Look northwest halfway up the sky for a fiery rust-orange wandering world.',
    fact: 'Mars gleams rusty orange because iron-rich dust covers its deserts, canyons, and towering ancient volcanoes. Every twenty-six months Earth overtakes Mars at opposition, making the Red Planet extra bright and close.',
    trivia: {
      q: 'Why does Mars shine with a rusty reddish-orange color?',
      choices: ['Iron oxide dust covers its surface like rust', 'Hot lava blankets the entire planet', 'Its atmosphere is filled with orange rain', 'Red forests grow near its equator'],
      ans: 0,
      explain: 'Tiny grains of oxidized iron dust coat the Martian ground and drift in its thin sky, giving Mars its unmistakable rusty glow.'
    }
  },
  {
    id: 'whirlpool_galaxy',
    name: 'Whirlpool Galaxy',
    shortName: 'Whirlpool M51',
    catalog: 'M51 · NGC 5194',
    category: 'Galaxy',
    az: 325,
    el: 58,
    raHours: 13.50,
    decDeg: 47.2,
    bestMonth: 5,
    sizeDeg: 6.5,
    color: '#c4b5fd',
    mag: 8.4,
    bortleMax: 4,
    photo: 'sky-media/photos/whirlpool_galaxy.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '31 million light-years',
    bestTool: 'Telescope',
    credit: 'NASA/ESA/Hubble Space Telescope (GSFC)',
    clue: 'Aim high in the north-northwest right beside the tip of the Big Dipper’s handle.',
    fact: 'The Whirlpool Galaxy is a textbook grand-design spiral whose sweeping arms curl cleanly face-on toward Earth. Its gravity is locked in a slow cosmic dance with a smaller companion galaxy that sparks waves of new stars.',
    trivia: {
      q: 'What helps sculpt the Whirlpool Galaxy’s dramatic bright spiral arms?',
      choices: ['A gravitational tug-of-war with a smaller neighbor galaxy', 'Giant solar winds from Earth’s Sun', 'A single spinning asteroid belt', 'Ice crystals drifting inside the Moon’s shadow'],
      ans: 0,
      explain: 'As companion galaxy NGC 5195 swings past M51, its gravity compresses gas along the spiral arms and ignites brilliant bursts of star birth.'
    }
  },
  {
    id: 'aurora_borealis',
    name: 'Aurora Borealis',
    shortName: 'Northern Lights',
    catalog: 'Geomagnetic Oval',
    category: 'Atmospheric',
    az: 8,
    el: 27,
    raHours: null,
    decDeg: null,
    localHorizon: true,
    sizeDeg: 9.0,
    color: '#34d399',
    mag: -1.5,
    bortleMax: 8,
    photo: 'sky-media/photos/aurora_borealis.jpg',
    video: 'sky-media/videos/iss_aurora.mp4',
    altVideo: 'sky-media/videos/sun_flare.mp4',
    staticFallback: 'earth',
    distance: '100 to 300 km high',
    bestTool: 'Naked Eye',
    credit: 'NASA Johnson Space Center (ISS Expedition 72)',
    clue: 'Turn straight toward the north horizon where shimmering emerald and violet curtains dance.',
    fact: 'The Northern Lights ripple across high polar skies when charged particles streaming from the Sun collide with oxygen and nitrogen in Earth’s upper atmosphere. Oxygen glows luminous green and ruby red, while nitrogen adds electric purple.',
    trivia: {
      q: 'What makes the Aurora Borealis glow bright emerald green?',
      choices: ['Solar particles exciting oxygen atoms high in Earth’s sky', 'Moonlight bouncing off green ocean waves', 'Comets burning near the North Pole', 'Starlight filtered through pine forests'],
      ans: 0,
      explain: 'Guided by Earth’s magnetic field toward the poles, fast solar particles energize oxygen atoms about 100 kilometers up, releasing green light.'
    }
  },
  {
    id: 'ring_nebula',
    name: 'Ring Nebula',
    shortName: 'Ring M57',
    catalog: 'M57 · NGC 6720',
    category: 'Nebula',
    az: 44,
    el: 64,
    raHours: 18.89,
    decDeg: 33.0,
    bestMonth: 8,
    sizeDeg: 5.9,
    color: '#2dd4bf',
    mag: 8.8,
    bortleMax: 5,
    photo: 'sky-media/photos/ring_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '2,570 light-years',
    bestTool: 'Telescope',
    credit: 'NASA/JPL-Caltech/ESA Hubble Heritage Team',
    clue: 'Look high in the northeast beside the soaring wings of Cygnus for a glowing teal smoke ring.',
    fact: 'The Ring Nebula is a luminous barrel of gas gently puffed off by a dying Sun-like star thousands of years ago. At its center rests a scorching hot white dwarf ember lighting the shell in turquoise, gold, and crimson.',
    trivia: {
      q: 'What tiny stellar remnant sits at the center of the Ring Nebula?',
      choices: ['A hot white dwarf star', 'A young gas giant planet', 'A ring of icy moonlets', 'A cool brown boulder'],
      ans: 0,
      explain: 'After shedding its outer atmosphere as a planetary nebula, a Sun-like star leaves behind a dense, Earth-sized white dwarf core.'
    }
  },
  {
    id: 'andromeda',
    name: 'Andromeda Galaxy',
    shortName: 'Andromeda M31',
    catalog: 'M31 · NGC 224',
    category: 'Galaxy',
    az: 68,
    el: 56,
    raHours: 0.71,
    decDeg: 41.3,
    bestMonth: 10,
    sizeDeg: 8.2,
    color: '#e0e7ff',
    mag: 3.4,
    bortleMax: 6,
    photo: 'sky-media/photos/andromeda.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '2.54 million light-years',
    bestTool: 'Binoculars',
    credit: 'NASA/ESA/Hubble Space Telescope (GSFC)',
    clue: 'Gaze high east-northeast just under Cassiopeia’s glowing W shape for a wide silver spiral.',
    fact: 'Andromeda is the nearest giant spiral galaxy to our Milky Way, brimming with roughly one trillion stars. It is the most distant thing most people can see with their unaided eyes under a dark sky.',
    trivia: {
      q: 'How long does light from the Andromeda Galaxy take to reach your eyes?',
      choices: ['About 2.5 million years', 'About 8 minutes', 'About 400 years', 'About 12 seconds'],
      ans: 0,
      explain: 'At 2.54 million light-years away, looking up at Andromeda means seeing starlight that started traveling long before human cities existed.'
    }
  },
  {
    id: 'lunar_eclipse',
    name: 'Total Lunar Eclipse',
    shortName: 'Blood Moon',
    catalog: 'Earth Umbra Transit',
    category: 'Lunar Event',
    az: 92,
    el: 29,
    raHours: null,
    decDeg: null,
    localHorizon: true,
    sizeDeg: 6.6,
    color: '#ef4444',
    mag: -2.5,
    bortleMax: 9,
    photo: 'sky-media/photos/lunar_eclipse.jpg',
    video: 'sky-media/videos/moon_tour.mp4',
    altVideo: null,
    staticFallback: 'moon',
    distance: '384,400 km',
    bestTool: 'Naked Eye',
    credit: 'NASA Glenn Research Center',
    clue: 'Look almost due east above the hills for a glowing copper-red full Moon.',
    fact: 'During a total lunar eclipse, the Moon glides inside Earth’s shadow and turns deep coppery red instead of vanishing. That crimson glow comes from every sunrise and sunset on Earth bending through our atmosphere onto the Moon.',
    trivia: {
      q: 'Why does the Moon turn coppery red during a total lunar eclipse?',
      choices: ['Red sunlight bends through Earth’s atmosphere into its shadow', 'The Moon’s surface heats up with lava', 'Mars passes directly in front of the Moon', 'Dust from Saturn coats the lunar craters'],
      ans: 0,
      explain: 'Earth’s atmosphere scatters blue sunlight away and refracts warm red and orange sunset light straight onto the eclipsed Moon.'
    }
  },
  {
    id: 'sombrero_galaxy',
    name: 'Sombrero Galaxy',
    shortName: 'Sombrero M104',
    catalog: 'M104 · NGC 4594',
    category: 'Galaxy',
    az: 108,
    el: 53,
    raHours: 12.67,
    decDeg: -11.6,
    bestMonth: 4,
    sizeDeg: 6.5,
    color: '#fef3c7',
    mag: 8.0,
    bortleMax: 4,
    photo: 'sky-media/photos/sombrero_galaxy.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '31.1 million light-years',
    bestTool: 'Telescope',
    credit: 'NASA/ESA/Hubble Space Telescope (MSFC)',
    clue: 'Search east-southeast near Leo the Lion for a glowing silver hat sliced by a dark dust brim.',
    fact: 'Seen almost perfectly edge-on, the Sombrero Galaxy pairs a brilliant golden core of ancient stars with a razor-sharp ring of dark cosmic dust. Thousands of tight star clusters swarm around its glowing halo.',
    trivia: {
      q: 'What gives the Sombrero Galaxy its dark wide-brimmed stripe?',
      choices: ['A thick symmetric ring of cool dust seen edge-on', 'A giant shadow cast by a nearby planet', 'A split down the middle with zero stars', 'Clouds of water vapor inside Earth’s sky'],
      ans: 0,
      explain: 'We view M104 tilted almost edge-on, so its bright dust ring cuts dramatically across the luminous central bulge of stars.'
    }
  },
  {
    id: 'pillars_of_creation',
    name: 'Pillars of Creation',
    shortName: 'Pillars M16',
    catalog: 'M16 · Eagle Nebula',
    category: 'Nebula',
    az: 132,
    el: 40,
    raHours: 18.31,
    decDeg: -13.8,
    bestMonth: 7,
    sizeDeg: 6.8,
    color: '#38bdf8',
    mag: 6.0,
    bortleMax: 5,
    photo: 'sky-media/photos/pillars_of_creation.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '6,500 light-years',
    bestTool: 'Telescope',
    credit: 'NASA/JPL-Caltech (WISE / Webb)',
    clue: 'Look southeast midway up the sky for towering spires rising out of the Eagle Nebula.',
    fact: 'The Pillars of Creation are colossal columns of cool hydrogen gas and dust stretching roughly five light-years tall inside the Eagle Nebula. Infrared cameras like James Webb peer right through the dust to spot sparkling newborn stars.',
    trivia: {
      q: 'Roughly how tall is the largest column in the Pillars of Creation?',
      choices: ['About four to five light-years tall', 'About the height of Mount Everest', 'About the width of Earth’s Moon', 'About 500 kilometers tall'],
      ans: 0,
      explain: 'The tallest pillar spans more than four light-years from base to tip — roughly the entire distance from our Sun to the nearest star system.'
    }
  },
  {
    id: 'carina_nebula',
    name: 'Carina Cosmic Cliffs',
    shortName: 'Carina Cliffs',
    catalog: 'NGC 3372 · Webb',
    category: 'Nebula',
    az: 146,
    el: 69,
    raHours: 10.75,
    decDeg: -59.9,
    bestMonth: 4,
    southernSky: true,
    sizeDeg: 7.4,
    color: '#fb923c',
    mag: 3.0,
    bortleMax: 6,
    photo: 'sky-media/photos/carina_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '7,600 light-years',
    bestTool: 'Binoculars',
    credit: 'NASA, ESA, CSA, STScI (James Webb)',
    clue: 'Tilt your gaze way up high to the southeast beside the Southern Cross for golden mountain-like clouds.',
    fact: 'Captured in breathtaking detail by the James Webb Space Telescope, the Cosmic Cliffs of Carina are shimmering walls of glowing gas carved by fierce ultraviolet radiation. Its highest misty peaks rise seven light-years tall.',
    trivia: {
      q: 'Which space telescope captured the famous infrared Cosmic Cliffs view of Carina?',
      choices: ['The James Webb Space Telescope', 'The Apollo lunar rover camera', 'The Voyager 1 lander', 'A backyard magnifying glass'],
      ans: 0,
      explain: 'Webb’s infrared NIRCam revealed hundreds of previously hidden young stars embedded along the towering dusty ridge of Carina.'
    }
  },
  {
    id: 'helix_nebula',
    name: 'Helix Nebula',
    shortName: 'Helix Eye',
    catalog: 'NGC 7293 · Caldwell 63',
    category: 'Nebula',
    az: 268,
    el: 66,
    raHours: 22.49,
    decDeg: -20.8,
    bestMonth: 10,
    sizeDeg: 6.3,
    color: '#22d3ee',
    mag: 7.6,
    bortleMax: 4,
    photo: 'sky-media/photos/helix_nebula.jpg',
    video: null,
    altVideo: null,
    staticFallback: null,
    distance: '655 light-years',
    bestTool: 'Telescope',
    credit: 'NASA/JPL-Caltech/Univ. of Arizona (Spitzer)',
    clue: 'Look high in the west sky for a giant shimmering turquoise and ruby cosmic eye.',
    fact: 'Often nicknamed the Eye of the Cosmos, the Helix Nebula is one of the closest bright planetary nebulae to Earth. Its glowing rings span nearly three light-years across and give us a glimpse of our own Sun’s distant future.',
    trivia: {
      q: 'Why do astronomers call objects like the Helix Nebula planetary nebulae?',
      choices: ['Early telescopes saw them as round glowing disks like planets', 'They are made of crushed rocky planets', 'Only Jupiter has one orbiting it', 'They travel around the Sun every year'],
      ans: 0,
      explain: 'Even though planetary nebulae actually come from aging Sun-like stars shedding gas, their round colorful shells looked planet-like in early telescopes.'
    }
  }
];

const STARGAZE_CONSTELLATIONS = [
  {
    id: 'orion',
    name: 'Orion the Hunter',
    subtitle: 'Winter Giant · Equatorial',
    color: '#7dd3fc',
    centerAz: 192,
    centerEl: 41,
    raHours: 5.55,
    decDeg: 5.0,
    bestMonth: 1,
    linkedTarget: 'orion_nebula',
    story: 'Orion strides across the sky crowned by ruby red supergiant Betelgeuse and blazing blue-white Rigel. Right below his unmistakable three-star belt hangs his sword, hiding the glowing Orion Nebula star nursery.',
    stars: [
      { name: 'Betelgeuse', az: 183, el: 53, raHours: 5.92, decDeg: 7.4,  mag: 0.4, col: '#ff9e6d' },
      { name: 'Bellatrix',  az: 199, el: 51, raHours: 5.42, decDeg: 6.3,  mag: 1.6, col: '#bae6fd' },
      { name: 'Mintaka',    az: 196, el: 41, raHours: 5.53, decDeg: -0.3, mag: 2.2, col: '#e0f2fe' },
      { name: 'Alnilam',    az: 192, el: 40, raHours: 5.60, decDeg: -1.2, mag: 1.7, col: '#e0f2fe' },
      { name: 'Alnitak',    az: 188, el: 39, raHours: 5.68, decDeg: -1.9, mag: 1.8, col: '#bae6fd' },
      { name: 'Saiph',      az: 184, el: 28, raHours: 5.80, decDeg: -9.7, mag: 2.1, col: '#cfe8ff' },
      { name: 'Rigel',      az: 202, el: 27, raHours: 5.24, decDeg: -8.2, mag: 0.1, col: '#93c5fd' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 4], [4, 5], [2, 6], [5, 6]],
    traceOrder: [0, 1, 2, 3, 4, 5, 6]
  },
  {
    id: 'ursa_major',
    name: 'Big Dipper · Ursa Major',
    subtitle: 'Great Bear · Northern Guide',
    color: '#93c5fd',
    centerAz: 332,
    centerEl: 54,
    raHours: 11.90,
    decDeg: 56.0,
    bestMonth: 4,
    linkedTarget: 'whirlpool_galaxy',
    story: 'The seven bright stars of the Big Dipper trace the back and tail of Ursa Major, the Great Bear. For thousands of years travelers followed its front two pointer stars, Merak and Dubhe, straight toward the North Star.',
    stars: [
      { name: 'Dubhe',  az: 354, el: 59, raHours: 11.06, decDeg: 61.8, mag: 1.8, col: '#fed7aa' },
      { name: 'Merak',  az: 353, el: 48, raHours: 11.03, decDeg: 56.4, mag: 2.3, col: '#e0f2fe' },
      { name: 'Phecda', az: 340, el: 45, raHours: 11.90, decDeg: 53.7, mag: 2.4, col: '#e0f2fe' },
      { name: 'Megrez', az: 338, el: 55, raHours: 12.26, decDeg: 57.0, mag: 3.3, col: '#f8fafc' },
      { name: 'Alioth', az: 329, el: 59, raHours: 12.90, decDeg: 56.0, mag: 1.8, col: '#e0f2fe' },
      { name: 'Mizar',  az: 320, el: 63, raHours: 13.40, decDeg: 54.9, mag: 2.2, col: '#e0f2fe' },
      { name: 'Alkaid', az: 311, el: 57, raHours: 13.79, decDeg: 49.3, mag: 1.9, col: '#bae6fd' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
    traceOrder: [0, 1, 2, 3, 4, 5, 6]
  },
  {
    id: 'cassiopeia',
    name: 'Cassiopeia the Queen',
    subtitle: 'Celestial Crown · Circumpolar',
    color: '#c4b5fd',
    centerAz: 75,
    centerEl: 61,
    raHours: 1.00,
    decDeg: 60.0,
    bestMonth: 10,
    linkedTarget: 'andromeda',
    story: 'Cassiopeia sparkles as a crisp W-shaped crown turning high around the northern pole opposite the Big Dipper. The deeper point of her W acts like a bright arrow pointing down toward the Andromeda Galaxy.',
    stars: [
      { name: 'Caph',      az: 62, el: 66, raHours: 0.15, decDeg: 59.1, mag: 2.3, col: '#fef3c7' },
      { name: 'Schedar',   az: 68, el: 55, raHours: 0.68, decDeg: 56.5, mag: 2.2, col: '#fdba74' },
      { name: 'Gamma Cas', az: 75, el: 63, raHours: 0.95, decDeg: 60.7, mag: 2.1, col: '#bae6fd' },
      { name: 'Ruchbah',   az: 82, el: 54, raHours: 1.43, decDeg: 60.2, mag: 2.7, col: '#e0f2fe' },
      { name: 'Segin',     az: 89, el: 65, raHours: 1.91, decDeg: 63.7, mag: 3.3, col: '#93c5fd' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
    traceOrder: [0, 1, 2, 3, 4]
  },
  {
    id: 'scorpius',
    name: 'Scorpius the Scorpion',
    subtitle: 'Summer Hook · Galactic Core',
    color: '#fda4af',
    centerAz: 157,
    centerEl: 34,
    raHours: 16.90,
    decDeg: -28.0,
    bestMonth: 7,
    linkedTarget: 'milky_way_core',
    story: 'Scorpius curls gracefully beside the brightest band of our Milky Way, anchored by the pulsing crimson supergiant Antares. In Polynesian wayfinding traditions this sparkling curve is known as Maui’s giant fishhook.',
    stars: [
      { name: 'Acrab',    az: 171, el: 44, raHours: 16.09, decDeg: -19.8, mag: 2.6, col: '#bae6fd' },
      { name: 'Dschubba', az: 168, el: 39, raHours: 16.01, decDeg: -22.6, mag: 2.3, col: '#cfe8ff' },
      { name: 'Antares',  az: 161, el: 37, raHours: 16.49, decDeg: -26.4, mag: 0.9, col: '#ff7b54' },
      { name: 'Larawag',  az: 155, el: 30, raHours: 16.84, decDeg: -34.3, mag: 2.3, col: '#fdba74' },
      { name: 'Sargas',   az: 149, el: 23, raHours: 17.62, decDeg: -43.0, mag: 1.9, col: '#fef3c7' },
      { name: 'Shaula',   az: 144, el: 26, raHours: 17.56, decDeg: -37.1, mag: 1.6, col: '#bae6fd' },
      { name: 'Lesath',   az: 147, el: 31, raHours: 17.51, decDeg: -37.3, mag: 2.7, col: '#cfe8ff' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
    traceOrder: [0, 1, 2, 3, 4, 5, 6]
  },
  {
    id: 'cygnus',
    name: 'Cygnus the Northern Cross',
    subtitle: 'Soaring Swan · Milky Way',
    color: '#5eead4',
    centerAz: 33,
    centerEl: 56,
    raHours: 20.60,
    decDeg: 42.0,
    bestMonth: 9,
    linkedTarget: 'ring_nebula',
    story: 'Cygnus glides down the river of the Milky Way with wide outstretched wings, forming the famous Northern Cross. Its tail star Deneb is a luminous supergiant shining tens of thousands of times brighter than our Sun.',
    stars: [
      { name: 'Deneb',      az: 32, el: 71, raHours: 20.69, decDeg: 45.3, mag: 1.2, col: '#e0f2fe' },
      { name: 'Sadr',       az: 33, el: 57, raHours: 20.37, decDeg: 40.3, mag: 2.2, col: '#fef3c7' },
      { name: 'Albireo',    az: 35, el: 41, raHours: 19.51, decDeg: 28.0, mag: 3.0, col: '#fde68a' },
      { name: 'Gienah',     az: 44, el: 55, raHours: 20.77, decDeg: 34.0, mag: 2.5, col: '#fdba74' },
      { name: 'Fawaris',    az: 20, el: 59, raHours: 19.75, decDeg: 45.1, mag: 2.9, col: '#e0f2fe' },
      { name: 'Zeta Cygni', az: 51, el: 48, raHours: 21.22, decDeg: 30.2, mag: 3.2, col: '#fed7aa' }
    ],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4], [3, 5]],
    traceOrder: [0, 1, 2, 3, 5, 4]
  },
  {
    id: 'leo',
    name: 'Leo the Lion',
    subtitle: 'Spring Sovereign · Ecliptic',
    color: '#fde047',
    centerAz: 111,
    centerEl: 45,
    raHours: 10.70,
    decDeg: 15.0,
    bestMonth: 4,
    linkedTarget: 'sombrero_galaxy',
    story: 'Leo crouches majestically above the eastern sky, its curved mane shaped like a backwards question mark resting on bright blue-white Regulus. Look near the lion’s stride with a telescope to discover dozens of distant spiral galaxies.',
    stars: [
      { name: 'Adhafera', az: 121, el: 55, raHours: 10.28, decDeg: 23.4, mag: 3.4, col: '#fef9c3' },
      { name: 'Algieba',  az: 123, el: 47, raHours: 10.33, decDeg: 19.8, mag: 2.0, col: '#fdba74' },
      { name: 'Regulus',  az: 119, el: 35, raHours: 10.14, decDeg: 12.0, mag: 1.4, col: '#bae6fd' },
      { name: 'Chertan',  az: 105, el: 37, raHours: 11.24, decDeg: 15.4, mag: 3.3, col: '#f8fafc' },
      { name: 'Denebola', az: 96,  el: 43, raHours: 11.82, decDeg: 14.6, mag: 2.1, col: '#e0f2fe' },
      { name: 'Zosma',    az: 107, el: 49, raHours: 11.24, decDeg: 20.5, mag: 2.6, col: '#f1f5f9' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [5, 3]],
    traceOrder: [0, 1, 2, 3, 4, 5]
  },
  {
    id: 'taurus',
    name: 'Taurus the Bull',
    subtitle: 'Golden Eye · Hyades & Pleiades',
    color: '#fdba74',
    centerAz: 241,
    centerEl: 45,
    raHours: 4.60,
    decDeg: 18.0,
    bestMonth: 1,
    linkedTarget: 'pleiades',
    story: 'Taurus charges toward Orion with a bright V-shaped face formed by the nearby Hyades star cluster and fiery orange Aldebaran as his glowing eye. Perched right on the bull’s shoulder sparkles the blue Pleiades cluster.',
    stars: [
      { name: 'Elnath',       az: 253, el: 56, raHours: 5.44, decDeg: 28.6, mag: 1.7, col: '#bae6fd' },
      { name: 'Ain',          az: 242, el: 49, raHours: 4.48, decDeg: 19.2, mag: 3.5, col: '#fdba74' },
      { name: 'Hyadum',       az: 235, el: 43, raHours: 4.33, decDeg: 15.6, mag: 3.6, col: '#fef3c7' },
      { name: 'Aldebaran',    az: 243, el: 41, raHours: 4.60, decDeg: 16.5, mag: 0.9, col: '#ff965a' },
      { name: 'Zeta Tauri',   az: 255, el: 37, raHours: 5.63, decDeg: 21.1, mag: 3.0, col: '#cfe8ff' },
      { name: 'Lambda Tauri', az: 226, el: 37, raHours: 4.01, decDeg: 12.5, mag: 3.4, col: '#e0f2fe' }
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]],
    traceOrder: [0, 1, 2, 3, 4, 5]
  },
  {
    id: 'crux',
    name: 'Southern Cross · Crux',
    subtitle: 'Southern Beacon · Jewel Box',
    color: '#67e8f9',
    centerAz: 141,
    centerEl: 67,
    raHours: 12.45,
    decDeg: -60.0,
    bestMonth: 4,
    southernSky: true,
    linkedTarget: 'carina_nebula',
    story: 'Crux is the smallest of all eighty-eight official constellations, yet its four dazzling stars form the most iconic signpost of the southern hemisphere. Sailors extend its long spine across the sky to locate due south.',
    stars: [
      { name: 'Gacrux', az: 141, el: 75, raHours: 12.52, decDeg: -57.1, mag: 1.6, col: '#fda47e' },
      { name: 'Acrux',  az: 141, el: 58, raHours: 12.44, decDeg: -63.1, mag: 0.8, col: '#93c5fd' },
      { name: 'Mimosa', az: 149, el: 67, raHours: 12.80, decDeg: -59.7, mag: 1.2, col: '#bae6fd' },
      { name: 'Imai',   az: 133, el: 68, raHours: 12.25, decDeg: -58.7, mag: 2.8, col: '#e0f2fe' }
    ],
    edges: [[0, 1], [2, 3], [0, 2], [2, 1], [1, 3], [3, 0]],
    traceOrder: [0, 2, 1, 3]
  }
];

const STARGAZE_ISS_MEDIA = {
  id: 'iss_pass',
  name: 'International Space Station',
  shortName: 'ISS Pass',
  catalog: 'LEO · 420 km Altitude',
  category: 'Orbital Transit',
  color: '#fde047',
  photo: 'sky-media/photos/aurora_borealis.jpg',
  video: 'sky-media/videos/iss_aurora.mp4',
  altVideo: 'sky-media/videos/sun_flare.mp4',
  staticFallback: 'earth',
  distance: '420 km overhead',
  bestTool: 'Naked Eye',
  credit: 'NASA Johnson Space Center (ISS Earth View)',
  fact: 'You locked onto the International Space Station speeding overhead at 28,000 kilometers per hour! Astronauts aboard witness sixteen sunrises and sunsets every day while watching glowing green auroras ripple across Earth below.',
  trivia: {
    q: 'Roughly how long does it take the International Space Station to orbit Earth once?',
    choices: ['About 90 minutes', 'About 24 hours', 'About 7 days', 'About 30 days'],
    ans: 0,
    explain: 'Racing at nearly 8 kilometers every second, the space station circles Earth every 90 minutes, completing about 16 orbits per day.'
  }
};

const STARGAZE_NARRATION = {
  introFree: 'Welcome to the Earth Observatory meadow. Drag across the night sky, zoom with binoculars or your telescope, and tap any glowing wonder to inspect real NASA photographs and videos.',
  introHunt: 'Sky Hunt active! Follow the compass arrows and listen closely to the clue, then center the target inside your telescope crosshair to capture it.',
  introConstellations: 'Connect the Stars! Tap each pulsing star in order to trace classic constellations and unlock their sky stories.',
  introMeteors: 'Meteor Shower and Space Station Watch! Tap shooting stars as they streak overhead, and track the bright International Space Station whenever it glides across the sky.',
  huntCapture: 'Awesome capture! You locked right onto the target.',
  huntAllDone: 'Incredible stargazing! You captured every single wonder in the Sky Hunt!',
  constellationDone: 'Constellation complete! Look at it shining across the night sky.',
  issInbound: 'Heads up! The International Space Station is gliding overhead right now. Track its glowing beacon to capture a live view from orbit!',
  issCaptured: 'Amazing transit capture! Here is the view looking back at Earth and glowing auroras from orbit.',
  meteorStart: 'The Perseid meteor shower is peaking! Tap streaking shooting stars before they fade away.',
  meteorBolide: 'Whoa, a rare green fireball meteor! Bonus crystals earned!',
  meteorFinish: 'Spectacular meteor watch! Every glowing streak was a tiny pebble from a comet vaporizing high above Earth.',
  bortleDark: 'Dark Sky Reserve mode. The Milky Way and faint distant galaxies bloom into full view!',
  bortleCity: 'City skyglow active. Only the brightest planets, Moon, and boldest stars punch through light pollution.',
  allDiscovered: 'Congratulations, Master Astronomer! You discovered all eighteen wonders of Earth’s night sky!'
};

// Live Geocentric Planet & Moon Ephemeris (replaces frozen 2025 planet positions!)
// Dynamically solves real geocentric J2000 RA/Dec from window.ODYSSEY_CLOCK (with
// exact JPL Standish J2000 fallback) in the unified right-handed Ecliptic-Scene frame.
const _SG_PLANET_FALLBACK_EL = {
  mercury: { a: 0.387099, e: 0.205636, i: 7.00498, L0: 252.25032, n: 4.09233445, wbar:  77.45780, node:  48.33077 },
  venus:   { a: 0.723336, e: 0.006777, i: 3.39468, L0: 181.97910, n: 1.60213034, wbar: 131.60247, node:  76.67984 },
  earth:   { a: 1.000003, e: 0.016711, i: 0.00000, L0: 100.46457, n: 0.98560911, wbar: 102.93768, node:   0.00000 },
  mars:    { a: 1.523710, e: 0.093394, i: 1.84969, L0: 355.43300, n: 0.52403295, wbar: 336.06023, node:  49.55954 },
  jupiter: { a: 5.202887, e: 0.048386, i: 1.30440, L0:  34.39644, n: 0.08309121, wbar:  14.72848, node: 100.47391 },
  saturn:  { a: 9.536676, e: 0.053862, i: 2.48599, L0:  49.95424, n: 0.03345965, wbar:  92.59888, node: 113.66242 },
  uranus:  { a: 19.18916, e: 0.047257, i: 0.77264, L0: 313.23810, n: 0.01173129, wbar: 170.95428, node:  74.01693 },
  neptune: { a: 30.06992, e: 0.008590, i: 1.77004, L0: 304.88003, n: 0.00598106, wbar:  44.96476, node: 131.78423 }
};

function _sgSolveHelioEclSceneAU(bodyId, jd) {
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  if (clk && typeof clk.solvePlanetState === 'function') {
    try {
      const st = clk.solvePlanetState(bodyId, jd);
      if (st) {
        if (st.posEclScene && typeof st.posEclScene.x === 'number') {
          const r = st.rAU || Math.hypot(st.posEclScene.x, st.posEclScene.y || 0, st.posEclScene.z || 0) || 1;
          const len = Math.hypot(st.posEclScene.x, st.posEclScene.y || 0, st.posEclScene.z || 0) || 1;
          const sc = (Math.abs(len - r) > 0.05 && st.rAU > 0) ? (st.rAU / len) : 1;
          return { x: st.posEclScene.x * sc, y: (st.posEclScene.y || 0) * sc, z: st.posEclScene.z * sc };
        }
        if (typeof st.lon === 'number' && typeof st.rAU === 'number' && st.rAU > 0) {
          const lat = st.lat || 0, cl = Math.cos(lat);
          return { x: st.rAU * cl * Math.cos(st.lon), y: st.rAU * Math.sin(lat), z: -st.rAU * cl * Math.sin(st.lon) };
        }
      }
    } catch {}
  }
  const el = _SG_PLANET_FALLBACK_EL[bodyId];
  if (!el) return null;
  const d = jd - 2451545.0;
  const deg = Math.PI / 180;
  const tau = Math.PI * 2;
  let M = ((el.L0 + el.n * d - el.wbar) * deg + Math.PI) % tau;
  if (M < 0) M += tau;
  M -= Math.PI;
  let E = M + el.e * Math.sin(M);
  for (let k = 0; k < 6; k++) {
    E -= (E - el.e * Math.sin(E) - M) / (1 - el.e * Math.cos(E));
  }
  const v = 2 * Math.atan2(Math.sqrt(1 + el.e) * Math.sin(E * 0.5), Math.sqrt(1 - el.e) * Math.cos(E * 0.5));
  const r = el.a * (1 - el.e * Math.cos(E));
  const om = el.node * deg;
  const inc = el.i * deg;
  const u = (el.wbar - el.node) * deg + v;
  const xEcl = r * (Math.cos(om) * Math.cos(u) - Math.sin(om) * Math.sin(u) * Math.cos(inc));
  const yEcl = r * (Math.sin(om) * Math.cos(u) + Math.cos(om) * Math.sin(u) * Math.cos(inc));
  const zEcl = r * (Math.sin(u) * Math.sin(inc));
  // Unified right-handed Ecliptic-Scene: (xEcl, zEcl, -yEcl)
  return { x: xEcl, y: zEcl, z: -yEcl };
}

function STARGAZE_RESOLVE_PLANET_RADEC(planetId, utcMsOpt) {
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  const utcMs = (typeof utcMsOpt === 'number' && Number.isFinite(utcMsOpt))
    ? utcMsOpt
    : (clk && typeof clk.utcMs === 'number' ? clk.utcMs : Date.now());
  const jd = (clk && typeof clk.utcMsToJd === 'function')
    ? clk.utcMsToJd(utcMs)
    : (utcMs / 86400000.0 + 2440587.5);

  const id = String(planetId || '').toLowerCase();
  let gx = 0, gy = 0, gz = 0, distAU = 1;

  if (id === 'moon') {
    if (clk && typeof clk.moonEclipticPos === 'function') {
      try {
        const ms = clk.moonEclipticPos(jd);
        if (ms && typeof ms.lonRad === 'number' && typeof ms.latRad === 'number') {
          distAU = (ms.distKm || 384400) / 149597870.7;
          const cl = Math.cos(ms.latRad);
          gx = distAU * cl * Math.cos(ms.lonRad);
          gy = distAU * Math.sin(ms.latRad);
          gz = -distAU * cl * Math.sin(ms.lonRad);
        }
      } catch {}
    }
    if (gx === 0 && gy === 0 && gz === 0) {
      // Compact Meeus lunar ecliptic longitude + 5.145° inclination fallback
      const d = jd - 2451545.0;
      const deg = Math.PI / 180;
      const L = (218.316 + 13.176396 * d) * deg;
      const M = (134.963 + 13.064993 * d) * deg;
      const F = (93.272 + 13.229350 * d) * deg;
      const lon = L + 6.289 * deg * Math.sin(M);
      const lat = 5.128 * deg * Math.sin(F);
      distAU = 0.00257;
      gx = distAU * Math.cos(lat) * Math.cos(lon);
      gy = distAU * Math.sin(lat);
      gz = -distAU * Math.cos(lat) * Math.sin(lon);
    }
  } else {
    const pEarth = _sgSolveHelioEclSceneAU('earth', jd);
    const pBody = _sgSolveHelioEclSceneAU(id, jd);
    if (!pEarth || !pBody) return null;
    gx = pBody.x - pEarth.x;
    gy = pBody.y - pEarth.y;
    gz = pBody.z - pEarth.z;
    distAU = Math.hypot(gx, gy, gz) || 1;
  }

  let raHours, decDeg, raDeg;
  if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.eclSceneToRaDec === 'function') {
    const eq = window.TRUE_SKY.eclSceneToRaDec({ x: gx / distAU, y: gy / distAU, z: gz / distAU });
    raHours = eq.raHours;
    decDeg = eq.decDeg;
    raDeg = eq.raDeg;
  } else {
    const eps = 23.4392911 * (Math.PI / 180);
    const xEcl = gx / distAU, yEcl = -gz / distAU, zEcl = gy / distAU;
    const xEq = xEcl;
    const yEq = yEcl * Math.cos(eps) - zEcl * Math.sin(eps);
    const zEq = yEcl * Math.sin(eps) + zEcl * Math.cos(eps);
    let raRad = Math.atan2(yEq, xEq);
    if (raRad < 0) raRad += Math.PI * 2;
    raDeg = raRad * (180 / Math.PI);
    raHours = raDeg / 15.0;
    decDeg = Math.asin(Math.max(-1, Math.min(1, zEq))) * (180 / Math.PI);
  }

  // Optimal evening observing month (~22:00 local time culmination: Mar 21 LST ≈ 10h, +2h/month)
  const bestMonth = ((Math.round((raHours - 10.0) / 2.0) + 3 - 1) % 12 + 12) % 12 + 1;
  const constellation = (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.getConstellationAtRaDec === 'function')
    ? window.TRUE_SKY.getConstellationAtRaDec(raDeg, decDeg)
    : null;
  return { raHours, decDeg, raDeg, distAU, bestMonth, constellation };
}

if (typeof window !== 'undefined') {
  window.STARGAZE_RESOLVE_PLANET_RADEC = STARGAZE_RESOLVE_PLANET_RADEC;
}
