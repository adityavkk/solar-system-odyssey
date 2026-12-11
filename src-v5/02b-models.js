const LOOK_ALIASES = {
  suit:     { white: 'apollo', cyan: 'cobalt', violet: 'nebula', sleek: 'stealth' },
  visor:    { violet: 'prism', sapphire: 'cyan', dark: 'obsidian' },
  hull:     { sleek: 'obsidian', emerald: 'mint', orange: 'heritage' },
  wings:    { solar: 'gull', twinboom: 'cruiser', sleek: 'canard', split: 'vanguard' },
  hat:      { catears: 'floodlight', comms: 'antenna', visor: 'sunvisor', fin: 'radar' },
  thruster: { prismatic: 'rainbow', methalox: 'comet', rose: 'nebula' }
};

function normalizeLookId(cat, id) {
  if (!id) return DEFAULT_LOOK[cat];
  const map = LOOK_ALIASES[cat];
  return (map && map[id]) ? map[id] : id;
}

function resolveLook(look = DEFAULT_LOOK) {
  const get = cat => {
    const raw = (look && look[cat] != null) ? look[cat] : DEFAULT_LOOK[cat];
    const id = normalizeLookId(cat, raw);
    const items = CATALOG[cat]?.items || [];
    return items.find(x => x.id === id) || items.find(x => x.id === raw) || items[0];
  };
  return { suit: get('suit'), visor: get('visor'), hull: get('hull'), wings: get('wings'), hat: get('hat'), thruster: get('thruster') };
}

function getResolvedUpgradeTiers(overrides = null) {
  const base = { thrust: 1, warp: 1, scanner: 1, suit: 1, rover: 1, ship: 1, science: 1, drone: 1 };
  const prog = (typeof window !== 'undefined') ? (window.Progression || window.RPGProgression) : null;
  if (prog && typeof prog.getUpgradeTiers === 'function') {
    const gt = prog.getUpgradeTiers();
    if (gt && typeof gt === 'object') {
      if (Number.isFinite(gt.thrust))  base.thrust  = clamp(Math.floor(gt.thrust), 1, 4);
      if (Number.isFinite(gt.warp))    base.warp    = clamp(Math.floor(gt.warp), 1, 4);
      if (Number.isFinite(gt.scanner)) base.scanner = clamp(Math.floor(gt.scanner), 1, 4);
      if (Number.isFinite(gt.suit))    base.suit    = clamp(Math.floor(gt.suit), 1, 4);
      if (Number.isFinite(gt.rover))   base.rover   = clamp(Math.floor(gt.rover), 1, 4);
      base.ship = Math.max(base.thrust, base.warp);
      base.science = base.scanner;
    }
  }
  if (prog && typeof prog.getTier === 'function') {
    base.ship = Math.max(base.ship, clamp(Math.floor(prog.getTier('ship') || 1), 1, 4));
    base.thrust = Math.max(base.thrust, base.ship);
    base.warp = Math.max(base.warp, base.ship);
    base.science = Math.max(base.science, clamp(Math.floor(prog.getTier('science') || 1), 1, 4));
    base.scanner = Math.max(base.scanner, base.science);
    base.suit = Math.max(base.suit, clamp(Math.floor(prog.getTier('suit') || 1), 1, 4));
    base.rover = Math.max(base.rover, clamp(Math.floor(prog.getTier('rover') || 1), 1, 4));
    base.drone = Math.max(base.drone, clamp(Math.floor(prog.getTier('drone') || 1), 1, 4));
  }
  if (typeof SAVE !== 'undefined' && SAVE) {
    const su = SAVE.upgrades;
    if (su && typeof su === 'object') {
      if (Number.isFinite(su.ship))    { const v = clamp(Math.floor(su.ship), 1, 4); base.ship = Math.max(base.ship, v); base.thrust = Math.max(base.thrust, v); base.warp = Math.max(base.warp, v); }
      if (Number.isFinite(su.thrust))  base.thrust  = Math.max(base.thrust, clamp(Math.floor(su.thrust), 1, 4));
      if (Number.isFinite(su.warp))    base.warp    = Math.max(base.warp, clamp(Math.floor(su.warp), 1, 4));
      if (Number.isFinite(su.science)) { const v = clamp(Math.floor(su.science), 1, 4); base.science = Math.max(base.science, v); base.scanner = Math.max(base.scanner, v); }
      if (Number.isFinite(su.scanner)) base.scanner = Math.max(base.scanner, clamp(Math.floor(su.scanner), 1, 4));
      if (Number.isFinite(su.suit ?? su.eva)) base.suit = Math.max(base.suit, clamp(Math.floor(su.suit ?? su.eva), 1, 4));
      if (Number.isFinite(su.rover))   base.rover   = Math.max(base.rover, clamp(Math.floor(su.rover), 1, 4));
      if (Number.isFinite(su.drone))   base.drone   = Math.max(base.drone, clamp(Math.floor(su.drone), 1, 4));
    }
    if (typeof hasGear === 'function') {
      if (hasGear('afterburner')) { base.ship = Math.max(base.ship, 2); base.thrust = Math.max(base.thrust, 2); base.warp = Math.max(base.warp, 2); }
      if (hasGear('turbo')) base.rover = Math.max(base.rover, 2);
      if (hasGear('geyserJets')) base.suit = Math.max(base.suit, 2);
      if (hasGear('telephoto') || hasGear('sweeper')) { base.science = Math.max(base.science, 2); base.scanner = Math.max(base.scanner, 2); }
    }
  }
  if (overrides && typeof overrides === 'object') {
    if (Number.isFinite(overrides.all)) {
      const a = clamp(Math.floor(overrides.all), 1, 4);
      base.thrust = base.warp = base.scanner = base.suit = base.rover = base.ship = base.science = base.drone = a;
    }
    if (Number.isFinite(overrides.ship)) {
      const v = clamp(Math.floor(overrides.ship), 1, 4);
      base.ship = base.thrust = base.warp = v;
    }
    if (Number.isFinite(overrides.thrust))  base.thrust  = clamp(Math.floor(overrides.thrust), 1, 4);
    if (Number.isFinite(overrides.warp))    base.warp    = clamp(Math.floor(overrides.warp), 1, 4);
    if (!Number.isFinite(overrides.ship) && (Number.isFinite(overrides.thrust) || Number.isFinite(overrides.warp))) {
      base.ship = Math.max(
        Number.isFinite(overrides.thrust) ? base.thrust : 1,
        Number.isFinite(overrides.warp) ? base.warp : 1
      );
    }
    if (Number.isFinite(overrides.science)) {
      const v = clamp(Math.floor(overrides.science), 1, 4);
      base.science = base.scanner = v;
    }
    if (Number.isFinite(overrides.scanner)) {
      base.scanner = clamp(Math.floor(overrides.scanner), 1, 4);
      if (!Number.isFinite(overrides.science)) base.science = base.scanner;
    }
    if (Number.isFinite(overrides.suit ?? overrides.eva)) base.suit = clamp(Math.floor(overrides.suit ?? overrides.eva), 1, 4);
    if (Number.isFinite(overrides.rover))   base.rover   = clamp(Math.floor(overrides.rover), 1, 4);
    if (Number.isFinite(overrides.drone))   base.drone   = clamp(Math.floor(overrides.drone), 1, 4);
  }
  return base;
}

function getUpgradePillarTier(pillar) {
  const norm = pillar === 'eva' ? 'suit' : pillar;
  const tiers = getResolvedUpgradeTiers();
  if (norm === 'ship') return Math.max(tiers.ship, tiers.thrust, tiers.warp);
  if (norm === 'science') return Math.max(tiers.science, tiers.scanner);
  return clamp(tiers[norm] || 1, 1, 4);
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
  delta:    { pts: [[0.56, 0.62], [2.44, -0.52], [2.58, -0.88], [1.65, -0.95], [0.52, -0.98]], t: 0.065 },
  dart:     { pts: [[0.48, -0.86], [1.72, -0.52], [2.88, 0.72], [2.62, 0.96], [1.28, 0.14], [0.46, 0.24]], t: 0.055 },
  cruiser:  { pts: [[0.52, 0.72], [1.82, 0.28], [1.84, -0.68], [0.48, -0.96]], t: 0.072 },
  gull:     { pts: [[0.48, 0.56], [1.38, 0.08], [1.40, -0.58], [0.46, -0.78]], t: 0.062 },
  gullOut:  { pts: [[0.0, 0.36], [1.64, -0.34], [1.68, -0.72], [0.0, -0.36]], t: 0.052 },
  ring:     { pts: [[0.46, 0.42], [1.48, -0.08], [1.46, -0.46], [0.44, -0.68]], t: 0.065 },
  canard:   { pts: [[0.50, 0.22], [2.92, -0.66], [3.04, -1.04], [1.88, -1.06], [0.48, -0.94]], t: 0.056 },
  canardF:  { pts: [[0.34, 0.36], [1.14, -0.06], [1.10, -0.32], [0.34, -0.22]], t: 0.042 },
  vanguard: { pts: [[0.50, 0.54], [2.62, -0.38], [2.72, -0.76], [1.42, -0.82], [0.48, -0.86]], t: 0.052 }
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

// Shared slender additive volumetric laser/searchlight cones for Hangar & Mk.IV Science/Drone FX
const GEO_INTERF_BEAM = (() => {
  const g = new THREE.CylinderGeometry(0.055, 0.014, 1.0, 12, 1, true);
  g.translate(0, 0.5, 0);
  g.rotateX(Math.PI / 2); // extends from z = 0 to z = +1
  return markShared(g);
})();
const GEO_DRONE_CONE = (() => {
  const g = new THREE.CylinderGeometry(0.04, 0.42, 1.0, 16, 1, true);
  g.translate(0, -0.5, 0); // points down along -Y
  return markShared(g);
})();
const GEO_RESONANCE_SPHERE = markShared(new THREE.SphereGeometry(1.0, 28, 20));
function makeResonanceSphereMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: GLOBAL_TIME, uProgress: { value: 0.0 }, uAlpha: { value: 0.0 } },
    vertexShader: `
      varying vec3 vN, vW, vL;
      void main() {
        vL = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime, uProgress, uAlpha;
      varying vec3 vN, vW, vL;
      void main() {
        if (uAlpha <= 0.004) discard;
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 2.1);
        float lat = 0.5 + 0.5 * sin(vL.y * 28.0 - uTime * 9.0);
        float eq = exp(-vL.y * vL.y * 26.0);
        float wave = pow(lat, 5.0) * 0.48 + eq * 0.85;
        vec3 cyan = vec3(0.30, 0.88, 1.0);
        vec3 gold = vec3(1.0, 0.80, 0.34);
        vec3 col = mix(cyan, gold, clamp(eq * 0.72 + uProgress * 0.45, 0.0, 1.0));
        float a = clamp((fres * 0.88 + wave * 0.55) * uAlpha, 0.0, 0.88);
        if (a <= 0.004) discard;
        gl_FragColor = vec4(col * a * 1.25, a);
      }`
  });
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
    this.root.userData.upgradeModel = this;
    this.shipBody.userData.upgradeModel = this;
    this.root.userData.modelKind = 'ship';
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
    this._tmpColor = new THREE.Color();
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
    this.upgradeGroups = {};
    this._vectorVanes = [];
    this._plasmaRails = [];
    this._aftHoloRings = [];
    this._sciDish = null;
    this._interfBeams = [];
    this._demoScanSphere = null;
    this._demoScanMat = null;
    this._wingmanGroup = null;
    this._wingmanBeam = null;
    this._wingmanRings = [];
    this._wingmanEye = null;
    this._hangarDemo = null;
    this._demoPhase = 0;
    this._demoDriveBlend = 0;
    this._demoOverrides = null;
    this._hullMat = null;
    this._hullPrism = false;
    this._thrusterPrism = false;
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
    this.upgradeGroups = {}; this._vectorVanes = []; this._plasmaRails = []; this._aftHoloRings = [];
    this._statorRings = []; this._gravRing = null;
    this._sciDish = null; this._interfBeams = []; this._demoScanSphere = null; this._demoScanMat = null;
    this._wingmanGroup = null; this._wingmanBeam = null; this._wingmanRings = []; this._wingmanEye = null;
    this._smoothThrust = 0.2; this._smoothBoost = 0; this._smoothOverdrive = 0; this._smoothOberth = 0; this._trailValid = 0;
    const L = resolveLook(look);
    this._hullPrism = !!L.hull.prism;
    this._thrusterPrism = !!L.thruster.prism;
    const hullM = sciFiMat(L.hull.color, {
      roughness: L.hull.finish === 'Graphite' || L.hull.finish === 'Prestige' ? 0.28 : 0.22,
      metalness: L.hull.finish === 'Brushed' || L.hull.finish === 'Kapton' ? 0.72 : 0.38,
      rimColor: L.hull.prism ? 0x8ef2ff : 0x9edbff,
      rimStrength: L.hull.prism ? 0.56 : 0.34,
      env: L.hull.finish === 'Brushed' || L.hull.finish === 'Kapton' ? 0.72 : 0.44,
      unique: this._hullPrism
    });
    this._hullMat = hullM;
    const hullSoftM = sciFiMat(new THREE.Color(L.hull.color).multiplyScalar(0.84).getHex(), { roughness: 0.34, metalness: 0.48, rimStrength: 0.24, env: 0.32 });
    const accM = sciFiMat(L.hull.accent, { roughness: 0.22, metalness: 0.62, rimColor: 0xc2f2ff, rimStrength: 0.32, env: 0.5 });
    const stripeHex = L.hull.stripe ?? L.hull.accent;
    const stripeM = sciFiMat(stripeHex, { roughness: 0.28, metalness: 0.42, env: 0.35 });
    const titaniumM = sciFiMat(0x161d2b, { roughness: 0.32, metalness: 0.84, rimColor: 0x6ea8d8, rimStrength: 0.28, env: 0.48 });
    const slateM = sciFiMat(0x283347, { roughness: 0.38, metalness: 0.72, env: 0.38 });
    const chromeM = sciFiMat(0xbac6d6, { roughness: 0.16, metalness: 0.94, env: 0.78 });
    const goldFoilM = sciFiMat(0xe6b446, { roughness: 0.18, metalness: 0.92, emissive: 0x4a3108, emissiveIntensity: 0.18, env: 0.82 });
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

    // 4. All 7 Distinct Aerospace Airframe Wing Silhouettes & Warp Halo Assemblies
    const wId = L.wings.id;
    const coilMat = holoRingMat(glowCol);
    const panelM = sciFiMat(0x102a5c, { roughness: 0.14, metalness: 0.86, rimColor: 0x5cc8ff, rimStrength: 0.25, env: 0.72 });

    if (wId === 'ring') {
      // Ring-Shroud Orbital: Full 360° Stratios/Astero armored annular warp ring + 4 radial struts
      addPart(B, GEO_WARP_HALO, hullM, [0, 0.56, -0.76], { scale: [1.18, 1.18, 1.38] });
      addPart(B, GEO_WARP_HALO, titaniumM, [0, 0.56, -0.92], { scale: [1.14, 1.14, 0.72] });
      const c1 = addPart(B, GEO_WARP_COIL, coilMat, [0, 0.56, -0.76], { scale: [1.18, 1.18, 1.24] });
      this.warpCoils.push(c1);
      for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        addPart(B, GEO.box, slateM, [Math.cos(ang) * 1.08, 0.56 + Math.sin(ang) * 1.08, -0.76], { scale: [0.98, 0.072, 0.34], rot: [0, 0, ang] });
        if (ang === 0 || ang === Math.PI) addPart(B, GEO.box, stripeM, [Math.cos(ang) * 1.72, 0.56, -0.76], { scale: [0.14, 0.28, 0.34] });
      }
      addStrobe([1.82, 0.56, -0.76], 0xff3b52, 0, true);
      addStrobe([-1.82, 0.56, -0.76], 0x3bff8c, 0.28, true);
      this.wingTipLocals[0].set(1.82, 0.56, -0.76);
      this.wingTipLocals[1].set(-1.82, 0.56, -0.76);
      for (const s of [-1, 1]) addPart(B, wingGeo('ring', s < 0), hullSoftM, [0, 0.50, -0.22]);
    } else if (wId === 'cruiser') {
      // Twin-Boom Explorer: Mid-ship warp halo + twin long outboard booms with vertical twin tail-fins
      addPart(B, GEO_WARP_HALO, hullM, [0, 0.58, -0.44], { scale: [0.98, 0.84, 1.15] });
      const c = addPart(B, GEO_WARP_COIL, coilMat, [0, 0.58, -0.44], { scale: [0.98, 0.84, 1.1] });
      this.warpCoils.push(c);
      addPart(B, GEO.box, titaniumM, [0, 1.12, -0.44], { scale: [0.12, 0.28, 0.24] });
      for (const [s, mirror] of [[1, false], [-1, true]]) {
        addPart(B, wingGeo('cruiser', mirror), hullM, [0, 0.52, -0.18], { rot: [0, 0, s * 0.06] });
        addPart(B, wingGeo('cruiser', mirror), hullSoftM, [0, 0.34, -0.46], { scale: [0.92, 0.85, 0.72], rot: [0, 0, -s * 0.08] });
        // Twin long outboard explorer booms
        const bx = s * 1.88;
        addPart(B, GEO.cyl, hullM, [bx, 0.54, -0.28], { scale: [0.15, 2.72, 0.16], rot: [Math.PI / 2, 0, 0] });
        addPart(B, GEO.sphere, titaniumM, [bx, 0.54, 1.12], { scale: [0.15, 0.14, 0.36] });
        addPart(B, GEO.box, stripeM, [bx, 0.68, 0.15], { scale: [0.10, 0.03, 1.35] });
        addPart(B, GEO.box, glowM, [bx + s * 0.14, 0.54, -0.18], { scale: [0.025, 0.04, 1.25] });
        // Aft boom tail stabilizers + rear sensor caps
        const bfin = addPart(B, GEO_FIN_VERTICAL, hullSoftM, [bx, 0.64, -1.26], { scale: [0.68, 0.9, 0.78], rot: [0, 0, Math.PI / 2 - s * 0.14] });
        bfin.position.x = bx + s * 0.02;
        addPart(B, GEO.torusThin, chromeM, [bx, 0.54, -1.64], { scale: 0.13 });
        addStrobe([bx + s * 0.18, 0.54, 1.05], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
        this.wingTipLocals[s > 0 ? 0 : 1].set(bx + s * 0.18, 0.54, -1.55);
      }
    } else if (wId === 'gull') {
      // Gull-Wing Voyager: Cranked upward inner dihedral + downward outer anhedral wings with inlaid solar radiators
      const arcRotZ = -Math.PI * 0.11;
      addPart(B, GEO_WARP_ARC, hullM, [0, 0.56, -0.76], { scale: [0.82, 0.70, 1.18], rot: [0, 0, arcRotZ] });
      const c = addPart(B, GEO_WARP_ARC_COIL, coilMat, [0, 0.56, -0.76], { scale: [0.82, 0.70, 1.12], rot: [0, 0, arcRotZ] });
      this.warpCoils.push(c);
      for (const [s, mirror] of [[1, false], [-1, true]]) {
        const inner = addPart(B, wingGeo('gull', mirror), hullM, [0, 0.48, -0.18]);
        inner.rotation.z = s * 0.40; // dramatic upward gull-wing dihedral
        const kneeX = s * 1.28, kneeY = 0.98, kneeZ = -0.34;
        addPart(B, GEO.cyl, titaniumM, [kneeX, kneeY, kneeZ], { scale: [0.095, 0.78, 0.095], rot: [Math.PI / 2, 0, 0] });
        addPart(B, GEO.box, goldFoilM, [kneeX, kneeY + 0.07, kneeZ], { scale: [0.06, 0.03, 0.52] });
        const outer = new THREE.Group();
        outer.position.set(kneeX, kneeY, kneeZ);
        outer.rotation.z = -s * 0.34; // sleek downward anhedral outer wing
        addPart(outer, wingGeo('gullOut', mirror), hullSoftM, [0, 0, 0]);
        addPart(outer, GEO.box, panelM, [s * 0.86, 0.042, -0.22], { scale: [1.18, 0.018, 0.54], rot: [0, -s * 0.22, 0] });
        addPart(outer, GEO.box, goldFoilM, [s * 0.86, 0.056, -0.22], { scale: [1.18, 0.008, 0.032], rot: [0, -s * 0.22, 0] });
        addPart(outer, GEO.cyl, slateM, [s * 1.66, 0, -0.52], { scale: [0.052, 0.58, 0.052], rot: [Math.PI / 2, 0, 0] });
        B.add(outer);
        const tipX = kneeX + s * 1.58, tipY = kneeY - 0.54, tipZ = kneeZ - 0.52;
        addStrobe([tipX + s * 0.06, tipY, tipZ], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
        this.wingTipLocals[s > 0 ? 0 : 1].set(tipX, tipY, tipZ);
      }
    } else if (wId === 'vanguard') {
      // Split-Fin Vanguard: Aggressive X-splayed twin upper/lower armored blades + wingtip plasma pylons
      const arcRotZ = -Math.PI * 0.11;
      addPart(B, GEO_WARP_ARC, hullM, [0, 0.56, -0.76], { scale: [0.84, 0.72, 1.2], rot: [0, 0, arcRotZ] });
      const c = addPart(B, GEO_WARP_ARC_COIL, coilMat, [0, 0.56, -0.76], { scale: [0.84, 0.72, 1.14], rot: [0, 0, arcRotZ] });
      this.warpCoils.push(c);
      for (const [s, mirror] of [[1, false], [-1, true]]) {
        const wUp = addPart(B, wingGeo('vanguard', mirror), hullM, [0, 0.58, -0.18]);
        wUp.rotation.z = s * 0.29;
        const wDn = addPart(B, wingGeo('vanguard', mirror), hullSoftM, [0, 0.38, -0.26]);
        wDn.rotation.z = -s * 0.27;
        wDn.scale.set(0.94, 1, 0.94);
        // Wingtip twin emitters + vertical plasma pylon linking split blades
        const span = 2.66;
        const upY = 0.58 + span * 0.28, dnY = 0.38 - span * 0.25, tipZ = -0.74;
        addPart(B, GEO.box, titaniumM, [s * 2.25, 0.48, -0.66], { scale: [0.055, 1.15, 0.26] });
        addPart(B, GEO.box, glowM, [s * 2.29, 0.48, -0.64], { scale: [0.022, 0.95, 0.04] });
        addPart(B, GEO.cyl, chromeM, [s * span, upY, tipZ], { scale: [0.048, 0.74, 0.048], rot: [Math.PI / 2, 0, 0] });
        addPart(B, GEO.cyl, chromeM, [s * (span * 0.94), dnY, tipZ - 0.06], { scale: [0.044, 0.66, 0.044], rot: [Math.PI / 2, 0, 0] });
        addPart(B, GEO.box, stripeM, [s * 1.65, 0.58 + 1.65 * 0.28, -0.58], { scale: [0.48, 0.026, 0.18], rot: [0, -s * 0.2, s * 0.29] });
        addStrobe([s * (span + 0.06), upY, tipZ], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
        this.wingTipLocals[s > 0 ? 0 : 1].set(s * span, upY, tipZ);
      }
    } else if (wId === 'canard') {
      // Swept-Canard Recon: High-aspect rear swept recon wings + stepped forward delta canards + twin wing-root tail fins
      const arcRotZ = -Math.PI * 0.11;
      addPart(B, GEO_WARP_ARC, hullM, [0, 0.56, -0.78], { scale: [0.80, 0.68, 1.18], rot: [0, 0, arcRotZ] });
      const c = addPart(B, GEO_WARP_ARC_COIL, coilMat, [0, 0.56, -0.78], { scale: [0.80, 0.68, 1.12], rot: [0, 0, arcRotZ] });
      this.warpCoils.push(c);
      for (const [s, mirror] of [[1, false], [-1, true]]) {
        const w = addPart(B, wingGeo('canard', mirror), hullM, [0, 0.48, -0.28]);
        w.rotation.z = -s * 0.05;
        // Prominent forward delta canard planes
        const cf = addPart(B, wingGeo('canardF', mirror), accM, [0, 0.58, 1.44]);
        cf.rotation.z = s * 0.08;
        // Twin canted wing-root vertical recon fins
        const rfin = addPart(B, GEO_FIN_VERTICAL, hullSoftM, [s * 1.24, 0.52, -0.84], { scale: [0.72, 0.9, 0.85], rot: [0, 0, Math.PI / 2 - s * 0.26] });
        rfin.position.x = s * 1.24;
        // Long wingtip recon sensor boom
        const span = 2.98, tipY = 0.48 - span * 0.05, tipZ = -1.06;
        addPart(B, GEO.cyl, chromeM, [s * span, tipY, tipZ + 0.14], { scale: [0.036, 1.26, 0.036], rot: [Math.PI / 2, 0, 0] });
        addPart(B, GEO.box, stripeM, [s * 2.05, tipY + 0.06, -0.84], { scale: [0.56, 0.025, 0.22], rot: [0, -s * 0.22, -s * 0.05] });
        addStrobe([s * (span + 0.06), tipY, tipZ + 0.72], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
        this.wingTipLocals[s > 0 ? 0 : 1].set(s * span, tipY, tipZ - 0.36);
      }
    } else {
      // Delta Interceptor ('delta') & Forward-Swept Dart ('dart')
      const isDart = wId === 'dart';
      const arcRotZ = -Math.PI * 0.11;
      addPart(B, GEO_WARP_ARC, hullM, [0, 0.56, -0.76], { scale: [0.80, 0.69, 1.2], rot: [0, 0, arcRotZ] });
      addPart(B, GEO_WARP_ARC, titaniumM, [0, 0.56, -0.87], { scale: [0.78, 0.67, 0.65], rot: [0, 0, arcRotZ] });
      const c = addPart(B, GEO_WARP_ARC_COIL, coilMat, [0, 0.56, -0.76], { scale: [0.80, 0.69, 1.15], rot: [0, 0, arcRotZ] });
      this.warpCoils.push(c);
      addPart(B, GEO.box, titaniumM, [0, 1.1, -0.76], { scale: [0.12, 0.3, 0.24] });

      for (const [s, mirror] of [[1, false], [-1, true]]) {
        const w = addPart(B, wingGeo(isDart ? 'dart' : 'delta', mirror), hullM, [0, 0.48, -0.22]);
        w.rotation.z = s * (isDart ? 0.06 : -0.08);
        if (isDart) {
          // Forward-swept wingtip lances + sharp nose canards
          const tipX = s * 2.86, tipY = 0.48 + 2.86 * 0.06, tipZ = 0.62;
          addPart(B, GEO.box, titaniumM, [s * 1.66, 0.58, -0.06], { scale: [1.62, 0.04, 0.12], rot: [0, s * 0.56, s * 0.06] });
          addPart(B, GEO.box, stripeM, [s * 2.02, 0.63, 0.18], { scale: [0.48, 0.026, 0.18], rot: [0, s * 0.54, s * 0.06] });
          addPart(B, GEO.cyl, chromeM, [tipX, tipY, tipZ], { scale: [0.042, 0.92, 0.042], rot: [Math.PI / 2, 0, 0] });
          addPart(B, GEO.box, accM, [s * 0.74, 0.56, 1.42], { scale: [0.82, 0.032, 0.24], rot: [0, -s * 0.44, -s * 0.08] });
          addStrobe([tipX + s * 0.05, tipY, tipZ + 0.42], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
          this.wingTipLocals[s > 0 ? 0 : 1].set(tipX, tipY, tipZ - 0.15);
        } else {
          const span = 2.48, tipZ = -0.78, tipY = 0.48 - span * 0.08;
          addPart(B, GEO.box, titaniumM, [s * (span * 0.55), 0.42, -0.45], { scale: [span * 0.62, 0.04, 0.14], rot: [0, -s * 0.36, -s * 0.08] });
          addPart(B, GEO.box, stripeM, [s * (span * 0.72), 0.43, -0.68], { scale: [0.42, 0.025, 0.22], rot: [0, -s * 0.2, -s * 0.08] });
          addPart(B, GEO.cyl, slateM, [s * (span - 0.02), tipY, tipZ], { scale: [0.055, 0.62, 0.055], rot: [Math.PI / 2, 0, 0] });
          addStrobe([s * (span + 0.06), tipY, tipZ - 0.06], s > 0 ? 0xff3b52 : 0x3bff8c, s > 0 ? 0 : 0.28, true);
          this.wingTipLocals[s > 0 ? 0 : 1].set(s * (span + 0.04), tipY, tipZ - 0.06);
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
    const plM = plumeMat(glowCol, true);
    this.plumeMat = plM;
    const ringM = holoRingMat(glowCol);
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
      for (let k = 0; k < 2; k++) {
        const r = addPart(B, GEO.torusThin, ringM, [eng.x, eng.y, nozzleZ + 0.22 + k * 0.24], { scale: eng.r * 1.18 });
        this.rings.push(r);
      }
      const fg = new THREE.Group();
      fg.position.set(eng.x, eng.y, nozzleZ - 0.03);
      fg.userData.baseScale = eng.plume;
      fg.userData.side = eng.side;
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 1.18, eng.r * 1.18, 1.42] });
      addPart(fg, GEO_PLUME, plM, [0, 0, 0], { scale: [eng.r * 0.54, eng.r * 0.54, 0.92] });
      B.add(fg);
      this.flames.push(fg);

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

    // 6. 3D Functional Upgrade Bolt-On Hardware Groups (Mk.II - Mk.IV, zero-cost visibility toggle!)
    const mkGrp = key => {
      const g = new THREE.Group();
      B.add(g);
      this.upgradeGroups[key] = g;
      return g;
    };

    // --- SHIP PROPULSION Mk.II: Articulated gold vector vanes + twin secondary outrigger booster pods ---
    const gShip2 = mkGrp('ship2');
    for (const eng of engines) {
      const nz = eng.z - eng.len * 0.5;
      addPart(gShip2, GEO.torus, goldFoilM, [eng.x, eng.y, nz - 0.01], { scale: [eng.r * 1.24, eng.r * 1.24, 0.46] });
      if (eng.side !== 0) {
        // 4 articulated vector-thrust petals pivoting around each outboard nozzle
        for (let k = 0; k < 4; k++) {
          const ang = k * Math.PI * 0.5 + Math.PI * 0.25;
          const pivot = new THREE.Group();
          pivot.position.set(eng.x + Math.cos(ang) * eng.r * 1.15, eng.y + Math.sin(ang) * eng.r * 1.15, nz + 0.06);
          pivot.rotation.z = ang;
          const vane = new THREE.Group();
          addPart(vane, GEO.box, goldFoilM, [0.025, 0, -0.15], { scale: [0.028, 0.11, 0.32] });
          addPart(vane, GEO.box, titaniumM, [0.042, 0, -0.11], { scale: [0.016, 0.08, 0.22] });
          pivot.add(vane);
          gShip2.add(pivot);
          this._vectorVanes.push(vane);
        }
      }
    }
    // Twin secondary outrigger booster pods flanking main nacelles (Mk.II+)
    for (const s of [-1, 1]) {
      const bx = s * 1.18, by = 0.46, bz = -1.06;
      addPart(gShip2, GEO.box, titaniumM, [s * 0.94, 0.49, -1.02], { scale: [0.46, 0.055, 0.34], rot: [0, 0, -s * 0.12] });
      addPart(gShip2, GEO.cyl, titaniumM, [bx, by, bz], { scale: [0.135, 1.12, 0.135], rot: [Math.PI / 2, 0, 0] });
      addPart(gShip2, GEO.cyl, hullSoftM, [bx, by + 0.055, bz + 0.06], { scale: [0.12, 0.86, 0.085], rot: [Math.PI / 2, 0, 0] });
      addPart(gShip2, GEO.sphere, chromeM, [bx, by, bz + 0.56], { scale: [0.12, 0.12, 0.24] });
      addPart(gShip2, GEO.torus, goldFoilM, [bx, by, bz - 0.54], { scale: [0.145, 0.145, 0.55] });
      addPart(gShip2, GEO.cyl, glowM, [bx, by, bz - 0.58], { scale: [0.105, 0.025, 0.105], rot: [Math.PI / 2, 0, 0] });
    }

    // --- SHIP PROPULSION Mk.III: Cyan-gold wing plasma rails + plasma stator rings ---
    const gShip3 = mkGrp('ship3');
    const railGlowM = new THREE.MeshBasicMaterial({ color: 0x6ef2ff });
    for (const s of [-1, 1]) {
      addPart(gShip3, GEO.box, titaniumM, [s * 1.16, 0.56, 0.14], { scale: [0.84, 0.055, 0.12], rot: [0, -s * 0.48, -s * 0.05] });
      const railEmit = addPart(gShip3, GEO.box, railGlowM.clone(), [s * 1.16, 0.59, 0.18], { scale: [0.78, 0.026, 0.045], rot: [0, -s * 0.48, -s * 0.05] });
      this._plasmaRails.push(railEmit);
      // Forward plasma rail emitter tips
      addPart(gShip3, GEO.cyl, goldFoilM, [s * 1.48, 0.56, -0.02], { scale: [0.036, 0.34, 0.036], rot: [Math.PI / 2, 0, 0] });
      // Twin glowing plasma stator rings encircling outboard booster pods
      for (const rz of [-0.76, -1.32]) {
        const stator = new THREE.Group();
        stator.position.set(s * 1.18, 0.46, rz);
        addPart(stator, GEO.torusThin, holoRingMat(0x5ef2ff), [0, 0, 0], { scale: 0.21 });
        addPart(stator, GEO.torusThin, goldFoilM, [0, 0, 0], { scale: 0.235 });
        gShip3.add(stator);
        this._statorRings.push({ grp: stator, dir: s * (rz < -1 ? -1.4 : 1.1) });
      }
    }
    const bridgeRail = addPart(gShip3, GEO.box, new THREE.MeshBasicMaterial({ color: 0xffd466 }), [0, 1.00, -0.45], { scale: [0.05, 0.025, 1.38] });
    this._plasmaRails.push(bridgeRail);

    // --- SHIP PROPULSION Mk.IV: Counter-rotating aft holo-field rings + quad-nozzle ion manifold ---
    const gShip4 = mkGrp('ship4');
    const aftRingM1 = holoRingMat(0x6ee7ff);
    const aftRingM2 = holoRingMat(0xf6c85f);
    const aftOuter = new THREE.Group();
    aftOuter.position.set(0, 0.54, -1.96);
    addPart(aftOuter, GEO.torusThin, aftRingM1, [0, 0, 0], { scale: 1.06 });
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      addPart(aftOuter, GEO.box, goldFoilM, [Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0], { scale: [0.10, 0.045, 0.06], rot: [0, 0, a] });
    }
    gShip4.add(aftOuter);
    const aftInner = new THREE.Group();
    aftInner.position.set(0, 0.54, -2.14);
    addPart(aftInner, GEO.torusThin, aftRingM2, [0, 0, 0], { scale: 0.74 });
    for (let k = 0; k < 3; k++) {
      const a = k * (Math.PI * 2 / 3);
      addPart(aftInner, GEO.box, chromeM, [Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0], { scale: [0.09, 0.036, 0.05], rot: [0, 0, a] });
    }
    gShip4.add(aftInner);
    this._aftHoloRings.push({ grp: aftOuter, dir: 1 }, { grp: aftInner, dir: -1.45 });
    // Quad-nozzle ion manifold arrayed symmetrically around aft drive bulkhead (Mk.IV)
    addPart(gShip4, GEO.cyl, titaniumM, [0, 0.52, -1.78], { scale: [0.36, 0.16, 0.30], rot: [Math.PI / 2, 0, 0] });
    for (const [qx, qy] of [[-0.26, 0.69], [0.26, 0.69], [-0.26, 0.35], [0.26, 0.35]]) {
      addPart(gShip4, GEO.cyl, chromeM, [qx, qy, -1.86], { scale: [0.088, 0.28, 0.088], rot: [Math.PI / 2, 0, 0] });
      addPart(gShip4, GEO.torus, goldFoilM, [qx, qy, -1.99], { scale: [0.094, 0.094, 0.52] });
      addPart(gShip4, GEO.cyl, glowM, [qx, qy, -2.01], { scale: [0.068, 0.02, 0.068], rot: [Math.PI / 2, 0, 0] });
    }
    for (const s of [-1, 1]) {
      addPart(gShip4, GEO.cyl, chromeM, [s * 0.18, 0.99, -0.52], { scale: [0.024, 1.48, 0.024], rot: [Math.PI / 2, 0, 0] });
      const cRail = addPart(gShip4, GEO.box, new THREE.MeshBasicMaterial({ color: 0x7ef2ff }), [s * 0.18, 1.02, -0.52], { scale: [0.018, 0.018, 1.38] });
      this._plasmaRails.push(cRail);
    }

    // --- SCIENCE / SCANNER Mk.II: Ventral telephoto barrel + deployable gold-foil deep-space sensor array fins ---
    const gSci2 = mkGrp('sci2');
    addPart(gSci2, GEO.box, titaniumM, [0, 0.21, 1.18], { scale: [0.18, 0.12, 0.26] });
    addPart(gSci2, GEO.cyl, chromeM, [0, 0.18, 1.56], { scale: [0.095, 0.64, 0.095], rot: [Math.PI / 2, 0, 0] });
    addPart(gSci2, GEO.torusThin, accM, [0, 0.18, 1.85], { scale: 0.108 });
    addPart(gSci2, GEO.disc, new THREE.MeshBasicMaterial({ color: 0x70f5ff }), [0, 0.18, 1.89], { scale: 0.082 });
    for (const s of [-1, 1]) {
      addPart(gSci2, GEO.box, chromeM, [s * 0.34, 0.44, 2.14], { scale: [0.032, 0.032, 0.62], rot: [0, s * 0.14, 0] });
      addPart(gSci2, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x52ff9b }), [s * 0.39, 0.44, 2.46], { scale: 0.034 });
      // Deployable gold-foil deep-space sensor array fins mounted along dorsal-aft pylons
      const finGrp = new THREE.Group();
      finGrp.position.set(s * 0.56, 0.88, -0.52);
      finGrp.rotation.set(0.08, -s * 0.26, -s * 0.46);
      addPart(finGrp, GEO.box, titaniumM, [s * 0.22, 0, 0], { scale: [0.44, 0.024, 0.05] });
      addPart(finGrp, GEO.box, goldFoilM, [s * 0.44, 0.01, -0.04], { scale: [0.62, 0.014, 0.30] });
      addPart(finGrp, GEO.box, chromeM, [s * 0.44, 0.018, -0.04], { scale: [0.64, 0.008, 0.024] });
      addPart(finGrp, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x6ef4ff }), [s * 0.76, 0.01, -0.04], { scale: 0.032 });
      gSci2.add(finGrp);
    }
    const bowArc = addPart(gSci2, GEO.torusThin, holoRingMat(0x52ff9b), [0, 0.48, 2.12], { scale: 0.36 });
    this.rings.push(bowArc);

    // --- SCIENCE / SCANNER Mk.III: Gold-foil ventral resonance dish + glowing cyan gravimetric ring dish ---
    const gSci3 = mkGrp('sci3');
    addPart(gSci3, GEO.cyl, titaniumM, [0, 0.17, 0.12], { scale: [0.06, 0.18, 0.06] });
    const dishGrp = new THREE.Group();
    dishGrp.position.set(0, 0.06, 0.12);
    addPart(dishGrp, GEO.sphere, goldFoilM, [0, 0, 0], { scale: [0.42, 0.10, 0.42] });
    addPart(dishGrp, GEO.torusThin, chromeM, [0, -0.02, 0], { scale: 0.43, rot: [Math.PI / 2, 0, 0] });
    addPart(dishGrp, GEO.cyl, chromeM, [0, -0.14, 0], { scale: [0.018, 0.24, 0.018] });
    addPart(dishGrp, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x6ee7ff }), [0, -0.26, 0], { scale: 0.048 });
    // Luminous cyan gravimetric ring dish encircling the resonance emitter (Mk.III–IV)
    const gravRing = new THREE.Group();
    gravRing.position.set(0, -0.06, 0);
    addPart(gravRing, GEO.torusThin, holoRingMat(0x52f2ff), [0, 0, 0], { scale: 0.58, rot: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 3; k++) {
      const a = k * (Math.PI * 2 / 3);
      addPart(gravRing, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0x7ef8ff }), [Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58], { scale: 0.036 });
    }
    dishGrp.add(gravRing);
    this._gravRing = gravRing;
    gSci3.add(dishGrp);
    this._sciDish = dishGrp;

    // --- SCIENCE / SCANNER Mk.IV: Wingtip interferometer pods + amplified gravimetric collector ring ---
    const gSci4 = mkGrp('sci4');
    addPart(gSci4, GEO.torusThin, holoRingMat(0x7ef8ff), [0, -0.02, 0.12], { scale: 0.78, rot: [Math.PI / 2, 0, 0] });
    const beamM = new THREE.MeshBasicMaterial({
      color: 0x66f4ff, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    for (const s of [1, -1]) {
      const wt = this.wingTipLocals[s > 0 ? 0 : 1];
      const px = wt.x * 0.88, py = wt.y + 0.08, pz = wt.z + 0.18;
      const pod = new THREE.Group();
      pod.position.set(px, py, pz);
      addPart(pod, GEO.cyl, titaniumM, [0, 0, 0], { scale: [0.068, 0.56, 0.068], rot: [Math.PI / 2, 0, 0] });
      addPart(pod, GEO.torusThin, goldFoilM, [0, 0, 0.24], { scale: 0.075 });
      addPart(pod, GEO.disc, new THREE.MeshBasicMaterial({ color: 0x7ef8ff }), [0, 0, 0.29], { scale: 0.052 });
      const beam = addPart(pod, GEO_INTERF_BEAM, beamM, [0, 0, 0.30], { scale: [1.0, 1.0, 2.8] });
      beam.visible = false;
      this._interfBeams.push(beam);
      gSci4.add(pod);
    }

    // Expanding golden-cyan D-Scan resonance sphere (for Science Hangar demo + D-Scan flash)
    this._demoScanMat = makeResonanceSphereMat();
    this._demoScanSphere = new THREE.Mesh(GEO_RESONANCE_SPHERE, this._demoScanMat);
    this._demoScanSphere.position.set(0, 0.58, 0.15);
    this._demoScanSphere.visible = false;
    B.add(this._demoScanSphere);

    // --- COMPANION DRONE Mk.II–IV: Miniature hovering wingman escort beside starboard wing ---
    const wg = new THREE.Group();
    wg.position.set(2.25, 1.15, 0.35);
    B.add(wg);
    this._wingmanGroup = wg;
    this.upgradeGroups.drone2 = wg;
    addPart(wg, GEO.dodeca, titaniumM, [0, 0, 0], { scale: 0.16 });
    addPart(wg, GEO.sphere, hullM, [0, 0.055, -0.01], { scale: [0.18, 0.11, 0.17] });
    addPart(wg, GEO.sphere, hullSoftM, [0, -0.055, -0.015], { scale: [0.15, 0.09, 0.15] });
    addPart(wg, GEO.cyl, titaniumM, [0, 0.005, 0.14], { scale: [0.075, 0.04, 0.075], rot: [Math.PI / 2, 0, 0] });
    this._wingmanEye = addPart(wg, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x58f2ff }), [0, 0.005, 0.16], { scale: [0.052, 0.052, 0.024] });
    const wThrust = navLight(0x55e8ff, 0.08);
    wThrust.position.set(0, -0.17, 0);
    wg.add(wThrust);
    const wBeamM = new THREE.MeshBasicMaterial({
      color: 0x5aeaff, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    this._wingmanBeam = addPart(wg, GEO_DRONE_CONE, wBeamM, [0, -0.12, 0.04], { scale: [0.75, 1.35, 0.75], rot: [0.22, 0, 0] });
    this._wingmanBeam.visible = false;
    // Mk.III wingman upgrade: counter-rotating gyro holo-ring + stabilizer fins
    const gDr3 = new THREE.Group();
    wg.add(gDr3);
    this.upgradeGroups.drone3 = gDr3;
    const drRingA = addPart(gDr3, GEO.torusThin, holoRingMat(0x58eeff), [0, 0, 0], { scale: 0.26, rot: [Math.PI / 2 - 0.24, 0, 0] });
    this._wingmanRings.push(drRingA);
    for (const s of [-1, 1]) addPart(gDr3, GEO.box, accM, [s * 0.21, 0, -0.03], { scale: [0.07, 0.022, 0.14], rot: [0, 0, s * 0.24] });
    // Mk.IV wingman upgrade: golden outer orbital relay halo + dual sensor pods
    const gDr4 = new THREE.Group();
    wg.add(gDr4);
    this.upgradeGroups.drone4 = gDr4;
    const drRingB = addPart(gDr4, GEO.torusThin, holoRingMat(0xf6c85f), [0, 0, 0], { scale: 0.34, rot: [Math.PI / 2 + 0.30, 0.22, 0] });
    this._wingmanRings.push(drRingB);
    addPart(gDr4, GEO.sphere, goldFoilM, [0, 0.14, 0], { scale: 0.038 });

    // 7. Retractable armored landing struts (surface touchdown)
    for (const [lx, lz] of [[-0.64, 0.72], [0.64, 0.72], [0, -1.02]]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.24, lz);
      addPart(leg, GEO.cyl, titaniumM, [0, -0.22, 0], { scale: [0.042, 0.44, 0.042] });
      addPart(leg, GEO.cyl, chromeM, [0, -0.34, 0], { scale: [0.028, 0.22, 0.028] });
      addPart(leg, GEO.cyl, slateM, [0, -0.44, 0], { scale: [0.17, 0.038, 0.17] });
      B.add(leg);
      this.legs.push(leg);
    }

    // 8. Shared additive Fresnel Bow Plasma Shock-Cone (visible during Stage 2 Overdrive / Oberth / Mk.III+ demo)
    this.bowShock = new THREE.Mesh(GEO_BOW_SHOCK, MAT_BOW_SHOCK);
    this.bowShock.position.set(0, 0.58, 1.92);
    this.bowShock.scale.set(1.12, 0.78, 1.35);
    this.bowShock.visible = false;
    B.add(this.bowShock);

    this.look = look;
    this.applyUpgradeVisuals(this._demoOverrides);
  }

  applyUpgradeVisuals(overrides = null) {
    this._demoOverrides = overrides || null;
    const g = this.upgradeGroups;
    if (!g) return;
    const tiers = getResolvedUpgradeTiers(overrides);
    const shipT = Math.max(tiers.ship, tiers.thrust, tiers.warp);
    const sciT = Math.max(tiers.science, tiers.scanner);
    const droneT = tiers.drone;
    this._activeShipTier = shipT;
    this._activeSciTier = sciT;
    this._activeDroneTier = droneT;
    if (g.ship2) g.ship2.visible = shipT >= 2;
    if (g.ship3) g.ship3.visible = shipT >= 3;
    if (g.ship4) g.ship4.visible = shipT >= 4;
    if (g.sci2) g.sci2.visible = sciT >= 2;
    if (g.sci3) g.sci3.visible = sciT >= 3;
    if (g.sci4) g.sci4.visible = sciT >= 4;
    if (g.drone2) {
      // In open space flight at Mk.IV, 09-space-gameplay's animated escort probe flies formation;
      // keep the attached frigate wingman clean for Hangar showcase & Mk.II–III!
      const hEl = typeof document !== 'undefined' ? document.getElementById('hangar') : null;
      const inHangarDemo = !!this._hangarDemo || !!(hEl && !hEl.classList.contains('hidden'));
      g.drone2.visible = (droneT >= 2 && (inHangarDemo || droneT < 4)) || overrides?.drone != null;
    }
    if (g.drone3) g.drone3.visible = droneT >= 3;
    if (g.drone4) g.drone4.visible = droneT >= 4;
  }

  setHangarDemo(pillar, tier = 2, dt = 0.016, t = 0) {
    const dtC = clamp(dt || 0.016, 0.001, 0.06);
    if (!pillar) {
      if (this._hangarDemo) {
        this._hangarDemo = null;
        this.applyUpgradeVisuals(null);
      }
      this._demoDriveBlend = damp(this._demoDriveBlend, 0, 7, dtC);
      if (this._demoScanSphere) this._demoScanSphere.visible = false;
      for (const b of this._interfBeams) b.visible = false;
      if (this._wingmanGroup) {
        this._wingmanGroup.position.lerp(this._wtBack.set(2.25, 1.15 + Math.sin(t * 2.2) * 0.06, 0.35), clamp(dtC * 6, 0, 1));
        this._wingmanGroup.rotation.set(0, Math.sin(t * 0.8) * 0.14, 0);
      }
      if (this._wingmanBeam) this._wingmanBeam.visible = false;
      return;
    }

    const effTier = clamp(Math.floor(tier || 2), 1, 4);
    const key = pillar === 'all' ? 'all' : (pillar === 'ship' || pillar === 'science' || pillar === 'drone' ? pillar : null);
    if (!this._hangarDemo || this._hangarDemo.pillar !== pillar || this._hangarDemo.tier !== effTier) {
      this._hangarDemo = { pillar, tier: effTier };
      this._demoPhase = 0;
      this.applyUpgradeVisuals(key ? { [key]: effTier } : null);
    }
    this._demoPhase += dtC;
    const isShip = pillar === 'ship' || pillar === 'all';
    const isSci = pillar === 'science' || pillar === 'all';
    const isDrone = pillar === 'drone' || pillar === 'all';

    // 1. Starship Propulsion live bench-test (plumes, vector vanes, plasma rails, bow shock-cone, aft holo rings)
    this._demoDriveBlend = damp(this._demoDriveBlend, isShip ? 1 : 0, 6.5, dtC);
    if (isShip) {
      const surge = 0.55 + 0.45 * Math.sin(t * 2.6);
      const thrLvl = effTier === 1 ? (0.45 + surge * 0.35) : (0.72 + surge * 0.52);
      const bstLvl = effTier >= 2 ? (0.55 + surge * 0.55) : 0;
      const odLvl = effTier >= 3 ? (0.52 + 0.48 * Math.sin(t * 3.1 - 0.5)) : 0;
      const flick = 0.94 + Math.sin(t * 52) * 0.05;
      const flameLen = (0.42 + thrLvl * 1.1 + bstLvl * 1.15 + odLvl * 0.55) * flick;
      if (this.plumeMat?.uniforms) {
        this.plumeMat.uniforms.uThrust.value = clamp(thrLvl, 0.15, 1.45);
        this.plumeMat.uniforms.uBoost.value = clamp(bstLvl, 0, 1.25);
        if (this.plumeMat.uniforms.uOverdrive) this.plumeMat.uniforms.uOverdrive.value = odLvl;
      }
      for (const f of this.flames) {
        f.visible = true;
        const bs = f.userData.baseScale || 1;
        const w = 0.90 + thrLvl * 0.24 + bstLvl * 0.22 + odLvl * 0.14;
        f.scale.set(w, w, Math.max(0.28, flameLen * bs));
        f.rotation.set(0, Math.sin(t * 3.2) * 0.08, 0);
      }
      for (const h of this.nozzleHalos) {
        h.visible = true;
        const r = h.userData.baseR || 0.2;
        h.scale.setScalar(r * (2.8 + thrLvl * 2.0 + bstLvl * 2.2));
        h.material.opacity = clamp(0.38 + bstLvl * 0.38, 0, 0.85);
      }
      // Flare Mk.II gold vector vanes smoothly
      const vaneOpen = effTier >= 2 ? (0.14 + surge * 0.34) : 0;
      for (const v of this._vectorVanes) v.rotation.y = lerp(v.rotation.y, vaneOpen, clamp(dtC * 10, 0, 1));
      // Pulse Mk.III plasma rails + enlarged Fresnel bow shock-cone
      for (const r of this._plasmaRails) {
        if (r.material?.color) r.material.color.setHex(effTier >= 3 ? (surge > 0.65 ? 0xffe074 : 0x72f4ff) : 0x45c8e8);
      }
      if (this.bowShock) {
        const showShock = effTier >= 3;
        this.bowShock.visible = showShock;
        if (showShock) {
          MAT_BOW_SHOCK.uniforms.uIntensity.value = 0.55 + 0.38 * surge;
          MAT_BOW_SHOCK.uniforms.uGold.value = effTier >= 4 ? (0.45 + 0.45 * surge) : 0.28;
          const bScale = effTier >= 3 ? 1.26 : 1.0;
          const ps = 1 + Math.sin(t * 24) * 0.03;
          this.bowShock.scale.set(1.12 * bScale * ps, 0.78 * bScale * ps, (1.35 + surge * 0.28) * bScale * ps);
        }
      }
      // Spin Mk.IV counter-rotating aft holo-field rings briskly
      const spinSpd = effTier >= 4 ? (2.8 + surge * 2.2) : 0.8;
      for (const hr of this._aftHoloRings) hr.grp.rotation.z += dtC * spinSpd * hr.dir;
      // Subtle zero-g lift off hangar struts during engine test
      this.shipBody.position.y = lerp(this.shipBody.position.y, 0.42 + Math.sin(t * 3.0) * 0.05, clamp(dtC * 6, 0, 1));
    }

    // 2. Science Array live bench-test (expanding D-Scan resonance sphere, dish tracking, interferometer beams)
    if (this._demoScanSphere && this._demoScanMat) {
      if (isSci) {
        const cyc = (this._demoPhase * 0.48) % 1;
        this._demoScanSphere.visible = true;
        const rad = 0.75 + cyc * (2.6 + effTier * 0.55);
        this._demoScanSphere.scale.setScalar(rad);
        this._demoScanMat.uniforms.uProgress.value = cyc;
        this._demoScanMat.uniforms.uAlpha.value = Math.sin(cyc * Math.PI) * (0.42 + effTier * 0.11);
        this.dscanPulse = Math.max(this.dscanPulse, 1.0 - cyc * 0.9);
      } else {
        this._demoScanSphere.visible = false;
      }
    }
    if (this._sciDish && isSci && effTier >= 3) {
      this._sciDish.rotation.y = Math.sin(t * 1.4) * 0.85;
      this._sciDish.rotation.x = 0.14 + Math.cos(t * 1.1) * 0.18;
    }
    for (let i = 0; i < this._interfBeams.length; i++) {
      const b = this._interfBeams[i];
      const showB = isSci && effTier >= 4;
      b.visible = showB;
      if (showB) {
        const s = i === 0 ? 1 : -1;
        b.rotation.y = -s * (0.28 + Math.sin(t * 2.1) * 0.18);
        b.rotation.x = Math.cos(t * 1.6) * 0.10;
        b.scale.set(1.0 + Math.sin(t * 18) * 0.12, 1.0, 2.6 + Math.sin(t * 3.0 + i) * 0.45);
      }
    }

    // 3. Companion Drone live bench-test (orbiting wingman + sweeping searchlight cone)
    if (this._wingmanGroup) {
      if (isDrone) {
        const ang = t * (1.25 + effTier * 0.18);
        const rx = 2.85, rz = 2.55;
        const nx = Math.cos(ang) * rx;
        const nz = Math.sin(ang) * rz;
        const ny = 1.82 + Math.sin(ang * 2.0) * 0.20;
        this._wingmanGroup.position.set(nx, ny, nz);
        this._wingmanGroup.rotation.set(0.12, -ang, Math.sin(ang) * 0.28);
        if (this._wingmanBeam) {
          this._wingmanBeam.visible = true;
          this._wingmanBeam.rotation.x = 0.25 + Math.sin(t * 2.6) * 0.22;
          this._wingmanBeam.material.opacity = 0.26 + 0.12 * Math.sin(t * 6.0);
        }
        for (let i = 0; i < this._wingmanRings.length; i++) {
          this._wingmanRings[i].rotation.z += dtC * (i === 0 ? 3.4 : -4.6);
        }
      } else {
        this._wingmanGroup.position.lerp(this._wtBack.set(2.25, 1.15 + Math.sin(t * 2.2) * 0.06, 0.35), clamp(dtC * 6, 0, 1));
        this._wingmanGroup.rotation.set(0, Math.sin(t * 0.8) * 0.14, 0);
        if (this._wingmanBeam) this._wingmanBeam.visible = false;
      }
    }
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

    // Optional iridescent cosmetic hull & prismatic plasma spectrum animation
    if (this._hullPrism && this._hullMat?.uniforms?.uRimColor) {
      this._hullMat.uniforms.uRimColor.value.setHSL((t * 0.12) % 1, 0.78, 0.68);
    }
    if (this._thrusterPrism && this.plumeMat?.uniforms?.uColor) {
      this._tmpColor.setHSL((t * 0.26) % 1, 0.88, 0.62);
      this.plumeMat.uniforms.uColor.value.copy(this._tmpColor);
      this._baseCoilColor.copy(this._tmpColor);
      MAT_WING_TRAIL.uniforms.uColor.value.copy(this._tmpColor);
    }

    const demoShipActive = !!(this._hangarDemo && (this._hangarDemo.pillar === 'ship' || this._hangarDemo.pillar === 'all'));
    const effLanded = landed && !demoShipActive;
    const legTarget = effLanded ? 1 : 0.01;
    for (const leg of this.legs) {
      leg.scale.y = lerp(leg.scale.y, legTarget, kLeg);
      leg.visible = leg.scale.y > 0.05;
    }
    const driveGoal = effLanded ? 0 : clamp(Math.max(activeThrust * 1.08, thrust), 0.06, 1.35);
    this._smoothThrust = lerp(this._smoothThrust ?? driveGoal, driveGoal, kThr);
    this._smoothBoost = lerp(this._smoothBoost ?? 0, boost ? 1 : 0, kThr);
    this._smoothOverdrive = lerp(this._smoothOverdrive ?? 0, effLanded ? 0 : clamp(overdrive || 0, 0, 1), kThr);
    this._smoothOberth = lerp(this._smoothOberth ?? 0, effLanded ? 0 : clamp(oberth || 0, 0, 1), kThr);
    const thr = this._smoothThrust;
    const bst = this._smoothBoost;
    const od = this._smoothOverdrive;
    const ob = this._smoothOberth;
    const goldDrive = Math.max(od, ob);
    const rmShip = !!(typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion)
      || !!(typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.());

    // Subtle inertial pitch-up nose-lift when punching throttle + crisp banking response
    const accelPitch = effLanded ? 0 : clamp(-activeThrust * 0.045 - bst * 0.04 - goldDrive * 0.02, -0.10, 0.04);
    this.shipBody.rotation.z = lerp(this.shipBody.rotation.z, bank, kRot);
    this.shipBody.rotation.x = lerp(this.shipBody.rotation.x, pitch + accelPitch, kRot);
    // Subtle micro-drift in zero-g; taut subtle engine vibration on boost; razor steady in warp
    const jitter = (!effLanded && bst > 0.08 && !rmShip) ? Math.sin(t * 92) * (0.011 + goldDrive * 0.006) * bst : 0;
    if (!demoShipActive) {
      this.shipBody.position.y = effLanded ? 0.3 : (Math.sin(t * 2.1) * (warp > 0.2 ? 0.015 : 0.05) + jitter);
    }
    this.shipBody.position.x = (!effLanded && bst > 0.08 && !rmShip) ? Math.cos(t * 78) * (0.008 + goldDrive * 0.004) * bst : 0;

    if (!demoShipActive) {
      if (this.plumeMat?.uniforms) {
        this.plumeMat.uniforms.uThrust.value = clamp(thr + warp * 0.75, 0.05, 1.45);
        this.plumeMat.uniforms.uBoost.value = clamp(bst + warp * 0.6, 0, 1.25);
        if (this.plumeMat.uniforms.uOverdrive) this.plumeMat.uniforms.uOverdrive.value = goldDrive;
      }

      const flick = 0.94 + Math.sin(t * 48) * 0.04 + Math.cos(t * 83) * 0.02;
      const baseFlameLen = effLanded
        ? 0.001
        : (0.30 + thr * 1.46 + bst * 1.75 * power + goldDrive * 0.65 * power + warp * 3.1) * flick;
      const turnDiff = clamp((yawVel || 0) * 0.16 - bank * 0.45, -0.28, 0.28);
      const gimbalYaw = clamp(-bank * 0.28, -0.18, 0.18);
      const gimbalPitch = clamp(-pitch * 0.22, -0.14, 0.14);
      for (const f of this.flames) {
        f.visible = !effLanded;
        const bs = f.userData.baseScale || 1;
        const side = f.userData.side || 0;
        const diffMul = 1.0 + side * turnDiff;
        const w = (0.82 + thr * 0.22 + bst * 0.28 * power + goldDrive * 0.14 + warp * 0.40) * (0.94 + side * turnDiff * 0.35);
        f.scale.set(w, w, Math.max(0.18, baseFlameLen * bs * diffMul));
        f.rotation.set(gimbalPitch, gimbalYaw, 0);
      }
      if (this.nozzleHalos) {
        for (const h of this.nozzleHalos) {
          h.visible = !effLanded;
          const side = h.userData.side || 0;
          const r = h.userData.baseR || 0.2;
          const dm = 1.0 + side * turnDiff * 0.6;
          const sc = r * (2.2 + thr * 2.3 + bst * 2.2 + goldDrive * 1.3 + warp * 2.4) * dm * (0.95 + Math.sin(t * 54 + side) * 0.05);
          h.scale.setScalar(sc);
          h.material.opacity = clamp((0.20 + thr * 0.32 + bst * 0.22 + goldDrive * 0.14 + warp * 0.24) * dm, 0, 0.82);
        }
      }

      // Articulated Mk.II vector vanes flare smoothly with throttle & boost
      const vaneGoal = effLanded ? 0 : (0.04 + thr * 0.12 + bst * 0.24 + goldDrive * 0.14);
      for (const v of this._vectorVanes) v.rotation.y = lerp(v.rotation.y, vaneGoal, kThr);

      // Mk.III plasma stator rings + Mk.IV counter-rotating aft holo-field rings
      const aftSpin = effLanded ? 0.35 : (0.9 + thr * 1.4 + bst * 2.6 + warp * 4.5);
      for (const hr of this._aftHoloRings) hr.grp.rotation.z += dtClamped * aftSpin * hr.dir;
      for (const sr of this._statorRings) sr.grp.rotation.z += dtClamped * (0.7 + thr * 1.6 + bst * 2.2) * sr.dir;

      // Bow Plasma Shock-Cone (enlarged when Mk.III+ ship propulsion installed)
      if (this.bowShock) {
        const shockDrive = effLanded ? 0 : Math.max(od, ob * 0.9);
        this.bowShock.visible = shockDrive > 0.05;
        if (this.bowShock.visible) {
          const tierBoost = (this._activeShipTier || 1) >= 3 ? 1.24 : 1.0;
          MAT_BOW_SHOCK.uniforms.uIntensity.value = shockDrive * (rmShip ? 0.45 : 0.92);
          MAT_BOW_SHOCK.uniforms.uGold.value = clamp(od * 0.65 + ob * 0.95, 0, 1);
          const pulseS = (1.0 + Math.sin(t * 28) * 0.03 * shockDrive) * tierBoost;
          this.bowShock.scale.set(1.12 * pulseS, 0.78 * pulseS, (1.28 + shockDrive * 0.30) * pulseS);
        }
      }
    }

    // Idle wingman escort hover (when drone Mk.II+ owned and not overridden by Hangar drone orbit demo)
    if (this._wingmanGroup && this._wingmanGroup.visible && (!this._hangarDemo || (this._hangarDemo.pillar !== 'drone' && this._hangarDemo.pillar !== 'all'))) {
      this._wingmanGroup.position.set(2.25 + Math.sin(t * 1.1) * 0.08, 1.15 + Math.sin(t * 2.3) * 0.07, 0.35 + Math.cos(t * 1.3) * 0.08);
      this._wingmanGroup.rotation.set(0, Math.sin(t * 0.9) * 0.14, 0);
      for (let i = 0; i < this._wingmanRings.length; i++) {
        this._wingmanRings[i].rotation.z += dtClamped * (i === 0 ? 1.4 : -2.1);
      }
    }

    // Pre-allocated 20-segment Wingtip Ion Trail Ribbons (ZERO allocations per frame; hidden when idle!)
    const trailWant = !effLanded && !demoShipActive && warp < 0.25 && (Math.abs(bank) > 0.16 || bst > 0.08 || goldDrive > 0.05 || !!drifting);
    this._trailAlpha = lerp(this._trailAlpha || 0, trailWant ? 1 : 0, kThr);
    const showTrails = this._trailAlpha > 0.015 && !effLanded && this.root.visible;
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

    const pulse = effLanded ? 0.22 : 0.48 + thr * 0.42 + bst * 0.58 + goldDrive * 0.55 + warp * 1.1;
    for (const r of this.rings) {
      if (r.material.uniforms) r.material.uniforms.uAlpha.value = pulse;
    }
    const coilGold = effLanded ? 0 : clamp((goldDrive - 0.1) / 0.75, 0, 1);
    const coilAlpha = effLanded ? 0.18 : 0.40 + thr * 0.30 + warp * 1.65 + bst * 0.52 + goldDrive * 0.65;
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
    if (this._sciDish && (!this._hangarDemo || (this._hangarDemo.pillar !== 'science' && this._hangarDemo.pillar !== 'all'))) {
      this._sciDish.rotation.y = Math.sin(t * 0.5) * 0.25;
      this._sciDish.rotation.x = 0.08;
    }
    if (this._gravRing) {
      this._gravRing.rotation.y += dtClamped * 1.25;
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

// ============================================================================
// Hover-Rover Mk.II–IV Hardware Attachments & Global applyUpgradeVisuals(mesh, tiers)
// Zero-leak shared-GEO modular bolt-ons:
//   - Mk.II+ : Twin side magnetic hover-stabilizer pods
//   - Mk.III+: Mast-mounted seismic laser turret
//   - Mk.IV  : Pressurized rear geological cargo core canister
// ============================================================================
function attachRoverUpgradeHardware(roverTarget, tiersOverride = null) {
  if (!roverTarget) return null;
  const model = roverTarget.model && roverTarget.model.body ? roverTarget.model : roverTarget;
  const body = model.body || (model.isObject3D ? model : null);
  if (!body || typeof body.add !== 'function') return null;

  let rig = body.userData._v12RoverUpgrades;
  if (!rig) {
    const titaniumM = sciFiMat(0x1b2436, { roughness: 0.34, metalness: 0.84, rimColor: 0x6ea8d8, rimStrength: 0.28, env: 0.5 });
    const chromeM = sciFiMat(0xbac8dc, { roughness: 0.16, metalness: 0.92, env: 0.82 });
    const goldM = sciFiMat(0xe6b446, { roughness: 0.18, metalness: 0.92, emissive: 0x4c3208, emissiveIntensity: 0.20, env: 0.86 });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x5ef2ff });
    const coreGlow = new THREE.MeshBasicMaterial({ color: 0x5ae6a8 });
    const laserGlow = new THREE.MeshBasicMaterial({ color: 0xffb84d });

    // Mk.II+: Twin side magnetic hover-stabilizer pods
    const stab2 = new THREE.Group();
    stab2.name = 'roverStab2';
    for (const sx of [-1, 1]) {
      const px = sx * 1.28, py = 0.56, pz = 0.04;
      addPart(stab2, GEO.box, chromeM, [sx * 0.98, py + 0.02, pz], { scale: [0.42, 0.075, 0.18], rot: [0, 0, -sx * 0.12] });
      addPart(stab2, GEO.cyl, titaniumM, [px, py, pz], { scale: [0.16, 0.96, 0.16], rot: [Math.PI / 2, 0, 0] });
      addPart(stab2, GEO.sphere, goldM, [px, py, pz + 0.48], { scale: [0.15, 0.14, 0.24] });
      addPart(stab2, GEO.torusThin, holoRingMat(0x5ef2ff), [px, py - 0.16, pz], { scale: 0.24, rot: [Math.PI / 2, 0, 0] });
      addPart(stab2, GEO.box, cyanGlow, [px + sx * 0.15, py, pz], { scale: [0.024, 0.042, 0.72] });
    }
    body.add(stab2);

    // Mk.III+: Mast-mounted seismic laser turret
    const turret3 = new THREE.Group();
    turret3.name = 'roverTurret3';
    addPart(turret3, GEO.cyl, titaniumM, [-0.42, 1.24, -0.74], { scale: [0.055, 0.48, 0.055] });
    const head = new THREE.Group();
    head.position.set(-0.42, 1.54, -0.74);
    addPart(head, GEO.box, titaniumM, [0, 0, 0], { scale: [0.24, 0.16, 0.28] });
    addPart(head, GEO.cyl, chromeM, [0, 0.01, 0.24], { scale: [0.042, 0.34, 0.042], rot: [Math.PI / 2, 0, 0] });
    addPart(head, GEO.torusThin, goldM, [0, 0.01, 0.36], { scale: 0.058 });
    addPart(head, GEO.sphereLo, laserGlow, [0, 0.01, 0.42], { scale: 0.046 });
    addPart(head, GEO.torusThin, holoRingMat(0x5ef2ff), [0, 0.11, -0.02], { scale: 0.14, rot: [Math.PI / 2, 0, 0] });
    turret3.add(head);
    body.add(turret3);

    // Mk.IV: Pressurized rear geological cargo core canister
    const core4 = new THREE.Group();
    core4.name = 'roverCore4';
    const cx = 0, cy = 1.24, cz = -1.16;
    addPart(core4, GEO.box, titaniumM, [cx, cy - 0.12, cz], { scale: [0.96, 0.08, 0.30] });
    addPart(core4, GEO.cyl, coreGlow, [cx, cy + 0.02, cz], { scale: [0.12, 0.76, 0.12], rot: [0, 0, Math.PI / 2] });
    for (const ex of [-0.40, 0.40]) {
      addPart(core4, GEO.cyl, chromeM, [ex, cy + 0.02, cz], { scale: [0.165, 0.10, 0.165], rot: [0, 0, Math.PI / 2] });
    }
    for (const rx of [-0.20, 0, 0.20]) {
      addPart(core4, GEO.torusThin, goldM, [rx, cy + 0.02, cz], { scale: 0.155, rot: [0, Math.PI / 2, 0] });
    }
    body.add(core4);

    rig = { stab2, turret3, core4, turretHead: head };
    body.userData._v12RoverUpgrades = rig;
    body.userData.modelKind = 'rover';
    if (model.root) {
      model.root.userData.upgradeModel = model;
      model.root.userData.modelKind = 'rover';
    }
    // Keep existing rover.applyUpgrades() automatically synced with our v12 attachments
    if (typeof model.applyUpgrades === 'function' && !model._v12UpgradesHooked) {
      model._v12UpgradesHooked = true;
      const _origApply = model.applyUpgrades.bind(model);
      model.applyUpgrades = function(overrideTier = null) {
        const tLvl = _origApply(overrideTier);
        rig.stab2.visible = tLvl >= 2;
        rig.turret3.visible = tLvl >= 3;
        rig.core4.visible = tLvl >= 4;
        return tLvl;
      };
    }
  }

  const tiers = getResolvedUpgradeTiers(tiersOverride);
  const rTier = tiers.rover;
  rig.stab2.visible = rTier >= 2;
  rig.turret3.visible = rTier >= 3;
  rig.core4.visible = rTier >= 4;
  return rig;
}

// Unified zero-leak upgrade visual refresh helper for Ships, Rovers & Astronauts
function applyUpgradeVisuals(mesh, tiers = null) {
  if (!mesh) return false;
  const resolved = getResolvedUpgradeTiers(tiers);
  const target = (mesh.userData && mesh.userData.upgradeModel) ? mesh.userData.upgradeModel : mesh;

  // 1. SpaceshipModel or AstronautModel instance
  if (typeof target.applyUpgradeVisuals === 'function' && target !== window) {
    target.applyUpgradeVisuals(resolved);
    return true;
  }
  // 2. Hangar Rover preview wrapper ({ model, applyUpgrades }) or buildHoverRover model ({ body, applyUpgrades })
  if (target.model && target.model.body) {
    attachRoverUpgradeHardware(target.model, resolved);
    if (typeof target.applyUpgrades === 'function') target.applyUpgrades(resolved.rover);
    return true;
  }
  if (target.body && (target.mk2Group || target.pods || target.userData?.modelKind === 'rover')) {
    attachRoverUpgradeHardware(target, resolved);
    if (typeof target.applyUpgrades === 'function') target.applyUpgrades(resolved.rover);
    return true;
  }
  if (target.userData && (target.userData._v12RoverUpgrades || target.userData.modelKind === 'rover')) {
    attachRoverUpgradeHardware(target, resolved);
    return true;
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.applyUpgradeVisuals = applyUpgradeVisuals;
  window.attachRoverUpgradeHardware = attachRoverUpgradeHardware;
  window.getResolvedUpgradeTiers = getResolvedUpgradeTiers;
  // Safe post-boot sync for Hangar Rover preview without ever referencing G (zero TDZ risk)
  Promise.resolve().then(() => {
    try {
      if (window.__hangarRover) applyUpgradeVisuals(window.__hangarRover);
    } catch {}
  });
}
