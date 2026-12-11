// ============================================================================
// 14-v5-surface-tools.js — 4-Tool EVA Science Wheel & "What If?" Lab
//   1: Field Info (effortless walk-up landmark discovery)
//   2: Core Drill (extracts real 4-layer world stratigraphy column + crystals)
//   3: Seismic Thumper (expanding 3D shockwave + SVG interior cutaway card)
//   4: Aerial Scout Drone (Ingenuity on Mars, Dragonfly on Titan, micro-drone)
//   Lab: Live 3D Hammer vs. Feather drop in true world gravity/drag +
//        Web Audio "Hear Sound on This World" atmospheric filter!
// ============================================================================

const WORLD_STRATA = {
  earth:   [['Humus & Loam Soil', '#4d3b27', '0–2 m'], ['Sedimentary Sandstone', '#b89462', '2–18 m'], ['Granite Continental Crust', '#7d7f86', '18–40 m'], ['Ancient Basalt Bedrock', '#3a3f4a', '40+ m']],
  moon:    [['Electrostatic Regolith Dust', '#b8bdc6', '0–1 m'], ['Impact Breccia Glass', '#8d929c', '1–12 m'], ['Anorthosite Highland Rock', '#d1d5de', '12–35 m'], ['Mare Flood Basalt', '#484c56', '35+ m']],
  mars:    [['Iron-Oxide Ferric Dust', '#c95c34', '0–0.8 m'], ['Ancient Clay & Sulfate Silt', '#a8704c', '0.8–9 m'], ['Subsurface Water-Ice Lens', '#9cd3eb', '9–22 m'], ['Volcanic Olivine Basalt', '#4c3832', '22+ m']],
  mercury: [['Space-Weathered Silicate Dust', '#8c8882', '0–2 m'], ['Dark Graphite-Rich Crust', '#4e4d4b', '2–15 m'], ['Sulfur-Rich Impact Melt', '#a69d74', '15–32 m'], ['Dense Iron-Silicate Mantle', '#5c5550', '32+ m']],
  venus:   [['Hot Basaltic Ash', '#8c6239', '0–1 m'], ['Pyrite-Frost Volcanic Crust', '#b5924f', '1–14 m'], ['Solidified Flood Lava', '#543522', '14–38 m'], ['Deformed Tessera Rock', '#3c261b', '38+ m']],
  europa:  [['Radiation-Sintered Frost', '#eaf6ff', '0–0.5 m'], ['Reddish Hydrated Salts', '#a86f54', '0.5–8 m'], ['Brittle Water-Ice Shell', '#8ecae6', '8–28 m'], ['Warm Convecting Ice / Ocean', '#2a6f97', '28+ m']],
  titan:   [['Orange Tholin Organic Haze', '#c98838', '0–1 m'], ['Frozen Hydrocarbon Dunes', '#8a5524', '1–11 m'], ['Water-Ice "Bedrock" Cobbles', '#a8c6d8', '11–30 m'], ['High-Pressure Ice VI / Ocean', '#2b5876', '30+ m']],
  pluto:   [['Frozen Nitrogen (N₂) Snow', '#e6dcd3', '0–2 m'], ['Methane & CO Frost Sheet', '#c4a894', '2–14 m'], ['Red Tholin Stained Glacier', '#8e4a3b', '14–28 m'], ['Rock-Hard Water-Ice Crust', '#789cb5', '28+ m']],
  ceres:     [['Carbon-Rich Clay Regolith', '#696c72', '0–1 m'], ['Bright Sodium Carbonate Salt', '#e6f2f5', '1–7 m'], ['Dirty Brine-Ice Matrix', '#6f8b9c', '7–25 m'], ['Hydrated Rocky Mantle', '#444850', '25+ m']],
  comet:     [['Fluffy Dark Organic Dust', '#383d46', '0–0.6 m'], ['Porous Water-Ice Grains', '#a2d2f0', '0.6–8 m'], ['Dry Ice (CO₂ / CO) Pockets', '#d6f0ff', '8–20 m'], ['Primordial Solar Nebula Core', '#4f5a6b', '20+ m']],
  io:        [['Yellow Sulfur & SO₂ Frost', '#e2c54a', '0–1.5 m'], ['Orange Pyroclastic Ash', '#d97a2b', '1.5–10 m'], ['Cooled Flood Basalt Crust', '#543c2c', '10–34 m'], ['Ultramafic Silicate Magma', '#ff5a1f', '34+ m']],
  enceladus: [['Fresh Plume Snowfall', '#f4faff', '0–1 m'], ['Sintered Bright Water Ice', '#d2e9fa', '1–12 m'], ['Fractured Tiger-Stripe Ice', '#7ab8de', '12–35 m'], ['Warm Salty Global Ocean', '#0284c7', '35+ m']],
  triton:    [['Pink Nitrogen (N₂) Frost', '#e0ccd2', '0–1.2 m'], ['Dark Carbon Geyser Soot', '#6e5c66', '1.2–6 m'], ['Methane & CO₂ Ice Sheet', '#b59ea8', '6–22 m'], ['Rock-Hard Water-Ice Crust', '#789cb5', '22+ m']],
  ganymede:  [['Dusty Silicate-Ice Frost', '#b8afa4', '0–1.5 m'], ['Bright Grooved Sulcus Ice', '#dce6f0', '1.5–14 m'], ['Thick Water-Ice Lithosphere', '#8ab4d0', '14–40 m'], ['Deep Stacked Saltwater Ocean', '#0369a1', '40+ m']],
  phobos:    [['Loose Carbonaceous Dust', '#9e9186', '0–2 m'], ['Porous Impact Breccia', '#7a6f66', '2–16 m'], ['Fractured Rubble-Pile Blocks', '#59514a', '16–45 m'], ['Deep Cavernous Void Matrix', '#38332f', '45+ m']],
  vesta:     [['Howardite Impact Regolith', '#c4beb0', '0–1.5 m'], ['Eucrite Basaltic Lava Crust', '#948e80', '1.5–15 m'], ['Diogenite Deep Plutonic Rock', '#69645a', '15–38 m'], ['Olivine-Rich Protoplanet Mantle', '#4d5244', '38+ m']],
  callisto:  [['Dark Carbonaceous Dust', '#5c5650', '0–1.5 m'], ['Bright Frost-Speckled Ejecta', '#b8b2aa', '1.5–12 m'], ['Ancient Dirty Water-Ice Crust', '#87837e', '12–42 m'], ['Deep Briny Subsurface Ocean', '#0e7490', '42+ m']],
  mimas:     [['Cold Frosty Impact Regolith', '#dfe6ef', '0–1.5 m'], ['Herschel Basin Ejecta Sheet', '#bcc6d4', '1.5–14 m'], ['Fractured Crystalline Water Ice', '#8eb4d0', '14–38 m'], ['Young Subsurface Liquid Ocean', '#0284c7', '38+ m']],
  iapetus:   [['Cassini Regio Dark Dust Lag', '#4a3d35', '0–1 m'], ['Bright Migrated Frost Layer', '#e8edf2', '1–9 m'], ['Porous Water-Ice Bedrock', '#a5b8c8', '9–36 m'], ['Ancient Equatorial Ridge Ice', '#6b7d8c', '36+ m']],
  miranda:   [['Bright Silver-Blue Ice Frost', '#cfe0ec', '0–1.2 m'], ['Corona Fault Breccia Slabs', '#8ea4b8', '1.2–14 m'], ['Ammonia-Water Cryo-Lava Ice', '#6fa8cc', '14–36 m'], ['Tectonic Silicate-Ice Matrix', '#52606e', '36+ m']],
  charon:    [['Red Tholin Atmospheric Fallout', '#8c4232', '0–0.8 m'], ['Pale Crystalline Water Ice', '#d2d0ce', '0.8–12 m'], ['Ammonia-Hydrate Cryo-Sheet', '#9ea6b2', '12–34 m'], ['Frozen Ancient Ocean Shell', '#5c7c99', '34+ m']],
  quaoar:    [['Dusty Rose Tholin Frost', '#b88e7c', '0–1 m'], ['Methane & Ethane Ice Veneer', '#d4b8aa', '1–10 m'], ['Crystalline Water-Ice Flows', '#9bc2d9', '10–34 m'], ['Dense Hydrated Rock Mantle', '#5c5350', '34+ m']],
  gonggong:  [['Ruby-Red Irradiated Tholins', '#b46958', '0–1 m'], ['Frozen Methane (CH₄) Frost', '#d69c8b', '1–11 m'], ['Dark Crystalline Water Ice', '#8a6f74', '11–35 m'], ['Dense Rock-Ice Mantle', '#544649', '35+ m']],
  sedna:     [['Deep Crimson Oort Tholins', '#b56252', '0–1 m'], ['Frozen Nitrogen (N₂) Basin Ice', '#9bc4de', '1–10 m'], ['Methane & Methanol Frost Crust', '#94626e', '10–32 m'], ['Primordial Water-Ice Bedrock', '#546b82', '32+ m']],
  deimos:    [['Deep Fluffy Regolith Dust', '#c8baab', '0–4 m'], ['Blanketed Impact Breccia', '#9c8f82', '4–22 m'], ['Porous Carbonaceous Blocks', '#6e645b', '22–50 m'], ['Loose Rubble-Pile Voids', '#47403a', '50+ m']],
  pallas:    [['Cratered Silicate Regolith', '#b6b9c2', '0–2 m'], ['Hydrated Phyllosilicate Clay', '#8e96a3', '2–14 m'], ['Saline Brine-Altered Breccia', '#cfd6e0', '14–36 m'], ['Dense Chondritic Rock', '#555b66', '36+ m']],
  tethys:    [['Dazzling Pure Ice Frost', '#f2f8ff', '0–1.5 m'], ['Porous Sintered Snow Sheet', '#d6e7f7', '1.5–12 m'], ['Red-Arc Stained Ice Layer', '#cfa6a0', '12–28 m'], ['Solid Pure Water-Ice Shell', '#8cbce0', '28+ m']],
  dione:     [['Bright Trailing-Face Frost', '#e8f0f7', '0–1.2 m'], ['Fractured Chasmata Ice', '#c2d6e8', '1.2–14 m'], ['Solid Water-Ice Lithosphere', '#8ab4d4', '14–40 m'], ['Possible Deep Liquid Ocean', '#0284c7', '40+ m']],
  rhea:      [['Ancient Dirty-Snow Regolith', '#dce0e6', '0–1.5 m'], ['Fresh Blue-Ice Ray Ejecta', '#c8eefc', '1.5–10 m'], ['Cratered Water-Ice Bedrock', '#98a8b8', '10–38 m'], ['Compressed Ice-Rock Matrix', '#626c78', '38+ m']],
  chariklo:  [['Dark Carbon-Tholin Dust', '#7a6c66', '0–1 m'], ['Silicate & Organic Breccia', '#96857d', '1–10 m'], ['Buried Crystalline Water Ice', '#a8d6f0', '10–32 m'], ['Porous Centaur Rock-Ice Mix', '#545c6b', '32+ m']],
  ariel:     [['Bright Water & CO₂ Frost', '#e8f5fa', '0–1.2 m'], ['Smooth Cryolava Flow Sheet', '#bcdbe8', '1.2–14 m'], ['Ammonia-Water Ice Crust', '#84b8d2', '14–38 m'], ['Tectonic Silicate-Ice Layer', '#5c7282', '38+ m']],
  oberon:    [['Dusty Rose Irradiated Ice', '#c2b2b0', '0–1.5 m'], ['Dark Charcoal Crater Floor', '#4b4244', '1.5–11 m'], ['Ancient Water-Ice Crust', '#94a2b0', '11–38 m'], ['Deep Rock-Ice Transition', '#5d575a', '38+ m']]
};
const DEFAULT_STRATA = [['Upper Cryo / Cloud Condensate', '#8bb6da', '0–4 m'], ['Ammonia / Methane Ice Layer', '#6089b0', '4–18 m'], ['Volatile Molecular Envelope', '#3a5d85', '18–45 m'], ['Deep High-Pressure Matrix', '#1d3252', '45+ m']];

const WORLD_INTERIORS = {
  earth:   [{ r: 100, c: '#3b82c4', n: 'Crust & Oceans' }, { r: 88, c: '#c95628', n: 'Silicate Mantle' }, { r: 54, c: '#f59e0b', n: 'Liquid Outer Core' }, { r: 24, c: '#fef08a', n: 'Solid Fe-Ni Core' }],
  mars:    [{ r: 100, c: '#c95c34', n: 'Thick Basalt Crust' }, { r: 86, c: '#8f3a1e', n: 'Silicate Mantle' }, { r: 49, c: '#f59e0b', n: 'Liquid Fe-S Core' }],
  moon:    [{ r: 100, c: '#b8bdc6', n: 'Anorthosite Crust' }, { r: 86, c: '#707580', n: 'Olivine Mantle' }, { r: 25, c: '#f59e0b', n: 'Small Fe Core' }],
  mercury: [{ r: 100, c: '#8c8882', n: 'Thin Silicate Crust' }, { r: 88, c: '#6e5c4f', n: 'Thin Mantle' }, { r: 80, c: '#facc15', n: 'Giant Fe Core (85%!)' }],
  europa:  [{ r: 100, c: '#d8f0ff', n: 'Ice Shell (~20 km)' }, { r: 87, c: '#0ea5e9', n: 'Global Salty Ocean' }, { r: 66, c: '#6b7280', n: 'Rocky Mantle' }, { r: 30, c: '#d97706', n: 'Metallic Core' }],
  jupiter: [{ r: 100, c: '#d9a878', n: 'H₂/He Cloud Layer' }, { r: 82, c: '#60a5fa', n: 'Liquid Molecular H₂' }, { r: 64, c: '#a78bfa', n: 'Metallic Hydrogen' }, { r: 22, c: '#fde68a', n: 'Fuzzy Rock-Ice Core' }],
  saturn:  [{ r: 100, c: '#e8d094', n: 'H₂/He Atmosphere' }, { r: 78, c: '#93c5fd', n: 'Liquid Hydrogen' }, { r: 52, c: '#818cf8', n: 'Metallic Hydrogen' }, { r: 26, c: '#fde68a', n: 'Diffuse Dense Core' }],
  titan:     [{ r: 100, c: '#d4943e', n: 'Hydrocarbon Haze & Ice' }, { r: 85, c: '#0284c7', n: 'Subsurface Water Ocean' }, { r: 68, c: '#7dd3fc', n: 'High-Pressure Ice VI' }, { r: 52, c: '#57534e', n: 'Hydrated Rock Core' }],
  sun:       [{ r: 100, c: '#fb923c', n: 'Convection Zone' }, { r: 70, c: '#facc15', n: 'Radiative Zone' }, { r: 28, c: '#ffffff', n: '15M°C Fusion Core' }],
  io:        [{ r: 100, c: '#d9b84a', n: 'Sulfur-Basalt Crust' }, { r: 88, c: '#ea580c', n: 'Molten Silicate Mantle' }, { r: 48, c: '#facc15', n: 'Dense Fe-FeS Core' }],
  enceladus: [{ r: 100, c: '#eef7ff', n: 'Bright Ice Shell' }, { r: 86, c: '#0ea5e9', n: 'Global Liquid Ocean' }, { r: 68, c: '#64748b', n: 'Porous Rocky Core' }],
  triton:    [{ r: 100, c: '#dec9cf', n: 'Nitrogen & Water Ice' }, { r: 84, c: '#38bdf8', n: 'Possible Ammonia Ocean' }, { r: 68, c: '#78716c', n: 'Dense Rock-Metal Core' }],
  ganymede:  [{ r: 100, c: '#c4bcb2', n: 'Grooved Ice Crust' }, { r: 86, c: '#0ea5e9', n: 'Subsurface Salt Ocean' }, { r: 70, c: '#7dd3fc', n: 'High-Pressure Ice Layers' }, { r: 54, c: '#6b7280', n: 'Silicate Rock Mantle' }, { r: 28, c: '#f59e0b', n: 'Active Liquid Fe Core' }],
  phobos:    [{ r: 100, c: '#9c8f84', n: 'Thick Regolith Blanket' }, { r: 82, c: '#665d55', n: 'Porous Rubble-Pile Rock' }, { r: 44, c: '#3f3a36', n: 'Cavernous Low-Density Core' }],
  vesta:     [{ r: 100, c: '#c2bcae', n: 'HED Basaltic Crust' }, { r: 86, c: '#6b705c', n: 'Rocky Silicate Mantle' }, { r: 42, c: '#d97706', n: 'Differentiated Fe-Ni Core' }],
  callisto:  [{ r: 100, c: '#8c857d', n: 'Ancient Cratered Ice Crust' }, { r: 85, c: '#0ea5e9', n: 'Deep Saltwater Ocean' }, { r: 72, c: '#64748b', n: 'Mixed Ice-Rock Mantle' }, { r: 36, c: '#57534e', n: 'Compressed Silicate Core' }],
  mimas:     [{ r: 100, c: '#d8dfe8', n: 'Cratered Ice Shell (~25 km)' }, { r: 78, c: '#38bdf8', n: 'Young Hidden Ocean' }, { r: 52, c: '#64748b', n: 'Elongated Rocky Core' }],
  iapetus:   [{ r: 100, c: '#c8c2b8', n: 'Two-Tone Frost & Dust Crust' }, { r: 88, c: '#93c5fd', n: 'Thick Water-Ice Mantle (80%)' }, { r: 44, c: '#78716c', n: 'Modest Silicate Core' }],
  miranda:   [{ r: 100, c: '#c2d0dc', n: 'Fractured Corona Ice Crust' }, { r: 82, c: '#7dd3fc', n: 'Water-Ammonia Ice Mantle' }, { r: 54, c: '#64748b', n: 'Silicate Rock Core' }],
  charon:    [{ r: 100, c: '#b6b2b0', n: 'Cracked Water-Ice Crust' }, { r: 78, c: '#93c5fd', n: 'Refrozen Ocean Ice Mantle' }, { r: 56, c: '#78716c', n: 'Silicate-Metal Core' }],
  quaoar:    [{ r: 100, c: '#b88e7c', n: 'Tholin-Dusted Ice Crust' }, { r: 84, c: '#7dd3fc', n: 'Crystalline Ice Layer' }, { r: 68, c: '#78716c', n: 'Large Dense Rock Core' }],
  gonggong:  [{ r: 100, c: '#b46958', n: 'Red Methane-Tholin Crust' }, { r: 82, c: '#93c5fd', n: 'Water-Ice Mantle' }, { r: 64, c: '#6b7280', n: 'Dense Silicate Core' }],
  sedna:     [{ r: 100, c: '#b56252', n: 'Crimson Tholin & N₂ Crust' }, { r: 82, c: '#7dd3fc', n: 'Deep Water-Ice Shell' }, { r: 58, c: '#78716c', n: 'Rocky Silicate Core' }],
  deimos:    [{ r: 100, c: '#c8baab', n: 'Thick Smooth Dust Mantle' }, { r: 80, c: '#7a7066', n: 'Porous C-Type Rubble Pile' }, { r: 42, c: '#4a433d', n: 'Low-Density Fractured Core' }],
  pallas:    [{ r: 100, c: '#b6b9c2', n: 'Cratered Silicate-Clay Crust' }, { r: 84, c: '#7b8796', n: 'Hydrated Salt-Rock Mantle' }, { r: 48, c: '#575c66', n: 'Compact Silicate-Metal Core' }],
  tethys:    [{ r: 100, c: '#eef5fc', n: 'Pure Water-Ice Crust' }, { r: 86, c: '#93c5fd', n: 'Deep Water-Ice Mantle (94%!)' }, { r: 30, c: '#64748b', n: 'Tiny Silicate Rock Core' }],
  dione:     [{ r: 100, c: '#e2eaf2', n: 'Wispy Ice-Cliff Shell' }, { r: 82, c: '#38bdf8', n: 'Suspected Subsurface Ocean' }, { r: 64, c: '#64748b', n: 'Large Dense Silicate Core' }],
  rhea:      [{ r: 100, c: '#dce0e6', n: 'Cratered Water-Ice Crust' }, { r: 84, c: '#93c5fd', n: 'Clean Ice Mantle Shell' }, { r: 62, c: '#6b7280', n: 'Mixed Ice-Silicate Core' }],
  chariklo:  [{ r: 100, c: '#8a7a73', n: 'Carbon-Rich Dusty Crust' }, { r: 82, c: '#7dd3fc', n: 'Porous Water-Ice Layer' }, { r: 54, c: '#57534e', n: 'Silicate-Carbon Core' }],
  ariel:     [{ r: 100, c: '#dcebf2', n: 'Bright Canyon Ice Crust' }, { r: 82, c: '#7dd3fc', n: 'Water-CO₂-Ammonia Mantle' }, { r: 62, c: '#64748b', n: 'Rocky Silicate Core' }],
  oberon:    [{ r: 100, c: '#c2b2b0', n: 'Ancient Rose-Grey Ice Crust' }, { r: 82, c: '#93c5fd', n: 'Water-Ice Mantle (50%)' }, { r: 60, c: '#6b6568', n: 'Large Silicate Rock Core' }]
};
const DEFAULT_INTERIOR = [{ r: 100, c: '#94a3b8', n: 'Outer Ice/Rock Crust' }, { r: 76, c: '#38bdf8', n: 'Mantle / Volatile Ice' }, { r: 42, c: '#f59e0b', n: 'Rocky-Metallic Core' }];

// Atmospheric physics for Hammer vs. Feather & Sound filter
const WORLD_ATMO_LAB = {
  earth:   { g: 9.81, drag: 0.85, sound: 'lowpass', freq: 12000, vol: 0.16, note: 'Crisp nitrogen-oxygen air carries full bright sound; air drag slows the feather gently.' },
  moon:    { g: 1.62, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Total vacuum! Zero air drag means hammer & feather hit at the EXACT same instant — and total silence.' },
  mercury: { g: 3.70, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Airless world! Identical free-fall acceleration and silent skies outside your helmet radio.' },
  mars:    { g: 3.72, drag: 0.05, sound: 'lowpass', freq: 720,   vol: 0.09, note: 'Thin CO₂ air (0.6% Earth) barely slows the feather and muffles treble — sounds feel quiet and deep!' },
  venus:   { g: 8.87, drag: 2.80, sound: 'lowpass', freq: 420,   vol: 0.22, note: 'Crushing 92-bar CO₂ soup! The feather drifts like it’s underwater; voices sound thick and booming.' },
  titan:   { g: 1.35, drag: 2.10, sound: 'lowpass', freq: 580,   vol: 0.19, note: 'Dense chilly nitrogen air (1.45 bar) + tiny 0.14g lets the feather float in dramatic slow motion!' },
  europa:  { g: 1.31, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Near-vacuum icy surface — hammer and feather drop slowly in perfect lockstep!' },
  jupiter: { g: 24.8, drag: 1.40, sound: 'lowpass', freq: 2400,  vol: 0.20, note: 'Immense 2.5g hydrogen gravity snaps the hammer down fast; light H₂ raises pitch higher!' },
  saturn:  { g: 10.4, drag: 1.10, sound: 'lowpass', freq: 2600,  vol: 0.18, note: 'Hydrogen-rich clouds shift acoustics bright and airy while gravity feels almost Earth-like.' },
  pluto:     { g: 0.62,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Ultra-tiny 0.06g gravity! Both objects drift downward gracefully together in near-vacuum.' },
  io:        { g: 1.80,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Slightly stronger than Lunar gravity (0.18g) with only whisper-thin volcanic SO₂ gas — silent, identical free-fall!' },
  enceladus: { g: 0.11,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Feather-light 0.011g gravity in vacuum! Only faint water-vapor geyser plumes rise overhead as both tie.' },
  triton:    { g: 0.78,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Tenuous nitrogen frost haze (14 µbar) gives virtually zero drag — hammer & feather drift down together in silence!' },
  ganymede:  { g: 1.43,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Gentle 0.15g gravity and trace oxygen exosphere — total silence and a perfect hammer-feather tie!' },
  phobos:    { g: 0.006, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 6, note: 'Extreme 0.0006g microgravity (6× timelapse drop)! A 5.2 m fall takes over 41 seconds in total vacuum.' },
  vesta:     { g: 0.25,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Airless asteroid-belt protoplanet at 0.025g! Both hammer and feather descend silently side-by-side.' },
  callisto:  { g: 1.24,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Gentle 0.13g gravity under an ultra-thin CO₂ exosphere — total silence and a dead-even vacuum tie!' },
  mimas:     { g: 0.064, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 2.5, note: 'Feather-light 0.0065g icy gravity (2.5× timelapse drop)! A real 5.2 m fall drifts down in 12.75 s in vacuum.' },
  iapetus:   { g: 0.22,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Low 0.023g airless gravity — hammer & feather float down in perfect silent lockstep past the equatorial ridge!' },
  miranda:   { g: 0.079, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 2.2, note: 'Tiny 0.008g gravity (2.2× timelapse drop)! A 5.2 m fall takes 11.47 s here — off Verona Rupes it takes 12 minutes!' },
  charon:    { g: 0.29,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Airless 0.03g Kuiper vacuum beneath Pluto — zero drag, total silence, and an exact hammer-feather tie!' },
  quaoar:    { g: 0.45,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Subtle 0.046g gravity beneath Quaoar’s beyond-Roche ring — both objects tie silently in crisp deep-space vacuum!' },
  gonggong:  { g: 0.50,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Crisp 0.051g Scattered Disc vacuum! Even heavy iron hammers and feathers accelerate identically at 0.50 m/s².' },
  sedna:     { g: 0.36,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Frozen 0.037g inner Oort Cloud vacuum! Any thin atmosphere is frozen solid on the plains — silent exact tie!' },
  deimos:    { g: 0.003, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 9,   note: 'Ultra-tiny 0.0003g microgravity (9× timelapse drop)! A real 5.2 m fall takes nearly 59 seconds in silent total vacuum.' },
  pallas:    { g: 0.21,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 1.5, note: 'Airless 0.021g Main Belt giant (1.5× timelapse drop)! Both hammer & feather tie silently in a real 7.04 s drop.' },
  tethys:    { g: 0.146, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 1.8, note: 'Feather-light 0.015g pure-ice gravity (1.8× timelapse drop)! A real 5.2 m fall drifts down in 8.44 s in vacuum.' },
  dione:     { g: 0.232, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Gentle 0.024g gravity under a whisper-thin oxygen exosphere — total silence and a dead-even vacuum tie!' },
  rhea:      { g: 0.264, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Crisp 0.027g gravity with trace oxygen-CO₂ exosphere — hammer & feather drop identically in 6.28 s of silence!' },
  chariklo:  { g: 0.04,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 3.2, note: 'Tiny 0.004g Centaur gravity beneath twin rings (3.2× timelapse drop)! A real 5.2 m fall floats down in 16.12 s.' },
  ariel:     { g: 0.249, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Low 0.025g Uranian vacuum — zero air drag means hammer & feather hit the bright ice together in 6.46 s!' },
  oberon:    { g: 0.354, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Gentle 0.036g vacuum on Uranus’s outermost major moon — total silence and a precise 5.42 s hammer-feather tie!' },
  ceres:     { g: 0.28,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Airless 0.029g Asteroid Belt dwarf planet — hammer & feather tie silently above Occator’s salt domes!' },
  haumea:    { g: 0.40,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Fast-spinning 0.041g icy egg! Zero air drag gives a dead-even vacuum tie beneath Haumea’s crisp ring.' },
  makemake:  { g: 0.50,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Frigid 0.051g Kuiper vacuum — methane frost stays frozen solid while hammer & feather tie silently!' },
  eris:      { g: 0.82,  drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  note: 'Bright 0.084g Scattered Disc vacuum! Even at 68 AU, gravity pulls hammer & feather in exact lockstep.' },
  comet:     { g: 0.001, drag: 0.00, sound: 'vacuum',  freq: 140,   vol: 0.0,  timeScale: 16, note: 'Micro-gravity comet nucleus (16× timelapse drop)! Zero atmosphere means silent slow-motion free-fall!' },
  uranus:    { g: 8.69,  drag: 1.35, sound: 'lowpass', freq: 2100,  vol: 0.18, note: 'Chilly −224 °C hydrogen-helium-methane air! Gravity feels close to Earth while dense clouds gently billow the feather.' },
  neptune:   { g: 11.15, drag: 1.55, sound: 'lowpass', freq: 1950,  vol: 0.20, note: '1.14g ice-giant pull snaps the hammer down fast while supersonic methane air slows the fluttering feather!' },
  sun:       { g: 274.0, drag: 0.15, sound: 'lowpass', freq: 950,   vol: 0.22, timeScale: 0.18, note: '28× Earth gravity (slow-motion playback)! Inside the corona, magnetic plasma roars with deep acoustic waves.' }
};

Object.assign(PlanetSurfaceWorld.prototype, {
  _buildV5Tools() {
    if (typeof hideDescentFX === 'function') hideDescentFX();
    this.toolMode = 1; // 1=scanner, 2=drill, 3=seismic, 4=drone, 5=outpost
    this.toolFxGroup = new THREE.Group();
    this.worldGroup.add(this.toolFxGroup);
    this.seismicWave = null;
    this.drillT = 0;
    this.dropExp = null;
    this.drone = null;
    this._dualDrillFx = null;
    this._veinBurst = null;
    this._droneBeacon = null;
    this._radarPulse = null;
    this._relayLaunch = null;
    this._relaySkyBeacon = null;
    this._jetGliderActive = false;
    this._radarCd = 0;
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.syncForSurface(this);
    // Sync Phase 2 & 3 progression on surface touchdown (Grand Tours, Orbital Relay boost, Jet-Glider wings)
    try {
      const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
      prog?.recordTourVisit?.(this.bodyId);
      if (prog?.hasRelay?.(this.bodyId)) {
        const rpg = prog.tuning?.();
        this.magnetR = Math.max(this.magnetR || 4.2, Math.round((rpg?.surfMagnet || 4.2) * 1.35 * 10) / 10);
        this._ensureRelaySkyBeacon();
      }
      this.astronaut?.applyUpgradeVisuals?.();
    } catch {}
    this._renderToolBar();
    this._closeLabCard();
  },

  _exitV5Tools() {
    this.drone = null;
    this.seismicWave = null;
    this.dropExp = null;
    this.drillT = 0;
    this._dualDrillFx = null;
    this._veinBurst = null;
    this._droneBeacon = null;
    if (this._radarPulse) {
      try { this.toolFxGroup?.remove(this._radarPulse.grp); disposeTree(this._radarPulse.grp); } catch {}
      this._radarPulse = null;
    }
    if (this._relayLaunch) {
      try { this.toolFxGroup?.remove(this._relayLaunch.grp); disposeTree(this._relayLaunch.grp); } catch {}
      this._relayLaunch = null;
    }
    if (this._relaySkyBeacon) {
      try { this.toolFxGroup?.remove(this._relaySkyBeacon.grp); disposeTree(this._relaySkyBeacon.grp); } catch {}
      this._relaySkyBeacon = null;
    }
    this._jetGliderActive = false;
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.onSurfaceExit(this);
    $('eva-tools')?.classList.add('hidden');
    this._closeLabCard();
  },

  _closeLabCard() {
    $('eva-lab-card')?.classList.add('hidden');
  },

  setEvaTool(idx) {
    if (!this.active) return;
    const prev = this.toolMode;
    this.toolMode = clamp(idx, 1, 5);
    if (this.toolMode !== 1 && this.scan) this.cancelScan();
    const map = { 1: 'scan', 2: 'drill', 3: 'seismic', 4: 'drone', 5: 'drone' };
    this.astronaut?.setTool?.(map[this.toolMode]);
    if (this.toolMode === 4) {
      if (this.rover?.active) this.toggleRover?.();
      this._launchScoutDrone();
    } else if (prev === 4 && this.drone?.active) {
      this.recallScoutDrone();
    }
    if (this.toolMode === 5) {
      this._closeLabCard();
      if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.showBar(this);
    } else if (typeof SurfaceOutpost !== 'undefined') {
      SurfaceOutpost.hideBar();
    }
    this._renderToolBar();
    audio?.tick();
  },

  useEvaTool() {
    if (!this.active) return;
    if (this.toolMode === 2) return this.triggerCoreDrill();
    if (this.toolMode === 3) return this.triggerSeismicThump();
    if (this.toolMode === 4) {
      if (this.drone?.active) this.recallScoutDrone();
      else this._launchScoutDrone();
      return true;
    }
    if (this.toolMode === 5) {
      return !!(typeof SurfaceOutpost !== 'undefined' && SurfaceOutpost.placeSelected(this));
    }
    return false;
  },

  _skyTimeBtnLabel() {
    const m = this.skyTimeMode || 'day';
    return m === 'dawn' ? '🌅 Dawn' : (m === 'dusk' || m === 'sunset') ? '🌇 Dusk' : m === 'night' ? '☾ Night' : '☀ Day';
  },

  _skyTimeBtnIcon() {
    const m = this.skyTimeMode || 'day';
    return m === 'dawn' ? '🌅' : (m === 'dusk' || m === 'sunset') ? '🌇' : m === 'night' ? '☾' : '☀';
  },

  _syncSkyTimeBtn() {
    const btn = $('btn-eva-sky');
    if (btn) {
      btn.innerHTML = `<span aria-hidden="true">${this._skyTimeBtnIcon()}</span>`;
      btn.title = `Cycle time of day · ${this._skyTimeBtnLabel()} (T)`;
      btn.setAttribute('aria-label', 'Cycle time of day');
    }
  },

  _syncVisorBtn(on) {
    const btn = $('btn-eva-visor');
    if (btn) {
      const active = on !== undefined ? !!on : !!window.SurfaceExpedition?.visorOpen;
      btn.classList.toggle('on', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  },

  _renderToolBar() {
    const el = $('eva-tools');
    if (!el) return;
    if (!el.dataset.scrollBound) {
      el.dataset.scrollBound = '1';
      const syncFade = () => {
        const atEnd = el.scrollWidth <= el.clientWidth + 4 || (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
        el.classList.toggle('eva-at-end', atEnd && el.scrollLeft > 4);
      };
      el.addEventListener('scroll', syncFade, { passive: true });
    }
    if (!this.active || G.phase !== 'surface') { el.classList.add('hidden'); return; }
    const droneLbl = this.bodyId === 'mars' ? 'Ingenuity' : this.bodyId === 'titan' ? 'Dragonfly' : 'Drone';
    const visorOn = !!window.SurfaceExpedition?.visorOpen;
    const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
    const hasRadar = !!prog?.hasGadget?.('subsurface_radar');
    const items = [
      { id: 2, ic: '⛏', nm: 'Drill' },
      { id: 3, ic: '〰', nm: 'Seismic' },
      { id: 4, ic: '✦', nm: droneLbl },
      { id: 5, ic: '⌂', nm: 'Outpost' }
    ];
    el.innerHTML = items.map(it =>
      `<button type="button" class="eva-tb ${this.toolMode === it.id ? 'on' : ''}" data-t="${it.id}"><i>${it.id}</i><span>${it.ic} ${it.nm}</span></button>`
    ).join('')
      + (hasRadar ? `<button type="button" class="eva-tb radar ${this._radarPulse ? 'on' : ''}" id="btn-eva-radar" title="Subsurface Radar Pulse (R) · Pings nearest uncharted signal"><i>R</i><span>📡 Radar</span></button>` : '')
      + `<button type="button" class="eva-tb visor ${visorOn ? 'on' : ''}" id="btn-eva-visor" aria-pressed="${visorOn ? 'true' : 'false'}" title="Field Analysis Visor (F)"><i>F</i><span>◎ Visor</span></button>`
      + `<button type="button" class="eva-tb lab" id="btn-eva-lab" title="Hammer vs Feather & Sound Lab (B)"><span>⚗ Lab</span></button>`
      + `<button type="button" class="eva-tb sky icon-only" id="btn-eva-sky" aria-label="Cycle time of day" title="Cycle time of day · ${this._skyTimeBtnLabel()} (T)"><span aria-hidden="true">${this._skyTimeBtnIcon()}</span></button>`;
    el.classList.remove('hidden');
    el.querySelectorAll('.eva-tb[data-t]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const id = Number(b.dataset.t);
      if (id === 2) {
        if (this.toolMode === 2 && !$('eva-lab-card')?.classList.contains('hidden')) { this._closeLabCard(); this.setEvaTool(1); }
        else { this.setEvaTool(2); this.triggerCoreDrill(); }
      } else if (id === 3) {
        if (this.toolMode === 3 && !$('eva-lab-card')?.classList.contains('hidden')) { this._closeLabCard(); this.setEvaTool(1); }
        else { this.setEvaTool(3); this.triggerSeismicThump(); }
      } else if (id === 4) {
        this.toolMode === 4 && this.drone?.active ? this.setEvaTool(1) : this.setEvaTool(4);
      } else if (id === 5) {
        this.toolMode === 5 && typeof SurfaceOutpost !== 'undefined' && SurfaceOutpost.barOpen ? this.setEvaTool(1) : this.setEvaTool(5);
      } else {
        this.setEvaTool(1);
      }
    }));
    const rBtn = $('btn-eva-radar');
    if (rBtn) rBtn.onclick = e => { e.stopPropagation(); this.triggerSubsurfaceRadar(); };
    const vBtn = $('btn-eva-visor');
    if (vBtn) vBtn.onclick = e => {
      e.stopPropagation();
      const wasOpen = !!window.SurfaceExpedition?.visorOpen;
      window.SurfaceExpedition?.toggleVisor?.();
      if (!wasOpen && hasRadar) this.triggerSubsurfaceRadar({ fromSynergy: true, quietBanner: true });
    };
    $('btn-eva-lab').onclick = e => { e.stopPropagation(); this.openPhysicsLab(); };
    $('btn-eva-sky').onclick = e => { e.stopPropagation(); this.cycleSkyTime?.(); };
  },

  // --- Tool 2: Stratigraphy Core Drill -------------------------------------
  triggerCoreDrill() {
    if (!this.active) return;
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.hideBar();
    if (this.scan) this.cancelScan();
    if (this.drone?.active) this.recallScoutDrone();
    this.toolMode = 2;
    this.astronaut?.setTool?.('drill');
    this.drillT = 0.9;
    const rpg = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    const dualBeam = !!rpg?.dualCoreDrill;
    const fxPos = this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 0.8, 0.25, Math.cos(this.yaw) * 0.8));
    this.fx.burst(fxPos, { count: dualBeam ? 40 : 28, speed: dualBeam ? 5.6 : 4.5, size: 0.28, life: 0.65, colors: [this.spec.ground || 0xd98a4a, 0xffd166, 0x6ef4ff, 0xffffff] });
    audio?.tone(140, { type: 'sawtooth', dur: 0.35, vol: 0.1, slide: 95 });
    if (dualBeam) {
      // Science Mk.IV Quantum Interferometer: twin crossing cyan/gold extraction beams!
      audio?.tone(293.66, { type: 'sine', dur: 0.42, vol: 0.11, slide: 587.33, echo: true });
      audio?.tone(587.33, { type: 'triangle', dur: 0.38, vol: 0.06, at: 0.05, slide: 880, echo: true });
      if (this._dualDrillFx) { this.toolFxGroup.remove(this._dualDrillFx.grp); disposeTree(this._dualDrillFx.grp); }
      const dGrp = new THREE.Group();
      dGrp.position.copy(fxPos);
      const beamMatA = new THREE.MeshBasicMaterial({ color: 0x58f0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const beamMatB = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const bA = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.2, 8), beamMatA);
      bA.position.set(-0.26, 1.5, 0); bA.rotation.z = -0.16;
      const bB = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.2, 8), beamMatB);
      bB.position.set(0.26, 1.5, 0); bB.rotation.z = 0.16;
      dGrp.add(bA, bB);
      this.toolFxGroup.add(dGrp);
      this._dualDrillFx = { grp: dGrp, mats: [beamMatA, beamMatB], t: 0, dur: 0.85 };
    }
    const layers = WORLD_STRATA[this.bodyId] || DEFAULT_STRATA;
    SAVE.coresDrilled = SAVE.coresDrilled || {};
    SAVE.deepMantleDrilled = SAVE.deepMantleDrilled || {};
    const first = !SAVE.coresDrilled[this.bodyId];
    const freshMantle = dualBeam && !SAVE.deepMantleDrilled[this.bodyId];
    SAVE.coresDrilled[this.bodyId] = true;
    let crystalGain = 0;
    if (first) {
      crystalGain = dualBeam ? 15 : 10; // Science Mk.IV +50% crystal yield!
      if (dualBeam) SAVE.deepMantleDrilled[this.bodyId] = true;
    } else if (freshMantle) {
      crystalGain = 5; // One-time +50% Deep-Mantle bonus on previously drilled worlds
      SAVE.deepMantleDrilled[this.bodyId] = true;
    }
    if (crystalGain > 0) {
      SAVE.crystals = (SAVE.crystals || 0) + crystalGain;
      persistSave();
      updateHudReadouts();
      if (typeof orbitalStation !== 'undefined') orbitalStation?.syncProgress();
      window.RPGProgression?.awardXP?.(first ? (dualBeam ? 35 : 25) : 15, dualBeam ? 'Dual-Beam Core Drill' : 'Core Drill');
    }
    // Phase 3: Archive physical core specimen in Trophy Museum & track Grand Tour visit
    try {
      const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
      prog?.collectSpecimen?.(this.bodyId, 'core', 'core-drill');
      prog?.recordTourVisit?.(this.bodyId);
    } catch {}
    const meta = getBodyMeta(this.bodyId);
    const shells = WORLD_INTERIORS[this.bodyId] || DEFAULT_INTERIOR;
    const deepCore = shells[shells.length - 1];
    const mantleHtml = dualBeam
      ? `<div class="elc-layer" style="border-top:1px solid rgba(110,231,255,0.28);margin-top:4px;padding-top:5px"><i style="background:#58f0ff"></i><span>⚡ Deep-Mantle Insight: ${esc(deepCore?.n || 'High-Pressure Core')} resonance confirmed</span><em>Mk.IV</em></div>`
      : '';
    const badgeHtml = crystalGain > 0
      ? `<em class="elc-bon">+${crystalGain} ◆ ${dualBeam ? 'DUAL-BEAM' : 'NEW'}</em>`
      : '<em>LOGGED</em>';
    const card = $('eva-lab-card');
    if (card) {
      card.innerHTML = `
        <div class="elc-h"><b>⛏ Core Sample · ${esc(meta.name)}</b>${badgeHtml}<button type="button" class="elc-x" id="elc-close">✕</button></div>
        <div class="elc-strata">${layers.map(([nm, col, dp]) =>
          `<div class="elc-layer"><i style="background:${col}"></i><span>${nm}</span><em>${dp}</em></div>`).join('')}${mantleHtml}
        </div>
        <small class="elc-sub">${dualBeam ? 'Dual-beam Quantum Interferometer extraction (+50% yield) archived.' : 'Archived in your Earth Orbital Station Museum.'}</small>`;
      card.classList.remove('hidden');
      $('elc-close').onclick = () => this._closeLabCard();
    }
    this._renderToolBar();
    return layers;
  },

  // --- Tool 3: Seismic Thumper & Interior Cutaway --------------------------
  triggerSeismicThump() {
    if (!this.active) return;
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.hideBar();
    if (this.scan) this.cancelScan();
    if (this.drone?.active) this.recallScoutDrone();
    this.toolMode = 3;
    this.astronaut?.setTool?.('seismic');
    this.camShakeY = 0.55;
    audio?.tone(68, { type: 'sine', dur: 0.55, vol: 0.22, slide: 32 });
    if (this.seismicWave) { this.toolFxGroup.remove(this.seismicWave.mesh); disposeTree(this.seismicWave.mesh); }
    const rpg = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    const hasVeinTech = !!rpg?.seismicVein;
    const mat = new THREE.MeshBasicMaterial({ color: hasVeinTech ? 0xffd24a : 0x6ee7ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 48), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(this.pos.x, this.pos.y + 0.18, this.pos.z);
    this.toolFxGroup.add(mesh);
    this.seismicWave = { mesh, mat, t: 0, dur: 1.5 };

    SAVE.seismicDone = SAVE.seismicDone || {};
    const first = !SAVE.seismicDone[this.bodyId];
    SAVE.seismicDone[this.bodyId] = true;
    let totalPay = 0;
    if (first) {
      totalPay += 10;
      window.RPGProgression?.awardXP?.(25, 'Seismic Survey');
    }

    // Science Mk.III Multi-Spectrum Resonance Dish: uncover erupting subterranean crystal vein (+12 ◆!)
    let veinErupted = false;
    if (hasVeinTech) {
      SAVE.seismicVeins = SAVE.seismicVeins || {};
      if (!SAVE.seismicVeins[this.bodyId]) {
        SAVE.seismicVeins[this.bodyId] = true;
        veinErupted = true;
        totalPay += 12;
        window.RPGProgression?.awardXP?.(25, 'Subterranean Crystal Vein');
        audio?.crystal?.(true);
        audio?.tone?.(587.33, { type: 'sine', dur: 0.45, vol: 0.11, at: 0.08, slide: 880, echo: true });
        audio?.tone?.(739.99, { type: 'triangle', dur: 0.42, vol: 0.08, at: 0.16, slide: 1174.66, echo: true });
        // Erupt glowing 3D crystal vein cluster around the seismic ring!
        if (this._veinBurst) { this.toolFxGroup.remove(this._veinBurst.grp); disposeTree(this._veinBurst.grp); }
        const vGrp = new THREE.Group();
        const shards = [];
        const veinGeo = new THREE.OctahedronGeometry(0.32, 0);
        const veinMatA = new THREE.MeshBasicMaterial({ color: 0x58f0ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        const veinMatB = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const r = 2.6 + (i % 2) * 1.1;
          const sx = this.pos.x + Math.cos(a) * r;
          const sz = this.pos.z + Math.sin(a) * r;
          const sy = this.getHeight(sx, sz);
          const m = new THREE.Mesh(veinGeo, i % 2 === 0 ? veinMatA : veinMatB);
          m.position.set(sx, sy + 0.1, sz);
          m.scale.set(0.65, 1.55, 0.65);
          vGrp.add(m);
          shards.push({ m, baseY: sy, vx: Math.cos(a) * 1.2, vy: 4.8 + (i % 3) * 1.1, vz: Math.sin(a) * 1.2 });
          this.fx?.burst(new THREE.Vector3(sx, sy + 0.4, sz), { count: 10, speed: 5.5, size: 0.36, life: 0.85, colors: [0x58f0ff, 0xffd24a, 0xffffff] });
        }
        this.toolFxGroup.add(vGrp);
        this._veinBurst = { grp: vGrp, shards, mats: [veinMatA, veinMatB], t: 0, dur: 2.2 };
        if (typeof showBanner === 'function') {
          showBanner('💎 <b>Subterranean Crystal Vein Erupted!</b> +12 ◆ · Resonance Dish detected hidden deposit!', 3.6);
        }
      }
    }
    if (totalPay > 0) {
      SAVE.crystals = (SAVE.crystals || 0) + totalPay;
      persistSave();
      updateHudReadouts();
    }

    const shells = WORLD_INTERIORS[this.bodyId] || DEFAULT_INTERIOR;
    const meta = getBodyMeta(this.bodyId);
    const svg = `<svg viewBox="0 0 110 110" class="elc-pie">${shells.map(s =>
      `<circle cx="55" cy="55" r="${(s.r * 0.48).toFixed(1)}" fill="${s.c}" stroke="rgba(4,10,20,0.6)" stroke-width="1"/>`).join('')}</svg>`;
    const headBadge = totalPay > 0
      ? `<em class="elc-bon">+${totalPay} ◆ ${veinErupted ? 'VEIN!' : 'NEW'}</em>`
      : '<em>LOGGED</em>';
    const card = $('eva-lab-card');
    if (card) {
      card.innerHTML = `
        <div class="elc-h"><b>〰 Seismic Cutaway · ${esc(meta.name)}</b>${headBadge}<button type="button" class="elc-x" id="elc-close">✕</button></div>
        <div class="elc-seis">${svg}<div class="elc-leg">${shells.map(s => `<div><i style="background:${s.c}"></i><span>${s.n}</span></div>`).join('')}</div></div>
        <small class="elc-sub">${veinErupted ? '💎 Resonance Dish ruptured a subterranean crystal vein (+12 ◆)!' : 'P-wave &amp; S-wave echoes reveal internal density shells!'}</small>`;
      card.classList.remove('hidden');
      $('elc-close').onclick = () => this._closeLabCard();
    }
    // Phase 2 Synergy: Seismic Thumper triggers Subsurface Radar Pulse when unlocked!
    try {
      const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
      prog?.recordTourVisit?.(this.bodyId);
      if (prog?.hasGadget?.('subsurface_radar')) {
        this.triggerSubsurfaceRadar({ fromSynergy: true, quietBanner: veinErupted });
      }
    } catch {}
    this._renderToolBar();
    return shells;
  },

  // --- Phase 2 Gadget 1: Subsurface Radar Pulse (0 WebGL leaks, disposed at 2.2s) ---
  triggerSubsurfaceRadar(opts = {}) {
    if (!this.active || !this.toolFxGroup) return null;
    const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
    if (!opts.force && !prog?.hasGadget?.('subsurface_radar')) {
      if (!opts.quietBanner && typeof showBanner === 'function') {
        showBanner('📡 <b>Subsurface Radar Pulse</b> unlocks at Explorer Lv.4 or in the Hangar (45 ◆).', 3.0);
      }
      return null;
    }

    // Properly dispose any in-flight radar pulse before creating a fresh one (0 WebGL leaks)
    if (this._radarPulse) {
      this.toolFxGroup.remove(this._radarPulse.grp);
      disposeTree(this._radarPulse.grp);
      this._radarPulse = null;
    }

    const relayMul = prog?.relayScanMultiplier?.(this.bodyId) || 1.0;
    const maxR = 64 * relayMul;
    const grp = new THREE.Group();
    const ox = this.pos.x, oy = this.pos.y, oz = this.pos.z;

    // 1. Expanding translucent cyan hemisphere sonar dome
    const domeGeo = new THREE.SphereGeometry(1.0, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff, transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.set(ox, oy + 0.10, oz);
    grp.add(dome);

    // 2. Ground-penetrating cyan torus ring + inner harmonic sweep ring
    const torusGeo = new THREE.TorusGeometry(1.0, 0.036, 10, 56);
    const torusMat = new THREE.MeshBasicMaterial({
      color: 0x7ef8ff, transparent: true, opacity: 0.92,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.rotation.x = Math.PI / 2;
    torus.position.set(ox, oy + 0.24, oz);
    grp.add(torus);

    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5ae6ff, transparent: true, opacity: 0.56,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ox, oy + 0.16, oz);
    grp.add(ring);

    // 3. Locate nearest uncharted landmark & buried geological samples (respecting DiscoveryFog!)
    const fog = typeof window !== 'undefined' ? window.DiscoveryFog : null;
    const revealAll = !!fog?.isEducatorRevealAll?.();
    let nearUn = null, bestFD = Infinity;
    const unchartedList = [];
    if (Array.isArray(this.features)) {
      for (const f of this.features) {
        const isDisc = !!f.scanned || !!(fog?.isLandmarkDiscovered?.(this.bodyId, f));
        if (isDisc) continue;
        const d = Math.hypot(f.pos.x - ox, f.pos.z - oz);
        unchartedList.push({ f, d });
        if (d < bestFD) { bestFD = d; nearUn = f; }
      }
    }
    const nearSamples = [];
    if (Array.isArray(this.samples)) {
      for (const s of this.samples) {
        if (s.taken || !s.mesh) continue;
        const d = Math.hypot(s.mesh.position.x - ox, s.mesh.position.z - oz);
        if (d <= maxR * 1.35) nearSamples.push({ s, d });
      }
      nearSamples.sort((a, b) => a.d - b.d);
    }

    // Spawn temporary translucent subsurface highlight pillars (all disposed with grp after 2.2s!)
    const pingMats = [];
    const addPing = (px, pz, col, height, radius) => {
      const py = this.getHeight(px, pz);
      const pMat = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: 0.0,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.45, radius, height, 12, 1, true), pMat);
      beam.position.set(px, py + height * 0.5, pz);
      const halo = new THREE.Mesh(new THREE.RingGeometry(radius * 1.1, radius * 1.65, 24), pMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(px, py + 0.25, pz);
      grp.add(beam, halo);
      pingMats.push({ mat: pMat, dist: Math.hypot(px - ox, pz - oz), halo });
    };
    if (nearUn) addPing(nearUn.pos.x, nearUn.pos.z, 0x38f2ff, 18.0, 1.35);
    for (let i = 0; i < Math.min(4, nearSamples.length); i++) {
      const sp = nearSamples[i].s.mesh.position;
      addPing(sp.x, sp.z, 0x5ae6a8, 7.5, 0.55);
    }

    this.toolFxGroup.add(grp);
    this._radarPulse = {
      grp, dome, domeMat, torus, torusMat, ring, ringMat,
      pingMats, maxR, t: 0, dur: 2.2
    };
    this._radarCd = 1.6;

    // Crisp dual-harmonic subsurface sonar audio ping
    try {
      audio?.tone?.(587.33, { type: 'sine', dur: 0.28, vol: 0.11, slide: 880, echo: true });
      audio?.tone?.(440.0, { type: 'triangle', dur: 0.44, vol: 0.07, at: 0.14, slide: 293.66, echo: true });
    } catch {}

    // Compute spoiler-free bearing & distance ping respecting DiscoveryFog
    let summary = '';
    if (nearUn) {
      const dx = nearUn.pos.x - ox, dz = nearUn.pos.z - oz;
      const distM = Math.max(1, Math.round(bestFD));
      let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const dir8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
      const sensor = fog?.getSensorClass?.(nearUn.def?.kind) || { icon: '◌', label: 'Geological' };
      const label = revealAll && nearUn.def?.name
        ? esc(nearUn.def.name)
        : `Uncharted ${sensor.label} Signal`;
      const extra = nearSamples.length ? ` · ${nearSamples.length} buried specimen${nearSamples.length === 1 ? '' : 's'} pinged` : '';
      summary = `📡 <b>Subsurface Radar:</b> ${sensor.icon} <b>${label}</b> · <b>${distM}m ${dir8}</b>${extra}`;
    } else if (nearSamples.length) {
      const ns = nearSamples[0];
      const dx = ns.s.mesh.position.x - ox, dz = ns.s.mesh.position.z - oz;
      let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const dir8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
      summary = `📡 <b>Subsurface Radar:</b> All landmarks charted · Nearest mineral deposit <b>${Math.max(1, Math.round(ns.d))}m ${dir8}</b> (${nearSamples.length} nearby)`;
    } else {
      summary = `📡 <b>Subsurface Radar:</b> Sector clear — all local landmarks &amp; mineral seams charted!`;
    }
    if (!opts.quietBanner && typeof showBanner === 'function') {
      showBanner(summary, 3.4);
    }
    this._renderToolBar();
    return { dist: nearUn ? Math.round(bestFD) : null, samplesPinged: nearSamples.length, summary };
  },

  // --- Phase 2 Gadget 2: Deployable Orbital Relay Probe (1 per world, +35% scan & +25 XP) ---
  _ensureRelaySkyBeacon() {
    if (!this.toolFxGroup || this._relaySkyBeacon) return this._relaySkyBeacon;
    const grp = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x7ef8ff });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd24a, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), coreMat);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), haloMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 6, 20), haloMat);
    ring.rotation.x = Math.PI / 2;
    grp.add(dot, halo, ring);
    grp.position.set(0, 74, -45);
    this.toolFxGroup.add(grp);
    this._relaySkyBeacon = { grp, halo, haloMat, ring };
    return this._relaySkyBeacon;
  },

  deployOrbitalRelay() {
    if (!this.active || !this.toolFxGroup) return false;
    const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
    if (!prog?.hasGadget?.('orbital_relay')) {
      if (typeof showBanner === 'function') {
        showBanner('🛰 <b>Orbital Relay Probe</b> unlocks at Explorer Lv.8 or in the Hangar (85 ◆).', 3.0);
      }
      return false;
    }
    const meta = getBodyMeta(this.bodyId);
    if (prog.hasRelay?.(this.bodyId)) {
      if (typeof showBanner === 'function') {
        showBanner(`🛰 <b>${esc(meta.name)} Orbital Relay</b> already in low orbit (+35% permanent scan range active).`, 2.8);
      }
      return false;
    }

    // Clean any active launch animation before starting a fresh one
    if (this._relayLaunch) {
      this.toolFxGroup.remove(this._relayLaunch.grp);
      disposeTree(this._relayLaunch.grp);
      this._relayLaunch = null;
    }

    // Build miniature glowing 3D micro-satellite probe (all local geometries disposed cleanly after ascent)
    const grp = new THREE.Group();
    const goldM = sciFiMat(0xf5c542, { roughness: 0.2, metalness: 0.9, emissive: 0x6b4508, emissiveIntensity: 0.35, env: 0.85 });
    const panelM = sciFiMat(0x1e56b8, { roughness: 0.16, metalness: 0.84, emissive: 0x164e8c, emissiveIntensity: 0.32 });
    const chromeM = sciFiMat(0xc8d4e4, { roughness: 0.18, metalness: 0.92 });
    const cyanM = new THREE.MeshBasicMaterial({ color: 0x6ef6ff });
    const plumeM = new THREE.MeshBasicMaterial({
      color: 0x58f2ff, transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });

    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.56, 8), goldM);
    grp.add(bus);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.06, 0.10, 14), chromeM);
    dish.position.y = 0.34;
    grp.add(dish);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), cyanM);
    beacon.position.y = 0.44;
    grp.add(beacon);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 28), plumeM);
    haloRing.rotation.x = Math.PI / 2;
    grp.add(haloRing);

    // Folding twin solar wing paddles
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.26, 0.04, 0);
    const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.028, 0.28), panelM);
    lwMesh.position.x = -0.38;
    leftWing.add(lwMesh);
    leftWing.rotation.z = Math.PI * 0.46;
    const rightWing = new THREE.Group();
    rightWing.position.set(0.26, 0.04, 0);
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.028, 0.28), panelM);
    rwMesh.position.x = 0.38;
    rightWing.add(rwMesh);
    rightWing.rotation.z = -Math.PI * 0.46;
    grp.add(leftWing, rightWing);

    // Miniature thruster plume cone below the bus
    const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.015, 1.35, 10), plumeM);
    plume.position.y = -0.96;
    grp.add(plume);

    const sx = this.pos.x + Math.sin(this.yaw) * 2.6;
    const sz = this.pos.z + Math.cos(this.yaw) * 2.6;
    const sy = this.getHeight(sx, sz) + 0.85;
    grp.position.set(sx, sy, sz);
    this.toolFxGroup.add(grp);
    this._relayLaunch = {
      grp, leftWing, rightWing, haloRing, plume, plumeM,
      startPos: new THREE.Vector3(sx, sy, sz),
      t: 0, dur: 4.4
    };

    // Launch bursts + ascending harmonic telemetry chord
    this.fx?.burst?.(new THREE.Vector3(sx, sy, sz), {
      count: 34, speed: 6.2, size: 0.38, life: 0.85, colors: [0x58f2ff, 0xffd24a, 0xffffff]
    });
    try {
      audio?.tone?.(220, { type: 'sawtooth', dur: 0.65, vol: 0.11, slide: 660, echo: true });
      audio?.tone?.(587.33, { type: 'sine', dur: 0.42, vol: 0.10, at: 0.16, slide: 1174.66, echo: true });
    } catch {}

    // Persist SAVE.relays[bodyId], award +25 XP, boost local scan range +35%, record Journal entry
    prog.deployRelay(this.bodyId);
    const rpg = prog.tuning?.();
    this.magnetR = Math.max(this.magnetR || 4.2, Math.round((rpg?.surfMagnet || 4.2) * 1.35 * 10) / 10);
    if (typeof showBanner === 'function') {
      showBanner(`🛰 <b>Orbital Relay Launched over ${esc(meta.name)}!</b> · Permanent <b>+35% scan range</b> · <b>+25 XP</b>`, 4.4);
    }
    if (!$('eva-lab-card')?.classList.contains('hidden')) this.openPhysicsLab();
    if (typeof SurfaceOutpost !== 'undefined' && SurfaceOutpost.barOpen) SurfaceOutpost._renderBar?.();
    return true;
  },

  // --- Tool 4: Aerial Scout Drone (Ingenuity / Dragonfly / Hover Drone) ----
  _launchScoutDrone() {
    if (this.scan) this.cancelScan();
    const isMars = this.bodyId === 'mars';
    const isTitan = this.bodyId === 'titan';
    if (!this.drone) {
      const grp = new THREE.Group();
      const dark = sciFiMat(0x1f2937, { roughness: 0.36, metalness: 0.72, env: 0.4 });
      const titanMat = sciFiMat(0xdbe4f0, { roughness: 0.18, metalness: 0.9, emissive: 0x334155, emissiveIntensity: 0.24, env: 0.75 });
      const goldFoil = sciFiMat(0xffcf4a, { roughness: 0.16, metalness: 0.92, emissive: 0x9c640c, emissiveIntensity: 0.42, env: 0.88, rimColor: 0xffeaa0, rimStrength: 0.55 });
      const tipWhite = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      const tipAmber = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const tipCyan = new THREE.MeshBasicMaterial({ color: 0x7ef6ff });
      const rotors = [];
      const strobes = [];
      const makeBlade = (span, chord, tipMat) => {
        const bg = new THREE.Group();
        bg.add(new THREE.Mesh(new THREE.BoxGeometry(span, 0.026, chord), dark));
        for (const s of [-1, 1]) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(span * 0.11, 0.032, chord * 1.06), tipMat);
          stripe.position.x = s * (span * 0.42);
          bg.add(stripe);
          const inner = new THREE.Mesh(new THREE.BoxGeometry(span * 0.045, 0.031, chord * 1.04), tipWhite);
          inner.position.x = s * (span * 0.31);
          bg.add(inner);
        }
        return bg;
      };
      if (isTitan) {
        // Dragonfly: pearl-white + gold-foil thermal bus, angled aft RTG fin radiator block,
        // bright cyan nav LEDs & dual counter-rotating coaxial rotor rings
        const pearl = sciFiMat(0xf4f8ff, { roughness: 0.2, metalness: 0.28, emissive: 0x475569, emissiveIntensity: 0.24, env: 0.58, rimColor: 0x8ef3ff, rimStrength: 0.5 });
        const rtgWarm = sciFiMat(0x2d3748, { roughness: 0.34, metalness: 0.82, emissive: 0x7c2d12, emissiveIntensity: 0.28 });
        const finGlow = sciFiMat(0xf59e0b, { roughness: 0.28, metalness: 0.7, emissive: 0xd97706, emissiveIntensity: 0.45 });
        const upperShell = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 1.38), pearl);
        upperShell.position.set(0, 0.09, 0.04); grp.add(upperShell);
        const foilBand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 1.24), goldFoil);
        foilBand.position.set(0, -0.09, 0.02); grp.add(foilBand);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.36), pearl);
        nose.position.set(0, 0.03, 0.78); nose.rotation.x = 0.24; grp.add(nose);
        const visorBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.06), dark);
        visorBar.position.set(0, 0.05, 0.94); grp.add(visorBar);
        // Dorsal high-gain dish antenna (stowed forward angle)
        const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 8), titanMat);
        dishMast.position.set(0, 0.26, 0.12); grp.add(dishMast);
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.06, 0.06, 16), pearl);
        dish.position.set(0, 0.34, 0.12); dish.rotation.x = 0.22; grp.add(dish);
        // Angled aft MMRTG nuclear thermal fin radiator block
        const rtg = new THREE.Group();
        rtg.position.set(0, 0.06, -0.82); rtg.rotation.x = -0.46;
        rtg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.62, 12), rtgWarm));
        for (let fi = 0; fi < 6; fi++) {
          const fa = (fi / 6) * Math.PI * 2;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.14), finGlow);
          fin.position.set(Math.sin(fa) * 0.2, 0, Math.cos(fa) * 0.2);
          fin.rotation.y = fa;
          rtg.add(fin);
        }
        const rtgCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.08, 12), goldFoil);
        rtgCap.position.y = 0.34; rtg.add(rtgCap);
        grp.add(rtg);
        // Quad booms with dual counter-rotating coaxial rotors + sleek cyan shroud/blur rings
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const ringSolidMat = sciFiMat(0xe2e8f0, { roughness: 0.22, metalness: 0.78, emissive: 0x0e7490, emissiveIntensity: 0.22 });
        for (const [sx, sz] of [[-0.86, -0.54], [0.86, -0.54], [-0.86, 0.56], [0.86, 0.56]]) {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.86, 8), titanMat);
          arm.rotation.z = Math.PI / 2; arm.position.set(sx * 0.52, 0.06, sz); grp.add(arm);
          const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.26, 10), goldFoil);
          pod.position.set(sx, 0.12, sz); grp.add(pod);
          const blTop = makeBlade(0.92, 0.085, tipCyan);
          blTop.position.set(sx, 0.27, sz); grp.add(blTop); rotors.push(blTop);
          const blBot = makeBlade(0.88, 0.08, tipAmber);
          blBot.position.set(sx, -0.02, sz); blBot.rotation.y = Math.PI / 2; grp.add(blBot); rotors.push(blBot);
          // Protective / glowing dual rotor rings
          const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.018, 8, 28), ringSolidMat);
          shroud.rotation.x = Math.PI / 2; shroud.position.set(sx, 0.12, sz); grp.add(shroud);
          const blurTop = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.47, 24), ringMat);
          blurTop.rotation.x = -Math.PI / 2; blurTop.position.set(sx, 0.27, sz); grp.add(blurTop);
          const blurBot = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.45, 24), ringMat);
          blurBot.rotation.x = -Math.PI / 2; blurBot.position.set(sx, -0.02, sz); grp.add(blurBot);
        }
        // Twin landing skids
        for (const sx of [-0.46, 0.46]) {
          const skid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.52), titanMat);
          skid.position.set(sx, -0.34, 0.04); grp.add(skid);
          for (const sz of [-0.42, 0.42]) {
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.30, 6), titanMat);
            strut.position.set(sx * 0.85, -0.21, sz); strut.rotation.z = sx > 0 ? 0.38 : -0.38; grp.add(strut);
          }
        }
        // Bright cyan nose & tail nav LEDs with additive halos
        for (const [lx, ly, lz, sc] of [[0, 0.06, 0.99, 0.095], [-0.26, 0.06, 0.94, 0.05], [0.26, 0.06, 0.94, 0.05], [0, 0.24, -0.64, 0.06]]) {
          const led = new THREE.Mesh(new THREE.SphereGeometry(sc, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4ef6ff }));
          led.position.set(lx, ly, lz); grp.add(led);
          const halo = new THREE.Mesh(new THREE.SphereGeometry(sc * 2.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4ef6ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
          halo.position.set(lx, ly, lz); grp.add(halo); strobes.push(halo);
        }
      } else {
        // Ingenuity (Mars): bright warm gold Kapton foil body + metallic titanium mast +
        // glowing emerald strobe beacon + high-contrast rotor tip stripes
        const bodyMat = isMars ? goldFoil : sciFiMat(0x6ee7ff, { roughness: 0.24, metalness: 0.62, emissive: 0x0e7490, emissiveIntensity: 0.32, rimColor: 0xcffafe, rimStrength: 0.5 });
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.40, 0.54), bodyMat);
        grp.add(hull);
        const topCollar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.58), titanMat);
        topCollar.position.y = 0.19; grp.add(topCollar);
        const botPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), dark);
        botPlate.position.y = -0.22; grp.add(botPlate);
        // Side thermal foil radiator panels & forward navcam ring
        for (const s of [-1, 1]) {
          const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.38), isMars ? titanMat : goldFoil);
          sideTrim.position.set(s * 0.275, 0, 0); grp.add(sideTrim);
        }
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 12), titanMat);
        lens.rotation.x = Math.PI / 2; lens.position.set(0, -0.06, 0.28); grp.add(lens);
        // Metallic titanium coaxial mast + swashplate hubs
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 10), titanMat);
        mast.position.y = 0.44; grp.add(mast);
        const blurMat = new THREE.MeshBasicMaterial({ color: isMars ? 0xffe49e : 0x7ef6ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        for (const [ri, ry] of [[0, 0.40], [1, 0.58]]) {
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.05, 10), titanMat);
          hub.position.y = ry; grp.add(hub);
          const bl = makeBlade(2.05, 0.12, isMars ? tipAmber : tipCyan);
          bl.position.y = ry; bl.rotation.y = ri * (Math.PI / 2); grp.add(bl); rotors.push(bl);
          const disc = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.02, 28), blurMat);
          disc.rotation.x = -Math.PI / 2; disc.position.y = ry; grp.add(disc);
        }
        // Gold-framed blue photovoltaic solar cap above upper rotor
        const solarFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.50), isMars ? goldFoil : titanMat);
        solarFrame.position.y = 0.74; grp.add(solarFrame);
        const solar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.046, 0.42), sciFiMat(0x2563eb, { roughness: 0.16, metalness: 0.85, emissive: 0x1d4ed8, emissiveIntensity: 0.34 }));
        solar.position.y = 0.745; grp.add(solar);
        // 4 spider carbon landing legs + bright titanium foot pads
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + Math.PI / 4;
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.72, 6), dark);
          leg.position.set(Math.cos(a) * 0.40, -0.32, Math.sin(a) * 0.40);
          leg.rotation.set(Math.sin(a) * 0.58, 0, -Math.cos(a) * 0.58);
          grp.add(leg);
          const foot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), titanMat);
          foot.position.set(Math.cos(a) * 0.59, -0.60, Math.sin(a) * 0.59);
          grp.add(foot);
        }
        // Glowing emerald strobe beacon (front + dorsal top cap + aft) with pulsing halo
        const strobeCol = isMars ? 0x34f5a4 : 0x55f0ff;
        for (const [lx, ly, lz, sc] of [[0, 0.07, 0.31, 0.095], [0, 0.80, 0, 0.07], [0, 0.07, -0.31, 0.065]]) {
          const led = new THREE.Mesh(new THREE.SphereGeometry(sc, 10, 8), new THREE.MeshBasicMaterial({ color: strobeCol }));
          led.position.set(lx, ly, lz); grp.add(led);
          const halo = new THREE.Mesh(new THREE.SphereGeometry(sc * 2.5, 10, 8), new THREE.MeshBasicMaterial({ color: strobeCol, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false }));
          halo.position.set(lx, ly, lz); grp.add(halo); strobes.push(halo);
        }
      }
      this.toolFxGroup.add(grp);
      this.drone = {
        active: false, grp, rotors, strobes,
        name: isMars ? 'Ingenuity Helicopter' : isTitan ? 'Dragonfly Rotorcraft' : 'EVA Scout Drone',
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: this.yaw
      };
    }
    this.drone.active = true;
    this.drone.grp.visible = true;
    this.nearFeature = null;
    this.nearBase = false;
    this.nearShip = false;
    this.drone.pos.set(this.pos.x, this.pos.y + 4.2, this.pos.z);
    this.drone.vel.set(0, 0, 0);
    this.drone.yaw = this.yaw;
    const rpgDr = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    let wingHint = '';
    if (rpgDr?.droneAutoHighlight && Array.isArray(this.features)) {
      let nearUn = null, bestD = Infinity;
      for (const f of this.features) {
        if (f.scanned) continue;
        const d = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
        if (d < bestD) { bestD = d; nearUn = f; }
      }
      if (nearUn) {
        wingHint = ` · ✦ Wingman Lock → <b>${esc(nearUn.def.name)}</b> (${Math.round(bestD)} m)`;
      }
    }
    const vacHint = rpgDr && rpgDr.droneMagnet >= 22 ? ` · ${rpgDr.droneMagnet}m Vacuum` : '';
    showBanner(`<b>${this.drone.name} airborne!</b> · WASD fly · <b>Space / F</b> altitude${wingHint}${vacHint} · Press <b>1</b> to return`, 4.0);
  },

  recallScoutDrone() {
    if (!this.drone) return;
    this.drone.active = false;
    this.drone.grp.visible = false;
    if (this._droneBeacon) this._droneBeacon.grp.visible = false;
    showBanner(`${this.drone.name} docked back to EVA pack.`, 1.8);
  },

  _ensureDroneBeacon() {
    if (this._droneBeacon) return this._droneBeacon;
    const grp = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38f2ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.5, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.35, 16, 10, 1, true), beamMat);
    beam.position.y = 8.0;
    grp.add(ring, beam);
    grp.visible = false;
    this.toolFxGroup.add(grp);
    this._droneBeacon = { grp, ring, ringMat, beamMat };
    return this._droneBeacon;
  },

  _updateScoutDrone(dt, t, input, callbacks) {
    const dr = this.drone;
    const rpg = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    const spdMul = rpg?.droneSpeedMul || 1.0;
    const rangeMul = rpg?.droneRangeMul || 1.0;
    const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
    const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
    const spd = (input.jetpack ? 32 : 20) * spdMul;
    const gx = (fwdX * input.my + rgtX * input.mx) * spd;
    const gz = (fwdZ * input.my + rgtZ * input.mx) * spd;
    const gy = (input.climb || 0) * 14 * Math.min(1.5, spdMul);
    dr.vel.x = damp(dr.vel.x, gx, 5.5, dt);
    dr.vel.z = damp(dr.vel.z, gz, 5.5, dt);
    dr.vel.y = damp(dr.vel.y, gy, 6.0, dt);
    dr.pos.x = clamp(dr.pos.x + dr.vel.x * dt, -118, 118);
    dr.pos.z = clamp(dr.pos.z + dr.vel.z * dt, -118, 118);
    const minY = this.getHeight(dr.pos.x, dr.pos.z) + 1.8;
    const maxCeil = minY + Math.round(42 * Math.min(2.0, rangeMul));
    dr.pos.y = clamp(dr.pos.y + dr.vel.y * dt, minY, maxCeil);
    const hSpd = Math.hypot(dr.vel.x, dr.vel.z);
    if (hSpd > 0.8) dr.yaw = Math.atan2(dr.vel.x, dr.vel.z);
    dr.grp.position.set(dr.pos.x, dr.pos.y + Math.sin(t * 4.2) * 0.14, dr.pos.z);
    dr.grp.rotation.set(clamp(hSpd * 0.015, 0, 0.28), dr.yaw, clamp(-input.mx * 0.18, -0.25, 0.25));
    dr.rotors.forEach((r, i) => { r.rotation.y += (i % 2 ? -1 : 1) * dt * 36 * Math.min(1.4, spdMul); });
    if (dr.strobes) {
      const pulse = 0.65 + 0.55 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 2);
      for (const h of dr.strobes) {
        h.scale.setScalar(pulse);
        h.material.opacity = 0.25 + 0.45 * (pulse - 0.65);
      }
    }

    // Drone Mk.II+ Auto-Highlight nearest unexplored landmark
    if (rpg?.droneAutoHighlight && Array.isArray(this.features)) {
      let nearUn = null, bestD = Infinity;
      for (const f of this.features) {
        if (f.scanned) continue;
        const d = Math.hypot(f.pos.x - dr.pos.x, f.pos.z - dr.pos.z);
        if (d < bestD) { bestD = d; nearUn = f; }
      }
      if (nearUn) {
        const b = this._ensureDroneBeacon();
        b.grp.visible = true;
        b.grp.position.set(nearUn.pos.x, this.getHeight(nearUn.pos.x, nearUn.pos.z), nearUn.pos.z);
        b.ring.scale.setScalar(1.0 + Math.sin(t * 4.2) * 0.18);
        b.beamMat.opacity = 0.26 + Math.sin(t * 3.5) * 0.12;
      } else if (this._droneBeacon) {
        this._droneBeacon.grp.visible = false;
      }
    } else if (this._droneBeacon) {
      this._droneBeacon.grp.visible = false;
    }

    // Drone Mk.II–IV Autonomous Sample / Crystal Vacuum (10m Mk.II -> 22m Mk.III -> 26m Mk.IV!)
    const vacR = rpg?.droneMagnet || 0;
    if (vacR > 0 && Array.isArray(this.samples)) {
      for (const s of this.samples) {
        if (s.taken || !s.mesh) continue;
        const dx = s.mesh.position.x - dr.pos.x;
        const dz = s.mesh.position.z - dr.pos.z;
        const dPlanar = Math.hypot(dx, dz);
        const d3 = s.mesh.position.distanceTo(dr.pos);
        if (dPlanar < vacR && d3 < vacR + 18) {
          s.mesh.position.lerp(dr.pos, clamp(dt * 5.2, 0, 1));
          if (Math.random() < 0.22) {
            this.fx?.spawn(s.mesh.position.clone(), { color: 0x38f2ff, size: 0.24, life: 0.32 });
          }
          if (d3 < 3.2) {
            s.taken = true;
            s.mesh.visible = false;
            this.samplesTaken++;
            const acc = s.accent || this.spec?.features?.[0]?.glow || 0x55e8ff;
            this.fx?.burst(dr.pos.clone(), { count: 18, speed: 5.0, size: 0.38, life: 0.70, colors: [acc, 0x38f2ff, 0xffd24a, 0xffffff] });
            callbacks?.onSample?.(this.samplesTaken, this.samples.length, s.specimen);
          }
        }
      }
    }

    this.astronaut?.update(t, 'idle', { dt, grounded: true, groundY: this.getHeight(this.pos.x, this.pos.z), speed: 0, lookTarget: dr.pos });
  },

  _updateDroneCamera(camera, dt) {
    const dr = this.drone;
    const dist = 7.6, pitch = clamp(this.camPitch, 0.12, 0.85);
    const gx = dr.pos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist;
    const gy = dr.pos.y + 1.6 + Math.sin(pitch) * dist;
    const gz = dr.pos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist;
    this.camPos.x = damp(this.camPos.x, gx, 9, dt);
    this.camPos.y = damp(this.camPos.y, Math.max(gy, this.getHeight(gx, gz) + 1.5), 9, dt);
    this.camPos.z = damp(this.camPos.z, gz, 9, dt);
    this.camLook.lerp(dr.pos, clamp(dt * 12, 0, 1));
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  },

  // --- "What If?" Physics & Sound Lab (Live 3D Hammer vs Feather!) ---------
  openPhysicsLab() {
    if (!this.active) return;
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.hideBar();
    const meta = getBodyMeta(this.bodyId);
    const cfg = WORLD_ATMO_LAB[this.bodyId] || { g: Math.max(0.5, numOf(meta.gravity) * 9.81 || 2.5), drag: 0.02, sound: 'vacuum', freq: 200, vol: 0, note: 'Thin or airless world — gravity accelerates every mass nearly equally!' };
    const card = $('eva-lab-card');
    if (!card) return;
    const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
    const hasRelayGadget = !!prog?.hasGadget?.('orbital_relay');
    const relayDeployed = !!prog?.hasRelay?.(this.bodyId);
    const relayBtnHtml = hasRelayGadget
      ? `<button type="button" class="ap-btn ${relayDeployed ? '' : 'land'}" id="btn-deploy-relay" ${relayDeployed ? 'disabled' : ''}>${relayDeployed ? '🛰 Orbital Relay Online (+35% Scan)' : '🛰 Launch Orbital Relay (+35% Scan · +25 XP)'}</button>`
      : '';
    card.innerHTML = `
      <div class="elc-h"><b>⚗ Physics &amp; Sound Lab · ${esc(meta.name)}</b><button type="button" class="elc-x" id="elc-close">✕</button></div>
      <div class="elc-stats"><span>Gravity: <b>${cfg.g < 0.1 ? cfg.g.toFixed(3) : cfg.g.toFixed(2)} m/s²</b></span><span>Air Drag: <b>${cfg.drag === 0 ? 'VACUUM' : cfg.drag.toFixed(2)}</b></span></div>
      <div class="elc-note">${cfg.note}</div>
      <div class="elc-btns">
        <button type="button" class="ap-btn land" id="btn-drop-hf">🔨🪶 Drop Hammer &amp; Feather</button>
        <button type="button" class="ap-btn" id="btn-hear-world">🔊 Hear Sound Here</button>
        ${relayBtnHtml}
      </div>
      <div class="elc-res" id="elc-drop-res">Ready — drops in 3D right beside your astronaut!</div>`;
    card.classList.remove('hidden');
    $('elc-close').onclick = () => this._closeLabCard();
    $('btn-drop-hf').onclick = () => this.startHammerFeatherDrop(cfg);
    $('btn-hear-world').onclick = () => this.playWorldSoundDemo(cfg);
    const relBtn = $('btn-deploy-relay');
    if (relBtn) relBtn.onclick = () => this.deployOrbitalRelay();
  },

  _makeDropBadge(emoji, label, borderHex) {
    const tex = makeCanvasTex(168, 108, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(7, 14, 32, 0.88)';
      ctx.beginPath(); ctx.roundRect(8, 8, w - 16, h - 16, 22); ctx.fill();
      ctx.strokeStyle = borderHex; ctx.lineWidth = 4; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '600 44px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(emoji, w / 2, h * 0.42);
      ctx.font = '700 18px Fredoka, system-ui, sans-serif';
      ctx.fillStyle = borderHex;
      ctx.fillText(label, w / 2, h * 0.78);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(1.48, 0.95, 1);
    return sp;
  },

  startHammerFeatherDrop(cfg) {
    if (this.dropExp) { this.toolFxGroup.remove(this.dropExp.grp); disposeTree(this.dropExp.grp); }
    const grp = new THREE.Group();
    // Spawn ~3.4 units ahead & slightly right of camera/astronaut facing so both objects sit in clear 3rd-person view
    const viewYaw = Number.isFinite(this.camYaw) ? this.camYaw : (this.yaw + Math.PI);
    const fwdX = -Math.sin(viewYaw), fwdZ = -Math.cos(viewYaw);
    const rgtX = Math.cos(viewYaw), rgtZ = -Math.sin(viewYaw);
    const ox = this.pos.x + fwdX * 3.45 + rgtX * 1.15;
    const oz = this.pos.z + fwdZ * 3.45 + rgtZ * 1.15;
    const gy = this.getHeight(ox, oz);
    const laneX = 0.96;
    const dropH = 5.2;
    const hPadY = this.getHeight(ox - rgtX * laneX, oz - rgtZ * laneX) - gy + 0.08;
    const fPadY = this.getHeight(ox + rgtX * laneX, oz + rgtZ * laneX) - gy + 0.08;

    // Two thin translucent gold/cyan vertical drop-height guide poles + release-height rings + ground landing pad rings
    const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, 6.2, 6);
    const poleMatH = new THREE.MeshBasicMaterial({ color: 0xffcf54, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const poleMatF = new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const poleH = new THREE.Mesh(poleGeo, poleMatH); poleH.position.set(-laneX, hPadY + 3.1, 0);
    const poleF = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.2, 6), poleMatF); poleF.position.set(laneX, fPadY + 3.1, 0);
    grp.add(poleH, poleF);

    const makePad = (px, py, col) => {
      const pg = new THREE.Group();
      pg.position.set(px, py, 0);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.64, 32),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      ring.rotation.x = -Math.PI / 2;
      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 24),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      fill.rotation.x = -Math.PI / 2;
      const topMark = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.27, 20),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      topMark.rotation.x = -Math.PI / 2;
      topMark.position.y = dropH + 0.35;
      pg.add(ring, fill, topMark);
      return { pg, ring };
    };
    const padH = makePad(-laneX, hPadY, 0xffcf54);
    const padF = makePad(laneX, fPadY, 0x6ee7ff);
    grp.add(padH.pg, padF.pg);

    // 3D Hammer (~1.9x scale, high-contrast bright metallic head + warm-amber handle + additive rim aura ring)
    const ham = new THREE.Group();
    const handleMat = sciFiMat(0xffa933, { roughness: 0.28, metalness: 0.22, emissive: 0x8a4200, emissiveIntensity: 0.48, rimColor: 0xffe08a, rimStrength: 0.55 });
    const gripMat = sciFiMat(0x273244, { roughness: 0.55, metalness: 0.3 });
    const headMat = sciFiMat(0xf4f7fc, { metalness: 0.88, roughness: 0.14, emissive: 0x38bdf8, emissiveIntensity: 0.34, env: 0.9, rimColor: 0xffffff, rimStrength: 0.65 });
    const brassMat = sciFiMat(0xffd166, { metalness: 0.9, roughness: 0.18, emissive: 0x996008, emissiveIntensity: 0.35 });
    const hMesh = new THREE.Group();
    hMesh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.68, 10), handleMat));
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.22, 8), gripMat);
    grip.position.y = -0.22; hMesh.add(grip);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.19, 0.19), headMat);
    head.position.y = 0.28; hMesh.add(head);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10), brassMat);
      cap.rotation.z = Math.PI / 2; cap.position.set(s * 0.22, 0.28, 0); hMesh.add(cap);
    }
    hMesh.rotation.z = -0.35;
    ham.add(hMesh);
    const hamAuraMat = new THREE.MeshBasicMaterial({ color: 0xffcf54, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const hamAura = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 8, 28), hamAuraMat);
    ham.add(hamAura);
    const hamAura2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.02, 8, 28), hamAuraMat);
    hamAura2.rotation.y = Math.PI / 2; ham.add(hamAura2);
    ham.scale.setScalar(1.9);
    const hamBaseY = hPadY + 0.56;
    ham.position.set(-laneX, hamBaseY + dropH, 0);

    // 3D Feather (~1.9x scale, high-contrast ivory-gold sculpted vane + additive cyan rim aura ring)
    const fea = new THREE.Group();
    const fMesh = new THREE.Group();
    const quill = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.009, 0.72, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    quill.rotation.z = Math.PI / 2; fMesh.add(quill);
    const vaneMat = new THREE.MeshBasicMaterial({ color: 0xfffde4 });
    const vaneHiMat = new THREE.MeshBasicMaterial({ color: 0xdff9ff });
    const vaneL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.028, 0.16), vaneMat);
    vaneL.position.set(0.06, 0.012, 0.085); vaneL.rotation.x = 0.14; fMesh.add(vaneL);
    const vaneR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.028, 0.16), vaneHiMat);
    vaneR.position.set(0.06, 0.012, -0.085); vaneR.rotation.x = -0.14; fMesh.add(vaneR);
    const vaneTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.18), vaneMat);
    vaneTip.position.set(0.32, 0.015, 0); vaneTip.rotation.y = Math.PI / 4; fMesh.add(vaneTip);
    fMesh.rotation.x = 0.42; // tilted slightly toward camera for instant silhouette readability
    fea.add(fMesh);
    const feaAuraMat = new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const feaAura = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 8, 28), feaAuraMat);
    fea.add(feaAura);
    const feaAura2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 8, 28), feaAuraMat);
    feaAura2.rotation.y = Math.PI / 2; fea.add(feaAura2);
    fea.scale.setScalar(1.9);
    const feaBaseY = fPadY + 0.34;
    fea.position.set(laneX, feaBaseY + dropH, 0);

    // Floating tracking badge sprites (offset slightly outward & above each mesh so nothing is occluded)
    const hamBadge = this._makeDropBadge('🔨', 'HAMMER', '#ffcf54');
    hamBadge.position.set(-laneX - 0.58, hamBaseY + dropH + 0.95, 0);
    const feaBadge = this._makeDropBadge('🪶', 'FEATHER', '#6ee7ff');
    feaBadge.position.set(laneX + 0.58, feaBaseY + dropH + 0.95, 0);

    grp.add(ham, fea, hamBadge, feaBadge);
    grp.position.set(ox, gy, oz);
    grp.rotation.y = viewYaw;
    this.toolFxGroup.add(grp);
    this.dropExp = {
      grp, ham, fea, hamBadge, feaBadge, padH: padH.ring, padF: padF.ring,
      hamAura, feaAura, laneX, hamBaseY, feaBaseY, hPadY, fPadY,
      hy: dropH, fy: dropH, hv: 0, fv: 0, ht: null, ft: null, hFlash: 0, fFlash: 0,
      t: 0, cfg, life: 6.5
    };
    const r = $('elc-drop-res');
    if (r) r.textContent = 'Dropping from 5.2 m…';
  },

  playWorldSoundDemo(cfg) {
    try {
      audio.unlock();
      const ctx = audio.ctx;
      const r = $('elc-drop-res');
      if (cfg.sound === 'vacuum') {
        if (r) r.innerHTML = '🔇 <b>Total silence!</b> Sound needs air molecules to vibrate — astronauts talk via radio.';
        return;
      }
      if (!ctx || audio.muted) return;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = cfg.freq;
      flt.connect(audio.master || ctx.destination);
      const pitchShift = (this.bodyId === 'jupiter' || this.bodyId === 'saturn') ? 1.38 : this.bodyId === 'venus' ? 0.72 : 1.0;
      const now = ctx.currentTime + 0.03;
      [261.6, 329.6, 392.0, 523.25].forEach((f, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f * pitchShift;
        g.gain.setValueAtTime(0.0001, now + i * 0.16);
        g.gain.linearRampToValueAtTime(cfg.vol, now + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.45);
        osc.connect(g); g.connect(flt);
        osc.start(now + i * 0.16); osc.stop(now + i * 0.16 + 0.48);
      });
      if (r) r.innerHTML = `🔊 Playing C-major chord filtered through <b>${esc(getBodyMeta(this.bodyId).name)}</b>’s atmosphere (cutoff ${cfg.freq} Hz)!`;
    } catch {}
  },

  _updateV5Tools(dt, t) {
    if (this._radarCd > 0) this._radarCd = Math.max(0, this._radarCd - dt);
    if (this._radarPulse) {
      const rp = this._radarPulse;
      rp.t += dt;
      const u = rp.t / rp.dur;
      if (u >= 1) {
        this.toolFxGroup.remove(rp.grp);
        disposeTree(rp.grp);
        this._radarPulse = null;
        $('btn-eva-radar')?.classList.remove('on');
      } else {
        const ease = 1 - Math.pow(1 - u, 2.2);
        const rad = 1.2 + ease * rp.maxR;
        const fade = Math.pow(1 - u, 1.35);
        rp.dome.scale.set(rad, Math.min(24, rad * 0.42), rad);
        rp.domeMat.opacity = 0.24 * fade;
        rp.torus.scale.setScalar(rad);
        rp.torusMat.opacity = 0.92 * fade;
        rp.ring.scale.setScalar(rad * 0.94);
        rp.ringMat.opacity = 0.52 * fade;
        for (const pm of rp.pingMats) {
          const hit = rad >= pm.dist * 0.55 ? clamp((rad - pm.dist * 0.55) / 14, 0, 1) : 0;
          pm.mat.opacity = hit * fade * 0.85;
          if (pm.halo) pm.halo.scale.setScalar(1.0 + Math.sin(t * 7.0) * 0.16);
        }
      }
    }
    if (this._relayLaunch) {
      const rl = this._relayLaunch;
      rl.t += dt;
      const u = rl.t / rl.dur;
      if (u >= 1) {
        this.fx?.burst?.(rl.grp.position.clone(), { count: 24, speed: 7.0, size: 0.45, life: 0.85, colors: [0x6ef6ff, 0xffd24a, 0xffffff] });
        this.toolFxGroup.remove(rl.grp);
        disposeTree(rl.grp);
        this._relayLaunch = null;
        this._ensureRelaySkyBeacon();
      } else {
        const rise = u * u * 124 + u * 12;
        rl.grp.position.set(rl.startPos.x + Math.sin(u * 4.2) * 1.4, rl.startPos.y + rise, rl.startPos.z - u * 14);
        rl.grp.rotation.y += dt * (2.6 + u * 3.8);
        rl.haloRing.rotation.z += dt * 5.2;
        const unfold = clamp((u - 0.16) / 0.36, 0, 1);
        rl.leftWing.rotation.z = lerp(Math.PI * 0.46, 0.04, unfold);
        rl.rightWing.rotation.z = lerp(-Math.PI * 0.46, -0.04, unfold);
        rl.plume.scale.set(1, 0.7 + u * 1.4 + Math.sin(t * 48) * 0.2, 1);
        rl.plumeM.opacity = clamp(0.9 - u * 0.55, 0.15, 0.92);
        if (u < 0.72 && Math.random() < 0.72) {
          this.fx?.spawn?.(rl.grp.position.clone().add(new THREE.Vector3(0, -1.1, 0)), {
            color: Math.random() < 0.65 ? 0x6ef6ff : 0xffd24a, size: 0.34, life: 0.42
          });
        }
      }
    }
    if (this._relaySkyBeacon) {
      const sb = this._relaySkyBeacon;
      const ang = t * 0.18;
      sb.grp.position.set(this.pos.x + Math.cos(ang) * 78, 76 + Math.sin(ang * 2) * 4, this.pos.z + Math.sin(ang) * 78);
      sb.ring.rotation.z = t * 2.2;
      sb.haloMat.opacity = 0.48 + 0.38 * Math.sin(t * 4.5);
    }
    if (this.seismicWave) {
      const sw = this.seismicWave;
      sw.t += dt;
      const u = sw.t / sw.dur;
      if (u >= 1) { this.toolFxGroup.remove(sw.mesh); disposeTree(sw.mesh); this.seismicWave = null; }
      else { sw.mesh.scale.setScalar(1 + u * 26); sw.mat.opacity = (1 - u) * 0.85; }
    }
    if (this._dualDrillFx) {
      const df = this._dualDrillFx;
      df.t += dt;
      const u = df.t / df.dur;
      if (u >= 1) { this.toolFxGroup.remove(df.grp); disposeTree(df.grp); this._dualDrillFx = null; }
      else {
        const op = (1 - u) * 0.85;
        df.grp.rotation.y = t * 8.0;
        for (const m of df.mats) m.opacity = op;
      }
    }
    if (this._veinBurst) {
      const vb = this._veinBurst;
      vb.t += dt;
      const u = vb.t / vb.dur;
      if (u >= 1) { this.toolFxGroup.remove(vb.grp); disposeTree(vb.grp); this._veinBurst = null; }
      else {
        for (const sh of vb.shards) {
          sh.vy -= 11.5 * dt;
          sh.m.position.x += sh.vx * dt;
          sh.m.position.z += sh.vz * dt;
          sh.m.position.y = Math.max(sh.baseY + 0.15, sh.m.position.y + sh.vy * dt);
          sh.m.rotation.y += dt * 4.5;
        }
        const op = u > 0.65 ? clamp((1 - u) / 0.35, 0, 1) : 0.95;
        for (const m of vb.mats) m.opacity = op;
      }
    }
    if (this.dropExp) {
      const ex = this.dropExp;
      const sdt = Math.min(dt, 0.05) * (ex.cfg.timeScale || 1);
      ex.t += sdt;
      const g = ex.cfg.g;
      const spin = 1 + Math.sin(t * 7) * 0.08;
      if (ex.hamAura) ex.hamAura.scale.setScalar(spin);
      if (ex.feaAura) ex.feaAura.scale.setScalar(spin);
      if (ex.ht === null) {
        ex.hv += g * sdt;
        ex.hy -= ex.hv * sdt;
        if (ex.hy <= 0) {
          ex.hy = 0; ex.ht = ex.t; ex.hFlash = 1;
          audio?.tone(185, { type: 'triangle', dur: 0.18, vol: 0.14, slide: 85 });
          ex.grp.updateMatrixWorld();
          const wPos = ex.grp.localToWorld(new THREE.Vector3(-ex.laneX, ex.hPadY + 0.18, 0));
          this.fx?.burst(wPos, { count: 34, speed: 6.4, size: 0.44, life: 0.9, colors: [0xffcf54, 0xff9f43, 0xffffff] });
        }
        ex.ham.position.y = ex.hamBaseY + ex.hy;
        ex.hamBadge.position.set(-ex.laneX - 0.58, ex.hamBaseY + ex.hy + 0.95, 0);
      }
      if (ex.ft === null) {
        const drag = ex.cfg.drag;
        ex.fv += (g - drag * ex.fv * 2.2) * sdt;
        ex.fy -= ex.fv * sdt;
        const sway = drag > 0.02 ? Math.sin(ex.t * 4.5) * 0.34 : 0;
        if (ex.fy <= 0) {
          ex.fy = 0; ex.ft = ex.t; ex.fFlash = 1;
          audio?.tone(740, { type: 'sine', dur: 0.16, vol: 0.11, slide: 960 });
          ex.grp.updateMatrixWorld();
          const wPos = ex.grp.localToWorld(new THREE.Vector3(ex.laneX + sway, ex.fPadY + 0.18, 0));
          this.fx?.burst(wPos, { count: 30, speed: 5.4, size: 0.40, life: 0.9, colors: [0x6ee7ff, 0xfef9c3, 0xffffff] });
        }
        ex.fea.position.set(ex.laneX + sway, ex.feaBaseY + ex.fy, 0);
        ex.fea.rotation.z = drag > 0.02 && ex.ft === null ? Math.sin(ex.t * 4.5) * 0.45 : 0;
        ex.feaBadge.position.set(ex.laneX + sway + 0.58, ex.feaBaseY + ex.fy + 0.95, 0);
      }
      if (ex.hFlash > 0) {
        ex.hFlash = Math.max(0, ex.hFlash - dt * 2.4);
        ex.padH.scale.setScalar(1 + (1 - ex.hFlash) * 0.95);
        ex.padH.material.opacity = 0.55 + ex.hFlash * 0.45;
      }
      if (ex.fFlash > 0) {
        ex.fFlash = Math.max(0, ex.fFlash - dt * 2.4);
        ex.padF.scale.setScalar(1 + (1 - ex.fFlash) * 0.95);
        ex.padF.material.opacity = 0.55 + ex.fFlash * 0.45;
      }
      if (ex.ht !== null && ex.ft !== null) {
        const res = $('elc-drop-res');
        const diff = Math.abs(ex.ft - ex.ht);
        if (res && !ex.reported) {
          ex.reported = true;
          res.innerHTML = diff < 0.04
            ? `🔨 <b>${ex.ht.toFixed(2)}s</b> vs 🪶 <b>${ex.ft.toFixed(2)}s</b> — <b>DEAD TIE!</b> Galileo &amp; Apollo 15 confirmed!`
            : `🔨 <b>${ex.ht.toFixed(2)}s</b> vs 🪶 <b>${ex.ft.toFixed(2)}s</b> — air drag delayed the feather by <b>+${diff.toFixed(2)}s</b>!`;
        }
        ex.life -= dt;
        if (ex.life <= 0) { this.toolFxGroup.remove(ex.grp); disposeTree(ex.grp); this.dropExp = null; }
      }
    }
    if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.update(dt, t, this);
  }
});

// Keep Hover-Rover (V) cleanly isolated from active Aerial Scout Drone flight,
// and attach Phase 2–3 Hover-Rover hardware, Orbital Relay +35% scan boost,
// Low-G Jet-Glider physics, and Outpost Orbital Relay button cleanly.
(() => {
  const baseToggle = PlanetSurfaceWorld.prototype.toggleRover;
  if (typeof baseToggle === 'function') {
    PlanetSurfaceWorld.prototype.toggleRover = function() {
      if (this.drone?.active) {
        this.recallScoutDrone();
        this.toolMode = 1;
        this.astronaut?.setTool?.('scan');
        this._renderToolBar();
      }
      return baseToggle.call(this);
    };
  }

  // Wrap buildHoverRover synchronously (runs after 06d-rover.js and before 05-game.js!)
  // so both Hangar Rover Preview and Surface Hover-Rover immediately show Mk.II–IV bolt-ons!
  if (typeof buildHoverRover === 'function' && !buildHoverRover._v12HardwareWrapped) {
    const _origBuildRover = buildHoverRover;
    buildHoverRover = function() {
      const model = _origBuildRover.apply(this, arguments);
      try {
        if (model && typeof window !== 'undefined' && typeof window.attachRoverUpgradeHardware === 'function') {
          window.attachRoverUpgradeHardware(model, { rover: model.tier });
        }
      } catch {}
      return model;
    };
    buildHoverRover._v12HardwareWrapped = true;
  }

  // Orbital Relay Probe +35% permanent local scan range boost on worlds with SAVE.relays[bodyId]
  const baseArriveR = PlanetSurfaceWorld.prototype._featureArriveRadius;
  if (typeof baseArriveR === 'function' && !baseArriveR._v12RelayWrapped) {
    PlanetSurfaceWorld.prototype._featureArriveRadius = function(f) {
      const r = baseArriveR.call(this, f);
      const mul = (typeof window !== 'undefined' && (window.Progression || window.RPGProgression)?.relayScanMultiplier?.(this.bodyId)) || 1.0;
      return r * mul;
    };
    PlanetSurfaceWorld.prototype._featureArriveRadius._v12RelayWrapped = true;
  }

  // Phase 2 Gadget 3: Low-G Jet-Glider gentle air-glide physics (-55% fall rate + horizontal air-glide)
  const baseUpdate = PlanetSurfaceWorld.prototype.update;
  if (typeof baseUpdate === 'function' && !baseUpdate._v12GliderWrapped) {
    PlanetSurfaceWorld.prototype.update = function(dt, t, input, callbacks) {
      const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
      const hasGlider = !!prog?.hasGadget?.('jet_glider');
      const preVelY = this.velY;
      const res = baseUpdate.call(this, dt, t, input, callbacks);
      if (!this.active || !this.astronaut) return res;

      const gw = this.astronaut.userData?.gliderWings || this.astronaut.root?.userData?.gliderWings;
      const onFootAir = !this.grounded && !this.rover?.active && !this.drone?.active;
      const holdGlideKey = !!(input && (input.jumpHeld || input.jetpack));
      const isLowG = (this.spec?.gravity ?? 22) <= 14.5;
      const glidingNow = hasGlider && onFootAir && holdGlideKey && (this.velY < 0.8 || !!input?.jetpack) && (this.airT || 0) > 0.12;

      if (glidingNow) {
        const dtC = clamp(dt || 0.016, 0.001, 0.05);
        // Cut fall rate by 55% on low-G moons & Mars (and gentle 35% cushion on heavier worlds)
        if (this.velY < 0 && !input?.jetpack) {
          const cutFactor = isLowG ? 0.55 : 0.35;
          const drop = Math.max(0, preVelY - this.velY);
          this.velY += drop * cutFactor;
          const maxSink = isLowG ? -1.85 : -3.2;
          if (this.velY < maxSink) this.velY = damp(this.velY, maxSink, 9.5, dtC);
        }
        // Boost horizontal air-glide cleanly on low-G moons & Mars
        if (isLowG) {
          const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
          const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
          const inX = (input?.mx || 0), inY = (input?.my || 0);
          let dirX = fwdX * inY + rgtX * inX;
          let dirZ = fwdZ * inY + rgtZ * inX;
          const mag = Math.hypot(dirX, dirZ);
          if (mag > 0.08) {
            dirX /= mag; dirZ /= mag;
          } else {
            dirX = Math.sin(this.yaw); dirZ = Math.cos(this.yaw);
          }
          const glideExtra = 3.6 * dtC;
          this.pos.x = clamp(this.pos.x + dirX * glideExtra, -118, 118);
          this.pos.z = clamp(this.pos.z + dirZ * glideExtra, -118, 118);
          if (this.astronaut.root) {
            this.astronaut.root.position.x = this.pos.x;
            this.astronaut.root.position.z = this.pos.z;
          }
        }
        if (gw && gw.userData?.setDeploy) {
          gw.visible = true;
          gw.userData.setDeploy(damp(gw.userData.deploy || 0, 1.0, 8.0, dtC));
        }
        if (Math.random() < 0.42) {
          const side = Math.random() < 0.5 ? -1.05 : 1.05;
          const wx = Math.cos(this.yaw) * side - Math.sin(this.yaw) * 0.24;
          const wz = -Math.sin(this.yaw) * side - Math.cos(this.yaw) * 0.24;
          this.fx?.spawn?.(new THREE.Vector3(this.pos.x + wx, this.pos.y + 1.18, this.pos.z + wz), {
            color: 0x5ae6a8, size: 0.22, life: 0.34, opacity: 0.58
          });
        }
        this._jetGliderActive = true;
      } else if (this._jetGliderActive || (hasGlider && this.grounded && gw && (gw.userData?.deploy || 0) > 0.01)) {
        const dtC = clamp(dt || 0.016, 0.001, 0.05);
        if (gw && gw.userData?.setDeploy) {
          gw.userData.setDeploy(damp(gw.userData.deploy || 0, 0.0, 9.0, dtC));
        }
        if (this.grounded) this._jetGliderActive = false;
      }
      return res;
    };
    PlanetSurfaceWorld.prototype.update._v12GliderWrapped = true;
  }

  // Deferred hook onto SurfaceOutpost._renderBar (loaded in 20-v6-surface-outpost.js right after this file)
  // so Orbital Relay Probe can be launched right from the Outpost bar when unlocked (0 new HUD bars!)
  Promise.resolve().then(() => {
    try {
      if (typeof SurfaceOutpost !== 'undefined' && typeof SurfaceOutpost._renderBar === 'function' && !SurfaceOutpost._v12RelayBarWrapped) {
        SurfaceOutpost._v12RelayBarWrapped = true;
        const _origRenderBar = SurfaceOutpost._renderBar.bind(SurfaceOutpost);
        SurfaceOutpost._renderBar = function() {
          _origRenderBar();
          const el = this._barEl;
          const surf = this._surface;
          const prog = typeof window !== 'undefined' ? (window.Progression || window.RPGProgression) : null;
          if (!el || !surf || !this.barOpen || !prog?.hasGadget?.('orbital_relay')) return;
          const actRow = el.querySelector('.v6ob-act');
          if (!actRow || actRow.querySelector('#v12-ob-relay')) return;
          const deployed = !!prog.hasRelay?.(surf.bodyId);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.id = 'v12-ob-relay';
          btn.className = 'v6ob-undo';
          btn.style.borderColor = deployed ? 'rgba(90,230,168,0.55)' : 'rgba(110,231,255,0.65)';
          btn.style.color = deployed ? '#6ef7ba' : '#8beeff';
          btn.disabled = deployed;
          btn.textContent = deployed ? '🛰 Relay Online' : '🛰 Launch Relay';
          btn.title = deployed ? 'Orbital Relay active on this world (+35% scan range)' : 'Launch miniature Orbital Relay Probe into low orbit (+35% scan range & +25 XP)';
          btn.onclick = e => { e.stopPropagation(); surf.deployOrbitalRelay?.(); };
          actRow.appendChild(btn);
        };
      }
    } catch {}
  });
})();

// v6.0 / v12.0 Surface hotkeys: 5 (Outpost Builder toggle), R (Subsurface Radar Pulse when unlocked), Escape
if (typeof window !== 'undefined' && !window.__v6SurfaceKeysBound) {
  window.__v6SurfaceKeysBound = true;
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if (typeof G === 'undefined' || G.state !== 'run' || G.phase !== 'surface') return;
    if (G.challengeOpen || G.starChartOpen || (typeof LB !== 'undefined' && LB.open)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'r' && !e.shiftKey) {
      const prog = window.Progression || window.RPGProgression;
      if (prog?.hasGadget?.('subsurface_radar') && typeof surface !== 'undefined' && surface?.active) {
        e.preventDefault();
        e.stopImmediatePropagation();
        surface.triggerSubsurfaceRadar?.();
        return;
      }
    }
    if (k === '5') {
      e.preventDefault();
      if (surface.toolMode === 5 && typeof SurfaceOutpost !== 'undefined' && SurfaceOutpost.barOpen) surface.setEvaTool?.(1);
      else surface.setEvaTool?.(5);
    } else if (k === 'f' && !surface.drone?.active) {
      e.preventDefault();
      const wasOpen = !!window.SurfaceExpedition?.visorOpen;
      window.SurfaceExpedition?.toggleVisor?.();
      if (!wasOpen && (window.Progression || window.RPGProgression)?.hasGadget?.('subsurface_radar')) {
        surface.triggerSubsurfaceRadar?.({ fromSynergy: true, quietBanner: true });
      }
    } else if (k === 'Escape' && window.SurfaceExpedition?.visorOpen) {
      e.preventDefault();
      window.SurfaceExpedition.toggleVisor(false);
    } else if (k === 'Escape' && typeof SurfaceOutpost !== 'undefined' && SurfaceOutpost.barOpen) {
      e.preventDefault();
      surface.setEvaTool?.(1);
    }
  });
}
