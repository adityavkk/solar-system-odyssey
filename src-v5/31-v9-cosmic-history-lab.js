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
      mediaIds: ['sputnik1', 'earth'],
      localPhoto: 'sky-media/photos/aurora_borealis.jpg',
      localVideo: null,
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
      mediaIds: ['vostok1', 'earth'],
      localPhoto: 'sky-media/textures/earth_day.jpg',
      localVideo: null,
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
    voyager1:  { name: 'Voyager 1',  icon: '🛰️', radiusKm: 0.002,  gravityG: 0.0001, au: 165.0, color: '#ffd166', accent: '#6ee7ff', probe: true, note: 'Interstellar probe ~165 AU (~24.7B km) from Earth' }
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

  // State
  let _uiBuilt = false;
  let _histOpen = false;
  let _labOpen = false;
  let _histEl = null;
  let _labEl = null;
  let _activeMilestoneId = 'apollo11';
  let _snappedDate = null;
  let _labTab = 'scale'; // 'scale' | 'light' | 'spectrum'
  let _labBodyId = 'jupiter';
  let _massKg = 60;
  let _specBandId = 'optical';
  let _pingAnim = null; // { startMs, oneWaySec, visualOneWayMs, running, phase }
  let _pingRaf = 0;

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
          if (Array.isArray(list) && list.length) found = list[0];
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

    const videoSrc = (found && (found.video || found.videoUrl || found.mp4 || (found.kind === 'video' ? (found.src || found.url) : null))) || m.localVideo || null;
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
            '<button type="button" class="v9-btn v9-btn-ghost" id="v9-hist-open-lab" title="Open True-Scale, Light-Time & Spectrum Lab">⚖ Scale &amp; Lab</button>' +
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
      if (e.target.closest('#v9-hist-compare-world')) {
        const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
        closeTimeline();
        openCompare(m.bodyId === 'earth' ? 'moon' : m.bodyId, 'light');
      }
    });

    // 2. True-Scale / Light-Time / Multi-Wavelength Spectrum Lab Modal
    const lab = document.createElement('div');
    lab.id = MODAL_LAB_ID;
    lab.className = 'v9-modal hidden';
    lab.setAttribute('role', 'dialog');
    lab.setAttribute('aria-modal', 'true');
    lab.setAttribute('aria-label', 'Cosmic Scale, Light-Time & Spectrum Lab');
    lab.innerHTML =
      '<div class="v9-panel v9-lab-panel">' +
        '<div class="v9-head">' +
          '<div class="v9-head-titles">' +
            '<div class="v9-eyebrow">INTERACTIVE ASTROPHYSICS MINI-LAB</div>' +
            '<h2 class="v9-title">Scale, Light-Time &amp; Spectrum Lab</h2>' +
          '</div>' +
          '<div class="v9-head-right">' +
            '<button type="button" class="v9-btn v9-btn-ghost" id="v9-lab-open-hist">⏳ History</button>' +
            '<button type="button" class="v9-close" id="v9-lab-close" aria-label="Close Lab">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="v9-lab-tabs" role="tablist">' +
          '<button type="button" class="v9-tab on" data-lab-tab="scale" role="tab">⚖ True Scale &amp; Gravity</button>' +
          '<button type="button" class="v9-tab" data-lab-tab="light" role="tab">📡 Live Light-Time Radio</button>' +
          '<button type="button" class="v9-tab" data-lab-tab="spectrum" role="tab">🌈 Spectrum Lens</button>' +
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
        _labTab = tabBtn.getAttribute('data-lab-tab') || 'scale';
        _stopPingAnim();
        _renderLab();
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
      if (e.target.closest('#v9-ping-btn')) {
        _triggerRadioPing();
      }
    });

    lab.addEventListener('input', e => {
      if (e.target && e.target.id === 'v9-mass-slider') {
        _massKg = _clamp(Number(e.target.value) || 60, 20, 120);
        _updateGravityReadout();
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

  function _experienceActiveMilestone() {
    const m = MILESTONES.find(x => x.id === _activeMilestoneId) || MILESTONES[0];
    const game = _game();
    const g = _G();
    // For modern deep-space signatures positioned at their 2026 coordinates (e.g. Voyager 1 at 166 AU),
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
    host.classList.toggle('hidden', _labTab === 'spectrum');
    if (_labTab === 'spectrum') return;
    const list = _labTab === 'light'
      ? COMPARE_WORLD_ORDER
      : COMPARE_WORLD_ORDER.filter(id => id !== 'voyager1');
    if (_labTab === 'scale' && _labBodyId === 'voyager1') _labBodyId = 'pluto';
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

  function _renderScaleTab(bodyEl) {
    const target = _getWorldInfo(_labBodyId === 'voyager1' ? 'pluto' : _labBodyId);
    const ratio = target.radiusKm / EARTH_RADIUS_KM;
    const volRatio = Math.pow(ratio, 3);

    // Responsive SVG true-scale circles (max radius 74px inside 420x186 viewBox)
    const maxR = 72;
    let rEarth, rTarget;
    if (ratio >= 1) {
      rTarget = maxR;
      rEarth = Math.max(2.6, maxR / ratio);
    } else {
      rEarth = maxR;
      rTarget = Math.max(2.6, maxR * ratio);
    }
    const cxE = 112, cxT = 304, cy = 94;

    let ratioHeadline, volumeInsight;
    if (ratio >= 1.02) {
      ratioHeadline = `${ratio >= 20 ? ratio.toFixed(1) : ratio.toFixed(2)}× Earth’s diameter`;
      volumeInsight = volRatio >= 10000
        ? `~${Math.round(volRatio).toLocaleString()} Earths fit inside ${target.name}!`
        : `~${volRatio >= 10 ? Math.round(volRatio).toLocaleString() : volRatio.toFixed(1)} Earths fit inside ${target.name}`;
    } else if (ratio <= 0.98) {
      const invVol = 1 / Math.max(1e-9, volRatio);
      const countStr = invVol >= 100 ? Math.round(invVol).toLocaleString() : invVol.toFixed(1);
      ratioHeadline = `${ratio.toFixed(2)}× Earth’s diameter`;
      volumeInsight = invVol >= 2
        ? (target.id === 'moon'
          ? `~${countStr} Moons fit inside Earth`
          : `Earth has ~${countStr}× the volume of ${target.name}`)
        : `Nearly Earth’s twin in size!`;
    } else {
      ratioHeadline = '1.00× Earth (Reference World)';
      volumeInsight = 'Our home baseline: 12,742 km wide, 1.00g surface gravity';
    }

    const tinyCalloutE = rEarth < 8
      ? `<circle cx="${cxE}" cy="${cy}" r="14" fill="none" stroke="rgba(110,231,255,0.65)" stroke-dasharray="3 3" stroke-width="1.2" />` +
        `<line x1="${cxE}" y1="${cy - 16}" x2="${cxE}" y2="26" stroke="rgba(110,231,255,0.65)" stroke-width="1" />` +
        `<text x="${cxE}" y="20" text-anchor="middle" fill="#8ceeff" font-size="10" font-weight="700">EARTH (${rEarth.toFixed(1)} px to scale!)</text>`
      : '';
    const tinyCalloutT = rTarget < 8
      ? `<circle cx="${cxT}" cy="${cy}" r="14" fill="none" stroke="rgba(255,209,102,0.75)" stroke-dasharray="3 3" stroke-width="1.2" />` +
        `<line x1="${cxT}" y1="${cy - 16}" x2="${cxT}" y2="26" stroke="rgba(255,209,102,0.75)" stroke-width="1" />` +
        `<text x="${cxT}" y="20" text-anchor="middle" fill="#ffd166" font-size="10" font-weight="700">${_esc(target.name.toUpperCase())} TO SCALE</text>`
      : '';
    const ringSvg = target.rings
      ? `<ellipse cx="${cxT}" cy="${cy}" rx="${(rTarget * 1.58).toFixed(1)}" ry="${(rTarget * 0.34).toFixed(1)}" transform="rotate(-14 ${cxT} ${cy})" fill="none" stroke="rgba(244,225,178,0.62)" stroke-width="${Math.max(2, rTarget * 0.14).toFixed(1)}" />`
      : '';

    bodyEl.innerHTML =
      '<div class="v9-scale-grid">' +
        '<div class="v9-card v9-scale-svg-card">' +
          '<div class="v9-card-kicker">TRUE DIAMETER COMPARISON (TO SCALE)</div>' +
          `<div class="v9-scale-headline">${_esc(ratioHeadline)}</div>` +
          `<div class="v9-scale-sub">${_esc(volumeInsight)}</div>` +
          '<svg class="v9-scale-svg" viewBox="0 0 420 198" role="img" aria-label="True scale diameter comparison between Earth and selected world">' +
            '<defs>' +
              '<radialGradient id="v9g-earth" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#68c6ff"/><stop offset="55%" stop-color="#2679d6"/><stop offset="100%" stop-color="#0d2654"/></radialGradient>' +
              `<radialGradient id="v9g-targ" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="${target.color}"/><stop offset="68%" stop-color="${target.accent}"/><stop offset="100%" stop-color="#0e1628"/></radialGradient>` +
            '</defs>' +
            '<line x1="20" y1="168" x2="400" y2="168" stroke="rgba(132,188,226,0.18)" stroke-dasharray="4 4"/>' +
            tinyCalloutE +
            `<circle cx="${cxE}" cy="${cy}" r="${rEarth.toFixed(1)}" fill="url(#v9g-earth)" stroke="rgba(140,238,255,0.75)" stroke-width="1.2"/>` +
            ringSvg +
            tinyCalloutT +
            `<circle cx="${cxT}" cy="${cy}" r="${rTarget.toFixed(1)}" fill="url(#v9g-targ)" stroke="rgba(255,215,120,0.75)" stroke-width="1.2"/>` +
            `<text x="${cxE}" y="184" text-anchor="middle" fill="#dff4ff" font-size="11.5" font-weight="700">Earth · 12,742 km</text>` +
            `<text x="${cxT}" y="184" text-anchor="middle" fill="#ffd98a" font-size="11.5" font-weight="700">${_esc(target.name)} · ${Math.round(target.diameterKm).toLocaleString()} km</text>` +
          '</svg>' +
          (target.note ? `<div class="v9-note-line">ℹ ${_esc(target.note)}</div>` : '') +
        '</div>' +
        '<div class="v9-card v9-grav-card">' +
          '<div class="v9-card-kicker">WEIGHT &amp; JUMP HEIGHT SIMULATOR</div>' +
          '<div class="v9-slider-row">' +
            '<label for="v9-mass-slider">Your Earth Mass:</label>' +
            `<strong id="v9-mass-val">${_massKg} kg</strong>` +
          '</div>' +
          `<input type="range" id="v9-mass-slider" class="v9-range" min="20" max="120" step="1" value="${_massKg}" aria-label="Earth mass in kilograms"/>` +
          '<div class="v9-grav-cols" id="v9-grav-cols"></div>' +
        '</div>' +
      '</div>';

    _updateGravityReadout();
  }

  function _updateGravityReadout() {
    const host = _labEl?.querySelector('#v9-grav-cols');
    const valEl = _labEl?.querySelector('#v9-mass-val');
    if (valEl) valEl.textContent = `${_massKg} kg (${Math.round(_massKg * 2.2046)} lb)`;
    if (!host) return;
    const target = _getWorldInfo(_labBodyId === 'voyager1' ? 'pluto' : _labBodyId);
    const g = Math.max(0.0005, target.gravityG);
    const earthJumpM = 0.50;
    const targWeightKg = _massKg * g;
    const rawJumpM = earthJumpM / g;
    const jumpStr = rawJumpM > 45
      ? `${Math.round(rawJumpM)} m (near-orbit leap!)`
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
        `<div class="v9-gb-wt">${targNewtons} N <small style="font-size:11px;opacity:.75">(feels like ${targWeightKg < 10 ? targWeightKg.toFixed(2) : targWeightKg.toFixed(1)} kg)</small></div>` +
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

  function _renderLabBody() {
    const bodyEl = _labEl?.querySelector('#v9-lab-body');
    if (!bodyEl) return;
    if (_labTab === 'light') _renderLightTimeTab(bodyEl);
    else if (_labTab === 'spectrum') _renderSpectrumTab(bodyEl);
    else _renderScaleTab(bodyEl);
  }

  function _renderLab() {
    if (!_labEl) return;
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
    if (initialTab && ['scale', 'light', 'spectrum'].includes(initialTab)) {
      _labTab = initialTab;
    }
    const cand = bodyId || _detectCurrentBodyId();
    if (cand && FALLBACK_WORLDS[cand] && cand !== 'earth') {
      _labBodyId = cand;
    } else if (cand === 'earth') {
      _labBodyId = 'moon';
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
    _renderLab();
    _audio()?.tick?.();
    return true;
  }

  function closeCompare(fromStack = false) {
    _stopPingAnim();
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
    get timelineOpen() { return _histOpen; },
    get compareOpen() { return _labOpen; },
    get fssActive() { return _fssActive; },
    get activeMilestoneId() { return _activeMilestoneId; },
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
