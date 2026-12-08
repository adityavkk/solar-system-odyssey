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
      for (const s of [-1, 1]) addPart(this.parts.head, GEO.capsule, trimM, [s * 0.21, 0.35, -0.02], { scale: [0.065, 0.08, 0.055], rot: [0, 0, -s * 0.32] });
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

  // Pose targets per mode are blended (dt-damped) so walk <-> idle <-> jet never
  // snap. `gait` is a phase accumulated by the caller (continuous when speed
  // changes); `lean` tilts the torso into motion; `stride` scales leg swing.
  update(t, mode = 'idle', { gait = null, dt = null, lean = 0, stride = 1 } = {}) {
    if (this.isPrism && this.visorMat) {
      this.visorMat.uniforms.uColor.value.setHSL((t * 0.22) % 1, 0.82, 0.62);
    }
    const step = dt ?? clamp(t - (this._lastT ?? t), 0, 0.05);
    this._lastT = t;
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
    const g = gait ?? t * 9.5;
    // [legLx, legRx, armLx, armRx, armLz, armRz, bobY, headY, leanX]
    let T;
    if (mode === 'walk') {
      const sw = Math.sin(g) * stride;
      T = [sw * 0.62, -sw * 0.62, -sw * 0.5, sw * 0.5, -0.1, 0.1, Math.abs(Math.sin(g)) * 0.12 * stride, 0, lean];
    } else if (mode === 'jet') {
      T = [0.25 + Math.sin(t * 4) * 0.08, -0.18 + Math.sin(t * 4) * 0.08, 0.15, 0.15, -0.45, 0.45, Math.sin(t * 4) * 0.08, 0, lean * 0.6];
    } else if (mode === 'drive') {
      T = [-1.35, -1.35, -1.1, -1.1, -0.15, 0.15, 0, 0, 0];
    } else if (mode === 'happy') {
      T = [0, 0, 0, 0, -2.3 + Math.sin(t * 14) * 0.25, 2.3 - Math.sin(t * 14) * 0.25, Math.abs(Math.sin(t * 7)) * 0.42, 0, 0];
    } else {
      T = [0, 0, 0, 0, -0.12, 0.12, Math.sin(t * 2.2) * 0.04, Math.sin(t * 0.9) * 0.14, 0];
    }
    // Drive/happy snap harder; locomotion blends softly
    const k = mode === 'drive' ? 30 : mode === 'walk' ? 18 : 10;
    const a = step > 0 ? 1 - Math.exp(-k * step) : 1;
    const J = [[P.legL.rotation, 'x'], [P.legR.rotation, 'x'], [P.armL.rotation, 'x'], [P.armR.rotation, 'x'], [P.armL.rotation, 'z'], [P.armR.rotation, 'z']];
    for (let i = 0; i < J.length; i++) J[i][0][J[i][1]] += (T[i] - J[i][0][J[i][1]]) * a;
    this.bodyPivot.position.y += (T[6] - this.bodyPivot.position.y) * a;
    if (P.head) P.head.rotation.y += (T[7] - P.head.rotation.y) * a;
    this.bodyPivot.rotation.x += (T[8] - this.bodyPivot.rotation.x) * a;
  }
}

// ============================================================================
// v4 Hero Exploration Frigate — EVE-inspired (Astero / Stratios aesthetic):
// sculpted ceramic-white & dark gunmetal titanium armored plates, split prow
// sensor bay, recessed illuminated bridge slit, cantilevered annular warp ring
// with glowing plasma coils, swept beveled exploration wings, shrouded ion
// nacelles with volumetric plumes, port/starboard nav strobes, dorsal D-Scan
// emitter array, and visible mounted gear modules. Zero ConeGeometry.
// ============================================================================
const GEO_FRIGATE_CORE = (() => {
  const g = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 2.85),
    new THREE.Vector2(0.11, 2.55),
    new THREE.Vector2(0.29, 1.95),
    new THREE.Vector2(0.46, 1.15),
    new THREE.Vector2(0.56, 0.35),
    new THREE.Vector2(0.58, -0.45),
    new THREE.Vector2(0.50, -1.18),
    new THREE.Vector2(0.36, -1.68),
    new THREE.Vector2(0.24, -1.92),
    new THREE.Vector2(0.001, -1.95)
  ], 24);
  g.rotateX(Math.PI / 2); // nose along +z
  return markShared(g);
})();
const GEO_WARP_HALO = markShared(new THREE.TorusGeometry(1.48, 0.095, 12, 56));
const GEO_WARP_COIL = markShared(new THREE.TorusGeometry(1.38, 0.032, 8, 56));
const GEO_WARP_ARC = markShared(new THREE.TorusGeometry(1.42, 0.055, 10, 48, Math.PI * 1.22));
const GEO_WARP_ARC_COIL = markShared(new THREE.TorusGeometry(1.36, 0.022, 8, 48, Math.PI * 1.18));
const GEO_PROW_PLATE_R = markShared(extrudeWing([
  [0.14, 2.55], [0.56, 1.45], [0.76, 0.15], [0.62, -1.05], [0.22, -1.42], [0.16, 1.65]
], 0.11, false));
const GEO_PROW_PLATE_L = markShared(extrudeWing([
  [0.14, 2.55], [0.56, 1.45], [0.76, 0.15], [0.62, -1.05], [0.22, -1.42], [0.16, 1.65]
], 0.11, true));
const GEO_CHEEK_COWL_R = markShared(extrudeWing([
  [0.42, 1.12], [0.98, 0.18], [0.92, -0.92], [0.45, -1.18]
], 0.14, false));
const GEO_CHEEK_COWL_L = markShared(extrudeWing([
  [0.42, 1.12], [0.98, 0.18], [0.92, -0.92], [0.45, -1.18]
], 0.14, true));
const GEO_FIN_VERTICAL = markShared(extrudeWing([
  [0.0, 0.58], [0.78, -0.25], [0.64, -0.62], [0.0, -0.52]
], 0.045, false));

const WING_SHAPES = {
  delta: { pts: [[0.56, 0.62], [2.42, -0.52], [2.56, -0.88], [1.65, -0.95], [0.52, -0.98]], t: 0.065 },
  dart: { pts: [[0.48, 0.95], [2.95, -0.88], [3.08, -1.12], [0.45, -0.82]], t: 0.055 },
  cruiser: { pts: [[0.54, 0.85], [2.18, -0.05], [2.32, -0.52], [0.48, -0.95]], t: 0.075 },
  ring: { pts: [[0.46, 0.42], [1.48, -0.08], [1.46, -0.46], [0.44, -0.68]], t: 0.065 },
  solar: { pts: [[0.48, 0.35], [1.18, -0.15], [1.22, -0.45], [0.45, -0.68]], t: 0.055 }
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
    this.warpCoils = [];
    this.strobes = [];
    this.dscanRing = null;
    this.dscanPulse = 0;
    this.build(look);
  }

  build(look) {
    disposeChildren(this.shipBody);
    this.flames = []; this.legs = []; this.rings = []; this.warpCoils = []; this.strobes = [];
    this.dscanRing = null;
    const L = resolveLook(look);
    const hullM = sciFiMat(L.hull.color, { roughness: 0.24, metalness: 0.36, rimColor: 0x9edbff, rimStrength: 0.34, env: 0.42 });
    const hullSoftM = sciFiMat(new THREE.Color(L.hull.color).multiplyScalar(0.84).getHex(), { roughness: 0.34, metalness: 0.48, rimStrength: 0.24, env: 0.32 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.22, metalness: 0.62, rimColor: 0xc2f2ff, rimStrength: 0.32, env: 0.5 });
    const stripeHex = L.hull.stripe ?? L.hull.accent;
    const stripeM = sciFiMat(stripeHex, { roughness: 0.28, metalness: 0.42, env: 0.35 });
    const titaniumM = sciFiMat(0x161d2b, { roughness: 0.32, metalness: 0.84, rimColor: 0x6ea8d8, rimStrength: 0.28, env: 0.48 });
    const slateM = sciFiMat(0x283347, { roughness: 0.38, metalness: 0.72, env: 0.38 });
    const chromeM = sciFiMat(0xbac6d6, { roughness: 0.16, metalness: 0.94, env: 0.78 });
    const glowCol = L.thruster.colors[0];
    const glowM = new THREE.MeshBasicMaterial({ color: glowCol });
    const bridgeSlitM = new THREE.MeshBasicMaterial({ color: 0x7ef2ff });
    const bridgeAmberM = new THREE.MeshBasicMaterial({ color: 0xf6c85f });
    const bridgeGlassM = sciFiMat(0x0a1424, {
      roughness: 0.04, metalness: 0.92, env: 1.0,
      emissive: 0x164a6a, emissiveIntensity: 0.35, rimColor: 0x8be8ff, rimStrength: 0.75
    });
    const B = this.shipBody;

    // 1. Armored multi-layer inner titanium frame & tapered ceramic fuselage
    addPart(B, GEO_FRIGATE_CORE, titaniumM, [0, 0.56, -0.04], { scale: [0.96, 0.62, 0.98] });
    addPart(B, GEO_FRIGATE_CORE, hullM, [0, 0.64, 0.04], { scale: [0.88, 0.46, 0.94] });

    // Split chiseled ceramic prow armor plates framing a dark forward sensor trench
    addPart(B, GEO_PROW_PLATE_R, hullM, [0, 0.69, 0.12]);
    addPart(B, GEO_PROW_PLATE_L, hullM, [0, 0.69, 0.12]);
    // Ventral armored engineering keel & radiator spine
    addPart(B, GEO.box, titaniumM, [0, 0.30, 0.18], { scale: [0.56, 0.18, 2.35] });
    addPart(B, GEO.box, hullSoftM, [0, 0.24, 0.48], { scale: [0.36, 0.10, 1.55] });
    // Sculpted side cheek cowls + subtle livery stripes (Astero-style)
    addPart(B, GEO_CHEEK_COWL_R, hullSoftM, [0, 0.52, 0.05]);
    addPart(B, GEO_CHEEK_COWL_L, hullSoftM, [0, 0.52, 0.05]);
    for (const s of [-1, 1]) {
      addPart(B, GEO.box, stripeM, [s * 0.54, 0.76, 0.92], { scale: [0.06, 0.025, 1.18], rot: [0.06, -s * 0.24, 0] });
      addPart(B, GEO.box, titaniumM, [s * 0.34, 0.77, 0.45], { scale: [0.05, 0.03, 1.45] });
      // Recessed side plasma louver slit
      addPart(B, GEO.box, glowM, [s * 0.86, 0.54, -0.22], { scale: [0.024, 0.032, 0.86] });
      // Twin delicate forward sensor needles flanking the prow
      addPart(B, GEO.cyl, chromeM, [s * 0.16, 0.56, 2.66], { scale: [0.014, 0.56, 0.014], rot: [Math.PI / 2, 0, 0] });
    }
    // Recessed optical bow sensor lens
    addPart(B, GEO.cyl, titaniumM, [0, 0.56, 2.62], { scale: [0.11, 0.24, 0.08], rot: [Math.PI / 2, 0, 0] });
    addPart(B, GEO.box, bridgeSlitM, [0, 0.56, 2.74], { scale: [0.12, 0.03, 0.02] });

    // 2. Armored low-profile EVE bridge deck with illuminated recessed slit
    const bridge = new THREE.Group();
    bridge.position.set(0, 0.85, 0.78);
    addPart(bridge, GEO.box, titaniumM, [0, 0.04, -0.14], { scale: [0.58, 0.16, 0.88] });
    addPart(bridge, GEO.sphereHi, bridgeGlassM, [0, 0.05, 0.06], { scale: [0.30, 0.14, 0.54] });
    // Armored ceramic brow hood over the bridge glass
    addPart(bridge, GEO.box, hullM, [0, 0.135, -0.12], { scale: [0.46, 0.06, 0.74], rot: [0.1, 0, 0] });
    // Illuminated razor bridge instrument slit (horizontal + cheek corner dashes)
    addPart(bridge, GEO.box, bridgeSlitM, [0, 0.06, 0.54], { scale: [0.28, 0.024, 0.025] });
    for (const s of [-1, 1]) {
      addPart(bridge, GEO.box, bridgeSlitM, [s * 0.22, 0.06, 0.44], { scale: [0.14, 0.02, 0.02], rot: [0, s * 0.65, 0] });
    }
    addPart(bridge, GEO.box, bridgeAmberM, [0, 0.095, 0.49], { scale: [0.08, 0.012, 0.02] });
    // Pilot group kept subtle for API compatibility (setPilotVisible)
    this.pilotGroup = new THREE.Group();
    addPart(this.pilotGroup, GEO.box, bridgeSlitM, [0, 0.06, 0.52], { scale: [0.06, 0.018, 0.02] });
    bridge.add(this.pilotGroup);
    B.add(bridge);

    // 3. Tiered dorsal titanium spine & heatsink louvers + D-Scan emitter array
    addPart(B, GEO.box, slateM, [0, 0.90, -0.45], { scale: [0.28, 0.12, 1.55] });
    for (let k = 0; k < 5; k++) {
      addPart(B, GEO.box, hullM, [0, 0.97, -0.05 - k * 0.27], { scale: [0.24, 0.032, 0.16] });
    }
    // Dorsal D-Scan ring emitter (pulses bright cyan on D-Scan)
    addPart(B, GEO.cyl, titaniumM, [0, 1.00, 0.12], { scale: [0.17, 0.04, 0.17] });
    const dscanMat = holoRingMat(0x6ee7ff);
    this.dscanRing = addPart(B, GEO.torusThin, dscanMat, [0, 1.03, 0.12], { scale: 0.19, rot: [Math.PI / 2, 0, 0] });
    this.dscanRing.material.uniforms.uAlpha.value = 0.28;

    // Navigation strobes: crisp solid diode + restrained halo
    const addStrobe = (pos, col, phase, wingtip) => {
      const bulb = addPart(B, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: col }), pos, { scale: 0.042 });
      const halo = navLight(col, wingtip ? 0.34 : 0.42);
      halo.position.set(pos[0], pos[1], pos[2]);
      B.add(halo);
      this.strobes.push({ bulb, sp: halo, phase, wingtip });
    };

    // 4. Signature Sisters-of-EVE Warp Ring & Wing Loadout Variants
    const wId = L.wings.id;
    const coilMat = holoRingMat(glowCol);
    if (wId === 'ring') {
      // Full iconic Stratios/Astero armored warp ring + nested gyro halo
      addPart(B, GEO_WARP_HALO, hullM, [0, 0.56, -0.78], { scale: [1.14, 1.14, 1.35] });
      addPart(B, GEO_WARP_HALO, titaniumM, [0, 0.56, -0.92], { scale: [1.11, 1.11, 0.7] });
      const c1 = addPart(B, GEO_WARP_COIL, coilMat, [0, 0.56, -0.78], { scale: [1.14, 1.14, 1.2] });
      this.warpCoils.push(c1);
      // 4 radial armored ring struts
      for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        const st = addPart(B, GEO.box, slateM, [Math.cos(ang) * 1.05, 0.56 + Math.sin(ang) * 1.05, -0.78], { scale: [0.95, 0.07, 0.34], rot: [0, 0, ang] });
        if (ang === 0 || ang === Math.PI) addPart(B, GEO.box, stripeM, [Math.cos(ang) * 1.68, 0.56, -0.78], { scale: [0.12, 0.24, 0.28] });
      }
      addStrobe([1.74, 0.56, -0.78], 0xff3b52, 0, true);
      addStrobe([-1.74, 0.56, -0.78], 0x3bff8c, 0.28, true);
      for (const s of [-1, 1]) addPart(B, wingGeo('ring', s < 0), hullSoftM, [0, 0.50, -0.22]);
    } else {
      // Iconic semi-annular Astero dorsal-wrap warp halo enveloping the aft fuselage!
      const haloZ = wId === 'cruiser' ? -0.45 : -0.76;
      const haloScale = wId === 'cruiser' ? 1.04 : 0.8;
      const arcRotZ = -Math.PI * 0.11; // low swept dorsal arc, open beneath the belly
      if (wId === 'cruiser') {
        addPart(B, GEO_WARP_HALO, hullM, [0, 0.58, haloZ], { scale: [haloScale, haloScale * 0.86, 1.15] });
        const c = addPart(B, GEO_WARP_COIL, coilMat, [0, 0.58, haloZ], { scale: [haloScale, haloScale * 0.86, 1.1] });
        this.warpCoils.push(c);
      } else {
        addPart(B, GEO_WARP_ARC, hullM, [0, 0.56, haloZ], { scale: [haloScale, haloScale * 0.86, 1.2], rot: [0, 0, arcRotZ] });
        addPart(B, GEO_WARP_ARC, titaniumM, [0, 0.56, haloZ - 0.11], { scale: [haloScale * 0.98, haloScale * 0.84, 0.65], rot: [0, 0, arcRotZ] });
        const c = addPart(B, GEO_WARP_ARC_COIL, coilMat, [0, 0.56, haloZ], { scale: [haloScale, haloScale * 0.86, 1.15], rot: [0, 0, arcRotZ] });
        this.warpCoils.push(c);
      }
      // Subtle top ring collar pylon
      addPart(B, GEO.box, titaniumM, [0, 1.1, haloZ], { scale: [0.12, 0.3, 0.24] });

      for (const [s, mirror] of [[1, false], [-1, true]]) {
        const w = addPart(B, wingGeo(wId, mirror), hullM, [0, 0.48, -0.22]);
        w.rotation.z = s * (wId === 'cruiser' ? 0.14 : -0.08);
        // Dark titanium leading-edge reinforcement & wingtip pod
        const ws = WING_SHAPES[wId] || WING_SHAPES.delta;
        const span = ws.pts[1][0];
        const tipZ = ws.pts[1][1] - 0.22;
        const tipY = 0.48 + (wId === 'cruiser' ? span * 0.14 : -span * 0.08);
        addPart(B, GEO.box, titaniumM, [s * (span * 0.55), 0.50 + (wId === 'cruiser' ? 0.12 : -0.08), -0.45], { scale: [span * 0.62, 0.04, 0.14], rot: [0, -s * 0.36, s * (wId === 'cruiser' ? 0.14 : -0.08)] });
        addPart(B, GEO.box, stripeM, [s * (span * 0.72), 0.53 + (wId === 'cruiser' ? 0.16 : -0.10), -0.68], { scale: [0.42, 0.025, 0.22], rot: [0, -s * 0.2, s * (wId === 'cruiser' ? 0.14 : -0.08)] });
        addPart(B, GEO.cyl, slateM, [s * (span - 0.02), tipY, tipZ], { scale: [0.055, 0.62, 0.055], rot: [Math.PI / 2, 0, 0] });
        addStrobe([s * (span + 0.06), tipY, tipZ - 0.06], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);

        if (wId === 'cruiser') {
          const w2 = addPart(B, wingGeo('cruiser', mirror), hullSoftM, [0, 0.38, -0.58]);
          w2.rotation.z = -s * 0.20;
          w2.scale.set(0.82, 1, 0.82);
        }
        if (wId === 'dart') {
          // Forward interceptor canards
          addPart(B, GEO.box, accM, [s * 0.72, 0.56, 1.38], { scale: [0.76, 0.03, 0.22], rot: [0, -s * 0.42, -s * 0.08] });
        }
        if (wId === 'solar') {
          const panelM = sciFiMat(0x102a5c, { roughness: 0.14, metalness: 0.86, rimColor: 0x5cc8ff, rimStrength: 0.25, env: 0.7 });
          const busM = sciFiMat(0xd4a448, { roughness: 0.22, metalness: 0.9, env: 0.65 });
          addPart(B, GEO.cyl, chromeM, [s * 1.52, 0.46, -0.40], { scale: [0.028, 0.9, 0.028], rot: [0, 0, Math.PI / 2] });
          addPart(B, GEO.box, panelM, [s * 2.48, 0.46, -0.40], { scale: [1.55, 0.024, 0.78] });
          addPart(B, GEO.box, busM, [s * 2.48, 0.476, -0.40], { scale: [1.56, 0.012, 0.035] });
          for (const bx of [-0.45, 0, 0.45]) {
            addPart(B, GEO.box, chromeM, [s * (2.48 + bx), 0.476, -0.40], { scale: [0.02, 0.014, 0.80] });
          }
        }
      }
    }

    // Swept dorsal stabilizer fin (beveled extrusion, rotated upright)
    const dfin = addPart(B, GEO_FIN_VERTICAL, hullM, [0, 0.92, -1.16], { scale: [0.85, 1, 0.95], rot: [0, 0, Math.PI / 2] });
    dfin.position.x = 0.022;
    addPart(B, GEO.box, stripeM, [0, 1.28, -1.42], { scale: [0.06, 0.14, 0.28] });
    // Twin subtle ventral stabilizer strakes
    for (const s of [-1, 1]) {
      addPart(B, GEO.box, titaniumM, [s * 0.34, 0.28, -1.12], { scale: [0.035, 0.26, 0.68], rot: [0.22, 0, -s * 0.42] });
    }
    addStrobe([0, 1.56, -1.48], 0xe8f6ff, 0.58, false);
    addStrobe([0, 0.18, -1.18], 0xe8f6ff, 0.88, false);

    // 5. Shrouded Twin Outboard + Center Core Ion Drive Assembly
    const afterburner = hasGear('afterburner');
    const plM = plumeMat(glowCol);
    const ringM = holoRingMat(afterburner ? 0xf6c85f : glowCol);
    const engines = [
      { x: -0.68, y: 0.52, z: -1.05, r: 0.21, len: 1.48, plume: 1.0 },
      { x: 0.68, y: 0.52, z: -1.05, r: 0.21, len: 1.48, plume: 1.0 },
      { x: 0, y: 0.52, z: -1.46, r: 0.17, len: 0.72, plume: 0.76 }
    ];
    for (const eng of engines) {
      addPart(B, GEO.cyl, titaniumM, [eng.x, eng.y, eng.z], { scale: [eng.r, eng.len, eng.r], rot: [Math.PI / 2, 0, 0] });
      addPart(B, GEO.cyl, hullSoftM, [eng.x, eng.y + eng.r * 0.32, eng.z + eng.len * 0.06], { scale: [eng.r * 0.88, eng.len * 0.78, eng.r * 0.62], rot: [Math.PI / 2, 0, 0] });
      const nozzleZ = eng.z - eng.len * 0.5;
      addPart(B, GEO.torus, chromeM, [eng.x, eng.y, nozzleZ + 0.04], { scale: [eng.r * 1.02, eng.r * 1.02, 0.55] });
      addPart(B, GEO.cyl, glowM, [eng.x, eng.y, nozzleZ - 0.01], { scale: [eng.r * 0.76, 0.025, eng.r * 0.76], rot: [Math.PI / 2, 0, 0] });
      if (afterburner) {
        addPart(B, GEO.torus, sciFiMat(0xd4a448, { roughness: 0.2, metalness: 0.92, env: 0.75 }), [eng.x, eng.y, nozzleZ - 0.02], { scale: [eng.r * 1.24, eng.r * 1.24, 0.45] });
      }
      for (let k = 0; k < 2; k++) {
        const r = addPart(B, GEO.torusThin, ringM, [eng.x, eng.y, nozzleZ + 0.22 + k * 0.24], { scale: eng.r * 1.18 });
        this.rings.push(r);
      }
      const fg = new THREE.Group();
      fg.position.set(eng.x, eng.y, nozzleZ - 0.03);
      fg.userData.baseScale = eng.plume;
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 0.98, eng.r * 0.98, 1.18] });
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 0.46, eng.r * 0.46, 0.72] });
      B.add(fg);
      this.flames.push(fg);
    }

    // 6. Visible Mounted Hangar Gear Modules
    if (hasGear('telephoto')) {
      addPart(B, GEO.box, titaniumM, [0, 0.21, 1.18], { scale: [0.18, 0.12, 0.26] });
      addPart(B, GEO.cyl, chromeM, [0, 0.18, 1.56], { scale: [0.095, 0.62, 0.095], rot: [Math.PI / 2, 0, 0] });
      addPart(B, GEO.torusThin, accM, [0, 0.18, 1.84], { scale: 0.105 });
      addPart(B, GEO.disc, new THREE.MeshBasicMaterial({ color: 0x70f5ff }), [0, 0.18, 1.88], { scale: 0.08 });
    }
    if (hasGear('sweeper')) {
      for (const s of [-1, 1]) {
        addPart(B, GEO.box, chromeM, [s * 0.32, 0.44, 2.12], { scale: [0.03, 0.03, 0.56], rot: [0, s * 0.15, 0] });
      }
      const arc = addPart(B, GEO.torusThin, holoRingMat(0x52ff9b), [0, 0.48, 2.08], { scale: 0.36 });
      this.rings.push(arc);
    }

    // 7. Retractable armored landing struts (surface touchdown)
    for (const [lx, lz] of [[-0.64, 0.72], [0.64, 0.72], [0, -1.02]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.24, lz);
      addPart(leg, GEO.cyl, titaniumM, [0, -0.22, 0], { scale: [0.042, 0.44, 0.042] });
      addPart(leg, GEO.cyl, chromeM, [0, -0.34, 0], { scale: [0.028, 0.22, 0.028] });
      addPart(leg, GEO.cyl, slateM, [0, -0.44, 0], { scale: [0.17, 0.038, 0.17] });
      B.add(leg);
      this.legs.push(leg);
    }
    this.look = look;
  }

  triggerDScanFlash() { this.dscanPulse = 1.0; }
  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.52, -1.92).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, bank = 0, pitch = 0, landed = false, boost = false, warp = 0, power = 1 } = {}) {
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, 0.18);
      leg.visible = leg.scale.y > 0.05;
    }
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, 0.12);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch, 0.12);
    // Subtle micro-drift in zero-g; razor steady in warp
    this.shipBody.position.y = landed ? 0.3 : Math.sin(t * 2.1) * (warp > 0.2 ? 0.02 : 0.06);

    const flameLen = landed
      ? 0.001
      : (0.42 + thrust * 1.25 + (boost ? 1.85 * power : 0) + warp * 3.4) * (0.93 + Math.sin(t * 42) * 0.07);
    for (const f of this.flames) {
      f.visible = !landed;
      const bs = f.userData.baseScale || 1;
      const w = (boost ? 1.0 + 0.28 * power : 1) + warp * 0.45;
      f.scale.set(w, w, flameLen * bs);
    }

    const pulse = landed ? 0.22 : 0.52 + thrust * 0.28 + (boost ? 0.55 : 0) + warp * 1.1;
    for (const r of this.rings) {
      if (r.material.uniforms) r.material.uniforms.uAlpha.value = pulse;
    }
    const coilAlpha = landed ? 0.18 : 0.42 + thrust * 0.18 + warp * 1.65 + (boost ? 0.45 : 0);
    for (const c of this.warpCoils) {
      if (c.material.uniforms) c.material.uniforms.uAlpha.value = coilAlpha;
    }
    if (this.dscanRing) {
      this.dscanPulse = Math.max(0, this.dscanPulse - 0.025);
      this.dscanRing.material.uniforms.uAlpha.value = 0.22 + this.dscanPulse * 2.2;
      this.dscanRing.scale.setScalar(0.19 + this.dscanPulse * 0.22);
    }
    for (const s of this.strobes) {
      const p = (t * 0.72 + s.phase) % 1;
      const flash = p < 0.055 || (p > 0.12 && p < 0.175);
      s.sp.material.opacity = flash ? 0.92 : (s.wingtip ? 0.28 : 0.0);
      s.sp.scale.setScalar(flash ? (s.wingtip ? 0.56 : 0.62) : 0.28);
      s.bulb.visible = flash || s.wingtip;
    }
  }
}
