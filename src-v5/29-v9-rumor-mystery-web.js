// ============================================================================
// 29-v9-rumor-mystery-web.js — Solar System Odyssey v9.0 Cosmic Mystery Board
// Outer Wilds-inspired Rumor Web: 5 interconnected real-science mystery threads
// (25 clue nodes), automatic discovery sync, pulsing ? rumor leads, orange *
// "More Here" indicators, interactive SVG node-and-thread detective board,
// Mission Tracker pinning, NASA Media Archive hooks, and +40◆ / +3★ finales.
// ============================================================================

const CosmicMystery = (() => {
  const MODAL_ID = 'v9-cosmic-mystery';
  const FINALE_CRYSTALS = 40;
  const FINALE_STARS = 3;

  // --------------------------------------------------------------------------
  // 5 Interconnected Real-Science Mystery Threads (25 Verified Clue Nodes)
  // Every bodyId matches WORLD_MISSIONS / SOLAR_BODIES (01-data.js),
  // every landmark matches SURFACE_SPECS (06-surface-specs.js),
  // every planetAct matches src-v5/planets/*.js,
  // and every sigId matches COSMIC_SIGNATURES (10-eve-signatures.js).
  // --------------------------------------------------------------------------
  const THREADS = [
    {
      id: 'water',
      icon: '💧',
      title: 'Follow the Water',
      shortTitle: 'Water',
      color: '#38e8ff',
      glow: 'rgba(56, 232, 255, 0.34)',
      question: 'Where does liquid water survive across our Solar System — from warm blue oceans to frozen outer moons?',
      finaleTitle: 'Mystery Solved: Follow the Water',
      finaleSummary: 'From Earth’s sunlit seas and lunar polar cold traps to Mars’s ancient Jezero delta, Ceres’s salty cryo-brine, and the hidden tidal oceans of Europa & Enceladus — water thrives far beyond the Sun’s warm zone!',
      rewardCrystals: FINALE_CRYSTALS,
      rewardStars: FINALE_STARS,
      nodes: [
        {
          id: 'water_earth',
          step: 1,
          starter: true,
          title: 'Earth’s Goldilocks Oceans',
          subtitle: 'Earth · Ocean Tidepool Bay',
          shortGoal: 'Visit Earth’s Ocean Bay',
          targetKind: 'world',
          bodyId: 'earth',
          landmarks: ['oceanbay', 'alpine', 'aurora_obs'],
          planetActs: ['earth_tidepool_pier', 'earth_prismatic_spring'],
          visitUnlocks: 'always',
          unlocks: ['water_moon', 'water_mars'],
          pos: { x: 115, y: 195 },
          rumorText: 'Start at our home ocean world — Earth orbits in the Sun’s habitable zone where liquid water remains stable on the surface.',
          clueText: 'Earth’s oceans survive thanks to 1 bar of air pressure and a magnetic shield. Could shadowed craters on the Moon or dried valleys on Mars also hold water?',
          moreHint: 'Scan Liquid Ocean Tidepool Bay or try the Tidepool Pier on Earth for full baseline data.',
          nextLeads: [
            { to: 'water_moon', text: 'Permanently shadowed lunar polar craters stay below −240 °C — investigate the Moon’s South Pole!' },
            { to: 'water_mars', text: 'Orbital imagery reveals ancient branching river deltas on Mars — investigate Jezero Crater!' }
          ]
        },
        {
          id: 'water_moon',
          step: 2,
          title: 'Moon’s Polar Cold Traps',
          subtitle: 'Moon · South Pole Ice / Artemis Core',
          shortGoal: 'Scan Moon South Pole Ice',
          targetKind: 'world',
          bodyId: 'moon',
          sigId: 'lro_apollo',
          sigIds: ['lro_apollo'],
          landmarks: ['southpole'],
          planetActs: ['moon_artemis_ice_drill'],
          visitUnlocks: 'when_rumor',
          unlocks: ['water_ceres'],
          pos: { x: 335, y: 102 },
          rumorText: 'Rumor from Earth: shadowed craters at the Moon’s South Pole never see sunlight — cold enough to trap ancient water ice.',
          clueText: 'Artemis drill cores and LRO laser maps confirm frozen water ice trapped in lunar polar shadows! Even airless worlds hoard water — check dwarf planet Ceres next.',
          moreHint: 'Scan South Pole Ice Crater or run the Artemis Ice Core Drill on the Moon.',
          nextLeads: [
            { to: 'water_ceres', text: 'NASA’s Dawn spotted bright salt domes gleaming inside Ceres’s Occator Crater — check for salty brine!' }
          ]
        },
        {
          id: 'water_mars',
          step: 3,
          title: 'Mars Jezero River Delta',
          subtitle: 'Mars · Jezero Crater & Perseverance',
          shortGoal: 'Investigate Mars Jezero Delta',
          targetKind: 'world',
          bodyId: 'mars',
          landmarks: ['jezero'],
          planetActs: ['mars_three_forks'],
          visitUnlocks: 'always',
          unlocks: ['water_europa'],
          pos: { x: 355, y: 292 },
          rumorText: 'Rumor from Earth: Mars’s Jezero Crater preserves a fan-shaped river delta carved 3.5 billion years ago when rivers flowed across red plains.',
          clueText: 'Clue from Mars Jezero: clay mudstones and rounded pebbles prove rivers once pooled here before Mars lost its atmosphere. Where does liquid water still flow today? Check Europa’s cracked ice shell!',
          moreHint: 'Scan Jezero Crater Rover Site or inspect the Three Forks sample depot on Mars.',
          nextLeads: [
            { to: 'water_europa', text: 'Tidal flexing around Jupiter could keep a global saltwater ocean liquid beneath Europa’s ice shell!' }
          ]
        },
        {
          id: 'water_ceres',
          step: 4,
          title: 'Ceres Occator Brine',
          subtitle: 'Ceres · Occator Salt Anomaly',
          shortGoal: 'Scan Ceres Occator Brine',
          targetKind: 'world',
          bodyId: 'ceres',
          sigId: 'occator',
          sigIds: ['occator', 'dawn_vesta'],
          landmarks: ['occator', 'ahuna', 'vinalia'],
          visitUnlocks: 'always',
          unlocks: ['water_europa'],
          pos: { x: 615, y: 112 },
          rumorText: 'Rumor from the Moon: blindingly bright white spots gleam inside Ceres’s Occator Crater — could underground brine be erupting?',
          clueText: 'Cerealia Facula’s reflective sodium-carbonate crusts erupted from a deep salty brine reservoir inside dwarf planet Ceres! Now trace that clue to the giant ocean moons.',
          moreHint: 'Scan Occator Crater White Salt Spots or Ahuna Mons on Ceres, or deep-scan the Occator Salt Anomaly.',
          nextLeads: [
            { to: 'water_europa', text: 'Compare Ceres’s salty cryo-brine with the vast subsurface oceans of Europa and Enceladus!' }
          ]
        },
        {
          id: 'water_europa',
          step: 5,
          title: 'Hidden Ocean Worlds',
          subtitle: 'Europa & Enceladus · Ice Plumes',
          shortGoal: 'Explore Europa or Enceladus',
          targetKind: 'world',
          bodyId: 'europa',
          altBodyIds: ['enceladus'],
          sigId: 'enceladus_plume',
          sigIds: ['enceladus_plume', 'europa_clipper', 'juice'],
          landmarks: ['borehole', 'lineae', 'plume', 'baghdad_sulcus', 'damascus_geyser'],
          visitUnlocks: 'always',
          unlocks: [],
          pos: { x: 870, y: 205 },
          rumorText: 'Clue from Mars & Ceres: tidal gravity warms icy moons from within — investigate Europa’s cracked ice shell or Enceladus’s tiger-stripe plumes!',
          clueText: 'Eureka! Europa hides an ocean with twice Earth’s water beneath fractured ice, while Enceladus vents 300 kg/s of salty water vapor and hydrothermal H₂ straight into space!',
          moreHint: 'Explore both Europa’s Cryobot Borehole/Plume and Enceladus’s Baghdad Sulcus tiger stripes (or scan Enceladus Plume).',
          nextLeads: []
        }
      ]
    },
    {
      id: 'grand_tour',
      icon: '🛰',
      title: 'The 176-Year Grand Tour',
      shortTitle: 'Grand Tour',
      color: '#ffd166',
      glow: 'rgba(255, 209, 102, 0.34)',
      question: 'How did a once-in-176-year alignment of four giant planets catapult Voyager into interstellar space?',
      finaleTitle: 'Mystery Solved: The 176-Year Grand Tour',
      finaleSummary: 'Riding gravity slingshots past Jupiter, Saturn, tilted Uranus, and supersonic Neptune, Voyager 1 & 2 sailed past the heliopause — carrying Earth’s Golden Record across the stars!',
      rewardCrystals: FINALE_CRYSTALS,
      rewardStars: FINALE_STARS,
      nodes: [
        {
          id: 'tour_jupiter',
          step: 1,
          starter: true,
          title: 'Jupiter Red Spot & Galileo',
          subtitle: 'Jupiter · 1979 Voyager & 1995 Probe',
          shortGoal: 'Visit Jupiter’s Great Red Spot',
          targetKind: 'world',
          bodyId: 'jupiter',
          landmarks: ['redspot_obs', 'galilean_deck'],
          planetActs: ['galileo_probe'],
          visitUnlocks: 'always',
          unlocks: ['tour_saturn'],
          pos: { x: 112, y: 245 },
          rumorText: 'Every 176 years, all four outer giants align. Start at Jupiter’s Great Red Spot to trace Voyager’s gravity-assist slingshot.',
          clueText: 'In 1979, Voyager 1 & 2 whipped past Jupiter’s colossal Great Red Spot, stealing orbital momentum to rocket toward Saturn — followed in 1995 by Galileo’s deep atmospheric probe!',
          moreHint: 'Scan Great Red Spot Overlook or launch the Galileo Atmospheric Probe experiment on Jupiter.',
          nextLeads: [
            { to: 'tour_saturn', text: 'Jupiter’s gravity kick flung both Voyagers straight toward Saturn’s dazzling rings!' }
          ]
        },
        {
          id: 'tour_saturn',
          step: 2,
          title: 'Saturn Rings & Polar Hexagon',
          subtitle: 'Saturn · Cassini Division & Hexagon',
          shortGoal: 'Explore Saturn’s Rings & Hexagon',
          targetKind: 'world',
          bodyId: 'saturn',
          sigId: 'cassini',
          sigIds: ['cassini'],
          landmarks: ['cassini_deck', 'hexagon', 'enceladus_relay'],
          planetActs: ['saturn_cassini_dish', 'saturn_hexagon_resonator', 'saturn_ring_rain_collector'],
          visitUnlocks: 'always',
          unlocks: ['tour_uranus'],
          pos: { x: 302, y: 122 },
          rumorText: 'Rumor from Jupiter: Voyager 1 & 2 reached Saturn in 1980–81, unveiling braided icy ringlets and a six-sided north polar jet stream.',
          clueText: 'Saturn’s razor-thin rings span 282,000 km while a 29,000-km hexagonal wave spins over its north pole! After Voyager 1 climbed north of the ecliptic, Voyager 2 flew solo to Uranus.',
          moreHint: 'Scan Cassini Division Overlook / Polar Hexagon on Saturn, or deep-scan the Cassini–Huygens Relay.',
          nextLeads: [
            { to: 'tour_uranus', text: 'Follow Voyager 2’s 1986 solo encounter with sideways-rolling Uranus!' }
          ]
        },
        {
          id: 'tour_uranus',
          step: 3,
          title: 'Uranus 98° Vertical Rings',
          subtitle: 'Uranus · 1986 Voyager 2 Solo Flyby',
          shortGoal: 'Investigate Uranus’s 98° Tilt',
          targetKind: 'world',
          bodyId: 'uranus',
          landmarks: ['tilt_arch', 'ice_mantle', 'miranda_deck'],
          planetActs: ['uranus_mag_orrery', 'uranus_superionic_press', 'uranus_jwst_spectroscope'],
          visitUnlocks: 'always',
          unlocks: ['tour_neptune'],
          pos: { x: 500, y: 266 },
          rumorText: 'Rumor from Saturn: Voyager 2 made humanity’s ONLY flyby of Uranus in January 1986 — investigate its sideways 98° spin and vertical rings.',
          clueText: 'Knocked 98° onto its side by an ancient colossal impact, Uranus rolls around the Sun with vertical rings and an off-center magnetic field. Next stop on Voyager 2’s arc: Neptune!',
          moreHint: 'Scan the 98° Vertical Ring Deck or test Uranus’s Tilted Magnetic Orrery.',
          nextLeads: [
            { to: 'tour_neptune', text: 'Uranus’s gravity aimed Voyager 2 at the outermost giant: supersonic Neptune & Triton!' }
          ]
        },
        {
          id: 'tour_neptune',
          step: 4,
          title: 'Neptune Winds & Retrograde Triton',
          subtitle: 'Neptune & Triton · 1989 Finale',
          shortGoal: 'Explore Neptune’s 2,100 km/h Winds',
          targetKind: 'world',
          bodyId: 'neptune',
          altBodyIds: ['triton'],
          landmarks: ['darkspot', 'diamond_rain', 'triton_deck', 'mahilani_geyser'],
          planetActs: ['wind_tunnel', 'diamond_interferometer', 'triton_photometer'],
          visitUnlocks: 'always',
          unlocks: ['tour_voyager'],
          pos: { x: 696, y: 124 },
          rumorText: 'Rumor from Uranus: in August 1989, Voyager 2 swept past deep-blue Neptune, clocking 2,100 km/h winds and nitrogen geysers on backwards-orbiting Triton.',
          clueText: 'Internal heat drives 2,100 km/h supersonic winds on Neptune while captured Kuiper moon Triton orbits backwards! After Triton, Voyager 2 dived south toward interstellar space.',
          moreHint: 'Scan Great Dark Spot Wind Deck / Retrograde Triton Observatory, or visit Triton itself.',
          nextLeads: [
            { to: 'tour_voyager', text: 'Intercept the faint 22-watt beacons of Voyager 1 or Voyager 2 beyond the heliopause!' }
          ]
        },
        {
          id: 'tour_voyager',
          step: 5,
          title: 'Voyager & The Golden Record',
          subtitle: 'Voyager 1 (166 AU) & Voyager 2 (139 AU)',
          shortGoal: 'Deep-Scan Voyager 1 or 2',
          targetKind: 'sig',
          sigId: 'voyager1',
          sigIds: ['voyager1', 'voyager2'],
          visitUnlocks: 'never',
          unlocks: [],
          pos: { x: 886, y: 230 },
          rumorText: 'Final Grand Tour lead: warp to & deep-scan Voyager 1 or Voyager 2 in interstellar space to hear Earth’s Golden Record!',
          clueText: 'Sailing 20+ billion km from home, Voyager 1 captured the iconic 1990 “Pale Blue Dot” portrait and both probes carry gold phonograph records of Earth’s music, greetings, and pulsar map!',
          moreHint: 'Deep-scan the twin Voyager probe too so both interstellar emissaries are archived!',
          nextLeads: []
        }
      ]
    },
    {
      id: 'humanity',
      icon: '👣',
      title: 'Humanity’s Footprints & Wings',
      shortTitle: 'Footprints',
      color: '#ffab4c',
      glow: 'rgba(255, 171, 76, 0.34)',
      question: 'From orbital labs to lunar footprints, Martian wings, and armored Venus landers — how far have human explorers reached?',
      finaleTitle: 'Mystery Solved: Humanity’s Footprints & Wings',
      finaleSummary: 'From the ISS in Low Earth Orbit and Apollo’s timeless lunar bootprints to Ingenuity’s Martian rotor blades, Venera 13’s armored descent, and Lunar Gateway — humanity’s reach spans the inner Solar System!',
      rewardCrystals: FINALE_CRYSTALS,
      rewardStars: FINALE_STARS,
      nodes: [
        {
          id: 'human_iss',
          step: 1,
          starter: true,
          title: 'International Space Station',
          subtitle: 'Low Earth Orbit · 408 km Lab',
          shortGoal: 'Deep-Scan the ISS',
          targetKind: 'sig',
          sigId: 'iss',
          sigIds: ['iss'],
          visitUnlocks: 'never',
          unlocks: ['human_apollo'],
          pos: { x: 112, y: 196 },
          rumorText: 'Begin in Low Earth Orbit: warp to and deep-scan the International Space Station — humanity’s continuously inhabited orbital laboratory.',
          clueText: 'Orbiting Earth every 90 minutes at 27,600 km/h, the ISS has hosted over 3,000 microgravity experiments from 100+ nations — training crews for deeper worlds like the Moon.',
          moreHint: 'Deep-scan the ISS Cosmic Signature in Low Earth Orbit.',
          nextLeads: [
            { to: 'human_apollo', text: 'Journey 384,400 km beyond orbit to Apollo 11’s Sea of Tranquility on the Moon!' }
          ]
        },
        {
          id: 'human_apollo',
          step: 2,
          title: 'Apollo 11 & Galileo’s Drop',
          subtitle: 'Moon · Sea of Tranquility',
          shortGoal: 'Visit Moon’s Sea of Tranquility',
          targetKind: 'world',
          bodyId: 'moon',
          landmarks: ['tranquility', 'tycho'],
          planetActs: ['moon_galileo_drop', 'moon_alsep_thumper'],
          visitUnlocks: 'always',
          unlocks: ['human_mars', 'human_gateway'],
          pos: { x: 325, y: 196 },
          rumorText: 'Rumor from ISS: land on the Moon to inspect Apollo 11’s untouched Sea of Tranquility site and Apollo 15’s vacuum hammer-and-feather drop.',
          clueText: 'With no wind or rain, Apollo bootprints will endure for millions of years — and in lunar vacuum, hammer and feather fall side-by-side! Next: follow our first wings on Mars and our return outpost.',
          moreHint: 'Scan Sea of Tranquility Lander or perform Apollo 15’s Hammer-Feather Drop on the Moon.',
          nextLeads: [
            { to: 'human_mars', text: 'Can rotorcraft fly in Mars’s 1% atmosphere? Investigate Ingenuity & MOXIE on Mars!' },
            { to: 'human_gateway', text: 'Artemis is building a permanent station around the Moon — locate Lunar Gateway or LRO!' }
          ]
        },
        {
          id: 'human_mars',
          step: 3,
          title: 'Ingenuity Wings & MOXIE',
          subtitle: 'Mars · Powered Flight & O₂ Generator',
          shortGoal: 'Test Mars Ingenuity or MOXIE',
          targetKind: 'world',
          bodyId: 'mars',
          landmarks: ['olympus', 'valles'],
          planetActs: ['mars_ingenuity', 'mars_moxie'],
          visitUnlocks: 'when_rumor',
          unlocks: ['human_venus'],
          pos: { x: 550, y: 108 },
          rumorText: 'Rumor from Apollo: on Mars, engineers flew the Ingenuity helicopter 72 times in razor-thin air and baked breathable oxygen straight from CO₂!',
          clueText: 'Ingenuity’s carbon blades spun at 2,500 RPM to achieve powered flight on another planet, while MOXIE generated real oxygen on Mars. What about landing in the opposite extreme — crushing Venus?',
          moreHint: 'Trigger Ingenuity Helicopter Flight or the MOXIE Oxygen Generator on Mars.',
          nextLeads: [
            { to: 'human_venus', text: 'In 1982, an armored lander survived 92-bar crushing heat on Venus — investigate Venera 13!' }
          ]
        },
        {
          id: 'human_venus',
          step: 4,
          title: 'Venera 13: 92-Bar Survivor',
          subtitle: 'Venus · Armored Titanium Lander',
          shortGoal: 'Inspect Venera 13 on Venus',
          targetKind: 'world',
          bodyId: 'venus',
          sigId: 'akatsuki',
          sigIds: ['akatsuki'],
          landmarks: ['aerostat'],
          planetActs: ['venus_venera13'],
          visitUnlocks: 'when_rumor',
          unlocks: ['human_gateway'],
          pos: { x: 678, y: 288 },
          rumorText: 'Rumor from Mars: Soviet probe Venera 13 braved 465 °C heat and 92-bar pressure to snap the first color panorama of Venus’s basalt plains!',
          clueText: 'Pre-chilled inside a thick titanium hull, Venera 13 endured 127 minutes under ocean-trench pressure and recorded Venusian wind! Complete the arc at humanity’s next lunar stepping stone.',
          moreHint: 'Activate the Venera 13 Lander experiment or scan Cloud-Deck Aerostat Tether on Venus.',
          nextLeads: [
            { to: 'human_gateway', text: 'Deep-scan Lunar Gateway Outpost or LRO orbiting the Moon for Artemis’s return!' }
          ]
        },
        {
          id: 'human_gateway',
          step: 5,
          title: 'Lunar Gateway & LRO Return',
          subtitle: 'Lunar Halo Orbit · Artemis Outpost',
          shortGoal: 'Deep-Scan Lunar Gateway or LRO',
          targetKind: 'sig',
          sigId: 'iss_gateway',
          sigIds: ['iss_gateway', 'lro_apollo'],
          visitUnlocks: 'never',
          unlocks: [],
          pos: { x: 882, y: 175 },
          rumorText: 'Final Footprints lead: warp to and deep-scan Lunar Gateway Outpost or Lunar Reconnaissance Orbiter in lunar orbit!',
          clueText: 'Powered by 60 kW solar-electric ion thrusters and guided by LRO’s Apollo-track laser maps, Lunar Gateway bridges our 1969 footprints to permanent deep-space exploration!',
          moreHint: 'Deep-scan both Lunar Gateway and LRO to complete the Artemis orbital dossier.',
          nextLeads: []
        }
      ]
    },
    {
      id: 'fire_pressure',
      icon: '🌋',
      title: 'Extreme Worlds of Fire & Pressure',
      shortTitle: 'Fire & Pressure',
      color: '#ff6b6b',
      glow: 'rgba(255, 107, 107, 0.34)',
      question: 'From a million-degree solar corona to runaway greenhouses, tidal magma, and metallic hydrogen — how extreme can physics get?',
      finaleTitle: 'Mystery Solved: Fire & Pressure Extremes',
      finaleSummary: 'Sunlight isn’t the only furnace: Parker braves the Sun’s corona, Mercury swings 610 °C, Venus’s greenhouse out-bakes Mercury, Jupiter’s tides melt Io, and crushing pressure turns Jupiter’s core into liquid metal!',
      rewardCrystals: FINALE_CRYSTALS,
      rewardStars: FINALE_STARS,
      nodes: [
        {
          id: 'fire_parker',
          step: 1,
          starter: true,
          title: 'Touching the Sun’s Corona',
          subtitle: 'Parker Solar Probe / Sun Corona',
          shortGoal: 'Scan Parker Probe or Sun Deck',
          targetKind: 'sig',
          sigId: 'parker',
          sigIds: ['parker'],
          bodyId: 'sun',
          landmarks: ['parker_shield', 'corona_arch', 'sunspot_overlook'],
          visitUnlocks: 'always',
          unlocks: ['fire_mercury'],
          pos: { x: 112, y: 145 },
          rumorText: 'Start at the solar furnace: deep-scan Parker Solar Probe skimming the Sun’s corona at 692,000 km/h (or visit the Sun’s Carbon Heat-Shield Deck).',
          clueText: 'Shielded by 11.4 cm of white carbon foam glowing at 1,370 °C while its core stays 29 °C, Parker discovered violent magnetic “switchbacks” superheating the solar wind!',
          moreHint: 'Deep-scan Parker Solar Probe or scan Parker Carbon Heat-Shield Deck on the Sun.',
          nextLeads: [
            { to: 'fire_mercury', text: 'Next door at 0.39 AU, airless Mercury swings from +430 °C to −180 °C — investigate Caloris Basin!' }
          ]
        },
        {
          id: 'fire_mercury',
          step: 2,
          title: 'Mercury’s 610 °C Swing',
          subtitle: 'Mercury · Caloris Basin & Hollows',
          shortGoal: 'Explore Mercury’s Caloris Basin',
          targetKind: 'world',
          bodyId: 'mercury',
          sigId: 'bepicolombo',
          sigIds: ['bepicolombo'],
          landmarks: ['caloris', 'rupes', 'polarice'],
          planetActs: ['merc_hollows_lab', 'merc_thermal_grad', 'merc_bepi_probe'],
          visitUnlocks: 'always',
          unlocks: ['fire_venus'],
          pos: { x: 306, y: 274 },
          rumorText: 'Rumor from the Sun: closest planet Mercury bakes at +430 °C in daylight yet plunges to −180 °C at night — why isn’t it the hottest planet?',
          clueText: 'Without an insulating atmosphere, Mercury bleeds heat into space every night while bright “hollows” sublimate in fierce sunlight. Yet the NEXT planet out is even hotter — investigate Venus!',
          moreHint: 'Scan Caloris Basin Crater Rim or run the Hollows / Thermal Gradient lab on Mercury.',
          nextLeads: [
            { to: 'fire_venus', text: 'Why is Venus hotter than Mercury despite sitting nearly twice as far from the Sun?' }
          ]
        },
        {
          id: 'fire_venus',
          step: 3,
          title: 'Venus 465 °C Runaway Greenhouse',
          subtitle: 'Venus · Maat Mons & CO₂ Furnace',
          shortGoal: 'Investigate Venus’s Greenhouse',
          targetKind: 'world',
          bodyId: 'venus',
          landmarks: ['maat', 'maxwell'],
          planetActs: ['venus_pancake_vent', 'venus_tessera_sar'],
          visitUnlocks: 'always',
          unlocks: ['fire_io'],
          pos: { x: 500, y: 126 },
          rumorText: 'Rumor from Mercury: a suffocating 96% CO₂ blanket traps heat on Venus at 465 °C day and night — hot enough to melt lead!',
          clueText: 'Venus proves an atmosphere can out-bake proximity to the Sun: 92 bars of CO₂ lock Maat Mons at 465 °C. Can a freezing outer moon STILL erupt with 400 active volcanoes? Check Jupiter’s moon Io!',
          moreHint: 'Scan Maat Mons Volcano / Maxwell Montes or trigger the Pancake Dome Vent on Venus.',
          nextLeads: [
            { to: 'fire_io', text: 'Five times farther from the Sun, Io gets 25× less sunlight — yet blasts lava 400 km high!' }
          ]
        },
        {
          id: 'fire_io',
          step: 4,
          title: 'Io’s 400 Tidal Volcanoes',
          subtitle: 'Io · Loki Patera & Pele Plumes',
          shortGoal: 'Land on Volcanic Moon Io',
          targetKind: 'world',
          bodyId: 'io',
          landmarks: ['loki_patera', 'pele_plume', 'boosaule'],
          visitUnlocks: 'always',
          unlocks: ['fire_jupiter'],
          pos: { x: 694, y: 274 },
          rumorText: 'Rumor from Venus: Io’s Loki Patera lava lake and Pele plumes erupt nonstop — heated not by sunlight, but by Jupiter’s gravitational tug-of-war!',
          clueText: 'Caught in orbital resonance with Europa and Ganymede, Io’s solid rock flexes 100 meters every orbit — tidal friction melts its interior! Now probe the pressure giant powering it: Jupiter’s core.',
          moreHint: 'Scan Loki Patera Lava Lake or Pele Volcanic Caldera on Io.',
          nextLeads: [
            { to: 'fire_jupiter', text: 'Inside Jupiter, crushing millions-of-bars pressure squeezes hydrogen gas into liquid metal!' }
          ]
        },
        {
          id: 'fire_jupiter',
          step: 5,
          title: 'Metallic Hydrogen Core & Juno',
          subtitle: 'Jupiter · Metallic Probe & Juno Orbiter',
          shortGoal: 'Probe Jupiter’s Metallic Core or Juno',
          targetKind: 'world',
          bodyId: 'jupiter',
          sigId: 'juno',
          sigIds: ['juno'],
          landmarks: ['metallic_probe'],
          planetActs: ['juno_mwr_sounder', 'lightning_harvester'],
          visitUnlocks: 'when_rumor',
          unlocks: [],
          pos: { x: 886, y: 150 },
          rumorText: 'Final Fire & Pressure lead: scan Jupiter’s Metallic Hydrogen Deep Probe, run the Juno Sounder, or deep-scan Juno Polar Orbiter!',
          clueText: 'Under millions of atmospheres inside Jupiter, hydrogen strips its electrons into a churning ocean of liquid metallic hydrogen — generating a magnetic field 20,000 times stronger than Earth’s!',
          moreHint: 'Scan Metallic Hydrogen Deep Probe on Jupiter, trigger Juno Microwave Sounder, or deep-scan Juno.',
          nextLeads: []
        }
      ]
    },
    {
      id: 'deep_time',
      icon: '🌌',
      title: 'Windows Into Deep Time',
      shortTitle: 'Deep Time',
      color: '#b794ff',
      glow: 'rgba(183, 148, 255, 0.34)',
      question: 'How do space telescopes, frozen outer worlds, and interstellar wanderers let us look back billions of years?',
      finaleTitle: 'Mystery Solved: Windows Into Deep Time',
      finaleSummary: 'Hubble and JWST read light launched billions of years ago, Pluto, Halley, and Sedna preserve untouched 4.6-billion-year-old ices from our Sun’s birth, and 1I/ʻOumuamua arrives as a physical scout from another star!',
      rewardCrystals: FINALE_CRYSTALS,
      rewardStars: FINALE_STARS,
      nodes: [
        {
          id: 'time_hubble',
          step: 1,
          starter: true,
          title: 'Hubble Ultra Deep Field',
          subtitle: 'Low Earth Orbit · Optical Time Machine',
          shortGoal: 'Deep-Scan Hubble Telescope',
          targetKind: 'sig',
          sigId: 'hubble',
          sigIds: ['hubble'],
          visitUnlocks: 'never',
          unlocks: ['time_jwst'],
          pos: { x: 112, y: 206 },
          rumorText: 'Every telescope is a time machine! Warp to and deep-scan the Hubble Space Telescope in Low Earth Orbit to look billions of years into the past.',
          clueText: 'Staring at a blank grain-of-sand patch of sky for 10 days, Hubble revealed 10,000 ancient galaxies! To see even farther back into redshifted infrared light, locate its golden successor at L2.',
          moreHint: 'Deep-scan the Hubble Space Telescope Cosmic Signature.',
          nextLeads: [
            { to: 'time_jwst', text: 'Cosmic expansion stretches the earliest stars into deep infrared — seek JWST at Sun–Earth L2!' }
          ]
        },
        {
          id: 'time_jwst',
          step: 2,
          title: 'JWST: Infrared Cosmic Dawn',
          subtitle: 'Sun–Earth L2 · 1.5M km Out',
          shortGoal: 'Deep-Scan James Webb (JWST)',
          targetKind: 'sig',
          sigId: 'jwst',
          sigIds: ['jwst'],
          visitUnlocks: 'never',
          unlocks: ['time_pluto'],
          pos: { x: 306, y: 114 },
          rumorText: 'Rumor from Hubble: parked 1.5 million km beyond Earth at L2, JWST cools 18 gold mirrors to 40 K to catch light from the universe’s first galaxies.',
          clueText: 'JWST reads 13.5-billion-year-old starlight AND sniffs exoplanet skies — while closer to home, the frozen Kuiper Belt preserves 4.5-billion-year-old relics from our Solar System’s birth!',
          moreHint: 'Deep-scan James Webb Space Telescope at Sun–Earth L2.',
          nextLeads: [
            { to: 'time_pluto', text: 'Out at 40 AU, New Horizons unveiled Pluto’s churning nitrogen-ice heart glacier!' }
          ]
        },
        {
          id: 'time_pluto',
          step: 3,
          title: 'Pluto’s Heart & New Horizons',
          subtitle: 'Pluto · Tombaugh Regio Glacier',
          shortGoal: 'Explore Pluto’s Heart Glacier',
          targetKind: 'world',
          bodyId: 'pluto',
          sigId: 'new_horizons',
          sigIds: ['new_horizons', 'arrokoth'],
          landmarks: ['tombaugh', 'norgay', 'wright'],
          planetActs: ['pluto_new_horizons', 'pluto_convection_core', 'pluto_tartarus_blades'],
          visitUnlocks: 'always',
          unlocks: ['time_comet'],
          pos: { x: 500, y: 262 },
          rumorText: 'Rumor from JWST: New Horizons’ 2015 flyby revealed Tombaugh Regio — a vast heart-shaped nitrogen glacier ringed by water-ice mountains.',
          clueText: 'Far from a dead snowball, Pluto hosts convecting nitrogen glaciers and blue methane haze! Even older icy time capsules dive inward from the outer dark — intercept Halley’s Comet or Sedna.',
          moreHint: 'Scan Tombaugh Regio (Heart Glacier) or trigger the New Horizons Relay on Pluto.',
          nextLeads: [
            { to: 'time_comet', text: 'Halley’s Comet and distant Sedna preserve pristine 4.6-billion-year-old primordial ices!' }
          ]
        },
        {
          id: 'time_comet',
          step: 4,
          title: 'Halley’s Comet & Sedna Relics',
          subtitle: 'Halley’s Comet / Inner-Oort Sedna',
          shortGoal: 'Visit Halley’s Comet or Sedna',
          targetKind: 'world',
          bodyId: 'comet',
          altBodyIds: ['sedna'],
          sigId: 'halley_core',
          sigIds: ['halley_core', 'rosetta'],
          landmarks: ['ion_jet', 'dust_vent', 'rosetta_site', 'sedna_tholin', 'sedna_nitrogen', 'oort_beacon'],
          visitUnlocks: 'always',
          unlocks: ['time_interstellar'],
          pos: { x: 696, y: 126 },
          rumorText: 'Rumor from Pluto: visit Halley’s Comet (or deep-scan Halley’s Jet / explore Sedna) to sample untouched primordial ice from the Solar System’s birth.',
          clueText: 'Halley’s coal-dark nucleus vents 4.6-billion-year-old water and CO ices, while Sedna swings out to 937 AU on an 11,400-year orbit! Next: track a visitor born around a DIFFERENT star.',
          moreHint: 'Scan Halley’s Sublimation Gas Jet, deep-scan Halley’s Comet Jet, or visit Sedna’s Inner Oort Frontier.',
          nextLeads: [
            { to: 'time_interstellar', text: 'Track hyperbolic interstellar visitor 1I/ʻOumuamua — a messenger from another star system!' }
          ]
        },
        {
          id: 'time_interstellar',
          step: 5,
          title: '1I/ʻOumuamua: Interstellar Scout',
          subtitle: 'Outbound Interstellar · Beyond 95 AU',
          shortGoal: 'Deep-Scan 1I/ʻOumuamua',
          targetKind: 'sig',
          sigId: 'oumuamua',
          sigIds: ['oumuamua', 'borisov'],
          visitUnlocks: 'never',
          unlocks: [],
          pos: { x: 886, y: 222 },
          rumorText: 'Final Deep Time lead: warp to and deep-scan hyperbolic interstellar visitor 1I/ʻOumuamua (or interstellar comet 2I/Borisov)!',
          clueText: 'Hurtling on a hyperbolic path too fast for the Sun to capture, 1I/ʻOumuamua (“scout from the distant past”) is a tumbling shard forged around another star — linking our system to the wider Milky Way!',
          moreHint: 'Deep-scan 2I/Borisov too to compare both interstellar visitors!',
          nextLeads: []
        }
      ]
    }
  ];

  // Cross-thread scientific bridges displayed on the full All-Threads Web view
  const CROSS_LINKS = [
    { from: 'water_moon', to: 'human_apollo', label: 'Moon · Ice & Footprints' },
    { from: 'water_mars', to: 'human_mars', label: 'Mars · Rivers & Wings' },
    { from: 'human_venus', to: 'fire_venus', label: 'Venus · Armor vs. Greenhouse' },
    { from: 'tour_jupiter', to: 'fire_jupiter', label: 'Jupiter · Slingshot & Core' },
    { from: 'tour_voyager', to: 'time_interstellar', label: 'Interstellar Crossing' }
  ];

  const NODES = [];
  const NODE_MAP = Object.create(null);
  const THREAD_MAP = Object.create(null);
  const INCOMING_MAP = Object.create(null);
  const WORLD_NODES = Object.create(null);

  for (const th of THREADS) {
    THREAD_MAP[th.id] = th;
    for (const nd of th.nodes) {
      nd.threadId = th.id;
      nd.color = th.color;
      NODES.push(nd);
      NODE_MAP[nd.id] = nd;
      INCOMING_MAP[nd.id] = INCOMING_MAP[nd.id] || [];
      const bList = [];
      if (nd.bodyId) bList.push(nd.bodyId);
      if (Array.isArray(nd.altBodyIds)) bList.push(...nd.altBodyIds);
      for (const b of bList) {
        WORLD_NODES[b] = WORLD_NODES[b] || [];
        WORLD_NODES[b].push(nd);
      }
    }
  }
  for (const nd of NODES) {
    for (const targetId of (nd.unlocks || [])) {
      if (INCOMING_MAP[targetId]) INCOMING_MAP[targetId].push(nd.id);
    }
  }

  // --------------------------------------------------------------------------
  // Internal State
  // --------------------------------------------------------------------------
  let _open = false;
  let _activeThread = 'water'; // thread.id or 'all'
  let _selectedNodeId = 'water_earth';
  let _stylesInjected = false;
  let _booted = false;
  let _overlayEl = null;
  let _mountEl = null;
  let _embeddedMount = null;
  let _embeddedOpts = null;
  let _toastEl = null;
  let _toastTimer = 0;
  let _finaleEl = null;
  let _finaleTimer = 0;
  let _pendingToasts = [];
  let _pendingFinales = [];
  let _lastFingerprint = '';
  let _computed = null;

  const _esc = (s) => (typeof esc === 'function')
    ? esc(s)
    : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function _getSave() {
    if (typeof SAVE !== 'undefined' && SAVE) return SAVE;
    if (typeof window !== 'undefined' && window.__cosmicGame?.SAVE) return window.__cosmicGame.SAVE;
    return null;
  }

  function _save() {
    try {
      if (typeof persistSave === 'function') persistSave();
      else if (typeof saveGame === 'function') saveGame();
    } catch {}
  }

  function _getGame() {
    return (typeof G !== 'undefined' && G) || (typeof window !== 'undefined' && window.__cosmicGame?.G) || null;
  }

  function _isWorldVisited(bodyId, s) {
    if (!bodyId || !s) return false;
    if (s.visited && s.visited[bodyId]) return true;
    if (s.friends && s.friends[bodyId]) return true;
    if (s.photos && s.photos[bodyId]) return true;
    if (s.worldStamps && s.worldStamps[bodyId] && Object.keys(s.worldStamps[bodyId]).length > 0) return true;
    if (s.scannedLandmarks && s.scannedLandmarks[bodyId] && Object.keys(s.scannedLandmarks[bodyId]).length > 0) return true;
    if (s.coresDrilled && s.coresDrilled[bodyId]) return true;
    if (s.seismicDone && s.seismicDone[bodyId]) return true;
    if (s.outposts && Array.isArray(s.outposts[bodyId]) && s.outposts[bodyId].length > 0) return true;
    if (s.planetActs) {
      const prefix = bodyId + ':';
      for (const k in s.planetActs) {
        if (s.planetActs[k] && k.startsWith(prefix)) return true;
      }
    }
    return false;
  }

  function _isWorldComplete(bodyId, s) {
    if (!bodyId || !s) return false;
    return !!(s.worldStamps && s.worldStamps[bodyId] && s.worldStamps[bodyId].complete);
  }

  function _nodeBodyIds(nd) {
    const out = [];
    if (nd.bodyId) out.push(nd.bodyId);
    if (Array.isArray(nd.altBodyIds)) {
      for (const b of nd.altBodyIds) if (b && !out.includes(b)) out.push(b);
    }
    return out;
  }

  function _checkSpecificEvidence(nd, s) {
    if (!s) return { matched: false, scannedLandmarks: 0, doneActs: 0, scannedSigs: 0 };
    let scannedLandmarks = 0;
    let doneActs = 0;
    let scannedSigs = 0;
    const bodies = _nodeBodyIds(nd);

    if (Array.isArray(nd.landmarks) && nd.landmarks.length && s.scannedLandmarks) {
      for (const b of bodies) {
        const log = s.scannedLandmarks[b];
        if (!log) continue;
        for (const lm of nd.landmarks) {
          if (log[lm]) scannedLandmarks++;
        }
      }
    }
    if (Array.isArray(nd.planetActs) && nd.planetActs.length && s.planetActs) {
      for (const b of bodies) {
        for (const act of nd.planetActs) {
          if (s.planetActs[`${b}:${act}`] || s.planetActs[act]) doneActs++;
        }
      }
    }
    if (Array.isArray(nd.sigIds) && nd.sigIds.length && s.scannedSigs) {
      for (const sid of nd.sigIds) {
        if (s.scannedSigs[sid]) scannedSigs++;
      }
    }
    return {
      matched: (scannedLandmarks + doneActs + scannedSigs) > 0,
      scannedLandmarks,
      doneActs,
      scannedSigs
    };
  }

  function _hasDScanSignal(nd, s) {
    if (!s || !s.discoveredSigs || !Array.isArray(nd.sigIds)) return false;
    return nd.sigIds.some((sid) => !!s.discoveredSigs[sid]);
  }

  // --------------------------------------------------------------------------
  // Outer Wilds Rumor State Machine
  // --------------------------------------------------------------------------
  function _computeState() {
    const s = _getSave() || {};
    const savedDisc = (s.mysteryDiscovered && typeof s.mysteryDiscovered === 'object') ? s.mysteryDiscovered : {};
    const discoveredSet = new Set();
    const evidenceMap = Object.create(null);

    // Pass 1: persisted discoveries, direct specific evidence, or always-visit worlds
    for (const nd of NODES) {
      const ev = _checkSpecificEvidence(nd, s);
      evidenceMap[nd.id] = ev;
      const bodies = _nodeBodyIds(nd);
      const anyVisited = bodies.some((b) => _isWorldVisited(b, s));
      const anyComplete = bodies.some((b) => _isWorldComplete(b, s));
      if (savedDisc[nd.id] || ev.matched || (nd.visitUnlocks === 'always' && anyVisited) || (nd.visitUnlocks === 'when_rumor' && anyComplete)) {
        discoveredSet.add(nd.id);
      }
    }

    // Pass 2: fixed-point rumor propagation + when_rumor world visits
    let rumorSet = new Set();
    for (let iter = 0; iter < 6; iter++) {
      rumorSet = new Set();
      for (const nd of NODES) {
        if (nd.starter || _hasDScanSignal(nd, s)) rumorSet.add(nd.id);
        if (discoveredSet.has(nd.id)) {
          for (const nextId of (nd.unlocks || [])) rumorSet.add(nextId);
        }
      }
      let added = false;
      for (const nd of NODES) {
        if (!discoveredSet.has(nd.id) && rumorSet.has(nd.id) && nd.visitUnlocks === 'when_rumor') {
          if (_nodeBodyIds(nd).some((b) => _isWorldVisited(b, s))) {
            discoveredSet.add(nd.id);
            added = true;
          }
        }
      }
      if (!added) break;
    }

    const nodeStates = Object.create(null);
    for (const nd of NODES) {
      const disc = discoveredSet.has(nd.id);
      const rumor = !disc && rumorSet.has(nd.id);
      const status = disc ? 'discovered' : (rumor ? 'rumor' : 'locked');
      const ev = evidenceMap[nd.id];

      // Determine orange "*" More Here badge:
      // 1) Discovered by world visit, but no specific landmark/planetAct/sig yet scanned
      // 2) Multi-target node (e.g., Europa+Enceladus, Voyager 1+2, Halley+Sedna, Gateway+LRO) where sister target remains
      // 3) Same world hosts another undiscovered clue in another thread
      let hasMore = false;
      if (disc) {
        const hasSpecificTargets = (nd.landmarks?.length || 0) + (nd.planetActs?.length || 0) > 0;
        if (hasSpecificTargets && !ev.matched) hasMore = true;
        if (!hasMore && Array.isArray(nd.altBodyIds) && nd.altBodyIds.length) {
          const allBodies = _nodeBodyIds(nd);
          if (allBodies.some((b) => !_isWorldVisited(b, s))) hasMore = true;
        }
        if (!hasMore && nd.targetKind === 'sig' && Array.isArray(nd.sigIds) && nd.sigIds.length > 1) {
          if (ev.scannedSigs < nd.sigIds.length) hasMore = true;
        }
        if (!hasMore && nd.bodyId && WORLD_NODES[nd.bodyId] && WORLD_NODES[nd.bodyId].length > 1) {
          if (WORLD_NODES[nd.bodyId].some((other) => other.id !== nd.id && !discoveredSet.has(other.id))) {
            hasMore = true;
          }
        }
      }

      nodeStates[nd.id] = {
        id: nd.id,
        status,
        discovered: disc,
        rumor,
        locked: status === 'locked',
        hasMore,
        evidence: ev
      };
    }

    const threadStates = Object.create(null);
    let totalDisc = 0, totalRumors = 0, totalSolvedThreads = 0;
    for (const th of THREADS) {
      let d = 0, r = 0;
      for (const nd of th.nodes) {
        const st = nodeStates[nd.id];
        if (st.discovered) { d++; totalDisc++; }
        else if (st.rumor) { r++; totalRumors++; }
      }
      const complete = d >= th.nodes.length;
      if (complete) totalSolvedThreads++;
      threadStates[th.id] = {
        id: th.id,
        discoveredCount: d,
        rumorCount: r,
        total: th.nodes.length,
        complete
      };
    }

    _computed = {
      nodeStates,
      threadStates,
      discoveredCount: totalDisc,
      rumorCount: totalRumors,
      totalNodes: NODES.length,
      solvedCount: totalSolvedThreads,
      totalThreads: THREADS.length
    };
    return _computed;
  }

  function _fingerprint() {
    const s = _getSave();
    if (!s) return '';
    const countKeys = (obj) => (obj && typeof obj === 'object') ? Object.keys(obj).length : 0;
    let lmCount = 0;
    if (s.scannedLandmarks) {
      for (const b in s.scannedLandmarks) lmCount += countKeys(s.scannedLandmarks[b]);
    }
    return [
      countKeys(s.visited),
      countKeys(s.friends),
      countKeys(s.worldStamps),
      countKeys(s.photos),
      lmCount,
      countKeys(s.planetActs),
      countKeys(s.scannedSigs),
      countKeys(s.discoveredSigs),
      countKeys(s.coresDrilled),
      countKeys(s.seismicDone),
      countKeys(s.mysteryDiscovered)
    ].join(':');
  }

  // --------------------------------------------------------------------------
  // Non-Intrusive Toast & Mystery Solved Finale (Never Interrupts Quizzes!)
  // --------------------------------------------------------------------------
  function _isDialogueOrQuizBusy() {
    const g = _getGame();
    if (g?.challengeOpen) return true;
    if (typeof V5Learning !== 'undefined' && V5Learning?.descent) return true;
    if (typeof LB !== 'undefined' && LB?.open) return true;
    if (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) return true;
    if (typeof window !== 'undefined' && window.NasaMediaArchive?.active) return true;
    if (typeof document !== 'undefined') {
      const checkOpen = (id) => {
        const el = document.getElementById(id);
        return !!(el && !el.classList.contains('hidden') && el.offsetParent !== null);
      };
      if (checkOpen('challenge-modal') || checkOpen('v52-quick-card') || checkOpen('station-modal') || checkOpen('launch-picker') || checkOpen('v9-visor-lock-card')) {
        return true;
      }
      const lockCard = document.getElementById('v9-visor-lock-card');
      if (lockCard && !lockCard.classList.contains('hidden')) return true;
    }
    return false;
  }

  function _showToast(payload) {
    if (typeof document === 'undefined') return;
    if (_isDialogueOrQuizBusy()) {
      _pendingToasts.push(payload);
      return;
    }
    _ensureStyles();
    if (!_toastEl) {
      const el = document.createElement('button');
      el.type = 'button';
      el.id = 'v9-mystery-toast';
      el.setAttribute('aria-live', 'polite');
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = el.dataset.threadId || 'water';
        const nid = el.dataset.nodeId || '';
        el.classList.remove('on');
        if (nid && NODE_MAP[nid]) _selectedNodeId = nid;
        open(tid);
      });
      document.body.appendChild(el);
      _toastEl = el;
    }
    _toastEl.dataset.threadId = payload.threadId || 'water';
    _toastEl.dataset.nodeId = payload.nodeId || '';
    _toastEl.style.setProperty('--v9m-col', payload.color || '#38e8ff');
    _toastEl.innerHTML =
      `<span class="v9mt-ic">🕸</span>` +
      `<span class="v9mt-txt"><b>Mystery Clue Logged:</b> ${_esc(payload.threadTitle)} <span class="v9mt-cnt">(${payload.done}/${payload.total})</span>` +
      `${payload.hint ? `<small>${_esc(payload.hint)}</small>` : ''}</span>` +
      `<span class="v9mt-go">Board ▸</span>`;
    try { document.getElementById('v9-exp-toast')?.classList.add('hidden'); } catch {}
    _toastEl.classList.add('on');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
      if (_toastEl) _toastEl.classList.remove('on');
    }, 5200);
  }

  function _showFinale(th) {
    if (typeof document === 'undefined') return;
    if (_isDialogueOrQuizBusy()) {
      _pendingFinales.push(th);
      return;
    }
    _ensureStyles();
    if (!_finaleEl) {
      const el = document.createElement('div');
      el.id = 'v9-mystery-finale';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.addEventListener('click', (e) => {
        if (e.target.closest('.v9mf-close')) {
          el.classList.remove('on');
          document.body?.classList.remove('v7-finale-open');
          clearTimeout(_finaleTimer);
          return;
        }
        if (e.target.closest('.v9mf-open')) {
          const tid = el.dataset.threadId || 'water';
          el.classList.remove('on');
          document.body?.classList.remove('v7-finale-open');
          clearTimeout(_finaleTimer);
          open(tid);
        }
      });
      document.body.appendChild(el);
      _finaleEl = el;
    }
    _finaleEl.dataset.threadId = th.id;
    _finaleEl.style.setProperty('--v9m-col', th.color);
    _finaleEl.innerHTML =
      `<div class="v9mf-glow"></div>` +
      `<div class="v9mf-head">` +
        `<span class="v9mf-badge">${th.icon} MYSTERY SOLVED · 5/5 CLUES</span>` +
        `<span class="v9mf-rew">+${th.rewardCrystals} ◆ · +${th.rewardStars} ★</span>` +
        `<button type="button" class="v9mf-close" aria-label="Dismiss">✕</button>` +
      `</div>` +
      `<div class="v9mf-title">${_esc(th.title)}</div>` +
      `<p class="v9mf-desc">${_esc(th.finaleSummary)}</p>` +
      `<div class="v9mf-foot"><button type="button" class="v9mf-open">🕸 View Mystery Board</button></div>`;
    try { if (typeof hideBanner === 'function') hideBanner(); } catch {}
    _finaleEl.classList.add('on');
    document.body?.classList.add('v7-finale-open');
    clearTimeout(_finaleTimer);
    _finaleTimer = setTimeout(() => {
      if (_finaleEl) _finaleEl.classList.remove('on');
      document.body?.classList.remove('v7-finale-open');
    }, 8000);
  }

  function _flushQueuedNotifications() {
    if (_isDialogueOrQuizBusy()) return;
    if (_pendingFinales.length) {
      const th = _pendingFinales.shift();
      _showFinale(th);
      return;
    }
    if (_pendingToasts.length) {
      const next = _pendingToasts.pop();
      _pendingToasts.length = 0; // coalesce if multiple queued during a quiz
      _showToast(next);
    }
  }

  // --------------------------------------------------------------------------
  // Sync From Save & Event Handling
  // --------------------------------------------------------------------------
  function syncFromSave(opts = {}) {
    const silent = !!opts.silent;
    const s = _getSave();
    if (s) {
      if (!s.mysteryDiscovered || typeof s.mysteryDiscovered !== 'object') s.mysteryDiscovered = {};
      if (!s.mysterySolved || typeof s.mysterySolved !== 'object') s.mysterySolved = {};
    }

    // Handle direct field-event payloads that may not yet be in SAVE.worldStamps
    if (opts.fieldEvent && s) {
      const fe = opts.fieldEvent;
      const bId = fe.bodyId || fe.worldId || null;
      const sId = fe.sigId || null;
      const pre = _computeState();
      for (const nd of NODES) {
        if (pre.nodeStates[nd.id].discovered) continue;
        const bodyMatch = bId && _nodeBodyIds(nd).includes(bId);
        const sigMatch = sId && Array.isArray(nd.sigIds) && nd.sigIds.includes(sId);
        if (sigMatch || (bodyMatch && (pre.nodeStates[nd.id].rumor || nd.visitUnlocks === 'always'))) {
          s.mysteryDiscovered[nd.id] = Date.now();
          break;
        }
      }
    }

    const prevSaved = s ? { ...s.mysteryDiscovered } : {};
    const state = _computeState();
    const newlyDiscovered = [];
    let dirty = false;

    if (s) {
      for (const nd of NODES) {
        if (state.nodeStates[nd.id].discovered && !prevSaved[nd.id]) {
          s.mysteryDiscovered[nd.id] = Date.now();
          newlyDiscovered.push(nd);
          dirty = true;
        }
      }

      // Check for newly completed 5/5 Mystery Threads
      const newlySolvedThreads = [];
      for (const th of THREADS) {
        if (state.threadStates[th.id].complete && !s.mysterySolved[th.id]) {
          s.mysterySolved[th.id] = Date.now();
          dirty = true;
          if (!silent) {
            s.crystals = (s.crystals || 0) + th.rewardCrystals;
            s.stars = (s.stars || 0) + th.rewardStars;
            newlySolvedThreads.push(th);
          } else {
            // Hydrating an already-completed legacy save silently still awards the persisted badge cleanly
            // without re-granting duplicate rewards on reload.
          }
        }
      }

      // Smart pin auto-advance: if pinned node just got fully solved without hasMore, advance to next ? rumor in same thread!
      if (s.mysteryPinned && NODE_MAP[s.mysteryPinned]) {
        const pinSt = state.nodeStates[s.mysteryPinned];
        if (pinSt && pinSt.discovered && !pinSt.hasMore) {
          const pinNode = NODE_MAP[s.mysteryPinned];
          const nextRumor = (pinNode.unlocks || []).find((id) => state.nodeStates[id]?.rumor)
            || THREAD_MAP[pinNode.threadId]?.nodes.find((n) => state.nodeStates[n.id]?.rumor)?.id
            || null;
          s.mysteryPinned = nextRumor;
          dirty = true;
        }
      }

      if (dirty) _save();

      if (!silent && newlySolvedThreads.length) {
        try {
          if (typeof updateHudReadouts === 'function') updateHudReadouts();
          const cc = document.getElementById('crystal-count');
          if (cc) cc.textContent = String(s.crystals || 0);
        } catch {}
        try { audio?.triumph?.(); } catch {}
        for (const th of newlySolvedThreads) {
          try {
            window.CosmicJournal?.record?.({
              kind: 'milestone',
              id: 'mystery_' + th.id,
              title: th.finaleTitle,
              subtitle: th.finaleSummary,
              reward: th.rewardCrystals
            });
          } catch {}
          _showFinale(th);
        }
      } else if (!silent && newlyDiscovered.length) {
        const nd = newlyDiscovered[newlyDiscovered.length - 1];
        const th = THREAD_MAP[nd.threadId];
        const ts = state.threadStates[th.id];
        const unlockedNext = (nd.unlocks || []).find((id) => state.nodeStates[id]?.rumor);
        const hint = unlockedNext
          ? `New ? Rumor: ${NODE_MAP[unlockedNext].title}`
          : nd.title;
        try { audio?.tone?.(659.25, { type: 'sine', dur: 0.16, vol: 0.09, slide: 880, echo: true }); } catch {}
        _showToast({
          threadId: th.id,
          nodeId: unlockedNext || nd.id,
          threadTitle: th.title,
          color: th.color,
          done: ts.discoveredCount,
          total: ts.total,
          hint
        });
      }
    }

    _lastFingerprint = _fingerprint();
    if (_open && _mountEl) _renderBoard(_mountEl, { embedded: false });
    if (_embeddedMount && _embeddedMount.isConnected && _embeddedMount.dataset.v9mMounted === '1') {
      _renderBoard(_embeddedMount, _embeddedOpts || { embedded: true });
    }
    if (dirty) {
      try { if (typeof Missions !== 'undefined') Missions.render?.(false); } catch {}
    }
    return state;
  }

  // --------------------------------------------------------------------------
  // Pinning, Navigation & NASA Media Archive Hooks
  // --------------------------------------------------------------------------
  function pinLead(nodeId) {
    const nd = NODE_MAP[nodeId];
    const s = _getSave();
    if (!nd || !s) return null;
    if (s.mysteryPinned === nodeId) {
      s.mysteryPinned = null;
    } else {
      s.mysteryPinned = nodeId;
    }
    _save();
    try { audio?.tick?.(); } catch {}
    try { if (typeof Missions !== 'undefined') Missions.render?.(true); } catch {}
    if (_open && _mountEl) _renderBoard(_mountEl, { embedded: false });
    if (_embeddedMount && _embeddedMount.isConnected && _embeddedMount.dataset.v9mMounted === '1') {
      _renderBoard(_embeddedMount, _embeddedOpts || { embedded: true });
    }
    return getPinnedLead();
  }

  function unpinLead() {
    const s = _getSave();
    if (!s || !s.mysteryPinned) return;
    s.mysteryPinned = null;
    _save();
    try { if (typeof Missions !== 'undefined') Missions.render?.(false); } catch {}
    if (_open && _mountEl) _renderBoard(_mountEl, { embedded: false });
    if (_embeddedMount && _embeddedMount.isConnected && _embeddedMount.dataset.v9mMounted === '1') {
      _renderBoard(_embeddedMount, _embeddedOpts || { embedded: true });
    }
  }

  function getPinnedLead() {
    const s = _getSave();
    if (!s || !s.mysteryPinned) return null;
    const nd = NODE_MAP[s.mysteryPinned];
    if (!nd) return null;
    const state = _computed || _computeState();
    const st = state.nodeStates[nd.id];
    const th = THREAD_MAP[nd.threadId];
    const ts = state.threadStates[th.id];
    // If pinned clue is already completely done (no more clues on it), return null
    if (st.discovered && !st.hasMore) return null;
    return {
      nodeId: nd.id,
      threadId: th.id,
      threadTitle: th.title,
      threadIcon: th.icon,
      color: th.color,
      title: nd.title,
      subtitle: nd.subtitle,
      shortGoal: nd.shortGoal || nd.title,
      status: st.status,
      hasMore: st.hasMore,
      step: nd.step,
      threadDone: ts.discoveredCount,
      threadTotal: ts.total,
      targetKind: nd.targetKind,
      bodyId: nd.bodyId || null,
      sigId: nd.sigId || null
    };
  }

  function _resolveNasaMedia(nd) {
    const arc = (typeof window !== 'undefined' && window.NasaMediaArchive) ? window.NasaMediaArchive : null;
    let raw = null;
    try {
      if (arc) {
        if (nd.targetKind === 'sig' && nd.sigId && typeof arc.getForSignature === 'function') {
          raw = arc.getForSignature(nd.sigId);
        }
        if (!raw && nd.bodyId && Array.isArray(nd.landmarks) && nd.landmarks[0] && typeof arc.getForLandmark === 'function') {
          raw = arc.getForLandmark(nd.bodyId, nd.landmarks[0]);
        }
        if (!raw && nd.bodyId && typeof arc.getForWorld === 'function') {
          raw = arc.getForWorld(nd.bodyId);
        }
        if (!raw && nd.sigId && typeof arc.getForSignature === 'function') {
          raw = arc.getForSignature(nd.sigId);
        }
      }
    } catch {}
    const item = Array.isArray(raw) ? (raw[0] || null) : raw;
    let thumb = null, credit = '', title = '';
    if (typeof item === 'string') {
      thumb = item;
    } else if (item && typeof item === 'object') {
      if (arc && typeof arc.resolvePhotoSrc === 'function') {
        try { thumb = arc.resolvePhotoSrc(item); } catch {}
      }
      if (!thumb) {
        thumb = item.photo || item.thumb || item.thumbUrl || item.preview || item.previewUrl || item.image || item.imageUrl || item.url || item.src || null;
      }
      credit = item.credit || item.by || item.agency || item.source || '';
      title = item.title || item.name || '';
    }
    const fallbackBody = (item && (item.fallbackBodyId || item.bodyId))
      || nd.bodyId
      || (nd.sigId === 'iss' || nd.sigId === 'hubble' || nd.sigId === 'jwst' ? 'earth'
        : (nd.sigId === 'iss_gateway' || nd.sigId === 'lro_apollo' ? 'moon'
          : (nd.sigId === 'parker' ? 'sun' : null)));
    if (!thumb && fallbackBody && typeof photoUrl === 'function' && typeof WORLD_PHOTOS !== 'undefined' && WORLD_PHOTOS[fallbackBody]) {
      try { thumb = photoUrl(fallbackBody); } catch {}
      const wp = WORLD_PHOTOS[fallbackBody];
      if (wp && !credit) credit = `${wp.by} · ${wp.year}`;
    }
    return { item, thumb, credit, title, fallbackBody };
  }

  function openNasaView(nodeId, opts = {}) {
    const nd = NODE_MAP[nodeId];
    if (!nd) return false;
    const arc = (typeof window !== 'undefined' && window.NasaMediaArchive) ? window.NasaMediaArchive : null;
    const media = _resolveNasaMedia(nd);
    if (opts.onCloseParent) { try { opts.onCloseParent(); } catch {} }
    if (_open) close();

    if (arc && typeof arc.openTheater === 'function') {
      try {
        if (media.item && typeof media.item === 'object') {
          arc.openTheater(media.item);
          return true;
        }
        const key = nd.targetKind === 'sig' ? (nd.sigId || nd.bodyId) : (nd.bodyId || nd.sigId);
        arc.openTheater(key);
        return true;
      } catch {
        try {
          arc.openTheater({ kind: nd.targetKind, id: nd.sigId || nd.bodyId, bodyId: nd.bodyId, sigId: nd.sigId });
          return true;
        } catch {}
      }
    }

    const bId = nd.bodyId || media.fallbackBody;
    const openLb = (typeof openLightbox === 'function') ? openLightbox : window.__cosmicGame?.openLightbox;
    if (bId && typeof openLb === 'function' && typeof WORLD_PHOTOS !== 'undefined' && WORLD_PHOTOS[bId]) {
      openLb(bId);
      return true;
    }
    const showSig = (typeof showSignatureCard === 'function') ? showSignatureCard : window.__cosmicGame?.showSignatureCard;
    const sigMgr = (typeof signatures !== 'undefined') ? signatures : window.__cosmicGame?.signatures;
    if (nd.sigId && typeof showSig === 'function' && sigMgr?.get) {
      const it = sigMgr.get(nd.sigId);
      if (it) { showSig(it, false); return true; }
    }
    return false;
  }

  function goToNode(nodeId, opts = {}) {
    const nd = NODE_MAP[nodeId];
    if (!nd) return false;
    if (opts.onCloseParent) { try { opts.onCloseParent(); } catch {} }
    if (_open) close();
    try { if (window.CosmicJournal?.isOpen) window.CosmicJournal.close(); } catch {}

    const cg = (typeof window !== 'undefined' && window.__cosmicGame) || {};
    const g = _getGame();
    const startFn = (typeof startVoyage === 'function') ? startVoyage : cg.startVoyage;
    if (g && g.state !== 'run' && typeof startFn === 'function') {
      startFn(g.diff || 'medium');
    }

    // Exit special sub-modes if active
    try { if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(); } catch {}
    try { if (typeof StargazeMode !== 'undefined' && g?.phase === 'stargaze') StargazeMode.exit?.(); } catch {}
    try { if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit?.(); } catch {}

    try { audio?.tick?.(); } catch {}

    // Pick smartest target (e.g. if Europa is already visited and Enceladus isn't, offer Enceladus!)
    const s = _getSave() || {};
    const state = _computed || _computeState();
    const st = state.nodeStates[nd.id];

    if (nd.targetKind === 'sig') {
      let targetSig = nd.sigId;
      if (Array.isArray(nd.sigIds) && nd.sigIds.length > 1 && s.scannedSigs?.[targetSig]) {
        const unscanned = nd.sigIds.find((sid) => !s.scannedSigs?.[sid]);
        if (unscanned) targetSig = unscanned;
      }
      const warpSig = (typeof warpToSignature === 'function') ? warpToSignature : cg.warpToSignature;
      if (targetSig && typeof warpSig === 'function') {
        warpSig(targetSig);
        try {
          if (typeof showBanner === 'function') {
            showBanner(`<b>🕸 Mystery Lead: ${_esc(nd.title)}</b> · Hold <b>T / SCAN</b> to log clue!`, 3.6);
          }
        } catch {}
        return true;
      }
    }

    // World target
    let targetBody = nd.bodyId;
    if (st?.hasMore && Array.isArray(nd.altBodyIds) && nd.altBodyIds.length && _isWorldVisited(targetBody, s)) {
      const unvisitedAlt = nd.altBodyIds.find((b) => !_isWorldVisited(b, s));
      if (unvisitedAlt) targetBody = unvisitedAlt;
    }
    if (!targetBody) return false;

    const surf = (typeof surface !== 'undefined') ? surface : cg.surface;
    if (g?.phase === 'surface' && surf?.bodyId === targetBody) {
      try {
        if (typeof showBanner === 'function') {
          showBanner(`<b>🕸 ${_esc(nd.title)}</b> · ${_esc(nd.moreHint || nd.shortGoal)}`, 4.0);
        }
      } catch {}
      return true;
    }

    const warpWorld = (typeof warpToWorld === 'function') ? warpToWorld : cg.warpToWorld;
    const landTarget = (typeof triggerLandTarget === 'function') ? triggerLandTarget : cg.triggerLandTarget;
    const autoFly = (typeof flyAutopilotToWorld === 'function') ? flyAutopilotToWorld : cg.flyAutopilotToWorld;

    if (g?.phase === 'roam' && typeof landTarget === 'function') {
      landTarget(targetBody);
      return true;
    }
    if (typeof warpWorld === 'function') {
      warpWorld(targetBody, true);
      return true;
    }
    if (typeof autoFly === 'function') {
      autoFly(targetBody);
      return true;
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // Styles (Dark Glass Detective Board + Strict >= 44x44px iPad Touch Rules)
  // --------------------------------------------------------------------------
  function _ensureStyles() {
    if (_stylesInjected || typeof document === 'undefined') return;
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = 'v9-mystery-styles';
    st.textContent = `
#v9-mystery-modal{position:fixed;inset:0;z-index:52;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(2,6,15,0.82);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);opacity:0;pointer-events:none;visibility:hidden;transition:opacity .2s,visibility .2s}
#v9-mystery-modal.on{opacity:1;pointer-events:auto;visibility:visible}
.v9m-panel{width:min(1040px,100%);max-height:min(92vh,840px);display:flex;flex-direction:column;overflow:hidden;border-radius:18px;color:#eef7ff;background:linear-gradient(166deg,rgba(9,16,34,0.97),rgba(5,10,22,0.98));border:1px solid rgba(110,231,255,0.34);box-shadow:0 28px 80px rgba(0,0,0,0.78),0 0 38px rgba(56,232,255,0.12)}
.v9m-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:13px 18px 11px;border-bottom:1px solid rgba(110,231,255,0.16);background:rgba(8,16,32,0.72)}
.v9m-ey{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;letter-spacing:1.5px;color:#7cd8ff;opacity:.92}
.v9m-title-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.v9m-title{margin:2px 0 0;font-size:19px;font-weight:800;letter-spacing:.2px}
.v9m-stat-pill{font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(56,232,255,0.14);border:1px solid rgba(56,232,255,0.34);color:#9eeeff}
.v9m-head-acts{display:flex;align-items:center;gap:8px;margin-left:auto}
.v9m-kbd{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;padding:3px 7px;border-radius:6px;background:rgba(255,255,255,0.07);border:1px solid rgba(150,195,235,0.24);color:#a7cae8}
.v9m-close{width:36px;height:36px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,0.07);border:1px solid rgba(150,195,235,0.32);color:#e4f4ff;font-size:15px;display:inline-flex;align-items:center;justify-content:center;transition:border-color .14s,background .14s}
.v9m-close:hover{border-color:#ffd166;background:rgba(255,209,102,0.14);color:#fff}
.v9m-mount{overflow-y:auto;padding:12px 16px 16px;display:flex;flex-direction:column;gap:12px;min-height:0}
.v9m-mount.embedded{padding:0;overflow:visible}

.v9m-tabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.v9m-tab{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 11px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;color:#b8d5ef;background:rgba(15,28,54,0.74);border:1px solid rgba(110,231,255,0.22);transition:all .14s;white-space:nowrap}
.v9m-tab:hover{color:#fff;border-color:var(--tcol,#6ee7ff);background:rgba(28,50,86,0.8)}
.v9m-tab.on{color:#fff;border-color:var(--tcol,#6ee7ff);background:linear-gradient(135deg,rgba(25,48,84,0.92),rgba(14,28,54,0.92));box-shadow:0 0 14px color-mix(in srgb,var(--tcol,#6ee7ff) 32%,transparent)}
.v9m-tab-cnt{font-family:var(--font-mono,ui-monospace,monospace);font-size:10.5px;padding:1px 6px;border-radius:999px;background:rgba(255,255,255,0.09);color:var(--tcol,#7ce8ff)}
.v9m-tab.solved .v9m-tab-cnt{background:rgba(76,227,160,0.22);color:#6ef5b8}
.v9m-expand-btn{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:6px 11px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:11.5px;font-weight:700;color:#d6eeff;background:rgba(56,232,255,0.12);border:1px solid rgba(56,232,255,0.34)}
.v9m-expand-btn:hover{background:rgba(56,232,255,0.24);color:#fff}

.v9m-question{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 13px;border-radius:12px;background:rgba(12,24,46,0.68);border:1px solid rgba(110,231,255,0.16);border-left:3px solid var(--tcol,#38e8ff)}
.v9m-q-txt{font-size:12.5px;color:#d5ebff;line-height:1.38;margin:0}
.v9m-q-rew{font-family:var(--font-mono,ui-monospace,monospace);font-size:10.5px;font-weight:700;color:#ffd166;white-space:nowrap}

.v9m-stage{position:relative;width:100%;aspect-ratio:1000/375;min-height:270px;border-radius:16px;overflow:hidden;background:radial-gradient(circle at 50% 45%,rgba(22,42,78,0.44),rgba(5,10,22,0.92) 76%),repeating-linear-gradient(0deg,rgba(110,231,255,0.04) 0 1px,transparent 1px 38px),repeating-linear-gradient(90deg,rgba(110,231,255,0.04) 0 1px,transparent 1px 38px);border:1px solid rgba(110,231,255,0.2)}
.v9m-stage.all-view{aspect-ratio:1060/520;min-height:360px}
.v9m-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.v9m-edge{fill:none;stroke-linecap:round;transition:opacity .2s}
.v9m-edge.solved{stroke-width:3;opacity:.9;filter:drop-shadow(0 0 6px currentColor)}
.v9m-edge.rumor{stroke-width:2.5;stroke-dasharray:8 6;opacity:.85;animation:v9mDash 22s linear infinite}
.v9m-edge.locked{stroke-width:1.6;stroke-dasharray:3 7;opacity:.26}
.v9m-edge.cross{stroke-width:1.5;stroke-dasharray:4 5;opacity:.38}
@keyframes v9mDash{from{stroke-dashoffset:220}to{stroke-dashoffset:0}}

.v9m-nodes-layer{position:absolute;inset:0}
.v9m-node{position:absolute;transform:translate(-50%,-50%);width:152px;padding:7px 8px;border-radius:13px;cursor:pointer;text-align:left;color:#eef7ff;font-family:inherit;display:flex;align-items:center;gap:8px;background:rgba(10,19,38,0.92);border:1.5px solid rgba(120,170,220,0.28);box-shadow:0 8px 22px rgba(0,0,0,0.46);transition:transform .14s,border-color .16s,box-shadow .16s,opacity .16s}
.v9m-node:hover{transform:translate(-50%,-53%) scale(1.03);z-index:4}
.v9m-node.sel{z-index:5;border-color:#fff;box-shadow:0 0 0 2px var(--ncol,#38e8ff),0 10px 28px rgba(0,0,0,0.62)}
.v9m-node.discovered{border-color:var(--ncol,#38e8ff);background:linear-gradient(150deg,rgba(16,32,60,0.95),rgba(9,18,36,0.96))}
.v9m-node.rumor{border-color:color-mix(in srgb,var(--ncol,#ffd166) 76%,#fff);animation:v9mPulse 2.4s ease-in-out infinite}
.v9m-node.locked{opacity:.58;border-style:dashed;background:rgba(8,14,28,0.82)}
@keyframes v9mPulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--ncol,#38e8ff) 40%,transparent),0 8px 20px rgba(0,0,0,0.45)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--ncol,#38e8ff) 0%,transparent),0 0 18px color-mix(in srgb,var(--ncol,#38e8ff) 42%,transparent)}}

.v9m-nthumb{position:relative;width:42px;height:42px;border-radius:10px;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(20,38,68,0.88);border:1px solid rgba(120,190,240,0.3);font-size:18px;font-weight:800}
.v9m-nthumb img{width:100%;height:100%;object-fit:cover;display:block}
.v9m-node.rumor .v9m-nthumb img{filter:brightness(.45) saturate(.7) blur(0.6px)}
.v9m-node.locked .v9m-nthumb img{filter:brightness(.18) grayscale(1) blur(1.5px)}
.v9m-nthumb-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono,ui-monospace,monospace);font-weight:900;font-size:17px;text-shadow:0 2px 8px rgba(0,0,0,0.9)}
.v9m-nmeta{flex:1;min-width:0}
.v9m-ntitle{font-size:11.5px;font-weight:800;line-height:1.18;color:#f5fbff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.v9m-nsub{font-size:9.5px;color:#9cc2e2;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.v9m-badge{position:absolute;top:-7px;right:-7px;min-width:21px;height:21px;padding:0 5px;border-radius:999px;font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;border:1.5px solid rgba(6,12,24,0.95);box-shadow:0 2px 8px rgba(0,0,0,0.5)}
.v9m-badge.ok{background:#2fd894;color:#052116}
.v9m-badge.rumor{background:#ffd166;color:#1e1402}
.v9m-badge.locked{background:#2d3d58;color:#9db4cf}
.v9m-more-dot{position:absolute;top:-7px;left:-7px;width:21px;height:21px;border-radius:999px;background:#ff8c32;color:#1d0a00;font-family:var(--font-mono,ui-monospace,monospace);font-size:14px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;border:1.5px solid rgba(6,12,24,0.95);box-shadow:0 0 10px rgba(255,140,50,0.75)}
.v9m-pin-tag{position:absolute;bottom:-7px;right:6px;padding:1px 5px;border-radius:999px;background:#1b365e;border:1px solid #ffd166;color:#ffd166;font-size:9px;font-weight:800;letter-spacing:.4px}

.v9m-stage.all-view .v9m-node{width:142px;padding:5px 7px;gap:6px;border-radius:11px}
.v9m-stage.all-view .v9m-nthumb{width:32px;height:32px;border-radius:8px;font-size:14px}
.v9m-stage.all-view .v9m-ntitle{font-size:10.5px}
.v9m-stage.all-view .v9m-nsub{display:none}
.v9m-lane-lbl{position:absolute;left:10px;transform:translateY(-50%);font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:800;letter-spacing:.8px;padding:3px 7px;border-radius:999px;cursor:pointer;background:rgba(10,19,38,0.88);border:1px solid var(--tcol,#38e8ff);color:var(--tcol,#38e8ff);z-index:3}
.v9m-lane-lbl:hover{background:rgba(24,44,80,0.96);color:#fff}

.v9m-inspector{display:grid;grid-template-columns:112px minmax(0,1fr) auto;gap:14px;align-items:center;padding:13px 15px;border-radius:14px;background:linear-gradient(135deg,rgba(14,26,50,0.9),rgba(9,17,34,0.95));border:1px solid color-mix(in srgb,var(--ncol,#38e8ff) 42%,rgba(120,180,240,0.22));box-shadow:0 10px 28px rgba(0,0,0,0.34)}
.v9m-ins-img{position:relative;width:112px;height:84px;border-radius:11px;overflow:hidden;background:rgba(16,32,60,0.88);border:1px solid rgba(110,231,255,0.28);display:flex;align-items:center;justify-content:center}
.v9m-ins-img img{width:100%;height:100%;object-fit:cover;display:block}
.v9m-ins-img.rumor img{filter:brightness(.45) blur(1px)}
.v9m-ins-img.locked img{filter:brightness(.15) grayscale(1) blur(2px)}
.v9m-ins-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;text-shadow:0 3px 12px rgba(0,0,0,0.9)}
.v9m-ins-meta{min-width:0}
.v9m-ins-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.v9m-ins-status{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;letter-spacing:.6px}
.v9m-ins-status.discovered{background:rgba(47,216,148,0.18);color:#6ef5b8;border:1px solid rgba(47,216,148,0.4)}
.v9m-ins-status.rumor{background:rgba(255,209,102,0.18);color:#ffd166;border:1px solid rgba(255,209,102,0.42)}
.v9m-ins-status.locked{background:rgba(120,145,180,0.16);color:#9eb5d0;border:1px solid rgba(120,145,180,0.3)}
.v9m-ins-more{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(255,140,50,0.2);color:#ffad60;border:1px solid rgba(255,140,50,0.5)}
.v9m-ins-sub{font-size:11px;color:#8db6da}
.v9m-ins-title{font-size:16px;font-weight:800;color:#fff;margin:4px 0 4px}
.v9m-ins-text{font-size:12.5px;color:#cde5fa;line-height:1.42;margin:0}
.v9m-ins-tip{margin:6px 0 0;font-size:11.5px;color:#ffbd78;line-height:1.35}
.v9m-ins-links{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px}
.v9m-link-chip{padding:4px 9px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:11px;font-weight:700;color:#d6eeff;background:rgba(56,232,255,0.12);border:1px solid rgba(56,232,255,0.3);transition:background .12s,border-color .12s}
.v9m-link-chip:hover{background:rgba(56,232,255,0.24);border-color:#7ce8ff;color:#fff}
.v9m-ins-acts{display:flex;flex-direction:column;gap:7px;min-width:154px}
.v9m-act{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 13px;border-radius:11px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:800;border:1px solid rgba(120,190,240,0.32);background:rgba(20,38,70,0.82);color:#eaf6ff;transition:transform .12s,filter .14s,border-color .14s;white-space:nowrap}
.v9m-act:hover:not(:disabled){transform:translateY(-1px);border-color:#7ce8ff;filter:brightness(1.08)}
.v9m-act:disabled{opacity:.42;cursor:not-allowed}
.v9m-act.primary{background:linear-gradient(135deg,#ffd166,#5ceeff);color:#081222;border:none;box-shadow:0 6px 18px rgba(56,232,255,0.26)}
.v9m-act.pinned{background:rgba(255,209,102,0.2);border-color:#ffd166;color:#ffe296}
.v9m-act.nasa{background:rgba(110,231,255,0.14);border-color:rgba(110,231,255,0.45);color:#aef4ff}

/* Non-intrusive Toast & Mystery Solved Finale */
#v9-mystery-toast{position:fixed;bottom:calc(134px + var(--safe-b,0px));right:16px;left:auto;transform:translateY(18px);z-index:46;display:flex;align-items:center;gap:10px;max-width:min(380px,calc(100vw - 32px));padding:10px 14px;border-radius:14px;cursor:pointer;font-family:inherit;color:#eef8ff;text-align:left;background:linear-gradient(135deg,rgba(10,20,40,0.95),rgba(6,13,28,0.96));border:1px solid var(--v9m-col,#38e8ff);box-shadow:0 12px 34px rgba(0,0,0,0.58),0 0 22px color-mix(in srgb,var(--v9m-col,#38e8ff) 26%,transparent);opacity:0;pointer-events:none;transition:opacity .24s,transform .24s}
#v9-mystery-toast.on{opacity:1;transform:translateY(0);pointer-events:auto}
body.v7-caption-on #v9-mystery-toast{bottom:calc(194px + var(--safe-b,0px))}
body:has(#v9-visor-lock-card:not(.hidden)) #v9-mystery-toast,
body:has(#v9-exp-toast:not(.hidden)) #v9-mystery-toast{opacity:0!important;pointer-events:none!important}
body:has(#v9-mystery-finale.on) #banner,
body.v7-finale-open #banner{opacity:0!important;pointer-events:none!important}
.v9mt-ic{font-size:18px;flex-shrink:0}
.v9mt-txt{flex:1;min-width:0;font-size:12.5px;line-height:1.28}
.v9mt-txt small{display:block;font-size:11px;color:#9fc7e8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v9mt-cnt{font-family:var(--font-mono,ui-monospace,monospace);color:var(--v9m-col,#38e8ff);font-weight:800}
.v9mt-go{font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;font-weight:800;color:var(--v9m-col,#38e8ff);white-space:nowrap;flex-shrink:0}

#v9-mystery-finale{position:fixed;top:calc(114px + var(--safe-t,0px));left:50%;transform:translate(-50%,-18px) scale(.96);z-index:49;width:min(520px,calc(100vw - 24px));padding:15px 17px;border-radius:16px;color:#f3faff;background:linear-gradient(155deg,rgba(14,28,56,0.97),rgba(7,14,30,0.98));border:1.5px solid var(--v9m-col,#ffd166);box-shadow:0 22px 60px rgba(0,0,0,0.74),0 0 36px color-mix(in srgb,var(--v9m-col,#ffd166) 34%,transparent);opacity:0;pointer-events:none;transition:opacity .26s,transform .26s;overflow:hidden}
#v9-mystery-finale.on{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto}
.v9mf-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 18% 0%,color-mix(in srgb,var(--v9m-col,#ffd166) 24%,transparent),transparent 60%)}
.v9mf-head{position:relative;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.v9mf-badge{font-family:var(--font-mono,ui-monospace,monospace);font-size:10.5px;font-weight:900;letter-spacing:1.1px;color:var(--v9m-col,#ffd166)}
.v9mf-rew{margin-left:auto;font-family:var(--font-mono,ui-monospace,monospace);font-size:11.5px;font-weight:900;padding:3px 9px;border-radius:999px;background:rgba(255,209,102,0.18);border:1px solid rgba(255,209,102,0.5);color:#ffe082}
.v9mf-close{width:30px;height:30px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,0.08);border:1px solid rgba(160,200,240,0.3);color:#e4f4ff;display:inline-flex;align-items:center;justify-content:center}
.v9mf-title{position:relative;font-size:18px;font-weight:900;margin:6px 0 4px}
.v9mf-desc{position:relative;font-size:12.5px;color:#cfe6fa;line-height:1.42;margin:0}
.v9mf-foot{position:relative;margin-top:10px;display:flex;justify-content:flex-end}
.v9mf-open{padding:7px 14px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:800;color:#081222;background:linear-gradient(135deg,#ffd166,#7ef0ff);border:none}

/* Narrow phone fallback: clean vertical stack so nodes never clip */
@media(max-width:680px){
  .v9m-stage,.v9m-stage.all-view{aspect-ratio:auto;min-height:0;padding:10px}
  .v9m-svg,.v9m-lane-lbl{display:none}
  .v9m-nodes-layer{position:static;display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px}
  .v9m-node,.v9m-stage.all-view .v9m-node{position:relative;left:auto!important;top:auto!important;transform:none!important;width:100%}
  .v9m-stage.all-view .v9m-nsub{display:block}
  .v9m-inspector{grid-template-columns:1fr;gap:10px}
  .v9m-ins-img{width:100%;height:110px}
  .v9m-ins-acts{flex-direction:row;flex-wrap:wrap;min-width:0}
  .v9m-act{flex:1 1 120px}
}

/* iPad & Touch Ergonomics: strict >= 44x44 px hit targets */
body.touch-ui .v9m-close,
body.touch-ui .v9m-tab,
body.touch-ui .v9m-expand-btn,
body.touch-ui .v9m-node,
body.touch-ui .v9m-act,
body.touch-ui .v9m-link-chip,
body.touch-ui .v9m-lane-lbl,
body.touch-ui .v9mf-close,
body.touch-ui .v9mf-open,
body.touch-ui #v9-mystery-toast{min-width:44px;min-height:44px}
body.touch-ui .v9m-close,body.touch-ui .v9mf-close{width:44px;height:44px}

@media (pointer: coarse), (max-width: 1180px) {
  .v9m-close,
  .v9m-tab,
  .v9m-expand-btn,
  .v9m-node,
  .v9m-act,
  .v9m-link-chip,
  .v9m-lane-lbl,
  .v9mf-close,
  .v9mf-open,
  #v9-mystery-toast{min-width:44px;min-height:44px}
  .v9m-close,.v9mf-close{width:44px;height:44px}
}
`;
    document.head.appendChild(st);
  }

  function _ensureModal() {
    if (_overlayEl || typeof document === 'undefined') return;
    _ensureStyles();
    const ov = document.createElement('div');
    ov.id = 'v9-mystery-modal';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Cosmic Mystery Board');
    ov.innerHTML =
      '<div class="v9m-panel">' +
        '<div class="v9m-head">' +
          '<div>' +
            '<div class="v9m-ey">OUTER WILDS RUMOR WEB · SOLAR SYSTEM ODYSSEY</div>' +
            '<div class="v9m-title-row">' +
              '<h2 class="v9m-title">🕸 Cosmic Mystery Board</h2>' +
              '<span class="v9m-stat-pill" id="v9m-stat-pill">0/25 Clues · 0/5 Solved</span>' +
            '</div>' +
          '</div>' +
          '<div class="v9m-head-acts">' +
            '<span class="v9m-kbd" aria-hidden="true">K</span>' +
            '<button type="button" class="v9m-close" id="v9m-close" aria-label="Close Mystery Board">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="v9m-mount" id="v9m-mount"></div>' +
      '</div>';
    document.body.appendChild(ov);
    _overlayEl = ov;
    _mountEl = ov.querySelector('#v9m-mount');
    ov.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('#v9m-close')) close();
    });
  }

  // --------------------------------------------------------------------------
  // Interactive SVG Node-and-Thread Graph Renderer
  // --------------------------------------------------------------------------
  function _bezierPath(x1, y1, x2, y2, bend = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const cx1 = x1 + dx * 0.42;
    const cy1 = y1 + dy * 0.12 + bend;
    const cx2 = x2 - dx * 0.42;
    const cy2 = y2 - dy * 0.12 + bend;
    return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
  }

  function _allViewPos(thIdx, stepIdx) {
    // 5 lanes vertically spaced across 520px height, 5 columns across 1060px width
    const x = 195 + stepIdx * 195;
    const y = 58 + thIdx * 100 + ((stepIdx % 2 === 0) ? -7 : 7);
    return { x, y };
  }

  function _renderBoard(container, opts = {}) {
    if (!container) return;
    _ensureStyles();
    const state = _computeState();
    const s = _getSave() || {};
    const pinnedId = s.mysteryPinned || null;
    const isAll = _activeThread === 'all';
    const curThread = isAll ? null : (THREAD_MAP[_activeThread] || THREADS[0]);

    if (!NODE_MAP[_selectedNodeId] || (!isAll && NODE_MAP[_selectedNodeId].threadId !== curThread.id)) {
      const pool = isAll ? NODES : curThread.nodes;
      const pick = pool.find((n) => state.nodeStates[n.id].rumor)
        || pool.find((n) => state.nodeStates[n.id].hasMore)
        || pool[0];
      _selectedNodeId = pick.id;
    }

    const selNode = NODE_MAP[_selectedNodeId];
    const selState = state.nodeStates[selNode.id];
    const selThread = THREAD_MAP[selNode.threadId];

    // Update standalone modal header stat pill
    const pill = _overlayEl?.querySelector('#v9m-stat-pill');
    if (pill) pill.textContent = `${state.discoveredCount}/${state.totalNodes} Clues · ${state.solvedCount}/${state.totalThreads} Solved`;

    // Thread selector tabs
    const allTab = `<button type="button" class="v9m-tab ${isAll ? 'on' : ''}" style="--tcol:#7ce8ff" data-mthread="all">🕸 All Web <span class="v9m-tab-cnt">${state.discoveredCount}/${state.totalNodes}</span></button>`;
    const threadTabs = THREADS.map((th) => {
      const ts = state.threadStates[th.id];
      const cls = `v9m-tab${!isAll && curThread.id === th.id ? ' on' : ''}${ts.complete ? ' solved' : ''}`;
      return `<button type="button" class="${cls}" style="--tcol:${th.color}" data-mthread="${th.id}">${th.icon} ${_esc(th.shortTitle)} <span class="v9m-tab-cnt">${ts.complete ? '✓ 5/5' : `${ts.discoveredCount}/${ts.total}`}</span></button>`;
    }).join('');
    const expandBtn = opts.embedded
      ? `<button type="button" class="v9m-expand-btn" data-mexpand="1" title="Open fullscreen Mystery Board">⤢ Full Board</button>`
      : '';

    // Question / status strip
    const qHtml = isAll
      ? `<div class="v9m-question" style="--tcol:#7ce8ff"><p class="v9m-q-txt"><b>Full Cosmic Rumor Web:</b> Every glowing line links real discoveries across planets, moons &amp; deep-space probes. Click any node to inspect clues or pin a lead!</p><span class="v9m-q-rew">${state.solvedCount}/${state.totalThreads} Threads Solved</span></div>`
      : `<div class="v9m-question" style="--tcol:${curThread.color}"><p class="v9m-q-txt"><b>${curThread.icon} ${_esc(curThread.title)}:</b> ${_esc(curThread.question)}</p><span class="v9m-q-rew">${state.threadStates[curThread.id].complete ? '✓ SOLVED (+40 ◆ · +3 ★)' : `Finale Reward: +${curThread.rewardCrystals} ◆ · +${curThread.rewardStars} ★`}</span></div>`;

    // Build SVG edges + Node cards
    const vw = isAll ? 1060 : 1000;
    const vh = isAll ? 520 : 375;
    let svgEdges = '';
    let nodeCards = '';
    let laneLabels = '';

    const posMap = Object.create(null);
    if (isAll) {
      THREADS.forEach((th, ti) => {
        const yPct = ((58 + ti * 100) / vh * 100).toFixed(2);
        laneLabels += `<button type="button" class="v9m-lane-lbl" style="top:${yPct}%;--tcol:${th.color}" data-mthread="${th.id}">${th.icon} ${_esc(th.shortTitle)}</button>`;
        th.nodes.forEach((nd, si) => {
          posMap[nd.id] = _allViewPos(ti, si);
        });
      });
    } else {
      for (const nd of curThread.nodes) posMap[nd.id] = nd.pos;
    }

    const visibleNodes = isAll ? NODES : curThread.nodes;

    // Directed thread edges
    for (const nd of visibleNodes) {
      const fromPos = posMap[nd.id];
      const fromSt = state.nodeStates[nd.id];
      for (const nextId of (nd.unlocks || [])) {
        const toPos = posMap[nextId];
        if (!toPos) continue;
        const toSt = state.nodeStates[nextId];
        const edgeCls = (fromSt.discovered && toSt.discovered)
          ? 'solved'
          : (fromSt.discovered && toSt.rumor ? 'rumor' : 'locked');
        const col = edgeCls === 'locked' ? '#7a95b5' : nd.color;
        const d = _bezierPath(fromPos.x, fromPos.y, toPos.x, toPos.y, isAll ? 0 : (toPos.y - fromPos.y) * 0.14);
        svgEdges += `<path class="v9m-edge ${edgeCls}" d="${d}" stroke="${col}" />`;
      }
    }

    // Cross-thread insight bridges on All-Threads view
    if (isAll) {
      for (const link of CROSS_LINKS) {
        const p1 = posMap[link.from], p2 = posMap[link.to];
        if (!p1 || !p2) continue;
        const active = state.nodeStates[link.from].discovered || state.nodeStates[link.to].discovered;
        const d = `M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2 - 42} ${(p1.y + p2.y) / 2}, ${p2.x} ${p2.y}`;
        svgEdges += `<path class="v9m-edge cross" d="${d}" stroke="${active ? '#ffd166' : '#6c84a3'}" style="opacity:${active ? 0.56 : 0.2}" />`;
      }
    }

    // Render Node Cards
    for (const nd of visibleNodes) {
      const st = state.nodeStates[nd.id];
      const p = posMap[nd.id];
      const leftPct = ((p.x / vw) * 100).toFixed(2);
      const topPct = ((p.y / vh) * 100).toFixed(2);
      const media = _resolveNasaMedia(nd);
      const isSel = nd.id === selNode.id;
      const isPin = pinnedId === nd.id;

      const fbAttr = media.fallbackBody ? ` data-body-photo="${_esc(media.fallbackBody)}" data-v9-fb-body="${_esc(media.fallbackBody)}"` : '';
      const thumbHtml = media.thumb
        ? `<img src="${_esc(media.thumb)}"${fbAttr} alt="" loading="lazy" />`
        : `<span>${THREAD_MAP[nd.threadId].icon}</span>`;
      const ovSymbol = st.rumor ? `<span class="v9m-nthumb-ov" style="color:${nd.color}">?</span>`
        : (st.locked ? `<span class="v9m-nthumb-ov" style="color:#9eb5d0">🔒</span>` : '');
      const statusBadge = st.discovered
        ? `<span class="v9m-badge ok" title="Clue Discovered">✓</span>`
        : (st.rumor ? `<span class="v9m-badge rumor" title="Active Rumor Lead">?</span>`
          : `<span class="v9m-badge locked" title="Locked Clue">🔒</span>`);
      const moreDot = st.hasMore
        ? `<span class="v9m-more-dot" title="More to explore here!">*</span>`
        : '';
      const pinTag = isPin ? `<span class="v9m-pin-tag">📌 PIN</span>` : '';
      const displayTitle = st.locked ? `Unknown Lead #${nd.step}` : nd.title;
      const displaySub = st.locked ? 'Follow earlier clue' : nd.subtitle;

      nodeCards +=
        `<button type="button" class="v9m-node ${st.status}${isSel ? ' sel' : ''}" ` +
        `style="left:${leftPct}%;top:${topPct}%;--ncol:${nd.color}" data-mnode="${nd.id}" ` +
        `aria-pressed="${isSel ? 'true' : 'false'}">` +
          `${moreDot}${statusBadge}${pinTag}` +
          `<div class="v9m-nthumb">${thumbHtml}${ovSymbol}</div>` +
          `<div class="v9m-nmeta">` +
            `<div class="v9m-ntitle">${_esc(displayTitle)}</div>` +
            `<div class="v9m-nsub">${_esc(displaySub)}</div>` +
          `</div>` +
        `</button>`;
    }

    // Inspector Drawer for Selected Node
    const selMedia = _resolveNasaMedia(selNode);
    const selIsPinned = pinnedId === selNode.id;
    const statusLabel = selState.discovered ? '✓ CLUE LOGGED' : (selState.rumor ? '? ACTIVE RUMOR' : '🔒 LOCKED LEAD');
    const insTitle = selState.locked ? `Undiscovered Lead · Step ${selNode.step}/5` : selNode.title;
    const prereqs = (INCOMING_MAP[selNode.id] || []).map((pid) => NODE_MAP[pid]?.title).filter(Boolean);
    const insBody = selState.discovered
      ? selNode.clueText
      : (selState.rumor
        ? selNode.rumorText
        : `Investigate ${prereqs.length ? prereqs.join(' or ') : 'an earlier lead in this thread'} to uncover this cosmic mystery clue.`);
    const insFbAttr = selMedia.fallbackBody ? ` data-body-photo="${_esc(selMedia.fallbackBody)}" data-v9-fb-body="${_esc(selMedia.fallbackBody)}"` : '';
    const insImgHtml = selMedia.thumb
      ? `<img src="${_esc(selMedia.thumb)}"${insFbAttr} alt="" />`
      : `<span style="font-size:30px">${selThread.icon}</span>`;
    const insOv = selState.rumor ? `<span class="v9m-ins-ov" style="color:${selNode.color}">?</span>`
      : (selState.locked ? `<span class="v9m-ins-ov" style="color:#9eb5d0">🔒</span>` : '');

    // Connected lead chips (next hops + cross-thread links)
    const linkChips = [];
    if (selState.discovered && Array.isArray(selNode.nextLeads)) {
      for (const nl of selNode.nextLeads) {
        const target = NODE_MAP[nl.to];
        if (!target) continue;
        const tst = state.nodeStates[nl.to];
        const tag = tst.discovered ? '✓' : '?';
        linkChips.push(`<button type="button" class="v9m-link-chip" data-mjump="${nl.to}" title="${_esc(nl.text)}">${tag} Next: ${_esc(target.title)} →</button>`);
      }
    } else if (selState.locked && INCOMING_MAP[selNode.id]?.length) {
      for (const pid of INCOMING_MAP[selNode.id]) {
        const prev = NODE_MAP[pid];
        if (prev) linkChips.push(`<button type="button" class="v9m-link-chip" data-mjump="${pid}">← Trace: ${_esc(prev.title)}</button>`);
      }
    }
    for (const cl of CROSS_LINKS) {
      if (cl.from === selNode.id || cl.to === selNode.id) {
        const otherId = cl.from === selNode.id ? cl.to : cl.from;
        const other = NODE_MAP[otherId];
        if (other && (selState.discovered || state.nodeStates[otherId].discovered)) {
          linkChips.push(`<button type="button" class="v9m-link-chip" data-mjump="${otherId}">✦ Cross-Link: ${_esc(other.title)}</button>`);
        }
      }
    }

    const canPin = !selState.locked && (!selState.discovered || selState.hasMore);
    const canWarp = !selState.locked;
    const warpLabel = selNode.targetKind === 'sig'
      ? '🚀 Warp to Probe'
      : `🚀 Land / Warp`;
    const nasaBtnHtml = selState.discovered
      ? `<button type="button" class="v9m-act nasa" data-mnasa="${selNode.id}">🔭 Real NASA View</button>`
      : '';

    const inspectorHtml =
      `<div class="v9m-inspector" style="--ncol:${selNode.color}">` +
        `<div class="v9m-ins-img ${selState.status}">${insImgHtml}${insOv}</div>` +
        `<div class="v9m-ins-meta">` +
          `<div class="v9m-ins-top">` +
            `<span class="v9m-ins-status ${selState.status}">${statusLabel}</span>` +
            `${selState.hasMore ? '<span class="v9m-ins-more">* MORE TO EXPLORE HERE</span>' : ''}` +
            `<span class="v9m-ins-sub">${selThread.icon} ${_esc(selThread.title)} · ${_esc(selState.locked ? 'Encrypted' : selNode.subtitle)}</span>` +
          `</div>` +
          `<div class="v9m-ins-title">${_esc(insTitle)}</div>` +
          `<p class="v9m-ins-text">${_esc(insBody)}</p>` +
          `${selState.hasMore && selNode.moreHint ? `<p class="v9m-ins-tip"><b>* Field Tip:</b> ${_esc(selNode.moreHint)}</p>` : ''}` +
          `${linkChips.length ? `<div class="v9m-ins-links">${linkChips.join('')}</div>` : ''}` +
        `</div>` +
        `<div class="v9m-ins-acts">` +
          `<button type="button" class="v9m-act${selIsPinned ? ' pinned' : ''}" data-mpin="${selNode.id}" ${canPin || selIsPinned ? '' : 'disabled'}>${selIsPinned ? '📌 Pinned in HUD' : '📌 Pin Lead'}</button>` +
          `<button type="button" class="v9m-act primary" data-mwarp="${selNode.id}" ${canWarp ? '' : 'disabled'}>${warpLabel}</button>` +
          `${nasaBtnHtml}` +
        `</div>` +
      `</div>`;

    container.classList.toggle('embedded', !!opts.embedded);
    container.innerHTML =
      `<div class="v9m-tabs">${allTab}${threadTabs}${expandBtn}</div>` +
      qHtml +
      `<div class="v9m-stage${isAll ? ' all-view' : ''}">` +
        `<svg class="v9m-svg" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="none" aria-hidden="true">${svgEdges}</svg>` +
        laneLabels +
        `<div class="v9m-nodes-layer">${nodeCards}</div>` +
      `</div>` +
      inspectorHtml;

    // Bind graceful image error fallback on thumbnails
    container.querySelectorAll('img[data-v9-fb-body]').forEach((img) => {
      img.addEventListener('error', () => {
        if (typeof window !== 'undefined' && window.NasaMediaArchive?._onImgError) {
          window.NasaMediaArchive._onImgError(img);
        } else if (!img.dataset.fbUsed && typeof photoFallbackUrl === 'function') {
          img.dataset.fbUsed = '1';
          img.src = photoFallbackUrl(img.dataset.v9FbBody);
        }
      }, { once: true });
    });

    // Bind delegated click handler once per container
    if (!container._v9mWired) {
      container._v9mWired = true;
      container.addEventListener('click', (e) => {
        const o = container._v9mOpts || {};
        const expand = e.target.closest('[data-mexpand]');
        if (expand) {
          e.stopPropagation();
          if (o.onCloseParent) { try { o.onCloseParent(); } catch {} }
          open(_activeThread);
          return;
        }
        const tBtn = e.target.closest('[data-mthread]');
        if (tBtn) {
          e.stopPropagation();
          _activeThread = tBtn.getAttribute('data-mthread') || 'water';
          try { audio?.tick?.(); } catch {}
          _renderBoard(container, o);
          return;
        }
        const nBtn = e.target.closest('[data-mnode]');
        if (nBtn) {
          e.stopPropagation();
          const nid = nBtn.getAttribute('data-mnode');
          if (nid && NODE_MAP[nid]) {
            _selectedNodeId = nid;
            try { audio?.tick?.(); } catch {}
            _renderBoard(container, o);
          }
          return;
        }
        const jBtn = e.target.closest('[data-mjump]');
        if (jBtn) {
          e.stopPropagation();
          const nid = jBtn.getAttribute('data-mjump');
          if (nid && NODE_MAP[nid]) {
            _selectedNodeId = nid;
            if (_activeThread !== 'all') _activeThread = NODE_MAP[nid].threadId;
            try { audio?.tick?.(); } catch {}
            _renderBoard(container, o);
          }
          return;
        }
        const pBtn = e.target.closest('[data-mpin]');
        if (pBtn && !pBtn.disabled) {
          e.stopPropagation();
          pinLead(pBtn.getAttribute('data-mpin'));
          return;
        }
        const wBtn = e.target.closest('[data-mwarp]');
        if (wBtn && !wBtn.disabled) {
          e.stopPropagation();
          goToNode(wBtn.getAttribute('data-mwarp'), o);
          return;
        }
        const nasaBtn = e.target.closest('[data-mnasa]');
        if (nasaBtn) {
          e.stopPropagation();
          openNasaView(nasaBtn.getAttribute('data-mnasa'), o);
        }
      });
    }
    container._v9mOpts = opts;
  }

  // --------------------------------------------------------------------------
  // Public Modal & Embed Lifecycle
  // --------------------------------------------------------------------------
  function renderInto(container, opts = {}) {
    if (!container) return false;
    container.dataset.v9mMounted = '1';
    _embeddedMount = container;
    _embeddedOpts = { ...opts, embedded: true };
    if (opts.threadId && (opts.threadId === 'all' || THREAD_MAP[opts.threadId])) {
      _activeThread = opts.threadId;
    }
    syncFromSave({ silent: true });
    _renderBoard(container, _embeddedOpts);
    return true;
  }

  function open(threadId) {
    _ensureModal();
    if (threadId && (threadId === 'all' || THREAD_MAP[threadId])) {
      _activeThread = threadId;
    } else if (!THREAD_MAP[_activeThread] && _activeThread !== 'all') {
      _activeThread = 'water';
    }
    syncFromSave({ silent: true });
    if (!_open) {
      _open = true;
      try { window.ModalStack?.push?.(MODAL_ID, () => close(true)); } catch {}
    }
    _renderBoard(_mountEl, { embedded: false });
    if (_overlayEl) _overlayEl.classList.add('on');
    try { audio?.tick?.(); } catch {}
    return true;
  }

  function close(fromStack = false) {
    if (!_open) return false;
    _open = false;
    if (_overlayEl) _overlayEl.classList.remove('on');
    if (!fromStack) {
      try { window.ModalStack?.remove?.(MODAL_ID); } catch {}
    }
    try { audio?.tick?.(); } catch {}
    return true;
  }

  function toggle(threadId) {
    return _open ? close() : open(threadId);
  }

  function getProgress() {
    const st = _computed || _computeState();
    return {
      discoveredCount: st.discoveredCount,
      totalNodes: st.totalNodes,
      solvedCount: st.solvedCount,
      totalThreads: st.totalThreads,
      rumorCount: st.rumorCount
    };
  }

  function getNodeState(nodeId) {
    const st = _computed || _computeState();
    return st.nodeStates[nodeId] || null;
  }

  function getWorldBadge(bodyId) {
    const list = WORLD_NODES[bodyId] || [];
    if (!list.length) return { hasRumor: false, hasMore: false, solvedCount: 0, totalCount: 0 };
    const st = _computed || _computeState();
    let hasRumor = false, hasMore = false, solvedCount = 0;
    for (const nd of list) {
      const ns = st.nodeStates[nd.id];
      if (ns.discovered) solvedCount++;
      if (ns.rumor) hasRumor = true;
      if (ns.hasMore) hasMore = true;
    }
    return { hasRumor, hasMore, solvedCount, totalCount: list.length };
  }

  // --------------------------------------------------------------------------
  // Global Listeners: K Shortcut, Custom sso:* Events, Lightweight Diff Sync
  // --------------------------------------------------------------------------
  function _boot() {
    if (_booted || typeof window === 'undefined') return;
    _booted = true;

    // Initial silent hydration from existing SAVE
    syncFromSave({ silent: true });

    // Custom event hooks from gameplay / v9 modules
    const onGameEv = (ev) => {
      syncFromSave({ source: ev?.type || 'event', detail: ev?.detail || null });
    };
    window.addEventListener('sso:landmark-scan', onGameEv);
    window.addEventListener('sso:planet-act', onGameEv);
    window.addEventListener('sso:sig-scan', onGameEv);
    window.addEventListener('sso:world-visit', onGameEv);
    window.addEventListener('sso:field-event', (ev) => {
      syncFromSave({ source: 'sso:field-event', fieldEvent: ev?.detail || {} });
    });

    // Capture-phase K shortcut (cleanly guarded against inputs & open modals)
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;

      if (_open && e.key === 'Escape' && !window.ModalStack) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }

      if (e.shiftKey) return;
      if (e.key !== 'k' && e.key !== 'K') return;

      if (_open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }

      const g = _getGame();
      if (!g || g.state !== 'run') return;
      if (g.phase !== 'roam' && g.phase !== 'surface') return;
      const topModal = window.ModalStack?.top?.();
      if (topModal && topModal.id === 'sig-card') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (typeof hideSignatureCard === 'function') hideSignatureCard();
        else document.getElementById('btn-sg-close')?.click();
        open();
        return;
      }
      if (g.starChartOpen || _isDialogueOrQuizBusy() || topModal ||
          (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) ||
          (typeof launchSim !== 'undefined' && (launchSim?.active || launchSim?.pickerOpen))) {
        // Consume K while another overlay is active so it never falls through to toggle constellations
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();
      open();
    }, true);

    // Lightweight background diff check + queued toast flusher (zero overhead when idle)
    setInterval(() => {
      const g = _getGame();
      if (g && g.state === 'run') {
        const fp = _fingerprint();
        if (fp !== _lastFingerprint) {
          syncFromSave({ source: 'save-diff' });
        }
      }
      if (_pendingFinales.length || _pendingToasts.length) {
        _flushQueuedNotifications();
      }
    }, 1800);
  }

  if (typeof window !== 'undefined') {
    if (typeof document !== 'undefined' && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _boot, { once: true });
    } else {
      setTimeout(_boot, 0);
    }
  }

  const api = {
    THREADS,
    NODES,
    CROSS_LINKS,
    get isOpen() { return _open; },
    open,
    close,
    toggle,
    renderInto,
    syncFromSave,
    getProgress,
    getNodeState,
    getWorldBadge,
    pinLead,
    unpinLead,
    getPinnedLead,
    goToNode,
    openNasaView
  };
  if (typeof window !== 'undefined') window.CosmicMystery = api;
  return api;
})();
