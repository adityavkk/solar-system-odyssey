// ============================================================================
// 02f-astronaut-v5.js — Articulated EVA Astronaut v5, Procedural Suit PBR &
// Sky-Reflecting Visor Shaders, CompanionDrone, and Instanced FootprintTrail
// ============================================================================

const TEX_SUIT_WEAVE = (() => {
  const tex = makeCanvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#e3e7ee'; c.fillRect(0, 0, w, h);
    for (const [x, y, d] of [[0, 0, 4], [128, 0, -4], [0, 128, -3], [128, 128, 5]]) { c.fillStyle = d > 0 ? `rgba(255,255,255,${d * 0.012})` : `rgba(25,35,55,${-d * 0.012})`; c.fillRect(x, y, 128, 128); }
    for (let i = 0; i < w; i += 2) { c.fillStyle = i & 2 ? 'rgba(255,255,255,0.14)' : 'rgba(40,52,72,0.065)'; c.fillRect(i, 0, 1, h); c.fillStyle = i & 2 ? 'rgba(40,52,72,0.055)' : 'rgba(255,255,255,0.12)'; c.fillRect(0, i, w, 1); }
    c.strokeStyle = 'rgba(52,66,90,0.13)'; c.lineWidth = 1; c.beginPath();
    for (let i = 0; i < w; i += 16) { c.moveTo(i + 0.5, 0); c.lineTo(i + 0.5, h); c.moveTo(0, i + 0.5); c.lineTo(w, i + 0.5); }
    c.stroke(); c.strokeStyle = 'rgba(70,88,118,0.09)';
    const r = 8, dy = r * Math.sqrt(3);
    for (let col = -1; col < w / 12 + 2; col++) for (let row = -1; row < h / dy + 2; row++) {
      const cx = col * 12, cy = row * dy + (col & 1 ? dy * 0.5 : 0); c.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; k ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx + r, cy); }
      c.closePath(); c.stroke();
    }
    const ln = (p, hz) => { c.beginPath(); hz ? (c.moveTo(0, p), c.lineTo(w, p)) : (c.moveTo(p, 0), c.lineTo(p, h)); c.stroke(); };
    for (const [p, hz] of [[128, 1], [128, 0], [2, 1], [2, 0]]) {
      c.strokeStyle = 'rgba(30,40,58,0.28)'; c.lineWidth = 2; c.setLineDash([]); ln(p, hz);
      c.strokeStyle = 'rgba(255,255,255,0.36)'; c.lineWidth = 1; c.setLineDash([4, 3]); ln(p - 3.5, hz); ln(p + 3.5, hz);
    }
    c.setLineDash([]);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return markShared(tex);
})();
const TEX_MISSION_PATCH = markShared(makeCanvasTex(64, 64, (c, w, h) => {
  c.fillStyle = '#122240'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffcf54'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
  c.strokeStyle = '#55e2ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(32, 34, 22, 9, -0.35, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ff6b4a'; c.beginPath(); c.arc(32, 32, 10, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(46, 18, 3, 0, Math.PI * 2); c.fill();
}));
const TEX_BOOT_TREAD = markShared(makeCanvasTex(64, 96, (c, w, h) => {
  const sole = () => { c.beginPath(); c.moveTo(15, 16); c.quadraticCurveTo(32, 4, 49, 16); c.lineTo(54, 66); c.quadraticCurveTo(54, 90, 32, 91); c.quadraticCurveTo(10, 90, 10, 66); c.closePath(); };
  c.clearRect(0, 0, w, h); c.save(); sole(); c.clip(); c.fillStyle = 'rgba(255,255,255,0.72)'; c.fillRect(0, 0, w, h);
  for (let y = 10; y < 86; y += 9) { c.fillStyle = 'rgba(16,16,16,0.98)'; c.fillRect(7, y, w - 14, 5.5); c.fillStyle = 'rgba(238,238,238,0.68)'; c.fillRect(7, y + 5.5, w - 14, 1.8); }
  c.fillStyle = 'rgba(210,210,210,0.68)'; c.fillRect(28, 26, 8, 44); c.restore();
  c.strokeStyle = 'rgba(235,235,235,0.82)'; c.lineWidth = 3.5; sole(); c.stroke();
}));

const GEO_VOL_BEAM = (() => { const g = new THREE.CylinderGeometry(0.46, 0.032, 1, 16, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); return markShared(g); })();
const GEO_HEADLAMP_POOL = (() => { const g = new THREE.PlaneGeometry(3.6, 4.6); g.rotateX(-Math.PI / 2); return markShared(g); })();
const GEO_DRILL_BIT = (() => { const g = new THREE.CylinderGeometry(0.008, 0.032, 0.2, 8); g.rotateX(Math.PI / 2); return markShared(g); })();
const GEO_HOSE_ARC = markShared(new THREE.TorusGeometry(0.185, 0.017, 8, 18, Math.PI * 0.92));
const GEO_BROW_SHIELD = markShared(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42));

// Procedural Suit PBR Fabric GLSL Shader (ripstop weave + bellows bump + regolith dust)
function suitFabricMat(baseColor, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(baseColor) }, uDustCol: opts.dustColRef || { value: new THREE.Color(opts.dustColor ?? 0x8d7b6b) },
      uDustAmt: opts.dustAmtRef || { value: opts.dustAmt ?? 0 }, uBaseY: opts.baseYRef || { value: 0 }, uDustBias: { value: opts.dustBias ?? 0 },
      uTex: { value: TEX_SUIT_WEAVE }, uTexScale: { value: opts.texScale ?? 2.4 }, uRib: { value: opts.rib ?? 0 },
      uRoughness: { value: opts.roughness ?? 0.62 }, uMetalness: { value: opts.metalness ?? 0.06 },
      uRimColor: { value: new THREE.Color(opts.rimColor ?? 0x9cd8ff) }, uRimStrength: { value: opts.rimStrength ?? 0.28 },
      uLightDir: GLOBAL_LIGHT_DIR, uSkyCol: GLOBAL_SKY_COL, uGroundCol: GLOBAL_GROUND_COL
    },
    vertexShader: `varying vec3 vNormalW, vWorldPos, vObjPos; varying vec2 vUv; void main() { vUv = uv; vObjPos = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; vNormalW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor, uDustCol, uRimColor, uLightDir, uSkyCol, uGroundCol; uniform float uDustAmt, uBaseY, uDustBias, uTexScale, uRib, uRoughness, uMetalness, uRimStrength; uniform sampler2D uTex; varying vec3 vNormalW, vWorldPos, vObjPos; varying vec2 vUv;
      void main() {
        vec3 tex = texture2D(uTex, vUv * uTexScale).rgb; float weave = dot(tex, vec3(0.3333)), ribAO = 1.0; vec3 N = normalize(vNormalW);
        if (uRib > 0.01) { float ph = vObjPos.y * 22.0; N = normalize(N + vec3(0.0, cos(ph) * 0.44 * uRib, 0.0)); ribAO = mix(1.0, 0.64 + 0.36 * sin(ph), uRib); }
        float hMask = 1.0 - smoothstep(0.0, 0.78, vWorldPos.y - uBaseY), mottle = 0.5 + 0.5 * sin(vObjPos.x * 19.0 + vObjPos.z * 17.0) * cos(vObjPos.y * 23.0);
        float dust = clamp(uDustAmt * max(hMask * 0.96, uDustBias * 0.72) * (0.58 + 0.44 * mottle + (1.0 - weave) * 0.35 + max(N.y, 0.0) * 0.16), 0.0, 0.88);
        vec3 alb = mix(uColor * mix(vec3(1.0), tex * 1.11, 0.72), uDustCol * (0.86 + 0.24 * weave), dust) * ribAO;
        float rough = clamp(mix(uRoughness + (1.0 - weave) * 0.16, 0.95, dust), 0.08, 0.98);
        vec3 V = normalize(cameraPosition - vWorldPos), L = normalize(uLightDir), H = normalize(L + V), R = reflect(-V, N);
        float ndl = max(dot(N, L), 0.0), wrap = max((dot(N, L) + 0.38) / 1.38, 0.0), fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.9);
        vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * 0.58, specCol = mix(vec3(1.0, 0.98, 0.95), alb, uMetalness);
        float spec = pow(max(dot(N, H), 0.0), mix(88.0, 9.0, rough)) * mix(0.22, 0.88, 1.0 - rough);
        vec3 envC = mix(uGroundCol * 0.4, uSkyCol * 1.12, smoothstep(-0.2, 0.4, R.y));
        vec3 col = alb * (hemi + wrap * 0.94) + specCol * spec * (0.35 + 0.65 * ndl) + uRimColor * fres * uRimStrength * (1.0 - dust * 0.65);
        gl_FragColor = vec4(mix(col, envC, max(0.0, 0.42 - rough) * 0.55 * (0.3 + 0.7 * fres)), 1.0);
      }`
  });
}

// Live Sky-Reflecting Visor GLSL Shader (chrome/gold + sun glint + HUD + clearVisor)
function visorShaderMat(tintColor, opts = {}) {
  const clear = !!opts.clearVisor;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: !clear,
    uniforms: { uColor: { value: new THREE.Color(tintColor) }, uClear: { value: clear ? 1 : 0 }, uHudGlow: { value: opts.hudGlow ?? 1 }, uTime: GLOBAL_TIME, uLightDir: GLOBAL_LIGHT_DIR, uSkyCol: GLOBAL_SKY_COL, uGroundCol: GLOBAL_GROUND_COL },
    vertexShader: `varying vec3 vNormalW, vWorldPos, vLocalPos; void main() { vLocalPos = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; vNormalW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor, uLightDir, uSkyCol, uGroundCol; uniform float uClear, uHudGlow, uTime; varying vec3 vNormalW, vWorldPos, vLocalPos;
      void main() {
        vec3 N = normalize(vNormalW), V = normalize(cameraPosition - vWorldPos), L = normalize(uLightDir), R = reflect(-V, N);
        float ndv = clamp(dot(N, V), 0.0, 1.0), fres = pow(1.0 - ndv, 2.6), rdl = clamp(dot(R, L), 0.0, 1.0);
        float hy = (R.y + 0.03) * 10.5, ay = (R.y - 0.34) * 14.0;
        vec3 env = mix(uGroundCol * 0.42, uSkyCol * mix(1.22, 0.45, smoothstep(0.32, 0.96, R.y)), smoothstep(-0.22, 0.28, R.y));
        env += mix(uSkyCol, vec3(1.0, 0.92, 0.78), 0.62) * exp(-hy * hy) * 0.72 + vec3(0.85, 0.94, 1.0) * exp(-ay * ay) * 0.24;
        vec3 sun = vec3(1.9, 1.75, 1.45) * (smoothstep(0.992, 0.999, rdl) * 1.45 + pow(rdl, 52.0) * 0.85);
        vec3 mirror = mix(uColor * (0.28 + 0.95 * env), env * mix(vec3(1.0), uColor, 0.44), 0.3 + 0.7 * fres) + sun + vec3(0.9, 0.96, 1.0) * pow(1.0 - ndv, 4.2) * 0.42;
        float front = smoothstep(0.28, 0.75, vLocalPos.z), pulse = 0.7 + 0.3 * sin(uTime * 3.4); vec2 p = vLocalPos.xy;
        float dots = (1.0 - smoothstep(0.008, 0.034, length(p - vec2(0.42, 0.24)))) + (1.0 - smoothstep(0.006, 0.026, length(p - vec2(0.49, 0.17)))) * pulse + (1.0 - smoothstep(0.006, 0.026, length(p - vec2(-0.44, 0.22)))) * (1.3 - pulse * 0.4);
        float hudArc = (1.0 - smoothstep(0.002, 0.014, abs(length(p) - 0.36))) * smoothstep(0.22, 0.34, abs(p.x)) * (1.0 - smoothstep(0.14, 0.24, abs(p.y)));
        gl_FragColor = vec4(mirror + vec3(0.32, 0.95, 1.0) * (dots + hudArc * 0.45) * front * uHudGlow * mix(0.42, 0.75, uClear), clamp(mix(0.98, 0.20 + fres * 0.56, uClear), 0.0, 1.0));
      }`
  });
}

function volBeamMat(color, intensity = 0.4) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity } },
    vertexShader: `varying vec3 vN, vW; varying float vAlong; void main() { vAlong = clamp(position.z, 0.0, 1.0); vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uIntensity; varying vec3 vN, vW; varying float vAlong; void main() { float a = pow(clamp(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0), 1.65) * pow(clamp(1.0 - vAlong, 0.0, 1.0), 2.0) * smoothstep(0.0, 0.07, vAlong) * uIntensity; gl_FragColor = vec4(uColor * a * 1.45, a); }`
  });
}

function headlampPoolMat(color, intensity = 0.28) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uColor: { value: new THREE.Color(color) }, uHeadlamp: { value: intensity }, uAirFade: { value: 1.0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uHeadlamp, uAirFade; varying vec2 vUv;
      void main() {
        // After rotateX(-PI/2), vUv.y = 1 near boots (-Z) and 0 far ahead (+Z); remap f in [0..1] forward.
        float f = 1.0 - vUv.y;
        float halfW = mix(0.24, 0.50, smoothstep(0.0, 0.9, f));
        float dx = (vUv.x - 0.5) / halfW;
        float tL = (vUv.x - 0.42) / (halfW * 0.52);
        float tR = (vUv.x - 0.58) / (halfW * 0.52);
        float twin = 0.55 * exp(-tL * tL) + 0.55 * exp(-tR * tR);
        float wide = exp(-dx * dx * 2.25);
        float edgeX = 1.0 - smoothstep(0.62, 1.0, abs(dx));
        float along = smoothstep(0.0, 0.24, f) * pow(clamp(1.0 - f, 0.0, 1.0), 1.35);
        float boost = uHeadlamp > 0.6 ? 1.0 + (uHeadlamp - 0.6) * 0.85 : 1.0;
        float k = smoothstep(0.18, 1.25, uHeadlamp) * 0.34 * boost * uAirFade;
        float a = clamp((wide * 0.65 + twin * 0.55) * edgeX * along * k, 0.0, 0.68);
        if (a < 0.004) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.94), clamp(twin * along * 0.6, 0.0, 0.5));
        gl_FragColor = vec4(col * a * 1.45, a);
      }`
  });
}

// Holographic EVA Glider Wing Membrane & Plasma Dash Aura Shaders (Mk.III / Mk.IV EVA)
const GEO_GLIDER_PANEL = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.14); s.lineTo(0.84, 0.24); s.lineTo(0.96, 0.04); s.lineTo(0.66, -0.22); s.lineTo(0.14, -0.18); s.lineTo(0, -0.06); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -0.004);
  return markShared(g);
})();
function holoWingMat(color = 0x5aeaff) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: GLOBAL_TIME, uAlpha: { value: 0.72 } },
    vertexShader: `varying vec2 vP; varying vec3 vN, vW; void main() { vP = position.xy; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime, uAlpha; varying vec2 vP; varying vec3 vN, vW;
      void main() {
        if (uAlpha <= 0.004) discard;
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 1.5);
        float rib = 0.55 + 0.45 * sin(vP.x * 36.0 - uTime * 7.5);
        float edge = smoothstep(0.55, 0.96, vP.x) * 0.65 + (1.0 - smoothstep(0.0, 0.14, vP.x)) * 0.45;
        vec3 col = mix(uColor, vec3(1.0, 0.86, 0.45), clamp(edge * 0.75, 0.0, 0.85));
        float a = clamp((0.28 + fres * 0.62 + pow(rib, 4.0) * 0.28 + edge * 0.45) * uAlpha, 0.0, 0.92);
        gl_FragColor = vec4(col * a * 1.28, a);
      }`
  });
}
function plasmaAuraMat(color = 0x62f2ff) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: GLOBAL_TIME, uAlpha: { value: 0.0 } },
    vertexShader: `varying vec3 vN, vW, vL; void main() { vL = position; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime, uAlpha; varying vec3 vN, vW, vL;
      void main() {
        if (uAlpha <= 0.004) discard;
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 2.1);
        float flow = 0.58 + 0.42 * sin(vL.y * 22.0 - uTime * 11.0);
        vec3 col = mix(uColor, vec3(1.0, 0.88, 0.52), fres * 0.42);
        float a = clamp(fres * flow * uAlpha, 0.0, 0.85);
        if (a <= 0.004) discard;
        gl_FragColor = vec4(col * a * 1.35, a);
      }`
  });
}

// Multi-Joint Articulated EVA Astronaut (~1.85 units tall, soles at y = 0.000)
class AstronautModel {
  constructor(look) {
    this.root = new THREE.Group(); this.bodyPivot = new THREE.Group(); this.root.add(this.bodyPivot);
    this.userData = this.root.userData;
    this.root.userData.upgradeModel = this;
    this.bodyPivot.userData.upgradeModel = this;
    this.root.userData.modelKind = 'astronaut';
    this.parts = {}; this._tools = {}; this._beams = []; this._lamps = []; this._rcsPuffs = [];
    this._groundPool = null; this._groundPoolMat = null; this._airFade = 1;
    this._dustCol = { value: new THREE.Color(0x8d7b6b) }; this._dustAmt = { value: 0 }; this._baseY = { value: 0 };
    this._headlamp = 0.28; this._toolId = 'scan';
    this._lastSaveClear = (typeof SAVE !== 'undefined' && SAVE) ? SAVE.clearVisor : undefined;
    this._clearVisorExplicit = false;
    this._clearVisor = (look && look.clearVisor !== undefined) ? !!look.clearVisor : !!this._lastSaveClear;
    this._footDeltaY = 0; this._gaitStyle = 'medG'; this._blinkT = 3.2;
    this._ikL = { hip: 0, knee: 0.06 }; this._ikR = { hip: 0, knee: 0.06 };
    this.upgradeGroups = {}; this._bootShockRings = []; this._quantumTrims = [];
    this._gliderL = null; this._gliderR = null; this._gliderMat = null; this._wingDeploy = 0;
    this._hasGliderGadget = false; this._commsHoloRing = null; this._shoulderBeacon = null;
    this._dashAura = null; this._dashAuraMat = null; this._haloRing = null;
    this._hangarDrone = null; this._hangarDroneRings = []; this._hangarDroneBeam = null;
    this._scanDemoBeam = null; this._suitPrism = false; this._suitMats = [];
    this._hangarDemo = null; this._demoOverrides = null; this._demoHoverY = 0;
    this.build(look);
  }

  build(look) {
    disposeChildren(this.bodyPivot);
    this.parts = {}; this._tools = {}; this._beams = []; this._lamps = []; this._rcsPuffs = [];
    this._groundPool = null; this._groundPoolMat = null;
    this.upgradeGroups = {}; this._bootShockRings = []; this._quantumTrims = []; this._suitMats = [];
    this._gliderL = null; this._gliderR = null; this._gliderMat = null;
    this._commsHoloRing = null; this._shoulderBeacon = null;
    this._dashAura = null; this._dashAuraMat = null; this._haloRing = null;
    this._hangarDrone = null; this._hangarDroneRings = []; this._hangarDroneBeam = null;
    this._scanDemoBeam = null;
    const L = resolveLook(look), dRef = { dustColRef: this._dustCol, dustAmtRef: this._dustAmt, baseYRef: this._baseY };
    this._suitPrism = !!L.suit.prism;
    const suitRough = L.suit.finish === 'Alloy' || L.suit.finish === 'Anodized' ? 0.36 : 0.56;
    const suitMet = L.suit.finish === 'Alloy' || L.suit.finish === 'Carbon' ? 0.32 : 0.08;
    const sM = suitFabricMat(L.suit.color, { ...dRef, roughness: suitRough, metalness: suitMet, texScale: 2.5 });
    const shM = suitFabricMat(L.suit.color, { ...dRef, roughness: Math.max(0.24, suitRough - 0.18), metalness: suitMet + 0.1, texScale: 1.6, rimStrength: this._suitPrism ? 0.54 : 0.34 });
    const thM = suitFabricMat(L.suit.color, { ...dRef, roughness: suitRough + 0.02, metalness: suitMet, dustBias: 0.28 });
    const snM = suitFabricMat(L.suit.color, { ...dRef, roughness: suitRough + 0.06, metalness: suitMet, dustBias: 0.78 });
    this._suitMats.push(sM, shM, thM, snM);
    const btM = suitFabricMat(0x283146, { ...dRef, roughness: 0.72, metalness: 0.18, dustBias: 1.0, texScale: 3.2 });
    const rbM = suitFabricMat(0x303950, { ...dRef, roughness: 0.66, metalness: 0.2, rib: 1.0, dustBias: 0.22 });
    const trM = sciFiMat(L.suit.trim ?? L.hull.accent ?? 0x45c8f5, { roughness: 0.28, metalness: 0.52, env: 0.34 });
    const dkM = sciFiMat(0x1f2638, { roughness: 0.46, metalness: 0.42, env: 0.22 });
    const mtM = sciFiMat(0xc8d2de, { roughness: 0.22, metalness: 0.88, env: 0.65 });
    const flM = sciFiMat(0xf5bf42, { roughness: 0.18, metalness: 0.94, emissive: 0x5c3e08, emissiveIntensity: 0.18, env: 0.88 });
    const cyG = new THREE.MeshBasicMaterial({ color: 0x55eeff }), mnG = new THREE.MeshBasicMaterial({ color: 0x5dffb0 }), amG = new THREE.MeshBasicMaterial({ color: 0xffb84a });
    const saveClear = (typeof SAVE !== 'undefined' && SAVE) ? SAVE.clearVisor : undefined;
    if (look && look.clearVisor !== undefined) {
      this._clearVisor = !!look.clearVisor;
      this._clearVisorExplicit = false;
    } else if (saveClear !== undefined && (!this._clearVisorExplicit || saveClear !== this._lastSaveClear)) {
      this._clearVisor = !!saveClear;
      this._lastSaveClear = saveClear;
      this._clearVisorExplicit = false;
    }
    this.visorMat = visorShaderMat(L.visor.color, { clearVisor: this._clearVisor }); this.isPrism = !!L.visor.prism;
    const mkG = (p, x, y, z, k) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); if (k) this.parts[k] = g; return g; };
    const ap = (p, g, m, pos, sc, rot) => addPart(p, g, m, pos, rot ? { scale: sc, rot } : { scale: sc });
    const G = GEO, H = Math.PI / 2;

    // Pelvis (y = 0.88; leg chain 0.04 + 0.38 + 0.36 + 0.10 = 0.88 -> soles strictly at y = 0.000)
    const pelvis = mkG(this.bodyPivot, 0, 0.88, 0, 'pelvis');
    ap(pelvis, G.capsule, sM, [0, 0, 0], [0.11, 0.125, 0.155], [0, 0, H]); ap(pelvis, G.cyl, dkM, [0, 0.055, 0], [0.22, 0.055, 0.17]); ap(pelvis, G.box, mtM, [0, 0.055, 0.172], [0.09, 0.048, 0.024]);
    for (const s of [-1, 1]) ap(pelvis, G.box, dkM, [s * 0.215, 0.04, 0.02], [0.042, 0.068, 0.088]);
    // Spine bellows & hard upper torso (chest, collarbone armor, DCM, O2 hoses, mission patch)
    const spine = mkG(pelvis, 0, 0.08, 0, 'spine'); ap(spine, G.cyl, rbM, [0, 0.07, 0], [0.19, 0.14, 0.15]);
    const chest = mkG(spine, 0, 0.24, 0, 'chest');
    ap(chest, G.capsule, shM, [0, 0.02, 0], [0.24, 0.135, 0.19]); ap(chest, G.box, shM, [0, 0.08, 0.02], [0.43, 0.22, 0.30]);
    for (const s of [-1, 1]) {
      ap(chest, G.box, trM, [s * 0.135, 0.205, 0.075], [0.155, 0.04, 0.17], [0.24, 0, -s * 0.16]);
      ap(chest, G.box, dkM, [s * 0.23, 0.02, 0.01], [0.038, 0.19, 0.21]); ap(chest, GEO_HOSE_ARC, dkM, [s * 0.135, -0.05, -0.02], 1, [H + 0.18, s * 0.15, s > 0 ? -0.15 : Math.PI - 0.15]);
    }
    ap(chest, G.box, shM, [0, -0.01, 0.195], [0.23, 0.155, 0.072]); ap(chest, G.box, dkM, [0, 0, 0.232], [0.20, 0.125, 0.012]);
    ap(chest, G.box, cyG, [-0.035, 0.022, 0.24], [0.10, 0.044, 0.008]); ap(chest, G.box, trM, [0, -0.04, 0.239], [0.155, 0.02, 0.014]);
    for (let i = 0; i < 3; i++) ap(chest, G.sphere, i === 1 ? amG : (i === 2 ? mnG : cyG), [0.042 + i * 0.024, 0.02, 0.24], 0.011);
    ap(chest, G.box, new THREE.MeshBasicMaterial({ map: TEX_MISSION_PATCH }), [0.148, 0.128, 0.176], [0.068, 0.056, 0.008], [-0.08, 0.2, 0]);
    // PLSS backpack (twin O2 tanks, gold thermal foil, antenna, battery bar, plumes & RCS puffs)
    const pack = mkG(chest, 0, 0.04, -0.248, 'pack');
    ap(pack, G.box, shM, [0, 0, 0], [0.39, 0.46, 0.175]); ap(pack, G.box, trM, [0, 0.24, 0.01], [0.35, 0.042, 0.145]); ap(pack, G.box, dkM, [0, -0.01, -0.09], [0.32, 0.36, 0.02]);
    ap(pack, G.box, flM, [0, 0.088, -0.103], [0.30, 0.062, 0.012]); ap(pack, G.box, mnG, [0, 0.172, -0.106], [0.155, 0.022, 0.008]); ap(pack, G.box, cyG, [0, 0.142, -0.106], [0.105, 0.014, 0.008]);
    const plM = plumeMat(L.thruster.colors[0]), rcsM = new THREE.MeshBasicMaterial({ color: 0xeef9ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [sx, fk] of [[0.102, 'jetFlameL'], [-0.102, 'jetFlameR']]) {
      ap(pack, G.capsule, mtM, [sx, -0.03, -0.128], [0.054, 0.115, 0.054]); ap(pack, G.cyl, dkM, [sx, 0.03, -0.128], [0.059, 0.02, 0.059]); ap(pack, G.cyl, dkM, [sx, -0.245, -0.02], [0.046, 0.055, 0.046]);
      const fl = ap(pack, GEO_PLUME, plM, [sx, -0.28, -0.02], [0.075, 0.075, 0.44], [-H, 0, 0]); fl.visible = false; this.parts[fk] = fl;
      ap(pack, G.box, mtM, [sx * 1.95, 0.185, -0.03], [0.038, 0.038, 0.048]);
      const pf = ap(pack, GEO_VOL_BEAM, rcsM, [sx * 2.1, 0.185, -0.055], [0.07, 0.07, 0.22], [0, sx > 0 ? Math.PI * 0.68 : -Math.PI * 0.68, 0]); pf.visible = false; this._rcsPuffs.push(pf);
    }
    const ant = mkG(pack, 0.155, 0.245, -0.04, 'antenna'); ap(ant, G.cyl, mtM, [0, 0.165, 0], [0.009, 0.33, 0.009]);
    const antTip = navLight(0x55f2ff, 0.11); antTip.position.set(0, 0.34, 0); ant.add(antTip);

    // --- EVA UPGRADE Mk.II: Twin angled upgraded EVA jetpack nozzles & brushed-gold PLSS booster pods ---
    const gSuit2 = new THREE.Group();
    pack.add(gSuit2);
    this.upgradeGroups.suit2 = gSuit2;
    for (const [s, ak] of [[1, 'jetAuxL'], [-1, 'jetAuxR']]) {
      const pod = new THREE.Group();
      pod.position.set(s * 0.245, 0.02, -0.04);
      pod.rotation.set(0.16, 0, -s * 0.25);
      ap(pod, G.box, dkM, [-s * 0.04, 0.05, 0.01], [0.085, 0.048, 0.085]);
      ap(pod, G.capsule, flM, [0, 0, 0], [0.058, 0.155, 0.058]);
      ap(pod, G.torusThin, dkM, [0, 0.08, 0], 0.064, [H, 0, 0]);
      // Upgraded twin-stage vectored EVA jetpack nozzle bell + cyan plasma throat collar
      ap(pod, G.cyl, dkM, [0, -0.175, 0], [0.054, 0.068, 0.054]);
      ap(pod, G.cyl, mtM, [0, -0.222, -0.012], [0.064, 0.052, 0.064], [0.18, 0, 0]);
      ap(pod, G.torusThin, flM, [0, -0.205, 0], 0.060, [H, 0, 0]);
      ap(pod, G.torusThin, cyG, [0, -0.244, -0.016], 0.056, [H + 0.18, 0, 0]);
      const afl = ap(pod, GEO_PLUME, plM, [0, -0.25, -0.018], [0.066, 0.066, 0.40], [-H + 0.14, 0, 0]);
      afl.visible = false;
      this.parts[ak] = afl;
      gSuit2.add(pod);
    }

    // --- EVA UPGRADE Mk.III: Sleek holographic comms antenna & shoulder beacon ---
    const gSuit3 = new THREE.Group();
    pack.add(gSuit3);
    this.upgradeGroups.suit3 = gSuit3;
    // Port-side sleek telescoping holographic comms antenna with rotating cyan telemetry ring
    const commsMast = new THREE.Group();
    commsMast.position.set(-0.165, 0.24, -0.04);
    ap(commsMast, G.box, dkM, [0, 0.02, 0], [0.055, 0.06, 0.055]);
    ap(commsMast, G.cyl, mtM, [0, 0.22, 0], [0.011, 0.38, 0.011]);
    ap(commsMast, G.torusThin, flM, [0, 0.34, 0], 0.042, [H, 0, 0]);
    const commsRing = ap(commsMast, G.torusThin, holoRingMat(0x5ef2ff), [0, 0.39, 0], 0.095, [H - 0.28, 0, 0]);
    const commsOrb = navLight(0x5ef2ff, 0.15);
    commsOrb.position.set(0, 0.43, 0);
    commsMast.add(commsOrb);
    this._commsHoloRing = commsRing;
    gSuit3.add(commsMast);
    // Right-shoulder elevated holographic telemetry beacon pod (attached to pack upper-right forward mount)
    const beaconPod = new THREE.Group();
    beaconPod.position.set(0.205, 0.23, 0.14);
    ap(beaconPod, G.box, dkM, [0, 0, 0], [0.068, 0.042, 0.088]);
    ap(beaconPod, G.cyl, mtM, [0, 0.048, 0.01], [0.024, 0.055, 0.024]);
    ap(beaconPod, G.sphere, cyG, [0, 0.086, 0.01], 0.022);
    const shHalo = navLight(0xffcf54, 0.20);
    shHalo.position.set(0, 0.092, 0.01);
    beaconPod.add(shHalo);
    this._shoulderBeacon = shHalo;
    gSuit3.add(beaconPod);

    // --- LOW-G JET-GLIDER WINGS (unlocked by jet_glider gadget OR Suit Mk.III+; exposed at userData.gliderWings) ---
    const gliderWings = new THREE.Group();
    gliderWings.name = 'gliderWings';
    pack.add(gliderWings);
    this.upgradeGroups.gliderWings = gliderWings;
    ap(gliderWings, G.box, dkM, [0, 0.17, -0.115], [0.24, 0.105, 0.052]);
    ap(gliderWings, G.cyl, flM, [0, 0.17, -0.138], [0.034, 0.26, 0.034], [0, 0, H]);
    ap(gliderWings, G.box, cyG, [0, 0.17, -0.152], [0.16, 0.016, 0.012]);
    this._gliderMat = holoWingMat(L.thruster.colors[0] ?? 0x5aeaff);
    for (const [s, key] of [[1, '_gliderL'], [-1, '_gliderR']]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * 0.115, 0.17, -0.135);
      // Carbon-titanium primary & secondary swept aero spars + translucent cyan-trimmed glider panel
      ap(hinge, G.box, dkM, [s * 0.42, 0.10, 0], [0.84, 0.026, 0.026], [0, 0, s * 0.14]);
      ap(hinge, G.box, mtM, [s * 0.36, 0.088, 0.012], [0.72, 0.012, 0.012], [0, 0, s * 0.14]);
      ap(hinge, G.box, cyG, [s * 0.46, 0.112, 0.014], [0.78, 0.010, 0.010], [0, 0, s * 0.14]);
      ap(hinge, G.box, flM, [s * 0.24, -0.05, 0.008], [0.42, 0.014, 0.014], [0, 0, -s * 0.16]);
      const panel = new THREE.Mesh(GEO_GLIDER_PANEL, this._gliderMat);
      panel.scale.set(s * 1.08, 1.06, 1);
      hinge.add(panel);
      gliderWings.add(hinge);
      this[key] = hinge;
    }
    const selfModel = this;
    gliderWings.userData = {
      left: this._gliderL,
      right: this._gliderR,
      mat: this._gliderMat,
      deploy: 0,
      setDeploy(amount) {
        const d = clamp(Number(amount) || 0, 0, 1);
        selfModel._wingDeploy = d;
        gliderWings.userData.deploy = d;
        if (selfModel._gliderL) {
          selfModel._gliderL.rotation.y = lerp(-1.28, -0.18, d);
          selfModel._gliderL.rotation.z = lerp(-0.34, 0.12, d);
        }
        if (selfModel._gliderR) {
          selfModel._gliderR.rotation.y = lerp(1.28, 0.18, d);
          selfModel._gliderR.rotation.z = lerp(0.34, -0.12, d);
        }
        if (selfModel._gliderMat?.uniforms?.uAlpha) {
          selfModel._gliderMat.uniforms.uAlpha.value = 0.16 + d * 0.76;
        }
      }
    };
    this.root.userData.gliderWings = gliderWings;
    this.userData = this.root.userData;

    // --- EVA UPGRADE Mk.IV: Luminous quantum trim filaments + plasma dash aura ---
    const gSuit4 = new THREE.Group();
    chest.add(gSuit4);
    this.upgradeGroups.suit4 = gSuit4;
    const qMat = new THREE.MeshBasicMaterial({ color: 0x72f6ff });
    for (const s of [-1, 1]) {
      this._quantumTrims.push(ap(gSuit4, G.box, qMat, [s * 0.14, 0.228, 0.078], [0.16, 0.014, 0.175], [0.24, 0, -s * 0.16]));
      this._quantumTrims.push(ap(gSuit4, G.box, qMat, [s * 0.215, 0.05, 0.13], [0.018, 0.16, 0.022]));
    }
    this._quantumTrims.push(ap(gSuit4, G.torusThin, qMat, [0, 0.245, 0.01], 0.195, [H, 0, 0]));
    this._dashAuraMat = plasmaAuraMat(L.thruster.colors[0] ?? 0x62f2ff);
    this._dashAura = ap(gSuit4, G.sphere, this._dashAuraMat, [0, 0.08, -0.02], [0.46, 0.56, 0.42]);
    this._dashAura.visible = false;

    // Neck & contoured helmet (top strictly at y = 1.85) + clearVisor eyes + twin headlamps
    const neck = mkG(chest, 0, 0.24, 0.01, 'neck'); ap(neck, G.torus, mtM, [0, 0, 0], [0.185, 0.185, 0.19], [H, 0, 0]);
    const head = mkG(neck, 0, 0.175, 0, 'head');
    ap(head, G.sphereHi, shM, [0, 0, -0.015], [0.23, 0.235, 0.245]); ap(head, G.box, dkM, [0, -0.115, 0.175], [0.135, 0.044, 0.052]); ap(head, GEO_BROW_SHIELD, trM, [0, 0.036, 0.01], [0.236, 0.20, 0.242], [0.22, 0, 0]);
    const face = mkG(head, 0, -0.01, 0.03, 'face'); face.visible = this._clearVisor;
    ap(face, G.sphere, sciFiMat(0x2d3548, { roughness: 0.75 }), [0, -0.01, -0.02], [0.135, 0.145, 0.125]);
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x7ef6ff }), browM = new THREE.MeshBasicMaterial({ color: 0xcfe9ff }), hiM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [s, ek, bk] of [[1, 'eyeL', 'browL'], [-1, 'eyeR', 'browR']]) {
      const eg = mkG(face, s * 0.052, 0.022, 0.112, ek); ap(eg, G.sphere, eyeM, [0, 0, 0], [0.022, 0.028, 0.014]); ap(eg, G.sphere, hiM, [0.006, 0.009, 0.012], 0.007);
      this.parts[bk] = ap(face, G.box, browM, [s * 0.052, 0.062, 0.11], [0.042, 0.009, 0.008], [0, 0, s * 0.06]);
    }
    ap(head, G.sphereHi, this.visorMat, [0, 0.005, 0.058], [0.202, 0.18, 0.205]); ap(head, G.torusThin, mtM, [0, 0.005, 0.088], [0.198, 0.174, 0.22]);
    const lensM = new THREE.MeshBasicMaterial({ color: 0xeefbff });
    for (const s of [-1, 1]) {
      ap(head, G.cyl, dkM, [s * 0.215, 0.075, 0.06], [0.034, 0.068, 0.034], [H, 0, 0]); ap(head, G.disc, lensM, [s * 0.215, 0.075, 0.096], 0.025);
      const sp = navLight(0xe4f8ff, 0.14); sp.position.set(s * 0.215, 0.075, 0.11); head.add(sp); this._lamps.push(sp);
      this._beams.push(ap(head, GEO_VOL_BEAM, volBeamMat(0xd6f3ff, this._headlamp * 0.30), [s * 0.215, 0.075, 0.10], [1, 0.85, 3.1], [0.12, s * 0.04, 0]));
    }
    this._buildHat(head, L.hat.id, mtM, trM, flM, dkM, ap);
    // Articulated arms (+x = left, -x = right holding active EVA tool)
    for (const [s, suf] of [[1, 'L'], [-1, 'R']]) {
      const sh = mkG(chest, s * 0.265, 0.14, 0, 'shoulder' + suf); this.parts['arm' + suf] = sh;
      ap(sh, G.sphere, trM, [0, 0.01, 0], [0.092, 0.086, 0.092]); ap(sh, G.torusThin, mtM, [s * 0.02, -0.02, 0], 0.084, [0, H, 0.25 * s]);
      const ua = mkG(sh, s * 0.028, -0.02, 0, 'upperArm' + suf); ap(ua, G.capsule, sM, [0, -0.122, 0], [0.068, 0.088, 0.068]); ap(ua, G.cyl, trM, [0, -0.095, 0], [0.072, 0.03, 0.072]);
      const el = mkG(ua, 0, -0.245, 0, 'elbow' + suf); ap(el, G.cyl, rbM, [0, 0, 0], [0.061, 0.078, 0.061]); ap(el, G.sphere, dkM, [0, 0, -0.042], [0.04, 0.04, 0.026]);
      const fa = mkG(el, 0, -0.02, 0, 'forearm' + suf); ap(fa, G.capsule, sM, [0, -0.105, 0], [0.058, 0.078, 0.058]); ap(fa, G.cyl, mtM, [0, -0.205, 0], [0.063, 0.026, 0.063]);
      ap(fa, G.box, dkM, [0, -0.145, 0.056], [0.054, 0.072, 0.018]); ap(fa, G.box, s > 0 ? cyG : mnG, [0, -0.145, 0.067], [0.04, 0.052, 0.006]);
      const ha = mkG(fa, 0, -0.22, 0, 'hand' + suf); ap(ha, G.capsule, dkM, [0, -0.048, 0.008], [0.044, 0.032, 0.036]); ap(ha, G.capsule, trM, [-s * 0.034, -0.036, 0.03], [0.017, 0.018, 0.017], [0.5, 0, -s * 0.45]);
      if (suf === 'R') this._buildToolMount(ha, dkM, mtM, trM, cyG, amG, ap);
    }
    // Articulated legs (0.38 thigh + 0.36 shin + 0.10 boot -> tread lugs bottom at y = 0.000)
    const shockRingM = new THREE.MeshBasicMaterial({ color: 0x3da8ff, transparent: true, opacity: 0.92 });
    const shockHaloM = holoRingMat(0x46b8ff);
    for (const [s, suf] of [[1, 'L'], [-1, 'R']]) {
      const hip = mkG(pelvis, s * 0.142, -0.04, 0, 'hip' + suf); this.parts['leg' + suf] = hip;
      const th = mkG(hip, 0, 0, 0, 'thigh' + suf); ap(th, G.capsule, thM, [0, -0.19, 0], [0.096, 0.132, 0.10]); ap(th, G.cyl, trM, [0, -0.12, 0], [0.10, 0.028, 0.104]);
      const kn = mkG(th, 0, -0.38, 0, 'knee' + suf); ap(kn, G.cyl, rbM, [0, 0, 0], [0.082, 0.096, 0.084]); ap(kn, G.box, trM, [0, 0.008, 0.076], [0.104, 0.086, 0.042]); ap(kn, G.box, dkM, [0, 0.008, 0.096], [0.07, 0.05, 0.014]);
      const sh = mkG(kn, 0, 0, 0, 'shin' + suf); ap(sh, G.capsule, snM, [0, -0.18, 0], [0.082, 0.124, 0.086]);
      const ak = mkG(sh, 0, -0.36, 0, 'ankle' + suf); ap(ak, G.cyl, mtM, [0, 0.012, 0], [0.086, 0.026, 0.09]);
      const bt = mkG(ak, 0, 0, 0, 'boot' + suf); ap(bt, G.box, btM, [0, -0.036, 0.038], [0.155, 0.068, 0.245]); ap(bt, G.sphere, btM, [0, -0.038, 0.145], [0.076, 0.034, 0.055]);
      ap(bt, G.box, trM, [0, -0.008, 0.035], [0.162, 0.02, 0.23]); ap(bt, G.box, dkM, [0, -0.074, 0.045], [0.168, 0.034, 0.285]);
      for (let i = -2; i <= 2; i++) ap(bt, G.box, btM, [0, -0.094, 0.045 + i * 0.056], [0.17, 0.012, 0.026]);
      // Mk.III Cobalt Shock-Boot energy rings (attached to boot so they articulate with IK!)
      const bShock = new THREE.Group();
      ap(bShock, G.torusThin, shockRingM, [0, -0.012, 0.028], [0.105, 0.142, 0.105], [H, 0, 0]);
      const bHolo = ap(bShock, G.torusThin, shockHaloM, [0, -0.068, 0.04], [0.135, 0.185, 0.135], [H, 0, 0]);
      bShock.userData.holo = bHolo;
      bt.add(bShock);
      this._bootShockRings.push(bShock);
    }

    // Mini Hangar shoulder Companion Drone rig (shown during Hangar 'drone' demo)
    const hd = new THREE.Group();
    hd.position.set(-0.78, 1.86, 0.12);
    hd.visible = false;
    ap(hd, G.dodeca, dkM, [0, 0, 0], 0.13);
    ap(hd, G.sphere, shM, [0, 0.045, -0.01], [0.145, 0.095, 0.14]);
    ap(hd, G.sphere, cyG, [0, 0.005, 0.13], [0.042, 0.042, 0.02]);
    const hrA = ap(hd, G.torusThin, holoRingMat(0x58eeff), [0, 0, 0], 0.22, [H - 0.24, 0, 0]);
    const hrB = ap(hd, G.torusThin, holoRingMat(0xf5c84c), [0, 0, 0], 0.28, [H + 0.28, 0.2, 0]);
    this._hangarDroneRings.push(hrA, hrB);
    this._hangarDroneBeam = ap(hd, GEO_VOL_BEAM, volBeamMat(0x5aeaff, 0.36), [0, -0.11, 0], [0.46, 0.46, 1.4], [H, 0, 0]);
    this.bodyPivot.add(hd);
    this._hangarDrone = hd;

    // Forward radial headlamp ground light-pool disc (projects ~1.8-4.8m ahead, slope-hugs in update)
    this._groundPoolMat = headlampPoolMat(0xdbf4ff, this._headlamp);
    this._groundPool = new THREE.Mesh(GEO_HEADLAMP_POOL, this._groundPoolMat);
    this._groundPool.rotation.order = 'YXZ';
    this._groundPool.position.set(0, 0.045, 3.3);
    this._groundPool.visible = this._headlamp > 0.32;
    this.bodyPivot.add(this._groundPool);
    this.setHeadlamp(this._headlamp); this.setTool(this._toolId); this.look = look;
    this.applyUpgradeVisuals(this._demoOverrides);
  }

  _buildHat(head, id, mtM, trM, flM, dkM, ap) {
    const G = GEO, H = Math.PI / 2;
    const normId = id === 'catears' ? 'floodlight' : id;
    if (normId === 'none') return;
    if (normId === 'floodlight') {
      // Dual-Beam Floodlight Array: machined titanium dorsal rail + twin angled high-lumen optical pods
      ap(head, G.box, dkM, [0, 0.238, 0.04], [0.29, 0.026, 0.045]);
      ap(head, G.box, mtM, [0, 0.252, 0.04], [0.24, 0.012, 0.028]);
      const lampLens = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
      for (const s of [-1, 1]) {
        ap(head, G.cyl, dkM, [s * 0.135, 0.268, 0.055], [0.038, 0.088, 0.038], [H + 0.08, 0, 0]);
        ap(head, G.torusThin, mtM, [s * 0.135, 0.266, 0.098], 0.036);
        ap(head, G.disc, lampLens, [s * 0.135, 0.266, 0.102], 0.030);
        const halo = navLight(0xcff6ff, 0.16); halo.position.set(s * 0.135, 0.266, 0.118); head.add(halo);
      }
    } else if (normId === 'monocle') {
      // HUD Tactical Monocle: temple hinge + titanium boom arm + cyan holographic reticle lens
      ap(head, G.box, dkM, [-0.228, 0.04, 0.04], [0.038, 0.052, 0.078]);
      ap(head, G.cyl, mtM, [-0.19, 0.025, 0.165], [0.011, 0.18, 0.011], [H, 0.42, 0]);
      const retM = new THREE.MeshBasicMaterial({ color: 0x58f2ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      ap(head, G.torusThin, flM, [-0.09, 0.028, 0.245], 0.068, [0, -0.26, 0]);
      ap(head, G.disc, retM, [-0.09, 0.028, 0.246], 0.064, [0, -0.26, 0]);
      ap(head, G.box, new THREE.MeshBasicMaterial({ color: 0x9cf8ff }), [-0.09, 0.028, 0.252], [0.05, 0.006, 0.004], [0, -0.26, 0]);
    } else if (normId === 'antenna') {
      // Twin Deep-Space Comms: asymmetric dual whips + folding parabolic dish + telemetry diodes
      ap(head, G.cyl, mtM, [-0.145, 0.27, -0.04], [0.011, 0.30, 0.011], [0, 0, 0.14]);
      ap(head, G.sphere, trM, [-0.168, 0.35, -0.02], [0.072, 0.024, 0.072], [0.62, 0, 0.18]);
      ap(head, G.cyl, mtM, [0.155, 0.23, -0.07], [0.009, 0.22, 0.009], [-0.12, 0, -0.18]);
      const tipL = navLight(0x55f0ff, 0.13); tipL.position.set(-0.175, 0.42, -0.04); head.add(tipL);
      const tipR = navLight(0xf6c85f, 0.10); tipR.position.set(0.178, 0.34, -0.085); head.add(tipR);
    } else if (normId === 'sunvisor') {
      // Solar Rim-Visor: cantilevered Kapton-gold & titanium sun-shield brow over upper visor
      ap(head, GEO_BROW_SHIELD, flM, [0, 0.065, 0.055], [0.246, 0.185, 0.258], [0.34, 0, 0]);
      ap(head, G.torusThin, dkM, [0, 0.115, 0.11], [0.215, 0.085, 0.19], [0.22, 0, 0]);
      for (const s of [-1, 1]) ap(head, G.cyl, mtM, [s * 0.232, 0.08, 0.02], [0.028, 0.032, 0.028], [0, 0, H]);
      ap(head, G.box, new THREE.MeshBasicMaterial({ color: 0xffd86b }), [0, 0.165, 0.215], [0.14, 0.012, 0.012]);
    } else if (normId === 'halo') {
      // Bio-Lidar Halo: precision floating telemetry ring with 3 optical lidar nodes
      const hg = new THREE.Group(); hg.position.set(0, 0.315, -0.01); hg.rotation.set(H - 0.14, 0, 0.08);
      ap(hg, G.torusThin, new THREE.MeshBasicMaterial({ color: 0x62f0ff }), [0, 0, 0], 0.265);
      ap(hg, G.torusThin, mtM, [0, 0, 0], 0.285);
      for (let k = 0; k < 3; k++) {
        const a = k * (Math.PI * 2 / 3);
        ap(hg, G.sphere, k === 0 ? flM : new THREE.MeshBasicMaterial({ color: 0x6ef6ff }), [Math.cos(a) * 0.275, Math.sin(a) * 0.275, 0], 0.024);
      }
      head.add(hg);
      this._haloRing = hg;
    } else if (normId === 'radar') {
      // Orbital Telemetry Fin: sleek swept dorsal avionics blade-fin with cyan transponder strips
      ap(head, G.box, dkM, [0, 0.255, -0.02], [0.032, 0.11, 0.28], [-0.14, 0, 0]);
      ap(head, G.box, trM, [0, 0.295, -0.06], [0.022, 0.075, 0.22], [-0.22, 0, 0]);
      ap(head, G.box, new THREE.MeshBasicMaterial({ color: 0x62f4ff }), [0, 0.275, -0.02], [0.038, 0.014, 0.19], [-0.14, 0, 0]);
      ap(head, G.cyl, mtM, [0, 0.29, -0.22], [0.008, 0.14, 0.008], [H, 0, 0]);
      const feed = navLight(0x66f4ff, 0.11); feed.position.set(0, 0.33, -0.16); head.add(feed);
    } else if (normId === 'crown') {
      // Starlight Crown (prestige): refined machined gold-titanium celestial diadem + crystal emitters
      ap(head, G.torusThin, flM, [0, 0.238, 0], 0.168, [H, 0, 0]);
      ap(head, G.torusThin, mtM, [0, 0.224, 0], 0.182, [H, 0, 0]);
      const gemM = new THREE.MeshBasicMaterial({ color: 0x8ef6ff });
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.52;
        const h = i === 2 ? 0.056 : (Math.abs(i - 2) === 1 ? 0.040 : 0.028);
        ap(head, G.octa, flM, [Math.sin(a) * 0.168, 0.25 + h * 0.65, Math.cos(a) * 0.168], [0.018, h, 0.014]);
        if (i === 2) ap(head, G.octa, gemM, [0, 0.285, 0.174], [0.014, 0.022, 0.014]);
      }
    }
  }

  _buildToolMount(hand, dkM, mtM, trM, cyG, amG, ap) {
    const G = GEO, H = Math.PI / 2, mount = new THREE.Group(); mount.position.set(0, -0.07, 0.055); hand.add(mount);
    const mk = k => { const g = new THREE.Group(); mount.add(g); this._tools[k] = g; return g; };
    const scan = mk('scan'); this.parts.scanner = scan;
    ap(scan, G.box, dkM, [0, 0, 0.05], [0.072, 0.055, 0.15]); ap(scan, G.box, trM, [0, 0.028, 0.03], [0.064, 0.014, 0.10]); ap(scan, G.cyl, cyG, [0, 0, 0.13], [0.026, 0.015, 0.026], [H, 0, 0]);
    this._scanDemoBeam = ap(scan, GEO_VOL_BEAM, volBeamMat(0x5ef2ff, 0.48), [0, 0, 0.14], [0.55, 0.55, 1.45]);
    this._scanDemoBeam.visible = false;
    const drill = mk('drill'), bit = new THREE.Group(); bit.position.set(0, 0, 0.21); drill.add(bit); this.parts.drillBit = bit;
    ap(drill, G.box, dkM, [0, 0, 0.03], [0.075, 0.08, 0.14]); ap(drill, G.cyl, amG, [0, 0, 0.105], [0.038, 0.025, 0.038], [H, 0, 0]); ap(bit, GEO_DRILL_BIT, mtM, [0, 0, 0], 1);
    for (let i = -2; i <= 2; i++) ap(bit, G.torusThin, dkM, [0, 0, i * 0.034], 0.024 - i * 0.004, [0.25, 0, i]);
    const seis = mk('seismic');
    ap(seis, G.cyl, dkM, [0, -0.02, 0.07], [0.026, 0.28, 0.026], [H, 0, 0]); ap(seis, G.cyl, mtM, [0, -0.02, 0.22], [0.062, 0.055, 0.062], [H, 0, 0]); ap(seis, G.torusThin, amG, [0, -0.02, 0.18], 0.052);
    const drone = mk('drone');
    ap(drone, G.box, trM, [0, 0.01, 0.055], [0.095, 0.024, 0.11]); ap(drone, G.disc, cyG, [0, 0.026, 0.06], 0.038, [-H, 0, 0]);
    for (const s of [-1, 1]) ap(drone, G.cyl, mtM, [s * 0.038, 0.05, 0.10], [0.005, 0.09, 0.005], [0.25, 0, s * 0.2]);
  }

  applyUpgradeVisuals(overrides = null) {
    this._demoOverrides = overrides || null;
    const g = this.upgradeGroups;
    if (!g) return;
    const resolved = (typeof getResolvedUpgradeTiers === 'function') ? getResolvedUpgradeTiers(overrides) : null;
    const suitT = overrides?.all ?? overrides?.suit ?? overrides?.eva ?? resolved?.suit ?? (typeof getUpgradePillarTier === 'function' ? getUpgradePillarTier('suit') : 1);
    const prog = (typeof window !== 'undefined') ? (window.Progression || window.RPGProgression) : null;
    const hasGlider = (overrides && overrides.jet_glider !== undefined)
      ? !!overrides.jet_glider
      : (!!(prog && typeof prog.hasGadget === 'function' && prog.hasGadget('jet_glider'))
         || !!(typeof SAVE !== 'undefined' && SAVE && SAVE.gadgets && SAVE.gadgets.jet_glider));
    this._activeSuitTier = clamp(Math.floor(suitT || 1), 1, 4);
    this._hasGliderGadget = hasGlider;
    if (g.suit2) g.suit2.visible = this._activeSuitTier >= 2;
    if (g.suit3) g.suit3.visible = this._activeSuitTier >= 3;
    if (g.gliderWings) g.gliderWings.visible = this._activeSuitTier >= 3 || hasGlider;
    if (g.suit4) g.suit4.visible = this._activeSuitTier >= 4;
    for (const r of this._bootShockRings) r.visible = this._activeSuitTier >= 3;
  }

  setHangarDemo(pillar, tier = 2, dt = 0.016, t = 0) {
    const dtC = clamp(dt || 0.016, 0.001, 0.06);
    const normP = pillar === 'eva' ? 'suit' : pillar;
    if (!normP) {
      if (this._hangarDemo) {
        this._hangarDemo = null;
        this.applyUpgradeVisuals(null);
      }
      this._demoHoverY = damp(this._demoHoverY, 0, 7.5, dtC);
      this.bodyPivot.position.y = this._demoHoverY;
      this._wingDeploy = damp(this._wingDeploy, 0, 7.0, dtC);
      if (this._gliderL) { this._gliderL.rotation.y = lerp(-1.26, -0.22, this._wingDeploy); this._gliderL.rotation.z = lerp(-0.32, 0.10, this._wingDeploy); }
      if (this._gliderR) { this._gliderR.rotation.y = lerp(1.26, 0.22, this._wingDeploy); this._gliderR.rotation.z = lerp(0.32, -0.10, this._wingDeploy); }
      if (this._dashAura) this._dashAura.visible = false;
      if (this._hangarDrone) this._hangarDrone.visible = false;
      if (this._scanDemoBeam) this._scanDemoBeam.visible = false;
      return;
    }

    const effTier = clamp(Math.floor(tier || 2), 1, 4);
    const key = normP === 'all' ? 'all' : (normP === 'suit' ? 'suit' : null);
    if (!this._hangarDemo || this._hangarDemo.pillar !== normP || this._hangarDemo.tier !== effTier) {
      this._hangarDemo = { pillar: normP, tier: effTier };
      this.applyUpgradeVisuals(key ? { [key]: effTier } : null);
    }

    const isSuit = normP === 'suit' || normP === 'all';
    const isDrone = normP === 'drone' || normP === 'all';
    const isSci = normP === 'science';

    // Smooth low-G levitation hover during EVA suit showcase
    const targetHover = isSuit ? (0.28 + effTier * 0.045 + Math.sin(t * 2.6) * 0.065) : 0;
    this._demoHoverY = damp(this._demoHoverY, targetHover, 6.0, dtC);
    this.bodyPivot.position.y = this._demoHoverY;

    // Fan open Mk.III folding dorsal holographic glider wings smoothly!
    const wantWings = isSuit && effTier >= 3;
    this._wingDeploy = damp(this._wingDeploy, wantWings ? 1 : 0, 5.5, dtC);
    if (this._gliderL && this._gliderR) {
      const breath = wantWings ? Math.sin(t * 3.0) * 0.05 : 0;
      this._gliderL.rotation.y = lerp(-1.26, -0.20 + breath, this._wingDeploy);
      this._gliderL.rotation.z = lerp(-0.34, 0.12 + breath * 0.5, this._wingDeploy);
      this._gliderR.rotation.y = lerp(1.26, 0.20 - breath, this._wingDeploy);
      this._gliderR.rotation.z = lerp(0.34, -0.12 - breath * 0.5, this._wingDeploy);
      if (this._gliderMat?.uniforms?.uAlpha) this._gliderMat.uniforms.uAlpha.value = 0.22 + this._wingDeploy * 0.72;
    }

    // Ignite PLSS + Mk.II gold booster plumes during EVA demo
    const P = this.parts;
    if (isSuit) {
      const fl = 0.86 + Math.sin(t * 36) * 0.16;
      if (P.jetFlameL && P.jetFlameR) {
        P.jetFlameL.visible = P.jetFlameR.visible = true;
        const len = (0.42 + effTier * 0.10) * fl;
        P.jetFlameL.scale.set(0.08, 0.08, len);
        P.jetFlameR.scale.set(0.08, 0.08, len * (1.82 - fl));
      }
      if (P.jetAuxL && P.jetAuxR) {
        const showAux = effTier >= 2;
        P.jetAuxL.visible = P.jetAuxR.visible = showAux;
        if (showAux) {
          P.jetAuxL.scale.set(0.068, 0.068, 0.44 * fl);
          P.jetAuxR.scale.set(0.068, 0.068, 0.44 * (1.80 - fl));
        }
      }
    }

    // Pulse Mk.III cobalt shock-boot rings
    for (const r of this._bootShockRings) {
      if (r.visible) {
        const p = isSuit ? (1.0 + 0.16 * Math.sin(t * 6.5)) : 1.0;
        r.scale.set(p, 1, p);
        if (r.userData.holo?.material?.uniforms?.uAlpha) {
          r.userData.holo.material.uniforms.uAlpha.value = isSuit ? (0.65 + 0.35 * Math.sin(t * 6.5)) : 0.35;
        }
      }
    }

    // Illuminate Mk.IV plasma dash aura & quantum trim filaments
    if (this._dashAura && this._dashAuraMat) {
      const showAura = isSuit && effTier >= 4;
      this._dashAura.visible = showAura;
      if (showAura) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);
        this._dashAuraMat.uniforms.uAlpha.value = 0.42 + pulse * 0.44;
        const sc = 1.0 + pulse * 0.06;
        this._dashAura.scale.set(0.46 * sc, 0.56 * sc, 0.42 * sc);
      }
    }

    // Deploy shoulder wingman companion drone during 'drone' demo
    if (this._hangarDrone) {
      this._hangarDrone.visible = isDrone;
      if (isDrone) {
        const a = t * 1.45;
        this._hangarDrone.position.set(-0.74 + Math.cos(a) * 0.24, 1.88 + Math.sin(t * 2.8) * 0.10, 0.16 + Math.sin(a) * 0.28);
        this._hangarDrone.rotation.y = Math.sin(t * 1.1) * 0.45;
        for (let i = 0; i < this._hangarDroneRings.length; i++) {
          this._hangarDroneRings[i].visible = i === 0 || effTier >= 3;
          this._hangarDroneRings[i].rotation.z += dtC * (i === 0 ? 3.2 : -4.4);
        }
        if (this._hangarDroneBeam) {
          this._hangarDroneBeam.visible = true;
          this._hangarDroneBeam.material.uniforms.uIntensity.value = 0.28 + 0.18 * Math.sin(t * 5.2);
        }
      }
    }

    // Handheld scanner beam during 'science' demo
    if (this._scanDemoBeam) {
      this._scanDemoBeam.visible = isSci;
      if (isSci) {
        this.setTool('scan');
        this._scanDemoBeam.material.uniforms.uIntensity.value = 0.35 + 0.22 * Math.sin(t * 6.0);
      }
    }
  }

  setDust(hexColor, amount = 0) { if (hexColor != null) this._dustCol.value.set(hexColor); this._dustAmt.value = clamp(amount, 0, 1); }
  setHeadlamp(intensity = 0.28) {
    this._headlamp = clamp(intensity, 0, 2); const on = this._headlamp > 0.02;
    const boost = this._headlamp > 0.6 ? 1 + (this._headlamp - 0.6) * 0.68 : 1;
    const beamLen = 3.1 + Math.max(0, this._headlamp - 0.6) * 2.2;
    const beamW = 1.0 + Math.max(0, this._headlamp - 0.6) * 0.32;
    for (const b of this._beams) {
      b.visible = on;
      b.scale.set(beamW, beamW * 0.85, beamLen);
      b.material.uniforms.uIntensity.value = this._headlamp * 0.36 * boost;
    }
    for (const l of this._lamps) { l.visible = on; l.scale.setScalar(0.08 + this._headlamp * 0.125); }
    if (this._groundPoolMat && this._groundPool) {
      this._groundPoolMat.uniforms.uHeadlamp.value = this._headlamp;
      const poolScale = 0.92 + Math.max(0, this._headlamp - 0.5) * 0.30;
      this._groundPool.scale.set(poolScale, 1, poolScale);
      this._groundPool.visible = this._headlamp > 0.30 && this._airFade > 0.01;
    }
  }
  setTool(toolId = 'scan') { this._toolId = toolId; for (const [k, g] of Object.entries(this._tools)) g.visible = k === toolId; }
  setClearVisor(enabled) {
    this._clearVisor = !!enabled; this._clearVisorExplicit = true;
    this._lastSaveClear = (typeof SAVE !== 'undefined' && SAVE) ? SAVE.clearVisor : undefined;
    if (this.parts.face) this.parts.face.visible = this._clearVisor;
    if (this.visorMat) { this.visorMat.uniforms.uClear.value = this._clearVisor ? 1 : 0; this.visorMat.depthWrite = !this._clearVisor; }
  }
  _solveLegIK(tz, ty, out) {
    const L1 = 0.38, L2 = 0.36, d = clamp(Math.hypot(tz, ty), 0.18, 0.7395);
    out.knee = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -0.96, 0.9982));
    out.hip = -(Math.atan2(tz, -ty) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)));
  }

  update(t, mode = 'idle', opts = {}) {
    const P = this.parts; if (!P.pelvis) return;
    if (this.isPrism && this.visorMat) this.visorMat.uniforms.uColor.value.setHSL((t * 0.22) % 1, 0.84, 0.62);
    if (this._suitPrism && this._suitMats.length) {
      for (const m of this._suitMats) if (m?.uniforms?.uRimColor) m.uniforms.uRimColor.value.setHSL((t * 0.14) % 1, 0.82, 0.68);
    }
    if (this._haloRing) this._haloRing.rotation.z = t * 0.85;
    if (this._commsHoloRing && this.upgradeGroups?.suit3?.visible) {
      this._commsHoloRing.rotation.z = t * 1.9;
    }
    if (this._shoulderBeacon && this.upgradeGroups?.suit3?.visible) {
      const bp = 0.65 + 0.35 * Math.sin(t * 4.4);
      this._shoulderBeacon.scale.setScalar(0.16 + bp * 0.08);
      if (this._shoulderBeacon.material) this._shoulderBeacon.material.opacity = 0.45 + bp * 0.5;
    }
    this._baseY.value = this.root.position.y;
    const step = opts.dt ?? clamp(t - (this._lastT ?? t), 0, 0.05); this._lastT = t;
    const g = opts.gait ?? t * 9, stride = opts.stride ?? 1, lean = opts.lean ?? 0, turnBank = opts.turnBank ?? 0;
    const velY = opts.velY ?? 0, grav = opts.gravity ?? 9.8, getH = opts.getHeight || null;
    const demoP = this._hangarDemo?.pillar || null;
    const demoSuit = demoP === 'suit' || demoP === 'all';
    const demoSci = demoP === 'science';
    const jet = !!opts.jetpack || mode === 'jet' || demoSuit;
    this._gaitStyle = grav < 10 ? 'lowG' : grav >= 18 ? 'highG' : 'medG';
    const eff = jet ? 'jet' : (mode === 'drive' || mode === 'happy') ? mode : (mode === 'jump' || mode === 'fall' || opts.grounded === false) ? (velY < -1.5 ? 'fall' : 'jump') : mode;
    const showJet = jet || eff === 'happy';
    if (P.jetFlameL) {
      P.jetFlameL.visible = P.jetFlameR.visible = showJet;
      if (showJet) { const fl = 0.84 + Math.sin(t * 34) * 0.16; P.jetFlameL.scale.set(0.075, 0.075, 0.48 * fl); P.jetFlameR.scale.set(0.075, 0.075, 0.48 * (1.76 - fl)); }
    }
    if (P.jetAuxL && P.jetAuxR) {
      const showAux = showJet && (this._activeSuitTier || 1) >= 2;
      P.jetAuxL.visible = P.jetAuxR.visible = showAux;
      if (showAux) { const fl = 0.85 + Math.sin(t * 38) * 0.15; P.jetAuxL.scale.set(0.064, 0.064, 0.42 * fl); P.jetAuxR.scale.set(0.064, 0.064, 0.42 * (1.78 - fl)); }
    }
    if (!demoSuit && this._gliderL && this._gliderR) {
      const canGlide = (this._activeSuitTier || 1) >= 3 || !!this._hasGliderGadget;
      const wantGlide = canGlide && (!!opts.gliding || eff === 'jet' || eff === 'fall' || (eff === 'jump' && velY < 0.8));
      this._wingDeploy = damp(this._wingDeploy || 0, wantGlide ? 1 : 0, 6.0, step || 0.016);
      const flutter = wantGlide ? Math.sin(t * 6.5) * 0.035 * this._wingDeploy : 0;
      this._gliderL.rotation.y = lerp(-1.28, -0.18 + flutter, this._wingDeploy);
      this._gliderL.rotation.z = lerp(-0.34, 0.12 + flutter * 0.5, this._wingDeploy);
      this._gliderR.rotation.y = lerp(1.28, 0.18 - flutter, this._wingDeploy);
      this._gliderR.rotation.z = lerp(0.34, -0.12 - flutter * 0.5, this._wingDeploy);
      if (this._gliderMat?.uniforms?.uAlpha) this._gliderMat.uniforms.uAlpha.value = 0.16 + this._wingDeploy * 0.76;
      if (this.root.userData.gliderWings?.userData) this.root.userData.gliderWings.userData.deploy = this._wingDeploy;
    }
    for (let i = 0; i < this._rcsPuffs.length; i++) {
      const pf = this._rcsPuffs[i]; pf.visible = jet && (Math.sin(t * 27 + i * 2.1) > 0.1 || Math.abs(turnBank) > 0.05);
      if (pf.visible) pf.scale.set(0.065, 0.065, 0.16 + 0.1 * Math.sin(t * 42 + i));
    }
    if (P.drillBit && this._toolId === 'drill') P.drillBit.rotation.z += step * (opts.scanning ? 18 : 2.5);
    let dL = 0, dR = 0, slL = 0, slR = 0, ikDrop = 0;
    const wantIK = !!getH && (eff === 'idle' || eff === 'walk') && opts.grounded !== false;
    if (wantIK) {
      const rx = this.root.position.x, rz = this.root.position.z, yaw = this.root.rotation.y, sy = Math.sin(yaw), cy = Math.cos(yaw);
      const baseY = Number.isFinite(opts.groundY) ? opts.groundY : getH(rx, rz);
      const lx = rx + 0.142 * cy, lz = rz - 0.142 * sy, fx = rx - 0.142 * cy, fz = rz + 0.142 * sy;
      dL = clamp(getH(lx, lz) - baseY, -0.36, 0.36); dR = clamp(getH(fx, fz) - baseY, -0.36, 0.36); ikDrop = Math.min(dL, dR, 0);
      slL = clamp(Math.atan2(getH(lx + sy * 0.14, lz + cy * 0.14) - getH(lx - sy * 0.14, lz - cy * 0.14), 0.28), -0.42, 0.42);
      slR = clamp(Math.atan2(getH(fx + sy * 0.14, fz + cy * 0.14) - getH(fx - sy * 0.14, fz - cy * 0.14), 0.28), -0.42, 0.42);
    }
    this._footDeltaY = dL - dR;
    let pelY = 0.88 + ikDrop, pelX = 0, pelYrot = 0, pelZ = 0, pelPitch = 0, spX = 0, spY = 0, spZ = -turnBank * 0.45, hdX = 0, hdY = 0, hdZ = 0;
    let hipL = -0.03, knL = 0.06, akL = -0.03, hipR = -0.03, knR = 0.06, akR = -0.03, shLx = 0, shLz = 0.13, elLx = -0.22, faLy = 0, shRx = 0, shRz = -0.13, elRx = -0.22;
    if (eff === 'walk' && this._gaitStyle === 'lowG') {
      const gL = g, gR = g + 0.35, hop = Math.sin(g), cr = hop < -0.2 ? (hop + 0.2) * 0.11 * stride : 0;
      pelY = 0.88 + ikDrop + (hop > 0 ? Math.pow(hop, 0.85) * 0.20 * stride : 0) + cr; pelPitch = 0.08 * stride; spX = lean * 0.8 + 0.13 * stride; spY = Math.cos(g) * 0.07 * stride;
      this._solveLegIK(-Math.cos(gL) * 0.23 * stride, -0.74 - cr * 0.7 + (dL - ikDrop) + Math.max(0, Math.sin(gL)) * 0.14 * stride, this._ikL);
      this._solveLegIK(-Math.cos(gR) * 0.23 * stride, -0.74 - cr * 0.7 + (dR - ikDrop) + Math.max(0, Math.sin(gR)) * 0.14 * stride, this._ikR);
      hipL = this._ikL.hip - pelPitch; knL = this._ikL.knee; akL = -(this._ikL.hip + knL) - slL + Math.cos(gL) * 0.22 * stride;
      hipR = this._ikR.hip - pelPitch; knR = this._ikR.knee; akR = -(this._ikR.hip + knR) - slR + Math.cos(gR) * 0.22 * stride;
      shLx = Math.cos(g) * 0.42 * stride - 0.12; shRx = Math.cos(g + 0.25) * 0.42 * stride - 0.12; shLz = 0.34; shRz = -0.34;
      elLx = -0.78 - Math.max(0, -shLx) * 0.25; elRx = -0.78 - Math.max(0, -shRx) * 0.25;
    } else if (eff === 'walk') {
      const med = this._gaitStyle === 'medG', sL = Math.sin(g), cL = Math.cos(g), ampZ = (med ? 0.32 : 0.26) * stride, liftA = (med ? 0.21 : 0.145) * stride;
      const bob = (med ? Math.abs(sL) * 0.11 - 0.045 : Math.abs(sL) * 0.052 - 0.015) * stride, swA = (med ? 0.66 : 0.52) * stride;
      pelY = 0.88 + ikDrop + bob; pelX = cL * 0.024 * stride; pelZ = sL * (med ? 0.068 : 0.05) * stride; pelYrot = cL * (med ? 0.11 : 0.085) * stride;
      pelPitch = lean * 0.28 + (med ? 0.06 : 0.03) * stride; spX = lean * 0.72 + (med ? 0.08 : 0.04) * stride; spY = -cL * (med ? 0.20 : 0.16) * stride;
      this._solveLegIK(-cL * ampZ, -0.74 - bob * 0.55 + (dL - ikDrop) + Math.max(0, sL) * liftA, this._ikL);
      this._solveLegIK(cL * ampZ, -0.74 - bob * 0.55 + (dR - ikDrop) + Math.max(0, -sL) * liftA, this._ikR);
      hipL = this._ikL.hip - pelPitch; knL = this._ikL.knee; akL = -(this._ikL.hip + knL) - slL + cL * (cL > 0 ? 0.3 : 0.2) * stride;
      hipR = this._ikR.hip - pelPitch; knR = this._ikR.knee; akR = -(this._ikR.hip + knR) - slR - cL * (cL < 0 ? 0.3 : 0.2) * stride;
      shLx = -cL * swA; shRx = cL * swA; shLz = med ? 0.18 : 0.12; shRz = -shLz; elLx = -0.58 - Math.max(0, -shLx) * 0.58; elRx = -0.58 - Math.max(0, -shRx) * 0.58;
    } else if (eff === 'jet') {
      pelY = 0.90 + Math.sin(t * 4.5) * 0.05; pelPitch = 0.14 + lean * 0.35; spX = 0.24 + lean * 0.7; hdX = -0.22;
      hipL = 0.24 + Math.sin(t * 4.2) * 0.07; knL = 0.44; akL = 0.26; hipR = 0.12 + Math.cos(t * 4.2) * 0.07; knR = 0.30; akR = 0.24;
      shLx = shRx = 0.16; shLz = 0.46; shRz = -0.46; elLx = elRx = -0.48;
    } else if (eff === 'jump' || eff === 'fall') {
      if (velY > 1) { pelY = 0.92; spX = -0.06; hipL = -0.32; knL = 0.46; akL = 0.25; hipR = 0.14; knR = 0.16; akR = 0.30; shLx = -0.45; shRx = -0.3; shLz = 0.34; shRz = -0.34; elLx = elRx = -0.55; }
      else if (eff === 'fall') { pelY = 0.84; spX = 0.18; hipL = -0.48; knL = 0.76; akL = -0.18; hipR = -0.40; knR = 0.66; akR = -0.16; shLx = shRx = -0.42; shLz = 0.48; shRz = -0.48; elLx = elRx = -0.72; hdX = 0.16; }
      else { pelY = 0.90; spX = 0.05; hipL = -0.22; knL = 0.42; akL = 0.1; hipR = -0.30; knR = 0.56; akR = 0.14; shLx = -0.15; shRx = -0.22; shLz = 0.42; shRz = -0.42; elLx = elRx = -0.62; }
    } else if (eff === 'drive') {
      pelY = 0.72; spX = 0.08; hipL = hipR = -1.25; knL = knR = 1.25; akL = akR = 0.08; shLx = shRx = -0.96; shLz = 0.12; shRz = -0.12; elLx = elRx = -0.34;
    } else if (eff === 'happy') {
      const hp = Math.abs(Math.sin(t * 7.2)); pelY = 0.88 + hp * 0.36; hipL = -hp * 0.25; knL = hp * 0.55 + 0.06; hipR = -hp * 0.18; knR = hp * 0.42 + 0.06;
      shLz = 2.25 + Math.sin(t * 14) * 0.24; shRz = -2.35 - Math.sin(t * 14) * 0.28; elLx = -0.38; elRx = -0.45 + Math.sin(t * 14) * 0.2; hdZ = Math.sin(t * 7) * 0.12; hdX = -0.12;
    } else {
      const shift = Math.sin(t * 0.75) * 0.018; pelX = shift; pelZ = -shift * 1.4; spZ = shift * 1.2;
      if (wantIK) {
        this._solveLegIK(0, -0.74 + (dL - ikDrop), this._ikL); this._solveLegIK(0, -0.74 + (dR - ikDrop), this._ikR);
        hipL = this._ikL.hip; knL = this._ikL.knee; akL = -(hipL + knL) - slL; hipR = this._ikR.hip; knR = this._ikR.knee; akR = -(hipR + knR) - slR;
      }
      const cyc = t % 6.2, idx = Math.floor(t / 6.2) % 3, w = cyc < 1.9 ? Math.sin((cyc / 1.9) * Math.PI) : 0;
      if (cyc >= 1.9) hdY = Math.sin(t * 0.8) * 0.09;
      else if (idx === 0) { hdX = -0.28 * w; hdY = 0.22 * w; spX = -0.05 * w; }
      else if (idx === 1) { shLx = -0.80 * w; shLz = 0.13 + 0.12 * w; elLx = -0.22 - 0.92 * w; faLy = -0.45 * w; hdX = 0.24 * w; hdY = 0.32 * w; }
      else hdY = Math.sin((cyc / 1.9) * Math.PI * 2) * 0.36;
    }
    if ((opts.scanning || demoSci) && eff !== 'drive') { shRx = -0.92; shRz = -0.14; elRx = -0.44; }
    if (demoP === 'drone') { hdY = -0.32 + Math.sin(t * 1.4) * 0.18; hdX = -0.16; }
    if (opts.lookTarget && eff !== 'happy') {
      const dx = opts.lookTarget.x - this.root.position.x, dy = opts.lookTarget.y - (this.root.position.y + 1.62), dz = opts.lookTarget.z - this.root.position.z, dH = Math.hypot(dx, dz);
      if (dH > 0.25 && dH < 30) {
        let rel = Math.atan2(dx, dz) - this.root.rotation.y; while (rel > Math.PI) rel -= Math.PI * 2; while (rel < -Math.PI) rel += Math.PI * 2;
        if (Math.abs(rel) < 1.75) { hdY = clamp(rel, -0.82, 0.82); hdX = clamp(-Math.atan2(dy, dH), -0.42, 0.38); }
      }
    }
    const a = step > 0 ? 1 - Math.exp(-(eff === 'drive' ? 28 : eff === 'walk' ? 18 : 10) * step) : 1, bl = (c, v) => c + (v - c) * a, br = 1 + Math.sin(t * 2.1) * 0.013;
    P.pelvis.position.set(bl(P.pelvis.position.x, pelX), bl(P.pelvis.position.y, pelY), 0);
    P.pelvis.rotation.set(bl(P.pelvis.rotation.x, pelPitch), bl(P.pelvis.rotation.y, pelYrot), bl(P.pelvis.rotation.z, pelZ));
    P.spine.rotation.set(bl(P.spine.rotation.x, spX), bl(P.spine.rotation.y, spY), bl(P.spine.rotation.z, spZ));
    P.chest.scale.set(1, br, br); P.head.rotation.set(bl(P.head.rotation.x, hdX), bl(P.head.rotation.y, hdY), bl(P.head.rotation.z, hdZ));
    P.hipL.rotation.x = bl(P.hipL.rotation.x, hipL); P.kneeL.rotation.x = bl(P.kneeL.rotation.x, knL); P.ankleL.rotation.x = bl(P.ankleL.rotation.x, akL);
    P.hipR.rotation.x = bl(P.hipR.rotation.x, hipR); P.kneeR.rotation.x = bl(P.kneeR.rotation.x, knR); P.ankleR.rotation.x = bl(P.ankleR.rotation.x, akR);
    P.shoulderL.rotation.x = bl(P.shoulderL.rotation.x, shLx); P.shoulderL.rotation.z = bl(P.shoulderL.rotation.z, shLz); P.elbowL.rotation.x = bl(P.elbowL.rotation.x, elLx); P.forearmL.rotation.y = bl(P.forearmL.rotation.y, faLy);
    P.shoulderR.rotation.x = bl(P.shoulderR.rotation.x, shRx); P.shoulderR.rotation.z = bl(P.shoulderR.rotation.z, shRz); P.elbowR.rotation.x = bl(P.elbowR.rotation.x, elRx);
    if (P.antenna) P.antenna.rotation.x = bl(P.antenna.rotation.x, -lean * 0.55 - Math.sin(t * 5) * 0.04);
    if (this._clearVisor && P.eyeL) {
      this._blinkT -= step; if (this._blinkT < -0.12) this._blinkT = 2.6 + ((t * 1.7) % 2.8);
      P.eyeL.scale.y = P.eyeR.scale.y = this._blinkT < 0 ? 0.12 : 1;
      const bw = eff === 'happy' ? 0.24 : opts.scanning ? -0.14 : 0.06; P.browL.rotation.z = bw; P.browR.rotation.z = -bw;
    }
    if (this._groundPool && this._groundPoolMat) {
      const noSurfacePreview = opts.groundY === undefined && opts.grounded === undefined && this._headlamp <= 0.32;
      if (eff === 'drive' || noSurfacePreview || this._headlamp <= 0.20) {
        this._airFade = 0;
        this._groundPool.visible = false;
      } else {
        const airH = Number.isFinite(opts.groundY) ? Math.max(0, this.root.position.y - opts.groundY) : (opts.grounded === false ? 3.5 : 0);
        this._airFade = clamp(1 - (airH - 0.7) / 3.8, 0, 1);
        this._groundPoolMat.uniforms.uAirFade.value = this._airFade;
        this._groundPool.visible = this._airFade > 0.01;
        if (this._groundPool.visible) {
          const aimLocalY = P.head.rotation.y * 0.65;
          const distAhead = 3.25 + clamp(-P.head.rotation.x * 1.4, -0.55, 0.85);
          const lx = Math.sin(aimLocalY) * distAhead, lz = Math.cos(aimLocalY) * distAhead;
          let ly = 0.045 - airH, rx = 0, rz = 0;
          if (getH) {
            const aimW = this.root.rotation.y + aimLocalY, sy = Math.sin(aimW), cy = Math.cos(aimW);
            const wx = this.root.position.x, wz = this.root.position.z;
            const hNear = getH(wx + sy * 1.8, wz + cy * 1.8);
            const hMid = getH(wx + sy * distAhead, wz + cy * distAhead);
            const hFar = getH(wx + sy * 4.8, wz + cy * 4.8);
            const hL = getH(wx + sy * distAhead + cy * 1.15, wz + cy * distAhead - sy * 1.15);
            const hR = getH(wx + sy * distAhead - cy * 1.15, wz + cy * distAhead + sy * 1.15);
            ly = Math.max(hMid, (hNear + hFar) * 0.5) - this.root.position.y + 0.065;
            rx = clamp(-Math.atan2(hFar - hNear, 3.0), -0.45, 0.45);
            rz = clamp(Math.atan2(hL - hR, 2.3), -0.35, 0.35);
          }
          this._groundPool.position.set(lx, ly, lz);
          this._groundPool.rotation.set(rx, aimLocalY, rz);
        }
      }
    }
  }

  getJointSnapshot() {
    const P = this.parts;
    return { kneeL: P.kneeL ? P.kneeL.rotation.x : 0, kneeR: P.kneeR ? P.kneeR.rotation.x : 0, elbowL: P.elbowL ? P.elbowL.rotation.x : 0, elbowR: P.elbowR ? P.elbowR.rotation.x : 0, pelvisY: P.pelvis ? P.pelvis.position.y : 0.88, footDeltaY: this._footDeltaY, gaitStyle: this._gaitStyle, spineTwist: P.spine ? P.spine.rotation.y : 0 };
  }
}

// CompanionDrone — Sleek EVE-inspired AI micro-probe over the right shoulder
class CompanionDrone {
  constructor(accentColor = 0x45ebff) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this._ready = false; this._vel = new THREE.Vector3();
    const G = GEO, H = Math.PI / 2, ap = (p, g, m, pos, sc, rot) => addPart(p, g, m, pos, rot ? { scale: sc, rot } : { scale: sc });
    const dkM = sciFiMat(0x182030, { roughness: 0.28, metalness: 0.86, env: 0.6 });
    const prM = sciFiMat(0xedf3fb, { roughness: 0.22, metalness: 0.26, rimColor: accentColor, rimStrength: 0.35, env: 0.45 });
    const hlM = new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    ap(this.body, G.dodeca, dkM, [0, 0, 0], 0.155);
    ap(this.body, G.sphere, prM, [0, 0.055, -0.01], [0.175, 0.115, 0.17]); ap(this.body, G.sphere, prM, [0, -0.055, -0.015], [0.15, 0.095, 0.155]);
    for (const s of [-1, 1]) ap(this.body, G.box, dkM, [s * 0.18, 0, -0.03], [0.055, 0.025, 0.12], [0, 0, s * 0.22]);
    ap(this.body, G.cyl, dkM, [0, 0.005, 0.14], [0.072, 0.035, 0.072], [H, 0, 0]);
    this._eye = ap(this.body, G.sphere, new THREE.MeshBasicMaterial({ color: accentColor }), [0, 0.005, 0.158], [0.048, 0.048, 0.022]);
    ap(this.body, G.sphere, new THREE.MeshBasicMaterial({ color: 0xffffff }), [0.015, 0.018, 0.178], 0.012);
    this._ringA = ap(this.body, G.torusThin, hlM, [0, 0, 0], 0.255, [H - 0.24, 0, 0]);
    this._ringB = ap(this.body, G.torusThin, hlM, [0, 0, 0], 0.215, [H + 0.3, 0.2, 0]);
    this._thrust = navLight(accentColor, 0.24); this._thrust.position.set(0, -0.19, 0); this.body.add(this._thrust);
    this._spot = ap(this.root, GEO_VOL_BEAM, volBeamMat(accentColor, 0.14), [0, -0.14, 0], [0.7, 0.7, 1.9], [H, 0, 0]);
  }
  setSpotlight(intensity = 0.14) { this._spot.visible = intensity > 0.01; this._spot.material.uniforms.uIntensity.value = clamp(intensity, 0, 0.8); }
  update(dt, t, anchorPos, anchorYaw = 0, interestPos = null, scanning = false) {
    if (!anchorPos) return;
    const step = clamp(dt || 0.016, 0, 0.08), sy = Math.sin(anchorYaw), cy = Math.cos(anchorYaw);
    let tx = anchorPos.x - cy * 1.08 - sy * 0.28 + Math.sin(t * 1.15) * 0.08, ty = anchorPos.y + 2.20 + Math.sin(t * 2.4) * 0.075, tz = anchorPos.z + sy * 1.08 - cy * 0.28 + Math.cos(t * 1.5) * 0.06;
    let lookYaw = anchorYaw + Math.sin(t * 0.9) * 0.18, lookPitch = 0.05;
    if (interestPos) {
      const ix = interestPos.x - tx, iy = interestPos.y - ty, iz = interestPos.z - tz, dist = Math.hypot(ix, iz);
      if (dist > 0.2 && dist < 28) {
        const pull = scanning ? Math.min(1.05, dist * 0.25) : (dist < 10 ? Math.min(0.36, (10 - dist) * 0.055) : 0);
        if (pull > 0) { tx += (ix / dist) * pull; tz += (iz / dist) * pull; ty += clamp(iy / Math.max(dist, 1), -0.25, 0.35) * pull; }
        lookYaw = Math.atan2(ix, iz); lookPitch = clamp(-Math.atan2(iy, dist), -0.55, 0.55);
      }
    }
    // Enforce radial helmet clearance so gaze-pull never sweeps the probe across the visor in tight 3/4 framing
    const hx = tx - anchorPos.x, hz = tz - anchorPos.z, hd = Math.hypot(hx, hz);
    if (hd < 0.92 && ty < anchorPos.y + 2.22) {
      const push = 0.92 / Math.max(hd, 0.01);
      tx = anchorPos.x + (hd > 0.01 ? hx * push : -cy * 0.92);
      tz = anchorPos.z + (hd > 0.01 ? hz * push : sy * 0.92);
    }
    if (!this._ready) { this.root.position.set(tx, ty, tz); this._ready = true; }
    const px = this.root.position.x, py = this.root.position.y, pz = this.root.position.z;
    const nx = damp(px, tx, scanning ? 6.5 : 4.6, step), ny = damp(py, ty, 5.2, step), nz = damp(pz, tz, scanning ? 6.5 : 4.6, step), inv = 1 / Math.max(step, 1e-4);
    this._vel.set((nx - px) * inv, (ny - py) * inv, (nz - pz) * inv); this.root.position.set(nx, ny, nz);
    let dy = lookYaw - this.body.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.body.rotation.y += dy * (1 - Math.exp(-7 * step));
    this.body.rotation.x = damp(this.body.rotation.x, lookPitch + clamp(Math.hypot(this._vel.x, this._vel.z) * 0.03, 0, 0.22), 7, step);
    this._ringA.rotation.z += step * (scanning ? 3.2 : 1.35); this._ringB.rotation.z -= step * (scanning ? 4.4 : 1.9);
    const p = 0.86 + Math.sin(t * (scanning ? 12 : 4.2)) * 0.14; this._eye.scale.set(0.048 * p, 0.048 * p, 0.022);
    this._thrust.scale.setScalar(0.2 + Math.sin(t * 24) * 0.04);
  }
  dispose() { disposeChildren(this.root); }
}

// FootprintTrail — Pool of 64 instanced fading boot-tread decals on terrain
class FootprintTrail {
  constructor(opts = {}, legacyColor = null) {
    const parent = (opts && opts.isObject3D && typeof opts.add === 'function') ? opts : null;
    const cfg = parent ? { color: legacyColor ?? 0x161210 } : (opts || {});
    const { max = 64, lifetime = 32, color = 0x161210, opacity = 0.74 } = cfg;
    this.max = max; this.lifetime = lifetime; this._cursor = 0; this._side = 1; this._hasLast = false; this._lastX = 0; this._lastZ = 0;
    this._born = new Float32Array(max).fill(-1e5); this._alphas = new Float32Array(max);
    this._vN = new THREE.Vector3(); this._vF = new THREE.Vector3(); this._vX = new THREE.Vector3(); this._mat = new THREE.Matrix4();
    const geo = new THREE.PlaneGeometry(0.28, 0.42); geo.rotateX(-Math.PI / 2);
    this._alphaAttr = new THREE.InstancedBufferAttribute(this._alphas, 1); geo.setAttribute('aAlpha', this._alphaAttr);
    this._shader = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { uTex: { value: TEX_BOOT_TREAD }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
      vertexShader: `attribute float aAlpha; varying vec2 vUv; varying float vAlpha; void main() { vUv = uv; vAlpha = aAlpha; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying float vAlpha; void main() { if (vAlpha < 0.006) discard; vec4 t = texture2D(uTex, vUv); float a = t.a * vAlpha * uOpacity; if (a < 0.008) discard; gl_FragColor = vec4(uColor * (0.42 + 0.58 * t.r), a); }`
    });
    this.mesh = new THREE.InstancedMesh(geo, this._shader, max); this.mesh.frustumCulled = false;
    this._mat.makeScale(0, 0, 0); for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this._mat);
    this.mesh.instanceMatrix.needsUpdate = true; this.root = this.mesh;
    if (parent) parent.add(this.root);
  }
  setColor(hexColor, opacity) { if (hexColor != null) this._shader.uniforms.uColor.value.set(hexColor); if (opacity !== undefined) this._shader.uniforms.uOpacity.value = opacity; }
  stamp(x, z, yaw, getHeight, t, side = null) {
    const s = side ?? (this._side = -this._side), sy = Math.sin(yaw), cy = Math.cos(yaw), fx = x + s * 0.16 * cy, fz = z - s * 0.16 * sy;
    const hC = getHeight ? getHeight(fx, fz) : 0, hX = getHeight ? getHeight(fx + 0.16, fz) : hC, hZ = getHeight ? getHeight(fx, fz + 0.16) : hC;
    this._vN.set(hC - hX, 0.16, hC - hZ).normalize();
    this._vF.set(sy, 0, cy).addScaledVector(this._vN, -(sy * this._vN.x + cy * this._vN.z)).normalize();
    this._vX.crossVectors(this._vN, this._vF).normalize();
    this._mat.makeBasis(this._vX, this._vN, this._vF).setPosition(fx, hC + 0.045, fz);
    const idx = this._cursor; this._cursor = (this._cursor + 1) % this.max; this._born[idx] = t; this._alphas[idx] = 1;
    this.mesh.setMatrixAt(idx, this._mat); this.mesh.instanceMatrix.needsUpdate = true; this._alphaAttr.needsUpdate = true;
  }
  update(t, pos = null, yaw = 0, getHeight = null, grounded = false, speed = 0) {
    if (pos && getHeight && grounded && speed > 0.8 && (!this._hasLast || Math.hypot(pos.x - this._lastX, pos.z - this._lastZ) >= 0.78)) {
      this._lastX = pos.x; this._lastZ = pos.z; this._hasLast = true; this.stamp(pos.x, pos.z, yaw, getHeight, t);
    }
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const age = t - this._born[i], next = (age >= 0 && age < this.lifetime) ? clamp(1 - Math.max(0, age / this.lifetime - 0.45) / 0.55, 0, 1) : 0;
      if (next !== this._alphas[i]) { this._alphas[i] = next; dirty = true; }
    }
    if (dirty) this._alphaAttr.needsUpdate = true;
  }
  clear() { this._born.fill(-1e5); this._alphas.fill(0); this._hasLast = false; this._alphaAttr.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); this._shader.dispose(); this.mesh.dispose(); }
}
