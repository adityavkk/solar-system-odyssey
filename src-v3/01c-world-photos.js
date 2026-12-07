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
  comet: { kind: 'telescope', by: 'Ground-based telescope (International Halley Watch)', year: 1986, credit: 'NASA/W. Liller', note: 'Taken on 8 March 1986 from Easter Island during Halley\'s last pass near the Sun.' }
};

const PHOTO_KIND_LABEL = {
  spacecraft: 'Spacecraft photograph',
  telescope: 'Telescope photograph',
  unresolved: 'Real telescope frame (world unresolved)'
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
  }
};

// Short object URLs (one decode, no megabyte strings in innerHTML).
const _photoUrls = {};
function photoUrl(bodyId) {
  if (_photoUrls[bodyId]) return _photoUrls[bodyId];
  const b64 = PHOTO_DATA[bodyId];
  if (!b64) return (_photoUrls[bodyId] = `real-images/optimized/${bodyId}.jpg`);
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return (_photoUrls[bodyId] = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })));
}

function photoCaption(bodyId) {
  const p = WORLD_PHOTOS[bodyId];
  return p ? `${PHOTO_KIND_LABEL[p.kind]} · ${p.by} · ${p.year} · ${p.credit}` : '';
}

// Photo unlocked in the Space Log: captured with the telescope, landed on, scanned, or stamped.
function isPhotoUnlocked(bodyId) {
  const m = typeof WORLD_MISSIONS !== 'undefined' ? WORLD_MISSIONS.find(x => x.bodyId === bodyId) : null;
  const word = m ? m.word : bodyId;
  return !!(SAVE.photos && SAVE.photos[bodyId]) ||
    !!(SAVE.friends && (SAVE.friends[bodyId] || SAVE.friends[word])) ||
    !!(SAVE.scannedLandmarks && SAVE.scannedLandmarks[bodyId] && Object.keys(SAVE.scannedLandmarks[bodyId]).length > 0) ||
    !!(SAVE.worldStamps && SAVE.worldStamps[bodyId]);
}
