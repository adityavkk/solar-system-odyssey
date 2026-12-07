// ============================================================================
// 06e-surface-toys.js — Physical toys on each world:
//   geysers   cryovolcano plumes on Europa, Pluto, Ceres, Eris, the comet and
//             Old Faithful on Earth: erupt on a cycle, ride the updraft.
//   devils    Martian dust devils that wander the plains and fling you up.
//   vents     Venus thermal vents: steady hot-air lift over glowing fissures.
//   probe     Drop-probe launcher at the deck edge on Jupiter, Saturn, Uranus,
//             Neptune and the Sun, with live telemetry until signal loss.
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

// Galileo-style descent profiles: depth km at signal loss, temps K, pressure bar.
const PROBE_PROFILES = {
  jupiter: { maxKm: 160, t0: 110, t1: 430, p1: 23, layers: [[0, 'Ammonia ice clouds'], [45, 'Ammonium hydrosulfide clouds'], [90, 'Water clouds and lightning'], [140, 'Hot hydrogen haze']] },
  saturn: { maxKm: 180, t0: 95, t1: 400, p1: 20, layers: [[0, 'Ammonia ice clouds'], [60, 'Ammonium hydrosulfide clouds'], [120, 'Water ice clouds']] },
  uranus: { maxKm: 140, t0: 55, t1: 320, p1: 18, layers: [[0, 'Methane haze'], [40, 'Hydrogen sulfide clouds'], [100, 'Ammonia and water clouds']] },
  neptune: { maxKm: 150, t0: 55, t1: 340, p1: 19, layers: [[0, 'Methane ice clouds'], [50, 'Supersonic wind shear'], [110, 'Hydrogen sulfide clouds']] },
  sun: { maxKm: 2000, t0: 5800, t1: 12000, p1: 0.2, layers: [[0, 'Photosphere granules'], [500, 'Convection cell'], [1400, 'Rising plasma plume']] }
};

const PROBE_MISSION_T = 12;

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

Object.assign(PlanetSurfaceWorld.prototype, {
  _buildToys() {
    this.toys = [];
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
  },

  _exitToys() {
    this.toys = [];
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
  },

  // --- Drop-probe (cloud-deck worlds) ---------------------------------------
  canLaunchProbe() {
    if (!this.active || this.spec.mode !== 'clouddeck' || this.probe || !PROBE_PROFILES[this.bodyId]) return false;
    return this._deckEdgeDir() !== null;
  },

  // Unit vector from the deck centre toward the player when standing near any
  // deck rim (the hub or a landmark platform), else null.
  _deckEdgeDir() {
    const decks = [[0, 14, 17], ...this.spec.features.map(f => [f.x, f.z, 12])];
    for (const [cx, cz, r] of decks) {
      const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
      if (d > r - 5.5 && d < r + 0.5) return new THREE.Vector3(dx / d, 0, dz / d);
    }
    return null;
  },

  launchProbe() {
    if (!this.canLaunchProbe()) return false;
    const dir = this._deckEdgeDir();
    const g = new THREE.Group();
    addPart(g, GEO.sphere, sciFiMat(0xd9c7a0, { metalness: 0.7, roughness: 0.3, env: 1 }), [0, 0, 0], { scale: [0.6, 0.45, 0.6] });
    addPart(g, GEO.cyl, sciFiMat(0x3a2a1a, { roughness: 0.6 }), [0, -0.35, 0], { scale: [0.75, 0.18, 0.75] });
    const glow = addPart(g, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), [0, -0.5, 0], { scale: [0.9, 0.5, 0.9] });
    const strobe = navLight(0x55e2ff, 0.8);
    strobe.position.y = 0.5;
    g.add(strobe);
    g.position.copy(this.pos).addScaledVector(dir, 1.5).add(new THREE.Vector3(0, 1.4, 0));
    this.worldGroup.add(g);
    this.probe = { g, glow, strobe, vel: dir.clone().multiplyScalar(7).add(new THREE.Vector3(0, 4, 0)), t: 0, km: 0, layer: -1, prof: PROBE_PROFILES[this.bodyId], done: false };
    audio.liftoff();
    return true;
  },

  // Telemetry for the HUD: null when no probe is falling.
  getProbeTelemetry() {
    const p = this.probe;
    if (!p) return null;
    const f = clamp(p.km / p.prof.maxKm, 0, 1);
    return {
      km: p.km, frac: f, done: p.done,
      tempK: Math.round(lerp(p.prof.t0, p.prof.t1, Math.pow(f, 1.3))),
      bar: +(lerp(0.4, p.prof.p1, f * f)).toFixed(1),
      speed: Math.round(Math.hypot(p.vel.x, p.vel.y, p.vel.z) * 36),
      layer: p.layer >= 0 ? p.prof.layers[p.layer][1] : 'Separation'
    };
  },

  _updateProbe(dt, t, callbacks) {
    const p = this.probe;
    p.t += dt;
    if (!p.done) {
      // Parachute descent: drag caps the fall near 3.5 u/s so you can watch
      // it sink into the clouds; virtual depth follows a ~12 s mission clock.
      p.vel.y -= this.spec.gravity * 0.5 * dt;
      p.vel.multiplyScalar(Math.exp(-0.9 * dt));
      p.vel.y = Math.max(p.vel.y, -3.5);
      p.g.position.addScaledVector(p.vel, dt);
      p.g.rotation.y += dt * 2;
      p.km = p.prof.maxKm * Math.pow(clamp((p.t - 0.8) / PROBE_MISSION_T, 0, 1), 1.25);
      p.glow.material.opacity = clamp((p.km / p.prof.maxKm) * 1.4, 0, 0.9);
      p.strobe.visible = Math.sin(t * 14) > 0;
      if (Math.random() < 0.6) this.fx.spawn(p.g.position.clone(), { color: p.km > 20 ? 0xffa050 : 0xffffff, size: 0.5, life: 0.6, vel: new THREE.Vector3(0, 2, 0) });
      const li = p.prof.layers.reduce((acc, l, i) => (p.km >= l[0] ? i : acc), -1);
      if (li !== p.layer) { p.layer = li; audio.tone(520 + li * 140, { dur: 0.12, vol: 0.06 }); }
      if (p.km >= p.prof.maxKm) {
        p.done = true; p.doneT = 0;
        p.g.visible = false;
        audio.fanfare();
        callbacks.onToy?.('probe', { bodyId: this.bodyId, km: Math.round(p.prof.maxKm) });
      }
      if (p.g.position.y < -13.5) p.g.visible = false; // swallowed by the clouds
    } else {
      p.doneT += dt;
      if (p.doneT > 3.2) { disposeTree(p.g); this.worldGroup.remove(p.g); this.probe = null; }
    }
  }
});
