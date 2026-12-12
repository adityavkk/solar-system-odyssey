// ============================================================================
// 13b-v5-constellations.js — Hipparcos Constellations, Cultural Sky-Lore,
// Nearby Exoplanet Systems, Deep-Sky Wonders, Live Sky Overlay & 3D Depth Lab
// ============================================================================

const CONSTELLATIONS = [
  { id: 'orion', name: 'Orion', subtitle: 'The Hunter', hemisphere: 'Equatorial', season: 'Winter', color: 0x7ec8ff,
    stars: [
      { name: 'Betelgeuse', ra: 5.9195, dec:  7.407, mag: 0.45, ly:  548, spec: 'M1-2 Ia', color: 0xffa466 },
      { name: 'Rigel',      ra: 5.2423, dec: -8.202, mag: 0.13, ly:  863, spec: 'B8 Ia',   color: 0xa8ccff },
      { name: 'Bellatrix',  ra: 5.4189, dec:  6.350, mag: 1.64, ly:  250, spec: 'B2 III',  color: 0xb2d2ff },
      { name: 'Mintaka',    ra: 5.5334, dec: -0.299, mag: 2.23, ly: 1200, spec: 'O9.5 II', color: 0x9cc4ff },
      { name: 'Alnilam',    ra: 5.6036, dec: -1.202, mag: 1.69, ly: 2000, spec: 'B0 Ia',   color: 0x9ec6ff },
      { name: 'Alnitak',    ra: 5.6793, dec: -1.943, mag: 1.77, ly: 1260, spec: 'O9.7 Ib', color: 0x99c2ff },
      { name: 'Saiph',      ra: 5.7959, dec: -9.670, mag: 2.09, ly:  650, spec: 'B0.5 Ia', color: 0xa6cbff } ],
    edges: [[0,2],[2,3],[0,5],[3,4],[4,5],[3,1],[5,6],[1,6]],
    lore: {
      greek: 'Orion, the giant hunter striding across the winter sky with his three-star belt, forever facing Taurus.',
      indian: 'Mrigashirsha Nakshatra sees the sacred celestial deer (Mriga), with the three belt stars forming an arrow.',
      polynesian: 'He Hei (Cat\'s Cradle) in Hawai\'i; the bright belt stars (Na Kao) served as equatorial darts for voyagers.',
      indigenous: 'Lakota Tayamni traces the spine (Belt) and ribs (outer corners) of the sacred celestial bison returning with spring.' },
    depthLesson: 'Center belt star Alnilam (2,000 ly) is 8x farther away than shoulder star Bellatrix (250 ly), even though both appear painted on one flat sky!' },
  { id: 'ursa_major', name: 'Ursa Major', subtitle: 'Big Dipper', hemisphere: 'Northern', season: 'Spring', color: 0x90d5ff,
    stars: [
      { name: 'Dubhe',  ra: 11.0621, dec: 61.751, mag: 1.79, ly: 123, spec: 'K0 III', color: 0xffd29e },
      { name: 'Merak',  ra: 11.0307, dec: 56.382, mag: 2.37, ly:  79, spec: 'A1 V',   color: 0xe6f0ff },
      { name: 'Phecda', ra: 11.8972, dec: 53.695, mag: 2.44, ly:  83, spec: 'A0 Ve',  color: 0xe2edff },
      { name: 'Megrez', ra: 12.2570, dec: 57.033, mag: 3.31, ly:  81, spec: 'A3 V',   color: 0xf0f4ff },
      { name: 'Alioth', ra: 12.9005, dec: 55.960, mag: 1.77, ly:  83, spec: 'A1 III', color: 0xe8f1ff },
      { name: 'Mizar',  ra: 13.3988, dec: 54.925, mag: 2.23, ly:  78, spec: 'A2 V',   color: 0xeef3ff },
      { name: 'Alkaid', ra: 13.7923, dec: 49.313, mag: 1.86, ly: 104, spec: 'B3 V',   color: 0xb6d4ff } ],
    edges: [[0,1],[1,2],[2,3],[3,0],[3,4],[4,5],[5,6]],
    lore: {
      greek: 'Callisto, transformed into the Great Bear near the North Star, endlessly circling without dipping into the sea.',
      indian: 'Saptarishi — the Seven Great Sages of Vedic tradition, steadily orbiting the pole star Dhruva.',
      polynesian: 'Na Hiku ("The Seven") in Hawai\'i — a northern compass asterism guiding deep-ocean double-hulled canoes.',
      indigenous: 'Haudenosaunee and Mi\'kmaq tell of the Great Bear (bowl) chased across the seasons by three bird-hunters (handle).' },
    depthLesson: 'The five middle stars really travel together around 80 ly away, while end stars Dubhe (123 ly) and Alkaid (104 ly) sit farther back and drift the opposite way!' },
  { id: 'cassiopeia', name: 'Cassiopeia', subtitle: 'The Queen', hemisphere: 'Northern', season: 'Autumn', color: 0xb9b0ff,
    stars: [
      { name: 'Caph',      ra: 0.1529, dec: 59.150, mag: 2.27, ly:  55, spec: 'F2 III',   color: 0xfff5dc },
      { name: 'Schedar',   ra: 0.6751, dec: 56.537, mag: 2.23, ly: 228, spec: 'K0 IIIa',  color: 0xffcfa0 },
      { name: 'Gamma Cas', ra: 0.9451, dec: 60.717, mag: 2.47, ly: 550, spec: 'B0.5 IVe', color: 0xa6cbff },
      { name: 'Ruchbah',   ra: 1.4303, dec: 60.235, mag: 2.68, ly:  99, spec: 'A5 IV',    color: 0xeef3ff },
      { name: 'Segin',     ra: 1.9066, dec: 63.670, mag: 3.38, ly: 440, spec: 'B3 III',   color: 0xb6d4ff } ],
    edges: [[0,1],[1,2],[2,3],[3,4]],
    lore: {
      greek: 'Queen Cassiopeia seated on her starry throne opposite the Big Dipper, hanging upside-down half the year in humility.',
      indian: 'Sharmishtha — the royal heroine of the Puranas, her bright zigzag riding high along the autumn Milky Way.',
      polynesian: '\'Iwakeli\'i in Hawai\'i — the wide-winged frigatebird gliding smoothly across the northern sky.',
      indigenous: 'Navajo Nahookos Ba\'aadii ("Revolving Female"), orbiting the central hearth-fire of Polaris opposite the Big Dipper.' },
    depthLesson: 'The crisp "W" is pure perspective: center star Gamma Cas (550 ly) lies 10x deeper in space than Caph (55 ly)!' },
  { id: 'scorpius', name: 'Scorpius', subtitle: 'The Scorpion', hemisphere: 'Southern', season: 'Summer', color: 0xff9d7a,
    stars: [
      { name: 'Graffias', ra: 16.0906, dec: -19.805, mag: 2.62, ly: 400, spec: 'B1 V',     color: 0xa6cbff },
      { name: 'Dschubba', ra: 16.0056, dec: -22.622, mag: 2.32, ly: 440, spec: 'B0.3 IV',  color: 0xa2c8ff },
      { name: 'Antares',  ra: 16.4901, dec: -26.432, mag: 0.96, ly: 550, spec: 'M1.5 Iab', color: 0xff8a5b },
      { name: 'Larawag',  ra: 16.8361, dec: -34.293, mag: 2.29, ly:  64, spec: 'K1 III',   color: 0xffc78e },
      { name: 'Sargas',   ra: 17.6219, dec: -42.998, mag: 1.87, ly: 270, spec: 'F1 II',    color: 0xfff3d4 },
      { name: 'Shaula',   ra: 17.5601, dec: -37.104, mag: 1.63, ly: 570, spec: 'B1.5 IV',  color: 0xa4c9ff } ],
    edges: [[0,2],[1,2],[2,3],[3,4],[4,5]],
    lore: {
      greek: 'The giant Scorpion placed across the sky from Orion so the ancient rivals never share the night together.',
      indian: 'Vrishchika and Jyeshtha ("the eldest") — crimson Antares shines as the royal jewel of the storm-king Indra.',
      polynesian: 'Maui\'s Fishhook (Manaiakalani / Te Matau a Maui) — the enchanted hook that pulled Pacific islands from the sea.',
      indigenous: 'Wardaman people of northern Australia named Larawag ("signal star") along this curve to time ceremonial gatherings.' },
    depthLesson: 'Larawag (64 ly) is a close solar neighbor nearly 9x nearer to Earth than Antares (550 ly) and stinger Shaula (570 ly) flanking it!' },
  { id: 'crux', name: 'Crux', subtitle: 'Southern Cross', hemisphere: 'Southern', season: 'Autumn', color: 0x76e8d8,
    stars: [
      { name: 'Acrux',  ra: 12.4433, dec: -63.099, mag: 0.76, ly: 320, spec: 'B0.5 IV',  color: 0xa2c8ff },
      { name: 'Mimosa', ra: 12.7954, dec: -59.689, mag: 1.25, ly: 280, spec: 'B0.5 III', color: 0xa4caff },
      { name: 'Gacrux', ra: 12.5194, dec: -57.113, mag: 1.64, ly:  89, spec: 'M3.5 III', color: 0xffa46a },
      { name: 'Imai',   ra: 12.2524, dec: -58.749, mag: 2.79, ly: 345, spec: 'B2 IV',    color: 0xadcfff } ],
    edges: [[0,2],[1,3]],
    lore: {
      greek: 'Counted by Ptolemy among the hind legs of Centaurus before Earth\'s slow axial wobble hid it southward.',
      indian: 'Trishanku — the legendary king suspended in his own bright southern star-heaven between Earth and the skies.',
      polynesian: 'Te Punga ("The Anchor") in Maori tradition, anchoring the sky-canoe Tamarereti and pointing straight south.',
      indigenous: 'Inca Chakana (sacred bridge of four directions); its western star Imai carries the Mursi people\'s name from Ethiopia.' },
    depthLesson: 'Ruby-orange top star Gacrux (89 ly) sits in the foreground while the three blue-white points glow 3x to 4x deeper at 280-345 ly!' },
  { id: 'cygnus', name: 'Cygnus', subtitle: 'Northern Cross', hemisphere: 'Northern', season: 'Summer', color: 0x8ad0ff,
    stars: [
      { name: 'Deneb',   ra: 20.6905, dec: 45.280, mag: 1.25, ly: 2600, spec: 'A2 Ia',    color: 0xe6f0ff },
      { name: 'Sadr',    ra: 20.3705, dec: 40.257, mag: 2.23, ly: 1800, spec: 'F8 Ib',    color: 0xfff3cf },
      { name: 'Gienah',  ra: 20.7702, dec: 33.970, mag: 2.48, ly:   73, spec: 'K0 III',   color: 0xffcfa0 },
      { name: 'Albireo', ra: 19.5120, dec: 27.960, mag: 3.05, ly:  430, spec: 'K3 II',    color: 0xffc478 },
      { name: 'Fawaris', ra: 19.7496, dec: 45.131, mag: 2.87, ly:  165, spec: 'B9.5 III', color: 0xdcebff } ],
    edges: [[0,1],[1,3],[4,1],[1,2]],
    lore: {
      greek: 'A luminous white swan soaring down the Milky Way river, linked to the mythic musician Orpheus beside his lyre.',
      indian: 'Hamsa — the celestial swan gliding along Akash Ganga (the sky-river), a classic symbol of clarity and wisdom.',
      polynesian: 'Pacific voyagers tracked this northern cross alongside Vega and Altair as a great seabird guiding high-latitude runs.',
      indigenous: 'Ojibwe sky-lore sees Ajijaak (the Crane) flying down the Spirit Road (Milky Way) as summer fades to autumn.' },
    depthLesson: 'Deneb (2,600 ly) is over 35x farther away than wingtip star Gienah (73 ly) — it only rivals it because it shines ~200,000x brighter than our Sun!' },
  { id: 'leo', name: 'Leo', subtitle: 'The Lion', hemisphere: 'Northern', season: 'Spring', color: 0xffd27a,
    stars: [
      { name: 'Regulus',  ra: 10.1395, dec: 11.967, mag: 1.36, ly:  79, spec: 'B8 IVn', color: 0xc2dcff },
      { name: 'Denebola', ra: 11.8177, dec: 14.572, mag: 2.14, ly:  36, spec: 'A3 Va',  color: 0xeef3ff },
      { name: 'Algieba',  ra: 10.3329, dec: 19.842, mag: 2.01, ly: 130, spec: 'K1 III', color: 0xffcf94 },
      { name: 'Zosma',    ra: 11.2351, dec: 20.524, mag: 2.56, ly:  58, spec: 'A4 V',   color: 0xf2f5ff },
      { name: 'Chertan',  ra: 11.2373, dec: 15.430, mag: 3.33, ly: 165, spec: 'A2 V',   color: 0xebf2ff },
      { name: 'Rasalas',  ra:  9.8794, dec: 26.007, mag: 3.88, ly: 125, spec: 'K2 III', color: 0xffc688 } ],
    edges: [[5,2],[2,0],[2,3],[0,4],[3,4],[3,1],[4,1]],
    lore: {
      greek: 'The invulnerable Nemean Lion bested by Heracles in his first labor, honored forever as monarch of the spring night.',
      indian: 'Simha (the Lion) and Magha ("the mighty") — Regulus sits as the sparkling throne-star of ancient kings and ancestors.',
      polynesian: 'Equatorial wayfinders watched Regulus and Denebola rise ahead of Arcturus (Hokule\'a) to time spring trade-wind runs.',
      indigenous: 'Ojibwe storytellers trace Mishibizhiw (the Great Lynx / Curly Tail) across these stars, rising as lake ice softens.' },
    depthLesson: 'Tail star Denebola (36 ly) is 4.6x closer to Earth than hip star Chertan (165 ly), right beside it in the lion\'s hindquarters!' }
];

const EXOPLANET_SYSTEMS = [
  { id: 'proxima', name: 'Alpha / Proxima Centauri', distLy: 4.24, spectral: 'M5.5Ve', tempK: 3042, radiusSun: 0.15,
    color: 0xff6e38, glowCol: 0xff9c48, flaring: true, galacticPos: [10, -1.5, 8],
    summary: 'Our closest stellar neighbor — a flaring red dwarf with a rocky habitable-zone world.',
    facts: ['Even at 4.24 ly away, Voyager 1 would need over 70,000 years to reach it.', 'Huge magnetic superflares can abruptly brighten Proxima in minutes.', 'Orbits the bright twin stars Alpha Centauri A & B far in the distance.'],
    planets: [
      { name: 'Proxima d', r: 0.92, dist: 16.7, speed: 1.18, color: 0xb05d42, accent: 0xff8c48, habitable: false, hot: true,  desc: 'Tiny scorching sub-Earth racing around Proxima every 5.1 days.', fact: 'Proxima d is a tiny scorching world with a quarter of Earth\'s mass, zipping around its star every 5 days.' },
      { name: 'Proxima b', r: 1.55, dist: 27.9, speed: 0.62, color: 0x8d6e58, accent: 0x4b8aa6, habitable: true,  hot: false, desc: 'Nearest habitable-zone exoplanet — tidally locked with an 11.2-day year.', fact: 'Proxima b is our closest habitable-zone exoplanet, tidally locked so one side always faces its red star.' } ] },
  { id: 'trappist1', name: 'TRAPPIST-1', distLy: 40.7, spectral: 'M8V', tempK: 2566, radiusSun: 0.12,
    color: 0xff5232, glowCol: 0xff7f50, galacticPos: [-22, -4.5, 16],
    summary: 'An ultra-cool dwarf star circled by seven Earth-sized worlds — three in the habitable zone!',
    facts: ['All 7 orbits would fit easily inside Mercury\'s orbit around our Sun.', 'From planet e, neighboring worlds appear larger in the sky than our full Moon!', 'Their orbits lock in a musical resonance chain, gently tugging each other in rhythm.'],
    planets: [
      { name: 'TRAPPIST-1 b', r: 1.19, dist: 14.0, speed: 1.48, color: 0x9b4d38, accent: 0xff7e47, habitable: false, hot: true,  desc: 'Airless dark lava-rock inner world (1.5-day orbit).', fact: 'TRAPPIST-1 b is a dark, scorching rocky world that completes a full year in just 36 hours.' },
      { name: 'TRAPPIST-1 c', r: 1.15, dist: 18.2, speed: 1.12, color: 0xb8845a, accent: 0x7b563c, habitable: false, hot: true,  desc: 'Dense warm rocky planet observed by JWST.', fact: 'TRAPPIST-1 c is a dense rocky world studied by the James Webb Space Telescope for signs of air.' },
      { name: 'TRAPPIST-1 d', r: 0.92, dist: 22.9, speed: 0.84, color: 0xc89a6c, accent: 0x5c7c8a, habitable: false, hot: true,  desc: 'Compact twilight world grazing the inner habitable edge.', fact: 'TRAPPIST-1 d sits right on the warm inner edge of the habitable zone, with a 4-day year.' },
      { name: 'TRAPPIST-1 e', r: 1.06, dist: 28.3, speed: 0.62, color: 0x3b7ea1, accent: 0x67b39e, habitable: true,  hot: false, desc: 'Iron-core habitable-zone world — prime liquid-water candidate.', fact: 'TRAPPIST-1 e is an Earth-sized habitable-zone world where neighboring planets loom larger than our full Moon.' },
      { name: 'TRAPPIST-1 f', r: 1.14, dist: 34.2, speed: 0.47, color: 0x5d8eb0, accent: 0xcbe5f5, habitable: true,  hot: false, desc: 'Cool water-rich world in the central habitable zone.', fact: 'TRAPPIST-1 f is a cool, possibly ocean-rich planet orbiting in the heart of the habitable zone.' },
      { name: 'TRAPPIST-1 g', r: 1.22, dist: 40.5, speed: 0.36, color: 0x7192aa, accent: 0xbad4e8, habitable: true,  hot: false, desc: 'Largest planet in the system, orbiting the outer temperate zone.', fact: 'TRAPPIST-1 g is the largest of the seven siblings, cruising along the outer temperate edge.' },
      { name: 'TRAPPIST-1 h', r: 0.89, dist: 47.7, speed: 0.27, color: 0x8ea6be, accent: 0xdbe9f6, habitable: false, hot: false, desc: 'Frozen snowball world completing a year every 18.8 days.', fact: 'TRAPPIST-1 h is an icy outer world that still finishes its orbit in less than 19 Earth days.' } ] },
  { id: 'sirius', name: 'Sirius A & B', distLy: 8.6, spectral: 'A1V + DA2', tempK: 9940, radiusSun: 1.71,
    color: 0xd8ecff, glowCol: 0x7cbcff, galacticPos: [-12, -2.5, -14],
    summary: 'Earth\'s brightest night star — a blazing blue-white giant orbited by dense white dwarf Sirius B.',
    facts: ['Sirius A shines 25x brighter than our Sun just 8.6 light-years away.', 'One teaspoon of Sirius B\'s white-dwarf matter would weigh as much as an SUV!', 'Sirius B is the exposed 25,000 K core of an ancient star that shed its outer layers.'],
    planets: [ { name: 'Sirius B', r: 0.78, dist: 34.9, speed: 0.38, color: 0xf4f9ff, accent: 0x8ccaff, habitable: false, hot: true, isWhiteDwarf: true, desc: 'Earth-sized ultra-dense white dwarf packing our Sun\'s mass.', fact: 'Sirius B is a tiny Earth-sized white dwarf so dense that one teaspoon of it weighs as much as an SUV!' } ] },
  { id: 'betelgeuse', name: 'Betelgeuse', distLy: 548, spectral: 'M1-2 Ia-ab', tempK: 3600, radiusSun: 764,
    color: 0xff6229, glowCol: 0xff9b54, compareSunOrbit: true, galacticPos: [-38, -5.0, -34],
    summary: 'Orion\'s colossal red supergiant — 764x wider than our Sun and big enough to swallow Mars\'s orbit!',
    facts: ['Placed at our Sun\'s spot, Betelgeuse would swallow Mercury, Venus, Earth, and Mars!', 'Boiling convection cells bigger than Earth\'s orbit churn across its glowing surface.', 'Expected to erupt as a dazzling supernova within roughly the next 100,000 years.'],
    planets: [] },
  { id: 'pegasi51', name: '51 Pegasi', distLy: 50.6, spectral: 'G2IV', tempK: 5793, radiusSun: 1.24,
    color: 0xffe49e, glowCol: 0xffbf5e, galacticPos: [26, -6.5, -18],
    summary: 'Home to 51 Pegasi b — the first exoplanet ever discovered around a Sun-like star (1995)!',
    facts: ['Its Nobel Prize-winning discovery proved giant planets can migrate right next to their stars.', 'Orbits 20x closer to 51 Pegasi than Earth orbits the Sun.', 'Whipped by ~1,000 C winds across its permanent sunlit face.'],
    planets: [ { name: '51 Pegasi b (Dimidium)', r: 3.05, dist: 19.3, speed: 1.28, color: 0xd47842, accent: 0xffb86c, habitable: false, hot: true, desc: 'Scorching Hot Jupiter completing one year in just 4.2 Earth days!', fact: '51 Pegasi b was the first exoplanet found around a Sun-like star, blazing around it every 4.2 days.' } ] },
  { id: 'kepler186', name: 'Kepler-186', distLy: 582, spectral: 'M1V', tempK: 3755, radiusSun: 0.52,
    color: 0xff844d, glowCol: 0xffad6e, galacticPos: [36, 7.5, 22],
    summary: 'A Cygnus red dwarf with five rocky worlds, crowned by Earth-sized habitable-zone Kepler-186f.',
    facts: ['Kepler-186f receives about one-third Earth\'s sunlight — like a perpetual rich sunset.', 'Under reddish light, any plant life on 186f might evolve crimson or amber leaves!', 'Four inner siblings orbit tightly inside a warm corridor near the star.'],
    planets: [
      { name: 'Kepler-186 b', r: 1.02, dist: 14.4, speed: 1.35, color: 0xa2543d, accent: 0xff8955, habitable: false, hot: true,  desc: 'Blistering inner rocky world (3.9-day orbit).', fact: 'Kepler-186 b is the innermost rocky sibling, racing around its red star in under 4 days.' },
      { name: 'Kepler-186 c', r: 1.12, dist: 19.3, speed: 0.98, color: 0xb67252, accent: 0x7c4a38, habitable: false, hot: true,  desc: 'Warm super-Earth circling every 7.3 days.', fact: 'Kepler-186 c is a warm rocky world just slightly larger than Earth with a 7-day year.' },
      { name: 'Kepler-186 d', r: 1.25, dist: 25.2, speed: 0.72, color: 0xbe8d6b, accent: 0x87624c, habitable: false, hot: true,  desc: 'Largest inner rocky planet (13.3-day year).', fact: 'Kepler-186 d is the biggest of the four hot inner worlds orbiting Kepler-186.' },
      { name: 'Kepler-186 e', r: 1.14, dist: 31.5, speed: 0.54, color: 0xa68978, accent: 0x6f5e56, habitable: false, hot: false, desc: 'Dusty transitional world inside the temperate belt.', fact: 'Kepler-186 e orbits in 22 days, bridging the hot inner worlds and the cool outer zone.' },
      { name: 'Kepler-186 f', r: 1.09, dist: 44.6, speed: 0.32, color: 0x9b5a4e, accent: 0x4d8999, habitable: true,  hot: false, desc: 'First validated Earth-sized world in a distant habitable zone.', fact: 'Kepler-186 f was the first Earth-sized planet discovered in another star\'s habitable zone!' } ] },
  { id: 'tau_ceti', name: 'Tau Ceti', distLy: 11.9, spectral: 'G8V', tempK: 5344, radiusSun: 0.79, starR: 5.22,
    color: 0xffd27a, glowCol: 0xffb347, galacticPos: [16, -9.5, 14],
    debrisBelt: { rIn: 49.1, rOut: 66.4, count: 1400, colorA: 0xe2bd82, colorB: 0xa2bcd6, thick: 1.15, opacity: 0.56, label: 'Debris Belt' },
    summary: 'A nearby warm golden Sun-like star ringed by a vast glowing debris disk — 10x dustier than our Kuiper Belt!',
    facts: ['Just 11.9 light-years away in Cetus, Tau Ceti is the closest single Sun-like G-type star to Earth.', 'Its shimmering outer debris belt holds roughly 10 times more rocky dust and comets than our Solar System.', 'Four candidate super-Earths orbit inside the belt, with planets e and f bracketing the habitable zone.'],
    planets: [
      { name: 'Tau Ceti g', r: 1.29, dist: 16.7, speed: 1.24, color: 0xb86d46, accent: 0xff9f54, habitable: false, hot: true,  desc: 'Hot inner super-Earth whipping around Tau Ceti every 20 days.', fact: 'Tau Ceti g is a scorching inner super-Earth that finishes a full year in only 20 Earth days.' },
      { name: 'Tau Ceti h', r: 1.35, dist: 23.8, speed: 0.86, color: 0xc49468, accent: 0xf0be82, habitable: false, hot: true,  desc: 'Warm rocky super-Earth completing an orbit every 49 days.', fact: 'Tau Ceti h is a sunlit rocky super-Earth orbiting inside the warm edge of Tau Ceti\'s system.' },
      { name: 'Tau Ceti e', r: 1.68, dist: 32.4, speed: 0.54, color: 0x428aa6, accent: 0x67e0bc, habitable: true,  hot: false, desc: 'Warm habitable-zone super-Earth with a 163-day year.', fact: 'Tau Ceti e is a warm super-Earth on the sunny inner edge of the habitable zone, orbiting every 163 days.' },
      { name: 'Tau Ceti f', r: 1.72, dist: 41.4, speed: 0.34, color: 0x5c8fb8, accent: 0x9cd8f4, habitable: true,  hot: false, desc: 'Cool outer habitable-zone super-Earth (636-day orbit).', fact: 'Tau Ceti f cruises along the cool outer habitable zone just inside Tau Ceti\'s giant glowing debris belt!' } ] },
  { id: 'k2_18', name: 'K2-18 (Hycean)', distLy: 124, spectral: 'M2.8V', tempK: 3457, radiusSun: 0.44, starR: 4.5,
    color: 0xff5442, glowCol: 0xff8262, galacticPos: [-28, 12.0, -24],
    summary: 'A ruby red dwarf hosting K2-18 b — a famous JWST "Hycean" ocean-world candidate under a hydrogen sky!',
    facts: ['Located 124 light-years away in Leo, K2-18 is a cool ruby-red M-dwarf star.', 'The James Webb Space Telescope detected methane and carbon dioxide in K2-18 b\'s hydrogen-rich air!', 'Astronomers call K2-18 b a possible "Hycean" world — short for Hydrogen atmosphere + global Ocean.'],
    planets: [
      { name: 'K2-18 c', r: 1.81, dist: 18.9, speed: 1.16, color: 0x8e5c78, accent: 0xf08ea4, habitable: false, hot: true,  desc: 'Hot inner sub-Neptune racing around K2-18 every 9 days.', fact: 'K2-18 c is a hot inner sub-Neptune orbiting nearly three times closer to the star than K2-18 b.' },
      { name: 'K2-18 b', r: 2.31, dist: 33.3, speed: 0.56, color: 0x124fa8, accent: 0x38bdf8, habitable: true,  hot: false, isHycean: true, desc: 'JWST Hycean ocean-world candidate — deep-sapphire global haze (33-day year).', fact: 'K2-18 b is a famous 2.6-Earth-wide Hycean candidate where JWST spotted methane and CO2 above a possible deep ocean!' } ] },
  { id: 'hr_8799', name: 'HR 8799', distLy: 133, spectral: 'A5V', tempK: 7400, radiusSun: 1.44, starR: 5.94,
    color: 0xdceeff, glowCol: 0x8ac8ff, galacticPos: [32, -14.0, -32],
    debrisBelt: { rIn: 60.3, rOut: 81.5, count: 1600, colorA: 0x94d4ff, colorB: 0xe2f2ff, thick: 1.45, opacity: 0.54, label: 'Icy Halo' },
    summary: 'A blazing young blue-white star with four directly-imaged glowing super-Jupiters and an outer icy debris halo!',
    facts: ['First multi-planet system ever directly photographed in real time-lapse telescope movies!', 'Only ~30 million years old — its newborn super-Jupiters still glow warmly from leftover formation heat.', 'Encircled by a wide icy Kuiper-like debris halo carved by the outermost giant planet.'],
    planets: [
      { name: 'HR 8799 e', r: 2.34, dist: 22.1, speed: 0.88, color: 0xc96236, accent: 0xffaa58, habitable: false, hot: true,  isYoungGiant: true, desc: 'Innermost glowing young super-Jupiter swept by stormy iron-silicate clouds.', fact: 'HR 8799 e is a stormy young super-Jupiter about 7 times Jupiter\'s mass, glowing red-hot from birth heat!' },
      { name: 'HR 8799 d', r: 2.47, dist: 31.5, speed: 0.60, color: 0xb85c3c, accent: 0xff9854, habitable: false, hot: true,  isYoungGiant: true, desc: 'Massive directly-imaged super-Jupiter orbiting in ~100 Earth years.', fact: 'HR 8799 d was caught on camera drifting across space in a 12-year telescope time-lapse movie.' },
      { name: 'HR 8799 c', r: 2.41, dist: 41.9, speed: 0.41, color: 0xa0684c, accent: 0xf4aa70, habitable: false, hot: true,  isYoungGiant: true, desc: 'Warm giant planet with water vapor and carbon monoxide in its clouds.', fact: 'Spectrographs revealed clear fingerprints of water vapor swirling inside HR 8799 c\'s glowing atmosphere!' },
      { name: 'HR 8799 b', r: 2.18, dist: 52.6, speed: 0.28, color: 0x7a6a84, accent: 0x9ec8fa, habitable: false, hot: false, isYoungGiant: true, desc: 'Outermost super-Jupiter sculpting the inner edge of the icy debris halo.', fact: 'HR 8799 b orbits ~68 AU out, taking over 450 years per lap right beside an enormous icy debris halo.' } ] },
  { id: 'psr_b1257', name: 'Lich Pulsar', distLy: 2300, spectral: 'PSR', tempK: 28000, radiusSun: 0.00002, starR: 2.68,
    color: 0xc4a8ff, glowCol: 0x62e6ff, isPulsar: true, galacticPos: [-44, 18.0, 26],
    summary: 'A spinning violet-cyan neutron star orbited by the very first exoplanets ever discovered (1992)!',
    facts: ['Confirmed in 1992, Lich\'s worlds were the very first exoplanets ever discovered outside our Solar System!', 'This city-sized dead star spins 161 times every single second, sweeping twin radiation beams across space.', 'Its three planets carry eerie folklore names: Draugr, Poltergeist, and Phobetor.'],
    planets: [
      { name: 'Draugr',      r: 0.78, dist: 17.6, speed: 1.28, color: 0x7c6a98, accent: 0xb794ff, habitable: false, hot: true,  desc: 'Tiniest known exoplanet — only about twice the mass of Earth\'s Moon!', fact: 'Draugr is one of the lowest-mass exoplanets ever measured, weighing just twice as much as our Moon!' },
      { name: 'Poltergeist', r: 1.75, dist: 28.8, speed: 0.68, color: 0x567ba8, accent: 0x67e8f9, habitable: false, hot: false, desc: 'First-ever confirmed exoplanet (4.3 Earth masses), bathed in ghostly auroras.', fact: 'Poltergeist was co-discovered in 1992 by timing tiny wobbles in the Lich Pulsar\'s radio flashes!' },
      { name: 'Phobetor',    r: 1.68, dist: 39.6, speed: 0.46, color: 0x4c6896, accent: 0xc084fc, habitable: false, hot: false, desc: 'Outer pulsar super-Earth (3.9 Earth masses) dancing in resonance with Poltergeist.', fact: 'Phobetor orbits every 98 days, gently tugging its sibling Poltergeist under endless pulsar radiation.' } ] },
  { id: 'barnards', name: 'Barnard\'s Star', distLy: 5.96, spectral: 'M4V', tempK: 3134, radiusSun: 0.19, starR: 4.35,
    color: 0xff5a36, glowCol: 0xff9a52, galacticPos: [14, 3.2, -16],
    summary: 'Our closest single stellar neighbor — an ancient ruby-amber M4V red dwarf circled by close-in rocky world Barnard b!',
    facts: ['Just 5.96 light-years away in Ophiuchus, Barnard\'s Star is the nearest solitary star to our Sun.', 'In 2024, ESO\'s Very Large Telescope confirmed Barnard b — a sub-Earth rocky planet racing around the star every 3.15 days!', 'Barnard\'s Star speeds across Earth\'s sky faster than any other star, shifting a full Moon\'s width every 180 years.'],
    planets: [
      { name: 'Barnard b', r: 1.05, dist: 16.2, speed: 1.38, color: 0xb0533c, accent: 0xff9452, habitable: false, hot: true, desc: 'Sub-Earth rocky world confirmed by ESO VLT in 2024 (3.15-day orbit).', fact: 'Barnard b is a scorching rocky world about half the mass of Venus, confirmed by ESO\'s Very Large Telescope in 2024!' },
      { name: 'Barnard c', r: 1.18, dist: 24.4, speed: 0.94, color: 0x9c6e58, accent: 0xf4b078, habitable: false, hot: true, desc: 'Warm ember-lit rocky sibling orbiting just outside Barnard b every 4.1 days.', fact: 'Barnard c is a compact rocky sibling world racing tightly around Barnard\'s Star under a glowing ruby-amber sky.' } ] },
  { id: 'eps_eri', name: 'Epsilon Eridani', distLy: 10.5, spectral: 'K2V', tempK: 5084, radiusSun: 0.74, starR: 5.10,
    color: 0xffb854, glowCol: 0xffd27a, galacticPos: [18, -7.2, 22],
    debrisBelt: { rIn: 46.5, rOut: 65.0, count: 1500, colorA: 0x8ad4ff, colorB: 0xe6f4ff, thick: 1.35, opacity: 0.58, label: 'Icy Debris Belt' },
    summary: 'A youthful 10.5-ly orange-gold sun with gas giant AEgir (Eps Eri b) orbiting inside a glittering outer icy debris belt!',
    facts: ['Only ~600 million years old, Epsilon Eridani shows what our own Solar System looked like in its stormy youth.', 'Gas giant AEgir (Epsilon Eridani b) orbits every 7.3 years, sculpting the inner cavity of its dusty rings.', 'A wide outer icy debris belt of frozen comets encircles the system like a bright young Kuiper Belt.'],
    planets: [
      { name: 'AEgir (Eps Eri b)', r: 2.85, dist: 28.6, speed: 0.62, color: 0xc98a52, accent: 0xffd188, habitable: false, hot: false, isYoungGiant: true, desc: 'Stormy banded gas giant circling Epsilon Eridani every 7.3 years inside a broad icy belt.', fact: 'AEgir (Epsilon Eridani b) is a nearby Jupiter-class gas giant orbiting a young orange-gold sun just 10.5 light-years away!' } ] },
  { id: 'vega_system', name: 'Vega', distLy: 25.04, spectral: 'A0Va', tempK: 9602, radiusSun: 2.36, starR: 6.1,
    color: 0xdcf0ff, glowCol: 0x82c8ff, galacticPos: [20, 10.5, 18],
    debrisBelt: { rIn: 48.0, rOut: 78.0, count: 1800, colorA: 0x9ad8ff, colorB: 0xeaf6ff, thick: 1.25, opacity: 0.58, label: 'Smooth Icy Debris Disk' },
    summary: 'Lyra\'s dazzling blue-white beacon — a fast-spinning star 25 ly away ringed by a remarkably smooth 100-AU icy debris disk imaged by JWST!',
    facts: ['Just 25 light-years away, Vega is the fifth-brightest star in Earth\'s night sky and was our North Star ~14,000 years ago.', 'Vega spins so fast (every 12.5 hours) that its equator bulges 19% wider than its poles!', 'In 2024, Hubble and JWST revealed Vega\'s vast 100-AU debris disk is eerily smooth, with no massive giant planets carving gaps.'],
    planets: [
      { name: 'Vega b (Candidate)', r: 1.85, dist: 19.5, speed: 1.32, color: 0xb87654, accent: 0xffb478, habitable: false, hot: true, desc: 'Ultra-hot candidate inner world skimming close to Vega\'s blazing blue-white photosphere.', fact: 'Any inner planet close to Vega would orbit in just days under intense ultraviolet glare inside the smooth outer debris disk.' } ] }
];

const EXOPLANET_TRIVIA = {
  proxima: [
    { type: 'trivia', q: 'Why does one side of Proxima b always face its star?',
      options: ['It is tidally locked by strong gravity', 'It has no gravity at all', 'It orbits backwards', 'It is made of solid diamond'],
      ans: 0, explain: 'Because Proxima b orbits so close to its red dwarf star, gravity locks one side in permanent daylight and the other in night!' },
    { type: 'trivia', q: 'About how far away is Proxima Centauri, our nearest star after the Sun?',
      options: ['4.24 light-years', '420 light-years', '4.24 kilometers', '1 million light-years'],
      ans: 0, explain: 'At 4.24 light-years away, even light takes over four years to travel from Proxima Centauri to Earth.' }
  ],
  trappist1: [
    { type: 'trivia', q: 'How many Earth-sized planets orbit the ultra-cool dwarf star TRAPPIST-1?',
      options: ['3 planets', '7 planets', '12 planets', '1 giant planet'],
      ans: 1, explain: 'TRAPPIST-1 packs 7 Earth-sized rocky worlds into a compact system — and 3 of them sit in the habitable zone!' },
    { type: 'trivia', q: 'How would neighboring planets look in the sky from TRAPPIST-1 e?',
      options: ['Invisible without a telescope', 'Larger than our full Moon', 'Only visible at midnight', 'Smaller than stars'],
      ans: 1, explain: 'Because all 7 worlds orbit so tightly together, neighboring planets can appear bigger than Earth\'s full Moon!' }
  ],
  sirius: [
    { type: 'trivia', q: 'What kind of extreme cosmic object is Sirius B?',
      options: ['A gas giant like Jupiter', 'An Earth-sized ultra-dense white dwarf', 'An icy comet', 'A black hole'],
      ans: 1, explain: 'Sirius B squeezes roughly the mass of our entire Sun into a glowing white dwarf the size of Earth!' },
    { type: 'trivia', q: 'About how much would one teaspoon of Sirius B\'s white-dwarf matter weigh?',
      options: ['As much as a feather', 'As much as a heavy SUV (tons!)', 'As much as a soccer ball', 'Zero grams'],
      ans: 1, explain: 'White-dwarf matter is packed so densely that a single teaspoon weighs several metric tons!' }
  ],
  betelgeuse: [
    { type: 'trivia', q: 'If Betelgeuse replaced our Sun, which planet\'s orbit would it swallow?',
      options: ['Only Mercury', 'Mercury, Venus, Earth, and Mars', 'Only Neptune', 'None — it is smaller than the Sun'],
      ans: 1, explain: 'At ~764 times the Sun\'s width, Betelgeuse would engulf the orbits of Mercury, Venus, Earth, and Mars!' },
    { type: 'trivia', q: 'How is the red supergiant Betelgeuse expected to end its life?',
      options: ['Freeze into a comet', 'Explode as a dazzling supernova', 'Shrink into a planet', 'Drift into Earth\'s orbit'],
      ans: 1, explain: 'Massive supergiants like Betelgeuse end in a core-collapse supernova bright enough to shine in Earth\'s daytime sky!' }
  ],
  pegasi51: [
    { type: 'trivia', q: 'Why is 51 Pegasi b famous in astronomy history?',
      options: ['It has rings made of gold', 'It was the first exoplanet found around a Sun-like star', 'It is the coldest world ever seen', 'Astronauts landed on it in 1995'],
      ans: 1, explain: 'Discovered in 1995, 51 Pegasi b earned a Nobel Prize as the first confirmed exoplanet orbiting a Sun-like star!' },
    { type: 'trivia', q: 'How long is one full year (orbit) on the Hot Jupiter 51 Pegasi b?',
      options: ['4.2 Earth days', '365 Earth days', '12 Earth years', '100 Earth years'],
      ans: 0, explain: '51 Pegasi b hugs its star 20x closer than Earth orbits the Sun, whipping around in just 4.2 days!' }
  ],
  kepler186: [
    { type: 'trivia', q: 'What milestone made Kepler-186 f famous when it was discovered?',
      options: ['First Earth-sized planet found in another star\'s habitable zone', 'Largest gas giant in the Milky Way', 'Closest planet to Jupiter', 'First planet with three moons'],
      ans: 0, explain: 'Kepler-186 f was the first validated Earth-sized exoplanet discovered in the habitable zone of another star!' },
    { type: 'trivia', q: 'Because Kepler-186 is a cool red dwarf, what color might plant leaves evolve on Kepler-186 f?',
      options: ['Invisible glass', 'Red, orange, or dark crimson to absorb redder light', 'Bright neon silver', 'Pure white ice'],
      ans: 1, explain: 'Under dimmer reddish starlight, photosynthetic life could evolve crimson or amber pigments to capture more energy!' }
  ],
  tau_ceti: [
    { type: 'trivia', q: 'What dramatic feature surrounds Tau Ceti\'s planets compared to our Solar System?',
      options: ['A vast debris belt roughly 10x dustier than our Kuiper Belt', 'Rings made of liquid honey', 'No dust or asteroids anywhere', 'A solid crystal dome'],
      ans: 0, explain: 'Tau Ceti is ringed by a dense shimmering debris disk holding roughly 10 times more dust and icy rocks than our Solar System!' },
    { type: 'trivia', q: 'What type of star is Tau Ceti, shining just 11.9 light-years away?',
      options: ['A black hole', 'A warm golden Sun-like star (G8V)', 'A red supergiant wider than Mars\'s orbit', 'A freezing brown comet'],
      ans: 1, explain: 'Tau Ceti is a calm, warm golden G8V star — our closest single Sun-like stellar neighbor!' }
  ],
  k2_18: [
    { type: 'trivia', q: 'What does astronomers\' nickname "Hycean world" mean for K2-18 b?',
      options: ['A frozen desert with no air', 'A hydrogen-rich atmosphere over a possible global ocean', 'A rocky moon orbiting Mars', 'A star made of iron'],
      ans: 1, explain: '"Hycean" blends Hydrogen and Ocean — describing a temperate sub-Neptune with a deep liquid-water sea beneath hydrogen skies!' },
    { type: 'trivia', q: 'Which space telescope detected methane and carbon dioxide in K2-18 b\'s air?',
      options: ['Voyager 1', 'The James Webb Space Telescope (JWST)', 'Apollo 11', 'A backyard magnifying glass'],
      ans: 1, explain: 'JWST analyzed starlight filtering through K2-18 b\'s sapphire haze and spotted methane and carbon dioxide!' }
  ],
  hr_8799: [
    { type: 'trivia', q: 'Why is the four-planet HR 8799 system famous in astronomy?',
      options: ['It was the first multi-planet system directly photographed orbiting its star', 'It is closer to Earth than the Moon', 'All four worlds are smaller than Pluto', 'Its planets never move'],
      ans: 0, explain: 'Telescopes captured actual time-lapse images of all four HR 8799 super-Jupiters gliding around their blazing young star!' },
    { type: 'trivia', q: 'Why do HR 8799\'s four young super-Jupiters still glow brightly in infrared light?',
      options: ['Giant space spotlights shine on them', 'At ~30 million years old, they still radiate leftover heat from forming', 'They orbit inside a black hole', 'They are covered in neon grass'],
      ans: 1, explain: 'Because HR 8799 is still a cosmic baby (~30 Myr old), its giant worlds radiate intense leftover birth heat!' }
  ],
  psr_b1257: [
    { type: 'trivia', q: 'What historic first happened around the Lich Pulsar (PSR B1257+12) in 1992?',
      options: ['The very first confirmed exoplanets were discovered there', 'Astronauts landed on Poltergeist', 'It turned into a yellow Sun-like star', 'It collided with Jupiter'],
      ans: 0, explain: 'Astronomers discovered Poltergeist and Phobetor in 1992 — the very first confirmed planets found beyond our Solar System!' },
    { type: 'trivia', q: 'About how fast does the city-sized Lich Pulsar neutron star spin?',
      options: ['Once every 10 years', 'Once a day like Earth', 'Roughly 161 times every single second!', 'It never spins at all'],
      ans: 2, explain: 'Lich is a millisecond pulsar whipping around 161 times per second, sweeping twin radiation beams like a cosmic lighthouse!' }
  ],
  barnards: [
    { type: 'trivia', q: 'Which giant observatory confirmed the rocky exoplanet Barnard b in 2024?',
      options: ['ESO\'s Very Large Telescope (VLT) in Chile', 'Galileo\'s 1609 brass spyglass', 'A submarine sonar array', 'Voyager 2\'s rear camera'],
      ans: 0, explain: 'Using the ultra-precise ESPRESSO spectrograph on ESO\'s Very Large Telescope, astronomers confirmed sub-Earth Barnard b in 2024!' },
    { type: 'trivia', q: 'What speed record does Barnard\'s Star hold in Earth\'s night sky?',
      options: ['Slowest-spinning black hole', 'Fastest apparent motion across Earth\'s sky of any known star', 'Brightest blue supergiant in Orion', 'Only star orbiting Earth\'s Moon'],
      ans: 1, explain: 'Because Barnard\'s Star is just 5.96 light-years away and speeds past Sol, it crosses a full Moon\'s width of sky every 180 years!' }
  ],
  eps_eri: [
    { type: 'trivia', q: 'Why do astronomers compare young star Epsilon Eridani to our own Sun long ago?',
      options: ['It is made of green cheese', 'At ~600 million years old, it still has dense icy comet belts like the baby Solar System', 'It has no gravity', 'It is older than the universe'],
      ans: 1, explain: 'Epsilon Eridani is still a cosmic youngster (~600 Myr old), giving astronomers a live window into our Solar System\'s early days!' },
    { type: 'trivia', q: 'What is the official name of the gas giant planet orbiting Epsilon Eridani?',
      options: ['AEgir (Epsilon Eridani b)', 'Olympus Mons', 'Halley\'s Comet', 'Voyager 1'],
      ans: 0, explain: 'Named after the Norse sea giant, AEgir (Epsilon Eridani b) is one of the closest known gas giant exoplanets to Earth!' }
  ],
  vega_system: [
    { type: 'trivia', q: 'What surprised astronomers when JWST and Hubble imaged Vega\'s giant debris disk?',
      options: ['It is remarkably smooth, with no big planets carving gaps', 'It is shaped like a cube', 'It is made of solid emerald', 'It orbits inside Earth\'s Moon'],
      ans: 0, explain: 'Unlike Fomalhaut or HR 8799, JWST revealed that Vega\'s 100-AU icy debris disk is remarkably smooth and unbroken!' },
    { type: 'trivia', q: 'Why does Vega bulge outward around its middle like a flattened pumpkin?',
      options: ['It spins so fast — once every 12.5 hours!', 'Jupiter pulls on it', 'It is made of frozen ice', 'It has no gravity'],
      ans: 0, explain: 'Vega whips around its axis in just 12.5 hours — nearly 90% of its breakup speed — flattening its poles and bulging its equator.' }
  ]
};

const DEEP_SKY_WONDERS = [
  { id: 'orion_neb', name: 'Orion Nebula', code: 'M42', distLy: 1344, kind: 'emission-nebula', color: 0xe85ba8, accent: 0x44d4c8,
    galacticPos: [-52, -10, -44],
    summary: 'Closest massive stellar nursery to Earth — lit from within by the newborn Trapezium stars.',
    facts: ['24 light-years wide, sculpting over 700 newborn stars and baby planet disks.', 'Closest region of massive star formation to Earth.'] },
  { id: 'pillars', name: 'Pillars of Creation', code: 'M16', distLy: 6500, kind: 'pillars', color: 0x2ec4a6, accent: 0xd9924c,
    galacticPos: [48, 3, -52],
    summary: 'Towering 5-light-year trunks of cool gas and cosmic dust incubating newborn stars in M16.',
    facts: ['The tallest left pillar stretches roughly 4 to 5 light-years from base to tip.', 'Ultraviolet winds from nearby young stars sculpt the glowing dusty edges.'] },
  { id: 'crab', name: 'Crab Nebula', code: 'M1', distLy: 6500, kind: 'pulsar-remnant', color: 0x58a6ff, accent: 0xff7052,
    galacticPos: [-64, -4, 18],
    summary: 'AD 1054 supernova remnant powered by a spinning 30 Hz pulsar sweeping twin flashing beams!',
    facts: ['Recorded worldwide in AD 1054 as a "guest star" visible in daylight for 23 days.', 'Its glowing filaments expand outward at over 1,500 km per second.'] },
  { id: 'sgr_a', name: 'Sagittarius A*', code: 'Sgr A*', distLy: 26670, kind: 'black-hole', color: 0xffa63a, accent: 0xff4c1f,
    galacticPos: [0, 0, -96],
    summary: 'The Milky Way\'s 4.3-million-solar-mass black hole framed by a lensed accretion ring.',
    facts: ['Directly imaged by the global Event Horizon Telescope in 2022.', 'Nearby star S2 whips past at nearly 3% the speed of light!'] },
  { id: 'ring_nebula', name: 'Ring Nebula', code: 'M57', distLy: 2570, kind: 'planetary-nebula', color: 0x26e2d4, accent: 0xff6b3d,
    galacticPos: [42, 14, 28],
    summary: 'A luminous nested smoke-ring of glowing gas shed by a dying star in Lyra around a blazing white dwarf.',
    facts: ['Actually a barrel-shaped nebula viewed almost straight down its glowing turquoise-emerald axis!', 'Its pinpoint central white dwarf burns above 120,000 K yet is only about the size of Earth.'] },
  { id: 'andromeda', name: 'Andromeda Galaxy', code: 'M31', distLy: 2540000, kind: 'spiral-galaxy', color: 0x8cc8ff, accent: 0xffdca0,
    galacticPos: [-78, 32, -88],
    summary: 'Our nearest grand-design spiral neighbor — 1 trillion stars framed by dwarf companions M32 and M110!',
    facts: ['Light leaving Andromeda travels 2.54 million years to reach Earth — the farthest object easily seen by naked eye.', 'Slowly approaching the Milky Way for a majestic galactic merger in about 4.5 billion years!'] }
];

// Equatorial J2000 (RA hours, Dec deg) -> Unified Right-Handed Ecliptic-Scene unit vector
// (+X = Vernal Equinox, +Y = North Ecliptic Pole, -Z = Summer Solstice, 23.4392911° obliquity).
// Aligns 100% with window.TRUE_SKY real stars, Sun, and planets!
const _CONST_OBLIQ_RAD = 23.4392911 * (Math.PI / 180);
const _CONST_COS_EPS = Math.cos(_CONST_OBLIQ_RAD);
const _CONST_SIN_EPS = Math.sin(_CONST_OBLIQ_RAD);
function raDecToDir(raHours, decDeg, out) {
  const dst = out || new THREE.Vector3();
  const ra = raHours * (Math.PI / 12), dec = decDeg * (Math.PI / 180);
  if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.raDecToEclScene === 'function') {
    return window.TRUE_SKY.raDecToEclScene(ra, dec, dst).normalize();
  }
  if (typeof window !== 'undefined' && window.ODYSSEY_CLOCK && typeof window.ODYSSEY_CLOCK.raDecToEclScene === 'function') {
    const r = window.ODYSSEY_CLOCK.raDecToEclScene(ra, dec, dst);
    if (r && typeof r.x === 'number') { if (r !== dst) dst.set(r.x, r.y, r.z); return dst.normalize(); }
  }
  const cd = Math.cos(dec), sd = Math.sin(dec);
  const xEq = cd * Math.cos(ra), yEq = cd * Math.sin(ra), zEq = sd;
  const xEcl = xEq;
  const yEcl =  yEq * _CONST_COS_EPS + zEq * _CONST_SIN_EPS;
  const zEcl = -yEq * _CONST_SIN_EPS + zEq * _CONST_COS_EPS;
  return dst.set(xEcl, zEcl, -yEcl).normalize();
}

const _cUp = new THREE.Vector3(0, 1, 0);
const _cA = new THREE.Vector3(), _cB = new THREE.Vector3(), _cT = new THREE.Vector3();
const _cSide = new THREE.Vector3(), _cNorm = new THREE.Vector3(), _cDir = new THREE.Vector3();
let _texConstStar = null, _geoConstSphere = null, _geoConstCyl = null;

function _getConstStarTex() {
  if (_texConstStar) return _texConstStar;
  _texConstStar = makeCanvasTex(96, 96, (ctx, w, h) => {
    const c = w * 0.5, g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.36, 'rgba(220,240,255,0.34)'); g.addColorStop(1, 'rgba(180,220,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1.6;
    const L = c * 0.86;
    for (let a = 0; a < 2; a++) {
      const sg = a ? ctx.createLinearGradient(c, c - L, c, c + L) : ctx.createLinearGradient(c - L, c, c + L, c);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = sg; ctx.beginPath();
      if (a) { ctx.moveTo(c, c - L); ctx.lineTo(c, c + L); } else { ctx.moveTo(c - L, c); ctx.lineTo(c + L, c); }
      ctx.stroke();
    }
  });
  markShared(_texConstStar);
  return _texConstStar;
}

function _getConstSharedGeos() {
  if (!_geoConstSphere) {
    _geoConstSphere = new THREE.SphereGeometry(1, 14, 12);
    _geoConstCyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    markShared(_geoConstSphere, _geoConstCyl);
  }
  return { sphere: _geoConstSphere, cyl: _geoConstCyl };
}
function _makeConstLabelTex(text, subText, hexCol) {
  return makeCanvasTex(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const c = new THREE.Color(hexCol), rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = `rgba(${rgb},0.85)`; ctx.shadowBlur = 10; ctx.fillStyle = 'rgba(236,246,255,0.96)';
    ctx.font = `600 ${subText ? 20 : 22}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(text, w * 0.5, subText ? h * 0.36 : h * 0.5);
    if (subText) { ctx.shadowBlur = 6; ctx.fillStyle = `rgba(${rgb},0.92)`; ctx.font = '500 15px system-ui, -apple-system, sans-serif'; ctx.fillText(subText, w * 0.5, h * 0.72); }
  });
}
function _buildRibbonGeo(pts, edges, halfW, trim, radial) {
  const pos = [], uv = [];
  for (let i = 0; i < edges.length; i++) {
    const pa = pts[edges[i][0]], pb = pts[edges[i][1]];
    _cT.subVectors(pb, pa); const len = _cT.length(); if (len < 1e-4) continue;
    _cT.multiplyScalar(1 / len); const cut = Math.min(trim, len * 0.22);
    _cA.copy(pa).addScaledVector(_cT, cut); _cB.copy(pb).addScaledVector(_cT, -cut);
    if (radial) _cNorm.addVectors(pa, pb).normalize(); else _cNorm.set(0, 0, 1);
    _cSide.crossVectors(_cT, _cNorm);
    if (_cSide.lengthSq() < 1e-6) _cSide.set(0, 1, 0); else _cSide.normalize();
    const sx = _cSide.x * halfW, sy = _cSide.y * halfW, sz = _cSide.z * halfW;
    pos.push(_cA.x-sx,_cA.y-sy,_cA.z-sz, _cA.x+sx,_cA.y+sy,_cA.z+sz, _cB.x+sx,_cB.y+sy,_cB.z+sz,
             _cA.x-sx,_cA.y-sy,_cA.z-sz, _cB.x+sx,_cB.y+sy,_cB.z+sz, _cB.x-sx,_cB.y-sy,_cB.z-sz);
    uv.push(0,0, 0,1, 1,1, 0,0, 1,1, 1,0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function _makeRibbonMat(colorHex, opacity, phase) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(colorHex) }, uOpacity: { value: opacity }, uTime: GLOBAL_TIME, uPhase: { value: phase } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity,uTime,uPhase; varying vec2 vUv; void main(){ float d=abs(vUv.y*2.0-1.0); float core=exp(-d*d*28.0), halo=exp(-d*d*5.2)*0.28; float ends=smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.92,vUv.x); float pulse=0.92+0.08*sin(uTime*0.9+uPhase+vUv.x*3.14159); gl_FragColor=vec4(mix(uColor,vec3(0.92,0.97,1.0),core*0.62),(core+halo)*ends*uOpacity*pulse); }'
  });
}
function _placeCyl(mesh, a, b, radius, trim) {
  _cDir.subVectors(b, a); const full = _cDir.length(), len = full - trim * 2;
  if (len <= 0.02) { mesh.visible = false; return; }
  mesh.visible = true; _cDir.multiplyScalar(1 / full);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  if (_cDir.y > 0.9999) mesh.quaternion.set(0, 0, 0, 1);
  else if (_cDir.y < -0.9999) mesh.quaternion.set(1, 0, 0, 0);
  else mesh.quaternion.setFromUnitVectors(_cUp, _cDir);
  mesh.scale.set(radius, len, radius);
}

// Supplementary Hipparcos J2000 sky-atlas figures rendered ONLY by ConstellationSky
// so toggling Constellation Lines reveals a balanced all-sky observatory atlas in every direction.
const _SKY_ATLAS_EXTRA = [
  { id: 'pegasus', name: 'Pegasus', color: 0xbce6ff,
    stars: [
      { name: 'Markab',    ra: 23.0793, dec: 15.205, mag: 2.49, color: 0xd8ecff },
      { name: 'Scheat',    ra: 23.0629, dec: 28.083, mag: 2.42, color: 0xffd2a8 },
      { name: 'Algenib',   ra:  0.2206, dec: 15.184, mag: 2.83, color: 0xb8d8ff },
      { name: 'Alpheratz', ra:  0.1398, dec: 29.091, mag: 2.06, color: 0xd2e8ff } ],
    edges: [[0,1],[1,3],[3,2],[2,0]] },
  { id: 'taurus', name: 'Taurus', color: 0xc2e6ff,
    stars: [
      { name: 'Aldebaran', ra: 4.5987, dec: 16.509, mag: 0.87, color: 0xffb880 },
      { name: 'Elnath',    ra: 5.4382, dec: 28.607, mag: 1.65, color: 0xc2dfff },
      { name: 'Zeta Tau',  ra: 5.6274, dec: 21.143, mag: 3.00, color: 0xbcd8ff },
      { name: 'Ain',       ra: 4.4769, dec: 19.180, mag: 3.53, color: 0xffdca8 },
      { name: 'Hyadum I',  ra: 4.3299, dec: 15.628, mag: 3.65, color: 0xffe0b2 },
      { name: 'Lambda Tau',ra: 4.0112, dec: 12.490, mag: 3.47, color: 0xc6e0ff } ],
    edges: [[5,4],[4,0],[4,3],[3,1],[0,2]] },
  { id: 'canis_major', name: 'Canis Major', color: 0xb8e6ff,
    stars: [
      { name: 'Sirius', ra: 6.7525, dec: -16.716, mag: -1.46, color: 0xeaf4ff },
      { name: 'Mirzam', ra: 6.3783, dec: -17.956, mag:  1.98, color: 0xb8d6ff },
      { name: 'Wezen',  ra: 7.1399, dec: -26.393, mag:  1.83, color: 0xfff2d4 },
      { name: 'Adhara', ra: 6.9771, dec: -28.972, mag:  1.50, color: 0xbcd8ff },
      { name: 'Aludra', ra: 7.4016, dec: -29.303, mag:  2.45, color: 0xc4deff } ],
    edges: [[1,0],[0,2],[2,3],[2,4]] },
  { id: 'gemini', name: 'Gemini', color: 0xc4e8ff,
    stars: [
      { name: 'Castor',  ra: 7.5767, dec: 31.888, mag: 1.58, color: 0xe6f2ff },
      { name: 'Pollux',  ra: 7.7553, dec: 28.026, mag: 1.14, color: 0xffd6a4 },
      { name: 'Alhena',  ra: 6.6285, dec: 16.399, mag: 1.93, color: 0xeaf3ff },
      { name: 'Wasat',   ra: 7.3355, dec: 21.982, mag: 3.53, color: 0xf4f6ec },
      { name: 'Mebsuta', ra: 6.7322, dec: 25.131, mag: 3.06, color: 0xffdca8 },
      { name: 'Tejat',   ra: 6.3827, dec: 22.514, mag: 2.87, color: 0xffc494 } ],
    edges: [[0,1],[0,4],[4,5],[1,3],[3,2],[4,3]] },
  { id: 'bootes', name: 'Boötes', color: 0xc6e8ff,
    stars: [
      { name: 'Arcturus',  ra: 14.2610, dec: 19.182, mag: -0.05, color: 0xffc68c },
      { name: 'Izar',      ra: 14.7498, dec: 27.074, mag:  2.35, color: 0xffdaa4 },
      { name: 'Muphrid',   ra: 13.9114, dec: 18.398, mag:  2.68, color: 0xfff2d8 },
      { name: 'Seginus',   ra: 14.5346, dec: 38.308, mag:  3.04, color: 0xedf4ff },
      { name: 'Nekkar',    ra: 15.0323, dec: 40.391, mag:  3.49, color: 0xffdea8 },
      { name: 'Delta Boo', ra: 15.2586, dec: 33.315, mag:  3.46, color: 0xffdca4 } ],
    edges: [[2,0],[0,1],[1,5],[5,4],[4,3],[3,0]] },
  { id: 'aquila', name: 'Aquila', color: 0xbce6ff,
    stars: [
      { name: 'Altair',       ra: 19.8464, dec:  8.868, mag: 0.76, color: 0xedf5ff },
      { name: 'Tarazed',      ra: 19.7710, dec: 10.613, mag: 2.72, color: 0xffce94 },
      { name: 'Alshain',      ra: 19.9219, dec:  6.407, mag: 3.71, color: 0xffe4bc },
      { name: 'Deneb el Okab',ra: 19.0902, dec: 13.863, mag: 2.99, color: 0xe8f2ff },
      { name: 'Theta Aql',    ra: 20.1884, dec: -0.821, mag: 3.24, color: 0xdceeff } ],
    edges: [[3,1],[1,0],[0,2],[0,4]] }
];

const _SKY_SILVER_CYAN = new THREE.Color(0xc2e8ff);
const _SKY_STAR_SILVER = new THREE.Color(0xeef6ff);

// Build ONE indexed quad-ribbon BufferGeometry for all 88 IAU constellation stick figures
// (1 draw call, Retina-friendly controllable thickness, zero LineSegments dependency!).
function _buildAll88IauRibbonGeo(radius, halfW, trim) {
  const list = (typeof window !== 'undefined' && window.TRUE_SKY && Array.isArray(window.TRUE_SKY.constellations))
    ? window.TRUE_SKY.constellations
    : null;
  if (!list || !list.length) return null;
  let totalSegs = 0;
  for (let i = 0; i < list.length; i++) totalSegs += (list[i].lines ? list[i].lines.length >> 2 : 0);
  if (!totalSegs) return null;

  const pos = new Float32Array(totalSegs * 4 * 3);
  const uv = new Float32Array(totalSegs * 4 * 2);
  const indices = new Uint16Array(totalSegs * 6);
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  let vi = 0, ii = 0;

  for (let ci = 0; ci < list.length; ci++) {
    const lines = list[ci].lines;
    if (!lines) continue;
    const nSeg = lines.length >> 2;
    for (let s = 0; s < nSeg; s++) {
      raDecToDir(lines[s * 4] / 15.0, lines[s * 4 + 1], pa).multiplyScalar(radius);
      raDecToDir(lines[s * 4 + 2] / 15.0, lines[s * 4 + 3], pb).multiplyScalar(radius);
      _cT.subVectors(pb, pa);
      const len = _cT.length();
      if (len < 1e-4) continue;
      _cT.multiplyScalar(1 / len);
      const cut = Math.min(trim, len * 0.22);
      _cA.copy(pa).addScaledVector(_cT, cut);
      _cB.copy(pb).addScaledVector(_cT, -cut);
      _cNorm.addVectors(pa, pb).normalize();
      _cSide.crossVectors(_cT, _cNorm);
      if (_cSide.lengthSq() < 1e-6) _cSide.set(0, 1, 0); else _cSide.normalize();
      const sx = _cSide.x * halfW, sy = _cSide.y * halfW, sz = _cSide.z * halfW;

      const base = vi;
      pos[vi * 3] = _cA.x - sx; pos[vi * 3 + 1] = _cA.y - sy; pos[vi * 3 + 2] = _cA.z - sz; uv[vi * 2] = 0; uv[vi * 2 + 1] = 0; vi++;
      pos[vi * 3] = _cA.x + sx; pos[vi * 3 + 1] = _cA.y + sy; pos[vi * 3 + 2] = _cA.z + sz; uv[vi * 2] = 0; uv[vi * 2 + 1] = 1; vi++;
      pos[vi * 3] = _cB.x + sx; pos[vi * 3 + 1] = _cB.y + sy; pos[vi * 3 + 2] = _cB.z + sz; uv[vi * 2] = 1; uv[vi * 2 + 1] = 1; vi++;
      pos[vi * 3] = _cB.x - sx; pos[vi * 3 + 1] = _cB.y - sy; pos[vi * 3 + 2] = _cB.z - sz; uv[vi * 2] = 1; uv[vi * 2 + 1] = 0; vi++;

      indices[ii++] = base; indices[ii++] = base + 1; indices[ii++] = base + 2;
      indices[ii++] = base; indices[ii++] = base + 2; indices[ii++] = base + 3;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos.subarray(0, vi * 3), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.subarray(0, vi * 2), 2));
  g.setIndex(new THREE.BufferAttribute(indices.subarray(0, ii), 1));
  return g;
}

class ConstellationSky {
  constructor(scene, radius = 1080) {
    this.radius = radius; this.visible = false; this.highlightedId = null;
    this._peekAlpha = 0; this._parallaxFade = 1; this._unbindPeek = null; this._unsubObs = null;
    this.entries = new Map(); this.lines = []; this._owned = [];
    this.group = new THREE.Group(); this.group.visible = false;
    const starTex = _getConstStarTex(), sc = radius / 1080;

    // 1. All 88 official IAU constellation stick figures in ONE single indexed ribbon mesh (1 draw call!)
    this.iauAtlasMesh = null;
    this.iauAtlasMat = null;
    const iauGeo = _buildAll88IauRibbonGeo(radius * 1.004, 1.35 * sc, 6.2 * sc);
    if (iauGeo) {
      this.iauAtlasMat = _makeRibbonMat(0x8bc8f8, 0.26, 0.35);
      this.iauAtlasMesh = new THREE.Mesh(iauGeo, this.iauAtlasMat);
      this.iauAtlasMesh.frustumCulled = false;
      this.iauAtlasMesh.renderOrder = -9;
      this.group.add(this.iauAtlasMesh);
      this._owned.push(iauGeo, this.iauAtlasMat);
    }

    // 2. Curated myth constellations + star highlights & labels aligned to the exact same ecliptic-scene stars
    const atlas = CONSTELLATIONS.concat(_SKY_ATLAS_EXTRA);

    atlas.forEach((cdef, ci) => {
      const sub = new THREE.Group(), pts = [], center = new THREE.Vector3();
      const starMats = [], starSprites = [], starBaseScales = [];
      const lineTint = new THREE.Color(cdef.color).lerp(_SKY_SILVER_CYAN, 0.68).getHex();
      cdef.stars.forEach(st => {
        const dir = raDecToDir(st.ra, st.dec);
        center.add(dir);
        const p = dir.multiplyScalar(radius);
        pts.push(p);
        const magT = clamp((4.2 - st.mag) / 4.1, 0.18, 1.0);
        const starTint = new THREE.Color(st.color).lerp(_SKY_STAR_SILVER, 0.34).getHex();
        const sm = new THREE.SpriteMaterial({ map: starTex, color: starTint, transparent: true, opacity: 0.54, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        const sp = new THREE.Sprite(sm);
        const sz = lerp(11, 24, Math.pow(magT, 1.15)) * sc;
        sp.position.copy(p); sp.scale.set(sz, sz, 1);
        sub.add(sp); starMats.push(sm); starSprites.push(sp); starBaseScales.push(sz); this._owned.push(sm);
      });
      const rGeo = _buildRibbonGeo(pts, cdef.edges, 1.85 * sc, 8.5 * sc, true);
      const rMat = _makeRibbonMat(lineTint, 0.36, ci * 1.13);
      const rMesh = new THREE.Mesh(rGeo, rMat); rMesh.frustumCulled = false;
      rMesh.userData.constellationId = cdef.id;
      sub.add(rMesh); this.lines.push(rMesh); this._owned.push(rGeo, rMat);

      center.normalize();
      const lTex = _makeConstLabelTex(cdef.name.toUpperCase(), null, lineTint);
      const lMat = new THREE.SpriteMaterial({ map: lTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const label = new THREE.Sprite(lMat);
      label.position.copy(center).multiplyScalar(radius * 0.992); label.position.y -= 24 * sc;
      label.scale.set(132 * sc, 33 * sc, 1);
      sub.add(label); this._owned.push(lTex, lMat);

      this.group.add(sub);
      this.entries.set(cdef.id, { cdef, sub, rMesh, rMat, starMats, starSprites, starBaseScales, lMat, centerDir: center });
    });

    // Auto-sync Earth-perspective constellations with TRUE_SKY observer parallax & two-finger sky rest peek
    if (typeof window !== 'undefined' && window.TRUE_SKY) {
      if (typeof window.TRUE_SKY.onObserverChange === 'function') {
        this._unsubObs = window.TRUE_SKY.onObserverChange((obsVec) => {
          const d = obsVec ? obsVec.length() : 0;
          this._parallaxFade = d < 0.08 ? 1.0 : d > 0.35 ? 0.0 : 1.0 - (d - 0.08) / 0.27;
          this._syncOpacities();
        });
      }
      if (typeof renderer !== 'undefined' && renderer && renderer.domElement && typeof window.TRUE_SKY.bindTwoFingerSkyPeek === 'function') {
        this.bindSkyPeek(renderer.domElement);
      }
    }

    if (scene) scene.add(this.group);
  }
  bindSkyPeek(domEl) {
    if (this._unbindPeek) { this._unbindPeek(); this._unbindPeek = null; }
    if (!domEl || typeof window === 'undefined' || !window.TRUE_SKY || typeof window.TRUE_SKY.bindTwoFingerSkyPeek !== 'function') return;
    this._unbindPeek = window.TRUE_SKY.bindTwoFingerSkyPeek(domEl, {
      isPermanentOn: () => this.visible || (typeof G !== 'undefined' && G && G.phase !== 'roam'),
      onOpacity: (alpha) => this.setPeekOpacity(alpha)
    });
  }
  setPeekOpacity(alpha) {
    this._peekAlpha = clamp(Number(alpha) || 0, 0, 1);
    this._syncOpacities();
  }
  _syncOpacities() {
    const eff = Math.max(this.visible ? 1.0 : 0.0, this._peekAlpha) * this._parallaxFade;
    this.group.visible = eff > 0.01;
    if (!this.group.visible) return;
    if (this.iauAtlasMat) {
      const iauBase = this.highlightedId ? 0.12 : 0.26;
      this.iauAtlasMat.uniforms.uOpacity.value = iauBase * eff;
    }
    this.entries.forEach((e, id) => {
      const f = !this.highlightedId ? 0 : (id === this.highlightedId ? 1 : -1);
      const rBase = f === 1 ? 0.84 : (f === -1 ? 0.10 : 0.36);
      const lBase = f === 1 ? 0.92 : (f === -1 ? 0.12 : 0.42);
      const sBase = f === 1 ? 0.82 : (f === -1 ? 0.24 : 0.54);
      const sMul = f === 1 ? 1.24 : (f === -1 ? 0.82 : 1.0);
      e.rMat.uniforms.uOpacity.value = rBase * eff;
      e.lMat.opacity = lBase * eff;
      for (let i = 0; i < e.starMats.length; i++) {
        e.starMats[i].opacity = sBase * eff;
        const sz = e.starBaseScales[i] * sMul;
        e.starSprites[i].scale.set(sz, sz, 1);
      }
    });
  }
  setVisible(on) { this.visible = !!on; this._syncOpacities(); return this.visible; }
  toggle(force) { return this.setVisible(force !== undefined ? !!force : !this.visible); }
  follow(pos) { if (pos) this.group.position.copy(pos); }
  highlight(idOrNull) {
    this.highlightedId = idOrNull || null;
    this._syncOpacities();
  }
  dispose() {
    if (this._unbindPeek) { this._unbindPeek(); this._unbindPeek = null; }
    if (this._unsubObs) { this._unsubObs(); this._unsubObs = null; }
    this._owned.forEach(o => { if (o && o.dispose) o.dispose(); });
    this._owned.length = 0;
    this.lines.length = 0;
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

function buildDeformableConstellation(cdefOrId, baseDist = 28) {
  const cdef = typeof cdefOrId === 'string' ? (CONSTELLATIONS.find(c => c.id === cdefOrId) || CONSTELLATIONS[0]) : cdefOrId;
  const group = new THREE.Group(), owned = [], { sphere, cyl } = _getConstSharedGeos();
  const starTex = _getConstStarTex(), haloTex = typeof TEX_STAR !== 'undefined' ? TEX_STAR : starTex, sc = baseDist / 28;

  // Tangent sky-plane basis using true North Celestial Pole so a +Z camera sees
  // the exact un-mirrored, upright Earth-sky silhouette even in the ecliptic frame.
  const dirs = cdef.stars.map(st => raDecToDir(st.ra, st.dec));
  const center = new THREE.Vector3(); dirs.forEach(d => center.add(d)); center.normalize();
  const ncp = raDecToDir(0, 90);
  const right = new THREE.Vector3().crossVectors(center, ncp);
  if (right.lengthSq() < 1e-5) right.set(1, 0, 0); else right.normalize();
  const up = new THREE.Vector3().crossVectors(right, center).normalize();

  const rawXY = dirs.map(d => { const fw = Math.max(0.2, d.dot(center)); return { x: d.dot(right) / fw, y: d.dot(up) / fw }; });
  let maxSpan = 0.05; rawXY.forEach(p => { maxSpan = Math.max(maxSpan, Math.abs(p.x), Math.abs(p.y)); });
  const fit = (baseDist * 0.42) / maxSpan;

  const lys = cdef.stars.map(s => s.ly), minLy = Math.min(...lys), maxLy = Math.max(...lys);
  const lyRange = Math.max(1, maxLy - minLy), halfDepth = baseDist * 0.6 * clamp(lyRange / maxLy, 0.36, 1.0);
  const eyeZ = baseDist * 1.68;

  const flatPts = [], curPts = [], starNodes = [];
  const guideMat = new THREE.MeshBasicMaterial({ color: 0x72b6e6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const pinMat = new THREE.MeshBasicMaterial({ color: cdef.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  owned.push(guideMat, pinMat);

  cdef.stars.forEach((st, i) => {
    const fx = rawXY[i].x * fit, fy = rawXY[i].y * fit, fp = new THREE.Vector3(fx, fy, 0);
    const tz = lerp(halfDepth, -halfDepth, (st.ly - minLy) / lyRange), cone = (eyeZ - tz) / eyeZ;
    const tp = new THREE.Vector3(fx * cone, fy * cone, tz);
    flatPts.push(fp); curPts.push(fp.clone());

    const node = new THREE.Group(); node.position.copy(fp);
    const magT = clamp((4.2 - st.mag) / 4.1, 0.2, 1.0), r = lerp(0.32, 0.72, magT) * sc;
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(st.color).lerp(new THREE.Color(0xffffff), 0.48), fog: false });
    const core = new THREE.Mesh(sphere, coreMat); core.scale.setScalar(r); node.add(core);
    const glintMat = new THREE.SpriteMaterial({ map: starTex, color: st.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const glint = new THREE.Sprite(glintMat); glint.scale.setScalar(r * 6.8); node.add(glint);
    const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: st.color, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(r * 10.5); node.add(halo);
    const lblTex = _makeConstLabelTex(st.name, `${st.ly.toLocaleString()} ly`, st.color);
    const lblMat = new THREE.SpriteMaterial({ map: lblTex, transparent: true, opacity: 0.88, depthWrite: false, fog: false });
    const lbl = new THREE.Sprite(lblMat); lbl.position.set(0, -(r + 1.05 * sc), 0); lbl.scale.set(5.4 * sc, 1.35 * sc, 1); node.add(lbl);
    owned.push(coreMat, glintMat, haloMat, lblTex, lblMat); group.add(node);

    const pin = new THREE.Mesh(sphere, pinMat); pin.position.copy(fp); pin.scale.setScalar(0.14 * sc); pin.visible = false; group.add(pin);
    const guide = new THREE.Mesh(cyl, guideMat); guide.visible = false; group.add(guide);
    starNodes.push({ star: st, node, core, r, pin, guide, flatPos: fp, truePos: tp });
  });

  const edgeMat = new THREE.MeshBasicMaterial({ color: cdef.color, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const edgeMeshes = cdef.edges.map(([ia, ib]) => { const m = new THREE.Mesh(cyl, edgeMat); group.add(m); return { ia, ib, mesh: m }; });
  const ghostGeo = _buildRibbonGeo(flatPts, cdef.edges, 0.14 * sc, 0.35 * sc, false);
  const ghostMat = _makeRibbonMat(cdef.color, 0, 0);
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat); ghostMesh.visible = false; group.add(ghostMesh);
  owned.push(edgeMat, ghostGeo, ghostMat);

  function setDepth(factor) {
    const f = clamp(Number(factor) || 0, 0, 1), show = f > 0.01;
    guideMat.opacity = f * 0.24; pinMat.opacity = f * 0.42; edgeMat.opacity = lerp(0.76, 0.44, f);
    ghostMesh.visible = show; ghostMat.uniforms.uOpacity.value = f * 0.2;
    for (let i = 0; i < starNodes.length; i++) {
      const sn = starNodes[i];
      curPts[i].lerpVectors(sn.flatPos, sn.truePos, f);
      sn.node.position.copy(curPts[i]); sn.pin.visible = show;
      if (show) _placeCyl(sn.guide, sn.flatPos, curPts[i], 0.032 * sc, 0.12 * sc); else sn.guide.visible = false;
    }
    const eRad = lerp(0.068, 0.052, f) * sc;
    for (let i = 0; i < edgeMeshes.length; i++) {
      const e = edgeMeshes[i];
      _placeCyl(e.mesh, curPts[e.ia], curPts[e.ib], eRad, Math.max(starNodes[e.ia].r, starNodes[e.ib].r) * 0.9);
    }
  }
  function dispose() {
    owned.forEach(o => { if (o && o.dispose) o.dispose(); }); owned.length = 0;
    if (group.parent) group.parent.remove(group);
  }
  setDepth(0);
  group.group = group; group.cdef = cdef; group.starNodes = starNodes;
  group.setDepth = setDepth; group.dispose = dispose;
  group.userData.setDepth = setDepth; group.userData.constellationId = cdef.id;
  return group;
}
