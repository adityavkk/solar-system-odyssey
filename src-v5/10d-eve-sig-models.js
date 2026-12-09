// ============================================================================
// 10d-eve-sig-models.js — procedural spacecraft / anomaly models for Cosmic Signatures
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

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
  const whiteM = sciFiMat(0xedf2f7, { roughness: 0.34, metalness: 0.22, emissive: 0x2a303c, emissiveIntensity: 0.22, rimColor: 0xffe8b8, rimStrength: 0.36, env: 0.35 });
  const darkM = sciFiMat(0x1b2230, { roughness: 0.38, metalness: 0.82, emissive: 0x161c28, emissiveIntensity: 0.18, env: 0.45 });
  const goldM = sciFiMat(0xffcf54, { roughness: 0.14, metalness: 0.96, emissive: 0x805510, emissiveIntensity: 0.28, rimColor: 0xfff0b8, rimStrength: 0.42, env: 0.95 });
  const chromeM = sciFiMat(0xbcc8d8, { roughness: 0.2, metalness: 0.92, emissive: 0x202632, emissiveIntensity: 0.18, env: 0.72 });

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
  const kaptonTop = sciFiMat(0xc8d2e6, { roughness: 0.22, metalness: 0.88, emissive: 0x242838, emissiveIntensity: 0.18, rimColor: 0xaab8ff, rimStrength: 0.38, env: 0.82 });
  const kaptonBot = sciFiMat(0x7c5c98, { roughness: 0.28, metalness: 0.82, emissive: 0x241832, emissiveIntensity: 0.18, env: 0.65 });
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
  const darkM = sciFiMat(0x202736, { roughness: 0.35, metalness: 0.82, emissive: 0x241a12, emissiveIntensity: 0.18, env: 0.45 });
  const chromeM = sciFiMat(0xc8d2de, { roughness: 0.18, metalness: 0.94, emissive: 0x26221c, emissiveIntensity: 0.16, env: 0.78 });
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
  const foilM = sciFiMat(0xd4a848, { roughness: 0.22, metalness: 0.9, emissive: 0x4f3810, emissiveIntensity: 0.24, rimColor: 0xffe8a8, rimStrength: 0.38, env: 0.78 });
  const darkM = sciFiMat(0x1b2434, { roughness: 0.35, metalness: 0.8, emissive: 0x141c28, emissiveIntensity: 0.16, env: 0.4 });
  const solarM = sciFiMat(0x0f2d6e, { roughness: 0.14, metalness: 0.88, emissive: 0x0c285e, emissiveIntensity: 0.26, env: 0.72 });
  const whiteM = sciFiMat(0xe8eef6, { roughness: 0.3, metalness: 0.2, emissive: 0x262c36, emissiveIntensity: 0.2 });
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
  const metalRock = sciFiMat(0x8e867c, { roughness: 0.24, metalness: 0.88, emissive: 0x2e261e, emissiveIntensity: 0.22, rimColor: 0xffe4b8, rimStrength: 0.42, env: 0.75 });
  const veinGold = sciFiMat(0xd9b878, { roughness: 0.14, metalness: 0.96, emissive: 0x45300a, emissiveIntensity: 0.28, env: 0.92 });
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

// Deterministic welded displacement: quantizes input (x, y, z) so shared
// corners on non-indexed polyhedra and UV seams stay seamlessly welded.
function displaceWelded(geo, fn) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = Math.round(pos.getX(i) * 1e5) * 1e-5;
    const y = Math.round(pos.getY(i) * 1e5) * 1e-5;
    const z = Math.round(pos.getZ(i) * 1e5) * 1e-5;
    const r = Math.hypot(x, y, z) || 1;
    const out = fn(x, y, z, x / r, y / r, z / r);
    pos.setXYZ(i, out[0], out[1], out[2]);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 9. Hubble Space Telescope — silver optical tube, stepped aft shroud, hinged
//    aperture door, glowing blue mirror inside, twin gold-framed solar wings, HGA dishes
function buildHubbleModel() {
  const g = new THREE.Group();
  const silverM = sciFiMat(0xdfe8f2, { roughness: 0.15, metalness: 0.92, emissive: 0x2c3442, emissiveIntensity: 0.24, rimColor: 0xc8e8ff, rimStrength: 0.48, env: 0.94 });
  const aftM = sciFiMat(0xcbd3de, { roughness: 0.22, metalness: 0.88, emissive: 0x2c2822, emissiveIntensity: 0.2, rimColor: 0xffe8c6, rimStrength: 0.36, env: 0.82 });
  const goldM = sciFiMat(0xf5c44c, { roughness: 0.14, metalness: 0.96, emissive: 0x624308, emissiveIntensity: 0.3, rimColor: 0xfff0b8, rimStrength: 0.44, env: 0.94 });
  const darkM = sciFiMat(0x161e2c, { roughness: 0.42, metalness: 0.72, emissive: 0x101824, emissiveIntensity: 0.16 });
  const solarM = sciFiMat(0x123e8c, { roughness: 0.14, metalness: 0.86, emissive: 0x102f6e, emissiveIntensity: 0.38, rimColor: 0x8ad2ff, rimStrength: 0.46, env: 0.82 });
  const glassM = sciFiMat(0x5ad0ff, { roughness: 0.05, metalness: 0.88, emissive: 0x1e8ef0, emissiveIntensity: 0.85, rimColor: 0xd0f4ff, rimStrength: 0.7, env: 1.0 });
  const whiteM = sciFiMat(0xf0f4fa, { roughness: 0.28, metalness: 0.2, emissive: 0x2c3240, emissiveIntensity: 0.24 });

  // Forward silver cylindrical optical tube (+Z points toward target sky)
  addPart(g, new THREE.CylinderGeometry(0.46, 0.46, 1.56, 24), silverM, [0, 0, 0.42], { rot: [Math.PI / 2, 0, 0] });
  // Crisp foil thermal-blanket seam bands along forward light shield
  for (const bz of [-0.05, 0.42, 0.88, 1.18]) {
    addPart(g, GEO.torusThin, bz === 1.18 ? goldM : aftM, [0, 0, bz], { scale: 0.465 });
  }
  // Stepped tapered transition collar & wider aft shroud (instrument bay)
  addPart(g, new THREE.CylinderGeometry(0.46, 0.62, 0.20, 24), aftM, [0, 0, -0.26], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.62, 0.60, 1.08, 24), aftM, [0, 0, -0.88], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.54, 0.46, 0.16, 20), silverM, [0, 0, -1.46], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, goldM, [0, 0, -0.36], { scale: 0.625 });
  addPart(g, GEO.torusThin, goldM, [0, 0, -1.36], { scale: 0.605 });
  // Radial avionics / fine-guidance servicing bay doors around equipment ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addPart(g, GEO.box, i % 2 ? silverM : goldM, [Math.cos(a) * 0.57, Math.sin(a) * 0.57, -0.62], {
      scale: [0.14, 0.34, 0.52],
      rot: [0, 0, a]
    });
  }

  // Dark inner baffle + glowing blue glass mirror aperture recessed inside front mouth
  addPart(g, new THREE.CylinderGeometry(0.41, 0.41, 0.10, 24), darkM, [0, 0, 1.16], { rot: [Math.PI / 2, 0, 0] });
  const mirrorDisc = addPart(g, GEO.disc, glassM, [0, 0, 1.205], { scale: 0.37 });
  addPart(g, GEO.torusThin, glassM, [0, 0, 1.21], { scale: 0.38 });
  // Secondary mirror spider hub & cross vanes silhouetted against glowing blue glass
  addPart(g, GEO.cyl, darkM, [0, 0, 1.22], { scale: [0.09, 0.04, 0.09], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.box, darkM, [0, 0, 1.218], { scale: [0.74, 0.018, 0.018] });
  addPart(g, GEO.box, darkM, [0, 0, 1.218], { scale: [0.018, 0.74, 0.018] });

  // Hinged angled aperture door swung up & forward as a sun-visor lid
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0, 0.46, 1.19);
  doorPivot.rotation.x = -0.62;
  addPart(doorPivot, new THREE.CylinderGeometry(0.47, 0.47, 0.042, 24), silverM, [0, 0.01, 0.47]);
  addPart(doorPivot, new THREE.CylinderGeometry(0.42, 0.42, 0.02, 24), darkM, [0, -0.012, 0.47]);
  addPart(doorPivot, GEO.box, goldM, [0, 0, 0.02], { scale: [0.28, 0.07, 0.09] });
  g.add(doorPivot);

  // Twin articulated dark-blue solar array wings with crisp gold bus frames
  const wings = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(s * 0.52, 0, -0.08);
    // Root yoke boom
    addPart(wg, GEO.cyl, goldM, [s * 0.24, 0, 0], { scale: [0.045, 0.48, 0.045], rot: [0, 0, Math.PI / 2] });
    // Center torque spine + outer gold perimeter frame bars
    addPart(wg, GEO.box, goldM, [s * 1.16, 0, 0], { scale: [1.56, 0.036, 0.05] });
    addPart(wg, GEO.box, goldM, [s * 1.16, 0, 0.35], { scale: [1.56, 0.032, 0.032] });
    addPart(wg, GEO.box, goldM, [s * 1.16, 0, -0.35], { scale: [1.56, 0.032, 0.032] });
    for (const rx of [0.39, 0.78, 1.16, 1.54, 1.93]) {
      addPart(wg, GEO.box, goldM, [s * rx, 0, 0], { scale: [0.028, 0.032, 0.72] });
    }
    // Dual dark-blue rigid solar blankets flanking center gold spine
    addPart(wg, GEO.box, solarM, [s * 1.16, 0, 0.175], { scale: [1.52, 0.022, 0.29] });
    addPart(wg, GEO.box, solarM, [s * 1.16, 0, -0.175], { scale: [1.52, 0.022, 0.29] });
    wg.rotation.x = 0.28;
    g.add(wg);
    wings.push(wg);
  }

  // Twin deployable high-gain S-band dish antennas (top & bottom masts)
  for (const sy of [-1, 1]) {
    addPart(g, GEO.cyl, silverM, [0, sy * 0.84, 0.06], { scale: [0.026, 0.82, 0.026] });
    const dPos = [0, sy * 1.28, 0.06];
    addPart(g, GEO_PARABOLA, whiteM, dPos, {
      scale: 0.25,
      rot: [sy > 0 ? -Math.PI * 0.42 : Math.PI * 0.42, 0, 0]
    });
    addPart(g, GEO.sphere, goldM, [0, sy * 1.38, 0.09], { scale: 0.048 });
  }

  const glint = navLight(0xb8e0ff, 0.78);
  glint.position.set(0, 0, 1.34);
  g.add(glint);
  const beacon = navLight(0xffe6a0, 0.34);
  beacon.position.set(0, 0.68, -0.92);
  g.add(beacon);

  g.userData.anim = (t) => {
    glint.material.opacity = 0.36 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2.1));
    beacon.material.opacity = 0.22 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + 1.2), 4);
    const track = 0.28 + Math.sin(t * 0.35) * 0.12;
    wings[0].rotation.x = track;
    wings[1].rotation.x = track;
    mirrorDisc.rotation.z = t * 0.15;
  };
  return g;
}

// 10. Lunar Gateway Outpost — modular HALO & I-HAB pressurized cylinders, radial
//     docking node ring, glowing cupola viewport, massive gold-framed blue solar wings,
//     and pulsing cyan xenon ion plume tips
function buildGatewayModel() {
  const g = new THREE.Group();
  const whiteM = sciFiMat(0xecf2f8, { roughness: 0.26, metalness: 0.38, emissive: 0x2c3442, emissiveIntensity: 0.26, rimColor: 0xb0f2ff, rimStrength: 0.44, env: 0.52 });
  const silverM = sciFiMat(0xbdccd9, { roughness: 0.2, metalness: 0.88, emissive: 0x222e3c, emissiveIntensity: 0.22, rimColor: 0xd0f4ff, rimStrength: 0.38, env: 0.84 });
  const goldM = sciFiMat(0xf5c348, { roughness: 0.14, metalness: 0.95, emissive: 0x624208, emissiveIntensity: 0.3, rimColor: 0xfff0b8, rimStrength: 0.45, env: 0.94 });
  const darkM = sciFiMat(0x1f2a3a, { roughness: 0.38, metalness: 0.78, emissive: 0x141d2b, emissiveIntensity: 0.18 });
  const solarM = sciFiMat(0x10449c, { roughness: 0.13, metalness: 0.88, emissive: 0x0f3880, emissiveIntensity: 0.42, rimColor: 0x7ef0ff, rimStrength: 0.52, env: 0.84 });
  const cupolaM = sciFiMat(0x8af8ff, { roughness: 0.06, metalness: 0.4, emissive: 0x3ce0ff, emissiveIntensity: 0.92, rimColor: 0xffffff, rimStrength: 0.6 });
  const plumeM = new THREE.MeshBasicMaterial({
    color: 0x66f0ff, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });

  // Aft PPE (Power & Propulsion Element) octagonal gold/silver bus
  addPart(g, new THREE.CylinderGeometry(0.38, 0.42, 0.74, 8), goldM, [0, 0, -1.16], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.43, 0.43, 0.14, 16), silverM, [0, 0, -0.76], { rot: [Math.PI / 2, 0, 0] });
  // Vertical white thermal radiator wings on PPE
  for (const sy of [-1, 1]) {
    addPart(g, GEO.box, whiteM, [0, sy * 0.74, -1.14], { scale: [0.026, 0.72, 0.44] });
    addPart(g, GEO_PARABOLA, whiteM, [sy * 0.28, sy * 0.46, -0.92], { scale: 0.19, rot: [sy > 0 ? -1.1 : 1.1, 0, 0] });
  }

  // Triple Hall-effect xenon ion thrusters & subtle cyan tapered plume tips (CylinderGeometry only!)
  const plumes = [];
  const nozzles = [[0, 0.17, -1.58], [-0.16, -0.11, -1.58], [0.16, -0.11, -1.58]];
  for (const [nx, ny, nz] of nozzles) {
    addPart(g, new THREE.CylinderGeometry(0.085, 0.105, 0.14, 14), darkM, [nx, ny, nz], { rot: [Math.PI / 2, 0, 0] });
    addPart(g, GEO.torusThin, cupolaM, [nx, ny, nz - 0.065], { scale: 0.072 });
    const pMat = plumeM.clone();
    const pm = addPart(g, new THREE.CylinderGeometry(0.012, 0.095, 0.72, 12, 1, true), pMat, [nx, ny, nz - 0.42], {
      rot: [-Math.PI / 2, 0, 0]
    });
    plumes.push(pm);
  }
  const ionGlow = makeCoronaSprite(1.35, 0x56ecff, 0.52);
  ionGlow.position.set(0, 0, -1.78);
  g.add(ionGlow);

  // HALO (Habitation & Logistics Outpost) pressurized cylinder
  addPart(g, new THREE.CylinderGeometry(0.41, 0.41, 1.04, 20), whiteM, [0, 0, -0.18], { rot: [Math.PI / 2, 0, 0] });
  for (const hz of [-0.52, -0.18, 0.14]) {
    addPart(g, GEO.torusThin, silverM, [0, 0, hz], { scale: 0.42 });
  }

  // Radial Docking Node Ring between HALO & I-HAB
  addPart(g, new THREE.CylinderGeometry(0.48, 0.48, 0.36, 18), silverM, [0, 0, 0.48], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, goldM, [0, 0, 0.48], { scale: 0.54 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const px = Math.cos(a) * 0.52, py = Math.sin(a) * 0.52;
    addPart(g, new THREE.CylinderGeometry(0.15, 0.19, 0.22, 14), darkM, [px, py, 0.48], {
      rot: [0, 0, a - Math.PI / 2]
    });
    addPart(g, GEO.torusThin, silverM, [Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0.48], {
      scale: 0.14,
      rot: [Math.PI / 2 * Math.abs(Math.sin(a)), Math.PI / 2 * Math.abs(Math.cos(a)), 0]
    });
  }
  // Glowing dorsal observation cupola viewport mounted atop radial node
  addPart(g, new THREE.CylinderGeometry(0.18, 0.24, 0.18, 8), silverM, [0, 0.66, 0.48]);
  addPart(g, GEO.sphere, cupolaM, [0, 0.74, 0.48], { scale: [0.16, 0.10, 0.16] });
  addPart(g, GEO.torusThin, darkM, [0, 0.74, 0.48], { scale: 0.165, rot: [Math.PI / 2, 0, 0] });

  // Forward I-HAB (International Habitat) wider gleaming cylinder + forward cupola viewport
  addPart(g, new THREE.CylinderGeometry(0.46, 0.46, 0.92, 20), whiteM, [0, 0, 1.12], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.24, 0.46, 0.22, 20), silverM, [0, 0, 1.69], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, goldM, [0, 0, 0.88], { scale: 0.47 });
  addPart(g, GEO.torusThin, goldM, [0, 0, 1.38], { scale: 0.47 });
  // Glowing side windows + forward docking viewport dome
  for (const sx of [-1, 1]) {
    addPart(g, GEO.box, cupolaM, [sx * 0.455, 0.08, 1.12], { scale: [0.025, 0.11, 0.22] });
  }
  addPart(g, GEO.sphere, cupolaM, [0, 0, 1.80], { scale: [0.16, 0.16, 0.08] });
  // Compact Canadarm3 articulated robotic arm along lower-left hull
  addPart(g, GEO.cyl, whiteM, [-0.52, -0.32, 0.95], { scale: [0.028, 0.68, 0.028], rot: [0.65, 0, 0.35] });
  addPart(g, GEO.sphere, goldM, [-0.60, -0.44, 1.24], { scale: 0.048 });
  addPart(g, GEO.cyl, whiteM, [-0.48, -0.46, 1.48], { scale: [0.025, 0.52, 0.025], rot: [1.35, 0, -0.45] });

  // Twin massive gold-framed blue ROSA solar electric propulsion wings
  for (const s of [-1, 1]) {
    addPart(g, GEO.cyl, goldM, [s * 0.62, 0, -1.16], { scale: [0.045, 0.55, 0.045], rot: [0, 0, Math.PI / 2] });
    // Roll-out canister & gold outer perimeter frame
    addPart(g, GEO.cyl, silverM, [s * 3.16, 0, -1.16], { scale: [0.055, 0.92, 0.055], rot: [Math.PI / 2, 0, 0] });
    addPart(g, GEO.box, goldM, [s * 1.98, 0, -1.16], { scale: [2.36, 0.035, 0.05] });
    addPart(g, GEO.box, goldM, [s * 1.98, 0, -1.58], { scale: [2.36, 0.032, 0.032] });
    addPart(g, GEO.box, goldM, [s * 1.98, 0, -0.74], { scale: [2.36, 0.032, 0.032] });
    for (let k = 0; k <= 5; k++) {
      addPart(g, GEO.box, goldM, [s * (0.82 + k * 0.46), 0, -1.16], { scale: [0.026, 0.03, 0.86] });
    }
    // Dual deep-blue solar sheets per massive wing
    addPart(g, GEO.box, solarM, [s * 1.98, 0, -1.37], { scale: [2.30, 0.022, 0.36] });
    addPart(g, GEO.box, solarM, [s * 1.98, 0, -0.95], { scale: [2.30, 0.022, 0.36] });
  }

  const navCyan = navLight(0x7ef0ff, 0.48);
  navCyan.position.set(0, 0.86, 0.48);
  g.add(navCyan);
  const navAmber = navLight(0xffd27a, 0.36);
  navAmber.position.set(0, 0.0, 1.92);
  g.add(navAmber);

  g.userData.anim = (t) => {
    const pulse = 0.86 + 0.18 * Math.sin(t * 7.5);
    for (let i = 0; i < plumes.length; i++) {
      const p = 0.85 + 0.22 * Math.sin(t * 8.2 + i * 2.1);
      plumes[i].scale.set(1, p, 1);
      plumes[i].material.opacity = 0.45 + 0.25 * Math.sin(t * 6.4 + i * 1.8);
    }
    ionGlow.scale.setScalar(1.28 * pulse);
    navCyan.material.opacity = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.4));
    navAmber.material.opacity = 0.25 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.8 + 1.5), 4);
    g.rotation.z = Math.sin(t * 0.22) * 0.08;
  };
  return g;
}

// 11. 101955 Bennu & OSIRIS-REx — spinning faceted diamond spinning-top rubble-pile
//     asteroid (welded deterministic trig displacement + boulders) flanked by hovering
//     gold-foil OSIRIS-REx reaching its TAGSAM sampling arm toward the surface
const GEO_BENNU = (() => {
  const raw = new THREE.OctahedronGeometry(1.16, 2);
  displaceWelded(raw, (x, y, z, nx, ny, nz) => {
    // Authentic diamond spinning-top profile: flattened poles + sharp equatorial ridge
    const ridge = 1.0 + 0.17 * Math.exp(-Math.pow(ny * 4.4, 2));
    const poleFlat = 0.82 + 0.06 * (1 - ny * ny);
    const crag = 1.0
      + 0.075 * Math.sin(nx * 6.2 + nz * 4.7)
      + 0.055 * Math.cos(ny * 7.8 - nx * 5.4) * Math.sin(nz * 6.3)
      + 0.032 * Math.sin((nx - ny + nz) * 11.5);
    return [x * ridge * crag, y * poleFlat * crag, z * ridge * crag];
  });
  return markShared(raw);
})();

function buildBennuModel() {
  const g = new THREE.Group();
  const rockM = sciFiMat(0x64564a, { roughness: 0.84, metalness: 0.14, emissive: 0x36261a, emissiveIntensity: 0.34, rimColor: 0xffd2a4, rimStrength: 0.54 });
  const boulderLightM = sciFiMat(0x887562, { roughness: 0.78, metalness: 0.16, emissive: 0x3a2a1c, emissiveIntensity: 0.3, rimColor: 0xffe0b8, rimStrength: 0.42 });
  const boulderDarkM = sciFiMat(0x463d36, { roughness: 0.88, metalness: 0.12, emissive: 0x261c14, emissiveIntensity: 0.28, rimColor: 0xd4a46a, rimStrength: 0.35 });

  // Spinning faceted diamond rubble-pile asteroid + deterministic surface boulders
  const rockTilt = new THREE.Group();
  rockTilt.rotation.set(0.18, 0, -0.22);
  const rockGroup = new THREE.Group();
  rockGroup.add(new THREE.Mesh(GEO_BENNU, rockM));

  // 18 deterministic rubble boulders (including tall Benben-Saxum-style equatorial hero rocks)
  for (let i = 0; i < 18; i++) {
    const phi = i * 2.39996; // golden angle for balanced even distribution
    const ny = ((i / 17) * 1.66 - 0.83);
    const ringR = Math.sqrt(Math.max(0.05, 1 - ny * ny));
    const ridgeBoost = 1.0 + 0.16 * Math.exp(-Math.pow(ny * 4.4, 2));
    const rad = 1.09 * ridgeBoost + 0.04 * Math.sin(i * 3.7);
    const bx = Math.cos(phi) * ringR * rad;
    const by = ny * 0.84 * 1.08;
    const bz = Math.sin(phi) * ringR * rad;
    const sz = i % 5 === 0 ? 0.21 : 0.09 + (i % 4) * 0.032;
    addPart(rockGroup, i % 2 ? GEO.dodeca : GEO.octa, i % 3 === 0 ? boulderLightM : boulderDarkM, [bx, by, bz], {
      scale: [sz * 1.25, sz * 0.82, sz],
      rot: [i * 1.1, phi, i * 0.65]
    });
  }
  rockTilt.add(rockGroup);
  g.add(rockTilt);

  // Tiny hovering gold-foil OSIRIS-REx spacecraft reaching TAGSAM arm toward Bennu!
  const goldM = sciFiMat(0xffcc44, { roughness: 0.14, metalness: 0.96, emissive: 0x6e4c08, emissiveIntensity: 0.36, rimColor: 0xfff3bc, rimStrength: 0.55, env: 0.96 });
  const whiteM = sciFiMat(0xf0f4fa, { roughness: 0.28, metalness: 0.2, emissive: 0x2c3442, emissiveIntensity: 0.24 });
  const solarM = sciFiMat(0x144296, { roughness: 0.14, metalness: 0.86, emissive: 0x10367c, emissiveIntensity: 0.42, rimColor: 0x7ad0ff, rimStrength: 0.48, env: 0.82 });
  const chromeM = sciFiMat(0xd0dae6, { roughness: 0.18, metalness: 0.92, emissive: 0x242c38, emissiveIntensity: 0.22, env: 0.84 });
  const darkM = sciFiMat(0x282d38, { roughness: 0.45, metalness: 0.65, emissive: 0x1e1812, emissiveIntensity: 0.2 });

  const probePivot = new THREE.Group();
  const basePos = new THREE.Vector3(2.26, 0.46, 0.36);
  const probe = new THREE.Group();
  probe.position.copy(basePos);
  probe.lookAt(0, 0, 0); // +Z points straight toward Bennu's surface

  // Gold-foil cubic bus
  addPart(probe, GEO.box, goldM, [0, 0, 0], { scale: [0.40, 0.38, 0.42] });
  // White high-gain dish on back side (-Z) facing deep space / Earth
  addPart(probe, GEO_PARABOLA, whiteM, [0, 0.04, -0.22], { scale: 0.22, rot: [0, Math.PI, 0] });
  // Sample Return Capsule (SRC) tapered heat-shield cap on dorsal deck (CylinderGeometry frustum)
  addPart(probe, new THREE.CylinderGeometry(0.08, 0.19, 0.11, 16), darkM, [0, 0.24, -0.02]);
  // Twin V-swept blue solar wings flared safely clear of the asteroid surface
  for (const s of [-1, 1]) {
    const sw = new THREE.Group();
    sw.position.set(s * 0.22, 0.06, -0.06);
    sw.rotation.set(0, -s * 0.32, s * 0.38);
    addPart(sw, GEO.box, goldM, [s * 0.34, 0, 0], { scale: [0.68, 0.028, 0.34] });
    addPart(sw, GEO.box, solarM, [s * 0.34, 0.004, 0], { scale: [0.62, 0.026, 0.29] });
    probe.add(sw);
  }
  // Articulated TAGSAM nitrogen-puff sampling arm reaching toward Bennu (+Z)
  addPart(probe, GEO.cyl, chromeM, [0, -0.04, 0.38], { scale: [0.022, 0.38, 0.022], rot: [Math.PI / 2 + 0.1, 0, 0] });
  addPart(probe, GEO.sphere, goldM, [0, -0.06, 0.56], { scale: 0.042 });
  addPart(probe, GEO.cyl, chromeM, [0, -0.04, 0.74], { scale: [0.020, 0.38, 0.020], rot: [Math.PI / 2 - 0.08, 0, 0] });
  // Iconic circular air-filter sampler head disc hovering right above the rubble ridge
  addPart(probe, new THREE.CylinderGeometry(0.115, 0.125, 0.048, 16), whiteM, [0, -0.02, 0.94], { rot: [Math.PI / 2, 0, 0] });
  addPart(probe, GEO.torusThin, goldM, [0, -0.02, 0.96], { scale: 0.115 });
  // Soft nitrogen-sampling / LIDAR targeting shimmer ring under sampler head
  const tagRing = addPart(probe, GEO.torusThin, holoRingMat(0xffd080), [0, -0.02, 1.03], { scale: 0.18 });
  const probeGlint = navLight(0xffdc88, 0.46);
  probeGlint.position.set(0, 0.34, 0.08);
  probe.add(probeGlint);

  probePivot.add(probe);
  g.add(probePivot);

  const radialDir = basePos.clone().normalize();
  const baseDist = basePos.length();
  g.userData.anim = (t) => {
    rockGroup.rotation.y = t * 0.44;
    const hover = Math.sin(t * 1.45) * 0.09;
    probe.position.copy(radialDir).multiplyScalar(baseDist + hover);
    probePivot.rotation.y = Math.sin(t * 0.18) * 0.18;
    const p = (t * 0.9) % 1;
    tagRing.scale.setScalar(0.12 + p * 0.28);
    tagRing.material.uniforms.uAlpha.value = (1 - p) * 0.65;
    probeGlint.material.opacity = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.8));
  };
  return g;
}

// 12. Juno Polar Orbiter — iconic spinning golden hexagonal titanium radiation-vault hub,
//     top white parabolic high-gain dish, and 3 HUGE 120°-spaced Y-shaped deep-blue solar blades
//     with structural frame ribs and magnetometer bar
function buildJunoModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xf5c446, { roughness: 0.14, metalness: 0.96, emissive: 0x664608, emissiveIntensity: 0.32, rimColor: 0xfff2b8, rimStrength: 0.5, env: 0.96 });
  const whiteM = sciFiMat(0xf2f6fc, { roughness: 0.26, metalness: 0.18, emissive: 0x2e3644, emissiveIntensity: 0.26, rimColor: 0xc2e8ff, rimStrength: 0.4 });
  const solarM = sciFiMat(0x0f3d92, { roughness: 0.12, metalness: 0.88, emissive: 0x10367c, emissiveIntensity: 0.44, rimColor: 0x62c8ff, rimStrength: 0.54, env: 0.86 });
  const frameM = sciFiMat(0x9cb2c8, { roughness: 0.24, metalness: 0.86, emissive: 0x1e2b3a, emissiveIntensity: 0.24, env: 0.74 });
  const darkM = sciFiMat(0x1c2536, { roughness: 0.38, metalness: 0.78, emissive: 0x121a28, emissiveIntensity: 0.18 });

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.set(0.56, 0, -0.24);
  const spinGroup = new THREE.Group();

  // Golden hexagonal central bus & titanium radiation-vault crown
  addPart(spinGroup, GEO_HEX, goldM, [0, 0, 0], { scale: [0.74, 0.56, 0.74] });
  addPart(spinGroup, GEO_HEX, darkM, [0, 0.31, 0], { scale: [0.56, 0.08, 0.56] });
  // Aft main-engine skirt collar (CylinderGeometry frustum)
  addPart(spinGroup, new THREE.CylinderGeometry(0.42, 0.26, 0.24, 12), darkM, [0, -0.38, 0]);
  addPart(spinGroup, new THREE.CylinderGeometry(0.11, 0.17, 0.18, 12), frameM, [0, -0.54, 0]);
  // Microwave radiometer white patch antennas on hexagonal bus faces
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    addPart(spinGroup, GEO.box, i % 2 ? whiteM : frameM, [Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65], {
      scale: [0.05, 0.34, 0.42],
      rot: [0, -a, 0]
    });
  }

  // Top white parabolic high-gain antenna dish (+Y) + secondary feed horn
  addPart(spinGroup, GEO_PARABOLA, whiteM, [0, 0.36, 0], { scale: 0.58, rot: [-Math.PI / 2, 0, 0] });
  addPart(spinGroup, GEO.cyl, frameM, [0, 0.82, 0], { scale: [0.06, 0.10, 0.06] });
  addPart(spinGroup, GEO.sphere, goldM, [0, 0.87, 0], { scale: 0.075 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * 0.26, 0.61, Math.sin(a) * 0.26);
    st.lookAt(0, 0.82, 0);
    addPart(st, GEO.cyl, frameM, [0, 0, 0], { scale: [0.014, 0.54, 0.014], rot: [Math.PI / 2, 0, 0] });
    spinGroup.add(st);
  }

  // 3 HUGE 120°-spaced Y-shaped deep-blue solar wing blades with frame ribs!
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Group();
    blade.rotation.y = (i / 3) * Math.PI * 2;
    // Golden deployment yoke hinge
    addPart(blade, GEO.box, goldM, [0.76, 0.04, 0], { scale: [0.22, 0.14, 0.56] });
    // 4 articulated solar segments per blade stretching out to r = 3.45!
    const segLen = 0.64;
    const bladeW = 0.62;
    for (let s = 0; s < 4; s++) {
      const rx = 1.18 + s * (segLen + 0.03);
      addPart(blade, GEO.box, solarM, [rx, 0.04, 0], { scale: [segLen, 0.028, bladeW - 0.06] });
      // Metallic transverse hinge ribs between segments
      addPart(blade, GEO.box, frameM, [rx - segLen * 0.51, 0.04, 0], { scale: [0.032, 0.042, bladeW + 0.03] });
    }
    // End cap rib & dual long side frame rails
    addPart(blade, GEO.box, frameM, [3.52, 0.04, 0], { scale: [0.038, 0.042, bladeW + 0.03] });
    for (const sz of [-bladeW * 0.5, bladeW * 0.5]) {
      addPart(blade, GEO.box, frameM, [2.19, 0.04, sz], { scale: [2.68, 0.038, 0.032] });
    }
    // Fine center stiffening spine
    addPart(blade, GEO.box, goldM, [2.19, 0.044, 0], { scale: [2.64, 0.024, 0.024] });

    // Blade 0 carries Juno's signature protruding magnetometer optical-bench bar!
    if (i === 0) {
      addPart(blade, GEO.box, whiteM, [3.86, 0.04, 0], { scale: [0.66, 0.042, 0.14] });
      addPart(blade, GEO.box, goldM, [3.74, 0.075, 0], { scale: [0.11, 0.07, 0.16] });
      addPart(blade, GEO.box, goldM, [4.12, 0.075, 0], { scale: [0.12, 0.08, 0.18] });
      const tipLight = navLight(0x62c8ff, 0.34);
      tipLight.position.set(4.18, 0.12, 0);
      blade.add(tipLight);
    }
    spinGroup.add(blade);
  }

  const apexGlint = navLight(0x62c8ff, 0.62);
  apexGlint.position.set(0, 0.96, 0);
  spinGroup.add(apexGlint);

  const haloRing = addPart(tiltGroup, GEO.torusThin, holoRingMat(0x62c8ff), [0, 0.04, 0], {
    scale: 1.48, rot: [Math.PI / 2, 0, 0]
  });
  haloRing.material.uniforms.uAlpha.value = 0.16;

  tiltGroup.add(spinGroup);
  g.add(tiltGroup);

  g.userData.anim = (t) => {
    spinGroup.rotation.y = t * 0.72; // authentic spin-stabilized windmill motion
    apexGlint.material.opacity = 0.4 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1));
    haloRing.material.uniforms.uAlpha.value = 0.12 + 0.08 * Math.sin(t * 2.0);
  };
  return g;
}

// 13. Cassini–Huygens Relay — tall golden-Kapton octagonal bus, huge gleaming white HGA dish,
//     copper Huygens-port adapter ring, dual black RTG canisters, slender magnetometer lattice boom
function buildCassiniModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xf0bc42, { roughness: 0.16, metalness: 0.95, emissive: 0x624208, emissiveIntensity: 0.3, rimColor: 0xffeaa8, rimStrength: 0.46, env: 0.94 });
  const copperM = sciFiMat(0xd87e46, { roughness: 0.18, metalness: 0.92, emissive: 0x52260e, emissiveIntensity: 0.32, rimColor: 0xffc490, rimStrength: 0.46, env: 0.88 });
  const whiteM = sciFiMat(0xf4f7fc, { roughness: 0.24, metalness: 0.18, emissive: 0x303644, emissiveIntensity: 0.28, rimColor: 0xfff0c8, rimStrength: 0.42 });
  const blackRtg = sciFiMat(0x242934, { roughness: 0.38, metalness: 0.8, emissive: 0x2c1b10, emissiveIntensity: 0.26 });
  const chromeM = sciFiMat(0xccd8e4, { roughness: 0.18, metalness: 0.94, emissive: 0x242c38, emissiveIntensity: 0.22, env: 0.84 });

  const body = new THREE.Group();

  // Huge gleaming white 4-meter high-gain parabolic dish crowning the top (+Y)
  addPart(body, GEO_PARABOLA, whiteM, [0, 0.92, 0], { scale: 0.88, rot: [-Math.PI / 2, 0, 0] });
  addPart(body, GEO.cyl, whiteM, [0, 1.56, 0], { scale: [0.16, 0.12, 0.16] });
  addPart(body, GEO.cyl, goldM, [0, 1.66, 0], { scale: [0.08, 0.14, 0.08] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * 0.42, 1.28, Math.sin(a) * 0.42);
    st.lookAt(0, 1.56, 0);
    addPart(st, GEO.cyl, whiteM, [0, 0, 0], { scale: [0.022, 0.84, 0.022], rot: [Math.PI / 2, 0, 0] });
    body.add(st);
  }

  // Tall golden-Kapton octagonal spacecraft bus + lower propulsion stack
  addPart(body, new THREE.CylinderGeometry(0.58, 0.60, 0.56, 8), goldM, [0, 0.54, 0]);
  addPart(body, new THREE.CylinderGeometry(0.52, 0.56, 0.18, 12), blackRtg, [0, 0.18, 0]);
  addPart(body, new THREE.CylinderGeometry(0.54, 0.48, 0.94, 12), goldM, [0, -0.36, 0]);
  addPart(body, GEO.torusThin, chromeM, [0, 0.80, 0], { scale: 0.59, rot: [Math.PI / 2, 0, 0] });
  addPart(body, GEO.torusThin, chromeM, [0, -0.80, 0], { scale: 0.49, rot: [Math.PI / 2, 0, 0] });
  // Twin aft main engine nozzle bells (CylinderGeometry frustums)
  for (const sx of [-0.17, 0.17]) {
    addPart(body, new THREE.CylinderGeometry(0.085, 0.155, 0.24, 14), chromeM, [sx, -0.94, 0]);
  }

  // Prominent copper Huygens-port adapter ring mounted on +X flank
  addPart(body, new THREE.CylinderGeometry(0.42, 0.47, 0.12, 20), copperM, [0.54, -0.10, 0], { rot: [0, 0, -Math.PI / 2] });
  addPart(body, GEO.torus, copperM, [0.60, -0.10, 0], { scale: 0.39, rot: [0, Math.PI / 2, 0] });
  addPart(body, GEO.torusThin, goldM, [0.62, -0.10, 0], { scale: 0.22, rot: [0, Math.PI / 2, 0] });
  addPart(body, GEO.sphere, goldM, [0.62, -0.10, 0], { scale: 0.065 });

  // Remote-sensing optical camera pallet (-X/+Z side)
  addPart(body, GEO.box, blackRtg, [-0.62, 0.14, 0.26], { scale: [0.28, 0.24, 0.34] });
  addPart(body, GEO.cyl, chromeM, [-0.74, 0.16, 0.34], { scale: [0.06, 0.16, 0.06], rot: [0, 0, Math.PI / 2] });

  // Dual black finned RTG canisters angled from lower skirt
  for (const ang of [2.15, 4.15]) {
    const rtg = new THREE.Group();
    rtg.position.set(Math.cos(ang) * 0.44, -0.64, Math.sin(ang) * 0.44);
    rtg.rotation.set(0, -ang, -1.92);
    addPart(rtg, new THREE.CylinderGeometry(0.10, 0.115, 0.72, 12), blackRtg, [0, 0.36, 0]);
    for (let f = 0; f < 4; f++) {
      addPart(rtg, GEO.box, blackRtg, [0, 0.36, 0], { scale: [0.28, 0.64, 0.018], rot: [0, (f / 4) * Math.PI, 0] });
    }
    addPart(rtg, GEO.torusThin, copperM, [0, 0.56, 0], { scale: 0.125, rot: [Math.PI / 2, 0, 0] });
    body.add(rtg);
  }

  // Long slender angled magnetometer lattice boom (3 parallel chrome rails + gold spreaders)
  const mag = new THREE.Group();
  mag.position.set(-0.42, -0.12, -0.26);
  mag.rotation.set(0.18, -0.55, 1.28);
  for (let r = 0; r < 3; r++) {
    const ra = (r / 3) * Math.PI * 2;
    addPart(mag, GEO.cyl, chromeM, [Math.cos(ra) * 0.042, 1.48, Math.sin(ra) * 0.042], { scale: [0.010, 2.96, 0.010] });
  }
  for (let k = 1; k <= 6; k++) {
    addPart(mag, GEO.torusThin, goldM, [0, k * 0.44, 0], { scale: 0.048, rot: [Math.PI / 2, 0, 0] });
  }
  addPart(mag, GEO.box, goldM, [0, 2.96, 0], { scale: [0.11, 0.13, 0.11] });
  body.add(mag);

  // 3 slender RPWS radio plasma-wave whip antennas
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.85;
    const w = new THREE.Group();
    w.position.set(Math.cos(a) * 0.46, 0.35, Math.sin(a) * 0.46);
    w.rotation.set(0, -a, -1.28);
    addPart(w, GEO.cyl, chromeM, [0, 0.92, 0], { scale: [0.008, 1.84, 0.008] });
    body.add(w);
  }

  // Warm gold relay telemetry ring pulsing upward out of the giant white dish
  const radioRing = addPart(body, GEO.torusThin, holoRingMat(0xf5d078), [0, 1.72, 0], { scale: 0.38, rot: [Math.PI / 2, 0, 0] });
  const dishDot = navLight(0xf5d078, 0.58);
  dishDot.position.set(0, 1.76, 0);
  body.add(dishDot);

  g.add(body);
  g.userData.anim = (t) => {
    body.rotation.y = t * 0.16;
    const p = (t * 0.42) % 1;
    radioRing.position.y = 1.66 + p * 1.65;
    radioRing.scale.setScalar(0.28 + p * 1.15);
    radioRing.material.uniforms.uAlpha.value = (1 - p) * 0.52;
    dishDot.material.opacity = 0.35 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4), 3);
  };
  return g;
}

// 14. New Horizons Explorer — unmistakable gold-foil grand-piano triangular wedge bus,
//     oversized white high-gain dish on top, angled black finned RTG nuclear boom,
//     and crisp LORRI telescope barrel
const GEO_NH_PIANO = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.96, 0.08);
  s.quadraticCurveTo(-0.92, -0.34, -0.34, -0.66);
  s.lineTo(0.68, -0.58);
  s.quadraticCurveTo(0.92, -0.44, 0.86, 0.04);
  s.lineTo(0.68, 0.58);
  s.quadraticCurveTo(0.32, 0.72, -0.22, 0.54);
  s.quadraticCurveTo(-0.88, 0.34, -0.96, 0.08);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.40, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.045, bevelSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.20, 0);
  geo.computeVertexNormals();
  return markShared(geo);
})();

function buildNewHorizonsModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xffcc42, { roughness: 0.12, metalness: 0.96, emissive: 0x6e4a06, emissiveIntensity: 0.36, rimColor: 0xfff3bc, rimStrength: 0.54, env: 0.98 });
  const whiteM = sciFiMat(0xf4f7fc, { roughness: 0.24, metalness: 0.18, emissive: 0x323846, emissiveIntensity: 0.28, rimColor: 0xffefb8, rimStrength: 0.44 });
  const rtgBlack = sciFiMat(0x202530, { roughness: 0.38, metalness: 0.82, emissive: 0x321e10, emissiveIntensity: 0.3 });
  const chromeM = sciFiMat(0xd2dce8, { roughness: 0.18, metalness: 0.94, emissive: 0x242c38, emissiveIntensity: 0.22, env: 0.86 });
  const opticBlue = sciFiMat(0x4cc4ff, { roughness: 0.06, metalness: 0.86, emissive: 0x1e86e8, emissiveIntensity: 0.78, rimColor: 0xc2f2ff, rimStrength: 0.6 });

  const body = new THREE.Group();

  // Iconic gold-foil grand-piano triangular wedge bus
  body.add(new THREE.Mesh(GEO_NH_PIANO, goldM));
  // Subtle dark thermal radiator louver strip & Ralph/Alice science sensor housing
  addPart(body, GEO.box, rtgBlack, [0.16, 0, -0.60], { scale: [0.58, 0.24, 0.05] });
  addPart(body, GEO.box, whiteM, [0.78, 0.06, -0.22], { scale: [0.22, 0.24, 0.32] });
  // Student Dust Counter underside plate
  addPart(body, GEO.box, chromeM, [0.24, -0.26, 0.28], { scale: [0.42, 0.03, 0.26] });

  // Oversized 2.1m white high-gain antenna dish mounted right on top (+Y)
  addPart(body, GEO_PARABOLA, whiteM, [0.06, 0.27, 0.0], { scale: 0.90, rot: [-Math.PI / 2, 0, 0] });
  // Coaxial smaller medium-gain dish & tripod feed tower
  addPart(body, GEO_PARABOLA, whiteM, [0.06, 0.84, 0.0], { scale: 0.19, rot: [-Math.PI / 2, 0, 0] });
  addPart(body, GEO.cyl, chromeM, [0.06, 0.96, 0.0], { scale: [0.045, 0.14, 0.045] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const st = new THREE.Group();
    st.position.set(0.06 + Math.cos(a) * 0.44, 0.60, Math.sin(a) * 0.44);
    st.lookAt(0.06, 0.88, 0);
    addPart(st, GEO.cyl, chromeM, [0, 0, 0], { scale: [0.018, 0.82, 0.018], rot: [Math.PI / 2, 0, 0] });
    body.add(st);
  }

  // Angled black finned RTG nuclear boom sticking out the narrow side vertex (-X)
  const rtg = new THREE.Group();
  rtg.position.set(-0.92, -0.02, -0.06);
  rtg.rotation.set(0.08, 0.16, 1.74);
  addPart(rtg, new THREE.CylinderGeometry(0.13, 0.19, 0.22, 12), chromeM, [0, 0.10, 0]);
  addPart(rtg, new THREE.CylinderGeometry(0.13, 0.145, 1.12, 14), rtgBlack, [0, 0.72, 0]);
  for (let f = 0; f < 4; f++) {
    addPart(rtg, GEO.box, rtgBlack, [0, 0.72, 0], {
      scale: [0.42, 1.02, 0.024],
      rot: [0, (f / 4) * Math.PI, 0]
    });
  }
  addPart(rtg, GEO.torusThin, sciFiMat(0xc86432, { metalness: 0.7, emissive: 0x66280a, emissiveIntensity: 0.55 }), [0, 1.16, 0], {
    scale: 0.15, rot: [Math.PI / 2, 0, 0]
  });
  addPart(rtg, new THREE.CylinderGeometry(0.09, 0.13, 0.10, 12), chromeM, [0, 1.31, 0]);
  body.add(rtg);

  // Crisp LORRI high-resolution telephoto telescope barrel poking out front-right flank
  const lorri = new THREE.Group();
  lorri.position.set(0.64, -0.02, 0.44);
  lorri.rotation.set(0, 0.72, 0);
  addPart(lorri, new THREE.CylinderGeometry(0.145, 0.155, 0.48, 18), whiteM, [0, 0, 0.18], { rot: [Math.PI / 2, 0, 0] });
  addPart(lorri, GEO.torusThin, chromeM, [0, 0, 0.42], { scale: 0.148 });
  addPart(lorri, GEO.disc, opticBlue, [0, 0, 0.415], { scale: 0.125 });
  body.add(lorri);

  // Amber X-band radio pulse ring exiting the oversized white dish
  const radioRing = addPart(body, GEO.torusThin, holoRingMat(0xffd166), [0.06, 1.08, 0], { scale: 0.36, rot: [Math.PI / 2, 0, 0] });
  const glint = navLight(0xffd166, 0.62);
  glint.position.set(0.06, 1.05, 0);
  body.add(glint);

  g.add(body);
  g.userData.anim = (t) => {
    body.rotation.y = t * 0.24;
    const p = (t * 0.46) % 1;
    radioRing.position.y = 1.02 + p * 1.55;
    radioRing.scale.setScalar(0.26 + p * 1.18);
    radioRing.material.uniforms.uAlpha.value = (1 - p) * 0.56;
    glint.material.opacity = 0.38 + 0.52 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5), 3);
  };
  return g;
}

// 15. 486958 Arrokoth — iconic reddish-rust double-lobed snowman contact binary
//     (larger flattened pancake lobe Wenu welded against smaller slightly tilted lobe Weeyo
//     with a pale bright frosty collar ring at the neck seam)
const GEO_ARROKOTH_WENU = (() => {
  const s = new THREE.SphereGeometry(1, 28, 22);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    // Subunit gentle mounds & slightly polygonal flattened pancake rim
    const lump = 1.0
      + 0.068 * Math.sin(nx * 4.4 + nz * 3.8)
      + 0.048 * Math.cos(nz * 6.2 - ny * 4.1)
      + 0.032 * Math.sin((nx + ny) * 8.5 + nz * 5.2);
    // Gently broaden equatorial pancake profile
    const flatY = 0.46 + 0.05 * Math.cos(nx * 3.1) * Math.cos(nz * 2.9);
    return [x * 1.08 * lump, y * flatY * lump, z * 0.94 * lump];
  });
  return markShared(s);
})();

const GEO_ARROKOTH_WEEYO = (() => {
  const s = new THREE.SphereGeometry(1, 26, 20);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    const lump = 1.0
      + 0.062 * Math.cos(nx * 4.9 - nz * 4.3)
      + 0.044 * Math.sin(ny * 5.8 + nx * 6.1);
    // Iconic Sky (Maryland) shallow impact depression on outer +X/+Z/+Y shoulder
    const dx = nx - 0.64, dy = ny - 0.48, dz = nz - 0.58;
    const d2 = dx * dx + dy * dy + dz * dz;
    const crater = 1.0 - 0.16 * Math.exp(-d2 * 14.0) + 0.045 * Math.exp(-Math.pow(Math.sqrt(d2) - 0.34, 2) * 55.0);
    return [x * 0.74 * lump * crater, y * 0.40 * lump * crater, z * 0.65 * lump * crater];
  });
  return markShared(s);
})();

const GEO_ARROKOTH_COLLAR = (() => {
  const t = new THREE.TorusGeometry(0.42, 0.088, 14, 32);
  t.rotateY(Math.PI / 2);
  displaceWelded(t, (x, y, z, nx, ny, nz) => {
    const w = 1.0 + 0.08 * Math.sin(ny * 7.2 + nz * 5.4);
    return [x * 1.15, y * 0.64 * w, z * 0.98 * w];
  });
  return markShared(t);
})();

function buildArrokothModel() {
  const g = new THREE.Group();
  const tholinM = sciFiMat(0xba5440, { roughness: 0.76, metalness: 0.08, emissive: 0x4c1c14, emissiveIntensity: 0.38, rimColor: 0xffae90, rimStrength: 0.56 });
  const tholinDarkM = sciFiMat(0x8e3a2c, { roughness: 0.84, metalness: 0.06, emissive: 0x36140e, emissiveIntensity: 0.3, rimColor: 0xea8b70, rimStrength: 0.38 });
  const frostCollarM = sciFiMat(0xf4dcd0, { roughness: 0.52, metalness: 0.08, emissive: 0x6a4c40, emissiveIntensity: 0.44, rimColor: 0xfff0e8, rimStrength: 0.52 });

  const tilt = new THREE.Group();
  tilt.rotation.set(0.48, 0.12, -0.24);
  const body = new THREE.Group();

  // Larger flattened pancake lobe: Wenu (-X)
  const wenu = new THREE.Mesh(GEO_ARROKOTH_WENU, tholinM);
  wenu.position.set(-0.62, 0, 0);
  body.add(wenu);
  // Subtle darker & pale tholin surface mottling patches hugging Wenu's flats
  addPart(body, GEO.sphere, tholinDarkM, [-0.88, 0.36, 0.18], { scale: [0.34, 0.14, 0.28], rot: [0.1, 0.4, 0.12] });
  addPart(body, GEO.sphere, frostCollarM, [-0.46, 0.40, -0.32], { scale: [0.18, 0.06, 0.14], rot: [-0.2, 0.5, 0] });
  addPart(body, GEO.sphere, tholinDarkM, [-0.72, -0.36, -0.15], { scale: [0.32, 0.12, 0.26] });

  // Smaller slightly tilted flattened lobe: Weeyo (+X)
  const weeyo = new THREE.Mesh(GEO_ARROKOTH_WEEYO, tholinM);
  weeyo.position.set(0.76, 0.05, 0.03);
  weeyo.rotation.set(0.18, -0.14, 0.15);
  body.add(weeyo);
  // Subtle frosty rim gleam inside Weeyo's Sky crater
  addPart(body, GEO.torusThin, frostCollarM, [1.14, 0.22, 0.32], { scale: 0.17, rot: [0.7, 0.85, 0.2] });

  // Pale bright frosty collar ring seamlessly hugging the neck crease
  const collar = new THREE.Mesh(GEO_ARROKOTH_COLLAR, frostCollarM);
  collar.position.set(0.22, 0.02, 0.01);
  body.add(collar);
  // Inner solid frost fillet so the neck seam is always tight from every angle
  addPart(body, new THREE.CylinderGeometry(0.36, 0.38, 0.22, 18), frostCollarM, [0.22, 0.02, 0.01], {
    scale: [0.62, 1, 1], rot: [0, 0, Math.PI / 2]
  });

  tilt.add(body);
  g.add(tilt);

  // Warm subtle rose-tholin presence glow so it reads clearly in the dark Kuiper Belt
  const aura = makeCoronaSprite(3.9, 0xd46a52, 0.24);
  g.add(aura);

  g.userData.anim = (t) => {
    body.rotation.y = t * 0.26;
    body.rotation.x = Math.sin(t * 0.19) * 0.16;
    aura.scale.setScalar(3.8 + Math.sin(t * 1.4) * 0.22);
  };
  return g;
}

// 16. 1I/ʻOumuamua — tumbling dark-crimson metallic elongated (~6:1) interstellar visitor
//     sculpted with welded deterministic displacement + whisper-faint pulsing cyan-amber dust halo
const GEO_OUMUAMUA = (() => {
  const s = new THREE.SphereGeometry(1, 36, 20);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    // ~6:1 elongated flattened cigar/pancake ratio with asymmetric bow & fluted facets
    const taper = 1.0 - 0.16 * nx + 0.08 * (1 - nx * nx);
    const flute = 1.0
      + 0.13 * Math.sin(nx * 5.2 + nz * 3.4)
      + 0.085 * Math.cos(ny * 6.8 - nx * 7.4)
      + 0.048 * Math.sin(nx * 13.6 + ny * 4.5) * Math.cos(nz * 5.2);
    const bowY = 0.11 * (nx * nx - 0.34);
    const bowZ = 0.07 * nx * (1.0 - nx * nx);
    return [
      x * 2.42 * (0.98 + 0.04 * flute),
      y * 0.28 * taper * flute + bowY * 0.72,
      z * 0.34 * taper * flute + bowZ * 0.72
    ];
  });
  return markShared(s);
})();

function buildOumuamuaModel() {
  const g = new THREE.Group();
  const bodyM = sciFiMat(0x8e2d2e, { roughness: 0.30, metalness: 0.72, emissive: 0x521416, emissiveIntensity: 0.46, rimColor: 0xff9272, rimStrength: 0.72, env: 0.68 });
  const ridgeM = sciFiMat(0xc45e48, { roughness: 0.22, metalness: 0.84, emissive: 0x4c1c14, emissiveIntensity: 0.34, rimColor: 0xffcca0, rimStrength: 0.52, env: 0.8 });

  const rockGroup = new THREE.Group();
  rockGroup.add(new THREE.Mesh(GEO_OUMUAMUA, bodyM));
  // Subtle elongated cosmic-ray-weathered metallic spine ridges fused onto hull
  addPart(rockGroup, GEO.dodeca, ridgeM, [-0.76, 0.10, 0.06], { scale: [0.72, 0.14, 0.17], rot: [0.3, 0.2, -0.08] });
  addPart(rockGroup, GEO.dodeca, ridgeM, [0.62, -0.08, -0.08], { scale: [0.58, 0.13, 0.16], rot: [-0.25, -0.35, 0.12] });
  addPart(rockGroup, GEO.octa, ridgeM, [-1.54, 0.03, -0.03], { scale: [0.44, 0.11, 0.13], rot: [0.4, 0.6, 0.15] });
  g.add(rockGroup);

  // Whisper-faint pulsing cyan-amber trajectory dust halo (GPU particles + dual thin rings)
  const dustCount = 96;
  const dPos = new Float32Array(dustCount * 3);
  const dSeed = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) {
    const f1 = ((i * 0.6180339887) % 1);
    const f2 = ((i * 0.3819660113 + 0.17) % 1);
    const f3 = ((i * 0.7548776662) % 1);
    dSeed[i * 4] = f1;
    dSeed[i * 4 + 1] = f2 * 6.2832;
    dSeed[i * 4 + 2] = 0.55 + f3 * 1.45;
    dSeed[i * 4 + 3] = i % 2; // alternating cyan vs amber tint
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 4));
  const dScale = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight * 0.42 : 380;
  const dMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uScale: { value: dScale } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uScale;
      varying float vA;
      varying float vTint;
      void main() {
        float u = fract(aSeed.x + uTime * 0.085);
        float driftX = (u - 0.5) * 6.4;
        float ang = aSeed.y + uTime * 0.25;
        float rad = aSeed.z * (0.45 + 0.45 * sin(u * 3.14159));
        vec3 p = vec3(driftX, cos(ang) * rad * 0.58, sin(ang) * rad * 0.68);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = sin(u * 3.14159) * (0.35 + 0.25 * sin(uTime * 1.9 + aSeed.y));
        vTint = aSeed.w;
        gl_PointSize = clamp((0.55 + (1.0 - abs(u - 0.5) * 2.0) * 0.85) * uScale / max(1.0, -mv.z), 1.5, 22.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      varying float vTint;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 20.0) * vA * 0.48;
        vec3 col = mix(vec3(0.42, 0.90, 1.0), vec3(1.0, 0.62, 0.42), vTint);
        gl_FragColor = vec4(col * a, a);
      }`
  });
  const dustPts = new THREE.Points(dGeo, dMat);
  dustPts.frustumCulled = false;
  dustPts.rotation.set(0.28, -0.35, 0.22);
  g.add(dustPts);

  const cyanRing = addPart(g, GEO.torusThin, holoRingMat(0x6be8ff), [0, 0, 0], { scale: 2.35, rot: [1.18, 0.35, 0.12] });
  const amberRing = addPart(g, GEO.torusThin, holoRingMat(0xff9b66), [0, 0, 0], { scale: 1.92, rot: [1.92, -0.45, -0.25] });
  cyanRing.material.uniforms.uAlpha.value = 0.2;
  amberRing.material.uniforms.uAlpha.value = 0.22;

  const warmHalo = makeCoronaSprite(4.4, 0xff7b66, 0.26);
  const coolHalo = makeCoronaSprite(2.9, 0x6be8ff, 0.18);
  g.add(warmHalo);
  g.add(coolHalo);

  g.userData.anim = (t) => {
    // Non-principal-axis end-over-end interstellar tumble
    rockGroup.rotation.set(t * 0.28, t * 0.48, Math.sin(t * 0.36) * 0.62);
    cyanRing.rotation.z = t * 0.24;
    amberRing.rotation.z = -t * 0.31;
    cyanRing.material.uniforms.uAlpha.value = 0.14 + 0.11 * Math.sin(t * 1.6);
    amberRing.material.uniforms.uAlpha.value = 0.15 + 0.11 * Math.cos(t * 1.45);
    warmHalo.scale.setScalar(4.2 + Math.sin(t * 1.5) * 0.35);
    coolHalo.scale.setScalar(2.8 + Math.cos(t * 1.8) * 0.28);
  };
  return g;
}

// 17. International Space Station (ISS) — long metallic integrated truss spine,
//     4 pairs (8 wings!) of iconic golden-copper solar arrays angled symmetrically,
//     white zig-zag thermal radiator panels, pressurized silver Destiny/Columbus/Kibo/
//     Zvezda core modules + glowing warm observation Cupola node
function buildISSModel() {
  const g = new THREE.Group();
  const trussM = sciFiMat(0xcfd8e3, { roughness: 0.24, metalness: 0.9, emissive: 0x2b323e, emissiveIntensity: 0.24, rimColor: 0xffe8c0, rimStrength: 0.42, env: 0.86 });
  const modSilver = sciFiMat(0xe8eef5, { roughness: 0.18, metalness: 0.86, emissive: 0x323a46, emissiveIntensity: 0.28, rimColor: 0xfff0d0, rimStrength: 0.48, env: 0.92 });
  const modWhite = sciFiMat(0xf4f6fa, { roughness: 0.3, metalness: 0.26, emissive: 0x383d48, emissiveIntensity: 0.28, rimColor: 0xffecc8, rimStrength: 0.4 });
  const darkM = sciFiMat(0x232b38, { roughness: 0.42, metalness: 0.78, emissive: 0x1a1f2a, emissiveIntensity: 0.2 });
  const copperSolar = sciFiMat(0xd98a2e, { roughness: 0.16, metalness: 0.88, emissive: 0x7c4308, emissiveIntensity: 0.44, rimColor: 0xffe49e, rimStrength: 0.56, env: 0.92 });
  const goldTrim = sciFiMat(0xf4c454, { roughness: 0.14, metalness: 0.95, emissive: 0x6a4708, emissiveIntensity: 0.34, rimColor: 0xfff3c4, rimStrength: 0.48, env: 0.96 });
  const rusSolar = sciFiMat(0x224c8c, { roughness: 0.18, metalness: 0.84, emissive: 0x163468, emissiveIntensity: 0.34, rimColor: 0x9cd8ff, rimStrength: 0.42, env: 0.76 });
  const cupolaGlow = sciFiMat(0xffe090, { roughness: 0.08, metalness: 0.2, emissive: 0xffb840, emissiveIntensity: 1.05, rimColor: 0xfff8dc, rimStrength: 0.65 });

  // Long Integrated Truss Spine spanning X from -3.18 to +3.18
  const trussLen = 6.36;
  for (const sy of [-0.085, 0.085]) {
    for (const sz of [-0.085, 0.085]) {
      addPart(g, GEO.box, trussM, [0, sy, sz], { scale: [trussLen, 0.024, 0.024] });
    }
  }
  for (let i = 0; i <= 16; i++) {
    const tx = -3.14 + i * (6.28 / 16);
    addPart(g, GEO.box, i % 4 === 0 ? goldTrim : trussM, [tx, 0, 0], { scale: [0.028, 0.19, 0.19] });
    if (i < 16) {
      addPart(g, GEO.box, trussM, [tx + 0.196, 0.085, 0], { scale: [0.36, 0.014, 0.016], rot: [0, (i % 2 ? 1 : -1) * 0.44, 0] });
      addPart(g, GEO.box, trussM, [tx + 0.196, -0.085, 0], { scale: [0.36, 0.014, 0.016], rot: [0, (i % 2 ? -1 : 1) * 0.44, 0] });
    }
  }
  // S0 central attachment cradle + SARJ rotary alpha joints (port & starboard)
  addPart(g, GEO.box, darkM, [0, -0.04, 0], { scale: [0.62, 0.24, 0.26] });
  for (const s of [-1, 1]) {
    addPart(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), goldTrim, [s * 1.72, 0, 0], { rot: [0, 0, Math.PI / 2] });
    addPart(g, GEO.torusThin, trussM, [s * 1.72, 0, 0], { scale: 0.175, rot: [0, Math.PI / 2, 0] });
    // Compact truss-mounted external logistics pallets & AMS-02 module
    addPart(g, GEO.box, modSilver, [s * 0.92, 0.15, 0.02], { scale: [0.24, 0.14, 0.22] });
  }

  // 4 pairs (8 wings!) of iconic golden-copper solar arrays angled symmetrically outboard
  const solarPivots = [];
  const pairXs = [-2.94, -2.20, 2.20, 2.94];
  for (let p = 0; p < pairXs.length; p++) {
    const px = pairXs[p];
    const side = px < 0 ? -1 : 1;
    const pivot = new THREE.Group();
    pivot.position.set(px, 0, 0);
    // Rotary beta gimbal drum housing
    addPart(pivot, new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12), modSilver, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    for (const sz of [-1, 1]) {
      // Mast & blanket containment canister
      addPart(pivot, GEO.cyl, trussM, [0, 0, sz * 1.18], { scale: [0.016, 2.16, 0.016], rot: [Math.PI / 2, 0, 0] });
      addPart(pivot, GEO.box, goldTrim, [0, 0, sz * 0.22], { scale: [0.48, 0.04, 0.05] });
      addPart(pivot, GEO.box, goldTrim, [0, 0, sz * 2.24], { scale: [0.48, 0.036, 0.045] });
      // Dual golden-copper photovoltaic blankets flanking central mast
      for (const bx of [-0.125, 0.125]) {
        addPart(pivot, GEO.box, copperSolar, [bx, 0, sz * 1.23], { scale: [0.195, 0.016, 1.98] });
      }
      // Subtle transverse bronze accordion battens catching sunlight
      for (let k = 1; k <= 5; k++) {
        addPart(pivot, GEO.box, goldTrim, [0, 0, sz * (0.24 + k * 0.33)], { scale: [0.45, 0.021, 0.016] });
      }
    }
    const baseTilt = side * 0.30;
    pivot.rotation.y = baseTilt * 0.18;
    pivot.rotation.z = baseTilt;
    g.add(pivot);
    solarPivots.push({ pivot, baseTilt, phase: p * 0.35 });
  }

  // White zig-zag accordion thermal radiator panels (inboard S1/P1 + outboard PV radiators)
  for (const s of [-1, 1]) {
    // Main inboard triple zig-zag radiator stacks trailing aft (-Z)
    for (const rx of [0.76, 1.04, 1.32]) {
      for (let seg = 0; seg < 6; seg++) {
        const zc = -0.26 - seg * 0.145;
        const alt = (seg % 2 === 0) ? 1 : -1;
        addPart(g, GEO.box, modWhite, [s * rx, alt * 0.032, zc], {
          scale: [0.19, 0.014, 0.16],
          rot: [alt * 0.42, 0, 0]
        });
      }
    }
    // Outboard vertical photovoltaic thermal radiators along +Y/-Y at P4/S4
    for (let seg = 0; seg < 4; seg++) {
      const yc = -0.22 - seg * 0.13;
      const alt = (seg % 2 === 0) ? 1 : -1;
      addPart(g, GEO.box, modWhite, [s * 2.57, yc, alt * 0.025], {
        scale: [0.22, 0.145, 0.014],
        rot: [alt * 0.38, 0, 0]
      });
    }
  }

  // Pressurized silver/white core laboratory spine positioned just beneath truss along Z
  const cy = -0.18;
  // Destiny (US Lab) right under S0 truss
  addPart(g, new THREE.CylinderGeometry(0.19, 0.19, 0.62, 18), modSilver, [0, cy, 0.18], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, goldTrim, [0, cy, 0.46], { scale: 0.195 });
  // Harmony (Node 2) forward hub + PMA docking adapter
  addPart(g, new THREE.CylinderGeometry(0.20, 0.20, 0.46, 18), modWhite, [0, cy, 0.72], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.09, 0.17, 0.22, 14), darkM, [0, cy, 1.05], { rot: [Math.PI / 2, 0, 0] });
  // Columbus (ESA lab, starboard +X branch off Harmony)
  addPart(g, new THREE.CylinderGeometry(0.17, 0.17, 0.56, 16), modSilver, [0.46, cy, 0.72], { rot: [0, 0, Math.PI / 2] });
  addPart(g, new THREE.CylinderGeometry(0.11, 0.17, 0.10, 16), goldTrim, [0.78, cy, 0.72], { rot: [0, 0, -Math.PI / 2] });
  // Kibo (JAXA lab, port -X branch off Harmony) + dorsal logistics drum + external porch!
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.76, 16), modWhite, [-0.56, cy, 0.72], { rot: [0, 0, Math.PI / 2] });
  addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.28, 14), modSilver, [-0.48, cy + 0.26, 0.72]);
  addPart(g, GEO.box, trussM, [-1.14, cy, 0.72], { scale: [0.38, 0.08, 0.24] });

  // Unity (Node 1) + lateral Quest Airlock (-X) & Tranquility Node 3 (+X)
  addPart(g, new THREE.CylinderGeometry(0.19, 0.19, 0.42, 18), modWhite, [0, cy, -0.32], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.13, 0.16, 0.34, 14), modSilver, [-0.34, cy, -0.32], { rot: [0, 0, Math.PI / 2] });
  addPart(g, new THREE.CylinderGeometry(0.17, 0.17, 0.42, 16), modSilver, [0.34, cy, -0.32], { rot: [0, 0, Math.PI / 2] });
  // Glowing warm Cupola observation node (mounted on Tranquility with glowing 7-window crown + dorsal beacon)
  addPart(g, new THREE.CylinderGeometry(0.11, 0.14, 0.14, 7), darkM, [0.42, cy - 0.19, -0.32]);
  addPart(g, GEO.sphere, cupolaGlow, [0.42, cy - 0.26, -0.32], { scale: [0.115, 0.085, 0.115] });
  addPart(g, GEO.torusThin, goldTrim, [0.42, cy - 0.22, -0.32], { scale: 0.125, rot: [Math.PI / 2, 0, 0] });
  // Warm interior porthole glow ring along Tranquility & Destiny so the warm glow reads from above too
  addPart(g, GEO.sphere, cupolaGlow, [0.42, cy + 0.165, -0.32], { scale: [0.09, 0.045, 0.09] });
  for (const sx of [-1, 1]) {
    addPart(g, GEO.box, cupolaGlow, [sx * 0.19, cy + 0.02, 0.18], { scale: [0.02, 0.06, 0.16] });
  }

  // Russian segment: Zarya (FGB) + Zvezda service module + auxiliary blue-grey solar wings
  addPart(g, new THREE.CylinderGeometry(0.16, 0.18, 0.62, 16), modSilver, [0, cy, -0.84], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, goldTrim, [0, cy, -0.56], { scale: 0.175 });
  addPart(g, new THREE.CylinderGeometry(0.18, 0.14, 0.66, 16), modWhite, [0, cy, -1.46], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.10, 0.14, 0.22, 14), darkM, [0, cy, -1.88], { rot: [Math.PI / 2, 0, 0] });
  // Zvezda auxiliary lateral solar wings & docked crew capsule
  for (const s of [-1, 1]) {
    addPart(g, GEO.box, rusSolar, [s * 0.64, cy, -1.44], { scale: [0.88, 0.016, 0.22], rot: [0.22, 0, 0] });
    addPart(g, GEO.box, rusSolar, [s * 0.42, cy + 0.02, -0.84], { scale: [0.46, 0.015, 0.14], rot: [-0.25, 0, 0] });
  }
  addPart(g, GEO.sphere, modSilver, [0, cy, -2.02], { scale: [0.10, 0.10, 0.13] });

  // Compact Canadarm2 articulated robotic arm perched along Destiny/truss
  addPart(g, GEO.cyl, modWhite, [-0.14, 0.16, 0.34], { scale: [0.018, 0.48, 0.018], rot: [0.55, 0, -0.45] });
  addPart(g, GEO.sphere, goldTrim, [-0.24, 0.34, 0.46], { scale: 0.032 });
  addPart(g, GEO.cyl, modWhite, [-0.42, 0.36, 0.60], { scale: [0.016, 0.44, 0.016], rot: [1.15, 0, 0.65] });

  const cupolaLight = navLight(0xffd580, 0.62);
  cupolaLight.position.set(0.42, cy - 0.34, -0.32);
  g.add(cupolaLight);
  const portNav = navLight(0xff7866, 0.28);
  portNav.position.set(-3.18, 0.14, 0);
  g.add(portNav);
  const stbdNav = navLight(0x66ffb2, 0.28);
  stbdNav.position.set(3.18, 0.14, 0);
  g.add(stbdNav);

  g.userData.anim = (t) => {
    for (const sp of solarPivots) {
      sp.pivot.rotation.z = sp.baseTilt + Math.sin(t * 0.28 + sp.phase) * 0.14;
    }
    cupolaLight.material.opacity = 0.52 + 0.36 * (0.5 + 0.5 * Math.sin(t * 2.2));
    const blink = 0.25 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8), 4);
    portNav.material.opacity = blink;
    stbdNav.material.opacity = 0.25 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8 + 1.4), 4);
  };
  return g;
}

// 18. BepiColombo Mercury Stack — white ceramic MOSIF sunshield collar + spinning JAXA
//     octagonal gold Mio magnetometer craft + ESA MPO bus + pulsing twin blue xenon ion
//     drive nozzles + twin angled high-temperature blue solar wings
function buildBepiColomboModel() {
  const g = new THREE.Group();
  const ceramicWhite = sciFiMat(0xf4f7fb, { roughness: 0.28, metalness: 0.18, emissive: 0x36404e, emissiveIntensity: 0.3, rimColor: 0xd6eeff, rimStrength: 0.5, env: 0.45 });
  const silverM = sciFiMat(0xc8d4e2, { roughness: 0.2, metalness: 0.88, emissive: 0x263040, emissiveIntensity: 0.24, rimColor: 0xaad8ff, rimStrength: 0.44, env: 0.85 });
  const goldM = sciFiMat(0xffcf46, { roughness: 0.12, metalness: 0.96, emissive: 0x7a5208, emissiveIntensity: 0.4, rimColor: 0xfff3ba, rimStrength: 0.58, env: 0.98 });
  const darkM = sciFiMat(0x202836, { roughness: 0.4, metalness: 0.8, emissive: 0x16202e, emissiveIntensity: 0.2 });
  const solarM = sciFiMat(0x14489e, { roughness: 0.14, metalness: 0.88, emissive: 0x123e88, emissiveIntensity: 0.44, rimColor: 0x8ad8ff, rimStrength: 0.54, env: 0.88 });
  const ionRingM = sciFiMat(0x7ae8ff, { roughness: 0.08, metalness: 0.3, emissive: 0x38c8ff, emissiveIntensity: 1.05 });
  const plumeBaseM = new THREE.MeshBasicMaterial({
    color: 0x5cd8ff, transparent: true, opacity: 0.68,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });

  // Aft MTM (Mercury Transfer Module) bus (-Z)
  addPart(g, GEO.box, silverM, [0, 0, -0.96], { scale: [0.88, 0.72, 0.72] });
  addPart(g, GEO.box, ceramicWhite, [0, 0.38, -0.96], { scale: [0.80, 0.05, 0.64] });
  addPart(g, GEO.box, darkM, [0, -0.38, -0.96], { scale: [0.76, 0.05, 0.62] });
  addPart(g, new THREE.CylinderGeometry(0.50, 0.52, 0.14, 16), goldM, [0, 0, -0.54], { rot: [Math.PI / 2, 0, 0] });

  // Pulsing twin blue T6 xenon ion drive nozzles & tapered plasma plumes (-Z, CylinderGeometry frustums!)
  const plumes = [];
  for (const nx of [-0.22, 0.22]) {
    addPart(g, new THREE.CylinderGeometry(0.115, 0.145, 0.18, 16), darkM, [nx, 0, -1.39], { rot: [Math.PI / 2, 0, 0] });
    addPart(g, GEO.torusThin, ionRingM, [nx, 0, -1.48], { scale: 0.10 });
    addPart(g, GEO.disc, ionRingM, [nx, 0, -1.47], { scale: 0.088, rot: [0, Math.PI, 0] });
    const pm = addPart(g, new THREE.CylinderGeometry(0.015, 0.125, 0.96, 14, 1, true), plumeBaseM.clone(), [nx, 0, -1.96], {
      rot: [-Math.PI / 2, 0, 0]
    });
    plumes.push(pm);
  }
  const ionGlow = makeCoronaSprite(1.55, 0x62d8ff, 0.58);
  ionGlow.position.set(0, 0, -1.68);
  g.add(ionGlow);

  // Twin angled high-temperature blue solar wings spanning ±X off MTM
  const wings = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(s * 0.48, 0, -0.94);
    wg.rotation.set(0.46, -s * 0.22, 0);
    addPart(wg, GEO.cyl, silverM, [s * 0.18, 0, 0], { scale: [0.04, 0.36, 0.04], rot: [0, 0, Math.PI / 2] });
    const segLen = 0.46;
    for (let k = 0; k < 5; k++) {
      const rx = 0.54 + k * (segLen + 0.03);
      addPart(wg, GEO.box, solarM, [s * rx, 0, 0], { scale: [segLen, 0.024, 0.62] });
      // White ceramic reflective thermal inter-strips protecting against intense Mercury glare
      addPart(wg, GEO.box, ceramicWhite, [s * (rx - segLen * 0.52), 0, 0], { scale: [0.034, 0.036, 0.66] });
    }
    addPart(wg, GEO.box, ceramicWhite, [s * 2.78, 0, 0], { scale: [0.036, 0.036, 0.66] });
    for (const sz of [-0.32, 0.32]) {
      addPart(wg, GEO.box, silverM, [s * 1.54, 0, sz], { scale: [2.46, 0.032, 0.028] });
    }
    g.add(wg);
    wings.push(wg);
  }

  // Middle ESA MPO (Mercury Planetary Orbiter) white ceramic bus + steerable dish
  addPart(g, GEO.box, ceramicWhite, [0, 0, -0.02], { scale: [0.96, 0.80, 0.90] });
  // Angled metallic high-temperature radiator louver side face
  addPart(g, GEO.box, silverM, [0, 0.42, -0.02], { scale: [0.84, 0.08, 0.78], rot: [0.08, 0, 0] });
  addPart(g, GEO.box, goldM, [0.50, 0, -0.02], { scale: [0.04, 0.54, 0.62] });
  // Steerable white high-gain antenna dish mounted on top flank
  addPart(g, GEO.cyl, silverM, [0, 0.56, 0.14], { scale: [0.035, 0.28, 0.035] });
  addPart(g, GEO_PARABOLA, ceramicWhite, [0, 0.72, 0.16], { scale: 0.34, rot: [-Math.PI * 0.46, 0, 0] });
  addPart(g, GEO.sphere, goldM, [0, 0.84, 0.16], { scale: 0.045 });
  // Compact single MPO magnetometer boom extending opposite side
  addPart(g, GEO.cyl, silverM, [-0.88, -0.18, 0.02], { scale: [0.018, 0.95, 0.018], rot: [0, 0, Math.PI / 2] });
  addPart(g, GEO.box, goldM, [-1.36, -0.18, 0.02], { scale: [0.10, 0.09, 0.09] });

  // Forward White Ceramic MOSIF Sunshield Collar (+Z, flared open cylindrical shroud)
  addPart(g, new THREE.CylinderGeometry(0.60, 0.52, 0.14, 16), silverM, [0, 0, 0.49], { rot: [Math.PI / 2, 0, 0] });
  const collarMat = sciFiMat(0xf6f9fd, { roughness: 0.26, metalness: 0.16, emissive: 0x3c4452, emissiveIntensity: 0.34, rimColor: 0xffe8c2, rimStrength: 0.56, side: THREE.DoubleSide });
  addPart(g, new THREE.CylinderGeometry(0.78, 0.58, 0.58, 16, 1, true), collarMat, [0, 0, 0.82], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, ceramicWhite, [0, 0, 1.11], { scale: 0.78 });
  addPart(g, GEO.torusThin, goldM, [0, 0, 0.56], { scale: 0.59 });

  // JAXA Octagonal Gold Mio (MMO) Magnetometer Craft nestled proudly inside sunshield collar!
  const mio = new THREE.Group();
  mio.position.set(0, 0, 0.98);
  addPart(mio, new THREE.CylinderGeometry(0.46, 0.46, 0.48, 8), goldM, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
  addPart(mio, new THREE.CylinderGeometry(0.32, 0.44, 0.10, 8), silverM, [0, 0, 0.28], { rot: [Math.PI / 2, 0, 0] });
  // Alternate deep-blue solar-cell facet strips around Mio's octagonal hull
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      addPart(mio, GEO.box, solarM, [Math.cos(a) * 0.435, Math.sin(a) * 0.435, 0], {
        scale: [0.025, 0.28, 0.34],
        rot: [0, 0, a]
      });
    }
  }
  // Crown HGA mast & 4 radial magnetometer wire booms
  addPart(mio, GEO.cyl, silverM, [0, 0, 0.42], { scale: [0.032, 0.26, 0.032], rot: [Math.PI / 2, 0, 0] });
  addPart(mio, GEO_PARABOLA, ceramicWhite, [0, 0, 0.48], { scale: 0.17 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    addPart(mio, GEO.cyl, silverM, [Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0.22], {
      scale: [0.01, 0.62, 0.01],
      rot: [0, 0, a - Math.PI / 2]
    });
    addPart(mio, GEO.sphere, goldM, [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.22], { scale: 0.036 });
  }
  g.add(mio);

  const mioGlint = navLight(0xaad8ff, 0.56);
  mioGlint.position.set(0, 0, 1.56);
  g.add(mioGlint);

  g.userData.anim = (t) => {
    mio.rotation.z = t * 0.9; // JAXA Mio's spin-stabilized magnetometer drum
    for (let i = 0; i < plumes.length; i++) {
      const p = 0.84 + 0.24 * Math.sin(t * 8.6 + i * 2.4);
      plumes[i].scale.set(1, p, 1);
      plumes[i].material.opacity = 0.48 + 0.26 * Math.sin(t * 7.2 + i * 1.9);
    }
    ionGlow.scale.setScalar(1.48 + 0.22 * Math.sin(t * 7.8));
    const track = 0.46 + Math.sin(t * 0.34) * 0.10;
    wings[0].rotation.x = track;
    wings[1].rotation.x = track;
    mioGlint.material.opacity = 0.38 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.6));
  };
  return g;
}

// 19. Akatsuki Venus Orbiter — warm gold-foil cube bus, white flat high-gain slotted
//     paddle antenna (RLSA), ivory silicon-nitride ceramic spherical orbit-insertion
//     thruster nozzle, and twin blue paddle solar wings slowly tracking sunlight
function buildAkatsukiModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xf8c644, { roughness: 0.13, metalness: 0.96, emissive: 0x7c5408, emissiveIntensity: 0.4, rimColor: 0xfff3bc, rimStrength: 0.58, env: 0.98 });
  const bronzeM = sciFiMat(0xd49630, { roughness: 0.22, metalness: 0.92, emissive: 0x583606, emissiveIntensity: 0.3, env: 0.86 });
  const whiteM = sciFiMat(0xf6f8fc, { roughness: 0.24, metalness: 0.16, emissive: 0x383c48, emissiveIntensity: 0.3, rimColor: 0xfff0c4, rimStrength: 0.48 });
  const ceramicIvory = sciFiMat(0xf2e8d4, { roughness: 0.22, metalness: 0.22, emissive: 0x4c4028, emissiveIntensity: 0.34, rimColor: 0xffe4a0, rimStrength: 0.52 });
  const silverM = sciFiMat(0xcfd9e5, { roughness: 0.18, metalness: 0.92, emissive: 0x28303c, emissiveIntensity: 0.24, env: 0.86 });
  const solarM = sciFiMat(0x13429a, { roughness: 0.13, metalness: 0.88, emissive: 0x103682, emissiveIntensity: 0.44, rimColor: 0x90d6ff, rimStrength: 0.52, env: 0.86 });
  const opticM = sciFiMat(0x8be2ff, { roughness: 0.05, metalness: 0.85, emissive: 0x3a9cff, emissiveIntensity: 0.85 });

  // Warm gold-foil cube bus (1.45 x 1.04 x 1.44 m proportions scaled cleanly)
  addPart(g, GEO.box, goldM, [0, 0, 0], { scale: [0.96, 0.86, 0.94] });
  // Crinkled foil relief frames & thermal louver radiators
  addPart(g, GEO.box, bronzeM, [0, 0, 0], { scale: [1.01, 0.72, 0.80] });
  addPart(g, GEO.box, bronzeM, [0, 0, 0], { scale: [0.82, 0.72, 0.99] });
  for (const sy of [-0.44, 0.44]) {
    addPart(g, GEO.box, whiteM, [0, sy, -0.06], { scale: [0.64, 0.03, 0.58] });
  }
  // 5 Venus IR/UV atmospheric camera apertures recessed on dorsal (+Y) science deck
  const cams = [[-0.22, 0.16], [0, 0.16], [0.22, 0.16], [-0.14, -0.16], [0.14, -0.16]];
  for (const [cx, cz] of cams) {
    addPart(g, new THREE.CylinderGeometry(0.068, 0.078, 0.10, 14), silverM, [cx, 0.48, cz]);
    addPart(g, GEO.disc, opticM, [cx, 0.532, cz], { scale: 0.052, rot: [-Math.PI / 2, 0, 0] });
  }

  // Iconic flat white High-Gain Slotted Paddle Antenna (RLSA) on +Z face!
  addPart(g, GEO.cyl, silverM, [0, 0, 0.55], { scale: [0.075, 0.18, 0.075], rot: [Math.PI / 2, 0, 0] });
  // Chamfered square-octagonal flat white paddle body
  addPart(g, GEO.box, whiteM, [0, 0.04, 0.68], { scale: [1.14, 0.98, 0.075] });
  addPart(g, GEO.box, silverM, [0, 0.04, 0.64], { scale: [1.18, 1.02, 0.03] });
  // Concentric radial-line slot relief rings & hairline divider strips across the flat white paddle
  for (const sr of [0.16, 0.29, 0.42]) {
    addPart(g, GEO.torusThin, bronzeM, [0, 0.04, 0.722], { scale: sr });
  }
  addPart(g, GEO.box, bronzeM, [0, 0.04, 0.722], { scale: [0.88, 0.022, 0.015] });
  addPart(g, GEO.box, bronzeM, [0, 0.04, 0.722], { scale: [0.022, 0.78, 0.015] });
  addPart(g, GEO.sphere, goldM, [0, 0.04, 0.735], { scale: 0.055 });
  // Twin side medium-gain horn paddles flanking main flat RLSA
  for (const sx of [-0.54, 0.54]) {
    addPart(g, GEO.box, whiteM, [sx, -0.34, 0.56], { scale: [0.18, 0.18, 0.14], rot: [0.18, sx * 0.28, 0] });
  }

  // Ceramic spherical silicon-nitride (SiN) orbit-insertion thruster nozzle on aft (-Z) face!
  addPart(g, new THREE.CylinderGeometry(0.24, 0.28, 0.12, 18), silverM, [0, 0, -0.52], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.sphere, ceramicIvory, [0, 0, -0.66], { scale: [0.23, 0.23, 0.25] });
  addPart(g, GEO.torusThin, goldM, [0, 0, -0.66], { scale: 0.235 });
  addPart(g, new THREE.CylinderGeometry(0.14, 0.26, 0.30, 18), ceramicIvory, [0, 0, -0.92], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, silverM, [0, 0, -1.07], { scale: 0.26 });
  // 4 corner gold-collared RCS attitude thruster pods (saved the mission in Dec 2015!)
  for (const sx of [-0.42, 0.42]) {
    for (const sy of [-0.36, 0.36]) {
      addPart(g, new THREE.CylinderGeometry(0.032, 0.052, 0.12, 10), goldM, [sx, sy, -0.54], { rot: [Math.PI / 2, 0, 0] });
    }
  }

  // Twin blue paddle solar wings slowly tracking sunlight along ±X!
  const paddles = [];
  for (const s of [-1, 1]) {
    const pw = new THREE.Group();
    pw.position.set(s * 0.50, 0, -0.02);
    // Articulated chrome yoke boom
    addPart(pw, GEO.cyl, silverM, [s * 0.22, 0, 0], { scale: [0.044, 0.44, 0.044], rot: [0, 0, Math.PI / 2] });
    addPart(pw, GEO.box, goldM, [s * 0.44, 0, 0], { scale: [0.06, 0.08, 0.54] });
    // Wide stubby iconic Akatsuki paddle solar wing (3 crisp deep-blue cells)
    addPart(pw, GEO.box, goldM, [s * 1.18, 0, 0], { scale: [1.46, 0.032, 0.88] });
    for (let k = 0; k < 3; k++) {
      addPart(pw, GEO.box, solarM, [s * (0.72 + k * 0.46), 0, 0], { scale: [0.41, 0.038, 0.79] });
    }
    addPart(pw, GEO.box, whiteM, [s * 1.18, -0.02, 0], { scale: [1.40, 0.01, 0.82] });
    pw.rotation.x = 0.35;
    g.add(pw);
    paddles.push(pw);
  }

  const radioRing = addPart(g, GEO.torusThin, holoRingMat(0xffe094), [0, 0.04, 0.86], { scale: 0.32 });
  const glint = navLight(0xffe094, 0.54);
  glint.position.set(0, 0.04, 0.80);
  g.add(glint);

  g.userData.anim = (t) => {
    // Slow graceful sun-tracking rotation on twin blue solar paddles
    const track = Math.sin(t * 0.42) * 0.58 + 0.25;
    paddles[0].rotation.x = track;
    paddles[1].rotation.x = track;
    const p = (t * 0.44) % 1;
    radioRing.position.z = 0.78 + p * 1.5;
    radioRing.scale.setScalar(0.28 + p * 0.98);
    radioRing.material.uniforms.uAlpha.value = (1 - p) * 0.5;
    glint.material.opacity = 0.35 + 0.48 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.3), 3);
  };
  return g;
}

// 20. Rosetta & Comet 67P — welded dark-charcoal rubber-duck bilobed Comet 67P
//     (larger body lobe + narrower neck + smaller angled head lobe + gentle icy coma
//     dust THREE.Points) orbited closely by ESA's Rosetta spacecraft (dark-gold cube bus,
//     white dish, twin super-long 32m deep-blue solar wings)
const GEO_67P_BODY = (() => {
  const s = new THREE.SphereGeometry(1, 28, 22);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    const terrace = 1.0
      + 0.095 * Math.sin(nx * 5.4 + nz * 4.2)
      + 0.072 * Math.cos(ny * 6.8 - nx * 4.9)
      + 0.042 * Math.sin((nx + ny - nz) * 9.8);
    // Blocky Imhotep flat plain on underside/flank + crisp angular cliffs
    const cliff = 1.0 - 0.14 * Math.exp(-Math.pow(ny + 0.72, 2) * 8.0);
    return [x * 0.98 * terrace * cliff, y * 0.68 * terrace * cliff, z * 0.78 * terrace];
  });
  return markShared(s);
})();

const GEO_67P_NECK = (() => {
  const s = new THREE.SphereGeometry(1, 22, 16);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    const pinch = 0.78 + 0.22 * nx * nx;
    const rough = 1.0 + 0.065 * Math.sin(ny * 7.2 + nz * 5.8);
    return [x * 0.56, y * 0.36 * pinch * rough, z * 0.40 * pinch * rough];
  });
  return markShared(s);
})();

const GEO_67P_HEAD = (() => {
  const s = new THREE.SphereGeometry(1, 26, 20);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    const crag = 1.0
      + 0.088 * Math.cos(nx * 5.8 - nz * 4.6)
      + 0.064 * Math.sin(ny * 7.4 + nx * 5.1)
      + 0.036 * Math.cos((nx - ny + nz) * 10.6);
    // Hatmehit shallow depression on outer duck-head crown
    const dx = nx - 0.58, dy = ny - 0.52, dz = nz - 0.45;
    const d2 = dx * dx + dy * dy + dz * dz;
    const basin = 1.0 - 0.16 * Math.exp(-d2 * 11.0);
    return [x * 0.64 * crag * basin, y * 0.46 * crag * basin, z * 0.54 * crag];
  });
  return markShared(s);
})();

function buildRosetta67PModel() {
  const g = new THREE.Group();
  const charcoalM = sciFiMat(0x464e58, { roughness: 0.86, metalness: 0.12, emissive: 0x1e2832, emissiveIntensity: 0.42, rimColor: 0x9ef0ff, rimStrength: 0.66 });
  const frostCliffM = sciFiMat(0x748898, { roughness: 0.72, metalness: 0.14, emissive: 0x2a404e, emissiveIntensity: 0.42, rimColor: 0xc8f6ff, rimStrength: 0.56 });

  // Rubber-duck bilobed Comet 67P nucleus
  const cometTilt = new THREE.Group();
  cometTilt.rotation.set(0.24, 0.18, -0.14);
  const cometBody = new THREE.Group();

  // Larger rear body lobe
  const bodyLobe = new THREE.Mesh(GEO_67P_BODY, charcoalM);
  bodyLobe.position.set(-0.56, -0.12, 0);
  bodyLobe.rotation.set(0.12, 0.22, -0.15);
  cometBody.add(bodyLobe);

  // Narrower Hapi frosty neck bridge connecting body & head
  const neckLobe = new THREE.Mesh(GEO_67P_NECK, frostCliffM);
  neckLobe.position.set(0.24, 0.08, 0.02);
  neckLobe.rotation.set(0.06, -0.12, 0.34);
  cometBody.add(neckLobe);

  // Smaller angled duck-head lobe
  const headLobe = new THREE.Mesh(GEO_67P_HEAD, charcoalM);
  headLobe.position.set(0.76, 0.36, 0.06);
  headLobe.rotation.set(0.26, -0.32, 0.44);
  cometBody.add(headLobe);

  // Crisp blocky surface boulders & exposed frost terraces along Hapi/Hathor cliffs
  const rocks = [
    [-0.95, 0.36, 0.28, 0.16], [-0.42, 0.48, -0.26, 0.13], [-0.66, -0.58, 0.34, 0.15],
    [0.18, 0.32, 0.16, 0.11], [0.68, 0.68, -0.14, 0.12], [1.14, 0.28, 0.24, 0.14]
  ];
  for (let i = 0; i < rocks.length; i++) {
    const [rx, ry, rz, rs] = rocks[i];
    addPart(cometBody, i % 2 ? GEO.dodeca : GEO.octa, i === 3 ? frostCliffM : charcoalM, [rx, ry, rz], {
      scale: [rs * 1.25, rs * 0.85, rs],
      rot: [i * 0.8, i * 1.3, i * 0.5]
    });
  }
  cometTilt.add(cometBody);
  g.add(cometTilt);

  // Gentle icy coma dust THREE.Points drifting off 67P's frosty neck jets
  const dCount = 150;
  const dPos = new Float32Array(dCount * 3);
  const dSeed = new Float32Array(dCount * 4);
  for (let i = 0; i < dCount; i++) {
    dSeed[i * 4] = (i * 0.6180339887) % 1;
    dSeed[i * 4 + 1] = ((i * 0.3819660113 + 0.11) % 1) * 6.2832;
    dSeed[i * 4 + 2] = 0.35 + ((i * 0.7548776662) % 1) * 1.35;
    dSeed[i * 4 + 3] = 0.6 + ((i * 0.2928932188) % 1) * 0.8;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 4));
  const pScale = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight * 0.42 : 380;
  const dMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uScale: { value: pScale } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uScale;
      varying float vA;
      void main() {
        float u = fract(aSeed.x + uTime * 0.11 * aSeed.w);
        float ang = aSeed.y + uTime * 0.14;
        float jetBias = smoothstep(0.0, 1.0, u);
        float r = 0.25 + u * (1.85 * aSeed.z);
        vec3 p = vec3(
          0.18 + cos(ang) * r * 0.92,
          0.14 + jetBias * 1.45 * (0.4 + 0.6 * sin(aSeed.y * 2.0)) + sin(ang * 1.3) * r * 0.45,
          sin(ang) * r * 0.88
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.4) * 0.65;
        gl_PointSize = clamp((0.6 + u * 1.35) * uScale / max(1.0, -mv.z), 1.5, 24.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 18.0) * vA * 0.62;
        gl_FragColor = vec4(vec3(0.62, 0.94, 1.0) * a, a);
      }`
  });
  const comaPts = new THREE.Points(dGeo, dMat);
  comaPts.frustumCulled = false;
  g.add(comaPts);

  const comaHalo = makeCoronaSprite(3.6, 0x8be8ff, 0.24);
  comaHalo.position.set(0.18, 0.16, 0);
  g.add(comaHalo);

  // ESA's Rosetta spacecraft closely orbiting 67P!
  const darkGoldM = sciFiMat(0xcca03c, { roughness: 0.22, metalness: 0.9, emissive: 0x563c0a, emissiveIntensity: 0.34, rimColor: 0xffeaa8, rimStrength: 0.5, env: 0.88 });
  const busDarkM = sciFiMat(0x1b222e, { roughness: 0.36, metalness: 0.78, emissive: 0x161e2a, emissiveIntensity: 0.24 });
  const whiteM = sciFiMat(0xf4f7fc, { roughness: 0.25, metalness: 0.18, emissive: 0x303846, emissiveIntensity: 0.28 });
  const solarM = sciFiMat(0x1044a2, { roughness: 0.12, metalness: 0.88, emissive: 0x103c8c, emissiveIntensity: 0.48, rimColor: 0x8be8ff, rimStrength: 0.58, env: 0.88 });
  const frameM = sciFiMat(0xb8c8da, { roughness: 0.22, metalness: 0.9, emissive: 0x202a36, emissiveIntensity: 0.22 });

  const rosettaPivot = new THREE.Group();
  const rosetta = new THREE.Group();
  rosetta.position.set(2.38, 0.62, 0.35);
  rosetta.lookAt(0, 0.08, 0);

  // Dark-gold/charcoal cubic bus + thermal louvers
  addPart(rosetta, GEO.box, busDarkM, [0, 0, 0], { scale: [0.40, 0.36, 0.42] });
  addPart(rosetta, GEO.box, darkGoldM, [0, 0, 0], { scale: [0.43, 0.28, 0.34] });
  addPart(rosetta, GEO.box, darkGoldM, [0, 0.185, 0], { scale: [0.34, 0.03, 0.34] });
  // Crisp white parabolic high-gain dish mounted on outer flank facing space
  addPart(rosetta, GEO_PARABOLA, whiteM, [0, 0.04, -0.24], { scale: 0.25, rot: [0, Math.PI, 0] });
  addPart(rosetta, GEO.sphere, darkGoldM, [0, 0.04, -0.36], { scale: 0.036 });
  // OSIRIS twin cameras & Philae lander mounting deck facing 67P (+Z)
  for (const cx of [-0.08, 0.08]) {
    addPart(rosetta, GEO.cyl, frameM, [cx, 0.04, 0.24], { scale: [0.036, 0.09, 0.036], rot: [Math.PI / 2, 0, 0] });
  }
  // Twin super-long iconic 32-meter deep-blue solar wings (5 segments each side!)
  for (const s of [-1, 1]) {
    addPart(rosetta, GEO.cyl, frameM, [s * 0.28, 0, 0], { scale: [0.022, 0.22, 0.022], rot: [0, 0, Math.PI / 2] });
    for (let k = 0; k < 5; k++) {
      const rx = 0.56 + k * 0.36;
      addPart(rosetta, GEO.box, solarM, [s * rx, 0, 0], { scale: [0.335, 0.018, 0.34] });
      addPart(rosetta, GEO.box, frameM, [s * (rx - 0.175), 0, 0], { scale: [0.02, 0.026, 0.36] });
    }
    addPart(rosetta, GEO.box, frameM, [s * 2.18, 0, 0], { scale: [0.022, 0.026, 0.36] });
    for (const sz of [-0.17, 0.17]) {
      addPart(rosetta, GEO.box, darkGoldM, [s * 1.28, 0, sz], { scale: [1.82, 0.022, 0.018] });
    }
  }
  const scanRing = addPart(rosetta, GEO.torusThin, holoRingMat(0x8be8ff), [0, 0, 0.42], { scale: 0.16 });
  const rGlint = navLight(0x8be8ff, 0.46);
  rGlint.position.set(0, 0.28, 0);
  rosetta.add(rGlint);

  rosettaPivot.add(rosetta);
  g.add(rosettaPivot);

  g.userData.anim = (t) => {
    cometBody.rotation.y = t * 0.22;
    cometBody.rotation.x = Math.sin(t * 0.17) * 0.14;
    rosettaPivot.rotation.y = -t * 0.28;
    rosetta.position.y = 0.58 + Math.sin(t * 0.72) * 0.26;
    rosetta.lookAt(0, 0.08, 0);
    const p = (t * 0.65) % 1;
    scanRing.position.z = 0.32 + p * 0.95;
    scanRing.scale.setScalar(0.12 + p * 0.42);
    scanRing.material.uniforms.uAlpha.value = (1 - p) * 0.52;
    rGlint.material.opacity = 0.38 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.9));
    comaHalo.scale.setScalar(3.5 + Math.sin(t * 1.4) * 0.28);
  };
  return g;
}

// 21. NASA Lucy & Eurybates — gold central spacecraft bus, white high-gain dish,
//     and twin HUGE iconic circular 10-sided pleated blue Ultraflex solar-fan discs
//     (CylinderGeometry(r, r, 0.04, 10) w/ radial gold strut ribs & center hub)
//     flying beside lumpy dark carbonaceous Trojan asteroid 3548 Eurybates
const GEO_EURYBATES = (() => {
  const raw = new THREE.OctahedronGeometry(0.96, 2);
  displaceWelded(raw, (x, y, z, nx, ny, nz) => {
    const lump = 1.0
      + 0.105 * Math.sin(nx * 4.8 + nz * 3.9)
      + 0.075 * Math.cos(ny * 6.2 - nx * 5.2)
      + 0.042 * Math.sin((nx + ny + nz) * 10.4);
    // Ancient collision scar facet on +X/+Y cheek
    const dx = nx - 0.55, dy = ny - 0.42, dz = nz - 0.48;
    const scar = 1.0 - 0.14 * Math.exp(-(dx * dx + dy * dy + dz * dz) * 9.5);
    return [x * 1.12 * lump * scar, y * 0.86 * lump * scar, z * 0.94 * lump];
  });
  return markShared(raw);
})();

const GEO_LUCY_FAN = markShared(new THREE.CylinderGeometry(1.16, 1.16, 0.04, 10));
const GEO_LUCY_RIM = markShared(new THREE.TorusGeometry(1.16, 0.024, 6, 10));

function buildLucyModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xffcc44, { roughness: 0.13, metalness: 0.96, emissive: 0x765008, emissiveIntensity: 0.38, rimColor: 0xfff3bc, rimStrength: 0.56, env: 0.98 });
  const whiteM = sciFiMat(0xf4f7fc, { roughness: 0.24, metalness: 0.18, emissive: 0x323a48, emissiveIntensity: 0.28, rimColor: 0xc2ecff, rimStrength: 0.44 });
  const silverM = sciFiMat(0xcbd6e2, { roughness: 0.2, metalness: 0.9, emissive: 0x24303e, emissiveIntensity: 0.24, env: 0.86 });
  const fanBlue = sciFiMat(0x0f469e, { roughness: 0.14, metalness: 0.86, emissive: 0x103c86, emissiveIntensity: 0.46, rimColor: 0x70d6ff, rimStrength: 0.58, env: 0.88 });
  const fanPleat = sciFiMat(0x185ec2, { roughness: 0.16, metalness: 0.84, emissive: 0x124898, emissiveIntensity: 0.42, env: 0.82 });
  const darkM = sciFiMat(0x1d2534, { roughness: 0.42, metalness: 0.78, emissive: 0x141b28, emissiveIntensity: 0.2 });

  // Lumpy dark carbonaceous Trojan asteroid 3548 Eurybates + tiny moonlet Queta!
  const rockM = sciFiMat(0x524c47, { roughness: 0.86, metalness: 0.12, emissive: 0x26221e, emissiveIntensity: 0.4, rimColor: 0x9cd8ff, rimStrength: 0.56 });
  const rockAlt = sciFiMat(0x6d655d, { roughness: 0.8, metalness: 0.14, emissive: 0x2e2822, emissiveIntensity: 0.34, rimColor: 0xbce6ff, rimStrength: 0.42 });

  const euryGroup = new THREE.Group();
  euryGroup.position.set(-1.95, -0.35, -0.62);
  euryGroup.add(new THREE.Mesh(GEO_EURYBATES, rockM));
  for (let i = 0; i < 8; i++) {
    const phi = i * 2.39996;
    const ny = (i / 7) * 1.4 - 0.7;
    const rr = Math.sqrt(Math.max(0.1, 1 - ny * ny)) * 0.94;
    addPart(euryGroup, i % 2 ? GEO.dodeca : GEO.octa, i % 3 === 0 ? rockAlt : rockM,
      [Math.cos(phi) * rr * 1.05, ny * 0.82, Math.sin(phi) * rr * 0.9],
      { scale: [0.18, 0.12, 0.15], rot: [i * 0.9, phi, i * 0.4] });
  }
  g.add(euryGroup);

  const queta = addPart(g, GEO.dodeca, rockAlt, [-1.95, 0.95, -0.62], { scale: [0.13, 0.10, 0.11] });

  // NASA Lucy spacecraft hovering in crisp sunlit foreground beside Eurybates
  const lucy = new THREE.Group();
  lucy.position.set(0.76, 0.18, 0.28);

  // Gold central spacecraft bus & lower propulsion ring
  addPart(lucy, GEO.box, goldM, [0, 0, 0], { scale: [0.68, 0.76, 0.62] });
  addPart(lucy, new THREE.CylinderGeometry(0.42, 0.36, 0.20, 8), darkM, [0, -0.44, 0]);
  addPart(lucy, new THREE.CylinderGeometry(0.10, 0.16, 0.18, 12), silverM, [0, -0.59, 0]);
  // High-gain parabolic white antenna dish facing +Z (Sun/Earth)
  addPart(lucy, GEO_PARABOLA, whiteM, [0, 0.12, 0.34], { scale: 0.44 });
  addPart(lucy, GEO.cyl, silverM, [0, 0.12, 0.64], { scale: [0.032, 0.20, 0.032], rot: [Math.PI / 2, 0, 0] });
  addPart(lucy, GEO.sphere, goldM, [0, 0.12, 0.74], { scale: 0.048 });
  // Instrument pointing platform (L'LORRI, L'Ralph, L'TES) aimed toward Eurybates (-X/-Y)
  addPart(lucy, GEO.box, silverM, [-0.14, -0.48, 0.14], { scale: [0.34, 0.22, 0.28], rot: [0.22, -0.45, 0.18] });
  addPart(lucy, GEO.cyl, whiteM, [-0.28, -0.50, 0.18], { scale: [0.055, 0.18, 0.055], rot: [0, 0, Math.PI / 2] });

  // Twin HUGE iconic circular 10-sided pleated blue Ultraflex solar-fan discs!
  const fans = [];
  for (const s of [-1, 1]) {
    const fg = new THREE.Group();
    fg.position.set(s * 0.38, 0.04, -0.02);
    // Gold yoke deployment boom & hinge neck
    addPart(fg, GEO.cyl, goldM, [s * 0.16, 0, 0], { scale: [0.042, 0.32, 0.042], rot: [0, 0, Math.PI / 2] });
    const discCenter = s * 1.44;
    const fanDisc = new THREE.Group();
    fanDisc.position.set(discCenter, 0, 0);
    // Primary 10-sided blue Ultraflex disc facing ±Z
    addPart(fanDisc, GEO_LUCY_FAN, fanBlue, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    // Decagonal gold outer perimeter rim ring
    addPart(fanDisc, GEO_LUCY_RIM, goldM, [0, 0, 0], { rot: [0, 0, Math.PI / 10] });
    // Inner concentric pleated ring highlight band
    addPart(fanDisc, new THREE.TorusGeometry(0.68, 0.015, 6, 10), goldM, [0, 0, 0.024], { rot: [0, 0, Math.PI / 10] });
    addPart(fanDisc, new THREE.TorusGeometry(0.68, 0.015, 6, 10), goldM, [0, 0, -0.024], { rot: [0, 0, Math.PI / 10] });
    // 10 radial gold strut ribs + alternating subtle pleated gores on both sides!
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + Math.PI / 10;
      addPart(fanDisc, GEO.box, goldM, [Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0], {
        scale: [1.14, 0.026, 0.058],
        rot: [0, 0, a]
      });
      if (k % 2 === 0) {
        const ga = a + Math.PI / 10;
        addPart(fanDisc, GEO.box, fanPleat, [Math.cos(ga) * 0.62, Math.sin(ga) * 0.62, 0], {
          scale: [0.84, 0.24, 0.048],
          rot: [0, 0, ga]
        });
      }
    }
    // Subtle embossed center gold/silver Ultraflex tie-down hub cap
    addPart(fanDisc, new THREE.CylinderGeometry(0.20, 0.24, 0.10, 10), goldM, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    addPart(fanDisc, new THREE.CylinderGeometry(0.11, 0.11, 0.13, 10), silverM, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
    // Slight dark radial closure seam where the circular fan unfurled 360°
    addPart(fanDisc, GEO.box, darkM, [-s * 0.58, 0, 0], { scale: [1.12, 0.055, 0.062] });

    fg.add(fanDisc);
    fg.rotation.y = -s * 0.10;
    lucy.add(fg);
    fans.push({ fg, s });
  }

  const dishRing = addPart(lucy, GEO.torusThin, holoRingMat(0x70d6ff), [0, 0.12, 0.84], { scale: 0.28 });
  const glint = navLight(0x70d6ff, 0.56);
  glint.position.set(0, 0.12, 0.78);
  lucy.add(glint);
  g.add(lucy);

  g.userData.anim = (t) => {
    euryGroup.rotation.y = t * 0.26;
    euryGroup.rotation.x = t * 0.12;
    const qa = t * 0.65;
    queta.position.set(-1.95 + Math.cos(qa) * 1.48, -0.35 + Math.sin(qa * 0.8) * 0.52, -0.62 + Math.sin(qa) * 1.48);
    queta.rotation.set(t * 0.9, t * 0.7, 0);
    lucy.position.y = 0.18 + Math.sin(t * 0.9) * 0.12;
    for (const f of fans) {
      f.fg.rotation.x = Math.sin(t * 0.32) * 0.09;
    }
    const p = (t * 0.45) % 1;
    dishRing.position.z = 0.78 + p * 1.45;
    dishRing.scale.setScalar(0.24 + p * 0.92);
    dishRing.material.uniforms.uAlpha.value = (1 - p) * 0.5;
    glint.material.opacity = 0.4 + 0.48 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5), 3);
  };
  return g;
}

// 22. Europa Clipper Flagship — giant octagonal radiation vault + huge white 3m dish +
//     two super-wide 5-segment deep-blue solar arrays carrying thin gleaming
//     ice-penetrating REASON radar boom dipole bars
function buildEuropaClipperModel() {
  const g = new THREE.Group();
  const goldM = sciFiMat(0xf4c244, { roughness: 0.14, metalness: 0.96, emissive: 0x6c4808, emissiveIntensity: 0.36, rimColor: 0xfff2bc, rimStrength: 0.52, env: 0.96 });
  const silverM = sciFiMat(0xd4e0ec, { roughness: 0.16, metalness: 0.94, emissive: 0x2c3846, emissiveIntensity: 0.28, rimColor: 0xc2f4ff, rimStrength: 0.52, env: 0.92 });
  const whiteM = sciFiMat(0xf4f8fc, { roughness: 0.24, metalness: 0.18, emissive: 0x343e4c, emissiveIntensity: 0.3, rimColor: 0xd0f6ff, rimStrength: 0.46 });
  const solarM = sciFiMat(0x0c3c94, { roughness: 0.12, metalness: 0.88, emissive: 0x0e3884, emissiveIntensity: 0.48, rimColor: 0x9ef0ff, rimStrength: 0.62, env: 0.9 });
  const radarGleam = sciFiMat(0xb8f4ff, { roughness: 0.1, metalness: 0.94, emissive: 0x3ac8f2, emissiveIntensity: 0.58, rimColor: 0xffffff, rimStrength: 0.65, env: 0.96 });
  const darkM = sciFiMat(0x1b2434, { roughness: 0.38, metalness: 0.8, emissive: 0x141d2c, emissiveIntensity: 0.2 });

  // Giant octagonal propulsion module & radiation vault core aligned along Z
  // (-Z crowns huge white 3m dish facing Earth/space; +Z nadir science deck faces Europa!)
  addPart(g, new THREE.CylinderGeometry(0.56, 0.58, 1.24, 8), goldM, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.60, 0.60, 0.16, 8), silverM, [0, 0, -0.52], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.60, 0.60, 0.16, 8), silverM, [0, 0, 0.52], { rot: [Math.PI / 2, 0, 0] });
  // Vertical aluminum-zinc vault armor corner ribs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addPart(g, GEO.box, i % 2 ? silverM : darkM, [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0], {
      scale: [0.06, 0.08, 1.18],
      rot: [0, 0, a]
    });
  }
  // Nadir science payload deck (+Z): EIS imaging cameras, E-THEMIS, MASPEX, SUDA
  addPart(g, GEO.box, silverM, [0, 0, 0.68], { scale: [0.84, 0.62, 0.18] });
  addPart(g, new THREE.CylinderGeometry(0.11, 0.13, 0.18, 14), whiteM, [-0.22, 0.08, 0.82], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, new THREE.CylinderGeometry(0.08, 0.09, 0.22, 14), darkM, [0.20, 0.12, 0.84], { rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.box, goldM, [0.02, -0.14, 0.80], { scale: [0.28, 0.16, 0.16] });

  // Huge white 3-meter high-gain parabolic dish crowning aft (-Z) with tripod feed horn
  addPart(g, GEO_PARABOLA, whiteM, [0, 0, -0.66], { scale: 0.78, rot: [0, Math.PI, 0] });
  addPart(g, GEO.cyl, silverM, [0, 0, -1.24], { scale: [0.10, 0.16, 0.10], rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.sphere, goldM, [0, 0, -1.32], { scale: 0.075 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.96);
    st.lookAt(0, 0, -1.24);
    addPart(st, GEO.cyl, whiteM, [0, 0, 0], { scale: [0.018, 0.74, 0.018], rot: [Math.PI / 2, 0, 0] });
    g.add(st);
  }
  // Slender ECM magnetometer boom projecting diagonally from dorsal flank
  const mag = new THREE.Group();
  mag.position.set(0, 0.56, 0.18);
  mag.rotation.set(0.28, 0, -0.32);
  addPart(mag, GEO.cyl, silverM, [0, 1.05, 0], { scale: [0.022, 2.1, 0.022] });
  for (const my of [1.25, 1.68, 2.08]) {
    addPart(mag, GEO.sphere, goldM, [0, my, 0], { scale: 0.055 });
  }
  g.add(mag);

  // Two super-wide 5-segment deep-blue solar arrays carrying REASON ice-penetrating radar dipoles!
  const segLen = 0.56;
  const wingW = 0.92;
  for (const s of [-1, 1]) {
    // Sturdy root gimbal yoke mast
    addPart(g, GEO.cyl, silverM, [s * 0.74, 0, 0.02], { scale: [0.048, 0.42, 0.048], rot: [0, 0, Math.PI / 2] });
    addPart(g, GEO.box, goldM, [s * 0.92, 0, 0.02], { scale: [0.08, 0.68, 0.10] });
    for (let k = 0; k < 5; k++) {
      const rx = 1.24 + k * (segLen + 0.032);
      addPart(g, GEO.box, solarM, [s * rx, 0, 0.02], { scale: [segLen, wingW - 0.06, 0.026] });
      // Metallic transverse hinge ribs between the 5 segments
      addPart(g, GEO.box, silverM, [s * (rx - segLen * 0.52), 0, 0.02], { scale: [0.032, wingW + 0.03, 0.042] });
    }
    // End cap rib & dual horizontal outer rail bars + golden stiffening spine
    addPart(g, GEO.box, silverM, [s * 3.92, 0, 0.02], { scale: [0.038, wingW + 0.03, 0.044] });
    for (const sy of [-wingW * 0.5, wingW * 0.5]) {
      addPart(g, GEO.box, silverM, [s * 2.43, sy, 0.02], { scale: [2.98, 0.034, 0.040] });
    }
    addPart(g, GEO.box, goldM, [s * 2.43, 0, 0.02], { scale: [2.94, 0.024, 0.034] });

    // Thin gleaming REASON HF ice-penetrating radar boom dipole bars (perpendicular across inboard panels!)
    addPart(g, GEO.cyl, radarGleam, [s * 1.62, 0, 0.14], { scale: [0.018, 2.52, 0.018] });
    addPart(g, GEO.box, goldM, [s * 1.62, 0, 0.08], { scale: [0.10, 0.12, 0.14] });
    for (const tipY of [-1.26, 1.26]) {
      addPart(g, GEO.sphere, radarGleam, [s * 1.62, tipY, 0.14], { scale: 0.036 });
    }
    // Dual VHF cross-boom dipole bars mounted along mid & outer solar segments
    for (const vx of [2.56, 3.22]) {
      addPart(g, GEO.cyl, radarGleam, [s * vx, 0, 0.12], { scale: [0.014, 1.56, 0.014] });
      addPart(g, GEO.box, goldM, [s * vx, 0, 0.07], { scale: [0.07, 0.08, 0.10] });
    }
    // Longitudinal support bar coupling the two VHF radar dipoles
    addPart(g, GEO.cyl, silverM, [s * 2.89, 0.56, 0.11], { scale: [0.01, 0.68, 0.01], rot: [0, 0, Math.PI / 2] });
    addPart(g, GEO.cyl, silverM, [s * 2.89, -0.56, 0.11], { scale: [0.01, 0.68, 0.01], rot: [0, 0, Math.PI / 2] });
  }

  // Pulsing cyan REASON ice-penetrating radar rings projecting downward (+Z toward Europa)
  const radarRings = [];
  for (let i = 0; i < 2; i++) {
    const rr = addPart(g, GEO.torusThin, holoRingMat(0x9ef0ff), [0, 0, 0.95 + i * 0.8], { scale: 0.45 });
    radarRings.push(rr);
  }
  const glint = navLight(0x9ef0ff, 0.6);
  glint.position.set(0, 0, 0.96);
  g.add(glint);

  g.userData.anim = (t) => {
    g.rotation.z = Math.sin(t * 0.25) * 0.08;
    for (let i = 0; i < radarRings.length; i++) {
      const p = (t * 0.52 + i * 0.5) % 1;
      radarRings[i].position.z = 0.88 + p * 2.2;
      radarRings[i].scale.setScalar(0.34 + p * 1.65);
      radarRings[i].material.uniforms.uAlpha.value = (1 - p) * 0.48;
    }
    glint.material.opacity = 0.38 + 0.48 * (0.5 + 0.5 * Math.sin(t * 3.0));
  };
  return g;
}

// 23. Shepherd Moon Daphnis — bright sculpted oval potato shepherd moon nestled
//     between twin shimmering golden-cream ring-edge wave arcs showing its famous
//     gravitational scalloped Keeler Gap wakes
const GEO_DAPHNIS = (() => {
  const s = new THREE.SphereGeometry(0.62, 28, 20);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    // Authentic smooth equatorial dust-accretion ridge swept from Saturn's A-ring
    const ridge = 1.0 + 0.20 * Math.exp(-Math.pow(ny * 4.8, 2));
    const potato = 1.0
      + 0.068 * Math.sin(nx * 4.2 + nz * 3.4)
      + 0.044 * Math.cos(nz * 5.6 - ny * 3.8)
      - 0.06 * Math.exp(-((nx - 0.55) * (nx - 0.55) + (ny - 0.42) * (ny - 0.42)) * 9.0);
    return [x * 1.24 * ridge * potato, y * 0.62 * potato, z * 0.78 * ridge * potato];
  });
  return markShared(s);
})();

// Parametric curved indexed ribbon displaying scalloped gravitational Keeler Gap wake crests
function makeDaphnisWakeGeo(side) {
  // side = -1: inner ring edge (orbits faster -> wake crests race AHEAD toward +X)
  // side = +1: outer ring edge (orbits slower -> wake crests trail BEHIND toward -X)
  const segX = 72;
  const segW = 8;
  const halfLen = 4.4;
  const ribbonW = 1.18;
  const gapHalf = 1.14;
  const pos = new Float32Array((segX + 1) * (segW + 1) * 3);
  const uv = new Float32Array((segX + 1) * (segW + 1) * 2);
  const idx = [];
  for (let i = 0; i <= segX; i++) {
    const u = i / segX;
    const x = (u * 2 - 1) * halfLen;
    // Gentle arc matching Saturn's outer ring curvature (r ~ 15.8)
    const curveZ = -(x * x) * 0.028;
    // Wake develops strongly downstream from Daphnis (x > 0 for inner, x < 0 for outer)
    const downstream = side < 0 ? x : -x;
    const wakeOn = downstream > -0.35 ? Math.min(1, (downstream + 0.35) / 0.85) : 0;
    const decay = Math.exp(-Math.max(0, downstream) * 0.18);
    const phase = Math.max(0, downstream + 0.35) * 4.35;
    // Sharpened scalloped wave crest (fundamental + second harmonic)
    const scallop = (Math.sin(phase) + 0.34 * Math.sin(phase * 2.0 - 0.6)) * wakeOn * decay;
    const endTaper = Math.sin(u * Math.PI);
    for (let j = 0; j <= segW; j++) {
      const v = j / segW; // 0 = inner gap edge beside Daphnis, 1 = deep into A-ring
      const edgeWeight = Math.pow(1 - v, 1.55);
      const waveZ = -side * scallop * 0.34 * edgeWeight;
      const waveY = Math.cos(phase - 0.4) * wakeOn * decay * 0.22 * edgeWeight * endTaper;
      const z = curveZ + side * (gapHalf + v * ribbonW) + waveZ;
      const k = i * (segW + 1) + j;
      pos[k * 3] = x;
      pos[k * 3 + 1] = waveY;
      pos[k * 3 + 2] = z;
      uv[k * 2] = u;
      uv[k * 2 + 1] = v;
    }
  }
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segW; j++) {
      const a = i * (segW + 1) + j;
      const b = a + 1;
      const c = a + (segW + 1);
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return markShared(geo);
}

const GEO_DAPHNIS_WAKE_IN = makeDaphnisWakeGeo(-1);
const GEO_DAPHNIS_WAKE_OUT = makeDaphnisWakeGeo(1);

function buildDaphnisModel() {
  const g = new THREE.Group();
  const moonM = sciFiMat(0xf5ebd2, { roughness: 0.48, metalness: 0.08, emissive: 0x5c4f38, emissiveIntensity: 0.48, rimColor: 0xfff8e4, rimStrength: 0.64 });
  const ridgeFrostM = sciFiMat(0xfff6e2, { roughness: 0.36, metalness: 0.1, emissive: 0x6a5c42, emissiveIntensity: 0.46, rimColor: 0xffffff, rimStrength: 0.56 });

  // Bright sculpted oval potato shepherd moon Daphnis centered inside the Keeler Gap
  const moon = new THREE.Group();
  moon.add(new THREE.Mesh(GEO_DAPHNIS, moonM));
  // Subtle gleaming equatorial frost-belt fillet hugging Daphnis's waist
  addPart(moon, GEO.torusThin, ridgeFrostM, [0, 0, 0], { scale: [0.80, 0.50, 0.42], rot: [Math.PI / 2, 0, 0] });
  g.add(moon);

  // Twin shimmering golden-cream ring-edge wave arc shaders
  const makeWakeMat = (side) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: GLOBAL_TIME, uSide: { value: side } },
    vertexShader: `
      varying vec2 vUv;
      varying float vY;
      void main() {
        vUv = uv;
        vY = position.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uSide;
      varying vec2 vUv;
      varying float vY;
      void main() {
        float fadeX = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float fadeOut = 1.0 - smoothstep(0.52, 1.0, vUv.y);
        float edgeRim = exp(-vUv.y * 12.0) * 0.95;
        float ringlets = 0.68 + 0.32 * sin(vUv.y * 38.0 + sin(vUv.x * 18.0 - uTime * uSide * 1.1) * 0.6);
        float shimmer = 0.84 + 0.16 * sin(vUv.x * 26.0 + uTime * uSide * 2.2);
        float crestGlow = smoothstep(0.04, 0.22, abs(vY)) * 0.45;
        vec3 baseCol = mix(vec3(0.98, 0.92, 0.78), vec3(0.82, 0.72, 0.52), vUv.y);
        vec3 col = baseCol * ringlets * shimmer + vec3(1.0, 0.97, 0.88) * (edgeRim * 0.45 + crestGlow);
        float a = clamp((0.54 * fadeOut + edgeRim * 0.42) * fadeX, 0.0, 0.92);
        gl_FragColor = vec4(col, a);
      }`
  });

  g.add(new THREE.Mesh(GEO_DAPHNIS_WAKE_IN, makeWakeMat(-1)));
  g.add(new THREE.Mesh(GEO_DAPHNIS_WAKE_OUT, makeWakeMat(1)));

  // Sparkling icy ringlet dust motes streaming in differential Keplerian shear past Daphnis
  const pCount = 120;
  const pPos = new Float32Array(pCount * 3);
  const pSeed = new Float32Array(pCount * 4);
  for (let i = 0; i < pCount; i++) {
    pSeed[i * 4] = (i * 0.6180339887) % 1;
    pSeed[i * 4 + 1] = i % 2 === 0 ? -1 : 1; // inner vs outer ring edge
    pSeed[i * 4 + 2] = ((i * 0.3819660113) % 1); // radial band offset
    pSeed[i * 4 + 3] = 0.7 + ((i * 0.7548776662) % 1) * 0.6;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
  const pScale = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight * 0.38 : 340;
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uScale: { value: pScale } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uScale;
      varying float vA;
      void main() {
        float side = aSeed.y;
        float u = fract(aSeed.x - side * uTime * 0.09 * aSeed.w);
        float x = (u * 2.0 - 1.0) * 4.2;
        float curveZ = -(x * x) * 0.028;
        float down = side < 0.0 ? x : -x;
        float wOn = clamp((down + 0.35) / 0.85, 0.0, 1.0);
        float dec = exp(-max(0.0, down) * 0.18);
        float ph = max(0.0, down + 0.35) * 4.35;
        float ew = pow(1.0 - aSeed.z, 1.4);
        float z = curveZ + side * (1.16 + aSeed.z * 0.95) - side * sin(ph) * 0.32 * wOn * dec * ew;
        float y = cos(ph - 0.4) * wOn * dec * 0.20 * ew + sin(u * 20.0 + aSeed.x * 12.0) * 0.04;
        vec4 mv = modelViewMatrix * vec4(x, y, z, 1.0);
        vA = sin(u * 3.14159) * (0.45 + 0.55 * ew);
        gl_PointSize = clamp(0.65 * uScale / max(1.0, -mv.z), 1.5, 16.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 20.0) * vA * 0.7;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * a, a);
      }`
  });
  const ringPts = new THREE.Points(pGeo, pMat);
  ringPts.frustumCulled = false;
  g.add(ringPts);

  const halo = makeCoronaSprite(2.9, 0xf0e4c8, 0.24);
  g.add(halo);

  g.userData.anim = (t) => {
    moon.rotation.y = Math.sin(t * 0.35) * 0.18;
    moon.position.y = Math.sin(t * 1.15) * 0.07;
    halo.scale.setScalar(2.8 + Math.sin(t * 1.5) * 0.18);
  };
  return g;
}

// 24. 2I/Borisov Interstellar Comet — glowing frosty cyan-mint welded irregular
//     interstellar comet nucleus wrapped in a soft additive coma halo and sweeping
//     long fan of THREE.Points CO/cyanide-tinted dust motes
const GEO_BORISOV = (() => {
  const s = new THREE.SphereGeometry(0.84, 28, 22);
  displaceWelded(s, (x, y, z, nx, ny, nz) => {
    const crag = 1.0
      + 0.13 * Math.sin(nx * 5.6 + nz * 4.4)
      + 0.095 * Math.cos(ny * 6.8 - nx * 5.2)
      + 0.052 * Math.sin((nx - ny + nz) * 11.2);
    const jetPit = 1.0 - 0.15 * Math.exp(-((nx - 0.35) * (nx - 0.35) + (nz - 0.78) * (nz - 0.78)) * 10.0);
    return [x * 1.08 * crag * jetPit, y * 0.82 * crag, z * 0.94 * crag * jetPit];
  });
  return markShared(s);
})();

function buildBorisovModel() {
  const g = new THREE.Group();
  const coreM = sciFiMat(0x52c8ba, { roughness: 0.42, metalness: 0.22, emissive: 0x1a7868, emissiveIntensity: 0.56, rimColor: 0xaaffec, rimStrength: 0.82, env: 0.65 });
  const ventIceM = sciFiMat(0xa6fff0, { roughness: 0.14, metalness: 0.32, emissive: 0x3ef0ce, emissiveIntensity: 0.85, rimColor: 0xffffff, rimStrength: 0.7 });

  const nucleus = new THREE.Group();
  nucleus.add(new THREE.Mesh(GEO_BORISOV, coreM));
  // Gleaming crystalline CO-ice vent ridges protruding across irregular comet crust
  const vents = [
    [0.54, 0.26, 0.42, 0.22], [-0.48, -0.22, 0.46, 0.18], [0.14, 0.54, -0.28, 0.20],
    [-0.62, 0.28, -0.24, 0.17], [0.38, -0.44, -0.34, 0.16]
  ];
  for (let i = 0; i < vents.length; i++) {
    const [vx, vy, vz, vs] = vents[i];
    addPart(nucleus, i % 2 ? GEO.octa : GEO.dodeca, i < 3 ? ventIceM : coreM, [vx, vy, vz], {
      scale: [vs * 1.2, vs * 0.78, vs],
      rot: [i * 0.9, i * 1.4, i * 0.6]
    });
  }
  g.add(nucleus);

  // Soft center-bright Gaussian cyan-mint coma shells enclosing the nucleus (zero hard rim ring)
  const makeComaMat = (colIn, colOut, power, gain) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: {
      uTime: GLOBAL_TIME,
      uIn: { value: new THREE.Color(colIn) },
      uOut: { value: new THREE.Color(colOut) },
      uPow: { value: power },
      uGain: { value: gain }
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uPow, uGain;
      uniform vec3 uIn, uOut;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float glow = pow(max(0.0, ndv), uPow);
        float pulse = 0.90 + 0.10 * sin(uTime * 2.0);
        vec3 col = mix(uOut, uIn, smoothstep(0.15, 0.92, ndv));
        float a = glow * uGain * pulse;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * a, a);
      }`
  });
  const comaShell = new THREE.Mesh(GEO.sphere, makeComaMat(0xb8fff2, 0x3ef0ce, 2.5, 0.52));
  comaShell.scale.set(2.05, 1.88, 2.35);
  comaShell.position.z = -0.22;
  g.add(comaShell);

  const outerComa = new THREE.Mesh(GEO.sphere, makeComaMat(0x52f2d2, 0x3298ff, 3.2, 0.28));
  outerComa.scale.set(3.45, 3.05, 4.15);
  outerComa.position.z = -0.68;
  g.add(outerComa);

  // Soft volumetric Fresnel + axial-fade anti-sunward (-Z) ion-tail veils (zero hard edges or end-caps)
  const makeIonTailMat = (colHead, colTail, baseAlpha, rays, speed) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {
      uTime: GLOBAL_TIME,
      uHead: { value: new THREE.Color(colHead) },
      uTail: { value: new THREE.Color(colTail) },
      uAlpha: { value: baseAlpha },
      uRays: { value: rays },
      uSpeed: { value: speed }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uAlpha, uRays, uSpeed;
      uniform vec3 uHead, uTail;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float t = clamp(vUv.y, 0.0, 1.0);
        float axial = smoothstep(0.0, 0.18, t) * pow(max(0.0, 1.0 - t), 2.15);
        float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float radial = pow(max(0.0, ndv), 2.15);
        float wisp = 0.72 + 0.28 * sin(vUv.x * 6.2831853 * uRays + sin(t * 5.0 - uTime * uSpeed) * 1.4);
        float streak = 0.86 + 0.14 * sin(t * 14.0 - uTime * (uSpeed * 2.2));
        float a = axial * radial * wisp * streak * uAlpha;
        if (a < 0.002) discard;
        vec3 col = mix(uHead, uTail, smoothstep(0.08, 0.88, t));
        gl_FragColor = vec4(col * a, a);
      }`
  });
  const jetInner = addPart(
    g,
    new THREE.CylinderGeometry(1.55, 0.36, 7.6, 28, 1, true),
    makeIonTailMat(0x88fff0, 0x3ad8ff, 0.42, 5.0, 1.15),
    [0, 0, -3.55],
    { rot: [-Math.PI / 2, 0, 0] }
  );
  const jetOuter = addPart(
    g,
    new THREE.CylinderGeometry(2.85, 0.58, 9.8, 28, 1, true),
    makeIonTailMat(0x4be8d8, 0x2f88ff, 0.24, 3.0, 0.82),
    [0.18, 0.12, -4.65],
    { rot: [-Math.PI / 2 + 0.03, 0, 0] }
  );

  // Sweeping long fan of THREE.Points CO/cyanide-tinted dust motes streaming anti-sunward (-Z)
  const dustCount = 260;
  const dPos = new Float32Array(dustCount * 3);
  const dSeed = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) {
    dSeed[i * 4] = (i * 0.6180339887) % 1;
    dSeed[i * 4 + 1] = ((i * 0.3819660113 + 0.09) % 1) * 6.2832;
    dSeed[i * 4 + 2] = Math.pow((i * 0.7548776662) % 1, 0.72); // radial spread in fan
    dSeed[i * 4 + 3] = (i * 0.2928932188) % 1; // speed & CO vs CN color tint
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 4));
  const dScale = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight * 0.48 : 420;
  const dMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uScale: { value: dScale } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uScale;
      varying float vA;
      varying float vU;
      varying float vTint;
      void main() {
        float spd = 0.10 + aSeed.w * 0.12;
        float u = fract(aSeed.x + uTime * spd);
        float z = 0.55 - pow(max(0.0, u), 1.12) * 9.2;
        // Graceful curved sweeping dust fan widening outward in X/Y
        float fanR = (0.35 + pow(max(0.0, u), 0.92) * 2.65) * aSeed.z;
        float ang = aSeed.y + u * 0.85;
        float curveX = u * u * 1.15;
        vec3 p = vec3(
          cos(ang) * fanR * 1.25 + curveX,
          sin(ang) * fanR * 0.78 + u * u * 0.35,
          z
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.06, u) * pow(max(0.0, 1.0 - u), 1.35) * (1.0 - aSeed.z * 0.32);
        vU = u;
        vTint = aSeed.w;
        gl_PointSize = clamp((0.85 + u * 2.15) * uScale / max(1.0, -mv.z), 1.5, 34.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      varying float vU;
      varying float vTint;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 16.0) * vA * 0.78;
        vec3 cnMint = vec3(0.32, 0.98, 0.84);
        vec3 coBlue = vec3(0.40, 0.82, 1.0);
        vec3 dustPale = vec3(0.76, 0.98, 0.95);
        vec3 col = mix(mix(cnMint, coBlue, vTint), dustPale, vU * 0.45);
        gl_FragColor = vec4(col * a, a);
      }`
  });
  const tailPts = new THREE.Points(dGeo, dMat);
  tailPts.frustumCulled = false;
  g.add(tailPts);

  g.userData.anim = (t) => {
    nucleus.rotation.set(t * 0.34, t * 0.46, Math.sin(t * 0.28) * 0.38);
    const br = 1.0 + Math.sin(t * 1.9) * 0.05;
    comaShell.scale.set(2.05 * br, 1.88 * br, 2.35 * br);
    const br2 = 1.0 + Math.cos(t * 1.5) * 0.04;
    outerComa.scale.set(3.45 * br2, 3.05 * br2, 4.15 * br2);
    jetInner.material.uniforms.uAlpha.value = 0.38 + 0.07 * Math.sin(t * 2.3);
    jetOuter.material.uniforms.uAlpha.value = 0.21 + 0.05 * Math.cos(t * 1.8);
  };
  return g;
}
