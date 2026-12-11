// ============================================================================
// 06c-surface-builders.js — Scene builders for each planetary surface (terrain
// with baked sun shadows + AO + geological strata coloring, instanced boulders,
// cloud decks, realistic bespoke 3D landmarks, landing zone, samples, weather).
// Sky + vistas live in 06f. Mixed into PlanetSurfaceWorld; everything lives in
// worldGroup and is disposed cleanly by exit().
// ============================================================================
const GEO_DECK_KEEL = markShared(new THREE.CylinderGeometry(1, 0.12, 1, 24, 1));

// Shared multi-scale biome scenery geometries (registered shared -> zero GPU leaks across landings)
function _mkLatheShared(pts, segs = 10) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  g.computeVertexNormals();
  return markShared(g);
}
const GEO_YARDANG = markShared(new THREE.CylinderGeometry(0.18, 0.72, 1.0, 5));
const GEO_MESA = _mkLatheShared([[1.24, 0], [1.06, 0.26], [0.96, 0.56], [0.84, 0.62], [0.76, 0.90], [0.001, 0.92]], 10);
const GEO_HEX_COL = markShared(new THREE.CylinderGeometry(0.46, 0.50, 1.0, 6));
const GEO_ICE_BLADE = markShared(new THREE.ConeGeometry(0.38, 1.0, 4));
const GEO_HOODOO = _mkLatheShared([[0.58, 0], [0.30, 0.34], [0.23, 0.66], [0.56, 0.82], [0.44, 0.96], [0.001, 1.0]], 8);
const GEO_CRATER_MOUND = _mkLatheShared([[1.40, 0], [1.02, 0.24], [0.84, 0.28], [0.54, 0.0]], 14);
const GEO_PINE = _mkLatheShared([[0.13, 0], [0.11, 0.17], [0.56, 0.17], [0.23, 0.44], [0.44, 0.44], [0.17, 0.72], [0.28, 0.72], [0.001, 1.0]], 9);
const GEO_TUFT = _mkLatheShared([[0.10, 0], [0.48, 0.40], [0.34, 0.56], [0.18, 0.30], [0.001, 0.62]], 7);
const GEO_FLUX_ARCH = markShared(new THREE.TorusGeometry(1, 0.085, 8, 28, Math.PI));
const GEO_GULL = (() => {
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([
    0, 0.04, 0.28,  -0.75, 0.20, -0.10,  0, 0.0, -0.22,
    0, 0.04, 0.28,   0, 0.0, -0.22,      0.75, 0.20, -0.10,
    -0.75, 0.20, -0.10,  -1.15, 0.02, -0.26,  -0.25, 0.05, -0.16,
    0.75, 0.20, -0.10,   0.25, 0.05, -0.16,   1.15, 0.02, -0.26
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return markShared(g);
})();

const BIOME_CRATERED_AIRLESS = new Set(['moon', 'mercury', 'callisto', 'rhea', 'mimas', 'oberon', 'vesta', 'pallas', 'phobos', 'deimos', 'ceres', 'hygiea']);
const BIOME_VOLCANIC = new Set(['io', 'venus']);
const BIOME_ICY_OCEAN = new Set(['europa', 'enceladus', 'ganymede', 'triton', 'tethys', 'dione', 'miranda', 'ariel', 'iapetus', 'charon']);
const BIOME_KUIPER = new Set(['pluto', 'haumea', 'quaoar', 'makemake', 'eris', 'gonggong', 'sedna', 'chariklo', 'orcus', 'planet_nine', 'comet']);

// Pulsing emissive shader for instanced lava fissures, sub-ice crevasses & magnetic flux arches
function _makeInstancedGlowMat(colA, colB, fogCfg, speed = 2.2, opacity = 0.92) {
  return new THREE.ShaderMaterial({
    transparent: opacity < 0.99,
    depthWrite: opacity >= 0.99,
    uniforms: {
      uTime: GLOBAL_TIME,
      uColA: { value: new THREE.Color(colA) },
      uColB: { value: new THREE.Color(colB) },
      uSpeed: { value: speed },
      uOpacity: { value: opacity },
      uFogColor: { value: new THREE.Color(fogCfg ? fogCfg.color : 0x040712) },
      uFog: { value: new THREE.Vector2(fogCfg ? fogCfg.near : 80, fogCfg ? fogCfg.far : 340) }
    },
    vertexShader: `
      varying vec3 vW; varying vec3 vC;
      void main() {
        mat4 im = instanceMatrix;
        vec4 wp = modelMatrix * im * vec4(position, 1.0);
        vW = wp.xyz;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime, uSpeed, uOpacity;
      uniform vec3 uColA, uColB, uFogColor;
      uniform vec2 uFog;
      varying vec3 vW; varying vec3 vC;
      void main() {
        float pulse = 0.5 + 0.5 * sin(uTime * uSpeed + vW.x * 0.24 + vW.z * 0.19);
        float ripple = 0.5 + 0.5 * cos(uTime * (uSpeed * 1.45) - vW.x * 0.42 + vW.z * 0.37);
        vec3 col = mix(uColA, uColB, pulse * 0.65 + ripple * 0.35) * vC * (0.85 + 0.45 * pulse);
        float fogF = smoothstep(uFog.x, uFog.y, length(cameraPosition - vW));
        gl_FragColor = vec4(mix(col, uFogColor, fogF), uOpacity);
      }`
  });
}

// Translucent specular-rimmed ice penitentes / cryo-crystal instanced shader
function _makeInstancedIceBladeMat(tintHex, fogCfg) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uLightDir: GLOBAL_LIGHT_DIR,
      uSkyCol: GLOBAL_SKY_COL,
      uGroundCol: GLOBAL_GROUND_COL,
      uTint: { value: new THREE.Color(tintHex) },
      uFogColor: { value: new THREE.Color(fogCfg ? fogCfg.color : 0x040712) },
      uFog: { value: new THREE.Vector2(fogCfg ? fogCfg.near : 90, fogCfg ? fogCfg.far : 360) }
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vW; varying vec3 vC;
      void main() {
        mat4 im = instanceMatrix;
        vec4 wp = modelMatrix * im * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uLightDir, uSkyCol, uGroundCol, uTint, uFogColor;
      uniform vec2 uFog;
      varying vec3 vN; varying vec3 vW; varying vec3 vC;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uLightDir);
        float ndl = max((dot(N, L) + 0.32) / 1.32, 0.0);
        float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.4);
        float spec = pow(max(dot(N, normalize(L + V)), 0.0001), 72.0);
        vec3 hemi = mix(max(uGroundCol, vec3(0.14, 0.22, 0.30)), max(uSkyCol, vec3(0.42, 0.62, 0.78)), N.y * 0.5 + 0.5) * 0.62 + vec3(0.14, 0.20, 0.26);
        vec3 col = (uTint * vC) * (hemi + ndl * 0.96) + vec3(0.84, 0.97, 1.0) * (fres * 0.58 + spec * 1.15);
        float fogF = smoothstep(uFog.x, uFog.y, length(cameraPosition - vW));
        gl_FragColor = vec4(mix(col, uFogColor, fogF), mix(0.76, 0.95, fres));
      }`
  });
}

// Auto-sized sleek world-space landmark/pad badge pill with crisp high-contrast typography
// and stored badgeAspect/badgeKind so _clampSurfaceTags maintains readable screen size at any distance.
function makeSurfaceBadgeSprite(text, bg = 'rgba(7,13,28,0.84)', accent = '#55d8ff', worldH = 0.86, kind = 'landmark') {
  const h = 72;
  const outerPadX = 6;
  const outerPadY = 6;
  const padX = 28;
  const minW = 220, maxW = 680;
  let fontPx = 28;
  const probe = document.createElement('canvas').getContext('2d');
  const setFont = (c, px) => { c.font = `700 ${px}px Fredoka, system-ui, sans-serif`; };
  setFont(probe, fontPx);
  let tw = probe.measureText(text).width;
  const w = clamp(Math.ceil(tw + (padX + outerPadX) * 2), minW, maxW);
  const maxTextW = w - (padX + outerPadX) * 2;
  while (tw > maxTextW && fontPx > 18) {
    fontPx = Math.max(18, Math.min(fontPx - 1, Math.floor(fontPx * (maxTextW / tw))));
    setFont(probe, fontPx);
    tw = probe.measureText(text).width;
  }
  const pillH = h - outerPadY * 2;
  const tex = makeCanvasTex(w, h, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(outerPadX, outerPadY, cw - outerPadX * 2, pillH, pillH * 0.5); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.0; ctx.stroke();
    ctx.fillStyle = '#f8fbff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 4;
    setFont(ctx, fontPx);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 0.5, maxTextW);
    ctx.shadowBlur = 0;
  });
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  const aspect = w / h;
  sp.scale.set(worldH * aspect, worldH, 1);
  sp.userData.badgeAspect = aspect;
  sp.userData.badgeKind = kind;
  sp.userData.baseWorldH = worldH;
  return sp;
}

function updateSurfaceBadgeSprite(sp, text, bg = 'rgba(7,13,28,0.84)', accent = '#55d8ff', worldH = 0.86, kind = 'landmark') {
  if (!sp || !sp.material) return sp;
  const fresh = makeSurfaceBadgeSprite(text, bg, accent, worldH, kind);
  const oldMap = sp.material.map;
  sp.material.map = fresh.material.map;
  sp.material.needsUpdate = true;
  if (oldMap && oldMap !== fresh.material.map && typeof oldMap.dispose === 'function') oldMap.dispose();
  fresh.material.map = null;
  fresh.material.dispose();
  sp.scale.copy(fresh.scale);
  sp.userData.badgeAspect = fresh.userData.badgeAspect;
  sp.userData.baseWorldH = fresh.userData.baseWorldH;
  return sp;
}

function surfaceTerrainSegs() {
  const forced = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
  const id = forced || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
  return id === 'low' ? 96 : id === 'medium' ? 128 : 160;
}

// Animated shader water / methane / cryo-borehole surface material
function makeSurfaceWaterMat(mode, baseCol, glowCol, opts = null) {
  const cArr = opts?.center || [0, 0, 0];
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: GLOBAL_TIME,
      uLightDir: GLOBAL_LIGHT_DIR,
      uBase: { value: new THREE.Color(baseCol) },
      uGlow: { value: new THREE.Color(glowCol) },
      uMode: { value: mode === 'methane' ? 1.0 : mode === 'cryobot' ? 2.0 : 0.0 },
      uCenter: { value: new THREE.Vector3(cArr[0], cArr[1], cArr[2]) },
      uLakeR: { value: opts?.radius || 21.0 },
      uFogColor: { value: new THREE.Color(opts?.fogColor ?? 0x8f521e) },
      uFog: { value: new THREE.Vector2(opts?.fogNear ?? 26, opts?.fogFar ?? 135) }
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime, uMode, uLakeR;
      uniform vec3 uBase, uGlow, uLightDir, uCenter, uFogColor;
      uniform vec2 uFog;
      varying vec2 vUv; varying vec3 vW;
      float h2w(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453123); }
      float n2w(vec2 q) {
        vec2 i = floor(q), f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2w(i), h2w(i + vec2(1.0, 0.0)), f.x), mix(h2w(i + vec2(0.0, 1.0)), h2w(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float titanRipples(vec2 q, float t) {
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        vec2 p1 = q * 1.15 + vec2(t * 0.42, -t * 0.28);
        vec2 p2 = (rot * q) * 2.45 + vec2(-t * 0.68, t * 0.52);
        vec2 p3 = (rot * rot * q) * 5.10 + vec2(t * 0.95, t * 0.74);
        return n2w(p1) * 0.52 + n2w(p2) * 0.31 + n2w(p3) * 0.17;
      }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = normalize(uLightDir);
        float w1 = sin(vW.x * 1.4 + uTime * 2.1 + cos(vW.z * 1.1) * 1.3);
        float w2 = cos(vW.z * 1.8 - uTime * 1.7 + sin(vW.x * 1.3) * 1.1);
        vec3 N = normalize(vec3((w1 + w2) * 0.08, 1.0, (w2 - w1) * 0.08));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0001), 42.0);
        float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
        vec3 col = uBase * (0.72 + 0.28 * (1.0 - r * 0.55));
        float alpha = 0.86;
        if (uMode < 0.5) {
          // Earth turquoise tidepool ocean with foamy shore rim & bright sun glints
          float foam = smoothstep(0.76, 0.96, r + w1 * 0.045);
          col = mix(col, vec3(0.18, 0.78, 0.95), 0.35 + fres * 0.45);
          col = mix(col, vec3(0.95, 0.99, 1.0), foam * 0.85);
          col += vec3(1.0, 0.98, 0.9) * spec * 1.35;
          alpha = mix(0.86, 0.95, foam) * smoothstep(1.0, 0.94, r);
        } else if (uMode < 1.5) {
          // Titan Kraken Mare: dark glossy obsidian-amber liquid methane/ethane sea
          // Two-tier mip-attenuated wavelets (organic swells + crisp multi-angle capillary ripples) -> ZERO far zebra Moire!
          float distW = length(cameraPosition - vW);
          float swellAtten = smoothstep(54.0, 10.0, distW) * smoothstep(0.04, 0.22, clamp(V.y, 0.0, 1.0));
          float fineAtten  = smoothstep(26.0, 4.5, distW);
          // Broad wind-driven cat's-paw sheen undulation (~10 m wavelength -> glossy liquid glass from landing view, zero aliasing)
          vec2 slowW = vW.xz * 0.52 + vec2(sin(vW.z * 0.17 + uTime * 0.24), cos(vW.x * 0.15 - uTime * 0.21)) * 0.65;
          float catP1 = dot(slowW, vec2(0.82, 0.57)) + uTime * 0.62;
          float catP2 = dot(slowW, vec2(-0.48, 0.88)) - uTime * 0.50;
          float catPaw = sin(catP1) * 0.55 + cos(catP2) * 0.45;
          float dMdx = cos(catP1) * 0.018;
          float dMdz = -sin(catP2) * 0.018;
          // Gentle multi-directional organic wind swells (1.4..3.0 rad/m)
          vec2 wp = vW.xz + vec2(sin(vW.z * 0.46 + uTime * 0.34), cos(vW.x * 0.42 - uTime * 0.29)) * 0.30;
          float s1 = dot(wp, vec2(1.42, 0.64)) + uTime * 1.18;
          float s2 = dot(wp, vec2(-0.88, 1.86)) - uTime * 0.96;
          float s3 = dot(wp, vec2(1.78, -1.52)) + uTime * 1.42;
          float s4 = dot(wp, vec2(-2.22, -1.94)) - uTime * 1.26;
          float swellH = (sin(s1) * 0.32 + sin(s2) * 0.28 + sin(s3) * 0.22 + sin(s4) * 0.18) * swellAtten;
          float dSdx = (cos(s1) * 0.454 + cos(s2) * -0.246 + cos(s3) * 0.392 + cos(s4) * -0.400) * swellAtten;
          float dSdz = (cos(s1) * 0.205 + cos(s2) *  0.521 + cos(s3) * -0.334 + cos(s4) * -0.349) * swellAtten;
          // Isotropic multi-octave FBM liquid ripples (3 rotated non-orthogonal noise octaves -> ZERO plaid/grid!)
          float epsW = 0.09;
          float hC = titanRipples(vW.xz, uTime);
          float hX = titanRipples(vW.xz + vec2(epsW, 0.0), uTime);
          float hZ = titanRipples(vW.xz + vec2(0.0, epsW), uTime);
          float fineWave = (hC * 2.0 - 1.0) * fineAtten;
          float dFdx = ((hX - hC) / epsW) * fineAtten;
          float dFdz = ((hZ - hC) / epsW) * fineAtten;
          vec3 Nt = normalize(vec3(-(dSdx * 0.048 + dFdx * 0.145 + dMdx), 1.0, -(dSdz * 0.048 + dFdz * 0.145 + dMdz)));
          float ndv = clamp(dot(Nt, V), 0.0, 1.0);
          vec3 R = reflect(-V, Nt);
          // Unmistakably dark glossy obsidian-amber liquid hydrocarbon body
          vec3 deepCol = vec3(0.008, 0.009, 0.013) * (0.86 + 0.14 * (swellH * 0.5 + 0.5));
          // Organically varying azimuth/view Fresnel sky reflection: deep obsidian base -> delicate warm copper sheen!
          float fresT = 0.018 + 0.982 * pow(max(1.0 - ndv, 0.0001), 5.4);
          vec2 rHz = normalize(R.xz + vec2(0.0001));
          vec2 lHz = normalize(L.xz + vec2(0.0001));
          float sunAz = clamp(dot(rHz, lHz) * 0.5 + 0.5, 0.0, 1.0);
          float sunPath = sunAz * sunAz * sunAz;
          float horizBand = smoothstep(0.40, 0.01, max(R.y, 0.0));
          float catVar = 0.78 + 0.22 * catPaw;
          vec3 skyRefl = mix(vec3(0.015, 0.011, 0.009), vec3(0.18, 0.095, 0.032), clamp(sunPath * horizBand * (0.64 + 0.36 * catVar), 0.0, 1.0));
          vec3 fresCol = skyRefl * fresT * (0.72 + 0.28 * catVar);
          // Close-up wave-crest dark-amber sky reflection contrast (genuine capillary ripple texture across dark liquid!)
          vec3 skyCrest = mix(vec3(0.018, 0.016, 0.022), vec3(0.14, 0.075, 0.032), clamp(0.5 + 0.5 * (fineWave * 0.78 + swellH * 0.30), 0.0, 1.0)) * (0.25 + 0.75 * fresT) * fineAtten;
          // Crisp pinpoint sparkling wave-crest sun glints + sleek sunward copper-glass grazing shimmer
          float rdl = max(dot(R, L), 0.0001);
          float ndh = max(dot(Nt, normalize(L + V)), 0.0001);
          float glintT = pow(rdl, 160.0) * 0.95 + pow(rdl, 460.0) * 2.2;
          float crestSpark = pow(ndh, 52.0) * (0.26 + 0.42 * clamp(0.5 + 0.5 * (fineWave * 1.2 + catPaw * 0.45), 0.0, 1.0)) * (0.35 + 0.65 * sunPath);
          float grazeSheen = pow(rdl, 26.0) * 0.14 * sunPath * smoothstep(0.40, 0.03, V.y) * (0.68 + 0.32 * catPaw);
          vec3 specCol = vec3(1.0, 0.75, 0.36) * (glintT + crestSpark + grazeSheen);
          // Dark glossy wet hydrocarbon shoreline lap contrasting crisply against damp amber pebble beach
          vec2 dLoc = vW.xz - uCenter.xz;
          float angW = atan(dLoc.y, dLoc.x);
          float rModW = 0.94 + 0.05 * sin(angW * 3.0 + 0.5) + 0.03 * cos(angW * 5.0 - 1.1);
          float shoreU = length(dLoc) / max(uLakeR * rModW * 0.93, 0.001);
          float shoreEdge = smoothstep(0.83, 0.995, shoreU);
          float lapWave = 0.5 + 0.5 * sin(uTime * 2.3 - shoreU * 30.0 + (swellH + fineWave) * 2.8);
          float lap = mix(0.30, lapWave, clamp(swellAtten * 0.6 + fineAtten * 0.6, 0.0, 1.0));
          vec3 wetRimCol = vec3(0.014, 0.011, 0.010) + vec3(0.075, 0.044, 0.018) * lap * (0.32 + 0.68 * fresT);
          col = mix(deepCol + fresCol + skyCrest, wetRimCol, shoreEdge * 0.72) + specCol;
          float fogW = smoothstep(uFog.x * 1.8, uFog.y * 1.55, distW) * 0.14;
          col = mix(col, uFogColor * 0.24, fogW);
          alpha = mix(0.985, 0.90, shoreEdge * 0.52) * smoothstep(1.0, 0.86, r);
        } else {
          // Europa translucent glowing cyan bore-hole ice shelf
          float ring = smoothstep(0.18, 0.32, r) * (1.0 - smoothstep(0.32, 0.46, r));
          float core = 1.0 - smoothstep(0.0, 0.26, r);
          col = mix(vec3(0.12, 0.58, 0.88), vec3(0.55, 0.96, 1.0), core * 0.9 + ring * 0.5 + fres * 0.35);
          col += uGlow * (core * 0.7 + spec * 0.8);
          alpha = mix(0.76, 0.94, core) * smoothstep(1.0, 0.92, r);
        }
        gl_FragColor = vec4(col, alpha);
      }`
  });
}

// Bespoke animated planetary storm / vortex disc shader (Jupiter GRS, Saturn Hexagon, Neptune GDS, Sunspot)
function makeVortexDiscMat(f) {
  const mode = f.hexStorm ? 1.0 : f.sunspot ? 3.0 : (f.id === 'darkspot' ? 2.0 : 0.0);
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: GLOBAL_TIME,
      uCol: { value: new THREE.Color(f.col) },
      uGlow: { value: new THREE.Color(f.glow) },
      uMode: { value: mode }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uMode;
      uniform vec3 uCol, uGlow;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        vec3 col = uCol;
        float alpha = 0.0;
        if (uMode > 0.5 && uMode < 1.5) {
          // TRUE 6-sided rotating Saturn North Pole Hexagon jetstream!
          float rot = uTime * 0.32;
          vec2 rp = vec2(p.x * cos(rot) - p.y * sin(rot), p.x * sin(rot) + p.y * cos(rot));
          float a = atan(rp.y, rp.x) + 3.14159265;
          float seg = 1.04719755; // PI / 3
          float hexD = cos(floor(0.5 + a / seg) * seg - a) * length(rp);
          float edge = smoothstep(0.84, 0.78, hexD);
          float dJet = (hexD - 0.72) * 14.0;
          float dMid = (hexD - 0.50) * 10.0;
          float jetBand = exp(-(dJet * dJet));
          float midBand = exp(-(dMid * dMid));
          float eye = smoothstep(0.24, 0.06, r);
          float swirl = 0.5 + 0.5 * sin(a * 6.0 - r * 14.0 + uTime * 2.4);
          col = mix(vec3(0.10, 0.34, 0.48), vec3(0.92, 0.78, 0.42), midBand * 0.82 + swirl * 0.22);
          col = mix(col, vec3(0.35, 0.96, 1.0), jetBand * 1.0);
          col = mix(col, vec3(0.05, 0.14, 0.24), eye * 0.94);
          alpha = edge * (0.86 + jetBand * 0.14);
        } else if (uMode > 2.5) {
          // Magnetic Sunspot: dark recessed cool umbra + radiating filament penumbra!
          if (r > 1.0) discard;
          float umbra = smoothstep(0.42, 0.22, r);
          float pen = smoothstep(0.95, 0.35, r) * (1.0 - umbra);
          float fil = 0.5 + 0.5 * sin(ang * 38.0 + sin(r * 16.0 - uTime * 1.4) * 2.2);
          col = mix(vec3(1.0, 0.58, 0.14), vec3(0.95, 0.32, 0.05), fil * 0.65);
          col = mix(col, vec3(0.14, 0.04, 0.01), umbra * 0.92);
          col += vec3(1.0, 0.85, 0.4) * (1.0 - smoothstep(0.75, 0.98, r)) * pen * fil * 0.55;
          alpha = smoothstep(1.0, 0.82, r) * 0.92;
        } else if (uMode > 1.5) {
          // Neptune Great Dark Spot: crisp cobalt-indigo supersonic oval + white methane cirrus!
          vec2 ep = vec2(p.x * 0.82, p.y * 1.15);
          float er = length(ep);
          if (er > 1.0) discard;
          float swirl = 0.5 + 0.5 * sin(atan(ep.y, ep.x) * 3.0 - er * 10.0 + uTime * 1.8);
          col = mix(vec3(0.08, 0.18, 0.58), vec3(0.18, 0.45, 0.95), smoothstep(0.2, 0.9, er) * 0.7 + swirl * 0.25);
          float cirrus = smoothstep(0.55, 0.78, er) * smoothstep(0.92, 0.76, er) * smoothstep(0.1, 0.8, sin(atan(ep.y, ep.x) * 2.0 + 0.8));
          col = mix(col, vec3(0.94, 0.98, 1.0), cirrus * 0.88);
          alpha = smoothstep(1.0, 0.82, er) * 0.88;
        } else {
          // Jupiter Great Red Spot: warm swirling crimson/ochre oval anticyclone!
          vec2 ep = vec2(p.x * 0.78, p.y * 1.18);
          float er = length(ep);
          if (er > 1.0) discard;
          float a = atan(ep.y, ep.x);
          float spiral = 0.5 + 0.5 * sin(a * 4.0 + er * 12.0 - uTime * 1.6);
          float dRing = (er - 0.62) * 5.5;
          float ring = exp(-(dRing * dRing));
          col = mix(vec3(0.68, 0.16, 0.08), vec3(0.95, 0.46, 0.22), spiral * 0.55 + ring * 0.45);
          col = mix(col, vec3(0.96, 0.80, 0.56), smoothstep(0.75, 0.95, er) * 0.75);
          alpha = smoothstep(1.0, 0.84, er) * 0.9;
        }
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }`
  });
}

Object.assign(PlanetSurfaceWorld.prototype, {
  _buildSolidTerrainWorld() {
    const size = 320, segs = surfaceTerrainSegs();
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(this.spec.groundA);
    const cB = new THREE.Color(this.spec.groundB);
    const tmpC = new THREE.Color();
    const strataOchre = new THREE.Color(0xe89e5c);
    const strataRust = new THREE.Color(0xb54422);
    const strataBasalt = new THREE.Color(0x522518);
    const strataSand = new THREE.Color(0xdcb080);
    const snowCol = new THREE.Color(0xf4f9ff);
    const moonEjectaCol = new THREE.Color(0xb8bcc4);
    const basaltCol = new THREE.Color(0x45261c);
    const tholinRim = new THREE.Color(0x6e3126);
    const deltaSilt = new THREE.Color(0xebb98a);
    const pyriteCol = new THREE.Color(0xdfd094);
    const icePeakCol = new THREE.Color(0xd2edff);
    const wetShoreCol = new THREE.Color(0x22160f);
    const seaBedCol = new THREE.Color(0x06080e);
    const featCol = this.spec.features.map(f => [new THREE.Color(f.col), new THREE.Color(f.glow)]);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);
      const t = clamp((y + 4) / 14, 0, 1);
      tmpC.copy(cB).lerp(cA, t);
      // Large-scale albedo patches (dark maria, bright ejecta) break up the plain.
      tmpC.multiplyScalar(0.90 + 0.22 * (fbm2(x * 0.012 + 40, z * 0.012 - 13, 3) * 0.5 + 0.5));

      this.spec.features.forEach((f, k) => {
        if (f.kind === 'canyon') {
          const ev = surfaceCanyonEval(x, z, f);
          if (ev && ev.u < 1.25 && ev.endMask > 0.05) {
            // Dramatic banded iron-oxide sedimentary strata painted down the cliff walls!
            const band = Math.sin(y * 1.45 + fbm2(x * 0.08, z * 0.08, 2) * 1.6);
            const wallK = clamp((1.12 - ev.u) * 2.2, 0, 1) * ev.endMask;
            if (band > 0.45) tmpC.lerp(strataOchre, wallK * 0.72);
            else if (band > -0.1) tmpC.lerp(strataRust, wallK * 0.65);
            else if (band > -0.55) tmpC.lerp(strataSand, wallK * 0.62);
            else tmpC.lerp(strataBasalt, wallK * 0.70);
          }
          return;
        }
        if (f.kind === 'heartglacier') {
          const he = surfaceHeartEval(x, z, f);
          if (he) {
            const inside = clamp(-he.hv * 1.9, 0, 1);
            const rimBand = Math.exp(-Math.pow((he.hv - 0.14) * 3.8, 2));
            if (rimBand > 0.05) tmpC.lerp(tholinRim, rimBand * 0.78);
            if (inside > 0.02) {
              const cellLine = Math.abs(Math.sin(he.nx * 14) * Math.sin(he.nz * 14));
              tmpC.lerp(featCol[k][0], Math.pow(inside, 0.55) * 0.94);
              tmpC.multiplyScalar(0.94 + cellLine * 0.06);
            }
          }
          return;
        }
        if (f.kind === 'ridge' || f.kind === 'cliff') {
          const lin = surfaceLinearEval(x, z, f);
          if (lin && lin.endMask > 0.05) {
            const near = Math.exp(-Math.pow(lin.ac / (lin.w * 0.85), 2)) * lin.endMask;
            if (f.snowCap && y > 6.5) tmpC.lerp(snowCol, clamp((y - 6.5) / 5.5, 0, 0.92) * near);
            else if (f.pyriteFrost && y > 6.0) tmpC.lerp(pyriteCol, clamp((y - 6.0) / 5.0, 0, 0.82) * near);
            else if (f.icePeaks && y > 3.5) tmpC.lerp(icePeakCol, clamp((y - 3.5) / 6.0, 0, 0.85) * near);
            else if (f.doubleRidge) {
              const trough = Math.exp(-Math.pow(lin.ac / 2.2, 2)) * lin.endMask;
              tmpC.lerp(featCol[k][0], near * 0.78);
              tmpC.lerp(strataBasalt, trough * 0.65);
            }
          }
          return;
        }
        const dx = x - f.x, dz = z - f.z;
        const d = Math.hypot(dx, dz);
        if (f.kind === 'craterpeak' && f.ejecta && d > f.r * 0.7 && d < f.r * 2.1) {
          const ang = Math.atan2(dz, dx);
          const ray = Math.pow(Math.max(0, Math.sin(ang * 7 + 0.4) * 0.5 + Math.cos(ang * 11 - 0.8) * 0.5), 3);
          const fade = clamp(1 - (d - f.r * 0.7) / (f.r * 1.4), 0, 1);
          tmpC.lerp(this.bodyId === 'moon' ? moonEjectaCol : snowCol, ray * fade * (this.bodyId === 'moon' ? 0.36 : 0.45));
        }
        if (d >= f.r * 1.05) return;
        const u = d / f.r;
        const blend = clamp(1 - u, 0, 1);
        if (f.kind === 'saltcrater') {
          tmpC.lerp(featCol[k][0], Math.pow(blend, 0.65) * 0.92);
        } else if (f.kind === 'volcano') {
          if (f.cryo) {
            if (u < 0.45) tmpC.lerp(icePeakCol, (1 - u / 0.45) * 0.78);
          } else if (f.shieldWide) {
            // Olympus Mons: weathered broad basaltic shield flows + layered basal escarpment cliff band (zero cartoon stripes!)
            const scarpU = f.scarp || 0.85;
            const scarpBand = Math.exp(-Math.pow((u - scarpU) / 0.075, 2));
            const lavaLobe = clamp(fbm2(x * 0.065 + 7.1, z * 0.065 - 4.3, 3) * 0.5 + 0.5, 0, 1);
            const flowTone = clamp(fbm2(x * 0.14 - 2.4, z * 0.14 + 5.7, 2) * 0.5 + 0.5, 0, 1);
            tmpC.lerp(strataRust, blend * 0.36 * (0.65 + 0.35 * lavaLobe));
            const ft = clamp((flowTone - 0.56) / 0.28, 0, 1);
            tmpC.lerp(basaltCol, ft * ft * (3 - 2 * ft) * blend * 0.32);
            // Dramatic towering dark-rust/basalt basal escarpment face around the perimeter
            tmpC.lerp(strataBasalt, scarpBand * 0.62);
            tmpC.lerp(strataOchre, Math.exp(-Math.pow((u - (scarpU + 0.065)) / 0.055, 2)) * 0.36);
            if (u < (f.calderaR || 0.26)) {
              tmpC.lerp(strataBasalt, (1 - u / (f.calderaR || 0.26)) * 0.52);
            }
          } else {
            const lavaLobe = clamp(fbm2(x * 0.09 + 3.2, z * 0.09 - 1.8, 3) * 0.5 + 0.5, 0, 1);
            tmpC.lerp(basaltCol, lavaLobe * blend * 0.36);
            if (f.lavaGlow && u < (f.calderaR || 0.26)) {
              tmpC.lerp(featCol[k][1], (1 - u / (f.calderaR || 0.26)) * 0.72);
            } else if (u < (f.calderaR || 0.28)) {
              tmpC.lerp(strataBasalt, (1 - u / (f.calderaR || 0.28)) * 0.45);
            }
          }
        } else if (f.kind === 'rover') {
          // Ancient braided clay/silt delta fan in Jezero Crater
          const ang = Math.atan2(dz, dx);
          const fanDir = Math.exp(-Math.pow((ang + Math.PI * 0.75) * 1.5, 2));
          tmpC.lerp(deltaSilt, (fanDir * 0.55 + blend * 0.22) * clamp(1 - u, 0, 1));
        } else if (f.kind === 'lake' && this._isTitanSea?.(f)) {
          // Wet hydrocarbon-darkened pebble beach apron & dark submerged Kraken Mare floor
          const ang = Math.atan2(dz, dx);
          const rMod = this._lakeShapeMod(f, ang);
          const lu = d / (f.r * rMod);
          const wetBand = Math.exp(-Math.pow((lu - 0.96) / 0.13, 2));
          if (wetBand > 0.02) tmpC.lerp(wetShoreCol, wetBand * 0.72);
          if (lu < 0.92) tmpC.lerp(seaBedCol, clamp((0.92 - lu) * 4.5, 0, 0.92));
        } else if (f.kind === 'icedome' && f.flatTop && u > 0.45 && u < 0.98) {
          // Pale salt streaks down Ahuna Mons steep flanks
          const streak = Math.pow(Math.max(0, Math.sin(Math.atan2(dz, dx) * 14)), 4);
          tmpC.lerp(snowCol, streak * 0.65);
        }
      });

      colors[i * 3] = tmpC.r; colors[i * 3 + 1] = tmpC.g; colors[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this._bakeTerrainLight(geo, size, segs);

    const icyWorld = ['europa', 'pluto', 'haumea', 'eris', 'triton', 'enceladus', 'comet'].includes(this.bodyId);
    const isEuropa = this.bodyId === 'europa';
    const isMars = this.bodyId === 'mars';
    const isMoon = this.bodyId === 'moon';
    const isTitan = this.bodyId === 'titan';
    const isBrightDay = ['earth', 'mars', 'venus'].includes(this.bodyId);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uSunCol: { value: new THREE.Color(this.vista.sunCol) },
        uGlowCol: { value: new THREE.Color(this.vista.glowCol) },
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uCliffCol: { value: new THREE.Color(this.spec.rockCol) },
        uSpec: { value: isMoon ? 0.02 : icyWorld ? 0.55 : isTitan ? 0.10 : 0.16 },
        uRimGain: { value: isMoon ? 0.16 : isTitan ? 0.42 : 0.75 },
        uDimGain: { value: isTitan ? 0.68 : 1.0 },
        uEuropa: { value: isEuropa ? 1.0 : 0.0 },
        uMars: { value: isMars ? 1.0 : 0.0 },
        uBrightDay: { value: isBrightDay ? 1.0 : 0.0 }
      },
      vertexShader: `
        attribute vec3 color;
        attribute float aShade;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vShade;
        void main() {
          vColor = color;
          vShade = aShade;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor, uCliffCol, uSunCol, uGlowCol;
        uniform float uFogNear, uFogFar, uSpec, uRimGain, uDimGain, uEuropa, uMars, uBrightDay;
        varying vec3 vColor, vNormalW, vWorldPos;
        varying float vShade;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float europaBand(vec2 p, vec2 dir, float freq, float phase, float warp) {
          float w = (n2(p * 0.055 + phase) - 0.5) * warp + (n2(p * 0.19 - phase) - 0.5) * (warp * 0.28);
          return abs(sin(dot(p, dir) * freq + phase + w));
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          float dist = length(cameraPosition - vWorldPos);
          float detailK = 1.0 - smoothstep(32.0, 115.0, dist);
          float g1 = n2(vWorldPos.xz * 0.45);
          float g2 = n2(vWorldPos.xz * 2.1);
          float g3 = n2(vWorldPos.xz * 7.3);
          float strata = sin(vWorldPos.y * 3.6 + g1 * 2.2) * 0.5 + 0.5;
          float micro = ((g1 * 0.55 + g2 * 0.3 + g3 * 0.15) - 0.5) * (0.36 + 0.55 * detailK);
          vec3 Np = normalize(N + vec3(micro * 0.3, 0.0, (g2 - 0.5) * 0.26 * detailK));
          float slope = 1.0 - smoothstep(0.60, 0.90, N.y);
          // Crisp horizontal sedimentary rock strata along steep canyon walls (especially Valles Marineris!)
          float cliffMix = mix(0.65, 0.48, uMars);
          float marsBand = sin(vWorldPos.y * 2.4 + g1 * 1.6) * 0.5 + 0.5;
          float marsThin = sin(vWorldPos.y * 6.8 + g2 * 1.1) * 0.5 + 0.5;
          vec3 cliffBase = mix(uCliffCol * (0.72 + strata * 0.48), mix(vec3(0.30, 0.16, 0.11), vec3(0.86, 0.64, 0.44), marsBand * 0.72 + marsThin * 0.28), uMars * 0.78);
          vec3 albedo = mix(vColor * (0.92 + micro * 0.24), cliffBase, slope * cliffMix);
          float specK = uSpec;
          if (uEuropa > 0.5) {
            vec2 ep = vWorldPos.xz;
            float farFade = 1.0 - smoothstep(65.0, 175.0, dist);
            float fineFade = 1.0 - smoothstep(38.0, 120.0, dist);
            float b1 = europaBand(ep, vec2(0.92, 0.39), 0.145, 0.7, 1.55);
            float b2 = europaBand(ep, vec2(0.36, -0.93), 0.132, 2.4, 1.45);
            float b3 = europaBand(ep, vec2(-0.74, 0.67), 0.195, 4.1, 1.25);
            float b4 = europaBand(ep, vec2(-0.88, -0.47), 0.245, 1.3, 1.10);
            float major = max(
              1.0 - smoothstep(0.015, 0.155, b1),
              max(1.0 - smoothstep(0.015, 0.145, b2), (1.0 - smoothstep(0.012, 0.115, b3)) * 0.85)
            );
            float coreOchre = max(1.0 - smoothstep(0.0, 0.048, b1), 1.0 - smoothstep(0.0, 0.045, b2));
            float f1 = europaBand(ep, vec2(0.62, 0.78), 0.38, 3.2, 1.35);
            float f2 = europaBand(ep, vec2(0.98, -0.19), 0.44, 5.5, 1.25);
            float cyanCrack = max(
              1.0 - smoothstep(0.004, 0.052, b4),
              max(1.0 - smoothstep(0.003, 0.042, f1), 1.0 - smoothstep(0.003, 0.038, f2)) * fineFade
            );
            vec3 ochreCol = mix(vec3(0.62, 0.30, 0.19), vec3(0.38, 0.16, 0.10), coreOchre);
            vec3 cyanCol = vec3(0.28, 0.80, 1.0);
            albedo = mix(albedo, ochreCol, clamp(major * (0.72 + 0.2 * farFade), 0.0, 0.86));
            albedo = mix(albedo, cyanCol, clamp(cyanCrack * 0.78, 0.0, 0.85));
            float ridgeN = (coreOchre - cyanCrack) * 0.26 * farFade;
            Np = normalize(Np + vec3(ridgeN, 0.0, -ridgeN * 0.7));
            specK = uSpec + cyanCrack * 0.55 - major * 0.20;
          }
          float diff = max(dot(Np, L), 0.0) * vShade;
          float aoFloor = mix(0.66, 0.74, uBrightDay);
          float ao = clamp(vShade * 1.45, aoFloor, 1.0);
          float hemiGain = mix(0.76, 0.94, uBrightDay);
          vec3 hemi = mix(uGroundCol, uSkyCol, Np.y * 0.5 + 0.5) * hemiGain * ao;
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(Np, H), 0.0001), icyPow()) * max(specK, 0.0) * diff;
          float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0) * pow(max(dot(-V, L), 0.0001), 2.0);
          float fill = mix(0.20 + 0.06 * Np.y, 0.28 + 0.08 * Np.y, uBrightDay);
          vec3 marsBounce = vec3(0.075, 0.034, 0.018) * uMars * (1.0 - clamp(diff, 0.0, 1.0)) * (0.65 + 0.35 * slope);
          vec3 col = (albedo * (hemi + fill + diff * uSunCol * 1.12) + marsBounce + vec3(spec) + mix(uGlowCol, uSunCol, 0.5) * albedo * rim * uRimGain) * uDimGain;
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          float sunHaze = pow(max(dot(-V, L), 0.0001), 6.0);
          col = mix(col, uFogColor + uGlowCol * sunHaze * 0.22, fogF);
          gl_FragColor = vec4(col, 1.0);
        }
      `.replace('icyPow()', icyWorld ? '48.0' : '22.0')
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.name = 'surface_ground';
    this.terrainMesh = terrain;
    this.worldGroup.add(terrain);

    // Wide tapered outer horizon skirt beyond the 320x320 terrain
    const skirtGeo = new THREE.RingGeometry(152, 460, 48, 8);
    skirtGeo.rotateX(-Math.PI / 2);
    const sPos = skirtGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const ox = sPos.getX(i), oz = sPos.getZ(i);
      const r0 = Math.hypot(ox, oz) || 152;
      const u = clamp((r0 - 152) / (460 - 152), 0, 1);
      const tOut = Math.pow(u, 1.55);
      const nr = 152 + tOut * (460 - 152);
      const sx = (ox / r0) * nr, sz = (oz / r0) * nr;
      sPos.setX(i, sx); sPos.setZ(i, sz);
      const edgeH = this.getHeight(clamp(sx, -158, 158), clamp(sz, -158, 158));
      const inSquare = Math.max(Math.abs(sx), Math.abs(sz)) < 159.5;
      const basin = fbm2(sx * 0.011 + 5.2, sz * 0.011 - 3.7, 3) * 4.2 * Math.sin(tOut * Math.PI);
      const sy = inSquare
        ? Math.min(edgeH - 1.2, -2.4)
        : lerp(edgeH - 0.55, -4.4, Math.pow(tOut, 0.72)) + basin;
      sPos.setY(i, sy);
    }
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uGroundA: { value: new THREE.Color(this.spec.groundA) },
        uGroundB: { value: new THREE.Color(this.spec.groundB) },
        uSunCol: { value: new THREE.Color(this.vista.sunCol) },
        uGlowCol: { value: new THREE.Color(this.vista.glowCol) },
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uSkyHoriz: { value: new THREE.Color(this.spec.skyHoriz) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uEuropa: { value: isEuropa ? 1.0 : 0.0 },
        uDimGain: { value: isTitan ? 0.68 : 1.0 },
        uBrightDay: { value: isBrightDay ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uGroundA, uGroundB, uSunCol, uGlowCol, uFogColor, uSkyHoriz;
        uniform float uFogNear, uFogFar, uEuropa, uDimGain, uBrightDay;
        varying vec3 vWorldPos, vNormalW;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          float patchN = n2(vWorldPos.xz * 0.014 + 3.1) * 0.65 + n2(vWorldPos.xz * 0.042 - 1.7) * 0.35;
          vec3 albedo = mix(uGroundB, uGroundA, clamp(patchN, 0.0, 1.0)) * (0.90 + 0.22 * patchN);
          if (uEuropa > 0.5) {
            float l1 = 1.0 - smoothstep(0.02, 0.16, abs(sin(dot(vWorldPos.xz, vec2(0.92, 0.39)) * 0.145 + 0.7)));
            float l2 = 1.0 - smoothstep(0.02, 0.15, abs(sin(dot(vWorldPos.xz, vec2(0.36, -0.93)) * 0.132 + 2.4)));
            albedo = mix(albedo, vec3(0.54, 0.26, 0.16), max(l1, l2) * 0.42);
          }
          float diff = max(dot(N, L), 0.0);
          vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * mix(0.74, 0.92, uBrightDay);
          float fill = mix(0.24, 0.32, uBrightDay);
          vec3 col = albedo * (hemi + fill + diff * uSunCol * 1.05) * uDimGain;
          float rad = length(vWorldPos.xz);
          float dist = length(cameraPosition - vWorldPos);
          float radFade = smoothstep(168.0, 385.0, rad);
          float fogF = clamp(max(smoothstep(uFogNear, uFogFar, dist), radFade), 0.0, 1.0);
          float sunHaze = pow(max(dot(-V, L), 0.0001), 6.0);
          vec3 horizCol = mix(uFogColor, uSkyHoriz * 0.96, smoothstep(240.0, 440.0, rad)) + uGlowCol * sunHaze * 0.22;
          gl_FragColor = vec4(mix(col, horizCol, fogF), 1.0);
        }
      `
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.name = 'surface_horizon_skirt';
    this.worldGroup.add(skirt);

    // Instanced world-authentic surface geology:
    //   • Europa: pale fractured water-ice chaos plates + translucent blue-cyan ice blocks (zero red boulders!)
    //   • Titan: smooth rounded pale water-ice cobbles (zero red Mars rocks!)
    //   • Mars: rust-iron basalt rocks + layered red sandstone slabs
    //   • Other worlds: sun-lit color-jittered local regolith boulders
    const rng = makeRng(this.bodyId.charCodeAt(0) * 131 + 7);
    const fogCfg = { color: this.spec.fogColor, near: this.spec.fogNear, far: this.spec.fogFar };
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    const isClearZone = (x, z) =>
      Math.hypot(x, z - 14) < 15 ||
      Math.hypot(x - this.shipPos.x, z - this.shipPos.z) < 6 ||
      Math.hypot(x - this.basePos.x, z - this.basePos.z) < 6;

    if (this.bodyId === 'europa') {
      // 1) Pale fractured water-ice chaos plates (tilted Conamara Chaos ice rafts)
      const plateCount = PLATFORM.touchPrimary ? 105 : 160;
      const plateMat = rockInstancedMat(0xdaf0ff, { fog: fogCfg });
      const plates = new THREE.InstancedMesh(GEO.box, plateMat, plateCount);
      for (let i = 0; i < plateCount; i++) {
        let x, z;
        if (i < plateCount * 0.35) {
          const f = this.spec.features[i % this.spec.features.length];
          const a = rng() * Math.PI * 2, r = f.r * (0.85 + rng() * 0.9);
          x = f.x + Math.cos(a) * r; z = f.z + Math.sin(a) * r;
        } else { x = (rng() - 0.5) * 220; z = (rng() - 0.5) * 220; }
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.65 + Math.pow(rng(), 2.1) * 2.4;
          dummy.position.set(x, y + s * 0.08, z);
          dummy.rotation.set((rng() - 0.5) * 0.36, rng() * Math.PI * 2, (rng() - 0.5) * 0.36);
          dummy.scale.set(s * (1.2 + rng() * 0.8), s * (0.20 + rng() * 0.16), s * (0.9 + rng() * 0.7));
        }
        dummy.updateMatrix();
        plates.setMatrixAt(i, dummy.matrix);
        const cool = 0.86 + rng() * 0.16;
        plates.setColorAt(i, c.setRGB(cool * 0.94, cool * 0.98, Math.min(1.08, cool * 1.04)));
      }
      plates.instanceMatrix.needsUpdate = true;
      plates.instanceColor.needsUpdate = true;
      plates.computeBoundingSphere();
      this.worldGroup.add(plates);

      // 2) Translucent blue-cyan fractured glacial ice blocks
      const blockCount = PLATFORM.touchPrimary ? 60 : 92;
      const iceBlockMat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uLightDir: GLOBAL_LIGHT_DIR,
          uSkyCol: GLOBAL_SKY_COL,
          uGroundCol: GLOBAL_GROUND_COL,
          uFogColor: { value: new THREE.Color(fogCfg.color) },
          uFog: { value: new THREE.Vector2(fogCfg.near, fogCfg.far) }
        },
        vertexShader: `
          varying vec3 vN; varying vec3 vW; varying vec3 vC;
          void main() {
            mat4 im = instanceMatrix;
            vec4 wp = modelMatrix * im * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
            #ifdef USE_INSTANCING_COLOR
              vC = instanceColor;
            #else
              vC = vec3(1.0);
            #endif
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor; uniform vec2 uFog;
          varying vec3 vN; varying vec3 vW; varying vec3 vC;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(uLightDir);
            float ndl = max((dot(N, L) + 0.35) / 1.35, 0.0);
            float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.6);
            float spec = pow(max(dot(N, normalize(L + V)), 0.0001), 64.0);
            vec3 iceBody = vec3(0.46, 0.84, 0.99) * vC;
            vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * 0.65 + vec3(0.18, 0.24, 0.30);
            vec3 col = iceBody * (hemi + ndl * 0.95) + vec3(0.76, 0.96, 1.0) * (fres * 0.52 + spec * 0.95);
            float fogF = smoothstep(uFog.x, uFog.y, length(cameraPosition - vW));
            gl_FragColor = vec4(mix(col, uFogColor, fogF), mix(0.76, 0.94, fres));
          }`
      });
      const iceBlocks = new THREE.InstancedMesh(GEO.octa, iceBlockMat, blockCount);
      for (let i = 0; i < blockCount; i++) {
        const x = (rng() - 0.5) * 210, z = (rng() - 0.5) * 210;
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.28 + Math.pow(rng(), 2.2) * 1.15;
          dummy.position.set(x, y + s * 0.32, z);
          dummy.rotation.set(rng() * 1.4, rng() * Math.PI * 2, rng() * 1.4);
          dummy.scale.set(s * (0.85 + rng() * 0.55), s * (0.65 + rng() * 0.65), s * (0.8 + rng() * 0.5));
        }
        dummy.updateMatrix();
        iceBlocks.setMatrixAt(i, dummy.matrix);
        iceBlocks.setColorAt(i, c.setRGB(0.78 + rng() * 0.22, 0.92 + rng() * 0.08, 1.0));
      }
      iceBlocks.instanceMatrix.needsUpdate = true;
      iceBlocks.instanceColor.needsUpdate = true;
      iceBlocks.computeBoundingSphere();
      this.worldGroup.add(iceBlocks);
    } else if (this.bodyId === 'titan') {
      // Authentic ESA Huygens 8–22 cm rounded dusty tholin-stained water-ice cobbles (with rare ~26 cm ice stones)
      const cobbleCount = PLATFORM.touchPrimary ? 210 : 320;
      const cobbleMat = rockInstancedMat(0x8c877e, { fog: fogCfg });
      const cobbles = new THREE.InstancedMesh(GEO.sphereLo, cobbleMat, cobbleCount);
      for (let i = 0; i < cobbleCount; i++) {
        let x, z;
        if (i < cobbleCount * 0.45) {
          const f = this.spec.features[i % this.spec.features.length];
          const a = rng() * Math.PI * 2, r = f.r * (0.93 + rng() * 0.52);
          x = f.x + Math.cos(a) * r; z = f.z + Math.sin(a) * r;
        } else if (i < cobbleCount * 0.72) {
          x = (rng() - 0.5) * 110; z = (rng() - 0.5) * 110 - 12;
        } else {
          x = (rng() - 0.5) * 200; z = (rng() - 0.5) * 200;
        }
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          let inSea = false;
          for (const lf of this.spec.features) {
            if (!this._isTitanSea?.(lf)) continue;
            const ld = Math.hypot(x - lf.x, z - lf.z);
            const lrMod = this._lakeShapeMod(lf, Math.atan2(z - lf.z, x - lf.x));
            if (ld < lf.r * lrMod * 0.93) { inSea = true; break; }
          }
          if (inSea) { dummy.scale.setScalar(0.001); }
          else {
            const y = this.getHeight(x, z);
            const rareStone = rng() > 0.94 ? 0.026 : 0;
            const s = 0.032 + Math.pow(rng(), 2.2) * 0.055 + rareStone;
            dummy.position.set(x, y + s * 0.12, z);
            dummy.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
            dummy.scale.set(s * (1.08 + rng() * 0.28), s * (0.46 + rng() * 0.18), s * (0.92 + rng() * 0.24));
          }
        }
        dummy.updateMatrix();
        cobbles.setMatrixAt(i, dummy.matrix);
        const iceShade = 0.80 + rng() * 0.26;
        cobbles.setColorAt(i, c.setRGB(iceShade * 1.02, iceShade * 0.99, iceShade * 0.94));
      }
      cobbles.instanceMatrix.needsUpdate = true;
      cobbles.instanceColor.needsUpdate = true;
      cobbles.computeBoundingSphere();
      this.worldGroup.add(cobbles);
    } else if (this.bodyId === 'mars') {
      // 1) Angular dark rust-iron Martian basalt rocks
      const basaltCount = PLATFORM.touchPrimary ? 115 : 170;
      const basaltMat = rockInstancedMat(0x5d3728, { fog: fogCfg });
      const basalt = new THREE.InstancedMesh(GEO.dodeca, basaltMat, basaltCount);
      for (let i = 0; i < basaltCount; i++) {
        let x, z;
        if (i < basaltCount * 0.35) {
          const f = this.spec.features[i % this.spec.features.length];
          const a = rng() * Math.PI * 2, r = f.r * (0.85 + rng() * 0.75);
          x = f.x + Math.cos(a) * r; z = f.z + Math.sin(a) * r;
        } else { x = (rng() - 0.5) * 220; z = (rng() - 0.5) * 220; }
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.22 + Math.pow(rng(), 2.7) * 1.55;
          dummy.position.set(x, y + s * 0.14, z);
          dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
          dummy.scale.set(s * (1.05 + rng() * 0.45), s * (0.52 + rng() * 0.34), s);
        }
        dummy.updateMatrix();
        basalt.setMatrixAt(i, dummy.matrix);
        const shade = 0.80 + rng() * 0.36;
        basalt.setColorAt(i, c.setRGB(shade * 1.05, shade * 0.94, shade * 0.88));
      }
      basalt.instanceMatrix.needsUpdate = true;
      basalt.instanceColor.needsUpdate = true;
      basalt.computeBoundingSphere();
      this.worldGroup.add(basalt);

      // 2) Layered red Martian sandstone slabs (sedimentary outcrop plates)
      const slabCount = PLATFORM.touchPrimary ? 60 : 95;
      const slabMat = rockInstancedMat(0xa55c3c, { fog: fogCfg });
      const slabs = new THREE.InstancedMesh(GEO.box, slabMat, slabCount);
      for (let i = 0; i < slabCount; i++) {
        const x = (rng() - 0.5) * 215, z = (rng() - 0.5) * 215;
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.75 + Math.pow(rng(), 2.1) * 2.1;
          dummy.position.set(x, y + s * 0.06, z);
          dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
          dummy.scale.set(s * (1.35 + rng() * 0.7), s * (0.18 + rng() * 0.12), s * (0.95 + rng() * 0.55));
        }
        dummy.updateMatrix();
        slabs.setMatrixAt(i, dummy.matrix);
        const tint = 0.84 + rng() * 0.28;
        slabs.setColorAt(i, c.setRGB(Math.min(1.15, tint * 1.08), tint * 0.92, tint * 0.82));
      }
      slabs.instanceMatrix.needsUpdate = true;
      slabs.instanceColor.needsUpdate = true;
      slabs.computeBoundingSphere();
      this.worldGroup.add(slabs);
    } else {
      const count = PLATFORM.touchPrimary ? 160 : 240;
      const rockMat = rockInstancedMat(this.spec.rockCol, { fog: fogCfg });
      const inst = new THREE.InstancedMesh(GEO.dodeca, rockMat, count);
      for (let i = 0; i < count; i++) {
        let x, z;
        if (i < count * 0.35) {
          const f = this.spec.features[i % this.spec.features.length];
          const a = rng() * Math.PI * 2, r = f.r * (0.9 + rng() * 0.8);
          x = f.x + Math.cos(a) * r; z = f.z + Math.sin(a) * r;
        } else { x = (rng() - 0.5) * 220; z = (rng() - 0.5) * 220; }
        if (isClearZone(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.22 + Math.pow(rng(), 2.8) * 1.7;
          dummy.position.set(x, y + s * 0.12, z);
          dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
          dummy.scale.set(s * (1 + rng() * 0.5), s * (0.5 + rng() * 0.35), s);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        inst.setColorAt(i, c.setScalar(0.82 + rng() * 0.42));
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      this.worldGroup.add(inst);
    }
  },

  _buildCloudDeckWorld() {
    const sun = this.bodyId === 'sun';
    const cloudMat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uA: { value: new THREE.Color(this.spec.deckA) },
        uB: { value: new THREE.Color(this.spec.deckB) },
        uFog: { value: new THREE.Color(this.spec.skyHoriz) },
        uLightDir: GLOBAL_LIGHT_DIR,
        uFlash: { value: 0 },
        uSunSea: { value: sun ? 1 : 0 },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 uA, uB, uFog, uLightDir; uniform float uTime, uFlash, uSunSea; varying vec3 vW;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += n2(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return v; }
        void main() {
          vec2 p = vW.xz * 0.018;
          vec2 q = vec2(fbm(p + uTime * 0.02), fbm(p + 4.3 - uTime * 0.015));
          float bands = sin(vW.z * 0.05 + q.x * 4.0) * 0.5 + 0.5;
          float c = fbm(p * 2.0 + q * 2.4 + vec2(uTime * 0.03, 0.0));
          vec3 col = mix(uA, uB, clamp(bands * 0.6 + c * 0.7 - 0.15, 0.0, 1.0));
          float bump = fbm(p * 6.0 + q * 3.0);
          col *= 0.82 + 0.45 * bump * (0.65 + 0.35 * uLightDir.y);
          if (uSunSea > 0.5) col = col * 1.65 + vec3(1.2, 0.55, 0.08) * pow(max(c, 0.0001), 3.0) * 2.0;
          col += vec3(1.0, 0.95, 0.85) * uFlash * smoothstep(0.55, 0.8, c) * 1.2;
          float d = length(vW.xz - cameraPosition.xz);
          col = mix(col, uFog, smoothstep(65.0, 235.0, d));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.seaMat = cloudMat;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), cloudMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -14;
    this.worldGroup.add(sea);

    const veilMat = new THREE.MeshBasicMaterial({ color: this.spec.deckB, map: TEX_DOT, transparent: true, opacity: 0.22, depthWrite: false });
    for (let i = 0; i < 26; i++) {
      const v = new THREE.Mesh(GEO.disc, veilMat);
      v.rotation.x = -Math.PI / 2;
      v.position.set(Math.cos(i * 2.4) * (40 + i * 6), -7 - (i % 3) * 2, Math.sin(i * 2.4) * (40 + i * 6) - 20);
      v.scale.setScalar(26 + (i % 4) * 9);
      this.worldGroup.add(v);
      this.skyAnims.push({ obj: v, spinZ: 0.02 * (i % 2 ? 1 : -1) });
    }

    const deckMat = sciFiMat(0x3a486b, { roughness: 0.28, metalness: 0.65, env: 1, rimStrength: 0.38 });
    const trimMat = sciFiMat(this.spec.accent, { emissive: this.spec.accent, emissiveIntensity: 0.55 });
    const underMat = sciFiMat(0x1f2742, { roughness: 0.6, metalness: 0.5 });
    const ringMat = holoRingMat(this.spec.accent);

    const hub = addPart(this.worldGroup, GEO.cyl, deckMat, [0, -0.35, 14], { scale: [17, 0.7, 17] });
    hub.name = 'surface_ground';
    addPart(this.worldGroup, GEO_DECK_KEEL, underMat, [0, -3.2, 14], { scale: [15, 5, 15] });
    addPart(this.worldGroup, GEO.torusThin, trimMat, [0, 0.04, 14], { scale: 16.6, rot: [Math.PI / 2, 0, 0] });
    addPart(this.worldGroup, GEO.torus, ringMat, [0, -1.4, 14], { scale: [17.5, 17.5, 3], rot: [Math.PI / 2, 0, 0] });

    for (const f of this.spec.features) {
      const plat = addPart(this.worldGroup, GEO.cyl, deckMat, [f.x, -0.35, f.z], { scale: [12, 0.7, 12] });
      plat.name = 'surface_ground';
      addPart(this.worldGroup, GEO_DECK_KEEL, underMat, [f.x, -2.6, f.z], { scale: [10.5, 3.8, 10.5] });
      addPart(this.worldGroup, GEO.torusThin, trimMat, [f.x, 0.04, f.z], { scale: 11.6, rot: [Math.PI / 2, 0, 0] });

      const from = new THREE.Vector3(0, 0, 14), to = new THREE.Vector3(f.x, 0, f.z);
      const dir = to.clone().sub(from).normalize();
      const a = from.clone().addScaledVector(dir, 16.2), b = to.clone().addScaledVector(dir, -11.2);
      const mid = a.clone().lerp(b, 0.5);
      const len = Math.max(1, a.distanceTo(b));
      const ang = Math.atan2(dir.x, dir.z);
      const bridge = addPart(this.worldGroup, GEO.box, sciFiMat(0x4b6896, { opacity: 0.85, transparent: true, env: 1 }), [mid.x, -0.2, mid.z], { scale: [4.4, 0.35, len], rot: [0, ang, 0] });
      bridge.name = 'surface_ground';
      for (const sd of [-1, 1]) {
        addPart(this.worldGroup, GEO.box, trimMat, [mid.x + Math.cos(ang) * 2.2 * sd, 0.0, mid.z - Math.sin(ang) * 2.2 * sd], { scale: [0.12, 0.12, len], rot: [0, ang, 0] });
      }
    }
  },

  _crystalCluster(parent, col, glow, at, scale = 1, n = 7, seed = 1) {
    const rng = makeRng(seed * 977 + 13);
    const mat = sciFiMat(col, { roughness: 0.14, metalness: 0.22, emissive: glow, emissiveIntensity: 0.12, env: 1, rimColor: glow, rimStrength: 0.38 });
    const g = new THREE.Group();
    g.position.set(at[0], at[1], at[2]);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(GEO_SHARD, mat);
      const a = rng() * Math.PI * 2, r = i === 0 ? 0 : 0.25 + rng() * 0.7;
      const s = (i === 0 ? 1.6 : 0.6 + rng() * 0.8) * scale;
      m.position.set(Math.cos(a) * r * scale, s * 0.45, Math.sin(a) * r * scale);
      m.rotation.set(Math.cos(a) * r * 0.9, rng() * 3, -Math.sin(a) * r * 0.9);
      m.scale.set(s * 1.3, s * 1.6, s * 1.3);
      g.add(m);
    }
    parent.add(g);
    return g;
  },

  _buildLandmarks() {
    for (const f of this.spec.features) {
      const g = new THREE.Group();
      const y = this.getHeight(f.x, f.z);
      const pos = new THREE.Vector3(f.x, y, f.z);
      g.position.copy(pos);

      const glowM = new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.88 });
      const steelM = sciFiMat(0xdce6f5, { roughness: 0.24, metalness: 0.72, env: 1 });
      const darkM = sciFiMat(0x28324d, { roughness: 0.42, metalness: 0.68 });
      const goldM = sciFiMat(0xffc842, { roughness: 0.18, metalness: 0.9, env: 1, rimColor: 0xffe89e, rimStrength: 0.4 });
      let tagY = 5.4;

      if (f.kind === 'canyon') {
        // Valles Marineris: safe dramatic overlook deck right at the rim facing east into the chasm!
        const deckM = sciFiMat(0x3a4661, { roughness: 0.35, metalness: 0.65, env: 0.8 });
        const railM = sciFiMat(0xe2ecf8, { roughness: 0.25, metalness: 0.75 });
        addPart(g, GEO.box, deckM, [0.8, 0.18, 0], { scale: [4.6, 0.32, 6.2] });
        addPart(g, GEO.box, darkM, [2.8, -0.65, -2.2], { scale: [0.35, 1.5, 0.35] });
        addPart(g, GEO.box, darkM, [2.8, -0.65, 2.2], { scale: [0.35, 1.5, 0.35] });
        // Safety rail along the canyon-facing front edge
        for (const rz of [-2.8, -1.4, 0, 1.4, 2.8]) {
          addPart(g, GEO.cyl, railM, [2.95, 0.82, rz], { scale: [0.055, 1.05, 0.055] });
        }
        addPart(g, GEO.box, railM, [2.95, 1.32, 0], { scale: [0.08, 0.08, 5.8] });
        addPart(g, GEO.box, glowM, [2.95, 0.85, 0], { scale: [0.04, 0.04, 5.6] });
        // Overlook telemetry viewfinder pedestal
        addPart(g, GEO.cyl, darkM, [1.8, 0.78, 1.6], { scale: [0.16, 1.15, 0.16] });
        addPart(g, GEO.box, steelM, [1.95, 1.36, 1.6], { scale: [0.52, 0.28, 0.38], rot: [0, 0, -0.22] });
        addPart(g, GEO.sphere, glowM, [2.22, 1.32, 1.6], { scale: 0.09 });
        // Sculpted blocky Martian rim escarpment boulders along the canyon edge
        const rockM = sciFiMat(0x8c3b20, { roughness: 0.85, metalness: 0.05 });
        const rimPts = [[1.5, -6.5, 1.8], [2.4, -12.0, 2.4], [0.8, 6.2, 2.0], [2.2, 11.5, 2.6], [3.6, -18.5, 2.2], [3.2, 17.5, 1.9]];
        for (const [rx, rz, rs] of rimPts) {
          const wy = this.getHeight(f.x + rx, f.z + rz) - y;
          addPart(g, GEO.dodeca, rockM, [rx, wy + rs * 0.22, rz], { scale: [rs * 1.3, rs * 0.75, rs * 1.1], rot: [0.2, rx, 0.1] });
        }
        // Soft warm sunlit canyon dust mist plane deep inside the chasm
        const mistTex = makeCanvasTex(128, 128, (ctx, cw, ch) => {
          const gr = ctx.createRadialGradient(cw / 2, ch / 2, 6, cw / 2, ch / 2, cw / 2);
          gr.addColorStop(0, 'rgba(242, 168, 118, 0.42)');
          gr.addColorStop(0.55, 'rgba(222, 132, 82, 0.20)');
          gr.addColorStop(1, 'rgba(200, 100, 60, 0.0)');
          ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
        });
        const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
        const mist = new THREE.Mesh(new THREE.PlaneGeometry(24, 78), mistMat);
        mist.rotation.x = -Math.PI / 2;
        mist.rotation.z = -(f.dir || 0);
        mist.position.set((f.cx ?? f.x) - f.x, -9.8, (f.cz ?? f.z) - f.z);
        g.add(mist);
        tagY = 4.6;

      } else if (f.kind === 'coronalloop') {
        // Sun: Gigantic glowing multi-strand plasma torus arches curving overhead!
        const archMat1 = new THREE.MeshBasicMaterial({ color: 0xffd866, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
        const archMat2 = new THREE.MeshBasicMaterial({ color: 0xff7718, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
        const archMat3 = new THREE.MeshBasicMaterial({ color: 0xfff6d6, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
        const specs = [
          [7.8, 0.45, 0, 0, archMat2],
          [6.8, 0.30, 0.14, 0.18, archMat1],
          [8.6, 0.24, -0.18, -0.22, archMat1],
          [5.6, 0.22, 0.32, 0.4, archMat3]
        ];
        for (const [rad, tube, ry, rz, m] of specs) {
          const arc = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 12, 48, Math.PI), m);
          arc.position.y = 0.2;
          arc.rotation.set(0, ry, rz);
          g.add(arc);
        }
        // Incandescent footpoint granules
        for (const sx of [-7.4, 7.4]) {
          addPart(g, GEO.sphere, archMat3, [sx, 0.3, 0], { scale: [1.6, 0.55, 1.6] });
        }
        tagY = 9.2;

      } else if (f.kind === 'volcano') {
        if (f.cryo) {
          // Wright Mons (Pluto): fractured cryovolcanic pit rim + frosty blue-white crystal hummocks
          const iceM = sciFiMat(0xd6eeff, { roughness: 0.2, metalness: 0.2, emissive: 0x4db8ff, emissiveIntensity: 0.18, env: 1 });
          addPart(g, GEO.torusThin, new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.5 }), [0, 0.35, 0], { scale: 3.4, rot: [Math.PI / 2, 0, 0] });
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            this._crystalCluster(g, 0xd8f0ff, f.glow, [Math.cos(a) * 4.4, 0.2, Math.sin(a) * 4.4], 0.9, 5, i + 11);
          }
          addPart(g, GEO.disc, iceM, [0, 0.15, 0], { scale: 2.6, rot: [-Math.PI / 2, 0, 0] });
        } else if (f.lavaGlow) {
          // Maat Mons (Venus): glowing volcanic caldera lake + lava fissure cracks
          const lavaM = new THREE.MeshBasicMaterial({ color: 0xff621a, transparent: true, opacity: 0.9 });
          addPart(g, GEO.disc, lavaM, [0, 0.22, 0], { scale: 3.6, rot: [-Math.PI / 2, 0, 0] });
          addPart(g, GEO.torusThin, glowM, [0, 0.35, 0], { scale: 3.7, rot: [Math.PI / 2, 0, 0] });
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.3;
            addPart(g, GEO.box, lavaM, [Math.cos(a) * 4.6, 0.28, Math.sin(a) * 4.6], { scale: [0.22, 0.08, 3.2], rot: [0, -a, 0] });
          }
        } else {
          // Olympus Mons (Mars): broad low-angle shield caldera rim terraces, towering stratified
          // basal escarpment cliff buttresses along the player-facing rim, and Martian survey station
          const basaltM = sciFiMat(0x5e3020, { roughness: 0.86, metalness: 0.06 });
          const scarpM = sciFiMat(0x7c3e26, { roughness: 0.84, metalness: 0.04 });
          const strataM = sciFiMat(0x9e5938, { roughness: 0.82, metalness: 0.04 });
          // Wide nested caldera rim slabs around the summit plateau
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.18;
            const rr = 6.2 + (i % 2) * 1.8;
            const wy = this.getHeight(f.x + Math.cos(a) * rr, f.z + Math.sin(a) * rr) - y;
            addPart(g, GEO.box, i % 2 === 0 ? basaltM : strataM, [Math.cos(a) * rr, wy + 0.35, Math.sin(a) * rr], {
              scale: [3.2, 0.85, 1.9], rot: [0.06, -a + Math.PI / 2, 0.08]
            });
          }
          // Natural weathered basalt talus formations along the southern basal scarp
          if (f.shieldWide) {
            const scarpR = (f.r || 46) * (f.scarp || 0.85);
            const talusM = sciFiMat(0x9a4a2a, { roughness: 0.88, metalness: 0.03 });
            for (let i = 0; i < 14; i++) {
              const a = Math.PI * 0.15 + (i / 13) * Math.PI * 0.70;
              const rr = scarpR * (0.94 + (i % 3) * 0.04);
              const bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
              const wy = this.getHeight(f.x + bx, f.z + bz) - y;
              const sx = 2.6 + (i % 3) * 1.1, sy = 1.1 + (i % 2) * 0.65, sz = 1.9 + ((i + 1) % 3) * 0.6;
              addPart(g, GEO.rock, i % 2 === 0 ? talusM : scarpM, [bx, wy + sy * 0.28, bz], {
                scale: [sx, sy, sz], rot: [0.18 * (i % 2 ? 1 : -1), -a + 0.4 * i, 0.12]
              });
            }
          }
          addPart(g, GEO.cyl, darkM, [0, 0.35, 0], { scale: [0.9, 0.5, 0.9] });
          addPart(g, GEO.cyl, steelM, [0, 1.8, 0], { scale: [0.12, 2.6, 0.12] });
          addPart(g, GEO.sphere, glowM, [0, 3.2, 0], { scale: 0.28 });
        }
        tagY = 5.0;

      } else if (f.kind === 'rover') {
        // Detailed 6-wheeled NASA Perseverance-style Rover + dropped titanium sample tubes!
        const rv = new THREE.Group();
        const bodyWhite = sciFiMat(0xf4f7fc, { roughness: 0.26, metalness: 0.25, env: 0.8 });
        const wheelM = sciFiMat(0x2d364a, { roughness: 0.35, metalness: 0.85, env: 0.9 });
        // Warm white chassis + gold-foil belly
        addPart(rv, GEO.box, bodyWhite, [0, 1.24, 0], { scale: [1.7, 0.62, 2.35] });
        addPart(rv, GEO.box, goldM, [0, 0.88, 0], { scale: [1.52, 0.22, 2.1] });
        // Rocker-bogie suspension struts + 6 cleated aluminum wheels
        for (const sx of [-1.08, 1.08]) {
          addPart(rv, GEO.box, steelM, [sx * 0.92, 0.78, 0], { scale: [0.09, 0.09, 2.05] });
          for (const sz of [-0.96, 0, 0.96]) {
            addPart(rv, GEO.cyl, steelM, [sx * 0.95, 0.6, sz], { scale: [0.045, 0.42, 0.045] });
            addPart(rv, GEO.cyl, wheelM, [sx, 0.42, sz], { scale: [0.38, 0.28, 0.38], rot: [0, 0, Math.PI / 2] });
            addPart(rv, GEO.torusThin, steelM, [sx + Math.sign(sx) * 0.14, 0.42, sz], { scale: 0.26, rot: [0, Math.PI / 2, 0] });
          }
        }
        // High Remote Sensing Mast + SuperCam eye + animated LIBS rock-zapping laser
        addPart(rv, GEO.cyl, steelM, [0.22, 2.0, 0.72], { scale: [0.09, 1.15, 0.09] });
        addPart(rv, GEO.box, bodyWhite, [0.22, 2.62, 0.75], { scale: [0.68, 0.34, 0.44] });
        addPart(rv, GEO.cyl, darkM, [0.22, 2.62, 0.98], { scale: [0.11, 0.08, 0.11], rot: [Math.PI / 2, 0, 0] });
        addPart(rv, GEO.sphere, glowM, [0.22, 2.62, 1.02], { scale: 0.075 });
        const targetRock = addPart(rv, GEO.dodeca, sciFiMat(0x523428, { roughness: 0.85, metalness: 0.08 }), [0.75, 0.34, 4.45], { scale: [0.62, 0.42, 0.55], rot: [0.2, 0.8, 0.1] });
        const beamOrigin = new THREE.Vector3(0.22, 2.62, 1.04);
        const beamEnd = new THREE.Vector3(0.75, 0.48, 4.35);
        const beamDir = beamEnd.clone().sub(beamOrigin);
        const beamLen = beamDir.length();
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x55f8ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
        const beamMesh = new THREE.Mesh(GEO.cyl, beamMat);
        beamMesh.position.copy(beamOrigin).lerp(beamEnd, 0.5);
        beamMesh.scale.set(0.026, beamLen, 0.026);
        beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamDir.normalize());
        beamMesh.visible = false;
        rv.add(beamMesh);
        const sparkMat = new THREE.SpriteMaterial({ map: TEX_DOT, color: 0xffd86b, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
        const sparkSp = new THREE.Sprite(sparkMat);
        sparkSp.position.copy(beamEnd);
        sparkSp.scale.setScalar(0.95);
        sparkSp.visible = false;
        rv.add(sparkSp);
        this._roverSuperCam = { beam: beamMesh, beamMat, spark: sparkSp, sparkMat, rock: targetRock, phase: 0 };
        // Angled aft finned MMRTG nuclear power pack
        const rtg = new THREE.Group();
        rtg.position.set(0, 1.38, -1.36); rtg.rotation.x = -0.45;
        addPart(rtg, GEO.cyl, darkM, [0, 0, 0], { scale: [0.22, 0.85, 0.22] });
        for (let fi = 0; fi < 6; fi++) {
          const fa = (fi / 6) * Math.PI * 2;
          addPart(rtg, GEO.box, goldM, [Math.sin(fa) * 0.28, 0, Math.cos(fa) * 0.28], { scale: [0.04, 0.76, 0.18], rot: [0, fa, 0] });
        }
        rv.add(rtg);
        // Articulated robotic arm + turret on front
        addPart(rv, GEO.box, steelM, [-0.45, 1.15, 1.48], { scale: [0.10, 0.10, 0.85], rot: [0.25, -0.2, 0] });
        addPart(rv, GEO.box, steelM, [-0.58, 0.88, 1.98], { scale: [0.09, 0.62, 0.09], rot: [0.45, 0, 0] });
        addPart(rv, GEO.cyl, goldM, [-0.58, 0.62, 2.15], { scale: [0.22, 0.26, 0.22] });
        // Shiny dropped titanium sample tubes on the Martian soil nearby!
        const tubeM = sciFiMat(0xeef6ff, { roughness: 0.12, metalness: 0.95, env: 1, rimColor: 0x52ff9b, rimStrength: 0.55 });
        for (const [tx, tz, tr] of [[-2.4, 2.1, 0.5], [-1.5, 2.8, -0.8], [2.2, 1.7, 1.1]]) {
          addPart(rv, GEO.cyl, tubeM, [tx, 0.12, tz], { scale: [0.06, 0.44, 0.06], rot: [Math.PI / 2, tr, 0] });
          addPart(rv, GEO.sphere, goldM, [tx, 0.12, tz], { scale: 0.07 });
        }
        g.add(rv);
        tagY = 4.6;

      } else if (f.kind === 'lander') {
        if (this.bodyId === 'moon') {
          // Octagonal gold-Kapton Apollo Lunar Module + 4 splayed legs + ladder + waving rigid-rod flag!
          const octGeo = new THREE.CylinderGeometry(1.75, 1.85, 1.25, 8);
          const desc = new THREE.Mesh(octGeo, goldM);
          desc.position.y = 1.25; g.add(desc);
          // Angular ascent cabin
          addPart(g, GEO.box, steelM, [0, 2.48, 0], { scale: [1.85, 1.2, 1.65] });
          addPart(g, GEO.box, darkM, [-0.42, 2.62, 0.84], { scale: [0.44, 0.36, 0.06], rot: [0, 0, 0.22] });
          addPart(g, GEO.box, darkM, [0.42, 2.62, 0.84], { scale: [0.44, 0.36, 0.06], rot: [0, 0, -0.22] });
          // S-band dish on top
          addPart(g, GEO.cyl, steelM, [0.4, 3.35, 0.2], { scale: [0.05, 0.5, 0.05] });
          addPart(g, GEO.sphere, steelM, [0.4, 3.62, 0.2], { scale: [0.48, 0.12, 0.48], rot: [0.45, 0, 0] });
          // 4 splayed footpad struts + round gold footpads
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            addPart(g, GEO.cyl, goldM, [Math.cos(a) * 2.05, 0.72, Math.sin(a) * 2.05], { scale: [0.075, 1.75, 0.075], rot: [Math.sin(a) * 0.48, 0, -Math.cos(a) * 0.48] });
            addPart(g, GEO.cyl, goldM, [Math.cos(a) * 2.45, 0.08, Math.sin(a) * 2.45], { scale: [0.42, 0.10, 0.42] });
          }
          // Front ladder
          addPart(g, GEO.box, steelM, [0, 0.92, 1.62], { scale: [0.42, 1.65, 0.06], rot: [-0.28, 0, 0] });
          // Waving rigid-rod Lunar flag planted beside Eagle!
          addPart(g, GEO.cyl, steelM, [3.4, 1.35, 1.4], { scale: [0.04, 2.7, 0.04] });
          addPart(g, GEO.cyl, steelM, [4.05, 2.62, 1.4], { scale: [0.03, 1.3, 0.03], rot: [0, 0, Math.PI / 2] });
          const flagTex = makeCanvasTex(128, 80, (ctx, cw, ch) => {
            ctx.fillStyle = '#e8edf7'; ctx.fillRect(0, 0, cw, ch);
            ctx.fillStyle = '#d9363e';
            for (let s = 0; s < 7; s++) ctx.fillRect(0, s * (ch / 7) * 2 * 0.5, cw, ch / 13);
            ctx.fillStyle = '#1f4494'; ctx.fillRect(0, 0, cw * 0.44, ch * 0.54);
            ctx.fillStyle = '#ffffff';
            for (let rx = 8; rx < cw * 0.4; rx += 11) for (let ry = 8; ry < ch * 0.5; ry += 10) ctx.fillRect(rx, ry, 3, 3);
          });
          const flagM = new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide });
          const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.78), flagM);
          flag.position.set(4.05, 2.22, 1.4);
          g.add(flag);
        } else if (this.bodyId === 'titan') {
          // Huygens Probe: saucer/conical metallic aeroshell + white drogue parachute + rounded ice cobbles!
          const shellGeo = new THREE.CylinderGeometry(0.45, 1.95, 0.85, 18);
          const shell = new THREE.Mesh(shellGeo, steelM);
          shell.position.y = 0.52; g.add(shell);
          addPart(g, GEO.cyl, goldM, [0, 0.98, 0], { scale: [0.75, 0.32, 0.75] });
          addPart(g, GEO.sphere, glowM, [0, 1.24, 0], { scale: 0.16 });
          // Resting white drogue parachute canopy beside lander
          const chuteM = sciFiMat(0xf5f2eb, { roughness: 0.75, metalness: 0.05 });
          addPart(g, GEO.sphere, chuteM, [-3.1, 0.25, 1.6], { scale: [1.65, 0.42, 1.35], rot: [0.15, 0.5, -0.1] });
          addPart(g, GEO.cyl, steelM, [-1.5, 0.45, 0.8], { scale: [0.025, 2.4, 0.025], rot: [0.3, 0, 1.35] });
          // Authentic Huygens 8–19 cm dusty tholin-stained rounded water-ice cobbles
          const cobM = sciFiMat(0x8c877e, { roughness: 0.48, metalness: 0.10 });
          for (const [cx, cz, cs] of [
            [2.2, 1.5, 0.076], [1.6, 2.3, 0.056], [-1.4, -2.0, 0.068], [2.7, -1.1, 0.050],
            [0.6, 2.4, 0.044], [1.9, 1.9, 0.040], [2.5, 0.4, 0.060], [-2.1, 0.8, 0.048]
          ]) {
            const cy = this.getHeight(f.x + cx, f.z + cz) - y;
            addPart(g, GEO.sphere, cobM, [cx, cy + cs * 0.14, cz], { scale: [cs * 1.20, cs * 0.50, cs * 1.02], rot: [0.06, cx * 2.1, 0.05] });
          }
        } else {
          // Comet: Blocky Philae-style 3-legged harpoon lander with dark solar wings anchored into a frosty boulder!
          const solarM = sciFiMat(0x1b2d59, { roughness: 0.16, metalness: 0.88, emissive: 0x102a6b, emissiveIntensity: 0.25, env: 1 });
          addPart(g, GEO.box, solarM, [0, 1.22, 0], { scale: [1.55, 1.15, 1.55] });
          addPart(g, GEO.box, goldM, [0, 1.84, 0], { scale: [1.1, 0.14, 1.1] });
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            addPart(g, GEO.cyl, steelM, [Math.cos(a) * 1.35, 0.62, Math.sin(a) * 1.35], { scale: [0.06, 1.45, 0.06], rot: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55] });
            addPart(g, GEO.cyl, glowM, [Math.cos(a) * 1.72, 0.10, Math.sin(a) * 1.72], { scale: [0.16, 0.18, 0.16] });
          }
          // Frosty comet anchor boulder
          addPart(g, GEO.dodeca, sciFiMat(0x88b4d6, { roughness: 0.45, metalness: 0.2 }), [2.1, 0.45, 0.6], { scale: [1.2, 0.85, 1.0] });
        }
        tagY = 4.9;

      } else if (f.kind === 'lake') {
        if (f.cryobot) {
          // Europa: translucent glowing cyan bore-hole ice shelf + vertical truss gantry + heated melt-probe!
          const waterMat = makeSurfaceWaterMat('cryobot', f.col, f.glow);
          const pool = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.84, 42), waterMat);
          pool.rotation.x = -Math.PI / 2; pool.position.y = 0.72;
          g.add(pool);
          // Vertical metal truss gantry straddling the bore-hole
          for (const sx of [-2.2, 2.2]) {
            addPart(g, GEO.cyl, steelM, [sx, 3.2, 0], { scale: [0.12, 6.2, 0.12] });
            addPart(g, GEO.cyl, darkM, [sx, 0.5, 0], { scale: [0.45, 0.6, 0.45] });
          }
          addPart(g, GEO.box, steelM, [0, 6.1, 0], { scale: [4.8, 0.28, 0.42] });
          // Heated melt-probe cryobot + glowing thermal laser/melt column into the ice!
          addPart(g, GEO.cyl, goldM, [0, 3.6, 0], { scale: [0.42, 1.8, 0.42] });
          const meltBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.52, 3.2, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x62f5ff, transparent: true, opacity: 0.68, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          meltBeam.position.y = 1.9;
          g.add(meltBeam);
          tagY = 7.4;
        } else if (this.bodyId === 'triton') {
          // Triton Tuonela Planitia: smooth frozen pearlescent ammonia-water cryolava basin (never Earth water foam!)
          const cryoMat = sciFiMat(0xbcd0e4, {
            roughness: 0.14, metalness: 0.24,
            emissive: 0x628ec0, emissiveIntensity: 0.16,
            env: 1, rimColor: 0xf0d0e8, rimStrength: 0.42,
            opacity: 0.90, transparent: true
          });
          const basin = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.86, 48), cryoMat);
          basin.rotation.x = -Math.PI / 2;
          basin.position.y = 0.68;
          basin.renderOrder = 2;
          g.add(basin);
          const rimRockM = sciFiMat(0xcbb2bc, { roughness: 0.52, metalness: 0.10, rimColor: 0xaad8ff, rimStrength: 0.24 });
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + 0.2;
            const rr = f.r * (0.78 + (i % 3) * 0.05);
            const sx = Math.cos(a) * rr, sz = Math.sin(a) * rr;
            const sy = this.getHeight(f.x + sx, f.z + sz) - y;
            const sc = 0.65 + (i % 3) * 0.30;
            addPart(g, GEO.dodeca, rimRockM, [sx, sy + sc * 0.16, sz], {
              scale: [sc * 1.4, sc * 0.52, sc * 1.1],
              rot: [0.06, a, 0.06]
            });
          }
          tagY = 4.6;
        } else {
          // Earth turquoise ocean bay OR Titan dark glossy obsidian-mirror liquid methane shoreline!
          const isTitanSea = !!this._isTitanSea?.(f);
          const mode = f.methane ? 'methane' : 'earth';
          const lakeM = isTitanSea ? this._lakeMetrics(f) : null;
          const poolY = isTitanSea ? (lakeM.waterY - y) : 0.75;
          const poolR = isTitanSea ? lakeM.poolR : f.r * 0.86;
          const waterMat = makeSurfaceWaterMat(mode, f.col, f.glow, {
            center: [f.x, isTitanSea ? lakeM.waterY : (y + 0.75), f.z],
            radius: f.r,
            fogColor: this.spec.fogColor,
            fogNear: this.spec.fogNear,
            fogFar: this.spec.fogFar
          });
          const pool = new THREE.Mesh(new THREE.CircleGeometry(poolR, isTitanSea ? 64 : 48), waterMat);
          pool.rotation.x = -Math.PI / 2; pool.position.y = poolY;
          pool.renderOrder = 2;
          g.add(pool);
          // Shoreline rocks: authentic ESA Huygens 9–22 cm dusty tholin-stained rounded water-ice cobbles
          const isTitanShore = this.bodyId === 'titan';
          const shoreRockM = sciFiMat(isTitanShore ? 0x8d887f : (f.methane ? 0x5c3624 : 0x68737d), {
            roughness: isTitanShore ? 0.48 : 0.65,
            metalness: isTitanShore ? 0.10 : 0.1,
            rimColor: isTitanShore ? 0xdca86e : 0x7acbff,
            rimStrength: isTitanShore ? 0.18 : 0.18
          });
          const shoreCount = isTitanShore ? 36 : 8;
          for (let i = 0; i < shoreCount; i++) {
            const a = (i / shoreCount) * Math.PI * 2 + 0.17 + (isTitanShore ? ((i % 3) - 1) * 0.035 : 0);
            const rMod = isTitanSea ? this._lakeShapeMod(f, a) : 1.0;
            const rr = isTitanSea
              ? f.r * rMod * (0.945 + (i % 4) * 0.038)
              : f.r * (0.76 + (i % 3) * 0.055);
            const sx = Math.cos(a) * rr, sz = Math.sin(a) * rr;
            const sy = this.getHeight(f.x + sx, f.z + sz) - y;
            const sc = isTitanShore ? (0.035 + (i % 4) * 0.018) : (0.65 + (i % 3) * 0.35);
            const embedY = isTitanShore ? (sy + sc * 0.12) : (sy + sc * 0.18);
            addPart(g, isTitanShore ? GEO.sphere : GEO.dodeca, shoreRockM, [sx, embedY, sz], {
              scale: isTitanShore ? [sc * 1.22, sc * 0.50, sc * 1.04] : [sc * 1.4, sc * 0.65, sc * 1.1],
              rot: [0.08, a, 0.08]
            });
          }
          tagY = isTitanSea ? (poolY + 4.8) : 4.6;
        }

      } else if (f.kind === 'vortex') {
        // Animated bespoke atmospheric storm disc (Saturn 6-sided Hexagon, Jupiter GRS, Neptune GDS, Sunspot)!
        const discMat = makeVortexDiscMat(f);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(6.2, 48), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 1.65;
        g.add(disc);
        const outerRing = addPart(g, GEO.torusThin, holoRingMat(f.glow), [0, 1.72, 0], { scale: 6.3, rot: [Math.PI / 2, 0, 0] });
        this.skyAnims.push({ obj: outerRing, spinZ: f.hexStorm ? 0.35 : 0.65 });
        tagY = 5.4;

      } else if (f.kind === 'cliff') {
        // Stratified escarpment rock outcrops + tectonic fault-sensor tripod
        const rockM = sciFiMat(f.col, { roughness: 0.78, metalness: 0.08 });
        for (const [rx, rz, rs] of [[-2.4, -1.8, 1.4], [2.6, 1.5, 1.2], [-1.2, 2.8, 1.0]]) {
          const sy = this.getHeight(f.x + rx, f.z + rz) - y;
          addPart(g, GEO.dodeca, rockM, [rx, sy + rs * 0.25, rz], { scale: [rs * 1.5, rs * 0.7, rs * 1.1], rot: [0.1, rx, 0.2] });
        }
        addPart(g, GEO.cyl, darkM, [0, 0.35, 0], { scale: [0.85, 0.45, 0.85] });
        addPart(g, GEO.cyl, steelM, [0, 1.85, 0], { scale: [0.11, 2.6, 0.11] });
        addPart(g, GEO.sphere, glowM, [0, 3.25, 0], { scale: 0.26 });
        tagY = 4.9;

      } else if (f.kind === 'ridge') {
        // Multi-peak alpine / crystalline ice / pyrite / Europa double-ridge accents
        if (f.icePeaks) {
          this._crystalCluster(g, 0xdcf4ff, f.glow, [0, 0.1, 0], 1.5, 8, f.x + 5);
          this._crystalCluster(g, 0xe8f9ff, f.glow, [3.2, -0.3, -2.1], 1.0, 5, f.z + 2);
        } else if (f.pyriteFrost) {
          this._crystalCluster(g, 0xffe48a, 0xffd24a, [0, 0.1, 0], 1.35, 7, 17);
        } else if (f.doubleRidge) {
          const ochreM = sciFiMat(0xb86646, { roughness: 0.65, metalness: 0.12 });
          for (const sx of [-2.4, 2.4]) {
            addPart(g, GEO.dodeca, ochreM, [sx, 0.5, 0], { scale: [1.4, 1.1, 2.4] });
          }
          addPart(g, GEO.cyl, steelM, [0, 1.5, 0], { scale: [0.10, 2.6, 0.10] });
          addPart(g, GEO.sphere, glowM, [0, 2.9, 0], { scale: 0.24 });
        } else {
          // Earth snow-capped alpine survey cairn & weather anemometer
          addPart(g, GEO.dodeca, sciFiMat(0x7a8a99, { roughness: 0.82 }), [-1.6, 0.45, 0.8], { scale: [1.4, 0.9, 1.2] });
          addPart(g, GEO.cyl, steelM, [0, 1.6, 0], { scale: [0.10, 2.8, 0.10] });
          addPart(g, GEO.sphere, glowM, [0, 3.1, 0], { scale: 0.25 });
        }
        tagY = 4.9;

      } else if (f.kind === 'saltcrater') {
        if (f.saltDome) {
          // Occator Crater (Ceres): dazzling hexagonal-clustered white sodium-carbonate Cerealia Facula central dome!
          const saltM = sciFiMat(0xffffff, { roughness: 0.12, metalness: 0.18, emissive: 0xaaf4ff, emissiveIntensity: 0.32, env: 1 });
          const hexDome = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 1.35, 6), saltM);
          hexDome.position.y = 0.6; g.add(hexDome);
          this._crystalCluster(g, 0xffffff, f.glow, [0, 1.1, 0], 1.6, 9, 3);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            this._crystalCluster(g, 0xf2feff, f.glow, [Math.cos(a) * 4.4, 0.1, Math.sin(a) * 4.4], 0.85, 5, i + 9);
          }
        } else if (f.icePool) {
          // Moon / Mercury: glistening shadowed water-ice patches inside recessed floor
          const iceSheetM = sciFiMat(0xcaf2ff, { roughness: 0.08, metalness: 0.35, emissive: 0x55d8ff, emissiveIntensity: 0.22, env: 1, opacity: 0.88, transparent: true });
          addPart(g, GEO.disc, iceSheetM, [0, 0.18, 0], { scale: 5.2, rot: [-Math.PI / 2, 0, 0] });
          this._crystalCluster(g, 0xe0f8ff, f.glow, [0, 0.15, 0], 1.1, 6, f.x + 2);
          this._crystalCluster(g, 0xd4f4ff, f.glow, [2.8, 0.1, -1.6], 0.75, 4, f.z + 5);
        } else {
          this._crystalCluster(g, f.col, f.glow, [0, 0.18, 0], 1.45, 8, f.x + 3);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4, r = 3.5;
            this._crystalCluster(g, f.col, f.glow, [Math.cos(a) * r, 0.1, Math.sin(a) * r], 0.7, 4, i + f.z);
          }
        }
        tagY = 4.6;

      } else if (f.kind === 'craterpeak') {
        // Tycho / Caloris: central rebound peak monoliths + laser retroreflector survey station
        const rockM = sciFiMat(f.col, { roughness: 0.78, metalness: 0.08 });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.3;
          addPart(g, GEO.dodeca, rockM, [Math.cos(a) * 2.1, 0.3, Math.sin(a) * 2.1], { scale: [1.3, 0.9, 1.1], rot: [0.2, a, 0.1] });
        }
        addPart(g, GEO.cyl, darkM, [0, 0.4, 0], { scale: [0.65, 0.6, 0.65] });
        addPart(g, GEO.box, steelM, [0, 1.05, 0], { scale: [0.95, 0.55, 0.12], rot: [-0.4, 0, 0] });
        addPart(g, GEO.sphere, glowM, [0, 1.55, 0], { scale: 0.2 });
        tagY = 4.6;

      } else if (f.kind === 'icedome') {
        if (f.diamondRain) {
          // Neptune: Deep Diamond-Rain Collector funnel + animated descending iridescent diamond octahedra!
          const funnel = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 0.75, 2.2, 16, 1, true), sciFiMat(0x90d8ff, { roughness: 0.15, metalness: 0.85, side: THREE.DoubleSide, env: 1 }));
          funnel.position.y = 1.6; g.add(funnel);
          addPart(g, GEO.cyl, darkM, [0, 0.4, 0], { scale: [1.2, 0.8, 1.2] });
          addPart(g, GEO.torusThin, glowM, [0, 2.7, 0], { scale: 3.2, rot: [Math.PI / 2, 0, 0] });
          const diaM = sciFiMat(0xffffff, { roughness: 0.04, metalness: 0.3, emissive: 0x9ef4ff, emissiveIntensity: 0.55, env: 1, rimColor: 0xffffff, rimStrength: 0.9 });
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            const r = (i % 3) * 0.95 + 0.3;
            const dMesh = addPart(g, GEO.octa, diaM, [Math.cos(a) * r, 3.2 + (i % 4) * 1.1, Math.sin(a) * r], { scale: [0.26, 0.42, 0.26] });
            this.skyAnims.push({ obj: dMesh, spinY: 2.2 + i * 0.3, bobY: 3.4 + (i % 4) * 0.9, bobAmp: 0.85, bobFreq: 1.8, phase: i * 0.9 });
          }
          tagY = 7.4;
        } else if (f.flatTop) {
          // Ahuna Mons (Ceres): flat-topped steep cryovolcanic dome with pale vertical salt streaks
          const prof = [[0, 3.1], [2.4, 3.05], [2.9, 2.3], [3.3, 1.0], [3.6, 0]].map(([r, py]) => new THREE.Vector2(r, py));
          const mound = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 24), sciFiMat(f.col, { roughness: 0.35, metalness: 0.18, env: 0.8 }));
          g.add(mound);
          this._crystalCluster(g, 0xf2feff, f.glow, [0, 3.05, 0], 1.1, 6, 5);
          tagY = 5.4;
        } else {
          const prof = [[0, 3.2], [1.0, 3.1], [2.1, 2.5], [2.8, 1.5], [3.2, 0]].map(([r, py]) => new THREE.Vector2(r, py));
          const mound = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 24), sciFiMat(f.col, { roughness: 0.22, metalness: 0.2, emissive: f.glow, emissiveIntensity: 0.15, env: 1 }));
          g.add(mound);
          addPart(g, GEO.torusThin, glowM, [0, 3.3, 0], { scale: 1.15, rot: [Math.PI / 2, 0, 0] });
          this._crystalCluster(g, 0xe8f8ff, f.glow, [2.4, 0, 1.2], 0.75, 5, f.x);
          tagY = 5.6;
        }

      } else if (f.kind === 'heartglacier') {
        // Tombaugh Regio: subtle smooth nitrogen-ice frost hummocks letting the giant heart terrain shine!
        this._crystalCluster(g, 0xfff8f4, 0xffc2de, [0, 0.15, 0], 1.4, 6, 7);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          this._crystalCluster(g, 0xfff5f9, 0xffc2de, [Math.cos(a) * 5.8, 0.05, Math.sin(a) * 5.8], 0.65, 4, i);
        }
        tagY = 4.6;

      } else {
        // Bespoke hero props for beacon & spire landmarks!
        if (f.id === 'aurora_obs') {
          // Earth: White geodesic telescope dome + glowing undulating green/violet ribbon aurora overhead!
          const domeW = sciFiMat(0xf4f8ff, { roughness: 0.28, metalness: 0.2, env: 0.8 });
          addPart(g, GEO.cyl, darkM, [0, 0.75, 0], { scale: [2.6, 1.5, 2.6] });
          addPart(g, GEO.sphere, domeW, [0, 1.5, 0], { scale: [2.45, 2.2, 2.45] });
          addPart(g, GEO.box, darkM, [0, 2.55, 1.65], { scale: [0.68, 1.75, 0.85], rot: [-0.55, 0, 0] });
          // Glowing undulating local aurora ribbon arching high above the observatory!
          const ribMat = new THREE.MeshBasicMaterial({ color: 0x52ff9b, transparent: true, opacity: 0.52, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
          const ribGeo = new THREE.PlaneGeometry(16, 4.5, 24, 1);
          const rp = ribGeo.attributes.position;
          for (let i = 0; i < rp.count; i++) {
            const rx = rp.getX(i);
            rp.setZ(i, Math.sin(rx * 0.45) * 1.8);
            rp.setY(i, rp.getY(i) + Math.cos(rx * 0.25) * 0.7);
          }
          const rib = new THREE.Mesh(ribGeo, ribMat);
          rib.position.set(0, 8.8, -1.5);
          g.add(rib);
          this.skyAnims.push({ obj: rib, bobY: 8.8, bobAmp: 0.5, bobFreq: 1.2 });
          tagY = 6.2;
        } else if (f.id === 'aerostat') {
          // Venus: Floating silver buoyant aerostat airship tethered high overhead!
          addPart(g, GEO.cyl, darkM, [0, 0.45, 0], { scale: [1.3, 0.7, 1.3] });
          addPart(g, GEO.cyl, steelM, [0, 4.6, 0], { scale: [0.04, 8.4, 0.04] }); // tether cable
          const ship = new THREE.Group();
          ship.position.set(0, 9.4, 0);
          addPart(ship, GEO.sphere, steelM, [0, 0, 0], { scale: [1.65, 1.45, 4.4] });
          addPart(ship, GEO.box, goldM, [0, -1.55, 0.3], { scale: [0.68, 0.55, 1.6] }); // gondola
          addPart(ship, GEO.box, steelM, [0, 0.9, -3.4], { scale: [0.10, 1.4, 1.3] }); // vertical tail fin
          addPart(ship, GEO.box, steelM, [0, 0, -3.4], { scale: [2.6, 0.10, 1.2] });   // horizontal fins
          addPart(ship, GEO.sphere, glowM, [0, -1.55, 1.15], { scale: 0.16 });
          g.add(ship);
          this.skyAnims.push({ obj: ship, bobY: 9.4, bobAmp: 0.45, bobFreq: 1.1 });
          tagY = 6.2;
        } else if (f.id === 'parker_shield') {
          // Sun: Dark hexagonal carbon-composite Parker Solar Probe heat shield + Faraday cup struts!
          const carbonM = sciFiMat(0x262c38, { roughness: 0.48, metalness: 0.45, rimColor: 0xffc864, rimStrength: 0.65 });
          const shield = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.24, 6), carbonM);
          shield.position.set(0, 2.8, 0.6);
          shield.rotation.x = Math.PI * 0.42;
          g.add(shield);
          addPart(g, GEO.cyl, goldM, [0, 2.1, -0.45], { scale: [0.95, 1.8, 0.95] });
          addPart(g, GEO.cyl, darkM, [0, 0.5, -0.45], { scale: [1.2, 0.9, 1.2] });
          for (const sx of [-1.45, 1.45]) {
            addPart(g, GEO.box, steelM, [sx, 2.0, -0.65], { scale: [1.35, 0.08, 0.48], rot: [0, 0, sx > 0 ? -0.35 : 0.35] });
          }
          addPart(g, GEO.cyl, steelM, [1.5, 2.9, 0.2], { scale: [0.16, 0.75, 0.16], rot: [0.35, 0, -0.2] }); // Faraday cup
          tagY = 6.0;
        } else {
          // Clean sci-fi research beacon mast
          addPart(g, GEO.cyl, steelM, [0, 2.0, 0], { scale: [0.30, 4.0, 0.30] });
          addPart(g, GEO.cyl, darkM, [0, 0.3, 0], { scale: [1.3, 0.55, 1.3] });
          addPart(g, GEO.sphere, glowM, [0, 4.4, 0], { scale: 0.45 });
          const hr = holoRingMat(f.glow);
          const r1 = addPart(g, GEO.torus, hr, [0, 4.4, 0], { scale: 1.15, rot: [Math.PI / 2, 0, 0] });
          const r2 = addPart(g, GEO.torus, hr, [0, 4.4, 0], { scale: 0.88, rot: [0, 0, 0] });
          this.skyAnims.push({ obj: r1, spinZ: 1.1 }, { obj: r2, spinY: -1.4 });
          tagY = 5.8;
        }
      }

      // Clean, tasteful, subtle glowing ground halo (never blocks the realistic geology!)
      const scanned = !!(SAVE.scannedLandmarks?.[this.bodyId]?.[f.id]);
      const ringM = new THREE.MeshBasicMaterial({
        color: scanned ? 0x5ae6a8 : f.glow,
        transparent: true,
        opacity: scanned ? 0.50 : 0.62,
        depthWrite: false
      });
      const ringScale = scanned ? 1.55 : 2.1;
      const ringY = this._isTitanSea?.(f) ? (this._lakeMetrics(f).waterY - y + 0.12) : 0.22;
      const ring = addPart(g, GEO.torusThin, ringM, [0, ringY, 0], { scale: ringScale, rot: [Math.PI / 2, 0, 0] });
      const fogKnown = !window.DiscoveryFog || window.DiscoveryFog.isFeatureDiscovered(this.bodyId, f);
      const tagAccent = '#' + f.glow.toString(16).padStart(6, '0');
      const initTagText = fogKnown ? f.name : '◌ Uncharted Signal';
      const tag = makeSurfaceBadgeSprite(initTagText, 'rgba(7,13,28,0.84)', tagAccent, 0.86, 'landmark');
      tag.userData._fogMeta = {
        kind: 'landmark',
        realText: f.name,
        maskedText: '◌ Uncharted Signal',
        bg: 'rgba(7,13,28,0.84)',
        accent: tagAccent,
        worldH: 0.86,
        badgeKind: 'landmark',
        shownText: initTagText
      };
      tag.position.set(0, tagY, 0);
      g.add(tag);
      this._trackSurfaceTag?.(tag);

      this.worldGroup.add(g);
      this.features.push({ def: f, pos, group: g, ring, tag, scanned, _arriveCooldown: 0 });
    }
  },

  _buildLandingZone(look) {
    const shipY = this.getHeight(this.shipPos.x, this.shipPos.z);
    this.shipPos.y = shipY;
    this.ship = new SpaceshipModel(look);
    this.ship.root.position.copy(this.shipPos);
    this.ship.root.rotation.set(0, -2.5, 0);
    this.ship.setPilotVisible(false);
    this.ship.update(0, { landed: true });
    this.worldGroup.add(this.ship.root);

    const shipTag = makeSurfaceBadgeSprite('Starship — Launch to Space', 'rgba(7,13,28,0.84)', '#55e2ff', 0.62, 'ship');
    shipTag.position.set(this.shipPos.x, shipY + 2.85, this.shipPos.z);
    this.worldGroup.add(shipTag);
    this._trackSurfaceTag?.(shipTag);

    const baseY = this.getHeight(this.basePos.x, this.basePos.z);
    this.basePos.y = baseY;
    const baseGroup = new THREE.Group();
    baseGroup.position.copy(this.basePos);
    const isTitanHab = this.bodyId === 'titan';
    const domeM = sciFiMat(isTitanHab ? 0xffcb78 : 0x70d8ff, { roughness: 0.1, metalness: 0.72, opacity: isTitanHab ? 0.40 : 0.34, transparent: true });
    addPart(baseGroup, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.65 }), [0, 0.2, 0], { scale: [3.2, 0.4, 3.2] });
    addPart(baseGroup, GEO.sphere, domeM, [0, 0.4, 0], { scale: [2.8, 2.1, 2.8] });
    addPart(baseGroup, GEO.sphere, new THREE.MeshBasicMaterial({ color: isTitanHab ? 0xffe8a6 : 0xffe4a8 }), [0, 1.0, 0], { scale: isTitanHab ? 1.05 : 0.85 });
    if (isTitanHab) {
      // Warm interior Hab Dome beacon glow popping gently through Titan's dim amber twilight haze
      const habHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX_DOT, color: 0xffc86a, transparent: true, opacity: 0.56,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      habHalo.position.set(0, 1.4, 0);
      habHalo.scale.set(8.2, 6.4, 1);
      baseGroup.add(habHalo);
    }
    const missionSafe = this.mission || {
      bodyId: this.bodyId,
      name: this.bodyId ? (this.bodyId[0].toUpperCase() + this.bodyId.slice(1)) : 'Outpost',
      friendName: 'Outpost',
      species: 'spacefox',
      color: 0x62f5ff
    };
    this.companion = buildCosmicFriend(missionSafe);
    this.companion.position.set(3.2, 0.15, 2.2);
    this.companion.lookAt(0, 0.15, 14);
    baseGroup.add(this.companion);
    const baseTitle = missionSafe.friendName || missionSafe.name || 'Base';
    const bTag = makeSurfaceBadgeSprite(`${baseTitle} • Challenges`, 'rgba(10,13,32,0.84)', '#ffd24a', 0.66, 'friend');
    bTag.position.set(0, 3.5, 0);
    baseGroup.add(bTag);
    this._trackSurfaceTag?.(bTag);
    this.worldGroup.add(baseGroup);

    this.astronaut = new AstronautModel(look);
    this.worldGroup.add(this.astronaut.root);
    this.shadow = makeBlobShadow(0.95);
    this.worldGroup.add(this.shadow);
    const shipShadow = makeBlobShadow(2.6);
    shipShadow.position.set(this.shipPos.x, shipY + 0.05, this.shipPos.z);
    shipShadow.scale.set(2.6, 3.2, 1);
    shipShadow.rotation.z = -2.5;
    this.worldGroup.add(shipShadow);

    this.scanBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.45, 1, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.scanBeam.visible = false;
    this.worldGroup.add(this.scanBeam);
  },

  _buildCollectibleSamples() {
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const col = this.spec.features[0]?.glow || 0x55e2ff;
    const mat = sciFiMat(col, { roughness: 0.08, metalness: 0.3, emissive: col, emissiveIntensity: 0.55, env: 1, rimColor: 0xffffff, rimStrength: 0.5 });
    const deck = this.spec.mode === 'clouddeck';
    for (let i = 0; i < 14; i++) {
      let x, z;
      if (deck) {
        const f = this.spec.features[i % this.spec.features.length];
        const u = 0.25 + (Math.floor(i / this.spec.features.length) / 5) * 0.75 + rng() * 0.05;
        x = lerp(0, f.x, u); z = lerp(14, f.z, u);
      } else {
        const a = (i / 14) * Math.PI * 2;
        const r = 16 + rng() * 30;
        x = Math.cos(a) * r; z = Math.sin(a) * r - 10;
      }
      const y = this.getHeight(x, z) + 1.0;
      const m = new THREE.Mesh(GEO_SHARD, mat);
      m.position.set(x, y, z); m.scale.set(1.5, 1.4, 1.5);
      this.worldGroup.add(m);
      this.samples.push({ mesh: m, baseY: y, taken: false, k: i });
    }
  },

  // ==========================================================================
  // Biome-Specific Procedural Multi-Scale Scenery & Geological Storytelling
  // Dresses ALL 40 worlds with authentic planetary geology using InstancedMesh
  // (<= 6 draw calls per world, zero GPU leaks, landing zone & Titan sea clear!)
  // ==========================================================================
  _isSceneryBlocked(x, z, minLandingR = 9.5) {
    if (Math.hypot(x, z - 13) < minLandingR) return true;
    if (Math.hypot(x - this.shipPos.x, z - this.shipPos.z) < 5.8) return true;
    if (Math.hypot(x - this.basePos.x, z - this.basePos.z) < 5.8) return true;
    // Keep interactive World Science Station clearing unobstructed
    if (Math.hypot(x - 7.2, z - 4.2) < 4.5 || Math.hypot(x + 7.8, z - 3.8) < 4.5) return true;
    for (const f of this.spec.features || []) {
      if (f.kind === 'lake') {
        const dx = x - f.x, dz = z - f.z;
        const d = Math.hypot(dx, dz);
        const rMod = this._lakeShapeMod ? this._lakeShapeMod(f, Math.atan2(dz, dx)) : 1.0;
        const pad = this._isTitanSea?.(f) ? 1.06 : 1.02;
        if (d < f.r * rMod * pad) return true;
      } else if (f.kind === 'canyon') {
        const ev = surfaceCanyonEval(x, z, f);
        if (ev && ev.u < 1.08 && ev.endMask > 0.08) return true;
      } else if (f.kind === 'rover' || f.kind === 'lander' || f.kind === 'beacon' || f.kind === 'vortex' || f.kind === 'coronalloop') {
        if (Math.hypot(x - f.x, z - f.z) < 6.5) return true;
      }
    }
    return false;
  },

  _buildBiomeScenery() {
    this._biomeAnims = [];
    const id = this.bodyId;
    const spec = this.spec;
    if (!spec) return;
    const rng = makeRng(id.charCodeAt(0) * 257 + (id.charCodeAt(1) || 11) * 97 + id.length * 31);
    const fogCfg = { color: spec.fogColor, near: spec.fogNear, far: spec.fogFar };
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const touch = !!PLATFORM.touchPrimary;

    // --- 1. CLOUD DECKS & SUN (jupiter, saturn, uranus, neptune, sun) -------
    if (spec.mode === 'clouddeck') {
      const steelM = sciFiMat(0xd6e4f7, { roughness: 0.22, metalness: 0.78, env: 1 });
      const darkM = sciFiMat(0x232d47, { roughness: 0.38, metalness: 0.72 });
      const acc = spec.accent || 0x55e2ff;
      const glowM = new THREE.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.88 });

      // Collector tower positions along hub & outer platform rims (strictly clear of walk/bridge axes)
      const decks = [[0, 14, 15.2], ...spec.features.map(f => [f.x, f.z, 10.4])];
      const towerPts = [];
      for (let di = 0; di < decks.length; di++) {
        const [cx, cz, r] = decks[di];
        const nPts = di === 0 ? 4 : 2;
        for (let k = 0; k < nPts; k++) {
          const a = (k / nPts) * Math.PI * 2 + 0.65 + di * 0.4;
          towerPts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, di === 0 ? 1.15 : 0.92]);
        }
      }
      // Draw call 1 & 2: Atmospheric intake collector towers + glowing intake rings
      const towerMat = rockInstancedMat(0xc8d8ee, { fog: fogCfg });
      const towerInst = new THREE.InstancedMesh(GEO.cyl, towerMat, towerPts.length);
      const ringInst = new THREE.InstancedMesh(GEO.torusThin, glowM, towerPts.length);
      towerPts.forEach(([tx, tz, sc], i) => {
        dummy.position.set(tx, 1.55 * sc, tz);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(0.32 * sc, 3.1 * sc, 0.32 * sc);
        dummy.updateMatrix();
        towerInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tx, 2.75 * sc, tz);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.setScalar(0.56 * sc);
        dummy.updateMatrix();
        ringInst.setMatrixAt(i, dummy.matrix);
      });
      towerInst.instanceMatrix.needsUpdate = true;
      ringInst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(towerInst, ringInst);

      // Spinning anemometer wind-vanes on hub rim + platform overlooks (3 assemblies)
      const vanePts = [[-13.5, 19.5], [13.5, 19.5], [spec.features[0]?.x || 0, (spec.features[0]?.z || -36) + 9.8]];
      const spinRate = id === 'neptune' ? 7.5 : id === 'saturn' ? 6.2 : id === 'uranus' ? 4.8 : id === 'jupiter' ? 5.2 : 3.6;
      for (const [vx, vz] of vanePts) {
        const mast = new THREE.Group();
        mast.position.set(vx, 0, vz);
        addPart(mast, GEO.cyl, darkM, [0, 1.5, 0], { scale: [0.09, 3.0, 0.09] });
        const rotor = new THREE.Group();
        rotor.position.y = 3.05;
        for (let c = 0; c < 3; c++) {
          const a = (c / 3) * Math.PI * 2;
          addPart(rotor, GEO.box, steelM, [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], { scale: [0.82, 0.05, 0.05], rot: [0, -a, 0] });
          addPart(rotor, GEO.sphereLo, glowM, [Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82], { scale: 0.14 });
        }
        mast.add(rotor);
        this.worldGroup.add(mast);
        this._biomeAnims.push({ kind: 'spinY', obj: rotor, speed: spinRate });
      }

      // World-unique deck architecture:
      if (id === 'jupiter' || id === 'saturn') {
        // Tall crackling lightning-rod spires around platform rims
        const spirePts = towerPts.slice(0, 6);
        const rodMat = rockInstancedMat(0x2d3a58, { fog: fogCfg });
        const rodInst = new THREE.InstancedMesh(GEO.cone, rodMat, spirePts.length);
        const tipMat = _makeInstancedGlowMat(0x7cf4ff, 0xffffff, fogCfg, 9.0, 0.95);
        const tipInst = new THREE.InstancedMesh(GEO.octa, tipMat, spirePts.length);
        spirePts.forEach(([tx, tz, sc], i) => {
          dummy.position.set(tx, 4.4 * sc, tz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.14 * sc, 2.8 * sc, 0.14 * sc);
          dummy.updateMatrix();
          rodInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(tx, 5.95 * sc, tz);
          dummy.scale.setScalar(0.24 * sc);
          dummy.updateMatrix();
          tipInst.setMatrixAt(i, dummy.matrix);
          tipInst.setColorAt(i, col.setHex(id === 'jupiter' ? 0x9cf4ff : 0xffe49c));
        });
        rodInst.instanceMatrix.needsUpdate = true;
        tipInst.instanceMatrix.needsUpdate = true;
        tipInst.instanceColor.needsUpdate = true;
        this.worldGroup.add(rodInst, tipInst);
      } else if (id === 'uranus' || id === 'neptune') {
        // Shimmering falling diamond-rain crystal glints tumbling around the sky decks!
        const nDia = touch ? 48 : 76;
        const diaMat = _makeInstancedIceBladeMat(id === 'neptune' ? 0xd8f8ff : 0xbcf6ff, fogCfg);
        const diaInst = new THREE.InstancedMesh(GEO.octa, diaMat, nDia);
        const diaData = [];
        for (let i = 0; i < nDia; i++) {
          const x = (rng() - 0.5) * 90;
          const z = (rng() - 0.5) * 90 - 8;
          const y = rng() * 24 - 4;
          const s = 0.14 + rng() * 0.22;
          const spd = 3.2 + rng() * 3.8;
          diaData.push({ x, y, z, s, spd, spin: 1.8 + rng() * 2.5, ph: rng() * 6.28 });
          dummy.position.set(x, y, z);
          dummy.scale.set(s * 0.72, s * 1.25, s * 0.72);
          dummy.updateMatrix();
          diaInst.setMatrixAt(i, dummy.matrix);
          diaInst.setColorAt(i, col.setRGB(0.85 + rng() * 0.15, 0.94 + rng() * 0.06, 1.0));
        }
        diaInst.instanceMatrix.needsUpdate = true;
        diaInst.instanceColor.needsUpdate = true;
        diaInst.frustumCulled = false;
        this.worldGroup.add(diaInst);
        this._biomeAnims.push({ kind: 'diamondRain', inst: diaInst, data: diaData, dummy });
      } else if (id === 'sun') {
        // Glowing golden magnetic flux collector arches framing the hub-to-deck catwalk bridges!
        const archList = [];
        for (const f of spec.features) {
          const from = new THREE.Vector3(0, 0, 14), to = new THREE.Vector3(f.x, 0, f.z);
          const dir = to.clone().sub(from).normalize();
          const ang = Math.atan2(dir.x, dir.z);
          for (const u of [0.36, 0.64]) {
            const p = from.clone().lerp(to, u);
            archList.push([p.x, p.z, ang]);
          }
        }
        const archMat = _makeInstancedGlowMat(0xff9224, 0xfff08a, fogCfg, 3.2, 0.88);
        const archInst = new THREE.InstancedMesh(GEO_FLUX_ARCH, archMat, archList.length);
        archList.forEach(([ax, az, ang], i) => {
          dummy.position.set(ax, 0.1, az);
          dummy.rotation.set(0, ang, 0);
          dummy.scale.set(3.2, 3.6, 3.2);
          dummy.updateMatrix();
          archInst.setMatrixAt(i, dummy.matrix);
          archInst.setColorAt(i, col.setHex(0xffd25a));
        });
        archInst.instanceMatrix.needsUpdate = true;
        archInst.instanceColor.needsUpdate = true;
        this.worldGroup.add(archInst);
      }
      return;
    }

    // --- 2. MARTIAN DESERT (mars) -------------------------------------------
    if (id === 'mars') {
      // 1) Wind-carved stratified ochre-dust yardang rock fins aligned to prevailing Martian wind
      const nYard = touch ? 55 : 85;
      const yardMat = rockInstancedMat(0x9b6b50, { fog: fogCfg });
      const yardInst = new THREE.InstancedMesh(GEO_YARDANG, yardMat, nYard);
      const windAng = 0.42;
      for (let i = 0; i < nYard; i++) {
        const x = (rng() - 0.5) * 205, z = (rng() - 0.5) * 205;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.75 + Math.pow(rng(), 1.8) * 1.9;
          dummy.position.set(x, y + s * 0.42, z);
          dummy.rotation.set((rng() - 0.5) * 0.14, windAng + (rng() - 0.5) * 0.25, (rng() - 0.5) * 0.12);
          dummy.scale.set(s * 0.65, s * (0.85 + rng() * 0.55), s * (1.8 + rng() * 1.1));
        }
        dummy.updateMatrix();
        yardInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.85 + rng() * 0.28;
        yardInst.setColorAt(i, col.setRGB(Math.min(1.15, sh * 1.08), sh * 0.92, sh * 0.82));
      }
      yardInst.instanceMatrix.needsUpdate = true;
      yardInst.instanceColor.needsUpdate = true;
      yardInst.computeBoundingSphere();
      this.worldGroup.add(yardInst);

      // 2) Flat-topped sedimentary mini-mesas dotting the mid-distance plains
      const nMesa = touch ? 22 : 34;
      const mesaMat = rockInstancedMat(0x8a5b44, { fog: fogCfg });
      const mesaInst = new THREE.InstancedMesh(GEO_MESA, mesaMat, nMesa);
      for (let i = 0; i < nMesa; i++) {
        const a = rng() * Math.PI * 2;
        const r = 28 + rng() * 78;
        const x = Math.cos(a) * r, z = Math.sin(a) * r - 10;
        if (this._isSceneryBlocked(x, z, 16)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 1.6 + rng() * 2.6;
          dummy.position.set(x, y - 0.15, z);
          dummy.rotation.set(0, rng() * Math.PI * 2, 0);
          dummy.scale.set(s * (1.1 + rng() * 0.5), s * (0.68 + rng() * 0.45), s * (0.95 + rng() * 0.45));
        }
        dummy.updateMatrix();
        mesaInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.84 + rng() * 0.26;
        mesaInst.setColorAt(i, col.setRGB(sh * 1.05, sh * 0.92, sh * 0.84));
      }
      mesaInst.instanceMatrix.needsUpdate = true;
      mesaInst.instanceColor.needsUpdate = true;
      mesaInst.computeBoundingSphere();
      this.worldGroup.add(mesaInst);

      // 3) Ancient Jezero riverbed rounded cobbles & dark vesicular basalt clusters
      const nCob = touch ? 90 : 140;
      const cobMat = rockInstancedMat(0x694234, { fog: fogCfg });
      const cobInst = new THREE.InstancedMesh(GEO.sphereLo, cobMat, nCob);
      for (let i = 0; i < nCob; i++) {
        const nearJezero = i < nCob * 0.55;
        const x = nearJezero ? (-32 + (rng() - 0.5) * 34) : ((rng() - 0.5) * 150);
        const z = nearJezero ? (-12 + (rng() - 0.5) * 34) : ((rng() - 0.5) * 150);
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.14 + Math.pow(rng(), 2.2) * 0.38;
          dummy.position.set(x, y + s * 0.18, z);
          dummy.rotation.set(rng() * 3, rng() * 6, rng() * 3);
          dummy.scale.set(s * 1.25, s * 0.52, s * 1.05);
        }
        dummy.updateMatrix();
        cobInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.72 + rng() * 0.40;
        cobInst.setColorAt(i, col.setRGB(sh * 1.04, sh * 0.94, sh * 0.88));
      }
      cobInst.instanceMatrix.needsUpdate = true;
      cobInst.instanceColor.needsUpdate = true;
      cobInst.computeBoundingSphere();
      this.worldGroup.add(cobInst);
      return;
    }

    // --- 3. VOLCANIC INFERNO (io, venus) ------------------------------------
    if (BIOME_VOLCANIC.has(id)) {
      const isIo = id === 'io';
      // 1) Clustered dark hexagonal basalt columns (Giant's Causeway style!)
      const nClusters = touch ? 16 : 24;
      const perCluster = 5;
      const nCol = nClusters * perCluster;
      const colMat = rockInstancedMat(isIo ? 0x3b2c20 : 0x453022, { fog: fogCfg });
      const colInst = new THREE.InstancedMesh(GEO_HEX_COL, colMat, nCol);
      let idx = 0;
      for (let cl = 0; cl < nClusters; cl++) {
        const cx = (rng() - 0.5) * 190, cz = (rng() - 0.5) * 190;
        const ok = !this._isSceneryBlocked(cx, cz, 12);
        for (let j = 0; j < perCluster; j++, idx++) {
          if (!ok) { dummy.scale.setScalar(0.001); dummy.updateMatrix(); colInst.setMatrixAt(idx, dummy.matrix); colInst.setColorAt(idx, col.setScalar(1)); continue; }
          const a = (j / perCluster) * Math.PI * 2 + rng() * 0.3;
          const r = j === 0 ? 0 : (0.65 + rng() * 0.75);
          const bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r;
          const y = this.getHeight(bx, bz);
          const h = (j === 0 ? 2.4 : 1.1 + rng() * 1.7) * (0.8 + rng() * 0.65);
          const w = 0.55 + rng() * 0.45;
          dummy.position.set(bx, y + h * 0.44, bz);
          dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI, (rng() - 0.5) * 0.08);
          dummy.scale.set(w, h, w);
          dummy.updateMatrix();
          colInst.setMatrixAt(idx, dummy.matrix);
          const sh = 0.76 + rng() * 0.36;
          colInst.setColorAt(idx, col.setRGB(sh * 1.05, sh * 0.96, sh * 0.88));
        }
      }
      colInst.instanceMatrix.needsUpdate = true;
      colInst.instanceColor.needsUpdate = true;
      colInst.computeBoundingSphere();
      this.worldGroup.add(colInst);

      // 2) Sulfur fumarole mounds (Io) / tilted volcanic basalt crust plates (Venus)
      const nSec = touch ? 46 : 70;
      const secMat = rockInstancedMat(isIo ? 0xe6be32 : 0x613d26, { fog: fogCfg });
      const secInst = new THREE.InstancedMesh(isIo ? GEO_CRATER_MOUND : GEO.box, secMat, nSec);
      for (let i = 0; i < nSec; i++) {
        const x = (rng() - 0.5) * 195, z = (rng() - 0.5) * 195;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = isIo ? (0.9 + rng() * 1.5) : (1.1 + rng() * 2.1);
          dummy.position.set(x, y + (isIo ? 0.02 : 0.14), z);
          dummy.rotation.set(isIo ? 0 : (rng() - 0.5) * 0.25, rng() * Math.PI * 2, isIo ? 0 : (rng() - 0.5) * 0.25);
          dummy.scale.set(s, isIo ? s * (1.0 + rng() * 1.1) : s * 0.22, s * (isIo ? 1.0 : 0.75 + rng() * 0.5));
        }
        dummy.updateMatrix();
        secInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.86 + rng() * 0.26;
        secInst.setColorAt(i, isIo ? col.setRGB(sh * 1.08, sh * (0.85 + rng() * 0.2), sh * 0.35) : col.setRGB(sh, sh * 0.9, sh * 0.8));
      }
      secInst.instanceMatrix.needsUpdate = true;
      secInst.instanceColor.needsUpdate = true;
      secInst.computeBoundingSphere();
      this.worldGroup.add(secInst);

      // 3) Glowing lava fissure ribbons pulsing warmly along the ground!
      const nFis = touch ? 28 : 42;
      const fisMat = _makeInstancedGlowMat(0xff4a0a, 0xffd24c, fogCfg, 2.4, 0.92);
      const fisInst = new THREE.InstancedMesh(GEO.box, fisMat, nFis);
      const emberPos = [];
      for (let i = 0; i < nFis; i++) {
        const x = (rng() - 0.5) * 165, z = (rng() - 0.5) * 165;
        if (this._isSceneryBlocked(x, z, 11)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const len = 3.2 + rng() * 6.5;
          dummy.position.set(x, y + 0.08, z);
          dummy.rotation.set(0, rng() * Math.PI * 2, 0);
          dummy.scale.set(0.28 + rng() * 0.24, 0.08, len);
          emberPos.push([x, y + 0.3, z]);
        }
        dummy.updateMatrix();
        fisInst.setMatrixAt(i, dummy.matrix);
        fisInst.setColorAt(i, col.setRGB(1.0, 0.72 + rng() * 0.28, 0.4 + rng() * 0.25));
      }
      fisInst.instanceMatrix.needsUpdate = true;
      fisInst.instanceColor.needsUpdate = true;
      fisInst.computeBoundingSphere();
      this.worldGroup.add(fisInst);

      // 4) Rising thermal ember glints above the glowing fissures (1 Points call!)
      if (emberPos.length) {
        const nE = Math.min(120, emberPos.length * 3);
        const eArr = new Float32Array(nE * 3);
        const eBase = [];
        for (let i = 0; i < nE; i++) {
          const p = emberPos[i % emberPos.length];
          const ox = p[0] + (rng() - 0.5) * 2.4;
          const oz = p[2] + (rng() - 0.5) * 2.4;
          const oy = p[1] + rng() * 6.5;
          eArr[i * 3] = ox; eArr[i * 3 + 1] = oy; eArr[i * 3 + 2] = oz;
          eBase.push({ x: ox, y0: p[1], z: oz, spd: 1.2 + rng() * 1.8, h: 5.5 + rng() * 4.5, ph: rng() * 6.28 });
        }
        const eGeo = new THREE.BufferGeometry();
        const eAttr = new THREE.Float32BufferAttribute(eArr, 3);
        eGeo.setAttribute('position', eAttr);
        const ePts = new THREE.Points(eGeo, new THREE.PointsMaterial({
          color: isIo ? 0xffb838 : 0xff7e30, size: 0.52, map: TEX_DOT,
          transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        ePts.frustumCulled = false;
        this.worldGroup.add(ePts);
        this._biomeAnims.push({ kind: 'embers', attr: eAttr, data: eBase });
      }
      // Venus bonus: tall atmospheric lightning-rod spires drawing cloud-to-ground static glints!
      if (!isIo) {
        const spireCoords = [[22, -4], [-22, -4], [14, -24], [-18, -24], [38, -20], [-28, 6]];
        const vRodMat = rockInstancedMat(0x3a322e, { fog: fogCfg });
        const vRodInst = new THREE.InstancedMesh(GEO.cone, vRodMat, spireCoords.length);
        const vTipMat = _makeInstancedGlowMat(0xffe078, 0xffffff, fogCfg, 8.5, 0.94);
        const vTipInst = new THREE.InstancedMesh(GEO.octa, vTipMat, spireCoords.length);
        spireCoords.forEach(([sx, sz], i) => {
          const sy = this.getHeight(sx, sz);
          dummy.position.set(sx, sy + 2.4, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.22, 4.8, 0.22);
          dummy.updateMatrix();
          vRodInst.setMatrixAt(i, dummy.matrix);
          dummy.position.set(sx, sy + 4.95, sz);
          dummy.scale.setScalar(0.32);
          dummy.updateMatrix();
          vTipInst.setMatrixAt(i, dummy.matrix);
          vTipInst.setColorAt(i, col.setHex(0xffe896));
        });
        vRodInst.instanceMatrix.needsUpdate = true;
        vTipInst.instanceMatrix.needsUpdate = true;
        vTipInst.instanceColor.needsUpdate = true;
        this.worldGroup.add(vRodInst, vTipInst);
      }
      return;
    }

    // --- 4. ICY OCEAN MOONS (europa, enceladus, ganymede, triton, tethys, dione, miranda, ariel, iapetus, charon) ---
    if (BIOME_ICY_OCEAN.has(id)) {
      const bladeTint = id === 'triton' ? 0xe8d0e4 : id === 'charon' ? 0xd4d2dc : id === 'iapetus' ? 0xd4dde8 : 0xbcf2ff;
      // 1) Jagged translucent cyan-white ice penitentes (blades/spires) catching rim specular light
      const nBlade = id === 'triton' ? (touch ? 36 : 54) : (touch ? 75 : 120);
      const bladeMat = _makeInstancedIceBladeMat(bladeTint, fogCfg);
      const bladeInst = new THREE.InstancedMesh(GEO_ICE_BLADE, bladeMat, nBlade);
      for (let i = 0; i < nBlade; i++) {
        const x = (rng() - 0.5) * 195, z = (rng() - 0.5) * 195;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.65 + Math.pow(rng(), 1.9) * 2.2;
          dummy.position.set(x, y + s * 0.58, z);
          dummy.rotation.set(0.18 + (rng() - 0.5) * 0.28, rng() * Math.PI * 2, (rng() - 0.5) * 0.28);
          dummy.scale.set(s * 0.38, s * (1.45 + rng() * 0.85), s * (0.85 + rng() * 0.55));
        }
        dummy.updateMatrix();
        bladeInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.84 + rng() * 0.22;
        bladeInst.setColorAt(i, col.setRGB(sh * 0.92, sh * 0.98, Math.min(1.1, sh * 1.05)));
      }
      bladeInst.instanceMatrix.needsUpdate = true;
      bladeInst.instanceColor.needsUpdate = true;
      bladeInst.computeBoundingSphere();
      this.worldGroup.add(bladeInst);

      // 2) Fractured pressure-ridge ice blocks (skip duplicate on Europa which already has Conamara chaos plates)
      if (id !== 'europa') {
        const nBlk = touch ? 55 : 85;
        const blkMat = rockInstancedMat(spec.groundA || 0xcce6f8, { fog: fogCfg });
        const blkInst = new THREE.InstancedMesh(GEO.box, blkMat, nBlk);
        for (let i = 0; i < nBlk; i++) {
          const x = (rng() - 0.5) * 200, z = (rng() - 0.5) * 200;
          if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
          else {
            const y = this.getHeight(x, z);
            const s = 0.75 + Math.pow(rng(), 2.0) * 2.1;
            dummy.position.set(x, y + s * 0.14, z);
            dummy.rotation.set((rng() - 0.5) * 0.42, rng() * Math.PI * 2, (rng() - 0.5) * 0.42);
            dummy.scale.set(s * (1.2 + rng() * 0.65), s * (0.28 + rng() * 0.22), s * (0.85 + rng() * 0.6));
          }
          dummy.updateMatrix();
          blkInst.setMatrixAt(i, dummy.matrix);
          const sh = 0.84 + rng() * 0.22;
          blkInst.setColorAt(i, col.setRGB(sh * 0.94, sh * 0.99, Math.min(1.08, sh * 1.05)));
        }
        blkInst.instanceMatrix.needsUpdate = true;
        blkInst.instanceColor.needsUpdate = true;
        blkInst.computeBoundingSphere();
        this.worldGroup.add(blkInst);
      }

      // 3) Sparkling cryo-frost crystal clusters
      const nCry = touch ? 48 : 76;
      const cryMat = _makeInstancedIceBladeMat(0xdcf8ff, fogCfg);
      const cryInst = new THREE.InstancedMesh(GEO_SHARD, cryMat, nCry);
      for (let i = 0; i < nCry; i++) {
        const x = (rng() - 0.5) * 185, z = (rng() - 0.5) * 185;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.55 + rng() * 1.15;
          dummy.position.set(x, y + s * 0.36, z);
          dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
          dummy.scale.set(s * 1.1, s * 1.35, s * 1.1);
        }
        dummy.updateMatrix();
        cryInst.setMatrixAt(i, dummy.matrix);
        cryInst.setColorAt(i, col.setRGB(0.84 + rng() * 0.16, 0.94 + rng() * 0.06, 1.0));
      }
      cryInst.instanceMatrix.needsUpdate = true;
      cryInst.instanceColor.needsUpdate = true;
      cryInst.computeBoundingSphere();
      this.worldGroup.add(cryInst);

      // 4) Subtle glowing blue sub-ice crevasse strips pulsing gently (skip on Triton to preserve cantaloupe plains!)
      if (id !== 'triton') {
        const nCrev = touch ? 22 : 34;
        const crevMat = _makeInstancedGlowMat(0x1f82c9, 0x7ef4ff, fogCfg, 1.4, 0.72);
        const crevInst = new THREE.InstancedMesh(GEO.box, crevMat, nCrev);
        for (let i = 0; i < nCrev; i++) {
          const x = (rng() - 0.5) * 170, z = (rng() - 0.5) * 170;
          if (this._isSceneryBlocked(x, z, 11)) dummy.scale.setScalar(0.001);
          else {
            const y = this.getHeight(x, z);
            dummy.position.set(x, y + 0.06, z);
            dummy.rotation.set(0, rng() * Math.PI * 2, 0);
            dummy.scale.set(0.22 + rng() * 0.18, 0.06, 3.8 + rng() * 6.5);
          }
          dummy.updateMatrix();
          crevInst.setMatrixAt(i, dummy.matrix);
          crevInst.setColorAt(i, col.setRGB(0.75 + rng() * 0.25, 0.92 + rng() * 0.08, 1.0));
        }
        crevInst.instanceMatrix.needsUpdate = true;
        crevInst.instanceColor.needsUpdate = true;
        crevInst.computeBoundingSphere();
        this.worldGroup.add(crevInst);
      }
      return;
    }

    // --- 5. HYDROCARBON WORLD (titan — strictly outside Kraken Mare!) -------
    if (id === 'titan') {
      // 1) Warm ribbed organic tholin dune crests sweeping across dry highlands (strictly outside Kraken Mare!)
      const nDune = touch ? 36 : 56;
      const duneMat = rockInstancedMat(0x8c5526, { fog: fogCfg });
      const duneInst = new THREE.InstancedMesh(GEO_YARDANG, duneMat, nDune);
      for (let i = 0; i < nDune; i++) {
        const x = (rng() - 0.5) * 195, z = (rng() - 0.5) * 195;
        // Extra safety check: stay clear of Kraken Mare + front-center sightline from spawn to sea
        const inFrontSight = Math.abs(x) < 16 && z < 16 && z > -16;
        if (inFrontSight || this._isSceneryBlocked(x, z, 12)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 1.4 + rng() * 2.2;
          dummy.position.set(x, y + s * 0.22, z);
          dummy.rotation.set(0, 1.25 + (rng() - 0.5) * 0.22, 0);
          dummy.scale.set(s * 0.85, s * 0.42, s * (2.6 + rng() * 1.4));
        }
        dummy.updateMatrix();
        duneInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.82 + rng() * 0.26;
        duneInst.setColorAt(i, col.setRGB(sh * 1.06, sh * 0.92, sh * 0.78));
      }
      duneInst.instanceMatrix.needsUpdate = true;
      duneInst.instanceColor.needsUpdate = true;
      duneInst.computeBoundingSphere();
      this.worldGroup.add(duneInst);

      // 2) Dry highland rounded water-ice river cobble bars (strictly outside Kraken Mare!)
      const nBar = touch ? 70 : 110;
      const barMat = rockInstancedMat(0x9ca4aa, { fog: fogCfg });
      const barInst = new THREE.InstancedMesh(GEO.sphereLo, barMat, nBar);
      for (let i = 0; i < nBar; i++) {
        const a = rng() * Math.PI * 2;
        const r = 24 + rng() * 55;
        const x = Math.cos(a) * r, z = Math.sin(a) * r - 12;
        if (this._isSceneryBlocked(x, z, 11)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.14 + Math.pow(rng(), 2.1) * 0.34;
          dummy.position.set(x, y + s * 0.18, z);
          dummy.rotation.set((rng() - 0.5) * 0.3, rng() * 6, (rng() - 0.5) * 0.3);
          dummy.scale.set(s * 1.28, s * 0.48, s * 1.05);
        }
        dummy.updateMatrix();
        barInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.84 + rng() * 0.24;
        barInst.setColorAt(i, col.setRGB(sh * 1.02, sh * 0.99, sh * 0.96));
      }
      barInst.instanceMatrix.needsUpdate = true;
      barInst.instanceColor.needsUpdate = true;
      barInst.computeBoundingSphere();
      this.worldGroup.add(barInst);

      // 3) Soft drifting amber shoreline mist particles ringing Kraken Mare's dry outer beach rim!
      const kraken = spec.features.find(f => this._isTitanSea?.(f));
      if (kraken) {
        const nMist = 64;
        const mArr = new Float32Array(nMist * 3);
        const mData = [];
        for (let i = 0; i < nMist; i++) {
          const a = (i / nMist) * Math.PI * 2 + rng() * 0.12;
          const rMod = this._lakeShapeMod(kraken, a);
          const rr = kraken.r * rMod * (1.03 + rng() * 0.16);
          const mx = kraken.x + Math.cos(a) * rr;
          const mz = kraken.z + Math.sin(a) * rr;
          const my = this.getHeight(mx, mz) + 0.55 + rng() * 1.4;
          mArr[i * 3] = mx; mArr[i * 3 + 1] = my; mArr[i * 3 + 2] = mz;
          mData.push({ x: mx, y0: my, z: mz, ph: rng() * 6.28 });
        }
        const mGeo = new THREE.BufferGeometry();
        const mAttr = new THREE.Float32BufferAttribute(mArr, 3);
        mGeo.setAttribute('position', mAttr);
        const mPts = new THREE.Points(mGeo, new THREE.PointsMaterial({
          color: 0xe8a85c, size: 2.6, map: TEX_DOT, transparent: true, opacity: 0.24, depthWrite: false
        }));
        mPts.frustumCulled = false;
        this.worldGroup.add(mPts);
        this._biomeAnims.push({ kind: 'mist', attr: mAttr, data: mData });
      }
      return;
    }

    // --- 6. LIVING EARTH (earth) --------------------------------------------
    if (id === 'earth') {
      // 1) Coastal evergreens & alpine pines along hills and ridges (clear of landing zone & ocean bay!)
      const nPine = touch ? 72 : 115;
      const pineMat = rockInstancedMat(0x2d6844, { fog: fogCfg });
      const pineInst = new THREE.InstancedMesh(GEO_PINE, pineMat, nPine);
      for (let i = 0; i < nPine; i++) {
        const x = (rng() - 0.5) * 205, z = (rng() - 0.5) * 205;
        const y = this.getHeight(x, z);
        if (y < 0.2 || y > 11.5 || this._isSceneryBlocked(x, z, 12.5)) dummy.scale.setScalar(0.001);
        else {
          const s = 2.4 + rng() * 3.4;
          dummy.position.set(x, y - 0.1, z);
          dummy.rotation.set((rng() - 0.5) * 0.06, rng() * Math.PI * 2, (rng() - 0.5) * 0.06);
          dummy.scale.set(s * (0.78 + rng() * 0.35), s, s * (0.78 + rng() * 0.35));
        }
        dummy.updateMatrix();
        pineInst.setMatrixAt(i, dummy.matrix);
        const gShade = 0.72 + rng() * 0.42;
        pineInst.setColorAt(i, col.setRGB(gShade * 0.78, gShade * 1.06, gShade * 0.84));
      }
      pineInst.instanceMatrix.needsUpdate = true;
      pineInst.instanceColor.needsUpdate = true;
      pineInst.computeBoundingSphere();
      this.worldGroup.add(pineInst);

      // 2) Mossy coastal rocks
      const nMoss = touch ? 48 : 72;
      const mossMat = rockInstancedMat(0x5a7360, { fog: fogCfg });
      const mossInst = new THREE.InstancedMesh(GEO.dodeca, mossMat, nMoss);
      for (let i = 0; i < nMoss; i++) {
        const x = (rng() - 0.5) * 190, z = (rng() - 0.5) * 190;
        if (this._isSceneryBlocked(x, z, 10.5)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.42 + Math.pow(rng(), 2.0) * 1.25;
          dummy.position.set(x, y + s * 0.18, z);
          dummy.rotation.set(rng() * 3, rng() * 6, rng() * 3);
          dummy.scale.set(s * 1.3, s * 0.65, s * 1.05);
        }
        dummy.updateMatrix();
        mossInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.82 + rng() * 0.32;
        mossInst.setColorAt(i, col.setRGB(sh * 0.90, sh * 1.08, sh * 0.92));
      }
      mossInst.instanceMatrix.needsUpdate = true;
      mossInst.instanceColor.needsUpdate = true;
      mossInst.computeBoundingSphere();
      this.worldGroup.add(mossInst);

      // 3) Wildflowers & coastal grass tufts
      const nTuft = touch ? 110 : 170;
      const tuftMat = rockInstancedMat(0x7cb858, { fog: fogCfg });
      const tuftInst = new THREE.InstancedMesh(GEO_TUFT, tuftMat, nTuft);
      const flowerCols = [0x76b852, 0x62a84a, 0xffe46b, 0xff9ec4, 0xa8e0ff, 0xf8fafc];
      for (let i = 0; i < nTuft; i++) {
        const x = (rng() - 0.5) * 160, z = (rng() - 0.5) * 160;
        const y = this.getHeight(x, z);
        if (y < 0.05 || y > 7.5 || this._isSceneryBlocked(x, z, 8.5)) dummy.scale.setScalar(0.001);
        else {
          const s = 0.45 + rng() * 0.55;
          dummy.position.set(x, y - 0.04, z);
          dummy.rotation.set(0, rng() * Math.PI * 2, 0);
          dummy.scale.set(s * 1.15, s, s * 1.15);
        }
        dummy.updateMatrix();
        tuftInst.setMatrixAt(i, dummy.matrix);
        tuftInst.setColorAt(i, col.setHex(flowerCols[i % flowerCols.length]));
      }
      tuftInst.instanceMatrix.needsUpdate = true;
      tuftInst.instanceColor.needsUpdate = true;
      tuftInst.computeBoundingSphere();
      this.worldGroup.add(tuftInst);

      // 4) Wheeling coastal gulls soaring high above the bay & pines (1 InstancedMesh draw call!)
      const nGulls = 9;
      const gullMat = rockInstancedMat(0xf4f8ff, { fog: fogCfg });
      gullMat.side = THREE.DoubleSide;
      const gullInst = new THREE.InstancedMesh(GEO_GULL, gullMat, nGulls);
      const gullData = [];
      for (let i = 0; i < nGulls; i++) {
        gullData.push({
          cx: 18 + (rng() - 0.5) * 34,
          cz: -14 + (rng() - 0.5) * 34,
          r: 14 + rng() * 16,
          h: 14 + rng() * 10,
          spd: (0.28 + rng() * 0.18) * (i % 2 ? 1 : -1),
          ph: rng() * Math.PI * 2,
          sc: 0.72 + rng() * 0.35
        });
      }
      gullInst.frustumCulled = false;
      this.worldGroup.add(gullInst);
      this._biomeAnims.push({ kind: 'gulls', inst: gullInst, data: gullData, dummy });
      return;
    }

    // --- 7. KUIPER / CENTAUR / OORT / COMET (pluto, haumea, quaoar, makemake, eris, gonggong, sedna, chariklo, comet) ---
    if (BIOME_KUIPER.has(id)) {
      // 1) Frosted tholin hoodoo spires
      const nHoo = touch ? 42 : 66;
      const hooMat = rockInstancedMat(spec.groundA || 0xb88e7c, { fog: fogCfg });
      const hooInst = new THREE.InstancedMesh(GEO_HOODOO, hooMat, nHoo);
      for (let i = 0; i < nHoo; i++) {
        const x = (rng() - 0.5) * 195, z = (rng() - 0.5) * 195;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.85 + Math.pow(rng(), 1.9) * 2.2;
          dummy.position.set(x, y - 0.08, z);
          dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
          dummy.scale.set(s * (0.75 + rng() * 0.38), s * (1.2 + rng() * 0.85), s * (0.75 + rng() * 0.38));
        }
        dummy.updateMatrix();
        hooInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.84 + rng() * 0.28;
        hooInst.setColorAt(i, col.setRGB(sh * 1.04, sh * 0.96, sh * 0.98));
      }
      hooInst.instanceMatrix.needsUpdate = true;
      hooInst.instanceColor.needsUpdate = true;
      hooInst.computeBoundingSphere();
      this.worldGroup.add(hooInst);

      // 2) Sparkling ring-ice / nitrogen-ice polygonal crust ridges
      const nPoly = touch ? 55 : 85;
      const polyMat = rockInstancedMat(spec.rockCol || 0xcce0f5, { fog: fogCfg });
      const polyInst = new THREE.InstancedMesh(GEO.box, polyMat, nPoly);
      for (let i = 0; i < nPoly; i++) {
        const x = (rng() - 0.5) * 190, z = (rng() - 0.5) * 190;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const a = (Math.floor(rng() * 6) / 6) * Math.PI; // hexagonal polygonal alignment!
          dummy.position.set(x, y + 0.14, z);
          dummy.rotation.set(0, a, 0);
          dummy.scale.set(0.45 + rng() * 0.35, 0.28 + rng() * 0.25, 3.2 + rng() * 4.2);
        }
        dummy.updateMatrix();
        polyInst.setMatrixAt(i, dummy.matrix);
        const sh = 0.88 + rng() * 0.22;
        polyInst.setColorAt(i, col.setRGB(sh * 0.96, sh * 0.99, Math.min(1.1, sh * 1.05)));
      }
      polyInst.instanceMatrix.needsUpdate = true;
      polyInst.instanceColor.needsUpdate = true;
      polyInst.computeBoundingSphere();
      this.worldGroup.add(polyInst);

      // 3) Cryogenic frost crystal patches
      const nCry = touch ? 48 : 74;
      const cryMat = _makeInstancedIceBladeMat(id === 'makemake' || id === 'sedna' || id === 'gonggong' ? 0xffd2c4 : 0xcff4ff, fogCfg);
      const cryInst = new THREE.InstancedMesh(GEO_SHARD, cryMat, nCry);
      const ventPts = [];
      for (let i = 0; i < nCry; i++) {
        const x = (rng() - 0.5) * 180, z = (rng() - 0.5) * 180;
        if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
        else {
          const y = this.getHeight(x, z);
          const s = 0.5 + rng() * 1.1;
          dummy.position.set(x, y + s * 0.36, z);
          dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
          dummy.scale.set(s * 1.05, s * 1.35, s * 1.05);
          if (ventPts.length < 24 && rng() < 0.35) ventPts.push([x, y + 0.3, z]);
        }
        dummy.updateMatrix();
        cryInst.setMatrixAt(i, dummy.matrix);
        cryInst.setColorAt(i, col.setRGB(0.88 + rng() * 0.12, 0.94 + rng() * 0.06, 1.0));
      }
      cryInst.instanceMatrix.needsUpdate = true;
      cryInst.instanceColor.needsUpdate = true;
      cryInst.computeBoundingSphere();
      this.worldGroup.add(cryInst);

      // 4) Soft glowing sublimation vent wisps
      if (ventPts.length) {
        const nV = Math.min(90, ventPts.length * 4);
        const vArr = new Float32Array(nV * 3);
        const vBase = [];
        for (let i = 0; i < nV; i++) {
          const p = ventPts[i % ventPts.length];
          const ox = p[0] + (rng() - 0.5) * 1.4, oz = p[2] + (rng() - 0.5) * 1.4;
          const oy = p[1] + rng() * 5.0;
          vArr[i * 3] = ox; vArr[i * 3 + 1] = oy; vArr[i * 3 + 2] = oz;
          vBase.push({ x: ox, y0: p[1], z: oz, spd: 0.9 + rng() * 1.2, h: 4.5 + rng() * 3.8, ph: rng() * 6.28 });
        }
        const vGeo = new THREE.BufferGeometry();
        const vAttr = new THREE.Float32BufferAttribute(vArr, 3);
        vGeo.setAttribute('position', vAttr);
        const vPts = new THREE.Points(vGeo, new THREE.PointsMaterial({
          color: 0x9cf2ff, size: 0.62, map: TEX_DOT,
          transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        vPts.frustumCulled = false;
        this.worldGroup.add(vPts);
        this._biomeAnims.push({ kind: 'embers', attr: vAttr, data: vBase });
      }
      return;
    }

    // --- 8. LUNAR / CRATERED AIRLESS (moon, mercury, callisto, rhea, mimas, oberon, vesta, pallas, phobos, deimos, ceres) ---
    // 1) Micro-crater ejecta ring mounds scattered organically across the regolith
    const nRing = touch ? 28 : 44;
    const ringMat = rockInstancedMat(spec.groundA || 0xa0a5ae, { fog: fogCfg });
    const ringInst = new THREE.InstancedMesh(GEO_CRATER_MOUND, ringMat, nRing);
    for (let i = 0; i < nRing; i++) {
      const x = (rng() - 0.5) * 195, z = (rng() - 0.5) * 195;
      if (this._isSceneryBlocked(x, z, 11)) dummy.scale.setScalar(0.001);
      else {
        const y = this.getHeight(x, z);
        const s = 1.6 + Math.pow(rng(), 1.8) * 3.4;
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.48 + rng() * 0.35), s);
      }
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);
      const sh = 0.84 + rng() * 0.24;
      ringInst.setColorAt(i, col.setScalar(sh));
    }
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.instanceColor.needsUpdate = true;
    ringInst.computeBoundingSphere();
    this.worldGroup.add(ringInst);

    // 2) Stratified ejecta boulder arcs radiating outward from crater features
    const nArc = touch ? 64 : 96;
    const arcMat = rockInstancedMat(spec.rockCol || 0x7b8089, { fog: fogCfg });
    const arcInst = new THREE.InstancedMesh(GEO.dodeca, arcMat, nArc);
    const feat0 = spec.features[0] || { x: 0, z: -40, r: 20 };
    for (let i = 0; i < nArc; i++) {
      const rayIdx = i % 6;
      const baseAng = (rayIdx / 6) * Math.PI * 2 + 0.35;
      const spread = (rng() - 0.5) * 0.18;
      const rr = (feat0.r || 20) * (0.88 + rng() * 1.65);
      const x = feat0.x + Math.cos(baseAng + spread) * rr;
      const z = feat0.z + Math.sin(baseAng + spread) * rr;
      if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
      else {
        const y = this.getHeight(x, z);
        const s = 0.25 + Math.pow(rng(), 2.4) * 1.15;
        dummy.position.set(x, y + s * 0.22, z);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(s * (1.2 + rng() * 0.4), s * (0.55 + rng() * 0.3), s);
      }
      dummy.updateMatrix();
      arcInst.setMatrixAt(i, dummy.matrix);
      arcInst.setColorAt(i, col.setScalar(0.84 + rng() * 0.34));
    }
    arcInst.instanceMatrix.needsUpdate = true;
    arcInst.instanceColor.needsUpdate = true;
    arcInst.computeBoundingSphere();
    this.worldGroup.add(arcInst);

    // 3) Glistening crystalline impact-glass / breccia fragments catching vacuum sunlight
    const nGlass = touch ? 42 : 66;
    const glassTint = id === 'ceres' ? 0xe8fbff : id === 'mercury' ? 0xffe6b8 : 0xd0e2f4;
    const glassMat = _makeInstancedIceBladeMat(glassTint, fogCfg);
    const glassInst = new THREE.InstancedMesh(GEO_SHARD, glassMat, nGlass);
    for (let i = 0; i < nGlass; i++) {
      const x = (rng() - 0.5) * 175, z = (rng() - 0.5) * 175;
      if (this._isSceneryBlocked(x, z)) dummy.scale.setScalar(0.001);
      else {
        const y = this.getHeight(x, z);
        const s = 0.24 + rng() * 0.52;
        dummy.position.set(x, y + s * 0.24, z);
        dummy.rotation.set((rng() - 0.5) * 0.8, rng() * Math.PI * 2, (rng() - 0.5) * 0.8);
        dummy.scale.set(s * 0.9, s * 0.85, s * 0.9);
      }
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);
      glassInst.setColorAt(i, col.setRGB(0.86 + rng() * 0.14, 0.90 + rng() * 0.10, 0.96 + rng() * 0.04));
    }
    glassInst.instanceMatrix.needsUpdate = true;
    glassInst.instanceColor.needsUpdate = true;
    glassInst.computeBoundingSphere();
    this.worldGroup.add(glassInst);

    // 4) THE MOON SPECIAL: Visible Apollo Lunar Roving Vehicle tire tracks + gleaming ALSEP Solar Science Station!
    if (id === 'moon') {
      // Twin curved Apollo rover tire tracks running from Sea of Tranquility toward the lunar plain (1 InstancedMesh!)
      const segs = 34;
      const trackMat = new THREE.MeshBasicMaterial({ color: 0x3b404a, transparent: true, opacity: 0.62, depthWrite: false });
      const trackInst = new THREE.InstancedMesh(GEO.box, trackMat, segs * 2);
      let ti = 0;
      for (let s = 0; s < segs; s++) {
        const u = s / (segs - 1);
        const cx = lerp(-21, -5, u) + Math.sin(u * Math.PI) * 3.8;
        const cz = lerp(-17, 5, u);
        const nx = lerp(-21, -5, Math.min(1, u + 0.03)) + Math.sin(Math.min(1, u + 0.03) * Math.PI) * 3.8 - cx;
        const nz = lerp(-17, 5, Math.min(1, u + 0.03)) - cz;
        const ang = Math.atan2(nx, nz);
        const px = Math.cos(ang), pz = -Math.sin(ang);
        for (const side of [-0.72, 0.72]) {
          const tx = cx + px * side, tz = cz + pz * side;
          const ty = this.getHeight(tx, tz);
          dummy.position.set(tx, ty + 0.04, tz);
          dummy.rotation.set(0, ang, 0);
          dummy.scale.set(0.24, 0.03, 0.68);
          dummy.updateMatrix();
          trackInst.setMatrixAt(ti++, dummy.matrix);
        }
      }
      trackInst.instanceMatrix.needsUpdate = true;
      trackInst.computeBoundingSphere();
      this.worldGroup.add(trackInst);

      // Deployed gleaming ALSEP Solar Science Station near Sea of Tranquility (-15.5, -12.5)
      const ax = -15.5, az = -12.5, ay = this.getHeight(ax, az);
      const alsep = new THREE.Group();
      alsep.position.set(ax, ay, az);
      const goldM = sciFiMat(0xffc947, { roughness: 0.16, metalness: 0.92, env: 1, rimColor: 0xffeaa0, rimStrength: 0.5 });
      const panelM = sciFiMat(0x1f4287, { roughness: 0.16, metalness: 0.85, emissive: 0x163880, emissiveIntensity: 0.25, env: 1 });
      const steelM = sciFiMat(0xdce6f5, { roughness: 0.24, metalness: 0.78, env: 1 });
      const ledM = new THREE.MeshBasicMaterial({ color: 0x52ff9b });
      addPart(alsep, GEO.box, goldM, [0, 0.36, 0], { scale: [0.95, 0.52, 0.82] });
      addPart(alsep, GEO.cyl, steelM, [0, 1.35, 0], { scale: [0.05, 1.65, 0.05] });
      addPart(alsep, GEO.sphere, steelM, [0, 2.22, 0], { scale: [0.46, 0.10, 0.46], rot: [0.42, 0.3, 0] });
      addPart(alsep, GEO.sphereLo, ledM, [0, 2.34, 0], { scale: 0.08 });
      for (const sx of [-1.25, 1.25]) {
        addPart(alsep, GEO.box, goldM, [sx * 0.62, 0.44, 0], { scale: [0.65, 0.04, 0.06] });
        addPart(alsep, GEO.box, panelM, [sx, 0.56, 0], { scale: [1.15, 0.05, 0.68], rot: [0.32, 0, 0] });
      }
      // Passive seismic mortar box connected by ribbon cable
      addPart(alsep, GEO.box, steelM, [1.4, 0.04, 1.2], { scale: [0.06, 0.02, 2.1], rot: [0, 0.65, 0] });
      addPart(alsep, GEO.cyl, goldM, [2.1, 0.22, 1.9], { scale: [0.32, 0.38, 0.32] });
      this.worldGroup.add(alsep);
    }
  },

  _updateBiomeScenery(dt, t) {
    // Periodic animated SuperCam laser pulses on the Perseverance Rover on Mars!
    if (this._roverSuperCam) {
      const sc = this._roverSuperCam;
      sc.phase = (t * 0.42) % 1;
      const firing = sc.phase > 0.72 && sc.phase < 0.88;
      if (firing) {
        const u = (sc.phase - 0.72) / 0.16;
        const flick = (0.65 + 0.35 * Math.sin(t * 75)) * Math.sin(u * Math.PI);
        sc.beam.visible = true;
        sc.beamMat.opacity = clamp(flick * 0.92, 0, 1);
        sc.spark.visible = true;
        sc.sparkMat.opacity = clamp(flick, 0, 1);
        sc.spark.scale.setScalar(0.65 + flick * 0.75);
      } else {
        sc.beam.visible = false;
        sc.spark.visible = false;
      }
    }

    for (const an of this._biomeAnims || []) {
      if (an.kind === 'spinY') {
        an.obj.rotation.y += an.speed * dt;
      } else if (an.kind === 'diamondRain') {
        const d = an.dummy;
        for (let i = 0; i < an.data.length; i++) {
          const it = an.data[i];
          it.y -= it.spd * dt;
          if (it.y < -9) it.y = 19 + (i % 5);
          d.position.set(it.x + Math.sin(t * 0.8 + it.ph) * 0.4, it.y, it.z);
          d.rotation.set(t * it.spin, t * it.spin * 0.7 + it.ph, 0);
          d.scale.set(it.s * 0.72, it.s * 1.25, it.s * 0.72);
          d.updateMatrix();
          an.inst.setMatrixAt(i, d.matrix);
        }
        an.inst.instanceMatrix.needsUpdate = true;
      } else if (an.kind === 'embers') {
        const arr = an.attr.array;
        for (let i = 0; i < an.data.length; i++) {
          const it = an.data[i];
          let y = arr[i * 3 + 1] + it.spd * dt;
          if (y > it.y0 + it.h) y = it.y0;
          arr[i * 3] = it.x + Math.sin(t * 1.4 + it.ph) * 0.42;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = it.z + Math.cos(t * 1.2 + it.ph) * 0.42;
        }
        an.attr.needsUpdate = true;
      } else if (an.kind === 'mist') {
        const arr = an.attr.array;
        for (let i = 0; i < an.data.length; i++) {
          const it = an.data[i];
          arr[i * 3] = it.x + Math.sin(t * 0.45 + it.ph) * 0.9;
          arr[i * 3 + 1] = it.y0 + Math.sin(t * 0.7 + it.ph) * 0.35;
          arr[i * 3 + 2] = it.z + Math.cos(t * 0.4 + it.ph) * 0.9;
        }
        an.attr.needsUpdate = true;
      } else if (an.kind === 'gulls') {
        const d = an.dummy;
        for (let i = 0; i < an.data.length; i++) {
          const g = an.data[i];
          const a = t * g.spd + g.ph;
          const gx = g.cx + Math.cos(a) * g.r;
          const gz = g.cz + Math.sin(a) * g.r;
          const gy = g.h + Math.sin(t * 1.2 + g.ph) * 1.4;
          const dirA = a + (g.spd > 0 ? Math.PI / 2 : -Math.PI / 2);
          d.position.set(gx, gy, gz);
          d.rotation.set(0, -dirA + Math.PI / 2, Math.sin(t * 6.5 + g.ph) * 0.24);
          d.scale.set(g.sc, g.sc * (0.75 + 0.35 * Math.sin(t * 6.5 + g.ph)), g.sc);
          d.updateMatrix();
          an.inst.setMatrixAt(i, d.matrix);
        }
        an.inst.instanceMatrix.needsUpdate = true;
      }
    }
  },

  _buildWeather() {
    if (!this.spec.weather || this.spec.weather === 'none') return;
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colMap = { dust: 0xf0ad82, embers: 0xffb855, snow: 0xf2f9ff, rain: 0xfad082, diamonds: 0xd0fbff, sparkle: 0x85f4ff };
    this.weatherPts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: colMap[this.spec.weather] || 0xffffff, size: this.spec.weather === 'diamonds' ? 0.65 : 0.45,
      map: TEX_DOT, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.worldGroup.add(this.weatherPts);
  }
});
