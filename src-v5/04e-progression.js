// ============================================================================
// 04e-progression.js — Solar System Odyssey v12 RPG Progression Spine
//   - Phase 1: 5 Explorer Ranks across Levels 1–20 + 5 Upgrade Pillars × Mk.I–IV
//   - Phase 2: 3 Unlockable Field Gadgets (Subsurface Radar, Orbital Relay, Jet-Glider)
//              & getUpgradeTiers() -> { thrust, warp, scanner, suit, rover }
//   - Phase 3: 4 Grand Tour Contracts, Collectible 3D Mineral/Ice/Lava/Methane
//              Specimens, Per-World 100% Survey Mastery Emblems & Titles
//   - Unified window.RPGProgression & window.Progression API (never mutates EngineConfig.v)
// ============================================================================

const RPGProgression = (() => {
  const MAX_LEVEL = 20;

  // 5 Explorer Ranks spanning Levels 1–20
  const RANKS = [
    { id: 'cadet',      minLevel: 1,  maxLevel: 3,  name: 'Orbital Cadet',         icon: '✦', color: '#7fe9ff' },
    { id: 'scout',      minLevel: 4,  maxLevel: 7,  name: 'Helio Scout',           icon: '◈', color: '#5ae6a8' },
    { id: 'pathfinder', minLevel: 8,  maxLevel: 12, name: 'Deep-Space Pathfinder', icon: '❖', color: '#a78bfa' },
    { id: 'pioneer',    minLevel: 13, maxLevel: 16, name: 'Planetary Pioneer',     icon: '✧', color: '#ffb84d' },
    { id: 'legend',     minLevel: 17, maxLevel: 20, name: 'Solar Odyssey Legend',  icon: '☀', color: '#ffd24a' }
  ];

  // Gentle XP delta required to advance from level L to L+1 (L = 1..19)
  function xpForLevel(L) {
    const lv = Math.floor(Number(L) || 0);
    if (lv < 1 || lv >= MAX_LEVEL) return 0;
    return Math.round(80 + 45 * (lv - 1) + 12 * Math.pow(lv - 1, 1.6));
  }

  // Cumulative total XP thresholds for Levels 1..20 (index 1 = 0 XP, index 2 = 80 XP, ...)
  const LEVEL_THRESHOLDS = [0, 0];
  for (let lv = 1; lv < MAX_LEVEL; lv++) {
    LEVEL_THRESHOLDS[lv + 1] = LEVEL_THRESHOLDS[lv] + xpForLevel(lv);
  }

  function cumulativeXpForLevel(level) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    return LEVEL_THRESHOLDS[lv];
  }

  function rankForLevel(level) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    for (let i = 0; i < RANKS.length; i++) {
      if (lv >= RANKS[i].minLevel && lv <= RANKS[i].maxLevel) return RANKS[i];
    }
    return RANKS[RANKS.length - 1];
  }

  // 5 Hardware Pillars × 4 Tiers (Mk.I Stock free + Mk.II / Mk.III / Mk.IV = 1,625 ◆ total)
  const UPGRADE_PILLARS = [
    {
      id: 'ship',
      name: 'Starship Propulsion & Slipstream',
      label: 'Starship Propulsion & Slipstream',
      shortName: 'Starship',
      tag: 'SHIP',
      icon: '🚀',
      accent: '#55e2ff',
      subject: 'ship',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Ion Frigate', cost: 0,
          summary: 'Reliable orbital frigate propulsion with standard afterburner & capacitor.',
          desc: 'Reliable orbital frigate propulsion with standard afterburner & capacitor.',
          perks: ['Standard Ion Afterburner (2.25×)', '0.70s Overdrive lock']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Vector Afterburner', cost: 35,
          summary: 'Tap-Shift vector-snap drift cancel, faster 0.45s Overdrive lock & rapid capacitor recharge.',
          desc: 'Tap-Shift vector-snap drift cancel, faster 0.45s Overdrive lock & rapid capacitor recharge.',
          perks: ['Tap-Shift vector-snap drift cancel', 'Faster Overdrive lock (0.45s)', 'Faster cap recharge & 2.70× boost']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Slipstream Plasma Foil', cost: 95,
          summary: 'Skimming atmospheres, rings or comet tails refills capacitor to 100%; Oberth slingshot grants free 3.5s Golden Overdrive.',
          desc: 'Skimming atmospheres, rings or comet tails refills capacitor to 100%; Oberth slingshot grants free 3.5s Golden Overdrive.',
          perks: ['Atmosphere / ring / comet-tail 100% cap refill', 'Oberth slingshot grants free 3.5s Golden Overdrive', '2.95× plasma afterburner']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Alcubierre Harmonic Core', cost: 210,
          summary: '45% faster warp spool, 2.5s relativistic glide carry out of warp & Stage 3 deep-space Hyper-Cruise (>3 AU).',
          desc: '45% faster warp spool, 2.5s relativistic glide carry out of warp & Stage 3 deep-space Hyper-Cruise (>3 AU).',
          perks: ['45% faster warp spool', '2.5s relativistic glide carry out of warp', 'Stage 3 deep-space Hyper-Cruise (>3 AU)']
        }
      ]
    },
    {
      id: 'rover',
      name: 'Hover-Rover Repulsor Rig',
      label: 'Hover-Rover Repulsor Rig',
      shortName: 'Hover-Rover',
      tag: 'ROVER',
      icon: '🚗',
      accent: '#ffb84d',
      subject: 'rover',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Hover-Rover', cost: 0,
          summary: 'All-terrain planetary hover-buggy with low-G suspension and drift boost.',
          desc: 'All-terrain planetary hover-buggy with low-G suspension and drift boost.',
          perks: ['Hover suspension & power-slide', 'Single-stage Drift-Surge']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Repulsor Turbo Kit', cost: 30,
          summary: 'Dual-stage Drift-Charge (Cyan → Gold → Supernova White) plus +30% acceleration & boost authority.',
          desc: 'Dual-stage Drift-Charge (Cyan → Gold → Supernova White) plus +30% acceleration & boost authority.',
          perks: ['Dual-stage Drift-Charge (Cyan → Gold → White)', '+30% acceleration & boost authority', '+35% top cruise speed']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Aero-Hop & Slope Carver', cost: 85,
          summary: 'Mid-air ventral repulsor kick across craters plus downslope landing momentum conversion.',
          desc: 'Mid-air ventral repulsor kick across craters plus downslope landing momentum conversion.',
          perks: ['Mid-air ventral repulsor hop across craters', 'Downslope landing momentum boost', 'Enhanced high-speed hover carving']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Graviton Nomad Cruiser', cost: 185,
          summary: 'Smooth boulder-gliding cushion, wide magnetic sample wake & holographic terrain contour glow.',
          desc: 'Smooth boulder-gliding cushion, wide magnetic sample wake & holographic terrain contour glow.',
          perks: ['Smooth boulder-gliding graviton cushion', 'Wide 14m magnetic sample wake', 'Holographic terrain contour glow']
        }
      ]
    },
    {
      id: 'suit',
      name: 'EVA Exo-Suit & PLSS Jetpack',
      label: 'EVA Exo-Suit & PLSS Jetpack',
      shortName: 'EVA Suit',
      tag: 'SUIT',
      icon: '🧑‍🚀',
      accent: '#5ae6a8',
      subject: 'astronaut',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Artemis EVA Suit', cost: 0,
          summary: 'Pressurized planetary exploration rig with baseline PLSS thrusters.',
          desc: 'Pressurized planetary exploration rig with baseline PLSS thrusters.',
          perks: ['Standard PLSS jetpack (6.2 lift)', 'Low-G coyote jump']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Geyser-Glide Thrusters', cost: 30,
          summary: 'Athletic horizontal glide boost (+35% forward air-speed, 8.2 lift) plus 1.4× updraft & geyser launch.',
          desc: 'Athletic horizontal glide boost (+35% forward air-speed, 8.2 lift) plus 1.4× updraft & geyser launch.',
          perks: ['+35% horizontal jet-glide speed', 'Upgraded 8.2 PLSS thruster lift', '1.4× geyser, vent & dust-devil launch']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Aero-Winglet & Shock-Boots', cost: 85,
          summary: 'Deployable zero-fuel holographic glider wings at jump apex plus 0.18s timed touchdown rebound hops (1.25× arc).',
          desc: 'Deployable zero-fuel holographic glider wings at jump apex plus 0.18s timed touchdown rebound hops (1.25× arc).',
          perks: ['Hold Jump in descent for zero-fuel glider wings', '0.18s timed touchdown rebound hops (1.25× arc)', 'Agile low-G aerial steering']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Quantum Horizon Exo-Rig', cost: 190,
          summary: 'Automatic zero-impact hover cushion on any high drop plus directional 3D air-dash on Shift or double-tap jump.',
          desc: 'Automatic zero-impact hover cushion on any high drop plus directional 3D air-dash on Shift or double-tap jump.',
          perks: ['Auto zero-impact hover cushion on high drops', 'Directional 3D air-dash (Shift / double-tap Jump)', 'Peak 9.5 PLSS lift & 1.50× glide']
        }
      ]
    },
    {
      id: 'science',
      name: 'Deep-Space Science & Resonance Array',
      label: 'Deep-Space Science & Resonance Array',
      shortName: 'Science Array',
      tag: 'SCIENCE',
      icon: '🔭',
      accent: '#a78bfa',
      subject: 'ship',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Stock Sensor Suite', cost: 0,
          summary: 'Baseline optical telescope, D-Scan transceiver and sample collector.',
          desc: 'Baseline optical telescope, D-Scan transceiver and sample collector.',
          perks: ['Standard telescope & D-Scan (2.4s CD)', '13u space / 4.2m surface magnet']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Telephoto & Sweeper Array', cost: 35,
          summary: '1.8× telescope reach, 0.6× frame lock, double crystal/sample magnet (24u space / 8.5m surface) & 1.4× Visor speed.',
          desc: '1.8× telescope reach, 0.6× frame lock, double crystal/sample magnet (24u space / 8.5m surface) & 1.4× Visor speed.',
          perks: ['1.8× telescope reach & 0.6× fast lock', 'Double magnet (24u space / 8.5m surface)', '1.4× Field Analysis Visor lock speed']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Multi-Spectrum Resonance Dish', cost: 95,
          summary: 'Faster D-Scan (1.4s CD) pre-tagging landmarks plus Seismic Thumper erupts hidden subterranean crystal veins (+12 ◆!).',
          desc: 'Faster D-Scan (1.4s CD) pre-tagging landmarks plus Seismic Thumper erupts hidden subterranean crystal veins (+12 ◆!).',
          perks: ['Rapid 1.4s D-Scan cooldown', 'Seismic Thumper erupts +12 ◆ crystal veins', '2.2× telescope reach & 28u space magnet']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Quantum Interferometer', cost: 200,
          summary: 'Core Drills fire dual-beam extraction revealing a bonus Deep-Mantle insight & +50% crystal yield plus extreme telescope standoff lock.',
          desc: 'Core Drills fire dual-beam extraction revealing a bonus Deep-Mantle insight & +50% crystal yield plus extreme telescope standoff lock.',
          perks: ['Dual-beam Core Drill (+50% yield + Deep-Mantle insight)', 'Extreme 3.2× telescope standoff lock (0.4× frame)', '34u space / 12.5m surface magnet & 2.0× Visor']
        }
      ]
    },
    {
      id: 'drone',
      name: 'Companion Drone & Outpost Network',
      label: 'Companion Drone & Outpost Network',
      shortName: 'Drone & Base',
      tag: 'DRONE',
      icon: '🛰',
      accent: '#38f2ff',
      subject: 'drone',
      tiers: [
        {
          tier: 1, mk: 'Mk.I', name: 'Manual Scout Drone', cost: 0,
          summary: 'Standard EVA aerial scout drone and baseline planetary outpost relay.',
          desc: 'Standard EVA aerial scout drone and baseline planetary outpost relay.',
          perks: ['Manual aerial reconnaissance', '40 ◆ outpost Solar yield cap']
        },
        {
          tier: 2, mk: 'Mk.II', name: 'Autonomous Wingman Drone', cost: 40,
          summary: 'Extended drone range, auto-highlights nearest unexplored landmark/event & faster flight.',
          desc: 'Extended drone range, auto-highlights nearest unexplored landmark/event & faster flight.',
          perks: ['+45% drone altitude range & +30% speed', 'Auto-highlights nearest unexplored landmark', '10m aerial sample pickup']
        },
        {
          tier: 3, mk: 'Mk.III', name: 'Harvester Wingman & Relay', cost: 100,
          summary: 'Wide 22m autonomous sample/crystal vacuum plus doubled outpost Solar yield cap (80 ◆).',
          desc: 'Wide 22m autonomous sample/crystal vacuum plus doubled outpost Solar yield cap (80 ◆).',
          perks: ['Wide 22m autonomous sample vacuum', 'Doubled outpost Solar yield cap (80 ◆)', '+75% drone range & +45% flight speed']
        },
        {
          tier: 4, mk: 'Mk.IV', name: 'Deep-Space Escort & Colonies', cost: 210,
          summary: 'Miniature space wingman escort vacuuming orbital shards (+50% crystal magnet & orbital scoop bonus).',
          desc: 'Miniature space wingman escort vacuuming orbital shards (+50% crystal magnet & orbital scoop bonus).',
          perks: ['Miniature 3D space wingman escort', '+50% space crystal & comet shard magnet', 'Orbital scoop bonus & 26m surface vacuum']
        }
      ]
    }
  ];

  const PILLAR_MAP = {};
  for (let i = 0; i < UPGRADE_PILLARS.length; i++) {
    PILLAR_MAP[UPGRADE_PILLARS[i].id] = UPGRADE_PILLARS[i];
  }

  // Phase 2: 3 Unlockable Field Gadgets (purchasable with ◆ crystals or auto-unlocked at Lv 4, 8, 12)
  const FIELD_GADGETS = [
    {
      id: 'subsurface_radar',
      name: 'Subsurface Radar Pulse',
      shortName: 'Subsurface Radar',
      icon: '📡',
      cost: 45,
      unlockLevel: 4,
      hotkey: 'R',
      accent: '#38f2ff',
      desc: 'Emits a 3D expanding cyan ground-penetrating sonar ring on surfaces, temporarily highlighting nearby uncharted signals & buried geological features through terrain.'
    },
    {
      id: 'orbital_relay',
      name: 'Deployable Orbital Relay Probe',
      shortName: 'Orbital Relay',
      icon: '🛰',
      cost: 85,
      unlockLevel: 8,
      hotkey: 'Outpost / Lab',
      accent: '#ffd24a',
      desc: 'Launches a miniature 3D micro-satellite beacon from the surface into local low orbit, permanently boosting scan range +35% on that world & awarding +25 XP.'
    },
    {
      id: 'jet_glider',
      name: 'Low-G Jet-Glider Wings',
      shortName: 'Jet-Glider Wings',
      icon: '🪽',
      cost: 120,
      unlockLevel: 12,
      hotkey: 'Hold Space/Shift',
      accent: '#5ae6a8',
      desc: 'Deployable carbon-titanium aero-glider wings on your EVA backpack, cutting fall rate by 55% and boosting horizontal air-glide on low-G moons & Mars.'
    }
  ];
  const GADGET_MAP = {};
  for (let i = 0; i < FIELD_GADGETS.length; i++) {
    GADGET_MAP[FIELD_GADGETS[i].id] = FIELD_GADGETS[i];
  }

  // Phase 3: Multi-step Grand Tour Contracts (tracked automatically by arrival & discovery events)
  const GRAND_TOURS = [
    {
      id: 'voyager_grand_tour',
      title: 'Voyager 2 Grand Tour',
      subtitle: 'Visit Jupiter → Saturn → Uranus → Neptune',
      icon: '🛸',
      accent: '#55e2ff',
      mode: 'visit',
      stops: ['jupiter', 'saturn', 'uranus', 'neptune'],
      rewardXP: 240,
      rewardCrystals: 80,
      trophy: {
        id: 'trophy_voyager',
        name: 'Voyager 2 Grand Tour Crest',
        icon: '💿',
        color: '#55e2ff',
        desc: 'Followed Voyager 2’s once-in-175-year planetary alignment across all four giant worlds.'
      }
    },
    {
      id: 'galilean_quad',
      title: 'Galilean Quad-Hop',
      subtitle: 'Visit Io, Europa, Ganymede, and Callisto',
      icon: '🌋',
      accent: '#ffb84d',
      mode: 'visit',
      stops: ['io', 'europa', 'ganymede', 'callisto'],
      rewardXP: 200,
      rewardCrystals: 65,
      trophy: {
        id: 'trophy_galilean',
        name: 'Galileo’s Brass Medallion',
        icon: '🔭',
        color: '#ffb84d',
        desc: 'Surveyed all four major moons discovered by Galileo Galilei in 1610.'
      }
    },
    {
      id: 'ring_skimmer',
      title: 'Lord of the Rings',
      subtitle: 'Visit Saturn, Enceladus, and Titan',
      icon: '🪐',
      accent: '#ffd24a',
      mode: 'visit',
      stops: ['saturn', 'enceladus', 'titan'],
      rewardXP: 180,
      rewardCrystals: 60,
      trophy: {
        id: 'trophy_cassini',
        name: 'Cassini Ring-Skimmer Emblem',
        icon: '💫',
        color: '#ffd24a',
        desc: 'Navigated Saturn’s icy rings, Enceladus’s cryo-plumes, and Titan’s methane seas.'
      }
    },
    {
      id: 'inner_rocky_survey',
      title: 'Inner Worlds Geologist',
      subtitle: 'Discover landmarks on Mercury, Venus, Moon, and Mars',
      icon: '🪨',
      accent: '#5ae6a8',
      mode: 'landmark',
      stops: ['mercury', 'venus', 'moon', 'mars'],
      rewardXP: 220,
      rewardCrystals: 75,
      trophy: {
        id: 'trophy_geologist',
        name: 'Terrestrial Core Laureate',
        icon: '⛰',
        color: '#5ae6a8',
        desc: 'Logged geological landmark surveys across the four inner rocky worlds.'
      }
    }
  ];
  const TOUR_MAP = {};
  for (let i = 0; i < GRAND_TOURS.length; i++) {
    TOUR_MAP[GRAND_TOURS[i].id] = GRAND_TOURS[i];
  }

  // Phase 3: Collectible Physical Specimen Profiles (3D/Canvas Trophy Museum)
  const SPECIMEN_CATALOG = {
    mars:      { kind: 'basalt',  name: 'Martian Ferric Basalt Core',    mineral: 'Olivine Basalt + Hematite',    color: '#c95c34', accent: '#9cd3eb', glow: '#ff8c5a', note: 'Iron-oxide dust over ancient clay silt and a buried water-ice lens.' },
    moon:      { kind: 'rock',    name: 'Lunar Anorthosite Regolith Core', mineral: 'Plagioclase Feldspar',        color: '#b8bdc6', accent: '#64748b', glow: '#e2e8f0', note: 'Ancient 4.4-billion-year-old lunar highlands crust fused with micro-impact glass.' },
    enceladus: { kind: 'ice',     name: 'Enceladus Cryo-Plume Ice Shard', mineral: 'Silica-Rich Water Ice (H₂O)',  color: '#e8f7ff', accent: '#38bdf8', glow: '#7ef6ff', note: 'Fresh hexagonal water-ice shard carrying nanoscale silica grains from hydrothermal ocean vents.' },
    io:        { kind: 'lava',    name: 'Io Volcanic Sulfur Crystal',     mineral: 'Allotropic Sulfur + Basalt',   color: '#e6c63d', accent: '#ff5a1f', glow: '#ffd24a', note: 'Vibrant sulfur-dioxide frost crystallized around ultramafic silicate lava.' },
    europa:    { kind: 'ice',     name: 'Europan Brine-Ice Shard',        mineral: 'Hydrated MgSO₄ Ice Shell',     color: '#cdeeff', accent: '#a86f54', glow: '#58e8ff', note: 'Radiation-sintered glacial shard stained reddish by upwelling salty ocean brines.' },
    titan:     { kind: 'methane', name: 'Titan Tholin-Methane Core',      mineral: 'Cryogenic Organic Tholins',    color: '#d4943e', accent: '#62a8d4', glow: '#ffb84d', note: 'Orange photochemical hydrocarbon grains bonded to rock-hard water-ice cobbles at −179 °C.' },
    mercury:   { kind: 'rock',    name: 'Mercurian Graphite-Crust Core',  mineral: 'Graphite-Silicate Melt',       color: '#7c7872', accent: '#b5aa80', glow: '#cbd5e1', note: 'Dark carbon-enriched primordial flotation crust baked by 7× Earth sunlight.' },
    venus:     { kind: 'lava',    name: 'Cytherean Supercritical Basalt', mineral: 'Pyrite-Frosted Flood Basalt',  color: '#b5823f', accent: '#543522', glow: '#ffaa44', note: 'Dense volcanic basalt forged beneath 92 bars of crushing carbon-dioxide pressure.' },
    earth:     { kind: 'rock',    name: 'Terran Continental Granite Core', mineral: 'Quartz-Feldspar Granite',     color: '#5fa4d8', accent: '#4d7c47', glow: '#6ee7ff', note: 'Water-sculpted sedimentary sandstone resting over buoyant continental granite.' },
    pluto:     { kind: 'ice',     name: 'Sputnik Planitia Nitrogen Ice',  mineral: 'Solid N₂ + Red Tholin',        color: '#e6dcd3', accent: '#8e4a3b', glow: '#f8fafc', note: 'Convecting nitrogen-ice glacier frost layered over mountain-hard water-ice bedrock.' },
    ceres:     { kind: 'mineral', name: 'Occator Sodium-Carbonate Salt',  mineral: 'Na₂CO₃ Brine Evaporite',       color: '#e2f2f8', accent: '#696c72', glow: '#7ef6ff', note: 'Dazzling white carbonate salt precipitated from sub-crustal cryo-volcanic brine.' },
    ganymede:  { kind: 'ice',     name: 'Ganymede Grooved Sulcus Ice',    mineral: 'Crystalline Water Ice',        color: '#cfd9e3', accent: '#0369a1', glow: '#7dd3fc', note: 'Tectonically grooved ice crust shielding the Solar System’s only magnetic moon.' },
    callisto:  { kind: 'rock',    name: 'Valhalla Carbonaceous Ice Core', mineral: 'Silicate-Dusted Ice',          color: '#8c857d', accent: '#0e7490', glow: '#cbd5e1', note: 'Four-billion-year-old ancient cratered surface preserving early Solar System chemistry.' },
    triton:    { kind: 'ice',     name: 'Triton Pink Nitrogen Frost Core', mineral: 'N₂ + CH₄ Geyser Frost',       color: '#e4ccd4', accent: '#6e5c66', glow: '#f5d0fe', note: 'Sun-driven nitrogen geyser soot interleaved with pink cryogenic frost.' },
    jupiter:   { kind: 'methane', name: 'Jovian Ammonia-Mushball Vial',   mineral: 'NH₃-H₂O Storm Condensate',     color: '#d99e6c', accent: '#60a5fa', glow: '#ffd24a', note: 'Captured high-altitude ammonia-water hailstorm condensate from Jupiter’s cloud bands.' },
    saturn:    { kind: 'ice',     name: 'Saturnian Ring-Rain Ice Grain',  mineral: '99.9% Pure Ring Water Ice',    color: '#e8d094', accent: '#7dd3fc', glow: '#fef08a', note: 'Ultra-pure crystalline ring ice particles funneled down Saturn’s magnetic field lines.' },
    uranus:    { kind: 'ice',     name: 'Uranian Superionic Ice Vial',    mineral: 'Methane-Ammonia Ice',          color: '#7ee7f2', accent: '#38bdf8', glow: '#a5f3fc', note: 'Cryogenic methane-ice cirrus sample above an electrically conductive water-ammonia mantle.' },
    neptune:   { kind: 'methane', name: 'Neptunian Diamond-Haze Core',    mineral: 'High-Pressure Carbon / CH₄',   color: '#4b86f6', accent: '#a78bfa', glow: '#60a5fa', note: 'Supersonic methane-ice aerosol sample linked to deep high-pressure diamond rain.' },
    vesta:     { kind: 'rock',    name: 'Vesta Howardite-Eucrite Core',   mineral: 'Differentiated HED Basalt',    color: '#c4beb0', accent: '#69645a', glow: '#e2e8f0', note: 'Protoplanetary lava crust excavated by the giant Rheasilvia south-pole impact.' },
    comet:     { kind: 'ice',     name: 'Primordial Comet Nucleus Grain', mineral: 'CO₂ + Water Ice + Organics',   color: '#8ecae6', accent: '#383d46', glow: '#7ef6ff', note: 'Unaltered 4.6-billion-year-old frozen dust from the birth of the Solar System.' }
  };

  // Phase 3: Bespoke Per-World 100% Survey Mastery Titles & Emblems
  const WORLD_MASTERY_TITLES = {
    mars:      { title: 'Martian Cartographer',     emblem: '🔴🧭' },
    jupiter:   { title: 'Jovian Stormrider',        emblem: '🌀⚡' },
    enceladus: { title: 'Enceladus Cryo-Diver',     emblem: '❄️💧' },
    earth:     { title: 'Pale-Blue Steward',        emblem: '🌍✦' },
    moon:      { title: 'Artemis Lunar Pioneer',    emblem: '🌙◈' },
    mercury:   { title: 'Terminator Sun-Skimmer',   emblem: '☿🔥' },
    venus:     { title: 'Cytherean Cloud-Seeker',   emblem: '🟡☁' },
    saturn:    { title: 'Kronian Ring-Navigator',   emblem: '🪐💫' },
    titan:     { title: 'Kraken Mare Voyager',      emblem: '🌫⛵' },
    io:        { title: 'Ionian Magma-Tracker',     emblem: '🌋🔶' },
    europa:    { title: 'Europan Oceanographer',    emblem: '🧊🌊' },
    ganymede:  { title: 'Magneto-Moon Scholar',     emblem: '🧲★' },
    callisto:  { title: 'Valhalla Basin Archivist', emblem: '🌑📜' },
    uranus:    { title: 'Sideways-World Surveyor',  emblem: '🩵🧭' },
    neptune:   { title: 'Supersonic Wind-Chaser',   emblem: '🔵💨' },
    triton:    { title: 'Retrograde Cryo-Scout',    emblem: '🧊❄' },
    pluto:     { title: 'Tombaugh Heart Explorer',  emblem: '🤍❄' },
    ceres:     { title: 'Belt Brine-Geologist',     emblem: '🪨💎' },
    vesta:     { title: 'Protoplanet Cartographer', emblem: '🪨✦' },
    sun:       { title: 'Helios Corona Watcher',    emblem: '☀🔥' }
  };

  function _saveRef(overrideSave) {
    if (overrideSave && typeof overrideSave === 'object') return overrideSave;
    return (typeof SAVE !== 'undefined' && SAVE) ? SAVE : null;
  }

  function _clampTier(n) {
    const v = Math.floor(Number(n) || 1);
    return v < 1 ? 1 : v > 4 ? 4 : v;
  }

  function _levelForXP(xp) {
    const total = Math.max(0, Math.floor(Number(xp) || 0));
    let lv = 1;
    for (let i = 2; i <= MAX_LEVEL; i++) {
      if (total >= LEVEL_THRESHOLDS[i]) lv = i;
      else break;
    }
    return lv;
  }

  function _computeRetroactiveXP(s) {
    if (!s || typeof s !== 'object') return 0;
    let total = 0;
    if (s.scannedLandmarks && typeof s.scannedLandmarks === 'object') {
      for (const bodyLog of Object.values(s.scannedLandmarks)) {
        if (bodyLog && typeof bodyLog === 'object') {
          for (const done of Object.values(bodyLog)) if (done) total += 30;
        }
      }
    }
    if (s.worldStamps && typeof s.worldStamps === 'object') {
      for (const st of Object.values(s.worldStamps)) {
        if (!st || typeof st !== 'object') continue;
        if (st.complete) total += 120;
        if (st.quiz) total += 45;
      }
    }
    if (s.quizDone && typeof s.quizDone === 'object') {
      for (const qLog of Object.values(s.quizDone)) {
        if (qLog && typeof qLog === 'object') {
          for (const ok of Object.values(qLog)) if (ok) total += 10;
        }
      }
    }
    if (s.scannedSigs && typeof s.scannedSigs === 'object') {
      for (const ok of Object.values(s.scannedSigs)) if (ok) total += 65;
    }
    if (s.photos && typeof s.photos === 'object') {
      for (const ok of Object.values(s.photos)) if (ok) total += 25;
    }
    if (s.routeMedals && typeof s.routeMedals === 'object') {
      const mXp = { gold: 50, silver: 35, bronze: 20 };
      for (const bLog of Object.values(s.routeMedals)) {
        if (!bLog || typeof bLog !== 'object') continue;
        for (const rec of Object.values(bLog)) {
          if (rec && rec.medal) total += mXp[rec.medal] || 20;
        }
      }
    }
    if (s.coresDrilled && typeof s.coresDrilled === 'object') {
      for (const ok of Object.values(s.coresDrilled)) if (ok) total += 25;
    }
    if (s.seismicDone && typeof s.seismicDone === 'object') {
      for (const ok of Object.values(s.seismicDone)) if (ok) total += 25;
    }
    if (Array.isArray(s.missionsDone)) {
      total += s.missionsDone.length * 30;
    }
    return total;
  }

  function _syncLegacyGearFromUpgrades(s) {
    if (!s || !s.upgrades) return false;
    s.gear = s.gear || {};
    let changed = false;
    const ensureFlag = (key, cond) => {
      if (cond && !s.gear[key]) { s.gear[key] = true; changed = true; }
    };
    ensureFlag('afterburner', (s.upgrades.ship || 1) >= 2);
    ensureFlag('turbo', (s.upgrades.rover || 1) >= 2);
    ensureFlag('geyserJets', (s.upgrades.suit || 1) >= 2);
    ensureFlag('telephoto', (s.upgrades.science || 1) >= 2);
    ensureFlag('sweeper', (s.upgrades.science || 1) >= 2);
    return changed;
  }

  function ensureMigrated(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (!s) return false;
    let changed = false;

    if (!s.upgrades || typeof s.upgrades !== 'object') {
      s.upgrades = { ship: 1, rover: 1, suit: 1, science: 1, drone: 1 };
      changed = true;
    }
    for (const p of UPGRADE_PILLARS) {
      const cur = _clampTier(s.upgrades[p.id]);
      if (s.upgrades[p.id] !== cur) { s.upgrades[p.id] = cur; changed = true; }
    }

    if (!s.cores || typeof s.cores !== 'object') {
      s.cores = { ship: 'apex', rover: 'drifter', suit: 'glider' };
      changed = true;
    } else {
      if (!s.cores.ship) { s.cores.ship = 'apex'; changed = true; }
      if (!s.cores.rover) { s.cores.rover = 'drifter'; changed = true; }
      if (!s.cores.suit) { s.cores.suit = 'glider'; changed = true; }
    }

    if (!s.unlockedCores || typeof s.unlockedCores !== 'object') {
      s.unlockedCores = { ship: ['apex'], rover: ['drifter'], suit: ['glider'] };
      changed = true;
    } else {
      if (!Array.isArray(s.unlockedCores.ship) || !s.unlockedCores.ship.length) { s.unlockedCores.ship = ['apex']; changed = true; }
      if (!Array.isArray(s.unlockedCores.rover) || !s.unlockedCores.rover.length) { s.unlockedCores.rover = ['drifter']; changed = true; }
      if (!Array.isArray(s.unlockedCores.suit) || !s.unlockedCores.suit.length) { s.unlockedCores.suit = ['glider']; changed = true; }
    }

    if (!s.relics || typeof s.relics !== 'object' || Array.isArray(s.relics)) {
      s.relics = {};
      changed = true;
    }
    if (!Array.isArray(s.equippedRelics)) {
      s.equippedRelics = [];
      changed = true;
    }
    if (typeof s.educatorRevealAll !== 'boolean') {
      s.educatorRevealAll = !!s.educatorRevealAll;
      changed = true;
    }

    // Phase 2 & 3 persistent fields: gadgets, relays, specimens, tourProgress
    if (!s.gadgets || typeof s.gadgets !== 'object' || Array.isArray(s.gadgets)) {
      s.gadgets = {};
      changed = true;
    }
    if (!s.relays || typeof s.relays !== 'object' || Array.isArray(s.relays)) {
      s.relays = {};
      changed = true;
    }
    if (!s.specimens || typeof s.specimens !== 'object' || Array.isArray(s.specimens)) {
      const migratedSpec = {};
      if (Array.isArray(s.specimens)) {
        for (const item of s.specimens) {
          if (item && item.bodyId) {
            const k = `${item.bodyId}:${item.kind || 'core'}`;
            migratedSpec[k] = item;
          }
        }
      }
      s.specimens = migratedSpec;
      changed = true;
    }
    if (!s.tourProgress || typeof s.tourProgress !== 'object' || Array.isArray(s.tourProgress)) {
      s.tourProgress = { visited: {}, landmarkWorlds: {}, completedTours: {} };
      changed = true;
    } else {
      if (!s.tourProgress.visited || typeof s.tourProgress.visited !== 'object') { s.tourProgress.visited = {}; changed = true; }
      if (!s.tourProgress.landmarkWorlds || typeof s.tourProgress.landmarkWorlds !== 'object') { s.tourProgress.landmarkWorlds = {}; changed = true; }
      if (!s.tourProgress.completedTours || typeof s.tourProgress.completedTours !== 'object') { s.tourProgress.completedTours = {}; changed = true; }
    }

    // Backfill tour visits & drilled specimens from existing save progress (idempotent)
    const syncVisit = (id, hasLandmark = false) => {
      if (!id || typeof id !== 'string') return;
      if (!s.tourProgress.visited[id]) { s.tourProgress.visited[id] = Date.now(); changed = true; }
      if (hasLandmark && !s.tourProgress.landmarkWorlds[id]) { s.tourProgress.landmarkWorlds[id] = true; changed = true; }
    };
    if (s.worldStamps && typeof s.worldStamps === 'object') {
      for (const [bid, st] of Object.entries(s.worldStamps)) {
        if (st && (st.mini || st.quiz || st.complete)) syncVisit(bid, !!(st.mini || st.complete));
      }
    }
    if (s.scannedLandmarks && typeof s.scannedLandmarks === 'object') {
      for (const [bid, log] of Object.entries(s.scannedLandmarks)) {
        if (log && Object.values(log).some(Boolean)) syncVisit(bid, true);
      }
    }
    if (s.photos && typeof s.photos === 'object') {
      for (const [bid, ok] of Object.entries(s.photos)) if (ok) syncVisit(bid, false);
    }
    if (s.coresDrilled && typeof s.coresDrilled === 'object') {
      for (const [bid, ok] of Object.entries(s.coresDrilled)) {
        if (!ok) continue;
        syncVisit(bid, false);
        const tpl = SPECIMEN_CATALOG[bid];
        const kind = tpl?.kind || 'core';
        const key = `${bid}:${kind}`;
        if (!s.specimens[key]) {
          s.specimens[key] = _buildSpecimenRecord(bid, kind, 'core-drill');
          changed = true;
        }
      }
    }
    if (s.seismicDone && typeof s.seismicDone === 'object') {
      for (const [bid, ok] of Object.entries(s.seismicDone)) if (ok) syncVisit(bid, false);
    }

    // Legacy SAVE.gear -> SAVE.upgrades migration (idempotent)
    const g = s.gear || {};
    if (g.afterburner && s.upgrades.ship < 2) { s.upgrades.ship = 2; changed = true; }
    if (g.turbo && s.upgrades.rover < 2) { s.upgrades.rover = 2; changed = true; }
    if (g.geyserJets && s.upgrades.suit < 2) { s.upgrades.suit = 2; changed = true; }
    if ((g.telephoto || g.sweeper) && s.upgrades.science < 2) { s.upgrades.science = 2; changed = true; }

    // Keep legacy SAVE.gear flags synced from SAVE.upgrades
    if (_syncLegacyGearFromUpgrades(s)) changed = true;

    // Retroactive XP computation for pre-v11 saves that already have discoveries (runs once per save)
    const rawXp = Number(s.xp);
    if (!Number.isFinite(rawXp) || rawXp < 0) {
      s.xp = 0;
      changed = true;
    }
    if (!s._v11Migrated) {
      if (s.xp === 0) {
        const retro = _computeRetroactiveXP(s);
        if (retro > 0) {
          s.xp = retro;
          changed = true;
        }
      }
      s._v11Migrated = true;
    }
    const computedLv = _levelForXP(s.xp);
    if (s.rankLevel !== computedLv) {
      s.rankLevel = computedLv;
      changed = true;
    }

    // Auto-unlock level-earned Field Gadgets (Lv 4, 8, 12)
    for (let i = 0; i < FIELD_GADGETS.length; i++) {
      const gDef = FIELD_GADGETS[i];
      if (computedLv >= gDef.unlockLevel && !s.gadgets[gDef.id]) {
        s.gadgets[gDef.id] = true;
        changed = true;
      }
    }

    if (changed && !overrideSave && typeof persistSave === 'function') {
      persistSave();
    }
    return changed;
  }

  function _worldDisplayName(bodyId) {
    if (!bodyId) return 'Unknown World';
    try {
      if (typeof getBodyMeta === 'function') {
        const m = getBodyMeta(bodyId);
        if (m && m.name) return m.name;
      }
    } catch {}
    return String(bodyId).charAt(0).toUpperCase() + String(bodyId).slice(1);
  }

  function _buildSpecimenRecord(bodyId, kind = 'core', source = 'field') {
    const bid = String(bodyId || 'mars').toLowerCase();
    const tpl = SPECIMEN_CATALOG[bid];
    const worldName = _worldDisplayName(bid);
    const normKind = String(kind || tpl?.kind || 'core').toLowerCase();
    let strataNote = '';
    try {
      if (typeof WORLD_STRATA !== 'undefined' && WORLD_STRATA && WORLD_STRATA[bid]) {
        const layers = WORLD_STRATA[bid];
        strataNote = `${layers[0][0]} over ${layers[layers.length - 1][0]}.`;
      }
    } catch {}
    const kindLabels = {
      ice:     { suffix: 'Cryo-Ice Shard',     mineral: 'Crystalline Cryo-Ice',  color: '#d8f2ff', accent: '#38bdf8', glow: '#7ef6ff' },
      lava:    { suffix: 'Volcanic Magma Core', mineral: 'Silicate Basalt-Sulfur', color: '#e67e22', accent: '#ffd24a', glow: '#ff6b35' },
      methane: { suffix: 'Hydrocarbon Sample',  mineral: 'Tholin-Methane Matrix', color: '#d4943e', accent: '#60a5fa', glow: '#ffb84d' },
      basalt:  { suffix: 'Basalt Core Sample',  mineral: 'Iron-Rich Basalt',      color: '#b85c38', accent: '#6ee7ff', glow: '#ff925c' },
      mineral: { suffix: 'Evaporite Crystal',   mineral: 'Carbonate Salt Crystal', color: '#e2f2f8', accent: '#5ae6a8', glow: '#7ef6ff' },
      rock:    { suffix: 'Regolith Rock Core',  mineral: 'Silicate Breccia',      color: '#a8b0bc', accent: '#ffd24a', glow: '#cbd5e1' },
      core:    { suffix: 'Stratigraphy Core',   mineral: 'Planetary Crust Core',  color: '#9fb4cc', accent: '#6ee7ff', glow: '#7ef6ff' }
    };
    const kl = kindLabels[normKind] || kindLabels.core;
    const useTpl = tpl && (normKind === 'core' || normKind === tpl.kind || normKind === 'landmark');
    return {
      id: `${bid}:${useTpl ? tpl.kind : normKind}`,
      bodyId: bid,
      worldName,
      kind: useTpl ? tpl.kind : normKind,
      name: useTpl ? tpl.name : `${worldName} ${kl.suffix}`,
      mineral: useTpl ? tpl.mineral : kl.mineral,
      color: useTpl ? tpl.color : kl.color,
      accent: useTpl ? tpl.accent : kl.accent,
      glow: useTpl ? tpl.glow : kl.glow,
      scienceNote: useTpl ? tpl.note : (strataNote || `Collected during surface field expedition on ${worldName}.`),
      source,
      collectedAt: Date.now()
    };
  }

  function _syncLiveHardwareVisuals() {
    const tiers = getUpgradeTiers();
    try {
      if (typeof window !== 'undefined' && typeof window.applyUpgradeVisuals === 'function') {
        if (typeof ship !== 'undefined' && ship) window.applyUpgradeVisuals(ship, tiers);
        if (typeof astronaut !== 'undefined' && astronaut) window.applyUpgradeVisuals(astronaut, tiers);
        if (window.__hangarRover) window.applyUpgradeVisuals(window.__hangarRover, tiers);
        if (typeof surface !== 'undefined' && surface) {
          if (surface.astronaut) window.applyUpgradeVisuals(surface.astronaut, tiers);
          if (surface.rover?.model) window.applyUpgradeVisuals(surface.rover.model, tiers);
        }
      } else {
        if (typeof ship !== 'undefined' && ship) ship.applyUpgradeVisuals?.(tiers);
        if (typeof astronaut !== 'undefined' && astronaut) astronaut.applyUpgradeVisuals?.(tiers);
        if (typeof window !== 'undefined' && window.__hangarRover) window.__hangarRover.applyUpgrades?.(tiers.rover);
        if (typeof surface !== 'undefined' && surface?.astronaut) surface.astronaut.applyUpgradeVisuals?.(tiers);
      }
      if (typeof surface !== 'undefined' && surface && surface.active) {
        const relayMul = relayScanMultiplier(surface.bodyId);
        surface.magnetR = Math.round(tuning().surfMagnet * relayMul * 10) / 10;
        surface._renderToolBar?.();
      }
    } catch {}
  }

  // Unified hardware tier accessor returning { thrust, warp, scanner, suit, rover } (each 1..4)
  function getUpgradeTiers(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (!s) return { thrust: 1, warp: 1, scanner: 1, suit: 1, rover: 1 };
    if (!s.upgrades || typeof s.upgrades !== 'object') ensureMigrated(s);
    const u = s.upgrades || {};
    const shipT = _clampTier(u.ship ?? 1);
    const sciT = _clampTier(u.science ?? 1);
    return {
      thrust:  _clampTier(u.thrust  ?? shipT),
      warp:    _clampTier(u.warp    ?? shipT),
      scanner: _clampTier(u.scanner ?? sciT),
      suit:    _clampTier(u.suit    ?? 1),
      rover:   _clampTier(u.rover   ?? 1)
    };
  }

  // --- Phase 2: Field Gadgets API ------------------------------------------
  function hasGadget(id, overrideSave = null) {
    const def = GADGET_MAP[id];
    if (!def) return false;
    const s = _saveRef(overrideSave);
    if (!s) return false;
    if (!s.gadgets || typeof s.gadgets !== 'object') ensureMigrated(s);
    if (s.gadgets?.[id]) return true;
    const lv = _levelForXP(s.xp || 0);
    return lv >= def.unlockLevel;
  }

  function getGadgets(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (s && (!s.gadgets || typeof s.gadgets !== 'object')) ensureMigrated(s);
    const bal = Number(s?.crystals) || 0;
    const lv = _levelForXP(s?.xp || 0);
    return FIELD_GADGETS.map(g => {
      const purchased = !!(s?.gadgets?.[g.id]);
      const unlockedByLevel = lv >= g.unlockLevel;
      const owned = purchased || unlockedByLevel;
      return {
        ...g,
        owned,
        purchased,
        unlockedByLevel,
        canAfford: !owned && bal >= g.cost
      };
    });
  }

  function buyGadget(id, opts = {}) {
    const def = GADGET_MAP[id];
    const s = _saveRef();
    if (!s || !def) return { ok: false, reason: 'invalid_gadget' };
    ensureMigrated(s);
    if (hasGadget(id, s)) {
      s.gadgets[id] = true;
      return { ok: true, alreadyOwned: true, gadget: def, cost: 0 };
    }
    const free = !!opts.free;
    const bal = Number(s.crystals) || 0;
    if (!free && bal < def.cost) {
      return { ok: false, reason: 'insufficient_crystals', cost: def.cost, balance: bal, gadget: def };
    }
    if (!free) s.crystals = bal - def.cost;
    s.gadgets[id] = true;
    if (typeof persistSave === 'function') persistSave();
    _syncLiveHardwareVisuals();
    _syncCurrencyAndPipUI();
    try {
      if (typeof audio !== 'undefined' && audio) {
        if (typeof audio.upgradeInstall === 'function') audio.upgradeInstall('science', 3);
        else audio.triumph?.();
      }
    } catch {}
    _dispatch('sso:gadget-unlocked', { id, gadget: def, free });
    _dispatch('sso:upgrade-changed', { pillarId: 'gadget', gadgetId: id, gadget: def, tiers: getUpgradeTiers(s) });
    return { ok: true, gadget: def, cost: free ? 0 : def.cost };
  }

  function unlockAllGadgets() {
    const s = _saveRef();
    if (!s) return [];
    ensureMigrated(s);
    const unlocked = [];
    for (const g of FIELD_GADGETS) {
      if (!s.gadgets[g.id]) {
        s.gadgets[g.id] = true;
        unlocked.push(g.id);
      }
    }
    if (typeof persistSave === 'function') persistSave();
    _syncLiveHardwareVisuals();
    _syncCurrencyAndPipUI();
    _dispatch('sso:upgrade-changed', { pillarId: 'gadget', unlocked, tiers: getUpgradeTiers(s) });
    return unlocked;
  }

  // --- Phase 2: Orbital Relay State & Boost --------------------------------
  function hasRelay(bodyId, overrideSave = null) {
    if (!bodyId) return false;
    const s = _saveRef(overrideSave);
    return !!(s && s.relays && s.relays[String(bodyId).toLowerCase()]);
  }

  function relayScanMultiplier(bodyId, overrideSave = null) {
    return hasRelay(bodyId, overrideSave) ? 1.35 : 1.0;
  }

  function deployRelay(bodyId) {
    const bid = String(bodyId || '').toLowerCase();
    const s = _saveRef();
    if (!s || !bid) return { ok: false, reason: 'invalid_world' };
    ensureMigrated(s);
    if (s.relays[bid]) return { ok: false, reason: 'already_deployed', bodyId: bid };
    s.relays[bid] = { deployedAt: Date.now(), scanBoost: 1.35 };
    if (typeof persistSave === 'function') persistSave();
    const worldName = _worldDisplayName(bid);
    awardXP(25, `Orbital Relay: ${worldName}`);
    recordTourVisit(bid);
    try {
      if (typeof CosmicJournal !== 'undefined' && typeof CosmicJournal.record === 'function') {
        CosmicJournal.record({
          kind: 'outpost',
          id: `relay_${bid}`,
          worldId: bid,
          title: `Orbital Relay · ${worldName}`,
          subtitle: `Micro-satellite beacon entered low orbit (+35% permanent scan range & +25 XP).`
        });
      }
    } catch {}
    _syncLiveHardwareVisuals();
    _dispatch('sso:relay-deployed', { bodyId: bid, worldName, scanBoost: 1.35 });
    return { ok: true, bodyId: bid, worldName, scanBoost: 1.35, xp: 25 };
  }

  // --- Phase 3: Specimens & Per-World Survey Mastery -----------------------
  function collectSpecimen(bodyId, kind = 'core', source = 'field') {
    const bid = String(bodyId || '').toLowerCase();
    const s = _saveRef();
    if (!s || !bid) return { ok: false, reason: 'invalid_world' };
    ensureMigrated(s);
    const rec = _buildSpecimenRecord(bid, kind, source);
    const existed = !!s.specimens[rec.id];
    if (!existed) {
      s.specimens[rec.id] = rec;
      if (typeof persistSave === 'function') persistSave();
      _dispatch('sso:specimen-collected', { bodyId: bid, specimen: rec, total: Object.keys(s.specimens).length });
    }
    return { ok: true, isNew: !existed, specimen: s.specimens[rec.id] };
  }

  function getSpecimens(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (!s) return [];
    if (!s.specimens || typeof s.specimens !== 'object') ensureMigrated(s);
    return Object.values(s.specimens || {})
      .filter(x => x && x.bodyId)
      .sort((a, b) => (Number(b.collectedAt) || 0) - (Number(a.collectedAt) || 0));
  }

  function getWorldMastery(bodyId, overrideSave = null) {
    const bid = String(bodyId || '').toLowerCase();
    const s = _saveRef(overrideSave);
    const worldName = _worldDisplayName(bid);
    const custom = WORLD_MASTERY_TITLES[bid] || { title: `${worldName} Master Surveyor`, emblem: '✦🪐' };
    if (!s || !bid) {
      return { bodyId: bid, worldName, pct: 0, mastered: false, title: custom.title, emblem: custom.emblem };
    }
    if (!s.tourProgress) ensureMigrated(s);
    const specFeatures = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS?.[bid]?.features) || [];
    const totalLm = specFeatures.length || 3;
    const lmLog = s.scannedLandmarks?.[bid] || {};
    let doneLm = 0;
    if (specFeatures.length) {
      for (const f of specFeatures) {
        if (lmLog[f.id] || lmLog[f.name]) doneLm++;
      }
    } else {
      doneLm = Math.min(totalLm, Object.values(lmLog).filter(Boolean).length);
    }
    const stamp = s.worldStamps?.[bid] || {};
    const quizDone = !!(stamp.quiz || stamp.complete);
    const drilled = !!(s.coresDrilled?.[bid]);
    const seismic = !!(s.seismicDone?.[bid]);
    const relayDeployed = !!(s.relays?.[bid]);
    const hasSpec = Object.values(s.specimens || {}).some(sp => sp && sp.bodyId === bid);
    const visited = !!(s.tourProgress?.visited?.[bid] || doneLm > 0 || quizDone || drilled || seismic || relayDeployed);

    // Weighted mastery: Landmarks 60%, Mission/Quiz 20%, Field Survey (drill/seismic/relay/specimen) 20%
    const lmScore = (Math.min(doneLm, totalLm) / Math.max(1, totalLm)) * 60;
    const quizScore = quizDone ? 20 : 0;
    const fieldOps = (drilled ? 1 : 0) + (seismic ? 1 : 0) + (relayDeployed ? 1 : 0) + (hasSpec ? 1 : 0);
    const fieldScore = fieldOps >= 2 ? 20 : fieldOps === 1 ? 14 : (visited ? 5 : 0);
    let pct = Math.min(100, Math.round(lmScore + quizScore + fieldScore));
    if (stamp.complete && (drilled || seismic || hasSpec || relayDeployed || doneLm >= totalLm)) {
      pct = 100;
    }
    const mastered = pct >= 100;
    return {
      bodyId: bid,
      worldName,
      pct,
      mastered,
      title: custom.title,
      emblem: custom.emblem,
      landmarksDone: doneLm,
      landmarksTotal: totalLm,
      quizDone,
      drilled,
      seismic,
      relayDeployed,
      hasSpecimen: hasSpec,
      visited
    };
  }

  // --- Phase 3: Grand Tour Contracts API -----------------------------------
  function _isTourStopDone(tour, bodyId, s) {
    if (!s || !tour || !bodyId) return false;
    const tp = s.tourProgress || {};
    if (tour.mode === 'landmark') {
      if (tp.landmarkWorlds?.[bodyId]) return true;
      const lm = s.scannedLandmarks?.[bodyId];
      if (lm && Object.values(lm).some(Boolean)) return true;
      if (s.worldStamps?.[bodyId]?.mini || s.worldStamps?.[bodyId]?.complete) return true;
      return false;
    }
    return !!(
      tp.visited?.[bodyId]
      || s.worldStamps?.[bodyId]?.mini
      || s.worldStamps?.[bodyId]?.quiz
      || s.worldStamps?.[bodyId]?.complete
      || (s.scannedLandmarks?.[bodyId] && Object.values(s.scannedLandmarks[bodyId]).some(Boolean))
      || s.coresDrilled?.[bodyId]
      || s.seismicDone?.[bodyId]
      || s.relays?.[bodyId]
      || s.photos?.[bodyId]
    );
  }

  function getGrandTours(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (s && !s.tourProgress) ensureMigrated(s);
    return GRAND_TOURS.map(t => {
      const stops = t.stops.map(bid => ({
        bodyId: bid,
        name: _worldDisplayName(bid),
        done: _isTourStopDone(t, bid, s)
      }));
      const doneCount = stops.filter(x => x.done).length;
      const totalCount = stops.length;
      const pct = Math.round((doneCount / Math.max(1, totalCount)) * 100);
      const compRec = s?.tourProgress?.completedTours?.[t.id] || null;
      const completed = !!compRec || doneCount >= totalCount;
      const nextObj = stops.find(x => !x.done) || stops[0];
      return {
        ...t,
        stops,
        doneCount,
        totalCount,
        pct,
        completed,
        completedAt: compRec?.completedAt || null,
        nextStop: nextObj?.bodyId || t.stops[0],
        nextStopName: nextObj?.name || _worldDisplayName(t.stops[0])
      };
    });
  }

  function recordTourVisit(bodyId, opts = {}) {
    const bid = String(bodyId || '').toLowerCase();
    const s = _saveRef();
    if (!s || !bid) return { ok: false, newlyCompleted: [], tours: getGrandTours(s) };
    ensureMigrated(s);
    const tp = s.tourProgress;
    let changed = false;
    if (!tp.visited[bid]) {
      tp.visited[bid] = Date.now();
      changed = true;
    }
    const hasLm = !!opts.landmark || !!(s.scannedLandmarks?.[bid] && Object.values(s.scannedLandmarks[bid]).some(Boolean));
    if (hasLm && !tp.landmarkWorlds[bid]) {
      tp.landmarkWorlds[bid] = true;
      changed = true;
    }

    const newlyCompleted = [];
    for (const tour of GRAND_TOURS) {
      if (tp.completedTours[tour.id]) continue;
      const allDone = tour.stops.every(st => _isTourStopDone(tour, st, s));
      if (allDone) {
        tp.completedTours[tour.id] = { completedAt: Date.now(), trophy: tour.trophy };
        s.crystals = (Number(s.crystals) || 0) + (tour.rewardCrystals || 60);
        changed = true;
        newlyCompleted.push(tour);
        try {
          if (typeof audio !== 'undefined') audio?.triumph?.();
          if (typeof showBanner === 'function') {
            showBanner(`${tour.trophy.icon} <b>Grand Tour Complete: ${tour.title}!</b> +${tour.rewardCrystals} ◆ · +${tour.rewardXP} XP · Trophy archived at Orbital Station!`, 5.2);
          }
          if (typeof CosmicJournal !== 'undefined' && typeof CosmicJournal.record === 'function') {
            CosmicJournal.record({
              kind: 'milestone',
              id: `tour_${tour.id}`,
              worldId: bid,
              title: `Grand Tour · ${tour.title}`,
              subtitle: `Awarded ${tour.trophy.name} (+${tour.rewardCrystals} ◆, +${tour.rewardXP} XP).`
            });
          }
        } catch {}
        awardXP(tour.rewardXP || 180, `Grand Tour: ${tour.title}`);
        _dispatch('sso:grand-tour-completed', { tour, trophy: tour.trophy, bodyId: bid });
      }
    }

    if (changed) {
      if (typeof persistSave === 'function') persistSave();
      _syncCurrencyAndPipUI();
    }
    return { ok: true, bodyId: bid, newlyCompleted, tours: getGrandTours(s) };
  }

  function getPillar(pillarId) {
    return PILLAR_MAP[pillarId] || null;
  }

  function getTier(pillarId) {
    const s = _saveRef();
    if (!s) return 1;
    if (!s.upgrades || typeof s.upgrades[pillarId] !== 'number') ensureMigrated(s);
    return _clampTier(s.upgrades?.[pillarId] ?? 1);
  }

  function getTierDef(pillarId, tier) {
    const pillar = PILLAR_MAP[pillarId];
    if (!pillar) return null;
    const t = tier === undefined || tier === null ? getTier(pillarId) : _clampTier(tier);
    return pillar.tiers[t - 1] || null;
  }

  function getNextTierDef(pillarId) {
    const pillar = PILLAR_MAP[pillarId];
    if (!pillar) return null;
    const cur = getTier(pillarId);
    if (cur >= 4) return null;
    return pillar.tiers[cur] || null;
  }

  function canAffordUpgrade(pillarId) {
    const s = _saveRef();
    if (!s) return false;
    const next = getNextTierDef(pillarId);
    if (!next) return false;
    return (Number(s.crystals) || 0) >= next.cost;
  }

  function hasAnyAffordableUpgrade() {
    for (let i = 0; i < UPGRADE_PILLARS.length; i++) {
      if (canAffordUpgrade(UPGRADE_PILLARS[i].id)) return true;
    }
    return false;
  }

  function _syncCurrencyAndPipUI() {
    const s = _saveRef();
    if (!s || typeof document === 'undefined') return;
    const cr = String(s.crystals || 0);
    const st = String(s.stars || 0);
    const setById = (id, val) => {
      const el = document.getElementById(id);
      if (el && el.textContent !== val) el.textContent = val;
    };
    setById('crystal-count', cr);
    setById('hangar-crystals', cr);
    setById('stat-crystals', cr);
    setById('star-count', st);
    setById('stat-stars', st);

    const canBuy = hasAnyAffordableUpgrade();
    const gearBtn = document.getElementById('btn-hud-gear');
    if (gearBtn) gearBtn.classList.toggle('has-upgrade', canBuy);
    const homeHangarBtn = document.getElementById('btn-hangar');
    if (homeHangarBtn) homeHangarBtn.classList.toggle('has-upgrade', canBuy);

    if (typeof updateHudReadouts === 'function') {
      try { updateHudReadouts(); } catch {}
    }
  }

  function _dispatch(name, detail) {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch {}
    }
  }

  function purchaseUpgrade(pillarId) {
    const s = _saveRef();
    const pillar = PILLAR_MAP[pillarId];
    if (!s || !pillar) return { ok: false, reason: 'invalid_pillar' };
    ensureMigrated(s);
    const cur = getTier(pillarId);
    if (cur >= 4) return { ok: false, reason: 'max_tier', tier: cur, pillar };
    const next = pillar.tiers[cur];
    if (!next) return { ok: false, reason: 'max_tier', tier: cur, pillar };
    const bal = Number(s.crystals) || 0;
    if (bal < next.cost) {
      return { ok: false, reason: 'insufficient_crystals', tier: cur, cost: next.cost, balance: bal, pillar };
    }

    s.crystals = bal - next.cost;
    s.upgrades[pillarId] = next.tier;
    _syncLegacyGearFromUpgrades(s);
    if (typeof persistSave === 'function') persistSave();

    // Live hardware sync (3D visuals & surface magnet)
    try {
      if (typeof ship !== 'undefined' && ship && typeof ship.build === 'function' && (pillarId === 'ship' || pillarId === 'science')) {
        ship.build(s.look);
      }
      _syncLiveHardwareVisuals();
    } catch {}

    try {
      if (typeof audio !== 'undefined' && audio) {
        if (typeof audio.upgradeInstall === 'function') audio.upgradeInstall(pillarId, next.tier);
        else audio.triumph?.();
      }
    } catch {}

    _syncCurrencyAndPipUI();
    _dispatch('sso:upgrade-changed', { pillarId, tier: next.tier, pillar, def: next, cost: next.cost });
    return { ok: true, tier: next.tier, pillar, def: next, cost: next.cost };
  }

  function getLevelInfo(overrideSave = null) {
    const s = _saveRef(overrideSave);
    if (s && typeof s.xp !== 'number') ensureMigrated(s);
    const xp = Math.max(0, Math.floor(Number(s?.xp) || 0));
    const level = _levelForXP(xp);
    const curLevelXp = LEVEL_THRESHOLDS[level];
    const isMax = level >= MAX_LEVEL;
    const nextLevelXp = isMax ? curLevelXp : LEVEL_THRESHOLDS[level + 1];
    const span = Math.max(1, nextLevelXp - curLevelXp);
    const pct = isMax ? 1 : Math.max(0, Math.min(1, (xp - curLevelXp) / span));
    const rank = rankForLevel(level);
    return {
      level,
      xp,
      curLevelXp,
      nextLevelXp,
      xpInLevel: xp - curLevelXp,
      xpNeeded: isMax ? 0 : (nextLevelXp - curLevelXp),
      pct,
      rank,
      isMax
    };
  }

  // Sleek transient non-blocking level-up toast (#v11-levelup-toast)
  let _toastTimer = 0;
  function _ensureToastStyle() {
    if (typeof document === 'undefined' || document.getElementById('v11-levelup-style')) return;
    const st = document.createElement('style');
    st.id = 'v11-levelup-style';
    st.textContent = `
#v11-levelup-toast{position:fixed;left:50%;top:calc(112px + var(--safe-t,0px));transform:translate(-50%,-10px) scale(.96);z-index:72;
  display:flex;align-items:center;gap:10px;padding:9px 16px;border-radius:999px;pointer-events:none;opacity:0;
  background:linear-gradient(135deg,rgba(10,22,46,.94),rgba(6,14,32,.96));
  border:1px solid rgba(255,210,74,.62);color:#f2f9ff;
  box-shadow:0 12px 34px rgba(0,0,0,.55),0 0 24px rgba(110,231,255,.26);
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
  font:600 13px/1.2 Fredoka,system-ui,-apple-system,sans-serif;
  transition:opacity .26s ease,transform .32s cubic-bezier(.2,.9,.3,1.2)}
#v11-levelup-toast.show{opacity:1;transform:translate(-50%,0) scale(1)}
#v11-levelup-toast .lu-ico{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle,rgba(255,214,102,.32),rgba(110,231,255,.12));
  border:1px solid var(--lu-col,#ffd24a);color:var(--lu-col,#ffd24a);font-size:15px}
#v11-levelup-toast .lu-meta{display:flex;flex-direction:column;gap:1px}
#v11-levelup-toast .lu-k{font:700 10px/1 ui-monospace,SFMono-Regular,monospace;letter-spacing:.9px;text-transform:uppercase;color:var(--lu-col,#ffd24a)}
#v11-levelup-toast .lu-v{font-size:13.5px;font-weight:700;color:#fff;white-space:nowrap}
#v11-levelup-toast .lu-v em{font-style:normal;color:#9fd8ff;font-weight:600;margin-left:6px;font-size:12px}
body.reduced-motion #v11-levelup-toast{transition:opacity .15s ease;transform:translate(-50%,0) scale(1)}
@media (prefers-reduced-motion:reduce){#v11-levelup-toast{transition:opacity .15s ease;transform:translate(-50%,0) scale(1)}}
`;
    document.head.appendChild(st);
  }

  function _showLevelUpToast(info, rankChanged) {
    if (typeof document === 'undefined' || !document.body) return;
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    if (ec?.bannerFreq === 'off') return;
    if (typeof PowersOfTen !== 'undefined' && PowersOfTen?.active) return;
    if (typeof CameraDirector !== 'undefined' && CameraDirector?.busy) return;
    _ensureToastStyle();
    let el = document.getElementById('v11-levelup-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v11-levelup-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    const r = info.rank;
    el.style.setProperty('--lu-col', r.color || '#ffd24a');
    // Dynamically sit cleanly below #banner (and #compass) so zero overlap ever occurs on Desktop or iPad!
    let topPx = 152;
    try {
      const bn = document.getElementById('banner');
      if (bn && !bn.classList.contains('hidden')) {
        const br = bn.getBoundingClientRect();
        if (br.height > 0 && br.bottom > 0) topPx = Math.max(topPx, Math.ceil(br.bottom + 14));
      }
      const cmp = document.getElementById('compass');
      if (cmp && !cmp.classList.contains('hidden')) {
        const cr = cmp.getBoundingClientRect();
        if (cr.height > 0 && cr.bottom > 0) topPx = Math.max(topPx, Math.ceil(cr.bottom + 54));
      }
    } catch {}
    el.style.top = `${topPx}px`;
    el.innerHTML =
      `<span class="lu-ico" aria-hidden="true">${r.icon}</span>` +
      `<span class="lu-meta">` +
        `<span class="lu-k">${rankChanged ? 'NEW EXPLORER RANK' : 'LEVEL UP'} · LV ${info.level}</span>` +
        `<span class="lu-v">${r.name}${info.isMax ? '<em>MAX RANK</em>' : ''}</span>` +
      `</span>`;
    clearTimeout(_toastTimer);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    _toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3800);
  }

  function awardXP(amount, reason = '') {
    const s = _saveRef();
    const delta = Math.round(Number(amount) || 0);
    if (!s || delta <= 0) {
      const info = getLevelInfo(s);
      return { xp: info.xp, prevLevel: info.level, level: info.level, leveledUp: false, info };
    }
    ensureMigrated(s);
    const prev = getLevelInfo(s);
    s.xp = Math.max(0, Math.round((Number(s.xp) || 0) + delta));
    const next = getLevelInfo(s);
    s.rankLevel = next.level;
    if (typeof persistSave === 'function') persistSave();

    const leveledUp = next.level > prev.level;
    const rankChanged = next.rank.id !== prev.rank.id;
    const newlyUnlockedGadgets = [];
    for (let i = 0; i < FIELD_GADGETS.length; i++) {
      const gDef = FIELD_GADGETS[i];
      if (next.level >= gDef.unlockLevel && !s.gadgets?.[gDef.id]) {
        s.gadgets = s.gadgets || {};
        s.gadgets[gDef.id] = true;
        newlyUnlockedGadgets.push(gDef);
      }
    }
    if (newlyUnlockedGadgets.length) {
      if (typeof persistSave === 'function') persistSave();
      _syncLiveHardwareVisuals();
      for (const gDef of newlyUnlockedGadgets) {
        _dispatch('sso:gadget-unlocked', { id: gDef.id, gadget: gDef, byLevel: next.level });
        try {
          if (typeof showBanner === 'function') {
            showBanner(`${gDef.icon} <b>Field Gadget Unlocked (Lv.${next.level}): ${gDef.name}!</b>`, 4.2);
          }
        } catch {}
      }
    }
    _dispatch('sso:xp-changed', { amount: delta, reason, prev, next, leveledUp, rankChanged, newlyUnlockedGadgets });

    if (leveledUp) {
      try { audio?.levelUp?.(next.level); } catch {}
      _showLevelUpToast(next, rankChanged);
      _dispatch('sso:level-up', { level: next.level, prevLevel: prev.level, rank: next.rank, prevRank: prev.rank, rankChanged, reason });
    }
    return { xp: s.xp, prevLevel: prev.level, level: next.level, leveledUp, rankChanged, info: next };
  }

  // Unified RPG feel & capability bag — always compose BASE * RPG * EngineConfig.v[param]
  function tuning() {
    const shipTier = getTier('ship');
    const roverTier = getTier('rover');
    const suitTier = getTier('suit');
    const scienceTier = getTier('science');
    const droneTier = getTier('drone');

    const baseSpaceMagnet = [0, 13, 24, 28, 34][scienceTier];
    const baseShardMagnet = [0, 3.4, 7.0, 8.5, 10.5][scienceTier];
    const escortMagMul = droneTier >= 4 ? 1.5 : 1.0;

    return {
      shipTier,
      roverTier,
      suitTier,
      scienceTier,
      droneTier,

      // Ship Propulsion & Slipstream
      boostMul: [0, 2.25, 2.70, 2.95, 3.20][shipTier],
      boostDur: [0, 0.80, 1.10, 1.22, 1.35][shipTier],
      boostCD: [0, 0.55, 0.45, 0.40, 0.34][shipTier],
      capDrainMul: [0, 1.00, 0.73, 0.65, 0.58][shipTier],
      capRegenMul: [0, 1.00, 1.46, 1.65, 1.85][shipTier],
      overdriveDelay: [0, 0.70, 0.45, 0.40, 0.35][shipTier],
      vectorSnap: shipTier >= 2,
      slipstreamRefill: shipTier >= 3,
      oberthFreeOverdriveDur: shipTier >= 3 ? 3.5 : 0,
      warpSpoolMul: shipTier >= 4 ? 0.55 : 1.0,
      warpExitCarry: shipTier >= 4 ? 2.5 : 0,
      hyperCruise: shipTier >= 4,

      // Hover-Rover Repulsor Rig
      roverTopMul: [0, 1.00, 1.35, 1.45, 1.55][roverTier],
      roverAccelMul: [0, 1.00, 1.30, 1.38, 1.48][roverTier],
      roverBoostMul: [0, 1.35, 1.65, 1.75, 1.90][roverTier],
      roverDualDrift: roverTier >= 2,
      roverMidAirHop: roverTier >= 3,
      roverSlopeCarve: roverTier >= 3,
      roverGraviton: roverTier >= 4,

      // EVA Exo-Suit & PLSS Jetpack
      jetLift: [0, 6.2, 8.2, 8.8, 9.5][suitTier],
      jetGlideMul: [0, 1.00, 1.35, 1.42, 1.50][suitTier],
      updraftMul: [0, 1.00, 1.40, 1.45, 1.50][suitTier],
      wingGlider: suitTier >= 3 || hasGadget('jet_glider'),
      jetGliderGadget: hasGadget('jet_glider'),
      subsurfaceRadar: hasGadget('subsurface_radar'),
      orbitalRelay: hasGadget('orbital_relay'),
      reboundHop: suitTier >= 3,
      hoverCushion: suitTier >= 4,
      airDash: suitTier >= 4,

      // Deep-Space Science & Resonance Array
      scopeRange: [0, 1.0, 1.8, 2.2, 3.2][scienceTier],
      scopeSpeed: [0, 1.0, 1.67, 2.0, 2.5][scienceTier],
      scopeHold: [0, 1.0, 0.60, 0.50, 0.40][scienceTier],
      visorSpeedMul: [0, 1.0, 1.4, 1.65, 2.0][scienceTier],
      spaceMagnet: Math.round(baseSpaceMagnet * escortMagMul * 10) / 10,
      shardMagnet: Math.round(baseShardMagnet * escortMagMul * 10) / 10,
      surfMagnet: [0, 4.2, 8.5, 10.5, 12.5][scienceTier],
      dscanCdMul: [0, 1.00, 0.85, 0.5833, 0.45][scienceTier],
      seismicVein: scienceTier >= 3,
      dualCoreDrill: scienceTier >= 4,

      // Companion Drone & Outpost Network
      droneRangeMul: [0, 1.00, 1.45, 1.75, 2.10][droneTier],
      droneSpeedMul: [0, 1.00, 1.30, 1.45, 1.65][droneTier],
      droneAutoHighlight: droneTier >= 2,
      droneMagnet: [0, 0, 10, 22, 26][droneTier],
      outpostSolarCap: droneTier >= 3 ? 80 : 40,
      spaceEscort: droneTier >= 4,
      orbitalScoopBonus: droneTier >= 4 ? 1.5 : 1.0
    };
  }

  function grantSandboxCurrency({ crystals = 0, stars = 0, xp = 0 } = {}) {
    const s = _saveRef();
    if (!s) return { crystals: 0, stars: 0, xp: 0, level: 1, rank: RANKS[0] };
    ensureMigrated(s);
    const dCr = Number.isFinite(Number(crystals)) ? Math.round(Number(crystals)) : 0;
    const dSt = Number.isFinite(Number(stars)) ? Math.round(Number(stars)) : 0;
    const dXp = Number.isFinite(Number(xp)) ? Math.round(Number(xp)) : 0;

    if (dCr !== 0) s.crystals = Math.max(0, (Number(s.crystals) || 0) + dCr);
    if (dSt !== 0) s.stars = Math.max(0, (Number(s.stars) || 0) + dSt);
    if (dXp > 0) {
      awardXP(dXp, 'sandbox');
    } else if (dXp < 0) {
      s.xp = Math.max(0, (Number(s.xp) || 0) + dXp);
      s.rankLevel = _levelForXP(s.xp);
    }

    if (typeof persistSave === 'function') persistSave();
    _syncCurrencyAndPipUI();
    if (typeof updateHomeStats === 'function') {
      try { updateHomeStats(); } catch {}
    }

    const levelInfo = getLevelInfo(s);
    const result = {
      crystals: s.crystals,
      stars: s.stars,
      xp: s.xp,
      level: levelInfo.level,
      rank: levelInfo.rank
    };
    _dispatch('sso:currency-granted', { granted: { crystals: dCr, stars: dSt, xp: dXp }, ...result, levelInfo });
    return result;
  }

  const api = {
    UPGRADE_PILLARS,
    RANKS,
    FIELD_GADGETS,
    GRAND_TOURS,
    SPECIMEN_CATALOG,
    WORLD_MASTERY_TITLES,
    xpForLevel,
    cumulativeXpForLevel,
    getPillar,
    ensureMigrated,
    getTier,
    getTierDef,
    getNextTierDef,
    getUpgradeTiers,
    canAffordUpgrade,
    purchaseUpgrade,
    hasAnyAffordableUpgrade,
    getLevelInfo,
    awardXP,
    tuning,
    grantSandboxCurrency,
    // Phase 2 Field Gadgets & Orbital Relay API
    getGadgets,
    hasGadget,
    buyGadget,
    unlockAllGadgets,
    hasRelay,
    relayScanMultiplier,
    deployRelay,
    // Phase 3 Grand Tours, Specimens & Per-World Mastery API
    getGrandTours,
    recordTourVisit,
    collectSpecimen,
    getSpecimens,
    getWorldMastery
  };

  // Run idempotent migration immediately at module load if SAVE already exists
  try {
    if (typeof SAVE !== 'undefined' && SAVE) ensureMigrated(SAVE);
  } catch {}

  // Automatic event bridges: Grand Tour visit tracking, auto-specimen collection & Hangar Field Gadget cards
  if (typeof window !== 'undefined' && !window.__v12ProgressionHooksInstalled) {
    window.__v12ProgressionHooksInstalled = true;

    window.addEventListener('sso:feature-discovered', e => {
      const d = e?.detail || {};
      const bid = d.bodyId || (typeof surface !== 'undefined' && surface?.active ? surface.bodyId : null);
      if (!bid) return;
      recordTourVisit(bid, { landmark: true });
      const kindMap = { volcano: 'lava', icedome: 'ice', heartglacier: 'ice', saltcrater: 'mineral', lake: 'methane' };
      const k = kindMap[String(d.kind || '').toLowerCase()] || SPECIMEN_CATALOG[bid]?.kind || 'core';
      collectSpecimen(bid, k, 'discovery');
    });

    // Deferred hook onto Missions.event (defined in 05i-missions.js) so every arrival, orbit, land & scan tracks Grand Tours
    Promise.resolve().then(() => {
      try {
        if (typeof Missions !== 'undefined' && Missions && typeof Missions.event === 'function' && !Missions._v12TourWrapped) {
          Missions._v12TourWrapped = true;
          const _prevEv = Missions.event.bind(Missions);
          Missions.event = function(type, info = {}) {
            if (info && info.bodyId && (type === 'land' || type === 'orbit' || type === 'scan' || type === 'photo' || type === 'assist')) {
              recordTourVisit(info.bodyId, { landmark: type === 'scan' });
            }
            return _prevEv(type, info);
          };
        }
      } catch {}
    });

    // Inject sleek Field Gadgets shelf inside Hangar Upgrades & Sandbox tabs (zero changes to 04c-hangar-codex.js)
    const _ensureGadgetPanelStyle = () => {
      if (typeof document === 'undefined' || document.getElementById('v12-gadgets-style')) return;
      const st = document.createElement('style');
      st.id = 'v12-gadgets-style';
      st.textContent = `
        #v12-hangar-gadgets { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(110,231,255,0.20); display: flex; flex-direction: column; gap: 7px; }
        .v12-gd-hdr { display: flex; align-items: center; justify-content: space-between; font: 700 10.5px/1.2 ui-monospace, SFMono-Regular, monospace; letter-spacing: 0.9px; color: #7ef6ff; text-transform: uppercase; }
        .v12-gd-hdr span { color: #9fc5e8; font-weight: 600; letter-spacing: 0.3px; text-transform: none; }
        .v12-gd-card { display: flex; flex-direction: column; gap: 5px; padding: 9px 10px; border-radius: 10px; background: rgba(9, 20, 42, 0.84); border: 1px solid rgba(110,231,255,0.24); }
        .v12-gd-card.owned { border-color: rgba(90,230,168,0.52); background: rgba(12, 40, 38, 0.56); }
        .v12-gd-top { display: flex; align-items: center; gap: 7px; }
        .v12-gd-ico { font-size: 16px; }
        .v12-gd-name { font-size: 12.5px; font-weight: 700; color: #f0f8ff; flex: 1; }
        .v12-gd-badge { font: 700 9.5px/1 ui-monospace, SFMono-Regular, monospace; padding: 3px 7px; border-radius: 99px; background: rgba(110,231,255,0.14); border: 1px solid rgba(110,231,255,0.34); color: #8beeff; }
        .v12-gd-card.owned .v12-gd-badge { background: rgba(90,230,168,0.18); border-color: rgba(90,230,168,0.5); color: #6ef7ba; }
        .v12-gd-desc { font-size: 11px; color: #b7d2ea; line-height: 1.32; }
        .v12-gd-act { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 2px; }
        .v12-gd-key { font: 600 10px/1.2 ui-monospace, SFMono-Regular, monospace; color: #ffd24a; }
        .v12-gd-buy { padding: 6px 11px; border-radius: 7px; font-size: 11px; font-weight: 700; cursor: pointer; border: 1px solid rgba(110,231,255,0.55); background: linear-gradient(135deg, rgba(22,102,162,0.92), rgba(26,148,142,0.92)); color: #fff; min-height: 32px; }
        .v12-gd-buy.poor { opacity: 0.52; }
        .v12-gd-buy:disabled { opacity: 0.72; cursor: default; background: rgba(24,78,66,0.75); border-color: rgba(90,230,168,0.5); }
      `;
      document.head.appendChild(st);
    };

    const _injectHangarGadgets = () => {
      if (typeof document === 'undefined') return;
      const hangar = document.getElementById('hangar');
      if (!hangar || hangar.classList.contains('hidden')) return;
      const body = hangar.querySelector('.hv-body');
      if (!body || body.querySelector('#v12-hangar-gadgets')) return;
      const activeModeBtn = hangar.querySelector('.hv-mode-btn.on');
      const mode = activeModeBtn?.dataset?.mode || '';
      if (mode !== 'upgrades' && mode !== 'sandbox') return;
      _ensureGadgetPanelStyle();

      const box = document.createElement('div');
      box.id = 'v12-hangar-gadgets';
      if (mode === 'sandbox') {
        const list = getGadgets();
        const ownedCnt = list.filter(g => g.owned).length;
        box.innerHTML = `
          <div class="v12-gd-hdr">FIELD GADGETS SANDBOX <span>${ownedCnt}/${list.length} Unlocked</span></div>
          <button type="button" class="hv-btn hv-btn-install" id="v12-sb-unlock-gadgets" style="width:100%">
            ${ownedCnt >= list.length ? '✓ All 3 Field Gadgets Unlocked' : '⚡ Unlock All 3 Field Gadgets (Radar · Relay · Glider)'}
          </button>
        `;
        body.appendChild(box);
        const btn = box.querySelector('#v12-sb-unlock-gadgets');
        if (btn) {
          btn.disabled = ownedCnt >= list.length;
          btn.addEventListener('click', () => {
            unlockAllGadgets();
            try { audio?.triumph?.(); } catch {}
            box.remove();
            _injectHangarGadgets();
          });
        }
        return;
      }

      const list = getGadgets();
      box.innerHTML = `
        <div class="v12-gd-hdr">FIELD GADGETS <span>Buy with ◆ or auto-unlock by Rank</span></div>
        ${list.map(g => `
          <div class="v12-gd-card ${g.owned ? 'owned' : ''}">
            <div class="v12-gd-top">
              <span class="v12-gd-ico">${g.icon}</span>
              <span class="v12-gd-name">${g.name}</span>
              <span class="v12-gd-badge">${g.owned ? 'ACTIVE' : `FREE AT LV.${g.unlockLevel}`}</span>
            </div>
            <div class="v12-gd-desc">${g.desc}</div>
            <div class="v12-gd-act">
              <span class="v12-gd-key">Use: ${g.hotkey}</span>
              <button type="button" class="v12-gd-buy ${g.owned ? '' : (g.canAfford ? '' : 'poor')}" data-gid="${g.id}" ${g.owned ? 'disabled' : ''}>
                ${g.owned ? '✓ Installed' : `Unlock ◆ ${g.cost}`}
              </button>
            </div>
          </div>
        `).join('')}
      `;
      body.appendChild(box);
      box.querySelectorAll('.v12-gd-buy[data-gid]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const res = buyGadget(btn.dataset.gid);
          if (!res.ok) {
            try { audio?.boop?.(); } catch {}
            btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
          } else {
            box.remove();
            _injectHangarGadgets();
          }
        });
      });
    };

    const _bindHangarObserver = () => {
      if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
      const hangar = document.getElementById('hangar');
      if (!hangar || hangar.dataset.v12ObsBound) return;
      hangar.dataset.v12ObsBound = '1';
      let rafScheduled = false;
      const obs = new MutationObserver(() => {
        if (rafScheduled) return;
        rafScheduled = true;
        requestAnimationFrame(() => {
          rafScheduled = false;
          _injectHangarGadgets();
        });
      });
      obs.observe(hangar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    };
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _bindHangarObserver, { once: true });
      else setTimeout(_bindHangarObserver, 0);
    }
  }

  return api;
})();

if (typeof window !== 'undefined') {
  window.RPGProgression = RPGProgression;
  window.Progression = RPGProgression;
}
