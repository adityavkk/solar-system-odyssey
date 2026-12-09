// ============================================================================
// 01c-world-photos.js — Real spacecraft / telescope photographs and expanded
// facts for all 18 explorable worlds.
//
// Every photo is public domain (NASA / ESA / JPL-Caltech / STScI / USGS) and
// was sourced from Wikimedia Commons; see real-images/CREDITS.md. `kind` tells
// the player honestly what they are looking at:
//   spacecraft  - close-up taken by a visiting spacecraft
//   telescope   - taken from Earth or Earth orbit (Hubble), object resolved
//   unresolved  - real telescope frame where the world is only a few pixels
// The JPEGs are embedded by build.js as STATIC_PHOTOS (bodyId -> base64).
// ============================================================================
const PHOTO_DATA = (typeof STATIC_PHOTOS !== 'undefined' && STATIC_PHOTOS) || {};

const WORLD_PHOTOS = {
  sun: { kind: 'spacecraft', by: 'Solar Dynamics Observatory (AIA, 30.4 nm)', year: 2010, credit: 'NASA/SDO (AIA)', note: 'Extreme-ultraviolet light, shown in false color: hot plasma loops and active regions.' },
  mercury: { kind: 'spacecraft', by: 'MESSENGER (MDIS)', year: 2008, credit: 'NASA/JHU-APL/Carnegie Institution of Washington', note: 'Enhanced color from MESSENGER\'s first flyby, 14 January 2008.' },
  venus: { kind: 'spacecraft', by: 'Mariner 10', year: 1974, credit: 'NASA/JPL-Caltech (reprocessed 2020)', note: 'Taken on 7 February 1974 and reprocessed in 2020; the cloud tops are shown slightly contrast-enhanced.' },
  earth: { kind: 'spacecraft', by: 'Apollo 17 crew ("The Blue Marble")', year: 1972, credit: 'NASA/Apollo 17 crew', note: 'Taken on 7 December 1972 about 29,000 km from Earth, on the way to the Moon.' },
  moon: { kind: 'spacecraft', by: 'Lunar Reconnaissance Orbiter (Wide Angle Camera)', year: 2010, credit: 'NASA/GSFC/Arizona State University', note: 'A mosaic of the near side built from LRO orbital images.' },
  mars: { kind: 'spacecraft', by: 'Viking 1 Orbiter', year: 1980, credit: 'NASA/JPL/USGS', note: 'A mosaic of 102 Viking images; the Valles Marineris canyon stretches across the middle.' },
  ceres: { kind: 'spacecraft', by: 'Dawn (Framing Camera)', year: 2015, credit: 'NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, color processing Justin Cowart', note: 'Approximate true color from May 2015; the bright salt deposits glow near the center right.' },
  jupiter: { kind: 'telescope', by: 'Hubble Space Telescope (WFC3)', year: 2014, credit: 'NASA, ESA, A. Simon (GSFC)', note: 'Taken on 21 April 2014, when the Great Red Spot had shrunk to its smallest size measured at that time.' },
  europa: { kind: 'spacecraft', by: 'Galileo orbiter', year: 1996, credit: 'NASA/JPL/DLR', note: 'Natural color view of Europa\'s cracked ice shell.' },
  saturn: { kind: 'spacecraft', by: 'Cassini', year: 2008, credit: 'NASA/JPL/Space Science Institute', note: 'A Cassini mosaic with the rings lit from the side.' },
  titan: { kind: 'spacecraft', by: 'Cassini', year: 2012, credit: 'NASA/JPL-Caltech/Space Science Institute', note: 'Natural color: Titan\'s thick orange haze hides its surface from ordinary cameras.' },
  uranus: { kind: 'spacecraft', by: 'Voyager 2', year: 1986, credit: 'NASA/JPL-Caltech', note: 'Taken during the only spacecraft visit to Uranus, January 1986.' },
  neptune: { kind: 'spacecraft', by: 'Voyager 2', year: 1989, credit: 'NASA/JPL/Voyager-ISS, processing Aster Cowart', note: 'Taken in August 1989 during the only spacecraft visit to Neptune.' },
  pluto: { kind: 'spacecraft', by: 'New Horizons (Ralph/MVIC + LORRI)', year: 2015, credit: 'NASA/JHU-APL/SwRI, processing Alex Parker', note: 'True color from the 14 July 2015 flyby; the pale "heart" is Tombaugh Regio.' },
  haumea: { kind: 'unresolved', by: 'Hubble Space Telescope (WFC3)', year: 2015, credit: 'NASA/ESA/Hubble data (D. Ragozzine), frame assembled by Renerpho', note: 'A real Hubble frame from 30 June 2015. Haumea is so small and far away that even Hubble sees only a blur of a few pixels.' },
  makemake: { kind: 'unresolved', by: 'Hubble Space Telescope (WFC3)', year: 2016, credit: 'NASA, ESA, A. Parker & M. Buie (SwRI), W. Grundy (Lowell Obs.), K. Noll (GSFC)', note: 'The Hubble image that revealed Makemake\'s small dark moon MK2 (labeled). Makemake itself is only a few pixels wide.' },
  eris: { kind: 'unresolved', by: 'Hubble Space Telescope (ACS)', year: 2006, credit: 'NASA, ESA, M. Brown (Caltech)', note: 'Eris (center) and its moon Dysnomia (left) seen by Hubble. Neither world has ever been photographed up close.' },
  comet: { kind: 'telescope', by: 'Ground-based telescope (International Halley Watch)', year: 1986, credit: 'NASA/W. Liller', note: 'Taken on 8 March 1986 from Easter Island during Halley\'s last pass near the Sun.' },
  vesta: { kind: 'simulated', by: 'Modeled on Dawn Framing Camera maps', year: 2011, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/UCLA)', note: 'Orbital portrait showing Vesta\'s battered oblate crust, equatorial Divalia canyons, and the south-polar Rheasilvia basin.' },
  phobos: { kind: 'simulated', by: 'Modeled on Mars Reconnaissance Orbiter HiRISE', year: 2008, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/UA)', note: 'Orbital portrait of Phobos\'s lumpy potato shape, the huge 9-km Stickney Crater, and parallel surface groove chains.' },
  io: { kind: 'simulated', by: 'Modeled on Galileo & JunoCam mosaics', year: 2024, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech)', note: 'Orbital portrait of golden sulfur plains, dark active lava calderas like Loki Patera, and the crimson Pele pyroclastic ring.' },
  ganymede: { kind: 'simulated', by: 'Modeled on Galileo & Juno flyby imagery', year: 2021, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech)', note: 'Orbital portrait contrasting dark ancient Galileo Regio against bright grooved icy bands and fresh ray craters.' },
  enceladus: { kind: 'simulated', by: 'Modeled on Cassini ISS mosaics', year: 2008, credit: 'Synthesized orbital portrait (ref: NASA/JPL/SSI)', note: 'Orbital portrait showing snow-white ice plains, electric-cyan south-polar Tiger Stripes, and active water-ice geyser plumes.' },
  triton: { kind: 'simulated', by: 'Modeled on Voyager 2 ISS flyby mosaic', year: 1989, credit: 'Synthesized orbital portrait (ref: NASA/JPL/USGS)', note: 'Orbital portrait highlighting pink-tan dimpled cantaloupe terrain and dark wind-blown nitrogen geyser streaks.' },
  sedna: { kind: 'simulated', by: 'Modeled on Palomar & Hubble spectroscopy', year: 2004, credit: 'Synthesized orbital portrait (ref: NASA/ESA/Caltech)', note: 'No spacecraft has visited Sedna yet; telescopes reveal one of the reddest, icy dwarf-planet candidates known.' }
};

const PHOTO_KIND_LABEL = {
  spacecraft: 'Spacecraft photograph',
  telescope: 'Telescope photograph',
  unresolved: 'Real telescope frame (world unresolved)',
  simulated: 'Orbital telescope portrait'
};

const WORLD_FACTS = {
  sun: {
    records: ['Holds about 99.8% of all the mass in the Solar System.', 'The core is about 15 million °C.', 'Its light takes about 8 minutes 20 seconds to reach Earth.'],
    stand: 'There is no surface to stand on. The glowing "surface" is gas at about 5,500 °C, and Parker Solar Probe needs an 11.4 cm carbon heat shield just to fly past.',
    visitors: ['SOHO (1995, still watching)', 'Solar Dynamics Observatory (2010)', 'Parker Solar Probe (2018, closest ever pass in 2024)', 'Solar Orbiter (ESA, 2020)']
  },
  mercury: {
    records: ['Smallest planet, only a little bigger than our Moon.', 'A year lasts 88 Earth days, but one sunrise-to-sunrise day lasts 176.', 'Temperatures swing from about 430 °C to about -180 °C.'],
    stand: 'The Sun would look about three times wider than from Earth, and the sky would stay black at noon because there is almost no air.',
    visitors: ['Mariner 10 (1974-75 flybys)', 'MESSENGER (orbited 2011-2015, found polar water ice)', 'BepiColombo (ESA/JAXA, launched 2018)'],
    assist: 'MESSENGER needed six planetary flybys, three of them past Mercury itself, to slow down enough to enter orbit.'
  },
  venus: {
    records: ['Hottest planet: about 465 °C, hot enough to melt lead.', 'Surface air pressure is about 92 times Earth\'s.', 'Spins backwards, and its day (243 Earth days) is longer than its year (225).'],
    stand: 'The pressure would feel like being 900 m under the ocean, and the thick clouds would turn the sky a dim orange.',
    visitors: ['Venera 7 (1970, first landing on another planet)', 'Venera 13 (1982, color photos of the surface)', 'Magellan (1990-94, radar-mapped 98% of the surface)', 'Akatsuki (JAXA, orbited from 2015)'],
    assist: 'Galileo, Cassini and Parker Solar Probe all swung past Venus to steal a little of its orbital energy.'
  },
  earth: {
    records: ['The only world known to have life and liquid oceans on its surface.', 'About 71% of the surface is covered by water.', 'The densest planet in the Solar System.'],
    stand: 'You already are! Right now you are racing around the Sun at about 30 km every second.',
    visitors: ['Apollo 17 crew took this photo in 1972', 'International Space Station (crewed since 2000)', 'DSCOVR (photographs the whole sunlit Earth every day)'],
    assist: 'Galileo and Juno both looped back past Earth for a gravity assist before heading to Jupiter.'
  },
  moon: {
    records: ['Drifting away from Earth by about 3.8 cm every year.', 'Always shows Earth the same face because it is tidally locked.', 'Twelve astronauts walked on it between 1969 and 1972.'],
    stand: 'You would weigh about one sixth as much, and Earth would hang in the black sky looking almost four times wider than a full Moon does from Earth.',
    visitors: ['Luna 9 (1966, first soft landing)', 'Apollo 11 (1969, first humans)', 'Chang\'e 4 (2019, first landing on the far side)', 'Chandrayaan-3 (2023, near the south pole)']
  },
  mars: {
    records: ['Olympus Mons is about 22 km tall, nearly 2.5 times Mount Everest.', 'Valles Marineris is about 4,000 km long.', 'Dust storms can cover the entire planet for weeks.'],
    stand: 'You would weigh about 38% of your Earth weight, and sunsets would glow blue instead of orange.',
    visitors: ['Mariner 4 (1965, first close-up photos)', 'Viking 1 and 2 (1976 landers)', 'Curiosity (2012)', 'Perseverance and the Ingenuity helicopter (2021, first powered flight on another planet)'],
    assist: 'Rosetta and Dawn both borrowed speed from Mars on their way to a comet and the asteroid belt.'
  },
  ceres: {
    records: ['The largest object in the asteroid belt, about 940 km across.', 'The first asteroid ever discovered, by Giuseppe Piazzi in 1801.', 'The bright spots in Occator crater are salty deposits left by briny water.'],
    stand: 'Gravity is only about 3% of Earth\'s, so a normal jump would carry you about 17 m high.',
    visitors: ['Dawn (orbited 2015-2018, the first spacecraft to orbit two different worlds beyond Earth)']
  },
  jupiter: {
    records: ['More than 1,300 Earths could fit inside it.', 'The shortest day of any planet: under 10 hours.', 'The Great Red Spot is a storm wider than Earth, watched for over 150 years.'],
    stand: 'There is no solid ground. You would sink into ever hotter, denser gas until the pressure crushed any spacecraft.',
    visitors: ['Pioneer 10 (1973)', 'Voyager 1 and 2 (1979)', 'Galileo (orbited 1995-2003)', 'Juno (orbiting since 2016)', 'Juice and Europa Clipper (on the way)'],
    assist: 'Jupiter\'s huge gravity flung Voyager 1 and 2, Cassini and New Horizons toward the outer Solar System.'
  },
  europa: {
    records: ['Has the smoothest surface of any solid world we know.', 'An ocean under the ice may hold about twice as much water as all of Earth\'s oceans.', 'The ice shell is thought to be roughly 15-25 km thick.'],
    stand: 'Jupiter would fill the sky, about 24 times wider than a full Moon from Earth, but the radiation would be dangerously strong.',
    visitors: ['Voyager 1 and 2 (1979 flybys)', 'Galileo (1995-2003, many close flybys)', 'Juno (2022 flyby)', 'Europa Clipper (launched 2024, arriving 2030)']
  },
  saturn: {
    records: ['The least dense planet: on average lighter than water.', 'The main rings are about 280,000 km wide but often only around 10 m thick.', 'Has more known moons than any other planet, over 270.'],
    stand: 'There is no surface, but from a balloon high in its clouds the rings would arch across the sky like a glowing bridge.',
    visitors: ['Pioneer 11 (1979)', 'Voyager 1 and 2 (1980-81)', 'Cassini-Huygens (orbited 2004-2017, ended with a dive into Saturn)'],
    assist: 'Voyager 1 used Saturn\'s pull to bend its path toward a close flyby of Titan.'
  },
  titan: {
    records: ['The only moon with a thick atmosphere, denser than Earth\'s.', 'Has lakes and seas of liquid methane and ethane.', 'Bigger than the planet Mercury.'],
    stand: 'With thick air and low gravity (about 14% of Earth\'s), you could strap on wings and fly by flapping your arms.',
    visitors: ['Voyager 1 (1980)', 'Cassini (127 flybys)', 'Huygens probe (landed in 2005, the farthest landing ever)', 'Dragonfly rotorcraft (planned)']
  },
  uranus: {
    records: ['Tipped over about 98°, so it rolls around the Sun on its side.', 'Has the coldest planetary atmosphere measured, about -224 °C.', 'The first planet found with a telescope, by William Herschel in 1781.'],
    stand: 'Near a pole, summer would last about 42 years with the Sun never setting, followed by 42 years of darkness.',
    visitors: ['Voyager 2 (1986, the only visit)'],
    assist: 'Voyager 2 used Uranus to bend its course on toward Neptune.'
  },
  neptune: {
    records: ['The fastest winds in the Solar System, over 2,000 km/h.', 'The first planet found by math, predicted before it was seen in 1846.', 'One Neptune year lasts about 165 Earth years.'],
    stand: 'The Sun would look like a dazzling star and give you only about 1/900 of the sunlight we get on Earth.',
    visitors: ['Voyager 2 (1989, the only visit)'],
    assist: 'Voyager 2 skimmed over Neptune\'s north pole to swing down toward its moon Triton.'
  },
  pluto: {
    records: ['The pale heart, Tombaugh Regio, contains a huge glacier of nitrogen ice.', 'Discovered in 1930 by Clyde Tombaugh, whose ashes ride aboard New Horizons.', 'Has mountains of water ice as tall as the Rocky Mountains.'],
    stand: 'Sunlight is so dim that noon looks like dusk on Earth, and a thin blue haze hangs in the sky.',
    visitors: ['New Horizons (flew past on 14 July 2015)']
  },
  haumea: {
    records: ['Spins once every 3.9 hours, one of the fastest spinning large worlds.', 'Its fast spin stretched it into an egg shape about 2,100 km long.', 'Has a ring and two moons, Hiʻiaka and Namaka.'],
    stand: 'A full day lasts less than 4 hours, so you could watch the stars wheel across the sky.',
    visitors: ['No spacecraft yet. Everything we know comes from telescopes.']
  },
  makemake: {
    records: ['Discovered in 2005 just after Easter, so its team nicknamed it "Easterbunny".', 'Named after the creator god of the Rapa Nui people of Easter Island.', 'Hubble found its small dark moon in 2016.'],
    stand: 'It is around -240 °C, so cold that methane freezes into ice on the ground.',
    visitors: ['No spacecraft yet. Everything we know comes from telescopes.']
  },
  eris: {
    records: ['Its discovery in 2005 led astronomers to create the "dwarf planet" category in 2006.', 'Slightly smaller than Pluto but about 27% more massive.', 'One orbit around the Sun takes about 558 years.'],
    stand: 'You would be so far away that sunlight would take more than 13 hours to reach you.',
    visitors: ['No spacecraft yet. Everything we know comes from telescopes.']
  },
  comet: {
    records: ['Returns about every 76 years; its next visit is in 2061.', 'Its nucleus is about 15 km long and darker than coal.', 'Seen and recorded by people for over 2,000 years.'],
    stand: 'Its gravity is so weak that you could jump right off it into space.',
    visitors: ['Giotto (ESA, 1986, passed within about 600 km)', 'Vega 1 and 2 (USSR, 1986)', 'Suisei and Sakigake (Japan, 1986)']
  },
  vesta: {
    records: ['Second-most-massive body in the Main Asteroid Belt, about 525 km wide.', 'Rheasilvia Peak rises about 22 km high, rivaling Olympus Mons on Mars.', 'Has a differentiated iron-nickel core, mantle, and crust like a mini planet.'],
    stand: 'Gravity is only 2.5% of Earth\'s — one playful hop would lift you 20 meters into the black sky above giant canyon troughs.',
    visitors: ['Dawn (NASA, orbited July 2011 – September 2012 before flying on to Ceres)']
  },
  phobos: {
    records: ['Orbits only 6,000 km above Mars — closer than any other major moon.', 'Zips around Mars three times a day, rising in the west and setting in the east.', 'Stickney Crater spans about 9 km, nearly half the width of the whole moon.'],
    stand: 'You would weigh less than an apple does on Earth; giant rusty Mars would fill over one-third of the overhead sky!',
    visitors: ['Mariner 9 (1971)', 'Viking 1 (1977)', 'Mars Express (ESA, close flybys)', 'MMX (JAXA sample-return mission planned)']
  },
  io: {
    records: ['Over 400 active volcanoes make it the most volcanic world known.', 'Loki Patera is a lava lake roughly 200 km across.', 'Tidal forces flex its solid rocky ground up and down by up to 100 meters.'],
    stand: 'Sulfur snow would drift silently down from towering umbrella plumes while giant striped Jupiter glowed huge above the horizon.',
    visitors: ['Pioneer 10 & 11 (1973-74)', 'Voyager 1 & 2 (1979, first active volcano spotted)', 'Galileo (1995-2003)', 'Juno (ultra-close 1,500-km flybys in 2023-24)']
  },
  ganymede: {
    records: ['Largest moon in the Solar System — about 8% wider than planet Mercury.', 'The ONLY moon known to generate its own internal magnetic field.', 'Hides a vast salty ocean beneath roughly 150 km of layered ice.'],
    stand: 'You could gaze up at shimmering polar auroras generated by the moon itself, dancing beneath colossal Jupiter.',
    visitors: ['Pioneer 10 (1973)', 'Voyager 1 & 2 (1979)', 'Galileo (1995-2003)', 'Juno (2021 flyby)', 'JUICE (ESA, arriving to orbit Ganymede in 2034)']
  },
  enceladus: {
    records: ['Reflects nearly 100% of sunlight — the brightest moon in the Solar System.', 'Blasts over 100 salty water-ice geysers from its south-polar Tiger Stripes.', 'Its plumes feed fresh ice crystals into Saturn\'s wide outer E Ring.'],
    stand: 'Microscopic snow would settle gently around your boots at just 1% of Earth\'s gravity while Saturn\'s razor-thin rings sliced the sky.',
    visitors: ['Voyager 1 & 2 (1980-81)', 'Cassini (2005-2015, flew directly through the active plumes)']
  },
  triton: {
    records: ['Only large moon in the Solar System with a backwards (retrograde) orbit.', 'One of the coldest measured surfaces: around -235 °C.', 'Erupts dark geysers of nitrogen gas 8 km straight up into its wispy sky.'],
    stand: 'Dim distant sunlight would glitter off pink nitrogen frost as wispy dark geyser plumes drifted sideways in thin icy winds.',
    visitors: ['Voyager 2 (August 1989, the only close flyby so far)']
  },
  sedna: {
    records: ['One of the reddest worlds ever observed in our Solar System.', 'Its stretched orbit swings from 76 AU all the way out to 937 AU!', 'One full Sedna year takes roughly 11,400 Earth years.'],
    stand: 'The Sun would shrink to a single piercing pinhead of light — you could easily block it out with the head of a pin held at arm\'s length.',
    visitors: ['No spacecraft yet. Discovered in 2003 from Palomar Observatory.']
  }
};

// Procedural 256x256 offscreen <canvas> orbital telescope portrait for worlds
// without embedded NASA/ESA base64 JPEGs (cached as PNG data URLs; zero broken <img>).
function synthWorldPortrait(bodyId) {
  if (typeof document === 'undefined') {
    return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  }
  const S = 256, cx = 128, cy = 128, R = 82;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Local deterministic RNG keyed by bodyId (no dependency on 02-materials-textures load order)
  let seed = 2166136261;
  for (let i = 0; i < bodyId.length; i++) seed = Math.imul(seed ^ bodyId.charCodeAt(i), 16777619);
  seed = (seed >>> 0) || 1337;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Deep starry obsidian backdrop
  const bg = ctx.createRadialGradient(cx - 24, cy - 22, 16, cx, cy, 178);
  bg.addColorStop(0, '#0a1122');
  bg.addColorStop(0.58, '#040712');
  bg.addColorStop(1, '#010207');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const starTints = ['#cfe4ff', '#ffffff', '#fff5dc', '#ffdcb8', '#a8ccff'];
  for (let i = 0; i < 95; i++) {
    const sx = rng() * S, sy = rng() * S;
    const sr = i > 88 ? (1.1 + rng() * 0.9) : (0.35 + Math.pow(rng(), 2.4) * 0.95);
    ctx.globalAlpha = i > 88 ? (0.65 + rng() * 0.35) : (0.22 + rng() * 0.62);
    ctx.fillStyle = starTints[Math.floor(rng() * starTints.length)];
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Subtle outer limb glow / signature plumes behind or around the disc
  const haloMap = {
    io: 'rgba(255,204,74,0.22)',
    enceladus: 'rgba(130,224,255,0.26)',
    triton: 'rgba(235,196,214,0.18)',
    ganymede: 'rgba(166,194,220,0.14)',
    vesta: 'rgba(196,190,180,0.11)',
    phobos: 'rgba(168,142,126,0.10)',
    sedna: 'rgba(218,86,62,0.20)'
  };
  const halo = ctx.createRadialGradient(cx - 10, cy - 10, R * 0.72, cx, cy, R * 1.42);
  halo.addColorStop(0, haloMap[bodyId] || 'rgba(150,185,225,0.14)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.42, 0, Math.PI * 2); ctx.fill();

  // Enceladus iconic south-polar icy geyser plumes spraying into dark space!
  if (bodyId === 'enceladus') {
    ctx.save();
    for (let j = 0; j < 7; j++) {
      const baseAngle = Math.PI * 0.5 + (j - 3) * 0.14 + (rng() - 0.5) * 0.04;
      const bx = cx + Math.cos(baseAngle) * (R - 2);
      const by = cy + Math.sin(baseAngle) * (R - 2);
      const len = 34 + (j % 3 === 1 ? 22 : 12) + rng() * 14;
      const spread = 12 + rng() * 10;
      const ex = bx + Math.cos(baseAngle) * len;
      const ey = by + Math.sin(baseAngle) * len;
      const pg = ctx.createLinearGradient(bx, by, ex, ey);
      pg.addColorStop(0, 'rgba(190,245,255,0.58)');
      pg.addColorStop(0.45, 'rgba(110,218,255,0.24)');
      pg.addColorStop(1, 'rgba(90,195,255,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(bx - 3, by);
      ctx.lineTo(ex - spread, ey);
      ctx.lineTo(ex + spread, ey);
      ctx.lineTo(bx + 3, by);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Io faint limb volcanic umbrella plume (Pele / Tvashtar style)
  if (bodyId === 'io') {
    ctx.save();
    const pa = -0.82;
    const px = cx + Math.cos(pa) * (R - 2), py = cy + Math.sin(pa) * (R - 2);
    const pg = ctx.createRadialGradient(px + 9, py - 9, 2, px + 11, py - 11, 28);
    pg.addColorStop(0, 'rgba(165,220,255,0.42)');
    pg.addColorStop(0.55, 'rgba(255,195,90,0.18)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px + 11, py - 11, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Helper: trace silhouette path (potato for Phobos, oblate cratered protoplanet for Vesta, sphere otherwise)
  const traceBody = () => {
    ctx.beginPath();
    if (bodyId === 'phobos') {
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = R * 1.07, ry = R * 0.80;
        const lump = 1 + 0.055 * Math.cos(a * 2 + 0.5) - 0.04 * Math.sin(a * 3 - 0.4) +
          0.024 * Math.cos(a * 5 + 1.1) - 0.05 * Math.exp(-Math.pow((a - 2.65) / 0.35, 2));
        const x = cx + Math.cos(a) * rx * lump;
        const y = cy + Math.sin(a) * ry * lump;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (bodyId === 'vesta') {
      const steps = 56;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = R * 1.06, ry = R * 0.87;
        // South-polar Rheasilvia flat/dented basin rim
        const dent = 0.065 * Math.exp(-Math.pow((a - Math.PI * 0.52) / 0.42, 2));
        const rug = 1 - dent + 0.018 * Math.sin(a * 4 + 0.7) + 0.012 * Math.cos(a * 7);
        const x = cx + Math.cos(a) * rx * rug;
        const y = cy + Math.sin(a) * ry * rug;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
    }
  };

  // Helper: draw shadowed bowl + bright sunlit rim crater
  const drawCrater = (x, y, r, bowlCol, rimCol, alpha = 0.7) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Bright rim on lower-right inner wall & upper-left outer edge
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = Math.max(0.8, r * 0.16);
    ctx.beginPath(); ctx.arc(x, y, r, -0.4, Math.PI * 0.9); ctx.stroke();
    // Bowl fill with directional shadow gradient (Sun upper-left)
    const cg = ctx.createRadialGradient(x + r * 0.28, y + r * 0.28, r * 0.08, x - r * 0.12, y - r * 0.12, r);
    cg.addColorStop(0, rimCol);
    cg.addColorStop(0.55, bowlCol);
    cg.addColorStop(1, 'rgba(12,10,10,0.82)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // 3. Clipped planet disc surface artwork
  ctx.save();
  traceBody();
  ctx.clip();

  const fillBase = (c0, c1, c2) => {
    const g = ctx.createRadialGradient(cx - 28, cy - 26, 10, cx, cy, R * 1.2);
    g.addColorStop(0, c0); g.addColorStop(0.6, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fillRect(cx - R - 20, cy - R - 20, (R + 20) * 2, (R + 20) * 2);
  };

  if (bodyId === 'io') {
    fillBase('#f9ea7a', '#e3ba3b', '#9e6918');
    // Mottled sulfur & greenish-ochre volcanic plains
    for (let i = 0; i < 42; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.9;
      const pr = 10 + rng() * 26;
      const cols = ['rgba(250,242,185,0.28)', 'rgba(218,132,32,0.34)', 'rgba(176,174,64,0.26)', 'rgba(168,72,22,0.25)'];
      const g = ctx.createRadialGradient(px, py, 1, px, py, pr);
      g.addColorStop(0, cols[i % cols.length]); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    // Reddish Pele pyroclastic fallout ring
    ctx.save();
    ctx.strokeStyle = 'rgba(186,58,22,0.58)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(cx + 22, cy + 16, 26, 20, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,92,28,0.28)'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.ellipse(cx + 22, cy + 16, 26, 20, -0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // Polar dusty olive-amber sulfur caps
    const pc = ctx.createLinearGradient(0, cy - R, 0, cy + R);
    pc.addColorStop(0, 'rgba(130,104,48,0.52)'); pc.addColorStop(0.2, 'rgba(0,0,0,0)');
    pc.addColorStop(0.8, 'rgba(0,0,0,0)'); pc.addColorStop(1, 'rgba(116,92,42,0.55)');
    ctx.fillStyle = pc; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // Dark volcanic calderas (paterae) + glowing magma fissures
    const vents = [[-22, -16, 11], [22, 16, 6], [-38, 18, 7], [8, -32, 8], [-4, 28, 6], [36, -14, 5], [-16, 4, 4.5]];
    for (const [vx, vy, vr] of vents) {
      ctx.fillStyle = 'rgba(185,78,20,0.5)';
      ctx.beginPath(); ctx.arc(cx + vx, cy + vy, vr * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b110c';
      ctx.beginPath(); ctx.ellipse(cx + vx, cy + vy, vr, vr * 0.72, rng() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6d1f';
      ctx.beginPath(); ctx.arc(cx + vx - vr * 0.15, cy + vy, Math.max(1.2, vr * 0.22), 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const vx = cx + (rng() - 0.5) * R * 1.5, vy = cy + (rng() - 0.5) * R * 1.5;
      ctx.fillStyle = 'rgba(34,20,12,0.72)';
      ctx.beginPath(); ctx.arc(vx, vy, 1.5 + rng() * 2.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (bodyId === 'enceladus') {
    fillBase('#ffffff', '#e6f2fa', '#a5c4dc');
    // Subtle glacial texture clouds
    for (let i = 0; i < 24; i++) {
      const px = cx + (rng() - 0.5) * R * 1.8, py = cy + (rng() - 0.5) * R * 1.6;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 14 + rng() * 20);
      g.addColorStop(0, i % 2 ? 'rgba(255,255,255,0.45)' : 'rgba(155,198,228,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fill();
    }
    // Delicate shallow craters across northern plains
    for (let i = 0; i < 18; i++) {
      const crX = cx + (rng() - 0.5) * R * 1.45;
      const crY = cy - R * 0.75 + rng() * R * 0.9;
      drawCrater(crX, crY, 2.5 + rng() * 6.5, '#cbdce8', '#ffffff', 0.45);
    }
    // Fine icy tectonic lineae across mid-latitudes
    ctx.strokeStyle = 'rgba(120,180,218,0.34)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 10; i++) {
      const y0 = cy - 12 + rng() * 44;
      ctx.beginPath();
      ctx.moveTo(cx - R, y0);
      ctx.quadraticCurveTo(cx + (rng() - 0.5) * 40, y0 + (rng() - 0.5) * 24, cx + R, y0 + (rng() - 0.5) * 20);
      ctx.stroke();
    }
    // Signature 4 parallel glowing cyan South Polar Tiger Stripes!
    for (let s = 0; s < 4; s++) {
      const yOff = cy + 36 + s * 9.5;
      const xShift = (s - 1.5) * 8;
      ctx.save();
      ctx.strokeStyle = 'rgba(56,214,255,0.45)'; ctx.lineWidth = 5.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 46 + xShift, yOff + 8);
      ctx.bezierCurveTo(cx - 16 + xShift, yOff - 5, cx + 16 + xShift, yOff + 5, cx + 44 + xShift, yOff - 9);
      ctx.stroke();
      ctx.strokeStyle = '#4be3ff'; ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.strokeStyle = '#d9fcff'; ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  } else if (bodyId === 'triton') {
    fillBase('#f2dfe0', '#cfaeb3', '#8c6973');
    // Dimpled cantaloupe terrain across upper/western hemisphere
    for (let i = 0; i < 65; i++) {
      const px = cx + (rng() - 0.55) * R * 1.85;
      const py = cy - R * 0.85 + rng() * R * 1.18;
      const rx = 5 + rng() * 9, ry = rx * (0.6 + rng() * 0.35);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(146,108,118,0.34)' : 'rgba(232,202,204,0.28)';
      ctx.strokeStyle = 'rgba(116,84,96,0.34)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    // Bright pale pink nitrogen-ice south polar cap
    const cap = ctx.createRadialGradient(cx - 6, cy + 56, 8, cx, cy + 44, 72);
    cap.addColorStop(0, 'rgba(250,236,240,0.92)');
    cap.addColorStop(0.62, 'rgba(235,204,212,0.72)');
    cap.addColorStop(1, 'rgba(210,175,185,0)');
    ctx.fillStyle = cap;
    ctx.fillRect(cx - R, cy, R * 2, R);
    // Dark wind-blown nitrogen geyser streaks across the cap
    for (let i = 0; i < 16; i++) {
      const gx = cx - 48 + rng() * 92, gy = cy + 20 + rng() * 44;
      const len = 10 + rng() * 18;
      const gg = ctx.createLinearGradient(gx, gy, gx + len, gy - len * 0.28);
      gg.addColorStop(0, 'rgba(56,42,48,0.72)');
      gg.addColorStop(1, 'rgba(56,42,48,0)');
      ctx.strokeStyle = gg; ctx.lineWidth = 2.0 + rng() * 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + len, gy - len * 0.28); ctx.stroke();
    }
  } else if (bodyId === 'ganymede') {
    fillBase('#d6cec4', '#aba094', '#6e655c');
    // Huge dark ancient Galileo Regio + Marius Regio patches
    const patches = [[-26, -24, 48, 38, -0.35], [34, 24, 40, 30, 0.45], [-44, 34, 30, 22, 0.2]];
    for (const [px, py, rx, ry, rot] of patches) {
      ctx.save();
      ctx.translate(cx + px, cy + py); ctx.rotate(rot);
      const pg = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
      pg.addColorStop(0, 'rgba(72,62,54,0.88)');
      pg.addColorStop(0.75, 'rgba(84,73,64,0.68)');
      pg.addColorStop(1, 'rgba(84,73,64,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Bright grooved icy sulci bands (Uruk Sulcus cutting diagonally across disc!)
    for (let b = 0; b < 14; b++) {
      const off = (b - 7) * 11;
      ctx.strokeStyle = b % 2 ? 'rgba(232,226,218,0.44)' : 'rgba(202,194,184,0.32)';
      ctx.lineWidth = 2.6 + (b % 3) * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - R - 8, cy + off + 36);
      ctx.quadraticCurveTo(cx + off * 0.3, cy + off - 10, cx + R + 8, cy + off - 34);
      ctx.stroke();
    }
    // Ancient craters + bright fresh icy ray craters (Osiris / Tros style)
    for (let i = 0; i < 22; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2 + rng() * 5.5, '#7e746a', '#ded8d0', 0.55);
    }
    for (const [rx, ry, rr] of [[18, -18, 16], [-12, 32, 13], [36, -2, 10]]) {
      ctx.save();
      ctx.translate(cx + rx, cy + ry);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + rng() * 0.3;
        const l = rr * (0.7 + rng() * 0.8);
        ctx.strokeStyle = 'rgba(246,248,255,0.45)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.stroke();
      }
      ctx.fillStyle = '#f8fbff';
      ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (bodyId === 'phobos') {
    fillBase('#a69486', '#7a6b60', '#453b34');
    // Regolith mottling
    for (let i = 0; i < 36; i++) {
      const px = cx + (rng() - 0.5) * R * 2, py = cy + (rng() - 0.5) * R * 1.6;
      ctx.fillStyle = i % 2 ? 'rgba(195,176,162,0.14)' : 'rgba(42,34,29,0.22)';
      ctx.beginPath(); ctx.arc(px, py, 6 + rng() * 18, 0, Math.PI * 2); ctx.fill();
    }
    // Signature parallel groove chains sweeping across Phobos
    ctx.strokeStyle = 'rgba(46,38,33,0.38)'; ctx.lineWidth = 1.5;
    for (let g = 0; g < 11; g++) {
      const gy = cy - 42 + g * 8.5;
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.1, gy - 14);
      ctx.quadraticCurveTo(cx, gy + 8, cx + R * 1.1, gy + 16);
      ctx.stroke();
    }
    // Giant iconic Stickney Crater on sunlit left side!
    drawCrater(cx - 26, cy - 4, 28, '#5a4e46', '#cbb9aa', 0.92);
    drawCrater(cx - 32, cy - 9, 8.5, '#473c35', '#b8a596', 0.8); // Limtoc inside Stickney!
    // Dense overlapping smaller craters
    for (let i = 0; i < 34; i++) {
      const px = cx + (rng() - 0.5) * R * 1.85, py = cy + (rng() - 0.5) * R * 1.35;
      if (Math.hypot(px - (cx - 26), py - (cy - 4)) < 26) continue;
      drawCrater(px, py, 1.8 + rng() * 7.2, '#5e5148', '#b8a89c', 0.72);
    }
  } else if (bodyId === 'vesta') {
    fillBase('#d1cac0', '#9c958b', '#5e5850');
    // Basaltic albedo variation (bright eucrite plains & dark carbonaceous patches)
    for (let i = 0; i < 34; i++) {
      const px = cx + (rng() - 0.5) * R * 2, py = cy + (rng() - 0.5) * R * 1.7;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(54,50,46,0.25)' : 'rgba(235,230,222,0.16)';
      ctx.beginPath(); ctx.arc(px, py, 8 + rng() * 20, 0, Math.PI * 2); ctx.fill();
    }
    // Equatorial Divalia Fossae parallel canyon troughs
    for (let t = 0; t < 5; t++) {
      const ty = cy - 6 + t * 6.5;
      ctx.strokeStyle = 'rgba(42,38,34,0.42)'; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.1, ty + 6);
      ctx.quadraticCurveTo(cx, ty - 6, cx + R * 1.1, ty + 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225,220,212,0.26)'; ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.1, ty + 4.5);
      ctx.quadraticCurveTo(cx, ty - 7.5, cx + R * 1.1, ty + 6.5);
      ctx.stroke();
    }
    // Massive South Polar Rheasilvia Basin + lit 22-km central peak!
    ctx.fillStyle = 'rgba(66,61,56,0.52)';
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + 52, 54, 22, 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(218,212,202,0.55)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + 52, 54, 22, 0.04, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    const pk = ctx.createRadialGradient(cx - 2, cy + 48, 1, cx + 2, cy + 52, 14);
    pk.addColorStop(0, '#e8e2d8'); pk.addColorStop(0.55, '#8c857b'); pk.addColorStop(1, 'rgba(66,61,56,0)');
    ctx.fillStyle = pk; ctx.beginPath(); ctx.arc(cx + 2, cy + 52, 14, 0, Math.PI * 2); ctx.fill();
    // Iconic "Snowman" triple craters (Marcia, Calpurnia, Minucia) + scattered craters
    drawCrater(cx - 18, cy - 26, 13, '#7a736a', '#ded8ce', 0.8);
    drawCrater(cx - 4, cy - 35, 9.5, '#7a736a', '#ded8ce', 0.78);
    drawCrater(cx + 6, cy - 41, 6, '#7a736a', '#ded8ce', 0.76);
    for (let i = 0; i < 28; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.8, cy - R * 0.75 + rng() * R * 1.15, 2 + rng() * 6.5, '#6e675f', '#d2cbc0', 0.65);
    }
  } else if (bodyId === 'sedna') {
    fillBase('#d65c42', '#9e3322', '#4a120d');
    // Rich mottled crimson tholin plains & faint dusty rose-ochre frost patches
    for (let i = 0; i < 36; i++) {
      const px = cx + (rng() - 0.5) * R * 1.85, py = cy + (rng() - 0.5) * R * 1.85;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 14 + rng() * 26);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(244,158,126,0.28)' : 'rgba(72,16,12,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, 40, 0, Math.PI * 2); ctx.fill();
    }
    // Subtle pale methane-nitrogen polar frost sheen
    const np = ctx.createRadialGradient(cx - 12, cy - 66, 2, cx, cy - 62, 42);
    np.addColorStop(0, 'rgba(248,208,194,0.45)'); np.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = np; ctx.fillRect(cx - R, cy - R, R * 2, R);
    for (let i = 0; i < 16; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.5, cy + (rng() - 0.5) * R * 1.5, 2.5 + rng() * 6, '#6e1d14', '#e3876f', 0.42);
    }
  } else {
    // Graceful generic fallback for scenic moons (callisto, mimas, iapetus, miranda, etc.)
    const body = (typeof SOLAR_BODIES !== 'undefined') &&
      (SOLAR_BODIES.find(x => x.id === bodyId) || SOLAR_BODIES.flatMap(x => x.moons || []).find(x => x.id === bodyId));
    const hex = (n, fb) => '#' + ((typeof n === 'number' ? n : fb) >>> 0).toString(16).padStart(6, '0');
    fillBase(hex(body && body.color, 0xb8c0cc), hex(body && body.color, 0x8e96a3), hex(body && body.accent, 0x525864));
    if (bodyId === 'iapetus') {
      ctx.fillStyle = 'rgba(38,26,20,0.86)';
      ctx.beginPath(); ctx.ellipse(cx - 26, cy + 4, R * 0.72, R * 1.05, 0.12, 0, Math.PI * 2); ctx.fill();
    } else if (bodyId === 'mimas') {
      drawCrater(cx - 16, cy - 6, 26, '#878e99', '#e6ecf2', 0.9);
    }
    for (let i = 0; i < 24; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2 + rng() * 6, '#5e626b', '#dce2ea', bodyId === 'callisto' ? 0.75 : 0.48);
    }
  }

  // 4. Realistic 3D sunlit terminator shading + subtle night-side starlight fill
  const shade = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.34, R * 0.14, cx - R * 0.08, cy - R * 0.06, R * 1.24);
  shade.addColorStop(0, 'rgba(255,252,244,0.14)');
  shade.addColorStop(0.52, 'rgba(0,0,0,0)');
  shade.addColorStop(0.76, 'rgba(4,8,20,0.48)');
  shade.addColorStop(0.94, 'rgba(2,5,14,0.86)');
  shade.addColorStop(1, 'rgba(1,3,10,0.95)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - R - 20, cy - R - 20, (R + 20) * 2, (R + 20) * 2);

  // Crisp sunlit upper-left limb highlight
  ctx.strokeStyle = bodyId === 'enceladus' ? 'rgba(220,250,255,0.55)' : 'rgba(255,248,236,0.28)';
  ctx.lineWidth = 2.2;
  traceBody();
  ctx.stroke();

  ctx.restore();
  return c.toDataURL('image/png');
}

// Short object URLs (one decode, no megabyte strings in innerHTML).
// Keeps exact PHOTO_DATA path for all 18 embedded NASA/ESA photographs; synthesizes
// crisp 256x256 orbital telescope portraits when a world has no embedded JPEG.
const _photoUrls = {};
function photoUrl(bodyId) {
  if (_photoUrls[bodyId]) return _photoUrls[bodyId];
  const b64 = PHOTO_DATA[bodyId];
  if (!b64) return (_photoUrls[bodyId] = synthWorldPortrait(bodyId));
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return (_photoUrls[bodyId] = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })));
}

function photoCaption(bodyId) {
  const p = WORLD_PHOTOS[bodyId];
  return p ? `${PHOTO_KIND_LABEL[p.kind]} · ${p.by} · ${p.year} · ${p.credit}` : '';
}

// Photo unlocked in the Space Log: captured with the telescope or landed on.
// v2 missed plain landings: enterPlanetSurface records them in SAVE.friends.
function isPhotoUnlocked(bodyId) {
  const word = WORLD_MISSIONS.find(m => m.bodyId === bodyId)?.word;
  return !!(SAVE.photos && SAVE.photos[bodyId]) || !!(SAVE.scannedLandmarks && SAVE.scannedLandmarks[bodyId]) ||
    !!(SAVE.worldStamps && SAVE.worldStamps[bodyId]) || !!(word && SAVE.friends && SAVE.friends[word]);
}
