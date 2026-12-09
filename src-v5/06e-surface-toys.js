// ============================================================================
// 06e-surface-toys.js — Physical toys on each world:
//   geysers   cryovolcano plumes on Europa, Pluto, Ceres, Eris, the comet and
//             Old Faithful on Earth: erupt on a cycle, ride the updraft.
//   devils    Martian dust devils that wander the plains and fling you up.
//   vents     Venus thermal vents: steady hot-air lift over glowing fissures.
//   probe     Drop-probe on Jupiter, Saturn, Uranus, Neptune and the Sun:
//             launch from anywhere on a deck, it arcs over the nearest rim
//             and dives through 3 real cloud layers with live telemetry.
// Toys report through callbacks.onToy(kind, info); rewards live in 05i.
// ============================================================================
const TOY_SPECS = {
  europa: { geysers: [[24, -4, 1], [12, -22, 0.8], [-14, -4, 0.7]] },
  pluto: { geysers: [[34, -14, 1], [-12, -24, 0.7]] },
  ceres: { geysers: [[24, -4, 1], [10, -6, 0.6]] },
  eris: { geysers: [[12, -22, 1], [20, -6, 0.7]] },
  comet: { geysers: [[10, -22, 1.2], [16, -6, 0.8], [-18, -2, 0.7]] },
  earth: { geysers: [[-16, -4, 0.9]] },
  mars: { devils: 3 },
  venus: { vents: [[2, -22], [-14, -8], [18, -2], [-4, -36]] }
};

// Descent profiles (Galileo / Cassini / Parker style): depth at signal loss,
// pressure (field strength on the Sun), peak wind, temperature range and the
// 3 cloud layers the probe breaks through, at fractions of the full depth.
const PROBE_PROFILES = {
  jupiter: { title: 'JUPITER', maxKm: 220, p0: 0.3, p1: 24, wind: 620, t0: -145, t1: 152, layers: [
    { at: 0.2, name: 'Ammonia ice clouds', note: 'White NH3 crystal decks at -110 °C' },
    { at: 0.56, name: 'Ammonium hydrosulfide layer', note: 'Rust-gold storm bands' },
    { at: 0.9, name: 'Water clouds and lightning', note: 'Towering storm cells far below the tops' }] },
  saturn: { title: 'SATURN', maxKm: 300, p0: 0.3, p1: 18, wind: 1650, t0: -175, t1: 110, layers: [
    { at: 0.2, name: 'Upper ammonia haze', note: 'Pale-gold haze in 1,600 km/h jets' },
    { at: 0.56, name: 'Hydrosulfide storm deck', note: 'Dense ochre clouds under the ring shadow' },
    { at: 0.9, name: 'Water ice clouds', note: 'Deep, warm and crushing pressure' }] },
  uranus: { title: 'URANUS', maxKm: 260, p0: 0.2, p1: 28, wind: 900, t0: -224, t1: 45, layers: [
    { at: 0.2, name: 'Methane haze', note: 'Coldest planetary air measured: -224 °C' },
    { at: 0.56, name: 'Hydrogen sulfide clouds', note: 'H2S decks below the frozen methane' },
    { at: 0.9, name: 'Ammonia and water clouds', note: 'Above a hot, icy, electric mantle' }] },
  neptune: { title: 'NEPTUNE', maxKm: 280, p0: 0.2, p1: 42, wind: 2100, t0: -214, t1: 185, layers: [
    { at: 0.2, name: 'Methane ice cirrus', note: 'Fastest winds in the Solar System' },
    { at: 0.56, name: 'Hydrogen sulfide storm deck', note: 'Dark vortex currents from inner heat' },
    { at: 0.9, name: 'Deep high-pressure zone', note: 'Where methane may squeeze into diamond rain' }] },
  sun: { title: 'THE SUN', maxKm: 4800, p0: 1, p1: 3000, pressLabel: 'FIELD', pressUnit: 'G', wind: 700000, t0: 1200000, t1: 5500, layers: [
    { at: 0.2, name: 'Million-degree corona', note: 'Thin magnetic plasma over 1,000,000 °C' },
    { at: 0.56, name: 'Chromosphere transition', note: 'Spicule jets along magnetic loops' },
    { at: 0.9, name: 'Photosphere granules', note: '5,500 °C convection cells that make sunlight' }] }
};

const PROBE_DESCENT_T = 9;   // s of streamed telemetry after the probe clears the rim
const PROBE_REWARD = 12;     // paid by onSurfaceToy('probe') in 05j

function geyserPointsMat(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: GLOBAL_TIME, uErupt: { value: 0 }, uH: { value: 22 }, uColor: { value: new THREE.Color(color) }, uScale: { value: window.innerHeight * 0.5 }, uSwirl: { value: 0 } },
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uErupt, uH, uScale, uSwirl; varying float vA;
      void main() {
        float u = fract(aSeed.x + uTime * (0.28 + aSeed.w * 0.2));
        float h = u * uH * (0.35 + 0.65 * uErupt);
        float r = (0.25 + u * u * 3.2) * aSeed.z * (0.4 + 0.6 * uErupt) + uSwirl * (0.6 + u * 2.5);
        float a = aSeed.y + uTime * (1.0 + uSwirl * 5.0) * (aSeed.w - 0.5 + uSwirl);
        vec3 p = vec3(cos(a) * r, h, sin(a) * r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.08, u) * (1.0 - u) * (0.15 + 0.85 * uErupt);
        gl_PointSize = clamp((1.2 + u * 5.0) * uScale / -mv.z, 1.0, 160.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 12.0) * vA * 0.5;
        gl_FragColor = vec4(uColor * a, a);
      }`
  });
}

function geyserColumn(color, n = 420) {
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random() * 6.283;
    seed[i * 4 + 2] = Math.pow(Math.random(), 0.7); seed[i * 4 + 3] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const pts = new THREE.Points(g, geyserPointsMat(color));
  pts.frustumCulled = false;
  return pts;
}

function makeTriviaOrbBadge() {
  const tex = makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 56);
    g.addColorStop(0, 'rgba(255, 224, 102, 0.96)');
    g.addColorStop(0.62, 'rgba(85, 226, 255, 0.88)');
    g.addColorStop(1, 'rgba(85, 226, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10, 22, 46, 0.88)';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd85e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = '700 48px Fredoka, system-ui, sans-serif';
    ctx.fillStyle = '#fff9db';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', w / 2, h / 2 + 2);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(1.45, 1.45, 1);
  return sp;
}

const GEO_SAMPLE_ICY = new Set([
  'europa', 'enceladus', 'pluto', 'triton', 'ganymede', 'callisto',
  'mimas', 'tethys', 'dione', 'rhea', 'iapetus', 'miranda', 'ariel', 'oberon',
  'haumea', 'eris', 'charon', 'quaoar', 'makemake', 'gonggong', 'sedna', 'chariklo', 'comet'
]);

function surfaceSampleArchetype(bodyId, spec) {
  if (spec?.mode === 'clouddeck') return 'clouddeck';
  if (bodyId === 'titan') return 'hydrocarbon';
  if (GEO_SAMPLE_ICY.has(bodyId)) return 'icy';
  return 'rocky';
}

function makeSampleCanister(archetype) {
  const accent = archetype === 'hydrocarbon' ? 0xffb84a : archetype === 'icy' ? 0x8ef2ff : 0x55e8ff;
  const g = new THREE.Group();
  const titaniumM = sciFiMat(0xe4edf7, { roughness: 0.14, metalness: 0.90, env: 1, rimColor: accent, rimStrength: 0.45 });
  const capM = sciFiMat(0x28344a, { roughness: 0.36, metalness: 0.78, env: 0.7 });
  const goldM = sciFiMat(0xffc94d, { roughness: 0.18, metalness: 0.88, env: 1 });
  const ledM = new THREE.MeshBasicMaterial({ color: accent });
  // Compact NASA-style cylindrical core-sample tube/canister + handle + telemetry collar
  addPart(g, GEO.cyl, titaniumM, [0, 0, 0], { scale: [0.16, 0.56, 0.16] });
  addPart(g, GEO.cyl, capM, [0, 0.29, 0], { scale: [0.18, 0.08, 0.18] });
  addPart(g, GEO.cyl, capM, [0, -0.29, 0], { scale: [0.18, 0.08, 0.18] });
  addPart(g, GEO.cyl, goldM, [0, 0.12, 0], { scale: [0.17, 0.07, 0.17] });
  addPart(g, GEO.torusThin, ledM, [0, -0.02, 0], { scale: 0.19, rot: [Math.PI / 2, 0, 0] });
  addPart(g, GEO.torusThin, titaniumM, [0, 0.37, 0], { scale: 0.09, rot: [0, 0, 0] });
  addPart(g, GEO.sphereLo, ledM, [0, 0.45, 0], { scale: 0.045 });
  return { group: g, accent };
}

function makeGeoSampleSite(archetype, spec, rng, scale = 1.0) {
  const base = new THREE.Group();
  let accent = 0x55e8ff;
  let plume = null;

  if (archetype === 'hydrocarbon') {
    // Titan: Organic Tholin Nodule Cluster seated on pale water-ice gravel + warm amber ping
    accent = 0xffb84a;
    const tholinDark = sciFiMat(0x4f2c14, { roughness: 0.44, metalness: 0.14, rimColor: 0xffb84a, rimStrength: 0.32 });
    const tholinWarm = sciFiMat(0x7c451e, { roughness: 0.38, metalness: 0.18, rimColor: 0xffd078, rimStrength: 0.36 });
    const gravelM = sciFiMat(0xb6c8d4, { roughness: 0.52, metalness: 0.10 });
    addPart(base, GEO.sphereLo, gravelM, [0, 0.04 * scale, 0], { scale: [0.92 * scale, 0.16 * scale, 0.86 * scale] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng() * 0.5;
      const r = (i === 0 ? 0.08 : 0.34 + rng() * 0.22) * scale;
      const ns = (i === 0 ? 0.34 : 0.18 + rng() * 0.14) * scale;
      addPart(base, GEO.sphereLo, i % 2 === 0 ? tholinDark : tholinWarm, [Math.cos(a) * r, ns * 0.65, Math.sin(a) * r], {
        scale: [ns * 1.15, ns * 0.85, ns * 1.05]
      });
    }
  } else if (archetype === 'icy') {
    // Icy Moons / Dwarfs: Glacial Ice-Core Crystalline Vent + subtle pale frost plume
    accent = 0x88f0ff;
    const iceBody = sciFiMat(0xcceeff, { roughness: 0.14, metalness: 0.12, env: 0.9, rimColor: 0xeafaff, rimStrength: 0.52 });
    const iceCore = sciFiMat(0x78c8f0, { roughness: 0.10, metalness: 0.18, env: 1, rimColor: 0xffffff, rimStrength: 0.62 });
    addPart(base, GEO.dodeca, iceBody, [0, 0.22 * scale, 0], { scale: [0.76 * scale, 0.44 * scale, 0.72 * scale], rot: [0.1, rng() * 6, 0.1] });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng() * 0.6;
      addPart(base, GEO.octa, iceCore, [Math.cos(a) * 0.32 * scale, 0.34 * scale, Math.sin(a) * 0.32 * scale], {
        scale: [0.22 * scale, 0.46 * scale, 0.20 * scale], rot: [Math.cos(a) * 0.25, a, -Math.sin(a) * 0.25]
      });
    }
    const plumeMat = new THREE.SpriteMaterial({
      map: TEX_DOT, color: 0xe4f8ff, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    plume = new THREE.Sprite(plumeMat);
    plume.position.set(0, 1.05 * scale, 0);
    plume.scale.set(0.95 * scale, 1.65 * scale, 1);
    base.add(plume);
  } else if (archetype === 'clouddeck') {
    // Gas Giants / Sun observation decks: compact metallic aerosol-sample tripod pod
    accent = spec?.accent || 0x58e4ff;
    const padM = sciFiMat(0x32405c, { roughness: 0.36, metalness: 0.72, env: 0.8 });
    addPart(base, GEO.cyl, padM, [0, 0.10 * scale, 0], { scale: [0.68 * scale, 0.20 * scale, 0.68 * scale] });
    addPart(base, GEO.torusThin, sciFiMat(0xdce6f4, { roughness: 0.24, metalness: 0.82 }), [0, 0.22 * scale, 0], { scale: 0.56 * scale, rot: [Math.PI / 2, 0, 0] });
  } else {
    // Rocky Worlds: Core-Sample Basalt/Mineral Outcrop + metallic bore collar
    accent = 0x55e8ff;
    const baseHex = spec?.rockCol || 0x6b4f3e;
    const rockMain = sciFiMat(baseHex, { roughness: 0.84, metalness: 0.08 });
    const rockDark = sciFiMat(0x3b2c26, { roughness: 0.86, metalness: 0.10 });
    const collarM = sciFiMat(0xc8d8ea, { roughness: 0.24, metalness: 0.84, env: 0.8 });
    addPart(base, GEO.dodeca, rockMain, [0, 0.24 * scale, 0], { scale: [0.82 * scale, 0.46 * scale, 0.76 * scale], rot: [0.15, rng() * 6, 0.12] });
    addPart(base, GEO.dodeca, rockDark, [0.42 * scale, 0.16 * scale, -0.24 * scale], { scale: [0.46 * scale, 0.30 * scale, 0.40 * scale], rot: [0.2, 1.4, 0.1] });
    addPart(base, GEO.dodeca, rockMain, [-0.38 * scale, 0.14 * scale, 0.28 * scale], { scale: [0.40 * scale, 0.24 * scale, 0.36 * scale], rot: [0.1, 2.7, 0.2] });
    addPart(base, GEO.cyl, collarM, [0, 0.48 * scale, 0], { scale: [0.22 * scale, 0.10 * scale, 0.22 * scale] });
  }

  // Clean subtle holographic NASA-cyan / glacial / amber survey beacon ring
  const ringM = new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.52,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const ring = new THREE.Mesh(GEO.torusThin, ringM);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.10;
  ring.scale.setScalar(1.05 * scale);
  base.add(ring);

  return { base, ring, ringM, plume, accent };
}

Object.assign(PlanetSurfaceWorld.prototype, {
  // Replace fantasy glowing crystal shards on realistic worlds with authentic
  // world-archetype Geological Science Sample Nodes (preserving all collision radii,
  // magnet pull, sample counters, crystal rewards & sound effects 100%).
  _buildCollectibleSamples() {
    this._sampleSites = [];
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const archetype = surfaceSampleArchetype(this.bodyId, this.spec);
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
      const gy = this.getHeight(x, z);
      const site = makeGeoSampleSite(archetype, this.spec, rng, 0.92);
      site.base.position.set(x, gy, z);
      this.worldGroup.add(site.base);

      const can = makeSampleCanister(archetype);
      const y = gy + 0.92;
      can.group.position.set(x, y, z);
      can.group.scale.setScalar(1.15);
      this.worldGroup.add(can.group);

      const sampleRec = { mesh: can.group, baseY: y, taken: false, k: i };
      this.samples.push(sampleRec);
      this._sampleSites.push({ sample: sampleRec, ring: site.ring, ringM: site.ringM, plume: site.plume, k: i });
    }
  },

  _buildToys() {
    this.toys = [];
    this.triviaOrbs = [];
    this.updraft = 0;
    this.probe = null;
    this.magnetR = hasGear('sweeper') ? 8.5 : 4.2;
    const ts = TOY_SPECS[this.bodyId] || {};
    const lift = hasGear('geyserJets') ? 1.4 : 1;
    for (const [x, z, k] of ts.geysers || []) {
      const y = this.getHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const col = geyserColumn(this.bodyId === 'earth' ? 0xe8f4ff : 0xcfefff);
      col.material.uniforms.uH.value = 18 + k * 10;
      g.add(col);
      const vent = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, map: TEX_DOT, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      vent.rotation.x = -Math.PI / 2; vent.position.y = 0.12; vent.scale.setScalar(2.6);
      g.add(vent);
      this.worldGroup.add(g);
      this.toys.push({ kind: 'geyser', g, col, vent, x, z, baseY: y, k, period: 7 + k * 2, phase: Math.random() * 7, erupt: 0, lift: 15 * lift * (0.85 + k * 0.2), r: 3.2 + (lift > 1 ? 1.5 : 0), rewarded: false });
    }
    for (let i = 0; i < (ts.devils || 0); i++) {
      const g = new THREE.Group();
      const col = geyserColumn(0xd88a5a, 520);
      col.material.blending = THREE.NormalBlending;
      col.material.uniforms.uSwirl.value = 1;
      col.material.uniforms.uErupt.value = 1;
      col.material.uniforms.uH.value = 26;
      g.add(col);
      this.worldGroup.add(g);
      const a = i * 2.1;
      this.toys.push({ kind: 'devil', g, col, x: Math.cos(a) * 30, z: Math.sin(a) * 26 - 10, vx: Math.cos(a + 1.6) * 3, vz: Math.sin(a + 1.6) * 3, lift: 12 * lift, r: 3.6 + (lift > 1 ? 1.2 : 0), rewarded: false });
    }
    for (const [x, z] of ts.vents || []) {
      const y = this.getHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const fis = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: 0xff6a20, map: TEX_DOT, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      fis.rotation.x = -Math.PI / 2; fis.position.y = 0.15; fis.scale.set(1.4, 3.6, 1);
      g.add(fis);
      const col = geyserColumn(0xff8a3a, 260);
      col.material.uniforms.uErupt.value = 0.55;
      col.material.uniforms.uH.value = 16;
      g.add(col);
      this.worldGroup.add(g);
      this.toys.push({ kind: 'vent', g, col, fis, x, z, baseY: y, lift: 9.5 * lift, r: 3.0 + (lift > 1 ? 1 : 0), rewarded: false });
    }

    // 3 Stumble-Upon Field Discovery "?" Geological Survey Stations along sightlines to landmarks!
    const feats = this.spec.features || [];
    const archetype = surfaceSampleArchetype(this.bodyId, this.spec);
    const orbRng = makeRng(this.bodyId.charCodeAt(0) * 89 + 41);
    for (let i = 0; i < Math.min(3, feats.length); i++) {
      const f = feats[i];
      const u = 0.44 + (i % 2) * 0.06;
      const ox = lerp(0, f.x, u);
      const oz = lerp(14, f.z, u);
      const oy = this.getHeight(ox, oz);
      const og = new THREE.Group();
      og.position.set(ox, oy, oz);
      const site = makeGeoSampleSite(archetype, this.spec, orbRng, 1.18);
      og.add(site.base);
      const can = makeSampleCanister(archetype);
      const crystal = can.group;
      crystal.position.y = 1.28;
      crystal.scale.setScalar(1.38);
      og.add(crystal);
      const badge = makeTriviaOrbBadge();
      badge.position.y = 2.55;
      og.add(badge);
      this.worldGroup.add(og);
      this.triviaOrbs.push({
        g: og, crystal, badge, ring: site.ring, ringM: site.ringM, plume: site.plume,
        accent: site.accent, x: ox, z: oz, baseY: oy, k: i * 1.9, collected: false
      });
    }
  },

  _exitToys() {
    this.toys = [];
    this.triviaOrbs = [];
    this._sampleSites = [];
    this.updraft = 0;
    this.probe = null;
    if (this.rover) { this.rover.active = false; this.rover.model = null; }
  },

  _updateToys(dt, t, callbacks) {
    this.updraft = 0;
    for (const ty of this.toys || []) {
      if (ty.kind === 'geyser') {
        const c = ((t + ty.phase) % ty.period) / ty.period;
        const goal = c < 0.45 ? 1 : c < 0.55 ? 0.35 : 0.06;
        ty.erupt = damp(ty.erupt, goal, goal > ty.erupt ? 6 : 2, dt);
        ty.col.material.uniforms.uErupt.value = ty.erupt;
        ty.vent.material.opacity = 0.35 + ty.erupt * 0.6;
      } else if (ty.kind === 'devil') {
        // Wander, steer back toward the playable area, drift past the player.
        ty.vx += (Math.random() - 0.5) * dt * 4; ty.vz += (Math.random() - 0.5) * dt * 4;
        if (Math.hypot(ty.x, ty.z + 10) > 50) { ty.vx -= ty.x * dt * 0.05; ty.vz -= (ty.z + 10) * dt * 0.05; }
        const sp = Math.hypot(ty.vx, ty.vz); if (sp > 4.5) { ty.vx *= 4.5 / sp; ty.vz *= 4.5 / sp; }
        ty.x += ty.vx * dt; ty.z += ty.vz * dt;
        ty.g.position.set(ty.x, this.getHeight(ty.x, ty.z), ty.z);
        ty.erupt = 1;
      } else if (ty.kind === 'vent') {
        ty.erupt = 0.7 + Math.sin(t * 2 + ty.x) * 0.2;
        ty.fis.material.opacity = 0.6 + Math.sin(t * 7 + ty.z) * 0.25;
      }
      const d = Math.hypot(this.pos.x - ty.x, this.pos.z - ty.z);
      const baseY = ty.kind === 'devil' ? ty.g.position.y : ty.baseY;
      if (d < ty.r && ty.erupt > 0.5 && this.pos.y < baseY + 24) {
        this.updraft = Math.max(this.updraft, ty.lift * (1 - d / (ty.r * 1.6)));
        if (Math.random() < 0.5) this.fx.spawn(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), { color: ty.kind === 'vent' ? 0xffb070 : 0xe8f8ff, size: 0.5, life: 0.5, vel: new THREE.Vector3(0, 8, 0) });
        if (!ty.rewarded) {
          ty.rewarded = true;
          audio.boost();
          callbacks.onToy?.(ty.kind, { bodyId: this.bodyId });
        }
      }
    }
    if (this.probe) this._updateProbe(dt, t, callbacks);

    // Animate geological sample site beacon rings & glacial frost plumes; dim ring cleanly once collected
    for (const site of this._sampleSites || []) {
      const taken = !!site.sample?.taken;
      if (site.ring) {
        site.ring.visible = !taken;
        if (!taken) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + site.k);
          site.ring.scale.setScalar(0.96 + pulse * 0.14);
          site.ringM.opacity = 0.34 + pulse * 0.24;
        }
      }
      if (site.plume) {
        site.plume.visible = !taken;
        if (!taken) {
          const drift = 0.5 + 0.5 * Math.sin(t * 2.1 + site.k);
          site.plume.position.y = 0.92 + drift * 0.24;
          site.plume.material.opacity = 0.24 + drift * 0.22;
        }
      }
    }

    // Stumble-upon "?" Geological Field Discovery stations (walk or drive within 3.6m to collect & open quick trivia!)
    const inDrone = !!this.drone?.active;
    for (const orb of this.triviaOrbs || []) {
      if (orb.collected) continue;
      const bob = Math.sin(t * 2.4 + orb.k) * 0.14;
      orb.crystal.rotation.y = t * 1.5 + orb.k;
      orb.crystal.position.y = 1.28 + bob;
      orb.badge.position.y = 2.55 + bob;
      orb.ring.scale.setScalar(1.22 + Math.sin(t * 3.0 + orb.k) * 0.16);
      orb.ringM.opacity = 0.42 + 0.26 * (0.5 + 0.5 * Math.sin(t * 3.0 + orb.k));
      if (orb.plume) {
        const drift = 0.5 + 0.5 * Math.sin(t * 2.2 + orb.k);
        orb.plume.position.y = 1.15 + drift * 0.25;
        orb.plume.material.opacity = 0.26 + drift * 0.22;
      }
      if (!inDrone && Math.hypot(this.pos.x - orb.x, this.pos.z - orb.z) < 3.6) {
        orb.collected = true;
        orb.g.visible = false;
        this.fx.burst(new THREE.Vector3(orb.x, orb.baseY + 1.4, orb.z), { count: 28, speed: 6.2, size: 0.42, life: 0.85, colors: [orb.accent || 0x55e8ff, 0xffd85e, 0xffffff] });
        audio?.tone?.(880, { type: 'triangle', dur: 0.22, vol: 0.12, slide: 1320, echo: true });
        if (typeof window !== 'undefined' && typeof window.__openQuickTrivia === 'function') {
          window.__openQuickTrivia({ bodyId: this.bodyId, title: 'Field Discovery!', fact: '' });
        }
      }
    }
  },

  // --- Drop-probe (cloud-deck worlds) ---------------------------------------
  canLaunchProbe() {
    return !!(this.active && this.spec.mode === 'clouddeck' && !this.probe && PROBE_PROFILES[this.bodyId]);
  },

  // Decks as [cx, cz, r]: the hub and one platform per landmark (see _onDeck).
  _decks() { return [[0, 14, 17], ...this.spec.features.map(f => [f.x, f.z, 12])]; },

  // Shortest way off the deck the player stands on (or the nearest one) whose
  // landing point is open cloud, not another deck or bridge. Returns
  // { dir, rimDist } in the xz plane.
  _probeExit() {
    const P = this.pos;
    let deck = null, best = Infinity;
    for (const d of this._decks()) {
      const k = Math.hypot(P.x - d[0], P.z - d[1]) - d[2];
      if (k < best) { best = k; deck = d; }
    }
    const [cx, cz, r] = deck;
    const ox = P.x - cx, oz = P.z - cz, o2 = ox * ox + oz * oz;
    let pick = null;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const ux = Math.sin(a), uz = Math.cos(a);
      const b = ox * ux + oz * uz;
      const disc = b * b - (o2 - r * r);
      const t = disc > 0 ? Math.max(0.5, -b + Math.sqrt(disc)) : 0.5;
      // Open cloud just past the rim and a little further out.
      const open = !this._onDeck(P.x + ux * (t + 3), P.z + uz * (t + 3)) && !this._onDeck(P.x + ux * (t + 7), P.z + uz * (t + 7));
      const score = t + (open ? 0 : 1000);
      if (!pick || score < pick.score) pick = { score, dir: new THREE.Vector3(ux, 0, uz), rimDist: t };
    }
    return pick;
  },

  // true | 'busy' | false
  launchProbe() {
    if (this.probe) return 'busy';
    if (!this.canLaunchProbe()) return false;
    const prof = PROBE_PROFILES[this.bodyId];
    const { dir, rimDist } = this._probeExit();
    const acc = this.spec.accent || 0x58dcff;
    const g = new THREE.Group();
    const shellM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.8, env: 1 });
    const goldM = sciFiMat(0xffc847, { roughness: 0.18, metalness: 0.9, env: 1, rimStrength: 0.5 });
    addPart(g, GEO.sphere, shellM, [0, -0.32, 0], { scale: [0.8, 0.34, 0.8] });           // heat shield
    addPart(g, GEO.cyl, goldM, [0, 0.1, 0], { scale: [0.52, 0.62, 0.52] });               // instrument drum
    addPart(g, GEO.torusThin, goldM, [0, 0.42, 0], { scale: 0.5, rot: [Math.PI / 2, 0, 0] });
    const beacon = addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: acc }), [0, 0.55, 0], { scale: 0.17 });
    const ring = addPart(g, GEO.torusThin, holoRingMat(acc), [0, 0.12, 0], { scale: 0.9, rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addPart(g, GEO.box, shellM, [Math.cos(a) * 0.6, 0.18, Math.sin(a) * 0.6], { scale: [0.05, 0.5, 0.3], rot: [0, -a, 0] });
    }
    const glow = addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), [0, -0.45, 0], { scale: [1.05, 0.55, 1.05] });
    const strobe = navLight(acc, 1.1);
    strobe.position.y = 0.6;
    g.add(strobe);
    g.scale.setScalar(1.25);

    // Ballistic arc from the player's hands to just past the rim.
    const start = this.pos.clone().addScaledVector(dir, 0.9).add(new THREE.Vector3(0, 1.6, 0));
    const flat = rimDist + 4.5, endY = -2.5, apex = 3.2 + flat * 0.12, grav = 15;
    const vy = Math.sqrt(2 * grav * apex);
    const tArc = vy / grav + Math.sqrt(2 * (start.y + apex - endY) / grav);
    g.position.copy(start);
    this.worldGroup.add(g);
    this.fx.burst(start.clone(), { count: 28, speed: 7, size: 0.45, life: 0.7, colors: [acc, 0xffffff, 0xffd24a] });
    this.probe = {
      g, glow, ring, beacon, strobe, prof, dir: dir.clone(), grav, tArc,
      vel: dir.clone().multiplyScalar(flat / tArc).add(new THREE.Vector3(0, vy, 0)),
      t: 0, km: 0, frac: 0, hits: [false, false, false], phase: 'arc', done: false, paid: false
    };
    this.walkTarget = null;
    audio.liftoff();
    return true;
  },

  // Telemetry for the LIVE DEEP PROBE card: null when no probe is out.
  getProbeTelemetry() {
    const p = this.probe;
    if (!p) return null;
    const P = p.prof, f = p.frac;
    return {
      title: P.title, phase: p.phase, done: p.done, paid: p.paid, reward: PROBE_REWARD,
      km: p.km, frac: f,
      bar: lerp(P.p0, P.p1, f * f),
      pressLabel: P.pressLabel || 'PRESSURE', pressUnit: P.pressUnit || 'bar',
      wind: P.wind * (0.25 + 0.75 * Math.sin(Math.min(1, f * 1.2) * Math.PI / 2)),
      tempC: lerp(P.t0, P.t1, Math.pow(f, 1.2)),
      layers: P.layers, hits: p.hits.slice()
    };
  },

  // World position the camera should glance at (null when nothing to watch).
  probeFocus() {
    const p = this.probe;
    return p && !p.done && p.t < p.tArc + 4.5 ? p.g.position : null;
  },

  _updateProbe(dt, t, callbacks) {
    const p = this.probe;
    p.t += dt;
    if (p.phase === 'arc') {
      p.vel.y -= p.grav * dt;
      p.g.position.addScaledVector(p.vel, dt);
      p.g.rotation.y += dt * 5;
      p.g.rotation.z = Math.sin(p.t * 6) * 0.25;
      if (p.t >= p.tArc) { p.phase = 'descent'; p.descT = 0; p.vel.set(p.dir.x * 2.2, -4.5, p.dir.z * 2.2); audio.tone(440, { dur: 0.14, vol: 0.06, slide: 880 }); }
    } else if (!p.done) {
      // Parachute descent: sinks toward the cloud sea and fades into it while
      // the virtual depth follows the telemetry clock.
      p.descT += dt;
      p.vel.y = damp(p.vel.y, -3.2, 1.5, dt);
      p.g.position.addScaledVector(p.vel, dt);
      p.g.rotation.y += dt * 2.4;
      p.g.rotation.z = damp(p.g.rotation.z, 0, 3, dt);
      p.frac = clamp(p.descT / PROBE_DESCENT_T, 0, 1);
      p.km = p.prof.maxKm * Math.pow(p.frac, 1.15);
      p.glow.material.opacity = clamp(p.frac * 1.4, 0, 0.9);
      for (let i = 0; i < p.prof.layers.length; i++) {
        if (!p.hits[i] && p.frac >= p.prof.layers[i].at) {
          p.hits[i] = true;
          this.fx.burst(p.g.position.clone(), { count: 30, speed: 7, size: 0.6, life: 0.9, colors: [0xffffff, this.spec.accent || 0x58dcff, 0xffb070] });
          callbacks.onToy?.('probeLayer', { bodyId: this.bodyId, i, name: p.prof.layers[i].name });
        }
      }
      if (p.g.position.y < -16) p.g.visible = false; // swallowed by the clouds
      if (p.frac >= 1) {
        p.done = true; p.paid = true; p.doneT = 0;
        p.g.visible = false;
        audio.fanfare();
        callbacks.onToy?.('probe', { bodyId: this.bodyId, km: Math.round(p.prof.maxKm) });
      }
    } else {
      p.doneT += dt;
      if (p.doneT > 3.5) { disposeTree(p.g); this.worldGroup.remove(p.g); this.probe = null; }
      return;
    }
    p.strobe.visible = Math.sin(t * 14) > 0;
    p.ring.scale.setScalar(0.9 + Math.sin(t * 12) * 0.12);
    if (p.g.visible && Math.random() < 0.8) {
      this.fx.spawn(p.g.position.clone().add(new THREE.Vector3(0, 0.5, 0)), {
        color: p.km > 20 ? 0xffa050 : (Math.random() < 0.5 ? (this.spec.accent || 0x58e8ff) : 0xffffff),
        size: 0.5, life: 0.8, drag: 0.5,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.6, (Math.random() - 0.5) * 1.2)
      });
    }
  }
});
