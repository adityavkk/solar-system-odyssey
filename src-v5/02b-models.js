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
function plumeMat(color, perInstance = false) {
  if (!perInstance && PLUME_MATS.has(color)) return PLUME_MATS.get(color);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: GLOBAL_TIME,
      uThrust: { value: 0.45 },
      uBoost: { value: 0.0 },
      uOverdrive: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vW; varying float vZ;
      void main() {
        vZ = clamp(-position.z, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; uniform float uThrust; uniform float uBoost; uniform float uOverdrive;
      varying vec3 vN; varying vec3 vW; varying float vZ;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float ndv = abs(dot(normalize(vN), V));
        float core = pow(clamp(ndv, 0.0, 1.0), 1.45);
        float sheath = pow(clamp(ndv, 0.0, 1.0), 0.72);
        float along = pow(max(1.0 - vZ, 0.0001), 1.25);
        // Sculpted translucent plasma sheath + crisp, non-clipped Mach shock diamonds!
        float flow = 0.80 + 0.20 * sin(vZ * 26.0 - uTime * (54.0 + uOverdrive * 22.0));
        // Standing Mach shock diamond nodes (4 crisp bright diamonds along plume axis)
        float shockWave = pow(max(0.0, cos(vZ * 25.1327 - 0.6 - uTime * 8.5)), 7.0);
        float shockEnv = smoothstep(0.06, 0.20, vZ) * smoothstep(0.90, 0.28, vZ);
        float shock = shockWave * shockEnv * clamp(0.35 + uThrust * 0.72 + uBoost * 0.65 + uOverdrive * 0.55, 0.0, 1.65);
        float throat = exp(-vZ * 8.5) * (0.45 + 0.42 * uThrust + 0.34 * uBoost + 0.32 * uOverdrive);
        float energy = (0.42 + 0.52 * uThrust + 0.42 * uBoost + 0.35 * uOverdrive);
        vec3 outerTint = mix(uColor * 0.92, vec3(0.48, 0.88, 1.20), uBoost * 0.28);
        outerTint = mix(outerTint, vec3(1.18, 0.90, 0.44), clamp(uOverdrive * 0.65, 0.0, 0.72));
        vec3 diamondTint = mix(vec3(0.92, 1.12, 1.32), vec3(1.24, 1.34, 1.40), uBoost * 0.45);
        diamondTint = mix(diamondTint, vec3(1.42, 1.24, 0.78), clamp(uOverdrive * 0.82, 0.0, 0.9));
        // Keep base sheath deeply colored (< bloom threshold) so bright diamond nodes read sharply!
        vec3 col = outerTint * sheath * along * flow * (0.58 * energy)
                 + mix(uColor, vec3(1.0, 0.92, 0.68), uOverdrive * 0.55) * core * along * (0.36 + 0.26 * uThrust + 0.22 * uOverdrive)
                 + diamondTint * (throat * core * 0.92 + shock * core * core * 1.48);
        float alpha = clamp((sheath * 0.48 + core * 0.52 + shock * 0.65) * along * (0.48 + 0.44 * uThrust + 0.14 * uOverdrive), 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }`
  });
  if (!perInstance) {
    markShared(m);
    PLUME_MATS.set(color, m);
  }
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

// AstronautModel moved to 02f-astronaut-v5.js (full articulated IK rig + PBR woven suit shader)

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

// Shared pre-allocated additive Fresnel Bow Plasma Shock-Cone (Stage 2 Overdrive / Oberth)
const GEO_BOW_SHOCK = (() => {
  const g = new THREE.SphereGeometry(1.18, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.50);
  g.rotateX(Math.PI / 2); // apex forward along +Z ahead of prow
  return markShared(g);
})();
const MAT_BOW_SHOCK = markShared(new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  fog: false,
  uniforms: {
    uTime: GLOBAL_TIME,
    uIntensity: { value: 0.0 },
    uGold: { value: 0.0 }
  },
  vertexShader: `
    varying vec3 vLocal;
    varying vec3 vN;
    varying vec3 vW;
    void main() {
      vLocal = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform float uTime, uIntensity, uGold;
    varying vec3 vLocal, vN, vW;
    void main() {
      if (uIntensity <= 0.004) discard;
      vec3 d = normalize(vLocal);
      float nose = clamp(d.z, 0.0, 1.0);
      float ang = atan(d.y, d.x);
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 1.85);
      float ripples = 0.72 + 0.28 * sin((1.0 - nose) * 18.0 - uTime * 28.0 + sin(ang * 5.0) * 1.1);
      float stag = pow(max(nose, 0.0), 3.1);
      float rimFade = smoothstep(0.02, 0.40, nose);
      float a = (stag * 0.92 + fres * rimFade * 1.15 * ripples) * uIntensity;
      if (a < 0.004) discard;
      vec3 cyanEdge = vec3(0.24, 0.80, 1.0);
      vec3 cyanCore = vec3(0.76, 0.97, 1.0);
      vec3 goldEdge = vec3(1.0, 0.72, 0.22);
      vec3 goldCore = vec3(1.0, 0.96, 0.74);
      vec3 edgeCol = mix(cyanEdge, goldEdge, clamp(uGold, 0.0, 1.0));
      vec3 coreCol = mix(cyanCore, goldCore, clamp(uGold, 0.0, 1.0));
      vec3 col = mix(edgeCol, coreCol, clamp(stag * 0.85 + fres * 0.35, 0.0, 1.0));
      gl_FragColor = vec4(col * a * 1.28, clamp(a, 0.0, 0.88));
    }`
}));

// Shared additive Wingtip Ion Vortex Ribbon material (pre-allocated 20-segment strips)
const WING_TRAIL_SEGS = 20;
const MAT_WING_TRAIL = markShared(new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  fog: false,
  uniforms: {
    uColor: { value: new THREE.Color(0x6ee7ff) },
    uGold: { value: 0.0 },
    uAlpha: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uGold, uAlpha;
    varying vec2 vUv;
    void main() {
      if (uAlpha <= 0.004) discard;
      float across = (vUv.y - 0.5) * 2.0;
      float edge = exp(-across * across * 4.8);
      float along = smoothstep(0.0, 0.08, vUv.x) * pow(max(1.0 - vUv.x, 0.0001), 1.65);
      float a = edge * along * uAlpha;
      if (a < 0.004) discard;
      vec3 goldTint = vec3(1.0, 0.84, 0.42);
      vec3 col = mix(uColor, goldTint, clamp(uGold, 0.0, 1.0));
      col = mix(col, vec3(0.95, 0.99, 1.0), edge * 0.42 * (1.0 - vUv.x));
      gl_FragColor = vec4(col * a * 1.25, clamp(a, 0.0, 0.85));
    }`
}));

class SpaceshipModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.shipBody = new THREE.Group();
    this.root.add(this.shipBody);
    this.trailGroup = new THREE.Group();
    this.root.add(this.trailGroup);
    this.flames = [];
    this.legs = [];
    this.rings = [];
    this.warpCoils = [];
    this.strobes = [];
    this.dscanRing = null;
    this.dscanPulse = 0;
    this.bowShock = null;
    this._baseCoilColor = new THREE.Color(0x6ee7ff);
    this._coilColorGold = new THREE.Color(0xffd25a);
    this._smoothOverdrive = 0;
    this._smoothOberth = 0;
    this._trailAlpha = 0;
    this._trailValid = 0;
    this.wingTipLocals = [new THREE.Vector3(2.46, 0.29, -0.80), new THREE.Vector3(-2.46, 0.29, -0.80)];
    this._invRootMat = new THREE.Matrix4();
    this._wtWorld = new THREE.Vector3();
    this._wtLocal = new THREE.Vector3();
    this._wtBack = new THREE.Vector3();
    this._trailRibbons = [];
    this._initWingTrails();
    this.build(look);
  }

  _initWingTrails() {
    const pts = WING_TRAIL_SEGS + 1;
    const indices = [];
    for (let i = 0; i < WING_TRAIL_SEGS; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    const uvs = new Float32Array(pts * 2 * 2);
    for (let i = 0; i < pts; i++) {
      const u = i / WING_TRAIL_SEGS;
      uvs[i * 4] = u; uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
    }
    for (let s = 0; s < 2; s++) {
      const positions = new Float32Array(pts * 2 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs.slice(), 2));
      geo.setIndex(indices);
      markShared(geo);
      const mesh = new THREE.Mesh(geo, MAT_WING_TRAIL);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.trailGroup.add(mesh);
      const hist = Array.from({ length: pts }, () => new THREE.Vector3());
      this._trailRibbons.push({ mesh, geo, positions, hist });
    }
  }

  build(look) {
    disposeChildren(this.shipBody);
    this.flames = []; this.nozzleHalos = []; this.nozzleLocals = []; this.legs = []; this.rings = []; this.warpCoils = []; this.strobes = [];
    this.dscanRing = null; this.plumeMat = null; this.bowShock = null;
    this._smoothThrust = 0.2; this._smoothBoost = 0; this._smoothOverdrive = 0; this._smoothOberth = 0; this._trailValid = 0;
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
    this._baseCoilColor.setHex(glowCol);
    MAT_WING_TRAIL.uniforms.uColor.value.setHex(glowCol);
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
      this.wingTipLocals[0].set(1.74, 0.56, -0.78);
      this.wingTipLocals[1].set(-1.74, 0.56, -0.78);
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
        const wtIdx = s > 0 ? 0 : 1;
        if (wId === 'solar') this.wingTipLocals[wtIdx].set(s * 3.24, 0.46, -0.40);
        else this.wingTipLocals[wtIdx].set(s * (span + 0.04), tipY, tipZ - 0.06);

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
    const plM = plumeMat(glowCol, true);
    this.plumeMat = plM;
    const ringM = holoRingMat(afterburner ? 0xf6c85f : glowCol);
    const engines = [
      { x: -0.68, y: 0.52, z: -1.05, r: 0.21, len: 1.48, plume: 1.05, side: -1 },
      { x: 0.68, y: 0.52, z: -1.05, r: 0.21, len: 1.48, plume: 1.05, side: 1 },
      { x: 0, y: 0.52, z: -1.46, r: 0.17, len: 0.72, plume: 0.82, side: 0 }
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
      fg.userData.side = eng.side;
      // Outer ionization sheath + bright core + crisp needle spike
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 1.18, eng.r * 1.18, 1.42] });
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 0.54, eng.r * 0.54, 0.92] });
      B.add(fg);
      this.flames.push(fg);

      // Soft volumetric nozzle mouth glow halo (flares smoothly on ignition, thrust & boost!)
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX_DOT, color: glowCol, transparent: true, opacity: 0.45,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(eng.x, eng.y, nozzleZ - 0.08);
      halo.scale.setScalar(eng.r * 3.8);
      halo.userData.baseR = eng.r;
      halo.userData.side = eng.side;
      B.add(halo);
      this.nozzleHalos.push(halo);
      this.nozzleLocals.push(new THREE.Vector3(eng.x, eng.y, nozzleZ - 0.14));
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
    // 8. Shared additive Fresnel Bow Plasma Shock-Cone (visible during Stage 2 Overdrive / Oberth)
    this.bowShock = new THREE.Mesh(GEO_BOW_SHOCK, MAT_BOW_SHOCK);
    this.bowShock.position.set(0, 0.58, 1.92);
    this.bowShock.scale.set(1.12, 0.78, 1.35);
    this.bowShock.visible = false;
    B.add(this.bowShock);

    this.look = look;
  }

  triggerDScanFlash() { this.dscanPulse = 1.0; }
  setPilotVisible(v) { if (this.pilotGroup) this.pilotGroup.visible = v; }
  getExhaustWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.set(0, 0.52, -1.92).applyMatrix4(this.shipBody.matrixWorld);
  }
  getEngineNozzleWorld(idx = 0, out = new THREE.Vector3(), skipUpdate = false) {
    if (!skipUpdate) this.root.updateMatrixWorld(true);
    const loc = (this.nozzleLocals && this.nozzleLocals[idx]) || null;
    if (loc) return out.copy(loc).applyMatrix4(this.shipBody.matrixWorld);
    return out.set(0, 0.52, -1.92).applyMatrix4(this.shipBody.matrixWorld);
  }
  update(t, { thrust = 0.2, activeThrust = 0, bank = 0, pitch = 0, yawVel = 0, landed = false, boost = false, overdrive = 0, oberth = 0, drifting = false, warp = 0, power = 1, dt = 1 / 60 } = {}) {
    const dtClamped = clamp(dt || (1 / 60), 0.001, 0.05);
    const kLeg = 1 - Math.exp(-11.5 * dtClamped);
    const kThr = 1 - Math.exp(-10.2 * dtClamped);
    const kRot = 1 - Math.exp(-9.0 * dtClamped);
    const legTarget = landed ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, kLeg);
      leg.visible = leg.scale.y > 0.05;
    }
    const driveGoal = landed ? 0 : clamp(Math.max(activeThrust * 1.08, thrust), 0.06, 1.35);
    this._smoothThrust = lerp(this._smoothThrust ?? driveGoal, driveGoal, kThr);
    this._smoothBoost = lerp(this._smoothBoost ?? 0, boost ? 1 : 0, kThr);
    this._smoothOverdrive = lerp(this._smoothOverdrive ?? 0, landed ? 0 : clamp(overdrive || 0, 0, 1), kThr);
    this._smoothOberth = lerp(this._smoothOberth ?? 0, landed ? 0 : clamp(oberth || 0, 0, 1), kThr);
    const thr = this._smoothThrust;
    const bst = this._smoothBoost;
    const od = this._smoothOverdrive;
    const ob = this._smoothOberth;
    const goldDrive = Math.max(od, ob);
    const rmShip = !!(typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion)
      || !!(typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.());

    // Subtle inertial pitch-up nose-lift when punching throttle + crisp banking response
    const accelPitch = landed ? 0 : clamp(-activeThrust * 0.045 - bst * 0.04 - goldDrive * 0.02, -0.10, 0.04);
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, kRot);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch + accelPitch, kRot);
    // Subtle micro-drift in zero-g; taut subtle engine vibration on boost; razor steady in warp
    const jitter = (!landed && bst > 0.08 && !rmShip) ? Math.sin(t * 92) * (0.011 + goldDrive * 0.006) * bst : 0;
    this.shipBody.position.y = landed ? 0.3 : (Math.sin(t * 2.1) * (warp > 0.2 ? 0.015 : 0.05) + jitter);
    this.shipBody.position.x = (!landed && bst > 0.08 && !rmShip) ? Math.cos(t * 78) * (0.008 + goldDrive * 0.004) * bst : 0;

    if (this.plumeMat?.uniforms) {
      this.plumeMat.uniforms.uThrust.value = clamp(thr + warp * 0.75, 0.05, 1.45);
      this.plumeMat.uniforms.uBoost.value = clamp(bst + warp * 0.6, 0, 1.25);
      if (this.plumeMat.uniforms.uOverdrive) this.plumeMat.uniforms.uOverdrive.value = goldDrive;
    }

    const flick = 0.94 + Math.sin(t * 48) * 0.04 + Math.cos(t * 83) * 0.02;
    const baseFlameLen = landed
      ? 0.001
      : (0.30 + thr * 1.46 + bst * 1.75 * power + goldDrive * 0.65 * power + warp * 3.1) * flick;
    const turnDiff = clamp((yawVel || 0) * 0.16 - bank * 0.45, -0.28, 0.28);
    const gimbalYaw = clamp(-bank * 0.28, -0.18, 0.18);
    const gimbalPitch = clamp(-pitch * 0.22, -0.14, 0.14);
    for (const f of this.flames) {
      f.visible = !landed;
      const bs = f.userData.baseScale || 1;
      const side = f.userData.side || 0;
      const diffMul = 1.0 + side * turnDiff;
      const w = (0.82 + thr * 0.22 + bst * 0.28 * power + goldDrive * 0.14 + warp * 0.40) * (0.94 + side * turnDiff * 0.35);
      f.scale.set(w, w, Math.max(0.18, baseFlameLen * bs * diffMul));
      f.rotation.set(gimbalPitch, gimbalYaw, 0);
    }
    if (this.nozzleHalos) {
      for (const h of this.nozzleHalos) {
        h.visible = !landed;
        const side = h.userData.side || 0;
        const r = h.userData.baseR || 0.2;
        const dm = 1.0 + side * turnDiff * 0.6;
        const sc = r * (2.2 + thr * 2.3 + bst * 2.2 + goldDrive * 1.3 + warp * 2.4) * dm * (0.95 + Math.sin(t * 54 + side) * 0.05);
        h.scale.setScalar(sc);
        h.material.opacity = clamp((0.20 + thr * 0.32 + bst * 0.22 + goldDrive * 0.14 + warp * 0.24) * dm, 0, 0.82);
      }
    }

    // Bow Plasma Shock-Cone (visible during Stage 2 Overdrive or Oberth charge)
    if (this.bowShock) {
      const shockDrive = landed ? 0 : Math.max(od, ob * 0.9);
      this.bowShock.visible = shockDrive > 0.05;
      if (this.bowShock.visible) {
        MAT_BOW_SHOCK.uniforms.uIntensity.value = shockDrive * (rmShip ? 0.45 : 0.92);
        MAT_BOW_SHOCK.uniforms.uGold.value = clamp(od * 0.65 + ob * 0.95, 0, 1);
        const pulseS = 1.0 + Math.sin(t * 28) * 0.03 * shockDrive;
        this.bowShock.scale.set(1.12 * pulseS, 0.78 * pulseS, (1.28 + shockDrive * 0.30) * pulseS);
      }
    }

    // Pre-allocated 20-segment Wingtip Ion Trail Ribbons (ZERO allocations per frame; hidden when idle!)
    const trailWant = !landed && warp < 0.25 && (Math.abs(bank) > 0.16 || bst > 0.08 || goldDrive > 0.05 || !!drifting);
    this._trailAlpha = lerp(this._trailAlpha || 0, trailWant ? 1 : 0, kThr);
    const showTrails = this._trailAlpha > 0.015 && !landed && this.root.visible;
    if (showTrails && this._trailRibbons.length === 2) {
      this.root.updateMatrixWorld(true);
      this._invRootMat.copy(this.root.matrixWorld).invert();
      this._wtBack.set(0, 0, -1).applyQuaternion(this.root.quaternion);
      const rScale = Math.max(0.05, this.root.scale.x || 1);
      const adv = (0.14 + thr * 0.22 + bst * 0.36 + goldDrive * 0.22) * rScale * (dtClamped * 60);
      const pts = WING_TRAIL_SEGS + 1;
      const baseW = 0.065 + bst * 0.04 + goldDrive * 0.025 + Math.min(0.04, Math.abs(bank) * 0.06);
      MAT_WING_TRAIL.uniforms.uAlpha.value = this._trailAlpha * (rmShip ? 0.38 : 0.72) * (0.65 + 0.35 * Math.max(bst, goldDrive, clamp(Math.abs(bank) * 2.2, 0, 1)));
      MAT_WING_TRAIL.uniforms.uGold.value = clamp((goldDrive - 0.1) / 0.75, 0, 1);
      for (let s = 0; s < 2; s++) {
        const rib = this._trailRibbons[s];
        const hist = rib.hist;
        this._wtWorld.copy(this.wingTipLocals[s]).applyMatrix4(this.shipBody.matrixWorld);
        if (!this._trailValid || hist[0].distanceToSquared(this._wtWorld) > 225) {
          for (let i = 0; i < pts; i++) {
            hist[i].copy(this._wtWorld).addScaledVector(this._wtBack, i * 0.03 * rScale);
          }
        } else {
          for (let i = pts - 1; i > 0; i--) {
            hist[i].copy(hist[i - 1]).addScaledVector(this._wtBack, adv);
          }
          hist[0].copy(this._wtWorld);
        }
        const posArr = rib.positions;
        for (let i = 0; i < pts; i++) {
          const u = i / WING_TRAIL_SEGS;
          this._wtLocal.copy(hist[i]).applyMatrix4(this._invRootMat);
          const hw = lerp(baseW, 0.012, u);
          const offX = hw * 0.84;
          const offY = hw * 0.54;
          const idx = i * 6;
          posArr[idx]     = this._wtLocal.x - offX;
          posArr[idx + 1] = this._wtLocal.y - offY;
          posArr[idx + 2] = this._wtLocal.z;
          posArr[idx + 3] = this._wtLocal.x + offX;
          posArr[idx + 4] = this._wtLocal.y + offY;
          posArr[idx + 5] = this._wtLocal.z;
        }
        rib.geo.attributes.position.needsUpdate = true;
        rib.mesh.visible = true;
      }
      this._trailValid = 1;
    } else {
      this._trailValid = 0;
      for (let s = 0; s < this._trailRibbons.length; s++) {
        this._trailRibbons[s].mesh.visible = false;
      }
    }

    const pulse = landed ? 0.22 : 0.48 + thr * 0.42 + bst * 0.58 + goldDrive * 0.55 + warp * 1.1;
    for (const r of this.rings) {
      if (r.material.uniforms) r.material.uniforms.uAlpha.value = pulse;
    }
    const coilGold = landed ? 0 : clamp((goldDrive - 0.1) / 0.75, 0, 1);
    const coilAlpha = landed ? 0.18 : 0.40 + thr * 0.30 + warp * 1.65 + bst * 0.52 + goldDrive * 0.65;
    for (const c of this.warpCoils) {
      if (c.material.uniforms) {
        c.material.uniforms.uAlpha.value = coilAlpha;
        if (c.material.uniforms.uColor?.value && this._baseCoilColor) {
          c.material.uniforms.uColor.value.copy(this._baseCoilColor).lerp(this._coilColorGold, coilGold);
        }
      }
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
