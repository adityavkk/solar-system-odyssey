function resolveLook(look = DEFAULT_LOOK) {
  const get = cat => CATALOG[cat].items.find(x => x.id === (look[cat] ?? DEFAULT_LOOK[cat])) || CATALOG[cat].items[0];
  return { suit: get('suit'), visor: get('visor'), hull: get('hull'), wings: get('wings'), hat: get('hat'), thruster: get('thruster') };
}

// ============================================================================
// v3 hero models. Shared plume shader: soft volumetric plasma (bright core,
// fading tail, flicker) on a teardrop lathe, additive.
// ============================================================================
const GEO_PLUME = (() => {
  const g = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0.02), new THREE.Vector2(0.85, 0), new THREE.Vector2(1, -0.12),
    new THREE.Vector2(0.75, -0.4), new THREE.Vector2(0.35, -0.75), new THREE.Vector2(0.001, -1)
  ], 18);
  g.rotateX(Math.PI / 2); // axis now runs from z = 0 (nozzle) to z = -1 (tail)
  return markShared(g);
})();
const PLUME_MATS = new Map();
function plumeMat(color) {
  if (PLUME_MATS.has(color)) return PLUME_MATS.get(color);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: GLOBAL_TIME },
    vertexShader: `
      varying vec3 vN; varying vec3 vW; varying float vZ;
      void main() {
        vZ = -position.z;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime;
      varying vec3 vN; varying vec3 vW; varying float vZ;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float core = pow(abs(dot(normalize(vN), V)), 1.8);
        float along = pow(1.0 - clamp(vZ, 0.0, 1.0), 1.4);
        float flick = 0.82 + 0.18 * sin(uTime * 47.0 + vZ * 19.0);
        vec3 col = mix(uColor * 1.6, vec3(2.2, 2.2, 2.4), core * core * along) * core * along * flick;
        gl_FragColor = vec4(col, core * along);
      }`
  });
  markShared(m);
  PLUME_MATS.set(color, m);
  return m;
}

// Blinking navigation light (additive sprite).
function navLight(color, size = 0.22) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_STAR, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.setScalar(size);
  return sp;
}

// Mirrored extruded wing from a planform outline (x = span, y = forward).
function extrudeWing(pts, thick, mirror) {
  const shape = new THREE.Shape();
  const P = mirror ? [...pts].reverse().map(([x, y]) => [-x, y]) : pts;
  shape.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) shape.lineTo(P[i][0], P[i][1]);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45, bevelSize: thick * 0.6, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(Math.PI / 2); // planform y -> +z (forward), thickness -> -y
  g.translate(0, thick * 0.5, 0);
  return g;
}

// ============================================================================
// EVA Astronaut: hard-shell suit, PLSS backpack with tanks and status lights,
// chest control module, gloves, boots and a mirrored gold visor.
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
    const suitM = sciFiMat(L.suit.color, { roughness: 0.55, metalness: 0.08, rimStrength: 0.3, env: 0.12 });
    const trimM = sciFiMat(L.suit.trim ?? L.hull.accent ?? 0x4f9cff, { roughness: 0.3, metalness: 0.5, env: 0.3 });
    const jointM = sciFiMat(0x2a3148, { roughness: 0.6, metalness: 0.3 });
    const metalM = sciFiMat(0xc7ced8, { roughness: 0.25, metalness: 0.85, env: 0.6 });
    const visorM = sciFiMat(L.visor.color, {
      roughness: 0.05, metalness: 0.95, env: 1.0,
      emissive: L.visor.color, emissiveIntensity: 0.06,
      rimColor: 0xffffff, rimStrength: 0.6, unique: true
    });
    const lightM = new THREE.MeshBasicMaterial({ color: 0x9ff2ff });
    const amberM = new THREE.MeshBasicMaterial({ color: 0xffb648 });
    this.visorMat = visorM;
    this.isPrism = !!L.visor.prism;

    for (const [side, key] of [[-0.17, 'legL'], [0.17, 'legR']]) {
      const lg = new THREE.Group(); lg.position.set(side, 0.55, 0);
      addPart(lg, GEO.capsule, suitM, [0, -0.13, 0], { scale: [0.125, 0.12, 0.13] });
      addPart(lg, GEO.sphere, trimM, [0, -0.28, 0.08], { scale: [0.085, 0.07, 0.06] });  // knee pad
      addPart(lg, GEO.capsule, suitM, [0, -0.37, 0], { scale: [0.11, 0.1, 0.115] });
      addPart(lg, GEO.box, jointM, [0, -0.49, 0.045], { scale: [0.19, 0.11, 0.3] });      // boot
      addPart(lg, GEO.box, trimM, [0, -0.43, 0.045], { scale: [0.2, 0.03, 0.31] });
      this.bodyPivot.add(lg);
      this.parts[key] = lg;
    }

    // Hard upper torso + chest display & control module
    addPart(this.bodyPivot, GEO.capsule, suitM, [0, 0.95, 0], { scale: [0.31, 0.24, 0.24] });
    addPart(this.bodyPivot, GEO.cyl, jointM, [0, 0.64, 0], { scale: [0.3, 0.09, 0.25] });
    addPart(this.bodyPivot, GEO.box, sciFiMat(0xe8edf4, { roughness: 0.4, env: 0.2 }), [0, 0.92, 0.23], { scale: [0.3, 0.2, 0.09] });
    addPart(this.bodyPivot, GEO.box, new THREE.MeshBasicMaterial({ color: 0x55e2ff }), [-0.05, 0.95, 0.28], { scale: [0.13, 0.055, 0.01] });
    for (let i = 0; i < 3; i++) addPart(this.bodyPivot, GEO.sphere, i === 1 ? amberM : lightM, [0.07 + i * 0.035, 0.88, 0.28], { scale: 0.014 });
    addPart(this.bodyPivot, GEO.box, trimM, [-0.2, 1.08, 0.19], { scale: [0.08, 0.05, 0.02] }); // mission patch

    // PLSS backpack: shell, twin O2 tanks, thruster quads and status strip
    const pack = new THREE.Group(); pack.position.set(0, 0.98, -0.3);
    addPart(pack, GEO.box, suitM, [0, 0, 0], { scale: [0.44, 0.52, 0.2] });
    addPart(pack, GEO.box, jointM, [0, 0.0, -0.105], { scale: [0.36, 0.42, 0.02] });
    for (const sx of [-0.12, 0.12]) {
      addPart(pack, GEO.capsule, metalM, [sx, 0.02, -0.15], { scale: [0.07, 0.17, 0.07] });
      addPart(pack, GEO.cyl, trimM, [sx, -0.27, -0.03], { scale: [0.06, 0.06, 0.06] });
    }
    addPart(pack, GEO.box, new THREE.MeshBasicMaterial({ color: 0x5dffb0 }), [0, 0.2, -0.122], { scale: [0.16, 0.025, 0.01] });
    const plM = plumeMat(L.thruster.colors[0]);
    this.parts.jetFlameL = addPart(pack, GEO_PLUME, plM, [-0.12, -0.31, -0.03], { scale: [0.09, 0.09, 0.45], rot: [-Math.PI / 2, 0, 0] });
    this.parts.jetFlameR = addPart(pack, GEO_PLUME, plM, [0.12, -0.31, -0.03], { scale: [0.09, 0.09, 0.45], rot: [-Math.PI / 2, 0, 0] });
    this.parts.jetFlameL.visible = false; this.parts.jetFlameR.visible = false;
    this.bodyPivot.add(pack);

    for (const [side, key] of [[-0.39, 'armL'], [0.39, 'armR']]) {
      const ag = new THREE.Group(); ag.position.set(side, 1.13, 0);
      addPart(ag, GEO.sphere, trimM, [0, 0.02, 0], { scale: [0.13, 0.11, 0.13] });       // shoulder bearing
      addPart(ag, GEO.capsule, suitM, [0, -0.15, 0], { scale: [0.095, 0.1, 0.095] });
      addPart(ag, GEO.capsule, suitM, [0, -0.31, 0], { scale: [0.085, 0.09, 0.085] });
      addPart(ag, GEO.cyl, metalM, [0, -0.42, 0], { scale: [0.09, 0.03, 0.09] });        // wrist ring
      addPart(ag, GEO.sphere, jointM, [0, -0.49, 0.01], { scale: [0.085, 0.09, 0.07] }); // glove
      if (key === 'armR') {
        this.parts.scanner = addPart(ag, GEO.box, sciFiMat(0x55e2ff, { emissive: 0x55e2ff, emissiveIntensity: 0.6 }), [0, -0.36, 0.085], { scale: [0.09, 0.1, 0.05] });
      }
      this.bodyPivot.add(ag);
      this.parts[key] = ag;
    }

    // Helmet: hard shell, neck bearing, large mirrored visor, twin helmet lamps
    this.parts.head = new THREE.Group(); this.parts.head.position.set(0, 1.53, 0);
    addPart(this.parts.head, GEO.sphereHi, suitM, [0, 0, -0.02], { scale: [0.36, 0.37, 0.37] });
    addPart(this.parts.head, GEO.torus, metalM, [0, -0.28, 0], { scale: [0.27, 0.27, 0.22], rot: [Math.PI / 2, 0, 0] });
    addPart(this.parts.head, GEO.sphereHi, visorM, [0, 0.02, 0.1], { scale: [0.3, 0.27, 0.3] });
    addPart(this.parts.head, GEO.torusThin, trimM, [0, 0.02, 0.11], { scale: [0.3, 0.27, 0.3] });
    for (const s of [-1, 1]) {
      addPart(this.parts.head, GEO.cyl, jointM, [s * 0.3, 0.17, 0.12], { scale: [0.045, 0.06, 0.045], rot: [Math.PI / 2, 0, 0] });
      const lamp = navLight(0xe6f8ff, 0.16); lamp.position.set(s * 0.3, 0.17, 0.2);
      this.parts.head.add(lamp);
    }

    const hatId = L.hat.id;
    if (hatId === 'antenna') {
      addPart(this.parts.head, GEO.cyl, metalM, [0.22, 0.36, -0.06], { scale: [0.014, 0.34, 0.014], rot: [0, 0, -0.18] });
      const tip = navLight(0x55f0ff, 0.14); tip.position.set(0.255, 0.54, -0.06); this.parts.head.add(tip);
    } else if (hatId === 'catears') {
      for (const s of [-1, 1]) addPart(this.parts.head, GEO.cone, trimM, [s * 0.22, 0.36, -0.02], { scale: [0.11, 0.22, 0.09], rot: [0, 0, -s * 0.28] });
    } else if (hatId === 'crown') {
      addPart(this.parts.head, GEO.torusThin, sciFiMat(0xffd24a, { metalness: 0.9, roughness: 0.15, emissive: 0xffb830, emissiveIntensity: 0.25, env: 0.8 }), [0, 0.38, 0], { scale: 0.24, rot: [Math.PI / 2, 0, 0] });
    } else if (hatId === 'halo') {
      addPart(this.parts.head, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f0ff }), [0, 0.5, 0], { scale: 0.42, rot: [Math.PI / 2 - 0.18, 0, 0.12] });
    } else if (hatId === 'radar') {
      addPart(this.parts.head, GEO.cyl, metalM, [0, 0.4, 0], { scale: [0.03, 0.2, 0.03] });
      addPart(this.parts.head, GEO.sphere, sciFiMat(0x55d8ff, { metalness: 0.6, env: 0.5 }), [0, 0.52, 0.04], { scale: [0.22, 0.06, 0.22], rot: [0.5, 0, 0] });
    }

    this.bodyPivot.add(this.parts.head);
    this.look = look;
  }

  update(t, mode = 'idle') {
    if (this.isPrism && this.visorMat) {
      this.visorMat.uniforms.uColor.value.setHSL((t * 0.22) % 1, 0.82, 0.62);
    }
    const jet = mode === 'jet' || mode === 'happy';
    if (this.parts.jetFlameL) {
      this.parts.jetFlameL.visible = jet;
      this.parts.jetFlameR.visible = jet;
      if (jet) {
        const s = 0.85 + Math.sin(t * 32) * 0.15;
        this.parts.jetFlameL.scale.set(0.09, 0.09, 0.5 * s);
        this.parts.jetFlameR.scale.set(0.09, 0.09, 0.5 * s);
      }
    }
    const P = this.parts;
    if (mode === 'walk') {
      const f = t * 9.5;
      P.legL.rotation.x = Math.sin(f) * 0.62;
      P.legR.rotation.x = -Math.sin(f) * 0.62;
      P.armL.rotation.x = -Math.sin(f) * 0.5;
      P.armR.rotation.x = Math.sin(f) * 0.5;
      P.armL.rotation.z = -0.1; P.armR.rotation.z = 0.1;
      this.bodyPivot.position.y = Math.abs(Math.sin(f)) * 0.14;
    } else if (mode === 'jet') {
      P.legL.rotation.x = 0.25 + Math.sin(t * 4) * 0.08;
      P.legR.rotation.x = -0.18 + Math.sin(t * 4) * 0.08;
      P.armL.rotation.z = -0.45; P.armR.rotation.z = 0.45;
      P.armL.rotation.x = 0; P.armR.rotation.x = 0;
      this.bodyPivot.position.y = Math.sin(t * 4) * 0.08;
    } else if (mode === 'drive') {
      P.legL.rotation.x = -1.35; P.legR.rotation.x = -1.35;
      P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1;
      P.armL.rotation.z = -0.15; P.armR.rotation.z = 0.15;
      this.bodyPivot.position.y = 0;
    } else if (mode === 'happy') {
      this.bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.42;
      P.armL.rotation.z = -2.3 + Math.sin(t * 14) * 0.25;
      P.armR.rotation.z = 2.3 - Math.sin(t * 14) * 0.25;
    } else {
      this.bodyPivot.position.y = Math.sin(t * 2.2) * 0.04;
      P.legL.rotation.x = 0; P.legR.rotation.x = 0;
      P.armL.rotation.x = 0; P.armR.rotation.x = 0;
      P.armL.rotation.z = -0.12; P.armR.rotation.z = 0.12;
      P.head.rotation.y = Math.sin(t * 0.9) * 0.14;
    }
  }
}

// ============================================================================
// Hero starship: lathe-turned fuselage, swept extruded wings, glowing canopy,
// twin ion nacelles with pulsing rings, volumetric plasma plumes and
// navigation strobes. Five wing variants from the Hangar.
// ============================================================================
const GEO_FUSELAGE = (() => {
  const g = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 2.45), new THREE.Vector2(0.12, 2.15), new THREE.Vector2(0.28, 1.6),
    new THREE.Vector2(0.44, 0.9), new THREE.Vector2(0.54, 0.1), new THREE.Vector2(0.55, -0.6),
    new THREE.Vector2(0.48, -1.2), new THREE.Vector2(0.36, -1.5), new THREE.Vector2(0.001, -1.55)
  ], 28);
  g.rotateX(Math.PI / 2); // nose along +z
  return markShared(g);
})();
const WING_SHAPES = {
  delta: { pts: [[0.35, 0.75], [2.25, -0.75], [2.4, -1.12], [0.35, -1.25]], t: 0.07 },
  dart: { pts: [[0.35, 0.4], [2.7, -1.15], [2.78, -1.32], [0.35, -0.95]], t: 0.06 },
  cruiser: { pts: [[0.35, 0.55], [1.9, -0.25], [2.05, -0.62], [0.35, -0.95]], t: 0.07 },
  ring: { pts: [[0.35, 0.3], [1.15, -0.25], [1.2, -0.5], [0.35, -0.7]], t: 0.06 },
  solar: { pts: [[0.35, 0.35], [1.0, -0.2], [1.05, -0.45], [0.35, -0.7]], t: 0.06 }
};
const WING_GEO_CACHE = new Map();
function wingGeo(id, mirror) {
  const k = id + (mirror ? 'L' : 'R');
  if (!WING_GEO_CACHE.has(k)) {
    const w = WING_SHAPES[id] || WING_SHAPES.delta;
    WING_GEO_CACHE.set(k, markShared(extrudeWing(w.pts, w.t, mirror)));
  }
  return WING_GEO_CACHE.get(k);
}

class SpaceshipModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.shipBody = new THREE.Group();
    this.root.add(this.shipBody);
    this.flames = [];
    this.legs = [];
    this.rings = [];
    this.strobes = [];
    this.build(look);
  }

  build(look) {
    disposeChildren(this.shipBody);
    this.flames = []; this.legs = []; this.rings = []; this.strobes = [];
    const L = resolveLook(look);
    const hullM = sciFiMat(L.hull.color, { roughness: 0.25, metalness: 0.45, rimStrength: 0.3, env: 0.35 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.22, metalness: 0.6, env: 0.45 });
    const darkM = sciFiMat(0x1c2236, { roughness: 0.35, metalness: 0.75, env: 0.3 });
    const metalM = sciFiMat(0xb8c2d0, { roughness: 0.2, metalness: 0.9, env: 0.7 });
    const glowCol = L.thruster.colors[0];
    const glowM = new THREE.MeshBasicMaterial({ color: glowCol });
    const canopyM = sciFiMat(0x1a3a66, { roughness: 0.04, metalness: 0.6, env: 1.0, opacity: 0.88, transparent: true, emissive: 0x2ec8ff, emissiveIntensity: 0.35, rimColor: 0xbff4ff, rimStrength: 0.9 });
    const B = this.shipBody;

    // Fuselage, dorsal spine, chin intake, accent stripe
    addPart(B, GEO_FUSELAGE, hullM, [0, 0.55, 0], { scale: [1, 0.72, 1] });
    addPart(B, GEO.box, darkM, [0, 0.9, -0.35], { scale: [0.16, 0.12, 1.6] });
    addPart(B, GEO.box, accM, [0, 0.57, 0.95], { scale: [1.0, 0.04, 0.9], rot: [0, 0, 0] });
    addPart(B, GEO.box, darkM, [0, 0.27, 0.6], { scale: [0.42, 0.1, 0.9] });
    for (const s of [-1, 1]) addPart(B, GEO.box, glowM, [s * 0.5, 0.56, 0.1], { scale: [0.03, 0.05, 1.0] });

    // Glowing canopy with pilot
    const cockpit = new THREE.Group(); cockpit.position.set(0, 0.86, 0.85);
    this.pilotGroup = new THREE.Group();
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.suit.color), [0, 0.06, -0.05], { scale: 0.17 });
    addPart(this.pilotGroup, GEO.sphere, sciFiMat(L.visor.color, { roughness: 0.05, metalness: 0.95, env: 1 }), [0, 0.07, 0.03], { scale: [0.13, 0.1, 0.12] });
    cockpit.add(this.pilotGroup);
    addPart(cockpit, GEO.sphereHi, canopyM, [0, 0, 0], { scale: [0.32, 0.24, 0.72] });
    addPart(cockpit, GEO.torusThin, metalM, [0, -0.02, 0], { scale: [0.33, 0.73, 0.5], rot: [Math.PI / 2, 0, 0] });
    B.add(cockpit);

    // Wings
    const wId = L.wings.id;
    for (const [s, mirror] of [[1, false], [-1, true]]) {
      if (wId === 'ring') continue;
      const w = addPart(B, wingGeo(wId, mirror), accM, [0, 0.42, -0.25]);
      w.rotation.z = s * (wId === 'cruiser' ? 0.16 : -0.06);
      const span = (WING_SHAPES[wId] || WING_SHAPES.delta).pts[1][0];
      const tipZ = (WING_SHAPES[wId] || WING_SHAPES.delta).pts[1][1] - 0.15;
      const strobe = navLight(s > 0 ? 0x44ff88 : 0xff4455, 0.32);
      strobe.position.set(s * (span + 0.08), 0.45 + (wId === 'cruiser' ? s * span * 0.16 : -span * 0.06 * s * s), tipZ - 0.25);
      B.add(strobe); this.strobes.push({ sp: strobe, phase: 0, steady: true });
      if (wId === 'cruiser') {
        const w2 = addPart(B, wingGeo('cruiser', mirror), hullM, [0, 0.38, -0.55]);
        w2.rotation.z = -s * 0.22;
        w2.scale.set(0.8, 1, 0.8);
      }
      if (wId === 'solar') {
        const panelM = sciFiMat(0x16378a, { roughness: 0.15, metalness: 0.8, env: 0.6 });
        addPart(B, GEO.cyl, metalM, [s * 1.4, 0.45, -0.4], { scale: [0.03, 0.8, 0.03], rot: [0, 0, Math.PI / 2] });
        addPart(B, GEO.box, panelM, [s * 2.25, 0.45, -0.4], { scale: [1.3, 0.03, 0.85] });
        addPart(B, GEO.box, metalM, [s * 2.25, 0.46, -0.4], { scale: [1.32, 0.01, 0.04] });
      }
    }
    if (wId === 'ring') {
      addPart(B, GEO.torus, accM, [0, 0.55, -0.55], { scale: [1.75, 1.75, 0.9] });
      const ringGlow = addPart(B, GEO.torusThin, holoRingMat(glowCol), [0, 0.55, -0.55], { scale: [1.9, 1.9, 1.2] });
      this.rings.push(ringGlow);
      for (const s of [-1, 1]) addPart(B, wingGeo('ring', s < 0), hullM, [0, 0.5, -0.3]);
    }
    // Twin canted tail fins
    for (const s of [-1, 1]) {
      const fin = addPart(B, GEO.box, hullM, [s * 0.32, 1.05, -1.05], { scale: [0.05, 0.55, 0.55], rot: [-0.45, 0, s * 0.35] });
      fin.rotation.order = 'ZXY';
    }
    const tailStrobe = navLight(0xffffff, 0.3); tailStrobe.position.set(0, 1.12, -1.3);
    B.add(tailStrobe); this.strobes.push({ sp: tailStrobe, phase: 0.5, steady: false });

    // Ion nacelles with pulsing rings + volumetric plumes
    const plM = plumeMat(glowCol);
    const ringM = holoRingMat(glowCol);
    for (const s of [-0.62, 0.62]) {
      addPart(B, GEO.cyl, darkM, [s, 0.5, -0.85], { scale: [0.2, 1.3, 0.2], rot: [Math.PI / 2, 0, 0] });
      addPart(B, GEO.cyl, metalM, [s, 0.5, -0.17], { scale: [0.22, 0.08, 0.22], rot: [Math.PI / 2, 0, 0] });
      addPart(B, GEO.cyl, glowM, [s, 0.5, -1.51], { scale: [0.16, 0.03, 0.16], rot: [Math.PI / 2, 0, 0] });
      for (let k = 0; k < 3; k++) {
        const r = addPart(B, GEO.torusThin, ringM, [s, 0.5, -1.0 - k * 0.2], { scale: 0.25 });
        this.rings.push(r);
      }
      const fg = new THREE.Group(); fg.position.set(s, 0.5, -1.53);
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [0.2, 0.2, 1] });
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [0.1, 0.1, 0.6] });
      B.add(fg);
      this.flames.push(fg);
    }

    // Landing struts
    for (const [lx, lz] of [[-0.55, 0.55], [0.55, 0.55], [0, -0.8]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.22, lz);
      addPart(leg, GEO.cyl, metalM, [0, -0.22, 0], { scale: [0.04, 0.44, 0.04] });
      addPart(leg, GEO.cyl, accM, [0, -0.44, 0], { scale: [0.15, 0.035, 0.15] });
      B.add(leg);
      this.legs.push(leg);
    }
    this.look = look;
  }

  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.5, -1.7).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, bank = 0, pitch = 0, landed = false, boost = false, power = 1 } = {}) {
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, 0.18);
      leg.visible = leg.scale.y > 0.05;
    }
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, 0.14);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch, 0.14);
    this.shipBody.position.y = landed ? 0.3 : Math.sin(t * 2.8) * 0.1;
    const flameLen = landed ? 0.001 : (0.5 + thrust * 1.3 + (boost ? 1.6 * power : 0)) * (0.92 + Math.sin(t * 36) * 0.08);
    for (const f of this.flames) {
      f.visible = !landed;
      const w = boost ? 1.0 + 0.3 * power : 1;
      f.scale.set(w, w, flameLen);
    }
    const pulse = landed ? 0.35 : 0.7 + thrust * 0.3 + (boost ? 0.6 : 0);
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.material.uniforms) r.material.uniforms.uAlpha.value = pulse;
    }
    for (const s of this.strobes) {
      const on = s.steady ? 0.75 + 0.25 * Math.sin(t * 3) : (((t * 1.1 + s.phase) % 1) < 0.08 ? 1 : 0.05);
      s.sp.material.opacity = on;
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
  addPart(body, GEO.cyl, darkM, [0, 0.36, 0], { scale: [0.16, 0.24, 0.16] });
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

    // v3: luminous holographic orbital docking rings (v2 had an opaque cone beam)
    this.ringMat = holoRingMat(col);
    this.dockRings = [
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 2.4, 0], { scale: [4.4, 4.4, 1.6], rot: [Math.PI / 2, 0, 0] }),
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 3.7, 0], { scale: [3.1, 3.1, 1.3], rot: [Math.PI / 2, 0, 0] }),
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 4.8, 0], { scale: [1.9, 1.9, 1.0], rot: [Math.PI / 2, 0, 0] })
    ];
    this.approach = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const l = navLight(col, 0.55);
      l.position.set(Math.cos(a) * 3.55, 0.25, Math.sin(a) * 3.55);
      this.root.add(l);
      this.approach.push(l);
    }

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
    this.dockRings.forEach((r, i) => {
      r.rotation.z = t * (0.35 + i * 0.2) * (i % 2 ? -1 : 1);
      r.position.y = 2.4 + i * 1.25 + Math.sin(t * 1.4 + i) * 0.12;
    });
    this.ringMat.uniforms.uAlpha.value = this.freed ? 0.35 : 0.75 + Math.sin(t * 2.2) * 0.15;
    this.approach.forEach((l, i) => { l.material.opacity = ((t * 1.2 - i / 8) % 1 + 1) % 1 < 0.18 ? 1 : 0.2; });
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
