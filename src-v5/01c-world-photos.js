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
  vesta: { kind: 'spacecraft', by: 'Dawn Framing Camera (PIA14321)', year: 2011, credit: 'NASA/JPL-Caltech/UCLA/MPS/DLR/IDA', note: 'Real Dawn orbital spacecraft view of Vesta\'s battered protoplanet crust, equatorial troughs, and south-polar Rheasilvia basin.' },
  phobos: { kind: 'spacecraft', by: 'Mars Reconnaissance Orbiter HiRISE (PIA10368)', year: 2008, credit: 'NASA/JPL-Caltech/University of Arizona', note: 'Enhanced-color HiRISE view of Phobos from 6,800 km showing the 9-km Stickney Crater and radiating surface grooves.' },
  io: { kind: 'spacecraft', by: 'Galileo SSI (PIA02308)', year: 1999, credit: 'NASA/JPL/University of Arizona', note: 'True-color global mosaic of volcanic Io showing golden sulfur plains, dark active calderas, and red pyroclastic deposits.' },
  ganymede: { kind: 'spacecraft', by: 'Voyager & Galileo Global Mosaic (PIA17902)', year: 2014, credit: 'USGS Astrogeology Science Center/Wheaton/ASU/NASA/JPL-Caltech', note: 'Global spacecraft geological map contrasting ancient dark Galileo Regio against bright grooved icy bands.' },
  enceladus: { kind: 'spacecraft', by: 'Cassini ISS (PIA11684)', year: 2009, credit: 'NASA/JPL/Space Science Institute', note: 'Cassini view of snowy Enceladus\'s leading hemisphere, sculpted by bright tectonic troughs and fresh plume frost.' },
  triton: { kind: 'spacecraft', by: 'Voyager 2 ISS (PIA00317)', year: 1989, credit: 'NASA/JPL/USGS', note: 'Global color mosaic from Voyager 2 highlighting Triton\'s pink-tan cantaloupe terrain and dark nitrogen geyser streaks.' },
  sedna: { kind: 'simulated', by: 'Modeled on Palomar & Hubble spectroscopy', year: 2004, credit: 'Synthesized orbital portrait (ref: NASA/ESA/Caltech)', note: 'No spacecraft has visited Sedna yet; telescopes reveal one of the reddest, icy dwarf-planet candidates known.' },
  callisto: { kind: 'spacecraft', by: 'Galileo SSI (PIA00514)', year: 1997, credit: 'NASA/JPL/ASU', note: 'Close spacecraft view of Callisto\'s ancient dark cratered crust scarred by a striking chain of bright icy impact craters.' },
  mimas: { kind: 'spacecraft', by: 'Cassini ISS (PIA12679)', year: 2010, credit: 'NASA/JPL/Space Science Institute', note: 'Cassini close view of battered icy Mimas, known for the colossal 130-km Herschel Crater.' },
  iapetus: { kind: 'spacecraft', by: 'Cassini ISS (PIA08384)', year: 2007, credit: 'NASA/JPL/Space Science Institute', note: 'Cassini spacecraft mosaic capturing Iapetus\'s extreme contrast between bright snowy terrain and coal-dark Cassini Regio.' },
  miranda: { kind: 'spacecraft', by: 'Voyager 2 ISS (PIA01490)', year: 1986, credit: 'NASA/JPL/USGS', note: 'South polar Voyager 2 mosaic revealing Miranda\'s bright icy Inverness Chevron, grooved coronae, and sheer tectonic cliffs.' },
  charon: { kind: 'spacecraft', by: 'New Horizons MVIC (PIA19966)', year: 2015, credit: 'NASA/JHU-APL/SwRI', note: 'Enhanced-color New Horizons portrait showing Charon\'s dark crimson Mordor Macula polar cap and Serenity Chasma canyon belt.' },
  quaoar: { kind: 'simulated', by: 'Modeled on CHEOPS occultation & Webb spectra', year: 2023, credit: 'Synthesized orbital portrait (ref: ESA/NASA/L. Morgado)', note: 'No spacecraft has visited Quaoar; stellar occultations revealed a rule-breaking icy ring orbiting far beyond the Roche limit.' },
  gonggong: { kind: 'simulated', by: 'Modeled on Hubble, Herschel & Webb photometry', year: 2019, credit: 'Synthesized orbital portrait (ref: NASA/ESA/Caltech)', note: 'No spacecraft has visited Gonggong; telescopes indicate a deep ruby-crimson tholin surface with bright water-ice frost.' },
  pallas: { kind: 'simulated', by: 'Modeled on VLT/SPHERE adaptive-optics maps', year: 2020, credit: 'Synthesized orbital portrait (ref: ESO/M. Marsset et al.)', note: 'Orbital portrait showing Pallas\'s heavily overlapping "golf ball" impact craters across an oblate gray silicate crust.' },
  chariklo: { kind: 'simulated', by: 'Modeled on ESO stellar occultation & Webb spectra', year: 2014, credit: 'Synthesized orbital portrait (ref: ESO/Braga-Ribas et al.)', note: 'Orbital portrait illustrating the dark Centaur asteroid encircled by its twin narrow icy rings, Oiapoque and Chuí.' },
  orcus: { kind: 'simulated', by: 'Modeled on Hubble & VLT infrared spectroscopy', year: 2019, credit: 'Synthesized orbital portrait (ref: NASA/ESA/ESO)', note: 'No spacecraft has visited Orcus; infrared spectra show bright crystalline water ice and hints of ammonia frost.' },
  planet_nine: { kind: 'simulated', by: 'Artist\'s scientific visualization (Hypothetical)', year: 2024, credit: 'Synthesized concept portrait (unconfirmed candidate)', note: 'Planet Nine has NOT been directly observed! Visualization shows a hypothetical cold blue banded super-Earth far beyond Neptune.' },
  // v5.5 new landable & outer worlds
  deimos: { kind: 'spacecraft', by: 'Mars Reconnaissance Orbiter HiRISE (PIA11826)', year: 2009, credit: 'NASA/JPL-Caltech/University of Arizona', note: 'High-resolution HiRISE view of Mars\'s smooth, dust-blanketed outer moon Deimos.' },
  tethys: { kind: 'spacecraft', by: 'Cassini ISS (PIA20518)', year: 2016, credit: 'NASA/JPL-Caltech/Space Science Institute', note: 'Cassini spacecraft portrait of pure-ice Tethys showcasing the giant 445-km Odysseus Crater and bright frosty plains.' },
  dione: { kind: 'spacecraft', by: 'Cassini ISS (PIA18434)', year: 2014, credit: 'NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute', note: 'Global color map from Cassini highlighting Dione\'s dazzling Eurotas Chasmata wispy tectonic ice cliffs.' },
  rhea: { kind: 'spacecraft', by: 'Cassini ISS (PIA18438)', year: 2014, credit: 'NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute', note: 'Global color map of Saturn\'s second-largest moon Rhea showing Tirawa Basin, wispy ice canyons, and fresh bright ray craters.' },
  ariel: { kind: 'spacecraft', by: 'Voyager 2 ISS (PIA00037)', year: 1986, credit: 'NASA/JPL', note: 'Closest-approach Voyager 2 view of Uranus\'s brightest moon Ariel sliced by deep icy graben valleys.' },
  oberon: { kind: 'spacecraft', by: 'Voyager 2 ISS (PIA00034)', year: 1986, credit: 'NASA/JPL', note: 'Closest-approach Voyager 2 photograph of Oberon showing dark-floored Hamlet Crater and bright icy ejecta rays.' },
  hyperion: { kind: 'simulated', by: 'Modeled on Cassini ISS close flyby', year: 2005, credit: 'Synthesized orbital portrait (ref: NASA/JPL/SSI)', note: 'Orbital portrait showing Hyperion\'s irregular buff sponge-like shape packed with deep, dark-floored porous craters.' },
  umbriel: { kind: 'simulated', by: 'Modeled on Voyager 2 ISS flyby', year: 1986, credit: 'Synthesized orbital portrait (ref: NASA/JPL/USGS)', note: 'Orbital portrait of dark, ancient cratered Umbriel crowned by the mysterious gleaming white frost ring of Wunda Crater.' },
  nereid: { kind: 'simulated', by: 'Modeled on Voyager 2 & ground photometry', year: 1989, credit: 'Synthesized orbital portrait (ref: NASA/JPL)', note: 'Orbital portrait of dusty silver-gray Nereid, Neptune\'s distant outer moon on a wildly stretched 0.75-eccentricity orbit.' },
  hygiea: { kind: 'simulated', by: 'Modeled on VLT/SPHERE adaptive-optics maps', year: 2019, credit: 'Synthesized orbital portrait (ref: ESO/P. Vernazza et al.)', note: 'Orbital portrait showing 10 Hygiea\'s surprisingly round, dark carbon-rich crust smoothed after an ancient giant impact.' },
  chiron: { kind: 'simulated', by: 'Modeled on stellar occultations & IR spectra', year: 2023, credit: 'Synthesized orbital portrait (ref: Ortiz et al./MIT/ESO)', note: 'No spacecraft has visited 2060 Chiron; occultations reveal an evolving delicate icy ring disc and periodic cometary coma.' }
};

// Honest fallback labels used automatically if sibling sky-media/worlds/*.jpg is unavailable offline.
const _SIMULATED_PHOTO_META = {
  vesta: { by: 'Modeled on Dawn Framing Camera maps', year: 2011, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/UCLA)', note: 'Orbital portrait showing Vesta\'s battered oblate crust, equatorial Divalia canyons, and the south-polar Rheasilvia basin.' },
  phobos: { by: 'Modeled on Mars Reconnaissance Orbiter HiRISE', year: 2008, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/UA)', note: 'Orbital portrait of Phobos\'s lumpy potato shape, the huge 9-km Stickney Crater, and parallel surface groove chains.' },
  io: { by: 'Modeled on Galileo & JunoCam mosaics', year: 2024, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech)', note: 'Orbital portrait of golden sulfur plains, dark active lava calderas like Loki Patera, and the crimson Pele pyroclastic ring.' },
  ganymede: { by: 'Modeled on Galileo & Juno flyby imagery', year: 2021, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech)', note: 'Orbital portrait contrasting dark ancient Galileo Regio against bright grooved icy bands and fresh ray craters.' },
  enceladus: { by: 'Modeled on Cassini ISS mosaics', year: 2008, credit: 'Synthesized orbital portrait (ref: NASA/JPL/SSI)', note: 'Orbital portrait showing snow-white ice plains, electric-cyan south-polar Tiger Stripes, and active water-ice geyser plumes.' },
  triton: { by: 'Modeled on Voyager 2 ISS flyby mosaic', year: 1989, credit: 'Synthesized orbital portrait (ref: NASA/JPL/USGS)', note: 'Orbital portrait highlighting pink-tan dimpled cantaloupe terrain and dark wind-blown nitrogen geyser streaks.' },
  callisto: { by: 'Modeled on Galileo SSI global mosaic', year: 2001, credit: 'Synthesized orbital portrait (ref: NASA/JPL/DLR)', note: 'Orbital portrait showing Callisto\'s ancient dark cratered crust peppered with bright ice pips and the huge Valhalla multi-ring basin.' },
  mimas: { by: 'Modeled on Cassini ISS close flyby', year: 2010, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/SSI)', note: 'Orbital portrait highlighting the iconic 130-km Herschel Crater and its tall central mountain peak across icy Mimas.' },
  iapetus: { by: 'Modeled on Cassini ISS two-tone mosaic', year: 2007, credit: 'Synthesized orbital portrait (ref: NASA/JPL/SSI)', note: 'Orbital portrait showing coal-dark Cassini Regio meeting snow-bright Roncevaux Terra across the 20-km equatorial mountain ridge.' },
  miranda: { by: 'Modeled on Voyager 2 ISS mosaic', year: 1986, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/USGS)', note: 'Orbital portrait showing Miranda\'s bright icy Inverness Chevron, grooved corona tracks, and sheer Verona Rupes cliff.' },
  charon: { by: 'Modeled on New Horizons LORRI + MVIC flyby', year: 2015, credit: 'Synthesized orbital portrait (ref: NASA/JHU-APL/SwRI)', note: 'Orbital portrait depicting the crimson Mordor Macula north polar cap, Serenity Chasma canyon belt, and smooth Vulcan Planitia.' },
  deimos: { by: 'Modeled on MRO HiRISE flyby imagery', year: 2009, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/UA)', note: 'Orbital portrait of Deimos\'s smooth dust-blanketed irregular shape and muted Swift and Voltaire craters.' },
  tethys: { by: 'Modeled on Cassini ISS global mosaics', year: 2016, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/SSI)', note: 'Orbital portrait highlighting colossal 445-km Odysseus Crater and the 2,000-km Ithaca Chasma rift valley.' },
  dione: { by: 'Modeled on Cassini ISS global mosaics', year: 2014, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/SSI)', note: 'Orbital portrait showing Dione\'s braided bright Eurotas Chasmata tectonic ice cliffs.' },
  rhea: { by: 'Modeled on Cassini ISS global mosaics', year: 2014, credit: 'Synthesized orbital portrait (ref: NASA/JPL-Caltech/SSI)', note: 'Orbital portrait displaying ancient Tirawa Basin, wispy fracture canyons, and bright Inktomi ice rays.' },
  ariel: { by: 'Modeled on Voyager 2 ISS mosaic', year: 1986, credit: 'Synthesized orbital portrait (ref: NASA/JPL)', note: 'Orbital portrait showing Ariel\'s bright icy plains sliced by Kachina Chasmata graben valleys.' },
  oberon: { by: 'Modeled on Voyager 2 ISS mosaic', year: 1986, credit: 'Synthesized orbital portrait (ref: NASA/JPL)', note: 'Orbital portrait of reddish-gray Oberon featuring dark-floored Hamlet Crater and bright impact rays.' }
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
  },
  callisto: {
    records: ['Oldest, most heavily cratered landscape in the Solar System (~4 billion years old).', 'Valhalla multi-ring impact basin ripples roughly 3,800 km wide.', 'Almost as big as planet Mercury (4,821 km vs 4,879 km).'],
    stand: 'You would see a starry dark sky filled with striped Jupiter while far safer from radiation than on Europa or Io.',
    visitors: ['Pioneer 10 & 11 (1973-74)', 'Voyager 1 & 2 (1979)', 'Galileo (1995-2003)', 'JUICE (ESA, 21 planned flybys in the 2030s)']
  },
  mimas: {
    records: ['Herschel Crater is 130 km across — one-third the diameter of the whole moon.', 'Sweeps out Saturn\'s 4,800-km-wide Cassini Division via 2:1 orbital resonance.', 'Cassini wobble studies in 2024 pointed to a possible young buried ocean.'],
    stand: 'Gravity is only 0.6% of Earth\'s — a casual hop could carry you dozens of meters up above icy crater terraces while Saturn fills half the sky.',
    visitors: ['Pioneer 11 (1979)', 'Voyager 1 & 2 (1980-81)', 'Cassini (2005-2017 close flybys)']
  },
  iapetus: {
    records: ['Extreme two-tone brightness: snowy trailing side is over 10× brighter than soot-dark Cassini Regio.', 'A walnut-like equatorial mountain ridge rises up to 20 km tall.', 'Orbits on a tilted plane, giving grand tilted views of Saturn\'s whole ring system.'],
    stand: 'Unlike Saturn\'s closer inner moons that only see the rings edge-on, from Iapetus you could gaze out at Saturn\'s full shining ring oval.',
    visitors: ['Voyager 1 & 2 (1980-81)', 'Cassini (close 1,640-km flyby in September 2007)']
  },
  miranda: {
    records: ['Home to Verona Rupes — a sheer ~20-km ice cliff, tallest known cliff in the Solar System.', 'Features giant grooved oval "coronae" and a striking bright icy chevron.', 'Smallest of Uranus\'s five major spherical moons (472 km across).'],
    stand: 'Dropping gently off Verona Rupes in Miranda\'s tiny 0.008g gravity would feel like a 12-minute slow-motion parachute glide.',
    visitors: ['Voyager 2 (January 1986, passed just 29,000 km away)']
  },
  charon: {
    records: ['Over half as wide as Pluto (1,212 km), forming a true binary system.', 'North pole cap Mordor Macula is painted crimson by methane escaping Pluto.', 'Serenity Chasma canyon belt runs over 1,000 km long and up to 7-9 km deep.'],
    stand: 'On the near side, giant heart-marked Pluto would hang permanently frozen in one spot of the sky — never rising and never setting.',
    visitors: ['New Horizons (14 July 2015 flyby)']
  },
  quaoar: {
    records: ['Encircled by icy rings orbiting over 7 radii out — far beyond the classical Roche limit!', 'About 1,090 km across with a small outer moon named Weywot.', 'Named after the creator force in Tongva mythology of Southern California.'],
    stand: 'Sunlight is nearly 2,000 times dimmer than on Earth, softly glinting off thin far-out icy ring arcs sweeping overhead.',
    visitors: ['No spacecraft yet. Rings discovered in 2023 via stellar occultations (CHEOPS & ground telescopes).']
  },
  gonggong: {
    records: ['One of the largest and reddest known dwarf planets in the Scattered Disc (~1,230 km wide).', 'Orbits in a 3:10 resonance with Neptune, ranging from 34 AU to 101 AU.', 'Accompanied by a small dark moon named Xiangliu.'],
    stand: 'Deep ruby-colored tholin frost crunches underfoot under a pitch-black sky at -243 °C, with a day almost the same length as Earth\'s (22.4 h).',
    visitors: ['No spacecraft yet. Discovered in 2007 from Palomar Observatory; named in 2020.']
  },
  pallas: {
    records: ['Third-largest asteroid in the Main Belt (~512 km wide), discovered in 1802.', 'Travels on an unusually steep 34.8° orbital tilt relative to the ecliptic.', 'So densely packed with overlapping craters that VLT images earned it a "golf ball" nickname.'],
    stand: 'High-angle impacts have sculpted sharp terraced rims across every horizon, with tiny 2% Earth gravity.',
    visitors: ['No spacecraft yet. Steep orbital tilt makes rendezvous fuel-hungry!']
  },
  chariklo: {
    records: ['Smallest known body in the Solar System with rings (~250 km across).', 'Twin delicate icy rings named Oiapoque and Chuí are just 7 km and 3 km wide.', 'Largest known Centaur — an icy minor planet wandering between Saturn and Uranus.'],
    stand: 'Standing at mid-latitudes you would see two crisp razor-thin silver ribbons arching cleanly from horizon to horizon.',
    visitors: ['No spacecraft yet. Rings discovered by stellar occultation in 2013 (confirmed by JWST in 2022).']
  },
  orcus: {
    records: ['Nicknamed the "anti-Pluto" — shares Pluto\'s 2:3 Neptune resonance on the opposite side of its orbit!', 'Bright spectrum reveals crystalline water ice on its ~910-km surface.', 'Forms a tight binary pair with large darker moon Vanth (443 km wide).'],
    stand: 'Large reddish-gray Vanth would hover steadily overhead above gleaming frosty plains at -229 °C.',
    visitors: ['No spacecraft yet. Discovered in 2004 from Palomar Observatory.']
  },
  planet_nine: {
    records: ['UNCONFIRMED hypothetical world — not yet spotted directly by any telescope.', 'Proposed ~5–6 Earth-mass icy super-Earth to explain clustered extreme Kuiper Belt orbits.', 'If real, its huge orbit could take thousands of Earth years around the Sun.'],
    stand: 'At ~280 AU the Sun would shine nearly 80,000 times fainter than on Earth — only a dazzling pinpoint star above cold sapphire methane clouds.',
    visitors: ['None — Vera C. Rubin Observatory and future deep-sky surveys will test whether it exists!']
  },
  deimos: {
    records: ['Tiny outer moon of Mars (~12.4 km avg width), blanketed in up to 100 m of smooth dust.', 'Orbits beyond Mars\'s synchronous radius (30.3 h), so it slowly drifts outward away from Mars.', 'Its two named craters — Swift and Voltaire — honor authors who wrote of two Martian moons before 1877.'],
    stand: 'Escape velocity is only ~20 km/h — a strong bike sprint off a ramp could launch you right into orbit around Mars!',
    visitors: ['Viking 2 (1977 flyby)', 'Mars Reconnaissance Orbiter (2009 HiRISE)', 'Emirates Mars Mission Hope (2023 ultra-close 100-km flyby)', 'MMX (planned flybys)']
  },
  tethys: {
    records: ['Made almost purely of water ice — density 0.98 g/cm³, lighter than liquid water!', 'Odysseus Crater spans 445 km (~42% of Tethys\'s diameter), while Ithaca Chasma stretches ~2,000 km.', 'Shares its orbit with two tiny Trojan moons: Telesto (L4) and Calypso (L5).'],
    stand: 'You would walk across dazzling snow-white ice refreshed constantly by E-ring spray while Saturn arched huge overhead.',
    visitors: ['Pioneer 11 (1979)', 'Voyager 1 & 2 (1980-81)', 'Cassini (2005-2017 multiple close flybys)']
  },
  dione: {
    records: ['Braided Eurotas Chasmata "wisps" are sheer bright tectonic ice cliffs hundreds of meters tall.', 'Drives a 2:1 orbital resonance with Enceladus that helps keep Enceladus\'s ocean warm and erupting.', 'Shares its orbit with Trojan moons Helene (L4) and Polydeuces (L5).'],
    stand: 'Looking up from a dark dusty plain you would see razor-sharp gleaming white fault scarps soaring like frozen skyscrapers.',
    visitors: ['Voyager 1 & 2 (1980-81)', 'Cassini (five targeted close flybys, closest 99 km in 2011)']
  },
  rhea: {
    records: ['Saturn\'s second-largest moon (~1,528 km across) and 9th-largest moon in the Solar System.', 'Surrounded by a whisper-thin oxygen and carbon dioxide exosphere discovered by Cassini in 2010.', 'Hosts 360-km Tirawa Basin plus blindingly bright young ray crater Inktomi ("The Splat").'],
    stand: 'Billions of years of crisp overlapping white craters would glitter beneath a faint knife-edge view of Saturn\'s rings.',
    visitors: ['Voyager 1 & 2 (1980-81)', 'Cassini (multiple flybys, closest 69 km in 2011)']
  },
  hyperion: {
    records: ['Ultra-low density (~0.54 g/cm³) — over 40% empty pore space like a giant cosmic sea sponge!', 'Tumbles chaotically due to a 4:3 orbital resonance with giant Titan; no fixed length of day.', 'Deep dark-floored cup craters trap sunlight while static charge once zapped Cassini with an electron beam.'],
    stand: 'Every single sunrise would arrive from a wildly unpredictable direction while you floated above honeycomb crater pits.',
    visitors: ['Voyager 2 (1981)', 'Cassini (dramatic 505-km close flyby in September 2005)']
  },
  ariel: {
    records: ['Brightest and youngest-looking of Uranus\'s five major moons (~1,158 km across).', 'Sliced by Kachina Chasmata and sprawling graben valleys over 600 km long paved by icy resurfacing.', 'JWST detected rich CO₂ and carbon monoxide ice deposits hinting at possible interior replenishment.'],
    stand: 'Pale turquoise Uranus would loom softly overhead as smooth frozen rift-valley floors stretched between jagged canyon walls.',
    visitors: ['Voyager 2 (January 1986, imaged ~35% of the moon — its sunlit southern hemisphere)']
  },
  umbriel: {
    records: ['Darkest of Uranus\'s five classic moons — reflects only about half as much light as neighbor Ariel.', 'Ancient, heavily cratered ~1,169-km surface with almost no recent geologic resurfacing.', 'Crowned near the equator by Wunda, a 131-km crater holding a puzzling glowing ring of bright frost.'],
    stand: 'Even at noon the charcoal-slate ice would look eerily dim — except for the stark white neon-like halo inside Wunda Crater.',
    visitors: ['Voyager 2 (January 1986 flyby at 325,000 km)']
  },
  oberon: {
    records: ['Outermost and second-largest major moon of Uranus (~1,523 km across), found by Herschel in 1787.', 'Deepest crater bowls like 206-km Hamlet and Othello are flooded with dark reddish-black deposits.', 'Spends part of each 13.5-day orbit outside Uranus\'s magnetosphere, directly facing the solar wind.'],
    stand: 'Bright white impact rays would slash across rusty-gray hills beneath an 11-km-tall icy mountain silhouette on the horizon.',
    visitors: ['Voyager 2 (January 1986 flyby at 470,600 km)']
  },
  nereid: {
    records: ['One of the most eccentric moon orbits known (e ≈ 0.75) — distance from Neptune varies 7-fold!', 'Takes 360.1 Earth days (almost a full Earth year!) to loop Neptune once, spinning every 11.6 h.', 'Discovered by Gerard Kuiper in 1949; third-largest moon of Neptune (~357 km wide).'],
    stand: 'Over the course of a single orbit, sapphire Neptune would swell to seven times wider in your sky and then shrink back down.',
    visitors: ['Voyager 2 (August 1989 distant flyby at 4.7 million km)']
  },
  hygiea: {
    records: ['Fourth-largest object in the Main Asteroid Belt (~434 km across), discovered in 1849.', '2019 VLT images showed it is surprisingly nearly spherical — making it a potential dwarf planet!', 'Dark carbonaceous surface lacks huge craters after an ancient head-on smash reformed its entire body.'],
    stand: 'Under a dark slate sky at 3.14 AU, smooth soot-gray plains would curve gently away beneath your 1.8% Earth-gravity boots.',
    visitors: ['No spacecraft yet. Mapped from Earth by ESO\'s Very Large Telescope (SPHERE).']
  },
  chiron: {
    records: ['Very first Centaur ever discovered (1977) — orbits between Saturn and Uranus at 13.7 AU.', 'Carries dual classification as both asteroid (2060 Chiron) and periodic comet (95P/Chiron)!', 'Surrounded by an evolving halo of delicate icy rings and periodic glowing dusty coma outbursts.'],
    stand: 'When Chiron warmed near Saturn, faint sunlit dust jets would drift upward through delicate translucent icy ring bands.',
    visitors: ['No spacecraft yet. Explored via stellar occultations and JWST infrared spectroscopy.']
  }
};

// Procedural 256x256 offscreen <canvas> orbital telescope portrait for worlds
// without embedded NASA/ESA base64 JPEGs (cached as PNG data URLs; zero broken <img>).
function synthWorldPortrait(bodyId) {
  if (typeof document === 'undefined') {
    return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  }
  const S = 256, cx = 128, cy = 128;
  const R = (bodyId === 'chariklo' || bodyId === 'quaoar' || bodyId === 'chiron') ? 56 : 82;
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
    sedna: 'rgba(218,86,62,0.20)',
    callisto: 'rgba(162,154,144,0.13)',
    mimas: 'rgba(205,220,238,0.18)',
    iapetus: 'rgba(215,210,204,0.15)',
    miranda: 'rgba(170,214,238,0.18)',
    charon: 'rgba(196,142,130,0.16)',
    quaoar: 'rgba(210,165,148,0.19)',
    gonggong: 'rgba(224,78,64,0.24)',
    pallas: 'rgba(176,180,192,0.12)',
    chariklo: 'rgba(168,210,235,0.16)',
    orcus: 'rgba(186,212,238,0.18)',
    planet_nine: 'rgba(84,146,255,0.34)',
    deimos: 'rgba(184,166,148,0.12)',
    tethys: 'rgba(216,236,255,0.22)',
    dione: 'rgba(206,226,246,0.20)',
    rhea: 'rgba(204,220,238,0.18)',
    hyperion: 'rgba(214,192,158,0.14)',
    umbriel: 'rgba(136,148,168,0.12)',
    nereid: 'rgba(174,182,196,0.13)',
    hygiea: 'rgba(138,140,150,0.11)',
    chiron: 'rgba(148,208,245,0.28)',
    ariel: 'rgba(204,234,252,0.22)',
    oberon: 'rgba(178,162,158,0.14)'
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

  // Helper: tilted planetary rings for ringed minor worlds (back half behind disc, front half in front)
  const drawMinorRing = (front) => {
    const startA = front ? 0 : Math.PI;
    const endA = front ? Math.PI : Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (bodyId === 'quaoar') {
      ctx.rotate(-0.34);
      // Faint inner Q2R dust arc
      ctx.strokeStyle = front ? 'rgba(210,232,250,0.22)' : 'rgba(165,192,218,0.15)';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.56, R * 0.44, 0, startA, endA); ctx.stroke();
      // Main beyond-Roche Q1R lumpy icy ring
      ctx.strokeStyle = front ? 'rgba(220,242,255,0.30)' : 'rgba(162,190,218,0.20)';
      ctx.lineWidth = 8.5;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.98, R * 0.56, 0, startA, endA); ctx.stroke();
      ctx.strokeStyle = front ? 'rgba(238,248,255,0.72)' : 'rgba(176,204,228,0.44)';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.98, R * 0.56, 0, startA, endA); ctx.stroke();
      // Subtle dense bright arc clump along Q1R (discovered in 2023 occultations!)
      if (front) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 1.98, R * 0.56, 0, 0.35, 1.45); ctx.stroke();
      } else {
        // Planet shadow crossing lower-right rear ring arc
        ctx.strokeStyle = 'rgba(4,8,18,0.72)';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 1.98, R * 0.56, 0, Math.PI * 1.62, Math.PI * 1.98); ctx.stroke();
      }
    } else if (bodyId === 'chariklo') {
      ctx.rotate(-0.42);
      // Soft icy scatter halo
      ctx.strokeStyle = front ? 'rgba(198,232,252,0.18)' : 'rgba(148,182,208,0.12)';
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.88, R * 0.52, 0, startA, endA); ctx.stroke();
      // Inner Oiapoque ring (brighter, slightly wider)
      ctx.strokeStyle = front ? 'rgba(232,246,255,0.86)' : 'rgba(172,202,226,0.52)';
      ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.78, R * 0.49, 0, startA, endA); ctx.stroke();
      // Outer Chuí ring (narrower, delicate parallel ribbon)
      ctx.strokeStyle = front ? 'rgba(208,236,255,0.68)' : 'rgba(154,186,212,0.40)';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.98, R * 0.55, 0, startA, endA); ctx.stroke();
      if (!front) {
        ctx.strokeStyle = 'rgba(4,8,18,0.76)';
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 1.88, R * 0.52, 0, Math.PI * 1.58, Math.PI * 1.96); ctx.stroke();
      }
    } else if (bodyId === 'chiron') {
      ctx.rotate(0.32);
      // Soft cometary dust-coma halo disc around Chiron
      ctx.strokeStyle = front ? 'rgba(168,218,248,0.22)' : 'rgba(128,176,212,0.14)';
      ctx.lineWidth = 16;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.78, R * 0.50, 0, startA, endA); ctx.stroke();
      // Evolving inner & outer icy ring arcs
      ctx.strokeStyle = front ? 'rgba(212,240,255,0.76)' : 'rgba(156,192,222,0.46)';
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.66, R * 0.46, 0, startA, endA); ctx.stroke();
      ctx.strokeStyle = front ? 'rgba(186,226,250,0.58)' : 'rgba(138,174,206,0.34)';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.86, R * 0.52, 0, startA, endA); ctx.stroke();
      if (!front) {
        ctx.strokeStyle = 'rgba(4,8,18,0.74)';
        ctx.lineWidth = 16;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 1.76, R * 0.49, 0, Math.PI * 1.56, Math.PI * 1.96); ctx.stroke();
      }
    }
    ctx.restore();
  };
  if (bodyId === 'quaoar' || bodyId === 'chariklo' || bodyId === 'chiron') drawMinorRing(false);

  // Helper: trace silhouette path (potato for Phobos, oblate cratered protoplanet for Vesta/Pallas/Chariklo, sphere otherwise)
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
    } else if (bodyId === 'pallas' || bodyId === 'chariklo') {
      const steps = 52;
      const rx = R * (bodyId === 'pallas' ? 1.06 : 1.08), ry = R * (bodyId === 'pallas' ? 0.91 : 0.88);
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rug = 1 + 0.018 * Math.cos(a * 3 + 0.4) + 0.014 * Math.sin(a * 5 - 0.8);
        const x = cx + Math.cos(a) * rx * rug;
        const y = cy + Math.sin(a) * ry * rug;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (bodyId === 'deimos') {
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = R * 1.06, ry = R * 0.82;
        const lump = 1 + 0.045 * Math.cos(a * 2 - 0.6) - 0.035 * Math.sin(a * 3 + 0.7) + 0.016 * Math.cos(a * 4);
        const x = cx + Math.cos(a) * rx * lump;
        const y = cy + Math.sin(a) * ry * lump;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (bodyId === 'hyperion') {
      const steps = 56;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rx = R * 1.09, ry = R * 0.77;
        const lump = 1 + 0.07 * Math.cos(a * 2 + 0.2) + 0.05 * Math.sin(a * 3 - 0.9) - 0.032 * Math.cos(a * 5 + 0.6) + 0.022 * Math.sin(a * 7);
        const x = cx + Math.cos(a) * rx * lump;
        const y = cy + Math.sin(a) * ry * lump;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (bodyId === 'nereid' || bodyId === 'chiron') {
      const steps = 48;
      const rx = R * 1.04, ry = R * 0.93;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rug = 1 + 0.022 * Math.cos(a * 3 - 0.3) + 0.015 * Math.sin(a * 4 + 0.9);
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
  } else if (bodyId === 'callisto') {
    // Ancient dark charcoal-umber surface peppered with gleaming fresh-ice craters & Valhalla bullseye
    fillBase('#7c7368', '#524b44', '#2a2623');
    for (let i = 0; i < 40; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.9;
      const pr = 8 + rng() * 20;
      const g = ctx.createRadialGradient(px, py, 1, px, py, pr);
      g.addColorStop(0, i % 2 ? 'rgba(136,126,112,0.22)' : 'rgba(28,24,20,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    // Iconic Valhalla bright multi-ring impact basin (sunlit upper-left)
    const vx = cx - 22, vy = cy - 14;
    const vg = ctx.createRadialGradient(vx, vy, 2, vx, vy, 26);
    vg.addColorStop(0, 'rgba(235,232,224,0.88)');
    vg.addColorStop(0.45, 'rgba(192,184,172,0.52)');
    vg.addColorStop(1, 'rgba(140,132,122,0)');
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.arc(vx, vy, 26, 0, Math.PI * 2); ctx.fill();
    for (let k = 1; k <= 9; k++) {
      const rr = 12 + k * 6.8;
      ctx.strokeStyle = k % 2 ? `rgba(222,216,204,${(0.56 - k * 0.048).toFixed(2)})` : `rgba(38,34,30,${(0.42 - k * 0.032).toFixed(2)})`;
      ctx.lineWidth = k < 4 ? 1.8 : 1.15;
      ctx.setLineDash(k > 4 ? [8 + rng() * 8, 4 + rng() * 5] : []);
      ctx.beginPath(); ctx.ellipse(vx, vy, rr, rr * 0.92, -0.25, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Secondary smaller Asgard multi-ring feature on lower-right
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = `rgba(205,200,192,${(0.32 - k * 0.06).toFixed(2)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(cx + 30, cy + 28, 6 + k * 5.2, 0, Math.PI * 2); ctx.stroke();
    }
    // Dense starry field of bright fresh water-ice impact pips (Callisto's signature look!)
    for (let i = 0; i < 62; i++) {
      const px = cx + (rng() - 0.5) * R * 1.75, py = cy + (rng() - 0.5) * R * 1.75;
      const cr = 1.2 + Math.pow(rng(), 2.2) * 5.2;
      drawCrater(px, py, cr, '#48423c', '#ded9cf', 0.65);
    }
    for (let i = 0; i < 95; i++) {
      const px = cx + (rng() - 0.5) * R * 1.82, py = cy + (rng() - 0.5) * R * 1.82;
      const sr = 0.6 + Math.pow(rng(), 2.8) * 2.2;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(248,250,255,0.88)' : 'rgba(220,218,210,0.62)';
      ctx.beginPath(); ctx.arc(px, py, sr, 0, Math.PI * 2); ctx.fill();
    }
  } else if (bodyId === 'mimas') {
    // Pale frosty gray-white icy globe dominated by giant 130-km Herschel Crater!
    fillBase('#eef2f7', '#c5cdd8', '#7a8391');
    for (let i = 0; i < 28; i++) {
      const px = cx + (rng() - 0.5) * R * 1.85, py = cy + (rng() - 0.5) * R * 1.85;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.18)' : 'rgba(90,98,112,0.16)';
      ctx.beginPath(); ctx.arc(px, py, 8 + rng() * 18, 0, Math.PI * 2); ctx.fill();
    }
    // Background overlapping smaller craters across icy plains
    const hx = cx - 18, hy = cy - 6, hr = 31;
    for (let i = 0; i < 54; i++) {
      const px = cx + (rng() - 0.5) * R * 1.75, py = cy + (rng() - 0.5) * R * 1.75;
      if (Math.hypot(px - hx, py - hy) < hr * 1.05) continue;
      drawCrater(px, py, 1.8 + Math.pow(rng(), 1.9) * 7.2, '#9aa2ae', '#f2f6fb', 0.68);
    }
    // Subtle sunlit outer ejecta blanket & raised 5-km rim around Herschel Crater
    const ej = ctx.createRadialGradient(hx, hy, hr * 0.92, hx, hy, hr * 1.42);
    ej.addColorStop(0, 'rgba(244,248,255,0.48)'); ej.addColorStop(1, 'rgba(244,248,255,0)');
    ctx.fillStyle = ej; ctx.beginPath(); ctx.arc(hx, hy, hr * 1.42, 0, Math.PI * 2); ctx.fill();
    // Deep terraced bowl with bold upper-left shadow and sunlit lower-right inner wall
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * 0.94, -0.1, -0.55, Math.PI * 0.95); ctx.stroke();
    ctx.strokeStyle = 'rgba(72,78,90,0.68)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(hx, hy, hr + 1.2, (hr + 1.2) * 0.94, -0.1, Math.PI * 0.95, Math.PI * 1.85); ctx.stroke();
    const hb = ctx.createRadialGradient(hx + hr * 0.34, hy + hr * 0.3, hr * 0.1, hx - hr * 0.18, hy - hr * 0.14, hr * 1.02);
    hb.addColorStop(0, '#eef3f9');
    hb.addColorStop(0.42, '#a7b0bd');
    hb.addColorStop(0.74, '#606875');
    hb.addColorStop(1, '#2a2f38');
    ctx.fillStyle = hb;
    ctx.beginPath(); ctx.ellipse(hx, hy, hr * 0.93, hr * 0.87, -0.1, 0, Math.PI * 2); ctx.fill();
    // Concentric subtle slump terrace ring inside Herschel
    ctx.strokeStyle = 'rgba(224,232,244,0.28)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(hx, hy, hr * 0.72, hr * 0.67, -0.1, 0, Math.PI * 2); ctx.stroke();
    // Iconic 6-km-tall central peak mountain casting a crisp lower-right shadow!
    ctx.fillStyle = 'rgba(26,30,38,0.65)';
    ctx.beginPath(); ctx.ellipse(hx + 5.5, hy + 4.2, 8.2, 4.4, 0.55, 0, Math.PI * 2); ctx.fill();
    const pk = ctx.createRadialGradient(hx - 2.2, hy - 2.2, 0.8, hx, hy, 7.2);
    pk.addColorStop(0, '#ffffff'); pk.addColorStop(0.55, '#c4ccd8'); pk.addColorStop(1, '#58606d');
    ctx.fillStyle = pk; ctx.beginPath(); ctx.arc(hx, hy, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (bodyId === 'iapetus') {
    // Gleaming snow-white trailing hemisphere (Roncevaux Terra)
    fillBase('#f6f8fc', '#dce2ea', '#9aa3b0');
    // Dramatic coal-dark reddish-brown Cassini Regio leading hemisphere with organic feathered border
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - R - 10, cy - R - 10);
    ctx.lineTo(cx + 8, cy - R - 10);
    for (let y = -R; y <= R; y += 6) {
      const t = y / R;
      const edgeX = cx + 12 * Math.cos(t * 2.2) - 22 * Math.sin(t * t * 2.4) + Math.sin(y * 0.19) * 7 + (rng() - 0.5) * 6;
      ctx.lineTo(edgeX, cy + y);
    }
    ctx.lineTo(cx - R - 10, cy + R + 10);
    ctx.closePath();
    const dg = ctx.createRadialGradient(cx - 34, cy - 12, 8, cx - 22, cy, R * 1.12);
    dg.addColorStop(0, '#4c382e');
    dg.addColorStop(0.55, '#2b1e18');
    dg.addColorStop(1, '#140e0b');
    ctx.fillStyle = dg;
    ctx.fill();
    // Mottled thermal-segregation dark/frost boundary flecks
    for (let i = 0; i < 42; i++) {
      const y = (rng() - 0.5) * R * 1.75;
      const t = y / R;
      const bx = cx + 12 * Math.cos(t * 2.2) - 22 * Math.sin(t * t * 2.4) + (rng() - 0.5) * 28;
      ctx.fillStyle = i % 2 ? 'rgba(42,29,23,0.48)' : 'rgba(240,244,250,0.42)';
      ctx.beginPath(); ctx.arc(bx, cy + y, 1.8 + rng() * 5.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Gleaming snowy north & south polar caps wrapping over Cassini Regio
    const ncap = ctx.createRadialGradient(cx - 6, cy - R * 0.9, 4, cx, cy - R * 0.85, 48);
    ncap.addColorStop(0, 'rgba(246,249,255,0.92)'); ncap.addColorStop(1, 'rgba(246,249,255,0)');
    ctx.fillStyle = ncap; ctx.fillRect(cx - R, cy - R, R * 2, R * 0.7);
    const scap = ctx.createRadialGradient(cx + 4, cy + R * 0.9, 4, cx, cy + R * 0.85, 44);
    scap.addColorStop(0, 'rgba(232,238,248,0.82)'); scap.addColorStop(1, 'rgba(232,238,248,0)');
    ctx.fillStyle = scap; ctx.fillRect(cx - R, cy + R * 0.3, R * 2, R * 0.7);
    // Giant 20-km-tall walnut equatorial mountain ridge stretching right across Iapetus's waist!
    ctx.save();
    ctx.strokeStyle = 'rgba(12,8,6,0.78)'; ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(cx - R - 4, cy + 8);
    ctx.quadraticCurveTo(cx, cy - 3, cx + R + 4, cy + 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225,214,204,0.68)'; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - R - 4, cy + 5.5);
    ctx.quadraticCurveTo(cx, cy - 5.5, cx + R + 4, cy + 7.5);
    ctx.stroke();
    // Sawtooth sunlit peak notches along the ridge
    for (let x = -R + 8; x < R - 8; x += 9) {
      const f = x / R;
      const ry = cy + (-3) * (1 - f * f) + 9 * f * f + (rng() - 0.5) * 2.4;
      ctx.fillStyle = x < -4 ? 'rgba(155,126,108,0.85)' : 'rgba(252,254,255,0.9)';
      ctx.beginPath(); ctx.moveTo(cx + x - 4, ry + 2); ctx.lineTo(cx + x, ry - 4.5); ctx.lineTo(cx + x + 4, ry + 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Large Turgis / Engelier craters across both hemispheres
    drawCrater(cx - 28, cy + 28, 15, '#2b1f1a', '#7c6457', 0.78);
    drawCrater(cx + 34, cy - 18, 14, '#a6b0bd', '#ffffff', 0.72);
    for (let i = 0; i < 24; i++) {
      const px = cx + (rng() - 0.5) * R * 1.65, py = cy + (rng() - 0.5) * R * 1.65;
      const dark = px < cx - 6;
      drawCrater(px, py, 1.8 + rng() * 5.2, dark ? '#2a1d17' : '#aeb6c2', dark ? '#7e6659' : '#f4f8ff', 0.6);
    }
  } else if (bodyId === 'miranda') {
    // Fractured patchwork icy surface with racing-track coronae & bright white Chevron!
    fillBase('#dce4ec', '#aeb9c4', '#636e7a');
    // Subtle cratered older plains
    for (let i = 0; i < 28; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.7, cy + (rng() - 0.5) * R * 1.7, 2 + rng() * 5.5, '#7c8691', '#e8eff6', 0.52);
    }
    // Grooved oval corona tracks (Arden left, Elsinore right)
    const coronae = [[-38, 12, 34, 48, 0.25], [40, 24, 32, 42, -0.32]];
    for (const [ox, oy, rx, ry, rot] of coronae) {
      ctx.save();
      ctx.translate(cx + ox, cy + oy); ctx.rotate(rot);
      ctx.fillStyle = 'rgba(130,142,154,0.65)';
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      for (let g = 0; g < 8; g++) {
        const sc = 0.25 + g * 0.1;
        ctx.strokeStyle = g % 2 ? 'rgba(240,247,255,0.62)' : 'rgba(62,72,84,0.58)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.ellipse(0, 0, rx * sc, ry * sc, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    // Signature bright icy Inverness Corona "Chevron" in upper-center!
    ctx.save();
    ctx.translate(cx - 2, cy - 18); ctx.rotate(-0.18);
    ctx.fillStyle = 'rgba(72,82,94,0.62)';
    ctx.beginPath();
    ctx.moveTo(-36, -18); ctx.lineTo(36, -24); ctx.lineTo(28, 28); ctx.lineTo(-26, 22); ctx.closePath();
    ctx.fill();
    for (let v = 0; v < 5; v++) {
      const dy = v * 6.2;
      ctx.strokeStyle = v === 0 || v === 2 ? 'rgba(248,252,255,0.94)' : 'rgba(196,216,232,0.58)';
      ctx.lineWidth = v === 0 ? 4.4 : 2.1;
      ctx.beginPath();
      ctx.moveTo(-26 + v * 2.5, -10 + dy);
      ctx.lineTo(0, 12 + dy * 0.45);
      ctx.lineTo(26 - v * 2.5, -14 + dy);
      ctx.stroke();
    }
    ctx.restore();
    // Sheer 20-km Verona Rupes ice cliff & deep tectonic rift scarps
    ctx.strokeStyle = 'rgba(22,30,42,0.78)'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(cx + 16, cy - R); ctx.lineTo(cx + 28, cy - 12); ctx.lineTo(cx + 14, cy + 56); ctx.stroke();
    ctx.strokeStyle = 'rgba(235,248,255,0.88)'; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(cx + 13.5, cy - R); ctx.lineTo(cx + 25.5, cy - 12); ctx.lineTo(cx + 11.5, cy + 56); ctx.stroke();
  } else if (bodyId === 'charon') {
    // Silver-gray water-ice binary moon crowned by crimson Mordor Macula north cap!
    fillBase('#d2cbc6', '#a39c98', '#615a57');
    // Smoother lower Vulcan Planitia frozen cryo-plains
    const vp = ctx.createRadialGradient(cx - 10, cy + 36, 6, cx, cy + 38, 68);
    vp.addColorStop(0, 'rgba(198,192,188,0.42)'); vp.addColorStop(1, 'rgba(130,124,120,0)');
    ctx.fillStyle = vp; ctx.fillRect(cx - R, cy + 4, R * 2, R);
    // Iconic dark rusty-crimson Mordor Macula north polar cap (methane migrated from Pluto!)
    const mm = ctx.createRadialGradient(cx - 8, cy - R * 0.78, 8, cx, cy - R * 0.62, 68);
    mm.addColorStop(0, 'rgba(104,36,28,0.96)');
    mm.addColorStop(0.48, 'rgba(138,58,42,0.86)');
    mm.addColorStop(0.76, 'rgba(156,88,68,0.46)');
    mm.addColorStop(1, 'rgba(156,88,68,0)');
    ctx.fillStyle = mm;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 1.15);
    // Massive Serenity Chasma equatorial canyon belt slicing across Charon!
    ctx.save();
    ctx.strokeStyle = 'rgba(34,26,24,0.82)'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - R - 6, cy + 12);
    ctx.lineTo(cx - 32, cy + 2);
    ctx.lineTo(cx - 4, cy + 9);
    ctx.lineTo(cx + 28, cy - 6);
    ctx.lineTo(cx + R + 6, cy + 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,226,222,0.72)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - R - 6, cy + 15);
    ctx.lineTo(cx - 32, cy + 5);
    ctx.lineTo(cx - 4, cy + 12);
    ctx.lineTo(cx + 28, cy - 3);
    ctx.lineTo(cx + R + 6, cy + 7);
    ctx.stroke();
    // Secondary Mandjet Chasma fracture line
    ctx.strokeStyle = 'rgba(46,36,34,0.48)'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(cx - 56, cy - 10); ctx.lineTo(cx + 12, cy - 2); ctx.lineTo(cx + 58, cy - 18); ctx.stroke();
    ctx.restore();
    // Bright fresh ray crater (Organa style) + ancient northern craters
    for (let i = 0; i < 24; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2 + rng() * 5.8, '#6e6662', '#ded8d4', 0.58);
    }
    ctx.fillStyle = 'rgba(246,248,255,0.85)';
    ctx.beginPath(); ctx.arc(cx + 16, cy + 32, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (bodyId === 'quaoar') {
    // Warm reddish-terracotta Kuiper Belt dwarf globe (framed by tilted beyond-Roche icy ring!)
    fillBase('#d8a088', '#a36b55', '#522f24');
    for (let i = 0; i < 34; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.9;
      const g = ctx.createRadialGradient(px, py, 1, px, py, 8 + rng() * 18);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(235,216,208,0.34)' : 'rgba(72,34,24,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, 26, 0, Math.PI * 2); ctx.fill();
    }
    // Subtle crystalline water-ice frost cap near upper limb
    const fc = ctx.createRadialGradient(cx - 10, cy - R * 0.72, 2, cx, cy - R * 0.65, 32);
    fc.addColorStop(0, 'rgba(238,242,248,0.52)'); fc.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fc; ctx.fillRect(cx - R, cy - R, R * 2, R);
    for (let i = 0; i < 18; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 1.8 + rng() * 4.5, '#683b2c', '#e6bfb0', 0.52);
    }
  } else if (bodyId === 'gonggong') {
    // Deep ruby-crimson frost Scattered Disc dwarf planet!
    fillBase('#d85642', '#94281e', '#3c0b09');
    for (let i = 0; i < 38; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.9;
      const pr = 10 + rng() * 24;
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      const col = i % 4 === 0 ? 'rgba(255,214,204,0.34)' : i % 2 ? 'rgba(186,52,38,0.32)' : 'rgba(54,8,8,0.42)';
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    // Gleaming blush-white water/methane frost ridge across mid-north
    const fr = ctx.createRadialGradient(cx - 24, cy - 22, 2, cx - 18, cy - 18, 34);
    fr.addColorStop(0, 'rgba(255,232,226,0.58)'); fr.addColorStop(0.55, 'rgba(235,146,128,0.22)'); fr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fr; ctx.beginPath(); ctx.arc(cx - 18, cy - 18, 34, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 20; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2.2 + rng() * 5.8, '#5c1410', '#f2a494', 0.48);
    }
  } else if (bodyId === 'chariklo') {
    // Dark charcoal-brown Centaur asteroid framed by twin delicate icy rings (Oiapoque & Chuí)
    fillBase('#948c86', '#615b56', '#2e2b29');
    for (let i = 0; i < 28; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.7;
      ctx.fillStyle = i % 2 ? 'rgba(182,176,170,0.16)' : 'rgba(24,20,18,0.28)';
      ctx.beginPath(); ctx.arc(px, py, 6 + rng() * 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 24; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.45, 1.8 + rng() * 5.2, '#403b38', '#b8b0a8', 0.68);
    }
  } else if (bodyId === 'pallas') {
    // Heavily overlapping "golf-ball" cratered steel-gray tilted protoplanet
    fillBase('#b8bac2', '#82858f', '#44464e');
    for (let i = 0; i < 64; i++) {
      const px = cx + (rng() - 0.5) * R * 1.9, py = cy + (rng() - 0.5) * R * 1.65;
      drawCrater(px, py, 2.4 + Math.pow(rng(), 1.6) * 9.5, '#595b64', '#d4d7e0', 0.72);
    }
  } else if (bodyId === 'orcus') {
    // Pale crystalline water-ice slate-blue-gray "anti-Pluto" dwarf candidate
    fillBase('#e2ebf4', '#aebcc9', '#62707e');
    for (let i = 0; i < 30; i++) {
      const px = cx + (rng() - 0.5) * R * 1.85, py = cy + (rng() - 0.5) * R * 1.85;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 10 + rng() * 22);
      g.addColorStop(0, i % 2 ? 'rgba(242,248,255,0.34)' : 'rgba(84,98,114,0.24)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 32, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2 + rng() * 6, '#768494', '#edf4fc', 0.56);
    }
  } else if (bodyId === 'planet_nine') {
    // Faint mystical deep-blue banded super-Earth far beyond Neptune!
    fillBase('#5c8ef0', '#2b4fa8', '#0d1a47');
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-0.22);
    // Soft sapphire, indigo, and pale ice-blue atmospheric cloud bands
    const bands = [
      [-64, 18, 'rgba(138,186,255,0.28)'], [-42, 14, 'rgba(20,40,104,0.48)'],
      [-22, 16, 'rgba(110,164,252,0.32)'], [-4, 12, 'rgba(180,218,255,0.26)'],
      [14, 16, 'rgba(22,44,112,0.52)'], [34, 14, 'rgba(98,150,240,0.30)'],
      [54, 20, 'rgba(18,34,92,0.56)']
    ];
    for (const [by, bh, col] of bands) {
      const bg2 = ctx.createLinearGradient(0, by - bh, 0, by + bh);
      bg2.addColorStop(0, 'rgba(0,0,0,0)'); bg2.addColorStop(0.5, col); bg2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg2;
      ctx.fillRect(-R - 18, by - bh, (R + 18) * 2, bh * 2);
    }
    // Delicate pale methane cirrus streaks
    for (let s = 0; s < 14; s++) {
      const sy = (rng() - 0.5) * R * 1.45;
      const sx = (rng() - 0.5) * R * 0.9;
      const sl = 18 + rng() * 34;
      const sg = ctx.createLinearGradient(sx - sl, sy, sx + sl, sy);
      sg.addColorStop(0, 'rgba(200,232,255,0)');
      sg.addColorStop(0.5, 'rgba(208,236,255,0.38)');
      sg.addColorStop(1, 'rgba(200,232,255,0)');
      ctx.strokeStyle = sg; ctx.lineWidth = 1.6 + rng() * 1.8;
      ctx.beginPath(); ctx.moveTo(sx - sl, sy); ctx.quadraticCurveTo(sx, sy + (rng() - 0.5) * 6, sx + sl, sy); ctx.stroke();
    }
    // Faint dark sapphire oval storm vortex + pale companion cloud
    ctx.fillStyle = 'rgba(12,24,68,0.62)';
    ctx.beginPath(); ctx.ellipse(-18, 18, 16, 8.5, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(176,216,255,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(-18, 18, 18, 10, 0.08, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    // Cool luminous polar haze hood
    const ph = ctx.createRadialGradient(0, -R * 0.86, 4, 0, -R * 0.8, 46);
    ph.addColorStop(0, 'rgba(172,216,255,0.52)'); ph.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ph; ctx.fillRect(-R, -R, R * 2, R);
    ctx.restore();
  } else if (bodyId === 'deimos') {
    // Smooth dusty taupe-tan outer Martian moon with soft downslope dust streaks & muted craters
    fillBase('#c6b8a9', '#948678', '#4f463d');
    for (let i = 0; i < 24; i++) {
      const px = cx + (rng() - 0.5) * R * 1.75, py = cy + (rng() - 0.5) * R * 1.35;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 14 + rng() * 24);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(232,220,206,0.28)' : 'rgba(68,58,49,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 36, 0, Math.PI * 2); ctx.fill();
    }
    // Soft dust-filled Voltaire & Swift craters with pale ejecta streamers
    ctx.strokeStyle = 'rgba(228,218,205,0.26)'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 22, cy - 10); ctx.quadraticCurveTo(cx - 4, cy + 4, cx + 18, cy + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 20, cy - 22); ctx.quadraticCurveTo(cx + 30, cy - 4, cx + 42, cy + 12); ctx.stroke();
    drawCrater(cx - 22, cy - 10, 12, '#7d7063', '#d6c9ba', 0.52);
    drawCrater(cx + 20, cy - 22, 8.5, '#7c6f62', '#d2c4b4', 0.48);
    for (let i = 0; i < 16; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.55, cy + (rng() - 0.5) * R * 1.15, 1.8 + rng() * 4.2, '#786b5e', '#cabca9', 0.34);
    }
  } else if (bodyId === 'tethys') {
    // Gleaming pure-water-ice Saturnian moon with colossal Odysseus Crater & Ithaca Chasma rift!
    fillBase('#f6faff', '#d2dfec', '#8092a6');
    // Subtle bluish equatorial band (high-energy electron-altered ice)
    const eq = ctx.createLinearGradient(0, cy - 24, 0, cy + 24);
    eq.addColorStop(0, 'rgba(170,204,234,0)'); eq.addColorStop(0.5, 'rgba(156,192,226,0.26)'); eq.addColorStop(1, 'rgba(170,204,234,0)');
    ctx.fillStyle = eq; ctx.fillRect(cx - R, cy - 24, R * 2, 48);
    for (let i = 0; i < 34; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.7, cy + (rng() - 0.5) * R * 1.7, 1.8 + rng() * 6.2, '#9eb0c2', '#ffffff', 0.55);
    }
    // Winding 2,000-km Ithaca Chasma canyon sweeping down eastern hemisphere
    ctx.save();
    ctx.strokeStyle = 'rgba(66,82,100,0.68)'; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + 16, cy - R + 2); ctx.bezierCurveTo(cx + 46, cy - 24, cx + 38, cy + 28, cx + 10, cy + R - 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(246,252,255,0.82)'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(cx + 13, cy - R + 2); ctx.bezierCurveTo(cx + 43, cy - 24, cx + 35, cy + 28, cx + 7, cy + R - 2); ctx.stroke();
    ctx.restore();
    // Iconic 445-km Odysseus Crater (softened relaxed bowl + central peak Scheria Montes)
    const ox = cx - 22, oy = cy - 10, or = 30;
    const og = ctx.createRadialGradient(ox + 6, oy + 6, 3, ox - 4, oy - 4, or);
    og.addColorStop(0, '#eef5fc'); og.addColorStop(0.65, '#b6c7d9'); og.addColorStop(1, '#75889c');
    ctx.fillStyle = og; ctx.beginPath(); ctx.ellipse(ox, oy, or, or * 0.92, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(ox, oy, or, or * 0.92, -0.18, -0.3, Math.PI * 0.92); ctx.stroke();
    ctx.fillStyle = '#f8fcff'; ctx.beginPath(); ctx.arc(ox - 1, oy - 1, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(72,88,108,0.45)'; ctx.beginPath(); ctx.ellipse(ox + 4, oy + 3, 5.6, 3.0, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (bodyId === 'dione') {
    // Luminous silver-ice globe crossed by braided bright Eurotas Chasmata wispy ice cliffs!
    fillBase('#eef4fa', '#bcc8d6', '#697786');
    // Slightly darker organic-dusted trailing zone highlighting the bright fractures
    const dz = ctx.createRadialGradient(cx + 18, cy + 6, 8, cx + 14, cy + 4, R * 0.92);
    dz.addColorStop(0, 'rgba(74,84,96,0.46)'); dz.addColorStop(1, 'rgba(74,84,96,0)');
    ctx.fillStyle = dz; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    for (let i = 0; i < 32; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.7, cy + (rng() - 0.5) * R * 1.7, 2 + rng() * 6.5, '#8694a4', '#f4f9ff', 0.56);
    }
    // Braided Eurotas Chasmata & Padua Chasmata glowing white tectonic cliff wisps
    ctx.save();
    ctx.lineCap = 'round';
    const wisps = [
      [[-24, -68], [4, -22], [28, 22], [44, 64], 3.2],
      [[-8, -72], [18, -18], [14, 28], [26, 70], 2.5],
      [[14, -64], [38, -12], [48, 24], [34, 62], 2.2],
      [[-42, -32], [-6, -8], [24, 10], [62, 26], 1.8],
      [[-18, -42], [10, 4], [40, 34], [58, 52], 1.6]
    ];
    for (const [p0, p1, p2, p3, w] of wisps) {
      ctx.strokeStyle = 'rgba(42,52,66,0.48)'; ctx.lineWidth = w + 2.4;
      ctx.beginPath(); ctx.moveTo(cx + p0[0] + 2, cy + p0[1] + 2);
      ctx.bezierCurveTo(cx + p1[0] + 2, cy + p1[1] + 2, cx + p2[0] + 2, cy + p2[1] + 2, cx + p3[0] + 2, cy + p3[1] + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(248,252,255,0.88)'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(cx + p0[0], cy + p0[1]);
      ctx.bezierCurveTo(cx + p1[0], cy + p1[1], cx + p2[0], cy + p2[1], cx + p3[0], cy + p3[1]); ctx.stroke();
    }
    ctx.restore();
  } else if (bodyId === 'rhea') {
    // Heavily cratered Saturnian ice giant with Tirawa Basin, wispy streaks & blazing Inktomi ray crater!
    fillBase('#edf2f8', '#bac3ce', '#6d7782');
    // Subtle broad wispy fracture bands across left/lower hemisphere
    ctx.save();
    ctx.strokeStyle = 'rgba(244,250,255,0.44)'; ctx.lineWidth = 2.6;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(cx - 48 + k * 14, cy - 58);
      ctx.quadraticCurveTo(cx - 26 + k * 16, cy + 4, cx - 8 + k * 15, cy + 64);
      ctx.stroke();
    }
    ctx.restore();
    // Large ancient Tirawa Basin
    drawCrater(cx - 18, cy - 22, 23, '#97a1ad', '#eef4fb', 0.65);
    for (let i = 0; i < 54; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.8, cy + (rng() - 0.5) * R * 1.8, 1.8 + Math.pow(rng(), 1.5) * 7.8, '#858f9b', '#f2f7fc', 0.62);
    }
    // Blazing young blue-white Inktomi ("The Splat") ray crater!
    const ix = cx + 26, iy = cy + 16;
    ctx.save();
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const len = 16 + rng() * 26;
      const rg = ctx.createLinearGradient(ix, iy, ix + Math.cos(a) * len, iy + Math.sin(a) * len);
      rg.addColorStop(0, 'rgba(235,248,255,0.92)');
      rg.addColorStop(1, 'rgba(210,236,255,0)');
      ctx.strokeStyle = rg; ctx.lineWidth = 1.6 + rng() * 1.8;
      ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + Math.cos(a) * len, iy + Math.sin(a) * len); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ix, iy, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (bodyId === 'hyperion') {
    // Unmistakable warm buff-tan cosmic sea sponge packed with deep dark-floored cup craters!
    fillBase('#e4d4ba', '#b9a384', '#5c4b36');
    for (let i = 0; i < 82; i++) {
      const px = cx + (rng() - 0.5) * R * 1.95, py = cy + (rng() - 0.5) * R * 1.38;
      const pr = 2.6 + Math.pow(rng(), 1.35) * 10.5;
      // Sharp bright raised sponge wall surrounding deep umber-black pit!
      ctx.fillStyle = 'rgba(242,229,204,0.62)';
      ctx.beginPath(); ctx.arc(px, py, pr * 1.15, 0, Math.PI * 2); ctx.fill();
      const pit = ctx.createRadialGradient(px + pr * 0.2, py + pr * 0.2, pr * 0.12, px, py, pr);
      pit.addColorStop(0, '#5a4630');
      pit.addColorStop(0.55, '#2b1f14');
      pit.addColorStop(1, '#18100a');
      ctx.fillStyle = pit;
      ctx.beginPath(); ctx.arc(px, py, pr * 0.88, 0, Math.PI * 2); ctx.fill();
    }
  } else if (bodyId === 'umbriel') {
    // Lifted cool charcoal-slate ancient heavily cratered Uranian moon + glowing white Wunda ring!
    fillBase('#8c94a2', '#616976', '#333842');
    for (let i = 0; i < 52; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.75, cy + (rng() - 0.5) * R * 1.75, 2 + Math.pow(rng(), 1.4) * 8.2, '#434954', '#a4adb9', 0.64);
    }
    // Iconic bright white Wunda Crater fluorescent frost ring near upper-left equator!
    const wx = cx - 8, wy = cy - 42;
    const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 14);
    wg.addColorStop(0, 'rgba(92,98,110,0.4)');
    wg.addColorStop(0.45, 'rgba(244,250,255,0.96)');
    wg.addColorStop(0.76, 'rgba(218,232,248,0.72)');
    wg.addColorStop(1, 'rgba(218,232,248,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(wx, wy, 13.5, 9.5, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5c6370'; ctx.beginPath(); ctx.ellipse(wx, wy, 5.2, 3.6, -0.15, 0, Math.PI * 2); ctx.fill();
  } else if (bodyId === 'nereid') {
    // Dusty silver-gray distant outer moon of Neptune with muted icy crater fields
    fillBase('#c6cbd6', '#9197a4', '#4e535e');
    for (let i = 0; i < 28; i++) {
      const px = cx + (rng() - 0.5) * R * 1.8, py = cy + (rng() - 0.5) * R * 1.65;
      ctx.fillStyle = i % 2 ? 'rgba(220,228,240,0.18)' : 'rgba(54,58,68,0.22)';
      ctx.beginPath(); ctx.arc(px, py, 6 + rng() * 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 34; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.65, cy + (rng() - 0.5) * R * 1.5, 2 + rng() * 6.4, '#646975', '#dce2ec', 0.58);
    }
  } else if (bodyId === 'hygiea') {
    // Warm dark-slate carbonaceous nearly spherical Main Belt giant with subtle crisp crater rims
    fillBase('#86878e', '#5d5e66', '#2e2f36');
    for (let i = 0; i < 30; i++) {
      const px = cx + (rng() - 0.5) * R * 1.85, py = cy + (rng() - 0.5) * R * 1.85;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 10 + rng() * 20);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(176,178,186,0.20)' : 'rgba(34,34,40,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.fill();
    }
    // Smooth re-accumulated surface with modest small-to-medium craters (no giant Rheasilvia!)
    for (let i = 0; i < 28; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.65, cy + (rng() - 0.5) * R * 1.65, 1.8 + rng() * 5.6, '#43444b', '#a8aab4', 0.56);
    }
  } else if (bodyId === 'chiron') {
    // Frosty dark blue-gray dual comet-asteroid Centaur framed by delicate icy ring disc
    fillBase('#9ab2c8', '#607488', '#2a3644');
    for (let i = 0; i < 26; i++) {
      const px = cx + (rng() - 0.5) * R * 1.8, py = cy + (rng() - 0.5) * R * 1.6;
      const g = ctx.createRadialGradient(px, py, 1, px, py, 8 + rng() * 14);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(218,242,255,0.34)' : 'rgba(28,40,54,0.32)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 22, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 20; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.5, cy + (rng() - 0.5) * R * 1.4, 1.6 + rng() * 4.8, '#3f5060', '#cfe6f8', 0.58);
    }
  } else if (bodyId === 'ariel') {
    // Brightest Uranian moon sliced by gleaming double-walled Kachina Chasmata graben canyons!
    fillBase('#f0f6fc', '#c4d2de', '#748594');
    for (let i = 0; i < 26; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.65, cy + (rng() - 0.5) * R * 1.65, 2 + rng() * 5.5, '#8fa0b0', '#ffffff', 0.5);
    }
    // Wide intersecting graben rift valleys (Kachina & Kewpie Chasmata) with smooth sunlit floors
    ctx.save();
    ctx.lineCap = 'round';
    const rifts = [
      [[-76, -12], [-18, -4], [34, 14], [78, 36], 6.4],
      [[-64, 34], [-10, 12], [28, -20], [66, -54], 5.2],
      [[-32, -74], [-4, -18], [10, 32], [22, 76], 4.4],
      [[-58, -44], [-18, -28], [22, -26], [62, -16], 3.4]
    ];
    for (const [p0, p1, p2, p3, w] of rifts) {
      ctx.strokeStyle = 'rgba(54,68,84,0.72)'; ctx.lineWidth = w + 2.8;
      ctx.beginPath(); ctx.moveTo(cx + p0[0], cy + p0[1]);
      ctx.bezierCurveTo(cx + p1[0], cy + p1[1], cx + p2[0], cy + p2[1], cx + p3[0], cy + p3[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,234,248,0.88)'; ctx.lineWidth = w * 0.52;
      ctx.beginPath(); ctx.moveTo(cx + p0[0] + 1, cy + p0[1] + 1);
      ctx.bezierCurveTo(cx + p1[0] + 1, cy + p1[1] + 1, cx + p2[0] + 1, cy + p2[1] + 1, cx + p3[0] + 1, cy + p3[1] + 1); ctx.stroke();
    }
    ctx.restore();
    // Bright fresh frost craters (Yangoor / Domovoy)
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(cx - 26, cy + 28, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 34, cy - 12, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (bodyId === 'oberon') {
    // Ancient warm reddish-gray cratered Uranian outer moon + dark-floored Hamlet & Othello basins!
    fillBase('#c4b6b2', '#8f817d', '#493f3d');
    for (let i = 0; i < 48; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.75, cy + (rng() - 0.5) * R * 1.75, 2 + Math.pow(rng(), 1.45) * 7.2, '#645855', '#dcd0cc', 0.62);
    }
    // Signature bright icy impact rays radiating from Hamlet Crater!
    const hx = cx + 18, hy = cy - 12;
    ctx.save();
    for (let r = 0; r < 10; r++) {
      const a = (r / 10) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      const len = 18 + rng() * 28;
      const rg = ctx.createLinearGradient(hx, hy, hx + Math.cos(a) * len, hy + Math.sin(a) * len);
      rg.addColorStop(0, 'rgba(244,240,238,0.82)'); rg.addColorStop(1, 'rgba(244,240,238,0)');
      ctx.strokeStyle = rg; ctx.lineWidth = 1.6 + rng() * 1.5;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * len, hy + Math.sin(a) * len); ctx.stroke();
    }
    // Dark reddish-black cryo-deposit flooded floors inside Hamlet & Othello
    drawCrater(hx, hy, 14.5, '#2b201e', '#f2ecea', 0.92);
    ctx.fillStyle = 'rgba(34,24,22,0.86)'; ctx.beginPath(); ctx.arc(hx, hy, 9.5, 0, Math.PI * 2); ctx.fill();
    drawCrater(cx - 28, cy + 20, 11.5, '#302422', '#e2d6d2', 0.86);
    ctx.fillStyle = 'rgba(38,28,26,0.82)'; ctx.beginPath(); ctx.arc(cx - 28, cy + 20, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    // Graceful generic fallback for any other scenic moon (ariel, oberon, proteus, vanth, etc.)
    const body = (typeof SOLAR_BODIES !== 'undefined') &&
      (SOLAR_BODIES.find(x => x.id === bodyId) || SOLAR_BODIES.flatMap(x => x.moons || []).find(x => x.id === bodyId));
    const hex = (n, fb) => '#' + ((typeof n === 'number' ? n : fb) >>> 0).toString(16).padStart(6, '0');
    fillBase(hex(body && body.color, 0xb8c0cc), hex(body && body.color, 0x8e96a3), hex(body && body.accent, 0x525864));
    for (let i = 0; i < 24; i++) {
      drawCrater(cx + (rng() - 0.5) * R * 1.6, cy + (rng() - 0.5) * R * 1.6, 2 + rng() * 6, '#5e626b', '#dce2ea', 0.48);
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
  ctx.strokeStyle = bodyId === 'enceladus' ? 'rgba(220,250,255,0.55)'
    : bodyId === 'planet_nine' ? 'rgba(136,192,255,0.58)'
    : 'rgba(255,248,236,0.28)';
  ctx.lineWidth = 2.2;
  traceBody();
  ctx.stroke();

  ctx.restore();
  // Front half of tilted minor-world rings drawn cleanly across the shaded globe
  if (bodyId === 'quaoar' || bodyId === 'chariklo' || bodyId === 'chiron') drawMinorRing(true);
  return c.toDataURL('image/png');
}

// 18 real NASA/ESA spacecraft photographs available as sibling files at sky-media/worlds/<id>.jpg.
// If opened offline without sky-media/, images swap seamlessly to photoFallbackUrl(bodyId).
const REAL_WORLD_EXTRAS = new Set([
  'io', 'enceladus', 'triton', 'ganymede', 'phobos', 'vesta', 'callisto',
  'mimas', 'iapetus', 'miranda', 'charon', 'rhea', 'dione', 'tethys',
  'ariel', 'oberon', 'deimos', 'comet_67p'
]);

// Short object URLs (one decode, no megabyte strings in innerHTML).
// Keeps exact PHOTO_DATA path for all 18 embedded NASA/ESA photographs, serves
// sibling NASA spacecraft photos for REAL_WORLD_EXTRAS, and falls back to crisp
// 256x256 procedural orbital portraits whenever offline or unavailable.
const _photoUrls = {};
const _synthPhotoUrls = {};
const _failedRealPhotos = new Set();

function photoExtraUrl(bodyId) {
  return REAL_WORLD_EXTRAS.has(bodyId) ? `sky-media/worlds/${bodyId}.jpg` : null;
}

function photoFallbackUrl(bodyId) {
  if (_synthPhotoUrls[bodyId]) return _synthPhotoUrls[bodyId];
  return (_synthPhotoUrls[bodyId] = synthWorldPortrait(bodyId));
}

function photoUrl(bodyId) {
  if (_photoUrls[bodyId]) return _photoUrls[bodyId];
  const b64 = PHOTO_DATA[bodyId];
  if (b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return (_photoUrls[bodyId] = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })));
  }
  if (REAL_WORLD_EXTRAS.has(bodyId) && !_failedRealPhotos.has(bodyId)) {
    return (_photoUrls[bodyId] = `sky-media/worlds/${bodyId}.jpg`);
  }
  return (_photoUrls[bodyId] = photoFallbackUrl(bodyId));
}

function applyPhotoFallback(img, bodyId) {
  if (!bodyId) return;
  _failedRealPhotos.add(bodyId);
  const fb = photoFallbackUrl(bodyId);
  _photoUrls[bodyId] = fb;
  const p = WORLD_PHOTOS[bodyId];
  const sim = _SIMULATED_PHOTO_META[bodyId];
  if (p && sim && p.kind !== 'simulated') {
    p.kind = 'simulated';
    p.by = sim.by;
    p.year = sim.year;
    p.credit = sim.credit;
    p.note = sim.note;
  }
  if (img && img.getAttribute('src') !== fb) {
    if (img.dataset) img.dataset.fbUsed = '1';
    img.src = fb;
    const fig = img.closest && img.closest('.photo-fig');
    if (fig) {
      fig.classList.remove('kind-spacecraft');
      fig.classList.add('kind-simulated');
      const badge = fig.querySelector('.photo-kind');
      if (badge) badge.textContent = PHOTO_KIND_LABEL.simulated;
    }
    if (img.id === 'lb-img' && p) {
      const lbTitle = document.getElementById('lb-title');
      const lbCap = document.getElementById('lb-caption');
      if (lbTitle && lbTitle.textContent.includes('·')) {
        lbTitle.textContent = `${lbTitle.textContent.split('·')[0].trim()} · ${PHOTO_KIND_LABEL.simulated}`;
      }
      if (lbCap) lbCap.textContent = `${p.by} · ${p.year} · ${p.credit}. ${p.note}`;
    }
  }
}

// Capture-phase fallback intercepts missing sibling sky-media/worlds/<id>.jpg across all UI callers.
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('error', e => {
    const t = e && e.target;
    if (!t || t.tagName !== 'IMG') return;
    const raw = t.getAttribute('src') || '';
    const m = /^sky-media\/worlds\/([a-z0-9_]+)\.jpg$/i.exec(raw);
    if (m && REAL_WORLD_EXTRAS.has(m[1])) applyPhotoFallback(t, m[1]);
  }, true);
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
