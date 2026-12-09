// ============================================================================
// 03-solar-world.js — Spacious 3D Solar System, belts, comet, collectibles & radar
// ============================================================================

const ORBIT_TRACK_OPACITY = { quiet: 0.34, tactical: 0.72, moonQuiet: 0.26, moonTactical: 0.58 };

class SolarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map(); // id -> { def, group, mesh, worldPos, radius, orbitR, angle, parentId }
    this.moons = [];
    this.orbitRings = [];
    this.moonOrbitRings = [];
    this.orbitsEnabled = typeof SAVE === 'undefined' || SAVE.orbitsOn !== false;
    this._tacticalOrbits = false;
    this.crystals = [];
    this.debris = [];
    this.dynamicGroup = new THREE.Group();
    scene.add(this.dynamicGroup);
    this.crystalField = new CrystalField(scene, 1); // retained stub; v4 removes scattered space crystals
    this._tmpV = new THREE.Vector3();

    this.buildStarfield();
    this.nebulaDome = createNebulaSkyDome(125000);
    scene.add(this.nebulaDome);
    this.buildSolarSystem();
    this.buildAsteroidBelts();
    this.buildNeighborSystems();
    this.buildHalleyComet();
  }

  // Starfield + nebula are a sky backdrop: keep them centered on the camera so
  // the spacious system can never fly past them.
  followSky(pos) {
    this.stars.position.copy(pos);
    this.nebulaDome.position.copy(pos);
  }

  // Razor-sharp multi-spectral GPU starfield (O/B/A/F/G/K/M spectral classes,
  // realistic power-law apparent magnitude, dense tilted Milky Way river, crisp diffraction)
  buildStarfield() {
    const rng = makeRng(42077);
    const total = 3900;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const sz = new Float32Array(total);
    const phase = new Float32Array(total);
    const starPalette = [
      new THREE.Color(0x9ecaff), // O/B blue-white
      new THREE.Color(0xcce2ff), // B/A crisp ice-white
      new THREE.Color(0xf6f9ff), // A pure white
      new THREE.Color(0xfff4d6), // F/G ivory-gold
      new THREE.Color(0xffcfa0), // K amber
      new THREE.Color(0xff9b7d)  // M pale red-orange
    ];

    const tiltC = Math.cos(0.61), tiltS = Math.sin(0.61); // matches nebula galactic plane
    for (let i = 0; i < total; i++) {
      let x, y, z;
      const inMilkyWay = i < 1650;
      const dist = 108000 + rng() * 10000;
      if (inMilkyWay) {
        const theta = rng() * Math.PI * 2;
        const spread = (rng() - 0.5) * 0.24 + (rng() - 0.5) * 0.14;
        const gx = Math.cos(theta) * Math.cos(spread) * dist;
        const gy = Math.sin(spread) * dist;
        const gz = Math.sin(theta) * Math.cos(spread) * dist;
        x = gx;
        y = gy * tiltC - gz * tiltS;
        z = gy * tiltS + gz * tiltC;
      } else {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u) * dist;
        x = r * Math.cos(theta);
        y = u * dist;
        z = r * Math.sin(theta);
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      // Realistic magnitude distribution: thousands of faint pinpoints, select crisp hero stars
      const mag = Math.pow(rng(), 4.2);
      const isHero = i >= total - 95;
      const bright = isHero ? (0.95 + rng() * 0.48) : (0.32 + mag * 0.95);
      const sc = starPalette[Math.floor(Math.pow(rng(), 0.88) * starPalette.length)];
      col[i * 3] = sc.r * bright;
      col[i * 3 + 1] = sc.g * bright;
      col[i * 3 + 2] = sc.b * bright;
      sz[i] = isHero ? (4.0 + rng() * 3.2) : (1.15 + mag * 2.9);
      phase[i] = rng() * 6.283;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uDpr;
        varying vec3 vCol;
        varying float vHero;
        void main() {
          float tw = 0.90 + 0.10 * sin(uTime * (1.2 + fract(aPhase) * 2.2) + aPhase * 11.0);
          vCol = color * tw;
          vHero = smoothstep(3.6, 5.8, aSize);
          gl_PointSize = clamp(aSize * uDpr, 1.0, 12.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vCol;
        varying float vHero;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float core = exp(-r * r * 52.0);
          float halo = exp(-r * 8.0) * 0.28;
          float spike = (exp(-abs(d.x) * 38.0) * exp(-abs(d.y) * 6.5) + exp(-abs(d.y) * 38.0) * exp(-abs(d.x) * 6.5)) * vHero * 0.42;
          float a = core + halo + spike;
          if (a < 0.01) discard;
          vec3 c = vCol * a + vec3(1.0) * core * core * vHero * 0.45;
          gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
        }`
    });
    this.stars = new THREE.Points(geo, mat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  setOrbitVisibility(tactical) {
    this._tacticalOrbits = !!tactical;
    const O = ORBIT_TRACK_OPACITY;
    const show = this.orbitsEnabled || this._tacticalOrbits;
    for (const tr of this.orbitRings) {
      const mul = tr.userData.opMul || 1.0;
      tr.visible = show;
      tr.material.uniforms.uOpacity.value = show ? (this._tacticalOrbits ? O.tactical : O.quiet) * mul : 0;
    }
    for (const tr of this.moonOrbitRings) {
      tr.visible = show;
      tr.material.uniforms.uOpacity.value = show ? (this._tacticalOrbits ? O.moonTactical : O.moonQuiet) : 0;
    }
  }

  setOrbitsEnabled(on) {
    this.orbitsEnabled = !!on;
    this.setOrbitVisibility(this._tacticalOrbits);
  }

  buildSolarSystem() {
    for (const def of SOLAR_BODIES) {
      const group = new THREE.Group();
      this.scene.add(group);

      // Subtle, crisp anti-aliased orbital track in ecliptic plane (ON by default; boosted in Tactical Overlay)
      if (def.orbitR > 0) {
        const isMajor = def.category === 'planet';
        const band = clamp(def.orbitR * 0.032, 24, 180);
        const col = isMajor ? 0x8acaf8 : 0x7d9ec8;
        const opMul = isMajor ? 1.0 : 0.72;
        const track = new THREE.Mesh(
          hairlineRingGeo(def.orbitR, band, 360),
          hairlineMat(col, ORBIT_TRACK_OPACITY.quiet * opMul, 'ring', isMajor ? 1.4 : 1.15)
        );
        track.userData.opMul = opMul;
        track.visible = this.orbitsEnabled;
        track.scale.setScalar(def.orbitR);
        track.rotation.x = -Math.PI / 2;
        this.scene.add(track);
        this.orbitRings.push(track);
      }

      // Tilt pivot (accurate axial obliquity!)
      const tiltPivot = new THREE.Group();
      tiltPivot.rotation.z = THREE.MathUtils.degToRad(def.tilt || 0);
      group.add(tiltPivot);

      const atmoMap = {
        venus: 0xffd890, earth: 0x5aa8ff, mars: 0xf09a6a, jupiter: 0xf0c08a, saturn: 0xf2d9a0,
        uranus: 0x9af4ff, neptune: 0x5f8cff, pluto: 0x9cc4ff, planet_nine: 0x6ea0ff
      };
      const atmoStrMap = { venus: 0.95, earth: 0.85, mars: 0.5, jupiter: 0.5, saturn: 0.45, uranus: 0.7, neptune: 0.75, pluto: 0.35, planet_nine: 0.62 };
      const ringTex = def.rings ? makeRingTexture(!!def.rings.faint) : null;
      if (ringTex) markShared(ringTex);
      const mat = makePlanetMaterial(def.id, {
        radius: def.radius, ringTex,
        ringR: def.rings ? [def.rings.inner / def.radius, def.rings.outer / def.radius] : null
      });
      const mesh = new THREE.Mesh(GEO.sphereHi, mat);
      if (def.ellipsoid) {
        mesh.scale.set(def.radius * def.ellipsoid[0], def.radius * def.ellipsoid[1], def.radius * def.ellipsoid[2]);
      } else {
        mesh.scale.setScalar(def.radius);
      }
      mesh.userData.bodyId = def.id;
      tiltPivot.add(mesh);

      // v3: swirling procedural cloud shell (crisp, animated, sun-lit)
      let cloudMesh = null;
      if (def.id === 'earth') {
        cloudMesh = new THREE.Mesh(GEO.sphereHi, markShared(makeCloudMaterial()));
        cloudMesh.scale.setScalar(def.radius * 1.018);
        tiltPivot.add(cloudMesh);
      }

      // Sun: streamer corona billboard (the optical lens flare lives in the composite pass)
      if (def.id === 'sun') {
        const corona = makeCoronaSprite(def.radius * 3.8, 0xffb84a, 1.0);
        group.add(corona);
        this.sunCorona = corona;
        const halo = makeCoronaSprite(def.radius * 7.2, 0xff7a20, 0.35);
        group.add(halo);
        this.sunHalo = halo;
      }

      if (atmoMap[def.id]) group.add(createAtmosphereShell(def.radius, atmoMap[def.id], atmoStrMap[def.id] * 0.95));

      // Planetary ring systems: lit by the sun, with the planet's shadow across them
      if (def.rings) {
        const rGeo = new THREE.RingGeometry(def.rings.inner, def.rings.outer, 160, 2);
        const posAttr = rGeo.attributes.position;
        const uvAttr = rGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const dist = Math.hypot(posAttr.getX(i), posAttr.getY(i));
          uvAttr.setXY(i, clamp((dist - def.rings.inner) / (def.rings.outer - def.rings.inner), 0, 1), 0.5);
        }
        const ringMesh = new THREE.Mesh(rGeo, makeRingMaterial(ringTex, def.radius * (def.ellipsoid ? def.ellipsoid[1] : 1), PLANET_SUN, def.rings.faint ? 0.75 : 1));
        ringMesh.rotation.x = -Math.PI / 2;
        tiltPivot.add(ringMesh);
      }

      // v4: No floating 3D name pills cluttering deep space — diegetic EVE hairline brackets handle target readout!

      const angle = def.startAngle || 0;
      group.position.set(Math.cos(angle) * def.orbitR, 0, Math.sin(angle) * def.orbitR);

      const rec = {
        id: def.id, def, group, mesh, cloudMesh, tiltPivot, angle,
        orbitR: def.orbitR, radius: def.radius,
        worldPos: group.position.clone()
      };
      this.bodies.set(def.id, rec);

      // Build Moons orbiting this planet!
      if (def.moons) {
        for (const mdef of def.moons) {
          const mGroup = new THREE.Group();
          group.add(mGroup);

          // Crisp subtle moon orbit hairline (generous carrier band prevents grazing-angle dropout)
          const moBand = clamp(mdef.dist * 0.06, 3.0, 22);
          const moTrack = new THREE.Mesh(hairlineRingGeo(mdef.dist, moBand, 128), hairlineMat(0x90c8f0, ORBIT_TRACK_OPACITY.moonQuiet, 'ring', 1.2));
          moTrack.visible = this.orbitsEnabled;
          moTrack.scale.setScalar(mdef.dist);
          moTrack.rotation.x = -Math.PI / 2;
          group.add(moTrack);
          this.moonOrbitRings.push(moTrack);

          const usePlanetShader = !!PLANET_PARAMS[mdef.id] || !mdef.potato;
          const mGeo = (mdef.potato && !PLANET_PARAMS[mdef.id]) ? GEO.dodeca : GEO.sphere;
          const mMat = usePlanetShader
            ? makePlanetMaterial(mdef.id, { radius: mdef.radius })
            : sciFiMat(mdef.color, { roughness: 0.75, metalness: 0.08 });
          const mMesh = new THREE.Mesh(mGeo, mMat);
          if (mdef.potato) mMesh.scale.set(mdef.radius * 1.25, mdef.radius * 0.85, mdef.radius * 0.96);
          else mMesh.scale.setScalar(mdef.radius);
          mMesh.userData.bodyId = mdef.id;
          mGroup.add(mMesh);

          const ma = mdef.startAngle || 0;
          mGroup.position.set(Math.cos(ma) * mdef.dist, 0, Math.sin(ma) * mdef.dist);

          const mRec = {
            id: mdef.id, def: mdef, group: mGroup, mesh: mMesh, parentId: def.id,
            dist: mdef.dist, angle: ma, orbitSpeed: mdef.orbitSpeed, radius: mdef.radius,
            worldPos: new THREE.Vector3()
          };
          this.moons.push(mRec);
          this.bodies.set(mdef.id, mRec);
        }
      }
    }
  }

  // Main Asteroid Belt (between Mars & Jupiter), Kuiper Belt (beyond Neptune),
  // Jupiter & Neptune L4/L5 Trojan Swarms (±60° ahead/behind), and Inner Oort Cloud halo
  buildAsteroidBelts() {
    const rng = makeRng(9091);
    const beltMat = markShared(rockInstancedMat(0xffffff, { sunPos: PLANET_SUN }));
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();

    // Realistic power-law size distribution so belt rocks are genuinely visible yet smaller than Hygiea/Vesta/Ceres!
    const makeBelt = (count, rMin, rMax, ySpread, colArr, minS, maxS, sphericalBand = false, power = 2.35) => {
      const inst = new THREE.InstancedMesh(GEO.dodeca, beltMat, count);
      inst.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const r = rMin + rng() * (rMax - rMin);
        const y = sphericalBand
          ? Math.sin((rng() - 0.5) * Math.PI) * (ySpread * 0.5)
          : (rng() - 0.5) * ySpread;
        const rHoriz = sphericalBand ? Math.sqrt(Math.max(0, r * r - y * y)) : r;
        const s = minS + Math.pow(rng(), power) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(angle) * rHoriz, y, Math.sin(angle) * rHoriz);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return { inst };
    };

    // Volumetric shimmering zodiacal dust & distant-asteroid band (gives the Asteroid & Kuiper Belts unmistakable presence!)
    const makeDustBand = (rIn, rOut, colWarm, colCool, peakAlpha, kirkwood = false) => {
      const geo = new THREE.RingGeometry(rIn, rOut, 256, 2);
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i), y = posAttr.getY(i);
        const rad = Math.hypot(x, y);
        const u = clamp((rad - rIn) / Math.max(1, rOut - rIn), 0, 1);
        const ang = (Math.atan2(y, x) / (Math.PI * 2)) + 0.5;
        uvAttr.setXY(i, u, ang);
      }
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: {
          uTime: GLOBAL_TIME,
          uWarm: { value: new THREE.Color(colWarm) },
          uCool: { value: new THREE.Color(colCool) },
          uAlpha: { value: peakAlpha },
          uKirk: { value: kirkwood ? 1.0 : 0.0 }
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
          uniform float uTime, uAlpha, uKirk; uniform vec3 uWarm, uCool;
          varying vec2 vUv; varying vec3 vW;
          float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
          float n2(vec2 p){
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            float u = vUv.x;
            float env = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.82, u);
            float dc = (u - 0.48) * 2.35;
            float core = exp(-(dc * dc));
            // Authentic Jupiter Kirkwood resonance gaps (3:1 & 5:2) in the Main Asteroid Belt
            float g1 = (u - 0.30) * 30.0;
            float g2 = (u - 0.62) * 32.0;
            float gap = 1.0 - uKirk * (0.48 * exp(-(g1 * g1)) + 0.38 * exp(-(g2 * g2)));
            float ang = vUv.y * 6.2831853;
            vec2 flow = vec2(u * 14.0, ang * 9.0 + uTime * 0.015);
            float wisps = 0.55 + 0.45 * n2(flow) * (0.7 + 0.3 * n2(flow * 2.4 + 4.1));
            float camD = length(cameraPosition - vW);
            // Smooth circular micro-motes (never flat square tiles!) that fade out up close where real 3D rocks shine
            vec2 g1p = vec2(u * 120.0, vUv.y * 1800.0);
            vec2 c1 = floor(g1p);
            vec2 f1 = fract(g1p) - vec2(0.25 + 0.5 * h2(c1 + 1.3), 0.25 + 0.5 * h2(c1 + 9.7));
            float d1 = dot(f1, f1);
            float sp1 = exp(-d1 * 42.0) * step(0.84, h2(c1 + 3.7));
            vec2 g2p = vec2(u * 72.0 + 7.3, vUv.y * 1050.0);
            vec2 c2 = floor(g2p);
            vec2 f2 = fract(g2p) - vec2(0.25 + 0.5 * h2(c2 + 5.1), 0.25 + 0.5 * h2(c2 + 2.9));
            float d2 = dot(f2, f2);
            float sp2 = exp(-d2 * 38.0) * step(0.88, h2(c2 + 11.4));
            float farSpark = smoothstep(130.0, 380.0, camD);
            float sparkle = (sp1 * 0.85 + sp2 * 0.55) * env * farSpark;
            // Smooth volumetric dust sheen softens gracefully inside the belt so 3D tumbling rocks take center stage
            float dustFade = mix(0.18, 1.0, smoothstep(55.0, 260.0, camD));
            float a = (env * (0.28 + 0.72 * core) * wisps * gap * uAlpha * dustFade) + sparkle * uAlpha * 1.85;
            if (a < 0.002) discard;
            vec3 col = mix(uCool, uWarm, clamp(0.35 + 0.65 * wisps, 0.0, 1.0)) + vec3(0.95, 0.92, 0.84) * sparkle * 0.75;
            gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.58));
          }`
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };

    // Main Asteroid Belt between Mars (1023 u) & Jupiter (1892 u):
    // 3,600 tumbling silicate/metallic asteroids (0.38..1.85 u — smaller than 10 Hygiea/Vesta/Ceres!)
    // + a shimmering volumetric zodiacal dust band with Kirkwood resonance gaps.
    const beltCols = [0xaba296, 0xc4b9ab, 0x8f877f, 0xd4c8b8, 0x9aa4b0];
    this.mainBelt = makeBelt(2200, 106 * ORBIT_SCALE, 150 * ORBIT_SCALE, 46, beltCols, 0.38, 1.68, false, 2.25);
    this.mainBeltCore = makeBelt(1400, 114 * ORBIT_SCALE, 141 * ORBIT_SCALE, 20, beltCols, 0.45, 1.85, false, 2.05);
    this.mainBeltBand = makeDustBand(104 * ORBIT_SCALE, 152 * ORBIT_SCALE, 0xd8c3a2, 0x9fb0c8, 0.21, true);

    // Icy Kuiper Belt & Scattered Disc beyond Neptune (3,800 frosted KBOs in outer + classical core + icy dust band)
    const kuiperCols = [0xa8d4f0, 0xdcf0ff, 0x89b4d6, 0xd8c0bc, 0xc4b8d8];
    this.kuiperBelt = makeBelt(2200, 364 * ORBIT_SCALE, 560 * ORBIT_SCALE, 105, kuiperCols, 0.55, 2.25, false, 2.25);
    this.kuiperCore = makeBelt(1600, 395 * ORBIT_SCALE, 520 * ORBIT_SCALE, 42, kuiperCols, 0.62, 2.45, false, 2.05);
    this.kuiperBand = makeDustBand(360 * ORBIT_SCALE, 568 * ORBIT_SCALE, 0xa8d8ff, 0x8b98d8, 0.22, false);

    // L4 (+60°) & L5 (-60°) Trojan Asteroid Swarms sharing beltMat (zero leak)
    const makeTrojan = (count, orbitR, colArr, rSpread = 26, ySpread = 18, minS = 0.11, maxS = 0.40) => {
      const inst = new THREE.InstancedMesh(GEO.dodeca, beltMat, count);
      inst.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        // Triangular distribution clusters rocks densely around the Lagrange point with tapered tadpole wings
        const dAng = (rng() + rng() - 1) * 0.28; // ±16° arc along host planet's orbit
        const r = orbitR + (rng() + rng() - 1) * rSpread;
        const y = (rng() + rng() - 1) * ySpread;
        const s = minS + Math.pow(rng(), 2.8) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(dAng) * r, y, Math.sin(dAng) * r);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return inst;
    };

    // Jupiter Trojans: 160 dusty dark-carbonaceous rocks each at L4 (+60°) & L5 (-60°)
    const trojanCols = [0x786e65, 0x8a7f74, 0x665e57, 0x94877b, 0x706760];
    const jup = this.bodies.get('jupiter');
    const jupOrbitR = jup?.orbitR || 172 * ORBIT_SCALE;
    this.trojanL4 = makeTrojan(160, jupOrbitR, trojanCols, 55, 36);
    this.trojanL5 = makeTrojan(160, jupOrbitR, trojanCols, 55, 36);
    if (jup) {
      // Three.js +Y rotation sends (cos a, 0, sin a) -> (cos(a - rotY), 0, sin(a - rotY))
      this.trojanL4.rotation.y = -(jup.angle + Math.PI / 3);
      this.trojanL5.rotation.y = -(jup.angle - Math.PI / 3);
    }

    // Neptune Trojans: 80 pale icy rocks each locked at L4 (+60°) & L5 (-60°) along Neptune's orbit
    const nepTrojanCols = [0xb6d4e8, 0xd8ebf7, 0x96b8d2, 0xc9dce8, 0xa8c6dc];
    const nep = this.bodies.get('neptune');
    const nepOrbitR = nep?.orbitR || 348 * ORBIT_SCALE;
    this.nepTrojanL4 = makeTrojan(80, nepOrbitR, nepTrojanCols, 75, 48, 0.12, 0.42);
    this.nepTrojanL5 = makeTrojan(80, nepOrbitR, nepTrojanCols, 75, 48, 0.12, 0.42);
    if (nep) {
      this.nepTrojanL4.rotation.y = -(nep.angle + Math.PI / 3);
      this.nepTrojanL5.rotation.y = -(nep.angle - Math.PI / 3);
    }

    // 3D Spherical Oort Cloud & Inner Hills Cloud enclosing the entire Solar System:
    // 1) 1,400 frosted 3D comet nuclei across a true spherical shell + 700 Hills-Cloud bodies near Sedna/Planet Nine
    const oortCols = [0xdcf4ff, 0xf2faff, 0xb8e0fc, 0xe8dcff, 0x9ed4f5];
    this.oortCloud = makeBelt(1400, 572 * ORBIT_SCALE, 670 * ORBIT_SCALE, 1050 * ORBIT_SCALE, oortCols, 0.65, 2.35, true, 2.1);
    this.oortHills = makeBelt(700, 585 * ORBIT_SCALE, 655 * ORBIT_SCALE, 180, oortCols, 0.62, 2.30, false, 2.05);

    // 2) 2,400 twinkling frozen Oort comet-nuclei glints wrapping the full 3D sphere
    const oCount = 2400;
    const oPos = new Float32Array(oCount * 3);
    const oCol = new Float32Array(oCount * 3);
    const oSz = new Float32Array(oCount);
    const oPh = new Float32Array(oCount);
    const oPal = [new THREE.Color(0x9be2ff), new THREE.Color(0xdcf6ff), new THREE.Color(0xc4b8ff), new THREE.Color(0x7fc4f5)];
    for (let i = 0; i < oCount; i++) {
      const r = (568 + rng() * 104) * ORBIT_SCALE;
      // Blend full-sphere distribution with gentle Hills-cloud equatorial enrichment
      const eqBias = i < 900 ? (rng() - 0.5) * 0.42 : (rng() * 2 - 1) * 0.96;
      const sinLat = clamp(eqBias, -0.96, 0.96);
      const cosLat = Math.sqrt(Math.max(0, 1 - sinLat * sinLat));
      const ang = rng() * Math.PI * 2;
      oPos[i * 3] = Math.cos(ang) * cosLat * r;
      oPos[i * 3 + 1] = sinLat * r;
      oPos[i * 3 + 2] = Math.sin(ang) * cosLat * r;
      const sc = oPal[Math.floor(rng() * oPal.length)];
      const br = 0.42 + Math.pow(rng(), 2.2) * 0.78;
      oCol[i * 3] = sc.r * br; oCol[i * 3 + 1] = sc.g * br; oCol[i * 3 + 2] = sc.b * br;
      oSz[i] = 1.6 + Math.pow(rng(), 2.6) * 3.2;
      oPh[i] = rng() * 6.283;
    }
    const oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
    oGeo.setAttribute('color', new THREE.Float32BufferAttribute(oCol, 3));
    oGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(oSz, 1));
    oGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(oPh, 1));
    const oMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aPhase;
        uniform float uTime, uDpr;
        varying vec3 vCol; varying float vFade;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float camR = length(cameraPosition);
          // Subtly luminous inside Sol, blooming crisply at the Oort frontier & when viewed from outside Sol!
          float innerBoost = mix(0.46, 0.96, smoothstep(2600.0, 5600.0, camR));
          float outerBoost = smoothstep(7200.0, 12000.0, camR) * 0.25;
          vFade = clamp(innerBoost + outerBoost, 0.0, 1.0);
          float tw = 0.80 + 0.20 * sin(uTime * (0.9 + fract(aPhase) * 1.8) + aPhase * 9.0);
          vCol = color * tw;
          gl_PointSize = clamp(aSize * uDpr * mix(0.85, 1.45, smoothstep(3200.0, 9500.0, camR)), 1.3, 9.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vFade;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          float core = exp(-r2 * 44.0);
          float halo = exp(-sqrt(r2) * 7.5) * 0.34;
          float a = (core + halo) * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCol * a, clamp(a, 0.0, 0.9));
        }`
    });
    this.oortGlints = new THREE.Points(oGeo, oMat);
    this.oortGlints.frustumCulled = false;
    this.scene.add(this.oortGlints);

    // 3) Ethereal 3D Spherical Volumetric Oort Cloud Veil enclosing the Solar System (seamless 3D noise)
    const shellR = 648 * ORBIT_SCALE;
    const shellGeo = new THREE.SphereGeometry(shellR, 56, 36);
    const shellMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME },
      vertexShader: `
        varying vec3 vDir; varying vec3 vW;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vDir; varying vec3 vW;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
          float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
          return mix(a, b, f.z);
        }
        void main() {
          vec3 d = normalize(vDir);
          float lat = abs(d.y);
          // Denser frosted Hills Cloud belt near the ecliptic + wispy 3D spherical dome across the poles
          float hills = exp(-lat * lat * 7.5);
          float dome = 0.34 + 0.66 * hills;
          vec3 q = d * 5.2 + vec3(uTime * 0.004, 0.0, -uTime * 0.003);
          float w1 = n3(q);
          float w2 = n3(q * 2.15 + vec3(4.2, 1.7, 6.3));
          float wisp = smoothstep(0.20, 0.86, w1 * 0.62 + w2 * 0.38);
          float camR = length(cameraPosition);
          float camDist = length(cameraPosition - vW);
          vec3 V = normalize(cameraPosition - vW);
          // Outside-view feathery 3D spherical cloud halo (soft outer edge — cosmic cloud, never a hard soap bubble!)
          float outside = smoothstep(6600.0, 10200.0, camR);
          float ndv = abs(dot(d, V));
          float softEdge = smoothstep(0.0, 0.24, ndv);
          float limb = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.45) * softEdge;
          float insideA = dome * wisp * mix(0.055, 0.175, smoothstep(2600.0, 5800.0, camR));
          float outsideA = (0.075 * dome * (0.45 + 0.55 * wisp) + 0.36 * limb * (0.50 + 0.50 * wisp)) * (0.72 + 0.28 * hills) * smoothstep(0.0, 0.12, ndv);
          float nearSoft = smoothstep(140.0, 750.0, camDist);
          float a = mix(insideA, outsideA, outside) * nearSoft;
          if (a < 0.002) discard;
          vec3 col = mix(vec3(0.46, 0.65, 0.98), vec3(0.70, 0.90, 1.0), clamp(hills * 0.55 + limb * outside * 0.55 + w2 * 0.35, 0.0, 1.0));
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.52));
        }`
    });
    this.oortShell = new THREE.Mesh(shellGeo, shellMat);
    this.oortShell.frustumCulled = false;
    this.scene.add(this.oortShell);
  }

  // Distant Neighboring Star Systems & their faint 3D Spherical Oort Clouds visible when flying outside Sol!
  buildNeighborSystems() {
    const rng = makeRng(77419);
    const defs = [
      {
        id: 'alpha_cen', name: 'Alpha Centauri', distLabel: '4.37 ly',
        pos: [33500, 4200, -19500], oortR: 6600,
        starColor: 0xffeec2, oortColA: 0x8cc8f8, oortColB: 0xf4d8a4,
        starScale: 2400, glints: 460,
        companions: [
          { offset: [620, 180, 260], color: 0xffc67c, scale: 1650 },   // Alpha Cen B
          { offset: [-1750, -680, 920], color: 0xff7e58, scale: 980 }  // Proxima Centauri
        ]
      },
      {
        id: 'barnards', name: "Barnard's Star", distLabel: '5.96 ly',
        pos: [8500, -2500, -40500], oortR: 4800,
        starColor: 0xff8d5c, oortColA: 0xb68cf0, oortColB: 0xe8a88a,
        starScale: 1650, glints: 280
      },
      {
        id: 'sirius', name: 'Sirius A & B', distLabel: '8.60 ly',
        pos: [-34000, -8200, 32500], oortR: 7800,
        starColor: 0xb0e2ff, oortColA: 0x7bc8ff, oortColB: 0xd4f0ff,
        starScale: 3100, glints: 460,
        companions: [
          { offset: [680, -220, -340], color: 0xe8f6ff, scale: 880 }   // Sirius B white dwarf
        ]
      },
      {
        id: 'eps_eri', name: 'Epsilon Eridani', distLabel: '10.5 ly',
        pos: [36500, 10800, 33000], oortR: 5600,
        starColor: 0xffcc78, oortColA: 0x98c2e8, oortColB: 0xf0c988,
        starScale: 1950, glints: 280
      },
      {
        id: 'tau_ceti', name: 'Tau Ceti', distLabel: '11.9 ly',
        pos: [-36500, 11800, -26000], oortR: 5800,
        starColor: 0xffe4aa, oortColA: 0x84d2e0, oortColB: 0xd0e4ff,
        starScale: 1850, glints: 280
      }
    ];

    this.neighborSystems = [];
    this.neighborShells = [];
    const shellGeo = new THREE.SphereGeometry(1, 36, 24);
    const starPlaneGeo = new THREE.PlaneGeometry(1, 1);
    markShared(shellGeo, starPlaneGeo);

    // Blazing solid-core distant star billboard (white-hot photosphere core + colored halo + subtle diffraction spikes)
    const makeDistantStar = (scale, colorHex, strength = 1.0) => {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uColor: { value: new THREE.Color(colorHex) }, uStr: { value: strength } },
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
          uniform vec3 uColor; uniform float uStr;
          varying vec2 vUv;
          void main() {
            float r = length(vUv) * 2.0;
            if (r > 1.0) discard;
            float core = exp(-r * r * 72.0);
            float inner = exp(-r * r * 14.0) * 0.72;
            float halo = exp(-r * 4.6) * 0.42 * smoothstep(1.0, 0.45, r);
            float spike = (exp(-abs(vUv.x) * 46.0) * exp(-abs(vUv.y) * 7.0) + exp(-abs(vUv.y) * 46.0) * exp(-abs(vUv.x) * 7.0)) * 0.48 * smoothstep(1.0, 0.35, r);
            vec3 col = (uColor * (inner + halo + spike) + vec3(1.0, 0.99, 0.96) * (core * 1.45 + inner * 0.35)) * uStr;
            float a = clamp(core + inner + halo + spike, 0.0, 1.0);
            gl_FragColor = vec4(col, a);
          }`
      });
      const mesh = new THREE.Mesh(starPlaneGeo, m);
      mesh.scale.setScalar(scale);
      mesh.frustumCulled = false;
      return mesh;
    };

    const totalGlints = defs.reduce((s, d) => s + d.glints, 0);
    const gPos = new Float32Array(totalGlints * 3);
    const gCol = new Float32Array(totalGlints * 3);
    const gSz = new Float32Array(totalGlints);
    const gPh = new Float32Array(totalGlints);
    let gi = 0;

    for (const def of defs) {
      const grp = new THREE.Group();
      grp.position.set(def.pos[0], def.pos[1], def.pos[2]);
      this.scene.add(grp);

      // Luminous solid-core central star + companion stars
      grp.add(makeDistantStar(def.starScale * 1.35, def.starColor, 1.05));
      for (const comp of def.companions || []) {
        const cs = makeDistantStar(comp.scale * 1.25, comp.color, 0.95);
        cs.position.set(comp.offset[0], comp.offset[1], comp.offset[2]);
        grp.add(cs);
      }

      // Faint feathery 3D Spherical Oort Cloud shell (blooms gently once you fly out toward interstellar space!)
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: {
          uTime: GLOBAL_TIME,
          uColA: { value: new THREE.Color(def.oortColA) },
          uColB: { value: new THREE.Color(def.oortColB) }
        },
        vertexShader: `
          varying vec3 vDir; varying vec3 vW;
          void main() {
            vDir = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uColA, uColB;
          varying vec3 vDir; varying vec3 vW;
          float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float n3(vec3 p) {
            vec3 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
            float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
            return mix(a, b, f.z);
          }
          void main() {
            vec3 d = normalize(vDir);
            vec3 V = normalize(cameraPosition - vW);
            float camR = length(cameraPosition);
            // Only faintly reveals itself once you leave the inner Solar System
            float reveal = smoothstep(5200.0, 10800.0, camR);
            if (reveal < 0.005) discard;
            float ndv = abs(dot(d, V));
            float softEdge = smoothstep(0.0, 0.28, ndv);
            float limb = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.45) * softEdge;
            float lat = abs(d.y);
            float hills = exp(-lat * lat * 5.0);
            vec3 q = d * 4.4 + vec3(uTime * 0.003, 0.0, -uTime * 0.0025);
            float wisp = smoothstep(0.20, 0.88, n3(q) * 0.65 + n3(q * 2.2 + 3.1) * 0.35);
            float a = (0.048 * (0.45 + 0.55 * wisp) * smoothstep(0.0, 0.14, ndv) + 0.25 * limb * (0.50 + 0.50 * wisp)) * (0.70 + 0.30 * hills) * reveal;
            if (a < 0.002) discard;
            vec3 col = mix(uColA, uColB, clamp(hills * 0.55 + limb * 0.45, 0.0, 1.0));
            gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.34));
          }`
      });
      const sh = new THREE.Mesh(shellGeo, mat);
      sh.scale.setScalar(def.oortR);
      sh.frustumCulled = false;
      grp.add(sh);
      this.neighborShells.push(sh);

      // Populate twinkling frozen comet glints in this neighbor's faint spherical Oort Cloud
      const cA = new THREE.Color(def.oortColA);
      const cB = new THREE.Color(def.oortColB);
      for (let i = 0; i < def.glints; i++) {
        const rr = def.oortR * (0.76 + rng() * 0.28);
        const sinL = (rng() * 2 - 1) * 0.95;
        const cosL = Math.sqrt(Math.max(0, 1 - sinL * sinL));
        const ang = rng() * Math.PI * 2;
        gPos[gi * 3] = def.pos[0] + Math.cos(ang) * cosL * rr;
        gPos[gi * 3 + 1] = def.pos[1] + sinL * rr;
        gPos[gi * 3 + 2] = def.pos[2] + Math.sin(ang) * cosL * rr;
        const mixT = rng();
        const br = 0.38 + Math.pow(rng(), 2.2) * 0.62;
        gCol[gi * 3] = lerp(cA.r, cB.r, mixT) * br;
        gCol[gi * 3 + 1] = lerp(cA.g, cB.g, mixT) * br;
        gCol[gi * 3 + 2] = lerp(cA.b, cB.b, mixT) * br;
        gSz[gi] = 1.4 + Math.pow(rng(), 2.4) * 2.6;
        gPh[gi] = rng() * 6.283;
        gi++;
      }

      this.neighborSystems.push({
        id: def.id, name: def.name, distLabel: def.distLabel,
        pos: new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]),
        oortR: def.oortR, color: def.starColor, group: grp
      });
    }

    const ngGeo = new THREE.BufferGeometry();
    ngGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    ngGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));
    ngGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(gSz, 1));
    ngGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(gPh, 1));
    const ngMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 color; attribute float aSize; attribute float aPhase;
        uniform float uTime, uDpr;
        varying vec3 vCol; varying float vFade;
        void main() {
          float camR = length(cameraPosition);
          vFade = smoothstep(5500.0, 11200.0, camR) * 0.72;
          float tw = 0.80 + 0.20 * sin(uTime * (0.8 + fract(aPhase) * 1.6) + aPhase * 8.0);
          vCol = color * tw;
          gl_PointSize = clamp(aSize * uDpr, 1.2, 6.5);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vFade;
        void main() {
          if (vFade < 0.005) discard;
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          float a = (exp(-r2 * 44.0) + exp(-sqrt(r2) * 7.5) * 0.28) * vFade;
          if (a < 0.008) discard;
          gl_FragColor = vec4(vCol * a, clamp(a, 0.0, 0.78));
        }`
    });
    this.neighborGlints = new THREE.Points(ngGeo, ngMat);
    this.neighborGlints.frustumCulled = false;
    this.scene.add(this.neighborGlints);
  }

  getBodyWorldPos(id, out = new THREE.Vector3()) {
    const b = this.bodies.get(id);
    if (!b) return out.set(74 * ORBIT_SCALE, 0, 0);
    b.group.updateMatrixWorld(true);
    return b.group.getWorldPosition(out);
  }

  // Compute safe, sleek orbital beacon offset beside a celestial body (placed
  // near the sunlit flank so arriving frigates enjoy dramatic terminator vistas)
  getBasePositionForBody(bodyId, slotIdx = 0) {
    const b = this.bodies.get(bodyId) || this.bodies.get('earth');
    const center = this.getBodyWorldPos(bodyId);
    const r = b.radius || 4;
    const maxR = b.def?.potato ? r * 1.25 : r;
    const padDist = b.def?.rings
      ? b.def.rings.outer + clamp(r * 0.16, 3.8, 8.0)
      : maxR + clamp(r * 0.42, 3.6, 15.0);
    const sunAngle = Math.atan2(-center.z, -center.x);
    const a = (bodyId === 'sun' ? 0.65 : sunAngle + 1.05) + slotIdx * 1.6;
    return new THREE.Vector3(
      center.x + Math.cos(a) * padDist,
      center.y + (bodyId === 'comet' ? 1.8 : 0.4),
      center.z + Math.sin(a) * padDist
    );
  }

  // Mission-run collectibles: star crystal trails and smashable debris. v1's
  // floating number-puzzle rings and slingshot pads are gone: space stays clean,
  // puzzles live in the planetary bases, and speed boosts come from real
  // gravity assists (see 09-space-gameplay.js).
  clearRunObjects() {
    disposeChildren(this.dynamicGroup);
    this.crystalField.clear();
    this.crystals = [];
    this.debris = [];
  }

  addCrystal(pos, highOrbit = false) {
    const c = this.crystalField.add(pos, highOrbit);
    if (c) this.crystals.push(c);
  }

  addDebrisCluster(pos) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const rocks = [];
    // Realistic small tumbling meteoroid fragments (0.18..0.38) instead of giant planet-sized boulders!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.3;
      const dist = 0.7 + (i % 3) * 0.75;
      const sz = 0.18 + ((i * 7) % 5) * 0.05;
      const r = addPart(g, GEO.dodeca, sciFiMat(i % 2 ? 0x8e837c : 0x6e6660, { roughness: 0.85, metalness: 0.05, rimStrength: 0.08 }), [
        Math.cos(a) * dist, ((i % 3) - 1) * 0.55, Math.sin(a) * dist
      ], { scale: [sz * 1.15, sz * 0.85, sz] });
      rocks.push(r);
    }
    this.dynamicGroup.add(g);
    this.debris.push({ g, pos: pos.clone(), rocks, smashed: false, vel: [] });
  }

  // v4: Quiet, monumental deep space — scattered floating crystal trails and
  // floating meteoroid debris clusters are removed completely. Rewards now come
  // from real astronomical exploration: D-Scan Cosmic Signatures, Telescope
  // photography, Gravity Assists, Halley's Comet tail-surfing ice shards,
  // Planetary Surface Landmarks, Drop-Probes, and Challenges!
  populateMissionSpace() {
    this.clearRunObjects();
  }

  update(dt, t, shipState, callbacks) {
    // 1. Gently rotate & revolve all Solar System bodies
    const orbitFreeze = shipState.freezeOrbits ? 0 : 1;
    for (const rec of this.bodies.values()) {
      if (rec.id === 'comet') continue;
      if (rec.parentId) continue; // moons handled below
      if (rec.orbitR > 0 && orbitFreeze) {
        rec.angle += rec.def.orbitSpeed * dt * 0.22;
        rec.group.position.set(Math.cos(rec.angle) * rec.orbitR, 0, Math.sin(rec.angle) * rec.orbitR);
      }
      rec.mesh.rotation.y += (rec.def.rotSpeed || 0.3) * dt;
      if (rec.cloudMesh) rec.cloudMesh.rotation.y += (rec.def.rotSpeed || 0.3) * 0.25 * dt;
      rec.worldPos.copy(rec.group.position);
    }

    // Breathe the Sun corona & gently expand beacon scale when viewing Sol from interstellar space
    if (this.sunCorona) {
      const sunR = this.bodies.get('sun')?.radius || 138;
      const farR = shipState?.pos ? shipState.pos.length() : 0;
      const farBoost = lerp(1.0, 2.9, clamp((farR - 6200) / 12000, 0, 1));
      this.sunCorona.scale.setScalar(sunR * (3.8 + Math.sin(t * 0.9) * 0.09) * farBoost);
      if (this.sunHalo) this.sunHalo.scale.setScalar(sunR * 7.2 * lerp(1.0, 2.3, clamp((farR - 6200) / 12000, 0, 1)));
    }

    // Update Moons orbiting their parent planets
    for (const m of this.moons) {
      if (orbitFreeze) m.angle += m.orbitSpeed * dt * 0.45;
      m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
      m.mesh.rotation.y += 0.5 * dt;
      m.group.getWorldPosition(m.worldPos);
    }

    // Update Halley's Comet
    if (orbitFreeze) this.updateCometPos(dt * 0.35);

    // Subtle rotation of Asteroid, Kuiper & Inner Oort Belts + Jupiter & Neptune L4/L5 Trojan swarms locked at ±60°
    this.mainBelt.inst.rotation.y += dt * 0.004 * orbitFreeze;
    if (this.mainBeltCore) this.mainBeltCore.inst.rotation.y += dt * 0.0046 * orbitFreeze;
    if (this.mainBeltBand) this.mainBeltBand.rotation.z -= dt * 0.0022 * orbitFreeze;
    this.kuiperBelt.inst.rotation.y += dt * 0.0018 * orbitFreeze;
    if (this.kuiperCore) this.kuiperCore.inst.rotation.y += dt * 0.0021 * orbitFreeze;
    if (this.kuiperBand) this.kuiperBand.rotation.z -= dt * 0.0009 * orbitFreeze;
    if (this.oortCloud) this.oortCloud.inst.rotation.y += dt * 0.00045 * orbitFreeze;
    if (this.oortHills) this.oortHills.inst.rotation.y += dt * 0.00055 * orbitFreeze;
    if (this.oortGlints) this.oortGlints.rotation.y += dt * 0.00035 * orbitFreeze;
    if (this.oortShell) this.oortShell.rotation.y += dt * 0.00025 * orbitFreeze;
    const jupRec = this.bodies.get('jupiter');
    if (jupRec && this.trojanL4 && this.trojanL5) {
      this.trojanL4.rotation.y = -(jupRec.angle + Math.PI / 3);
      this.trojanL5.rotation.y = -(jupRec.angle - Math.PI / 3);
    }
    const nepRec = this.bodies.get('neptune');
    if (nepRec && this.nepTrojanL4 && this.nepTrojanL5) {
      this.nepTrojanL4.rotation.y = -(nepRec.angle + Math.PI / 3);
      this.nepTrojanL5.rotation.y = -(nepRec.angle - Math.PI / 3);
    }

    // 2. Interactive Mission Objects during Spaceflight
    if (!shipState.active) return;

    const shipPos = shipState.pos;
    // Star Crystals
    for (const c of this.crystals) {
      const m = c.mesh;
      if (c.taken) {
        if (m.visible) {
          m.position.y += dt * 8;
          m.scale.multiplyScalar(Math.exp(-dt * 7));
          if (m.scale.x < 0.03) m.visible = false;
          this.crystalField.sync(c);
        }
        continue;
      }
      m.rotation.y = t * 0.8 + c.k;
      const dist = m.position.distanceTo(shipPos);
      if (dist > 160) continue; // far clusters keep their last pose
      if (shipState.magnet && dist < (shipState.magnetR || 13) && !c.pull) c.pull = true;
      if (c.pull) {
        m.position.lerp(shipPos, clamp(dt * 11, 0, 1));
      } else {
        m.position.y = c.base.y + Math.sin(t * 3 + c.k) * 0.35;
      }
      if (dist < (c.pull ? 1.8 : 2.9)) {
        c.taken = true;
        callbacks.onCrystal(c);
      }
      this.crystalField.sync(c);
    }

    // Comet tail surfing
    if (callbacks.onCometTail) {
      const inTail = this.updateCometTail(dt, t, shipPos, shipState.magnetR ? shipState.magnetR * 0.5 : 6, callbacks);
      callbacks.onCometTail(inTail);
    }

    // Smashable Asteroid Debris Clusters
    for (const deb of this.debris) {
      deb.g.rotation.y += dt * 0.5;
      if (deb.smashed) {
        deb.rocks.forEach((r, idx) => {
          if (!r.visible) return;
          r.position.addScaledVector(deb.vel[idx], dt);
          r.scale.multiplyScalar(Math.exp(-dt * 3));
          if (r.scale.x < 0.05) r.visible = false;
        });
        continue;
      }
      const d = shipPos.distanceTo(deb.pos);
      if (d < 4.5) {
        if (shipState.boosting) {
          deb.smashed = true;
          deb.vel = deb.rocks.map(() => new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.2) * 10, (Math.random() - 0.5) * 18));
          callbacks.onSmashDebris(deb);
        } else {
          callbacks.onBumpDebris(deb);
        }
      }
    }
  }

}
