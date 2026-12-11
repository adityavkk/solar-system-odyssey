// ============================================================================
// 31-v9-cosmic-history-lab.js — Solar System Odyssey v9.0
//   1. Interactive Spaceflight History Time-Machine (1957 -> 2030, shortcut H)
//      14 defining milestones synced live to J2000 3D Solar System ephemeris,
//      paired with real NASA media / video theater & 1-tap "Experience It!"
//   2. True-Scale Comparator, Live Light-Time Radio Ping & Multi-Wavelength
//      Spectrum Lens (3-tab interactive science mini-lab, openCompare(bodyId))
//   3. Non-Blocking Deep-Space FSS Radio-Frequency Carrier Lock (+10 ◆ bonus)
// ============================================================================

const CosmicHistoryLab = (() => {
  const MODAL_HIST_ID = 'v9-history-modal';
  const MODAL_LAB_ID = 'v9-compare-modal';
  const C_KM_S = 299792.458;
  const KM_PER_AU = 149597870.7;
  const EARTH_RADIUS_KM = 6371.0;

  const MILESTONES = [
    {
      id: 'sputnik1',
      year: 1957,
      date: '1957-10-04',
      dateDisp: 'Oct 4, 1957',
      title: 'Sputnik 1',
      subtitle: 'Dawn of the Space Age · First Artificial Satellite',
      agency: 'USSR · Baikonur',
      era: '1957 · Dawn of Orbit',
      bodyId: 'earth',
      sigId: 'iss',
      actionMode: 'orbit',
      actionLabel: 'Experience Earth Orbit',
      stats: ['83.6 kg sphere', '96-min orbit', '20 & 40 MHz radio'],
      story: 'An 83.6 kg polished metal sphere orbiting Earth every 96 minutes broadcast twin-frequency radio beeps heard by operators worldwide—launching humanity’s Space Age overnight.',
      mediaIds: ['sputnik1'],
      localPhoto: 'sky-media/photos/aurora_borealis.jpg',
      localVideo: null,
      photoOnly: true,
      credit: 'NASA / ISS Earth Observation'
    },
    {
      id: 'vostok1',
      year: 1961,
      date: '1961-04-12',
      dateDisp: 'Apr 12, 1961',
      title: 'Vostok 1 · Yuri Gagarin',
      subtitle: 'First Human in Space · 108-Minute Orbit',
      agency: 'USSR · Vostok',
      era: '1961 · Human Spaceflight',
      bodyId: 'earth',
      sigId: 'iss',
      actionMode: 'sig',
      actionLabel: 'Experience Low Earth Orbit',
      stats: ['108 min flight', '327 km apogee', '27,400 km/h'],
      story: '“Poyekhali!” Cosmonaut Yuri Gagarin completed one full orbit of Earth at 27,400 km/h, proving humans could endure launch g-forces, microgravity, and fiery atmospheric re-entry.',
      mediaIds: ['vostok1'],
      localPhoto: 'sky-media/textures/earth_day.jpg',
      localVideo: null,
      photoOnly: true,
      credit: 'NASA Blue Marble / Orbital View'
    },
    {
      id: 'apollo8',
      year: 1968,
      date: '1968-12-24',
      dateDisp: 'Dec 24, 1968',
      title: 'Apollo 8 · Earthrise',
      subtitle: 'First Humans to Orbit the Moon',
      agency: 'NASA · Saturn V',
      era: '1968 · Deep-Space Voyage',
      bodyId: 'moon',
      sigId: 'lro_apollo',
      actionMode: 'orbit',
      actionLabel: 'Orbit the Moon',
      stats: ['384,400 km away', '10 lunar orbits', 'Crew of 3'],
      story: 'Emerging from lunar far-side blackout on Christmas Eve, Bill Anders photographed Earthrise—a fragile blue marble rising over the gray lunar horizon that forever changed how we see our home.',
      mediaIds: ['apollo8_earthrise', 'apollo8', 'earthrise', 'moon'],
      localPhoto: 'sky-media/history/apollo8_earthrise.jpg',
      localVideo: null,
      credit: 'NASA · Apollo 8 (Bill Anders)'
    },
    {
      id: 'apollo11',
      year: 1969,
      date: '1969-07-20',
      dateDisp: 'Jul 20, 1969',
      title: 'Apollo 11 · Sea of Tranquility',
      subtitle: 'First Crewed Moon Landing',
      agency: 'NASA · Eagle LM-5',
      era: '1969 · Lunar Touchdown',
      bodyId: 'moon',
      sigId: 'lro_apollo',
      actionMode: 'land',
      actionLabel: 'Land on the Moon',
      stats: ['0.165g gravity', '21.5 kg Moon rock', '650M live viewers'],
      story: 'With under 30 seconds of hover fuel left, Neil Armstrong and Buzz Aldrin set Eagle down in Mare Tranquillitatis, returning 21.5 kg of lunar basalt and placing laser mirrors still pinged today.',
      mediaIds: ['apollo11_aldrin', 'apollo11', 'apollo11_bootprint', 'moon'],
      localPhoto: 'sky-media/history/apollo11_aldrin.jpg',
      localVideo: null,
      credit: 'NASA · Apollo 11 Mission Archive'
    },
    {
      id: 'voyager',
      year: 1977,
      date: '1977-09-05',
      dateDisp: 'Sep 5, 1977',
      title: 'Voyager 1 & 2 · Grand Tour',
      subtitle: 'Once-in-176-Years Outer Planet Alignment',
      agency: 'NASA / JPL',
      era: '1977 · Grand Tour',
      bodyId: 'saturn',
      sigId: 'voyager1',
      actionMode: 'sig',
      actionLabel: 'Visit Voyager 1',
      stats: ['4 giant planets', '17 km/s cruise', 'Golden Record'],
      story: 'Catching a once-in-176-year alignment of Jupiter, Saturn, Uranus, and Neptune, the twin Voyagers revealed active volcanoes on Io, icy rings, and now sail through interstellar space.',
      mediaIds: ['voyager_golden_record', 'saturn_cassini_rings', 'voyager1'],
      localPhoto: 'sky-media/history/voyager_golden_record.jpg',
      localPhotoAlt: 'sky-media/photos/saturn_rings.jpg',
      localVideo: null,
      credit: 'NASA / JPL-Caltech · Voyager & Cassini'
    },
    {
      id: 'venera13',
      year: 1982,
      date: '1982-03-01',
      dateDisp: 'Mar 1, 1982',
      title: 'Venera 13 on Venus',
      subtitle: 'First Color Photos & Audio from Crushing 92-Bar Venus',
      agency: 'USSR · Venera',
      era: '1982 · Extreme Worlds',
      bodyId: 'venus',
      sigId: 'akatsuki',
      actionMode: 'land',
      actionLabel: 'Land on Venus',
      stats: ['92 bar pressure', '457 °C heat', '127 min survival'],
      story: 'Armored in a titanium pressure sphere, Venera 13 survived 127 minutes under crushing 92-bar carbon dioxide and 457 °C heat—sending back color panoramas of volcanic slabs and Venusian wind audio.',
      mediaIds: ['venus_magellan_maat', 'venera13', 'venus'],
      localPhoto: 'sky-media/history/venus_magellan_maat.jpg',
      localVideo: null,
      credit: 'NASA / JPL Magellan & Venera Archive'
    },
    {
      id: 'pale_blue_dot',
      year: 1990,
      date: '1990-02-14',
      dateDisp: 'Feb 14, 1990',
      title: 'Pale Blue Dot & Hubble Launch',
      subtitle: 'Earth as a 0.12-Pixel Speck from 6 Billion km',
      agency: 'NASA / ESA',
      era: '1990 · Cosmic Perspective',
      bodyId: 'earth',
      sigId: 'hubble',
      actionMode: 'sig',
      actionLabel: 'Visit Hubble Telescope',
      stats: ['6.0 billion km', '0.12 px Earth', '2.4 m mirror'],
      story: 'At Carl Sagan’s request, Voyager 1 turned back from 6 billion km to capture Earth in a sunbeam; weeks later Hubble launched into orbit, revealing the universe’s 13.8-billion-year age.',
      mediaIds: ['voyager_pale_blue_dot', 'hubble_deep_field', 'pillars_eagle'],
      localPhoto: 'sky-media/history/voyager_pale_blue_dot.jpg',
      localPhotoAlt: 'sky-media/photos/pillars_of_creation.jpg',
      localVideo: null,
      credit: 'NASA / JPL Voyager & ESA Hubble'
    },
    {
      id: 'galileo',
      year: 1995,
      date: '1995-12-07',
      dateDisp: 'Dec 7, 1995',
      title: 'Galileo Enters Jupiter',
      subtitle: 'Parachute Plunge into 640 km/h Jovian Winds',
      agency: 'NASA / JPL',
      era: '1995 · Giant-Planet Dive',
      bodyId: 'jupiter',
      sigId: 'juno',
      actionMode: 'orbit',
      actionLabel: 'Orbit Jupiter',
      stats: ['170,000 km/h entry', '640 km/h winds', 'Europa ocean'],
      story: 'Galileo’s titanium probe plunged into Jupiter at 170,000 km/h, transmitting 58 minutes of storm telemetry before vaporizing, while the orbiter uncovered evidence of Europa’s hidden saltwater ocean.',
      mediaIds: ['jupiter_hubble', 'galileo_jupiter', 'jupiter'],
      localPhoto: 'sky-media/photos/jupiter_grs.jpg',
      localVideo: null,
      credit: 'NASA / JPL / Juno & Galileo Archive'
    },
    {
      id: 'cassini',
      year: 2004,
      date: '2004-07-01',
      dateDisp: 'Jul 1, 2004',
      title: 'Cassini–Huygens at Saturn & Titan',
      subtitle: '13-Year Exploration & Titan Touchdown',
      agency: 'NASA / ESA / ASI',
      era: '2004 · Ringed Worlds',
      bodyId: 'titan',
      sigId: 'cassini',
      actionMode: 'land',
      actionLabel: 'Land on Titan',
      stats: ['294 Saturn orbits', 'Titan landing 2005', 'Enceladus plumes'],
      story: 'Cassini danced through Saturn’s rings for 13 years, tasted water geysers erupting from Enceladus, and dispatched Europe’s Huygens probe to parachute onto Titan’s methane-carved icy shore.',
      mediaIds: ['cassini_earth_smiled', 'saturn_cassini_rings', 'world_titan'],
      localPhoto: 'sky-media/history/cassini_earth_smiled.jpg',
      localPhotoAlt: 'sky-media/photos/saturn_rings.jpg',
      localVideo: null,
      credit: 'NASA / JPL-Caltech / SSI · Cassini'
    },
    {
      id: 'new_horizons',
      year: 2015,
      date: '2015-07-14',
      dateDisp: 'Jul 14, 2015',
      title: 'New Horizons Flies Past Pluto',
      subtitle: 'Revealing Sputnik Planitia’s Nitrogen Heart',
      agency: 'NASA / JHU-APL',
      era: '2015 · Kuiper Frontier',
      bodyId: 'pluto',
      sigId: 'new_horizons',
      actionMode: 'land',
      actionLabel: 'Land on Pluto',
      stats: ['5.0B km journey', '49,600 km/h flyby', '4h 25m radio lag'],
      story: 'After a 9.5-year dash across the Solar System, New Horizons skimmed 12,500 km above Pluto—unveiling towering water-ice mountains, blue haze, and the bright glacial heart of Sputnik Planitia.',
      mediaIds: ['pluto_heart_nh', 'new_horizons_pluto', 'pluto'],
      localPhoto: 'sky-media/history/pluto_heart_nh.jpg',
      localVideo: null,
      credit: 'NASA / JHUAPL / SwRI · New Horizons'
    },
    {
      id: 'parker',
      year: 2018,
      date: '2018-08-12',
      dateDisp: 'Aug 12, 2018',
      title: 'Parker Solar Probe',
      subtitle: 'Fastest Human-Made Object Diving Through the Sun’s Corona',
      agency: 'NASA / JHU-APL',
      era: '2018 · Touching a Star',
      bodyId: 'sun',
      sigId: 'parker',
      actionMode: 'sig',
      actionLabel: 'Visit Parker Probe',
      stats: ['692,000 km/h peak', '1,370 °C shield', '6.1M km perihelion'],
      story: 'Shielded behind 11.4 cm of glowing white-ceramic carbon foam, Parker dives directly through the Sun’s million-degree corona at 192 km/s to uncover what accelerates the solar wind.',
      mediaIds: ['parker_solar_probe', 'sun_flare_sdo', 'sun_corona_sdo'],
      localPhoto: 'sky-media/history/parker_solar_probe.jpg',
      localPhotoAlt: 'sky-media/photos/solar_eclipse.jpg',
      localVideo: 'sky-media/videos/sun_flare.mp4',
      credit: 'NASA / SDO & JHU-APL · Parker Solar'
    },
    {
      id: 'ingenuity_jwst',
      year: 2021,
      date: '2021-04-19',
      dateDisp: 'Apr 19 & Dec 25, 2021',
      title: 'Ingenuity & JWST',
      subtitle: 'First Powered Flight on Mars & Infrared Window to Cosmic Dawn',
      agency: 'NASA / ESA / CSA',
      era: '2021 · New Horizons of Light',
      bodyId: 'mars',
      sigId: 'jwst',
      actionMode: 'land',
      actionLabel: 'Land on Mars',
      stats: ['72 Mars flights', '18 gold mirrors', '13.5B-yr gaze'],
      story: 'Ingenuity spun twin rotors at 2,537 rpm to fly 72 sorties in Mars’s whisper-thin 1% air, while JWST unfolded a 6.5 m gold mirror at Sun–Earth L2 to reveal the universe’s earliest galaxies.',
      mediaIds: ['mars_ingenuity_selfie', 'jwst_carina', 'pillars_eagle'],
      localPhoto: 'sky-media/history/mars_ingenuity_selfie.jpg',
      localPhotoAlt: 'sky-media/photos/carina_nebula.jpg',
      localVideo: null,
      credit: 'NASA / ESA / CSA / STScI · JWST'
    },
    {
      id: 'chandrayaan3_osiris',
      year: 2023,
      date: '2023-08-23',
      dateDisp: 'Aug 23 & Sep 24, 2023',
      title: 'Chandrayaan-3 & OSIRIS-REx',
      subtitle: 'First Lunar South-Pole Landing & Bennu Asteroid Return',
      agency: 'ISRO / NASA',
      era: '2023 · Global Deep Space',
      bodyId: 'moon',
      sigId: 'bennu',
      actionMode: 'sig',
      actionLabel: 'Visit Asteroid Bennu',
      stats: ['69.3°S Lunar Pole', '121.6 g Bennu dust', 'Carbon-rich ice'],
      story: 'India’s Vikram lander and Pragyan rover touched down near the Moon’s polar ice frontier while NASA’s OSIRIS-REx returned 121.6 grams of untouched primordial rubble from asteroid Bennu.',
      mediaIds: ['apollo15_lrv', 'moon'],
      localPhoto: 'sky-media/photos/lunar_eclipse.jpg',
      localVideo: null,
      credit: 'ISRO / NASA Goddard · Lunar & Bennu'
    },
    {
      id: 'europa_clipper',
      year: 2024,
      date: '2024-10-14',
      dateDisp: 'Oct 14, 2024 → 2030',
      title: 'Europa Clipper',
      subtitle: 'Voyage to Jupiter’s Hidden Subsurface Ocean',
      agency: 'NASA / JPL',
      era: '2024–2030 · Ocean Worlds',
      bodyId: 'europa',
      sigId: 'europa_clipper',
      actionMode: 'sig',
      actionLabel: 'Visit Europa Clipper',
      stats: ['30.5 m wingspan', '49 Europa flybys', 'Arrives Apr 2030'],
      story: 'Carrying ice-penetrating radar and dust analyzers across 2.9 billion km, Europa Clipper will skim Europa’s fractured ice shell 49 times starting in 2030 to probe its hidden salty ocean.',
      mediaIds: ['world_europa', 'jupiter_hubble', 'europa'],
      localPhoto: 'sky-media/photos/jupiter_grs.jpg',
      localVideo: null,
      credit: 'NASA / JPL-Caltech · Europa Clipper'
    }
  ];

  // Fallback physical catalog (supplements SOLAR_BODIES + ScaleUnits cleanly)
  const FALLBACK_WORLDS = {
    sun:       { name: 'The Sun',    icon: '☀️', radiusKm: 696340, gravityG: 27.9,  au: 0.0,   color: '#ffb830', accent: '#ff5d12', gas: true,  note: 'Photosphere gravity (no solid surface)' },
    mercury:   { name: 'Mercury',    icon: '☿️', radiusKm: 2439.7, gravityG: 0.38,  au: 0.387, color: '#a8a39c', accent: '#6d6964' },
    venus:     { name: 'Venus',      icon: '🟡', radiusKm: 6051.8, gravityG: 0.90,  au: 0.723, color: '#eac67c', accent: '#c98838' },
    earth:     { name: 'Earth',      icon: '🌍', radiusKm: 6371.0, gravityG: 1.00,  au: 1.000, color: '#2e8fe8', accent: '#3cb371' },
    moon:      { name: 'The Moon',   icon: '🌙', radiusKm: 1737.4, gravityG: 0.165, au: 1.000, color: '#cfd4dc', accent: '#838996', earthDistKm: 384400 },
    mars:      { name: 'Mars',       icon: '🔴', radiusKm: 3389.5, gravityG: 0.38,  au: 1.524, color: '#df6438', accent: '#99371b' },
    ceres:     { name: 'Ceres',      icon: '🪨', radiusKm: 469.7,  gravityG: 0.029, au: 2.767, color: '#94979e', accent: '#5f626a' },
    jupiter:   { name: 'Jupiter',    icon: '🟠', radiusKm: 69911,  gravityG: 2.53,  au: 5.204, color: '#e2ae7a', accent: '#bf5c38', gas: true,  note: 'Cloud-top 1-bar gravity (gas giant)' },
    io:        { name: 'Io',         icon: '🌋', radiusKm: 1821.6, gravityG: 0.183, au: 5.204, color: '#f2d95c', accent: '#d66824' },
    europa:    { name: 'Europa',     icon: '🧊', radiusKm: 1560.8, gravityG: 0.134, au: 5.204, color: '#dcebf5', accent: '#9f6b4e' },
    ganymede:  { name: 'Ganymede',   icon: '🧲', radiusKm: 2634.1, gravityG: 0.146, au: 5.204, color: '#aba197', accent: '#756b61' },
    saturn:    { name: 'Saturn',     icon: '🪐', radiusKm: 58232,  gravityG: 1.07,  au: 9.582, color: '#ebd498', accent: '#c59e5a', gas: true,  rings: true, note: 'Cloud-top 1-bar gravity (less dense than water!)' },
    titan:     { name: 'Titan',      icon: '🌫️', radiusKm: 2574.7, gravityG: 0.138, au: 9.582, color: '#e3a54d', accent: '#a86b24' },
    enceladus: { name: 'Enceladus',  icon: '❄️', radiusKm: 252.1,  gravityG: 0.011, au: 9.582, color: '#eef8ff', accent: '#7cc2eb' },
    uranus:    { name: 'Uranus',     icon: '🩵', radiusKm: 25362,  gravityG: 0.89,  au: 19.20, color: '#82e2ec', accent: '#4cb2c9', gas: true,  rings: true, note: 'Cloud-top 1-bar gravity (ice giant)' },
    neptune:   { name: 'Neptune',    icon: '🔵', radiusKm: 24622,  gravityG: 1.14,  au: 30.07, color: '#3b6df5', accent: '#1e3eb8', gas: true,  note: 'Cloud-top 1-bar gravity (ice giant)' },
    triton:    { name: 'Triton',     icon: '🧊', radiusKm: 1353.4, gravityG: 0.079, au: 30.07, color: '#dccad6', accent: '#947e96' },
    pluto:     { name: 'Pluto',      icon: '🤍', radiusKm: 1188.3, gravityG: 0.063, au: 39.48, color: '#dcc7b4', accent: '#8e6854' },
    eris:      { name: 'Eris',       icon: '⚪', radiusKm: 1163.0, gravityG: 0.084, au: 67.86, color: '#edf2fa', accent: '#9fb0c8' },
    voyager1:  { name: 'Voyager 1',  icon: '🛰️', radiusKm: 0.002,  gravityG: 0.0001, au: 172.0, color: '#ffd166', accent: '#6ee7ff', probe: true, note: 'Interstellar probe ~172 AU (~25.7B km) from Earth' }
  };

  const COMPARE_WORLD_ORDER = [
    'sun', 'mercury', 'venus', 'moon', 'mars', 'ceres', 'jupiter', 'io', 'europa',
    'ganymede', 'saturn', 'titan', 'enceladus', 'uranus', 'neptune', 'triton', 'pluto', 'eris', 'voyager1'
  ];

  const SPECTRUM_BANDS = [
    {
      id: 'optical',
      name: 'Optical',
      badge: '400–700 nm · Hubble',
      mission: 'Hubble Space Telescope · Visible Light',
      color: '#7ef0ff',
      scalePct: 50,
      img: 'sky-media/photos/pillars_of_creation.jpg',
      fallback: 'sky-media/photos/orion_nebula.jpg',
      line1: 'Shows what human eyes perceive: glowing hydrogen, oxygen, and starlight reflected across swirling cosmic clouds.',
      line2: 'Dense pillars of cold cosmic dust block visible light, hiding newborn protostars cocooned deep inside.'
    },
    {
      id: 'infrared',
      name: 'Infrared / JWST',
      badge: '0.6–28 µm · Webb',
      mission: 'James Webb Space Telescope · Near & Mid-IR',
      color: '#ff9452',
      scalePct: 72,
      img: 'sky-media/photos/carina_nebula.jpg',
      fallback: 'sky-media/photos/pillars_of_creation.jpg',
      line1: 'Long infrared waves glide effortlessly through thick cosmic dust, unveiling hidden stellar nurseries and protoplanetary disks.',
      line2: 'Captures light stretched red across 13.5 billion years by cosmic expansion—revealing the universe’s earliest galaxies.'
    },
    {
      id: 'euv',
      name: 'Extreme-UV / SDO',
      badge: '10–120 nm · EUV Plasma',
      mission: 'Solar Dynamics Observatory & Galactic UV',
      color: '#b882ff',
      scalePct: 30,
      img: 'sky-media/photos/milky_way_core.jpg',
      fallback: 'sky-media/photos/solar_eclipse.jpg',
      line1: 'Traces searing million-degree plasma loops, coronal mass ejections, and fierce ultraviolet radiation from massive young stars.',
      line2: 'Invisible beneath Earth’s ozone layer, space EUV cameras forecast solar storms before they reach our satellites and auroras.'
    },
    {
      id: 'radar',
      name: 'SAR Radar / Magellan',
      badge: '12.6 cm · S-Band Radar',
      mission: 'NASA Magellan · Synthetic Aperture Radar',
      color: '#ffd166',
      scalePct: 90,
      img: 'sky-media/history/venus_magellan_maat.jpg',
      fallbackBody: 'venus',
      fallback: 'sky-media/photos/mars_globe.jpg',
      line1: 'Active microwave pulses punch straight through Venus’s impenetrable sulfuric-acid clouds and Titan’s golden methane haze.',
      line2: 'Measuring returning radar echoes maps hidden 8-km volcanoes like Maat Mons, impact craters, and alien liquid seas in crisp relief.'
    },
    {
      id: 'xray',
      name: 'X-Ray / Chandra',
      badge: '0.1–10 nm · High Energy',
      mission: 'Chandra X-Ray Observatory · Extreme Cosmos',
      color: '#6ea8ff',
      scalePct: 12,
      img: 'sky-media/photos/crab_nebula.jpg',
      fallback: 'sky-media/photos/ring_nebula.jpg',
      line1: 'Exposes the universe’s most violent engines: spinning pulsars, superheated supernova shockwaves, and matter spiraling into black holes.',
      line2: 'Because X-rays pierce ordinary glass, Chandra uses nested gold-and-iridium barrel mirrors to graze-focus photons from 10-million-degree gas.'
    }
  ];

  // Authentic Deep-Space Network (DSN) RF bands for the FSS carrier tuner
  const FSS_BAND_PRESETS = [
    { match: /25\.|26\.|32\.|ka-band/i,    label: 'Ka-Band 25.9 GHz',  center: 0.72, halfW: 0.115, color: '#ffd166' },
    { match: /8\.4|8\.|x-band/i,           label: 'X-Band 8.4 GHz',    center: 0.54, halfW: 0.12,  color: '#6ee7ff' },
    { match: /1\.66|1\.67|oh|maser/i,      label: 'OH Maser 1.67 GHz', center: 0.34, halfW: 0.125, color: '#78f5c4' },
    { match: /2\.2|2\.3|s-band/i,          label: 'S-Band 2.2 GHz',    center: 0.42, halfW: 0.125, color: '#9ed4ff' },
    { match: /l-band|1\.4|uhf|vhf|mhz/i,   label: 'Deep-Space L-Band', center: 0.28, halfW: 0.13,  color: '#c49bff' }
  ];

  // Hohmann Transfer Planner catalog (Earth 200 km LEO -> target)
  const HOHMANN_DESTS = [
    { id: 'moon',    name: 'Moon',    icon: '🌙', color: '#dce2eb', geocentric: true, rKm: 384400, r1px: 30, r2px: 92 },
    { id: 'mars',    name: 'Mars',    icon: '🔴', color: '#e6693d', au: 1.524, r1px: 52, r2px: 86 },
    { id: 'jupiter', name: 'Jupiter', icon: '🟠', color: '#e2ae7a', au: 5.204, r1px: 34, r2px: 92 },
    { id: 'saturn',  name: 'Saturn',  icon: '🪐', color: '#ebd498', au: 9.582, r1px: 28, r2px: 94 },
    { id: 'uranus',  name: 'Uranus',  icon: '🩵', color: '#82e2ec', au: 19.20, r1px: 24, r2px: 94 },
    { id: 'neptune', name: 'Neptune', icon: '🔵', color: '#5386ff', au: 30.07, r1px: 22, r2px: 94 },
    { id: 'pluto',   name: 'Pluto',   icon: '🤍', color: '#dcc7b4', au: 39.48, r1px: 20, r2px: 94 }
  ];

  // Fluid Roche Limit Simulator catalog: d_R = 2.44 * R_p * (rho_p / rho_m)^(1/3)
  const ROCHE_BODIES = [
    {
      id: 'saturn', name: 'Saturn', icon: '🪐', moonName: 'Icy Moon (Mimas-like)',
      rhoP: 687, rhoM: 920, radiusKm: 58232, pColor: '#f0d89a', pAccent: '#b88f4c', mColor: '#dff4ff',
      note: 'Saturn’s sparkling rings (1.24–2.27 R_p) lie right inside its fluid Roche limit (~2.21 R_p) — any loose icy moon drifting inside is stretched apart into a glittering ring!'
    },
    {
      id: 'mars', name: 'Mars (Phobos)', icon: '🔴', moonName: 'Phobos (rubble-pile)',
      rhoP: 3933, rhoM: 1876, radiusKm: 3389.5, pColor: '#e26a3d', pAccent: '#8e2d15', mColor: '#c2b2a3',
      note: 'Phobos already orbits at 2.76 R_p — inside Mars’s 3.12 R_p fluid Roche limit! Held together only by weak material strength, tidal decay will shatter Phobos into a Martian ring in ~50 Myr.'
    },
    {
      id: 'jupiter', name: 'Jupiter', icon: '🟠', moonName: 'Comet SL9 (porous ice)',
      rhoP: 1326, rhoM: 600, radiusKm: 69911, pColor: '#e5b27e', pAccent: '#b45432', mColor: '#c9e8ff',
      note: 'In 1992, Comet Shoemaker–Levy 9 dipped inside Jupiter’s Roche limit (~3.18 R_p for a fragile comet) and shredded into a 21-fragment “string of pearls” before impacting Jupiter in 1994!'
    },
    {
      id: 'quaoar', name: 'Quaoar', icon: '❄️', moonName: 'Icy Ringlet',
      rhoP: 1990, rhoM: 900, radiusKm: 555, pColor: '#b99990', pAccent: '#6b4942', mColor: '#c4f0ff',
      note: 'Cosmic puzzle! Classical fluid theory puts Quaoar’s Roche limit at ~3.18 R_p, yet astronomers spotted a dense outer ring way out at 7.4 R_p — showing super-cold ice particles bounce instead of clumping!'
    }
  ];

  // Deterministic crystalline ring shards for smooth 60fps Roche shattering (0 jitter/alloc)
  const ROCHE_SHARDS = Array.from({ length: 28 }, (_, i) => {
    const u = (i / 27) * 2 - 1; // -1 .. +1 along arc
    const hash = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const f1 = hash - Math.floor(hash);
    const hash2 = Math.sin(i * 78.233 + 1.618) * 24634.6345;
    const f2 = hash2 - Math.floor(hash2);
    return {
      u,
      dr: (f1 - 0.5) * 14,
      r: 1.5 + f2 * 2.6,
      gold: i % 3 === 0
    };
  });

  // --------------------------------------------------------------------------
  // Universal 3D Multi-Scale Comparison Catalog (48 iconic objects, 10^42x span)
  // Exact real metric diameters in kilometers (km) + surface gravity in m/s²
  // --------------------------------------------------------------------------
  const SCALE_CATEGORIES = [
    { id: 'all',     label: 'All (48)' },
    { id: 'micro',   label: 'Micro → Earth' },
    { id: 'human',   label: 'Human & Craft' },
    { id: 'small',   label: 'Comets & Moons' },
    { id: 'planets', label: 'Planets' },
    { id: 'stars',   label: 'Stars & Giants' },
    { id: 'cosmic',  label: 'Cosmic Frontier' }
  ];

  const SCALE_CATALOG = [
    // Micro -> Earth Life & Landmarks (7)
    { id: 'proton',         name: 'Proton',             shortName: 'Proton',      cat: 'micro',   diameterKm: 1.68e-18,   icon: '⚛️', meshType: 'proton',    color: '#ff6ec7', accent: '#6ee7ff', gravityG: 0,       gravityMs2: 0,       fact: '1.68 femtometers wide — 3 quarks bound by the strong nuclear force.' },
    { id: 'hydrogen_atom',  name: 'Hydrogen Atom',      shortName: 'H Atom',      cat: 'micro',   diameterKm: 1.06e-13,   icon: '🫧', meshType: 'atom',      color: '#7ef0ff', accent: '#9d7bff', gravityG: 0,       gravityMs2: 0,       fact: '0.106 nm (106 pm) — 63,000× wider than its central proton nucleus!' },
    { id: 'dna_helix',      name: 'DNA Double Helix',   shortName: 'DNA Helix',   cat: 'micro',   diameterKm: 2.5e-12,    icon: '🧬', meshType: 'dna',       color: '#64f5d2', accent: '#ff70c8', gravityG: 0,       gravityMs2: 0,       fact: '2.5 nm helix width — the spiral molecular blueprint of all life on Earth.' },
    { id: 'red_blood_cell', name: 'Red Blood Cell',     shortName: 'Blood Cell',  cat: 'micro',   diameterKm: 7.5e-9,     icon: '🩸', meshType: 'bloodcell', color: '#e63946', accent: '#ff8fa3', gravityG: 0,       gravityMs2: 0,       fact: '7.5 μm biconcave disc carrying oxygen through 100,000 km of vessels.' },
    { id: 'human',          name: 'Human',              shortName: 'Human',       cat: 'micro',   diameterKm: 0.00175,    icon: '🧍', meshType: 'human',     color: '#bfe8ff', accent: '#6ee7ff', gravityG: 1.0,     gravityMs2: 9.81,    fact: '1.75 m tall — perched right near the logarithmic middle of the cosmos!' },
    { id: 'blue_whale',     name: 'Blue Whale',         shortName: 'Blue Whale',  cat: 'micro',   diameterKm: 0.030,      icon: '🐋', meshType: 'whale',     color: '#3f8cff', accent: '#8ed8ff', gravityG: 1.0,     gravityMs2: 9.81,    fact: '30 m long — largest animal ever known to live on Earth.' },
    { id: 'mount_everest',  name: 'Mount Everest',      shortName: 'Mt. Everest', cat: 'micro',   diameterKm: 8.849,      icon: '⛰️', meshType: 'mountain',  color: '#edf5ff', accent: '#6a829e', gravityG: 1.0,     gravityMs2: 9.81,    fact: '8.849 km summit elevation — Earth’s highest mountain above sea level.' },

    // Human & Spacecraft (8)
    { id: 'astronaut',    name: 'Astronaut',       shortName: 'Astronaut',   cat: 'human',   diameterKm: 0.0018,     icon: '👨‍🚀', meshType: 'astronaut', color: '#e8f3ff', accent: '#6ee7ff', gravityG: 0,       gravityMs2: 0,       fact: '1.8 m tall in NASA EMU spacesuit — our human baseline.' },
    { id: 'rover',        name: 'Hover-Rover',     shortName: 'Hover-Rover', cat: 'human',   diameterKm: 0.0032,     icon: '🚙',  meshType: 'rover',     color: '#ffd166', accent: '#48c9eb', gravityG: 0,       gravityMs2: 0,       fact: '3.2 m planetary exploration hover-rover.' },
    { id: 'voyager1',     name: 'Voyager 1',       shortName: 'Voyager 1',   cat: 'human',   diameterKm: 0.013,      icon: '🛰️', meshType: 'voyager',   color: '#ffd166', accent: '#c9d9eb', gravityG: 0,       gravityMs2: 0,       fact: '13 m magnetometer boom & 3.7 m dish — sailing interstellar space.' },
    { id: 'jwst',         name: 'JWST',            shortName: 'JWST',        cat: 'human',   diameterKm: 0.021,      icon: '🔭',  meshType: 'jwst',      color: '#f7c948', accent: '#a2bce0', gravityG: 0,       gravityMs2: 0,       fact: '21 m tennis-court sunshield & 6.5 m gold hexagon mirror.' },
    { id: 'frigate',      name: 'Starship Frigate',shortName: 'Frigate',     cat: 'human',   diameterKm: 0.030,      icon: '🚀',  meshType: 'frigate',   color: '#9ee0ff', accent: '#ff9e5e', gravityG: 0,       gravityMs2: 0,       fact: '30 m deep-space exploration frigate hull.' },
    { id: 'iss',          name: 'ISS',             shortName: 'ISS',         cat: 'human',   diameterKm: 0.109,      icon: '🛸',  meshType: 'iss',       color: '#dbe8f7', accent: '#3b82f6', gravityG: 0,       gravityMs2: 0,       fact: '109 m orbital laboratory — wider than a football field.' },
    { id: 'burj_khalifa', name: 'Burj Khalifa',    shortName: 'Burj Khalifa',cat: 'human',   diameterKm: 0.828,      icon: '🏙️', meshType: 'tower',     color: '#bce0f7', accent: '#6ee7ff', gravityG: 1.0,     gravityMs2: 9.81,    fact: '828 m spire — Earth’s tallest skyscraper.' },
    { id: 'everest',      name: 'Mt. Everest',     shortName: 'Everest',     cat: 'human',   diameterKm: 8.85,       icon: '🏔️', meshType: 'mountain',  color: '#e6eff8', accent: '#5f748d', gravityG: 1.0,     gravityMs2: 9.81,    fact: '8.85 km summit above sea level — Earth’s highest peak.' },

    // Comets, Asteroids & Moons (12)
    { id: 'halley',       name: 'Halley’s Comet',  shortName: 'Halley',      cat: 'small',   diameterKm: 11,         icon: '☄️', meshType: 'comet',     color: '#cce7ff', accent: '#5eb0ff', gravityG: 0.00003, gravityMs2: 0.0003,  fact: '11 km icy nucleus trailing a glowing solar coma & ion tail.' },
    { id: 'phobos',       name: 'Phobos',          shortName: 'Phobos',      cat: 'small',   diameterKm: 22.5,       icon: '🥔',  meshType: 'asteroid',  color: '#b8a290', accent: '#6f5c4e', gravityG: 0.00058, gravityMs2: 0.0057,  fact: '22.5 km Martian moon scarred by giant Stickney Crater.' },
    { id: 'miranda',      name: 'Miranda',         shortName: 'Miranda',     cat: 'small',   diameterKm: 472,        icon: '🧊',  meshType: 'moon',      texKind: 'miranda',   color: '#ced5df', accent: '#7c8696', gravityG: 0.008,   gravityMs2: 0.079,   fact: '472 km Uranian moon with Verona Rupes — a 20 km ice cliff.' },
    { id: 'enceladus',    name: 'Enceladus',       shortName: 'Enceladus',   cat: 'small',   diameterKm: 504,        icon: '❄️', meshType: 'moon',      texKind: 'enceladus', color: '#eef8ff', accent: '#7cc2eb', gravityG: 0.011,   gravityMs2: 0.113,   fact: '504 km mirror-bright icy moon erupting salty ocean geysers.' },
    { id: 'vesta',        name: 'Vesta',           shortName: 'Vesta',       cat: 'small',   diameterKm: 525,        icon: '🪨',  meshType: 'asteroid',  color: '#bab4aa', accent: '#756f66', gravityG: 0.025,   gravityMs2: 0.25,    fact: '525 km protoplanet with a 22 km central crater mountain.' },
    { id: 'ceres',        name: 'Ceres',           shortName: 'Ceres',       cat: 'small',   diameterKm: 940,        icon: '🌑',  meshType: 'moon',      texKind: 'ceres',     color: '#9a9da5', accent: '#60636b', gravityG: 0.029,   gravityMs2: 0.28,    fact: '940 km dwarf planet — largest body in the Asteroid Belt.' },
    { id: 'pluto',        name: 'Pluto',           shortName: 'Pluto',       cat: 'small',   diameterKm: 2377,       icon: '🤍',  meshType: 'planet',    texKind: 'pluto',     color: '#e0c9b5', accent: '#8e624e', gravityG: 0.063,   gravityMs2: 0.62,    fact: '2,377 km Kuiper world crowned by Tombaugh Regio’s nitrogen heart.' },
    { id: 'europa',       name: 'Europa',          shortName: 'Europa',      cat: 'small',   diameterKm: 3121,       icon: '🧊',  meshType: 'moon',      texKind: 'europa',    color: '#e5f1fb', accent: '#a86f4d', gravityG: 0.134,   gravityMs2: 1.31,    fact: '3,121 km fractured ice world hiding a global saltwater ocean.' },
    { id: 'moon',         name: 'The Moon',        shortName: 'Moon',        cat: 'small',   diameterKm: 3474,       icon: '🌙',  meshType: 'moon',      texKind: 'moon',      color: '#d6dce4', accent: '#7e8592', gravityG: 0.165,   gravityMs2: 1.62,    fact: '3,474 km wide — over a quarter of Earth’s diameter.' },
    { id: 'io',           name: 'Io',              shortName: 'Io',          cat: 'small',   diameterKm: 3643,       icon: '🌋',  meshType: 'moon',      texKind: 'io',        color: '#f5dd58', accent: '#d65e1f', gravityG: 0.183,   gravityMs2: 1.80,    fact: '3,643 km volcanic moon reshaped by 400+ active sulfur vents.' },
    { id: 'titan',        name: 'Titan',           shortName: 'Titan',       cat: 'small',   diameterKm: 5150,       icon: '🌫️', meshType: 'moon',      texKind: 'titan',     color: '#e9aa4b', accent: '#a36820', gravityG: 0.138,   gravityMs2: 1.35,    fact: '5,150 km orange-hazed giant moon — larger than Mercury!' },
    { id: 'ganymede',     name: 'Ganymede',        shortName: 'Ganymede',    cat: 'small',   diameterKm: 5268,       icon: '🧲',  meshType: 'moon',      texKind: 'ganymede',  color: '#b7ac9f', accent: '#6f6459', gravityG: 0.146,   gravityMs2: 1.43,    fact: '5,268 km — largest moon in the Solar System, with a magnetic field.' },

    // Planets (8)
    { id: 'mercury',      name: 'Mercury',         shortName: 'Mercury',     cat: 'planets', diameterKm: 4879,       icon: '☿️', meshType: 'planet',    texKind: 'mercury',   color: '#b2ada5', accent: '#6a655f', gravityG: 0.38,    gravityMs2: 3.70,    fact: '4,879 km iron-cored innermost planet — smaller than Ganymede.' },
    { id: 'mars',         name: 'Mars',            shortName: 'Mars',        cat: 'planets', diameterKm: 6779,       icon: '🔴',  meshType: 'planet',    texKind: 'mars',      color: '#e36639', accent: '#993618', gravityG: 0.38,    gravityMs2: 3.72,    fact: '6,779 km Red Planet — half Earth’s width, home to Olympus Mons.' },
    { id: 'venus',        name: 'Venus',           shortName: 'Venus',       cat: 'planets', diameterKm: 12104,      icon: '🟡',  meshType: 'planet',    texKind: 'venus',     color: '#eed18b', accent: '#c98838', gravityG: 0.90,    gravityMs2: 8.87,    fact: '12,104 km Earth’s size twin shrouded in golden sulfuric clouds.' },
    { id: 'earth',        name: 'Earth',           shortName: 'Earth',       cat: 'planets', diameterKm: 12742,      icon: '🌍',  meshType: 'planet',    texKind: 'earth',     color: '#3096f0', accent: '#3ec47c', gravityG: 1.00,    gravityMs2: 9.81,    fact: '12,742 km blue ocean homeworld — 1.00 D⊕ planetary reference.' },
    { id: 'neptune',      name: 'Neptune',         shortName: 'Neptune',     cat: 'planets', diameterKm: 49244,      icon: '🔵',  meshType: 'planet',    texKind: 'neptune',   color: '#4076ff', accent: '#1e3fb8', gravityG: 1.14,    gravityMs2: 11.15,   fact: '49,244 km deep-azure ice giant swept by 2,100 km/h winds.' },
    { id: 'uranus',       name: 'Uranus',          shortName: 'Uranus',      cat: 'planets', diameterKm: 50724,      icon: '🩵',  meshType: 'planet',    texKind: 'uranus',    color: '#88e7f2', accent: '#4ab4cc', rings: true, ringTilt: 1.48, gravityG: 0.89, gravityMs2: 8.69, fact: '50,724 km sideways-spinning ice giant with faint tilted rings.' },
    { id: 'saturn',       name: 'Saturn',          shortName: 'Saturn',      cat: 'planets', diameterKm: 116460,     icon: '🪐',  meshType: 'planet',    texKind: 'saturn',    color: '#f1db9f', accent: '#c59b54', rings: true, ringTilt: 0.46, gravityG: 1.07, gravityMs2: 10.44, fact: '116,460 km ringed gas giant (9.14× Earth; rings span 282,000 km).' },
    { id: 'jupiter',      name: 'Jupiter',         shortName: 'Jupiter',     cat: 'planets', diameterKm: 139820,     icon: '🟠',  meshType: 'planet',    texKind: 'jupiter',   color: '#e9b47e', accent: '#c55935', gravityG: 2.53,    gravityMs2: 24.79,   fact: '139,820 km king of planets — 1,321 Earths fit inside its volume!' },

    // Stars & Cosmic Giants (7)
    { id: 'proxima',      name: 'Proxima Centauri',shortName: 'Proxima',     cat: 'stars',   diameterKm: 214550,     icon: '🔥',  meshType: 'star',      color: '#ff5c2e', accent: '#ff2814', starCore: '#ffd6ad', starColor: '#ff4f24', starCorona: '#ff2a14', gravityG: 168,   gravityMs2: 1648,    fact: '214,550 km red dwarf — nearest star to the Sun, just 1.53× Jupiter!' },
    { id: 'sun',          name: 'The Sun',         shortName: 'Sun',         cat: 'stars',   diameterKm: 1392700,    icon: '☀️', meshType: 'star',      color: '#ffb830', accent: '#ff6400', starCore: '#fff9dc', starColor: '#ffb224', starCorona: '#ff6800', gravityG: 27.9,  gravityMs2: 274.0,   fact: '1,392,700 km G-type star — 1.3 million Earths fit inside!' },
    { id: 'sirius_a',     name: 'Sirius A',        shortName: 'Sirius A',    cat: 'stars',   diameterKm: 2380000,    icon: '✨',  meshType: 'star',      color: '#96d0ff', accent: '#4b9cff', starCore: '#ffffff', starColor: '#8cc9ff', starCorona: '#4492ff', gravityG: 19.6,  gravityMs2: 192.2,   fact: '2,380,000 km brightest star in Earth’s night sky (1.71× the Sun).' },
    { id: 'sgr_a',        name: 'Sagittarius A*',  shortName: 'Sgr A*',      cat: 'stars',   diameterKm: 24000000,   icon: '🕳️', meshType: 'blackhole', color: '#ff9636', accent: '#ff4208', gravityG: 0,       gravityMs2: 0,       fact: '24,000,000 km event horizon — Milky Way’s 4.3M-solar-mass black hole!' },
    { id: 'arcturus',     name: 'Arcturus',        shortName: 'Arcturus',    cat: 'stars',   diameterKm: 35300000,   icon: '🟠',  meshType: 'star',      color: '#ff8e36', accent: '#ff4c12', starCore: '#ffebc2', starColor: '#ff8528', starCorona: '#ff4610', gravityG: 0.047, gravityMs2: 0.46,    fact: '35,300,000 km orange giant — 25.3× wider than our Sun.' },
    { id: 'rigel',        name: 'Rigel',           shortName: 'Rigel',       cat: 'stars',   diameterKm: 109800000,  icon: '💎',  meshType: 'star',      color: '#7ac0ff', accent: '#3682ff', starCore: '#f4faff', starColor: '#6eb4ff', starCorona: '#2c78ff', gravityG: 0.095, gravityMs2: 0.93,    fact: '109,800,000 km blue supergiant blazing 120,000× brighter than the Sun.' },
    { id: 'betelgeuse',   name: 'Betelgeuse',      shortName: 'Betelgeuse',  cat: 'stars',   diameterKm: 1064000000, icon: '🔴',  meshType: 'star',      color: '#ff471e', accent: '#cc1404', starCore: '#ffc080', starColor: '#ff3f1a', starCorona: '#d41204', gravityG: 0.0003,gravityMs2: 0.003,   fact: '1,064,000,000 km red supergiant — wider than Mars’s entire orbit!' },

    // Cosmic Frontier: Solar Edge -> Observable Universe (6)
    { id: 'oort_cloud',          name: 'Oort Cloud',          shortName: 'Oort Cloud',  cat: 'cosmic', diameterKm: 1.5e13,   icon: '❄️', meshType: 'oort',     color: '#88e2ff', accent: '#4da6ff', gravityG: 0, gravityMs2: 0, fact: '~100,000 AU icy cometary shell enveloping our entire Solar System.' },
    { id: 'pillars_creation',    name: 'Pillars of Creation', shortName: 'Pillars',     cat: 'cosmic', diameterKm: 4.7e13,   icon: '🌫️', meshType: 'nebula',   color: '#ffb066', accent: '#4ad6e8', gravityG: 0, gravityMs2: 0, fact: '~5 light-years tall — towering stellar nursery columns in the Eagle Nebula.' },
    { id: 'omega_centauri',      name: 'Omega Centauri',      shortName: 'ω Centauri',  cat: 'cosmic', diameterKm: 1.6e15,   icon: '🌟', meshType: 'cluster',  color: '#ffe5a3', accent: '#8ec8ff', gravityG: 0, gravityMs2: 0, fact: '~170 light-years wide — dazzling globular cluster of 10 million stars.' },
    { id: 'milky_way',           name: 'Milky Way Galaxy',    shortName: 'Milky Way',   cat: 'cosmic', diameterKm: 1.0e18,   icon: '🌌', meshType: 'galaxy',   color: '#8cc9ff', accent: '#ffd480', galaxyStyle: 'mw',  gravityG: 0, gravityMs2: 0, fact: '~105,700 light-years across — our barred spiral home of 200+ billion stars.' },
    { id: 'andromeda',           name: 'Andromeda (M31)',     shortName: 'Andromeda',   cat: 'cosmic', diameterKm: 2.08e18,  icon: '🌀', meshType: 'galaxy',   color: '#b6a8ff', accent: '#ffe1a8', galaxyStyle: 'm31', gravityG: 0, gravityMs2: 0, fact: '~220,000 light-years wide — 1-trillion-star neighbor approaching at 110 km/s.' },
    { id: 'observable_universe', name: 'Observable Universe', shortName: 'Universe',    cat: 'cosmic', diameterKm: 8.8e23,   icon: '✨', meshType: 'universe', color: '#c49bff', accent: '#ffd166', gravityG: 0, gravityMs2: 0, fact: '~93 billion light-years across — 2 trillion galaxies woven in a cosmic web!' }
  ];

  const SCALE_CATALOG_MAP = new Map(SCALE_CATALOG.map(o => [o.id, o]));

  const SCALE_PRESETS = [
    { id: 'rocky',     label: '🌍 Rocky Worlds',     ids: ['moon', 'mercury', 'mars', 'venus', 'earth'], focus: 'earth', ref: 'earth' },
    { id: 'planets',   label: '🪐 All 8 Planets',    ids: ['mercury', 'mars', 'venus', 'earth', 'neptune', 'uranus', 'saturn', 'jupiter'], focus: 'earth', ref: 'earth' },
    { id: 'moons',     label: '🌙 Moons vs Earth',   ids: ['enceladus', 'pluto', 'europa', 'moon', 'io', 'titan', 'ganymede', 'earth'], focus: 'moon', ref: 'earth' },
    { id: 'stars',     label: '☀️ Stars & Giants',   ids: ['earth', 'jupiter', 'proxima', 'sun', 'sirius_a', 'sgr_a', 'arcturus', 'rigel', 'betelgeuse'], focus: 'sun', ref: 'earth' },
    { id: 'craft',     label: '🛰️ Craft vs Phobos',  ids: ['astronaut', 'rover', 'voyager1', 'jwst', 'frigate', 'iss', 'burj_khalifa', 'everest', 'halley', 'phobos'], focus: 'iss', ref: 'astronaut' },
    { id: 'giants',    label: '🔥 Sun → Betelgeuse', ids: ['sun', 'sirius_a', 'sgr_a', 'arcturus', 'rigel', 'betelgeuse'], focus: 'sun', ref: 'sun' },
    { id: 'micro',     label: '🔬 Micro → Human',    ids: ['proton', 'hydrogen_atom', 'dna_helix', 'red_blood_cell', 'human', 'blue_whale', 'mount_everest'], focus: 'dna_helix', ref: 'human' },
    { id: 'universe',  label: '🌌 Solar → Universe', ids: ['earth', 'sun', 'oort_cloud', 'pillars_creation', 'omega_centauri', 'milky_way', 'andromeda', 'observable_universe'], focus: 'milky_way', ref: 'sun' },
    { id: 'clear',     label: '✨ Custom Clear',     ids: ['earth', 'moon'], focus: 'earth', ref: 'earth' }
  ];

  const SCALE3D_CAM_DIST = 6.4;
  const SCALE3D_FOV_DEG = 44;
  const SCALE3D_MIN_LOG = -19.0; // 1e-19 km/unit (0.1 fm/unit — resolves subatomic protons!)
  const SCALE3D_MAX_LOG = 24.5;  // ~3.16e24 km/unit (frames the 93 Gly Observable Universe!)

  // State
  let _uiBuilt = false;
  let _histOpen = false;
  let _labOpen = false;
  let _histEl = null;
  let _labEl = null;
  let _activeMilestoneId = 'apollo11';
  let _snappedDate = null;
  let _labTab = 'scale'; // 'scale' | 'light' | 'spectrum' | 'orbital'
  let _labBodyId = 'jupiter';
  let _massKg = 60;
  let _specBandId = 'optical';
  let _hohmannDestId = 'mars';
  let _rocheBodyId = 'saturn';
  let _rocheRadiusRp = 3.10;
  let _orbitalRaf = 0;
  let _orbitalStartMs = 0;
  let _sputnikFallbackCtx = null;
  let _sputnikBtnTimer = 0;
  let _pingAnim = null; // { startMs, oneWaySec, visualOneWayMs, running, phase }
  let _pingRaf = 0;

  // Interactive 3D Universal Scale Sandbox state
  let _scaleIds = ['mercury', 'mars', 'venus', 'earth', 'neptune', 'uranus', 'saturn', 'jupiter'];
  let _scaleFocusId = 'earth';
  let _scaleRefId = 'earth';
  let _scaleLayout = 'lineup'; // 'lineup' | 'nested' | 'orbit'
  let _scaleCat = 'all';
  let _scaleSearch = '';
  let _scalePresetId = 'planets';
  let _scaleDropActive = false;
  let _scaleToastTimer = 0;
  let _scale3d = null; // live WebGL sandbox instance (disposed completely on close / tab leave)

  // FSS Tuner state
  let _fssEl = null;
  let _fssInited = false;
  let _fssActive = false;
  let _fssItem = null;
  let _fssLocked = false;
  let _fssBand = FSS_BAND_PRESETS[1];
  let _fssNeedle = 0.08;
  let _fssDir = 1;
  let _fssWindowLeft = 0;
  let _fssFadeTimer = 0;
  let _fssLastScanId = null;
  let _fssWasScanning = false;
  let _fssLastTime = 0;
  let _fssRetryCooldown = 0;
  let _fssSessionLocked = new Set();
  let _fssRaf = 0;
  let _keysBound = false;

  const _esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function _game() { return (typeof window !== 'undefined' && window.__cosmicGame) || null; }
  function _G() { return _game()?.G || (typeof G !== 'undefined' ? G : null); }
  function _world() { return _game()?.world || (typeof world !== 'undefined' ? world : null); }
  function _audio() { return _game()?.audio || (typeof audio !== 'undefined' ? audio : null); }
  function _save() { return _game()?.SAVE || (typeof SAVE !== 'undefined' ? SAVE : null); }
  function _livingCosmos() { return _game()?.LivingCosmos || (typeof LivingCosmos !== 'undefined' ? LivingCosmos : null); }
  function _sigs() { return _game()?.signatures || (typeof signatures !== 'undefined' ? signatures : null); }
  function _photoUrl(bodyId) {
    const fn = _game()?.photoUrl || (typeof photoUrl === 'function' ? photoUrl : null);
    try { return fn ? fn(bodyId) : ''; } catch { return ''; }
  }
  function _photoFallback(bodyId) {
    try { return typeof photoFallbackUrl === 'function' ? photoFallbackUrl(bodyId) : ''; } catch { return ''; }
  }
  function _showBanner(html, dur = 3.2) {
    try {
      if (typeof showBanner === 'function') showBanner(html, dur);
    } catch {}
  }

  function _syncBodyModalClass() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('v9-modal-open', !!(_histOpen || _labOpen));
  }

  function _isolatePointer(el) {
    if (!el) return;
    const stop = e => e.stopPropagation();
    el.addEventListener('pointerdown', stop);
    el.addEventListener('pointermove', stop);
    el.addEventListener('pointerup', stop);
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
  }

  // --------------------------------------------------------------------------
  // Media resolver: queries window.NasaMediaArchive safely + photoUrl fallback
  // --------------------------------------------------------------------------
  function _resolveMilestoneMedia(m) {
    const archive = typeof window !== 'undefined' ? window.NasaMediaArchive : null;
    let found = null;
    if (archive) {
      if (typeof archive.getById === 'function' && Array.isArray(m.mediaIds)) {
        for (const id of m.mediaIds) {
          try {
            const hit = archive.getById(id);
            if (hit) { found = hit; break; }
          } catch {}
        }
      }
      if (!found && typeof archive.getForBody === 'function') {
        try {
          const list = archive.getForBody(m.bodyId);
          if (Array.isArray(list) && list.length) {
            if (m.photoOnly) {
              found = list.find(it => it && !it.video && !it.videoUrl && !it.mp4 && it.kind !== 'video') || null;
            } else {
              found = list[0];
            }
          }
        } catch {}
      }
    }
    const imgCandidates = [];
    if (found) {
      const aImg = found.photo || found.img || found.image || found.thumb || found.poster || (found.kind !== 'video' ? found.src || found.url : null);
      if (aImg) imgCandidates.push(aImg);
    }
    if (m.localPhoto) imgCandidates.push(m.localPhoto);
    if (m.localPhotoAlt) imgCandidates.push(m.localPhotoAlt);
    const bodyPhoto = _photoUrl(m.bodyId);
    if (bodyPhoto) imgCandidates.push(bodyPhoto);
    const fbPhoto = _photoFallback(m.bodyId);
    if (fbPhoto) imgCandidates.push(fbPhoto);

    const videoSrc = m.photoOnly
      ? null
      : ((found && (found.video || found.videoUrl || found.mp4 || (found.kind === 'video' ? (found.src || found.url) : null))) || m.localVideo || null);
    const theaterId = found?.id || (m.mediaIds && m.mediaIds[0]) || m.bodyId;
    const hasTheater = !!(archive && typeof archive.openTheater === 'function');
    const credit = (found && (found.credit || found.by)) || m.credit || 'NASA / JPL Archive';

    return {
      imgs: imgCandidates.filter(Boolean),
      videoSrc,
      theaterId,
      hasVideoOrTheater: !!(videoSrc || (hasTheater && found)),
      hasTheater,
      credit
    };
  }

  function _attachImgFallback(imgEl, chain) {
    if (!imgEl || !Array.isArray(chain) || !chain.length) return;
    let idx = 0;
    imgEl.src = chain[0];
    imgEl.onerror = () => {
      idx++;
      if (idx < chain.length) {
        imgEl.src = chain[idx];
      } else {
        imgEl.onerror = null;
      }
    };
  }

  // --------------------------------------------------------------------------
  // Physical & Live J2000 Ephemeris Distance helpers
  // --------------------------------------------------------------------------
  function _getWorldInfo(bodyId) {
    const id = FALLBACK_WORLDS[bodyId] ? bodyId : 'jupiter';
    const fb = FALLBACK_WORLDS[id];
    const su = typeof window !== 'undefined' ? window.ScaleUnits : null;
    let meta = null;
    try {
      if (typeof getBodyMeta === 'function' && id !== 'voyager1') {
        const m = getBodyMeta(id);
        if (m && m.id === id) meta = m;
      }
    } catch {}
    const radiusKm = (su?.REAL_BODY_RADIUS_KM && su.REAL_BODY_RADIUS_KM[id]) || fb.radiusKm;
    let gravityG = fb.gravityG;
    if (meta && meta.gravity) {
      const parsed = parseFloat(String(meta.gravity));
      if (Number.isFinite(parsed) && parsed > 0) gravityG = parsed;
    }
    const meanAU = (su?.REAL_PLANET_AU && su.REAL_PLANET_AU[id] !== undefined) ? su.REAL_PLANET_AU[id] : fb.au;
    return {
      id,
      name: (meta && meta.name) || fb.name,
      icon: (meta && meta.icon) || fb.icon || '🪐',
      kind: (meta && meta.kind) || (fb.probe ? 'Interstellar Probe' : fb.gas ? 'Giant Planet' : 'Solar System World'),
      radiusKm,
      diameterKm: radiusKm * 2,
      gravityG,
      meanAU,
      color: fb.color,
      accent: fb.accent,
      rings: !!fb.rings,
      gas: !!fb.gas,
      probe: !!fb.probe,
      note: fb.note || '',
      dayLen: (meta && meta.dayLen) || '',
      temp: (meta && meta.temp) || '',
      earthDistKm: fb.earthDistKm || null
    };
  }

  // Reusable scratch vectors (zero per-call allocations; works with or without THREE)
  const _mkVec = () => ({
    x: 0, y: 0, z: 0,
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; },
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  });
  const _tmpE = _mkVec();
  const _tmpT = _mkVec();

  function _computeLiveEarthDistance(bodyId) {
    const info = _getWorldInfo(bodyId);
    const lc = _livingCosmos();
    const dateStr = (lc && lc.currentDateStr && lc.currentDateStr !== 'LIVE')
      ? lc.currentDateStr
      : new Date().toISOString().slice(0, 10);

    if (bodyId === 'earth') {
      return { km: 0, au: 0, sec: 0, live: true, dateStr };
    }
    if (bodyId === 'moon') {
      const km = 384400;
      return { km, au: km / KM_PER_AU, sec: km / C_KM_S, live: true, dateStr };
    }
    if (bodyId === 'voyager1') {
      // Voyager 1 launched 1977-09-05 (~166.0 AU at 2025.0, cruising +3.57 AU/yr -> ~172.4 AU in Dec 2026)
      const parts = String(dateStr).split('-');
      const yr = parseInt(parts[0], 10) || 2026;
      const mo = parseInt(parts[1], 10) || 12;
      const decYr = yr + (mo - 0.5) / 12;
      const au = decYr <= 1977.68 ? 1.0 : Math.max(1.2, Math.min(200, 1.0 + (decYr - 1977.68) * 3.48));
      const km = au * KM_PER_AU;
      return { km, au, sec: km / C_KM_S, live: true, dateStr };
    }

    // Read live J2000 3D heliocentric coordinates from window.__cosmicGame.world.bodies
    const w = _world();
    const su = typeof window !== 'undefined' ? window.ScaleUnits : null;
    if (w && w.bodies && su && typeof su.bodyTrueAU === 'function') {
      const earthRec = w.bodies.get('earth');
      const targetRec = w.bodies.get(bodyId);
      if (earthRec && targetRec) {
        try {
          su.bodyTrueAU(earthRec, earthRec.worldPos, _tmpE, w);
          su.bodyTrueAU(targetRec, targetRec.worldPos, _tmpT, w);
          const dx = _tmpT.x - _tmpE.x;
          const dy = _tmpT.y - _tmpE.y;
          const dz = _tmpT.z - _tmpE.z;
          const au = Math.hypot(dx, dy, dz);
          if (Number.isFinite(au) && au > 0.0005) {
            const km = au * KM_PER_AU;
            return { km, au, sec: km / C_KM_S, live: true, dateStr };
          }
        } catch {}
      }
    }

    // Fallback via body orbital angles in world.bodies (even if ScaleUnits unavailable)
    if (w && w.bodies) {
      const earthRec = w.bodies.get('earth');
      const targetRec = w.bodies.get(bodyId);
      const parentRec = targetRec?.parentId ? w.bodies.get(targetRec.parentId) : targetRec;
      if (earthRec && parentRec && typeof earthRec.angle === 'number' && typeof parentRec.angle === 'number') {
        const rE = earthRec.trueHelioAU || 1.0;
        const rT = parentRec.trueHelioAU || info.meanAU;
        const dAng = parentRec.angle - earthRec.angle;
        const au = Math.sqrt(Math.max(0.0001, rE * rE + rT * rT - 2 * rE * rT * Math.cos(dAng)));
        const km = au * KM_PER_AU;
        return { km, au, sec: km / C_KM_S, live: true, dateStr };
      }
    }

    // Pure analytical fallback (typical quadrature separation)
    const au = info.meanAU === 0 ? 1.0 : Math.sqrt(1 + info.meanAU * info.meanAU);
    const km = au * KM_PER_AU;
    return { km, au, sec: km / C_KM_S, live: false, dateStr };
  }

  function _fmtDurationSec(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return '0.00 s';
    if (sec < 10) return `${sec.toFixed(2)} s`;
    if (sec < 60) return `${sec.toFixed(1)} s`;
    if (sec < 3600) {
      const m = Math.floor(sec / 60);
      const s = Math.round(sec % 60);
      if (s === 60) return `${m + 1}m 00s`;
      return `${m}m ${String(s).padStart(2, '0')}s`;
    }
    const h = Math.floor(sec / 3600);
    const m = Math.round((sec % 3600) / 60);
    if (m === 60) return `${h + 1}h 00m`;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }

  function _fmtDistBrief(km, au) {
    if (km < 1e6) return `${Math.round(km).toLocaleString()} km`;
    if (km < 5e7) return `${(km / 1e6).toFixed(2)}M km (${au.toFixed(2)} AU)`;
    if (au < 10) return `${au.toFixed(2)} AU (${(km / 1e6).toFixed(0)}M km)`;
    return `${au.toFixed(1)} AU (${(km / 1e9).toFixed(2)}B km)`;
  }

  // --------------------------------------------------------------------------
  // Build Modals (lazy once, zero leaks)
  // --------------------------------------------------------------------------
  function _ensureUI() {
    if (_uiBuilt || typeof document === 'undefined' || !document.body) return;
    _uiBuilt = true;

    if (!document.getElementById('v10-orbital-roche-css')) {
      const st = document.createElement('style');
      st.id = 'v10-orbital-roche-css';
      st.textContent = `
        #v9-compare-modal .v9-lab-tabs {
          flex-shrink: 0;
          flex-wrap: wrap;
          overflow: visible;
        }
        #v9-compare-modal .v9-tab {
          flex: 0 0 auto;
          min-height: 44px;
          min-width: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          white-space: nowrap;
        }
        @media (max-width: 820px) {
          #v9-compare-modal .v9-lab-tabs {
            gap: 6px;
            padding: 8px 12px;
          }
          #v9-compare-modal .v9-tab {
            padding: 0 11px;
            font-size: 11.5px;
          }
        }
        #v9-hist-sputnik-beep {
          min-height: 44px;
          min-width: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border-color: rgba(255, 209, 102, 0.58);
          background: rgba(255, 209, 102, 0.14);
          color: #ffe8a3;
        }
        #v9-hist-sputnik-beep:hover, #v9-hist-sputnik-beep.beeping {
          border-color: #ffd166;
          background: rgba(255, 209, 102, 0.28);
          color: #ffffff;
          box-shadow: 0 0 14px rgba(255, 209, 102, 0.36);
        }
        .v10-orb-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 14px;
        }
        .v10-pill-row {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .v10-pill {
          min-height: 44px;
          min-width: 44px;
          padding: 6px 11px;
          border-radius: 999px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 700;
          color: #b8d8f2;
          background: rgba(14, 28, 52, 0.78);
          border: 1px solid rgba(132, 188, 226, 0.24);
          transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
        }
        .v10-pill:hover, .v10-pill.on {
          color: #ffffff;
          border-color: #6ee7ff;
          background: rgba(110, 231, 255, 0.20);
        }
        .v10-pill.roche.on, .v10-pill.roche:hover {
          border-color: #ffb066;
          background: rgba(255, 176, 102, 0.20);
        }
        .v10-orb-svg {
          width: 100%;
          height: auto;
          display: block;
          border-radius: 10px;
          background: radial-gradient(circle at 50% 50%, rgba(18, 38, 74, 0.55), rgba(4, 9, 20, 0.90));
          border: 1px solid rgba(110, 231, 255, 0.16);
        }
        .v10-metrics {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .v10-mbox {
          padding: 8px 10px;
          border-radius: 9px;
          background: rgba(6, 15, 32, 0.84);
          border: 1px solid rgba(110, 231, 255, 0.18);
        }
        .v10-mk {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 9px;
          color: #8eb8d9;
          letter-spacing: 0.7px;
          text-transform: uppercase;
        }
        .v10-mv {
          margin-top: 2px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 13.5px;
          font-weight: 800;
          color: #7ef0ff;
        }
        .v10-mv.gold { color: #ffd166; }
        .v10-mv.emerald { color: #68f0b8; }
        .v10-mv.coral { color: #ff9c70; }
        .v10-roche-slider-wrap {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .v10-roche-range {
          width: 100%;
          height: 44px;
          min-height: 44px;
          margin: 0;
          accent-color: #ffb066;
          cursor: pointer;
          touch-action: pan-y;
        }
        .v10-roche-status {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 11px;
          font-weight: 800;
          padding: 7px 10px;
          border-radius: 8px;
          text-align: center;
          border: 1px solid rgba(110, 231, 255, 0.24);
          background: rgba(6, 15, 32, 0.80);
          color: #96f2cc;
        }
        .v10-roche-status.stretch {
          border-color: rgba(255, 209, 102, 0.62);
          background: rgba(255, 196, 72, 0.14);
          color: #ffe399;
        }
        .v10-roche-status.shatter {
          border-color: rgba(255, 122, 88, 0.72);
          background: rgba(255, 104, 72, 0.18);
          color: #ffb799;
        }
        .v10-formula {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px;
          color: #b7d7f0;
          opacity: 0.9;
        }
        /* Universal 3D Size Comparison Sandbox (.s3d-*) */
        #v9-compare-modal .v9-lab-panel.scale3d-mode {
          width: min(1140px, 98vw);
          max-height: min(94dvh, 900px);
        }
        .s3d-root {
          display: flex;
          flex-direction: column;
          gap: 10px;
          min-width: 0;
        }
        .s3d-top-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .s3d-presets {
          display: flex;
          align-items: center;
          gap: 6px;
          overflow-x: auto;
          flex: 1 1 360px;
          min-width: 0;
          padding-bottom: 2px;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .s3d-presets::-webkit-scrollbar { display: none; }
        .s3d-preset-btn, .s3d-mode-btn, .s3d-cat-btn {
          min-height: 44px;
          min-width: 44px;
          padding: 6px 12px;
          border-radius: 999px;
          cursor: pointer;
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 700;
          color: #bedbf5;
          background: rgba(14, 28, 54, 0.82);
          border: 1px solid rgba(126, 188, 232, 0.25);
          white-space: nowrap;
          transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
        }
        .s3d-preset-btn:hover, .s3d-preset-btn.on {
          color: #fff;
          border-color: #6ee7ff;
          background: rgba(110, 231, 255, 0.20);
          box-shadow: 0 0 12px rgba(110, 231, 255, 0.22);
        }
        .s3d-modes {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px;
          border-radius: 999px;
          background: rgba(6, 14, 30, 0.88);
          border: 1px solid rgba(110, 231, 255, 0.24);
          flex-shrink: 0;
        }
        .s3d-mode-btn {
          min-height: 38px;
          padding: 4px 12px;
          background: transparent;
          border-color: transparent;
        }
        .s3d-mode-btn:hover { color: #fff; }
        .s3d-mode-btn.on {
          color: #061326;
          background: linear-gradient(135deg, #ffd166, #7ef0ff);
          border-color: transparent;
          box-shadow: 0 3px 12px rgba(110, 231, 255, 0.30);
        }
        .s3d-stage {
          position: relative;
          width: 100%;
          height: clamp(330px, 47dvh, 470px);
          border-radius: 14px;
          overflow: hidden;
          background: radial-gradient(circle at 50% 42%, #0a1834 0%, #040915 70%, #02050c 100%);
          border: 1px solid rgba(110, 231, 255, 0.32);
          box-shadow: inset 0 0 42px rgba(0, 0, 0, 0.65), 0 12px 30px rgba(0, 0, 0, 0.48);
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
        }
        .s3d-canvas {
          width: 100%;
          height: 100%;
          display: block;
          touch-action: none;
          cursor: grab;
        }
        .s3d-canvas.dragging { cursor: grabbing; }
        .s3d-labels-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
          z-index: 3;
        }
        .s3d-leaders {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 2;
          transition: opacity 0.14s ease;
        }
        .s3d-tag {
          position: absolute;
          transform: translate(-50%, -100%);
          pointer-events: auto;
          cursor: pointer;
          padding: 3px 8px;
          border-radius: 999px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px;
          font-weight: 700;
          color: #dff4ff;
          background: rgba(5, 13, 28, 0.78);
          border: 1px solid rgba(126, 200, 240, 0.34);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          white-space: nowrap;
          box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45);
          transition: border-color 0.14s ease, background 0.14s ease;
        }
        .s3d-tag:hover {
          border-color: #6ee7ff;
          background: rgba(14, 38, 72, 0.92);
          color: #fff;
        }
        .s3d-tag.focused {
          color: #fff;
          border-color: #6ee7ff;
          background: rgba(12, 42, 76, 0.92);
          box-shadow: 0 0 14px rgba(110, 231, 255, 0.42);
          z-index: 5;
        }
        .s3d-tag.ref {
          border-color: rgba(255, 209, 102, 0.78);
        }
        .s3d-tag.beacon {
          border-style: dashed;
          border-color: rgba(110, 231, 255, 0.72);
          color: #a8f1ff;
        }
        .s3d-tag-dim {
          opacity: 0.78;
          font-weight: 600;
          margin-left: 4px;
          color: #ffd98a;
        }
        .s3d-hud-tl {
          position: absolute;
          top: 10px;
          left: 10px;
          z-index: 6;
          max-width: min(440px, calc(100% - 20px));
          padding: 9px 12px;
          border-radius: 12px;
          background: rgba(5, 13, 28, 0.80);
          border: 1px solid rgba(110, 231, 255, 0.30);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.48);
          pointer-events: auto;
        }
        .s3d-hud-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .s3d-hud-kicker {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 9.5px;
          font-weight: 800;
          letter-spacing: 0.9px;
          color: #7ee3ff;
          text-transform: uppercase;
        }
        .s3d-ref-btn {
          min-height: 28px;
          padding: 2px 9px;
          border-radius: 999px;
          cursor: pointer;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10px;
          font-weight: 700;
          color: #ffe399;
          background: rgba(255, 209, 102, 0.14);
          border: 1px solid rgba(255, 209, 102, 0.46);
        }
        .s3d-ref-btn:hover {
          background: rgba(255, 209, 102, 0.28);
          color: #fff;
        }
        .s3d-hud-ratio {
          margin-top: 3px;
          font-size: 13.5px;
          font-weight: 800;
          color: #fff;
          line-height: 1.3;
        }
        .s3d-hud-ratio em {
          font-style: normal;
          color: #ffd166;
        }
        .s3d-hud-meta {
          margin-top: 3px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px;
          color: #a9d6f4;
        }
        .s3d-hud-fact {
          margin-top: 3px;
          font-size: 11px;
          color: #c8e3f7;
          opacity: 0.88;
        }
        .s3d-hud-tr {
          position: absolute;
          top: 10px;
          right: 10px;
          z-index: 6;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 5px;
        }
        .s3d-hint-pill {
          padding: 4px 10px;
          border-radius: 999px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10px;
          color: #b7dcf5;
          background: rgba(5, 13, 28, 0.72);
          border: 1px solid rgba(110, 231, 255, 0.22);
          transition: opacity 0.35s ease;
        }
        .s3d-hint-pill.faded { opacity: 0.52; }
        body.touch-ui .s3d-hint-pill { display: none; }
        @media (max-width: 820px), (pointer: coarse) { .s3d-hint-pill { display: none; } }
        .s3d-hud-bl {
          position: absolute;
          left: 12px;
          bottom: 10px;
          z-index: 6;
          pointer-events: none;
          padding: 7px 11px;
          border-radius: 10px;
          background: rgba(5, 13, 28, 0.80);
          border: 1px solid rgba(110, 231, 255, 0.28);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .s3d-ruler-top {
          display: flex;
          align-items: baseline;
          gap: 8px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 11px;
          font-weight: 800;
          color: #7ef0ff;
        }
        .s3d-ruler-ref {
          font-size: 10px;
          font-weight: 700;
          color: #ffd98a;
        }
        .s3d-ruler-bar {
          position: relative;
          height: 8px;
          width: 110px;
          border-bottom: 2px solid #7ef0ff;
          border-left: 2px solid #7ef0ff;
          border-right: 2px solid #7ef0ff;
          box-shadow: 0 2px 10px rgba(110, 231, 255, 0.35);
          transition: width 0.08s linear;
        }
        .s3d-ruler-bar::after {
          content: '';
          position: absolute;
          left: 50%;
          bottom: 0;
          width: 1px;
          height: 4px;
          background: rgba(126, 240, 255, 0.65);
        }
        .s3d-hud-br {
          position: absolute;
          right: 10px;
          bottom: 10px;
          z-index: 6;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .s3d-cam-btn {
          min-width: 44px;
          min-height: 44px;
          padding: 0 11px;
          border-radius: 11px;
          cursor: pointer;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 12px;
          font-weight: 800;
          color: #e6f6ff;
          background: rgba(7, 18, 38, 0.86);
          border: 1px solid rgba(110, 231, 255, 0.36);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          transition: background 0.14s ease, border-color 0.14s ease, transform 0.1s ease;
        }
        .s3d-cam-btn:hover {
          background: rgba(24, 58, 98, 0.94);
          border-color: #7ef0ff;
          color: #fff;
        }
        .s3d-cam-btn.on {
          background: rgba(255, 209, 102, 0.24);
          border-color: #ffd166;
          color: #fff8dc;
          box-shadow: 0 0 14px rgba(255, 209, 102, 0.34);
        }
        .s3d-cam-btn:active { transform: scale(0.95); }
        .s3d-drop-pill {
          position: absolute;
          top: 40px;
          right: 10px;
          z-index: 6;
          display: none;
          align-items: center;
          gap: 8px;
          max-width: min(520px, calc(100% - 20px));
          padding: 7px 12px;
          border-radius: 999px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px;
          font-weight: 700;
          color: #eef8ff;
          background: rgba(5, 13, 28, 0.86);
          border: 1px solid rgba(255, 209, 102, 0.56);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.52);
          pointer-events: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .s3d-drop-pill.on { display: inline-flex; }
        .s3d-drop-pill .d-a { color: #7ef0ff; }
        .s3d-drop-pill .d-b { color: #ffd166; }
        .s3d-drop-pill .d-sep { opacity: 0.6; }
        body.touch-ui .s3d-drop-pill { top: 10px; }
        @media (max-width: 920px) {
          .s3d-drop-pill, body.touch-ui .s3d-drop-pill { top: auto; bottom: 62px; right: 10px; }
        }
        .s3d-toast {
          position: absolute;
          left: 50%;
          bottom: 64px;
          transform: translateX(-50%) translateY(8px);
          z-index: 8;
          padding: 7px 14px;
          border-radius: 999px;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 11px;
          font-weight: 700;
          color: #ecfff8;
          background: rgba(8, 36, 46, 0.92);
          border: 1px solid rgba(104, 240, 184, 0.65);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.2s ease, transform 0.2s ease;
          white-space: nowrap;
        }
        .s3d-toast.on {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
        .s3d-tray-wrap {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 9px 11px;
          border-radius: 12px;
          background: rgba(9, 20, 40, 0.78);
          border: 1px solid rgba(110, 231, 255, 0.18);
        }
        .s3d-tray-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .s3d-tray {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .s3d-active-chip {
          min-height: 40px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 6px 4px 10px;
          border-radius: 999px;
          background: rgba(16, 34, 66, 0.84);
          border: 1px solid rgba(126, 188, 232, 0.28);
          color: #dff4ff;
          font-size: 11.5px;
          font-weight: 700;
          cursor: pointer;
          transition: border-color 0.14s ease, background 0.14s ease;
        }
        .s3d-active-chip:hover { border-color: #6ee7ff; color: #fff; }
        .s3d-active-chip.focused {
          border-color: #6ee7ff;
          background: rgba(110, 231, 255, 0.22);
          color: #fff;
          box-shadow: 0 0 12px rgba(110, 231, 255, 0.24);
        }
        .s3d-active-chip.ref {
          border-color: rgba(255, 209, 102, 0.78);
        }
        .s3d-chip-dim {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10px;
          color: #ffd98a;
          opacity: 0.9;
        }
        .s3d-chip-x {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: rgba(255, 255, 255, 0.08);
          color: #b8d8f2;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .s3d-chip-x:hover {
          background: rgba(255, 108, 92, 0.34);
          color: #fff;
        }
        .s3d-catalog-wrap {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(8, 17, 36, 0.74);
          border: 1px solid rgba(110, 231, 255, 0.18);
        }
        .s3d-cat-row {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .s3d-cat-btn.on, .s3d-cat-btn:hover {
          color: #fff;
          border-color: #ffd166;
          background: rgba(255, 209, 102, 0.18);
        }
        .s3d-search {
          flex: 1 1 180px;
          min-width: 150px;
          min-height: 44px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid rgba(110, 231, 255, 0.28);
          background: rgba(4, 10, 22, 0.85);
          color: #edf7ff;
          font-family: inherit;
          font-size: 12.5px;
          outline: none;
        }
        .s3d-search:focus {
          border-color: #6ee7ff;
          box-shadow: 0 0 0 2px rgba(110, 231, 255, 0.22);
        }
        .s3d-add-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          max-height: 156px;
          overflow-y: auto;
          padding-right: 2px;
          -webkit-overflow-scrolling: touch;
        }
        .s3d-add-chip {
          min-height: 44px;
          padding: 5px 11px;
          border-radius: 10px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 700;
          color: #c2dff7;
          background: rgba(14, 28, 52, 0.78);
          border: 1px solid rgba(132, 188, 226, 0.22);
          transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
        }
        .s3d-add-chip:hover {
          border-color: #6ee7ff;
          color: #fff;
          background: rgba(24, 54, 94, 0.86);
        }
        .s3d-add-chip.in-scene {
          color: #9ff7d4;
          border-color: rgba(104, 240, 184, 0.54);
          background: rgba(20, 74, 66, 0.42);
        }
        .s3d-grav-details {
          border-radius: 12px;
          background: rgba(9, 20, 40, 0.72);
          border: 1px solid rgba(110, 231, 255, 0.18);
          padding: 8px 12px;
        }
        .s3d-grav-summary {
          cursor: pointer;
          list-style: none;
          min-height: 36px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.7px;
          color: #9adfff;
        }
        .s3d-grav-summary::-webkit-details-marker { display: none; }
        .s3d-grav-inner {
          margin-top: 10px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .s3d-fallback-msg {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 20px;
          color: #b7dcf5;
          font-size: 13px;
        }
        @media (max-width: 720px) {
          .s3d-hud-tr { display: none; }
          .s3d-hud-tl { max-width: calc(100% - 20px); padding: 7px 10px; }
          .s3d-hud-ratio { font-size: 12px; }
          .s3d-stage { height: clamp(290px, 44dvh, 390px); }
          .s3d-hud-br { gap: 4px; flex-wrap: wrap; justify-content: flex-end; max-width: calc(100% - 140px); }
          .s3d-cam-btn { padding: 0 8px; font-size: 11px; }
          .s3d-drop-pill { top: auto; bottom: 62px; right: 10px; font-size: 9.8px; padding: 6px 10px; }
        }
      `;
      document.head.appendChild(st);
    }

    // 1. Spaceflight History Time-Machine Modal
    const hist = document.createElement('div');
    hist.id = MODAL_HIST_ID;
    hist.className = 'v9-modal hidden';
    hist.setAttribute('role', 'dialog');
    hist.setAttribute('aria-modal', 'true');
    hist.setAttribute('aria-label', 'Spaceflight History Time-Machine');
    hist.innerHTML =
      '<div class="v9-panel v9-hist-panel">' +
        '<div class="v9-head">' +
          '<div class="v9-head-titles">' +
            '<div class="v9-eyebrow">INTERACTIVE SPACEFLIGHT TIME-MACHINE · 1957 → 2030</div>' +
            '<h2 class="v9-title">Humanity’s Journey Into Space</h2>' +
          '</div>' +
          '<div class="v9-head-right">' +
            '<span class="v9-ephem-pill" id="v9-hist-ephem">📅 LIVE EPHEMERIS</span>' +
            '<button type="button" class="v9-btn v9-btn-ghost" id="v9-hist-today" title="Reset 3D Solar System planets to today’s live date">↺ Return to Live Date</button>' +
            '<button type="button" class="v9-btn v9-btn-ghost" id="v9-hist-open-lab" title="Open Universe Size Comparison & Astrophysics Lab">⚖ Universe Size Comparison</button>' +
            '<button type="button" class="v9-close" id="v9-hist-close" aria-label="Close Spaceflight History">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="v9-hist-track-wrap">' +
          '<button type="button" class="v9-track-nav" id="v9-hist-prev" aria-label="Previous milestone">‹</button>' +
          '<div class="v9-hist-track" id="v9-hist-track" role="tablist" aria-label="Spaceflight Milestones"></div>' +
          '<button type="button" class="v9-track-nav" id="v9-hist-next" aria-label="Next milestone">›</button>' +
        '</div>' +
        '<div class="v9-hist-stage" id="v9-hist-stage"></div>' +
      '</div>';
    document.body.appendChild(hist);
    _isolatePointer(hist);
    _histEl = hist;

    hist.addEventListener('click', e => {
      if (e.target === hist || e.target.closest('#v9-hist-close')) { closeTimeline(); return; }
      if (e.target.closest('#v9-hist-today')) { _returnToLiveDate(); return; }
      if (e.target.closest('#v9-hist-open-lab')) {
        const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
        closeTimeline();
        openCompare(m.bodyId === 'earth' ? 'moon' : m.bodyId, 'scale');
        return;
      }
      if (e.target.closest('#v9-hist-prev')) { _stepMilestone(-1); return; }
      if (e.target.closest('#v9-hist-next')) { _stepMilestone(1); return; }
      const pill = e.target.closest('[data-ms-id]');
      if (pill) { _selectMilestone(pill.getAttribute('data-ms-id'), true); return; }
      if (e.target.closest('#v9-hist-experience')) { _experienceActiveMilestone(); return; }
      if (e.target.closest('#v9-hist-video')) { _watchActiveMilestoneVideo(); return; }
      const beepBtn = e.target.closest('#v9-hist-sputnik-beep');
      if (beepBtn) { _playSputnikBeep(beepBtn); return; }
      if (e.target.closest('#v9-hist-compare-world')) {
        const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
        closeTimeline();
        openCompare(m.bodyId === 'earth' ? 'moon' : m.bodyId, 'light');
      }
    });

    // 2. True-Scale 3D Sandbox / Light-Time / Multi-Wavelength Spectrum / Orbital & Roche Lab Modal
    const lab = document.createElement('div');
    lab.id = MODAL_LAB_ID;
    lab.className = 'v9-modal hidden';
    lab.setAttribute('role', 'dialog');
    lab.setAttribute('aria-modal', 'true');
    lab.setAttribute('aria-label', 'Universe Size Comparison, Light-Time, Spectrum & Orbital Lab');
    lab.innerHTML =
      '<div class="v9-panel v9-lab-panel">' +
        '<div class="v9-head">' +
          '<div class="v9-head-titles">' +
            '<div class="v9-eyebrow">INTERACTIVE ASTROPHYSICS LAB · SIZE, LIGHT-TIME, SPECTRUM &amp; ORBITS</div>' +
            '<h2 class="v9-title">Universe Size Comparison</h2>' +
          '</div>' +
          '<div class="v9-head-right">' +
            '<button type="button" class="v9-btn v9-btn-ghost" id="v9-lab-open-hist">⏳ History</button>' +
            '<button type="button" class="v9-close" id="v9-lab-close" aria-label="Close Universe Size Comparison">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="v9-lab-tabs" role="tablist">' +
          '<button type="button" class="v9-tab on" data-lab-tab="scale" role="tab">⚖ Universe Size Comparison</button>' +
          '<button type="button" class="v9-tab" data-lab-tab="light" role="tab">📡 Live Light-Time Radio</button>' +
          '<button type="button" class="v9-tab" data-lab-tab="spectrum" role="tab">🌈 Spectrum Lens</button>' +
          '<button type="button" class="v9-tab" data-lab-tab="orbital" role="tab">🛰 Orbital &amp; Roche</button>' +
        '</div>' +
        '<div class="v9-lab-worlds" id="v9-lab-worlds"></div>' +
        '<div class="v9-lab-body" id="v9-lab-body"></div>' +
      '</div>';
    document.body.appendChild(lab);
    _isolatePointer(lab);
    _labEl = lab;

    lab.addEventListener('click', e => {
      if (e.target === lab || e.target.closest('#v9-lab-close')) { closeCompare(); return; }
      if (e.target.closest('#v9-lab-open-hist')) {
        closeCompare();
        openTimeline(_activeMilestoneId);
        return;
      }
      const tabBtn = e.target.closest('[data-lab-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute('data-lab-tab') || 'scale';
        if (nextTab !== _labTab) {
          if (_labTab === 'scale') _destroyScale3D();
          _labTab = nextTab;
          _stopPingAnim();
          _stopOrbitalAnim();
          _renderLab();
        }
        _audio()?.tick?.();
        return;
      }
      const wBtn = e.target.closest('[data-lab-world]');
      if (wBtn) {
        _labBodyId = wBtn.getAttribute('data-lab-world') || 'jupiter';
        _stopPingAnim();
        _renderLab();
        _audio()?.tick?.();
        return;
      }
      const sBtn = e.target.closest('[data-spec-band]');
      if (sBtn) {
        _specBandId = sBtn.getAttribute('data-spec-band') || 'optical';
        _renderLabBody();
        _audio()?.tick?.();
        return;
      }
      const hBtn = e.target.closest('[data-hohmann-dest]');
      if (hBtn) {
        _hohmannDestId = hBtn.getAttribute('data-hohmann-dest') || 'mars';
        _stopOrbitalAnim();
        _renderLabBody();
        _audio()?.tick?.();
        return;
      }
      const rBtn = e.target.closest('[data-roche-body]');
      if (rBtn) {
        _rocheBodyId = rBtn.getAttribute('data-roche-body') || 'saturn';
        _rocheRadiusRp = _rocheBodyId === 'mars' ? 3.45 : _rocheBodyId === 'saturn' ? 2.75 : 3.55;
        _renderLabBody();
        _audio()?.tick?.();
        return;
      }
      if (e.target.closest('#v9-ping-btn')) {
        _triggerRadioPing();
        return;
      }
      // 3D Universal Scale Sandbox interactive handlers (zero WebGL rebuild on state updates!)
      const presetBtn = e.target.closest('[data-s3d-preset]');
      if (presetBtn) {
        _applyScalePreset(presetBtn.getAttribute('data-s3d-preset'));
        _audio()?.tick?.();
        return;
      }
      const layoutBtn = e.target.closest('[data-s3d-layout]');
      if (layoutBtn) {
        const lm = layoutBtn.getAttribute('data-s3d-layout');
        if (lm && ['lineup', 'nested', 'orbit'].includes(lm)) {
          _scaleLayout = lm;
          _syncScale3DState({ fitAll: true });
          _audio()?.tick?.();
        }
        return;
      }
      const rmBtn = e.target.closest('[data-s3d-remove]');
      if (rmBtn) {
        e.stopPropagation();
        _removeScaleObject(rmBtn.getAttribute('data-s3d-remove'));
        _audio()?.tick?.();
        return;
      }
      const focusBtn = e.target.closest('[data-s3d-focus]');
      if (focusBtn) {
        _focusScaleObject(focusBtn.getAttribute('data-s3d-focus'), true);
        _audio()?.tick?.();
        return;
      }
      const toggleBtn = e.target.closest('[data-s3d-toggle]');
      if (toggleBtn) {
        _toggleScaleObject(toggleBtn.getAttribute('data-s3d-toggle'));
        _audio()?.tick?.();
        return;
      }
      const catBtn = e.target.closest('[data-s3d-cat]');
      if (catBtn) {
        _scaleCat = catBtn.getAttribute('data-s3d-cat') || 'all';
        _renderScaleCatalogUI();
        _audio()?.tick?.();
        return;
      }
      if (e.target.closest('[data-s3d-setref]')) {
        if (_scaleFocusId && SCALE_CATALOG_MAP.has(_scaleFocusId)) {
          _scaleRefId = _scaleFocusId;
          _updateScaleHudReadout();
          _renderScaleActiveTray();
          _audio()?.tick?.();
        }
        return;
      }
      const actBtn = e.target.closest('[data-s3d-action]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-s3d-action');
        if (act === 'zoom-in') _scale3dZoomBy(-0.28);
        else if (act === 'zoom-out') _scale3dZoomBy(0.28);
        else if (act === 'fit') _scale3dFitAll(false);
        else if (act === 'reset') _scale3dFitAll(true);
        else if (act === 'drop') _toggleGravityDrop();
        else if (act === 'snapshot') _captureScalePostcard();
        _audio()?.tick?.();
      }
    });

    lab.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        const chip = e.target && e.target.closest && e.target.closest('.s3d-active-chip[data-s3d-focus]');
        if (chip && !e.target.closest('[data-s3d-remove]')) {
          e.preventDefault();
          _focusScaleObject(chip.getAttribute('data-s3d-focus'), true);
          _audio()?.tick?.();
        }
      }
    });

    lab.addEventListener('input', e => {
      if (e.target && e.target.id === 'v9-mass-slider') {
        _massKg = _clamp(Number(e.target.value) || 60, 20, 120);
        _updateGravityReadout();
      } else if (e.target && e.target.id === 'v10-roche-slider') {
        _rocheRadiusRp = _clamp(Number(e.target.value) || 2.8, 1.2, 4.5);
        _updateRocheVisual();
      } else if (e.target && e.target.id === 's3d-search-input') {
        _scaleSearch = String(e.target.value || '').trim().toLowerCase();
        _renderScaleCatalogUI();
      }
    });
  }

  // --------------------------------------------------------------------------
  // System 1: Spaceflight History Time-Machine Logic
  // --------------------------------------------------------------------------
  function _renderTimelineTrack() {
    const track = _histEl?.querySelector('#v9-hist-track');
    if (!track) return;
    track.innerHTML = MILESTONES.map((m, idx) => {
      const on = m.id === _activeMilestoneId;
      return `<button type="button" class="v9-ms-pill ${on ? 'on' : ''}" data-ms-id="${m.id}" role="tab" aria-selected="${on ? 'true' : 'false'}">` +
        `<span class="v9-ms-yr">${m.year}</span>` +
        `<span class="v9-ms-dot" aria-hidden="true"></span>` +
        `<span class="v9-ms-lbl">${_esc(m.title.split(' · ')[0])}</span>` +
      `</button>`;
    }).join('');
    const activeBtn = track.querySelector('.v9-ms-pill.on');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      try { activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch {}
    }
  }

  function _renderTimelineStage() {
    const stage = _histEl?.querySelector('#v9-hist-stage');
    if (!stage) return;
    const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
    const media = _resolveMilestoneMedia(m);
    const liveDist = _computeLiveEarthDistance(m.bodyId === 'earth' ? 'moon' : m.bodyId);
    const distTag = m.bodyId === 'earth'
      ? `Earth–Moon: ${_fmtDurationSec(liveDist.sec)} light`
      : `Earth–${_getWorldInfo(m.bodyId).name} (${m.year}): ${_fmtDistBrief(liveDist.km, liveDist.au)} · ${_fmtDurationSec(liveDist.sec)} light`;

    const ephemBadge = _histEl?.querySelector('#v9-hist-ephem');
    if (ephemBadge) {
      ephemBadge.textContent = _snappedDate
        ? `📅 3D SKY ALIGNED · ${_snappedDate}`
        : `📅 LIVE EPHEMERIS · TODAY`;
      ephemBadge.classList.toggle('snapped', !!_snappedDate);
    }

    const idx = MILESTONES.findIndex(x => x.id === m.id);
    const prevBtn = _histEl?.querySelector('#v9-hist-prev');
    const nextBtn = _histEl?.querySelector('#v9-hist-next');
    if (prevBtn) prevBtn.disabled = idx <= 0;
    if (nextBtn) nextBtn.disabled = idx >= MILESTONES.length - 1;

    stage.innerHTML =
      '<div class="v9-hist-media">' +
        '<div class="v9-hist-photo-frame" id="v9-hist-photo-frame">' +
          `<img class="v9-hist-img" id="v9-hist-img" alt="${_esc(m.title)}" decoding="async" />` +
          `<span class="v9-hist-era-tag">${_esc(m.era)}</span>` +
          `<span class="v9-hist-credit">${_esc(media.credit)}</span>` +
        '</div>' +
        `<div class="v9-hist-align-note"><span>🛰 ${idx + 1} / ${MILESTONES.length}</span><span>${_esc(distTag)}</span></div>` +
      '</div>' +
      '<div class="v9-hist-info">' +
        `<div class="v9-hist-meta"><span class="v9-date-chip">${_esc(m.dateDisp)}</span><span class="v9-agency-chip">${_esc(m.agency)}</span></div>` +
        `<h3 class="v9-hist-h3">${_esc(m.title)}</h3>` +
        `<div class="v9-hist-sub">${_esc(m.subtitle)}</div>` +
        `<p class="v9-hist-story">${_esc(m.story)}</p>` +
        `<div class="v9-hist-stats">${m.stats.map(s => `<span class="v9-stat-chip">${_esc(s)}</span>`).join('')}</div>` +
        '<div class="v9-hist-actions">' +
          `<button type="button" class="v9-btn v9-btn-primary" id="v9-hist-experience">🚀 Experience It! <span class="v9-act-sub">(${_esc(m.actionLabel)})</span></button>` +
          (m.id === 'sputnik1'
            ? `<button type="button" class="v9-btn v9-btn-ghost" id="v9-hist-sputnik-beep" title="Play authentic 1957 Sputnik 1 20.005 MHz 1000 Hz radio beacon">📻 Hear 1957 Beep</button>`
            : '') +
          (media.hasVideoOrTheater
            ? `<button type="button" class="v9-btn v9-btn-accent" id="v9-hist-video">${media.videoSrc ? '▶ Watch NASA Video' : '🖼 Open NASA Photo Archive'}</button>`
            : '') +
          `<button type="button" class="v9-btn v9-btn-ghost" id="v9-hist-compare-world">📡 Light-Time &amp; Scale</button>` +
        '</div>' +
      '</div>';

    const imgEl = stage.querySelector('#v9-hist-img');
    _attachImgFallback(imgEl, media.imgs);
  }

  function _selectMilestone(id, snapEphemeris = true) {
    const m = MILESTONES.find(x => x.id === id) || MILESTONES[0];
    _activeMilestoneId = m.id;
    if (snapEphemeris) {
      const lc = _livingCosmos();
      if (lc && typeof lc.setRealDate === 'function') {
        try {
          lc.setRealDate(m.date, { silent: true });
          _snappedDate = m.date;
        } catch {}
      } else {
        _snappedDate = m.date;
      }
      _audio()?.tick?.();
    }
    _renderTimelineTrack();
    _renderTimelineStage();
  }

  function _stepMilestone(dir) {
    const idx = MILESTONES.findIndex(x => x.id === _activeMilestoneId);
    const nextIdx = _clamp((idx < 0 ? 0 : idx) + dir, 0, MILESTONES.length - 1);
    if (nextIdx !== idx) _selectMilestone(MILESTONES[nextIdx].id, true);
  }

  function _returnToLiveDate() {
    const lc = _livingCosmos();
    _snappedDate = null;
    if (lc) {
      try {
        if (typeof lc.setToday === 'function') lc.setToday(false);
        else if (typeof lc.setRealDate === 'function') lc.setRealDate(new Date(), { isToday: true });
      } catch {}
    }
    _audio()?.tick?.();
    _syncHistoricalDateBanner();
    _renderTimelineStage();
  }

  let _histBannerEl = null;
  function _syncHistoricalDateBanner() {
    if (typeof document === 'undefined') return;
    if (!_histBannerEl) {
      const b = document.createElement('div');
      b.id = 'v9-hist-date-chip';
      b.className = 'hidden';
      b.title = 'Viewing a historical sky date — tap Live Date to return to today';
      b.innerHTML = `<span id="v9-hdc-txt"></span><button type="button" id="v9-hdc-live">↺ Live Date</button>`;
      b.querySelector('#v9-hdc-live').addEventListener('click', e => {
        e.stopPropagation();
        _returnToLiveDate();
      });
      document.body.appendChild(b);
      _histBannerEl = b;
    }
    const lc = _livingCosmos();
    const dStr = lc?.currentDateStr;
    const todayStr = new Date().toISOString().slice(0, 10);
    const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const isHist = !!(dStr && dStr !== 'LIVE' && dStr !== todayStr && dStr !== localToday && !_histOpen && !_labOpen);
    _histBannerEl.classList.toggle('hidden', !isHist);
    _histBannerEl.style.display = isHist ? 'flex' : 'none';
    if (isHist) {
      const tEl = _histBannerEl.querySelector('#v9-hdc-txt');
      if (tEl) tEl.textContent = `⏳ ${dStr}`;
    }
  }

  function _watchActiveMilestoneVideo() {
    const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
    const media = _resolveMilestoneMedia(m);
    const archive = typeof window !== 'undefined' ? window.NasaMediaArchive : null;
    if (archive && typeof archive.openTheater === 'function') {
      closeTimeline();
      try {
        archive.openTheater(media.theaterId || m.bodyId, { playVideo: !!media.videoSrc });
        return;
      } catch {}
    }
    // Inline real NASA MP4 video playback inside the milestone frame when Theater isn't loaded
    if (media.videoSrc) {
      const frame = _histEl?.querySelector('#v9-hist-photo-frame');
      if (frame) {
        frame.innerHTML =
          `<video class="v9-hist-video-el" src="${_esc(media.videoSrc)}" controls autoplay playsinline loop></video>` +
          `<span class="v9-hist-credit">${_esc(media.credit)} · NASA Video</span>`;
        _audio()?.tick?.();
      }
    }
  }

  function _playSputnikBeep(btnEl) {
    const aud = _audio();
    let played = false;
    try {
      aud?.unlock?.();
      if (aud && typeof aud.sputnikBeep === 'function') {
        aud.sputnikBeep();
        played = true;
      }
    } catch {}
    // Inline Web Audio fallback: authentic rhythmic 1000 Hz 0.3s-on / 0.3s-off Sputnik telemetry pulse
    if (!played && typeof window !== 'undefined') {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          if (!_sputnikFallbackCtx) _sputnikFallbackCtx = new AC();
          const ctx = _sputnikFallbackCtx;
          if (ctx.state === 'suspended') ctx.resume?.().catch(() => {});
          const now = ctx.currentTime + 0.02;
          for (let i = 0; i < 3; i++) {
            const t0 = now + i * 0.60;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1000, t0);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
            g.gain.setValueAtTime(0.16, t0 + 0.286);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.30);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.32);
          }
        }
      } catch {}
    }
    if (btnEl) {
      clearTimeout(_sputnikBtnTimer);
      btnEl.classList.add('beeping');
      btnEl.textContent = '📻 20.005 MHz Beeping…';
      _sputnikBtnTimer = setTimeout(() => {
        if (btnEl.isConnected) {
          btnEl.classList.remove('beeping');
          btnEl.textContent = '📻 Hear 1957 Beep';
        }
      }, 1850);
    }
  }

  function _experienceActiveMilestone() {
    const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
    const game = _game();
    const g = _G();
    // For modern deep-space signatures positioned at their 2026 coordinates (e.g. Voyager 1 at ~172 AU),
    // restore live date so the sky matches the spacecraft's actual position!
    if (m.actionMode === 'sig') {
      _returnToLiveDate();
    }
    closeTimeline();
    _syncHistoricalDateBanner();
    try {
      if (g && g.state !== 'run') {
        const startFn = game?.startVoyage || (typeof startVoyage === 'function' ? startVoyage : null);
        if (startFn) startFn(g.diff || 'medium');
      }
      // Prefer historic signature visit for iconic deep-space probes; land/orbit for planetary milestones
      const sigSys = _sigs();
      if (m.actionMode === 'sig' && m.sigId && sigSys?.get?.(m.sigId)) {
        const wSig = game?.warpToSignature || (typeof warpToSignature === 'function' ? warpToSignature : null);
        if (wSig) {
          wSig(m.sigId);
          _showBanner(`⏳ <b>${_esc(m.title)}</b> (${m.year}) · Arrived at historic deep-space site!`, 3.8);
          return;
        }
      }
      if (m.actionMode === 'land') {
        const wWorld = game?.warpToWorld || (typeof warpToWorld === 'function' ? warpToWorld : null);
        if (wWorld) {
          wWorld(m.bodyId, true);
          _showBanner(`⏳ <b>${_esc(m.title)}</b> (${m.year}) · Touchdown on ${_esc(_getWorldInfo(m.bodyId).name)}!`, 3.8);
          return;
        }
      }
      const wWorld = game?.warpToWorld || (typeof warpToWorld === 'function' ? warpToWorld : null);
      if (wWorld) {
        wWorld(m.bodyId, false);
        _showBanner(`⏳ <b>${_esc(m.title)}</b> (${m.year}) · Orbiting ${_esc(_getWorldInfo(m.bodyId).name)}`, 3.8);
        return;
      }
      const bWarp = game?.beginWarpTo || (typeof beginWarpTo === 'function' ? beginWarpTo : null);
      if (bWarp) bWarp({ kind: 'world', id: m.bodyId }, { autoLand: m.actionMode === 'land', autoOrbit: true });
    } catch {}
  }

  function openTimeline(milestoneId) {
    _ensureUI();
    if (_labOpen) closeCompare(false);
    if (milestoneId && MILESTONES.some(x => x.id === milestoneId)) {
      _activeMilestoneId = milestoneId;
    } else if (!milestoneId) {
      // Smart default: match currently selected/landed body if a milestone covers it
      const curBody = _detectCurrentBodyId();
      if (curBody) {
        const match = MILESTONES.find(x => x.bodyId === curBody);
        if (match) _activeMilestoneId = match.id;
      }
    }
    if (!_histOpen) {
      _histOpen = true;
      _histEl?.classList.remove('hidden');
      _histEl?.classList.add('on');
      _syncBodyModalClass();
      _syncHistoricalDateBanner();
      try { window.ModalStack?.push?.(MODAL_HIST_ID, () => closeTimeline(true)); } catch {}
    }
    _selectMilestone(_activeMilestoneId, true);
    return true;
  }

  function closeTimeline(fromStack = false) {
    if (!_histOpen && _histEl?.classList.contains('hidden')) return;
    _histOpen = false;
    clearTimeout(_sputnikBtnTimer);
    // Pause any inline video cleanly to stop audio/decoding
    _histEl?.querySelectorAll('video').forEach(v => { try { v.pause(); } catch {} });
    _histEl?.classList.remove('on');
    _histEl?.classList.add('hidden');
    _syncBodyModalClass();
    _syncHistoricalDateBanner();
    if (!fromStack) {
      try { window.ModalStack?.remove?.(MODAL_HIST_ID); } catch {}
    }
  }

  function toggleTimeline(milestoneId) {
    return _histOpen ? (closeTimeline(), false) : openTimeline(milestoneId);
  }

  // --------------------------------------------------------------------------
  // System 2: True-Scale, Live Light-Time Radio Ping & Spectrum Lens Lab
  // --------------------------------------------------------------------------
  function _detectCurrentBodyId() {
    const game = _game();
    const g = _G();
    if (g?.phase === 'surface' && game?.surface?.bodyId) return game.surface.bodyId;
    const sel = game?.eveHud?.selected;
    if (sel?.kind === 'world' && sel.id) return sel.id;
    if (sel?.kind === 'sig' && sel.id === 'voyager1') return 'voyager1';
    return null;
  }

  function _renderLabWorldBar() {
    const host = _labEl?.querySelector('#v9-lab-worlds');
    if (!host) return;
    // Scale 3D tab has its own universal multi-object tray & catalog; only Light-Time uses this strip
    const hideBar = _labTab !== 'light';
    host.classList.toggle('hidden', hideBar);
    if (hideBar) return;
    const list = COMPARE_WORLD_ORDER;
    host.innerHTML = list.map(id => {
      const info = _getWorldInfo(id);
      const on = id === _labBodyId;
      return `<button type="button" class="v9-world-chip ${on ? 'on' : ''}" data-lab-world="${id}">` +
        `<span>${info.icon}</span><span>${_esc(info.name)}</span>` +
      `</button>`;
    }).join('');
    const activeChip = host.querySelector('.v9-world-chip.on');
    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
      try { activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch {}
    }
  }

  // --------------------------------------------------------------------------
  // Interactive 3D Universal Size Comparison Sandbox — Pure Math Layer
  // --------------------------------------------------------------------------
  const KM_PER_LY = 9.4607304725808e12;

  function _fmtMetricDiam(km) {
    if (!Number.isFinite(km) || km <= 0) return '0 m';
    if (km < 1e-15) {
      const fm = km * 1e18;
      return `${fm >= 100 ? Math.round(fm).toLocaleString() : fm >= 10 ? fm.toFixed(1) : Number(fm.toFixed(2))} fm`;
    }
    if (km < 1e-12) {
      const pm = km * 1e15;
      return `${pm >= 100 ? Math.round(pm).toLocaleString() : pm >= 10 ? pm.toFixed(1) : Number(pm.toFixed(2))} pm`;
    }
    if (km < 1e-9) {
      const nm = km * 1e12;
      return `${nm >= 100 ? Math.round(nm).toLocaleString() : nm >= 10 ? nm.toFixed(1) : Number(nm.toFixed(2))} nm`;
    }
    if (km < 1e-6) {
      const um = km * 1e9;
      return `${um >= 100 ? Math.round(um).toLocaleString() : um >= 10 ? um.toFixed(1) : Number(um.toFixed(2))} μm`;
    }
    if (km < 1e-3) {
      const mm = km * 1e6;
      return `${mm >= 100 ? Math.round(mm).toLocaleString() : mm >= 10 ? mm.toFixed(1) : Number(mm.toFixed(2))} mm`;
    }
    if (km < 0.01) {
      const m = km * 1000;
      return `${m >= 10 ? m.toFixed(1) : Number(m.toFixed(2))} m`;
    }
    if (km < 1) return `${Math.round(km * 1000).toLocaleString()} m`;
    if (km < 100) return `${Number(km.toFixed(3))} km`;
    if (km < 1e6) return `${Math.round(km).toLocaleString()} km`;
    if (km < 1e9) {
      const m = km / 1e6;
      return `${m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2)}M km`;
    }
    if (km < 1e10) return `${(km / 1e9).toFixed(2)}B km`;
    if (km < 2e13) {
      const au = km / KM_PER_AU;
      return `${au >= 1000 ? Math.round(au).toLocaleString() : au >= 10 ? au.toFixed(1) : au.toFixed(2)} AU`;
    }
    if (km < KM_PER_LY * 1e6) {
      const ly = km / KM_PER_LY;
      return `${ly >= 100 ? Math.round(ly).toLocaleString() : ly >= 10 ? ly.toFixed(1) : ly.toFixed(2)} ly`;
    }
    if (km < KM_PER_LY * 1e9) {
      const mly = km / (KM_PER_LY * 1e6);
      return `${mly >= 100 ? Math.round(mly).toLocaleString() : mly >= 10 ? mly.toFixed(1) : mly.toFixed(2)} Mly`;
    }
    const gly = km / (KM_PER_LY * 1e9);
    return `${gly >= 100 ? Math.round(gly).toLocaleString() : gly >= 10 ? gly.toFixed(1) : gly.toFixed(2)} Gly`;
  }

  function _fmtMultiplier(v) {
    if (!Number.isFinite(v) || v <= 0) return '1×';
    if (v >= 1e12) return `${v.toExponential(2).replace('e+', '×10^')}×`;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B×`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M×`;
    if (v >= 100) return `${Math.round(v).toLocaleString()}×`;
    if (v >= 10) return `${v.toFixed(1)}×`;
    if (v >= 1.005) return `${v.toFixed(2)}×`;
    if (v >= 0.01) return `${v.toFixed(3)}×`;
    return `${v.toExponential(1)}×`;
  }

  function _computeScaleRatios(focusObj, refObj) {
    const f = focusObj || SCALE_CATALOG_MAP.get('earth');
    const r = refObj || SCALE_CATALOG_MAP.get('earth');
    const diamRatio = f.diameterKm / Math.max(1e-30, r.diameterKm);
    const areaRatio = diamRatio * diamRatio;
    const volRatio = diamRatio * diamRatio * diamRatio;
    let headline, subline;
    if (f.id === r.id || Math.abs(diamRatio - 1) < 0.004) {
      headline = `${f.name} is your 1.00× Reference Baseline`;
      subline = `Diameter: ${_fmtMetricDiam(f.diameterKm)} · Tap any other object in 3D to compare`;
    } else if (diamRatio > 1) {
      headline = `${f.name} is ${_fmtMultiplier(diamRatio)} wider and ${_fmtMultiplier(volRatio)} the volume of ${r.name}`;
      subline = `${_fmtMetricDiam(f.diameterKm)} vs ${_fmtMetricDiam(r.diameterKm)} · Surface area ${_fmtMultiplier(areaRatio)}`;
    } else {
      const invD = r.diameterKm / Math.max(1e-30, f.diameterKm);
      const invV = invD * invD * invD;
      headline = `${r.name} is ${_fmtMultiplier(invD)} wider and ${_fmtMultiplier(invV)} the volume of ${f.name}`;
      subline = `${f.name} is ${diamRatio >= 0.01 ? (diamRatio * 100).toFixed(1) + '%' : diamRatio.toExponential(1) + '×'} of ${r.name}’s width (${_fmtMetricDiam(f.diameterKm)} vs ${_fmtMetricDiam(r.diameterKm)})`;
    }
    return { focus: f, ref: r, diamRatio, areaRatio, volRatio, headline, subline };
  }

  function _getObjectOuterRadiusKm(obj) {
    const r = obj.diameterKm * 0.5;
    if (obj.id === 'saturn') return r * 2.45;
    if (obj.id === 'uranus') return r * 1.32;
    if (obj.id === 'sgr_a') return r * 2.95;
    if (obj.meshType === 'comet') return r * 1.35;
    if (obj.meshType === 'galaxy') return r * 1.12;
    return r;
  }

  function _getObjectFloorCenterYKm(obj) {
    const r = obj.diameterKm * 0.5;
    if (obj.id === 'saturn') return r * 1.18; // keeps tilted ring clear of holographic floor
    if (obj.id === 'sgr_a') return r * 1.35;  // keeps warped accretion disk clear of floor
    return r;
  }

  function _computeScaleLayout(ids, layoutMode) {
    const mode = (layoutMode === 'nested' || layoutMode === 'orbit') ? layoutMode : 'lineup';
    const seen = new Set();
    const objs = [];
    for (const id of (ids || [])) {
      if (!seen.has(id) && SCALE_CATALOG_MAP.has(id)) {
        seen.add(id);
        objs.push(SCALE_CATALOG_MAP.get(id));
      }
    }
    if (!objs.length) objs.push(SCALE_CATALOG_MAP.get('earth'));
    // Sort ascending by true metric diameter so scale progression is always crystal clear
    objs.sort((a, b) => a.diameterKm - b.diameterKm);

    const n = objs.length;
    const items = [];
    let ringRadiusKm = 0;

    if (mode === 'nested') {
      for (let i = 0; i < n; i++) {
        const obj = objs[i];
        const r = obj.diameterKm * 0.5;
        const outerR = _getObjectOuterRadiusKm(obj);
        items.push({ obj, xKm: 0, yKm: 0, zKm: 0, radiusKm: r, outerRKm: outerR, angleRad: 0, order: i });
      }
    } else if (mode === 'orbit') {
      if (n === 1) {
        const obj = objs[0];
        const r = obj.diameterKm * 0.5;
        items.push({ obj, xKm: 0, yKm: _getObjectFloorCenterYKm(obj), zKm: 0, radiusKm: r, outerRKm: _getObjectOuterRadiusKm(obj), angleRad: 0, order: 0 });
      } else {
        const outers = objs.map(_getObjectOuterRadiusKm);
        const maxOuter = Math.max(...outers);
        const reqSegs = [];
        let perim = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const req = outers[i] + outers[j] + Math.max(outers[i], outers[j]) * 0.30;
          reqSegs.push(req);
          perim += req;
        }
        ringRadiusKm = Math.max((perim / (2 * Math.PI)) * 1.16, maxOuter * 1.55);
        const dThetas = reqSegs.map(req => (req / Math.max(1e-30, perim)) * Math.PI * 2);
        // Guarantee every chord strictly exceeds outerR_i + outerR_j + clearance (even for n=2 or skewed sizes)
        for (let i = 0; i < n; i++) {
          const chord = 2 * ringRadiusKm * Math.sin(Math.min(Math.PI, dThetas[i]) * 0.5);
          if (chord < reqSegs[i] * 1.03) {
            ringRadiusKm *= (reqSegs[i] * 1.06) / Math.max(1e-30, chord);
          }
        }
        // Also guard all non-adjacent pairs so nothing can ever intersect across the ring
        const thetas = [];
        let acc = -Math.PI * 0.5;
        for (let i = 0; i < n; i++) {
          thetas.push(acc);
          acc += dThetas[i];
        }
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const ang = Math.abs(thetas[j] - thetas[i]);
            const dAng = Math.min(ang, Math.PI * 2 - ang);
            const chord = 2 * ringRadiusKm * Math.sin(dAng * 0.5);
            const minNeed = (outers[i] + outers[j]) * 1.06;
            if (chord < minNeed) {
              ringRadiusKm *= (minNeed * 1.04) / Math.max(1e-30, chord);
            }
          }
        }
        for (let i = 0; i < n; i++) {
          const obj = objs[i];
          const r = obj.diameterKm * 0.5;
          const th = thetas[i];
          items.push({
            obj,
            xKm: ringRadiusKm * Math.cos(th),
            yKm: _getObjectFloorCenterYKm(obj),
            zKm: ringRadiusKm * Math.sin(th),
            radiusKm: r,
            outerRKm: outers[i],
            angleRad: th,
            order: i
          });
        }
      }
    } else {
      // 'lineup': tangent side-by-side resting cleanly on y = 0 floor, zero overlap across 42+ orders of magnitude
      let xCur = 0;
      for (let i = 0; i < n; i++) {
        const obj = objs[i];
        const r = obj.diameterKm * 0.5;
        const outerR = _getObjectOuterRadiusKm(obj);
        if (i > 0) {
          const prev = items[i - 1];
          const gap = Math.max(prev.outerRKm, outerR) * 0.24;
          xCur = prev.xKm + prev.outerRKm + gap + outerR;
        }
        items.push({
          obj,
          xKm: xCur,
          yKm: _getObjectFloorCenterYKm(obj),
          zKm: 0,
          radiusKm: r,
          outerRKm: outerR,
          angleRad: 0,
          order: i
        });
      }
      const leftEdge = items[0].xKm - items[0].outerRKm;
      const rightEdge = items[n - 1].xKm + items[n - 1].outerRKm;
      const midX = (leftEdge + rightEdge) * 0.5;
      for (let i = 0; i < n; i++) items[i].xKm -= midX;
    }

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const it of items) {
      minX = Math.min(minX, it.xKm - it.outerRKm);
      maxX = Math.max(maxX, it.xKm + it.outerRKm);
      minY = Math.min(minY, it.yKm - it.radiusKm);
      maxY = Math.max(maxY, it.yKm + it.radiusKm);
      minZ = Math.min(minZ, it.zKm - it.outerRKm);
      maxZ = Math.max(maxZ, it.zKm + it.outerRKm);
    }
    const spanX = Math.max(1e-30, maxX - minX);
    const spanY = Math.max(1e-30, maxY - minY);
    const spanZ = Math.max(1e-30, maxZ - minZ);
    const centerKm = {
      x: (minX + maxX) * 0.5,
      y: mode === 'nested' ? 0 : (minY + maxY) * 0.5,
      z: (minZ + maxZ) * 0.5
    };

    // Fit scale km/unit so full ensemble fits inside 44° FOV at CAM_DIST=6.4 with comfortable margin
    const halfFovRad = (SCALE3D_FOV_DEG * 0.5) * (Math.PI / 180);
    const visHUnits = 2 * SCALE3D_CAM_DIST * Math.tan(halfFovRad);
    const visWUnits = visHUnits * 1.65; // typical desktop/iPad wide viewport aspect
    const diagSpan = mode === 'orbit' ? Math.max(spanX, spanZ) * 1.15 : spanX;
    const scaleForW = (diagSpan * 1.28) / visWUnits;
    const scaleForH = (spanY * 1.28) / visHUnits;
    const fitScaleKm = Math.max(1e-22, scaleForW, scaleForH);

    return {
      mode,
      items,
      ringRadiusKm,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ, spanX, spanY, spanZ },
      fitCenterKm: centerKm,
      fitScaleKm
    };
  }

  function _computeObjectFocusScaleKm(item) {
    const halfFovRad = (SCALE3D_FOV_DEG * 0.5) * (Math.PI / 180);
    const visHUnits = 2 * SCALE3D_CAM_DIST * Math.tan(halfFovRad);
    const diamSpan = Math.max(item.radiusKm * 2, item.outerRKm * 1.38);
    // Target focused object filling ~54% of viewport height so surrounding scale neighbors stay visible!
    return Math.max(1e-22, diamSpan / (visHUnits * 0.54));
  }

  function _computeNormalizedTransform(posKm, radiusKm, camTargetKm, viewScaleKm, camPosUnits, isNested, out) {
    const sc = Math.max(1e-30, viewScaleKm);
    // 64-bit IEEE-754 double subtraction FIRST -> eliminates Float32 vertex jitter across 10^42x!
    const rawX = (posKm.x - camTargetKm.x) / sc;
    const rawY = (posKm.y - camTargetKm.y) / sc;
    const rawZ = (posKm.z - camTargetKm.z) / sc;
    const rawR = radiusKm / sc;

    const cx = camPosUnits?.x || 0;
    const cy = camPosUnits?.y || 0;
    const cz = camPosUnits?.z || SCALE3D_CAM_DIST;
    const vx = rawX - cx;
    const vy = rawY - cy;
    const vz = rawZ - cz;
    const dist = Math.hypot(vx, vy, vz);

    let sx = rawX, sy = rawY, sz = rawZ, renderR = rawR;
    let compressed = false;
    let insideFade = 1.0;

    if (isNested) {
      if (rawR > 125) {
        renderR = 125;
        compressed = true;
        insideFade = _clamp(1 - (Math.log10(rawR) - Math.log10(125)) / 1.35, 0.04, 1);
      }
    } else if ((dist + rawR > 300 || rawR > 155) && dist > rawR * 1.015) {
      // Conformal Far-Proxy Compression: keeps EXACT on-screen angular size while preventing far-plane clipping & Z-fighting!
      const k = Math.min(1, 235 / (dist + rawR * 0.65));
      sx = cx + vx * k;
      sy = cy + vy * k;
      sz = cz + vz * k;
      renderR = rawR * k;
      compressed = true;
    } else if (rawR > 180) {
      // Camera is right against / inside a gigantic neighbor surface: gently cap radius while keeping surface outside camera
      const k = 180 / rawR;
      sx = cx + vx * k;
      sy = cy + vy * k;
      sz = cz + vz * k;
      renderR = 180;
      compressed = true;
    }

    // Tiny sub-pixel object beacon: fades in smoothly when physical radius < 0.095 scene units
    const beaconAlpha = rawR < 0.095 ? _clamp((0.095 - rawR) / 0.075, 0, 1) : 0;
    const meshVisible = renderR >= 0.0035;
    const hitRadius = Math.max(renderR * 1.08, 0.28);

    if (out) {
      out.sx = sx; out.sy = sy; out.sz = sz; out.renderR = renderR; out.rawR = rawR;
      out.compressed = compressed; out.insideFade = insideFade;
      out.beaconAlpha = beaconAlpha; out.meshVisible = meshVisible; out.hitRadius = hitRadius;
      return out;
    }
    return { sx, sy, sz, renderR, rawR, compressed, insideFade, beaconAlpha, meshVisible, hitRadius };
  }

  function _computeFocusFlight(startTargetKm, startLogScale, destTargetKm, destLogScale, uRaw) {
    const u = _clamp(uRaw, 0, 1);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const logDelta = destLogScale - startLogScale;
    let panU, scaleU;
    if (logDelta < -0.55) {
      // Diving IN across orders of magnitude: center pan FIRST, then zoom straight in so target stays dead center!
      panU = 1 - Math.pow(1 - u, 4);
      scaleU = Math.pow(ease, 1.12);
    } else if (logDelta > 0.55) {
      // Pulling OUT across orders of magnitude: zoom OUT first while gliding smoothly so giants never clip the camera!
      scaleU = 1 - Math.pow(1 - u, 3);
      panU = ease;
    } else {
      panU = ease;
      scaleU = ease;
    }
    return {
      targetKm: {
        x: startTargetKm.x + (destTargetKm.x - startTargetKm.x) * panU,
        y: startTargetKm.y + (destTargetKm.y - startTargetKm.y) * panU,
        z: startTargetKm.z + (destTargetKm.z - startTargetKm.z) * panU
      },
      logScale: startLogScale + logDelta * scaleU
    };
  }

  function _computeScaleBar(viewScaleKm, viewportH, fovDeg = SCALE3D_FOV_DEG, camDist = SCALE3D_CAM_DIST) {
    const h = Math.max(120, viewportH || 400);
    const visHUnits = 2 * camDist * Math.tan((fovDeg * 0.5) * Math.PI / 180);
    const kmPerPx = (visHUnits / h) * Math.max(1e-30, viewScaleKm);
    const targetPx = 112;
    const rawKm = kmPerPx * targetPx;
    const exp = Math.floor(Math.log10(Math.max(1e-30, rawKm)));
    const pow10 = Math.pow(10, exp);
    const norm = rawKm / pow10;
    const step = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
    const niceKm = step * pow10;
    const barPx = _clamp(niceKm / Math.max(1e-35, kmPerPx), 54, 178);

    let refLabel = '';
    if (niceKm < 1e-15) {
      const rP = niceKm / 1.68e-18;
      refLabel = `${rP >= 10 ? Math.round(rP).toLocaleString() : rP.toFixed(1)}× Proton`;
    } else if (niceKm < 1e-10) {
      const rH = niceKm / 1.06e-13;
      refLabel = `${rH >= 10 ? Math.round(rH).toLocaleString() : rH.toFixed(1)}× H Atom`;
    } else if (niceKm < 1e-5) {
      const rRbc = niceKm / 7.5e-9;
      refLabel = `${rRbc >= 10 ? Math.round(rRbc).toLocaleString() : rRbc.toFixed(1)}× Blood Cell`;
    } else if (niceKm < 0.05) {
      refLabel = `${(niceKm / 0.00175).toFixed(niceKm < 0.005 ? 1 : 0)}× Human`;
    } else if (niceKm < 1500) {
      refLabel = `${(niceKm / 8.85).toFixed(niceKm < 20 ? 1 : 0)}× Everest`;
    } else if (niceKm < 450000) {
      const rE = niceKm / 12742;
      refLabel = `${rE >= 10 ? rE.toFixed(1) : rE.toFixed(2)} D⊕`;
    } else if (niceKm < 1e11) {
      const rS = niceKm / 1392700;
      refLabel = `${rS >= 100 ? Math.round(rS).toLocaleString() : rS >= 10 ? rS.toFixed(1) : rS.toFixed(2)} D☉`;
    } else if (niceKm < 5e15) {
      const rO = niceKm / 1.5e13;
      refLabel = `${rO >= 10 ? Math.round(rO).toLocaleString() : rO.toFixed(2)}× Oort Cloud`;
    } else {
      const rM = niceKm / 1.0e18;
      refLabel = `${rM >= 100 ? Math.round(rM).toLocaleString() : rM >= 10 ? rM.toFixed(1) : rM.toFixed(2)}× Milky Way`;
    }
    return { niceKm, barPx, label: _fmtMetricDiam(niceKm), refLabel };
  }

  // --------------------------------------------------------------------------
  // Procedural CanvasTextures & Stylized 3D Mesh Builders (100% build.js THREE whitelist)
  // --------------------------------------------------------------------------
  function _s3dHash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function _createScaleGlowTexture(innerHex, midHex) {
    if (typeof document === 'undefined' || typeof THREE === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, innerHex || '#ffffff');
    g.addColorStop(0.28, midHex || 'rgba(255,190,80,0.85)');
    g.addColorStop(0.62, 'rgba(255,120,30,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function _createScaleRingTexture(isSaturn) {
    if (typeof document === 'undefined' || typeof THREE === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 16;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    for (let x = 0; x < 256; x++) {
      const u = x / 255;
      let a = 0, r = 235, g = 216, b = 175;
      if (isSaturn) {
        if (u < 0.16) { a = 0.22 * (u / 0.16); r = 175; g = 158; b = 132; } // C ring
        else if (u < 0.56) { // Bright dense B ring
          const band = 0.8 + 0.2 * Math.sin(u * 140) * Math.cos(u * 38);
          a = 0.86 * band; r = 242; g = 224; b = 182;
        } else if (u < 0.635) { // Cassini Division dark gap!
          a = 0.06; r = 70; g = 65; b = 60;
        } else if (u < 0.94) { // A ring + subtle Encke gap
          const encke = (u > 0.855 && u < 0.875) ? 0.12 : 1.0;
          const band = 0.78 + 0.22 * Math.sin(u * 185);
          a = 0.68 * band * encke; r = 228; g = 212; b = 176;
        } else {
          a = 0.28 * (1 - (u - 0.94) / 0.06); r = 210; g = 198; b = 170;
        }
      } else {
        // Uranus gossamer icy-cyan ringlets
        const ringlet = Math.pow(Math.abs(Math.sin(u * 42)), 5);
        a = (0.06 + 0.34 * ringlet) * Math.sin(u * Math.PI);
        r = 165; g = 232; b = 244;
      }
      ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
      ctx.fillRect(x, 0, 1, 16);
    }
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function _createScalePlanetTexture(obj, onDisposeTrack) {
    if (typeof document === 'undefined' || typeof THREE === 'undefined') return null;
    const hiRes = obj.texKind === 'earth' || obj.texKind === 'jupiter' || obj.texKind === 'saturn' || obj.texKind === 'mars';
    const w = hiRes ? 512 : 256;
    const h = hiRes ? 256 : 128;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const kind = obj.texKind || obj.id;
    let seed = 17;
    for (let i = 0; i < kind.length; i++) seed = seed * 31 + kind.charCodeAt(i);

    const drawCraters = (count, darkCol, rimCol, maxR) => {
      for (let i = 0; i < count; i++) {
        const cx = _s3dHash(seed + i * 3.1) * w;
        const cy = (0.08 + _s3dHash(seed + i * 7.3) * 0.84) * h;
        const cr = (0.015 + Math.pow(_s3dHash(seed + i * 11.7), 2) * maxR) * h;
        ctx.fillStyle = darkCol;
        ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = Math.max(1, cr * 0.16);
        ctx.beginPath(); ctx.arc(cx - cr * 0.08, cy - cr * 0.08, cr * 0.96, 0, Math.PI * 2); ctx.stroke();
      }
    };

    if (kind === 'earth') {
      // Deep to coastal ocean gradient
      const og = ctx.createLinearGradient(0, 0, 0, h);
      og.addColorStop(0, '#0e3c7a'); og.addColorStop(0.5, '#1664b8'); og.addColorStop(1, '#0d3770');
      ctx.fillStyle = og; ctx.fillRect(0, 0, w, h);
      // Stylized continents (Americas, Eurasia, Africa, Australia)
      const lands = [
        [0.21, 0.34, 0.085, 0.15, '#3b9b57'], [0.27, 0.62, 0.055, 0.16, '#338d4e'],
        [0.54, 0.31, 0.16, 0.13, '#439c58'], [0.53, 0.56, 0.075, 0.17, '#c7a45e'],
        [0.72, 0.36, 0.11, 0.12, '#629d57'], [0.80, 0.68, 0.06, 0.085, '#c9884c']
      ];
      for (const [lx, ly, rx, ry, col] of lands) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(lx * w, ly * h, rx * w, ry * h, 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      // Polar ice caps
      ctx.fillStyle = '#eef8ff';
      ctx.fillRect(0, 0, w, h * 0.085);
      ctx.fillRect(0, h * 0.915, w, h * 0.085);
      // Swirling clouds
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      for (let i = 0; i < 34; i++) {
        const cx = _s3dHash(101 + i * 5.7) * w;
        const cy = (0.12 + _s3dHash(101 + i * 9.3) * 0.76) * h;
        ctx.beginPath();
        ctx.ellipse(cx, cy, (0.04 + _s3dHash(i * 4.1) * 0.08) * w, (0.014 + _s3dHash(i * 2.3) * 0.025) * h, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'jupiter') {
      const bands = ['#c99e74', '#f2dec0', '#b5613b', '#f5e6ce', '#c97c4c', '#ebd4b0', '#9f4e2d', '#e8cfa8', '#b8764c', '#d8bc95'];
      for (let y = 0; y < h; y++) {
        const u = y / h;
        const idx = Math.floor(u * bands.length) % bands.length;
        ctx.fillStyle = bands[idx];
        ctx.fillRect(0, y, w, 1.5);
      }
      // Wavy turbulent cloud festoons
      for (let i = 0; i < 26; i++) {
        const y0 = _s3dHash(seed + i * 4.3) * h;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,226,0.34)' : 'rgba(138,62,32,0.32)';
        ctx.lineWidth = 2 + _s3dHash(i * 6.1) * 4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y0 + Math.sin(x * 0.045 + i) * 3.5;
          if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Iconic Great Red Spot!
      const gx = w * 0.62, gy = h * 0.64;
      ctx.fillStyle = '#cf4a26';
      ctx.beginPath(); ctx.ellipse(gx, gy, w * 0.072, h * 0.074, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f6d6b4'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(gx, gy, w * 0.078, h * 0.082, -0.08, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e86f3e';
      ctx.beginPath(); ctx.ellipse(gx, gy, w * 0.042, h * 0.042, 0, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'saturn') {
      const bands = ['#c8b07a', '#f2e0ae', '#dec48a', '#f7e9c2', '#d2b278', '#edd69d', '#bda16a', '#e8d094'];
      for (let y = 0; y < h; y++) {
        const idx = Math.floor((y / h) * bands.length) % bands.length;
        ctx.fillStyle = bands[idx]; ctx.fillRect(0, y, w, 1.5);
      }
      ctx.fillStyle = 'rgba(148,175,188,0.38)';
      ctx.fillRect(0, 0, w, h * 0.07);
    } else if (kind === 'mars') {
      const mg = ctx.createLinearGradient(0, 0, 0, h);
      mg.addColorStop(0, '#c85b33'); mg.addColorStop(0.5, '#e27042'); mg.addColorStop(1, '#b64825');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
      // Dark basalt regions & Valles Marineris scar
      ctx.fillStyle = 'rgba(98,34,16,0.46)';
      ctx.beginPath(); ctx.ellipse(w * 0.35, h * 0.56, w * 0.14, h * 0.12, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.66, h * 0.44, w * 0.11, h * 0.08, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(72,22,10,0.72)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(w * 0.42, h * 0.52); ctx.lineTo(w * 0.59, h * 0.55); ctx.stroke();
      drawCraters(22, 'rgba(104,36,18,0.28)', 'rgba(255,176,132,0.24)', 0.06);
      // Polar ice caps
      ctx.fillStyle = '#f5f8ff';
      ctx.fillRect(0, 0, w, h * 0.075);
      ctx.fillRect(0, h * 0.935, w, h * 0.065);
    } else if (kind === 'venus') {
      const vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, '#d8aa58'); vg.addColorStop(0.5, '#f4d993'); vg.addColorStop(1, '#c99342');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,205,0.34)' : 'rgba(176,118,38,0.26)';
        ctx.lineWidth = 4;
        const y0 = (i / 20) * h;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y0 + Math.sin(x * 0.03 + i) * 6;
          if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    } else if (kind === 'neptune') {
      const ng = ctx.createLinearGradient(0, 0, 0, h);
      ng.addColorStop(0, '#2249c9'); ng.addColorStop(0.5, '#3b73ff'); ng.addColorStop(1, '#1d3da8');
      ctx.fillStyle = ng; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(16,32,96,0.58)';
      ctx.beginPath(); ctx.ellipse(w * 0.48, h * 0.58, w * 0.07, h * 0.065, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(195,232,255,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const y = (0.18 + i * 0.078) * h;
        ctx.beginPath(); ctx.moveTo(w * 0.15, y); ctx.lineTo(w * 0.85, y + 2); ctx.stroke();
      }
    } else if (kind === 'uranus') {
      const ug = ctx.createLinearGradient(0, 0, 0, h);
      ug.addColorStop(0, '#a8f4fa'); ug.addColorStop(0.5, '#76dce8'); ug.addColorStop(1, '#58becf');
      ctx.fillStyle = ug; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(232,253,255,0.24)';
      ctx.fillRect(0, h * 0.25, w, h * 0.14);
    } else if (kind === 'europa') {
      ctx.fillStyle = '#e7f1fa'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(200,170,145,0.22)';
      ctx.fillRect(0, h * 0.2, w, h * 0.6);
      // Iconic reddish-brown lineae ice cracks!
      for (let i = 0; i < 36; i++) {
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(166,94,58,0.68)' : 'rgba(148,108,82,0.45)';
        ctx.lineWidth = 1 + _s3dHash(seed + i) * 1.4;
        ctx.beginPath();
        ctx.moveTo(_s3dHash(seed + i * 3) * w, _s3dHash(seed + i * 5) * h);
        ctx.lineTo(_s3dHash(seed + i * 7 + 1) * w, _s3dHash(seed + i * 9 + 2) * h);
        ctx.stroke();
      }
    } else if (kind === 'io') {
      ctx.fillStyle = '#f2da58'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 28; i++) {
        const cx = _s3dHash(seed + i * 4.1) * w;
        const cy = _s3dHash(seed + i * 7.9) * h;
        const r = 4 + _s3dHash(seed + i * 2.3) * 12;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(218,104,28,0.52)' : 'rgba(195,180,45,0.48)';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d1c12';
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'pluto') {
      ctx.fillStyle = '#d9bfa9'; ctx.fillRect(0, 0, w, h);
      // Dark reddish Cthulhu Macula equatorial band
      ctx.fillStyle = 'rgba(104,48,34,0.72)';
      ctx.beginPath(); ctx.ellipse(w * 0.34, h * 0.56, w * 0.22, h * 0.14, 0.08, 0, Math.PI * 2); ctx.fill();
      // Bright Tombaugh Regio nitrogen heart!
      const hx = w * 0.62, hy = h * 0.50;
      ctx.fillStyle = '#f6ece0';
      ctx.beginPath(); ctx.ellipse(hx - w * 0.04, hy, w * 0.055, h * 0.12, -0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + w * 0.035, hy + h * 0.02, w * 0.052, h * 0.11, 0.24, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'titan') {
      const tg = ctx.createLinearGradient(0, 0, 0, h);
      tg.addColorStop(0, '#c98830'); tg.addColorStop(0.5, '#eeb456'); tg.addColorStop(1, '#b87624');
      ctx.fillStyle = tg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(130,78,24,0.22)';
      ctx.fillRect(0, h * 0.44, w, h * 0.14);
    } else if (kind === 'enceladus') {
      ctx.fillStyle = '#eef8ff'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(92,190,245,0.72)'; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(w * (0.28 + i * 0.08), h * 0.78);
        ctx.lineTo(w * (0.44 + i * 0.08), h * 0.92);
        ctx.stroke();
      }
      drawCraters(14, 'rgba(182,208,228,0.34)', 'rgba(255,255,255,0.55)', 0.05);
    } else {
      // Moon, Mercury, Ceres, Ganymede, Miranda — detailed cratered regolith
      ctx.fillStyle = obj.color || '#c5cbd4';
      ctx.fillRect(0, 0, w, h);
      if (kind === 'moon' || kind === 'ganymede') {
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = 'rgba(64,68,78,0.36)';
          ctx.beginPath();
          ctx.ellipse(_s3dHash(seed + i * 5) * w, (0.2 + _s3dHash(seed + i * 8) * 0.6) * h, w * 0.11, h * 0.14, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawCraters(42, 'rgba(54,56,64,0.34)', 'rgba(245,248,255,0.35)', 0.085);
      if (kind === 'ceres') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(w * 0.54, h * 0.46, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    // Bonus upgrade: if real NASA Blue Marble 2K data URL is embedded, paint it smoothly onto Earth!
    if (kind === 'earth' && typeof window !== 'undefined' && window.EARTH_TEX_DAY && typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        try {
          if (!tex || tex._s3dDisposed) return;
          ctx.drawImage(img, 0, 0, w, h);
          tex.needsUpdate = true;
        } catch {}
      };
      img.src = window.EARTH_TEX_DAY;
    }
    if (typeof onDisposeTrack === 'function') onDisposeTrack(tex);
    return tex;
  }

  function _createPlanetShaderMaterial(tex, obj) {
    const rim = new THREE.Color(obj.id === 'earth' ? '#58c8ff' : obj.id === 'mars' ? '#ff9468' : obj.color || '#8cd4ff');
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uSunDir: { value: new THREE.Vector3(0.68, 0.52, 0.52).normalize() },
        uRimColor: { value: rim },
        uOpacity: { value: 1.0 },
        uHolo: { value: 0.0 },
        uSelected: { value: 0.0 }
      },
      vertexShader:
        'varying vec2 vUv;' +
        'varying vec3 vNormal;' +
        'varying vec3 vWorldPos;' +
        'void main() {' +
          'vUv = uv;' +
          'vNormal = normalize(mat3(modelMatrix) * normal);' +
          'vec4 wp = modelMatrix * vec4(position, 1.0);' +
          'vWorldPos = wp.xyz;' +
          'gl_Position = projectionMatrix * viewMatrix * wp;' +
        '}',
      fragmentShader:
        'uniform sampler2D uMap;' +
        'uniform vec3 uSunDir;' +
        'uniform vec3 uRimColor;' +
        'uniform float uOpacity;' +
        'uniform float uHolo;' +
        'uniform float uSelected;' +
        'varying vec2 vUv;' +
        'varying vec3 vNormal;' +
        'varying vec3 vWorldPos;' +
        'void main() {' +
          'vec3 N = normalize(vNormal);' +
          'vec3 V = normalize(cameraPosition - vWorldPos);' +
          'vec3 texCol = texture2D(uMap, vUv).rgb;' +
          'float ndl = max(dot(N, uSunDir), 0.0);' +
          'float wrap = 0.24 + 0.86 * pow(ndl, 0.85);' +
          'vec3 H = normalize(uSunDir + V);' +
          'float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.16;' +
          'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);' +
          'vec3 col = texCol * wrap + vec3(spec) + uRimColor * fres * (0.34 + 0.52 * uSelected);' +
          'if (uHolo > 0.01) {' +
            'float latLine = smoothstep(0.94, 0.99, abs(sin(vUv.y * 37.699)));' +
            'float eqLine = smoothstep(0.992, 0.999, 1.0 - abs(vUv.y - 0.5) * 2.0);' +
            'col = mix(col, uRimColor * 1.18 + vec3(0.18), 0.35 * uHolo + fres * 0.55 * uHolo);' +
            'col += uRimColor * (latLine * 0.26 + eqLine * 0.65) * uHolo;' +
          '}' +
          'float alpha = uOpacity * (uHolo > 0.01 ? clamp(0.32 + fres * 0.95, 0.16, 0.92) : 1.0);' +
          'gl_FragColor = vec4(col, alpha);' +
        '}',
      transparent: false,
      depthWrite: true
    });
  }

  function _createStarShaderMaterial(obj) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color(obj.starCore || '#fff6d6') },
        uStarColor: { value: new THREE.Color(obj.starColor || obj.color || '#ffb224') },
        uEdgeColor: { value: new THREE.Color(obj.starCorona || '#ff5500') },
        uOpacity: { value: 1.0 },
        uHolo: { value: 0.0 }
      },
      vertexShader:
        'varying vec3 vObjPos;' +
        'varying vec3 vNormal;' +
        'varying vec3 vWorldPos;' +
        'void main() {' +
          'vObjPos = normalize(position);' +
          'vNormal = normalize(mat3(modelMatrix) * normal);' +
          'vec4 wp = modelMatrix * vec4(position, 1.0);' +
          'vWorldPos = wp.xyz;' +
          'gl_Position = projectionMatrix * viewMatrix * wp;' +
        '}',
      fragmentShader:
        'uniform float uTime;' +
        'uniform vec3 uCoreColor;' +
        'uniform vec3 uStarColor;' +
        'uniform vec3 uEdgeColor;' +
        'uniform float uOpacity;' +
        'uniform float uHolo;' +
        'varying vec3 vObjPos;' +
        'varying vec3 vNormal;' +
        'varying vec3 vWorldPos;' +
        'float plasma(vec3 p, float t) {' +
          'float a = sin(p.x * 7.5 + t * 0.8) * cos(p.y * 7.2 - t * 0.6) * sin(p.z * 7.8 + t * 0.5);' +
          'float b = sin(p.x * 15.0 - t * 1.1 + a * 2.2) * cos(p.y * 14.5 + t * 0.9) * cos(p.z * 16.0 - t * 0.7);' +
          'float c = sin((p.x + p.y - p.z) * 24.0 + b * 2.5 + t * 1.4);' +
          'return 0.5 + 0.28 * a + 0.16 * b + 0.08 * c;' +
        '}' +
        'void main() {' +
          'vec3 N = normalize(vNormal);' +
          'vec3 V = normalize(cameraPosition - vWorldPos);' +
          'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.1);' +
          'float n = plasma(vObjPos, uTime);' +
          'vec3 col = mix(uEdgeColor, uStarColor, smoothstep(0.18, 0.62, n));' +
          'col = mix(col, uCoreColor, smoothstep(0.58, 0.92, n));' +
          'col += uEdgeColor * fres * 0.68;' +
          'float alpha = uOpacity * (uHolo > 0.01 ? clamp(0.28 + fres * 0.9, 0.14, 0.88) : 1.0);' +
          'gl_FragColor = vec4(col, alpha);' +
        '}',
      transparent: false,
      depthWrite: true
    });
  }

  function _createBlackHoleAccretionMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 }
      },
      vertexShader:
        'varying vec2 vLocal;' +
        'void main() {' +
          'vLocal = position.xy;' +
          'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);' +
        '}',
      fragmentShader:
        'uniform float uTime;' +
        'uniform float uOpacity;' +
        'varying vec2 vLocal;' +
        'void main() {' +
          'float r = length(vLocal);' +
          'float ang = atan(vLocal.y, vLocal.x);' +
          'float u = clamp((r - 1.24) / 2.35, 0.0, 1.0);' +
          'float swirl = 0.55 + 0.45 * sin(ang * 4.0 + r * 7.5 - uTime * 2.8);' +
          'float swirl2 = 0.6 + 0.4 * cos(ang * 7.0 - r * 11.0 - uTime * 3.9);' +
          'float doppler = 0.72 + 0.46 * cos(ang - 0.75);' +
          'float edge = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.58, 1.0, u));' +
          'vec3 innerCol = vec3(1.0, 0.94, 0.76);' +
          'vec3 midCol = vec3(1.0, 0.54, 0.16);' +
          'vec3 outCol = vec3(0.75, 0.16, 0.04);' +
          'vec3 col = mix(innerCol, midCol, smoothstep(0.0, 0.45, u));' +
          'col = mix(col, outCol, smoothstep(0.45, 0.95, u));' +
          'col *= (0.7 + 0.65 * swirl * swirl2) * doppler;' +
          'gl_FragColor = vec4(col, edge * 0.92 * uOpacity);' +
        '}',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
  }

  function _createHoloGridMesh() {
    const geo = new THREE.PlaneGeometry(110, 110, 1, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uStep1: { value: 1.0 },
        uStep2: { value: 10.0 },
        uOffX: { value: 0.0 },
        uOffZ: { value: 0.0 },
        uBlend: { value: 0.0 },
        uOpacity: { value: 0.85 }
      },
      vertexShader:
        'varying vec2 vPlane;' +
        'void main() {' +
          'vPlane = position.xy;' +
          'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);' +
        '}',
      fragmentShader:
        'uniform float uStep1;' +
        'uniform float uStep2;' +
        'uniform float uOffX;' +
        'uniform float uOffZ;' +
        'uniform float uBlend;' +
        'uniform float uOpacity;' +
        'varying vec2 vPlane;' +
        'float gridLine(vec2 coord, float stepSz, float widthPx) {' +
          'vec2 p = abs(fract(coord / stepSz + 0.5) - 0.5) * stepSz;' +
          'float d = min(p.x, p.y);' +
          'return 1.0 - smoothstep(widthPx * 0.45, widthPx, d);' +
        '}' +
        'void main() {' +
          'vec2 w = vec2(vPlane.x + uOffX, -vPlane.y + uOffZ);' +
          'float rad = length(vPlane);' +
          'float fade = exp(-rad * rad * 0.0028) * (1.0 - smoothstep(32.0, 52.0, rad));' +
          'float lw = max(0.015, rad * 0.0042);' +
          'float g1 = gridLine(w, max(0.05, uStep1), lw) * (1.0 - uBlend) * 0.34;' +
          'float g2 = gridLine(w, max(0.5, uStep2), lw * 1.45) * (0.48 + 0.25 * uBlend);' +
          'float axis = (1.0 - smoothstep(lw * 0.8, lw * 2.1, abs(w.y))) * 0.45;' +
          'float a = clamp(max(max(g1, g2), axis) * fade * uOpacity, 0.0, 0.85);' +
          'vec3 col = mix(vec3(0.28, 0.72, 0.96), vec3(0.48, 0.92, 1.0), clamp(g2 + axis, 0.0, 1.0));' +
          'if (a < 0.004) discard;' +
          'gl_FragColor = vec4(col, a);' +
        '}',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.renderOrder = -2;
    return mesh;
  }

  function _createScaleStarfield() {
    const count = 650;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [
      [0.82, 0.92, 1.0], [1.0, 0.95, 0.84], [0.68, 0.85, 1.0], [1.0, 0.86, 0.72]
    ];
    for (let i = 0; i < count; i++) {
      const u = _s3dHash(i * 13.7 + 1.1);
      const v = _s3dHash(i * 29.3 + 4.7);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 390 + _s3dHash(i * 5.9) * 45;
      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const p = palette[i % palette.length];
      const br = 0.45 + 0.55 * _s3dHash(i * 19.1);
      col[i * 3] = p[0] * br; col[i * 3 + 1] = p[1] * br; col[i * 3 + 2] = p[2] * br;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.1,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = -5;
    return pts;
  }

  function _getSharedPaletteMat(shared, key, colorHex, isBasic) {
    if (!shared.paletteMats) shared.paletteMats = new Map();
    if (shared.paletteMats.has(key)) return shared.paletteMats.get(key);
    const mat = isBasic
      ? new THREE.MeshBasicMaterial({ color: colorHex })
      : new THREE.MeshToonMaterial({ color: colorHex });
    shared.paletteMats.set(key, mat);
    if (shared.sharedMats) shared.sharedMats.add(mat);
    return mat;
  }

  function _buildStylizedObjectGroup(obj, shared) {
    const grp = new THREE.Group();
    const mat = (k, hex, basic) => _getSharedPaletteMat(shared, k, hex, !!basic);

    if (obj.meshType === 'astronaut') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mGold = mat('gold', 0xf6c94c), mCyan = mat('cyan', 0x6ee7ff, true), mDark = mat('dark', 0x2c384b);
      // Normalized total height = 2.0 units (boots at y=-1.0, helmet crown at y=+1.0)
      const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.54, 4, 8), mWhite);
      legL.position.set(-0.17, -0.58, 0); grp.add(legL);
      const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.54, 4, 8), mWhite);
      legR.position.set(0.17, -0.58, 0); grp.add(legR);
      const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), mDark);
      bootL.position.set(-0.17, -0.93, 0.05); grp.add(bootL);
      const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), mDark);
      bootR.position.set(0.17, -0.93, 0.05); grp.add(bootR);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.34), mWhite);
      torso.position.set(0, 0.04, 0); grp.add(torso);
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.08), mCyan);
      chest.position.set(0, 0.08, 0.19); grp.add(chest);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), mSilver);
      pack.position.set(0, 0.08, -0.25); grp.add(pack);
      const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.46, 4, 8), mWhite);
      armL.position.set(-0.39, 0.02, 0.04); armL.rotation.z = 0.22; grp.add(armL);
      const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.46, 4, 8), mWhite);
      armR.position.set(0.39, 0.10, 0.08); armR.rotation.z = -0.35; grp.add(armR);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), mWhite);
      helm.position.set(0, 0.68, 0); grp.add(helm);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mGold);
      visor.position.set(0, 0.68, 0.11); visor.scale.set(0.95, 0.78, 0.72); grp.add(visor);
    } else if (obj.meshType === 'rover') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mGold = mat('gold', 0xf6c94c), mCyan = mat('cyan', 0x6ee7ff, true), mDark = mat('dark', 0x2c384b);
      // Hover-Rover normalized span ~2.0 units
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.44, 0.96), mGold);
      hull.position.set(0, -0.22, 0); grp.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.74), mWhite);
      deck.position.set(-0.08, 0.08, 0); grp.add(deck);
      for (const [px, pz] of [[-0.64, 0.56], [0.64, 0.56], [-0.64, -0.56], [0.64, -0.56]]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.24, 12), mDark);
        pod.position.set(px, -0.56, pz); grp.add(pod);
        const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.10, 12), mCyan);
        glow.position.set(px, -0.71, pz); grp.add(glow);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.66, 8), mSilver);
      mast.position.set(0.45, 0.34, 0); grp.add(mast);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.34), mWhite);
      head.position.set(0.46, 0.68, 0); grp.add(head);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 16), mWhite);
      dish.position.set(-0.48, 0.42, 0); dish.rotation.z = 0.5; grp.add(dish);
    } else if (obj.meshType === 'voyager') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mGold = mat('gold', 0xf6c94c), mCyan = mat('cyan', 0x6ee7ff, true), mDark = mat('dark', 0x2c384b);
      // Voyager 1: 13 m span defined by long magnetometer boom + iconic 3.7 m parabolic HGA dish
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.14, 24), mWhite);
      dish.position.set(-0.46, 0.16, 0); dish.rotation.z = -Math.PI * 0.5; grp.add(dish);
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.18, 10), mGold);
      bus.position.set(-0.32, 0.16, 0); bus.rotation.z = Math.PI * 0.5; grp.add(bus);
      const magBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 1.52, 8), mSilver);
      magBoom.position.set(0.24, 0.16, 0); magBoom.rotation.z = Math.PI * 0.5; grp.add(magBoom);
      const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.56, 8), mDark);
      rtg.position.set(-0.28, -0.20, 0.20); rtg.rotation.x = 0.65; grp.add(rtg);
      const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 6), mCyan);
      ant1.position.set(-0.26, 0.48, 0.36); ant1.rotation.set(0.85, 0, -0.35); grp.add(ant1);
      const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 6), mCyan);
      ant2.position.set(-0.26, 0.48, -0.36); ant2.rotation.set(-0.85, 0, -0.35); grp.add(ant2);
    } else if (obj.meshType === 'jwst') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mGold = mat('gold', 0xf6c94c), mDark = mat('dark', 0x2c384b);
      // JWST: 5-layer Kapton diamond sunshield + iconic gold hexagonal honeycomb mirror!
      const shieldGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.04, 4);
      for (let i = 0; i < 3; i++) {
        const sh = new THREE.Mesh(shieldGeo, i === 0 ? mSilver : mWhite);
        sh.scale.set(1.0 - i * 0.04, 1, 0.64 - i * 0.03);
        sh.position.set(0, -0.22 + i * 0.075, 0);
        grp.add(sh);
      }
      // 7-cell gold hexagonal mirror honeycomb
      const hexGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 6);
      const coords = [[0, 0]];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        coords.push([Math.cos(a) * 0.25, Math.sin(a) * 0.25]);
      }
      for (const [hx, hy] of coords) {
        const seg = new THREE.Mesh(hexGeo, mGold);
        seg.rotation.z = Math.PI * 0.5;
        seg.position.set(-0.14, 0.32 + hy, hx);
        grp.add(seg);
      }
      const sec = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mDark);
      sec.position.set(0.44, 0.32, 0); grp.add(sec);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 6), mDark);
      strut.position.set(0.16, 0.32, 0); strut.rotation.z = Math.PI * 0.5; grp.add(strut);
    } else if (obj.meshType === 'frigate') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mCyan = mat('cyan', 0x6ee7ff, true), mDark = mat('dark', 0x2c384b);
      // 30 m Starship Frigate
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.85, 8), mWhite);
      hull.rotation.z = -Math.PI * 0.5; grp.add(hull);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 1.48), mSilver);
      wing.position.set(-0.28, -0.02, 0); grp.add(wing);
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), mCyan);
      cockpit.position.set(0.26, 0.18, 0); grp.add(cockpit);
      for (const z of [-0.52, 0.52]) {
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.72, 10), mDark);
        nac.rotation.z = Math.PI * 0.5; nac.position.set(-0.44, 0.02, z); grp.add(nac);
        const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), mCyan);
        exh.rotation.z = Math.PI * 0.5; exh.position.set(-0.82, 0.02, z); grp.add(exh);
      }
    } else if (obj.meshType === 'iss') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce);
      const mGold = mat('gold', 0xf6c94c), mBlue = mat('blue', 0x2a69d8);
      // ISS 109 m truss + pressurized hab modules + 8 golden-blue solar array wings
      const truss = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.09, 0.09), mSilver);
      grp.add(truss);
      const hab = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.86, 12), mWhite);
      hab.rotation.x = Math.PI * 0.5; grp.add(hab);
      const node = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), mWhite);
      grp.add(node);
      const wingGeo = new THREE.BoxGeometry(0.15, 0.02, 0.62);
      const trimGeo = new THREE.BoxGeometry(0.03, 0.025, 0.62);
      for (const wx of [-0.84, -0.62, 0.62, 0.84]) {
        for (const wz of [-0.42, 0.42]) {
          const panel = new THREE.Mesh(wingGeo, mBlue);
          panel.position.set(wx, 0, wz); grp.add(panel);
          const trim = new THREE.Mesh(trimGeo, mGold);
          trim.position.set(wx, 0, wz); grp.add(trim);
        }
      }
    } else if (obj.meshType === 'tower') {
      const mWhite = mat('white', 0xeef5ff), mSilver = mat('silver', 0x9cb4ce), mCyan = mat('cyan', 0x6ee7ff, true);
      // Burj Khalifa: iconic stepped Y-plan skyscraper rising from y=-1.0 to y=+1.0
      const tiers = [
        [0.40, 0.36, -0.82], [0.31, 0.38, -0.45], [0.22, 0.38, -0.07],
        [0.14, 0.38, 0.31], [0.075, 0.30, 0.65], [0.018, 0.22, 0.89]
      ];
      for (const [rad, ht, cy] of tiers) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad, ht, 6), mSilver);
        m.position.set(0, cy, 0); grp.add(m);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.9, ht * 0.92, rad * 0.42), mWhite);
        wing.position.set(0, cy, 0); grp.add(wing);
      }
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mCyan);
      tip.position.set(0, 0.99, 0); grp.add(tip);
    } else if (obj.meshType === 'mountain') {
      const mSnow = mat('snow', 0xedf6ff), mRock = mat('rock', 0x5d6e82);
      // Mt. Everest: sculpted multi-ridge granite massif + snow-capped peak (y=-1.0 to y=+1.0)
      const peak = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.98, 5), mRock);
      peak.position.set(0, -0.01, 0); grp.add(peak);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.90, 5), mSnow);
      cap.position.set(0, 0.54, 0); grp.add(cap);
      const ridge1 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.25, 4), mRock);
      ridge1.position.set(-0.46, -0.37, 0.24); grp.add(ridge1);
      const ridge2 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 4), mRock);
      ridge2.position.set(0.48, -0.42, -0.22); grp.add(ridge2);
    } else if (obj.meshType === 'asteroid' || obj.meshType === 'comet') {
      // Sculpted potato-like asteroid / comet nucleus
      const geo = new THREE.DodecahedronGeometry(1.0, 2);
      const pos = geo.attributes.position;
      let seed = obj.id === 'phobos' ? 37 : obj.id === 'halley' ? 73 : 19;
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const len = Math.hypot(vx, vy, vz) || 1;
        const nx = vx / len, ny = vy / len, nz = vz / len;
        let disp = 0.88 + 0.14 * Math.sin(nx * 4.3 + seed) * Math.cos(ny * 3.7) + 0.08 * Math.cos(nz * 6.1 - seed);
        if (obj.id === 'halley') disp *= (1.16 - 0.24 * Math.abs(ny)); // peanut nucleus
        if (obj.id === 'phobos') {
          const stickney = Math.hypot(nx - 0.65, ny - 0.15, nz - 0.45);
          if (stickney < 0.45) disp -= (0.45 - stickney) * 0.42; // Stickney Crater dent!
        }
        pos.setXYZ(i, nx * disp * (obj.id === 'halley' ? 1.12 : 1.05), ny * disp * 0.84, nz * disp * 0.90);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshToonMaterial({ color: new THREE.Color(obj.color || '#b5a290') });
      grp.add(new THREE.Mesh(geo, mat));
      if (obj.meshType === 'comet') {
        const comaTex = _createScaleGlowTexture('#ffffff', 'rgba(110,220,255,0.75)');
        if (comaTex && shared?.extraTextures) shared.extraTextures.push(comaTex);
        const coma = new THREE.Sprite(new THREE.SpriteMaterial({
          map: comaTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        coma.scale.set(3.2, 3.2, 1);
        grp.add(coma);
        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 3.4, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x6ecbff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
        );
        tail.rotation.z = -Math.PI * 0.42;
        tail.position.set(1.75, 0.35, -0.2);
        grp.add(tail);
      }
    } else if (obj.meshType === 'proton') {
      // Glowing quantum probability sphere + 3 spinning quarks + gluon flux tubes
      const shellMat = new THREE.ShaderMaterial({
        uniforms: {
          uColA: { value: new THREE.Color('#ff6ec7') },
          uColB: { value: new THREE.Color('#6ee7ff') },
          uOpacity: { value: 0.85 }
        },
        vertexShader:
          'varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() { vNormal = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader:
          'uniform vec3 uColA; uniform vec3 uColB; uniform float uOpacity; varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() {' +
            'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
            'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.1);' +
            'vec3 col = mix(uColA, uColB, fres);' +
            'gl_FragColor = vec4(col, (0.14 + fres * 0.72) * uOpacity);' +
          '}',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      grp.add(new THREE.Mesh(shared.unitSphereGeo, shellMat));
      const mUp = mat('quark_up', 0x6ee7ff, true);
      const mDown = mat('quark_down', 0xffd166, true);
      const mGluon = mat('gluon', 0xff70c8, true);
      const qGeo = new THREE.SphereGeometry(0.24, 14, 10);
      const qPos = [[-0.38, 0.24, 0.14], [0.38, 0.22, -0.14], [0.0, -0.36, 0.06]];
      for (let i = 0; i < 3; i++) {
        const q = new THREE.Mesh(qGeo, i < 2 ? mUp : mDown);
        q.position.set(qPos[i][0], qPos[i][1], qPos[i][2]);
        grp.add(q);
      }
      const pairs = [[0, 1], [1, 2], [2, 0]];
      const upAxis = new THREE.Vector3(0, 1, 0);
      for (const [ia, ib] of pairs) {
        const a = new THREE.Vector3(qPos[ia][0], qPos[ia][1], qPos[ia][2]);
        const b = new THREE.Vector3(qPos[ib][0], qPos[ib][1], qPos[ib][2]);
        const dir = b.clone().sub(a);
        const len = dir.length();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, len, 8), mGluon);
        tube.position.copy(a).addScaledVector(dir, 0.5);
        tube.quaternion.setFromUnitVectors(upAxis, dir.normalize());
        grp.add(tube);
      }
    } else if (obj.meshType === 'atom') {
      // Hydrogen atom: luminous 1s probability cloud + tilted Bohr orbital rings + orbiting electron
      const cloudMat = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0.9 } },
        vertexShader:
          'varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() { vNormal = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader:
          'uniform float uOpacity; varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() {' +
            'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
            'float ndv = max(dot(N, V), 0.0);' +
            'float core = pow(ndv, 2.4) * 0.42;' +
            'float rim = pow(1.0 - ndv, 2.5) * 0.65;' +
            'vec3 col = vec3(0.45, 0.88, 1.0) * rim + vec3(0.58, 0.46, 1.0) * core;' +
            'gl_FragColor = vec4(col, clamp((core + rim) * uOpacity, 0.0, 0.88));' +
          '}',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      grp.add(new THREE.Mesh(shared.unitSphereGeo, cloudMat));
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat('atom_nuc', 0xff6ec7, true));
      grp.add(nuc);
      const orbMat = new THREE.MeshBasicMaterial({ color: 0x7ef0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      const orb1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.018, 8, 48), orbMat);
      orb1.rotation.set(1.15, 0.35, 0);
      grp.add(orb1);
      const orb2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.015, 8, 48), orbMat);
      orb2.rotation.set(-0.85, 0.72, 0.4);
      grp.add(orb2);
      const ePivot = new THREE.Group();
      ePivot.rotation.set(1.15, 0.35, 0);
      const electron = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mat('cyan', 0x6ee7ff, true));
      electron.position.set(0.92, 0, 0);
      ePivot.add(electron);
      grp.add(ePivot);
      grp.userData.animPivot = ePivot;
    } else if (obj.meshType === 'dna') {
      // Glowing Double-Helix DNA: twin twisted backbones + color-coded A-T / G-C base-pair rungs
      const mStrandA = mat('dna_a', 0x64f5d2, true);
      const mStrandB = mat('dna_b', 0xff70c8, true);
      const mGold = mat('gold', 0xf6c94c);
      const mCyan = mat('cyan', 0x6ee7ff, true);
      const mEmerald = mat('dna_em', 0x68f0b8);
      const mCoral = mat('dna_co', 0xff8c66);
      const beadGeo = new THREE.SphereGeometry(0.095, 10, 8);
      const rungGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.54, 8);
      const steps = 13;
      const rad = 0.56;
      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        const y = -0.92 + u * 1.84;
        const ang = u * Math.PI * 2.5;
        const x1 = Math.cos(ang) * rad, z1 = Math.sin(ang) * rad;
        const b1 = new THREE.Mesh(beadGeo, mStrandA);
        b1.position.set(x1, y, z1); grp.add(b1);
        const b2 = new THREE.Mesh(beadGeo, mStrandB);
        b2.position.set(-x1, y, -z1); grp.add(b2);
        const halfA = new THREE.Mesh(rungGeo, i % 2 === 0 ? mGold : mEmerald);
        halfA.position.set(x1 * 0.5, y, z1 * 0.5);
        halfA.rotation.z = Math.PI * 0.5;
        halfA.rotation.y = -ang;
        grp.add(halfA);
        const halfB = new THREE.Mesh(rungGeo, i % 2 === 0 ? mCyan : mCoral);
        halfB.position.set(-x1 * 0.5, y, -z1 * 0.5);
        halfB.rotation.z = Math.PI * 0.5;
        halfB.rotation.y = -ang;
        grp.add(halfB);
      }
    } else if (obj.meshType === 'bloodcell') {
      // Authentic biconcave erythrocyte disc built via LatheGeometry + crimson Fresnel rim shader
      const pts = [];
      const segs = 16;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const r = Math.sin(t * Math.PI);
        const sgn = t <= 0.5 ? 1 : -1;
        const r2 = r * r;
        const y = sgn * (0.14 + 0.34 * r2 - 0.24 * r2 * r2) * Math.sqrt(Math.max(0.001, 1 - 0.12 * r2));
        pts.push(new THREE.Vector2(Math.max(0.004, r * 0.98), y));
      }
      const rbcGeo = new THREE.LatheGeometry(pts, 32);
      rbcGeo.computeVertexNormals();
      const rbcMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.65, 0.55, 0.52).normalize() },
          uOpacity: { value: 1.0 }
        },
        vertexShader:
          'varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() { vNormal = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader:
          'uniform vec3 uSunDir; uniform float uOpacity; varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() {' +
            'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
            'float ndl = max(dot(N, uSunDir), 0.0);' +
            'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);' +
            'vec3 base = vec3(0.66, 0.07, 0.12);' +
            'vec3 lit = vec3(0.95, 0.22, 0.26);' +
            'vec3 col = mix(base, lit, 0.28 + 0.72 * ndl) + vec3(1.0, 0.56, 0.62) * fres * 0.45;' +
            'gl_FragColor = vec4(col, uOpacity);' +
          '}',
        transparent: false
      });
      const rbcMesh = new THREE.Mesh(rbcGeo, rbcMat);
      rbcMesh.rotation.set(0.48, 0.2, 0.25);
      grp.add(rbcMesh);
    } else if (obj.meshType === 'human') {
      // Stylized 1.75 m human explorer silhouette (normalized y = -1.0 to +1.0)
      const mBody = mat('human_body', 0x9cd8ff);
      const mAccent = mat('cyan', 0x6ee7ff, true);
      const mSuit = mat('human_suit', 0x3b6ea5);
      const legGeo = new THREE.CapsuleGeometry(0.10, 0.62, 4, 8);
      const legL = new THREE.Mesh(legGeo, mSuit); legL.position.set(-0.14, -0.58, 0); grp.add(legL);
      const legR = new THREE.Mesh(legGeo, mSuit); legR.position.set(0.14, -0.58, 0); grp.add(legR);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.44, 4, 10), mBody);
      torso.position.set(0, 0.14, 0); grp.add(torso);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.08, 12), mAccent);
      belt.position.set(0, -0.14, 0); grp.add(belt);
      const armGeo = new THREE.CapsuleGeometry(0.075, 0.48, 4, 8);
      const armL = new THREE.Mesh(armGeo, mBody); armL.position.set(-0.31, 0.08, 0); armL.rotation.z = 0.16; grp.add(armL);
      const armR = new THREE.Mesh(armGeo, mBody); armR.position.set(0.31, 0.08, 0); armR.rotation.z = -0.16; grp.add(armR);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), mBody);
      head.position.set(0, 0.78, 0); grp.add(head);
    } else if (obj.meshType === 'whale') {
      // Sculpted 30 m Blue Whale (streamlined horizontal span x = -1.0 to +1.0)
      const mTop = mat('whale_top', 0x2f74d0);
      const mBelly = mat('whale_belly', 0xaedcff);
      const mFin = mat('whale_fin', 0x20549e);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), mTop);
      body.scale.set(2.15, 0.66, 0.74); body.position.set(0.16, 0.02, 0); grp.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 10), mBelly);
      belly.scale.set(1.95, 0.44, 0.64); belly.position.set(0.22, -0.09, 0); grp.add(belly);
      const tailStock = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.96, 12), mTop);
      tailStock.rotation.z = Math.PI * 0.5; tailStock.position.set(-0.46, 0.01, 0); grp.add(tailStock);
      const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.68), mFin);
      fluke.position.set(-0.92, 0.02, 0); grp.add(fluke);
      const finGeo = new THREE.BoxGeometry(0.32, 0.04, 0.44);
      const finL = new THREE.Mesh(finGeo, mFin); finL.position.set(0.26, -0.12, 0.34); finL.rotation.set(0.22, -0.45, -0.18); grp.add(finL);
      const finR = new THREE.Mesh(finGeo, mFin); finR.position.set(0.26, -0.12, -0.34); finR.rotation.set(-0.22, 0.45, -0.18); grp.add(finR);
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), mFin);
      dorsal.position.set(-0.26, 0.22, 0); dorsal.rotation.z = 0.45; grp.add(dorsal);
    } else if (obj.meshType === 'oort') {
      // Vast spherical icy cometary shell + faint translucent boundary + tiny golden solar dot
      const count = 320;
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const u = _s3dHash(i * 19.3 + 2.1);
        const v = _s3dHash(i * 41.7 + 7.3);
        const th = u * Math.PI * 2;
        const ph = Math.acos(2 * v - 1);
        const rad = 0.68 + _s3dHash(i * 11.1 + 5.5) * 0.31;
        pos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = rad * Math.cos(ph);
        pos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
        const br = 0.58 + 0.42 * _s3dHash(i * 23.7);
        col[i * 3] = 0.64 * br; col[i * 3 + 1] = 0.90 * br; col[i * 3 + 2] = 1.0 * br;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      pGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const pMat = new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false });
      grp.add(new THREE.Points(pGeo, pMat));
      const shellMat = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0.55 } },
        vertexShader:
          'varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() { vNormal = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader:
          'uniform float uOpacity; varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() {' +
            'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
            'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);' +
            'gl_FragColor = vec4(vec3(0.48, 0.86, 1.0), fres * 0.58 * uOpacity);' +
          '}',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      grp.add(new THREE.Mesh(shared.unitSphereGeo, shellMat));
      const sunDot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mat('gold', 0xf6c94c, true));
      grp.add(sunDot);
    } else if (obj.meshType === 'nebula') {
      // Pillars of Creation: 3 sculpted golden-amber dust columns + luminous teal/magenta volumetric nebula glow + young stars
      const mPillar = mat('neb_dust', 0x9b5a2e);
      const mTip = mat('neb_tip', 0xffc278);
      const specs = [
        [-0.42, -0.05, 0.06, 0.26, 1.72, 0.14],
        [0.06, -0.18, -0.08, 0.23, 1.42, 0.08],
        [0.48, -0.34, 0.10, 0.19, 1.08, -0.12]
      ];
      for (const [px, py, pz, r, h, tilt] of specs) {
        const col = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mPillar);
        col.position.set(px, py, pz); col.rotation.z = tilt; grp.add(col);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 10, 8), mTip);
        cap.position.set(px - Math.sin(tilt) * h * 0.36, py + h * 0.38, pz);
        grp.add(cap);
      }
      const glowA = _createScaleGlowTexture('rgba(255,214,132,0.9)', 'rgba(84,210,235,0.48)');
      const glowB = _createScaleGlowTexture('rgba(255,152,196,0.85)', 'rgba(98,136,255,0.34)');
      if (glowA && shared?.extraTextures) shared.extraTextures.push(glowA);
      if (glowB && shared?.extraTextures) shared.extraTextures.push(glowB);
      const puffs = [
        [-0.36, 0.42, 0.12, 1.55, glowA],
        [0.14, 0.12, -0.12, 1.85, glowB],
        [0.46, -0.12, 0.18, 1.35, glowA]
      ];
      for (const [x, y, z, sc, tx] of puffs) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tx, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sp.position.set(x, y, z); sp.scale.set(sc, sc, 1); grp.add(sp);
      }
      const sCount = 90;
      const sPos = new Float32Array(sCount * 3);
      for (let i = 0; i < sCount; i++) {
        sPos[i * 3] = (_s3dHash(i * 17.3) - 0.5) * 1.75;
        sPos[i * 3 + 1] = (_s3dHash(i * 31.1) - 0.5) * 1.85;
        sPos[i * 3 + 2] = (_s3dHash(i * 47.9) - 0.5) * 1.35;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      grp.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xe6f8ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false })));
    } else if (obj.meshType === 'cluster') {
      // Omega Centauri: dazzling r²-concentrated globular star cluster + luminous golden-white core glow
      const count = 420;
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const u = _s3dHash(i * 13.1 + 3.7);
        const v = _s3dHash(i * 29.7 + 9.1);
        const th = u * Math.PI * 2;
        const ph = Math.acos(2 * v - 1);
        const rad = Math.pow(_s3dHash(i * 7.7 + 1.3), 1.85) * 0.98;
        pos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = rad * Math.cos(ph);
        pos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
        const warm = i % 3 !== 0;
        const br = 0.55 + 0.45 * (1 - rad);
        col[i * 3] = (warm ? 1.0 : 0.72) * br;
        col[i * 3 + 1] = (warm ? 0.92 : 0.88) * br;
        col[i * 3 + 2] = (warm ? 0.72 : 1.0) * br;
      }
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      cGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      grp.add(new THREE.Points(cGeo, new THREE.PointsMaterial({ size: 2.5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })));
      const coreTex = _createScaleGlowTexture('#ffffff', 'rgba(255,220,140,0.85)');
      if (coreTex && shared?.extraTextures) shared.extraTextures.push(coreTex);
      const core = new THREE.Sprite(new THREE.SpriteMaterial({
        map: coreTex, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      core.scale.set(1.45, 1.45, 1);
      grp.add(core);
    }
    return grp;
  }

  function _createGalaxyShaderMaterial(obj) {
    const isM31 = obj.galaxyStyle === 'm31';
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoreCol: { value: new THREE.Color(isM31 ? '#fff4d8' : '#ffe3a8') },
        uArmCol: { value: new THREE.Color(isM31 ? '#9daeff' : '#64beff') },
        uKnotCol: { value: new THREE.Color(isM31 ? '#ff9ad5' : '#ff82b8') },
        uArms: { value: isM31 ? 2.0 : 4.0 },
        uOpacity: { value: 1.0 }
      },
      vertexShader:
        'varying vec2 vUv;' +
        'void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform float uTime; uniform vec3 uCoreCol; uniform vec3 uArmCol; uniform vec3 uKnotCol; uniform float uArms; uniform float uOpacity;' +
        'varying vec2 vUv;' +
        'void main() {' +
          'float r = length(vUv);' +
          'if (r > 1.0) discard;' +
          'float ang = atan(vUv.y, vUv.x) - uTime * 0.14;' +
          'float spiral = sin(ang * uArms + log(max(r, 0.04)) * 7.2);' +
          'float arms = smoothstep(-0.25, 0.88, spiral) * smoothstep(1.0, 0.24, r);' +
          'float knots = pow(max(0.0, sin(ang * (uArms * 2.0) + r * 26.0 - 1.2)), 6.0) * arms * smoothstep(0.12, 0.45, r);' +
          'float bulge = exp(-r * r * 14.5);' +
          'float disc = exp(-r * 2.6) * 0.42;' +
          'vec3 col = uArmCol * (arms * 0.92 + disc) + uCoreCol * bulge * 1.45 + uKnotCol * knots * 0.65;' +
          'float alpha = clamp((arms * 0.72 + bulge * 1.1 + disc) * (1.0 - smoothstep(0.76, 1.0, r)) * uOpacity, 0.0, 0.96);' +
          'if (alpha < 0.01) discard;' +
          'gl_FragColor = vec4(col, alpha);' +
        '}',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
  }

  function _createCosmicWebShaderMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uHolo: { value: 0.0 }
      },
      vertexShader:
        'varying vec3 vPos; varying vec3 vNormal; varying vec3 vWorldPos;' +
        'void main() {' +
          'vPos = normalize(position);' +
          'vNormal = normalize(mat3(modelMatrix) * normal);' +
          'vec4 wp = modelMatrix * vec4(position, 1.0);' +
          'vWorldPos = wp.xyz;' +
          'gl_Position = projectionMatrix * viewMatrix * wp;' +
        '}',
      fragmentShader:
        'uniform float uTime; uniform float uOpacity; uniform float uHolo;' +
        'varying vec3 vPos; varying vec3 vNormal; varying vec3 vWorldPos;' +
        'float webField(vec3 p, float t) {' +
          'float a = sin(p.x * 9.5 + t * 0.18) * cos(p.y * 9.2 - t * 0.12) * sin(p.z * 9.8);' +
          'float b = sin(p.y * 16.0 + p.z * 14.0 - t * 0.14) * cos(p.x * 15.0 - p.y * 11.0);' +
          'float fil = 1.0 - smoothstep(0.0, 0.24, abs(a + b * 0.55));' +
          'float nodes = pow(max(0.0, a * b), 3.0) * 3.8;' +
          'return clamp(fil * 0.85 + nodes, 0.0, 1.4);' +
        '}' +
        'void main() {' +
          'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
          'float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);' +
          'float w = webField(vPos, uTime);' +
          'vec3 voidCol = vec3(0.03, 0.04, 0.11);' +
          'vec3 filCol = vec3(0.62, 0.44, 1.0);' +
          'vec3 nodeCol = vec3(1.0, 0.84, 0.46);' +
          'vec3 col = voidCol + filCol * w * 0.88 + nodeCol * smoothstep(0.65, 1.25, w) * 0.95 + vec3(0.45, 0.78, 1.0) * fres * 0.85;' +
          'float alpha = uOpacity * (uHolo > 0.01 ? clamp(0.24 + w * 0.45 + fres * 0.65, 0.14, 0.88) : clamp(0.84 + fres * 0.16, 0.0, 1.0));' +
          'gl_FragColor = vec4(col, alpha);' +
        '}',
      transparent: true,
      depthWrite: false
    });
  }

  function _buildScaleObjectEntry(obj, shared) {
    const root = new THREE.Group();
    const bodyHolder = new THREE.Group();
    root.add(bodyHolder);

    let mainMat = null;
    let ringMesh = null;
    let coronaSprite = null;
    let accretionMat = null;
    let animPivot = null;
    let spinSpeed = 0.14;

    if (obj.meshType === 'planet' || obj.meshType === 'moon') {
      const tex = _createScalePlanetTexture(obj, t => shared.extraTextures.push(t));
      mainMat = _createPlanetShaderMaterial(tex, obj);
      const sphere = new THREE.Mesh(shared.unitSphereGeo, mainMat);
      bodyHolder.add(sphere);
      if (obj.rings) {
        const isSaturn = obj.id === 'saturn';
        const rIn = isSaturn ? 1.24 : 1.38;
        const rOut = isSaturn ? 2.38 : 1.72;
        const rGeo = new THREE.RingGeometry(rIn, rOut, 72, 1);
        const pos = rGeo.attributes.position;
        const uv = rGeo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const r = Math.hypot(pos.getX(i), pos.getY(i));
          uv.setXY(i, _clamp((r - rIn) / (rOut - rIn), 0, 1), 0.5);
        }
        const rTex = _createScaleRingTexture(isSaturn);
        if (rTex) shared.extraTextures.push(rTex);
        const rMat = new THREE.MeshBasicMaterial({
          map: rTex,
          transparent: true,
          opacity: isSaturn ? 0.92 : 0.48,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        ringMesh = new THREE.Mesh(rGeo, rMat);
        ringMesh.rotation.x = Math.PI * 0.5;
        ringMesh.rotation.y = obj.ringTilt || 0.46;
        ringMesh.userData.ringOuterR = rOut;
        // Mount ring on a fixed-obliquity holder so the planet spins around its polar axis
        // without artificially wobbling its axial tilt every 26 seconds!
        const ringHolder = new THREE.Group();
        ringHolder.add(ringMesh);
        root.add(ringHolder);
        ringMesh.userData.ringHolder = ringHolder;
      }
      spinSpeed = obj.id === 'jupiter' || obj.id === 'saturn' ? 0.24 : 0.12;
    } else if (obj.meshType === 'star') {
      mainMat = _createStarShaderMaterial(obj);
      const sphere = new THREE.Mesh(shared.unitSphereGeo, mainMat);
      bodyHolder.add(sphere);
      const glowTex = _createScaleGlowTexture(obj.starCore || '#ffffff', obj.starCorona || obj.color);
      if (glowTex) shared.extraTextures.push(glowTex);
      coronaSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      coronaSprite.scale.set(3.45, 3.45, 1);
      bodyHolder.add(coronaSprite);
      spinSpeed = 0.08;
    } else if (obj.meshType === 'blackhole') {
      // Pitch-black event horizon + razor photon ring + glowing accretion disk + lensed Einstein ring
      mainMat = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 1.0 } },
        vertexShader:
          'varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() { vNormal = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader:
          'uniform float uOpacity; varying vec3 vNormal; varying vec3 vWorldPos;' +
          'void main() {' +
            'vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorldPos);' +
            'float fres = pow(1.0 - max(dot(N, V), 0.0), 4.6);' +
            'vec3 col = vec3(0.005, 0.004, 0.012) + vec3(1.0, 0.76, 0.34) * fres * 1.9;' +
            'gl_FragColor = vec4(col, uOpacity);' +
          '}',
        transparent: false
      });
      bodyHolder.add(new THREE.Mesh(shared.unitSphereGeo, mainMat));
      accretionMat = _createBlackHoleAccretionMaterial();
      const diskGeo = new THREE.RingGeometry(1.24, 3.55, 72, 2);
      const disk = new THREE.Mesh(diskGeo, accretionMat);
      disk.rotation.x = Math.PI * 0.44;
      disk.rotation.y = 0.24;
      bodyHolder.add(disk);
      // Gravitationally lensed upper/lower photon halo ring
      const lensRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.06, 12, 64),
        new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bodyHolder.add(lensRing);
      spinSpeed = 0.0;
    } else if (obj.meshType === 'galaxy') {
      // Volumetric spiral galaxy disc + luminous golden bulge + 3D halo stars
      mainMat = _createGalaxyShaderMaterial(obj);
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 2.12, 1, 1), mainMat);
      disc.rotation.x = -Math.PI * 0.35;
      disc.rotation.z = obj.galaxyStyle === 'm31' ? 0.34 : -0.18;
      bodyHolder.add(disc);
      const bulgeTex = _createScaleGlowTexture('#ffffff', obj.galaxyStyle === 'm31' ? 'rgba(200,185,255,0.82)' : 'rgba(255,212,128,0.85)');
      if (bulgeTex) shared.extraTextures.push(bulgeTex);
      coronaSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: bulgeTex, transparent: true, opacity: 0.84, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      coronaSprite.scale.set(1.15, 0.78, 1);
      bodyHolder.add(coronaSprite);
      const hCount = 160;
      const hPos = new Float32Array(hCount * 3);
      for (let i = 0; i < hCount; i++) {
        const ang = _s3dHash(i * 15.7) * Math.PI * 2;
        const rad = Math.pow(_s3dHash(i * 33.1), 0.7) * 0.96;
        const yOff = (_s3dHash(i * 51.3) - 0.5) * 0.24 * (1 - rad * 0.65);
        hPos[i * 3] = Math.cos(ang) * rad;
        hPos[i * 3 + 1] = yOff;
        hPos[i * 3 + 2] = Math.sin(ang) * rad;
      }
      const hGeo = new THREE.BufferGeometry();
      hGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
      const hPts = new THREE.Points(hGeo, new THREE.PointsMaterial({ color: obj.galaxyStyle === 'm31' ? 0xd2c8ff : 0xbce6ff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0.75, depthWrite: false }));
      hPts.rotation.x = Math.PI * 0.15;
      bodyHolder.add(hPts);
      spinSpeed = 0.05;
    } else if (obj.meshType === 'universe') {
      // Cosmic Web sphere + interior supercluster lattice points
      mainMat = _createCosmicWebShaderMaterial();
      bodyHolder.add(new THREE.Mesh(shared.unitSphereGeo, mainMat));
      const uCount = 260;
      const uPos = new Float32Array(uCount * 3);
      const uCol = new Float32Array(uCount * 3);
      for (let i = 0; i < uCount; i++) {
        const th = _s3dHash(i * 21.3 + 1.1) * Math.PI * 2;
        const ph = Math.acos(2 * _s3dHash(i * 43.9 + 2.7) - 1);
        const rad = Math.cbrt(_s3dHash(i * 9.7 + 4.3)) * 0.92;
        uPos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
        uPos[i * 3 + 1] = rad * Math.cos(ph);
        uPos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
        const gold = i % 3 === 0;
        uCol[i * 3] = gold ? 1.0 : 0.72;
        uCol[i * 3 + 1] = gold ? 0.85 : 0.58;
        uCol[i * 3 + 2] = gold ? 0.48 : 1.0;
      }
      const uGeo = new THREE.BufferGeometry();
      uGeo.setAttribute('position', new THREE.Float32BufferAttribute(uPos, 3));
      uGeo.setAttribute('color', new THREE.Float32BufferAttribute(uCol, 3));
      bodyHolder.add(new THREE.Points(uGeo, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })));
      spinSpeed = 0.03;
    } else {
      const customGrp = _buildStylizedObjectGroup(obj, shared);
      bodyHolder.add(customGrp);
      animPivot = customGrp.userData?.animPivot || null;
      spinSpeed = (obj.meshType === 'tower' || obj.meshType === 'mountain' || obj.meshType === 'astronaut' || obj.meshType === 'human') ? 0.06 : 0.16;
    }

    // Glowing micro-locator beacon + pulsing target ring (auto-activates when object is sub-pixel at giant scales!)
    const beaconGrp = new THREE.Group();
    const bCol = new THREE.Color(obj.color || '#6ee7ff');
    const bRingMat = new THREE.MeshBasicMaterial({ color: bCol, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const bRing = new THREE.Mesh(shared.beaconRingGeo, bRingMat);
    beaconGrp.add(bRing);
    const bDotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    const bDot = new THREE.Mesh(shared.beaconDotGeo, bDotMat);
    beaconGrp.add(bDot);
    beaconGrp.visible = false;
    root.add(beaconGrp);

    // Invisible raycast hit sphere so tiny objects are ALWAYS effortlessly clickable on desktop & iPad!
    const hitMesh = new THREE.Mesh(shared.hitSphereGeo, shared.hitMat);
    hitMesh.userData.scaleObjId = obj.id;
    root.add(hitMesh);

    return {
      id: obj.id,
      obj,
      root,
      bodyHolder,
      mainMat,
      ringMesh,
      coronaSprite,
      accretionMat,
      animPivot,
      beaconGrp,
      bRing,
      bRingMat,
      bDotMat,
      hitMesh,
      spinSpeed
    };
  }

  function _disposeObject3D(obj3d, skipGeos, skipMats) {
    if (!obj3d || typeof obj3d.traverse !== 'function') return;
    obj3d.traverse(node => {
      if (node.geometry && !(skipGeos && skipGeos.has(node.geometry))) {
        try { node.geometry.dispose(); } catch {}
      }
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mats) {
          if (!m || (skipMats && skipMats.has(m))) continue;
          if (m.map) { try { m.map._s3dDisposed = true; m.map.dispose(); } catch {} }
          if (m.uniforms) {
            for (const k of Object.keys(m.uniforms)) {
              const val = m.uniforms[k]?.value;
              if (val && typeof val.dispose === 'function') {
                try { val._s3dDisposed = true; val.dispose(); } catch {}
              }
            }
          }
          try { m.dispose(); } catch {}
        }
      }
    });
  }

  function _destroyGravityDropRig(s) {
    if (!s) return;
    if (s.dropGroup) {
      try { s.scene?.remove?.(s.dropGroup); } catch {}
      _disposeObject3D(s.dropGroup, null, null);
      s.dropGroup = null;
    }
    s.dropState = null;
    if (s.dropPillEl) {
      s.dropPillEl.classList.remove('on');
      s.dropPillEl.innerHTML = '';
    }
    if (s.dropBtnEl) {
      s.dropBtnEl.classList.remove('on');
      s.dropBtnEl.setAttribute('aria-pressed', 'false');
    }
    s._hudDirty = true;
    s._needsExactSolve = true;
  }

  function _getDropGravitySpec(obj) {
    const o = obj || SCALE_CATALOG_MAP.get('earth');
    let g = Number(o.gravityMs2);
    let isFallback = false;
    if (!Number.isFinite(g) || g <= 0) {
      if (Number.isFinite(o.gravityG) && o.gravityG > 0) g = o.gravityG * 9.81;
      else if (o.id === 'sgr_a') { g = 3530; isFallback = true; }
      else { g = 0.10; isFallback = true; }
    }
    const tLand = Math.sqrt(200 / Math.max(1e-4, g)); // h0 = 100m -> t = sqrt(2*100/g)
    return { obj: o, id: o.id, name: o.shortName || o.name, g, tLand, isFallback };
  }

  function _pickDropPair(s) {
    const fObj = SCALE_CATALOG_MAP.get(_scaleFocusId) || SCALE_CATALOG_MAP.get('earth');
    let rObj = SCALE_CATALOG_MAP.get(_scaleRefId) || SCALE_CATALOG_MAP.get('earth');
    if (fObj.id === rObj.id) {
      const items = s?.layout?.items || [];
      const prefs = ['mars', 'moon', 'jupiter', 'saturn', 'earth', 'venus', 'mercury'];
      let alt = null;
      for (const pid of prefs) {
        if (pid !== fObj.id && items.some(it => it.obj.id === pid)) {
          alt = SCALE_CATALOG_MAP.get(pid);
          break;
        }
      }
      if (!alt) {
        const other = items.find(it => it.obj.id !== fObj.id && (it.obj.gravityMs2 > 0 || it.obj.gravityG > 0));
        alt = other ? other.obj : SCALE_CATALOG_MAP.get(fObj.id === 'mars' ? 'earth' : 'mars');
      }
      rObj = alt || SCALE_CATALOG_MAP.get('mars');
    }
    return [_getDropGravitySpec(fObj), _getDropGravitySpec(rObj)];
  }

  function _ensureGravityDropRig(s) {
    if (!s || !s.scene || typeof THREE === 'undefined') return null;
    if (s.dropGroup && s.dropState) return s.dropState;

    const grp = new THREE.Group();
    grp.renderOrder = 12;
    const makeTower = (hex, glowMid) => {
      const tower = new THREE.Group();
      const railMat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.42, depthWrite: false });
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 10), railMat);
      tower.add(rail);
      const topRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.015, 8, 24),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.72, depthWrite: false })
      );
      topRing.rotation.x = Math.PI * 0.5;
      topRing.position.y = 0.5;
      tower.add(topRing);
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.055, 0.19, 24),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      pad.rotation.x = -Math.PI * 0.5;
      pad.position.y = -0.5;
      tower.add(pad);
      const pulseMat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const pulse = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.25, 24), pulseMat);
      pulse.rotation.x = -Math.PI * 0.5;
      pulse.position.y = -0.495;
      tower.add(pulse);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 16, 12),
        new THREE.MeshBasicMaterial({ color: hex })
      );
      ball.position.y = 0.5;
      tower.add(ball);
      const gTex = _createScaleGlowTexture('#ffffff', glowMid);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: gTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.scale.set(0.54, 0.54, 1);
      ball.add(halo);
      grp.add(tower);
      return { tower, ball, pulse, pulseMat };
    };

    const rigA = makeTower(0x6ee7ff, 'rgba(110,231,255,0.85)');
    const rigB = makeTower(0xffd166, 'rgba(255,209,102,0.85)');
    s.scene.add(grp);
    s.dropGroup = grp;
    s.dropState = {
      rigA,
      rigB,
      tSim: 0,
      pairKey: '',
      specA: null,
      specB: null,
      speedMul: 1
    };
    return s.dropState;
  }

  function _fmtDropG(spec) {
    if (spec.isFallback && spec.g <= 0.15) return 'micro-g';
    if (spec.g >= 100) return `${Math.round(spec.g)} m/s²`;
    if (spec.g >= 10) return `${spec.g.toFixed(1)} m/s²`;
    if (spec.g >= 0.1) return `${spec.g.toFixed(2)} m/s²`;
    return `${spec.g.toFixed(4)} m/s²`;
  }

  function _fmtDropT(tSec) {
    if (tSec >= 100) return `${Math.round(tSec)}s`;
    if (tSec >= 10) return `${tSec.toFixed(1)}s`;
    return `${tSec.toFixed(2)}s`;
  }

  function _updateGravityDropRig(s, dt, xfById) {
    if (!_scaleDropActive || !s) return;
    const st = _ensureGravityDropRig(s);
    if (!st) return;

    const [specA, specB] = _pickDropPair(s);
    const pairKey = `${specA.id}|${specB.id}`;
    if (st.pairKey !== pairKey) {
      st.pairKey = pairKey;
      st.specA = specA;
      st.specB = specB;
      st.tSim = 0;
      const maxT = Math.max(specA.tLand, specB.tLand);
      st.speedMul = maxT > 14 ? (maxT / 10.5) : 1.0;
      if (s.dropPillEl) {
        const rateTag = st.speedMul > 1.05 ? ` · ${st.speedMul.toFixed(0)}×` : '';
        s.dropPillEl.innerHTML =
          `<span>🍎 100m:</span>` +
          `<span class="d-a">${_esc(specA.name)} ${_esc(_fmtDropG(specA))} (${_esc(_fmtDropT(specA.tLand))})</span>` +
          `<span class="d-sep">vs</span>` +
          `<span class="d-b">${_esc(specB.name)} ${_esc(_fmtDropG(specB))} (${_esc(_fmtDropT(specB.tLand))})</span>` +
          (rateTag ? `<span class="d-sep">${_esc(rateTag)}</span>` : '');
        s.dropPillEl.classList.add('on');
        s._hudDirty = true;
        s._needsExactSolve = true;
      }
    }

    const maxT = Math.max(specA.tLand, specB.tLand);
    const holdReal = 1.65 * st.speedMul;
    st.tSim += dt * st.speedMul;
    if (st.tSim > maxT + holdReal) st.tSim = 0;

    // Exact free-fall physics: h(t) = h0 - 0.5 * g * t^2 (h0 = 100 m)
    const stepTower = (rig, spec) => {
      const t = Math.min(st.tSim, spec.tLand);
      const h = Math.max(0, 100 - 0.5 * spec.g * t * t);
      const frac = h / 100; // 1 at top (+0.5), 0 at bottom (-0.5)
      rig.ball.position.y = -0.5 + frac;
      const sinceLand = st.tSim - spec.tLand;
      if (sinceLand >= 0 && sinceLand < 0.75 * st.speedMul) {
        const p = sinceLand / (0.75 * st.speedMul);
        rig.pulse.scale.setScalar(1 + p * 1.45);
        rig.pulseMat.opacity = (1 - p) * 0.85;
      } else {
        rig.pulseMat.opacity = 0;
      }
    };
    stepTower(st.rigA, specA);
    stepTower(st.rigB, specB);

    // Position drop towers right beside the focused & reference objects in 3D (or side-by-side gantry if one is offscreen/subpixel)
    const xfA = xfById.get(specA.id) || null;
    const xfB = xfById.get(specB.id) || null;
    const camRight = s.camRight.setFromMatrixColumn(s.camera.matrixWorld, 0).normalize();

    const baseR = xfA ? _clamp(xfA.renderR, 0.35, 1.45) : 0.85;
    const towerH = _clamp(baseR * 1.75, 1.05, 2.55);
    const ax = xfA ? xfA.sx : 0;
    const ay = xfA ? xfA.sy : 0;
    const az = xfA ? xfA.sz : 0;
    const aOff = xfA ? (Math.min(xfA.renderR, 2.2) * 1.18 + 0.34) : 0.9;

    const bUsable = xfB && xfB.meshVisible && xfB.renderR >= 0.14
      && Math.hypot(xfB.sx - ax, xfB.sy - ay, xfB.sz - az) > 0.75
      && Math.hypot(xfB.sx, xfB.sy, xfB.sz) < 12;

    if (bUsable) {
      st.rigA.tower.position.set(ax + camRight.x * aOff, ay, az + camRight.z * aOff);
      st.rigA.tower.scale.set(towerH * 0.48, towerH, towerH * 0.48);
      const bH = _clamp(_clamp(xfB.renderR, 0.35, 1.45) * 1.75, 1.05, 2.55);
      const bOff = Math.min(xfB.renderR, 2.2) * 1.18 + 0.34;
      st.rigB.tower.position.set(xfB.sx + camRight.x * bOff, xfB.sy, xfB.sz + camRight.z * bOff);
      st.rigB.tower.scale.set(bH * 0.48, bH, bH * 0.48);
    } else {
      // Side-by-side twin race rails right next to the focused body!
      const off1 = aOff;
      const off2 = aOff + towerH * 0.44;
      st.rigA.tower.position.set(ax + camRight.x * off1, ay, az + camRight.z * off1);
      st.rigA.tower.scale.set(towerH * 0.48, towerH, towerH * 0.48);
      st.rigB.tower.position.set(ax + camRight.x * off2, ay, az + camRight.z * off2);
      st.rigB.tower.scale.set(towerH * 0.48, towerH, towerH * 0.48);
    }
  }

  function _toggleGravityDrop(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !_scaleDropActive;
    _scaleDropActive = next;
    const s = _scale3d;
    if (!s) return _scaleDropActive;
    if (_scaleDropActive) {
      _ensureGravityDropRig(s);
      if (s.dropBtnEl) {
        s.dropBtnEl.classList.add('on');
        s.dropBtnEl.setAttribute('aria-pressed', 'true');
      }
      if (s.dropState) s.dropState.pairKey = ''; // force immediate pill sync
    } else {
      _destroyGravityDropRig(s);
    }
    return _scaleDropActive;
  }

  function _showScaleToast(msg) {
    const toast = _scale3d?.toastEl || _labEl?.querySelector('#s3d-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(_scaleToastTimer);
    _scaleToastTimer = setTimeout(() => {
      if (toast.isConnected) toast.classList.remove('on');
    }, 2400);
  }

  function _captureScalePostcard() {
    const s = _scale3d;
    if (!s || !s.renderer || !s.scene || !s.camera || typeof document === 'undefined') return null;
    try {
      // Render one fresh crisp frame synchronously before reading pixels (keeps preserveDrawingBuffer:false blazing fast!)
      s.renderer.render(s.scene, s.camera);
      const src = s.canvas;
      const outW = Math.min(1920, Math.max(960, src.width || s.width * 2));
      const outH = Math.round(outW * (s.height / Math.max(1, s.width)));
      const off = document.createElement('canvas');
      off.width = outW;
      off.height = outH;
      const ctx = off.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(src, 0, 0, outW, outH);

      const sc = outW / 1200;
      const hdrH = Math.round(84 * sc);
      const ftrH = Math.round(64 * sc);

      // Sleek dark translucent header
      const hg = ctx.createLinearGradient(0, 0, 0, hdrH);
      hg.addColorStop(0, 'rgba(4, 10, 24, 0.90)');
      hg.addColorStop(1, 'rgba(4, 10, 24, 0.68)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, outW, hdrH);
      ctx.fillStyle = 'rgba(110, 231, 255, 0.42)';
      ctx.fillRect(0, hdrH - Math.max(1, Math.round(1.5 * sc)), outW, Math.max(1, Math.round(1.5 * sc)));

      const f = SCALE_CATALOG_MAP.get(_scaleFocusId) || SCALE_CATALOG_MAP.get('earth');
      const r = SCALE_CATALOG_MAP.get(_scaleRefId) || SCALE_CATALOG_MAP.get('earth');
      const ratios = _computeScaleRatios(f, r);
      const padX = Math.round(28 * sc);

      ctx.textBaseline = 'top';
      ctx.fillStyle = '#7ee3ff';
      ctx.font = `700 ${Math.round(13 * sc)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText('UNIVERSE SIZE COMPARISON · Solar System Odyssey', padX, Math.round(14 * sc));

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(22 * sc)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      let headline = ratios.headline;
      const maxTxtW = outW - padX * 2;
      while (headline.length > 16 && ctx.measureText(headline).width > maxTxtW) {
        headline = headline.slice(0, -2) + '…';
      }
      ctx.fillText(headline, padX, Math.round(38 * sc));

      // Sleek dark translucent footer + metric scale bar
      const ftrY = outH - ftrH;
      const fg = ctx.createLinearGradient(0, ftrY, 0, outH);
      fg.addColorStop(0, 'rgba(4, 10, 24, 0.68)');
      fg.addColorStop(1, 'rgba(4, 10, 24, 0.92)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, ftrY, outW, ftrH);
      ctx.fillStyle = 'rgba(110, 231, 255, 0.36)';
      ctx.fillRect(0, ftrY, outW, Math.max(1, Math.round(1.5 * sc)));

      const viewScaleKm = Math.pow(10, s.curLogScale);
      const sb = _computeScaleBar(viewScaleKm, s.height, SCALE3D_FOV_DEG, SCALE3D_CAM_DIST);
      const barW = Math.round(sb.barPx * (outW / Math.max(1, s.width)));
      const barY = outH - Math.round(18 * sc);
      const tickH = Math.round(9 * sc);

      ctx.fillStyle = '#7ef0ff';
      ctx.font = `700 ${Math.round(14 * sc)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(`${sb.label}`, padX, ftrY + Math.round(12 * sc));
      const lblW = ctx.measureText(`${sb.label}  `).width;
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(`· ${sb.refLabel}`, padX + lblW, ftrY + Math.round(12 * sc));

      ctx.strokeStyle = '#7ef0ff';
      ctx.lineWidth = Math.max(2, Math.round(2.4 * sc));
      ctx.beginPath();
      ctx.moveTo(padX, barY - tickH);
      ctx.lineTo(padX, barY);
      ctx.lineTo(padX + barW, barY);
      ctx.lineTo(padX + barW, barY - tickH);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#c8e4fa';
      ctx.font = `600 ${Math.round(13 * sc)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const rightMeta = `${f.name}: ${_fmtMetricDiam(f.diameterKm)}  ·  Ref: ${r.name} (${_fmtMetricDiam(r.diameterKm)})`;
      ctx.fillText(rightMeta, outW - padX, ftrY + Math.round(22 * sc));
      ctx.textAlign = 'left';

      const dataUrl = off.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'universe-size-comparison.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      _showScaleToast('📸 Saved universe-size-comparison.png');
      return dataUrl;
    } catch {
      _showScaleToast('⚠️ Snapshot unavailable in this browser');
      return null;
    }
  }

  function _getScalePerfStats() {
    const p = _scale3d?._perf;
    if (!p) return { avgFrameMs: 0, lastSolveMs: 0, solveCount: 0, fps: 0 };
    return {
      avgFrameMs: Number((p.avgFrameMs || 0).toFixed(2)),
      lastSolveMs: Number((p.lastSolveMs || 0).toFixed(2)),
      solveCount: p.solveCount || 0,
      fps: p.fps || 0
    };
  }

  function _destroyScale3D() {
    const s = _scale3d;
    _scale3d = null;
    _scaleDropActive = false;
    clearTimeout(_scaleToastTimer);
    if (!s) return;
    if (s.raf) { try { cancelAnimationFrame(s.raf); } catch {} s.raf = 0; }
    if (s.resizeObs) { try { s.resizeObs.disconnect(); } catch {} s.resizeObs = null; }
    for (const [target, ev, fn, opts] of (s.listeners || [])) {
      try { target.removeEventListener(ev, fn, opts); } catch {}
    }
    s.listeners = [];
    _destroyGravityDropRig(s);
    if (s.scene) {
      _disposeObject3D(s.scene, null, null);
    }
    if (s.shared) {
      for (const tex of (s.shared.extraTextures || [])) {
        if (tex && !tex._s3dDisposed) {
          try { tex._s3dDisposed = true; tex.dispose(); } catch {}
        }
      }
      if (s.shared.paletteMats) {
        for (const m of s.shared.paletteMats.values()) {
          try { m?.dispose?.(); } catch {}
        }
        s.shared.paletteMats.clear();
      }
      for (const g of [s.shared.unitSphereGeo, s.shared.beaconRingGeo, s.shared.beaconDotGeo, s.shared.hitSphereGeo]) {
        try { g?.dispose?.(); } catch {}
      }
      try { s.shared.hitMat?.dispose?.(); } catch {}
    }
    if (s.renderer) {
      try { s.renderer.renderLists?.dispose?.(); } catch {}
      try { s.renderer.dispose(); } catch {}
      try { if (typeof s.renderer.forceContextLoss === 'function') s.renderer.forceContextLoss(); } catch {}
      try { s.renderer.domElement?.remove?.(); } catch {}
    }
    s.entries?.clear?.();
    s.labelEls?.clear?.();
  }

  // --------------------------------------------------------------------------
  // Scale 3D State Operations & Incremental Scene Sync
  // --------------------------------------------------------------------------
  function _applyScalePreset(presetId) {
    const p = SCALE_PRESETS.find(x => x.id === presetId) || SCALE_PRESETS[0];
    _scalePresetId = p.id;
    _scaleIds = p.ids.slice();
    _scaleFocusId = p.focus;
    _scaleRefId = p.ref;
    _syncScale3DState({ fitAll: true });
  }

  function _toggleScaleObject(id) {
    if (!SCALE_CATALOG_MAP.has(id)) return;
    _scalePresetId = 'custom';
    const idx = _scaleIds.indexOf(id);
    if (idx >= 0) {
      if (_scaleIds.length <= 1) return; // keep at least 1 object in sandbox
      _scaleIds.splice(idx, 1);
      if (_scaleFocusId === id) _scaleFocusId = _scaleIds[0];
      if (_scaleRefId === id) _scaleRefId = _scaleIds[0];
      _syncScale3DState({ fitAll: false });
    } else {
      _scaleIds.push(id);
      _scaleFocusId = id;
      _syncScale3DState({ focusId: id });
    }
  }

  function _removeScaleObject(id) {
    if (_scaleIds.length <= 1) return;
    const idx = _scaleIds.indexOf(id);
    if (idx < 0) return;
    _scalePresetId = 'custom';
    _scaleIds.splice(idx, 1);
    if (_scaleFocusId === id) _scaleFocusId = _scaleIds[Math.min(idx, _scaleIds.length - 1)];
    if (_scaleRefId === id) _scaleRefId = _scaleIds[0];
    _syncScale3DState({ fitAll: false });
  }

  function _focusScaleObject(id, animate = true) {
    if (!SCALE_CATALOG_MAP.has(id)) return;
    if (!_scaleIds.includes(id)) {
      _scaleIds.push(id);
      _syncScale3DState({ focusId: id });
      return;
    }
    _scaleFocusId = id;
    _updateScaleHudReadout();
    _renderScaleActiveTray();
    _updateGravityReadout();
    if (_scale3d) {
      const it = _scale3d.layout?.items?.find(x => x.obj.id === id);
      if (it) _startScale3DFlight({ x: it.xKm, y: it.yKm, z: it.zKm }, Math.log10(_computeObjectFocusScaleKm(it)), animate ? 780 : 0);
    }
  }

  function _scale3dZoomBy(logDelta) {
    const s = _scale3d;
    if (!s) return;
    s.flight = null;
    s.targetLogScale = _clamp(s.targetLogScale + logDelta, SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
  }

  function _aspectFitScaleKm(layout, width, height) {
    if (!layout) return 1;
    const asp = (width || 800) / Math.max(1, height || 450);
    // _computeScaleLayout assumed 1.65 wide aspect; widen comfortably on narrower stages (e.g. iPad portrait)
    const mul = asp < 1.68 ? (1.78 / Math.max(0.75, asp)) : 1.0;
    return layout.fitScaleKm * mul;
  }

  function _scale3dFitAll(resetAngles = false) {
    const s = _scale3d;
    if (!s || !s.layout) return;
    if (resetAngles) {
      s.targetYaw = 0.34;
      s.targetPitch = _scaleLayout === 'orbit' ? 0.42 : 0.24;
    }
    const destLog = _clamp(Math.log10(_aspectFitScaleKm(s.layout, s.width, s.height)), SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
    _startScale3DFlight(s.layout.fitCenterKm, destLog, 700);
  }

  function _startScale3DFlight(destTargetKm, destLogScale, durationMs = 750) {
    const s = _scale3d;
    if (!s) return;
    const clampedLog = _clamp(destLogScale, SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
    if (durationMs <= 0) {
      s.flight = null;
      s.curTargetKm.x = s.destTargetKm.x = destTargetKm.x;
      s.curTargetKm.y = s.destTargetKm.y = destTargetKm.y;
      s.curTargetKm.z = s.destTargetKm.z = destTargetKm.z;
      s.curLogScale = s.targetLogScale = clampedLog;
      s._needsExactSolve = true;
      s._lastSolverKey = '';
      return;
    }
    s.flight = {
      startMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      durationMs,
      startTargetKm: { x: s.curTargetKm.x, y: s.curTargetKm.y, z: s.curTargetKm.z },
      startLogScale: s.curLogScale,
      destTargetKm: { x: destTargetKm.x, y: destTargetKm.y, z: destTargetKm.z },
      destLogScale: clampedLog
    };
    s.destTargetKm.x = destTargetKm.x;
    s.destTargetKm.y = destTargetKm.y;
    s.destTargetKm.z = destTargetKm.z;
    s.targetLogScale = clampedLog;
    s._needsExactSolve = true;
  }

  function _syncScale3DState(opts = {}) {
    const layout = _computeScaleLayout(_scaleIds, _scaleLayout);
    if (!_scaleIds.includes(_scaleFocusId)) _scaleFocusId = layout.items[0].obj.id;
    if (!_scaleIds.includes(_scaleRefId)) _scaleRefId = layout.items[0].obj.id;

    // Update mode & preset buttons
    _labEl?.querySelectorAll('[data-s3d-preset]').forEach(btn => {
      btn.classList.toggle('on', btn.getAttribute('data-s3d-preset') === _scalePresetId);
    });
    _labEl?.querySelectorAll('[data-s3d-layout]').forEach(btn => {
      btn.classList.toggle('on', btn.getAttribute('data-s3d-layout') === _scaleLayout);
    });

    _renderScaleActiveTray(layout);
    _renderScaleCatalogUI();
    _updateScaleHudReadout();
    _updateGravityReadout();

    const s = _scale3d;
    if (!s) return;
    s.layout = layout;
    s._hudDirty = true;
    s._needsExactSolve = true;
    s._lastSolverKey = '';

    // Sync 3D meshes incrementally (dispose removed ones immediately, build only newly added ones!)
    const activeSet = new Set(layout.items.map(it => it.obj.id));
    for (const [id, entry] of s.entries.entries()) {
      if (!activeSet.has(id)) {
        s.scene.remove(entry.root);
        _disposeObject3D(entry.root, s.sharedGeos, s.sharedMats);
        s.entries.delete(id);
        const lbl = s.labelEls.get(id);
        if (lbl) { lbl.remove(); s.labelEls.delete(id); }
      }
    }
    for (const it of layout.items) {
      if (!s.entries.has(it.obj.id)) {
        const entry = _buildScaleObjectEntry(it.obj, s.shared);
        s.scene.add(entry.root);
        s.entries.set(it.obj.id, entry);
      }
      if (!s.labelEls.has(it.obj.id) && s.labelsLayer) {
        const tag = document.createElement('button');
        tag.type = 'button';
        tag.className = 's3d-tag';
        tag.setAttribute('data-s3d-focus', it.obj.id);
        tag.innerHTML = `${it.obj.icon} ${_esc(it.obj.shortName)}<span class="s3d-tag-dim">${_esc(_fmtMetricDiam(it.obj.diameterKm))}</span>`;
        s.labelsLayer.appendChild(tag);
        s.labelEls.set(it.obj.id, tag);
      }
    }

    if (opts.focusId) {
      const hit = layout.items.find(x => x.obj.id === opts.focusId);
      if (hit) {
        _startScale3DFlight({ x: hit.xKm, y: hit.yKm, z: hit.zKm }, Math.log10(_computeObjectFocusScaleKm(hit)), opts.instant ? 0 : 720);
        return;
      }
    }
    if (opts.fitAll) {
      const destLog = _clamp(Math.log10(_aspectFitScaleKm(layout, s.width, s.height)), SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
      s.targetPitch = _scaleLayout === 'orbit' ? Math.max(s.targetPitch, 0.38) : 0.24;
      _startScale3DFlight(layout.fitCenterKm, destLog, opts.instant ? 0 : 680);
    }
  }

  function _updateScaleHudReadout() {
    const hud = _labEl?.querySelector('#s3d-hud-tl');
    if (!hud) return;
    const f = SCALE_CATALOG_MAP.get(_scaleFocusId) || SCALE_CATALOG_MAP.get('earth');
    const r = SCALE_CATALOG_MAP.get(_scaleRefId) || SCALE_CATALOG_MAP.get('earth');
    const res = _computeScaleRatios(f, r);
    const isRef = f.id === r.id;
    hud.innerHTML =
      '<div class="s3d-hud-head">' +
        `<span class="s3d-hud-kicker">${f.icon} ${_esc(f.name)} · REF: ${r.icon} ${_esc(r.shortName)}</span>` +
        (isRef
          ? `<span class="s3d-ref-btn" style="cursor:default;opacity:.85">★ Reference</span>`
          : `<button type="button" class="s3d-ref-btn" data-s3d-setref="1" title="Use ${_esc(f.name)} as the 1× reference baseline">📌 Set as 1× Ref</button>`) +
      '</div>' +
      `<div class="s3d-hud-ratio">${_esc(res.headline)}</div>` +
      `<div class="s3d-hud-meta">${_esc(res.subline)}</div>` +
      `<div class="s3d-hud-fact">${_esc(f.fact)}</div>`;
    if (_scale3d) {
      _scale3d._hudDirty = true;
      _scale3d._needsExactSolve = true;
    }
  }

  function _renderScaleActiveTray(layoutOpt) {
    const tray = _labEl?.querySelector('#s3d-active-tray');
    const cnt = _labEl?.querySelector('#s3d-active-count');
    if (!tray) return;
    const layout = layoutOpt || _computeScaleLayout(_scaleIds, _scaleLayout);
    if (cnt) cnt.textContent = `ACTIVE IN 3D SANDBOX (${layout.items.length}) · TAP ANY OBJECT TO FLY & FOCUS`;
    const canRemove = layout.items.length > 1;
    tray.innerHTML = layout.items.map(it => {
      const o = it.obj;
      const isF = o.id === _scaleFocusId;
      const isR = o.id === _scaleRefId;
      return `<div class="s3d-active-chip ${isF ? 'focused' : ''} ${isR ? 'ref' : ''}" data-s3d-focus="${o.id}" role="button" tabindex="0">` +
        `<span>${o.icon}</span>` +
        `<span>${_esc(o.shortName)}${isR ? ' ★' : ''}</span>` +
        `<span class="s3d-chip-dim">${_esc(_fmtMetricDiam(o.diameterKm))}</span>` +
        (canRemove ? `<button type="button" class="s3d-chip-x" data-s3d-remove="${o.id}" aria-label="Remove ${_esc(o.name)}">×</button>` : '') +
      '</div>';
    }).join('');
  }

  function _renderScaleCatalogUI() {
    const grid = _labEl?.querySelector('#s3d-add-grid');
    if (!grid) return;
    _labEl?.querySelectorAll('[data-s3d-cat]').forEach(btn => {
      btn.classList.toggle('on', btn.getAttribute('data-s3d-cat') === _scaleCat);
    });
    const inSet = new Set(_scaleIds);
    const q = _scaleSearch;
    const filtered = SCALE_CATALOG.filter(o => {
      if (_scaleCat !== 'all' && o.cat !== _scaleCat) return false;
      if (q && !(o.name.toLowerCase().includes(q) || o.shortName.toLowerCase().includes(q) || o.fact.toLowerCase().includes(q))) return false;
      return true;
    });
    if (!filtered.length) {
      grid.innerHTML = '<div style="font-size:12px;color:#9cc2e0;padding:8px 4px">No matching objects — try clearing your search filter.</div>';
      return;
    }
    grid.innerHTML = filtered.map(o => {
      const on = inSet.has(o.id);
      return `<button type="button" class="s3d-add-chip ${on ? 'in-scene' : ''}" data-s3d-toggle="${o.id}" title="${_esc(o.fact)}">` +
        `<span>${on ? '✓' : '+'}</span>` +
        `<span>${o.icon}</span>` +
        `<span>${_esc(o.name)}</span>` +
        `<span class="s3d-chip-dim">${_esc(_fmtMetricDiam(o.diameterKm))}</span>` +
      `</button>`;
    }).join('');
  }

  function _mountScale3D(stageEl) {
    _destroyScale3D();
    if (!stageEl || typeof THREE === 'undefined') {
      if (stageEl) {
        stageEl.innerHTML = '<div class="s3d-fallback-msg">3D WebGL renderer unavailable in this environment.</div>';
      }
      return;
    }

    const detectCoarse = () => (typeof document !== 'undefined' && !!document.body?.classList?.contains('touch-ui'))
      || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches);
    const isCoarse0 = detectCoarse();
    const dpr0 = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isCoarse0 || dpr0 < 2,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      });
    } catch {
      stageEl.innerHTML = '<div class="s3d-fallback-msg">WebGL context unavailable on this device.</div>';
      return;
    }
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(dpr0, isCoarse0 ? 1.5 : 2));
    renderer.setClearColor(0x040915, 1);

    const canvas = renderer.domElement;
    canvas.className = 's3d-canvas';
    stageEl.insertBefore(canvas, stageEl.firstChild);

    const scene = new THREE.Scene();
    const w0 = Math.max(240, stageEl.clientWidth || 720);
    const h0 = Math.max(240, stageEl.clientHeight || 420);
    renderer.setSize(w0, h0, false);

    const camera = new THREE.PerspectiveCamera(SCALE3D_FOV_DEG, w0 / h0, 0.04, 1000);

    // Key + Rim + Hemisphere lighting (100% build.js THREE whitelist!)
    const hemi = new THREE.HemisphereLight(0xb8dcff, 0x162642, 0.72);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    keyLight.position.set(14, 12, 11);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x6ee7ff, 0.52);
    rimLight.position.set(-12, 6, -10);
    scene.add(rimLight);

    const starfield = _createScaleStarfield();
    scene.add(starfield);

    const gridMesh = _createHoloGridMesh();
    scene.add(gridMesh);

    const unitSphereGeo = new THREE.SphereGeometry(1, isCoarse0 ? 26 : 36, isCoarse0 ? 18 : 24);
    const beaconRingGeo = new THREE.RingGeometry(0.14, 0.185, 32);
    const beaconDotGeo = new THREE.CircleGeometry(0.055, 16);
    const hitSphereGeo = new THREE.SphereGeometry(1, 14, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const sharedGeos = new Set([unitSphereGeo, beaconRingGeo, beaconDotGeo, hitSphereGeo]);
    const sharedMats = new Set([hitMat]);
    const shared = { unitSphereGeo, beaconRingGeo, beaconDotGeo, hitSphereGeo, hitMat, extraTextures: [], paletteMats: new Map(), sharedMats };

    const layout = _computeScaleLayout(_scaleIds, _scaleLayout);
    const initRect = stageEl.getBoundingClientRect();
    const initLog = _clamp(Math.log10(_aspectFitScaleKm(layout, initRect.width || 800, initRect.height || 450)), SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
    const now0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const s = {
      stageEl,
      canvas,
      labelsLayer: stageEl.querySelector('#s3d-labels-layer'),
      leadersSvg: stageEl.querySelector('#s3d-leaders'),
      rulerBarEl: stageEl.querySelector('#s3d-ruler-bar'),
      rulerLabelEl: stageEl.querySelector('#s3d-ruler-label'),
      rulerRefEl: stageEl.querySelector('#s3d-ruler-ref'),
      hintPillEl: stageEl.querySelector('#s3d-hint-pill'),
      infoCardEl: stageEl.querySelector('.s3d-hud-tl'),
      hintEl: stageEl.querySelector('.s3d-hint-pill'),
      rulerEl: stageEl.querySelector('.s3d-hud-bl'),
      camBtnsEl: stageEl.querySelector('.s3d-hud-br'),
      dropPillEl: stageEl.querySelector('#s3d-drop-pill'),
      dropBtnEl: stageEl.querySelector('#s3d-drop-btn'),
      toastEl: stageEl.querySelector('#s3d-toast'),
      renderer,
      scene,
      camera,
      starfield,
      gridMesh,
      shared,
      sharedGeos,
      sharedMats,
      entries: new Map(),
      labelEls: new Map(),
      layout,
      width: w0,
      height: h0,
      yaw: 0.34,
      pitch: _scaleLayout === 'orbit' ? 0.42 : 0.24,
      targetYaw: 0.34,
      targetPitch: _scaleLayout === 'orbit' ? 0.42 : 0.24,
      curLogScale: initLog,
      targetLogScale: initLog,
      curTargetKm: { x: layout.fitCenterKm.x, y: layout.fitCenterKm.y, z: layout.fitCenterKm.z },
      destTargetKm: { x: layout.fitCenterKm.x, y: layout.fitCenterKm.y, z: layout.fitCenterKm.z },
      flight: null,
      dragging: false,
      pointers: new Map(),
      pinchDist: 0,
      pinchMid: { x: 0, y: 0 },
      pinchReleaseUntil: 0,
      lastLocalPinchMs: 0,
      interacted: false,
      raycaster: new THREE.Raycaster(),
      tmpNdc: new THREE.Vector2(),
      tmpProj: new THREE.Vector3(),
      tmpCamPos: new THREE.Vector3(),
      tmpRight: new THREE.Vector3(),
      tmpUp: new THREE.Vector3(),
      // Hoisted solver scratch vectors (ZERO per-frame Vector3 allocations!)
      camRight: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      _pCen: new THREE.Vector3(),
      _pR: new THREE.Vector3(),
      _pU: new THREE.Vector3(),
      _pRing: new THREE.Vector3(),
      _posKm: { x: 0, y: 0, z: 0 },
      _xf: { sx: 0, sy: 0, sz: 0, renderR: 0, rawR: 0, compressed: false, insideFade: 1, beaconAlpha: 0, meshVisible: true, hitRadius: 0.28 },
      _xfCache: new Map(),
      // Dual motion-vs-settle label solver & HUD cache state
      _camMotion: 0,
      _prevYaw: undefined,
      _prevPitch: undefined,
      _prevLog: undefined,
      _prevTx: undefined,
      _prevTy: undefined,
      _prevTz: undefined,
      _needsExactSolve: true,
      _hasInitialSolve: false,
      _settleFrames: 2,
      _hudDirty: true,
      _lblDimsDirty: true,
      _cachedIsCoarse: isCoarse0,
      _cachedHudBoxes: [],
      _cachedCardBottomObs: 0,
      _cachedHudKey: '',
      _lastSolverKey: '',
      _lastLeaderSvg: '',
      _lastBarLog: 999,
      dropGroup: null,
      dropState: null,
      _perf: {
        workRing: new Float64Array(60),
        dtRing: new Float64Array(60),
        ringIdx: 0,
        ringCount: 0,
        avgFrameMs: 0,
        lastSolveMs: 0,
        solveCount: 0,
        fps: 0
      },
      startMs: now0,
      lastFrameMs: now0,
      raf: 0,
      resizeObs: null,
      listeners: []
    };
    _scale3d = s;

    const addListener = (target, ev, fn, opts) => {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(ev, fn, opts);
      s.listeners.push([target, ev, fn, opts]);
    };

    const markInteracted = () => {
      if (!s.interacted) {
        s.interacted = true;
        s.hintPillEl?.classList.add('faded');
      }
    };

    const refreshHudBoxes = () => {
      s._cachedIsCoarse = detectCoarse();
      const cvRect = (s.canvas || s.stageEl).getBoundingClientRect();
      const hudBoxes = [];
      let cardBottomObs = 0;
      const addHudObs = (el, isCard) => {
        if (!el || el.offsetWidth <= 0 || el.offsetHeight <= 0) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const r = el.getBoundingClientRect();
        const raw = { l: r.left - cvRect.left, t: r.top - cvRect.top, r: r.right - cvRect.left, b: r.bottom - cvRect.top };
        if (isCard) cardBottomObs = raw.b + 6;
        hudBoxes.push({
          raw,
          pad: { l: raw.l - 5, t: raw.t - 5, r: raw.r + 5, b: raw.b + 5 },
          seg: { l: raw.l - 2.5, t: raw.t - 2.5, r: raw.r + 2.5, b: raw.b + 2.5 }
        });
      };
      addHudObs(s.infoCardEl, true);
      addHudObs(s.hintEl, false);
      addHudObs(s.rulerEl, false);
      addHudObs(s.camBtnsEl, false);
      addHudObs(s.dropPillEl, false);
      s._cachedHudBoxes = hudBoxes;
      s._cachedCardBottomObs = cardBottomObs;
      s._cachedHudKey = hudBoxes.map(h => `${Math.round(h.raw.l)},${Math.round(h.raw.t)},${Math.round(h.raw.r)},${Math.round(h.raw.b)}`).join(';');
      s._hudDirty = false;
    };

    const doResize = () => {
      if (_scale3d !== s) return;
      const rw = Math.max(200, stageEl.clientWidth || 720);
      const rh = Math.max(200, stageEl.clientHeight || 420);
      const nextCoarse = detectCoarse();
      const coarseChanged = nextCoarse !== s._cachedIsCoarse;
      if (rw === s.width && rh === s.height && !coarseChanged) return;
      s.width = rw;
      s.height = rh;
      s._cachedIsCoarse = nextCoarse;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      renderer.setPixelRatio(Math.min(dpr, nextCoarse ? 1.5 : 2));
      renderer.setSize(rw, rh, false);
      s._hudDirty = true;
      s._lblDimsDirty = true;
      s._needsExactSolve = true;
      s._lastSolverKey = '';
      s._lastBarLog = 999;
    };

    if (typeof ResizeObserver !== 'undefined') {
      s.resizeObs = new ResizeObserver(doResize);
      s.resizeObs.observe(stageEl);
    }
    if (typeof window !== 'undefined') {
      addListener(window, 'resize', doResize);
      // Support global sso:pinch custom event on iPad / touch bridge without double-zooming!
      addListener(window, 'sso:pinch', ev => {
        if (!_labOpen || _labTab !== 'scale' || _scale3d !== s) return;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - s.lastLocalPinchMs < 48) return;
        const d = ev?.detail || {};
        let deltaLog = 0;
        if (Number.isFinite(d.ratio) && d.ratio > 0) deltaLog = Math.log10(_clamp(d.ratio, 0.72, 1.38));
        else if (Number.isFinite(d.scale) && d.scale > 0) deltaLog = Math.log10(_clamp(1 / d.scale, 0.72, 1.38));
        else if (Number.isFinite(d.factor) && d.factor > 0) deltaLog = Math.log10(_clamp(1 / d.factor, 0.72, 1.38));
        else if (Number.isFinite(d.delta)) deltaLog = _clamp(d.delta * 0.004, -0.25, 0.25);
        if (deltaLog !== 0) {
          s.flight = null;
          s.targetLogScale = _clamp(s.targetLogScale + deltaLog, SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
          markInteracted();
        }
      });
    }

    const panByPixels = (dxPx, dyPx) => {
      const viewScaleKm = Math.pow(10, s.curLogScale);
      const visHUnits = 2 * SCALE3D_CAM_DIST * Math.tan((SCALE3D_FOV_DEG * 0.5) * Math.PI / 180);
      const kmPerPx = (visHUnits / Math.max(120, s.height)) * viewScaleKm;
      // Camera right & up vectors from current spherical orbit angles
      const cosY = Math.cos(s.yaw), sinY = Math.sin(s.yaw);
      const cosP = Math.cos(s.pitch), sinP = Math.sin(s.pitch);
      const rx = cosY, ry = 0, rz = -sinY;
      const ux = -sinP * sinY, uy = cosP, uz = -sinP * cosY;
      s.destTargetKm.x += (-dxPx * rx + dyPx * ux) * kmPerPx;
      s.destTargetKm.y += (-dxPx * ry + dyPx * uy) * kmPerPx;
      s.destTargetKm.z += (-dxPx * rz + dyPx * uz) * kmPerPx;
      s.flight = null;
    };

    const raycastAndFocus = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      s.tmpNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      s.raycaster.setFromCamera(s.tmpNdc, camera);
      const hitTargets = [];
      for (const entry of s.entries.values()) hitTargets.push(entry.hitMesh);
      const hits = s.raycaster.intersectObjects(hitTargets, false);
      if (!hits.length) return;
      let pickedId = hits[0].object?.userData?.scaleObjId || null;
      // In Nested mode, prefer cycling/picking the smallest intersected interior world if user clicks near center
      if (_scaleLayout === 'nested' && hits.length > 1) {
        const ids = hits.map(h => h.object?.userData?.scaleObjId).filter(Boolean);
        ids.sort((a, b) => (SCALE_CATALOG_MAP.get(a)?.diameterKm || 0) - (SCALE_CATALOG_MAP.get(b)?.diameterKm || 0));
        pickedId = ids[0] === _scaleFocusId && ids.length > 1 ? ids[1] : ids[0];
      }
      if (pickedId) {
        _focusScaleObject(pickedId, true);
        _audio()?.tick?.();
      }
    };

    const getTwoPointerMetrics = () => {
      const vals = Array.from(s.pointers.values());
      const a = vals[0], b = vals[1];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        mx: (a.x + b.x) * 0.5,
        my: (a.y + b.y) * 0.5
      };
    };

    addListener(canvas, 'contextmenu', e => e.preventDefault());

    addListener(canvas, 'wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const dy = _clamp(e.deltaY, -160, 160);
      s.flight = null;
      s.targetLogScale = _clamp(s.targetLogScale + dy * 0.00165, SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
      markInteracted();
    }, { passive: false });

    addListener(canvas, 'pointerdown', e => {
      e.stopPropagation();
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      s.pointers.set(e.pointerId, {
        x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY,
        t0: now, button: e.button, shift: e.shiftKey, moved: false, pinched: false
      });
      canvas.classList.add('dragging');
      if (s.pointers.size >= 2) {
        for (const p of s.pointers.values()) p.pinched = true;
        const m = getTwoPointerMetrics();
        s.pinchDist = m.dist;
        s.pinchMid.x = m.mx; s.pinchMid.y = m.my;
      }
    });

    addListener(canvas, 'pointermove', e => {
      const p = s.pointers.get(e.pointerId);
      if (!p) return;
      e.stopPropagation();
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 7) p.moved = true;

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (s.pointers.size >= 2) {
        p.pinched = true;
        const m = getTwoPointerMetrics();
        if (s.pinchDist > 6 && m.dist > 6) {
          const ratio = _clamp(s.pinchDist / m.dist, 0.78, 1.28);
          s.flight = null;
          s.targetLogScale = _clamp(s.targetLogScale + Math.log10(ratio) * 1.25, SCALE3D_MIN_LOG, SCALE3D_MAX_LOG);
          s.lastLocalPinchMs = now;
        }
        const mdx = m.mx - s.pinchMid.x;
        const mdy = m.my - s.pinchMid.y;
        if (Math.abs(mdx) + Math.abs(mdy) > 0.4) panByPixels(mdx, mdy);
        s.pinchDist = m.dist;
        s.pinchMid.x = m.mx; s.pinchMid.y = m.my;
        markInteracted();
        return;
      }

      if (now < s.pinchReleaseUntil) return;
      if (p.button === 2 || p.shift || e.shiftKey) {
        panByPixels(dx, dy);
      } else {
        s.targetYaw -= dx * 0.0068;
        s.targetPitch = _clamp(s.targetPitch + dy * 0.0062, -1.36, 1.36);
      }
      markInteracted();
    });

    const onPointerEnd = e => {
      const p = s.pointers.get(e.pointerId);
      if (!p) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const wasTap = !p.moved && !p.pinched && s.pointers.size === 1 && (now - p.t0) < 380 && now >= s.pinchReleaseUntil;
      const wasPinch = s.pointers.size >= 2 || p.pinched;
      s.pointers.delete(e.pointerId);
      if (wasPinch) {
        s.pinchReleaseUntil = now + 160;
        if (s.pointers.size >= 2) {
          const m = getTwoPointerMetrics();
          s.pinchDist = m.dist; s.pinchMid.x = m.mx; s.pinchMid.y = m.my;
        } else {
          s.pinchDist = 0;
        }
      }
      if (s.pointers.size === 0) canvas.classList.remove('dragging');
      if (wasTap) raycastAndFocus(e.clientX, e.clientY);
    };
    addListener(canvas, 'pointerup', onPointerEnd);
    addListener(canvas, 'pointercancel', onPointerEnd);

    // Populate initial 3D meshes and frame cleanly!
    _syncScale3DState({ fitAll: true, instant: true });

    const tick = now => {
      if (_scale3d !== s || !_labOpen || _labTab !== 'scale') return;
      const frameT0 = typeof performance !== 'undefined' ? performance.now() : now;
      const rawDtMs = Math.max(1, now - s.lastFrameMs);
      const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
      s.lastFrameMs = now;
      const elapsedSec = (now - s.startMs) * 0.001;
      const damp = 1 - Math.exp(-10.5 * dt);

      // Smooth orbit damping
      s.yaw += (s.targetYaw - s.yaw) * damp;
      s.pitch += (s.targetPitch - s.pitch) * damp;

      // Smooth flight OR manual zoom/pan damping
      if (s.flight) {
        const u = (now - s.flight.startMs) / Math.max(1, s.flight.durationMs);
        const step = _computeFocusFlight(
          s.flight.startTargetKm, s.flight.startLogScale,
          s.flight.destTargetKm, s.flight.destLogScale, u
        );
        s.curTargetKm.x = step.targetKm.x;
        s.curTargetKm.y = step.targetKm.y;
        s.curTargetKm.z = step.targetKm.z;
        s.curLogScale = step.logScale;
        if (u >= 1) {
          s.curTargetKm.x = s.destTargetKm.x = s.flight.destTargetKm.x;
          s.curTargetKm.y = s.destTargetKm.y = s.flight.destTargetKm.y;
          s.curTargetKm.z = s.destTargetKm.z = s.flight.destTargetKm.z;
          s.curLogScale = s.targetLogScale = s.flight.destLogScale;
          s.pitch = s.targetPitch;
          s.flight = null;
        }
      } else {
        s.curLogScale += (s.targetLogScale - s.curLogScale) * damp;
        s.curTargetKm.x += (s.destTargetKm.x - s.curTargetKm.x) * damp;
        s.curTargetKm.y += (s.destTargetKm.y - s.curTargetKm.y) * damp;
        s.curTargetKm.z += (s.destTargetKm.z - s.curTargetKm.z) * damp;
      }

      const viewScaleKm = Math.pow(10, s.curLogScale);

      // Track camera motion to pick ultra-fast O(N) live projection vs exact 0-collision solver!
      const isDragging = s.pointers.size > 0;
      s.dragging = isDragging;
      const invScale = 1 / Math.max(1e-30, viewScaleKm);
      const camMotion =
        Math.abs(s.yaw - (s._prevYaw ?? s.yaw)) +
        Math.abs(s.pitch - (s._prevPitch ?? s.pitch)) +
        Math.abs(s.curLogScale - (s._prevLog ?? s.curLogScale)) +
        (Math.abs(s.curTargetKm.x - (s._prevTx ?? s.curTargetKm.x)) +
         Math.abs(s.curTargetKm.y - (s._prevTy ?? s.curTargetKm.y)) +
         Math.abs(s.curTargetKm.z - (s._prevTz ?? s.curTargetKm.z))) * invScale * 0.04 +
        (s.flight ? 1 : 0) +
        (isDragging ? 1 : 0);
      s._camMotion = camMotion;
      s._prevYaw = s.yaw;
      s._prevPitch = s.pitch;
      s._prevLog = s.curLogScale;
      s._prevTx = s.curTargetKm.x;
      s._prevTy = s.curTargetKm.y;
      s._prevTz = s.curTargetKm.z;

      const inMotion = camMotion > 0.0008;
      let runFastLabels = false;
      let runExactSolver = false;
      if (inMotion) {
        s._needsExactSolve = true;
        s._lastSolverKey = '';
        s._settleFrames = 0;
        runFastLabels = true;
      } else {
        s._settleFrames = (s._settleFrames || 0) + 1;
        if ((!s._hasInitialSolve && s.flight == null) || ((s._needsExactSolve || s._hudDirty) && s._settleFrames >= 2)) {
          runExactSolver = true;
        } else if (s._needsExactSolve && s._settleFrames < 2) {
          runFastLabels = true;
        }
      }

      // Camera stays at fixed comfortable radius around Floating Origin (0,0,0)!
      const cosP = Math.cos(s.pitch), sinP = Math.sin(s.pitch);
      const camX = SCALE3D_CAM_DIST * cosP * Math.sin(s.yaw);
      const camY = SCALE3D_CAM_DIST * sinP;
      const camZ = SCALE3D_CAM_DIST * cosP * Math.cos(s.yaw);
      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      s.tmpCamPos.set(camX, camY, camZ);
      starfield.position.set(camX, camY, camZ);

      // Update Self-Similar Logarithmic Holographic Grid Floor (always pinned to y=0 km floor!)
      const isNested = _scaleLayout === 'nested';
      const floorYUnits = isNested ? 0 : (-s.curTargetKm.y / Math.max(1e-30, viewScaleKm));
      gridMesh.visible = Math.abs(floorYUnits) < 38;
      if (gridMesh.visible) {
        gridMesh.position.set(0, floorYUnits, 0);
        const decade = Math.floor(s.curLogScale);
        const frac = s.curLogScale - decade;
        const step1Km = Math.pow(10, decade);
        const step2Km = Math.max(1e-30, step1Km * 10);
        const gu = gridMesh.material.uniforms;
        gu.uStep1.value = step1Km / Math.max(1e-30, viewScaleKm);
        gu.uStep2.value = step2Km / Math.max(1e-30, viewScaleKm);
        // Wrap offset modulo step2Km in 64-bit double precision so Float32 shader never jitters!
        const modX = ((s.curTargetKm.x % step2Km) + step2Km) % step2Km;
        const modZ = ((s.curTargetKm.z % step2Km) + step2Km) % step2Km;
        gu.uOffX.value = modX / Math.max(1e-30, viewScaleKm);
        gu.uOffZ.value = modZ / Math.max(1e-30, viewScaleKm);
        gu.uBlend.value = frac;
        gu.uOpacity.value = isNested ? 0.42 : 0.85;
      }

      // Update every 3D object transform, shader uniforms, micro-locator beacons & gather 2D label candidates only when needed
      const items = s.layout?.items || [];
      const needLabels = runFastLabels || runExactSolver;
      const labelCands = needLabels ? [] : null;
      const posKm = s._posKm;
      const xfScratch = s._xf;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const entry = s.entries.get(it.obj.id);
        if (!entry) continue;

        posKm.x = it.xKm; posKm.y = it.yKm; posKm.z = it.zKm;
        const xf = _computeNormalizedTransform(
          posKm,
          it.radiusKm,
          s.curTargetKm,
          viewScaleKm,
          s.tmpCamPos,
          isNested,
          xfScratch
        );

        entry.root.position.set(xf.sx, xf.sy, xf.sz);
        entry.bodyHolder.visible = xf.meshVisible;
        if (entry.ringMesh?.userData?.ringHolder) {
          entry.ringMesh.userData.ringHolder.visible = xf.meshVisible;
          if (xf.meshVisible) entry.ringMesh.userData.ringHolder.scale.setScalar(xf.renderR);
        }
        if (xf.meshVisible) {
          entry.bodyHolder.scale.setScalar(xf.renderR);
          entry.bodyHolder.rotation.y += entry.spinSpeed * dt;
          if (entry.animPivot) entry.animPivot.rotation.z += dt * 2.8;
        }
        entry.hitMesh.scale.setScalar(xf.hitRadius);

        if (_scaleDropActive) {
          let rec = s._xfCache.get(it.obj.id);
          if (!rec) { rec = { sx: 0, sy: 0, sz: 0, renderR: 0, meshVisible: false }; s._xfCache.set(it.obj.id, rec); }
          rec.sx = xf.sx; rec.sy = xf.sy; rec.sz = xf.sz; rec.renderR = xf.renderR; rec.meshVisible = xf.meshVisible;
        }

        // Nested mode holographic translucency: EVERY outer shell larger than the smallest
        // stays translucent glass/hologram so inner worlds remain crisply visible!
        const isFocused = it.obj.id === _scaleFocusId;
        const isRef = it.obj.id === _scaleRefId;
        const isOuterNested = isNested && i > 0;
        const holo = isOuterNested ? 1.0 : 0.0;
        const nestedBaseOp = isFocused ? 0.36 : 0.22;
        const opacity = isOuterNested ? (nestedBaseOp * xf.insideFade) : 1.0;

        if (entry.mainMat && entry.mainMat.uniforms) {
          const u = entry.mainMat.uniforms;
          if (u.uTime) u.uTime.value = elapsedSec;
          if (u.uSelected) u.uSelected.value = isFocused ? 1.0 : 0.0;
          if (u.uHolo) u.uHolo.value = holo;
          if (u.uOpacity) u.uOpacity.value = opacity;
          const alwaysTrans = it.obj.meshType === 'galaxy' || it.obj.meshType === 'universe';
          const wantTrans = alwaysTrans || isOuterNested;
          if (entry.mainMat.transparent !== wantTrans) {
            entry.mainMat.transparent = wantTrans;
            entry.mainMat.depthWrite = !wantTrans;
            entry.mainMat.needsUpdate = true;
          }
          entry.root.renderOrder = isNested ? (i + 1) : 0;
        }
        if (entry.accretionMat?.uniforms) {
          entry.accretionMat.uniforms.uTime.value = elapsedSec;
          entry.accretionMat.uniforms.uOpacity.value = opacity;
        }
        if (entry.coronaSprite) {
          entry.coronaSprite.material.opacity = (isOuterNested ? 0.24 : 0.78) * xf.insideFade;
        }
        if (entry.ringMesh) {
          entry.ringMesh.material.opacity = (it.obj.id === 'saturn' ? 0.90 : 0.45) * (isOuterNested ? 0.45 : 1.0);
        }

        // Micro-locator beacon for tiny sub-pixel objects
        const showBeacon = xf.beaconAlpha > 0.02;
        entry.beaconGrp.visible = showBeacon;
        if (showBeacon) {
          const pulse = 1.0 + 0.14 * Math.sin(elapsedSec * 4.2 + i);
          entry.beaconGrp.scale.setScalar(pulse);
          entry.beaconGrp.lookAt(camera.position);
          entry.bRingMat.opacity = xf.beaconAlpha * (isFocused ? 0.95 : 0.78);
          entry.bDotMat.opacity = xf.beaconAlpha * 0.95;
        }

        // Gather 2D HTML label candidate ONLY when fast-projecting or running exact solver (0 work in steady state!)
        if (needLabels) {
          const lbl = s.labelEls.get(it.obj.id);
          if (lbl) {
            const labelOffsetY = Math.max(xf.renderR * 1.12, showBeacon ? 0.24 : 0.12);
            s.tmpProj.set(xf.sx, xf.sy + labelOffsetY, xf.sz);
            s.tmpProj.project(camera);
            const inFront = s.tmpProj.z > -1 && s.tmpProj.z < 1;
            const px = (s.tmpProj.x * 0.5 + 0.5) * s.width;
            const py = (-s.tmpProj.y * 0.5 + 0.5) * s.height;
            const onScreen = inFront && px > -20 && px < s.width + 20 && py > -48 && py < s.height - 16;
            if (onScreen && !(isNested && !isFocused && !isRef && i !== items.length - 1 && items.length > 4)) {
              const prio = (isFocused ? 1000 : 0) + (isRef ? 500 : 0) + i;
              labelCands.push({ lbl, entry, obj: it.obj, px, py: Math.max(16, py), sx: xf.sx, sy: xf.sy, sz: xf.sz, renderR: xf.renderR, idx: i, isFocused, isRef, showBeacon, prio });
            } else {
              lbl.style.display = 'none';
            }
          }
        }
      }

      // Update optional live 3D Gravity Drop Test race
      if (_scaleDropActive) {
        _updateGravityDropRig(s, dt, s._xfCache);
      }

      // Dual-Path 2D Label Engine:
      //   Path A (Motion): Ultra-fast O(N) <0.15ms live projection, leaders dimmed to 0.25
      //   Path B (Settle / Initial Frame 1): Exact 0-collision solver run ONCE, cached until next motion/HUD update!
      if (runFastLabels) {
        if (s.leadersSvg && s.leadersSvg.style.opacity !== '0.25') s.leadersSvg.style.opacity = '0.25';
        const isCoarse = s._cachedIsCoarse;
        for (let i = 0; i < labelCands.length; i++) {
          const c = labelCands[i];
          const halfW = (c.lbl._s3dW || (isCoarse ? 132 : 112)) * 0.5;
          const lblH = c.lbl._s3dH || (isCoarse ? 44 : 24);
          const lx = _clamp(c.px, halfW + 5, Math.max(halfW + 5, s.width - halfW - 5));
          const ly = _clamp(c.py - 6, lblH + 5, Math.max(lblH + 5, s.height - 5));
          c.lbl.style.display = '';
          c.lbl.style.left = `${lx.toFixed(1)}px`;
          c.lbl.style.top = `${ly.toFixed(1)}px`;
          c.lbl.classList.toggle('focused', c.isFocused);
          c.lbl.classList.toggle('ref', c.isRef);
          c.lbl.classList.toggle('beacon', c.showBeacon);
        }
      } else if (runExactSolver) {
        if (labelCands && labelCands.length) {
          if (s._hudDirty || !s._cachedHudBoxes.length) refreshHudBoxes();
          const isCoarse = s._cachedIsCoarse;
          const hudBoxes = s._cachedHudBoxes;
          const cardBottomObs = s._cachedCardBottomObs;

          // Scale-normalized cache key (accurate across 10^-18 km to 10^24 km!)
          const solverKey = [
            Math.round(s.width), Math.round(s.height), isCoarse ? 1 : 0, isNested ? 1 : 0,
            _scaleLayout, _scaleFocusId, _scaleRefId,
            s.yaw.toFixed(4), s.pitch.toFixed(4), s.curLogScale.toFixed(4),
            (s.curTargetKm.x * invScale).toFixed(3), (s.curTargetKm.y * invScale).toFixed(3), (s.curTargetKm.z * invScale).toFixed(3),
            items.map(x => x.obj.id).join(','),
            s._cachedHudKey
          ].join('|');

          if (s._lastSolverKey !== solverKey) {
            const solveT0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
            s._lastSolverKey = solverKey;

            // Project ALL visible 3D sphere silhouettes & 16-vertex outer-hull ring polygons using hoisted scratch vectors!
            const camRight = s.camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
            const camUp = s.camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
            const _pCen = s._pCen;
            const _pR = s._pR;
            const _pU = s._pU;
            const _pRing = s._pRing;
            const planetDiscs = [];
            const discByIdx = new Map();
            const ringPolys = [];
            const ringByIdx = new Map();

            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              const entry = s.entries.get(it.obj.id);
              if (!entry || !entry.bodyHolder?.visible) continue;
              entry.root.updateMatrixWorld(true);
              entry.bodyHolder.getWorldPosition(_pCen);
              const rWorld = entry.bodyHolder.scale.x;
              _pR.copy(_pCen).addScaledVector(camRight, rWorld).project(camera);
              _pU.copy(_pCen).addScaledVector(camUp, rWorld).project(camera);
              _pCen.project(camera);
              const scx = (_pCen.x * 0.5 + 0.5) * s.width;
              const scy = (-_pCen.y * 0.5 + 0.5) * s.height;
              const erx = (_pR.x * 0.5 + 0.5) * s.width, ery = (-_pR.y * 0.5 + 0.5) * s.height;
              const eux = (_pU.x * 0.5 + 0.5) * s.width, euy = (-_pU.y * 0.5 + 0.5) * s.height;
              const trueRPx = Math.max(Math.hypot(erx - scx, ery - scy), Math.hypot(eux - scx, euy - scy));
              const disc = { idx: i, id: it.obj.id, cx: scx, cy: scy, rawR: trueRPx, r: trueRPx + 4 };
              discByIdx.set(i, disc);
              if (trueRPx >= 0.4 && scx + trueRPx > -4 && scx - trueRPx < s.width + 4 && scy + trueRPx > -4 && scy - trueRPx < s.height + 4) {
                planetDiscs.push(disc);
              }

              const rm = entry.ringMesh;
              if (rm && rm.userData?.ringHolder?.visible) {
                // 16-vertex outer-hull ellipse (1.03 >= 1/cos(pi/16) guarantees full containment of Saturn's true ring edge!)
                const rOut = (rm.userData.ringOuterR || (it.obj.id === 'saturn' ? 2.38 : 1.72)) * 1.03;
                let minRx = Infinity, maxRx = -Infinity, minRy = Infinity, maxRy = -Infinity;
                const pts = [];
                for (let k = 0; k < 16; k++) {
                  const a = (k / 16) * Math.PI * 2;
                  _pRing.set(Math.cos(a) * rOut, Math.sin(a) * rOut, 0).applyMatrix4(rm.matrixWorld).project(camera);
                  const rx = (_pRing.x * 0.5 + 0.5) * s.width;
                  const ry = (-_pRing.y * 0.5 + 0.5) * s.height;
                  pts.push({ x: rx, y: ry });
                  if (rx < minRx) minRx = rx;
                  if (rx > maxRx) maxRx = rx;
                  if (ry < minRy) minRy = ry;
                  if (ry > maxRy) maxRy = ry;
                }
                if (maxRx - minRx >= 4 || maxRy - minRy >= 4) {
                  const rp = {
                    idx: i, id: it.obj.id,
                    minRx, maxRx, minRy, maxRy,
                    l: minRx - 4, r: maxRx + 4, t: minRy - 4, b: maxRy + 4,
                    pts
                  };
                  ringPolys.push(rp);
                  ringByIdx.set(i, rp);
                }
              }
            }

            for (const c of labelCands) {
              const d = discByIdx.get(c.idx);
              if (d) { c.discCx = d.cx; c.discCy = d.cy; c.discR = d.rawR; }
              else { c.discCx = c.px; c.discCy = c.py; c.discR = 0; }
              c.ownRing = ringByIdx.get(c.idx) || null;
            }

            // Order: Largest gas giants first, then mid-giants, then focused/ref & inner rocky worlds!
            labelCands.sort((a, b) => {
              const aGiant = a.discR >= 26 ? 200000 + a.discR : (a.discR >= 11 ? 50000 + a.discR : 0);
              const bGiant = b.discR >= 26 ? 200000 + b.discR : (b.discR >= 11 ? 50000 + b.discR : 0);
              const aKey = aGiant + (a.isFocused ? 10000 : 0) + (a.isRef ? 5000 : 0) + a.idx;
              const bKey = bGiant + (b.isFocused ? 10000 : 0) + (b.isRef ? 5000 : 0) + b.idx;
              return bKey - aKey;
            });

            const boxHitsCircleRaw = (bl, br, bt, bb, cx, cy, r) => {
              const dx = (cx < bl ? bl : cx > br ? br : cx) - cx;
              const dy = (cy < bt ? bt : cy > bb ? bb : cy) - cy;
              return dx * dx + dy * dy < r * r;
            };
            const segHitsCircle = (x1, y1, x2, y2, cx, cy, r, uMin = 0, uMax = 1) => {
              const vx = x2 - x1, vy = y2 - y1;
              const len2 = vx * vx + vy * vy;
              if (len2 < 1e-4) return false;
              let u = ((cx - x1) * vx + (cy - y1) * vy) / len2;
              if (u < uMin) u = uMin; else if (u > uMax) u = uMax;
              const dx = x1 + u * vx - cx, dy = y1 + u * vy - cy;
              return dx * dx + dy * dy < r * r;
            };
            const segHitsBoxRaw = (x1, y1, x2, y2, bl0, br0, bt0, bb0, pad = 0) => {
              const bl = bl0 - pad, br = br0 + pad, bt = bt0 - pad, bb = bb0 + pad;
              let tmin = 0.015, tmax = 0.985;
              const dx = x2 - x1, dy = y2 - y1;
              if (Math.abs(dx) < 1e-5) { if (x1 <= bl || x1 >= br) return false; }
              else {
                let t1 = (bl - x1) / dx, t2 = (br - x1) / dx;
                if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
                if (t1 > tmin) tmin = t1;
                if (t2 < tmax) tmax = t2;
                if (tmin > tmax) return false;
              }
              if (Math.abs(dy) < 1e-5) { if (y1 <= bt || y1 >= bb) return false; }
              else {
                let t1 = (bt - y1) / dy, t2 = (bb - y1) / dy;
                if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
                if (t1 > tmin) tmin = t1;
                if (t2 < tmax) tmax = t2;
                if (tmin > tmax) return false;
              }
              return true;
            };
            const segsCross = (a, b) => {
              const ccw = (ax, ay, bx, by, cx, cy) => (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
              return ccw(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2) !== ccw(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2)
                && ccw(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1) !== ccw(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
            };
            const pointInPoly = (px0, py0, pts) => {
              let inside = false;
              const len = pts.length;
              for (let i = 0, j = len - 1; i < len; j = i++) {
                const a = pts[i], b = pts[j];
                if (((a.y > py0) !== (b.y > py0)) && (px0 < (b.x - a.x) * (py0 - a.y) / (b.y - a.y) + a.x)) inside = !inside;
              }
              return inside;
            };
            // Tight AABB fast-reject on ring poly before point-in-poly / edge-distance scan!
            const pointNearPoly = (px0, py0, rp, pad) => {
              if (px0 < rp.minRx - pad || px0 > rp.maxRx + pad || py0 < rp.minRy - pad || py0 > rp.maxRy + pad) return false;
              const pts = rp.pts;
              if (pointInPoly(px0, py0, pts)) return true;
              if (pad <= 0) return false;
              const pad2 = pad * pad;
              const len = pts.length;
              for (let k = 0; k < len; k++) {
                const a = pts[k], b = pts[k + 1 < len ? k + 1 : 0];
                const ex = b.x - a.x, ey = b.y - a.y;
                const el2 = ex * ex + ey * ey;
                if (el2 > 1e-4) {
                  let u = ((px0 - a.x) * ex + (py0 - a.y) * ey) / el2;
                  if (u < 0) u = 0; else if (u > 1) u = 1;
                  const dx = a.x + u * ex - px0, dy = a.y + u * ey - py0;
                  if (dx * dx + dy * dy < pad2) return true;
                }
              }
              return false;
            };
            const boxHitsRingPolyRaw = (bl, br, bt, bb, rp, pad = 3) => {
              if (br < rp.l - pad || bl > rp.r + pad || bb < rp.t - pad || bt > rp.b + pad) return false;
              const pts = rp.pts;
              for (let k = 0; k < pts.length; k++) {
                const p = pts[k];
                if (p.x >= bl - pad && p.x <= br + pad && p.y >= bt - pad && p.y <= bb + pad) return true;
              }
              const mx = (bl + br) * 0.5, my = (bt + bb) * 0.5;
              if (pointNearPoly(bl, bt, rp, pad) || pointNearPoly(mx, bt, rp, pad) || pointNearPoly(br, bt, rp, pad) ||
                  pointNearPoly(bl, my, rp, pad) || pointNearPoly(mx, my, rp, pad) || pointNearPoly(br, my, rp, pad) ||
                  pointNearPoly(bl, bb, rp, pad) || pointNearPoly(mx, bb, rp, pad) || pointNearPoly(br, bb, rp, pad)) {
                return true;
              }
              return false;
            };
            const segHitsRingPoly = (x1, y1, x2, y2, rp, pad = 2, uMax = 1) => {
              const sxMin = x1 < x2 ? x1 : x2, sxMax = x1 > x2 ? x1 : x2;
              const syMin = y1 < y2 ? y1 : y2, syMax = y1 > y2 ? y1 : y2;
              if (sxMax < rp.l - pad || sxMin > rp.r + pad || syMax < rp.t - pad || syMin > rp.b + pad) return false;
              const steps = 12;
              const dx = x2 - x1, dy = y2 - y1;
              for (let k = 0; k <= steps; k++) {
                const u = (k / steps) * uMax;
                if (pointNearPoly(x1 + dx * u, y1 + dy * u, rp, pad)) return true;
              }
              return false;
            };

            const computeLeaderVariants = (cx, by, halfW, lblH, c) => {
              const cyP = by - lblH * 0.5;
              let ax = c.px, ay = c.py + 2;
              if (isNested) {
                if (cardBottomObs > 0 && ax < (hudBoxes[0]?.raw.r || 0) + 6 && ay < cardBottomObs + 6) {
                  ay = Math.min(s.height - 64, cardBottomObs + 10);
                }
              } else if (c.discR >= 2.5) {
                const dx0 = cx - c.discCx, dy0 = cyP - c.discCy;
                const d0 = Math.hypot(dx0, dy0) || 1;
                let ux = dx0 / d0, uy = dy0 / d0;
                if (c.discR >= 18 && Math.abs(cx - c.discCx) < c.discR * 0.65 && by <= c.discCy - c.discR) {
                  ux = 0; uy = -1;
                }
                let aR = c.discR + 3.0;
                if (c.ownRing) {
                  for (let step = 0; step < 12; step++) {
                    const tx = c.discCx + ux * aR, ty = c.discCy + uy * aR;
                    if (!pointNearPoly(tx, ty, c.ownRing, 2.5)) break;
                    aR += Math.max(3, c.discR * 0.22);
                  }
                }
                ax = _clamp(c.discCx + ux * aR, 4, s.width - 4);
                ay = _clamp(c.discCy + uy * aR, 4, s.height - 4);
              } else {
                const dx0 = cx - c.discCx, dy0 = cyP - c.discCy;
                const d0 = Math.hypot(dx0, dy0) || 1;
                ax = _clamp(c.discCx + (dx0 / d0) * (c.discR + 2.2), 4, s.width - 4);
                ay = _clamp(c.discCy + (dy0 / d0) * (c.discR + 2.2), 4, s.height - 4);
              }

              const vx = ax - cx, vy = ay - cyP;
              if (Math.hypot(vx, vy) < 1e-3) return null;
              const tX = Math.abs(vx) > 1e-4 ? (halfW - 0.5) / Math.abs(vx) : Infinity;
              const tY = Math.abs(vy) > 1e-4 ? (lblH * 0.5 - 0.5) / Math.abs(vy) : Infinity;
              const tEdge = tX < tY ? tX : tY;
              if (tEdge >= 1.0) return null;
              const sx0 = cx + vx * tEdge, sy0 = cyP + vy * tEdge;
              const len0 = Math.hypot(ax - sx0, ay - sy0);
              if (len0 <= 5.5) return null;

              const out = [{ x1: sx0, y1: sy0, x2: ax, y2: ay, len: len0 }];
              const l = cx - halfW + 10, r = cx + halfW - 10;
              const t = by - lblH + 1, b = by - 1;
              const edgeY = ay < cyP ? t : b;
              const edgeX = ax < cx ? (cx - halfW + 1) : (cx + halfW - 1);
              const alts = [[r, edgeY], [l, edgeY], [edgeX, cyP]];
              for (let k = 0; k < 3; k++) {
                const sx = alts[k][0], sy = alts[k][1];
                const lAlt = Math.hypot(ax - sx, ay - sy);
                if (lAlt > 5.5 && Math.hypot(sx - sx0, sy - sy0) > 8) {
                  out.push({ x1: sx, y1: sy, x2: ax, y2: ay, len: lAlt });
                }
              }
              return out;
            };

            const scoreLeader = (seg, c, others, failFast) => {
              let pen = 0, hardBad = false;
              for (let i = 0; i < hudBoxes.length; i++) {
                const hb = hudBoxes[i].seg;
                if (segHitsBoxRaw(seg.x1, seg.y1, seg.x2, seg.y2, hb.l, hb.r, hb.t, hb.b, 0)) {
                  if (failFast) return { pen: 14000, hardBad: true };
                  pen += 14000; hardBad = true;
                }
              }
              for (let i = 0; i < others.length; i++) {
                const ob = others[i].box;
                if (segHitsBoxRaw(seg.x1, seg.y1, seg.x2, seg.y2, ob.l, ob.r, ob.t, ob.b, 3.0)) {
                  if (failFast) return { pen: 13000, hardBad: true };
                  pen += 13000; hardBad = true;
                }
              }
              if (!isNested) {
                for (let i = 0; i < planetDiscs.length; i++) {
                  const pd = planetDiscs[i];
                  if (pd.idx === c.idx) {
                    if (segHitsCircle(seg.x1, seg.y1, seg.x2, seg.y2, pd.cx, pd.cy, pd.rawR + 0.6, 0, 0.88)) {
                      if (failFast) return { pen: 14000, hardBad: true };
                      pen += 14000; hardBad = true;
                    }
                  } else if (segHitsCircle(seg.x1, seg.y1, seg.x2, seg.y2, pd.cx, pd.cy, pd.rawR + (pd.rawR >= 10 ? 3.2 : 1.8), 0, 1)) {
                    if (failFast) return { pen: 14000, hardBad: true };
                    pen += 14000; hardBad = true;
                  }
                }
                for (let i = 0; i < ringPolys.length; i++) {
                  const rp = ringPolys[i];
                  if (rp.idx === c.idx) {
                    if (segHitsRingPoly(seg.x1, seg.y1, seg.x2, seg.y2, rp, 1.5, 0.85)) {
                      if (failFast) return { pen: 12000, hardBad: true };
                      pen += 12000; hardBad = true;
                    }
                  } else if (segHitsRingPoly(seg.x1, seg.y1, seg.x2, seg.y2, rp, 2.5, 1)) {
                    if (failFast) return { pen: 14000, hardBad: true };
                    pen += 14000; hardBad = true;
                  }
                }
              }
              for (let i = 0; i < others.length; i++) {
                if (others[i].seg && segsCross(seg, others[i].seg)) pen += 180;
              }
              return { pen, hardBad };
            };

            const evalSlot = (tx, ty, halfW, lblH, c, others, bestCleanScore = Infinity) => {
              const requireClean = bestCleanScore < Infinity;
              const dxC = tx - c.discCx, dyC = (ty - lblH * 0.5) - c.discCy;
              // Exact lossless branch-and-bound: since score = dist + segCost + pen >= dist, prune immediately!
              if (requireClean && (dxC * dxC + dyC * dyC >= bestCleanScore * bestCleanScore)) return null;

              const bl = tx - halfW, br = tx + halfW, bt = ty - lblH, bb = ty;
              const pl = bl - 3, pr = br + 3, pt = bt - 3, pb = bb + 3;
              for (let i = 0; i < hudBoxes.length; i++) {
                const hp = hudBoxes[i].pad;
                if (!(pr <= hp.l || pl >= hp.r || pb <= hp.t || pt >= hp.b)) return null;
              }
              for (let i = 0; i < others.length; i++) {
                const op = others[i].padBox;
                if (!(pr <= op.l || pl >= op.r || pb <= op.t || pt >= op.b)) return null;
              }

              let pen = 0;
              let hardBad = false;
              if (!isNested) {
                for (let i = 0; i < planetDiscs.length; i++) {
                  const pd = planetDiscs[i];
                  if (boxHitsCircleRaw(bl, br, bt, bb, pd.cx, pd.cy, pd.rawR + 2.8)) {
                    if (requireClean) return null;
                    pen += pd.idx === c.idx ? 14000 : 18000;
                    hardBad = true;
                  }
                }
                for (let i = 0; i < ringPolys.length; i++) {
                  if (boxHitsRingPolyRaw(bl, br, bt, bb, ringPolys[i], 3.2)) {
                    if (requireClean) return null;
                    pen += 18000;
                    hardBad = true;
                  }
                }
              }

              // Ensure this label box never covers ANY already-placed leader segment!
              for (let i = 0; i < others.length; i++) {
                const os = others[i].seg;
                if (os && segHitsBoxRaw(os.x1, os.y1, os.x2, os.y2, bl, br, bt, bb, 3.0)) {
                  if (requireClean) return null;
                  pen += 13000; hardBad = true;
                }
              }

              const variants = computeLeaderVariants(tx, ty, halfW, lblH, c);
              let seg = null;
              if (variants) {
                let bestSeg = null, bestSegScore = Infinity, bestSegHard = false;
                for (let v = 0; v < variants.length; v++) {
                  const cand = variants[v];
                  const sc = scoreLeader(cand, c, others, requireClean);
                  const total = sc.pen + cand.len * 0.55 + (v > 0 ? 18 : 0);
                  if (total < bestSegScore) {
                    bestSegScore = total;
                    bestSeg = cand;
                    bestSegHard = sc.hardBad;
                  }
                  if (!sc.hardBad && v === 0) break;
                }
                if (requireClean && bestSegHard) return null;
                seg = bestSeg;
                pen += bestSegScore - (bestSeg ? bestSeg.len * 0.55 : 0);
                if (bestSegHard) hardBad = true;
              }

              if (!isNested) {
                const throatR = isCoarse ? 52 : 38;
                let nearTinyPeers = 0, smallerLeftPeers = 0;
                for (let i = 0; i < planetDiscs.length; i++) {
                  const pd = planetDiscs[i];
                  if (pd.idx === c.idx) continue;
                  if (pd.rawR < 10 && boxHitsCircleRaw(bl, br, bt, bb, pd.cx, pd.cy, throatR)) nearTinyPeers++;
                  if (pd.rawR < c.discR * 0.6 && pd.cx < c.discCx - 6) smallerLeftPeers++;
                }
                if (nearTinyPeers >= 2) pen += nearTinyPeers * 140;
                if (c.discR >= 11 && c.discR < 26 && smallerLeftPeers >= 2 && tx < c.discCx - 12) {
                  pen += 280;
                }
              }

              const dist = Math.hypot(dxC, dyC);
              const segCost = seg ? seg.len * 0.55 : 0;
              const score = dist + segCost + pen;
              if (requireClean && score >= bestCleanScore) return null;
              const box = { l: bl, r: br, t: bt, b: bb };
              const padBox = { l: pl, r: pr, t: pt, b: pb };
              return { tx, ty, box, padBox, seg, score, hardBad };
            };

            const findBestSlot = (c, halfW, lblH, others, fine = false) => {
              const minX = halfW + 5, maxX = Math.max(minX, s.width - halfW - 5);
              const minBottomY = lblH + 5, maxBottomY = Math.max(minBottomY, s.height - 5);

              // Fast-path canonical spot right above planet (especially Saturn & Jupiter!)
              const canonX = _clamp(c.discCx, minX, maxX);
              const canonY = _clamp(isNested ? (c.py - 8) : (c.discCy - c.discR - 10), minBottomY, maxBottomY);
              let best = evalSlot(canonX, canonY, halfW, lblH, c, others, Infinity);
              if (best && !best.hardBad && (!best.seg || best.seg.len <= 18)) return best;

              // Pass 1 uses coarser 22x18 grid; fine 10x8 grid runs only when hardBad refinement is needed!
              const gxStep = fine ? 10 : 22;
              const gyStep = fine ? 8 : 18;
              let bestClean = (best && !best.hardBad) ? best.score : Infinity;
              for (let ty = minBottomY; ty <= maxBottomY; ty += gyStep) {
                for (let tx = minX; tx <= maxX; tx += gxStep) {
                  const res = evalSlot(tx, ty, halfW, lblH, c, others, bestClean);
                  if (res && (!best || res.score < best.score)) {
                    best = res;
                    if (!res.hardBad && res.score < bestClean) bestClean = res.score;
                  }
                }
              }
              // Probe exact bottom margin too
              for (let tx = minX; tx <= maxX; tx += gxStep) {
                const res = evalSlot(tx, maxBottomY, halfW, lblH, c, others, bestClean);
                if (res && (!best || res.score < best.score)) {
                  best = res;
                  if (!res.hardBad && res.score < bestClean) bestClean = res.score;
                }
              }
              return best;
            };

            // Measure cached label DOM box dimensions ONLY once (or after resize/coarse toggle!)
            const minW = isCoarse ? 132 : 112;
            const minH = isCoarse ? 44 : 24;
            for (const c of labelCands) {
              if (!c.lbl._s3dW || s._lblDimsDirty) {
                c.lbl.style.display = '';
                c.lbl._s3dW = Math.max(c.lbl.offsetWidth || 0, minW);
                c.lbl._s3dH = Math.max(c.lbl.offsetHeight || 0, minH);
              }
              c.lblW = c.lbl._s3dW;
              c.lblH = c.lbl._s3dH;
              c.halfW = c.lblW * 0.5;
            }
            s._lblDimsDirty = false;

            const countBadAndScore = (arr) => {
              let bad = 0, total = 0;
              for (let k = 0; k < arr.length; k++) {
                const oth = arr.filter((_, m) => m !== k);
                const r = evalSlot(arr[k].tx, arr[k].ty, arr[k].c.halfW, arr[k].c.lblH, arr[k].c, oth, Infinity);
                if (!r || r.hardBad) bad++;
                total += r ? r.score : 99999;
              }
              return { bad, total };
            };

            const relaxPlacement = (arr, maxSweeps = 4) => {
              for (let sweep = 0; sweep < maxSweeps; sweep++) {
                let improved = false;
                for (let i = 0; i < arr.length; i++) {
                  const cur = arr[i];
                  const others = arr.filter((_, j) => j !== i);
                  const recheck = evalSlot(cur.tx, cur.ty, cur.c.halfW, cur.c.lblH, cur.c, others, Infinity);
                  const isBad = !recheck || recheck.hardBad;
                  const longLeader = !isBad && recheck.seg && recheck.seg.len > 145;
                  if (!isBad && !longLeader) continue;
                  // Only engage fine 10x8 refinement when hardBad === true!
                  const better = findBestSlot(cur.c, cur.c.halfW, cur.c.lblH, others, isBad);
                  if (better && (!recheck || better.score + 2 < recheck.score)) {
                    arr[i] = { c: cur.c, ...better };
                    improved = true;
                  }
                }
                let curStats = countBadAndScore(arr);
                if (curStats.bad > 0) {
                  for (let i = 0; i < arr.length && curStats.bad > 0; i++) {
                    const cur = arr[i];
                    const others = arr.filter((_, j) => j !== i);
                    const rec = evalSlot(cur.tx, cur.ty, cur.c.halfW, cur.c.lblH, cur.c, others, Infinity);
                    if (rec && !rec.hardBad) continue;
                    const partnerIdx = [];
                    for (let j = 0; j < arr.length; j++) {
                      if (j === i) continue;
                      const nb = arr[j];
                      const direct = (rec && rec.seg && segHitsBoxRaw(rec.seg.x1, rec.seg.y1, rec.seg.x2, rec.seg.y2, nb.box.l, nb.box.r, nb.box.t, nb.box.b, 3.5))
                        || (nb.seg && segHitsBoxRaw(nb.seg.x1, nb.seg.y1, nb.seg.x2, nb.seg.y2, cur.box.l, cur.box.r, cur.box.t, cur.box.b, 3.5));
                      partnerIdx.push({ j, direct });
                    }
                    partnerIdx.sort((a, b) => (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
                    for (let p = 0; p < partnerIdx.length; p++) {
                      const j = partnerIdx[p].j;
                      const nb = arr[j];
                      const rest = arr.filter((_, m) => m !== i && m !== j);
                      let newI = findBestSlot(cur.c, cur.c.halfW, cur.c.lblH, rest, false);
                      if (!newI || newI.hardBad) newI = findBestSlot(cur.c, cur.c.halfW, cur.c.lblH, rest, true);
                      if (!newI || newI.hardBad) continue;
                      const restWithI = rest.concat([{ c: cur.c, ...newI }]);
                      let newJ = findBestSlot(nb.c, nb.c.halfW, nb.c.lblH, restWithI, false);
                      if (!newJ || newJ.hardBad) newJ = findBestSlot(nb.c, nb.c.halfW, nb.c.lblH, restWithI, true);
                      if (!newJ) continue;
                      const trial = arr.slice();
                      trial[i] = { c: cur.c, ...newI };
                      trial[j] = { c: nb.c, ...newJ };
                      const tStats = countBadAndScore(trial);
                      if (tStats.bad < curStats.bad || (tStats.bad === curStats.bad && tStats.total + 25 < curStats.total)) {
                        arr[i] = trial[i];
                        arr[j] = trial[j];
                        curStats = tStats;
                        improved = true;
                        break;
                      }
                    }
                  }
                }
                if (!improved) break;
              }
            };

            const runGreedyAndRelax = (orderedCands) => {
              const arr = [];
              for (const c of orderedCands) {
                let best = findBestSlot(c, c.halfW, c.lblH, arr, false);
                if (!best || best.hardBad) {
                  const fineBest = findBestSlot(c, c.halfW, c.lblH, arr, true);
                  if (fineBest && (!best || fineBest.score < best.score)) best = fineBest;
                }
                if (best) arr.push({ c, ...best });
              }
              relaxPlacement(arr, 3);
              return arr;
            };

            let placed = runGreedyAndRelax(labelCands);

            const p1Stats = countBadAndScore(placed);
            if (p1Stats.bad > 0 && labelCands.length > 2) {
              const badIds = new Set();
              for (let k = 0; k < placed.length; k++) {
                const oth = placed.filter((_, m) => m !== k);
                const r = evalSlot(placed[k].tx, placed[k].ty, placed[k].c.halfW, placed[k].c.lblH, placed[k].c, oth, Infinity);
                if (!r || r.hardBad) badIds.add(placed[k].c.obj.id);
              }
              const altOrder = labelCands.slice().sort((a, b) => {
                const aG = a.discR >= 26 ? 2 : (badIds.has(a.obj.id) ? 1 : 0);
                const bG = b.discR >= 26 ? 2 : (badIds.has(b.obj.id) ? 1 : 0);
                return bG - aG;
              });
              const altPlaced = runGreedyAndRelax(altOrder);
              const altStats = countBadAndScore(altPlaced);
              if (altStats.bad < p1Stats.bad || (altStats.bad === p1Stats.bad && altStats.total < p1Stats.total)) {
                placed = altPlaced;
              }
            }

            const finalPlaced = [];
            for (let i = 0; i < placed.length; i++) {
              const cur = placed[i];
              const check = evalSlot(cur.tx, cur.ty, cur.c.halfW, cur.c.lblH, cur.c, finalPlaced, Infinity);
              if (check && (!check.hardBad || (items.length <= 8 && !isNested) || cur.c.isFocused || cur.c.isRef)) {
                finalPlaced.push({ ...cur, seg: cur.seg || check.seg });
              }
            }
            if (finalPlaced.length < placed.length) {
              relaxPlacement(finalPlaced, 3);
            }
            // Final full-peer leader anchor refinement (<0.05ms): ensures every leader avoids ALL final labels!
            for (let i = 0; i < finalPlaced.length; i++) {
              const p = finalPlaced[i];
              const oth = finalPlaced.filter((_, j) => j !== i);
              const variants = computeLeaderVariants(p.tx, p.ty, p.c.halfW, p.c.lblH, p.c);
              if (!variants) { p.seg = null; continue; }
              let bestSeg = null, bestScore = Infinity;
              for (let v = 0; v < variants.length; v++) {
                const cand = variants[v];
                const sc = scoreLeader(cand, p.c, oth, false);
                const tot = sc.pen + cand.len * 0.55 + (v > 0 ? 18 : 0);
                if (tot < bestScore) { bestScore = tot; bestSeg = cand; }
              }
              p.seg = bestSeg;
            }

            const shownIds = new Set();
            const leaderSegments = [];
            for (const p of finalPlaced) {
              const { c, tx, ty, seg } = p;
              shownIds.add(c.obj.id);
              c.lbl.style.display = '';
              c.lbl.style.left = `${tx.toFixed(1)}px`;
              c.lbl.style.top = `${ty.toFixed(1)}px`;
              c.lbl.classList.toggle('focused', c.isFocused);
              c.lbl.classList.toggle('ref', c.isRef);
              c.lbl.classList.toggle('beacon', c.showBeacon);
              if (seg) {
                const col = (c.isFocused || c.idx < 4) ? '#ffd466' : '#7ef2ff';
                leaderSegments.push(
                  `<line x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="rgba(4,10,24,0.88)" stroke-width="3.6" stroke-linecap="round"/>` +
                  `<line x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="${col}" stroke-opacity="0.92" stroke-width="1.65" stroke-dasharray="4 3" stroke-linecap="round"/>` +
                  `<circle cx="${seg.x2.toFixed(1)}" cy="${seg.y2.toFixed(1)}" r="3.6" fill="rgba(4,10,24,0.9)" stroke="${col}" stroke-width="1.6"/>`
                );
              }
            }
            for (const c of labelCands) {
              if (!shownIds.has(c.obj.id)) c.lbl.style.display = 'none';
            }
            if (s.leadersSvg) {
              const svgMarkup = leaderSegments.join('');
              if (s._lastLeaderSvg !== svgMarkup) {
                s._lastLeaderSvg = svgMarkup;
                s.leadersSvg.innerHTML = svgMarkup;
              }
            }
            const solveT1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
            s._perf.lastSolveMs = Math.max(0, solveT1 - solveT0);
            s._perf.solveCount++;
          }
          if (s.leadersSvg && s.leadersSvg.style.opacity !== '1') s.leadersSvg.style.opacity = '1';
          s._needsExactSolve = false;
          s._hasInitialSolve = true;
        } else {
          s._lastSolverKey = '';
          if (s.leadersSvg && s._lastLeaderSvg) {
            s._lastLeaderSvg = '';
            s.leadersSvg.innerHTML = '';
          }
          if (s.leadersSvg && s.leadersSvg.style.opacity !== '1') s.leadersSvg.style.opacity = '1';
          s._needsExactSolve = false;
          s._hasInitialSolve = true;
        }
      }

      // Update live calibrated metric Scale Bar (bottom-left) only when zoom changes!
      if (Math.abs(s.curLogScale - s._lastBarLog) > 1e-4) {
        s._lastBarLog = s.curLogScale;
        const sb = _computeScaleBar(viewScaleKm, s.height, SCALE3D_FOV_DEG, SCALE3D_CAM_DIST);
        if (s.rulerBarEl) s.rulerBarEl.style.width = `${sb.barPx.toFixed(1)}px`;
        if (s.rulerLabelEl) s.rulerLabelEl.textContent = sb.label;
        if (s.rulerRefEl) s.rulerRefEl.textContent = `· ${sb.refLabel}`;
      }

      renderer.render(scene, camera);

      // Record rolling performance metrics (avgFrameMs = actual CPU+WebGL frame work, fps = achieved Hz)
      const frameT1 = typeof performance !== 'undefined' ? performance.now() : now;
      const perf = s._perf;
      perf.workRing[perf.ringIdx] = Math.max(0, frameT1 - frameT0);
      perf.dtRing[perf.ringIdx] = rawDtMs;
      perf.ringIdx = (perf.ringIdx + 1) % 60;
      if (perf.ringCount < 60) perf.ringCount++;
      let sumWork = 0, sumDt = 0;
      for (let k = 0; k < perf.ringCount; k++) { sumWork += perf.workRing[k]; sumDt += perf.dtRing[k]; }
      perf.avgFrameMs = sumWork / perf.ringCount;
      const avgDt = sumDt / perf.ringCount;
      perf.fps = avgDt > 0 ? Math.min(120, Math.round(1000 / avgDt)) : 0;

      s.raf = requestAnimationFrame(tick);
    };

    s.raf = requestAnimationFrame(tick);
  }

  function _renderScaleTab(bodyEl) {
    // Preserve live WebGL context if already mounted inside this bodyEl!
    if (_scale3d && _scale3d.stageEl && bodyEl.contains(_scale3d.stageEl)) {
      _syncScale3DState({ focusId: _scaleFocusId });
      return;
    }
    _destroyScale3D();

    bodyEl.innerHTML =
      '<div class="s3d-root">' +
        '<div class="s3d-top-bar">' +
          '<div class="s3d-presets" role="group" aria-label="Scale Comparison Presets">' +
            SCALE_PRESETS.map(p =>
              `<button type="button" class="s3d-preset-btn ${p.id === _scalePresetId ? 'on' : ''}" data-s3d-preset="${p.id}">${_esc(p.label)}</button>`
            ).join('') +
          '</div>' +
          '<div class="s3d-modes" role="tablist" aria-label="3D Layout Mode">' +
            `<button type="button" class="s3d-mode-btn ${_scaleLayout === 'lineup' ? 'on' : ''}" data-s3d-layout="lineup" role="tab">📏 Lineup</button>` +
            `<button type="button" class="s3d-mode-btn ${_scaleLayout === 'nested' ? 'on' : ''}" data-s3d-layout="nested" role="tab">🎯 Nested</button>` +
            `<button type="button" class="s3d-mode-btn ${_scaleLayout === 'orbit' ? 'on' : ''}" data-s3d-layout="orbit" role="tab">🪐 Orbit Ring</button>` +
          '</div>' +
        '</div>' +

        '<div class="s3d-stage" id="s3d-stage" aria-label="Interactive 3D Universe Size Comparison Viewport">' +
          '<svg class="s3d-leaders" id="s3d-leaders" aria-hidden="true"></svg>' +
          '<div class="s3d-labels-layer" id="s3d-labels-layer"></div>' +
          '<div class="s3d-hud-tl" id="s3d-hud-tl"></div>' +
          '<div class="s3d-hud-tr">' +
            '<div class="s3d-hint-pill" id="s3d-hint-pill">Drag: Orbit · Shift/2-Finger: Pan · Scroll/Pinch: Zoom · Tap: Focus</div>' +
          '</div>' +
          '<div class="s3d-drop-pill" id="s3d-drop-pill" aria-live="polite"></div>' +
          '<div class="s3d-toast" id="s3d-toast" role="status" aria-live="polite"></div>' +
          '<div class="s3d-hud-bl" aria-label="Dynamic Metric Scale Bar">' +
            '<div class="s3d-ruler-top"><span id="s3d-ruler-label">10,000 km</span><span class="s3d-ruler-ref" id="s3d-ruler-ref">· 0.78 D⊕</span></div>' +
            '<div class="s3d-ruler-bar" id="s3d-ruler-bar"></div>' +
          '</div>' +
          '<div class="s3d-hud-br">' +
            '<button type="button" class="s3d-cam-btn" id="s3d-drop-btn" data-s3d-action="drop" title="Live Gravity Drop Comparison" aria-pressed="false">🍎 Drop</button>' +
            '<button type="button" class="s3d-cam-btn" id="s3d-snap-btn" data-s3d-action="snapshot" title="Save Postcard Snapshot" aria-label="Save Postcard Snapshot">📸</button>' +
            '<button type="button" class="s3d-cam-btn" data-s3d-action="zoom-in" title="Zoom In" aria-label="Zoom In">+</button>' +
            '<button type="button" class="s3d-cam-btn" data-s3d-action="zoom-out" title="Zoom Out" aria-label="Zoom Out">−</button>' +
            '<button type="button" class="s3d-cam-btn" data-s3d-action="fit" title="Fit All Objects in View">⤢ Fit All</button>' +
            '<button type="button" class="s3d-cam-btn" data-s3d-action="reset" title="Reset Camera & Fit All">↺ Reset</button>' +
          '</div>' +
        '</div>' +

        '<div class="s3d-tray-wrap">' +
          '<div class="s3d-tray-head">' +
            '<div class="v9-card-kicker" id="s3d-active-count">ACTIVE IN 3D SANDBOX</div>' +
          '</div>' +
          '<div class="s3d-tray" id="s3d-active-tray"></div>' +
        '</div>' +

        '<div class="s3d-catalog-wrap">' +
          '<div class="s3d-cat-row">' +
            SCALE_CATEGORIES.map(c =>
              `<button type="button" class="s3d-cat-btn ${c.id === _scaleCat ? 'on' : ''}" data-s3d-cat="${c.id}">${_esc(c.label)}</button>`
            ).join('') +
            `<input type="search" id="s3d-search-input" class="s3d-search" placeholder="Search 48 cosmic objects (e.g. Proton, DNA, Saturn, Milky Way)…" value="${_esc(_scaleSearch)}" aria-label="Search cosmic objects to add"/>` +
          '</div>' +
          '<div class="s3d-add-grid" id="s3d-add-grid"></div>' +
        '</div>' +

        '<details class="s3d-grav-details">' +
          '<summary class="s3d-grav-summary"><span>⚖ WEIGHT &amp; JUMP HEIGHT SIMULATOR (FOCUSED WORLD)</span><span>▾ Expand</span></summary>' +
          '<div class="s3d-grav-inner">' +
            '<div class="v9-slider-row">' +
              '<label for="v9-mass-slider">Your Earth Mass:</label>' +
              `<strong id="v9-mass-val">${_massKg} kg</strong>` +
            '</div>' +
            `<input type="range" id="v9-mass-slider" class="v9-range" min="20" max="120" step="1" value="${_massKg}" aria-label="Earth mass in kilograms"/>` +
            '<div class="v9-grav-cols" id="v9-grav-cols"></div>' +
          '</div>' +
        '</details>' +
      '</div>';

    const stageEl = bodyEl.querySelector('#s3d-stage');
    _mountScale3D(stageEl);
    _updateScaleHudReadout();
    _renderScaleActiveTray();
    _renderScaleCatalogUI();
    _updateGravityReadout();
  }

  function _updateGravityReadout() {
    const host = _labEl?.querySelector('#v9-grav-cols');
    const valEl = _labEl?.querySelector('#v9-mass-val');
    if (valEl) valEl.textContent = `${_massKg} kg (${Math.round(_massKg * 2.2046)} lb)`;
    if (!host) return;
    const catObj = SCALE_CATALOG_MAP.get(_scaleFocusId);
    const target = (catObj && catObj.gravityG > 0)
      ? { name: catObj.name, icon: catObj.icon, gravityG: catObj.gravityG }
      : _getWorldInfo(_labBodyId === 'voyager1' ? 'pluto' : _labBodyId);
    const g = Math.max(0.0003, target.gravityG);
    const earthJumpM = 0.50;
    const targWeightKg = _massKg * g;
    const rawJumpM = earthJumpM / g;
    const jumpStr = rawJumpM > 45
      ? `${Math.round(rawJumpM).toLocaleString()} m (near-orbit leap!)`
      : rawJumpM >= 10
        ? `${rawJumpM.toFixed(1)} m (${Math.round(rawJumpM * 3.281)} ft)`
        : `${rawJumpM.toFixed(2)} m (${(rawJumpM * 3.281).toFixed(1)} ft)`;
    const eBarPct = _clamp((earthJumpM / Math.max(earthJumpM, Math.min(rawJumpM, 12))) * 100, 8, 100);
    const tBarPct = _clamp((Math.min(rawJumpM, 12) / Math.max(earthJumpM, Math.min(rawJumpM, 12))) * 100, 6, 100);

    const earthNewtons = Math.round(_massKg * 9.81);
    const targNewtons = Math.round(targWeightKg * 9.81);
    host.innerHTML =
      '<div class="v9-grav-box">' +
        '<div class="v9-gb-lbl">🌍 On Earth (1.00g)</div>' +
        `<div class="v9-gb-wt">${earthNewtons} N <small style="font-size:11px;opacity:.75">(${_massKg.toFixed(0)} kg mass)</small></div>` +
        `<div class="v9-gb-sub">Vertical Jump: <b>0.50 m</b> (1.6 ft)</div>` +
        `<div class="v9-jump-bar"><i style="width:${eBarPct.toFixed(1)}%;background:#6ee7ff"></i></div>` +
      '</div>' +
      '<div class="v9-grav-box target">' +
        `<div class="v9-gb-lbl">${target.icon} On ${_esc(target.name)} (${g >= 0.1 ? g.toFixed(2) : g.toFixed(3)}g)</div>` +
        `<div class="v9-gb-wt">${targNewtons.toLocaleString()} N <small style="font-size:11px;opacity:.75">(feels like ${targWeightKg < 10 ? targWeightKg.toFixed(2) : targWeightKg.toFixed(1)} kg)</small></div>` +
        `<div class="v9-gb-sub">Vertical Jump: <b>${_esc(jumpStr)}</b></div>` +
        `<div class="v9-jump-bar"><i style="width:${tBarPct.toFixed(1)}%;background:#ffd166"></i></div>` +
      '</div>' +
      `<div class="v9-grav-tip">Your mass stays ${_massKg} kg everywhere — gravity changes your weight! ${g < 0.25 ? 'Every step turns into a slow-motion cosmic bound!' : g < 0.78 ? 'Noticeably lighter than Earth — every stride feels springy and you can leap nearly 3× higher!' : g <= 1.25 ? 'Walking here would feel surprisingly close to Earth’s pull.' : g <= 1.8 ? 'Noticeably heavier than Earth — every footstep takes extra muscle.' : 'Lifting a spacesuit boot feels superhumanly heavy.'}</div>`;
  }

  function _renderLightTimeTab(bodyEl) {
    const target = _getWorldInfo(_labBodyId);
    const d = _computeLiveEarthDistance(_labBodyId);
    const oneWay = d.sec;
    const roundTrip = d.sec * 2;
    const isRealTime = oneWay > 0 && oneWay <= 3.5;

    let insight;
    if (oneWay < 3) insight = 'Light crosses the Earth–Moon gap in just 1.28 seconds—why Apollo astronauts had a crisp 2.6-second pause before Mission Control replied!';
    else if (oneWay < 1500) insight = 'Too slow for a live joystick! Mars rovers navigate autonomously because radio commands take minutes each way.';
    else if (oneWay < 12000) insight = 'Deep Space Network 70-meter dishes listen for faint whispers traveling over an hour at 299,792 km/s.';
    else insight = 'At the Solar System’s edge, an entire workday passes before a single radio ping reaches the spacecraft and returns.';

    bodyEl.innerHTML =
      '<div class="v9-card v9-light-card">' +
        '<div class="v9-light-top">' +
          '<div>' +
            `<div class="v9-card-kicker">LIVE J2000 HELIOCENTRIC TELEMETRY · ${_esc(d.dateStr)}</div>` +
            `<div class="v9-scale-headline">Earth ↔ ${_esc(target.name)}: ${_esc(_fmtDistBrief(d.km, d.au))}</div>` +
          '</div>' +
          `<button type="button" class="v9-btn v9-btn-primary" id="v9-ping-btn">📡 Ping Earth</button>` +
        '</div>' +
        '<div class="v9-radio-track">' +
          '<div class="v9-rt-node"><span class="v9-rt-ic">🌍</span><span>Earth DSN</span></div>' +
          '<div class="v9-rt-lane" id="v9-rt-lane">' +
            '<div class="v9-rt-line"></div>' +
            '<div class="v9-rt-wave" id="v9-rt-wave"></div>' +
            '<div class="v9-rt-packet hidden" id="v9-rt-packet"><span>c</span></div>' +
          '</div>' +
          `<div class="v9-rt-node"><span class="v9-rt-ic">${target.icon}</span><span>${_esc(target.name)}</span></div>` +
        '</div>' +
        '<div class="v9-ping-status" id="v9-ping-status">' +
          `Ready to transmit at <b>c = 299,792 km/s</b> · ${isRealTime ? '<b>1:1 Real-Time Link</b>' : 'Tap <b>Ping Earth</b> to watch light travel live!'}` +
        '</div>' +
        '<div class="v9-light-metrics">' +
          `<div class="v9-lm-box"><div class="v9-lm-k">1-WAY LIGHT TIME</div><div class="v9-lm-v">${_esc(_fmtDurationSec(oneWay))}</div></div>` +
          `<div class="v9-lm-box"><div class="v9-lm-k">ROUND-TRIP RADIO DELAY</div><div class="v9-lm-v gold">${_esc(_fmtDurationSec(roundTrip))}</div></div>` +
          `<div class="v9-lm-box"><div class="v9-lm-k">DISTANCE (KM)</div><div class="v9-lm-v">${Math.round(d.km).toLocaleString()}</div></div>` +
        '</div>' +
        `<div class="v9-grav-tip">${_esc(insight)}</div>` +
      '</div>';
  }

  function _stopPingAnim() {
    if (_pingRaf) { cancelAnimationFrame(_pingRaf); _pingRaf = 0; }
    _pingAnim = null;
  }

  function _triggerRadioPing() {
    _stopPingAnim();
    const d = _computeLiveEarthDistance(_labBodyId);
    const oneWaySec = Math.max(0.1, d.sec);
    const isRealTime = oneWaySec <= 3.5;
    const visualOneWayMs = isRealTime ? oneWaySec * 1000 : 2100;
    const speedFactor = isRealTime ? 1 : (oneWaySec * 1000) / visualOneWayMs;
    const pkt = _labEl?.querySelector('#v9-rt-packet');
    const wave = _labEl?.querySelector('#v9-rt-wave');
    const status = _labEl?.querySelector('#v9-ping-status');
    const targetName = _getWorldInfo(_labBodyId).name;
    if (!pkt || !status) return;

    pkt.classList.remove('hidden', 'return');
    _audio()?.tone?.(740, { type: 'sine', dur: 0.22, vol: 0.08, slide: 1120, echo: true });

    const startMs = performance.now();
    let echoed = false;
    _pingAnim = { startMs, oneWaySec, visualOneWayMs };

    const step = now => {
      if (!_labOpen || _labTab !== 'light' || !_pingAnim) { _stopPingAnim(); return; }
      const elapsed = now - startMs;
      const totalVis = visualOneWayMs * 2;
      if (elapsed <= visualOneWayMs) {
        const u = _clamp(elapsed / visualOneWayMs, 0, 1);
        pkt.style.left = `${(u * 100).toFixed(2)}%`;
        if (wave) wave.style.width = `${(u * 100).toFixed(2)}%`;
        const simSec = u * oneWaySec;
        status.innerHTML = `<b>OUTBOUND → ${_esc(targetName)}</b> · Elapsed: <b>${_esc(_fmtDurationSec(simSec))}</b> / ${_esc(_fmtDurationSec(oneWaySec))}` +
          (isRealTime ? ' <span class="v9-rt-badge">1× REAL TIME</span>' : ` <span class="v9-rt-badge">${Math.round(speedFactor).toLocaleString()}× TIME-LAPSE</span>`);
      } else if (elapsed <= totalVis) {
        if (!echoed) {
          echoed = true;
          pkt.classList.add('return');
          _audio()?.tone?.(988, { type: 'triangle', dur: 0.2, vol: 0.075, slide: 660, echo: true });
        }
        const u = _clamp((elapsed - visualOneWayMs) / visualOneWayMs, 0, 1);
        pkt.style.left = `${((1 - u) * 100).toFixed(2)}%`;
        if (wave) wave.style.width = `${((1 - u) * 100).toFixed(2)}%`;
        const simSec = oneWaySec + u * oneWaySec;
        status.innerHTML = `<b>ECHO RETURN → Earth</b> · Round-trip: <b>${_esc(_fmtDurationSec(simSec))}</b> / ${_esc(_fmtDurationSec(oneWaySec * 2))}`;
      } else {
        pkt.style.left = '0%';
        pkt.classList.add('hidden');
        if (wave) wave.style.width = '0%';
        status.innerHTML = `✅ <b>SIGNAL RECEIVED AT EARTH!</b> Total round-trip light delay: <b>${_esc(_fmtDurationSec(oneWaySec * 2))}</b>`;
        _audio()?.tone?.(1318.5, { type: 'sine', dur: 0.34, vol: 0.08, echo: true });
        _stopPingAnim();
        return;
      }
      _pingRaf = requestAnimationFrame(step);
    };
    _pingRaf = requestAnimationFrame(step);
  }

  function _renderSpectrumTab(bodyEl) {
    const band = SPECTRUM_BANDS.find(b => b.id === _specBandId) || SPECTRUM_BANDS[0];
    const chain = [band.img];
    if (band.fallbackBody) {
      const bp = _photoUrl(band.fallbackBody);
      if (bp) chain.push(bp);
    }
    if (band.fallback) chain.push(band.fallback);

    bodyEl.innerHTML =
      '<div class="v9-spec-bar" role="tablist" aria-label="Electromagnetic Wavelength Bands">' +
        SPECTRUM_BANDS.map(b =>
          `<button type="button" class="v9-spec-btn ${b.id === band.id ? 'on' : ''}" data-spec-band="${b.id}" style="--sb:${b.color}">` +
            `<span class="v9-sb-dot"></span><span>${_esc(b.name)}</span>` +
          '</button>'
        ).join('') +
      '</div>' +
      '<div class="v9-spec-rainbow" aria-hidden="true">' +
        `<div class="v9-spec-marker" style="left:${band.scalePct}%;border-color:${band.color}"></div>` +
        '<span class="v9-sr-l">High Energy · Short λ (X-Ray)</span>' +
        '<span class="v9-sr-r">Long λ (Radar / Radio)</span>' +
      '</div>' +
      '<div class="v9-spec-stage">' +
        '<div class="v9-spec-img-wrap">' +
          `<img class="v9-spec-img" id="v9-spec-img" alt="${_esc(band.name)}: ${_esc(band.mission)}" decoding="async" />` +
          `<span class="v9-spec-badge" style="border-color:${band.color};color:${band.color}">${_esc(band.badge)}</span>` +
        '</div>' +
        '<div class="v9-spec-copy">' +
          `<div class="v9-card-kicker" style="color:${band.color}">${_esc(band.mission)}</div>` +
          `<h3 class="v9-hist-h3">${_esc(band.name)} Window</h3>` +
          `<p class="v9-spec-line">${_esc(band.line1)}</p>` +
          `<p class="v9-spec-line muted">${_esc(band.line2)}</p>` +
        '</div>' +
      '</div>';

    const imgEl = bodyEl.querySelector('#v9-spec-img');
    _attachImgFallback(imgEl, chain);
  }

  // --------------------------------------------------------------------------
  // Tab 4: Orbital Mechanics & Fluid Roche Limit Lab
  // --------------------------------------------------------------------------
  function _computeHohmann(destId) {
    const d = HOHMANN_DESTS.find(x => x.id === destId) || HOHMANN_DESTS[1];
    const MU_SUN = 1.3271244e11;
    const MU_EARTH = 398600.44;
    const R_LEO = 6571.0; // 200 km circular Low Earth Orbit
    const vCircLeo = Math.sqrt(MU_EARTH / R_LEO);
    const vEscLeo = Math.sqrt((2 * MU_EARTH) / R_LEO);

    if (d.geocentric) {
      const aT = (R_LEO + d.rKm) * 0.5;
      const vPeri = Math.sqrt(MU_EARTH * (2 / R_LEO - 1 / aT));
      const vApo = Math.sqrt(MU_EARTH * (2 / d.rKm - 1 / aT));
      const vMoonOrb = Math.sqrt(MU_EARTH / d.rKm);
      const depDv = vPeri - vCircLeo;
      const arrDv = Math.max(0, vMoonOrb - vApo);
      const tSec = Math.PI * Math.sqrt((aT * aT * aT) / MU_EARTH);
      const tDays = tSec / 86400;
      const tMoonDays = 27.32;
      const sweepFrac = tDays / tMoonDays;
      const phaseLeadDeg = ((180 - 360 * sweepFrac) % 360 + 360) % 360;
      // Compare burning deep in LEO gravity well vs staging outside Earth's well
      const oberthSave = 1.24;
      const oberthPct = 28;
      return {
        dest: d,
        centerLabel: 'Earth',
        centerColor: '#48a8ff',
        depDv,
        arrDv,
        totalDv: depDv + arrDv,
        travelStr: `${tDays.toFixed(1)} days`,
        windowStr: 'Every 27.3 days',
        oberthSave,
        oberthPct,
        phaseLeadDeg,
        sweepRad: sweepFrac * Math.PI * 2,
        innerSweepRad: Math.PI * 2 * 1.6,
        burnNote: 'Trans-Lunar Injection (TLI) from 200 km LEO · Apollo flew a faster 3-day free-return arc.'
      };
    }

    const r1 = 1.0;
    const r2 = d.au;
    const aT = (r1 + r2) * 0.5;
    const vEarth = Math.sqrt(MU_SUN / KM_PER_AU);
    const vTarg = vEarth / Math.sqrt(r2);
    const vInfDep = vEarth * (Math.sqrt((2 * r2) / (r1 + r2)) - 1);
    const vInfArr = vTarg * (1 - Math.sqrt((2 * r1) / (r1 + r2)));
    // Exact LEO hyperbolic departure burn exploiting Earth's Oberth gravity well
    const depDv = Math.sqrt(vEscLeo * vEscLeo + vInfDep * vInfDep) - vCircLeo;
    const noOberthDv = (vEscLeo - vCircLeo) + vInfDep;
    const oberthSave = Math.max(0, noOberthDv - depDv);
    const oberthPct = Math.round((oberthSave / Math.max(0.01, noOberthDv)) * 100);
    const tYr = 0.5 * Math.pow(aT, 1.5);
    const tDays = tYr * 365.25;
    const travelStr = tYr < 1.5
      ? `${(tYr * 12).toFixed(1)} months (${Math.round(tDays)} d)`
      : `${tYr.toFixed(tYr >= 10 ? 1 : 2)} years`;
    const tTargYr = Math.pow(r2, 1.5);
    const synYr = 1 / Math.abs(1 - 1 / tTargYr);
    const windowStr = `Every ${(synYr * 12).toFixed(1)} mo`;
    const sweepFrac = tYr / tTargYr;
    const phaseLeadDeg = ((180 - 360 * sweepFrac) % 360 + 360) % 360;
    return {
      dest: d,
      centerLabel: 'Sun',
      centerColor: '#ffb830',
      depDv,
      arrDv: vInfArr,
      totalDv: depDv + vInfArr,
      travelStr,
      windowStr,
      oberthSave,
      oberthPct,
      phaseLeadDeg,
      sweepRad: sweepFrac * Math.PI * 2,
      innerSweepRad: Math.min(Math.PI * 6, tYr * Math.PI * 2),
      burnNote: d.id === 'mars'
        ? `Earth→Mars windows open every ~26 months when Mars leads Earth by ${phaseLeadDeg.toFixed(0)}°.`
        : `Burning deep at 200 km Earth periapsis saves ${oberthSave.toFixed(2)} km/s (${oberthPct}%) via the Oberth effect!`
    };
  }

  function _stopOrbitalAnim() {
    if (_orbitalRaf) {
      cancelAnimationFrame(_orbitalRaf);
      _orbitalRaf = 0;
    }
  }

  function _startOrbitalAnim(hData) {
    _stopOrbitalAnim();
    if (!_labOpen || _labTab !== 'orbital' || typeof requestAnimationFrame !== 'function') return;
    _orbitalStartMs = performance.now();
    const cx = 180, cy = 110;
    const r1 = hData.dest.r1px;
    const r2 = hData.dest.r2px;
    const ex = cx + (r2 - r1) * 0.5;
    const rx = (r1 + r2) * 0.5;
    const ry = Math.sqrt(r1 * r2);
    const sweepRad = hData.sweepRad;
    const innerSweep = hData.innerSweepRad;

    const tick = now => {
      _orbitalRaf = 0;
      if (!_labOpen || _labTab !== 'orbital') return;
      const shipDot = _labEl?.querySelector('#v10-hm-ship');
      const shipGlow = _labEl?.querySelector('#v10-hm-ship-glow');
      const earthDot = _labEl?.querySelector('#v10-hm-earth');
      const targDot = _labEl?.querySelector('#v10-hm-target');
      if (!shipDot || !earthDot || !targDot) return;

      // 4.4s loop: 0..0.84 transfer flight, 0.84..1.0 brief arrival dwell
      const cycle = ((now - _orbitalStartMs) % 4400) / 4400;
      const uRaw = _clamp(cycle / 0.84, 0, 1);
      // Smooth Kepler-like pacing (faster near periapsis, graceful glide toward apoapsis)
      const u = Math.pow(uRaw, 0.82);
      const E = Math.PI + u * Math.PI;
      const sx = ex + rx * Math.cos(E);
      const sy = cy + ry * Math.sin(E);
      shipDot.setAttribute('cx', sx.toFixed(1));
      shipDot.setAttribute('cy', sy.toFixed(1));
      if (shipGlow) {
        shipGlow.setAttribute('cx', sx.toFixed(1));
        shipGlow.setAttribute('cy', sy.toFixed(1));
      }

      const angE = Math.PI + uRaw * innerSweep;
      earthDot.setAttribute('cx', (cx + r1 * Math.cos(angE)).toFixed(1));
      earthDot.setAttribute('cy', (cy + r1 * Math.sin(angE)).toFixed(1));

      const angT = Math.PI * 2 - sweepRad * (1 - uRaw);
      targDot.setAttribute('cx', (cx + r2 * Math.cos(angT)).toFixed(1));
      targDot.setAttribute('cy', (cy + r2 * Math.sin(angT)).toFixed(1));

      _orbitalRaf = requestAnimationFrame(tick);
    };
    _orbitalRaf = requestAnimationFrame(tick);
  }

  function _updateRocheVisual() {
    const rb = ROCHE_BODIES.find(x => x.id === _rocheBodyId) || ROCHE_BODIES[0];
    const dR = 2.44 * Math.cbrt(rb.rhoP / rb.rhoM);
    const dRkm = dR * rb.radiusKm;
    const curR = _rocheRadiusRp;
    const curKm = curR * rb.radiusKm;

    const valEl = _labEl?.querySelector('#v10-roche-val');
    if (valEl) valEl.textContent = `${curR.toFixed(2)} R_p (${Math.round(curKm).toLocaleString()} km)`;
    const limEl = _labEl?.querySelector('#v10-roche-dr');
    if (limEl) limEl.textContent = `${dR.toFixed(2)} R_p (${Math.round(dRkm).toLocaleString()} km)`;

    const statusEl = _labEl?.querySelector('#v10-roche-status');
    const moonGrp = _labEl?.querySelector('#v10-roche-moon-grp');
    const orbArc = _labEl?.querySelector('#v10-roche-orb-arc');
    if (!moonGrp) return;

    const cx = 56, cy = 95, pxPerRp = 58;
    const orbPx = curR * pxPerRp;
    const mx = cx + orbPx;
    if (orbArc) orbArc.setAttribute('r', orbPx.toFixed(1));

    if (curR <= dR) {
      // INSIDE FLUID ROCHE LIMIT: Moon shatters into a glittering ring arc!
      const depth = _clamp((dR - curR) / Math.max(0.25, dR - 1.2), 0, 1);
      const halfSpanRad = 0.24 + depth * 0.78;
      const a0 = -halfSpanRad, a1 = halfSpanRad;
      const x0 = cx + orbPx * Math.cos(a0), y0 = cy + orbPx * Math.sin(a0);
      const x1 = cx + orbPx * Math.cos(a1), y1 = cy + orbPx * Math.sin(a1);
      const ribbon = `<path d="M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${orbPx.toFixed(1)} ${orbPx.toFixed(1)} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="rgba(255,214,128,${(0.26 + depth * 0.28).toFixed(2)})" stroke-width="${(10 + depth * 8).toFixed(1)}" stroke-linecap="round"/>`;
      let shardsSvg = '';
      for (let i = 0; i < ROCHE_SHARDS.length; i++) {
        const sh = ROCHE_SHARDS[i];
        const ang = sh.u * halfSpanRad;
        const sr = orbPx + sh.dr * (0.45 + depth * 0.55);
        const sx = cx + sr * Math.cos(ang);
        const sy = cy + sr * Math.sin(ang);
        const col = sh.gold ? '#ffe399' : rb.mColor;
        shardsSvg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sh.r.toFixed(1)}" fill="${col}" opacity="${(0.72 + (1 - Math.abs(sh.u)) * 0.28).toFixed(2)}"/>`;
      }
      moonGrp.innerHTML = ribbon + shardsSvg;
      if (statusEl) {
        statusEl.className = 'v10-roche-status shatter';
        statusEl.textContent = `💥 SHATTERED INTO RING ARC! (${curR.toFixed(2)} R_p ≤ d_R ${dR.toFixed(2)} R_p)`;
      }
    } else if (curR <= dR * 1.18) {
      // APPROACHING ROCHE LIMIT: Dramatic tidal elongation along the planet-moon radial axis!
      const prox = _clamp(1 - (curR - dR) / (dR * 0.18), 0, 1);
      const rx = 10.5 + prox * 9.5;
      const ry = 10.5 - prox * 3.8;
      moonGrp.innerHTML =
        `<line x1="${(mx - rx - 10).toFixed(1)}" y1="${cy}" x2="${(mx - rx - 2).toFixed(1)}" y2="${cy}" stroke="#ff9c70" stroke-width="1.8" stroke-dasharray="2 2"/>` +
        `<line x1="${(mx + rx + 2).toFixed(1)}" y1="${cy}" x2="${(mx + rx + 10).toFixed(1)}" y2="${cy}" stroke="#ff9c70" stroke-width="1.8" stroke-dasharray="2 2"/>` +
        `<ellipse cx="${mx.toFixed(1)}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${rb.mColor}" stroke="#ffb066" stroke-width="1.8"/>`;
      if (statusEl) {
        statusEl.className = 'v10-roche-status stretch';
        statusEl.textContent = `⚠ TIDAL STRETCHING! Approaching d_R (${dR.toFixed(2)} R_p)`;
      }
    } else {
      // OUTSIDE ROCHE LIMIT: Stable intact moon (subtle tidal bulge increases as it approaches)
      const mild = _clamp(1 - (curR - dR) / 2.2, 0, 1);
      const rx = 10.2 + mild * 1.5;
      const ry = 10.2 - mild * 0.6;
      moonGrp.innerHTML =
        `<ellipse cx="${mx.toFixed(1)}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${rb.mColor}" stroke="rgba(140,238,255,0.8)" stroke-width="1.4"/>`;
      if (statusEl) {
        statusEl.className = 'v10-roche-status';
        statusEl.textContent = `✓ INTACT MOON · Self-gravity beats tidal shear (${curR.toFixed(2)} R_p > d_R ${dR.toFixed(2)} R_p)`;
      }
    }
  }

  function _renderOrbitalTab(bodyEl) {
    const h = _computeHohmann(_hohmannDestId);
    const rb = ROCHE_BODIES.find(x => x.id === _rocheBodyId) || ROCHE_BODIES[0];
    const dR = 2.44 * Math.cbrt(rb.rhoP / rb.rhoM);

    const cx = 180, cy = 110;
    const r1 = h.dest.r1px, r2 = h.dest.r2px;
    const ex = cx + (r2 - r1) * 0.5;
    const rx = (r1 + r2) * 0.5;
    const ry = Math.sqrt(r1 * r2);
    const pX = cx - r1, aX = cx + r2;

    const rocheCx = 56, rocheCy = 95, pxPerRp = 58;
    const rocheLimPx = dR * pxPerRp;

    bodyEl.innerHTML =
      '<div class="v10-orb-grid">' +
        // Panel A: Animated Hohmann Transfer & Launch Window Planner
        '<div class="v9-card">' +
          '<div class="v9-card-kicker">PANEL A · HOHMANN TRANSFER &amp; LAUNCH WINDOW PLANNER</div>' +
          '<div class="v10-pill-row" role="tablist" aria-label="Hohmann Transfer Destination">' +
            HOHMANN_DESTS.map(d =>
              `<button type="button" class="v10-pill ${d.id === h.dest.id ? 'on' : ''}" data-hohmann-dest="${d.id}">${d.icon} ${_esc(d.name)}</button>`
            ).join('') +
          '</div>' +
          `<svg class="v10-orb-svg" viewBox="0 0 360 220" role="img" aria-label="Animated Hohmann transfer ellipse from Earth to ${_esc(h.dest.name)}">` +
            '<defs>' +
              `<radialGradient id="v10g-center" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="${h.centerColor}"/><stop offset="100%" stop-color="rgba(255,140,30,0.1)"/></radialGradient>` +
            '</defs>' +
            `<circle cx="${cx}" cy="${cy}" r="${r1}" fill="none" stroke="rgba(110,231,255,0.42)" stroke-width="1.3"/>` +
            `<circle cx="${cx}" cy="${cy}" r="${r2}" fill="none" stroke="rgba(255,209,102,0.34)" stroke-width="1.3"/>` +
            // Full subtle transfer ellipse + bright dashed active upper half-arc
            `<ellipse cx="${ex.toFixed(1)}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="rgba(255,209,102,0.16)" stroke-dasharray="3 4" stroke-width="1.2"/>` +
            `<path d="M ${pX.toFixed(1)} ${cy} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${aX.toFixed(1)} ${cy}" fill="none" stroke="#ffd166" stroke-width="2.2" stroke-dasharray="6 4"/>` +
            // Periapsis (Burn 1) and Apoapsis (Capture) markers
            `<circle cx="${pX.toFixed(1)}" cy="${cy}" r="3.2" fill="#6ee7ff"/>` +
            `<circle cx="${aX.toFixed(1)}" cy="${cy}" r="3.2" fill="#ffd166"/>` +
            `<text x="${(pX - 6).toFixed(1)}" y="${cy + 16}" text-anchor="end" fill="#8eeeff" font-size="9" font-weight="700">Burn 1 (LEO)</text>` +
            `<text x="${(aX + 4).toFixed(1)}" y="${cy + 16}" text-anchor="start" fill="#ffd98a" font-size="9" font-weight="700">Arrival</text>` +
            // Central body (Sun or Earth)
            `<circle cx="${cx}" cy="${cy}" r="${h.dest.geocentric ? 10 : 12}" fill="url(#v10g-center)"/>` +
            `<text x="${cx}" y="${cy + 24}" text-anchor="middle" fill="#dceeff" font-size="9.5" font-weight="700">${_esc(h.centerLabel)}</text>` +
            // Animated Earth, Target World, and Spacecraft
            `<circle id="v10-hm-earth" cx="${pX.toFixed(1)}" cy="${cy}" r="5.2" fill="#3da4ff" stroke="#ffffff" stroke-width="1"/>` +
            `<circle id="v10-hm-target" cx="${aX.toFixed(1)}" cy="${cy}" r="6.2" fill="${h.dest.color}" stroke="#ffffff" stroke-width="1"/>` +
            `<circle id="v10-hm-ship-glow" cx="${pX.toFixed(1)}" cy="${cy}" r="8" fill="rgba(110,231,255,0.28)"/>` +
            `<circle id="v10-hm-ship" cx="${pX.toFixed(1)}" cy="${cy}" r="3.8" fill="#ffffff" stroke="#6ee7ff" stroke-width="1.5"/>` +
            `<text x="12" y="18" fill="#9fd8ff" font-size="9.5" font-weight="700">Earth → ${_esc(h.dest.name)} · Phase lead: ${h.phaseLeadDeg.toFixed(0)}°</text>` +
          '</svg>' +
          '<div class="v10-metrics">' +
            `<div class="v10-mbox"><div class="v10-mk">DEPARTURE Δv (LEO)</div><div class="v10-mv gold">${h.depDv.toFixed(2)} km/s</div></div>` +
            `<div class="v10-mbox"><div class="v10-mk">TRANSFER TIME</div><div class="v10-mv">${_esc(h.travelStr)}</div></div>` +
            `<div class="v10-mbox"><div class="v10-mk">LAUNCH WINDOW</div><div class="v10-mv">${_esc(h.windowStr)}</div></div>` +
            `<div class="v10-mbox"><div class="v10-mk">OBERTH BOOST SAVED</div><div class="v10-mv emerald">−${h.oberthSave.toFixed(2)} km/s (${h.oberthPct}%)</div></div>` +
          '</div>' +
          `<div class="v9-grav-tip">${_esc(h.burnNote)}</div>` +
        '</div>' +

        // Panel B: Interactive Fluid Roche Limit Simulator
        '<div class="v9-card">' +
          '<div class="v9-card-kicker">PANEL B · INTERACTIVE FLUID ROCHE LIMIT SIMULATOR</div>' +
          '<div class="v10-pill-row" role="tablist" aria-label="Roche Limit Planet">' +
            ROCHE_BODIES.map(b =>
              `<button type="button" class="v10-pill roche ${b.id === rb.id ? 'on' : ''}" data-roche-body="${b.id}">${b.icon} ${_esc(b.name)}</button>`
            ).join('') +
          '</div>' +
          `<div class="v10-formula">d_R = 2.44 · R_p · (ρ_p / ρ_m)^(1/3) = <strong id="v10-roche-dr">${dR.toFixed(2)} R_p</strong></div>` +
          `<svg class="v10-orb-svg" viewBox="0 0 360 190" role="img" aria-label="Fluid Roche limit simulator for ${_esc(rb.name)}">` +
            '<defs>' +
              `<radialGradient id="v10g-roche-p" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="${rb.pColor}"/><stop offset="70%" stop-color="${rb.pAccent}"/><stop offset="100%" stop-color="#0d1424"/></radialGradient>` +
            '</defs>' +
            // Danger zone tint inside Roche Limit
            `<circle cx="${rocheCx}" cy="${rocheCy}" r="${rocheLimPx.toFixed(1)}" fill="rgba(255,140,92,0.08)" stroke="#ffb066" stroke-width="1.8" stroke-dasharray="6 4"/>` +
            // Current moon orbital arc
            `<circle id="v10-roche-orb-arc" cx="${rocheCx}" cy="${rocheCy}" r="${(_rocheRadiusRp * pxPerRp).toFixed(1)}" fill="none" stroke="rgba(110,231,255,0.28)" stroke-width="1.1"/>` +
            // Planet body
            `<circle cx="${rocheCx}" cy="${rocheCy}" r="42" fill="url(#v10g-roche-p)" stroke="rgba(255,220,160,0.45)" stroke-width="1.2"/>` +
            `<text x="${rocheCx}" y="${rocheCy + 4}" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="800">${_esc(rb.name.split(' ')[0])}</text>` +
            // Roche boundary label (clamped cleanly within 360px viewBox)
            `<text x="${_clamp(rocheCx + rocheLimPx, 118, 282).toFixed(1)}" y="17" text-anchor="middle" fill="#ffb066" font-size="9.5" font-weight="800">ROCHE LIMIT d_R (${dR.toFixed(2)} R_p)</text>` +
            `<line x1="${(rocheCx + rocheLimPx).toFixed(1)}" y1="22" x2="${(rocheCx + rocheLimPx).toFixed(1)}" y2="174" stroke="rgba(255,176,102,0.22)" stroke-dasharray="2 3"/>` +
            // Dynamic moon / tidally stretched ellipse / shattered ring arc
            '<g id="v10-roche-moon-grp"></g>' +
            `<text x="350" y="182" text-anchor="end" fill="#9bc2df" font-size="9">ρ_p: ${rb.rhoP} kg/m³ · ρ_m: ${rb.rhoM} kg/m³ (${_esc(rb.moonName)})</text>` +
          '</svg>' +
          '<div class="v10-roche-slider-wrap">' +
            '<div class="v9-slider-row">' +
              '<label for="v10-roche-slider">Moon Orbital Radius (1.2 → 4.5 R_p):</label>' +
              `<strong id="v10-roche-val">${_rocheRadiusRp.toFixed(2)} R_p</strong>` +
            '</div>' +
            `<input type="range" id="v10-roche-slider" class="v10-roche-range" min="1.20" max="4.50" step="0.02" value="${_rocheRadiusRp.toFixed(2)}" aria-label="Moon orbital radius in planetary radii"/>` +
          '</div>' +
          '<div id="v10-roche-status" class="v10-roche-status"></div>' +
          `<div class="v9-grav-tip">${_esc(rb.note)}</div>` +
        '</div>' +
      '</div>';

    _updateRocheVisual();
    _startOrbitalAnim(h);
  }

  function _renderLabBody() {
    const bodyEl = _labEl?.querySelector('#v9-lab-body');
    if (!bodyEl) return;
    _stopOrbitalAnim();
    if (_labTab !== 'scale') _destroyScale3D();
    if (_labTab === 'light') _renderLightTimeTab(bodyEl);
    else if (_labTab === 'spectrum') _renderSpectrumTab(bodyEl);
    else if (_labTab === 'orbital') _renderOrbitalTab(bodyEl);
    else _renderScaleTab(bodyEl);
  }

  function _renderLab() {
    if (!_labEl) return;
    _labEl.querySelector('.v9-lab-panel')?.classList.toggle('scale3d-mode', _labTab === 'scale');
    _labEl.querySelectorAll('[data-lab-tab]').forEach(btn => {
      const on = btn.getAttribute('data-lab-tab') === _labTab;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    _renderLabWorldBar();
    _renderLabBody();
  }

  function openCompare(bodyId, initialTab) {
    _ensureUI();
    if (_histOpen) closeTimeline(false);
    if (initialTab && ['scale', 'light', 'spectrum', 'orbital'].includes(initialTab)) {
      if (_labTab === 'scale' && initialTab !== 'scale') _destroyScale3D();
      _labTab = initialTab;
    }
    const cand = bodyId || _detectCurrentBodyId();
    if (cand && FALLBACK_WORLDS[cand] && cand !== 'earth') {
      _labBodyId = cand;
    } else if (cand === 'earth') {
      _labBodyId = 'moon';
    }
    if (cand && SCALE_CATALOG_MAP.has(cand)) {
      if (!_scaleIds.includes(cand)) {
        _scaleIds.push(cand);
        _scalePresetId = 'custom';
      }
      if (!_scaleIds.includes('earth')) _scaleIds.push('earth');
      _scaleFocusId = cand;
    }
    if (!_labOpen) {
      _labOpen = true;
      _labEl?.classList.remove('hidden');
      _labEl?.classList.add('on');
      _syncBodyModalClass();
      _syncHistoricalDateBanner();
      try { window.ModalStack?.push?.(MODAL_LAB_ID, () => closeCompare(true)); } catch {}
    }
    _stopPingAnim();
    _stopOrbitalAnim();
    _renderLab();
    _audio()?.tick?.();
    return true;
  }

  function closeCompare(fromStack = false) {
    _stopPingAnim();
    _stopOrbitalAnim();
    _destroyScale3D();
    if (!_labOpen && _labEl?.classList.contains('hidden')) return;
    _labOpen = false;
    _labEl?.classList.remove('on');
    _labEl?.classList.add('hidden');
    _syncBodyModalClass();
    _syncHistoricalDateBanner();
    if (!fromStack) {
      try { window.ModalStack?.remove?.(MODAL_LAB_ID); } catch {}
    }
  }

  function toggleCompare(bodyId, initialTab) {
    return _labOpen ? (closeCompare(), false) : openCompare(bodyId, initialTab);
  }

  // --------------------------------------------------------------------------
  // System 3: Non-Blocking Deep-Space FSS Radio-Frequency Carrier Lock
  // --------------------------------------------------------------------------
  function _pickFssBand(item) {
    const raw = String(item?.def?.signalFreq || '');
    for (const preset of FSS_BAND_PRESETS) {
      if (preset.match.test(raw)) {
        return {
          label: raw || preset.label,
          bandName: preset.label,
          center: preset.center,
          halfW: preset.halfW,
          color: preset.color
        };
      }
    }
    // Deterministic fallback per signature id
    let hash = 0;
    const id = String(item?.id || 'sig');
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    const p = FSS_BAND_PRESETS[hash % FSS_BAND_PRESETS.length];
    return {
      label: raw || p.label,
      bandName: p.label,
      center: p.center,
      halfW: p.halfW,
      color: p.color
    };
  }

  function _ensureFssUI() {
    if (_fssEl || typeof document === 'undefined' || !document.body) return;
    const el = document.createElement('div');
    el.id = 'v9-fss-tuner';
    el.className = 'v9-fss-tuner hidden';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Deep-Space FSS Radio Carrier Tuner');
    el.innerHTML =
      '<div class="v9-fss-top">' +
        '<span class="v9-fss-tag">FSS RADIO CARRIER</span>' +
        '<span class="v9-fss-freq" id="v9-fss-freq">X-Band 8.4 GHz</span>' +
        '<span class="v9-fss-hint" id="v9-fss-hint">Optional · Tap or press F / Enter in glow</span>' +
      '</div>' +
      '<div class="v9-fss-row">' +
        '<div class="v9-fss-bar" id="v9-fss-bar">' +
          '<div class="v9-fss-bars-bg" aria-hidden="true">' +
            Array.from({ length: 28 }, (_, i) => `<i style="height:${22 + ((i * 37) % 58)}%"></i>`).join('') +
          '</div>' +
          '<div class="v9-fss-target" id="v9-fss-target"></div>' +
          '<div class="v9-fss-needle" id="v9-fss-needle"></div>' +
        '</div>' +
        '<button type="button" class="v9-fss-lock-btn" id="v9-fss-lock-btn">📡 Lock Carrier</button>' +
      '</div>';
    document.body.appendChild(el);
    _isolatePointer(el);
    el.querySelector('#v9-fss-lock-btn')?.addEventListener('click', e => {
      e.stopPropagation();
      lockFssCarrier();
    });
    _fssEl = el;
  }

  function startFssTuner(item) {
    if (!item || !item.id) return false;
    const save = _save();
    if (_fssSessionLocked.has(item.id) || (save?.v9FssLocks && save.v9FssLocks[item.id])) return false;
    _ensureFssUI();
    _fssItem = item;
    _fssBand = _pickFssBand(item);
    _fssActive = true;
    _fssLocked = false;
    _fssNeedle = 0.06;
    _fssDir = 1;
    _fssWindowLeft = 4.2; // generous non-blocking window (covers scan + post-scan grace)
    _fssFadeTimer = 0;
    _fssRetryCooldown = 0;

    if (_fssEl) {
      _fssEl.classList.remove('hidden', 'locked', 'miss');
      const freqEl = _fssEl.querySelector('#v9-fss-freq');
      const hintEl = _fssEl.querySelector('#v9-fss-hint');
      const targEl = _fssEl.querySelector('#v9-fss-target');
      const btnEl = _fssEl.querySelector('#v9-fss-lock-btn');
      const shortName = item.def?.shortName || item.def?.name || item.id;
      if (freqEl) freqEl.textContent = `${shortName} · ${_fssBand.label}`;
      if (hintEl) hintEl.textContent = 'Optional bonus · Press F / Enter or tap in glow';
      if (targEl) {
        const leftPct = Math.max(4, (_fssBand.center - _fssBand.halfW) * 100);
        const widthPct = Math.min(92 - leftPct, _fssBand.halfW * 200);
        targEl.style.left = `${leftPct.toFixed(1)}%`;
        targEl.style.width = `${widthPct.toFixed(1)}%`;
        targEl.style.setProperty('--fss-col', _fssBand.color);
      }
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = '📡 Lock Carrier';
      }
    }
    _ensureFssLoop();
    return true;
  }

  function _hideFssTuner() {
    _fssActive = false;
    _fssItem = null;
    _fssFadeTimer = 0;
    _fssWindowLeft = 0;
    _fssEl?.classList.add('hidden');
    _fssEl?.classList.remove('locked', 'miss');
  }

  function lockFssCarrier() {
    if (!_fssActive || _fssLocked || !_fssItem) return false;
    if (_fssRetryCooldown > 0) return false;
    const dist = Math.abs(_fssNeedle - _fssBand.center);
    // Slightly forgiving edge tolerance (+0.025) so visual alignment always rewards the pilot
    const inBand = dist <= (_fssBand.halfW + 0.025);
    if (!inBand) {
      _fssRetryCooldown = 0.24;
      _fssEl?.classList.remove('miss');
      if (_fssEl) { void _fssEl.offsetWidth; _fssEl.classList.add('miss'); }
      const hintEl = _fssEl?.querySelector('#v9-fss-hint');
      if (hintEl) hintEl.textContent = 'Off-carrier · Wait for needle inside the glowing band!';
      _audio()?.tone?.(240, { type: 'sine', dur: 0.11, vol: 0.06, slide: 185 });
      return false;
    }

    // EXACT CARRIER LOCK!
    _fssLocked = true;
    _fssFadeTimer = 1.75;
    _fssSessionLocked.add(_fssItem.id);

    const save = _save();
    if (save) {
      save.crystals = (save.crystals || 0) + 10;
      save.v9FssLocks = save.v9FssLocks || {};
      save.v9FssLocks[_fssItem.id] = Date.now();
      try { if (typeof persistSave === 'function') persistSave(); } catch {}
    }
    try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}

    // Crisp resonant radio-lock harmonic chime
    const aud = _audio();
    if (aud && typeof aud.tone === 'function') {
      aud.tone(659.25, { type: 'sine', dur: 0.34, vol: 0.10, lp: 3400, echo: true });
      aud.tone(987.77, { type: 'triangle', dur: 0.42, vol: 0.08, at: 0.07, lp: 3600, echo: true });
      aud.tone(1318.51, { type: 'sine', dur: 0.56, vol: 0.09, at: 0.14, lp: 4000, echo: true });
    }

    if (_fssEl) {
      _fssEl.classList.remove('miss');
      _fssEl.classList.add('locked');
      const hintEl = _fssEl.querySelector('#v9-fss-hint');
      const btnEl = _fssEl.querySelector('#v9-fss-lock-btn');
      if (hintEl) hintEl.textContent = 'EXACT CARRIER LOCK! (+10 ◆ bonus)';
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = '✓ LOCKED +10 ◆';
      }
    }
    _showBanner('📡 <b>EXACT CARRIER LOCK!</b> (+10 ◆ bonus)', 2.4);
    return true;
  }

  function _ensureFssLoop() {
    if (_fssRaf || typeof requestAnimationFrame !== 'function') return;
    _fssLastTime = performance.now();
    const tick = now => {
      _fssRaf = 0;
      if (!_fssActive) return;
      const dt = Math.min(0.08, Math.max(0, (now - _fssLastTime) / 1000));
      _fssLastTime = now;
      const g = _G();
      const inRoam = !!(g && g.state === 'run' && g.phase === 'roam');
      if (!inRoam || _histOpen || _labOpen) {
        _hideFssTuner();
        return;
      }
      if (_fssRetryCooldown > 0) _fssRetryCooldown = Math.max(0, _fssRetryCooldown - dt);
      if (_fssLocked) {
        _fssFadeTimer -= dt;
        if (_fssFadeTimer <= 0) { _hideFssTuner(); return; }
      } else {
        _fssNeedle += _fssDir * dt * 0.78;
        if (_fssNeedle >= 0.96) { _fssNeedle = 0.96; _fssDir = -1; }
        else if (_fssNeedle <= 0.04) { _fssNeedle = 0.04; _fssDir = 1; }
        const needleEl = _fssEl?.querySelector('#v9-fss-needle');
        const inSweet = Math.abs(_fssNeedle - _fssBand.center) <= (_fssBand.halfW + 0.025);
        if (needleEl) {
          needleEl.style.left = `${(_fssNeedle * 100).toFixed(2)}%`;
          needleEl.classList.toggle('hot', inSweet);
        }
        _fssEl?.classList.toggle('in-band', inSweet);
        _fssWindowLeft -= dt;
        if (_fssWindowLeft <= 0) { _hideFssTuner(); return; }
      }
      _fssRaf = requestAnimationFrame(tick);
    };
    _fssRaf = requestAnimationFrame(tick);
  }

  function _initFssTuner() {
    if (_fssInited || typeof window === 'undefined') return;
    _fssInited = true;
    // Lightweight 200ms watcher when idle -> spins up rAF ONLY while a signature scan is active (0 idle frame cost!)
    setInterval(() => {
      const g = _G();
      const sigSys = _sigs();
      const inRoam = !!(g && g.state === 'run' && g.phase === 'roam');
      if (!inRoam || _histOpen || _labOpen) {
        if (_fssActive) _hideFssTuner();
        _fssWasScanning = false;
        _fssLastScanId = null;
        return;
      }
      if (!sigSys) return;
      const curScan = sigSys.scanState;
      if (curScan && curScan.item) {
        const id = curScan.item.id;
        if ((!_fssWasScanning || _fssLastScanId !== id) && !sigSys.isScanned?.(id)) {
          startFssTuner(curScan.item);
        }
        _fssWasScanning = true;
        _fssLastScanId = id;
        if (_fssActive && !_fssLocked) _fssWindowLeft = Math.max(_fssWindowLeft, 3.2);
        if (_fssActive) _ensureFssLoop();
      } else {
        _fssWasScanning = false;
        _fssLastScanId = null;
      }
    }, 200);
  }

  // --------------------------------------------------------------------------
  // Global Keyboard Shortcuts (H = Spaceflight History, Shift+L / L in History
  // = Scale & Spectrum Lab, F / Enter = FSS Carrier Lock when active)
  // --------------------------------------------------------------------------
  function _isTypingTarget(t) {
    if (!t) return false;
    return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || !!t.isContentEditable;
  }

  function _hasBlockingOverlay() {
    if (typeof document === 'undefined') return false;
    return !!document.querySelector(
      '#challenge-modal:not(.hidden), #descent-quiz:not(.hidden), #launch-picker:not(.hidden), #lightbox:not(.hidden)'
    );
  }

  function _bindKeys() {
    if (_keysBound || typeof window === 'undefined') return;
    _keysBound = true;
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (_isTypingTarget(e.target)) return;

      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      // Fallback Escape handler when ModalStack is absent
      if (k === 'Escape' && (_histOpen || _labOpen) && !window.ModalStack) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (_labOpen) closeCompare();
        else if (_histOpen) closeTimeline();
        return;
      }

      // Arrow keys step milestones while Spaceflight History modal is open
      if (_histOpen && (k === 'ArrowLeft' || k === 'ArrowRight')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        _stepMilestone(k === 'ArrowRight' ? 1 : -1);
        return;
      }

      if (e.repeat) return;

      // FSS Carrier Lock capture: F or Enter while FSS tuner is open & unlocked (leaves Space & E free for flight!)
      if (_fssActive && !_fssLocked && !_histOpen && !_labOpen && (k === 'f' || k === 'Enter')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        lockFssCarrier();
        return;
      }

      const g = _G();
      const canOpen = !!(g && g.state === 'run' && g.phase !== 'launch' && g.phase !== 'descent' && !_hasBlockingOverlay());

      // Shortcut H: Interactive Spaceflight History Time-Machine
      if (k === 'h' && (_histOpen || canOpen)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleTimeline();
        return;
      }

      // Shortcut L (inside History/Lab modal or Shift+L anywhere during run):
      // Preserves plain L -> Cosmic Journal during flight while allowing instant Lab access!
      if (k === 'l' && (_histOpen || _labOpen || (e.shiftKey && canOpen))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (_histOpen) {
          const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
          closeTimeline();
          openCompare(m.bodyId === 'earth' ? 'moon' : m.bodyId, 'scale');
        } else {
          toggleCompare();
        }
      }
    }, true);
  }

  function init() {
    _bindKeys();
    _initFssTuner();
    return api;
  }

  const api = {
    MILESTONES,
    SPECTRUM_BANDS,
    SCALE_CATALOG,
    SCALE_PRESETS,
    SCALE_CATEGORIES,
    get timelineOpen() { return _histOpen; },
    get compareOpen() { return _labOpen; },
    get shouldPauseMainRender() { return !!(_labOpen && _labTab === 'scale' && _scale3d); },
    get fssActive() { return _fssActive; },
    get activeMilestoneId() { return _activeMilestoneId; },
    scaleSandbox: {
      computeLayout: _computeScaleLayout,
      computeRatios: _computeScaleRatios,
      computeNormalizedTransform: _computeNormalizedTransform,
      computeFocusFlight: _computeFocusFlight,
      computeScaleBar: _computeScaleBar,
      computeObjectFocusScaleKm: _computeObjectFocusScaleKm,
      fmtMetricDiam: _fmtMetricDiam,
      getPerfStats: _getScalePerfStats,
      capturePostcard: _captureScalePostcard,
      toggleGravityDrop: _toggleGravityDrop,
      get gravityDropActive() { return _scaleDropActive; },
      mount: _mountScale3D,
      destroy: _destroyScale3D,
      get activeInstance() { return _scale3d; }
    },
    init,
    openTimeline,
    closeTimeline,
    toggleTimeline,
    openCompare,
    closeCompare,
    toggleCompare,
    close: () => { if (_histOpen) closeTimeline(); if (_labOpen) closeCompare(); },
    startFssTuner,
    lockFssCarrier,
    getLiveLightTime: (bodyId) => {
      const d = _computeLiveEarthDistance(bodyId);
      return d.sec <= 0 ? '0.00 s (Home)' : _fmtDurationSec(d.sec);
    },
    returnToLiveDate: _returnToLiveDate,
    _initFssTuner
  };

  if (typeof window !== 'undefined') {
    window.CosmicHistoryLab = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(), { once: true });
      else setTimeout(() => init(), 0);
    }
  }
  return api;
})();
