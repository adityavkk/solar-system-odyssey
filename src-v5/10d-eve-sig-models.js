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
