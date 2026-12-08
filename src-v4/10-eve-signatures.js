// ============================================================================
// 10-eve-signatures.js — Directional Scanner (D-Scan) expanding holographic
// pulse + 8 authentic deep-space Cosmic Signatures with bespoke 3D models
// (zero ConeGeometry), live signal telemetry, Golden Record lore, and rewards:
//   1. James Webb Space Telescope (Sun-Earth L2)
//   2. Parker Solar Probe (Solar Corona perihelion)
//   3. Halley's Comet Core (links directly into tail-surfing ice collection)
//   4. Ceres Occator Salt Anomaly (Dawn ion relay + brine plume)
//   5. 16 Psyche Mineral Vein (exposed metallic iron-nickel core in Main Belt)
//   6. Saturn's Enceladus Plume (south-polar GPU water-ice geyser)
//   7. Voyager 1 (outer heliosphere + Golden Record + radio telemetry)
//   8. Voyager 2 (southern heliosphere Grand Tour probe + Golden Record)
// ============================================================================

const COSMIC_SIGNATURES = [
  {
    id: 'jwst',
    code: 'L2A-018',
    name: 'James Webb Telescope',
    shortName: 'JWST (L2)',
    kind: 'Infrared Space Observatory',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / ESA / CSA',
    launched: 'Dec 25, 2021',
    au: '1.01 AU (Sun–Earth L2)',
    telemetry: '1.5M km · 40 K mirror · Ka-band 28 Mbps',
    signalFreq: '25.9 GHz Ka-Band',
    rewardCrystals: 25,
    rewardStars: 1,
    color: 0xf6c85f,
    orbitRadius: 6.2,
    scanRange: 26,
    anchor: 'earth_l2',
    summary: 'Orbiting the Sun–Earth L2 balance point 1.5 million km beyond Earth, JWST shields its 18 gold-coated beryllium mirror segments behind a five-layer tennis-court-sized Kapton sunshield cooled to -233 °C.',
    lore: [
      'Captures faint infrared light stretched across 13.5 billion years to image the universe’s very first galaxies.',
      'Each hexagonal mirror weighs 20 kg and adjusts in steps smaller than 1/10,000th the width of a human hair.',
      'Sniffs the chemical fingerprints of exoplanet atmospheres—detecting water vapor, carbon dioxide, and methane.'
    ]
  },
  {
    id: 'parker',
    code: 'SOL-001',
    name: 'Parker Solar Probe',
    shortName: 'Parker Probe',
    kind: 'Heliophysics Corona Skimmer',
    sigClass: 'SPACECRAFT',
    agency: 'NASA / JHU-APL',
    launched: 'Aug 12, 2018',
    au: '0.046 AU (Solar Corona)',
    telemetry: '692,000 km/h · Shield 1,370 °C · Core 29 °C',
    signalFreq: '8.4 GHz X-Band',
    rewardCrystals: 30,
    rewardStars: 1,
    color: 0xffa84c,
    orbitRadius: 6.5,
    scanRange: 28,
    anchor: 'sun_corona',
    summary: 'The fastest human-made object in history, diving directly through the Sun’s scorching million-degree corona protected by an 11.4 cm white-ceramic carbon-composite heat shield.',
    lore: [
      'Uses seven gravity assists past Venus to spiral down to just 6.1 million km above the solar photosphere.',
      'Peak speed of 192 km/s—fast enough to fly from New York to Tokyo in under one minute.',
      'Discovered magnetic "switchbacks"—violent zig-zags in the solar wind that help superheat the corona.'
    ]
  },
  {
    id: 'halley_core',
    code: 'COM-1P',
    name: 'Halley’s Comet Jet',
    shortName: 'Halley Jet',
    kind: 'Active Cometary Anomaly',
    sigClass: 'ANOMALY',
    agency: 'Deep-Space Astrometry',
    launched: 'Next perihelion: 2061',
    au: '0.59 – 35 AU (Eccentric)',
    telemetry: 'Outgassing H₂O/CO · Dual anti-sunward tails',
    signalFreq: 'OH 1.667 GHz Maser',
    rewardCrystals: 20,
    rewardStars: 1,
    color: 0x6ee7ff,
    orbitRadius: 8.5,
    scanRange: 30,
    anchor: 'comet',
    linkedBody: 'comet',
    summary: 'Solar warmth vaporizes ancient water and carbon-monoxide ice inside Halley’s coal-dark nucleus, blasting glowing ion and dust tails straight away from the Sun. Fly through the tail to scoop combo ice shards!',
    lore: [
      'Hint: Exit orbit and fly manually inside the luminous cyan tail to surf the solar wind and harvest ice shards!',
      'Its nucleus reflects only 4% of sunlight—darker than fresh asphalt—until sunlight ignites its icy jets.',
      'Debris shed by Halley creates two annual Earth meteor showers: the Eta Aquariids and the Orionids.'
    ]
  },
  {
    id: 'occator',
    code: 'CER-204',
    name: 'Occator Salt Anomaly',
    shortName: 'Occator Anomaly',
    kind: 'Cryo-Brine Deposit & Dawn Relay',
    sigClass: 'ANOMALY',
    agency: 'NASA / JPL (Dawn)',
    launched: 'Orbited 2015–2018',
    au: '2.77 AU (Main Belt)',
    telemetry: 'Cerealia Facula · Na₂CO₃ bright brine',
    signalFreq: 'Xenon Ion / Albedo 0.5',
    rewardCrystals: 22,
    rewardStars: 1,
    color: 0x9cf0ff,
    orbitRadius: 5.8,
    scanRange: 25,
    anchor: 'ceres',
    linkedBody: 'ceres',
    summary: 'Inside Ceres’s Occator Crater gleams Cerealia Facula—fresh reflective sodium-carbonate salt erupted from a deep subsurface brine reservoir, monitored by the dormant Dawn ion-drive orbiter.',
    lore: [
      'NASA’s Dawn was the first spacecraft ever to orbit two distinct extraterrestrial worlds: Vesta and Ceres.',
      'Its blue xenon ion thrusters pushed with the force of a sheet of paper, yet fired for 5.9 years total!',
      'Dawn stays in high sterile orbit around Ceres for decades to protect its potentially habitable deep brine.'
    ]
  },
  {
    id: 'psyche',
    code: 'BELT-016',
    name: '16 Psyche Mineral Vein',
    shortName: '16 Psyche Vein',
    kind: 'Rare Metallic Protoplanet Core',
    sigClass: 'MINERAL',
    agency: 'NASA / ASU (Psyche)',
    launched: 'Oct 13, 2023 (Arr. 2029)',
    au: '2.92 AU (Main Asteroid Belt)',
    telemetry: '226 km · Fe–Ni Alloy · Radar albedo 0.34',
    signalFreq: '3.2 GHz Radar Reflection',
    rewardCrystals: 28,
    rewardStars: 1,
    color: 0xd8c29d,
    orbitRadius: 6.4,
    scanRange: 26,
    anchor: 'belt_psyche',
    summary: 'A gleaming iron-nickel-rich asteroid in the Main Belt thought to be the battered partial core of an ancient planetary building block—offering a rare glimpse of what hides inside Earth’s own unreachable core.',
    lore: [
      'Dense concentrations of iron, nickel, and rocky silicates scatter dazzling radar echoes across the belt.',
      'NASA’s Psyche mission carries a Deep Space Optical Communications laser that beamed HD data from millions of km away.',
      'Harvesting data from metallic asteroids unlocks the violent early history of planet formation 4.5 billion years ago.'
    ]
  },
  {
    id: 'enceladus_plume',
    code: 'SAT-E02',
    name: 'Enceladus Cryo-Plume',
    shortName: 'Enceladus Plume',
    kind: 'Subsurface Ocean Geyser Jet',
    sigClass: 'ANOMALY',
    agency: 'NASA / ESA (Cassini)',
    launched: 'Discovered 2005',
    au: '9.58 AU (Saturn E-Ring)',
    telemetry: '300 kg/s H₂O ice · Hydrothermal H₂ detected',
    signalFreq: '1.4 GHz Ice-Grain Echo',
    rewardCrystals: 26,
    rewardStars: 1,
    color: 0x8ef2ff,
    orbitRadius: 5.5,
    scanRange: 26,
    anchor: 'enceladus',
    summary: 'Over 100 supersonic water-ice geysers erupt from warm "tiger stripe" fractures at Enceladus’s south pole—feeding Saturn’s entire outer E-ring straight from a hidden global saltwater ocean.',
    lore: [
      'Cassini flew right through these icy plumes and tasted water vapor, salt, silica dust, complex organics, and hydrogen gas.',
      'The molecular hydrogen hints at active warm hydrothermal vents on Enceladus’s rocky ocean floor—just like Earth’s deep sea!',
      'Fresh falling ice crystals make Enceladus the most reflective world in our Solar System, bouncing back 99% of sunlight.'
    ]
  },
  {
    id: 'voyager1',
    code: 'VGR-001',
    name: 'Voyager 1',
    shortName: 'Voyager 1',
    kind: 'Interstellar Space Probe',
    sigClass: 'RELIC',
    agency: 'NASA / JPL',
    launched: 'Sep 5, 1977',
    au: '166 AU (Interstellar Space)',
    telemetry: '24.8B km · 23h 01m light-time · 22.4 W TX',
    signalFreq: '8.415 GHz X-Band · 160 bps',
    rewardCrystals: 35,
    rewardStars: 2,
    color: 0xffe082,
    orbitRadius: 6.2,
    scanRange: 28,
    anchor: 'outer_v1',
    summary: 'Humanity’s farthest emissary—sailing beyond the heliopause through the cold plasma between stars. Mounted to its bus sits a gleaming gold-plated copper phonograph record: Earth’s bottle cast into the cosmic ocean.',
    lore: [
      'GOLDEN RECORD: 12-inch gold-plated copper disc holding greetings in 55 languages, whale songs, Bach, Chuck Berry, and 116 photographs of Earth.',
      'Captured the iconic 1990 "Pale Blue Dot" portrait of Earth suspended as a tiny mote in a sunbeam from 6 billion km away.',
      'Its 22.4-watt transmitter arrives at NASA’s Deep Space Network with less than a billionth of a billionth of a watt—and still answers home!'
    ]
  },
  {
    id: 'voyager2',
    code: 'VGR-002',
    name: 'Voyager 2',
    shortName: 'Voyager 2',
    kind: 'Grand Tour Interstellar Probe',
    sigClass: 'RELIC',
    agency: 'NASA / JPL',
    launched: 'Aug 20, 1977',
    au: '139 AU (Southern Heliosphere)',
    telemetry: '20.8B km · 19h 16m light-time · 22.4 W TX',
    signalFreq: '8.420 GHz X-Band · 160 bps',
    rewardCrystals: 35,
    rewardStars: 2,
    color: 0x76f0c8,
    orbitRadius: 6.2,
    scanRange: 28,
    anchor: 'outer_v2',
    summary: 'The only spacecraft in history to visit all four giant planets—Jupiter, Saturn, Uranus, and Neptune—riding a once-in-176-year planetary alignment before diving south into interstellar space.',
    lore: [
      'GOLDEN RECORD TWIN: Carries an identical engraved map showing our Sun’s direction from 14 spinning pulsars, plus a diamond stylus to play Earth’s sounds.',
      'Discovered active geysers on Neptune’s moon Triton, 10 new moons at Uranus, and Jupiter’s gossamer rings.',
      'Crossed the heliopause on November 5, 2018—and still measures interstellar magnetic fields and cosmic rays 49+ years after launch!'
    ]
  }
];

// --- Shared LatheGeometry for Voyager's iconic 3.7m parabolic High-Gain Dish ---
const GEO_PARABOLA = (() => {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const r = 0.02 + u * 1.45;
    const y = u * u * 0.42;
    pts.push(new THREE.Vector2(r, y));
  }
  // Thin rim return for solid double-sided silhouette
  for (let i = 14; i >= 0; i--) {
    const u = i / 14;
    const r = 0.02 + u * 1.45;
    const y = u * u * 0.42 - 0.045;
    pts.push(new THREE.Vector2(r, y));
  }
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateX(Math.PI / 2); // dish opens toward +z
  g.computeVertexNormals();
  return markShared(g);
})();

const GEO_HEX = markShared(new THREE.CylinderGeometry(1, 1, 1, 6));

function buildVoyagerModel(accentHex) {
  const g = new THREE.Group();
  const whiteM = sciFiMat(0xedf2f7, { roughness: 0.34, metalness: 0.22, env: 0.35 });
  const darkM = sciFiMat(0x1b2230, { roughness: 0.38, metalness: 0.82, env: 0.45 });
  const goldM = sciFiMat(0xffcf54, { roughness: 0.14, metalness: 0.96, emissive: 0x805510, emissiveIntensity: 0.25, env: 0.95 });
  const chromeM = sciFiMat(0xbcc8d8, { roughness: 0.2, metalness: 0.92, env: 0.72 });

  // Iconic 3.7m white parabolic High-Gain Antenna dish
  addPart(g, GEO_PARABOLA, whiteM, [0, 0, 0.22]);
  // Secondary feed-horn subreflector & 3 tripod struts
  addPart(g, GEO.cyl, chromeM, [0, 0, 1.02], { scale: [0.16, 0.12, 0.16], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.sphere, whiteM, [0, 0, 0.96], { scale: [0.18, 0.18, 0.08] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const strut = new THREE.Group();
    strut.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.68);
    strut.lookAt(0, 0, 1.02);
    addPart(strut, GEO.cyl, chromeM, [0, 0, 0], { scale: [0.018, 0.98, 0.018], rot: [Math.PI / 2, 0, 0] });
    g.add(strut);
  }

  // Decagonal avionics bus tucked behind dish
  addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 0.44, 10), darkM, [0, 0, -0.24], { rot: [Math.PI / 2, 0, 0] });
  // Gleaming embossed Golden Record disc mounted prominently on bus flank!
  const recDisc = addPart(g, GEO.cyl, goldM, [0.71, 0.04, -0.24], { scale: [0.24, 0.032, 0.24], rot: [0, 0, Math.PI / 2] });
  addPart(g, GEO.torusThin, whiteM, [0.725, 0.04, -0.24], { scale: 0.11, rot: [0, Math.PI / 2, 0] });
  // Also mirror a second visible foil plate so it sparkles from either side
  addPart(g, GEO.cyl, goldM, [-0.71, -0.02, -0.24], { scale: [0.18, 0.024, 0.18], rot: [0, 0, Math.PI / 2] });

  // Triple RTG plutonium power generator boom
  const rtg = new THREE.Group();
  rtg.rotation.set(0.18, 0.35, -0.58);
  addPart(rtg, GEO.cyl, chromeM, [0, -1.05, -0.25], { scale: [0.028, 1.45, 0.028] });
  for (let k = 0; k < 3; k++) {
    addPart(rtg, GEO.cyl, darkM, [0, -1.62 - k * 0.34, -0.25], { scale: [0.125, 0.28, 0.125] });
    addPart(rtg, GEO.torusThin, sciFiMat(0x5a4032, { metalness: 0.8 }), [0, -1.62 - k * 0.34, -0.25], { scale: 0.14, rot: [Math.PI / 2, 0, 0] });
  }
  g.add(rtg);

  // Science scan-platform boom (opposite side)
  const sci = new THREE.Group();
  sci.rotation.set(-0.15, -0.2, 0.72);
  addPart(sci, GEO.cyl, chromeM, [0, 1.05, -0.2], { scale: [0.024, 1.5, 0.024] });
  addPart(sci, GEO.box, darkM, [0, 1.82, -0.18], { scale: [0.36, 0.24, 0.28] });
  addPart(sci, GEO.cyl, chromeM, [0.06, 1.94, -0.12], { scale: [0.07, 0.18, 0.07] });
  g.add(sci);

  // Long slender magnetometer lattice boom trailing outward
  const mag = new THREE.Group();
  mag.rotation.set(0.32, -0.82, 0.15);
  for (const s of [-0.032, 0.032]) {
    addPart(mag, GEO.cyl, chromeM, [s, 0, -1.95], { scale: [0.01, 3.6, 0.01], rot: [Math.PI / 2, 0, 0] });
  }
  addPart(mag, GEO.box, goldM, [0, 0, -3.72], { scale: [0.12, 0.12, 0.14] });
  g.add(mag);

  // Dual 10-meter PRA / PWS plasma-wave whip antennas (V-shape)
  for (const ang of [-0.45, 0.45]) {
    const w = new THREE.Group();
    w.rotation.set(0.35, ang, 0.9);
    addPart(w, GEO.cyl, chromeM, [0, -1.45, -0.35], { scale: [0.009, 2.7, 0.009] });
    g.add(w);
  }

  // Subtle steady 22.4-watt X-band radio telemetry pulse ring out the dish axis
  const radioRing = addPart(g, GEO.torusThin, holoRingMat(accentHex), [0, 0, 1.15], { scale: 0.45 });
  const pulseDot = navLight(accentHex, 0.55);
  pulseDot.position.set(0, 0, 1.08);
  g.add(pulseDot);

  g.userData.anim = (t) => {
    const p = (t * 0.45) % 1;
    radioRing.position.z = 1.1 + p * 2.2;
    radioRing.scale.setScalar(0.32 + p * 1.45);
    radioRing.material.uniforms.uAlpha.value = (1 - p) * 0.55;
    pulseDot.material.opacity = 0.35 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 4);
    recDisc.rotation.y = Math.sin(t * 0.5) * 0.06;
  };
  return g;
}

function buildJWSTModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xffcf4a, { roughness: 0.08, metalness: 0.96, emissive: 0x704a04, emissiveIntensity: 0.36, rimColor: 0xfff2ba, rimStrength: 0.55, env: 1.0 });
  const kaptonTop = sciFiMat(0xc8d2e6, { roughness: 0.22, metalness: 0.88, rimColor: 0xaab8ff, rimStrength: 0.35, env: 0.82 });
  const kaptonBot = sciFiMat(0x7c5c98, { roughness: 0.28, metalness: 0.82, env: 0.65 });
  const darkM = sciFiMat(0x161b26, { roughness: 0.45, metalness: 0.72, env: 0.3 });

  // 5-layer iconic diamond Kapton sunshield
  const kiteShape = new THREE.Shape();
  kiteShape.moveTo(0, 2.25);
  kiteShape.lineTo(1.52, 0.15);
  kiteShape.lineTo(0, -1.95);
  kiteShape.lineTo(-1.52, 0.15);
  kiteShape.closePath();
  const shieldGeo = new THREE.ExtrudeGeometry(kiteShape, { depth: 0.016, bevelEnabled: false });
  shieldGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const s = 1 - i * 0.032;
    const layer = new THREE.Mesh(shieldGeo, i === 4 ? kaptonBot : kaptonTop);
    layer.position.set(0, -0.35 - i * 0.072, 0);
    layer.scale.set(s, 1, s);
    g.add(layer);
  }
  // Underside spacecraft bus & solar array tab
  addPart(g, GEO.box, darkM, [0, -0.84, -0.25], { scale: [0.68, 0.36, 0.78] });
  addPart(g, GEO.box, sciFiMat(0x183c82, { roughness: 0.2, metalness: 0.85, env: 0.7 }), [0, -0.86, -1.25], { scale: [0.36, 0.04, 1.15], rot: [0.18, 0, 0] });

  // 18 hexagonal gold-coated beryllium primary mirror segments (2 concentric rings around hollow center!)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(0, 0.76, -0.18);
  const segR = 0.195;
  const dx = segR * 1.82;
  const dy = segR * 1.58;
  // Exact 18-segment honeycomb coordinates (ring 1: 6 segs, ring 2: 12 segs)
  const coords = [];
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (dist === 1 || dist === 2) {
        coords.push([dx * (q + r * 0.5), dy * r]);
      }
    }
  }
  // Dark composite backplane behind mirror
  addPart(mirrorGroup, GEO_HEX, darkM, [0, 0, -0.09], { scale: [0.95, 0.10, 0.95], rot: [Math.PI / 2, 0, Math.PI / 6] });
  for (const [mx, my] of coords) {
    const curveZ = (mx * mx + my * my) * 0.08;
    addPart(mirrorGroup, GEO_HEX, goldM, [mx, my, curveZ], {
      scale: [segR * 0.96, 0.042, segR * 0.96],
      rot: [Math.PI / 2 - my * 0.12, 0, 0]
    });
  }
  // Aft ISIM optical bench
  addPart(mirrorGroup, GEO.box, darkM, [0, 0, -0.34], { scale: [0.68, 0.68, 0.42] });
  // Center baffle cylinder
  addPart(mirrorGroup, GEO.cyl, darkM, [0, 0, 0.14], { scale: [0.13, 0.28, 0.13], rot: [Math.PI / 2, 0, 0] });

  // Secondary mirror & 3 crisp black carbon-fiber tripod struts
  const secZ = 1.28;
  addPart(mirrorGroup, GEO.cyl, darkM, [0, 0, secZ], { scale: [0.15, 0.08, 0.15], rot: [Math.PI / 2, 0, 0] });
  addPart(mirrorGroup, GEO.disc, goldM, [0, 0, secZ - 0.045], { scale: 0.13, rot: [0, Math.PI, 0] });
  const roots = [[0, 0.88, 0.02], [-0.72, -0.68, 0.02], [0.72, -0.68, 0.02]];
  for (const [rx, ry, rz] of roots) {
    const mid = new THREE.Vector3(rx * 0.5, ry * 0.5, (rz + secZ) * 0.5);
    const len = Math.hypot(rx, ry, secZ - rz);
    const st = new THREE.Group();
    st.position.copy(mid);
    st.lookAt(0, 0, secZ);
    addPart(st, GEO.cyl, darkM, [0, 0, 0], { scale: [0.022, len, 0.022], rot: [Math.PI / 2, 0, 0] });
    mirrorGroup.add(st);
  }
  g.add(mirrorGroup);

  const glint = navLight(0xffe694, 0.65);
  glint.position.set(0, 0.76, 0.35);
  g.add(glint);
  g.userData.anim = (t) => {
    glint.material.opacity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.9));
    g.rotation.y = Math.sin(t * 0.18) * 0.12;
  };
  return g;
}

function buildParkerModel() {
  const g = new THREE.Group();
  const shieldWhite = sciFiMat(0xf4f6f8, { roughness: 0.35, metalness: 0.1, emissive: 0xff9838, emissiveIntensity: 0.32, env: 0.2 });
  const shieldCarbon = sciFiMat(0x1b1d22, { roughness: 0.65, metalness: 0.45 });
  const darkM = sciFiMat(0x202736, { roughness: 0.35, metalness: 0.82, env: 0.45 });
  const chromeM = sciFiMat(0xc8d2de, { roughness: 0.18, metalness: 0.94, env: 0.78 });
  const solarM = sciFiMat(0x163878, { roughness: 0.16, metalness: 0.88, env: 0.72 });

  // Thick hexagonal TPS carbon-composite heat shield (+z points straight at the Sun!)
  addPart(g, GEO_HEX, shieldWhite, [0, 0, 0.68], { scale: [1.18, 0.12, 1.18], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO_HEX, shieldCarbon, [0, 0, 0.56], { scale: [1.15, 0.14, 1.15], rot: [Math.PI / 2, 0, 0] });
  // Titanium truss ring holding shield clear of body
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(g, GEO.cyl, chromeM, [Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0.28], { scale: [0.025, 0.52, 0.025], rot: [Math.PI / 2, 0, 0] });
  }
  // Compact hexagonal spacecraft bus tucked inside the shield shadow
  addPart(g, GEO_HEX, darkM, [0, 0, -0.35], { scale: [0.62, 0.98, 0.62], rot: [Math.PI / 2, 0, 0] });
  // Active-cooled thermal radiator cylinder + golden Faraday cup peeking out the side
  addPart(g, GEO.cyl, chromeM, [0, 0, 0.02], { scale: [0.46, 0.28, 0.46], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.cyl, sciFiMat(0xffcf54, { roughness: 0.18, metalness: 0.95, env: 0.85 }), [0.82, 0.22, 0.28], { scale: [0.09, 0.34, 0.09], rot: [Math.PI / 2, 0, 0] });
  // Twin retractable cooling solar wings swept back in shield umbra
  for (const s of [-1, 1]) {
    addPart(g, GEO.box, solarM, [s * 0.88, -0.1, -0.58], { scale: [0.76, 0.035, 0.36], rot: [0.15, -s * 0.55, s * 0.12] });
  }
  // 4 FIELDS electric-field whip antennas extending past shield rim
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const whip = new THREE.Group();
    whip.rotation.set(0, 0, a);
    addPart(whip, GEO.cyl, chromeM, [1.45, 0, 0.48], { scale: [0.012, 1.35, 0.012], rot: [0, 0, Math.PI / 2] });
    g.add(whip);
  }
  // Trailing magnetometer boom
  addPart(g, GEO.cyl, chromeM, [0, 0, -1.78], { scale: [0.022, 1.95, 0.022], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.sphere, chromeM, [0, 0, -2.76], { scale: 0.09 });

  // Warm coronal plasma glow grazing the heat shield face
  const glow = makeCoronaSprite(3.4, 0xffa440, 0.55);
  glow.position.set(0, 0, 0.82);
  g.add(glow);
  g.userData.anim = (t) => {
    glow.scale.setScalar(3.2 + Math.sin(t * 4.5) * 0.25);
  };
  return g;
}

function buildDawnRelayModel() {
  const g = new THREE.Group();
  const foilM = sciFiMat(0xd4a848, { roughness: 0.22, metalness: 0.9, env: 0.78 });
  const darkM = sciFiMat(0x1b2434, { roughness: 0.35, metalness: 0.8, env: 0.4 });
  const solarM = sciFiMat(0x0f2d6e, { roughness: 0.14, metalness: 0.88, env: 0.72 });
  const whiteM = sciFiMat(0xe8eef6, { roughness: 0.3, metalness: 0.2 });
  // Bus + high-gain dish
  addPart(g, GEO.box, foilM, [0, 0, 0], { scale: [0.68, 0.62, 0.74] });
  addPart(g, GEO_PARABOLA, whiteM, [0, 0, 0.36], { scale: 0.42 });
  // Huge iconic twin Dawn solar wings (nearly 20m span scaled sleekly)
  for (const s of [-1, 1]) {
    addPart(g, GEO.box, darkM, [s * 1.48, 0, 0], { scale: [2.25, 0.03, 0.06] });
    addPart(g, GEO.box, solarM, [s * 1.56, 0, 0], { scale: [2.05, 0.025, 0.72] });
  }
  // Subtle xenon-ion thruster shimmer ring
  const ion = addPart(g, GEO.torusThin, holoRingMat(0x66e0ff), [0, -0.42, 0], { scale: 0.26, rot: [Math.PI / 2, 0, 0] });
  const halo = makeCoronaSprite(2.6, 0x9ef0ff, 0.38);
  halo.position.set(0, -0.65, 0);
  g.add(halo);
  g.userData.anim = (t) => {
    g.rotation.y = t * 0.22;
    ion.material.uniforms.uAlpha.value = 0.5 + 0.3 * Math.sin(t * 3.2);
  };
  return g;
}

function buildPsycheModel() {
  const g = new THREE.Group();
  const metalRock = sciFiMat(0x8e867c, { roughness: 0.24, metalness: 0.88, rimColor: 0xffe4b8, rimStrength: 0.38, env: 0.75 });
  const veinGold = sciFiMat(0xd9b878, { roughness: 0.14, metalness: 0.96, emissive: 0x3b2808, emissiveIntensity: 0.25, env: 0.92 });
  addPart(g, GEO.dodeca, metalRock, [0, 0, 0], { scale: [1.55, 1.18, 1.32] });
  addPart(g, GEO.dodeca, metalRock, [0.48, 0.22, 0.35], { scale: [0.95, 0.82, 0.9], rot: [0.5, 0.9, 0.2] });
  // Exposed metallic ore seams & tiny orbiting mineral fragments
  const sats = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(g, GEO.octa, veinGold, [Math.cos(a) * 1.18, ((i % 3) - 1) * 0.42, Math.sin(a) * 1.05], { scale: [0.28, 0.18, 0.24], rot: [i, a, i * 0.7] });
    const sat = addPart(g, GEO.dodeca, i % 2 ? veinGold : metalRock, [Math.cos(a) * 2.5, (i % 3 - 1) * 0.65, Math.sin(a) * 2.5], { scale: 0.14 + (i % 3) * 0.05 });
    sats.push({ m: sat, a, r: 2.3 + (i % 3) * 0.55, y: (i % 3 - 1) * 0.55, spd: 0.35 + (i % 2) * 0.2 });
  }
  const beacon = addPart(g, GEO.torusThin, holoRingMat(0xe9c46a), [0, 0, 0], { scale: 2.05, rot: [Math.PI / 2 - 0.25, 0, 0] });
  beacon.material.uniforms.uAlpha.value = 0.28;
  g.userData.anim = (t) => {
    g.rotation.y = t * 0.14;
    for (const s of sats) {
      const ang = s.a + t * s.spd;
      s.m.position.set(Math.cos(ang) * s.r, s.y + Math.sin(t + s.a) * 0.15, Math.sin(ang) * s.r);
      s.m.rotation.set(t * 0.8, t * 0.6, 0);
    }
  };
  return g;
}

function buildEnceladusPlumeFX() {
  const g = new THREE.Group();
  const count = 420;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seed[i * 4] = Math.random();
    seed[i * 4 + 1] = Math.random() * 6.2832;
    seed[i * 4 + 2] = Math.pow(Math.random(), 1.4);
    seed[i * 4 + 3] = 0.65 + Math.random() * 0.7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uScale: { value: window.innerHeight * 0.5 } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uScale;
      varying float vA;
      void main() {
        float u = fract(aSeed.x + uTime * 0.18 * aSeed.w);
        float y = -u * 4.6;
        float spread = (0.14 + u * 1.45) * aSeed.z;
        vec3 p = vec3(cos(aSeed.y) * spread, y, sin(aSeed.y) * spread);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.08, u) * pow(1.0 - u, 1.35) * (1.0 - aSeed.z * 0.4);
        gl_PointSize = clamp((0.8 + u * 1.8) * uScale / max(1.0, -mv.z), 1.5, 42.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 18.0) * vA * 0.72;
        gl_FragColor = vec4(vec3(0.68, 0.93, 1.0) * a, a);
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.position.y = -0.68; // south pole of Enceladus (radius 0.75)
  g.add(pts);
  const ring = addPart(g, GEO.torusThin, holoRingMat(0x8ef2ff), [0, -1.6, 0], { scale: 1.05, rot: [Math.PI / 2, 0, 0] });
  ring.material.uniforms.uAlpha.value = 0.25;
  g.userData.anim = (t) => {
    ring.rotation.z = t * 0.35;
    ring.material.uniforms.uAlpha.value = 0.2 + 0.12 * Math.sin(t * 2.5);
  };
  return g;
}

// --- Directional Scanner (D-Scan) expanding holographic wave + Signature Manager ---
class SignatureSystem {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.items = []; // { def, group, worldPos, discovered, scanned }
    this.pulse = { active: false, t: 0, dur: 2.35, origin: new THREE.Vector3() };
    this.cooldown = 0;
    this.scanState = null; // { item, t, dur }
    this._tmp = new THREE.Vector3();

    this._buildPulseMesh();
    this._buildSignatures();
  }

  _buildPulseMesh() {
    // Sleek expanding equatorial interferometry ring + faint spherical dome
    this.pulseGroup = new THREE.Group();
    this.pulseGroup.visible = false;

    const ringGeo = new THREE.PlaneGeometry(2, 2);
    ringGeo.rotateX(-Math.PI / 2);
    this.pulseDiscMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 }, uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uProg, uTime;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float ang = atan(vP.y, vP.x);
          float lead = smoothstep(0.91, 0.992, r) * (1.0 - smoothstep(0.992, 1.0, r));
          float trail = smoothstep(0.62, 0.99, r) * 0.26;
          float ticks = smoothstep(0.92, 0.98, abs(cos(ang * 24.0))) * smoothstep(0.84, 0.99, r) * 0.45;
          float innerRing = smoothstep(0.018, 0.0, abs(r - 0.74)) * 0.28;
          float fade = (1.0 - smoothstep(0.55, 1.0, uProg)) * smoothstep(0.0, 0.05, uProg);
          float a = (lead * 1.45 + trail + ticks + innerRing) * fade;
          vec3 col = mix(vec3(0.28, 0.78, 1.0), vec3(0.82, 0.98, 1.0), lead);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 1.0));
        }`
    });
    this.pulseDisc = new THREE.Mesh(ringGeo, this.pulseDiscMat);
    this.pulseGroup.add(this.pulseDisc);

    this.pulseDomeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 } },
      vertexShader: `
        varying vec3 vN; varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vW; uniform float uProg;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.8);
          float fade = (1.0 - smoothstep(0.45, 1.0, uProg)) * smoothstep(0.0, 0.06, uProg);
          float bands = 0.65 + 0.35 * smoothstep(0.6, 1.0, abs(sin(vW.y * 0.9 - uProg * 30.0)));
          float a = (fres * 0.85 + 0.05) * bands * fade;
          gl_FragColor = vec4(vec3(0.38, 0.86, 1.0) * a, a);
        }`
    });
    this.pulseDome = new THREE.Mesh(GEO.sphereHi, this.pulseDomeMat);
    this.pulseGroup.add(this.pulseDome);
    this.scene.add(this.pulseGroup);
  }

  _buildSignatures() {
    for (const def of COSMIC_SIGNATURES) {
      const group = new THREE.Group();
      let model = null;
      if (def.id === 'jwst') model = buildJWSTModel();
      else if (def.id === 'parker') model = buildParkerModel();
      else if (def.id === 'voyager1') { model = buildVoyagerModel(0xffe082); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'voyager2') { model = buildVoyagerModel(0x76f0c8); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'occator') model = buildDawnRelayModel();
      else if (def.id === 'psyche') model = buildPsycheModel();
      else if (def.id === 'enceladus_plume') model = buildEnceladusPlumeFX();
      else if (def.id === 'halley_core') {
        model = new THREE.Group();
        const r = addPart(model, GEO.torusThin, holoRingMat(0x6ee7ff), [0, 0, 0], { scale: 2.0, rot: [Math.PI / 2, 0, 0] });
        r.material.uniforms.uAlpha.value = 0.28;
        model.userData.anim = t => { r.rotation.z = t * 0.4; };
      }
      if (model) {
        model.userData.sigId = def.id;
        group.add(model);
      }
      this.scene.add(group);

      const rec = {
        id: def.id,
        def,
        group,
        model,
        worldPos: new THREE.Vector3(),
        angle: def.id === 'parker' ? 0.55 : def.id === 'psyche' ? -0.92 : 0,
        justPinged: 0
      };
      this.items.push(rec);
    }
    this.update(0, 0, false);
  }

  isDiscovered(id) { return !!(SAVE.discoveredSigs && SAVE.discoveredSigs[id]); }
  isScanned(id) { return !!(SAVE.scannedSigs && SAVE.scannedSigs[id]); }
  discoveredCount() { return this.items.filter(it => this.isDiscovered(it.id)).length; }
  scannedCount() { return this.items.filter(it => this.isScanned(it.id)).length; }
  get(id) { return this.items.find(it => it.id === id) || null; }

  update(dt, t, freezeOrbits = false) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Update signature positions anchored to authentic Solar System regions
    const earth = this.world.bodies.get('earth');
    const ceres = this.world.bodies.get('ceres');
    const enceladus = this.world.bodies.get('enceladus');
    const comet = this.world.bodies.get('comet');

    for (const it of this.items) {
      if (it.justPinged > 0) it.justPinged = Math.max(0, it.justPinged - dt);
      const a = it.def.anchor;
      if (a === 'earth_l2' && earth) {
        // Strictly aligned outward from Sun through Earth (Sun-Earth L2!)
        const dir = this._tmp.copy(earth.worldPos).normalize();
        it.worldPos.copy(earth.worldPos).addScaledVector(dir, 16.5);
        it.worldPos.y = 1.4;
        it.group.position.copy(it.worldPos);
        // Sunshield faces the Sun (0,0,0) while gold mirror faces deep space!
        it.group.lookAt(dir.clone().multiplyScalar(500));
        it.group.rotateX(Math.PI * 0.14);
      } else if (a === 'sun_corona') {
        if (!freezeOrbits) it.angle += dt * 0.08;
        const r = 25.5;
        it.worldPos.set(Math.cos(it.angle) * r, Math.sin(it.angle * 1.5) * 4.5 + 2.2, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // TPS carbon heat shield ALWAYS faces the Sun!
      } else if (a === 'comet' && comet) {
        it.worldPos.copy(comet.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'ceres' && ceres) {
        const ca = t * 0.14 + 2.1;
        it.worldPos.set(ceres.worldPos.x + Math.cos(ca) * 5.2, ceres.worldPos.y + 1.4, ceres.worldPos.z + Math.sin(ca) * 5.2);
        it.group.position.copy(it.worldPos);
      } else if (a === 'belt_psyche') {
        if (!freezeOrbits) it.angle += dt * 0.0055;
        const r = 121 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 2.6, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'enceladus' && enceladus) {
        it.worldPos.copy(enceladus.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'outer_v1') {
        // Outer heliosphere north-northeast trajectory
        const r = 438 * ORBIT_SCALE;
        const ang = -0.48;
        it.worldPos.set(Math.cos(ang) * r, 22, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // High-gain dish pointed faithfully back toward Earth/Sun!
      } else if (a === 'outer_v2') {
        // Outer heliosphere southern Grand Tour trajectory
        const r = 424 * ORBIT_SCALE;
        const ang = -2.18;
        it.worldPos.set(Math.cos(ang) * r, -16, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
      }
      // EVE rule: a signature stays invisible until D-Scan resolves it, so the
      // sky is never cluttered with props the pilot hasn't earned yet.
      it.group.visible = this.isDiscovered(it.id);
      if (it.group.visible && it.model?.userData?.anim) it.model.userData.anim(t);
    }

    // Expanding 3D holographic D-Scan radar wave
    if (this.pulse.active) {
      this.pulse.t += dt;
      const u = clamp(this.pulse.t / this.pulse.dur, 0, 1);
      const radius = 3.5 + Math.pow(u, 1.55) * 195;
      this.pulseGroup.position.copy(this.pulse.origin);
      this.pulseDisc.scale.setScalar(radius);
      this.pulseDome.scale.setScalar(radius);
      this.pulseDiscMat.uniforms.uProg.value = u;
      this.pulseDomeMat.uniforms.uProg.value = u;
      if (u >= 1) {
        this.pulse.active = false;
        this.pulseGroup.visible = false;
      }
    }
  }

  // Trigger Directional Scanner pulse from shipPos. Returns newly discovered items!
  triggerDScan(shipPos) {
    if (this.cooldown > 0) return { ready: false, newly: [], allPinged: [] };
    this.cooldown = 2.4;
    this.pulse.active = true;
    this.pulse.t = 0;
    this.pulse.origin.copy(shipPos);
    this.pulseGroup.position.copy(shipPos);
    this.pulseGroup.visible = true;

    SAVE.discoveredSigs = SAVE.discoveredSigs || {};
    const newly = [];
    const unresolved = this.items
      .filter(it => !this.isDiscovered(it.id))
      .map(it => ({ it, d: it.worldPos.distanceTo(shipPos) }))
      .sort((a, b) => a.d - b.d);

    // Detect everything within short-mid D-Scan sweep (260 u) AND lock deep-space
    // triangulation bearings on at least the closest 4 unresolved signatures so every
    // pulse feels exhilarating and rewarding (2 pulses unlock the entire heliosphere!).
    let lockedCount = 0;
    for (const entry of unresolved) {
      if (entry.d <= 265 || lockedCount < 4) {
        SAVE.discoveredSigs[entry.it.id] = Date.now();
        entry.it.justPinged = 4.5;
        newly.push(entry.it);
        lockedCount++;
      }
    }
    // Also refresh visual ping ring on already-discovered nearby signatures
    const allPinged = [];
    for (const it of this.items) {
      if (this.isDiscovered(it.id)) {
        it.justPinged = Math.max(it.justPinged, 2.8);
        allPinged.push(it);
      }
    }
    if (newly.length) persistSave();
    return { ready: true, newly, allPinged };
  }

  findInScanRange(shipPos, preferId = null) {
    if (preferId) {
      const p = this.get(preferId);
      if (p && shipPos.distanceTo(p.worldPos) <= p.def.scanRange) return p;
    }
    let best = null, bestD = Infinity;
    for (const it of this.items) {
      const d = shipPos.distanceTo(it.worldPos);
      if (d <= it.def.scanRange && d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  beginScan(item) {
    if (!item || this.scanState) return false;
    this.scanState = { item, t: 0, dur: 1.15 * gearTuning().scopeHold };
    return true;
  }

  cancelScan() { this.scanState = null; }

  updateScan(dt, shipPos) {
    if (!this.scanState) return null;
    const { item, dur } = this.scanState;
    if (shipPos.distanceTo(item.worldPos) > item.def.scanRange * 1.45) {
      this.scanState = null;
      return { event: 'lost', item };
    }
    this.scanState.t += dt;
    if (this.scanState.t >= dur) {
      this.scanState = null;
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      SAVE.scannedSigs = SAVE.scannedSigs || {};
      SAVE.discoveredSigs[item.id] = SAVE.discoveredSigs[item.id] || Date.now();
      const isNew = !SAVE.scannedSigs[item.id];
      if (isNew) {
        SAVE.scannedSigs[item.id] = Date.now();
        persistSave();
      }
      return { event: 'done', item, isNew };
    }
    return { event: 'progress', item, progress: clamp(this.scanState.t / dur, 0, 1) };
  }
}
