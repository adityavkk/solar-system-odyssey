// ============================================================================
// 03-solar-world.js — Spacious 3D Solar System, belts, comet, collectibles & radar
// ============================================================================

const ORBIT_TRACK_OPACITY = { quiet: 0.14, tactical: 0.44, moonQuiet: 0.09, moonTactical: 0.32 };

class SolarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map(); // id -> { def, group, mesh, worldPos, radius, orbitR, angle, parentId }
    this.moons = [];
    this.orbitRings = [];
    this.moonOrbitRings = [];
    this.crystals = [];
    this.debris = [];
    this.dynamicGroup = new THREE.Group();
    scene.add(this.dynamicGroup);
    this.crystalField = new CrystalField(scene, 1); // retained stub; v4 removes scattered space crystals
    this._tmpV = new THREE.Vector3();

    this.buildStarfield();
    this.nebulaDome = createNebulaSkyDome(15500);
    scene.add(this.nebulaDome);
    this.buildSolarSystem();
    this.buildAsteroidBelts();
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
      const dist = 13800 + rng() * 1100;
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
    const O = ORBIT_TRACK_OPACITY;
    for (const tr of this.orbitRings) tr.material.uniforms.uOpacity.value = tactical ? O.tactical : O.quiet;
    for (const tr of this.moonOrbitRings) tr.material.uniforms.uOpacity.value = tactical ? O.moonTactical : O.moonQuiet;
  }

  buildSolarSystem() {
    for (const def of SOLAR_BODIES) {
      const group = new THREE.Group();
      this.scene.add(group);

      // Whisper-quiet hairline orbital track in ecliptic plane (brightened in Tactical Overlay)
      if (def.orbitR > 0) {
        const track = new THREE.Mesh(hairlineRingGeo(def.orbitR, 4, 256), hairlineMat(0x7fb4dc, ORBIT_TRACK_OPACITY.quiet));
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

          // Whisper-thin moon orbit hairline
          const moTrack = new THREE.Mesh(hairlineRingGeo(mdef.dist, 0.6, 96), hairlineMat(0x8bb6da, ORBIT_TRACK_OPACITY.moonQuiet, 'ring', 1.0));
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

    // Realistic power-law size distribution so belt rocks are genuinely tiny compared to Ceres & planets!
    const makeBelt = (count, rMin, rMax, ySpread, colArr, minS, maxS, sphericalBand = false) => {
      const inst = new THREE.InstancedMesh(GEO.dodeca, beltMat, count);
      inst.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const r = rMin + rng() * (rMax - rMin);
        const y = sphericalBand
          ? Math.sin((rng() - 0.5) * Math.PI) * (ySpread * 0.5)
          : (rng() - 0.5) * ySpread;
        const rHoriz = sphericalBand ? Math.sqrt(Math.max(0, r * r - y * y)) : r;
        // Steep power-law: most asteroids are small pebbles/boulders, only rare ones are medium!
        const s = minS + Math.pow(rng(), 3.2) * (maxS - minS);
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

    // Main Asteroid Belt between Mars & Jupiter (rocks 0.15..0.52 — much smaller than Vesta/Ceres/Pallas!)
    this.mainBelt = makeBelt(1300, 106 * ORBIT_SCALE, 150 * ORBIT_SCALE, 42, [0xa09990, 0xb8afa4, 0x868079, 0xc8beb2], 0.15, 0.52);
    // Icy Kuiper Belt & Scattered Disc (objects 0.18..0.58 — smaller than dwarf planets!)
    this.kuiperBelt = makeBelt(1300, 364 * ORBIT_SCALE, 540 * ORBIT_SCALE, 85, [0xaecbe0, 0xd8e8f4, 0x90aec6, 0xe2d6cf], 0.18, 0.58);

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

    // Inner Oort Cloud Distant Halo: 180 tiny luminous frosted icy bodies across a wide spherical band
    const oortCols = [0xdcf2ff, 0xf2faff, 0xc0e2f8, 0xeae4fc, 0xcdeaff];
    this.oortCloud = makeBelt(180, 535 * ORBIT_SCALE, 645 * ORBIT_SCALE, 260, oortCols, 0.22, 0.68, true);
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

    // Breathe the Sun corona
    if (this.sunCorona) {
      const sunR = this.bodies.get('sun')?.radius || 138;
      this.sunCorona.scale.setScalar(sunR * (3.8 + Math.sin(t * 0.9) * 0.09));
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
    this.kuiperBelt.inst.rotation.y += dt * 0.0018 * orbitFreeze;
    if (this.oortCloud) this.oortCloud.inst.rotation.y += dt * 0.00045 * orbitFreeze;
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
