// ============================================================================
// 06f-surface-vista.js — v3 hero vistas. Per-world sun placement (low, off to
// the side of the hero landmark for rim light and long shadows), a sky shader
// with sun disc, Mie glow and horizon haze, distant mountain silhouettes, and
// a bespoke sky spectacle per world: Phobos crossing over Olympus Mons,
// Saturn's rings across Titan's amber sky, Jupiter filling Europa's horizon,
// aurora curtains over Earth, solar prominences above the Sun deck.
// Mixed into PlanetSurfaceWorld; everything lives in worldGroup.
// ============================================================================

// az: degrees right of straight ahead (the hero landmark is ahead, at -z);
// el: degrees above the horizon.
const SURFACE_VISTA = {
  mars: { az: 26, el: 28, sunCol: 0xfff5e4, glowCol: 0xffcfa3, glow: 0.75, size: 0.022, flare: 0.7,
    skyTop: 0x8c553b, skyMid: 0xc97b55, skyHoriz: 0xe6a57a, fogColor: 0xd99268, fogNear: 78, fogFar: 340, haze: 5 },
  venus: { az: -20, el: 34, sunCol: 0xffebc0, glowCol: 0xffd27a, glow: 1.1, size: 0.06, flare: 0.0, clouds: 1,
    skyTop: 0x855014, skyMid: 0xd98f2b, skyHoriz: 0xfad478, fogColor: 0xe3a642, fogNear: 55, fogFar: 260, haze: 3 },
  ceres: { az: 35, el: 26, sunCol: 0xffffff, glowCol: 0xfff4e0, glow: 0.28, size: 0.012, flare: 0.9, fogNear: 120, fogFar: 390 },
  moon: { az: -32, el: 26, sunCol: 0xffffff, glowCol: 0xfff8e8, glow: 0.25, size: 0.016, flare: 0.9, fogNear: 130, fogFar: 410 },
  mercury: { az: 30, el: 28, sunCol: 0xffffff, glowCol: 0xffefc2, glow: 0.6, size: 0.05, flare: 1.1, fogNear: 130, fogFar: 410 },
  earth: { az: 36, el: 38, sunCol: 0xfff9eb, glowCol: 0xcceeff, glow: 0.65, size: 0.022, flare: 0.6,
    skyTop: 0x2b7de9, skyMid: 0x5ea9f5, skyHoriz: 0xa9dcff, fogColor: 0x8ec9f5, fogNear: 110, fogFar: 380, haze: 4 },
  pluto: { az: 30, el: 24, sunCol: 0xfffaf0, glowCol: 0xb5d6ff, glow: 0.35, size: 0.008, flare: 0.65, fogNear: 100, fogFar: 360, haze: 6 },
  haumea: { az: -28, el: 25, sunCol: 0xffffff, glowCol: 0xe0f2ff, glow: 0.25, size: 0.007, flare: 0.6, fogNear: 120, fogFar: 390 },
  makemake: { az: 26, el: 25, sunCol: 0xfff6eb, glowCol: 0xffd4b0, glow: 0.25, size: 0.007, flare: 0.6, fogNear: 110, fogFar: 380 },
  eris: { az: 30, el: 24, sunCol: 0xffffff, glowCol: 0xe6f4ff, glow: 0.2, size: 0.006, flare: 0.5, fogNear: 120, fogFar: 390 },
  europa: { az: -125, el: 26, sunCol: 0xffffff, glowCol: 0xe0f2ff, glow: 0.25, size: 0.01, flare: 0.75, fogNear: 120, fogFar: 390 },
  titan: { az: 25, el: 30, sunCol: 0xffe4a8, glowCol: 0xffbe5c, glow: 0.95, size: 0.032, flare: 0.0,
    skyTop: 0x784414, skyMid: 0xc97b28, skyHoriz: 0xf5be62, fogColor: 0xd9923b, fogNear: 60, fogFar: 270, haze: 3 },
  jupiter: { az: 30, el: 26, sunCol: 0xfff4e0, glowCol: 0xffc478, glow: 0.8, size: 0.009, flare: 0.5,
    skyTop: 0x5c2b14, skyMid: 0xc46b39, skyHoriz: 0xf7cfa0, fogColor: 0xc97a49, fogNear: 80, fogFar: 320 },
  saturn: { az: -30, el: 25, sunCol: 0xfff7e6, glowCol: 0xffe8c0, glow: 0.5, size: 0.008, flare: 0.6, fogNear: 85, fogFar: 330 },
  uranus: { az: 32, el: 28, sunCol: 0xf5fdff, glowCol: 0xc4f6ff, glow: 0.4, size: 0.006, flare: 0.5, fogNear: 85, fogFar: 330 },
  neptune: { az: -30, el: 26, sunCol: 0xf7faff, glowCol: 0xb4cbff, glow: 0.4, size: 0.005, flare: 0.5, fogNear: 80, fogFar: 320 },
  sun: { az: 0, el: 70, sunCol: 0xfff0c4, glowCol: 0xffae45, glow: 1.2, size: 0.0, flare: 0.0, fogNear: 80, fogFar: 320 },
  comet: { az: 34, el: 25, sunCol: 0xffffff, glowCol: 0xd4f4ff, glow: 0.4, size: 0.02, flare: 0.9, fogNear: 120, fogFar: 390 },
  io: { az: -44, el: 30, sunCol: 0xfff6e2, glowCol: 0xffc878, glow: 0.42, size: 0.011, flare: 0.75, fogNear: 115, fogFar: 390, haze: 7 },
  enceladus: { az: -42, el: 28, sunCol: 0xf7fbff, glowCol: 0xcceeff, glow: 0.30, size: 0.008, flare: 0.7, fogNear: 120, fogFar: 400, haze: 8 },
  triton: { az: 38, el: 26, sunCol: 0xfff8f4, glowCol: 0xdcc8f0, glow: 0.32, size: 0.007, flare: 0.55, fogNear: 110, fogFar: 375, haze: 6.5 },
  ganymede: { az: -46, el: 28, sunCol: 0xfffcf2, glowCol: 0xd8e8ff, glow: 0.28, size: 0.010, flare: 0.72, fogNear: 120, fogFar: 395, haze: 8.5 },
  phobos: { az: -42, el: 30, sunCol: 0xfff8ec, glowCol: 0xffdfc0, glow: 0.30, size: 0.015, flare: 0.82, fogNear: 125, fogFar: 405, haze: 9 },
  vesta: { az: 36, el: 29, sunCol: 0xfffbf0, glowCol: 0xfff0d4, glow: 0.28, size: 0.013, flare: 0.85, fogNear: 125, fogFar: 405, haze: 9 },
  callisto: { az: -46, el: 28, sunCol: 0xfffaf0, glowCol: 0xd8e4f5, glow: 0.28, size: 0.009, flare: 0.72, fogNear: 120, fogFar: 400, haze: 8.5 },
  mimas: { az: -44, el: 29, sunCol: 0xf8fbff, glowCol: 0xd4ecff, glow: 0.28, size: 0.008, flare: 0.70, fogNear: 125, fogFar: 405, haze: 8.5 },
  iapetus: { az: -44, el: 28, sunCol: 0xfff9ee, glowCol: 0xe6dec8, glow: 0.28, size: 0.008, flare: 0.68, fogNear: 120, fogFar: 400, haze: 8 },
  miranda: { az: -42, el: 28, sunCol: 0xf2fcff, glowCol: 0xb4f0ff, glow: 0.30, size: 0.006, flare: 0.60, fogNear: 125, fogFar: 405, haze: 8 },
  charon: { az: -40, el: 26, sunCol: 0xfff8f2, glowCol: 0xdcc8c4, glow: 0.28, size: 0.006, flare: 0.55, fogNear: 120, fogFar: 395, haze: 7.5 },
  quaoar: { az: 34, el: 25, sunCol: 0xfff7f0, glowCol: 0xe8c8d4, glow: 0.26, size: 0.0055, flare: 0.55, fogNear: 120, fogFar: 395, haze: 7.5 },
  gonggong: { az: 30, el: 24, sunCol: 0xfff6f0, glowCol: 0xc8d8ff, glow: 0.24, size: 0.005, flare: 0.50, fogNear: 120, fogFar: 395, haze: 7 },
  sedna: { az: 28, el: 23, sunCol: 0xfff8f5, glowCol: 0xc2d4ff, glow: 0.24, size: 0.0045, flare: 0.45, fogNear: 120, fogFar: 395, haze: 6.5 },
  deimos: { az: -42, el: 30, sunCol: 0xfff8ee, glowCol: 0xffdfc4, glow: 0.28, size: 0.015, flare: 0.80, fogNear: 125, fogFar: 405, haze: 9 },
  pallas: { az: 36, el: 28, sunCol: 0xfffcf2, glowCol: 0xeef2ff, glow: 0.28, size: 0.012, flare: 0.84, fogNear: 125, fogFar: 405, haze: 8.8 },
  tethys: { az: -44, el: 29, sunCol: 0xf6fbff, glowCol: 0xd0ecff, glow: 0.28, size: 0.008, flare: 0.70, fogNear: 125, fogFar: 405, haze: 8.5 },
  dione: { az: -44, el: 28, sunCol: 0xf7fbff, glowCol: 0xd4eaff, glow: 0.28, size: 0.008, flare: 0.70, fogNear: 125, fogFar: 405, haze: 8.5 },
  rhea: { az: -45, el: 28, sunCol: 0xf9fbff, glowCol: 0xd8e6f5, glow: 0.28, size: 0.008, flare: 0.68, fogNear: 125, fogFar: 405, haze: 8.5 },
  chariklo: { az: 34, el: 26, sunCol: 0xfffaf4, glowCol: 0xc8e4ff, glow: 0.26, size: 0.0065, flare: 0.62, fogNear: 120, fogFar: 400, haze: 8 },
  ariel: { az: -42, el: 28, sunCol: 0xf4fcff, glowCol: 0xbaefff, glow: 0.30, size: 0.006, flare: 0.60, fogNear: 125, fogFar: 405, haze: 8 },
  oberon: { az: -42, el: 27, sunCol: 0xfff8f4, glowCol: 0xdcccd8, glow: 0.28, size: 0.006, flare: 0.58, fogNear: 120, fogFar: 400, haze: 8 }
};

const SKY_RING_TEX = {};
function skyRingTex(faint) {
  const k = faint ? 'f' : 'b';
  return SKY_RING_TEX[k] || (SKY_RING_TEX[k] = markShared(makeRingTexture(faint)));
}

function vistaSunDir(v) {
  const az = THREE.MathUtils.degToRad(v.az), el = THREE.MathUtils.degToRad(v.el);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

function vistaDirFromAngles(azDeg, elDeg, out = new THREE.Vector3()) {
  const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

const ALIEN_WEATHER_CFG = {
  mars:      { kind: 'mars_dust',   count: 180, color: 0xf0a46a, size: 0.44, opacity: 0.56, additive: false },
  titan:     { kind: 'titan_rain',  count: 200, color: 0xf7be54, size: 0.48, opacity: 0.68, additive: true },
  enceladus: { kind: 'ice_snow',    count: 180, color: 0xdff5ff, size: 0.44, opacity: 0.74, additive: true },
  europa:    { kind: 'ice_snow',    count: 180, color: 0xd8f0ff, size: 0.44, opacity: 0.72, additive: true },
  triton:    { kind: 'ice_snow',    count: 180, color: 0xecdcf8, size: 0.42, opacity: 0.70, additive: true },
  earth:     { kind: 'earth_motes', count: 140, color: 0xfff0a0, size: 0.40, opacity: 0.62, additive: true }
};
const _origBuildWeatherV5 = PlanetSurfaceWorld.prototype._buildWeather;

Object.assign(PlanetSurfaceWorld.prototype, {
  heightAt(x, z) { return this.getHeight(x, z); },

  _applyVista() {
    const v = SURFACE_VISTA[this.bodyId] || SURFACE_VISTA.moon;
    this.vista = Object.assign({}, v); // never mutate SURFACE_VISTA
    const o = {};
    for (const k of ['skyTop', 'skyMid', 'skyHoriz', 'fogColor', 'fogNear', 'fogFar']) if (v[k] !== undefined) o[k] = v[k];
    this.spec = Object.assign({}, this.spec, o); // never mutate SURFACE_SPECS
    this.sunDir = vistaSunDir(this.vista);
    GLOBAL_LIGHT_DIR.value.copy(this.sunDir);
    this.skySun = { value: new THREE.Vector4(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0) };
    // v6.0 Dynamic Sky Time & Alien Weather state (always reset to 'day' on enter())
    this.skyTimeMode = 'day';
    this.sunLight = this.sunL;
    this.hemiLight = this.hemi;
    this.skyDome = null;
    this.skyStars = null;
    this.horizonMat = null;
    this.auroraMats = [];
    this.alienWeather = null;
    this._daySnap = null;
    this._skyCurrent = null;
    this._skyTransition = null;
    this._skySyncedMats = null;
    this._skyBase = {
      az: this.vista.az, el: this.vista.el,
      sunCol: this.vista.sunCol, glowCol: this.vista.glowCol,
      glow: this.vista.glow, size: this.vista.size, flare: this.vista.flare,
      haze: this.vista.haze || 9,
      skyTop: this.spec.skyTop, skyMid: this.spec.skyMid,
      skyHoriz: this.spec.skyHoriz, fogColor: this.spec.fogColor
    };
  },

  _buildSkyDome() {
    const v = this.vista;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(this.spec.skyTop) },
        uMid: { value: new THREE.Color(this.spec.skyMid) },
        uHoriz: { value: new THREE.Color(this.spec.skyHoriz) },
        uSunDir: { value: this.sunDir.clone() },
        uSunCol: { value: new THREE.Color(v.sunCol) },
        uGlowCol: { value: new THREE.Color(v.glowCol) },
        uGlow: { value: v.glow }, uSize: { value: v.size }, uHaze: { value: v.haze || 9 },
        uClouds: { value: v.clouds || 0 }, uFlash: { value: 0 },
        uBlueSunset: { value: 0 }, uNight: { value: 0 }, uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHoriz, uSunDir, uSunCol, uGlowCol;
        uniform float uGlow, uSize, uHaze, uClouds, uFlash, uBlueSunset, uNight, uTime;
        varying vec3 vD;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vD);
          float y = d.y;
          float yy = max(y, 0.0);
          vec3 col = mix(uHoriz, uMid, smoothstep(0.0, 0.22, yy));
          col = mix(col, uTop, smoothstep(0.18, 0.85, yy));
          if (y < 0.0) col = uHoriz * mix(0.85, 0.55, smoothstep(0.0, -0.3, y));
          float ca = max(dot(d, uSunDir), 0.0);
          float sunAbove = smoothstep(-0.14, 0.04, uSunDir.y);
          col += uGlowCol * (pow(ca, 6.0) * 0.35 + pow(ca, 48.0) * 0.9) * uGlow * sunAbove;
          col = mix(col, uHoriz * 1.08 + uGlowCol * pow(ca, 3.0) * 0.25 * uGlow * sunAbove, exp(-abs(y) * uHaze) * 0.45);
          if (uBlueSunset > 0.001) {
            // Authentic NASA Curiosity/Perseverance Mie-scattered Martian blue sunset
            float mieWide = pow(ca, 4.5);
            float mieMid = pow(ca, 16.0);
            float mieCore = pow(ca, 64.0);
            float horizBand = smoothstep(-0.06, 0.05, y) * smoothstep(0.64, 0.04, yy);
            vec3 blueSlate = vec3(0.30, 0.56, 0.86);
            vec3 iceBlue = vec3(0.68, 0.91, 1.0);
            vec3 blueMix = mix(blueSlate, iceBlue, clamp(mieMid * 1.15 + mieCore * 0.8, 0.0, 1.0));
            float blueW = clamp((mieWide * 0.78 + mieMid * 0.72) * horizBand * uBlueSunset, 0.0, 0.96);
            col = mix(col, blueMix, blueW);
            col += iceBlue * (mieMid * 0.48 + mieCore * 1.15) * uBlueSunset;
          }
          if (uClouds > 0.0) {
            vec2 uv = d.xz / (0.25 + yy) * 2.2 + vec2(uTime * 0.02, 0.0);
            float c = n2(uv) * 0.55 + n2(uv * 2.3) * 0.3 + n2(uv * 5.1) * 0.15;
            col = mix(col, uHoriz * (0.75 + c * 0.6), smoothstep(0.3, 0.75, c) * 0.55 * smoothstep(-0.05, 0.25, y));
            col += vec3(1.0, 0.9, 0.7) * uFlash * smoothstep(0.45, 0.8, c);
          }
          if (uSize > 0.0 && uSunDir.y > -0.06) {
            float discVis = smoothstep(-0.06, 0.03, uSunDir.y);
            float disc = smoothstep(cos(uSize), cos(uSize * 0.8), ca) * discVis;
            col = mix(col, uSunCol * 3.2, disc);
          }
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 40, 24), mat);
    dome.renderOrder = -10;
    this.skyMat = mat;
    this.skyDome = dome;
    this.worldGroup.add(dome);

    if (this.bodyId !== 'sun') {
      const rng = makeRng(this.bodyId.charCodeAt(0) * 91);
      const n = 1100, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const th = rng() * Math.PI * 2, ph = Math.asin(rng()) * 0.98;
        pos[i * 3] = Math.cos(th) * Math.cos(ph) * 250;
        pos[i * 3 + 1] = Math.sin(ph) * 250 + 4;
        pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 250;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const dayHidden = ['venus', 'titan', 'earth', 'mars'].includes(this.bodyId);
      const dimSky = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(this.bodyId);
      const dayOp = dayHidden ? 0.0 : dimSky ? 0.42 : 0.9;
      this._dayStarOp = dayOp;
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xebf4ff, size: 1.5, map: TEX_DOT, transparent: true, opacity: dayOp, depthWrite: false, fog: false }));
      pts.renderOrder = -9;
      pts.visible = dayOp > 0.01;
      this.skyStars = pts;
      this.worldGroup.add(pts);
      if (this.bodyId === 'haumea') this.skyAnims.push({ obj: pts, spinY: 0.14 });
    }
  },

  // Distant mountain silhouettes ringing the horizon (solid worlds).
  _buildHorizon() {
    if (this.spec.mode === 'clouddeck') return;
    const segs = 160, rows = 3;
    const geo = new THREE.BufferGeometry();
    const pos = [], col = [], idx = [];
    const cNear = new THREE.Color(this.spec.rockCol).multiplyScalar(0.8);
    const cFar = new THREE.Color(this.spec.fogColor);
    const rng = makeRng(this.bodyId.charCodeAt(1) * 37);
    const peakAmp = { mars: 34, moon: 22, mercury: 20, earth: 40, pluto: 30, europa: 14, titan: 18, venus: 26, io: 32, enceladus: 18, triton: 16, ganymede: 22, phobos: 24, vesta: 28, callisto: 22, mimas: 20, iapetus: 32, miranda: 28, charon: 26, quaoar: 20, gonggong: 22, sedna: 24, deimos: 16, pallas: 24, tethys: 18, dione: 20, rhea: 20, chariklo: 20, ariel: 22, oberon: 26 }[this.bodyId] ?? 20;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const n = fbm2(Math.cos(a) * 3 + 11, Math.sin(a) * 3 + 7, 5) * 0.5 + 0.5;
      const ridge = Math.pow(n, 1.6) * peakAmp + 4;
      for (let r = 0; r < rows; r++) {
        const rad = 150 + r * 35;
        const hgt = r === 0 ? -2 : r === 1 ? ridge : ridge * 0.6 + 6;
        pos.push(Math.cos(a) * rad, hgt, Math.sin(a) * rad);
        const c = cNear.clone().lerp(cFar, r === 0 ? 0.3 : 0.55 + r * 0.12);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < segs; i++) for (let r = 0; r < rows - 1; r++) {
      const a = i * rows + r, b = (i + 1) * rows + r;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uLightDir: GLOBAL_LIGHT_DIR, uFog: { value: new THREE.Color(this.spec.skyHoriz) }, uGlow: { value: new THREE.Color(this.vista.glowCol) }, uGlowK: { value: this.vista.glow }, uShade: { value: 1.0 } },
      vertexShader: `attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){ vC = color; vN = normal; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 uLightDir, uFog, uGlow; uniform float uGlowK, uShade; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float d = abs(dot(normalize(vN), uLightDir));
          float toSun = pow(max(dot(-V, uLightDir), 0.0), 5.0);
          vec3 c = vC * (0.58 + d * 0.55) * uShade;
          c = mix(c, uFog, 0.32 + 0.28 * smoothstep(20.0, -2.0, vW.y));
          c += uGlow * toSun * 0.32 * uGlowK;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.horizonMat = mat;
    this.worldGroup.add(new THREE.Mesh(geo, mat));
  },

  // frontLit: light the body mostly from behind the viewer (tilted toward the
  // real sun) so a hero sky body in front of a low sun reads as a bright
  // gibbous disc instead of a black silhouette.
  _skyPlanet(id, pos, scale, { clouds = false, atmo = null, rings = null, spin = 0.05, frontLit = false, rotY = 1.2 } = {}) {
    const g = new THREE.Group();
    g.position.copy(pos);
    let sun = this.skySun;
    if (frontLit) {
      const L = pos.clone().normalize().multiplyScalar(-0.9).addScaledVector(this.sunDir, 0.6).add(new THREE.Vector3(0, 0.2, 0)).normalize();
      sun = { value: new THREE.Vector4(L.x, L.y, L.z, 0) };
    }
    const mesh = new THREE.Mesh(GEO.sphereHi, makePlanetMaterial(id, { sun, radius: scale, ringTex: rings ? rings.tex : null, ringR: rings ? [rings.inner, rings.outer] : null }));
    mesh.scale.setScalar(scale);
    g.add(mesh);
    if (clouds) { const c = new THREE.Mesh(GEO.sphereHi, makeCloudMaterial(sun)); c.scale.setScalar(scale * 1.018); g.add(c); this.skyAnims.push({ obj: c, spinY: spin * 1.2 }); }
    if (atmo) g.add(createAtmosphereShell(scale, atmo, 0.9, sun));
    if (rings) {
      const rGeo = new THREE.RingGeometry(scale * rings.inner, scale * rings.outer, 160, 2);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, clamp((Math.hypot(P.getX(i), P.getY(i)) / scale - rings.inner) / (rings.outer - rings.inner), 0, 1), 0.5);
      const ring = new THREE.Mesh(rGeo, makeRingMaterial(rings.tex, scale, sun, rings.opacity || 1));
      ring.rotation.x = -Math.PI / 2;
      const tilt = new THREE.Group();
      tilt.rotation.set(rings.tiltX || 0.35, 0, rings.tiltZ || 0.25);
      tilt.add(mesh, ring); // reparents the planet under the ring tilt
      g.add(tilt);
    }
    mesh.rotation.y = rotY;
    this.skyAnims.push({ obj: mesh, spinY: spin });
    // No renderOrder on the Group: in three r170 it becomes groupOrder and
    // would draw the planet before the depth-less sky dome paints over it.
    this.worldGroup.add(g);
    return g;
  },

  _buildSkyProps() {
    const p = this.spec.skyProp;
    const at = (az, el, dist) => {
      const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
      return new THREE.Vector3(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, -Math.cos(a) * Math.cos(e) * dist);
    };
    this.phobos = null;
    if (p === 'earthRise') {
      this._skyPlanet('earth', at(-26, 13, 230), 24, { clouds: true, atmo: 0x5aa8ff, spin: 0.03 });
    } else if (p === 'jupiterBig') {
      // Jupiter fills half of Europa's horizon
      this._skyPlanet('jupiter', at(14, 9, 300), 112, { atmo: 0xf0c08a, spin: 0.02 });
      this._skyPlanet('io', at(-40, 34, 240), 7, { spin: 0.05 });
    } else if (p === 'jupiterSky') {
      // Sunlit banded Jupiter looming over Io (closest), Ganymede (mid), or Callisto (outermost Galilean moon)
      if (this.bodyId === 'io') {
        this._skyPlanet('jupiter', at(16, 11, 365), 128, { atmo: 0xf2c896, spin: 0.02, frontLit: true });
        this._skyPlanet('europa', at(-38, 17, 260), 9, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'callisto') {
        this._skyPlanet('jupiter', at(18, 14, 360), 62, { atmo: 0xf0c08a, spin: 0.02, frontLit: true });
        this._skyPlanet('io', at(-26, 17, 270), 4.2, { atmo: 0xffe890, spin: 0.05, frontLit: true });
        this._skyPlanet('europa', at(-12, 22, 275), 4.8, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
        this._skyPlanet('ganymede', at(44, 19, 275), 5.6, { spin: 0.02, frontLit: true });
      } else {
        this._skyPlanet('jupiter', at(18, 13, 350), 88, { atmo: 0xf0c08a, spin: 0.02, frontLit: true });
        this._skyPlanet('io', at(-34, 16, 260), 6.5, { spin: 0.05, frontLit: true });
        this._skyPlanet('europa', at(-20, 21, 265), 7.5, { atmo: 0xcfe6ff, spin: 0.03, frontLit: true });
        if (this.bodyId === 'ganymede') this._buildAurora(0.32); // delicate intrinsic-magnetosphere aurora
      }
    } else if (p === 'saturnSky') {
      // Crystal-clear ringed Saturn arching across airless starry skies (Enceladus, Mimas, Tethys, Dione, Rhea, Iapetus)
      const tex = skyRingTex(false);
      if (this.bodyId === 'mimas') {
        this._skyPlanet('saturn', at(8, 15, 395), 86, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.46, outer: 2.45, tiltX: 0.28, tiltZ: -0.18 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-44, 19, 265), 6.2, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'tethys') {
        this._skyPlanet('saturn', at(8, 15.5, 410), 64, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.48, tiltX: 0.28, tiltZ: -0.18 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-44, 19, 265), 6.4, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'dione') {
        this._skyPlanet('saturn', at(10, 15.5, 415), 52, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.52, tiltX: 0.30, tiltZ: -0.20 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('enceladus', at(-42, 18, 265), 5.0, { atmo: 0xdff2ff, spin: 0.03, frontLit: true });
        this._skyPlanet('titan', at(46, 21, 275), 5.4, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else if (this.bodyId === 'rhea') {
        this._skyPlanet('saturn', at(12, 15.5, 425), 40, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.34, tiltZ: -0.22 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-38, 20, 268), 7.2, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else if (this.bodyId === 'iapetus') {
        this._skyPlanet('saturn', at(10, 16, 410), 52, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.68, tiltZ: -0.34 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-40, 21, 265), 5.8, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      } else {
        this._skyPlanet('saturn', at(6, 11.5, 410), 68, {
          atmo: 0xf5e2b4,
          rings: { tex, inner: 1.48, outer: 2.55, tiltX: 0.34, tiltZ: -0.22 },
          spin: 0.02,
          frontLit: true
        });
        this._skyPlanet('titan', at(-42, 18, 260), 6.5, { atmo: 0xffb858, spin: 0.02, frontLit: true });
      }
    } else if (p === 'uranusSky') {
      // Luminous pale-cyan sideways Uranus with vertical tilted rings (huge on Miranda, bright & close on Ariel, regal distant globe on Oberon)
      const tex = skyRingTex(true);
      const uCfg = this.bodyId === 'ariel'
        ? { pos: at(14, 15.5, 385), scale: 62, inner: 1.36, outer: 2.00, tiltX: 0.28, tiltZ: 1.36 }
        : this.bodyId === 'oberon'
          ? { pos: at(16, 16.5, 405), scale: 42, inner: 1.36, outer: 2.02, tiltX: 0.32, tiltZ: 1.38 }
          : { pos: at(14, 15, 360), scale: 76, inner: 1.36, outer: 2.02, tiltX: 0.32, tiltZ: 1.38 };
      const uGrp = this._skyPlanet('uranus', uCfg.pos, uCfg.scale, {
        atmo: 0x8ef4ff,
        rings: { tex, inner: uCfg.inner, outer: uCfg.outer, tiltX: uCfg.tiltX, tiltZ: uCfg.tiltZ, opacity: 1.0 },
        spin: 0.02,
        frontLit: true
      });
      // Crisp bright outer epsilon-ring accent sharing the same vertical ring tilt
      const tiltGrp = uGrp.children.find(c => c.isGroup);
      if (tiltGrp) {
        const eps = new THREE.Mesh(
          new THREE.RingGeometry(uCfg.scale * 1.94, uCfg.scale * 2.01, 160, 1),
          new THREE.MeshBasicMaterial({ color: 0xc2f8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false })
        );
        eps.rotation.x = -Math.PI / 2;
        tiltGrp.add(eps);
      }
      if (this.bodyId === 'ariel') {
        this._skyPlanet('titania', at(-36, 19, 270), 6.2, { atmo: 0xd0e4f0, spin: 0.02, frontLit: true });
        this._skyPlanet('miranda', at(44, 22, 265), 4.0, { atmo: 0xc4e8f8, spin: 0.03, frontLit: true });
      } else if (this.bodyId === 'oberon') {
        this._skyPlanet('titania', at(-34, 19, 268), 6.0, { atmo: 0xd0e4f0, spin: 0.02, frontLit: true });
        this._skyPlanet('ariel', at(-18, 24, 275), 4.0, { atmo: 0xd0ecf8, spin: 0.03, frontLit: true });
      } else {
        this._skyPlanet('ariel', at(-36, 18, 265), 8.5, { atmo: 0xd0ecf8, spin: 0.03, frontLit: true });
      }
    } else if (p === 'charikloRingSky') {
      // Twin razor-sharp narrow icy rings Oiapoque (C1R, inner) & Chuí (C2R, outer) with a crisp dark 9-km gap curving high across Chariklo's sky
      const inner = 296, outer = 346;
      const ringGrp = new THREE.Group();
      ringGrp.position.set(0, -22, 0);
      ringGrp.rotation.set(-1.16, 0.08, -0.14);
      const rGeo = new THREE.RingGeometry(inner, outer, 220, 4, -0.22, Math.PI + 0.44);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i);
        const radU = clamp((Math.hypot(px, py) - inner) / (outer - inner), 0, 1);
        const angU = clamp((Math.atan2(py, px) + 0.22) / (Math.PI + 0.44), 0, 1);
        U.setXY(i, radU, angU);
      }
      const rMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; varying vec3 vW;
          void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
          void main(){
            float r = vUv.x;
            // Inner wider Oiapoque ring (C1R) & outer razor-thin Chuí ring (C2R) framing a clear dark gap (0.45..0.63)
            float oiCore = smoothstep(0.24, 0.285, r) * smoothstep(0.445, 0.40, r);
            float oiSub = 0.82 + 0.18 * cos((r - 0.34) * 78.0);
            float od = max(0.0, abs(r - 0.34) - 0.07) / 0.042;
            float oiGlow = exp(-od * od) * 0.24 * (1.0 - oiCore);
            float chCore = smoothstep(0.662, 0.684, r) * smoothstep(0.752, 0.730, r);
            float cd = max(0.0, abs(r - 0.707) - 0.025) / 0.032;
            float chGlow = exp(-cd * cd) * 0.18 * (1.0 - chCore);
            float gapMask = 1.0 - smoothstep(0.43, 0.48, r) * smoothstep(0.66, 0.61, r);
            float frostGlint = 0.88 + 0.12 * sin(vUv.y * 92.0 - uTime * 0.75 + r * 24.0) * cos(vUv.y * 31.0 + uTime * 0.25);
            float horizFade = smoothstep(-20.0, 22.0, vW.y);
            float endFade = smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
            float oi = (oiCore * oiSub * 0.88 + oiGlow) * gapMask;
            float ch = (chCore * 0.70 + chGlow) * gapMask;
            float a = clamp(oi + ch, 0.0, 0.88) * horizFade * endFade;
            if (a < 0.005) discard;
            vec3 oiCol = vec3(0.88, 0.96, 1.0);
            vec3 chCol = vec3(0.74, 0.90, 1.0);
            vec3 col = mix(oiCol, chCol, smoothstep(0.46, 0.64, r)) * frostGlint;
            gl_FragColor = vec4(col, a);
          }`
      });
      const twinRings = new THREE.Mesh(rGeo, rMat);
      twinRings.renderOrder = -6;
      ringGrp.add(twinRings);
      // Soft icy frost-shimmer sparkle points tracing both narrow rings (Oiapoque & Chuí)
      const rng = makeRng(10199);
      const spN = 260, spPos = new Float32Array(spN * 3);
      for (let i = 0; i < spN; i++) {
        const onOuter = i >= spN * 0.64;
        const rad = onOuter ? (inner + (outer - inner) * (0.68 + rng() * 0.06)) : (inner + (outer - inner) * (0.28 + rng() * 0.12));
        const th = -0.14 + rng() * (Math.PI + 0.28);
        spPos[i * 3] = Math.cos(th) * rad;
        spPos[i * 3 + 1] = Math.sin(th) * rad;
        spPos[i * 3 + 2] = (rng() - 0.5) * 1.4;
      }
      const spGeo = new THREE.BufferGeometry();
      spGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
      const spPts = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xdff6ff, size: 1.8, map: TEX_DOT, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      spPts.renderOrder = -5;
      ringGrp.add(spPts);
      this.worldGroup.add(ringGrp);
      this._buildPinpointSun(265, 36, 0xfff6ea, { strength: 1.06 });
    } else if (p === 'plutoSky') {
      // Huge tidally locked Pluto looming low on Charon's horizon showing pale Tombaugh nitrogen plains & reddish Cthulhu tholin patches
      const plutoGrp = this._skyPlanet('pluto', at(10, 10.5, 355), 82, {
        atmo: 0x9cc4ff,
        spin: 0.005,
        frontLit: true,
        rotY: -2.02
      });
      plutoGrp.rotation.set(0.14, 0, -0.18);
    } else if (p === 'kuiperRingSky') {
      // Sweeping luminous curved icy beyond-Roche ring arc across Quaoar's twilight sky + Weywot + crisp distant Sun
      const inner = 300, outer = 352;
      const rGeo = new THREE.RingGeometry(inner, outer, 192, 2, -0.25, Math.PI + 0.5);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i);
        const radU = clamp((Math.hypot(px, py) - inner) / (outer - inner), 0, 1);
        const angU = clamp((Math.atan2(py, px) + 0.25) / (Math.PI + 0.5), 0, 1);
        U.setXY(i, radU, angU);
      }
      const rMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; varying vec3 vW;
          void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
          float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
          void main(){
            float r = vUv.x;
            // Beyond-Roche clumpy dense icy arc flanked by crisp delicate concentric ringlets
            float dc = (r - 0.52) / 0.085;
            float di = (r - 0.26) / 0.055;
            float do_ = (r - 0.78) / 0.048;
            float dy = (vUv.y - 0.52) / 0.24;
            float core = exp(-dc * dc) * 0.88;
            float bandIn = exp(-di * di) * 0.42;
            float bandOut = exp(-do_ * do_) * 0.36;
            float ringlets = 0.78 + 0.22 * sin(r * 135.0) * (0.7 + 0.3 * h1(floor(r * 240.0)));
            float clump = 0.62 + 0.38 * exp(-dy * dy) + 0.14 * sin(vUv.y * 22.0 + r * 6.0);
            float glint = 0.92 + 0.08 * sin(vUv.y * 85.0 - uTime * 0.6 + r * 18.0);
            float horizFade = smoothstep(-26.0, 18.0, vW.y);
            float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
            float a = clamp((core + bandIn + bandOut) * ringlets * clump * 0.72, 0.0, 0.78) * horizFade * endFade;
            vec3 icy = vec3(0.80, 0.93, 1.0);
            vec3 dusty = vec3(0.96, 0.83, 0.76);
            vec3 col = mix(dusty, icy, smoothstep(0.18, 0.72, r) * 0.72 + core * 0.28) * glint;
            gl_FragColor = vec4(col, a);
          }`
      });
      const ringArc = new THREE.Mesh(rGeo, rMat);
      ringArc.position.set(0, -40, 0);
      ringArc.rotation.set(-1.10, 0.16, -0.22);
      ringArc.renderOrder = -6;
      this.worldGroup.add(ringArc);
      this._skyPlanet('weywot', at(-34, 22, 265), 8.5, { spin: 0.03, frontLit: true });
      this._buildPinpointSun(265, 34, 0xfff5e6, { strength: 1.05 });
    } else if (p === 'oortSky') {
      // Rich Milky Way starlight band + faint blue zodiacal shimmer + ultra-crisp distant tiny blazing pinpoint Sun
      this._buildMilkyWayBand();
      const isSedna = this.bodyId === 'sedna';
      this._buildPinpointSun(265, isSedna ? 30 : 34, 0xfff7ee, { strength: isSedna ? 1.15 : 1.08, zodiacal: true });
      if (this.bodyId === 'gonggong') {
        this._skyPlanet('xiangliu', at(-38, 24, 275), 4.0, { spin: 0.04, frontLit: true });
      }
    } else if (p === 'marsSky') {
      // Huge sunlit warm-terracotta Mars disc with tilted white north polar ice cap (looming over Phobos; iconic smaller globe + distant Phobos from Deimos)
      if (this.bodyId === 'deimos') {
        const marsGrp = this._skyPlanet('mars', at(14, 15, 375), 50, { atmo: 0xf5ad7c, spin: 0.018, frontLit: true, rotY: -1.02 });
        marsGrp.rotation.set(0.42, 0, -0.30);
        const phobosDot = new THREE.Mesh(GEO.dodeca, sciFiMat(0xa89b90, { roughness: 0.86, metalness: 0.02, rimStrength: 0.22 }));
        phobosDot.scale.set(2.5, 1.8, 2.0);
        phobosDot.position.copy(at(-22, 19, 265));
        this.worldGroup.add(phobosDot);
        this.skyAnims.push({ obj: phobosDot, spinY: 0.11 });
      } else {
        const marsGrp = this._skyPlanet('mars', at(14, 9.5, 365), 86, { atmo: 0xf5ad7c, spin: 0.018, frontLit: true, rotY: -1.02 });
        marsGrp.rotation.set(0.48, 0, -0.34);
        const deimos = new THREE.Mesh(GEO.dodeca, sciFiMat(0xb0a396, { roughness: 0.88, metalness: 0.02, rimStrength: 0.15 }));
        deimos.scale.set(2.0, 1.4, 1.6);
        deimos.position.copy(at(-44, 18, 250));
        this.worldGroup.add(deimos);
        this.skyAnims.push({ obj: deimos, spinY: 0.08 });
      }
    } else if (p === 'neptuneSky') {
      // Vivid cobalt-blue banded Neptune disc with pale cirrus streaks, Great Dark Spot & thin rim glow over Triton
      const nepGrp = this._skyPlanet('neptune', at(-14, 12.5, 355), 74, { atmo: 0x70b4ff, spin: 0.022, frontLit: true, rotY: -2.57 });
      nepGrp.rotation.set(-0.18, 0, 0.24);
    } else if (p === 'charonBig') {
      this._skyPlanet('charon', at(-28, 14, 230), 28, { spin: 0.01 });
    } else if (p === 'saturnHaze') {
      // Colossal ringed Saturn arching across Titan's amber sky: the rings
      // sweep most of the view, softened by a thin veil of orange haze.
      const tex = skyRingTex(false);
      const R = 60;
      const sat = this._skyPlanet('saturn', at(-3, 5.5, 300), R, { atmo: 0xf2d9a0, rings: { tex, inner: 1.5, outer: 2.6, tiltX: 0.5, tiltZ: -0.3 }, spin: 0.02, frontLit: true });
      const haze = new THREE.Mesh(GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xd08a30, transparent: true, opacity: 0.2, depthWrite: false, fog: false }));
      haze.scale.setScalar(R * 2.8); sat.add(haze);
    } else if (p === 'giantSun') {
      const c = makeCoronaSprite(130, 0xffd070, 1.1);
      c.position.copy(this.sunDir).multiplyScalar(240);
      this.worldGroup.add(c);
    } else if (p === 'saturnRingsOverhead' || p === 'haumeaRingSky' || p === 'uranusVerticalRings') {
      const faint = p !== 'saturnRingsOverhead';
      const tex = skyRingTex(faint);
      const inner = faint ? 150 : 120, outer = faint ? 210 : 260;
      const rGeo = new THREE.RingGeometry(inner, outer, 200, 2);
      const P = rGeo.attributes.position, U = rGeo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, clamp((Math.hypot(P.getX(i), P.getY(i)) - inner) / (outer - inner), 0, 1), 0.5);
      const ring = new THREE.Mesh(rGeo, makeRingMaterial(tex, 1, this.skySun, faint ? 0.7 : 1));
      ring.position.set(0, -60, -30);
      ring.rotation.set(p === 'uranusVerticalRings' ? 0.12 : -1.2, p === 'uranusVerticalRings' ? 0.5 : 0.15, 0.2);
      ring.renderOrder = -6;
      this.worldGroup.add(ring);
      if (p === 'saturnRingsOverhead') this._skyPlanet('titan', at(40, 26, 240), 9, { atmo: 0xffb04a });
    } else if (p === 'aurora') {
      this._buildAurora();
      this._skyPlanet('moon', at(-50, 32, 240), 9, { spin: 0.0 });
    } else if (p === 'dysnomiaSky' || p === 'mk2Sky') {
      this._skyPlanet(p === 'mk2Sky' ? 'mk2' : 'dysnomia', at(-30, 15, 240), 12, { spin: 0.02 });
    } else if (p === 'martianMoons') {
      const mk = (sc, col) => {
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(col, { roughness: 0.9, metalness: 0.02, rimStrength: 0.1 }));
        m.scale.set(sc * 1.3, sc * 0.9, sc);
        this.worldGroup.add(m);
        return m;
      };
      this.phobos = { mesh: mk(8, 0x8a7a6e), t: 0.36 }; // starts left of Olympus Mons, crossing right
      this.deimos = mk(2.2, 0xa89a8e); this.deimos.position.copy(at(-50, 40, 240));
    } else if (p === 'beltSky') {
      // Tilted Main Belt vista for 2 Pallas: distant tumbling silicate asteroids + faint dusty ecliptic twinkle + crisp inner Sun
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(0x888c96, { roughness: 0.88, metalness: 0.06, rimStrength: 0.18 }));
        m.position.copy(at(-74 + i * 16, 16 + (i % 3) * 11, 228 + (i % 4) * 12));
        m.scale.set(1.8 + (i % 3) * 0.7, 1.2 + (i % 2) * 0.6, 1.5);
        this.worldGroup.add(m);
        this.skyAnims.push({ obj: m, spinY: 0.16 + i * 0.025, spinZ: 0.08 });
      }
      const rng = makeRng(2002);
      const dn = 280, dPos = new Float32Array(dn * 3);
      for (let i = 0; i < dn; i++) {
        const az = -110 + rng() * 220;
        const tiltEl = 20 + Math.sin(THREE.MathUtils.degToRad(az + 22)) * 11 + (rng() + rng() - 1) * 7.5;
        const v = at(az, clamp(tiltEl, 8, 56), 244 + rng() * 14);
        dPos[i * 3] = v.x; dPos[i * 3 + 1] = v.y; dPos[i * 3 + 2] = v.z;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      const dPts = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xffeeda, size: 1.45, map: TEX_DOT, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      dPts.renderOrder = -7;
      this.worldGroup.add(dPts);
      this._buildPinpointSun(265, 38, 0xfff8e6, { strength: 0.76, zodiacal: true });
    } else if (p === 'asteroidBeltSky') {
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(0x6c6a66, { roughness: 0.9, metalness: 0.05 }));
        m.position.copy(at(-70 + i * 17, 18 + (i % 3) * 12, 220 + i * 6));
        m.scale.set(2 + (i % 3), 1.4 + (i % 2), 1.8);
        this.worldGroup.add(m);
        this.skyAnims.push({ obj: m, spinY: 0.2 + i * 0.03, spinZ: 0.1 });
      }
    } else if (p === 'cometIonSky') {
      for (const k of ['ion', 'dust']) {
        const tail = buildCometTail(k, 1200);
        tail.position.set(-30, 6, -40);
        tail.rotation.set(-0.5, 0.9, 0);
        tail.scale.setScalar(5);
        tail.material.uniforms.uScale.value *= 2.5;
        this.worldGroup.add(tail);
      }
    } else if (p === 'venusClouds') {
      this.lightningT = 2;
    }
    if (this.bodyId === 'sun') this._buildProminences();
    if (this.bodyId === 'jupiter') {
      // Volcanic Io and cracked icy Europa loom in the glowing amber sky.
      this._skyPlanet('io', at(-12, 8, 250), 20, { atmo: 0xffd070, spin: 0.03, frontLit: true });
      this._skyPlanet('europa', at(18, 7, 260), 16, { atmo: 0xcfe6ff, spin: 0.02, frontLit: true });
      this.lightningT = 3;
    }
    if (this.bodyId === 'neptune') this._skyPlanet('triton', at(34, 28, 240), 10);
    if (this.bodyId === 'uranus') this._skyPlanet('titania', at(-38, 24, 240), 8);
  },

  _buildAurora(alphaK = 0.9) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uAlpha: { value: alphaK } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uAlpha; varying vec2 vUv;
        float h1(float x){ return fract(sin(x * 127.1) * 43758.5); }
        float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        void main() {
          float x = vUv.x * 40.0;
          float rays = n1(x * 3.0 + uTime * 0.6) * 0.6 + n1(x * 9.0 - uTime * 1.1) * 0.4;
          float base = smoothstep(0.0, 0.12, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.6);
          float band = 0.55 + 0.45 * sin(vUv.x * 18.0 + uTime * 0.4 + n1(x * 0.5) * 3.0);
          vec3 green = vec3(0.25, 1.4, 0.55), violet = vec3(0.7, 0.3, 1.2);
          vec3 col = mix(green, violet, smoothstep(0.35, 0.95, vUv.y));
          float a = base * rays * band * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(col * a * uAlpha, a);
        }`
    });
    this.auroraMats = this.auroraMats || [];
    this.auroraMats.push({ mat, baseAlpha: alphaK });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(1, 1, 96, 1);
      const P = g.attributes.position;
      const R = 200 + i * 18, arc = 1.6, h = 70 + i * 10;
      for (let k = 0; k < P.count; k++) {
        const u = P.getX(k) + 0.5, v = P.getY(k) + 0.5;
        const a = -Math.PI / 2 + (u - 0.5) * arc + i * 0.25;
        const wav = Math.sin(u * 9 + i) * 10;
        P.setXYZ(k, Math.cos(a) * (R + wav), 34 + i * 12 + v * h, Math.sin(a) * (R + wav));
      }
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.renderOrder = -4;
      this.worldGroup.add(m);
    }
  },

  _buildProminences() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        float h1(float x){ return fract(sin(x * 91.3) * 43758.5); }
        float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float core = pow(abs(dot(normalize(vN), V)), 1.2);
          float flow = n1(vUv.x * 30.0 - uTime * 2.0) * 0.6 + n1(vUv.x * 80.0 + uTime) * 0.4;
          float a = core * (0.45 + 0.55 * flow);
          vec3 col = mix(vec3(2.4, 0.55, 0.08), vec3(3.0, 2.0, 0.8), flow * core);
          gl_FragColor = vec4(col * a, a);
        }`
    });
    const specs = [[-35, 150, 34, 4.5], [20, 175, 48, 6], [55, 140, 26, 3.5], [-70, 160, 40, 5]];
    for (const [az, dist, r, tube] of specs) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64, Math.PI), mat);
      const a = THREE.MathUtils.degToRad(az);
      m.position.set(Math.sin(a) * dist, -16, -Math.cos(a) * dist);
      m.rotation.y = -a + Math.PI / 2;
      m.renderOrder = -3;
      this.worldGroup.add(m);
      this.skyAnims.push({ obj: m, wave: az * 0.1 });
    }
    const c = makeCoronaSprite(320, 0xffa040, 0.6);
    c.position.set(0, 230, -60);
    this.worldGroup.add(c);
  },

  _buildPinpointSun(dist = 265, size = 32, tintHex = 0xfff6ea, { strength = 1.1, zodiacal = false } = {}) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTint: { value: new THREE.Color(tintHex) }, uStr: { value: strength } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv - 0.5;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
          mv.xy += position.xy * sc;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uTint; uniform float uStr;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float core = exp(-r * r * 620.0) * 2.6 + exp(-r * 16.0) * 0.95;
          float halo = exp(-r * 4.8) * 0.34;
          float spikeH = exp(-abs(p.y) * 58.0) * exp(-abs(p.x) * 4.2) * 0.85;
          float spikeV = exp(-abs(p.x) * 58.0) * exp(-abs(p.y) * 4.2) * 0.85;
          vec2 dp = vec2(p.x + p.y, p.x - p.y) * 0.7071;
          float spikeD = (exp(-abs(dp.y) * 72.0) * exp(-abs(dp.x) * 7.5) + exp(-abs(dp.x) * 72.0) * exp(-abs(dp.y) * 7.5)) * 0.32;
          float edge = smoothstep(1.0, 0.72, r);
          vec3 coolHalo = vec3(0.72, 0.86, 1.0);
          vec3 col = (vec3(1.0) * core + uTint * (spikeH + spikeV + spikeD) + mix(uTint, coolHalo, 0.55) * halo) * edge * uStr;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const sunPt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    sunPt.scale.setScalar(size);
    sunPt.position.copy(this.sunDir).multiplyScalar(dist);
    sunPt.renderOrder = -5;
    sunPt.frustumCulled = false;
    this.worldGroup.add(sunPt);

    if (zodiacal) {
      const zMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv;
          void main(){
            vec2 p = vUv * 2.0;
            float along = exp(-p.x * p.x * 3.8);
            float width = mix(0.28, 0.09, clamp(abs(p.x), 0.0, 1.0));
            float py = p.y / width;
            float across = exp(-py * py);
            float fade = smoothstep(1.0, 0.55, abs(p.x)) * smoothstep(1.0, 0.4, abs(p.y));
            float g = along * across * fade * 0.26;
            vec3 col = mix(vec3(0.46, 0.68, 0.98), vec3(0.84, 0.92, 1.0), exp(-length(p) * 3.0)) * g;
            gl_FragColor = vec4(col, 1.0);
          }`
      });
      const zPlane = new THREE.Mesh(new THREE.PlaneGeometry(190, 48), zMat);
      zPlane.position.copy(this.sunDir).multiplyScalar(dist + 4);
      zPlane.lookAt(0, 0, 0);
      zPlane.rotateZ(-0.26);
      zPlane.renderOrder = -7;
      this.worldGroup.add(zPlane);
    }
  },

  _buildMilkyWayBand() {
    // Rich luminous Milky Way starlight glow dome + dense galactic-plane star belt (strictly past r=220, inside r=280 sky dome)
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vD;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += n2(p) * a; p *= 2.07; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vD);
          float horiz = smoothstep(-0.02, 0.14, d.y);
          if (horiz <= 0.001) discard;
          // Tilted galactic plane arching gracefully over the forward sky
          vec3 gN = normalize(vec3(0.46, 0.72, 0.52));
          vec3 gU = normalize(cross(vec3(0.0, 1.0, 0.0), gN));
          vec3 gV = cross(gN, gU);
          float b = dot(d, gN);
          float l = atan(dot(d, gV), dot(d, gU));
          vec2 uv = vec2(l * 2.6, b * 7.5);
          float cloud = fbm(uv + vec2(1.7, 3.1));
          float detail = fbm(uv * 2.4 - vec2(4.2, 1.3));
          float br = b / 0.055, bb = b / 0.19, bc = b / 0.085, bl = (l + 1.1) / 1.2;
          float rift = smoothstep(0.36, 0.68, fbm(vec2(l * 4.2, b * 14.0) + 7.4)) * exp(-br * br);
          float band = exp(-bb * bb) * (0.45 + 0.55 * cloud);
          float core = exp(-bc * bc) * (0.35 + 0.65 * detail) * (1.0 - rift * 0.62);
          float bulge = 0.72 + 0.42 * exp(-bl * bl);
          vec3 outerC = vec3(0.38, 0.48, 0.78);
          vec3 warmC = vec3(0.84, 0.74, 0.88);
          vec3 coreC = vec3(0.95, 0.88, 0.96);
          vec3 col = mix(outerC, warmC, smoothstep(0.25, 0.75, cloud)) * band * 0.24
                   + coreC * core * 0.22;
          gl_FragColor = vec4(col * bulge * horiz, 1.0);
        }`
    });
    const mwDome = new THREE.Mesh(new THREE.SphereGeometry(262, 36, 20), mat);
    mwDome.renderOrder = -8;
    this.worldGroup.add(mwDome);

    const rng = makeRng(this.bodyId.charCodeAt(0) * 173 + 29);
    const gN = new THREE.Vector3(0.46, 0.72, 0.52).normalize();
    const gU = new THREE.Vector3(0, 1, 0).cross(gN).normalize();
    const gV = new THREE.Vector3().crossVectors(gN, gU);
    const n = 720;
    const pos = new Float32Array(n * 3);
    const p = new THREE.Vector3();
    let w = 0;
    for (let i = 0; i < n * 2 && w < n; i++) {
      const l = rng() * Math.PI * 2;
      const spread = (rng() + rng() + rng() - 1.5) * 0.24;
      const cl = Math.cos(l), sl = Math.sin(l), cb = Math.cos(spread), sb = Math.sin(spread);
      p.set(0, 0, 0).addScaledVector(gU, cl * cb).addScaledVector(gV, sl * cb).addScaledVector(gN, sb);
      if (p.y < 0.03) continue;
      pos[w * 3] = p.x * 252;
      pos[w * 3 + 1] = p.y * 252;
      pos[w * 3 + 2] = p.z * 252;
      w++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos.subarray(0, w * 3), 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf4efff, size: 1.35, map: TEX_DOT, transparent: true, opacity: 0.78, depthWrite: false, fog: false }));
    pts.renderOrder = -8;
    this.worldGroup.add(pts);
  },

  // Lens-flare occlusion: march toward the sun over the heightfield, so the
  // sun winks out behind Olympus Mons and crater rims.
  sunVisibility(p, d) {
    if (this.spec.mode === 'clouddeck') return 1;
    let vis = 1;
    for (let i = 1; i <= 28; i++) {
      const s = i * i * 0.25;
      const x = p.x + d.x * s, y = p.y + d.y * s, z = p.z + d.z * s;
      if (Math.abs(x) > 160 || Math.abs(z) > 160) break;
      const h = this.getHeight(x, z) - y;
      if (h > 0) return 0;
      vis = Math.min(vis, clamp(-h / 1.5, 0, 1) * 0.5 + 0.5);
    }
    return vis;
  },

  // ============================================================================
  // v6.0 Dynamic Surface Day / Sunset / Night Sky + Martian Blue Sunsets
  // & Lightweight Per-World Atmospheric Weather Particles
  // ============================================================================
  _buildWeather() {
    this.alienWeather = null;
    const cfg = ALIEN_WEATHER_CFG[this.bodyId];
    if (!cfg) {
      if (typeof _origBuildWeatherV5 === 'function') _origBuildWeatherV5.call(this);
      return;
    }
    this.weatherPts = null;
    const rng = makeRng((this.bodyId.charCodeAt(0) * 131) + (this.bodyId.charCodeAt(1) || 7) * 53);
    const n = cfg.count;
    const boxW = 56, boxH = 18;
    const pos = new Float32Array(n * 3);
    const seeds = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rng() - 0.5) * boxW;
      pos[i * 3 + 1] = 0.4 + rng() * boxH;
      pos[i * 3 + 2] = (rng() - 0.5) * boxW;
      seeds[i * 2] = rng();
      seeds[i * 2 + 1] = 0.65 + rng() * 0.75;
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.Float32BufferAttribute(pos, 3);
    geo.setAttribute('position', posAttr);
    const mat = new THREE.PointsMaterial({
      color: cfg.color,
      size: cfg.size,
      map: TEX_DOT,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.worldGroup.add(pts);
    this.alienWeather = {
      pts, mat, posAttr, seeds,
      kind: cfg.kind, count: n,
      baseOp: cfg.opacity,
      baseCol: new THREE.Color(cfg.color),
      nightCol: cfg.kind === 'earth_motes' ? new THREE.Color(0xd8ff6b) : new THREE.Color(cfg.color).multiplyScalar(0.82),
      boxW, boxH
    };
  },

  _captureDaySkyState() {
    if (this._daySnap) return this._daySnap;
    const b = this._skyBase || SURFACE_VISTA[this.bodyId] || SURFACE_VISTA.moon;
    const isBrightDay = ['earth', 'mars', 'venus', 'titan'].includes(this.bodyId);
    const dayHeadlamp = this.astronaut ? (this.astronaut._headlamp ?? 0.25) : 0.25;
    this._daySnap = {
      sunDir: vistaSunDir(b),
      lightDir: vistaSunDir(b),
      skyTop: new THREE.Color(b.skyTop ?? this.spec.skyTop),
      skyMid: new THREE.Color(b.skyMid ?? this.spec.skyMid),
      skyHoriz: new THREE.Color(b.skyHoriz ?? this.spec.skyHoriz),
      fogColor: new THREE.Color(b.fogColor ?? this.spec.fogColor),
      sunCol: new THREE.Color(b.sunCol),
      glowCol: new THREE.Color(b.glowCol),
      sunLightCol: this.sunL.color.clone(),
      hemiSky: this.hemi.color.clone(),
      hemiGround: this.hemi.groundColor.clone(),
      sunIntensity: this.sunL.intensity,
      hemiIntensity: this.hemi.intensity,
      glow: b.glow,
      flare: b.flare,
      blueSunset: 0,
      night: 0,
      starOp: this._dayStarOp ?? 0,
      horizonShade: 1.0,
      brightDay: isBrightDay ? 1.0 : 0.0,
      headlamp: dayHeadlamp,
      auroraMul: 1.0
    };
    if (!this._skyCurrent) this._skyCurrent = this._cloneSkyState(this._daySnap);
    return this._daySnap;
  },

  _cloneSkyState(s) {
    return {
      sunDir: s.sunDir.clone(),
      lightDir: s.lightDir.clone(),
      skyTop: s.skyTop.clone(),
      skyMid: s.skyMid.clone(),
      skyHoriz: s.skyHoriz.clone(),
      fogColor: s.fogColor.clone(),
      sunCol: s.sunCol.clone(),
      glowCol: s.glowCol.clone(),
      sunLightCol: s.sunLightCol.clone(),
      hemiSky: s.hemiSky.clone(),
      hemiGround: s.hemiGround.clone(),
      sunIntensity: s.sunIntensity,
      hemiIntensity: s.hemiIntensity,
      glow: s.glow,
      flare: s.flare,
      blueSunset: s.blueSunset,
      night: s.night,
      starOp: s.starOp,
      horizonShade: s.horizonShade,
      brightDay: s.brightDay,
      headlamp: s.headlamp,
      auroraMul: s.auroraMul
    };
  },

  _getSkyTimePreset(mode) {
    const day = this._captureDaySkyState();
    if (mode === 'day') return this._cloneSkyState(day);
    const id = this.bodyId;
    const b = this._skyBase || SURFACE_VISTA[id] || SURFACE_VISTA.moon;

    if (mode === 'sunset') {
      if (id === 'mars') {
        const sd = vistaDirFromAngles(18, 5.2);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x281722),
          skyMid: new THREE.Color(0x6e352e),
          skyHoriz: new THREE.Color(0xbd6246),
          fogColor: new THREE.Color(0x944d3d),
          sunCol: new THREE.Color(0xebf9ff),
          glowCol: new THREE.Color(0x66bcff),
          sunLightCol: new THREE.Color(0xffb58a),
          hemiSky: new THREE.Color(0x7ca6d4),
          hemiGround: new THREE.Color(0x6b3222),
          sunIntensity: 1.95, hemiIntensity: 1.28,
          glow: 1.35, flare: 0.55, blueSunset: 1.0, night: 0.0,
          starOp: 0.36, horizonShade: 0.78, brightDay: 0.58, headlamp: 0.48, auroraMul: 1.0
        };
      }
      if (id === 'earth') {
        const sd = vistaDirFromAngles(24, 5.6);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x14204a),
          skyMid: new THREE.Color(0x883b5d),
          skyHoriz: new THREE.Color(0xff7d3c),
          fogColor: new THREE.Color(0xc9664c),
          sunCol: new THREE.Color(0xffd288),
          glowCol: new THREE.Color(0xff6b38),
          sunLightCol: new THREE.Color(0xffa95e),
          hemiSky: new THREE.Color(0xd87e6c),
          hemiGround: new THREE.Color(0x32473c),
          sunIntensity: 2.15, hemiIntensity: 1.38,
          glow: 1.35, flare: 0.65, blueSunset: 0.0, night: 0.0,
          starOp: 0.34, horizonShade: 0.80, brightDay: 0.62, headlamp: 0.42, auroraMul: 1.15
        };
      }
      if (id === 'titan') {
        const sd = vistaDirFromAngles(18, 6.0);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x3b1708),
          skyMid: new THREE.Color(0x913b10),
          skyHoriz: new THREE.Color(0xe86f1e),
          fogColor: new THREE.Color(0xa64a18),
          sunCol: new THREE.Color(0xffc066),
          glowCol: new THREE.Color(0xff7b24),
          sunLightCol: new THREE.Color(0xff9c48),
          hemiSky: new THREE.Color(0xd46d2c),
          hemiGround: new THREE.Color(0x522a14),
          sunIntensity: 1.85, hemiIntensity: 1.32,
          glow: 1.25, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.14, horizonShade: 0.78, brightDay: 0.54, headlamp: 0.58, auroraMul: 1.0
        };
      }
      if (id === 'venus') {
        const sd = vistaDirFromAngles(-16, 6.5);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x421c08),
          skyMid: new THREE.Color(0x9e4914),
          skyHoriz: new THREE.Color(0xed8528),
          fogColor: new THREE.Color(0xb8581c),
          sunCol: new THREE.Color(0xffcb78),
          glowCol: new THREE.Color(0xff8a2c),
          sunLightCol: new THREE.Color(0xffa84c),
          hemiSky: new THREE.Color(0xd97d32),
          hemiGround: new THREE.Color(0x542c16),
          sunIntensity: 1.85, hemiIntensity: 1.32,
          glow: 1.25, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.08, horizonShade: 0.78, brightDay: 0.55, headlamp: 0.56, auroraMul: 1.0
        };
      }
      if (id === 'sun') {
        const sd = vistaDirFromAngles(0, 28);
        return {
          sunDir: sd, lightDir: sd.clone(),
          skyTop: new THREE.Color(0x4a1204),
          skyMid: new THREE.Color(0xb8380a),
          skyHoriz: new THREE.Color(0xff7e26),
          fogColor: new THREE.Color(0xc44812),
          sunCol: new THREE.Color(0xffc966),
          glowCol: new THREE.Color(0xff6b1c),
          sunLightCol: new THREE.Color(0xffa850),
          hemiSky: new THREE.Color(0xff8e42),
          hemiGround: new THREE.Color(0x662208),
          sunIntensity: 2.0, hemiIntensity: 1.45,
          glow: 1.35, flare: 0.0, blueSunset: 0.0, night: 0.0,
          starOp: 0.0, horizonShade: 0.85, brightDay: 0.65, headlamp: 0.15, auroraMul: 1.0
        };
      }
      // Other solid/airless & giant worlds: rich low-angle dramatic long-shadow twilight
      const az = clamp((b.az || 25) * 0.65, -34, 34);
      const sd = vistaDirFromAngles(az, 5.5);
      const isGiant = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id);
      return {
        sunDir: sd, lightDir: sd.clone(),
        skyTop: day.skyTop.clone().multiplyScalar(isGiant ? 0.42 : 0.65).lerp(new THREE.Color(0x0b1024), 0.45),
        skyMid: day.skyMid.clone().multiplyScalar(isGiant ? 0.55 : 0.72).lerp(new THREE.Color(0x4b2b4a), 0.38),
        skyHoriz: day.skyHoriz.clone().lerp(new THREE.Color(0xd97a54), isGiant ? 0.45 : 0.34),
        fogColor: day.fogColor.clone().lerp(new THREE.Color(0x7c4648), 0.42),
        sunCol: new THREE.Color(0xffe0b2),
        glowCol: new THREE.Color(0xffab66),
        sunLightCol: new THREE.Color(0xffd29e),
        hemiSky: day.hemiSky.clone().lerp(new THREE.Color(0xc47e78), 0.42),
        hemiGround: day.hemiGround.clone().multiplyScalar(0.76),
        sunIntensity: 1.95, hemiIntensity: 1.15,
        glow: Math.max(b.glow || 0.3, 0.72), flare: Math.min(b.flare || 0.6, 0.68),
        blueSunset: 0.0, night: 0.0,
        starOp: isGiant ? 0.64 : 0.92, horizonShade: 0.76, brightDay: 0.32, headlamp: 0.68, auroraMul: 1.1
      };
    }

    // 'night': Deep starry sky with lifted cool moonlight/ring-shine bounce (hemi >= 0.42) & bright EVA headlamps!
    const sunSetDir = vistaDirFromAngles((b.az || 24), -14);
    const moonKeyDir = vistaDirFromAngles((b.az || 24) + 148, 38);
    const hazyNight = id === 'titan' || id === 'venus';
    const isMars = id === 'mars';
    const isSun = id === 'sun';
    const moonKeyCol = isSun ? new THREE.Color(0xff8c42)
      : hazyNight ? new THREE.Color(0xd49d68)
      : isMars ? new THREE.Color(0x8db2eb)
      : new THREE.Color(0x9ac2ff);
    const hemiSkyCol = isSun ? new THREE.Color(0xb84c20)
      : hazyNight ? new THREE.Color(0x6e5444)
      : isMars ? new THREE.Color(0x52658f)
      : new THREE.Color(0x5b7fb8);
    const hemiGndCol = isSun ? new THREE.Color(0x4a1d10)
      : hazyNight ? new THREE.Color(0x3a281e)
      : isMars ? new THREE.Color(0x36262c)
      : new THREE.Color(0x283552);
    return {
      sunDir: isSun ? vistaDirFromAngles(0, 14) : sunSetDir,
      lightDir: isSun ? vistaDirFromAngles(0, 32) : moonKeyDir,
      skyTop: new THREE.Color(isSun ? 0x1c0704 : hazyNight ? 0x160d0a : 0x030714),
      skyMid: new THREE.Color(isSun ? 0x451208 : hazyNight ? 0x291810 : 0x08132b),
      skyHoriz: new THREE.Color(isSun ? 0x7c2610 : hazyNight ? 0x422618 : 0x16274a),
      fogColor: new THREE.Color(isSun ? 0x5c1c0e : hazyNight ? 0x321e14 : 0x122140),
      sunCol: moonKeyCol.clone(),
      glowCol: new THREE.Color(isSun ? 0xff6a24 : 0x3c5f9e),
      sunLightCol: moonKeyCol,
      hemiSky: hemiSkyCol,
      hemiGround: hemiGndCol,
      sunIntensity: isSun ? 1.1 : 0.72,
      hemiIntensity: Math.max(0.84, 0.42), // strictly >= 0.42 so terrain never turns pitch-black
      glow: isSun ? 0.65 : 0.14,
      flare: 0.0,
      blueSunset: 0.0,
      night: 1.0,
      starOp: isSun ? 0.0 : hazyNight ? 0.34 : 0.96,
      horizonShade: 0.40,
      brightDay: 0.18,
      headlamp: isSun ? 0.45 : 1.38,
      auroraMul: 1.35
    };
  },

  _gatherSkySyncedMats() {
    if (this._skySyncedMats) return this._skySyncedMats;
    const list = [];
    this.worldGroup.traverse(o => {
      const m = o.material;
      if (!m || !m.uniforms || m === this.skyMat || m === this.horizonMat || m === this.seaMat) return;
      const u = m.uniforms;
      if (u.uFogColor || u.uSunCol || u.uGlowCol || u.uSkyHoriz) list.push(m);
    });
    this._skySyncedMats = list;
    return list;
  },

  _applySkyState(s) {
    this.sunDir.copy(s.sunDir).normalize();
    if (this.skySun?.value) this.skySun.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0);
    GLOBAL_LIGHT_DIR.value.copy(s.lightDir).normalize();
    GLOBAL_SKY_COL.value.copy(s.hemiSky);
    GLOBAL_GROUND_COL.value.copy(s.hemiGround);

    this.sunL.position.copy(s.lightDir).normalize().multiplyScalar(100);
    this.sunL.color.copy(s.sunLightCol);
    this.sunL.intensity = s.sunIntensity;
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiIntensity;

    if (this.scene.background && this.scene.background.isColor) this.scene.background.copy(s.skyTop);
    if (this.scene.fog && this.scene.fog.color) this.scene.fog.color.copy(s.fogColor);

    if (this.skyMat?.uniforms) {
      const u = this.skyMat.uniforms;
      u.uTop.value.copy(s.skyTop);
      u.uMid.value.copy(s.skyMid);
      u.uHoriz.value.copy(s.skyHoriz);
      u.uSunDir.value.copy(this.sunDir);
      u.uSunCol.value.copy(s.sunCol);
      u.uGlowCol.value.copy(s.glowCol);
      u.uGlow.value = s.glow;
      if (u.uBlueSunset) u.uBlueSunset.value = s.blueSunset;
      if (u.uNight) u.uNight.value = s.night;
    }
    if (this.horizonMat?.uniforms) {
      const hu = this.horizonMat.uniforms;
      hu.uFog.value.copy(s.skyHoriz);
      hu.uGlow.value.copy(s.glowCol);
      hu.uGlowK.value = s.glow;
      if (hu.uShade) hu.uShade.value = s.horizonShade;
    }
    if (this.seaMat?.uniforms?.uFog) this.seaMat.uniforms.uFog.value.copy(s.skyHoriz);
    if (this.skyStars?.material) {
      this.skyStars.material.opacity = s.starOp;
      this.skyStars.visible = s.starOp > 0.01;
    }
    if (this.vista) this.vista.flare = s.flare;
    if (this.astronaut?.setHeadlamp) this.astronaut.setHeadlamp(s.headlamp);
    if (this.auroraMats?.length) {
      for (const a of this.auroraMats) a.mat.uniforms.uAlpha.value = a.baseAlpha * s.auroraMul;
    }

    // Keep terrain, outer horizon skirt, and instanced boulders coherently lit & fogged!
    const mats = this._gatherSkySyncedMats();
    for (const m of mats) {
      const u = m.uniforms;
      if (u.uFogColor?.value?.isColor) u.uFogColor.value.copy(s.fogColor);
      if (u.uSunCol?.value?.isColor) u.uSunCol.value.copy(s.sunLightCol).multiplyScalar(s.night > 0.5 ? 0.72 : 1.0);
      if (u.uGlowCol?.value?.isColor) u.uGlowCol.value.copy(s.glowCol);
      if (u.uSkyHoriz?.value?.isColor) u.uSkyHoriz.value.copy(s.skyHoriz);
      if (u.uBrightDay) u.uBrightDay.value = s.brightDay;
    }
  },

  setSkyTime(mode = 'day', opts = {}) {
    if (!this.active) return this.skyTimeMode || 'day';
    const valid = (mode === 'day' || mode === 'sunset' || mode === 'night') ? mode : 'day';
    this.skyTimeMode = valid;
    const from = this._skyCurrent ? this._cloneSkyState(this._skyCurrent) : this._cloneSkyState(this._captureDaySkyState());
    const to = this._getSkyTimePreset(valid);
    if (opts && opts.instant) {
      this._skyTransition = null;
      this._skyCurrent = to;
      this._applySkyState(to);
    } else {
      this._skyTransition = { from, to, t: 0, dur: opts?.dur || 0.85 };
    }
    this._syncSkyTimeBtn?.();
    return valid;
  },

  cycleSkyTime() {
    if (!this.active) return this.skyTimeMode || 'day';
    const order = ['day', 'sunset', 'night'];
    const cur = order.indexOf(this.skyTimeMode || 'day');
    const next = order[(cur + 1) % order.length];
    this.setSkyTime(next);
    audio?.tick?.();
    if (typeof showBanner === 'function') {
      const msg = next === 'sunset'
        ? (this.bodyId === 'mars'
          ? '🌇 <b>Martian Blue Sunset</b> · Fine red dust Mie-scatters blue light around the low Sun'
          : this.bodyId === 'titan'
            ? '🌇 <b>Titan Amber Twilight</b> · Low Sun filtering through dense hydrocarbon haze'
            : '🌇 <b>Golden Twilight</b> · Low-angle grazing sunlight &amp; long dramatic shadows')
        : next === 'night'
          ? '☾ <b>Starlit Night</b> · EVA twin headlamps active'
          : '☀ <b>Planetary Daylight</b>';
      showBanner(msg, 2.4);
    }
    return next;
  },

  _stepSkyTransition(dt) {
    const tr = this._skyTransition;
    if (!tr) return;
    tr.t = Math.min(tr.dur, tr.t + dt);
    const u = tr.t / tr.dur;
    const k = u * u * (3 - 2 * u);
    const a = tr.from, b = tr.to;
    const cur = this._skyCurrent || (this._skyCurrent = this._cloneSkyState(a));
    cur.sunDir.copy(a.sunDir).lerp(b.sunDir, k).normalize();
    cur.lightDir.copy(a.lightDir).lerp(b.lightDir, k).normalize();
    cur.skyTop.copy(a.skyTop).lerp(b.skyTop, k);
    cur.skyMid.copy(a.skyMid).lerp(b.skyMid, k);
    cur.skyHoriz.copy(a.skyHoriz).lerp(b.skyHoriz, k);
    cur.fogColor.copy(a.fogColor).lerp(b.fogColor, k);
    cur.sunCol.copy(a.sunCol).lerp(b.sunCol, k);
    cur.glowCol.copy(a.glowCol).lerp(b.glowCol, k);
    cur.sunLightCol.copy(a.sunLightCol).lerp(b.sunLightCol, k);
    cur.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, k);
    cur.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, k);
    cur.sunIntensity = lerp(a.sunIntensity, b.sunIntensity, k);
    cur.hemiIntensity = lerp(a.hemiIntensity, b.hemiIntensity, k);
    cur.glow = lerp(a.glow, b.glow, k);
    cur.flare = lerp(a.flare, b.flare, k);
    cur.blueSunset = lerp(a.blueSunset, b.blueSunset, k);
    cur.night = lerp(a.night, b.night, k);
    cur.starOp = lerp(a.starOp, b.starOp, k);
    cur.horizonShade = lerp(a.horizonShade, b.horizonShade, k);
    cur.brightDay = lerp(a.brightDay, b.brightDay, k);
    cur.headlamp = lerp(a.headlamp, b.headlamp, k);
    cur.auroraMul = lerp(a.auroraMul, b.auroraMul, k);
    this._applySkyState(cur);
    if (u >= 1) this._skyTransition = null;
  },

  _updateAlienWeather(dt, t) {
    const w = this.alienWeather;
    if (!w) return;
    const arr = w.posAttr.array;
    const seeds = w.seeds;
    const n = w.count;
    const halfW = w.boxW * 0.5;
    const cx = this.pos?.x || 0;
    const cz = this.pos?.z || 0;
    const baseY = (this.pos?.y || 0) - 2.0;
    const maxY = baseY + w.boxH;

    const wrap = (v, c) => {
      let d = v - c;
      if (d > halfW || d < -halfW) d = ((((d + halfW) % w.boxW) + w.boxW) % w.boxW) - halfW;
      return c + d;
    };

    if (w.kind === 'mars_dust') {
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + (3.4 * sp + Math.sin(t * 0.55 + ph) * 1.1) * dt, cx);
        let y = arr[i * 3 + 1] + Math.sin(t * 1.35 + ph) * 0.48 * dt;
        const z = wrap(arr[i * 3 + 2] + (1.3 * sp + Math.cos(t * 0.45 + ph) * 0.6) * dt, cz);
        if (y < baseY + 0.3) y = maxY - 0.5; else if (y > maxY) y = baseY + 0.6;
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'titan_rain') {
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + (0.72 + Math.sin(t * 0.5 + ph) * 0.25) * dt, cx);
        let y = arr[i * 3 + 1] - (2.1 + sp * 1.1) * dt;
        const z = wrap(arr[i * 3 + 2] + 0.32 * dt, cz);
        if (y < baseY || y > maxY + 2) y = maxY - (seeds[i * 2] * 2.0);
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'ice_snow') {
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + Math.sin(t * 1.05 + ph) * 0.68 * sp * dt, cx);
        let y = arr[i * 3 + 1] - (0.72 + sp * 0.42) * dt;
        const z = wrap(arr[i * 3 + 2] + Math.cos(t * 0.88 + ph) * 0.68 * sp * dt, cz);
        if (y < baseY || y > maxY + 2) y = maxY - (seeds[i * 2] * 2.0);
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    } else if (w.kind === 'earth_motes') {
      const nightK = this._skyCurrent ? this._skyCurrent.night : (this.skyTimeMode === 'night' ? 1 : 0);
      w.mat.color.copy(w.baseCol).lerp(w.nightCol, nightK);
      w.mat.opacity = w.baseOp * (nightK > 0.3 ? (0.78 + 0.28 * Math.sin(t * 3.1)) : 0.85);
      for (let i = 0; i < n; i++) {
        const ph = seeds[i * 2] * 6.283;
        const sp = seeds[i * 2 + 1];
        const x = wrap(arr[i * 3] + (0.52 * sp + Math.sin(t * 0.9 + ph) * 0.45) * dt, cx);
        let y = arr[i * 3 + 1] + Math.sin(t * 1.4 + ph * 1.7) * 0.36 * dt;
        const z = wrap(arr[i * 3 + 2] + Math.cos(t * 0.8 + ph) * 0.42 * dt, cz);
        if (y < baseY + 0.5) y = maxY - 1.0; else if (y > maxY) y = baseY + 0.8;
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
    }
    w.posAttr.needsUpdate = true;
  },

  updateVista(dt, t) {
    return this._updateSky(dt, t);
  },

  // Per-frame sky motion: Phobos transit, lightning, sky-time blend & alien weather.
  _updateSky(dt, t) {
    if (this.phobos) {
      // Phobos rises in the west and crosses the sky in under five hours: here every ~50 s.
      const ph = this.phobos;
      ph.t = (ph.t + dt / 50) % 1;
      const a = -1.4 + ph.t * 2.8;
      ph.mesh.position.set(Math.sin(a) * 200, 12 + Math.cos(a) * 32, -200 + Math.abs(Math.sin(a)) * 60);
      ph.mesh.rotation.y += dt * 0.2;
    }
    if (this.lightningT !== undefined && this.skyMat) {
      this.lightningT -= dt;
      let f = 0;
      if (this.lightningT < 0) { this.lightningT = 2.5 + Math.random() * 5; this.flashT = 0.35; }
      if (this.flashT > 0) { this.flashT -= dt; f = Math.max(0, this.flashT / 0.35) * (Math.random() < 0.5 ? 1 : 0.3); }
      this.skyMat.uniforms.uFlash.value = f;
      if (this.seaMat) this.seaMat.uniforms.uFlash.value = f;
    }
    this._stepSkyTransition(dt);
    this._updateAlienWeather(dt, t);
  },

  // Bake sun shadows (heightfield ray march) and cavity AO into a per-vertex
  // shade so landmarks cast long dramatic shadows across the plains.
  _bakeTerrainLight(geo, size, segs) {
    const pos = geo.attributes.position;
    const n = segs + 1;
    const H = new Float32Array(n * n);
    for (let i = 0; i < pos.count; i++) H[i] = pos.getY(i);
    const cell = size / segs;
    const sample = (x, z) => {
      const fx = clamp((x + size / 2) / cell, 0, segs - 0.001), fz = clamp((z + size / 2) / cell, 0, segs - 0.001);
      const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
      const a = H[iz * n + ix], b = H[iz * n + ix + 1], c = H[(iz + 1) * n + ix], d = H[(iz + 1) * n + ix + 1];
      return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
    };
    const L = this.sunDir;
    const hl = Math.hypot(L.x, L.z) || 1;
    const sx = L.x / hl, sz = L.z / hl, slope = L.y / hl;
    const shade = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = H[i], z = pos.getZ(i);
      let lit = 1, dist = 1.2;
      if (Math.abs(x) < 140 && Math.abs(z) < 140) {
        for (let s = 0; s < 22 && lit > 0.02; s++) {
          const hh = sample(x + sx * dist, z + sz * dist) - (y + slope * dist + 0.25);
          if (hh > 0) lit = Math.min(lit, clamp(1 - hh / (0.6 + dist * 0.06), 0, 1));
          dist *= 1.22;
        }
      }
      const avg = (sample(x + 3, z) + sample(x - 3, z) + sample(x, z + 3) + sample(x, z - 3)) * 0.25;
      const ao = clamp(1 - (avg - y) * 0.095, 0.68, 1.08);
      shade[i] = lit * 0.65 + 0.35;
      shade[i] = shade[i] * ao;
    }
    geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  }
});
