// ============================================================================
// 02b-models.js — v3 Iconic Hero 3D Sci-Fi Models:
//   - AstronautModel: detailed xEMU/Artemis EVA suit, gold reflective visor,
//     headlamps, detailed PLSS backpack with dual O2 tanks & gimbal jets.
//   - SpaceshipModel: swept metallic-ceramic hull, beveled canopy, glowing ion
//     nacelle containment rings, volumetric GLSL plasma thruster plumes,
//     blinking port/starboard/dorsal navigation strobes, visible gear pods!
//   - SpaceBaseEncounter: sleek orbital research station with counter-rotating
//     luminous holographic orbital docking rings (ZERO giant opaque cone beams!).
// ============================================================================

function resolveLook(look = DEFAULT_LOOK) {
  const get = cat => CATALOG[cat].items.find(x => x.id === (look[cat] ?? DEFAULT_LOOK[cat])) || CATALOG[cat].items[0];
  return { suit: get('suit'), visor: get('visor'), hull: get('hull'), wings: get('wings'), hat: get('hat'), thruster: get('thruster') };
}

function getGearLvlSafe(id) {
  return typeof getGearLevel === 'function' ? getGearLevel(id) : 0;
}

// Shared custom swept-wing extruded geometry (cached once, never leaked)
let _sweptWingGeo = null;
function getSweptWingGeo() {
  if (_sweptWingGeo) return _sweptWingGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0.72);
  s.lineTo(1.75, -0.35);
  s.lineTo(1.88, -0.78);
  s.lineTo(0.22, -0.62);
  s.lineTo(0, -0.42);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.065, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.025, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  _sweptWingGeo = markShared(geo);
  return geo;
}

let _tailFinGeo = null;
function getTailFinGeo() {
  if (_tailFinGeo) return _tailFinGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.76, 0);
  s.lineTo(0.18, 0.78);
  s.lineTo(-0.08, 0.78);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  geo.rotateY(Math.PI / 2);
  geo.center();
  _tailFinGeo = markShared(geo);
  return geo;
}

// ============================================================================
// Iconic Hero EVA Astronaut Model (xEMU / Artemis Proportions & Detail)
// ============================================================================
class AstronautModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);
    this.parts = {};
    this.build(look);
  }

  build(look) {
    disposeChildren(this.bodyPivot);
    const L = resolveLook(look);
    const suitM = sciFiMat(L.suit.color, { roughness: 0.42, metalness: 0.14, rimStrength: 0.30 });
    const trimM = sciFiMat(L.suit.trim ?? L.hull.accent ?? 0x4f9cff, { roughness: 0.28, metalness: 0.55 });
    const jointM = sciFiMat(0x232b40, { roughness: 0.56, metalness: 0.38 });
    const metalM = sciFiMat(0x9fb0c8, { roughness: 0.24, metalness: 0.84 });
    const visorM = sciFiMat(L.visor.color, {
      roughness: 0.06, metalness: 0.94,
      emissive: L.visor.color, emissiveIntensity: 0.18,
      rimColor: 0xfff8e6, rimStrength: 0.72, unique: true
    });
    this.visorMat = visorM;
    this.isPrism = !!L.visor.prism;

    // Articulated Legs with ribbed knee joints, mission stripes & sculpted lunar boots
    for (const [side, key] of [[-0.175, 'legL'], [0.175, 'legR']]) {
      const lg = new THREE.Group(); lg.position.set(side, 0.56, 0);
      addPart(lg, GEO.capsule, suitM, [0, -0.14, 0], { scale: [0.125, 0.12, 0.125] });
      addPart(lg, GEO.cyl, jointM, [0, -0.26, 0.01], { scale: [0.128, 0.065, 0.128] });
      addPart(lg, GEO.torusThin, trimM, [0, -0.20, 0], { scale: 0.122, rot: [Math.PI / 2, 0, 0] });
      addPart(lg, GEO.capsule, suitM, [0, -0.36, 0], { scale: [0.118, 0.09, 0.118] });
      // Sculpted EVA boot with ribbed dark sole
      addPart(lg, GEO.box, suitM, [0, -0.47, 0.04], { scale: [0.18, 0.10, 0.27] });
      addPart(lg, GEO.box, jointM, [0, -0.525, 0.05], { scale: [0.195, 0.05, 0.30] });
      addPart(lg, GEO.box, trimM, [0, -0.45, 0.16], { scale: [0.14, 0.05, 0.05] });
      this.bodyPivot.add(lg);
      this.parts[key] = lg;
    }

    // Utility Belt & Hip Locking Ring
    addPart(this.bodyPivot, GEO.cyl, jointM, [0, 0.62, 0], { scale: [0.33, 0.09, 0.26] });
    addPart(this.bodyPivot, GEO.torusThin, metalM, [0, 0.66, 0], { scale: 0.30, rot: [Math.PI / 2, 0, 0] });
    for (const s of [-1, 1]) {
      addPart(this.bodyPivot, GEO.box, suitM, [s * 0.31, 0.62, 0.04], { scale: [0.09, 0.11, 0.14] });
    }

    // Contoured Hard Upper Torso (HUT) + Shoulder Pauldrons
    addPart(this.bodyPivot, GEO.capsule, suitM, [0, 0.96, 0], { scale: [0.32, 0.24, 0.25] });
    addPart(this.bodyPivot, GEO.box, trimM, [0, 1.13, 0.02], { scale: [0.52, 0.08, 0.28] });
    for (const s of [-1, 1]) {
      addPart(this.bodyPivot, GEO.sphere, suitM, [s * 0.34, 1.15, 0], { scale: [0.15, 0.13, 0.16] });
      addPart(this.bodyPivot, GEO.torusThin, metalM, [s * 0.37, 1.12, 0], { scale: 0.115, rot: [0, Math.PI / 2, 0.2 * s] });
    }

    // Chest DCM Life-Support Telemetry Console with crisp glowing micro-LEDs
    addPart(this.bodyPivot, GEO.box, jointM, [0, 0.96, 0.24], { scale: [0.30, 0.22, 0.085] });
    addPart(this.bodyPivot, GEO.box, metalM, [0, 0.96, 0.245], { scale: [0.32, 0.025, 0.09] });
    addPart(this.bodyPivot, GEO.box, new THREE.MeshBasicMaterial({ color: 0x58e8ff }), [-0.04, 1.00, 0.286], { scale: [0.15, 0.055, 0.01] });
    addPart(this.bodyPivot, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x4ce3a0 }), [0.09, 1.00, 0.286], { scale: 0.022 });
    addPart(this.bodyPivot, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffc84a }), [0.09, 0.93, 0.286], { scale: 0.022 });
    addPart(this.bodyPivot, GEO.box, trimM, [-0.04, 0.92, 0.282], { scale: [0.14, 0.035, 0.015] });

    // Detailed PLSS EVA Backpack (dual O2 tanks, cooling louver, comm beacon, volumetric jets!)
    const hasJetsUp = getGearLvlSafe('geyserJets') > 0;
    const pack = new THREE.Group(); pack.position.set(0, 0.99, -0.30);
    addPart(pack, GEO.box, suitM, [0, 0.02, 0], { scale: [0.44, 0.54, 0.21] });
    addPart(pack, GEO.box, jointM, [0, 0.14, -0.095], { scale: [0.34, 0.14, 0.04] }); // radiator grille
    addPart(pack, GEO.box, trimM, [0, -0.04, -0.105], { scale: [0.36, 0.055, 0.03] });
    for (const s of [-0.14, 0.14]) {
      // Cylindrical oxygen pressure tanks tucked along backpack sides
      addPart(pack, GEO.capsule, metalM, [s * 1.48, 0.0, -0.02], { scale: [0.055, 0.18, 0.055] });
      // Gimbaled EVA thruster pods
      addPart(pack, GEO.cyl, jointM, [s, -0.27, -0.02], { scale: [hasJetsUp ? 0.08 : 0.065, 0.16, hasJetsUp ? 0.08 : 0.065] });
      addPart(pack, GEO.torusThin, hasJetsUp ? new THREE.MeshBasicMaterial({ color: 0x58e8ff }) : metalM, [s, -0.34, -0.02], { scale: hasJetsUp ? 0.082 : 0.066, rot: [Math.PI / 2, 0, 0] });
    }
    // Backpack status strip & folding whip antenna
    addPart(pack, GEO.box, new THREE.MeshBasicMaterial({ color: hasJetsUp ? 0x52ff9b : 0x58dcff }), [0, 0.22, -0.108], { scale: [0.22, 0.028, 0.01] });
    addPart(pack, GEO.cyl, metalM, [-0.18, 0.42, 0.0], { scale: [0.014, 0.34, 0.014] });
    this.parts.packBeacon = addPart(pack, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffd24a }), [-0.18, 0.60, 0.0], { scale: 0.032 });

    const flameMat = plasmaPlumeMat(L.thruster.colors[0], 0xffffff);
    this.parts.jetFlameL = addPart(pack, GEO.coneOpen, flameMat, [-0.14, -0.56, -0.02], { scale: [0.095, 0.44, 0.095], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameR = addPart(pack, GEO.coneOpen, flameMat, [0.14, -0.56, -0.02], { scale: [0.095, 0.44, 0.095], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameL.visible = false; this.parts.jetFlameR.visible = false;
    this.bodyPivot.add(pack);

    // Articulated Arms, Gloves & Holographic Wrist Scanner
    for (const [side, key] of [[-0.41, 'armL'], [0.41, 'armR']]) {
      const ag = new THREE.Group(); ag.position.set(side, 1.12, 0);
      addPart(ag, GEO.capsule, suitM, [0, -0.11, 0], { scale: [0.095, 0.09, 0.095] });
      addPart(ag, GEO.cyl, jointM, [0, -0.22, 0], { scale: [0.096, 0.055, 0.096] });
      addPart(ag, GEO.capsule, suitM, [0, -0.32, 0.01], { scale: [0.088, 0.08, 0.088] });
      addPart(ag, GEO.sphere, jointM, [0, -0.42, 0.02], { scale: [0.085, 0.09, 0.1] });
      if (key === 'armR') {
        addPart(ag, GEO.cyl, jointM, [0, -0.33, 0.02], { scale: [0.098, 0.10, 0.098] });
        this.parts.scanner = addPart(ag, GEO.box, new THREE.MeshBasicMaterial({ color: 0x58f0ff }), [0, -0.33, 0.11], { scale: [0.08, 0.09, 0.015] });
      }
      this.bodyPivot.add(ag);
      this.parts[key] = ag;
    }

    // Layered Helmet, Sun-Shield Brow, Dual Side Headlamps & Reflective Gold Visor
    this.parts.head = new THREE.Group(); this.parts.head.position.set(0, 1.54, 0);
    addPart(this.parts.head, GEO.sphere, suitM, [0, 0.01, -0.02], { scale: [0.365, 0.37, 0.37] });
    addPart(this.parts.head, GEO.torus, metalM, [0, -0.28, 0], { scale: 0.275, rot: [Math.PI / 2, 0, 0] });
    addPart(this.parts.head, GEO.torusThin, trimM, [0, 0.02, -0.02], { scale: 0.355, rot: [0.12, 0, 0] });
    // Wide panoramic reflective gold/holo visor
    addPart(this.parts.head, GEO.sphere, visorM, [0, 0.02, 0.14], { scale: [0.315, 0.25, 0.26] });
    // Sleek upper sun-shield brow rim (cleanly tucked above visor)
    addPart(this.parts.head, GEO.cyl, jointM, [0, 0.24, 0.06], { scale: [0.27, 0.036, 0.20], rot: [0.28, 0, 0] });
    // Dual side EVA helmet headlamps
    for (const s of [-1, 1]) {
      addPart(this.parts.head, GEO.box, jointM, [s * 0.36, 0.05, 0.02], { scale: [0.08, 0.11, 0.16] });
      addPart(this.parts.head, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xfff8e2 }), [s * 0.36, 0.06, 0.11], { scale: 0.036 });
    }

    // Customizable Helmet Gear
    const hatId = L.hat.id;
    if (hatId === 'antenna') {
      addPart(this.parts.head, GEO.cyl, metalM, [0.22, 0.36, -0.04], { scale: [0.016, 0.34, 0.016], rot: [0, 0, -0.18] });
      addPart(this.parts.head, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x55f0ff }), [0.25, 0.54, -0.04], { scale: 0.042 });
    } else if (hatId === 'catears') {
      for (const s of [-1, 1]) addPart(this.parts.head, GEO.cone, trimM, [s * 0.22, 0.38, 0], { scale: [0.11, 0.23, 0.09], rot: [0, 0, -s * 0.28] });
    } else if (hatId === 'crown') {
      addPart(this.parts.head, GEO.torusThin, sciFiMat(0xffd24a, { metalness: 0.9, roughness: 0.14, emissive: 0xffb830, emissiveIntensity: 0.28 }), [0, 0.38, 0], { scale: 0.24, rot: [Math.PI / 2, 0, 0] });
    } else if (hatId === 'halo') {
      addPart(this.parts.head, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f0ff }), [0, 0.48, 0], { scale: 0.42, rot: [Math.PI / 2 - 0.18, 0, 0.12] });
    } else if (hatId === 'radar') {
      addPart(this.parts.head, GEO.cyl, metalM, [0, 0.4, 0], { scale: [0.028, 0.2, 0.028] });
      addPart(this.parts.head, GEO.sphere, sciFiMat(0x55d8ff, { metalness: 0.65, roughness: 0.2 }), [0, 0.52, 0.04], { scale: [0.22, 0.06, 0.22], rot: [0.5, 0, 0] });
    }

    this.bodyPivot.add(this.parts.head);
    this.look = look;
  }

  update(t, mode = 'idle') {
    if (this.isPrism && this.visorMat) {
      const c = new THREE.Color().setHSL((t * 0.22) % 1, 0.82, 0.62);
      this.visorMat.uniforms.uColor.value.copy(c);
    }
    if (this.parts.packBeacon) {
      this.parts.packBeacon.visible = Math.sin(t * 3.8) > -0.25;
    }
    const jet = mode === 'jet' || mode === 'happy';
    if (this.parts.jetFlameL) {
      this.parts.jetFlameL.visible = jet;
      this.parts.jetFlameR.visible = jet;
      if (jet) {
        const s = 0.85 + Math.sin(t * 34) * 0.28;
        this.parts.jetFlameL.scale.set(0.095, 0.46 * s, 0.095);
        this.parts.jetFlameR.scale.set(0.095, 0.46 * s, 0.095);
      }
    }
    if (mode === 'sit') {
      this.bodyPivot.position.y = 0;
      this.parts.legL.rotation.x = -1.25; this.parts.legR.rotation.x = -1.25;
      this.parts.armL.rotation.x = -0.82; this.parts.armR.rotation.x = -0.82;
      this.parts.armL.rotation.z = -0.1; this.parts.armR.rotation.z = 0.1;
      this.parts.head.rotation.y = Math.sin(t * 1.1) * 0.08;
    } else if (mode === 'walk') {
      const f = t * 9.5;
      this.parts.legL.rotation.x = Math.sin(f) * 0.62;
      this.parts.legR.rotation.x = -Math.sin(f) * 0.62;
      this.parts.armL.rotation.x = -Math.sin(f) * 0.48;
      this.parts.armR.rotation.x = Math.sin(f) * 0.48;
      this.parts.armL.rotation.z = -0.08; this.parts.armR.rotation.z = 0.08;
      this.bodyPivot.position.y = Math.abs(Math.sin(f)) * 0.13;
      this.parts.head.rotation.y = 0;
    } else if (mode === 'jet') {
      this.parts.legL.rotation.x = 0.25 + Math.sin(t * 4) * 0.08;
      this.parts.legR.rotation.x = -0.18 + Math.sin(t * 4) * 0.08;
      this.parts.armL.rotation.z = -0.45; this.parts.armR.rotation.z = 0.45;
      this.parts.armL.rotation.x = 0; this.parts.armR.rotation.x = 0;
      this.bodyPivot.position.y = Math.sin(t * 4) * 0.08;
    } else if (mode === 'happy') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.42;
      this.parts.armL.rotation.z = -2.3 + Math.sin(t * 14) * 0.25;
      this.parts.armR.rotation.z = 2.3 - Math.sin(t * 14) * 0.25;
    } else {
      this.bodyPivot.position.y = Math.sin(t * 2.2) * 0.035;
      this.parts.legL.rotation.x = 0; this.parts.legR.rotation.x = 0;
      this.parts.armL.rotation.x = 0; this.parts.armR.rotation.x = 0;
      this.parts.armL.rotation.z = -0.12; this.parts.armR.rotation.z = 0.12;
      this.parts.head.rotation.y = Math.sin(t * 0.9) * 0.14;
    }
  }
}

// ============================================================================
// Iconic Hero Exploration Spaceship (Swept Wings, Ion Nacelle Rings,
// Volumetric GLSL Plasma Plumes, Glowing Canopy & Navigation Strobes!)
// ============================================================================
class SpaceshipModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.shipBody = new THREE.Group();
    this.root.add(this.shipBody);
    this.flames = [];
    this.plumeMats = [];
    this.nacelleRings = [];
    this.strobes = [];
    this.legs = [];
    this.build(look);
  }

  build(look) {
    disposeChildren(this.shipBody);
    this.flames = [];
    this.plumeMats = [];
    this.nacelleRings = [];
    this.strobes = [];
    this.legs = [];
    const L = resolveLook(look);
    const hullM = sciFiMat(L.hull.color, { roughness: 0.22, metalness: 0.44, rimStrength: 0.36 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.20, metalness: 0.62, rimStrength: 0.28 });
    const titanM = sciFiMat(0x222b42, { roughness: 0.34, metalness: 0.78 });
    const chromeM = sciFiMat(0xb8c8de, { roughness: 0.14, metalness: 0.92 });
    const primaryCol = L.thruster.colors[0];
    const glowM = new THREE.MeshBasicMaterial({ color: primaryCol });
    const glassM = sciFiMat(0x62d6ff, {
      roughness: 0.05, metalness: 0.94, opacity: 0.46, transparent: true,
      emissive: 0x2490d8, emissiveIntensity: 0.24, rimColor: 0xffffff, rimStrength: 0.85
    });

    // Sculpted chined metallic-ceramic main fuselage
    addPart(this.shipBody, GEO.capsule, hullM, [0, 0.56, 0.02], { scale: [0.62, 1.18, 0.42], rot: [Math.PI / 2, 0, 0] });
    // Sleek tapered nosecone & titanium sensor tip
    addPart(this.shipBody, GEO.cone, hullM, [0, 0.54, 1.88], { scale: [0.56, 1.52, 0.38], rot: [Math.PI / 2, 0, 0] });
    addPart(this.shipBody, GEO.cone, chromeM, [0, 0.53, 2.66], { scale: [0.12, 0.42, 0.10], rot: [Math.PI / 2, 0, 0] });
    // Sculpted forward accent stripes & dark thermal belly shield
    addPart(this.shipBody, GEO.box, accM, [0, 0.76, 1.12], { scale: [0.38, 0.05, 1.1], rot: [0.16, 0, 0] });
    addPart(this.shipBody, GEO.capsule, titanM, [0, 0.32, 0.12], { scale: [0.50, 1.12, 0.14], rot: [Math.PI / 2, 0, 0] });
    // Dorsal radiator spine with crisp metallic ribs
    addPart(this.shipBody, GEO.box, titanM, [0, 0.86, -0.58], { scale: [0.24, 0.12, 1.25] });
    for (let i = 0; i < 4; i++) {
      addPart(this.shipBody, GEO.box, chromeM, [0, 0.93, -0.22 - i * 0.26], { scale: [0.26, 0.025, 0.06] });
    }
    // Glowing lateral chines & forward ion intakes
    for (const s of [-1, 1]) {
      addPart(this.shipBody, GEO.box, titanM, [s * 0.58, 0.52, 0.18], { scale: [0.16, 0.18, 1.48], rot: [0, s * 0.08, 0] });
      addPart(this.shipBody, GEO.box, glowM, [s * 0.67, 0.54, 0.26], { scale: [0.03, 0.055, 1.22], rot: [0, s * 0.08, 0] });
      addPart(this.shipBody, GEO.box, accM, [s * 0.52, 0.66, -0.45], { scale: [0.22, 0.08, 0.95] });
    }

    // Panoramic Beveled Cockpit Canopy + Glowing Instrument Console + Mini Pilot
    const cockpit = new THREE.Group(); cockpit.position.set(0, 0.88, 0.42);
    addPart(cockpit, GEO.sphere, titanM, [0, -0.05, 0], { scale: [0.44, 0.12, 0.78] });
    addPart(cockpit, GEO.box, new THREE.MeshBasicMaterial({ color: 0x58f0ff }), [0, 0.06, 0.44], { scale: [0.28, 0.05, 0.06], rot: [-0.45, 0, 0] });
    this.pilotGroup = new THREE.Group();
    addPart(this.pilotGroup, GEO.capsule, sciFiMat(L.suit.color), [0, 0.05, -0.06], { scale: [0.13, 0.08, 0.11] });
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.suit.color), [0, 0.22, -0.04], { scale: 0.17 });
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.visor.color, { roughness: 0.06, metalness: 0.94 }), [0, 0.23, 0.05], { scale: [0.145, 0.11, 0.12] });
    cockpit.add(this.pilotGroup);
    addPart(cockpit, GEO.sphere, glassM, [0, 0.09, 0.04], { scale: [0.41, 0.30, 0.78] });
    // Sleek canopy frame arches
    addPart(cockpit, GEO.torusUltraThin, titanM, [0, 0.05, 0.22], { scale: [0.38, 0.29, 0.3], rot: [0.42, 0, 0] });
    addPart(cockpit, GEO.torusUltraThin, titanM, [0, 0.05, -0.26], { scale: [0.39, 0.28, 0.3], rot: [-0.32, 0, 0] });
    this.shipBody.add(cockpit);

    // Sleek Swept Wings (honoring all 5 Hangar wing configurations!) + Port/Starboard Strobes
    const addStrobe = (pos, col, phase = 0) => {
      const sp = new THREE.Mesh(GEO.sphereLo, new THREE.MeshBasicMaterial({ color: col }));
      sp.position.set(...pos); sp.scale.setScalar(0.058);
      this.shipBody.add(sp);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX_SPARK, color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(...pos); halo.scale.setScalar(0.55);
      this.shipBody.add(halo);
      this.strobes.push({ sp, halo, phase });
    };

    const wId = L.wings.id;
    const wg = getSweptWingGeo();
    const fg = getTailFinGeo();
    if (wId === 'delta') {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wg, hullM);
        w.position.set(s * 1.48, 0.48, -0.32);
        w.scale.set(s * 1.08, 1.0, 1.15);
        w.rotation.z = -s * 0.06;
        this.shipBody.add(w);
        addPart(this.shipBody, GEO.box, accM, [s * 1.44, 0.52, -0.18], { scale: [1.55, 0.04, 0.22], rot: [0, s * 0.56, -s * 0.06] });
        // Wingtip sensor pods + winglets
        addPart(this.shipBody, GEO.capsule, titanM, [s * 2.38, 0.44, -0.82], { scale: [0.065, 0.46, 0.065], rot: [Math.PI / 2, 0, 0] });
        addPart(this.shipBody, fg, accM, [s * 2.38, 0.64, -0.88], { scale: [0.45, 0.52, 0.68], rot: [0, 0, -s * 0.34] });
        addStrobe([s * 2.45, 0.84, -0.96], s > 0 ? 0xff3a55 : 0x3aff8a, s > 0 ? 0 : 0.25);
      }
      // Twin canted dorsal stabilizer fins
      for (const s of [-1, 1]) {
        addPart(this.shipBody, fg, accM, [s * 0.54, 1.04, -1.04], { scale: [0.85, 0.88, 0.95], rot: [0, 0, -s * 0.34] });
      }
    } else if (wId === 'dart') {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wg, accM);
        w.position.set(s * 1.62, 0.49, -0.22);
        w.scale.set(s * 1.32, 0.85, 0.82);
        w.rotation.y = -s * 0.22;
        this.shipBody.add(w);
        addPart(this.shipBody, GEO.cone, chromeM, [s * 2.55, 0.48, -0.15], { scale: [0.11, 1.15, 0.11], rot: [Math.PI / 2, 0, 0] });
        addStrobe([s * 2.56, 0.52, -0.68], s > 0 ? 0xff3a55 : 0x3aff8a, s > 0 ? 0 : 0.2);
      }
      addPart(this.shipBody, fg, hullM, [0, 1.15, -1.08], { scale: [0.9, 1.05, 1.05] });
    } else if (wId === 'solar') {
      const panelM = sciFiMat(0x1644a8, { roughness: 0.14, metalness: 0.86, rimColor: 0x70e8ff, rimStrength: 0.55 });
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.cyl, chromeM, [s * 1.05, 0.54, -0.28], { scale: [0.045, 1.2, 0.045], rot: [0, 0, Math.PI / 2] });
        addPart(this.shipBody, GEO.box, panelM, [s * 1.98, 0.54, -0.28], { scale: [1.75, 0.04, 0.98] });
        for (let r = -0.35; r <= 0.36; r += 0.35) {
          addPart(this.shipBody, GEO.box, chromeM, [s * 1.98, 0.568, -0.28 + r], { scale: [1.76, 0.014, 0.025] });
        }
        addStrobe([s * 2.86, 0.56, -0.28], s > 0 ? 0xff3a55 : 0x3aff8a, s > 0 ? 0 : 0.3);
      }
    } else if (wId === 'ring') {
      const warpRing = addPart(this.shipBody, GEO.torusThin, accM, [0, 0.56, -0.52], { scale: [1.72, 1.72, 1.25] });
      const innerHolo = addPart(this.shipBody, GEO.torusUltraThin, holoRingMat(primaryCol, 0.9, 8, 2.4), [0, 0.56, -0.52], { scale: 1.58 });
      this.nacelleRings.push(innerHolo);
      void warpRing;
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, hullM, [s * 1.08, 0.56, -0.52], { scale: [1.1, 0.07, 0.30] });
        addStrobe([s * 1.78, 0.56, -0.52], s > 0 ? 0xff3a55 : 0x3aff8a, s > 0 ? 0 : 0.25);
      }
    } else {
      // Star Cruiser twin split X-foils
      for (const s of [-1, 1]) {
        for (const v of [-1, 1]) {
          const w = new THREE.Mesh(wg, v > 0 ? accM : hullM);
          w.position.set(s * 1.42, 0.54 + v * 0.24, -0.34);
          w.scale.set(s * 1.02, 0.8, 0.88);
          w.rotation.z = s * v * 0.24;
          this.shipBody.add(w);
        }
        addStrobe([s * 2.28, 0.94, -0.78], s > 0 ? 0xff3a55 : 0x3aff8a, s > 0 ? 0 : 0.25);
      }
    }
    // White dorsal anti-collision strobe
    addStrobe([0, 1.02, -0.95], 0xffffff, 0.6);

    // Twin Sculpted Ion Engine Nacelles + Glowing Containment Rings + Volumetric GLSL Plasma Plumes!
    const hasAfter = getGearLvlSafe('afterburner') > 0;
    const plumeOuterM = plasmaPlumeMat(primaryCol, L.thruster.colors[1] || 0xffffff);
    const plumeInnerM = plasmaPlumeMat(0xffffff, primaryCol);
    this.plumeMats.push(plumeOuterM, plumeInnerM);

    for (const s of [-0.46, 0.46]) {
      addPart(this.shipBody, GEO.cyl, titanM, [s, 0.48, -1.26], { scale: [0.24, 0.68, 0.24], rot: [Math.PI / 2, 0, 0] });
      addPart(this.shipBody, GEO.cyl, chromeM, [s, 0.48, -1.56], { scale: [0.21, 0.16, 0.21], rot: [Math.PI / 2, 0, 0] });
      // Rotating luminous ion nacelle containment ring
      const nr = addPart(this.shipBody, GEO.torusThin, holoRingMat(hasAfter ? 0xffd24a : primaryCol, 0.95, 6, 3.2), [s, 0.48, -1.54], { scale: hasAfter ? 0.32 : 0.265 });
      this.nacelleRings.push(nr);
      // Inner incandescent turbine disc
      addPart(this.shipBody, GEO.disc, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), [s, 0.48, -1.62], { scale: 0.155 });

      // Volumetric Plasma Thruster Plume
      const flg = new THREE.Group(); flg.position.set(s, 0.48, -1.62);
      addPart(flg, GEO.coneOpen, plumeOuterM, [0, 0, -0.78], { scale: [0.24, 1.56, 0.24], rot: [-Math.PI / 2, 0, 0] });
      addPart(flg, GEO.coneOpen, plumeInnerM, [0, 0, -0.45], { scale: [0.12, 0.90, 0.12], rot: [-Math.PI / 2, 0, 0] });
      this.shipBody.add(flg);
      this.flames.push(flg);
    }

    // Visible Functional Gear Upgrade Pods (rewarding visual progression!)
    if (getGearLvlSafe('telephoto') > 0) {
      // Sleek chin Deep-Space Telephoto Optic Turret
      addPart(this.shipBody, GEO.cyl, chromeM, [0, 0.24, 1.38], { scale: [0.12, 0.48, 0.12], rot: [Math.PI / 2, 0, 0] });
      addPart(this.shipBody, GEO.disc, new THREE.MeshBasicMaterial({ color: 0x70f5ff }), [0, 0.24, 1.63], { scale: 0.095 });
    }
    if (getGearLvlSafe('magnetSweeper') > 0) {
      // Subtle twin bow magnetic collector emitter fins
      const arc = addPart(this.shipBody, GEO.torusUltraThin, holoRingMat(0x52ff9b, 0.72, 4, 2.0), [0, 0.52, 1.75], { scale: 0.46 });
      this.nacelleRings.push(arc);
    }

    // Articulated Retractable Landing Struts
    for (const [lx, lz] of [[-0.64, 0.52], [0.64, 0.52], [0, -0.92]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.24, lz);
      addPart(leg, GEO.cyl, chromeM, [0, -0.24, 0], { scale: [0.04, 0.48, 0.04] });
      addPart(leg, GEO.cyl, titanM, [0, -0.14, 0], { scale: [0.065, 0.18, 0.065] });
      addPart(leg, GEO.cyl, accM, [0, -0.48, 0], { scale: [0.19, 0.045, 0.19] });
      this.shipBody.add(leg);
      this.legs.push(leg);
    }
    this.look = look;
  }

  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.48, -1.78).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, bank = 0, pitch = 0, landed = false, boost = false } = {}) {
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, 0.18);
      leg.visible = leg.scale.y > 0.05;
    }
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, 0.14);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch, 0.14);
    this.shipBody.position.y = landed ? 0.26 : Math.sin(t * 2.6) * 0.09;
    const flameLen = landed ? 0.001 : (0.40 + thrust * 1.15 + (boost ? 1.45 : 0)) * (0.90 + Math.sin(t * 38) * 0.12);
    for (const m of this.plumeMats) m.uniforms.uBoost.value = boost ? 1.0 : 0.0;
    for (const f of this.flames) {
      f.visible = !landed;
      f.scale.set(boost ? 1.38 : 1.0, boost ? 1.38 : 1.0, flameLen);
    }
    for (let i = 0; i < this.nacelleRings.length; i++) {
      this.nacelleRings[i].rotation.z = t * (i % 2 ? -3.2 : 3.2) * (boost ? 2.2 : 1.0);
    }
    for (const st of this.strobes) {
      const p = (t * 0.85 + st.phase) % 1;
      const blink = p < 0.08 || (p > 0.14 && p < 0.21);
      st.sp.visible = blink || st.phase < 0.5;
      st.halo.material.opacity = blink ? 0.95 : (st.phase < 0.5 ? 0.22 : 0.0);
      st.halo.scale.setScalar(blink ? 0.72 : 0.34);
    }
  }
}

// ============================================================================
// Sleek Sci-Fi Field Science Companion Droid
// ============================================================================
function buildCosmicFriend(entry) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const col = entry.color || 0x55d8ff;
  const mainM = sciFiMat(col, { roughness: 0.24, metalness: 0.52 });
  const ceramicM = sciFiMat(0xeef4fc, { roughness: 0.30, metalness: 0.18 });
  const darkM = sciFiMat(0x1b2238, { roughness: 0.22, metalness: 0.78 });
  const glowM = new THREE.MeshBasicMaterial({ color: col });

  addPart(body, GEO.sphere, ceramicM, [0, 0.86, 0], { scale: [0.46, 0.42, 0.44] });
  addPart(body, GEO.sphere, mainM, [0, 0.94, -0.02], { scale: [0.47, 0.24, 0.45] });
  addPart(body, GEO.box, darkM, [0, 0.86, 0.34], { scale: [0.46, 0.22, 0.14] });
  addCuteEye(body, [-0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  addCuteEye(body, [0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  const ring = addPart(body, GEO.torusUltraThin, glowM, [0, 0.86, 0], { scale: 0.68, rot: [1.1, 0.2, 0.3] });
  addPart(body, GEO.cone, darkM, [0, 0.36, 0], { scale: [0.22, 0.3, 0.22], rot: [Math.PI, 0, 0] });
  addPart(body, GEO.sphere, glowM, [0, 0.2, 0], { scale: 0.09 });
  addPart(body, GEO.cyl, darkM, [0.24, 1.32, -0.05], { scale: [0.02, 0.34, 0.02] });
  addPart(body, GEO.sphere, glowM, [0.24, 1.5, -0.05], { scale: 0.055 });

  root.userData = {
    height: 1.6,
    update(t, mood = 'idle') {
      const happy = mood === 'happy';
      body.position.y = happy ? Math.abs(Math.sin(t * 7)) * 0.36 : Math.sin(t * 2.2) * 0.1;
      ring.rotation.z = t * (happy ? 3.5 : 1.2);
      ring.rotation.x = 1.1 + Math.sin(t * 1.5) * 0.2;
    }
  };
  return root;
}

// Crisp Minimal Sci-Fi World Label Sprite
function makeBadgeSprite(text, bg = 'rgba(7,12,30,0.74)', accent = '#58dcff') {
  const tex = makeCanvasTex(384, 68, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(10, 10, w - 20, h - 20, 24); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '600 24px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(5.2, 0.92, 1);
  return sp;
}

// ============================================================================
// Sleek 3D Orbital Research Station with Holographic Docking Rings
// (ZERO giant opaque cone beams!)
// ============================================================================
class SpaceBaseEncounter {
  constructor(entry) {
    this.entry = entry;
    this.state = 'waiting';
    this.freed = false;
    this.t = Math.random() * 10;
    this.root = new THREE.Group();

    const col = entry.color || 0x58dcff;
    const metalM = sciFiMat(0x232d47, { roughness: 0.30, metalness: 0.76 });
    const whiteM = sciFiMat(0xe4ecf8, { roughness: 0.28, metalness: 0.28 });
    const chromeM = sciFiMat(0xb0c2da, { roughness: 0.16, metalness: 0.88 });
    const glassM = sciFiMat(0x70d8ff, { roughness: 0.08, metalness: 0.88, opacity: 0.34, transparent: true, rimColor: 0xffffff, rimStrength: 0.65 });
    const glowM = new THREE.MeshBasicMaterial({ color: col });

    // Multi-tiered precision orbital docking platform
    addPart(this.root, GEO.cyl, metalM, [0, -0.22, 0], { scale: [3.4, 0.34, 3.4] });
    addPart(this.root, GEO.cyl, whiteM, [0, 0.02, 0], { scale: [2.95, 0.08, 2.95] });
    addPart(this.root, GEO.torusUltraThin, chromeM, [0, 0.08, 0], { scale: 3.15, rot: [Math.PI / 2, 0, 0] });
    addPart(this.root, GEO.cone, metalM, [0, -0.82, 0], { scale: [1.5, 0.9, 1.5], rot: [Math.PI, 0, 0] });

    // Illuminated Geodesic Research Dome with metallic frame ribs
    addPart(this.root, GEO.sphere, glassM, [-1.25, 0.14, -1.05], { scale: [1.08, 0.84, 1.08] });
    addPart(this.root, GEO.torusUltraThin, chromeM, [-1.25, 0.14, -1.05], { scale: 1.09, rot: [0, 0.4, 0] });
    addPart(this.root, GEO.cyl, metalM, [-1.25, 0.08, -1.05], { scale: [1.14, 0.14, 1.14] });
    addPart(this.root, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), [-1.25, 0.32, -1.05], { scale: 0.34 });

    // Comms Array & Ribbed Solar Photovoltaic Wings
    addPart(this.root, GEO.cyl, whiteM, [1.45, 0.68, -1.05], { scale: [0.09, 1.35, 0.09] });
    this.dish = addPart(this.root, GEO.sphere, chromeM, [1.45, 1.44, -1.05], { scale: [0.46, 0.11, 0.46], rot: [0.55, 0, 0] });
    const panelM = sciFiMat(0x1644a8, { roughness: 0.16, metalness: 0.84, rimColor: 0x70e8ff, rimStrength: 0.5 });
    for (const s of [-1, 1]) {
      addPart(this.root, GEO.cyl, chromeM, [s * 3.25, 0.04, -0.68], { scale: [0.05, 1.1, 0.05], rot: [0, 0, Math.PI / 2] });
      addPart(this.root, GEO.box, panelM, [s * 4.35, 0.04, -0.68], { scale: [1.95, 0.04, 0.96] });
      addPart(this.root, GEO.box, chromeM, [s * 4.35, 0.068, -0.68], { scale: [1.96, 0.015, 0.03] });
    }

    // Companion Droid
    this.friend = buildCosmicFriend(entry);
    this.friend.position.set(0, 0.12, -0.45);
    this.root.add(this.friend);

    // Sleek Luminous Holographic Orbital Docking Rings (replaces v2's giant opaque cone beam!)
    this.outerDockMat = holoRingMat(col, 0.82, 6.0, 1.35);
    this.innerDockMat = holoRingMat(0xffffff, 0.65, 3.0, -2.1);
    this.padRing = addPart(this.root, GEO.torusThin, this.outerDockMat, [0, 0.18, 0], { scale: 4.5, rot: [Math.PI / 2, 0, 0] });
    this.padRing.name = 'holo_dock_ring_outer';
    this.elevRing = addPart(this.root, GEO.torusUltraThin, this.innerDockMat, [0, 0.85, 0], { scale: 3.7, rot: [Math.PI / 2, 0, 0] });
    this.elevRing.name = 'holo_dock_ring_inner';
    // Sleek low-profile horizontal holographic docking rings (no vertical giant hoop!)
    this.haloArc = addPart(this.root, GEO.torusUltraThin, holoRingMat(col, 0.38, 8.0, 0.75), [0, -0.28, 0], { scale: 5.35, rot: [Math.PI / 2, 0, 0] });
    this.haloArc.name = 'holo_dock_ring_halo';
    this.beaconNodes = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bn = addPart(this.root, GEO.sphereLo, glowM, [Math.cos(a) * 3.15, 0.22, Math.sin(a) * 3.15], { scale: 0.09 });
      this.beaconNodes.push(bn);
    }

    // Floating holographic pad landing target pip
    this.beam = null; // explicitly null — no opaque cone beams in v3!

    this.label = makeBadgeSprite(entry.baseName, 'rgba(8,14,34,0.82)', '#' + col.toString(16).padStart(6, '0'));
    this.label.position.set(0, 3.4, 0);
    this.root.add(this.label);
  }

  reveal() {
    this.state = 'freed';
    this.freed = true;
    this.outerDockMat.uniforms.uColor.value.setHex(0x4ce3a0);
  }

  update(dt, t) {
    this.t += dt;
    this.dish.rotation.y = t * 0.9;
    const s = 4.45 + Math.sin(t * 2.4 + this.t * 0.1) * 0.14;
    this.padRing.scale.setScalar(s);
    this.padRing.rotation.z = t * 0.35;
    this.elevRing.position.y = 0.72 + Math.sin(t * 1.9) * 0.26;
    this.elevRing.rotation.z = -t * 0.62;
    this.haloArc.rotation.z = t * 0.22;
    this.outerDockMat.uniforms.uOpacity.value = this.freed ? 0.45 : (0.72 + Math.sin(t * 2.6) * 0.16);
    this.innerDockMat.uniforms.uOpacity.value = this.freed ? 0.26 : (0.52 + Math.cos(t * 3.1) * 0.15);
    this.friend.userData.update(t, this.freed ? 'happy' : 'idle');
  }
}

// Soft ground contact shadow (unlit, depth-tested, never writes depth).
function makeBlobShadow(size = 1) {
  const m = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({
    map: TEX_SHADOW, transparent: true, depthWrite: false, opacity: 1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  m.rotation.x = -Math.PI / 2;
  m.scale.setScalar(size);
  m.renderOrder = 2;
  return m;
}
