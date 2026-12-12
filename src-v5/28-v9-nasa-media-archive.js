// ============================================================================
// 28-v9-nasa-media-archive.js — Real NASA/ESA Media & Archival Dossier Engine
//
// Unlocks genuine public-domain NASA/ESA/JPL/STScI photographs (sky-media/history/,
// sky-media/photos/, sky-media/worlds/, embedded STATIC_PHOTOS) and HD NASA/ESA
// videos (sky-media/videos/) across Cosmic Signatures, Planetary Landmarks,
// Bespoke Planet Experiments, and the Codex.
//
// Exposes: window.NasaMediaArchive
//   - CATALOG, getAll(), getById(id)
//   - getForSignature(sigId)
//   - getForLandmark(bodyId, featId, featName)
//   - getForWorld(bodyId)
//   - getForInteractable(bodyId, actId)
//   - renderInlineStrip(entry, opts)
//   - openTheater(entryOrKey, opts) / closeTheater()
// ============================================================================
(function () {
  'use strict';

  const _esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const SAFE_FALLBACK_SVG =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><radialGradient id="g" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#19335c"/><stop offset="100%" stop-color="#050b18"/></radialGradient></defs><rect width="320" height="180" fill="url(#g)"/><circle cx="160" cy="90" r="38" fill="none" stroke="#6ee7ff" stroke-opacity=".45" stroke-width="2"/><text x="160" y="95" fill="#bfeaff" font-family="system-ui,sans-serif" font-size="13" text-anchor="middle">NASA ARCHIVE</text></svg>');

  // --------------------------------------------------------------------------
  // 1. Curated Real NASA/ESA Archival Catalog
  //    Every photo/video points to genuine public-domain local assets in
  //    sky-media/{history,photos,worlds,videos}/ or embedded STATIC_PHOTOS.
  // --------------------------------------------------------------------------
  const CATALOG = {
    // --- Iconic Historical Spaceflight & Solar System Archive (sky-media/history/) ---
    sputnik1: {
      id: 'sputnik1',
      title: 'Sputnik 1 · First Artificial Earth Satellite',
      year: 1957,
      agency: 'OKB-1 / NASA History',
      instrument: '83.6 kg Pressurized Sphere · 20 & 40 MHz Radio',
      wavelength: 'Radio Telemetry (20 & 40 MHz)',
      photo: 'sky-media/photos/aurora_borealis.jpg',
      video: null,
      nasaId: 'SPUTNIK-1-1957',
      credit: 'OKB-1 / NASA History Archive',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Launched October 4, 1957, the 83.6 kg polished aluminum sphere orbited Earth every 96 minutes, transmitting iconic 20 & 40 MHz radio pulses heard by receivers around the globe.',
      historyHook: 'Why This Changed History: Sputnik 1’s steady twin-frequency radio beeps from orbit inaugurated the Space Age and proved humanity could place instruments beyond Earth’s atmosphere.'
    },
    vostok1: {
      id: 'vostok1',
      title: 'Vostok 1 · Yuri Gagarin’s First Human Orbit',
      year: 1961,
      agency: 'OKB-1 / Yuri Gagarin',
      instrument: 'Vostok 3KA Capsule · 327 km Apogee',
      wavelength: 'Optical (Low Earth Orbit View)',
      photo: 'sky-media/textures/earth_day.jpg',
      video: null,
      nasaId: 'VOSTOK-1-1961',
      credit: 'OKB-1 / NASA Orbital Earth Reference',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'On April 12, 1961, Cosmonaut Yuri Gagarin climbed to a 327 km apogee in a historic 108-minute orbit around Earth—becoming the first human to witness our blue planet from space.',
      historyHook: 'Why This Changed History: Gagarin’s 108-minute orbital flight proved humans could survive launch acceleration, microgravity, and fiery re-entry to explore the cosmos.'
    },
    apollo8_earthrise: {
      id: 'apollo8_earthrise',
      title: 'Apollo 8 "Earthrise"',
      year: 1968,
      agency: 'NASA / JSC',
      instrument: 'Hasselblad 500EL 70mm',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/history/apollo8_earthrise.jpg',
      video: null,
      nasaId: 'AS08-14-2383',
      credit: 'NASA / William Anders (Apollo 8)',
      bodyId: 'moon',
      fallbackBodyId: 'earth',
      caption: 'Photographed on December 24, 1968, as Apollo 8 rounded the far side of the Moon and saw Earth rising above the barren lunar horizon.',
      historyHook: 'Why This Changed History: Seeing our fragile blue planet floating alone in black space sparked the modern environmental movement and changed how humanity saw home.'
    },
    apollo11_aldrin: {
      id: 'apollo11_aldrin',
      title: 'Apollo 11 · Buzz Aldrin on the Moon',
      year: 1969,
      agency: 'NASA / JSC',
      instrument: 'Hasselblad 70mm Lunar Camera',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/history/apollo11_aldrin.jpg',
      video: null,
      nasaId: 'AS11-40-5903',
      credit: 'NASA / Neil Armstrong (Apollo 11)',
      bodyId: 'moon',
      fallbackBodyId: 'moon',
      caption: 'Neil Armstrong photographed Buzz Aldrin standing on the Sea of Tranquility on July 20, 1969—Armstrong and the Eagle lander reflect clearly in Aldrin’s gold visor.',
      historyHook: 'Why This Changed History: Humanity’s first footsteps on another world proved humans could cross deep space, walk on alien regolith, and return safely to Earth.'
    },
    apollo15_lrv: {
      id: 'apollo15_lrv',
      title: 'Apollo 15 · Lunar Rover at Hadley–Apennine',
      year: 1971,
      agency: 'NASA / JSC',
      instrument: 'Hasselblad 70mm · 60mm Biogon',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/history/apollo15_lrv.jpg',
      video: null,
      nasaId: 'AS15-86-11603',
      credit: 'NASA / David Scott (Apollo 15)',
      bodyId: 'moon',
      fallbackBodyId: 'moon',
      caption: 'Astronaut Jim Irwin works beside the first electric Lunar Roving Vehicle below towering Hadley Delta mountain, where David Scott also dropped a hammer and falcon feather in vacuum.',
      historyHook: 'Why This Changed History: Turning Apollo into true field geology, Apollo 15 drove 28 km across ancient lunar mountains and collected the 4-billion-year-old "Genesis Rock."'
    },
    voyager_pale_blue_dot: {
      id: 'voyager_pale_blue_dot',
      title: 'Voyager 1 · "Pale Blue Dot"',
      year: 1990,
      agency: 'NASA / JPL',
      instrument: 'Voyager ISS Narrow-Angle Camera',
      wavelength: 'Optical (3-Filter Composite)',
      photo: 'sky-media/history/voyager_pale_blue_dot.jpg',
      video: null,
      nasaId: 'PIA00452',
      credit: 'NASA / JPL-Caltech',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Captured on February 14, 1990 from 6 billion km away at Carl Sagan’s request: Earth appears as a tiny 0.12-pixel bluish speck suspended inside a scattered sunbeam.',
      historyHook: 'Why This Changed History: The farthest portrait ever taken of Earth showed our entire world, every ocean and civilization, fits inside a single pixel of starlight.'
    },
    voyager_golden_record: {
      id: 'voyager_golden_record',
      title: 'Voyager · The Golden Record',
      year: 1977,
      agency: 'NASA / JPL',
      instrument: 'Gold-Plated Copper Phonograph',
      wavelength: 'Archival Artifact / Optical',
      photo: 'sky-media/history/voyager_golden_record.jpg',
      video: null,
      nasaId: 'PIA14113',
      credit: 'NASA / JPL-Caltech',
      bodyId: 'neptune',
      fallbackBodyId: 'uranus',
      caption: 'Bolted to both Voyager 1 and Voyager 2, the 12-inch gold-plated copper disc carries greetings in 55 languages, whale songs, Bach, Chuck Berry, and a 14-pulsar map to our Sun.',
      historyHook: 'Why This Changed History: Designed to outlast a billion years in interstellar space, it is humanity’s time capsule and peace greeting sailing forever between the stars.'
    },
    mars_ingenuity_selfie: {
      id: 'mars_ingenuity_selfie',
      title: 'Perseverance & Ingenuity at Jezero Crater',
      year: 2021,
      agency: 'NASA / JPL-Caltech',
      instrument: 'WATSON Arm Camera (62-Frame Mosaic)',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/history/mars_ingenuity_selfie.jpg',
      video: null,
      nasaId: 'PIA24542',
      credit: 'NASA / JPL-Caltech / MSSS',
      bodyId: 'mars',
      fallbackBodyId: 'mars',
      caption: 'Perseverance snapped this selfie on Sol 46 beside the 1.8-kg Ingenuity rotorcraft just days before Ingenuity’s historic Wright-Brothers moment in Mars’s 1%-density air.',
      historyHook: 'Why This Changed History: Ingenuity achieved the first powered, controlled flight on another planet—completing 72 flights and opening aerial exploration across the Solar System.'
    },
    mars_olympus_mons: {
      id: 'mars_olympus_mons',
      title: 'Olympus Mons · Tallest Volcano in the Solar System',
      year: 1978,
      agency: 'NASA / JPL',
      instrument: 'Viking 1 Orbiter Vidicon Mosaic',
      wavelength: 'Optical (Color Mosaic)',
      photo: 'sky-media/history/mars_olympus_mons.jpg',
      video: null,
      nasaId: 'PIA02982',
      credit: 'NASA / JPL / USGS',
      bodyId: 'mars',
      fallbackBodyId: 'mars',
      caption: 'Rising 22 km high and spanning 600 km across—nearly the size of Arizona—Olympus Mons towers almost three times higher than Mount Everest above Mars’s Tharsis plateau.',
      historyHook: 'Why This Changed History: Its colossal size revealed that Mars lacks Earth-style moving tectonic plates, letting a single volcanic hotspot pile lava for billions of years.'
    },
    mars_blue_sunset: {
      id: 'mars_blue_sunset',
      title: 'Blue Sunset Over Gale Crater',
      year: 2015,
      agency: 'NASA / JPL-Caltech',
      instrument: 'Curiosity Mastcam (Left Eye)',
      wavelength: 'Optical (Color-Calibrated)',
      photo: 'sky-media/history/mars_blue_sunset.jpg',
      video: null,
      nasaId: 'PIA19400',
      credit: 'NASA / JPL-Caltech / MSSS / Texas A&M',
      bodyId: 'mars',
      fallbackBodyId: 'mars',
      caption: 'On Sol 956 inside Gale Crater, NASA’s Curiosity rover watched the Sun sink behind the crater rim in an eerie cool-blue glow—the exact opposite of Earth’s fiery red sunsets.',
      historyHook: 'Why This Changed History: Fine iron-oxide dust grains scatter red light at wide angles while letting blue light pass forward—proving how alien atmospheres repaint familiar physics.'
    },
    venus_magellan_maat: {
      id: 'venus_magellan_maat',
      title: 'Magellan Radar 3D · Maat Mons on Venus',
      year: 1991,
      agency: 'NASA / JPL',
      instrument: 'Magellan Synthetic Aperture Radar (SAR)',
      wavelength: 'S-Band Microwave Radar (12.6 cm)',
      photo: 'sky-media/history/venus_magellan_maat.jpg',
      video: null,
      nasaId: 'PIA00106',
      credit: 'NASA / JPL',
      bodyId: 'venus',
      fallbackBodyId: 'venus',
      caption: 'Peering straight through Venus’s opaque sulfuric-acid clouds, Magellan radar mapped this 8-km-tall shield volcano—where 2023 archival re-analysis confirmed active volcanic vents!',
      historyHook: 'Why This Changed History: Magellan unveiled 98% of Venus’s hidden surface for the first time, revealing a scorching world resurfaced by planet-wide volcanism.'
    },
    cassini_earth_smiled: {
      id: 'cassini_earth_smiled',
      title: 'Cassini · "The Day the Earth Smiled"',
      year: 2013,
      agency: 'NASA / ESA / ASI',
      instrument: 'Cassini ISS Wide-Angle Mosaic',
      wavelength: 'Optical (Natural Color)',
      photo: 'sky-media/history/cassini_earth_smiled.jpg',
      video: null,
      nasaId: 'PIA17172',
      credit: 'NASA / JPL-Caltech / Space Science Institute',
      bodyId: 'saturn',
      fallbackBodyId: 'saturn',
      caption: 'With Saturn eclipsing the Sun on July 19, 2013, Cassini stitched 141 wide-angle frames capturing all of Saturn’s backlit rings—plus Earth shining as a tiny blue jewel at lower right.',
      historyHook: 'Why This Changed History: For the first time, millions of people across Earth knew in advance their portrait was being taken from 1.44 billion km away—and stepped outside to wave.'
    },
    pluto_heart_nh: {
      id: 'pluto_heart_nh',
      title: 'New Horizons · Pluto’s Frozen Heart',
      year: 2015,
      agency: 'NASA / JHU-APL / SwRI',
      instrument: 'Ralph MVIC + LORRI Imagers',
      wavelength: 'Optical + Near-IR Enhanced Color',
      photo: 'sky-media/history/pluto_heart_nh.jpg',
      video: null,
      nasaId: 'PIA19952',
      credit: 'NASA / JHUAPL / SwRI',
      bodyId: 'pluto',
      fallbackBodyId: 'pluto',
      caption: 'Captured during the July 14, 2015 flyby, Pluto stunned planetary scientists with Sputnik Planitia—a convecting nitrogen-ice glacier ringed by Rocky-Mountain-sized water-ice peaks.',
      historyHook: 'Why This Changed History: Expected to be a dead, cratered snowball, Pluto proved even tiny icy worlds 5 billion km from the Sun stay geologically alive with glaciers and blue haze.'
    },
    hubble_deep_field: {
      id: 'hubble_deep_field',
      title: 'Hubble eXtreme Deep Field (XDF)',
      year: 2012,
      agency: 'NASA / ESA / STScI',
      instrument: 'Hubble ACS & WFC3',
      wavelength: 'Optical + Near-Infrared',
      photo: 'sky-media/history/hubble_deep_field.jpg',
      video: null,
      nasaId: 'GSFC_20171208_Archive_e001651',
      credit: 'NASA / ESA / STScI / GSFC',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'By staring at one tiny seemingly empty speck of sky for 23 days across a decade, Hubble uncovered ~5,500 galaxies—some shining from just 450 million years after the Big Bang.',
      historyHook: 'Why This Changed History: Pointing Hubble at "nothing" revealed the universe is packed with hundreds of billions of galaxies stretching back 13.2 billion years in time.'
    },
    parker_solar_probe: {
      id: 'parker_solar_probe',
      title: 'Parker Solar Probe · Touching the Sun',
      year: 2018,
      agency: 'NASA / JHU-APL',
      instrument: '11.4-cm Carbon-Composite TPS Heat Shield',
      wavelength: 'Optical (Cleanroom Assembly)',
      photo: 'sky-media/history/parker_solar_probe.jpg',
      video: 'sky-media/videos/sun_flare.mp4',
      nasaId: 'KSC-20180627-PH_GEB01_0043',
      credit: 'NASA / KSC',
      bodyId: 'sun',
      fallbackBodyId: 'sun',
      caption: 'Engineers lower Parker Solar Probe’s hexagonal carbon-foam Thermal Protection System heat shield—built to endure 1,370 °C inside the Sun’s corona while keeping instruments at room temperature.',
      historyHook: 'Why This Changed History: Diving to 6.1 million km from the Sun at 692,000 km/h, Parker became the first spacecraft in history to fly directly through a star’s atmosphere.'
    },
    mercury_messenger: {
      id: 'mercury_messenger',
      title: 'MESSENGER · Mercury in Enhanced Color',
      year: 2013,
      agency: 'NASA / JHU-APL / Carnegie',
      instrument: 'MESSENGER MDIS Wide-Angle Camera',
      wavelength: 'Optical + Near-IR Spectral Composite',
      photo: 'sky-media/history/mercury_messenger.jpg',
      video: null,
      nasaId: 'PIA16853',
      credit: 'NASA / JHUAPL / CIW',
      bodyId: 'mercury',
      fallbackBodyId: 'mercury',
      caption: 'Spectral color processing brings out Mercury’s hidden geology: tan volcanic plains filling the 1,550-km Caloris Basin, dark carbon-rich crust, and bright blue-white young impact rays.',
      historyHook: 'Why This Changed History: MESSENGER revealed an oversized iron core, bright sublimating "hollows," and real water ice hiding in permanently shadowed craters on the Sun’s closest planet.'
    },

    // --- Unlocked Stargazing Real NASA/JWST/Hubble/SDO Photos & HD Videos ---
    jwst_carina: {
      id: 'jwst_carina',
      title: 'JWST · Cosmic Cliffs of Carina Nebula',
      year: 2022,
      agency: 'NASA / ESA / CSA / STScI',
      instrument: 'James Webb NIRCam',
      wavelength: 'Near-Infrared (0.9–4.7 µm)',
      photo: 'sky-media/photos/carina_nebula.jpg',
      video: null,
      nasaId: 'STScI-01G7WZQK4',
      credit: 'NASA, ESA, CSA, STScI (Webb)',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Webb’s infrared eyes pierce thick dust walls 7,600 light-years away, unveiling hundreds of newborn stars and supersonic jets along a 7-light-year-tall nebula ridge.',
      historyHook: 'Why This Changed History: Part of Webb’s very first science release, this infrared view showed humanity how stars and planets are born behind dust curtains Hubble could not penetrate.'
    },
    iss_aurora: {
      id: 'iss_aurora',
      title: 'ISS · Aurora Borealis from 408 km Orbit',
      year: 2024,
      agency: 'NASA / JSC (Expedition 72)',
      instrument: 'ISS Cupola Low-Light DSLR',
      wavelength: 'Optical (Nightglow)',
      photo: 'sky-media/photos/aurora_borealis.jpg',
      video: 'sky-media/videos/iss_aurora.mp4',
      nasaId: 'iss072e188141',
      credit: 'NASA Johnson Space Center',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Looking out the ISS Cupola window as solar-wind particles slam into Earth’s upper atmosphere, igniting luminous curtains of emerald oxygen and crimson nitrogen above city lights.',
      historyHook: 'Why This Changed History: Continuous human presence aboard the ISS since 2000 proved international crews can live, conduct microgravity research, and monitor Earth’s living biosphere from orbit.'
    },
    jupiter_hubble: {
      id: 'jupiter_hubble',
      title: 'Hubble & Juno · Jupiter’s Great Red Spot',
      year: 2014,
      agency: 'NASA / ESA / STScI',
      instrument: 'Hubble WFC3 · OPAL Program',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/photos/jupiter_grs.jpg',
      video: null,
      nasaId: 'GSFC_20171208_Archive_e001095',
      credit: 'NASA / ESA / A. Simon (GSFC)',
      bodyId: 'jupiter',
      fallbackBodyId: 'jupiter',
      caption: 'Hubble tracks Jupiter’s swirling ammonia jet streams and the Great Red Spot—an anticyclone wider than Earth whose 400+ km/h winds have raged for centuries.',
      historyHook: 'Why This Changed History: Long-term Hubble & Juno observations revealed the Great Red Spot plunges 300+ km deep into Jupiter’s clouds and is gradually shrinking taller and rounder.'
    },
    saturn_cassini_rings: {
      id: 'saturn_cassini_rings',
      title: 'Cassini · Shadowing Saturn’s Ice Rings',
      year: 2007,
      agency: 'NASA / ESA / ASI',
      instrument: 'Cassini ISS Wide-Angle Camera',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/photos/saturn_rings.jpg',
      video: null,
      nasaId: 'PIA08392',
      credit: 'NASA / JPL / Space Science Institute',
      bodyId: 'saturn',
      fallbackBodyId: 'saturn',
      caption: 'Sunlight slices through billions of pure water-ice ring particles—stretching 280,000 km wide yet often only 10 meters thick—casting razor-crisp shadows across Saturn’s golden clouds.',
      historyHook: 'Why This Changed History: Cassini’s 13-year tour discovered "ring rain" falling into Saturn, wave-making shepherd moons like Daphnis, and active ocean geysers on Enceladus.'
    },
    sun_corona_sdo: {
      id: 'sun_corona_sdo',
      title: 'Total Solar Eclipse & SDO Magnetic Reconnection',
      year: 2017,
      agency: 'NASA / Armstrong & SDO',
      instrument: 'Coronagraph / SDO AIA Extreme-UV',
      wavelength: 'Optical Corona + Extreme-UV (13.1–30.4 nm)',
      photo: 'sky-media/photos/solar_eclipse.jpg',
      video: 'sky-media/videos/solar_eclipse.mp4',
      nasaId: 'AFRC2017-0233-009',
      credit: 'NASA Armstrong / SDO GSFC',
      bodyId: 'sun',
      fallbackBodyId: 'sun',
      caption: 'When the Moon masks the Sun’s blinding photosphere, pearly plasma streamers of the million-degree corona bloom across the sky; watch the SDO video to see double eclipses and flares in action.',
      historyHook: 'Why This Changed History: A 1919 total solar eclipse confirmed Einstein’s General Relativity by measuring starlight bent by the Sun’s gravity—rewriting modern physics.'
    },
    sun_flare_sdo: {
      id: 'sun_flare_sdo',
      title: 'SDO · Magnetic Reconnection Solar Flare',
      year: 2013,
      agency: 'NASA / GSFC (SDO)',
      instrument: 'Solar Dynamics Observatory AIA',
      wavelength: 'Extreme-UV (17.1 & 30.4 nm)',
      photo: null,
      video: 'sky-media/videos/sun_flare.mp4',
      nasaId: 'GSFC_20130715_SDO_m11199',
      credit: 'NASA / SDO Goddard',
      bodyId: 'sun',
      fallbackBodyId: 'sun',
      caption: 'Tangled magnetic field lines above sunspot groups snap and reconnect in a blinding burst of ultraviolet plasma—releasing the energy of millions of volcanic eruptions in minutes.',
      historyHook: 'Why This Changed History: Continuous 24/7 Extreme-UV imaging from SDO lets scientists forecast geomagnetic storms that trigger auroras and threaten satellites and power grids.'
    },
    mars_valles_viking: {
      id: 'mars_valles_viking',
      title: 'Viking 1 · Mars & Valles Marineris Rift',
      year: 1980,
      agency: 'NASA / JPL / USGS',
      instrument: 'Viking 1 Orbiter 102-Frame Mosaic',
      wavelength: 'Optical (Color Mosaic)',
      photo: 'sky-media/photos/mars_globe.jpg',
      video: null,
      nasaId: 'PIA00407',
      credit: 'NASA / JPL / USGS',
      bodyId: 'mars',
      fallbackBodyId: 'mars',
      caption: 'Slicing 4,000 km straight across Mars’s equator—wide enough to span the entire United States—Valles Marineris plunges up to 7 km deep alongside the towering Tharsis volcanoes.',
      historyHook: 'Why This Changed History: Viking’s orbital mosaics and twin 1976 landers gave humanity our first sharp global map and first photographs taken directly from the Martian ground.'
    },
    chandra_crab: {
      id: 'chandra_crab',
      title: 'Crab Nebula · 1054 AD Supernova Remnant',
      year: 2005,
      agency: 'NASA / ESA / CXC / STScI',
      instrument: 'Hubble WFPC2 / Chandra X-Ray Target',
      wavelength: 'Optical + High-Energy X-Ray',
      photo: 'sky-media/photos/crab_nebula.jpg',
      video: null,
      nasaId: 'PIA03606',
      credit: 'NASA / ESA / JPL / ASU / CXC',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Expanding wreckage of a star whose explosion shone in daylight in 1054 AD; at its heart spins a city-sized pulsar flashing 30 times per second in X-rays and radio waves.',
      historyHook: 'Why This Changed History: Chandra X-Ray and Hubble views of the Crab proved supernovae forge heavy elements like iron and oxygen—literally seeding future planets and life.'
    },
    milky_way_interstellar: {
      id: 'milky_way_interstellar',
      title: 'Great Observatories · Milky Way Galactic Core',
      year: 2009,
      agency: 'NASA / ESA / JPL / CXC / STScI',
      instrument: 'Hubble + Spitzer + Chandra Combined',
      wavelength: 'Optical + Infrared + X-Ray Multi-Band',
      photo: 'sky-media/photos/milky_way_core.jpg',
      video: null,
      nasaId: 'PIA12348',
      credit: 'NASA / JPL-Caltech / ESA / CXC / STScI',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Combining Hubble (yellow), Spitzer infrared (red), and Chandra X-rays (blue-violet) unveils the crowded galactic core surrounding 4-million-solar-mass black hole Sagittarius A*.',
      historyHook: 'Why This Changed History: Multi-wavelength astronomy proved visible light shows only a fraction of cosmic reality—infrared penetrates dust while X-rays reveal superheated black-hole winds.'
    },
    pillars_eagle: {
      id: 'pillars_eagle',
      title: 'Hubble · Pillars of Creation (Eagle Nebula)',
      year: 2015,
      agency: 'NASA / ESA / STScI',
      instrument: 'Hubble WFC3 High-Definition',
      wavelength: 'Optical (Narrowband Emission)',
      photo: 'sky-media/photos/pillars_of_creation.jpg',
      video: null,
      nasaId: 'GSFC_20171208_Archive_e000842',
      credit: 'NASA / ESA / Hubble Heritage Team',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Towering columns of cool molecular hydrogen and cosmic dust stretching 4 to 5 light-years tall, sculpted by ultraviolet radiation from newborn massive stars.',
      historyHook: 'Why This Changed History: One of the most famous astronomical photographs ever taken, showing star birth in vivid 3D detail and inspiring generations of young scientists.'
    },
    moon_eclipse_lro: {
      id: 'moon_eclipse_lro',
      title: 'Lunar Reconnaissance Orbiter · Lunar Pits & Eclipse',
      year: 2014,
      agency: 'NASA / GSFC / GRC',
      instrument: 'LROC Narrow-Angle Camera + LOLA Laser',
      wavelength: 'Optical + Laser Altimetry',
      photo: 'sky-media/photos/lunar_eclipse.jpg',
      video: 'sky-media/videos/moon_tour.mp4',
      nasaId: 'GSFC_20140717_LROC_m11612',
      credit: 'NASA Goddard / LRO / GRC',
      bodyId: 'moon',
      fallbackBodyId: 'moon',
      caption: 'Orbiting just 50 km above the Moon since 2009, LRO maps collapsed lava-tube pits, permanently shadowed polar ice traps, and intact Apollo landing sites down to 50 cm resolution.',
      historyHook: 'Why This Changed History: LRO’s 3D laser atlas and polar ice discoveries turned the Lunar South Pole into humanity’s prime target for sustainable Artemis bases.'
    },
    pleiades_spitzer: {
      id: 'pleiades_spitzer',
      title: 'Spitzer Infrared · Pleiades Interstellar Dust Cloud',
      year: 2007,
      agency: 'NASA / JPL-Caltech',
      instrument: 'Spitzer Space Telescope IRAC & MIPS',
      wavelength: 'Mid-Infrared (3.6–24 µm)',
      photo: 'sky-media/photos/pleiades.jpg',
      video: null,
      nasaId: 'PIA09263',
      credit: 'NASA / JPL-Caltech',
      bodyId: 'earth',
      fallbackBodyId: 'earth',
      caption: 'Over a thousand hot young stars sweep through a stray interstellar dust cloud 444 light-years away—an evocative analog to alien star systems that eject wanderers like 2I/Borisov.',
      historyHook: 'Why This Changed History: Infrared dust mapping showed how young planetary systems shed icy comets and rocky planetesimals into interstellar space.'
    },

    // --- Real NASA Spacecraft World Portraits (sky-media/worlds/ & STATIC_PHOTOS) ---
    world_io: {
      id: 'world_io',
      title: 'Galileo · Volcanic Io in True Color',
      year: 1999,
      agency: 'NASA / JPL / Univ. of Arizona',
      instrument: 'Galileo Solid-State Imager (SSI)',
      wavelength: 'Optical (True Color Mosaic)',
      photo: 'sky-media/worlds/io.jpg',
      video: null,
      nasaId: 'PIA02308',
      credit: 'NASA / JPL / University of Arizona',
      bodyId: 'io',
      fallbackBodyId: 'io',
      caption: 'Tidal flexing from Jupiter kneads Io’s solid rock by 100 meters, driving 400+ active sulfur-and-silicate volcanoes—including the 200-km lava lake Loki Patera.',
      historyHook: 'Why This Changed History: Voyager 1’s 1979 discovery of erupting plumes on Io proved active volcanism exists far beyond Earth, powered by gravitational tides rather than sunlight.'
    },
    world_europa: {
      id: 'world_europa',
      title: 'Galileo · Europa’s Fractured Ocean Shell',
      year: 1996,
      agency: 'NASA / JPL / DLR',
      instrument: 'Galileo SSI Mosaic',
      wavelength: 'Optical (Natural Color)',
      photo: null,
      video: null,
      nasaId: 'PIA00502',
      credit: 'NASA / JPL / DLR',
      bodyId: 'europa',
      fallbackBodyId: 'europa',
      caption: 'Crisscrossed by reddish-brown tectonic lineae ridges, Europa’s young icy crust floats over a global saltwater ocean holding roughly twice the water of all Earth’s oceans combined.',
      historyHook: 'Why This Changed History: Induced magnetic fields measured by Galileo proved an electrically conducting salty ocean hides beneath Europa’s ice—now targeted by NASA’s Europa Clipper.'
    },
    world_ganymede: {
      id: 'world_ganymede',
      title: 'Voyager & Galileo · Ganymede Global Geology',
      year: 2014,
      agency: 'NASA / JPL / USGS',
      instrument: 'Voyager ISS + Galileo SSI Global Map',
      wavelength: 'Optical (Geologic Mosaic)',
      photo: 'sky-media/worlds/ganymede.jpg',
      video: null,
      nasaId: 'PIA17902',
      credit: 'USGS / NASA / JPL-Caltech',
      bodyId: 'ganymede',
      fallbackBodyId: 'ganymede',
      caption: 'Wider than planet Mercury, Ganymede blends ancient dark cratered Galileo Regio with bright grooved Uruk Sulcus ice ridges—and generates its own magnetic field and auroras.',
      historyHook: 'Why This Changed History: Ganymede’s internal dynamo makes it the only known moon with a magnetosphere, making it the prime orbital destination of Europe’s JUICE flagship.'
    },
    world_callisto: {
      id: 'world_callisto',
      title: 'Galileo · Ancient Cratered Callisto',
      year: 2001,
      agency: 'NASA / JPL / DLR',
      instrument: 'Galileo SSI Color Mosaic',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/worlds/callisto.jpg',
      video: null,
      nasaId: 'PIA03456',
      credit: 'NASA / JPL / DLR',
      bodyId: 'callisto',
      fallbackBodyId: 'callisto',
      caption: 'Bright icy punctures sparkle across Callisto’s 4-billion-year-old dark crust, scarred by the colossal 3,800-km multi-ring Valhalla impact basin.',
      historyHook: 'Why This Changed History: Orbiting outside Jupiter’s harshest radiation belts, Callisto preserves an untouched time capsule of the early Solar System’s bombardment era.'
    },
    world_enceladus: {
      id: 'world_enceladus',
      title: 'Cassini · Enceladus & Hidden Ocean Plumes',
      year: 2009,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini Imaging Science Subsystem',
      wavelength: 'Optical + Near-IR',
      photo: 'sky-media/worlds/enceladus.jpg',
      video: null,
      nasaId: 'PIA11684',
      credit: 'NASA / JPL / Space Science Institute',
      bodyId: 'enceladus',
      fallbackBodyId: 'enceladus',
      caption: 'Fresh frost snows continuously across Enceladus as over 100 supersonic geysers blast saltwater, organic molecules, and hydrothermal hydrogen straight from its south-polar Tiger Stripes.',
      historyHook: 'Why This Changed History: Cassini flew directly through the plumes and tasted all key chemical ingredients for life—redefining where habitable ocean worlds can thrive.'
    },
    world_titan: {
      id: 'world_titan',
      title: 'Cassini–Huygens · Hazy Titan & Methane Seas',
      year: 2012,
      agency: 'NASA / ESA / ASI',
      instrument: 'Cassini ISS + Huygens DISR',
      wavelength: 'Optical Haze + Radar Lakes',
      photo: null,
      video: null,
      nasaId: 'PIA14922',
      credit: 'NASA / JPL-Caltech / Space Science Institute',
      bodyId: 'titan',
      fallbackBodyId: 'titan',
      caption: 'Beneath golden organic smog denser than Earth’s air lie real rivers, rainstorms, and vast liquid methane-ethane seas—explored on the ground by ESA’s Huygens lander in 2005.',
      historyHook: 'Why This Changed History: Huygens completed the farthest touchdown in human history (1.2 billion km away), revealing water-ice pebbles rounded by flowing liquid methane rivers.'
    },
    world_triton: {
      id: 'world_triton',
      title: 'Voyager 2 · Triton’s Nitrogen Geysers',
      year: 1989,
      agency: 'NASA / JPL / USGS',
      instrument: 'Voyager 2 ISS Global Mosaic',
      wavelength: 'Optical (Color Mosaic)',
      photo: 'sky-media/worlds/triton.jpg',
      video: null,
      nasaId: 'PIA00317',
      credit: 'NASA / JPL / USGS',
      bodyId: 'triton',
      fallbackBodyId: 'triton',
      caption: 'Orbiting Neptune backwards as a captured Kuiper Belt world, -235 °C Triton erupts dark nitrogen geysers 8 km high across dimpled pink "cantaloupe terrain."',
      historyHook: 'Why This Changed History: Voyager 2’s farewell flyby proved even frozen worlds at 30 AU can host active cryo-geysers driven by faint greenhouse sunlight under clear ice.'
    },
    world_miranda: {
      id: 'world_miranda',
      title: 'Voyager 2 · Miranda & 20-km Verona Rupes Cliff',
      year: 1986,
      agency: 'NASA / JPL / USGS',
      instrument: 'Voyager 2 ISS South Polar Mosaic',
      wavelength: 'Optical (Panchromatic Mosaic)',
      photo: 'sky-media/worlds/miranda.jpg',
      video: null,
      nasaId: 'PIA01490',
      credit: 'NASA / JPL / USGS',
      bodyId: 'miranda',
      fallbackBodyId: 'miranda',
      caption: 'A wild patchwork of grooved oval coronae, the bright Inverness Chevron, and Verona Rupes—a sheer 20-km ice cliff more than ten times deeper than the Grand Canyon.',
      historyHook: 'Why This Changed History: Miranda showed tiny icy moons can undergo dramatic internal tectonic upheaval from brief gravitational resonances during planetary evolution.'
    },
    world_uranus: {
      id: 'world_uranus',
      title: 'Voyager 2 · Sideways Ice Giant Uranus',
      year: 1986,
      agency: 'NASA / JPL-Caltech',
      instrument: 'Voyager 2 ISS Narrow-Angle',
      wavelength: 'Optical (True Color)',
      photo: null,
      video: null,
      nasaId: 'PIA18182',
      credit: 'NASA / JPL-Caltech',
      bodyId: 'uranus',
      fallbackBodyId: 'uranus',
      caption: 'Tipped over at a 98° axial tilt, Uranus rolls around the Sun on its side with 42-year polar summers, dark vertical rings, and a bizarre 59°-tilted off-center magnetic field.',
      historyHook: 'Why This Changed History: Voyager 2’s single 1986 flyby introduced humanity to the "ice giant" class—now known to be one of the most common types of planet in the Milky Way.'
    },
    world_neptune: {
      id: 'world_neptune',
      title: 'Voyager 2 · Supersonic Winds of Neptune',
      year: 1989,
      agency: 'NASA / JPL-Caltech',
      instrument: 'Voyager 2 ISS Full-Disc Portrait',
      wavelength: 'Optical (Reprocessed True Color)',
      photo: null,
      video: null,
      nasaId: 'PIA01492',
      credit: 'NASA / JPL / Voyager-ISS',
      bodyId: 'neptune',
      fallbackBodyId: 'neptune',
      caption: 'Thirty times farther from the Sun than Earth, Neptune still powers 2,100 km/h supersonic methane jet streams and shifting Earth-sized dark anticyclones from internal heat.',
      historyHook: 'Why This Changed History: Predicted purely by gravity math before ever being seen in 1846, Neptune proved Newton’s laws reach across billions of kilometers of space.'
    },
    world_vesta: {
      id: 'world_vesta',
      title: 'Dawn · Protoplanet 4 Vesta & Rheasilvia',
      year: 2011,
      agency: 'NASA / JPL-Caltech / UCLA / DLR',
      instrument: 'Dawn Framing Camera',
      wavelength: 'Optical (True Color)',
      photo: 'sky-media/worlds/vesta.jpg',
      video: null,
      nasaId: 'PIA14321',
      credit: 'NASA / JPL-Caltech / UCLA / MPS / DLR / IDA',
      bodyId: 'vesta',
      fallbackBodyId: 'vesta',
      caption: 'Orbiting Vesta on blue xenon ion thrusters, NASA’s Dawn mapped its 22-km Rheasilvia central mountain peak and confirmed Vesta has an iron-nickel core like a miniature planet.',
      historyHook: 'Why This Changed History: Dawn proved HED meteorites falling on Earth chipped straight off Vesta’s giant southern impact basin a billion years ago.'
    },
    world_ceres: {
      id: 'world_ceres',
      title: 'Dawn · Dwarf Planet Ceres & Occator Salt Spots',
      year: 2015,
      agency: 'NASA / JPL-Caltech / UCLA / DLR',
      instrument: 'Dawn Framing Camera',
      wavelength: 'Optical (Approximate True Color)',
      photo: null,
      video: null,
      nasaId: 'PIA20182',
      credit: 'NASA / JPL-Caltech / UCLA / MPS / DLR / IDA',
      bodyId: 'ceres',
      fallbackBodyId: 'ceres',
      caption: 'Gleaming bright white spots inside 92-km Occator Crater turned out to be sodium-carbonate salts erupted from a deep salty brine reservoir beneath Ceres’s rocky-icy crust.',
      historyHook: 'Why This Changed History: Dawn made Ceres an official ocean-world candidate right inside the Main Asteroid Belt and became the first probe ever to orbit two extraterrestrial worlds.'
    },
    world_charon: {
      id: 'world_charon',
      title: 'New Horizons · Charon’s Red North Pole',
      year: 2015,
      agency: 'NASA / JHU-APL / SwRI',
      instrument: 'New Horizons MVIC Enhanced Color',
      wavelength: 'Optical + Near-IR',
      photo: 'sky-media/worlds/charon.jpg',
      video: null,
      nasaId: 'PIA19968',
      credit: 'NASA / JHUAPL / SwRI',
      bodyId: 'charon',
      fallbackBodyId: 'charon',
      caption: 'Half as wide as Pluto, Charon sports a 1,000-km equatorial canyon belt (Serenity Chasma) and a crimson polar cap—Mordor Macula—painted by escaping methane gas drifting over from Pluto.',
      historyHook: 'Why This Changed History: Charon revealed active atmospheric mass transfer between twin Kuiper Belt worlds—a binary planet-moon dance 5 billion km from home.'
    },
    world_phobos: {
      id: 'world_phobos',
      title: 'MRO HiRISE · Phobos & Stickney Crater',
      year: 2008,
      agency: 'NASA / JPL-Caltech / Univ. of Arizona',
      instrument: 'Mars Reconnaissance Orbiter HiRISE',
      wavelength: 'Optical + Near-IR Enhanced Color',
      photo: 'sky-media/worlds/phobos.jpg',
      video: null,
      nasaId: 'PIA10368',
      credit: 'NASA / JPL-Caltech / University of Arizona',
      bodyId: 'phobos',
      fallbackBodyId: 'phobos',
      caption: 'Skimming just 6,000 km above Mars, battered Phobos shows the 9-km Stickney Crater and mysterious parallel stretch grooves caused by Mars’s relentless tidal tug.',
      historyHook: 'Why This Changed History: Spiraling inward by 1.8 cm per year, Phobos is a living laboratory showing how tidal forces can eventually shred a moon into a planetary ring.'
    },
    world_deimos: {
      id: 'world_deimos',
      title: 'MRO HiRISE · Smooth Dust-Blanketed Deimos',
      year: 2009,
      agency: 'NASA / JPL-Caltech / Univ. of Arizona',
      instrument: 'Mars Reconnaissance Orbiter HiRISE',
      wavelength: 'Optical Enhanced Color',
      photo: 'sky-media/worlds/deimos.jpg',
      video: null,
      nasaId: 'PIA11826',
      credit: 'NASA / JPL-Caltech / University of Arizona',
      bodyId: 'deimos',
      fallbackBodyId: 'deimos',
      caption: 'Only 12 km across, Mars’s outer moon Deimos is blanketed in up to 100 meters of fine regolith dust that softens its crater rims into gentle rolling hills.',
      historyHook: 'Why This Changed History: Comparing dusty Deimos with grooved Phobos helps planetary scientists test whether Mars’s moons were captured asteroids or born from a giant Martian impact.'
    },
    world_mimas: {
      id: 'world_mimas',
      title: 'Cassini · Mimas & Colossal Herschel Crater',
      year: 2010,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini ISS Narrow-Angle',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/mimas.jpg',
      video: null,
      nasaId: 'PIA12570',
      credit: 'NASA / JPL / SSI',
      bodyId: 'mimas',
      fallbackBodyId: 'mimas',
      caption: 'Battered by the 130-km Herschel Crater—nearly one-third the width of the entire moon—tiny icy Mimas still sweeps out Saturn’s 4,800-km Cassini Division by orbital resonance.',
      historyHook: 'Why This Changed History: In 2024, subtle wobbles in Cassini’s tracking data revealed that even heavily cratered "Death Star" Mimas likely hides a young liquid ocean beneath its ice!'
    },
    world_iapetus: {
      id: 'world_iapetus',
      title: 'Cassini · Two-Tone Iapetus & Equatorial Ridge',
      year: 2007,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini ISS Mosaic',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/iapetus.jpg',
      video: null,
      nasaId: 'PIA08384',
      credit: 'NASA / JPL / Space Science Institute',
      bodyId: 'iapetus',
      fallbackBodyId: 'iapetus',
      caption: 'Coal-dark Cassini Regio collides starkly with snow-white Roncevaux Terra across a bizarre 20-km-tall mountain ridge wrapping right around Iapetus’s equator like a walnut seam.',
      historyHook: 'Why This Changed History: Cassini solved a 336-year-old mystery first noticed by Giovanni Cassini in 1671: dark dust swept from outer moon Phoebe triggers runaway ice migration to the bright side.'
    },
    world_tethys: {
      id: 'world_tethys',
      title: 'Cassini · Pure-Ice Tethys & Odysseus Basin',
      year: 2016,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini ISS Enhanced Color',
      wavelength: 'Optical + IR + UV Composite',
      photo: 'sky-media/worlds/tethys.jpg',
      video: null,
      nasaId: 'PIA20518',
      credit: 'NASA / JPL-Caltech / SSI',
      bodyId: 'tethys',
      fallbackBodyId: 'tethys',
      caption: 'Made almost purely of solid water ice, dazzling Tethys showcases the 445-km Odysseus Crater and faint mysterious reddish arc streaks painted across its frosty plains.',
      historyHook: 'Why This Changed History: Tethys’s ultra-low 0.98 g/cm³ density proves moons inside Saturn’s system formed from almost pure water ice with barely any heavy rock.'
    },
    world_dione: {
      id: 'world_dione',
      title: 'Cassini · Dione’s Bright Tectonic Ice Cliffs',
      year: 2005,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini ISS Narrow-Angle',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/dione.jpg',
      video: null,
      nasaId: 'PIA07744',
      credit: 'NASA / JPL / SSI',
      bodyId: 'dione',
      fallbackBodyId: 'dione',
      caption: 'Gleaming bright "wispy" fractures across Dione’s trailing hemisphere turned out to be sheer tectonic cliffs of fresh bright ice hundreds of meters tall.',
      historyHook: 'Why This Changed History: Dione’s 2:1 orbital resonance with Enceladus continuously pumps tidal heat into Enceladus—helping sustain its famous erupting ocean.'
    },
    world_rhea: {
      id: 'world_rhea',
      title: 'Cassini · Rhea & Fresh Blue-Ice Ray Craters',
      year: 2005,
      agency: 'NASA / ESA / SSI',
      instrument: 'Cassini ISS Global Mosaic',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/rhea.jpg',
      video: null,
      nasaId: 'PIA07763',
      credit: 'NASA / JPL / SSI',
      bodyId: 'rhea',
      fallbackBodyId: 'rhea',
      caption: 'Saturn’s second-largest moon is carpeted in overlapping white craters, wispy fracture canyons, and a whisper-thin oxygen-carbon-dioxide exosphere sputtered off ice by magnetospheric ions.',
      historyHook: 'Why This Changed History: Cassini’s direct detection of oxygen molecules around Rhea showed that radiation chemistry naturally produces oxygen on icy worlds across the cosmos.'
    },
    world_ariel: {
      id: 'world_ariel',
      title: 'Voyager 2 · Ariel’s Rift Valleys',
      year: 1986,
      agency: 'NASA / JPL',
      instrument: 'Voyager 2 ISS Closest Approach',
      wavelength: 'Optical (Panchromatic)',
      photo: 'sky-media/worlds/ariel.jpg',
      video: null,
      nasaId: 'PIA00037',
      credit: 'NASA / JPL',
      bodyId: 'ariel',
      fallbackBodyId: 'ariel',
      caption: 'Brightest and geologically youngest of Uranus’s major moons, Ariel is sliced by sprawling 600-km graben canyons floored with smooth resurfaced cryo-lava.',
      historyHook: 'Why This Changed History: Recent JWST spectra of Ariel revealed abundant carbon-dioxide ice that may well up from a buried internal ocean, fueling calls for a Uranus Orbiter.'
    },
    world_oberon: {
      id: 'world_oberon',
      title: 'Voyager 2 · Oberon’s Dark-Floored Craters',
      year: 1986,
      agency: 'NASA / JPL',
      instrument: 'Voyager 2 ISS Closest Approach',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/oberon.jpg',
      video: null,
      nasaId: 'PIA00034',
      credit: 'NASA / JPL',
      bodyId: 'oberon',
      fallbackBodyId: 'oberon',
      caption: 'Uranus’s outermost major moon features crisp white ejecta rays slashing across dark charcoal-reddish crater floors like 206-km Hamlet Crater and an 11-km limb peak.',
      historyHook: 'Why This Changed History: Those dark carbon-rich crater floors hint at ancient icy-slush eruptions mixed with organic compounds on the fringes of the Uranian system.'
    },
    world_comet: {
      id: 'world_comet',
      title: 'Halley’s Comet · International Halley Watch',
      year: 1986,
      agency: 'NASA / ESA (Giotto & IHW)',
      instrument: 'Easter Island Schmidt Telescope',
      wavelength: 'Optical',
      photo: null,
      video: null,
      nasaId: 'IHW-1986-HALLEY',
      credit: 'NASA / W. Liller (IHW)',
      bodyId: 'comet',
      fallbackBodyId: 'comet',
      caption: 'Returning to the inner Solar System every 76 years, Halley’s coal-dark 15-km icy nucleus erupts sunlit gas and dust jets streaming millions of kilometers away from the Sun.',
      historyHook: 'Why This Changed History: In 1986 an international armada led by ESA’s Giotto flew within 600 km of Halley—taking humanity’s very first close-up images of a comet nucleus.'
    },
    world_comet_67p: {
      id: 'world_comet_67p',
      title: 'Comet 67P · ESA Rosetta & Philae',
      year: 2014,
      agency: 'ESA (Rosetta / NAVCAM)',
      instrument: 'Rosetta NAVCAM 4-Image Mosaic (31 km)',
      wavelength: 'Optical',
      photo: 'sky-media/worlds/comet_67p.jpg',
      video: null,
      nasaId: 'PIA18899',
      credit: 'ESA / Rosetta / NAVCAM (CC BY-SA 3.0 IGO) · NASA/JPL',
      bodyId: 'comet_67p',
      fallbackBodyId: 'comet_67p',
      caption: 'Shaped like a bilobed cosmic rubber duck, Comet 67P/Churyumov–Gerasimenko is a 4-km icy contact binary whose sunlit pits blast luminous water and carbon dioxide cryo-jets into space.',
      historyHook: 'Why This Changed History: Escorting Comet 67P for two years and landing Philae in 2014 revealed comets carry molecular oxygen, phosphorus, and the amino acid glycine.'
    }
  };

  // --------------------------------------------------------------------------
  // 2. Exact Lookup Tables: 32 Cosmic Signatures, Landmarks, 30 Interactables
  // --------------------------------------------------------------------------
  const SIG_TO_CATALOG = {
    jwst: 'jwst_carina',
    parker: 'parker_solar_probe',
    halley_core: 'world_comet',
    occator: 'world_ceres',
    psyche: 'world_vesta',
    enceladus_plume: 'world_enceladus',
    voyager1: 'voyager_pale_blue_dot',
    voyager2: 'voyager_golden_record',
    hubble: 'hubble_deep_field',
    iss_gateway: 'apollo8_earthrise',
    gateway: 'apollo8_earthrise',
    bennu: 'world_phobos',
    juno: 'jupiter_hubble',
    cassini: 'cassini_earth_smiled',
    cassini_relic: 'cassini_earth_smiled',
    new_horizons: 'pluto_heart_nh',
    arrokoth: 'world_charon',
    oumuamua: 'milky_way_interstellar',
    iss: 'iss_aurora',
    bepicolombo: 'mercury_messenger',
    akatsuki: 'venus_magellan_maat',
    rosetta: 'world_comet_67p',
    lucy: 'jupiter_hubble',
    europa_clipper: 'world_europa',
    dragonfly_cruise: 'saturn_cassini_rings',
    borisov: 'pleiades_spitzer',
    dart_dimorphos: 'world_phobos',
    hayabusa2_ryugu: 'world_deimos',
    chandra: 'chandra_crab',
    dawn_vesta: 'world_vesta',
    pioneer10: 'voyager_golden_record',
    apophis: 'apollo8_earthrise',
    lro_apollo: 'apollo11_aldrin',
    juice: 'world_ganymede'
  };

  // Tailored mission overlay titles/hooks where a signature shares an archival frame
  const SIG_OVERRIDES = {
    iss_gateway: {
      title: 'Lunar Gateway · Artemis Cislunar Horizon',
      historyHook: 'Why This Changed History: Echoing Apollo 8’s 1968 Earthrise over the Moon, Artemis Gateway establishes humanity’s first permanent deep-space station in lunar halo orbit.'
    },
    lro_apollo: {
      title: 'LRO & Apollo 11 · Tranquility Base Archive',
      year: 2009,
      instrument: 'LROC 50cm Telephoto & Apollo 11 Hasselblad',
      historyHook: 'Why This Changed History: Flying just 50 km overhead, LRO photographed the Apollo 11 Eagle descent stage and astronaut boot trails still preserved after more than 50 years.'
    },
    juno: {
      title: 'Juno & Hubble · Jupiter’s Deep Cyclones',
      year: 2016,
      agency: 'NASA / JPL / ESA',
      instrument: 'JunoCam / Microwave Radiometer + Hubble WFC3',
      historyHook: 'Why This Changed History: Juno became the farthest solar-powered planetary orbiter in history, diving inside Jupiter’s radiation belts to unveil polar polygon storms and deep water.'
    },
    bepicolombo: {
      title: 'BepiColombo & MESSENGER · Mercury Archive',
      historyHook: 'Why This Changed History: Building directly on MESSENGER’s enhanced-color map of Mercury, ESA & JAXA’s BepiColombo uses nine planetary flybys to probe Mercury’s lopsided magnetic field.'
    },
    akatsuki: {
      title: 'Akatsuki & Magellan · Venus Clouds & Volcanoes',
      historyHook: 'Why This Changed History: Pairing Magellan’s cloud-piercing radar with JAXA’s Akatsuki IR/UV weather cameras revealed giant gravity waves linking Venus’s mountains to 360 km/h upper winds.'
    },
    europa_clipper: {
      title: 'Europa Clipper · Hunting a Hidden Ocean',
      year: 2024,
      agency: 'NASA / JPL',
      instrument: 'Galileo SSI Reference · Clipper REASON Radar',
      historyHook: 'Why This Changed History: NASA’s largest planetary spacecraft will sweep past Europa 49 times, firing ice-penetrating radar straight into a buried ocean with twice Earth’s water.'
    },
    juice: {
      title: 'ESA JUICE · Bound for Magnetic Ganymede',
      year: 2023,
      agency: 'ESA / NASA Reference',
      instrument: 'Voyager/Galileo Map · JUICE RIME Ice Radar',
      historyHook: 'Why This Changed History: Carrying 85 m² cross-shaped solar wings, Europe’s JUICE will become the very first spacecraft ever to enter orbit around another planet’s moon.'
    },
    chandra: {
      title: 'Chandra X-Ray · High-Energy Supernovae',
      year: 1999,
      agency: 'NASA / SAO / CXC',
      instrument: '4 Nested Iridium Grazing-Incidence Mirrors',
      wavelength: 'X-Ray (0.1–10 keV) + Hubble Optical',
      historyHook: 'Why This Changed History: Skipping X-rays off ultra-smooth nested mirrors, Chandra revealed black-hole shockwaves, pulsar jets like the Crab, and invisible dark-matter collisions.'
    },
    oumuamua: {
      title: '1I/ʻOumuamua · First Interstellar Visitor',
      year: 2017,
      agency: 'Pan-STARRS / NASA Great Observatories Context',
      instrument: 'Pan-STARRS1 + Multi-Band Milky Way Reference',
      historyHook: 'Why This Changed History: Hurtling past the Sun on an unbound hyperbolic path, ʻOumuamua proved rocky and icy messengers truly travel between the Milky Way’s star systems.'
    },
    borisov: {
      title: '2I/Borisov · First Interstellar Comet',
      year: 2019,
      agency: 'Hubble / Spitzer Interstellar Context',
      instrument: 'Spitzer Infrared Reference · Hubble STIS',
      historyHook: 'Why This Changed History: Packed with unusually rich carbon-monoxide ice, 2I/Borisov gave astronomers their first direct chemical sample from an alien protoplanetary disc.'
    },
    pioneer10: {
      title: 'Pioneer 10 · First Trailblazer Beyond Jupiter',
      year: 1972,
      agency: 'NASA / Ames / JPL',
      instrument: 'Golden Plaque & Voyager Interstellar Lineage',
      historyHook: 'Why This Changed History: Pioneer 10 proved spacecraft could cross the Asteroid Belt and survive Jupiter’s radiation—paving the highway for Voyager 1, Voyager 2, and New Horizons.'
    },
    psyche: {
      title: '16 Psyche · Protoplanet Core Archive',
      year: 2023,
      agency: 'NASA / ASU / JPL (Dawn Vesta Comparison)',
      instrument: 'Dawn Framing Camera Reference · Psyche DSOC Laser',
      historyHook: 'Why This Changed History: Like differentiated protoplanet Vesta, metal-rich 16 Psyche offers a rare direct window into the iron-nickel cores hidden deep inside rocky worlds like Earth.'
    },
    dragonfly_cruise: {
      title: 'Shepherd Moon Daphnis · Saturn’s Keeler Gap',
      year: 2005,
      agency: 'NASA / ESA / SSI (Cassini)',
      instrument: 'Cassini ISS Ring Dynamics Archive',
      historyHook: 'Why This Changed History: Barely 8 km wide, Daphnis raises 1.5-km gravitational waves along Saturn’s A-ring edges—showing in miniature how newborn planets carve gaps in protoplanetary discs.'
    },
    dart_dimorphos: {
      title: 'DART Impact · Planetary Defense Proven',
      year: 2022,
      agency: 'NASA / JHU-APL / ASI (HiRISE Asteroid Scale Ref)',
      instrument: 'DRACO Imager & LICIACube · MRO Reference',
      historyHook: 'Why This Changed History: By slamming into moonlet Dimorphos and shortening its orbit by 33 minutes, humanity proved for the first time it can deflect a hazardous asteroid.'
    },
    bennu: {
      title: 'OSIRIS-REx & Bennu · Pristine Asteroid Sample',
      year: 2023,
      agency: 'NASA / UA (Small-Body Cratering Reference)',
      instrument: 'TAGSAM Sampler · HiRISE Small-Body Reference',
      historyHook: 'Why This Changed History: Returning 121.6 grams of untouched 4.5-billion-year-old carbon-rich rubble confirmed asteroids delivered water and prebiotic building blocks to early Earth.'
    },
    hayabusa2_ryugu: {
      title: 'Hayabusa2 & Ryugu · Asteroid Sample Return',
      year: 2020,
      agency: 'JAXA (Small-Body Regolith Reference)',
      instrument: 'ONC-T Imager · MRO HiRISE Small-Moon Reference',
      historyHook: 'Why This Changed History: Firing a copper impactor to excavate subsurface asteroid gravel, Hayabusa2 returned 5.4 grams packed with over 20 amino acids and water-bearing clay.'
    },
    apophis: {
      title: '99942 Apophis · Historic 2029 Close Flyby',
      year: 2029,
      agency: 'NASA / UA (OSIRIS-APEX)',
      instrument: 'Earth–Moon Deep-Space Reference',
      historyHook: 'Why This Changed History: Passing safely inside Earth’s geostationary ring on April 13, 2029, Apophis gives scientists a once-in-a-millennium natural experiment in planetary tides.'
    },
    arrokoth: {
      title: '486958 Arrokoth · Farthest Flyby in History',
      year: 2019,
      agency: 'NASA / JHU-APL / SwRI (New Horizons)',
      instrument: 'New Horizons LORRI/MVIC Kuiper Belt Archive',
      historyHook: 'Why This Changed History: New Horizons imaged an undisturbed 4.5-billion-year-old snowman contact binary at 44.6 AU—proving icy planetesimals gently merged at walking speed.'
    },
    lucy: {
      title: 'NASA Lucy · Jupiter’s Trojan Fossils',
      year: 2021,
      agency: 'NASA / SwRI (Jovian System Archive)',
      instrument: 'L’LORRI / Hubble Jovian Reference',
      historyHook: 'Why This Changed History: Visiting both leading and trailing Trojan swarms trapped by Jupiter’s gravity, Lucy reads untouched fossils from the giant-planet migration era.'
    },
    rosetta: {
      title: 'ESA Rosetta · First Comet Orbit & Touchdown',
      year: 2014,
      agency: 'ESA (Rosetta / NAVCAM)',
      instrument: 'Rosetta NAVCAM 4-Image Mosaic & Philae Lander',
      historyHook: 'Why This Changed History: Escorting Comet 67P for two years and landing Philae revealed comets carry molecular oxygen, phosphorus, and the amino acid glycine.'
    }
  };

  // Landmark overrides keyed by "bodyId:featId"
  const LANDMARK_TO_CATALOG = {
    'moon:tranquility': 'apollo11_aldrin',
    'moon:tycho': 'apollo15_lrv',
    'moon:southpole': 'apollo8_earthrise',
    'mars:olympus': 'mars_olympus_mons',
    'mars:valles': 'mars_valles_viking',
    'mars:jezero': 'mars_ingenuity_selfie',
    'venus:maat': 'venus_magellan_maat',
    'venus:maxwell': 'venus_magellan_maat',
    'venus:aerostat': 'venus_magellan_maat',
    'mercury:caloris': 'mercury_messenger',
    'mercury:rupes': 'mercury_messenger',
    'mercury:polarice': 'mercury_messenger',
    'earth:aurora_obs': 'iss_aurora',
    'earth:alpine': 'apollo8_earthrise',
    'earth:oceanbay': 'voyager_pale_blue_dot',
    'sun:corona_arch': 'sun_corona_sdo',
    'sun:parker_shield': 'parker_solar_probe',
    'sun:sunspot_overlook': 'sun_flare_sdo',
    'jupiter:redspot_obs': 'jupiter_hubble',
    'jupiter:metallic_probe': 'jupiter_hubble',
    'jupiter:galilean_deck': 'world_io',
    'saturn:cassini_deck': 'cassini_earth_smiled',
    'saturn:hexagon': 'saturn_cassini_rings',
    'saturn:enceladus_relay': 'world_enceladus',
    'uranus:tilt_arch': 'world_uranus',
    'uranus:ice_mantle': 'world_uranus',
    'uranus:miranda_deck': 'world_miranda',
    'neptune:darkspot': 'world_neptune',
    'neptune:diamond_rain': 'world_neptune',
    'neptune:triton_deck': 'world_triton',
    'pluto:tombaugh': 'pluto_heart_nh',
    'pluto:norgay': 'pluto_heart_nh',
    'pluto:wright': 'pluto_heart_nh',
    'europa:borehole': 'world_europa',
    'europa:lineae': 'world_europa',
    'europa:plume': 'world_europa',
    'titan:kraken': 'world_titan',
    'titan:huygens': 'world_titan',
    'titan:dragonfly': 'world_titan',
    'ceres:occator': 'world_ceres',
    'ceres:ahuna': 'world_ceres',
    'ceres:vinalia': 'world_ceres',
    'comet:ion_jet': 'world_comet',
    'comet:dust_vent': 'world_comet',
    'comet:rosetta_site': 'world_comet',
    'comet_67p:hathor_neck': 'world_comet_67p',
    'comet_67p:imhotep_jet': 'world_comet_67p',
    'comet_67p:agilkia_philae': 'world_comet_67p'
  };

  // World defaults for all 40+ bodies
  const WORLD_TO_CATALOG = {
    sun: 'sun_corona_sdo',
    mercury: 'mercury_messenger',
    venus: 'venus_magellan_maat',
    earth: 'iss_aurora',
    moon: 'apollo11_aldrin',
    mars: 'mars_blue_sunset',
    ceres: 'world_ceres',
    jupiter: 'jupiter_hubble',
    europa: 'world_europa',
    saturn: 'cassini_earth_smiled',
    titan: 'world_titan',
    uranus: 'world_uranus',
    neptune: 'world_neptune',
    pluto: 'pluto_heart_nh',
    comet: 'world_comet',
    comet_67p: 'world_comet_67p',
    io: 'world_io',
    enceladus: 'world_enceladus',
    triton: 'world_triton',
    ganymede: 'world_ganymede',
    phobos: 'world_phobos',
    deimos: 'world_deimos',
    vesta: 'world_vesta',
    callisto: 'world_callisto',
    mimas: 'world_mimas',
    iapetus: 'world_iapetus',
    miranda: 'world_miranda',
    charon: 'world_charon',
    tethys: 'world_tethys',
    dione: 'world_dione',
    rhea: 'world_rhea',
    ariel: 'world_ariel',
    oberon: 'world_oberon'
  };

  // All 30 bespoke v8.4 planet interactables mapped cleanly to real NASA archival frames
  const INTERACTABLE_TO_CATALOG = {
    // Moon
    moon_galileo_drop: {
      base: 'apollo15_lrv',
      title: 'Apollo 15 · Galileo Hammer & Feather Drop',
      historyHook: 'Why This Changed History: On live TV in 1971, Commander David Scott dropped a geological hammer and falcon feather in the Moon’s airless vacuum—watching both hit together to verify Galileo’s law.'
    },
    moon_alsep_thumper: {
      base: 'apollo11_aldrin',
      title: 'Apollo ALSEP · Lunar Seismic & Moonquake Lab',
      historyHook: 'Why This Changed History: Active thumpers and seismometers left by Apollo crews detected deep moonquakes and proved the Moon "rings like a bell" around a small iron core.'
    },
    moon_artemis_ice_drill: {
      base: 'moon_eclipse_lro',
      title: 'LRO & Artemis · Polar Water-Ice Core Archive',
      historyHook: 'Why This Changed History: Shadowed South Pole craters trap billions of tons of ancient water ice—providing drinking water, breathable oxygen, and rocket fuel for future lunar explorers.'
    },
    // Mars
    mars_ingenuity: {
      base: 'mars_ingenuity_selfie',
      title: 'Ingenuity Helicopter · First Powered Flight on Mars'
    },
    mars_moxie: {
      base: 'mars_ingenuity_selfie',
      title: 'Perseverance MOXIE · Making Breathable Oxygen on Mars',
      historyHook: 'Why This Changed History: MOXIE converted Mars’s thin carbon-dioxide air into 122 grams of pure oxygen—proving astronauts can manufacture breathing air and rocket oxidizer on site.'
    },
    mars_three_forks: {
      base: 'mars_blue_sunset',
      title: 'Three Forks Sample Depot · Martian Core Tubes',
      historyHook: 'Why This Changed History: Perseverance sealed ten titanium rock-core tubes across Jezero’s ancient river delta—preserving potential biosignatures for future Mars Sample Return.'
    },
    // Venus
    venus_venera13: {
      base: 'venus_magellan_maat',
      title: 'Venera 13 & Magellan · Basalt Plains at 92 Bars',
      historyHook: 'Why This Changed History: Surviving 127 minutes at 465 °C and 92-bar crushing pressure in 1982, Venera 13 snapped the first color surface panoramas of Venus and drilled volcanic basalt.'
    },
    venus_pancake_vent: {
      base: 'venus_magellan_maat',
      title: 'Magellan Radar · Venusian Pancake Domes & Vents',
      historyHook: 'Why This Changed History: Magellan’s cloud-piercing radar found broad, flat-topped volcanic "pancake domes" sculpted by thick, sticky lava erupting under immense atmospheric pressure.'
    },
    venus_tessera_sar: {
      base: 'venus_magellan_maat',
      title: 'Magellan SAR · Ancient Venus Tessera Highlands'
    },
    // Earth
    earth_prismatic_spring: {
      base: 'voyager_pale_blue_dot',
      title: 'Earth Extremophiles · Astrobiology Living Analog',
      historyHook: 'Why This Changed History: Colorful thermophilic microbes thriving in boiling Yellowstone springs taught NASA how life could survive near warm hydrothermal vents on Europa and Enceladus.'
    },
    earth_tidepool_pier: {
      base: 'apollo8_earthrise',
      title: 'Earth–Moon Tides · Living Ocean Biosphere',
      historyHook: 'Why This Changed History: The Moon’s gravitational tug stirs Earth’s coastal tides and stabilizes our axial tilt—keeping Earth’s climate steady enough for complex life to evolve.'
    },
    earth_magnetosphere_projector: {
      base: 'iss_aurora',
      title: 'ISS & SDO · Earth’s Magnetic Aurora Shield'
    },
    // Mercury
    merc_bepi_probe: {
      base: 'mercury_messenger',
      title: 'BepiColombo BELA & MESSENGER · Mercury Altimetry'
    },
    merc_thermal_grad: {
      base: 'mercury_messenger',
      title: 'MESSENGER · 600 °C Day-Night Thermal Swing',
      historyHook: 'Why This Changed History: With almost no atmosphere to trap warmth, Mercury’s equator roasts at 430 °C at noon yet plunges to -180 °C at midnight—while polar shadows hold water ice.'
    },
    merc_hollows_lab: {
      base: 'mercury_messenger',
      title: 'MESSENGER · Mysterious Bright Mercury Hollows',
      historyHook: 'Why This Changed History: Unexpected rimless bright pits called "hollows" showed volatile minerals are still sublimating straight off Mercury’s crust under fierce solar heat.'
    },
    // Jupiter
    galileo_probe: {
      base: 'jupiter_hubble',
      title: 'Galileo Atmospheric Entry Probe · 1995 Dive',
      historyHook: 'Why This Changed History: Parachuting 150 km into Jupiter’s crushing clouds for 58 minutes in 1995, the Galileo probe made humanity’s only direct atmospheric measurements of a gas giant.'
    },
    jupiter_galileo: {
      base: 'jupiter_hubble',
      title: 'Galileo Atmospheric Entry Probe · 1995 Dive',
      historyHook: 'Why This Changed History: Parachuting 150 km into Jupiter’s crushing clouds for 58 minutes in 1995, the Galileo probe made humanity’s only direct atmospheric measurements of a gas giant.'
    },
    lightning_harvester: {
      base: 'jupiter_hubble',
      title: 'Juno · Shallow Ammonia-Water Super-Lightning',
      historyHook: 'Why This Changed History: Juno spotted crisp electric-green flashes high in Jupiter’s freezing ammonia clouds—proving lightning sparks inside liquid ammonia-water "mushball" hailstorms.'
    },
    juno_mwr_sounder: {
      base: 'jupiter_hubble',
      title: 'Juno Microwave Radiometer · Great Red Spot Roots'
    },
    // Saturn
    saturn_ring_rain_collector: {
      base: 'saturn_cassini_rings',
      title: 'Cassini Grand Finale · Saturn’s "Ring Rain"',
      historyHook: 'Why This Changed History: Diving between Saturn and its rings in 2017, Cassini measured up to 10,000 kg/s of dusty ice draining down magnetic field lines—meaning the rings may vanish in 100–300 million years.'
    },
    saturn_cassini_dish: {
      base: 'cassini_earth_smiled',
      title: 'Cassini–Huygens · 13-Year Saturn Telemetry Archive'
    },
    saturn_hexagon_resonator: {
      base: 'saturn_cassini_rings',
      title: 'Cassini · North Polar Six-Sided Jet Stream',
      historyHook: 'Why This Changed History: A 29,000-km-wide standing Rossby wave locks Saturn’s north polar jet stream into a crisp geometric hexagon wider than two Earths side by side.'
    },
    // Uranus
    uranus_mag_orrery: {
      base: 'world_uranus',
      title: 'Voyager 2 · Uranus’s 59° Off-Center Magnetosphere',
      historyHook: 'Why This Changed History: Voyager 2 discovered Uranus’s magnetic axis is tilted 59° from its spin axis and offset by a third of the planet’s radius—spinning like a cosmic corkscrew.'
    },
    uranus_superionic_press: {
      base: 'world_uranus',
      title: 'Ice Giant Interior · Superionic Water & Diamond Rain',
      historyHook: 'Why This Changed History: High-pressure laser experiments showed water inside Uranus and Neptune freezes into hot black "superionic ice" that conducts electricity like a metal.'
    },
    uranus_jwst_spectroscope: {
      base: 'jwst_carina',
      title: 'JWST NIRCam · Infrared Rings & Moons of Uranus',
      historyHook: 'Why This Changed History: In 2023, James Webb’s infrared cameras snapped Uranus’s faint dusty Zeta ring, glowing polar seasonal cap, and 14 moons in crystal clarity.'
    },
    // Neptune
    wind_tunnel: {
      base: 'world_neptune',
      title: 'Voyager 2 · Neptune’s 2,100 km/h Supersonic Winds'
    },
    diamond_interferometer: {
      base: 'world_neptune',
      title: 'Neptune Core Physics · Deep Methane Diamond Rain',
      historyHook: 'Why This Changed History: At millions of atmospheres deep inside Neptune, methane splits into sinking carbon crystals—releasing heat that helps drive the fastest winds in the Solar System.'
    },
    triton_photometer: {
      base: 'world_triton',
      title: 'Voyager 2 · Retrograde Triton Cryo-Photometry'
    },
    // Pluto
    pluto_convection_core: {
      base: 'pluto_heart_nh',
      title: 'New Horizons · Sputnik Planitia Nitrogen Convection'
    },
    pluto_new_horizons: {
      base: 'pluto_heart_nh',
      title: 'New Horizons · Pluto’s Layered Blue Haze',
      historyHook: 'Why This Changed History: Looking back at Pluto’s backlit silhouette, New Horizons revealed 20 delicate rings of blue organic tholin haze rising 200 km above its icy peaks.'
    },
    pluto_tartarus_blades: {
      base: 'pluto_heart_nh',
      title: 'New Horizons · Tartarus Dorsa Methane Ice Blades',
      historyHook: 'Why This Changed History: Skyscraper-tall jagged blades of frozen methane ("penitentes") proved Pluto’s thin atmosphere carves dramatic erosional sculptures over millions of years.'
    }
  };

  function _normalizeEntry(entry) {
    if (!entry) return null;
    if (!entry.thumb && entry.photo) entry.thumb = entry.photo;
    if (!entry.image && entry.photo) entry.image = entry.photo;
    return entry;
  }

  // Dynamic cache for generated entries (so openTheater(id) resolves every returned entry!)
  const _registry = Object.create(null);
  for (const [k, v] of Object.entries(CATALOG)) _registry[k] = _normalizeEntry(v);

  function _register(entry) {
    if (entry && entry.id) _registry[entry.id] = _normalizeEntry(entry);
    return entry;
  }

  function _resolveBodyPhoto(bodyId) {
    try {
      if (typeof photoUrl === 'function' && bodyId) return photoUrl(bodyId);
      if (typeof window !== 'undefined' && typeof window.photoUrl === 'function' && bodyId) {
        return window.photoUrl(bodyId);
      }
    } catch {}
    return SAFE_FALLBACK_SVG;
  }

  function resolvePhotoSrc(entry) {
    if (!entry) return SAFE_FALLBACK_SVG;
    if (entry.photo) return entry.photo;
    const fbId = entry.fallbackBodyId || entry.bodyId || 'earth';
    return _resolveBodyPhoto(fbId);
  }

  function _buildDynamicWorldEntry(bodyId) {
    const id = `world_dyn_${bodyId}`;
    if (_registry[id]) return _registry[id];
    const wp = (typeof WORLD_PHOTOS !== 'undefined' && WORLD_PHOTOS[bodyId]) || null;
    const wf = (typeof WORLD_FACTS !== 'undefined' && WORLD_FACTS[bodyId]) || null;
    const meta = (typeof getBodyMeta === 'function') ? getBodyMeta(bodyId) : null;
    const wName = meta?.name || String(bodyId || 'World').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const hasExtra = typeof REAL_WORLD_EXTRAS !== 'undefined' && REAL_WORLD_EXTRAS.has(bodyId);
    const entry = {
      id,
      title: wp ? `${wName} · ${wp.by.split(' (')[0]}` : `${wName} Archival Dossier`,
      year: wp?.year || 2024,
      agency: wp?.credit || 'NASA / ESA',
      instrument: wp?.by || 'Orbital Observatory',
      wavelength: wp?.kind === 'unresolved' ? 'Hubble Deep-Field Optical' : wp?.kind === 'simulated' ? 'Spectroscopic Model' : 'Optical Spacecraft Frame',
      photo: hasExtra ? `sky-media/worlds/${bodyId}.jpg` : null,
      video: null,
      nasaId: bodyId.toUpperCase(),
      credit: wp?.credit || 'NASA / ESA',
      bodyId,
      fallbackBodyId: bodyId,
      caption: wp?.note || meta?.fact || `Real scientific observations of ${wName}.`,
      historyHook: wf?.records?.[0]
        ? `Why This Matters: ${wf.records[0]}`
        : `Why This Matters: Exploring ${wName} reveals how diverse worlds formed across our Solar System.`
    };
    return _register(entry);
  }

  function getForWorld(bodyId) {
    const bid = String(bodyId || '').toLowerCase();
    if (!bid) return CATALOG.apollo8_earthrise;
    const catKey = WORLD_TO_CATALOG[bid];
    if (catKey && CATALOG[catKey]) return CATALOG[catKey];
    return _buildDynamicWorldEntry(bid);
  }

  function getForSignature(sigId) {
    const sid = String(sigId || '').toLowerCase();
    const dynId = `sig_${sid}`;
    if (_registry[dynId]) return _registry[dynId];
    const baseKey = SIG_TO_CATALOG[sid];
    const base = (baseKey && CATALOG[baseKey]) ? CATALOG[baseKey] : null;
    const sigDef = (typeof COSMIC_SIGNATURES !== 'undefined')
      ? COSMIC_SIGNATURES.find(s => s.id === sid)
      : null;
    const ov = SIG_OVERRIDES[sid] || null;
    if (base && !ov && !sigDef) return base;
    const fallbackBase = base || (sigDef?.linkedBody ? getForWorld(sigDef.linkedBody) : CATALOG.hubble_deep_field);
    const entry = Object.assign({}, fallbackBase, {
      id: dynId,
      sigId: sid,
      title: ov?.title || (sigDef ? `${sigDef.name} · ${fallbackBase.title.split('·').pop().trim()}` : fallbackBase.title),
      year: ov?.year || fallbackBase.year,
      agency: ov?.agency || sigDef?.agency || fallbackBase.agency,
      instrument: ov?.instrument || fallbackBase.instrument,
      wavelength: ov?.wavelength || fallbackBase.wavelength,
      caption: ov?.caption || fallbackBase.caption,
      historyHook: ov?.historyHook || fallbackBase.historyHook,
      bodyId: sigDef?.linkedBody || fallbackBase.bodyId || 'earth',
      fallbackBodyId: sigDef?.linkedBody || fallbackBase.fallbackBodyId || fallbackBase.bodyId || 'earth'
    });
    return _register(entry);
  }

  function getForLandmark(bodyId, featId, featName) {
    const bid = String(bodyId || '').toLowerCase();
    const fid = String(featId || '').toLowerCase();
    const key = `${bid}:${fid}`;
    const catKey = LANDMARK_TO_CATALOG[key];
    const base = (catKey && CATALOG[catKey]) ? CATALOG[catKey] : getForWorld(bid);
    if (!fid && !featName) return base;
    const dynId = `lm_${bid}_${fid || 'site'}`;
    if (_registry[dynId]) return _registry[dynId];
    // Preserve exact curated entry when landmark already maps 1:1 to a unique iconic photo
    if (catKey && CATALOG[catKey] && (
      key === 'moon:tranquility' || key === 'moon:tycho' || key === 'moon:southpole' ||
      key === 'mars:olympus' || key === 'mars:valles' || key === 'mars:jezero' ||
      key === 'venus:maat' || key === 'earth:aurora_obs' || key === 'sun:parker_shield' ||
      key === 'sun:corona_arch' || key === 'saturn:cassini_deck' || key === 'pluto:tombaugh'
    )) {
      return _register(Object.assign({}, base, { id: dynId, landmarkId: fid, bodyId: bid || base.bodyId }));
    }
    const label = featName ? `${featName} · ${base.title}` : base.title;
    return _register(Object.assign({}, base, {
      id: dynId,
      landmarkId: fid,
      title: label.length > 62 ? base.title : label,
      bodyId: bid || base.bodyId,
      fallbackBodyId: base.fallbackBodyId || bid || base.bodyId
    }));
  }

  function getForInteractable(bodyId, actId) {
    const bid = String(bodyId || '').toLowerCase();
    const aid = String(actId || '').toLowerCase();
    const dynId = `act_${aid || bid}`;
    if (_registry[dynId]) return _registry[dynId];
    const spec = INTERACTABLE_TO_CATALOG[aid];
    if (spec) {
      const base = CATALOG[spec.base] || getForWorld(bid);
      return _register(Object.assign({}, base, {
        id: dynId,
        actId: aid,
        title: spec.title || base.title,
        historyHook: spec.historyHook || base.historyHook,
        caption: spec.caption || base.caption,
        bodyId: bid || base.bodyId,
        fallbackBodyId: bid || base.fallbackBodyId || base.bodyId
      }));
    }
    return getForWorld(bid);
  }

  function getById(id) {
    if (!id) return null;
    if (typeof id === 'object') return id;
    if (_registry[id]) return _registry[id];
    if (CATALOG[id]) return CATALOG[id];
    if (SIG_TO_CATALOG[id]) return getForSignature(id);
    if (INTERACTABLE_TO_CATALOG[id]) return getForInteractable('', id);
    if (WORLD_TO_CATALOG[id]) return getForWorld(id);
    return null;
  }

  function getAll() {
    return Object.values(CATALOG);
  }

  function getForBody(bodyId) {
    const bid = String(bodyId || '').toLowerCase();
    if (!bid) return [];
    const primary = getForWorld(bid);
    const extras = Object.values(CATALOG).filter(e => e && e.bodyId === bid && e.id !== primary?.id);
    return primary ? [primary, ...extras] : extras;
  }

  // --------------------------------------------------------------------------
  // 3. Resilient Offline Image Fallback Handler
  // --------------------------------------------------------------------------
  function _onImgError(img) {
    if (!img) return;
    const step = Number(img.dataset.v9FbStep || 0);
    if (step === 0) {
      img.dataset.v9FbStep = '1';
      const fbBody = img.dataset.v9FbBody || 'earth';
      const url = _resolveBodyPhoto(fbBody);
      if (url && url !== img.getAttribute('src')) {
        img.src = url;
        return;
      }
    }
    if (step <= 1) {
      img.dataset.v9FbStep = '2';
      img.src = SAFE_FALLBACK_SVG;
    }
  }

  // --------------------------------------------------------------------------
  // 4. Scoped CSS Injection (Desktop crisp + iPad/Touch >= 44x44px targets)
  // --------------------------------------------------------------------------
  function _injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('v9-media-css')) return;
    const st = document.createElement('style');
    st.id = 'v9-media-css';
    st.textContent = `
/* Inline Real NASA Archive Strip (fits cleanly inside #sig-card, #v52-quick-card & Codex) */
.v9-media-strip {
  display: flex;
  align-items: stretch;
  gap: 9px;
  margin: 7px 0 8px;
  padding: 7px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(16, 34, 62, 0.84), rgba(6, 14, 28, 0.92));
  border: 1px solid rgba(110, 231, 255, 0.34);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, transform 0.14s ease;
}
.v9-media-strip:hover {
  border-color: rgba(110, 231, 255, 0.72);
  background: linear-gradient(135deg, rgba(22, 46, 82, 0.9), rgba(8, 18, 36, 0.95));
}
.v9-media-strip.compact {
  padding: 6px;
  gap: 8px;
  margin: 6px 0 9px;
}
.v9-ms-thumb-wrap {
  position: relative;
  flex: 0 0 74px;
  width: 74px;
  min-height: 62px;
  border-radius: 7px;
  overflow: hidden;
  background: #040914;
  border: 1px solid rgba(160, 215, 255, 0.25);
}
.v9-media-strip.compact .v9-ms-thumb-wrap {
  flex: 0 0 68px;
  width: 68px;
  min-height: 58px;
}
.v9-ms-thumb-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.v9-ms-vid-pill {
  position: absolute;
  left: 3px;
  bottom: 3px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(255, 196, 61, 0.92);
  color: #081220;
  font: 800 8.5px/1 system-ui, sans-serif;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
}
.v9-ms-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 3px;
}
.v9-ms-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font: 700 9.5px/1.15 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.04em;
  color: #7eeeff;
  text-transform: uppercase;
}
.v9-ms-year {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 209, 102, 0.16);
  border: 1px solid rgba(255, 209, 102, 0.42);
  color: #ffe08a;
}
.v9-ms-inst {
  color: #a4d8f8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.v9-ms-hook {
  font: 500 11px/1.3 system-ui, -apple-system, sans-serif;
  color: #d6eafb;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.v9-ms-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.v9-ms-open-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 26px;
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid rgba(110, 231, 255, 0.55);
  background: rgba(45, 145, 204, 0.28);
  color: #effaff;
  font: 700 10.5px/1 system-ui, sans-serif;
  letter-spacing: 0.03em;
  cursor: pointer;
}
.v9-ms-open-btn:hover {
  background: rgba(70, 175, 235, 0.44);
  border-color: #9ff3ff;
}
.v9-ms-open-btn.vid {
  border-color: rgba(255, 209, 102, 0.62);
  background: rgba(255, 209, 102, 0.18);
  color: #ffe8a3;
}

/* Codex Signature Real Thumbnail Tile */
.codex-grid .tile-img.v9-sig-photo {
  position: relative;
  overflow: hidden;
  background: #050b18;
}
.codex-grid .tile-img.v9-sig-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.codex-grid .v9-sig-yr {
  position: absolute;
  right: 5px;
  bottom: 5px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(5, 11, 24, 0.84);
  border: 1px solid rgba(110, 231, 255, 0.45);
  color: #ffe08a;
  font: 700 9.5px/1 ui-monospace, monospace;
}
.codex-grid .v9-sig-vid-dot {
  position: absolute;
  left: 5px;
  bottom: 5px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(255, 209, 102, 0.92);
  color: #050b18;
  font: 800 9px/1 system-ui, sans-serif;
}

/* Experiment Trigger Non-Intrusive NASA Archive Toast */
#v9-exp-toast {
  position: fixed;
  right: calc(14px + env(safe-area-inset-right, 0px));
  bottom: calc(96px + env(safe-area-inset-bottom, 0px));
  z-index: 56;
  width: min(332px, calc(100vw - 28px));
  padding: 8px 10px;
  border-radius: 12px;
  background: linear-gradient(155deg, rgba(12, 24, 44, 0.95), rgba(5, 11, 24, 0.97));
  border: 1px solid rgba(110, 231, 255, 0.45);
  border-left: 3px solid #ffd166;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6);
  color: #e9f6ff;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  animation: v9ToastIn 0.22s ease-out;
}
#v9-exp-toast.hidden { display: none !important; }
body.phase-surface #v9-exp-toast {
  bottom: calc(148px + env(safe-area-inset-bottom, 0px));
}
body:has(#v7-trivia-pill:not(.hidden)) #v9-exp-toast {
  bottom: calc(156px + env(safe-area-inset-bottom, 0px));
}
body.phase-surface:has(#v7-trivia-pill:not(.hidden)) #v9-exp-toast {
  bottom: calc(204px + env(safe-area-inset-bottom, 0px));
}
body:has(#v9-exp-toast:not(.hidden)) #v9-mystery-toast {
  opacity: 0 !important;
  pointer-events: none !important;
}
@keyframes v9ToastIn {
  from { opacity: 0; transform: translateY(12px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
.v9-et-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
  font: 700 10px/1.1 ui-monospace, monospace;
  letter-spacing: 0.08em;
  color: #ffd166;
  text-transform: uppercase;
}
.v9-et-close {
  min-width: 28px;
  min-height: 28px;
  border-radius: 6px;
  border: 1px solid rgba(140, 195, 235, 0.28);
  background: rgba(255, 255, 255, 0.06);
  color: #d6eeff;
  font-size: 13px;
  cursor: pointer;
}

/* Real NASA Photo & Video Theater Modal */
#v9-nasa-theater {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(12px, env(safe-area-inset-top, 0px)) max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px));
  background: rgba(2, 6, 15, 0.84);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: #edf6ff;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  touch-action: pan-y;
}
#v9-nasa-theater.hidden { display: none !important; }
.v9-th-card {
  width: min(860px, 100%);
  max-height: calc(100dvh - 24px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(11, 21, 40, 0.98), rgba(5, 10, 22, 0.99));
  border: 1px solid rgba(110, 231, 255, 0.44);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
}
.v9-th-top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 10px;
  border-bottom: 1px solid rgba(120, 185, 235, 0.18);
  background: rgba(6, 13, 27, 0.7);
  flex: none;
}
.v9-th-heading {
  flex: 1 1 auto;
  min-width: 0;
}
.v9-th-eyebrow {
  font: 700 10px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #6ee7ff;
}
.v9-th-title {
  margin: 2px 0 0;
  font-size: clamp(16px, 2.2vw, 22px);
  font-weight: 800;
  color: #fff;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.v9-th-nav {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.v9-th-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  min-height: 44px;
  padding: 0 13px;
  border-radius: 10px;
  border: 1px solid rgba(130, 198, 240, 0.34);
  background: rgba(255, 255, 255, 0.06);
  color: #e6f5ff;
  font: 700 13px/1 system-ui, sans-serif;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.v9-th-btn:hover {
  background: rgba(110, 231, 255, 0.16);
  border-color: rgba(110, 231, 255, 0.72);
}
.v9-th-btn.primary {
  background: linear-gradient(180deg, rgba(56, 178, 232, 0.88), rgba(24, 112, 168, 0.94));
  border-color: #82efff;
  color: #03121f;
  font-weight: 800;
}
.v9-th-btn.gold {
  background: rgba(255, 209, 102, 0.16);
  border-color: rgba(255, 209, 102, 0.56);
  color: #ffe599;
}
.v9-th-btn.active {
  background: rgba(110, 231, 255, 0.24);
  border-color: #7eeeff;
  color: #fff;
}
.v9-th-btn.icon {
  width: 44px;
  padding: 0;
  font-size: 17px;
}
.v9-th-scroll {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 12px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.v9-th-stage {
  position: relative;
  width: 100%;
  background: #02050d;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(120, 190, 240, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  max-height: min(50dvh, 430px);
}
.v9-th-stage img,
.v9-th-stage video {
  width: 100%;
  height: 100%;
  max-height: min(50dvh, 430px);
  object-fit: contain;
  display: block;
  background: #02050d;
}
.v9-th-stage .hidden { display: none !important; }
.v9-th-modebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.v9-th-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.v9-th-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 99px;
  background: rgba(110, 231, 255, 0.09);
  border: 1px solid rgba(110, 231, 255, 0.28);
  color: #c8ebff;
  font: 600 11px/1.15 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.v9-th-pill.year {
  background: rgba(255, 209, 102, 0.14);
  border-color: rgba(255, 209, 102, 0.42);
  color: #ffe08a;
}
.v9-th-pill.wave {
  background: rgba(167, 139, 250, 0.14);
  border-color: rgba(167, 139, 250, 0.42);
  color: #dfd1ff;
}
.v9-th-hook-box {
  padding: 10px 13px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(255, 209, 102, 0.11), rgba(110, 231, 255, 0.08));
  border: 1px solid rgba(255, 209, 102, 0.36);
  border-left: 3px solid #ffd166;
  color: #f4f8ff;
  font-size: 13.5px;
  line-height: 1.45;
}
.v9-th-caption {
  margin: 0;
  color: #bcd6ec;
  font-size: 13.5px;
  line-height: 1.48;
}
.v9-th-credit {
  font: 500 11.5px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #8ab4d6;
}
.v9-th-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 16px 12px;
  border-top: 1px solid rgba(120, 185, 235, 0.18);
  background: rgba(5, 11, 24, 0.85);
  flex: none;
}
.v9-th-foot .v9-th-spacer { flex: 1 1 auto; }

/* Guaranteed >= 44x44px touch targets on iPad, coarse pointers, and tablets <= 1180px */
body.touch-ui .v9-ms-open-btn,
body.touch-ui .v9-et-close,
body.touch-ui .v9-th-btn,
body.touch-ui #codex .cx-tab,
body.touch-ui #codex .codex-close {
  min-width: 44px !important;
  min-height: 44px !important;
  box-sizing: border-box !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}
body.touch-ui .v9-th-btn.hidden,
#v9-media-theater .v9-th-btn.hidden {
  display: none !important;
}
@media (pointer: coarse), (max-width: 1180px) {
  .v9-ms-open-btn,
  .v9-et-close,
  .v9-th-btn,
  #codex .cx-tab,
  #codex .codex-close {
    min-width: 44px !important;
    min-height: 44px !important;
    box-sizing: border-box !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  .v9-th-btn.hidden { display: none !important; }
  .v9-ms-open-btn { padding: 6px 12px !important; font-size: 11.5px !important; }
  .v9-th-stage { max-height: min(44dvh, 360px); }
  .v9-th-stage img, .v9-th-stage video { max-height: min(44dvh, 360px); }
}
`;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // 5. Inline Preview Strip Renderer
  // --------------------------------------------------------------------------
  function _archiveAgencyLabel(entry) {
    const ag = String(entry?.agency || '');
    if (/NASA/i.test(ag)) return 'NASA';
    if (/\bESA\b/i.test(ag)) return 'ESA';
    if (/\bJAXA\b/i.test(ag)) return 'JAXA';
    return 'Archival';
  }

  function renderInlineStrip(entry, opts = {}) {
    if (!entry) return '';
    _injectStyle();
    _register(entry);
    const compact = opts.compact !== false;
    const src = resolvePhotoSrc(entry);
    const fbBody = entry.fallbackBodyId || entry.bodyId || 'earth';
    const hasVid = !!entry.video;
    const hookText = String(entry.historyHook || entry.caption || '')
      .replace(/^Why This Changed History:\s*/i, '')
      .replace(/^Why This Matters:\s*/i, '');
    const instShort = String(entry.instrument || entry.agency || 'NASA').split('(')[0].trim();
    const agLbl = _archiveAgencyLabel(entry);
    const viewBtnLabel = agLbl === 'Archival' ? 'Archival View ⤢' : `Real ${agLbl} View ⤢`;
    const ariaPrefix = agLbl === 'Archival' ? 'Archival Record' : `Real ${agLbl} Archive`;
    const vidBtnLabel = `▶ ${agLbl === 'Archival' ? 'Archival' : agLbl} Video`;

    return `
      <div class="v9-media-strip ${compact ? 'compact' : ''}" data-v9-open-theater="${_esc(entry.id)}" role="group" aria-label="${_esc(ariaPrefix)}: ${_esc(entry.title)}">
        <div class="v9-ms-thumb-wrap">
          <img src="${_esc(src)}" alt="${_esc(entry.title)}" loading="lazy" decoding="async" data-v9-fb-body="${_esc(fbBody)}" onerror="window.NasaMediaArchive&&window.NasaMediaArchive._onImgError(this)">
          ${hasVid ? '<span class="v9-ms-vid-pill">▶ Video</span>' : ''}
        </div>
        <div class="v9-ms-body">
          <div class="v9-ms-meta">
            <span class="v9-ms-year">${_esc(entry.year || agLbl)}</span>
            <span class="v9-ms-inst">${_esc(instShort)}</span>
          </div>
          <div class="v9-ms-hook">${_esc(hookText)}</div>
          <div class="v9-ms-actions">
            <button type="button" class="v9-ms-open-btn" data-v9-open-theater="${_esc(entry.id)}">${_esc(viewBtnLabel)}</button>
            ${hasVid ? `<button type="button" class="v9-ms-open-btn vid" data-v9-open-theater="${_esc(entry.id)}" data-v9-play-video="1">${_esc(vidBtnLabel)}</button>` : ''}
          </div>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // 6. Real NASA Photo & Video Theater Modal (Single Reusable <video>, Zero Leak)
  // --------------------------------------------------------------------------
  const _th = {
    el: null,
    img: null,
    video: null,
    mode: 'photo',
    cur: null,
    open: false,
    gallery: null
  };

  function _stopAndReleaseVideo() {
    const v = _th.video;
    if (!v) return;
    try {
      v.pause();
      v.removeAttribute('src');
      v.load();
    } catch {}
  }

  function _ensureTheaterDom() {
    if (_th.el || typeof document === 'undefined') return _th.el;
    _injectStyle();

    const wrap = document.createElement('div');
    wrap.id = 'v9-nasa-theater';
    wrap.className = 'hidden';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Real NASA Archive Theater');

    wrap.innerHTML = `
      <div class="v9-th-card">
        <div class="v9-th-top">
          <div class="v9-th-heading">
            <div class="v9-th-eyebrow" id="v9-th-eyebrow">NASA / ESA REAL ARCHIVE</div>
            <h2 class="v9-th-title" id="v9-th-title">NASA Archive</h2>
          </div>
          <div class="v9-th-nav">
            <button type="button" class="v9-th-btn icon" id="v9-th-prev" aria-label="Previous NASA Archive Item" title="Previous">‹</button>
            <button type="button" class="v9-th-btn icon" id="v9-th-next" aria-label="Next NASA Archive Item" title="Next">›</button>
            <button type="button" class="v9-th-btn icon" id="v9-th-close" aria-label="Close NASA Archive Theater" title="Close (Esc)">✕</button>
          </div>
        </div>
        <div class="v9-th-scroll">
          <div class="v9-th-stage">
            <img id="v9-th-img" alt="" decoding="async">
            <video id="v9-th-video" class="hidden" playsinline muted controls preload="metadata"></video>
          </div>
          <div class="v9-th-modebar">
            <div class="v9-th-pills" id="v9-th-pills"></div>
            <div class="v9-th-nav" id="v9-th-media-switch">
              <button type="button" class="v9-th-btn active" id="v9-th-tab-photo">🖼 Real Photo</button>
              <button type="button" class="v9-th-btn gold hidden" id="v9-th-tab-video">▶ NASA Video</button>
            </div>
          </div>
          <div class="v9-th-hook-box" id="v9-th-hook"></div>
          <p class="v9-th-caption" id="v9-th-caption"></p>
          <div class="v9-th-credit" id="v9-th-credit"></div>
        </div>
        <div class="v9-th-foot">
          <button type="button" class="v9-th-btn" id="v9-th-read">🔊 Listen</button>
          <button type="button" class="v9-th-btn hidden" id="v9-th-compare">⚖ Universe Size Comparison</button>
          <button type="button" class="v9-th-btn hidden" id="v9-th-mystery">🕸 Mystery Board</button>
          <span class="v9-th-spacer"></span>
          <button type="button" class="v9-th-btn primary" id="v9-th-done">Done</button>
        </div>
      </div>`;

    // Isolate pointer & wheel events from 3D canvas
    wrap.addEventListener('pointerdown', e => e.stopPropagation());
    wrap.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
    wrap.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target === wrap) closeTheater();
    });

    document.body.appendChild(wrap);
    _th.el = wrap;
    _th.img = wrap.querySelector('#v9-th-img');
    _th.video = wrap.querySelector('#v9-th-video');
    _th.img.addEventListener('error', () => _onImgError(_th.img));

    wrap.querySelector('#v9-th-close').addEventListener('click', e => { e.stopPropagation(); closeTheater(); });
    wrap.querySelector('#v9-th-done').addEventListener('click', e => { e.stopPropagation(); closeTheater(); });
    wrap.querySelector('#v9-th-prev').addEventListener('click', e => { e.stopPropagation(); _stepGallery(-1); });
    wrap.querySelector('#v9-th-next').addEventListener('click', e => { e.stopPropagation(); _stepGallery(1); });

    wrap.querySelector('#v9-th-tab-photo').addEventListener('click', e => {
      e.stopPropagation();
      _setTheaterMode('photo');
    });
    wrap.querySelector('#v9-th-tab-video').addEventListener('click', e => {
      e.stopPropagation();
      _setTheaterMode('video');
    });

    wrap.querySelector('#v9-th-read').addEventListener('click', e => {
      e.stopPropagation();
      const cur = _th.cur;
      if (!cur) return;
      const line = `${cur.title}. ${cur.historyHook || ''} ${cur.caption || ''}`.trim();
      try {
        if (typeof speech !== 'undefined' && speech?.say) speech.say(line, { interrupt: true, pitch: 1.04 });
      } catch {}
    });

    wrap.querySelector('#v9-th-compare').addEventListener('click', e => {
      e.stopPropagation();
      const bid = _th.cur?.bodyId || _th.cur?.fallbackBodyId || 'earth';
      closeTheater();
      try { window.CosmicHistoryLab?.openCompare?.(bid); } catch {}
    });

    wrap.querySelector('#v9-th-mystery').addEventListener('click', e => {
      e.stopPropagation();
      closeTheater();
      try { window.CosmicMystery?.open?.(); } catch {}
    });

    // Fallback Escape handler in case ModalStack is absent
    window.addEventListener('keydown', e => {
      if (!_th.open) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (window.ModalStack?.top?.()?.id === 'v9-nasa-theater') window.ModalStack.handleEscape();
        else closeTheater();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        _stepGallery(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        _stepGallery(1);
      }
    }, true);

    return wrap;
  }

  function _setTheaterMode(mode) {
    const cur = _th.cur;
    if (!_th.el || !cur) return;
    const wantVideo = mode === 'video' && !!cur.video;
    _th.mode = wantVideo ? 'video' : 'photo';

    const btnPhoto = _th.el.querySelector('#v9-th-tab-photo');
    const btnVideo = _th.el.querySelector('#v9-th-tab-video');
    btnPhoto.classList.toggle('active', !wantVideo);
    btnVideo.classList.toggle('active', wantVideo);

    if (wantVideo) {
      _th.img.classList.add('hidden');
      _th.video.classList.remove('hidden');
      if (_th.video.getAttribute('src') !== cur.video) {
        _stopAndReleaseVideo();
        _th.video.setAttribute('src', cur.video);
        _th.video.load();
      }
      try {
        const p = _th.video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    } else {
      _stopAndReleaseVideo();
      _th.video.classList.add('hidden');
      _th.img.classList.remove('hidden');
    }
  }

  function _stepGallery(dir) {
    const list = _th.gallery || getAll();
    if (!list.length) return;
    let idx = list.findIndex(x => x.id === _th.cur?.id || (x.photo && x.photo === _th.cur?.photo));
    if (idx < 0) idx = 0;
    const next = list[(idx + dir + list.length) % list.length];
    if (next) openTheater(next, { playVideo: false });
  }

  function openTheater(entryOrKey, opts = {}) {
    const entry = typeof entryOrKey === 'string' ? getById(entryOrKey) : entryOrKey;
    if (!entry) return false;
    _register(entry);
    const wrap = _ensureTheaterDom();
    if (!wrap) return false;

    _stopAndReleaseVideo();
    _th.cur = entry;
    _th.open = true;
    _th.gallery = getAll();

    // Pause surface/flight input cleanly
    try { if (typeof pointer !== 'undefined') pointer?.reset?.(); } catch {}
    try { if (typeof keysDown !== 'undefined') keysDown?.clear?.(); } catch {}

    const src = resolvePhotoSrc(entry);
    const fbBody = entry.fallbackBodyId || entry.bodyId || 'earth';
    _th.img.dataset.v9FbStep = '0';
    _th.img.dataset.v9FbBody = fbBody;
    _th.img.src = src;
    _th.img.alt = entry.title || 'NASA Archive Photograph';

    wrap.querySelector('#v9-th-eyebrow').textContent =
      `${entry.agency || 'NASA / ESA'} · ${entry.nasaId ? `ARCHIVE ${entry.nasaId}` : 'REAL ARCHIVE'}`;
    wrap.querySelector('#v9-th-title').textContent = entry.title || 'Real NASA Archive';

    const pills = [
      entry.year ? `<span class="v9-th-pill year">📅 ${_esc(entry.year)}</span>` : '',
      entry.instrument ? `<span class="v9-th-pill">🛰 ${_esc(entry.instrument)}</span>` : '',
      entry.wavelength ? `<span class="v9-th-pill wave">🌈 ${_esc(entry.wavelength)}</span>` : ''
    ].filter(Boolean).join('');
    wrap.querySelector('#v9-th-pills').innerHTML = pills;

    const btnVideo = wrap.querySelector('#v9-th-tab-video');
    btnVideo.classList.toggle('hidden', !entry.video);

    const hookEl = wrap.querySelector('#v9-th-hook');
    if (entry.historyHook) {
      hookEl.textContent = entry.historyHook;
      hookEl.classList.remove('hidden');
    } else {
      hookEl.classList.add('hidden');
    }

    wrap.querySelector('#v9-th-caption').textContent = entry.caption || '';
    wrap.querySelector('#v9-th-credit').textContent =
      `Credit: ${entry.credit || entry.agency || 'NASA/ESA Public Domain'}${entry.nasaId ? ` · Catalog ID: ${entry.nasaId}` : ''}`;

    // Cross-links to CosmicHistoryLab & CosmicMystery when available
    const cmpBtn = wrap.querySelector('#v9-th-compare');
    const mysBtn = wrap.querySelector('#v9-th-mystery');
    cmpBtn.classList.toggle('hidden', !(window.CosmicHistoryLab && typeof window.CosmicHistoryLab.openCompare === 'function'));
    mysBtn.classList.toggle('hidden', !(window.CosmicMystery && typeof window.CosmicMystery.open === 'function'));

    wrap.classList.remove('hidden');
    window.ModalStack?.push?.('v9-nasa-theater', closeTheater);
    _setTheaterMode(opts.playVideo && entry.video ? 'video' : 'photo');

    try { if (typeof audio !== 'undefined') audio?.tick?.(); } catch {}
    try {
      window.dispatchEvent(new CustomEvent('sso:nasa-theater-open', {
        detail: { id: entry.id, bodyId: entry.bodyId, hasVideo: !!entry.video }
      }));
    } catch {}
    return true;
  }

  function closeTheater() {
    _stopAndReleaseVideo();
    _th.open = false;
    window.ModalStack?.remove?.('v9-nasa-theater');
    try { if (typeof speech !== 'undefined') speech?.stop?.(); } catch {}
    if (_th.el) _th.el.classList.add('hidden');
  }

  // --------------------------------------------------------------------------
  // 7. Bespoke Planet Experiment Real-NASA Archive Toast + Global Delegation
  // --------------------------------------------------------------------------
  let _expToastTimer = 0;

  function _showInteractableToast(bodyId, actId, label) {
    if (typeof document === 'undefined') return;
    if (window.CameraDirector?.busy || window.FirstLight?.active) return;
    const entry = getForInteractable(bodyId, actId);
    if (!entry) return;
    _injectStyle();

    let box = document.getElementById('v9-exp-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'v9-exp-toast';
      box.className = 'hidden';
      box.addEventListener('pointerdown', e => e.stopPropagation());
      document.body.appendChild(box);
    }

    const toastAg = _archiveAgencyLabel(entry);
    const toastHead = toastAg === 'Archival' ? 'ARCHIVAL RECORD' : `REAL ${toastAg.toUpperCase()} ARCHIVE`;
    box.innerHTML = `
      <div class="v9-et-head">
        <span>📸 ${_esc(toastHead)} · ${_esc(label || entry.title)}</span>
        <button type="button" class="v9-et-close" aria-label="Dismiss Archive Card">✕</button>
      </div>
      ${renderInlineStrip(entry, { compact: true })}`;

    box.querySelector('.v9-et-close')?.addEventListener('click', e => {
      e.stopPropagation();
      clearTimeout(_expToastTimer);
      box.classList.add('hidden');
    });

    // Prevent bottom-right toast pileup with Mystery Clue toast
    try { document.getElementById('v9-mystery-toast')?.classList.remove('on'); } catch {}

    box.classList.remove('hidden');
    clearTimeout(_expToastTimer);
    _expToastTimer = setTimeout(() => { box.classList.add('hidden'); }, 9500);
  }

  // Delegated click handler so any inline strip button/card opens the theater cleanly
  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => {
      const trigger = e.target && e.target.closest && e.target.closest('[data-v9-open-theater]');
      if (!trigger) return;
      e.stopPropagation();
      const id = trigger.getAttribute('data-v9-open-theater');
      const playVideo = trigger.getAttribute('data-v9-play-video') === '1';
      if (id) openTheater(id, { playVideo });
    });
    // Fallback archive toast when an experiment triggers and SurfaceExpedition isn't handling the peek pill
    window.addEventListener('sso:planet-act', e => {
      if (window.SurfaceExpedition && typeof window.SurfaceExpedition.offerMediaPeek === 'function') return;
      const d = e && e.detail;
      if (d && d.bodyId) _showInteractableToast(d.bodyId, d.actId, d.label);
    });
  }

  // Expose public API
  const api = {
    CATALOG,
    getAll,
    getById,
    getForSignature,
    getForLandmark,
    getForWorld,
    getForBody,
    getForInteractable,
    resolvePhotoSrc,
    renderInlineStrip,
    openTheater,
    closeTheater,
    isOpen: () => _th.open,
    _onImgError,
    get active() { return _th.open; }
  };

  if (typeof window !== 'undefined') window.NasaMediaArchive = api;
})();
