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

Object.assign(PlanetSurfaceWorld.prototype, {
  _applyVista() {
    const v = SURFACE_VISTA[this.bodyId] || SURFACE_VISTA.moon;
    this.vista = v;
    const o = {};
    for (const k of ['skyTop', 'skyMid', 'skyHoriz', 'fogColor', 'fogNear', 'fogFar']) if (v[k] !== undefined) o[k] = v[k];
    this.spec = Object.assign({}, this.spec, o); // never mutate SURFACE_SPECS
    this.sunDir = vistaSunDir(v);
    GLOBAL_LIGHT_DIR.value.copy(this.sunDir);
    this.skySun = { value: new THREE.Vector4(this.sunDir.x, this.sunDir.y, this.sunDir.z, 0) };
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
        uClouds: { value: v.clouds || 0 }, uFlash: { value: 0 }, uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHoriz, uSunDir, uSunCol, uGlowCol;
        uniform float uGlow, uSize, uHaze, uClouds, uFlash, uTime;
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
          col += uGlowCol * (pow(ca, 6.0) * 0.35 + pow(ca, 48.0) * 0.9) * uGlow;
          col = mix(col, uHoriz * 1.08 + uGlowCol * pow(ca, 3.0) * 0.25 * uGlow, exp(-abs(y) * uHaze) * 0.45);
          if (uClouds > 0.0) {
            vec2 uv = d.xz / (0.25 + yy) * 2.2 + vec2(uTime * 0.02, 0.0);
            float c = n2(uv) * 0.55 + n2(uv * 2.3) * 0.3 + n2(uv * 5.1) * 0.15;
            col = mix(col, uHoriz * (0.75 + c * 0.6), smoothstep(0.3, 0.75, c) * 0.55 * smoothstep(-0.05, 0.25, y));
            col += vec3(1.0, 0.9, 0.7) * uFlash * smoothstep(0.45, 0.8, c);
          }
          if (uSize > 0.0) {
            float disc = smoothstep(cos(uSize), cos(uSize * 0.8), ca);
            col = mix(col, uSunCol * 3.2, disc);
          }
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 40, 24), mat);
    dome.renderOrder = -10;
    this.skyMat = mat;
    this.worldGroup.add(dome);

    if (!['venus', 'titan', 'sun', 'earth', 'mars'].includes(this.bodyId)) {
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
      const dimSky = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(this.bodyId);
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xebf4ff, size: 1.5, map: TEX_DOT, transparent: true, opacity: dimSky ? 0.42 : 0.9, depthWrite: false, fog: false }));
      pts.renderOrder = -9;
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
      uniforms: { uLightDir: GLOBAL_LIGHT_DIR, uFog: { value: new THREE.Color(this.spec.skyHoriz) }, uGlow: { value: new THREE.Color(this.vista.glowCol) }, uGlowK: { value: this.vista.glow } },
      vertexShader: `attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){ vC = color; vN = normal; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 uLightDir, uFog, uGlow; uniform float uGlowK; varying vec3 vC; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float d = abs(dot(normalize(vN), uLightDir));
          float toSun = pow(max(dot(-V, uLightDir), 0.0), 5.0);
          vec3 c = vC * (0.58 + d * 0.55);
          c = mix(c, uFog, 0.32 + 0.28 * smoothstep(20.0, -2.0, vW.y));
          c += uGlow * toSun * 0.32 * uGlowK;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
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
          float base = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.6);
          float band = 0.55 + 0.45 * sin(vUv.x * 18.0 + uTime * 0.4 + n1(x * 0.5) * 3.0);
          vec3 green = vec3(0.25, 1.4, 0.55), violet = vec3(0.7, 0.3, 1.2);
          vec3 col = mix(green, violet, smoothstep(0.35, 0.95, vUv.y));
          float a = base * rays * band * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(col * a * uAlpha, a);
        }`
    });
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

  // Per-frame sky motion: Phobos transit, lightning.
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
