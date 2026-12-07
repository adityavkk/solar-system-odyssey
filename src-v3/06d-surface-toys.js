// ============================================================================
// 06d-surface-toys.js — v3 Interactive Surface Vehicles & Real Space Physics!
//   1. HoverRoverModel: sleek deployable anti-grav lunar buggy (V / ROVER)
//      with headlights, volumetric light beams, 4 spinning mag-hover wheel
//      pods, rear radar dish, plasma turbo plumes, and drift/low-G physics!
//   2. Cryovolcano Geyser Updrafts (Europa, Pluto, Ceres, Haumea, Eris, Comet)
//   3. Swirling Martian Dust Devils (Mars) & Volcanic Thermal Vents (Venus)
//      & Methane Mist Seeps (Titan)
//   4. Atmospheric Drop-Probe Launcher (Jupiter, Saturn, Uranus, Neptune, Sun)
//      with 3D plummeting science probe & real live multi-layer telemetry HUD!
// ============================================================================

// ============================================================================
// Deployable 3D Hover-Rover / Lunar Buggy Model
// ============================================================================
class HoverRoverModel {
  constructor(look) {
    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);
    this.pods = [];
    this.boostFlames = [];
    this.headlightCones = [];
    this.radar = null;
    this.build(look);
  }

  build(look) {
    disposeChildren(this.chassis);
    this.pods = [];
    this.boostFlames = [];
    this.headlightCones = [];
    const L = resolveLook(look);
    const hasTurbo = typeof getGearLevel === 'function' && getGearLevel('roverTurbo') > 0;
    const hullM = sciFiMat(L.hull.color, { roughness: 0.24, metalness: 0.42, rimStrength: 0.34 });
    const accM = sciFiMat(hasTurbo ? 0xffc847 : L.hull.accent, { roughness: 0.20, metalness: 0.65 });
    const darkM = sciFiMat(0x1e263b, { roughness: 0.38, metalness: 0.78 });
    const chromeM = sciFiMat(0xb8c8de, { roughness: 0.15, metalness: 0.90 });
    const glowCol = hasTurbo ? 0xffcf52 : (L.thruster.colors[0] || 0x58dcff);
    const glowM = new THREE.MeshBasicMaterial({ color: glowCol });

    // Sculpted wide low-slung hover-buggy chassis
    addPart(this.chassis, GEO.box, hullM, [0, 0.62, 0.05], { scale: [1.58, 0.32, 2.55] });
    addPart(this.chassis, GEO.box, darkM, [0, 0.44, 0.0], { scale: [1.34, 0.16, 2.32] });
    // Tapered forward nose cowling + accent hood bar
    addPart(this.chassis, GEO.box, hullM, [0, 0.66, 1.44], { scale: [1.26, 0.24, 0.56], rot: [0.22, 0, 0] });
    addPart(this.chassis, GEO.box, accM, [0, 0.80, 1.05], { scale: [1.05, 0.08, 0.85], rot: [0.10, 0, 0] });
    // Front tubular bumper guard
    addPart(this.chassis, GEO.cyl, chromeM, [0, 0.55, 1.72], { scale: [0.045, 1.18, 0.045], rot: [0, 0, Math.PI / 2] });
    // Glowing side rocker trim strips
    for (const s of [-1, 1]) {
      addPart(this.chassis, GEO.box, glowM, [s * 0.80, 0.60, 0.04], { scale: [0.035, 0.06, 2.05] });
    }

    // Open-cockpit driver seat + tilted steering yoke + holographic windshield visor
    addPart(this.chassis, GEO.box, darkM, [0, 0.80, -0.05], { scale: [0.88, 0.14, 0.92] });
    addPart(this.chassis, GEO.box, darkM, [0, 1.18, -0.46], { scale: [0.78, 0.68, 0.14], rot: [-0.15, 0, 0] });
    addPart(this.chassis, GEO.box, new THREE.MeshBasicMaterial({ color: 0x58f0ff }), [0, 1.02, 0.58], { scale: [0.56, 0.14, 0.04], rot: [-0.5, 0, 0] });
    const shieldM = sciFiMat(0x6ae0ff, { roughness: 0.05, metalness: 0.92, opacity: 0.34, transparent: true, rimColor: 0xffffff, rimStrength: 0.7 });
    addPart(this.chassis, GEO.box, shieldM, [0, 1.18, 0.72], { scale: [1.12, 0.42, 0.05], rot: [-0.58, 0, 0] });

    // Protective tubular roll cage
    for (const s of [-0.56, 0.56]) {
      addPart(this.chassis, GEO.cyl, chromeM, [s, 1.24, -0.42], { scale: [0.038, 0.92, 0.038], rot: [-0.12, 0, 0] });
      addPart(this.chassis, GEO.cyl, chromeM, [s, 1.48, 0.08], { scale: [0.034, 1.15, 0.034], rot: [Math.PI / 2 + 0.16, 0, 0] });
    }
    addPart(this.chassis, GEO.cyl, chromeM, [0, 1.66, -0.46], { scale: [0.038, 1.16, 0.038], rot: [0, 0, Math.PI / 2] });
    addPart(this.chassis, GEO.box, new THREE.MeshBasicMaterial({ color: 0xfff8dc }), [0, 1.72, -0.42], { scale: [0.52, 0.055, 0.08] });

    // Rear science cargo module & rotating mini telemetry dish
    addPart(this.chassis, GEO.box, accM, [0, 0.96, -0.92], { scale: [1.22, 0.42, 0.68] });
    addPart(this.chassis, GEO.cyl, chromeM, [0.42, 1.38, -1.04], { scale: [0.035, 0.48, 0.035] });
    this.radar = addPart(this.chassis, GEO.sphere, chromeM, [0.42, 1.65, -1.04], { scale: [0.28, 0.08, 0.28], rot: [0.55, 0, 0] });

    // Twin Glowing Headlights + Subtle Volumetric Light Cones!
    const beamM = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCol: { value: new THREE.Color(0xfff4d2) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vUv; void main(){ float a = pow(clamp(vUv.y,0.0,1.0), 1.9) * 0.20; gl_FragColor = vec4(uCol * a, a); }`
    });
    for (const s of [-0.46, 0.46]) {
      addPart(this.chassis, GEO.cyl, darkM, [s, 0.68, 1.66], { scale: [0.13, 0.14, 0.13], rot: [Math.PI / 2, 0, 0] });
      addPart(this.chassis, GEO.disc, new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), [s, 0.68, 1.74], { scale: 0.11 });
      const cone = addPart(this.chassis, GEO.coneOpen, beamM, [s, 0.46, 4.9], { scale: [1.25, 6.4, 0.82], rot: [-Math.PI / 2 + 0.06, 0, 0] });
      this.headlightCones.push(cone);
    }

    // 4 Articulated Outrigger Anti-Grav Hover-Wheel Pods with glowing repulsor mag-rings!
    for (const [sx, sz] of [[-1.12, 0.96], [1.12, 0.96], [-1.18, -0.92], [1.18, -0.92]]) {
      const side = Math.sign(sx);
      addPart(this.chassis, GEO.box, chromeM, [side * 0.90, 0.56, sz], { scale: [0.46, 0.10, 0.22], rot: [0, 0, -side * 0.18] });
      const pod = new THREE.Group();
      pod.position.set(sx, 0.40, sz);
      addPart(pod, GEO.cyl, darkM, [0, 0.08, 0], { scale: [0.42, 0.16, 0.42] });
      addPart(pod, GEO.torusThin, accM, [0, 0.08, 0], { scale: 0.42, rot: [Math.PI / 2, 0, 0] });
      const mag = addPart(pod, GEO.torusThin, holoRingMat(glowCol, 0.92, 6, 3.4), [0, -0.02, 0], { scale: 0.36, rot: [Math.PI / 2, 0, 0] });
      const padGlow = addPart(pod, GEO.disc, new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }), [0, -0.08, 0], { scale: 0.30, rot: [Math.PI / 2, 0, 0] });
      this.chassis.add(pod);
      this.pods.push({ pod, mag, padGlow, front: sz > 0, side });
    }

    // Twin Rear Plasma Boost Thrusters (bigger when Hover-Rover Turbo is unlocked!)
    const flameM = plasmaPlumeMat(glowCol, 0xffffff);
    this.flameMat = flameM;
    for (const s of [-0.42, 0.42]) {
      addPart(this.chassis, GEO.cyl, darkM, [s, 0.66, -1.32], { scale: [hasTurbo ? 0.18 : 0.14, 0.32, hasTurbo ? 0.18 : 0.14], rot: [Math.PI / 2, 0, 0] });
      if (hasTurbo) {
        addPart(this.chassis, GEO.torusUltraThin, glowM, [s, 0.66, -1.46], { scale: 0.20 });
      }
      const fl = addPart(this.chassis, GEO.coneOpen, flameM, [s, 0.66, -2.05], { scale: [0.17, 1.15, 0.17], rot: [-Math.PI / 2, 0, 0] });
      fl.visible = false;
      this.boostFlames.push(fl);
    }

    // Subtle red tail lights
    for (const s of [-0.66, 0.66]) {
      addPart(this.chassis, GEO.box, new THREE.MeshBasicMaterial({ color: 0xff4d6a }), [s, 0.66, -1.25], { scale: [0.18, 0.06, 0.03] });
    }
  }

  update(t, { speed = 0, steer = 0, boost = false, airborne = false, pitch = 0, roll = 0 } = {}) {
    this.chassis.position.y = 0.22 + (airborne ? 0 : Math.sin(t * 5.2) * 0.055);
    this.chassis.rotation.x = lerp(this.chassis.rotation.x, pitch - (boost ? 0.07 : 0), 0.16);
    this.chassis.rotation.z = lerp(this.chassis.rotation.z, roll + steer * 0.14, 0.16);
    if (this.radar) this.radar.rotation.y = t * 1.6;
    for (const p of this.pods) {
      p.mag.rotation.z = t * (4.5 + speed * 0.22) * p.side;
      p.pod.rotation.x = clamp(speed * 0.012, -0.25, 0.32) + (boost ? 0.18 : 0);
      p.pod.rotation.y = p.front ? steer * 0.35 : 0;
      p.padGlow.material.opacity = airborne ? 0.85 : (0.45 + 0.2 * Math.sin(t * 9 + p.side));
    }
    const showFlame = boost || speed > 5;
    if (this.flameMat) this.flameMat.uniforms.uBoost.value = boost ? 1.0 : 0.0;
    const flLen = (boost ? 1.65 : clamp(speed / 26, 0.2, 0.9)) * (0.88 + Math.sin(t * 42) * 0.14);
    for (const f of this.boostFlames) {
      f.visible = showFlame;
      f.scale.set(boost ? 0.24 : 0.15, 1.15 * flLen, boost ? 0.24 : 0.15);
    }
  }
}

// ============================================================================
// Real Scientific Atmospheric Drop-Probe Telemetry Profiles (Cloud-Deck Worlds)
// ============================================================================
const PROBE_PROFILES = {
  jupiter: {
    title: 'JUPITER DEEP PROBE',
    maxDepth: 220, unit: 'km', maxBar: 24, maxWind: 620, startTemp: -145, endTemp: 152,
    layers: [
      { at: 0.20, name: 'Ammonia Ice Clouds', note: 'White frozen NH₃ crystal decks swirling at -110 °C' },
      { at: 0.56, name: 'Ammonium Hydrosulfide Layer', note: 'Golden-rust storm bands forged by solar UV' },
      { at: 0.90, name: 'Supercritical Water Cloud Deck', note: 'Towering lightning supercells above liquid metallic H₂!' }
    ]
  },
  saturn: {
    title: 'SATURN CASSINI-CLASS PROBE',
    maxDepth: 300, unit: 'km', maxBar: 18, maxWind: 1650, startTemp: -175, endTemp: 110,
    layers: [
      { at: 0.20, name: 'Upper Ammonia Haze', note: 'Silky pale-gold haze sculpted by 1,600 km/h equatorial jets' },
      { at: 0.56, name: 'Hydrosulfide Storm Deck', note: 'Dense pressurized ochre clouds under ring-shadow chill' },
      { at: 0.90, name: 'Deep Helium-Rain Transition', note: 'Liquid helium droplets sinking toward Saturn’s core!' }
    ]
  },
  uranus: {
    title: 'URANUS ICE-GIANT PROBE',
    maxDepth: 260, unit: 'km', maxBar: 28, maxWind: 900, startTemp: -224, endTemp: 45,
    layers: [
      { at: 0.20, name: 'Cyan Methane Haze', note: 'Coldest planetary atmosphere measured: -224 °C!' },
      { at: 0.56, name: 'Hydrogen Sulfide Clouds', note: 'Swirling H₂S decks tucked beneath frozen methane' },
      { at: 0.90, name: 'Superionic Water-Ammonia Mantle', note: 'Pressurized electrically conducting hot-ice ocean!' }
    ]
  },
  neptune: {
    title: 'NEPTUNE SUPERSONIC PROBE',
    maxDepth: 280, unit: 'km', maxBar: 42, maxWind: 2100, startTemp: -214, endTemp: 185,
    layers: [
      { at: 0.20, name: 'Supersonic Methane Cirrus', note: 'Fastest winds in the Solar System: 2,100 km/h!' },
      { at: 0.56, name: 'Deep Azure H₂S Storm Deck', note: 'Cyclonic dark vortex currents powered by internal heat' },
      { at: 0.90, name: 'High-Pressure Diamond-Rain Zone', note: 'Crushing pressure splits methane into sparkling carbon diamonds!' }
    ]
  },
  sun: {
    title: 'PARKER SOLAR CORONA PROBE',
    maxDepth: 4800, unit: 'km', maxBar: 0.12, barLabel: 'Gauss×1k', maxWind: 700000, startTemp: 1200000, endTemp: 5500,
    layers: [
      { at: 0.20, name: 'Outer Million-Degree Corona', note: 'Superheated magnetic plasma blazing past 1,000,000 °C!' },
      { at: 0.56, name: 'Chromosphere Transition Zone', note: 'Spicule plasma jets surging along magnetic loops' },
      { at: 0.90, name: 'Photosphere Granulation Surface', note: 'Boiling 5,500 °C convection cells radiating sunlight to Earth!' }
    ]
  }
};

// ============================================================================
// Surface Toys & Interactive World Physics (mixed into PlanetSurfaceWorld)
// ============================================================================
Object.assign(PlanetSurfaceWorld.prototype, {
  _buildSurfaceToys() {
    this.geysers = [];
    this.dustDevils = [];
    this.activeProbe = null;
    this.toyLiftCD = 0;

    const toy = this.spec.toy;
    if (toy === 'cryoGeysers' || toy === 'thermalVents' || toy === 'methaneSeeps') {
      const isThermal = toy === 'thermalVents';
      const isMethane = toy === 'methaneSeeps';
      const colA = isThermal ? 0xff7b28 : isMethane ? 0xf5b856 : 0xb8f8ff;
      const colB = isThermal ? 0xffe46b : isMethane ? 0x62d8ff : 0x52dcff;
      const sitesByWorld = {
        europa: [[26, -22], [-15, -24], [18, -2]],
        pluto: [[34, -14], [-18, -28], [16, 0]],
        ceres: [[33, -14], [-18, -24]],
        haumea: [[18, -20], [-20, -26]],
        eris: [[16, -22], [-18, -24]],
        comet: [[0, -34], [-16, -20], [18, -18]],
        venus: [[18, -22], [-18, -22], [1, -38]],
        titan: [[18, -24], [-18, -24]]
      };
      const sites = sitesByWorld[this.bodyId] || [[18, -20], [-18, -22]];

      const plumeMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uColA: { value: new THREE.Color(colA) },
          uColB: { value: new THREE.Color(colB) },
          uTime: GLOBAL_TIME
        },
        vertexShader: `
          varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vN = normalize(mat3(modelMatrix) * normal);
            vV = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uColA, uColB; uniform float uTime;
          varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main() {
            float y = vUv.y;
            float surge = 0.55 + 0.45 * sin(y * 18.0 - uTime * 9.5 + sin(vUv.x * 18.0) * 1.4);
            float streak = 0.5 + 0.5 * sin(vUv.x * 32.0 + y * 5.0 - uTime * 3.0);
            float soft = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 0.75);
            float env = smoothstep(0.0, 0.12, y) * pow(1.0 - y, 1.35);
            float a = env * soft * surge * (0.45 + 0.55 * streak) * 0.72;
            vec3 col = mix(uColA, uColB, y) * 1.3;
            gl_FragColor = vec4(col * a, a);
          }
        `
      });

      const rimMat = sciFiMat(isThermal ? 0x3b180c : 0xd8f2ff, {
        roughness: isThermal ? 0.8 : 0.2,
        emissive: colA, emissiveIntensity: isThermal ? 0.55 : 0.25
      });

      sites.forEach(([gx, gz], idx) => {
        const gy = this.getHeight(gx, gz);
        const grp = new THREE.Group();
        grp.position.set(gx, gy, gz);
        // Sculpted vent crater collar + glowing throat ring
        addPart(grp, GEO.torus, rimMat, [0, 0.28, 0], { scale: [2.5, 2.5, 1.2], rot: [Math.PI / 2, 0, 0] });
        addPart(grp, GEO.disc, new THREE.MeshBasicMaterial({ color: colA, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 0.14, 0], { scale: 2.1, rot: [-Math.PI / 2, 0, 0] });
        const ring = addPart(grp, GEO.torusUltraThin, holoRingMat(colB, 0.72, 6, 2.5), [0, 0.42, 0], { scale: 3.6, rot: [Math.PI / 2, 0, 0] });
        // Tall surging cryo-vapor / thermal plume column (flares slightly upward!)
        const height = isThermal ? 22 : isMethane ? 18 : 28;
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.15, height, 18, 1, true), plumeMat);
        colMesh.position.y = height * 0.5;
        grp.add(colMesh);
        this.worldGroup.add(grp);
        this.geysers.push({
          id: `${this.bodyId}_g${idx}`, x: gx, y: gy, z: gz, r: 4.0,
          isThermal, isMethane, colA, colB, grp, colMesh, ring,
          phase: idx * 2.1, cd: 0, ridden: false
        });
      });
    }

    if (toy === 'dustDevils') {
      // 3 live swirling Martian Dust Devils roaming the dusty plains!
      const devilMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main() {
            vUv = uv;
            vec3 p = position;
            float sway = sin(uv.y * 4.5 - uTime * 2.8) * uv.y * 1.4;
            p.x += sway;
            p.z += cos(uv.y * 4.0 - uTime * 2.2) * uv.y * 1.0;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vN = normalize(mat3(modelMatrix) * normal);
            vV = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main() {
            float spiral = 0.5 + 0.5 * sin(vUv.x * 26.0 + vUv.y * 16.0 - uTime * 8.5);
            float fine = 0.6 + 0.4 * cos(vUv.x * 48.0 - vUv.y * 10.0 + uTime * 11.0);
            float soft = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 0.85);
            float env = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
            float a = env * soft * (0.28 + 0.44 * spiral * fine) * 0.64;
            vec3 col = mix(vec3(0.76, 0.36, 0.20), vec3(0.96, 0.66, 0.44), vUv.y * 0.7 + spiral * 0.3);
            gl_FragColor = vec4(col, a);
          }
        `
      });
      const orbits = [
        { cx: -16, cz: -20, rx: 14, rz: 10, spd: 0.24, phase: 0.2, h: 24 },
        { cx: 20, cz: -22, rx: 12, rz: 14, spd: -0.20, phase: 2.1, h: 28 },
        { cx: 14, cz: -4, rx: 10, rz: 8, spd: 0.28, phase: 4.3, h: 19 }
      ];
      orbits.forEach((o, idx) => {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 1.1, o.h, 20, 8, true), devilMat);
        outer.position.y = o.h * 0.5;
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.5, o.h * 0.88, 14, 6, true), devilMat);
        inner.position.y = o.h * 0.44;
        const dustBase = addPart(g, GEO.disc, new THREE.MeshBasicMaterial({ map: TEX_STAR, color: 0xe89c68, transparent: true, opacity: 0.42, depthWrite: false }), [0, 0.16, 0], { scale: 4.8, rot: [-Math.PI / 2, 0, 0] });
        g.add(outer, inner);
        this.worldGroup.add(g);
        this.dustDevils.push({ ...o, id: `mars_dd${idx}`, g, outer, inner, dustBase, x: o.cx, z: o.cz, cd: 0 });
      });
    }
  },

  _updateSurfaceToys(dt, t, callbacks) {
    this.toyLiftCD = Math.max(0, this.toyLiftCD - dt);
    const jetMult = typeof getGearBonus === 'function' ? getGearBonus('geyserMult') : 1;

    // 1. Cryovolcano Geysers / Venus Thermal Vents / Titan Methane Seeps
    for (const g of this.geysers) {
      g.cd = Math.max(0, g.cd - dt);
      const surge = 0.86 + 0.24 * Math.sin(t * 2.8 + g.phase);
      g.colMesh.scale.set(0.95 + Math.sin(t * 4 + g.phase) * 0.1, surge, 0.95 + Math.cos(t * 4 + g.phase) * 0.1);
      g.ring.rotation.z = t * 1.8;

      if (Math.random() < 0.42 * quality.tier.particles) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 1.4;
        this.fx.spawn(new THREE.Vector3(g.x + Math.cos(a) * r, g.y + 0.6 + Math.random() * 2, g.z + Math.sin(a) * r), {
          color: Math.random() < 0.5 ? g.colA : g.colB,
          size: g.isThermal ? 0.55 : 0.65,
          life: 1.05, drag: 0.25,
          vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, (g.isThermal ? 14 : 20) * surge, (Math.random() - 0.5) * 2.2)
        });
      }

      const d = Math.hypot(this.pos.x - g.x, this.pos.z - g.z);
      const dy = this.pos.y - g.y;
      if (d < g.r + (this.inRover ? 1.2 : 0) && dy > -1.5 && dy < 16 && g.cd <= 0 && this.toyLiftCD <= 0) {
        g.cd = 1.6;
        this.toyLiftCD = 0.9;
        const baseLaunch = g.isThermal ? 24 : g.isMethane ? 21 : clamp(22 + (10 - this.spec.gravity) * 1.1, 21, 30);
        this.velY = Math.max(this.velY, baseLaunch * jetMult);
        this.grounded = false;
        this.highCeilT = 5.5; // allow thrilling high-altitude low-G flight arc!
        const firstRide = !g.ridden;
        g.ridden = true;
        this.fx.burst(new THREE.Vector3(g.x, g.y + 1.2, g.z), {
          count: 34, speed: 11, size: 0.62, life: 0.95, colors: [g.colA, g.colB, 0xffffff]
        });
        callbacks?.onGeyserRide?.(g, firstRide);
      }
    }

    // 2. Swirling Martian Dust Devils
    for (const dd of this.dustDevils) {
      dd.cd = Math.max(0, dd.cd - dt);
      const a = t * dd.spd + dd.phase;
      dd.x = dd.cx + Math.cos(a) * dd.rx;
      dd.z = dd.cz + Math.sin(a) * dd.rz;
      const y = this.getHeight(dd.x, dd.z);
      dd.g.position.set(dd.x, y, dd.z);
      dd.outer.rotation.y += dt * 4.2;
      dd.inner.rotation.y -= dt * 6.4;
      dd.dustBase.scale.setScalar(4.4 + Math.sin(t * 7 + dd.phase) * 0.7);

      if (Math.random() < 0.36 * quality.tier.particles) {
        const pa = t * 8 + Math.random() * 6.28;
        const pr = 1.2 + Math.random() * 2.4;
        this.fx.spawn(new THREE.Vector3(dd.x + Math.cos(pa) * pr, y + 0.5 + Math.random() * 6, dd.z + Math.sin(pa) * pr), {
          color: 0xe69564, size: 0.72, life: 0.75, normal: true, opacity: 0.48, drag: 0.6,
          vel: new THREE.Vector3(-Math.sin(pa) * 5, 7 + Math.random() * 5, Math.cos(pa) * 5)
        });
      }

      const dx = this.pos.x - dd.x, dz = this.pos.z - dd.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 5.6 && this.pos.y - y < 18) {
        // Gentle swirling tangential push + upward thermal kick!
        const inv = 1 / Math.max(dist, 0.3);
        const tx = -dz * inv, tz = dx * inv;
        this.vel.x += tx * 16 * dt;
        this.vel.z += tz * 16 * dt;
        if (dist < 3.6 && dd.cd <= 0 && this.toyLiftCD <= 0) {
          dd.cd = 2.4;
          this.toyLiftCD = 1.1;
          this.velY = Math.max(this.velY, 17.5 * jetMult);
          this.grounded = false;
          this.highCeilT = 4.0;
          this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), {
            count: 24, speed: 9, size: 0.58, life: 0.85, normal: true, colors: [0xe69564, 0xc86438]
          });
          callbacks?.onDustDevil?.(dd);
        }
      }
    }

    // 3. Active Atmospheric Drop-Probe animation & live telemetry stream
    if (this.activeProbe) {
      const pr = this.activeProbe;
      pr.t += dt;
      const dur = pr.duration;
      const u = clamp(pr.t / dur, 0, 1);

      // Parabolic launch arch off the deck edge -> plummet deep into storm layers!
      if (pr.mesh) {
        pr.vel.y -= 11.5 * dt;
        pr.vel.x *= Math.exp(-0.45 * dt);
        pr.vel.z *= Math.exp(-0.45 * dt);
        pr.mesh.position.addScaledVector(pr.vel, dt);
        pr.mesh.rotation.y += dt * 4.5;
        pr.ring.scale.setScalar(1.2 + Math.sin(t * 14) * 0.25);
        if (Math.random() < 0.7 && pr.mesh.position.y > -40) {
          this.fx.spawn(pr.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0)), {
            color: this.spec.accent || 0x58e8ff, size: 0.5, life: 0.7, drag: 0.5,
            vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 3.2, (Math.random() - 0.5) * 1.4)
          });
        }
      }

      const prof = pr.profile;
      // Fire layer discoveries as probe crosses real atmospheric thresholds
      for (let i = 0; i < prof.layers.length; i++) {
        if (!pr.hitLayers[i] && u >= prof.layers[i].at) {
          pr.hitLayers[i] = true;
          pr.onLayer?.(i, prof.layers[i], prof);
        }
      }
      pr.onTick?.(u, prof);

      if (u >= 1) {
        if (pr.mesh) { this.worldGroup.remove(pr.mesh); disposeTree(pr.mesh); pr.mesh = null; }
        const done = pr.onComplete;
        this.activeProbe = null;
        done?.(prof);
      }
    }
  },

  // Toggle deployable Hover-Rover on solid worlds (V key / ROVER button)
  toggleRover(force) {
    if (!this.active || this.spec.mode !== 'solid' || !this.rover) return false;
    const next = force !== undefined ? !!force : !this.inRover;
    if (next === this.inRover) return this.inRover;
    this.inRover = next;
    this.rover.root.visible = next;
    this.roverSteer = 0;
    this.fx.burst(this.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), {
      count: 26, speed: 6.5, size: 0.45, life: 0.65, colors: [0x58dcff, 0xffd24a, 0xffffff]
    });
    if (next) {
      this.rover.root.position.copy(this.pos);
      this.rover.root.rotation.set(0, this.yaw, 0);
      if (this.shadow) this.shadow.scale.set(2.0, 2.5, 1);
    } else {
      this.astronaut.root.scale.set(1, 1, 1);
      if (this.shadow) this.shadow.scale.setScalar(1.0);
    }
    return this.inRover;
  },

  // Launch an Atmospheric Drop-Probe off a cloud-deck world!
  launchDropProbe({ onLayer, onTick, onComplete } = {}) {
    if (!this.active || this.spec.mode !== 'clouddeck') return false;
    if (this.activeProbe) return 'busy';
    const profile = PROBE_PROFILES[this.bodyId] || PROBE_PROFILES.jupiter;

    // Pick outward launch direction off nearest deck edge (or forward from camera!)
    let dirX = -Math.sin(this.camYaw), dirZ = -Math.cos(this.camYaw);
    const hubs = [{ x: 0, z: 14 }, ...this.spec.features.map(f => ({ x: f.x, z: f.z }))];
    let near = hubs[0], bestD = Infinity;
    for (const h of hubs) {
      const d = Math.hypot(this.pos.x - h.x, this.pos.z - h.z);
      if (d < bestD) { bestD = d; near = h; }
    }
    if (bestD > 3.5) {
      dirX = (this.pos.x - near.x) / bestD;
      dirZ = (this.pos.z - near.z) / bestD;
    }

    // Build sleek 3D glowing science drop-probe mesh
    const grp = new THREE.Group();
    const acc = this.spec.accent || 0x58dcff;
    const shieldM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.82 });
    const goldM = sciFiMat(0xffc847, { roughness: 0.18, metalness: 0.92 });
    const glowM = new THREE.MeshBasicMaterial({ color: acc });
    addPart(grp, GEO.cone, shieldM, [0, -0.35, 0], { scale: [0.78, 0.55, 0.78], rot: [Math.PI, 0, 0] }); // heat shield
    addPart(grp, GEO.cyl, goldM, [0, 0.18, 0], { scale: [0.52, 0.58, 0.52] });
    addPart(grp, GEO.sphere, glowM, [0, 0.62, 0], { scale: 0.24 });
    const ring = addPart(grp, GEO.torusThin, holoRingMat(acc, 0.95, 6, 4.0), [0, 0.22, 0], { scale: 0.88, rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(grp, GEO.box, shieldM, [Math.cos(a) * 0.62, 0.36, Math.sin(a) * 0.62], { scale: [0.06, 0.42, 0.32], rot: [0, -a, 0] });
    }
    grp.position.set(this.pos.x + dirX * 2.2, this.pos.y + 1.8, this.pos.z + dirZ * 2.2);
    this.worldGroup.add(grp);

    this.fx.burst(grp.position.clone(), { count: 28, speed: 8, size: 0.48, life: 0.75, colors: [acc, 0xffffff, 0xffd24a] });

    this.activeProbe = {
      mesh: grp, ring,
      vel: new THREE.Vector3(dirX * 15.5, 9.2, dirZ * 15.5),
      t: 0, duration: 7.2,
      profile,
      hitLayers: [false, false, false],
      onLayer, onTick, onComplete
    };
    return true;
  },

  // Compute local ground pitch & roll normal for the Hover-Rover chassis
  _sampleTerrainTilt(x, z, yaw) {
    const eps = 1.25;
    const fx = Math.sin(yaw) * eps, fz = Math.cos(yaw) * eps;
    const rx = Math.cos(yaw) * eps, rz = -Math.sin(yaw) * eps;
    const hF = this.getHeight(x + fx, z + fz), hB = this.getHeight(x - fx, z - fz);
    const hR = this.getHeight(x + rx, z + rz), hL = this.getHeight(x - rx, z - rz);
    return {
      pitch: clamp(Math.atan2(hB - hF, eps * 2), -0.45, 0.45),
      roll: clamp(Math.atan2(hL - hR, eps * 2), -0.38, 0.38)
    };
  }
});
