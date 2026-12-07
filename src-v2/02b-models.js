function resolveLook(look = DEFAULT_LOOK) {
  const get = cat => CATALOG[cat].items.find(x => x.id === (look[cat] ?? DEFAULT_LOOK[cat])) || CATALOG[cat].items[0];
  return { suit: get('suit'), visor: get('visor'), hull: get('hull'), wings: get('wings'), hat: get('hat'), thruster: get('thruster') };
}

// ============================================================================
// Sleek Modern 3D Artemis-Style Astronaut Model (Zero Cartoon Outlines!)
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
    const suitM = sciFiMat(L.suit.color, { roughness: 0.46, metalness: 0.12, rimStrength: 0.28 });
    const trimM = sciFiMat(L.suit.trim ?? L.hull.accent ?? 0x4f9cff, { roughness: 0.3, metalness: 0.45 });
    const jointM = sciFiMat(0x252c44, { roughness: 0.55, metalness: 0.35 });
    const visorM = sciFiMat(L.visor.color, {
      roughness: 0.1, metalness: 0.85,
      emissive: L.visor.color, emissiveIntensity: 0.22,
      rimColor: 0xffffff, rimStrength: 0.55, unique: true
    });
    this.visorMat = visorM;
    this.isPrism = !!L.visor.prism;

    // Legs
    for (const [side, key] of [[-0.18, 'legL'], [0.18, 'legR']]) {
      const lg = new THREE.Group(); lg.position.set(side, 0.52, 0);
      addPart(lg, GEO.capsule, suitM, [0, -0.22, 0], { scale: [0.13, 0.19, 0.13] });
      addPart(lg, GEO.cyl, jointM, [0, -0.24, 0], { scale: [0.135, 0.08, 0.135] });
      addPart(lg, GEO.box, jointM, [0, -0.46, 0.05], { scale: [0.19, 0.14, 0.29] });
      this.bodyPivot.add(lg);
      this.parts[key] = lg;
    }

    // Torso & Chest Telemetry Display
    addPart(this.bodyPivot, GEO.capsule, suitM, [0, 0.94, 0], { scale: [0.32, 0.26, 0.26] });
    addPart(this.bodyPivot, GEO.box, jointM, [0, 0.96, 0.24], { scale: [0.28, 0.2, 0.08] });
    addPart(this.bodyPivot, GEO.box, new THREE.MeshBasicMaterial({ color: 0x55e2ff }), [0, 0.98, 0.285], { scale: [0.2, 0.06, 0.01] });
    addPart(this.bodyPivot, GEO.cyl, jointM, [0, 0.62, 0], { scale: [0.33, 0.1, 0.27] });

    // Sculpted PLSS Life-Support Jetpack
    const pack = new THREE.Group(); pack.position.set(0, 0.98, -0.29);
    addPart(pack, GEO.box, suitM, [0, 0, 0], { scale: [0.42, 0.5, 0.2] });
    addPart(pack, GEO.cyl, trimM, [-0.13, -0.24, -0.02], { scale: [0.065, 0.16, 0.065] });
    addPart(pack, GEO.cyl, trimM, [0.13, -0.24, -0.02], { scale: [0.065, 0.16, 0.065] });
    const flameM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0], transparent: true, opacity: 0.9 });
    this.parts.jetFlameL = addPart(pack, GEO.cone, flameM, [-0.13, -0.45, -0.02], { scale: [0.075, 0.28, 0.075], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameR = addPart(pack, GEO.cone, flameM, [0.13, -0.45, -0.02], { scale: [0.075, 0.28, 0.075], rot: [Math.PI, 0, 0] });
    this.parts.jetFlameL.visible = false; this.parts.jetFlameR.visible = false;
    this.bodyPivot.add(pack);

    // Arms & Wrist Scanner
    for (const [side, key] of [[-0.4, 'armL'], [0.4, 'armR']]) {
      const ag = new THREE.Group(); ag.position.set(side, 1.14, 0);
      addPart(ag, GEO.capsule, suitM, [0, -0.2, 0], { scale: [0.1, 0.17, 0.1] });
      addPart(ag, GEO.sphere, jointM, [0, -0.39, 0], { scale: 0.1 });
      if (key === 'armR') {
        this.parts.scanner = addPart(ag, GEO.box, sciFiMat(0x55e2ff, { emissive: 0x55e2ff, emissiveIntensity: 0.5 }), [0, -0.34, 0.08], { scale: [0.09, 0.12, 0.08] });
      }
      this.bodyPivot.add(ag);
      this.parts[key] = ag;
    }

    // Sleek Helmet & Gold/Holo Reflective Visor
    this.parts.head = new THREE.Group(); this.parts.head.position.set(0, 1.54, 0);
    addPart(this.parts.head, GEO.sphere, suitM, [0, 0, 0], { scale: 0.38 });
    addPart(this.parts.head, GEO.torus, trimM, [0, -0.29, 0], { scale: 0.3, rot: [Math.PI / 2, 0, 0] });
    addPart(this.parts.head, GEO.sphere, visorM, [0, 0.02, 0.16], { scale: [0.3, 0.24, 0.25] });
    for (const s of [-1, 1]) addPart(this.parts.head, GEO.cyl, jointM, [s * 0.37, 0, 0], { scale: [0.08, 0.1, 0.08], rot: [0, 0, Math.PI / 2] });

    // Helmet Gear
    const hatId = L.hat.id;
    if (hatId === 'antenna') {
      addPart(this.parts.head, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.7 }), [0.22, 0.36, -0.04], { scale: [0.018, 0.34, 0.018], rot: [0, 0, -0.18] });
      addPart(this.parts.head, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x55f0ff }), [0.25, 0.54, -0.04], { scale: 0.045 });
    } else if (hatId === 'catears') {
      for (const s of [-1, 1]) addPart(this.parts.head, GEO.cone, trimM, [s * 0.22, 0.38, 0], { scale: [0.12, 0.24, 0.1], rot: [0, 0, -s * 0.28] });
    } else if (hatId === 'crown') {
      addPart(this.parts.head, GEO.torusThin, sciFiMat(0xffd24a, { metalness: 0.85, roughness: 0.18, emissive: 0xffb830, emissiveIntensity: 0.25 }), [0, 0.38, 0], { scale: 0.24, rot: [Math.PI / 2, 0, 0] });
    } else if (hatId === 'halo') {
      addPart(this.parts.head, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f0ff }), [0, 0.48, 0], { scale: 0.42, rot: [Math.PI / 2 - 0.18, 0, 0.12] });
    } else if (hatId === 'radar') {
      addPart(this.parts.head, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.6 }), [0, 0.4, 0], { scale: [0.03, 0.2, 0.03] });
      addPart(this.parts.head, GEO.sphere, sciFiMat(0x55d8ff, { metalness: 0.5 }), [0, 0.52, 0.04], { scale: [0.22, 0.06, 0.22], rot: [0.5, 0, 0] });
    }

    this.bodyPivot.add(this.parts.head);
    this.look = look;
  }

  update(t, mode = 'idle') {
    if (this.isPrism && this.visorMat) {
      const c = new THREE.Color().setHSL((t * 0.22) % 1, 0.82, 0.62);
      this.visorMat.uniforms.uColor.value.copy(c);
    }
    const jet = mode === 'jet' || mode === 'happy';
    if (this.parts.jetFlameL) {
      this.parts.jetFlameL.visible = jet;
      this.parts.jetFlameR.visible = jet;
      if (jet) {
        const s = 0.85 + Math.sin(t * 32) * 0.3;
        this.parts.jetFlameL.scale.set(0.075, 0.34 * s, 0.075);
        this.parts.jetFlameR.scale.set(0.075, 0.34 * s, 0.075);
      }
    }
    if (mode === 'walk') {
      const f = t * 9.5;
      this.parts.legL.rotation.x = Math.sin(f) * 0.62;
      this.parts.legR.rotation.x = -Math.sin(f) * 0.62;
      this.parts.armL.rotation.x = -Math.sin(f) * 0.5;
      this.parts.armR.rotation.x = Math.sin(f) * 0.5;
      this.parts.armL.rotation.z = -0.1; this.parts.armR.rotation.z = 0.1;
      this.bodyPivot.position.y = Math.abs(Math.sin(f)) * 0.14;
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
      this.bodyPivot.position.y = Math.sin(t * 2.2) * 0.04;
      this.parts.legL.rotation.x = 0; this.parts.legR.rotation.x = 0;
      this.parts.armL.rotation.x = 0; this.parts.armR.rotation.x = 0;
      this.parts.armL.rotation.z = -0.12; this.parts.armR.rotation.z = 0.12;
      this.parts.head.rotation.y = Math.sin(t * 0.9) * 0.14;
    }
  }
}

// ============================================================================
// Sleek Modern 3D Exploration Spaceship (Metallic-Ceramic Sci-Fi Hull!)
// ============================================================================
class SpaceshipModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.shipBody = new THREE.Group();
    this.root.add(this.shipBody);
    this.flames = [];
    this.legs = [];
    this.build(look);
  }

  build(look) {
    disposeChildren(this.shipBody);
    this.flames = [];
    this.legs = [];
    const L = resolveLook(look);
    const hullM = sciFiMat(L.hull.color, { roughness: 0.28, metalness: 0.35, rimStrength: 0.32 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.25, metalness: 0.5 });
    const darkM = sciFiMat(0x1f273d, { roughness: 0.42, metalness: 0.65 });
    const glowM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0] });
    const glassM = sciFiMat(0x55c8ff, { roughness: 0.08, metalness: 0.9, opacity: 0.52, transparent: true, rimColor: 0xffffff, rimStrength: 0.65 });
    const flameM = new THREE.MeshBasicMaterial({ color: L.thruster.colors[0], transparent: true, opacity: 0.88 });
    const flameCoreM = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Aerodynamic fuselage
    addPart(this.shipBody, GEO.capsule, hullM, [0, 0.56, 0], { scale: [0.64, 1.05, 0.5], rot: [Math.PI / 2, 0, 0] });
    addPart(this.shipBody, GEO.cone, accM, [0, 0.56, 1.65], { scale: [0.58, 1.25, 0.46], rot: [Math.PI / 2, 0, 0] });
    addPart(this.shipBody, GEO.box, darkM, [0, 0.86, 0.5], { scale: [0.2, 0.1, 1.1] });
    // Glowing side ion intake strips
    for (const s of [-1, 1]) {
      addPart(this.shipBody, GEO.box, glowM, [s * 0.64, 0.56, 0.2], { scale: [0.04, 0.08, 1.1] });
    }

    // Sleek Cockpit Canopy + Mini Pilot
    const cockpit = new THREE.Group(); cockpit.position.set(0, 0.96, 0.35);
    addPart(cockpit, GEO.sphere, darkM, [0, -0.05, 0], { scale: [0.46, 0.14, 0.62] });
    this.pilotGroup = new THREE.Group();
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.suit.color), [0, 0.2, 0], { scale: 0.2 });
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.visor.color, { roughness: 0.1, metalness: 0.85 }), [0, 0.21, 0.09], { scale: [0.16, 0.12, 0.13] });
    cockpit.add(this.pilotGroup);
    addPart(cockpit, GEO.sphere, glassM, [0, 0.1, 0], { scale: [0.44, 0.34, 0.64] });
    this.shipBody.add(cockpit);

    // Customizable Wings
    const wId = L.wings.id;
    if (wId === 'delta') {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.15, 0.46, -0.35], { scale: [1.45, 0.08, 1.0], rot: [0, s * 0.42, -s * 0.08] });
        addPart(this.shipBody, GEO.cyl, darkM, [s * 1.78, 0.48, -0.58], { scale: [0.09, 0.95, 0.09], rot: [Math.PI / 2, 0, 0] });
      }
      addPart(this.shipBody, GEO.box, accM, [0, 1.12, -0.9], { scale: [0.08, 0.72, 0.62], rot: [-0.32, 0, 0] });
    } else if (wId === 'dart') {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.32, 0.48, -0.45], { scale: [1.9, 0.07, 0.56], rot: [0, s * 0.64, -s * 0.06] });
        addPart(this.shipBody, GEO.cone, hullM, [s * 2.0, 0.46, -0.08], { scale: [0.13, 0.9, 0.13], rot: [Math.PI / 2, 0, 0] });
      }
    } else if (wId === 'solar') {
      const panelM = sciFiMat(0x1f52b8, { roughness: 0.2, metalness: 0.75 });
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.cyl, darkM, [s * 0.9, 0.55, -0.25], { scale: [0.05, 0.9, 0.05], rot: [0, 0, Math.PI / 2] });
        addPart(this.shipBody, GEO.box, panelM, [s * 1.72, 0.55, -0.25], { scale: [1.45, 0.05, 0.92] });
      }
    } else if (wId === 'ring') {
      addPart(this.shipBody, GEO.torusThin, accM, [0, 0.56, -0.45], { scale: [1.55, 1.55, 1.1] });
      for (const s of [-1, 1]) addPart(this.shipBody, GEO.box, hullM, [s * 0.95, 0.56, -0.45], { scale: [0.9, 0.08, 0.28] });
    } else {
      for (const s of [-1, 1]) {
        addPart(this.shipBody, GEO.box, accM, [s * 1.2, 0.7, -0.32], { scale: [1.55, 0.07, 0.74], rot: [0, s * 0.28, s * 0.2] });
        addPart(this.shipBody, GEO.box, hullM, [s * 1.2, 0.34, -0.32], { scale: [1.55, 0.07, 0.74], rot: [0, s * 0.28, -s * 0.2] });
      }
    }

    // Twin Engine Nacelles & Plasma Plumes
    for (const s of [-0.36, 0.36]) {
      addPart(this.shipBody, GEO.cyl, darkM, [s, 0.48, -1.32], { scale: [0.2, 0.46, 0.2], rot: [Math.PI / 2, 0, 0] });
      const fg = new THREE.Group(); fg.position.set(s, 0.48, -1.58);
      addPart(fg, GEO.cone, flameM, [0, 0, -0.46], { scale: [0.18, 1.05, 0.18], rot: [-Math.PI / 2, 0, 0] });
      addPart(fg, GEO.cone, flameCoreM, [0, 0, -0.26], { scale: [0.09, 0.56, 0.09], rot: [-Math.PI / 2, 0, 0] });
      this.shipBody.add(fg);
      this.flames.push(fg);
    }

    // Retractable Landing Struts
    for (const [lx, lz] of [[-0.55, 0.45], [0.55, 0.45], [0, -0.75]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.18, lz);
      addPart(leg, GEO.cyl, darkM, [0, -0.22, 0], { scale: [0.045, 0.44, 0.045] });
      addPart(leg, GEO.cyl, accM, [0, -0.44, 0], { scale: [0.16, 0.04, 0.16] });
      this.shipBody.add(leg);
      this.legs.push(leg);
    }
    this.look = look;
  }

  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.48, -1.65).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, bank = 0, pitch = 0, landed = false, boost = false } = {}) {
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, 0.18);
      leg.visible = leg.scale.y > 0.05;
    }
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, 0.14);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch, 0.14);
    this.shipBody.position.y = landed ? 0.28 : Math.sin(t * 2.8) * 0.1;
    const flameLen = landed ? 0.001 : (0.35 + thrust * 1.15 + (boost ? 1.25 : 0)) * (0.88 + Math.sin(t * 36) * 0.14);
    for (const f of this.flames) {
      f.visible = !landed;
      f.scale.set(boost ? 1.35 : 1, boost ? 1.35 : 1, flameLen);
    }
  }
}

// ============================================================================
// Sleek Sci-Fi Companion / Field Science Droid Builder (Replaces blocky cartoon toys)
// ============================================================================
function buildCosmicFriend(entry) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const col = entry.color || 0x55d8ff;
  const mainM = sciFiMat(col, { roughness: 0.28, metalness: 0.45 });
  const ceramicM = sciFiMat(0xeef4fc, { roughness: 0.35, metalness: 0.15 });
  const darkM = sciFiMat(0x1b2238, { roughness: 0.25, metalness: 0.7 });
  const glowM = new THREE.MeshBasicMaterial({ color: col });

  // Sleek hovering field-science companion droid with expressive glowing optics & orbital halo!
  addPart(body, GEO.sphere, ceramicM, [0, 0.86, 0], { scale: [0.46, 0.42, 0.44] });
  addPart(body, GEO.sphere, mainM, [0, 0.94, -0.02], { scale: [0.47, 0.24, 0.45] });
  addPart(body, GEO.box, darkM, [0, 0.86, 0.34], { scale: [0.46, 0.22, 0.14] });
  addCuteEye(body, [-0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  addCuteEye(body, [0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  // Subtle gyroscopic telemetry ring
  const ring = addPart(body, GEO.torusThin, glowM, [0, 0.86, 0], { scale: 0.68, rot: [1.1, 0.2, 0.3] });
  // Lower hover thruster pod
  addPart(body, GEO.cone, darkM, [0, 0.36, 0], { scale: [0.22, 0.3, 0.22], rot: [Math.PI, 0, 0] });
  addPart(body, GEO.sphere, glowM, [0, 0.2, 0], { scale: 0.09 });
  // Antenna spire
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

// Sleek Minimal Sci-Fi World Label Sprite (no cartoon thick borders or emoji clutter!)
function makeBadgeSprite(text, bg = 'rgba(10,16,38,0.72)', accent = '#55d8ff') {
  const tex = makeCanvasTex(320, 64, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(8, 10, w - 16, h - 20, 22); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eef5ff';
    ctx.font = '600 24px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(4.8, 0.96, 1);
  return sp;
}

// ============================================================================
// Sleek 3D Orbital Research Beacon / Space Base (Zero chunky cartoon blocks!)
// ============================================================================
class SpaceBaseEncounter {
  constructor(entry) {
    this.entry = entry;
    this.state = 'waiting';
    this.freed = false;
    this.t = Math.random() * 10;
    this.root = new THREE.Group();

    const col = entry.color || 0x55d8ff;
    const metalM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.68 });
    const whiteM = sciFiMat(0xdce6f5, { roughness: 0.32, metalness: 0.25 });
    const glassM = sciFiMat(0x70d8ff, { roughness: 0.1, metalness: 0.8, opacity: 0.32, transparent: true });
    const glowM = new THREE.MeshBasicMaterial({ color: col });

    // Sleek octagonal orbital docking platform
    addPart(this.root, GEO.cyl, metalM, [0, -0.2, 0], { scale: [3.6, 0.36, 3.6] });
    addPart(this.root, GEO.cyl, whiteM, [0, 0.02, 0], { scale: [3.15, 0.08, 3.15] });
    this.padRing = addPart(this.root, GEO.torusThin, glowM, [0, 0.12, 1.35], { scale: 1.4, rot: [Math.PI / 2, 0, 0] });

    // Illuminated Geodesic Research Dome
    addPart(this.root, GEO.sphere, glassM, [-1.35, 0.15, -1.2], { scale: [1.15, 0.9, 1.15] });
    addPart(this.root, GEO.cyl, metalM, [-1.35, 0.08, -1.2], { scale: [1.2, 0.16, 1.2] });
    addPart(this.root, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [-1.35, 0.35, -1.2], { scale: 0.38 });

    // Comms Array & Solar Wings
    addPart(this.root, GEO.cyl, whiteM, [1.55, 0.72, -1.2], { scale: [0.1, 1.45, 0.1] });
    this.dish = addPart(this.root, GEO.sphere, metalM, [1.55, 1.54, -1.2], { scale: [0.48, 0.12, 0.48], rot: [0.55, 0, 0] });
    const panelM = sciFiMat(0x1f4db5, { roughness: 0.22, metalness: 0.75 });
    for (const s of [-1, 1]) addPart(this.root, GEO.box, panelM, [s * 4.2, 0.05, -0.75], { scale: [1.8, 0.05, 0.95] });

    // Companion Droid
    this.friend = buildCosmicFriend(entry);
    this.friend.position.set(0, 0.15, -0.5);
    this.root.add(this.friend);

    // Subtle vertical holographic landing beacon
    this.beamMat = new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1.6, 22, 12, 1, true), this.beamMat);
    this.beam.position.set(0, 11, 0);
    this.root.add(this.beam);

    this.label = makeBadgeSprite(entry.baseName, 'rgba(10,16,38,0.8)', '#' + col.toString(16).padStart(6, '0'));
    this.label.position.set(0, 3.8, 0);
    this.root.add(this.label);
  }

  reveal() {
    this.state = 'freed';
    this.freed = true;
  }

  update(dt, t) {
    this.t += dt;
    this.dish.rotation.y = t * 0.9;
    this.padRing.scale.setScalar(1.38 + Math.sin(t * 2.8) * 0.06);
    this.beamMat.opacity = this.freed ? 0.06 : 0.18 + Math.sin(t * 2.2) * 0.06;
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
