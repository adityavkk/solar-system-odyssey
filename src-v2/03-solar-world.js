// ============================================================================
// 03-solar-world.js — Cosmically Accurate 3D Solar System, Belts, Gates & Radar
// ============================================================================

function makeNumberSprite(txt, color = '#ffffff') {
  const tex = makeCanvasTex(160, 160, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(20,16,48,0.82)';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 68px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, w / 2, h / 2 + 3);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.setScalar(2.4);
  return sp;
}

class SolarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map(); // id -> { def, group, mesh, worldPos, radius, orbitR, angle, parentId }
    this.moons = [];
    this.orbitRings = [];
    this.crystals = [];
    this.pads = [];
    this.gates = [];
    this.debris = [];
    this.dynamicGroup = new THREE.Group();
    scene.add(this.dynamicGroup);

    this.buildStarfield();
    this.nebulaDome = createNebulaSkyDome(940);
    scene.add(this.nebulaDome);
    this.buildSolarSystem();
    this.buildAsteroidBelts();
    this.buildHalleyComet();
  }

  // Multi-spectral starfield (realistic O/B blue, A white, G yellow, K/M orange-red stars + Milky Way band!)
  buildStarfield() {
    const rng = makeRng(42077);
    const total = 2600;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const starPalette = [
      new THREE.Color(0x9ec5ff), // O/B blue-white
      new THREE.Color(0xeef5ff), // A white
      new THREE.Color(0xfff4cf), // F/G yellow-white
      new THREE.Color(0xffd29e), // K orange
      new THREE.Color(0xffa082)  // M red-orange
    ];

    for (let i = 0; i < total; i++) {
      let x, y, z;
      const inMilkyWay = i < 950;
      const dist = 540 + rng() * 320;
      if (inMilkyWay) {
        const theta = rng() * Math.PI * 2;
        const spread = (rng() - 0.5) * 0.28 + (rng() - 0.5) * 0.14;
        // Tilt Milky Way band 35 deg relative to ecliptic
        const gx = Math.cos(theta) * Math.cos(spread) * dist;
        const gy = Math.sin(spread) * dist;
        const gz = Math.sin(theta) * Math.cos(spread) * dist;
        const c = Math.cos(0.58), s = Math.sin(0.58);
        x = gx;
        y = gy * c - gz * s;
        z = gy * s + gz * c;
      } else {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u) * dist;
        x = r * Math.cos(theta);
        y = u * dist;
        z = r * Math.sin(theta);
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const sc = starPalette[Math.floor(rng() * starPalette.length)];
      const bright = 0.55 + rng() * 0.45;
      col[i * 3] = sc.r * bright; col[i * 3 + 1] = sc.g * bright; col[i * 3 + 2] = sc.b * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.3, vertexColors: true, map: TEX_DOT, transparent: true, opacity: 0.92,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  buildSolarSystem() {
    for (const def of SOLAR_BODIES) {
      const group = new THREE.Group();
      this.scene.add(group);

      // Subtle glowing orbital track ring in ecliptic plane
      if (def.orbitR > 0) {
        const trackGeo = new THREE.RingGeometry(def.orbitR - 0.22, def.orbitR + 0.22, 128);
        const trackMat = new THREE.MeshBasicMaterial({
          color: def.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
        });
        const track = new THREE.Mesh(trackGeo, trackMat);
        track.rotation.x = -Math.PI / 2;
        this.scene.add(track);
        this.orbitRings.push(track);
      }

      // Tilt pivot (accurate axial obliquity!)
      const tiltPivot = new THREE.Group();
      tiltPivot.rotation.z = THREE.MathUtils.degToRad(def.tilt || 0);
      group.add(tiltPivot);

      const tex = getPlanetTexture(def.id);
      const atmoMap = {
        mercury: 0x999999, venus: 0xf0be60, earth: 0x4db5ff, mars: 0xe67a4c,
        ceres: 0x99c4d6, jupiter: 0xe3a874, saturn: 0xebcf94, uranus: 0x62e6f2,
        neptune: 0x3b78ff, pluto: 0x82b8ff, haumea: 0xb8e6ff, makemake: 0xd98a62, eris: 0xdceeff
      };
      const atmoStrMap = {
        mercury: 0.14, venus: 0.78, earth: 0.72, mars: 0.42,
        ceres: 0.16, jupiter: 0.45, saturn: 0.42, uranus: 0.62,
        neptune: 0.68, pluto: 0.36, haumea: 0.25, makemake: 0.22, eris: 0.28
      };
      const mat = planetLitMat(tex, atmoMap[def.id] || def.color, {
        atmoStrength: atmoStrMap[def.id] ?? 0.35,
        specStrength: (def.id === 'earth' || def.id === 'eris' || def.id === 'haumea') ? 0.42 : 0.14,
        isSun: def.id === 'sun',
        nightTex: def.id === 'earth' ? getEarthNightTexture() : null
      });
      const mesh = new THREE.Mesh(GEO.sphereHi, mat);
      if (def.ellipsoid) {
        mesh.scale.set(def.radius * def.ellipsoid[0], def.radius * def.ellipsoid[1], def.radius * def.ellipsoid[2]);
      } else {
        mesh.scale.setScalar(def.radius);
      }
      mesh.userData.bodyId = def.id;
      tiltPivot.add(mesh);

      // Independent slowly rotating 3D Cloud Sphere on Earth!
      let cloudMesh = null;
      if (def.id === 'earth') {
        cloudMesh = new THREE.Mesh(
          GEO.sphereHi,
          new THREE.MeshBasicMaterial({ map: getEarthCloudsTexture(), transparent: true, opacity: 0.72, depthWrite: false })
        );
        cloudMesh.scale.setScalar(def.radius * 1.022);
        tiltPivot.add(cloudMesh);
      }

      // Sun Corona Glow + Solar Flares
      if (def.id === 'sun') {
        const corona = new THREE.Sprite(new THREE.SpriteMaterial({
          map: TEX_CORONA, color: 0xffd060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        corona.scale.setScalar(def.radius * 3.8);
        group.add(corona);
        this.sunCorona = corona;
      }

      // Volumetric Rayleigh Atmosphere Scattering Halo Shell on atmospheric worlds!
      if (['earth', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(def.id)) {
        const halo = createAtmosphereShell(def.radius, atmoMap[def.id] || def.color, atmoStrMap[def.id] * 1.15);
        group.add(halo);
      }

      // Planetary Ring Systems (Saturn & Uranus!)
      if (def.rings) {
        const rGeo = new THREE.RingGeometry(def.rings.inner, def.rings.outer, 72);
        // Remap UVs radially so 1D radial ring texture wraps cleanly around!
        const posAttr = rGeo.attributes.position;
        const uvAttr = rGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i), y = posAttr.getY(i);
          const dist = Math.hypot(x, y);
          const u = clamp((dist - def.rings.inner) / (def.rings.outer - def.rings.inner), 0, 1);
          uvAttr.setXY(i, u, 0.5);
        }
        const rMat = new THREE.MeshBasicMaterial({
          map: makeRingTexture(!!def.rings.faint),
          transparent: true, side: THREE.DoubleSide, depthWrite: false
        });
        const ringMesh = new THREE.Mesh(rGeo, rMat);
        ringMesh.rotation.x = -Math.PI / 2;
        tiltPivot.add(ringMesh);
      }

      // Floating Planet Name Label
      const nameTag = makeBadgeSprite(def.name, 'rgba(14,16,42,0.72)', '#' + def.color.toString(16).padStart(6, '0'));
      nameTag.position.set(0, def.radius + 2.4, 0);
      nameTag.scale.set(def.id === 'sun' ? 6.5 : 4.2, def.id === 'sun' ? 1.8 : 1.15, 1);
      group.add(nameTag);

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

          // Tiny moon orbit ring
          const moTrack = new THREE.Mesh(
            new THREE.RingGeometry(mdef.dist - 0.08, mdef.dist + 0.08, 48),
            new THREE.MeshBasicMaterial({ color: 0x99b8e6, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
          );
          moTrack.rotation.x = -Math.PI / 2;
          group.add(moTrack);

          const mGeo = mdef.potato ? GEO.dodeca : GEO.sphere;
          const mMat = mdef.potato
            ? sciFiMat(mdef.color, { roughness: 0.75, metalness: 0.08 })
            : planetLitMat(getPlanetTexture(mdef.id), mdef.color, { atmoStrength: mdef.id === 'titan' ? 0.72 : 0.2, specStrength: mdef.id === 'europa' ? 0.42 : 0.1 });
          const mMesh = new THREE.Mesh(mGeo, mMat);
          if (mdef.potato) mMesh.scale.set(mdef.radius * 1.25, mdef.radius * 0.85, mdef.radius);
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

  // Main Asteroid Belt (between Mars r=92 and Jupiter r=146) + Kuiper Belt (beyond Neptune r=258)
  buildAsteroidBelts() {
    const rng = makeRng(9091);
    // Realistic power-law size distribution so belt rocks are genuinely tiny compared to Ceres & planets!
    const makeBelt = (count, rMin, rMax, ySpread, colArr, minS, maxS) => {
      const mat = new THREE.MeshToonMaterial({ color: 0xffffff });
      const inst = new THREE.InstancedMesh(GEO.dodeca, mat, count);
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();
      const meta = [];
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const r = rMin + rng() * (rMax - rMin);
        const y = (rng() - 0.5) * ySpread;
        // Steep power-law: most asteroids are small pebbles/boulders, only rare ones are medium!
        const s = minS + Math.pow(rng(), 3.2) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
        meta.push({ angle, r, y, sx, sy, sz, speed: (0.008 + rng() * 0.008) * (rMin > 200 ? 0.35 : 1) });
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return { inst, meta };
    };

    // Main Asteroid Belt between Mars & Jupiter (rocks 0.09..0.44 — properly much smaller than Ceres r=1.85!)
    this.mainBelt = makeBelt(460, 105, 128, 10.5, [0x8c857d, 0xa39a90, 0x706a64, 0xb5aba0], 0.09, 0.44);
    // Icy Kuiper Belt & Scattered Disc (objects 0.11..0.48 — properly smaller than Pluto/Eris/Haumea/Makemake!)
    this.kuiperBelt = makeBelt(380, 276, 405, 18, [0x99b8cc, 0xc7d9e6, 0x7b98b0, 0xd4c7c0], 0.11, 0.48);

    // Add Vesta & Pallas (2nd & 3rd largest real Main Belt asteroids, ~525 km — ~half Ceres's diameter!)
    for (const [name, ang, rad, sz, col] of [
      ['Vesta', 0.45, 111, 0.62, 0xb5aea6],
      ['Pallas', 2.65, 119, 0.58, 0x8f8c8a]
    ]) {
      const vg = new THREE.Group();
      vg.position.set(Math.cos(ang) * rad, (ang - 1.5) * 1.4, Math.sin(ang) * rad);
      addPart(vg, GEO.dodeca, toonMat(col), [0, 0, 0], { scale: [sz * 1.12, sz * 0.9, sz], outlineAmt: 0.025 });
      const tag = makeBadgeSprite(name, 'rgba(18,22,48,0.72)', '#b5aea6');
      tag.position.set(0, sz + 1.4, 0); tag.scale.set(2.8, 0.8, 1);
      vg.add(tag);
      this.scene.add(vg);
    }
  }

  // Halley's Comet with accurate anti-sunward Ion & Dust Tails!
  buildHalleyComet() {
    const group = new THREE.Group();
    this.scene.add(group);
    const nucleus = addPart(group, GEO.dodeca, toonMat(0x9bd6e8), [0, 0, 0], { scale: [0.44, 0.32, 0.56], outlineAmt: 0.025 });
    // Glowing coma (real comets have a tiny icy nucleus wrapped in a huge luminous gas coma!)
    const coma = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_DOT, color: 0x70f0ff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coma.scale.setScalar(3.6);
    group.add(coma);

    // Anti-sunward Ion Tail (blue) & Dust Tail (cream)
    this.cometTailPivot = new THREE.Group();
    group.add(this.cometTailPivot);
    const ionTail = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 16, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x52d8ff, transparent: true, opacity: 0.36, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ionTail.rotation.x = Math.PI / 2;
    ionTail.position.z = 8.2;
    this.cometTailPivot.add(ionTail);

    const dustTail = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 11, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffecc2, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    dustTail.rotation.x = Math.PI / 2;
    dustTail.position.set(0.8, 0, 5.8);
    dustTail.rotation.y = 0.14;
    this.cometTailPivot.add(dustTail);

    const tag = makeBadgeSprite("Halley's Comet", 'rgba(14,34,58,0.8)', '#70f0ff');
    tag.position.set(0, 3.0, 0);
    group.add(tag);

    // Elliptical orbit track for Halley's Comet
    const curvePts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      curvePts.push(this.getCometPos(a));
    }
    const rec = {
      id: 'comet',
      def: {
        id: 'comet', name: "Halley's Comet", kind: 'Periodic Comet',
        au: '0.59 – 35 AU', diameter: '11 km nucleus', moonsCount: '0', dayLen: '53 hours', yearLen: '75.3 Earth years',
        gravity: '0.0001g', temp: '-70 to 77 °C',
        fact: 'Halley’s Comet is a cosmic snowball whose shimmering tails ALWAYS point directly away from the Sun, pushed by solar wind!'
      },
      group, mesh: nucleus, angle: 0.65, radius: 1.4, worldPos: new THREE.Vector3()
    };
    this.cometRec = rec;
    this.bodies.set('comet', rec);
    this.updateCometPos(0);
  }

  getCometPos(angle) {
    // Eccentric tilted orbit sweeping from inner system to outer belt!
    const x = Math.cos(angle) * 145 - 65;
    const z = Math.sin(angle) * 95;
    const y = Math.sin(angle) * 14;
    return new THREE.Vector3(x, y, z);
  }

  updateCometPos(dt) {
    const rec = this.cometRec;
    rec.angle += dt * 0.025;
    const p = this.getCometPos(rec.angle);
    rec.group.position.copy(p);
    rec.worldPos.copy(p);
    // Point comet tail strictly AWAY from the Sun (0,0,0) — cosmically accurate!
    const awayTarget = p.clone().add(p.clone().normalize().multiplyScalar(10));
    this.cometTailPivot.lookAt(awayTarget);
  }

  getBodyWorldPos(id, out = new THREE.Vector3()) {
    const b = this.bodies.get(id);
    if (!b) return out.set(70, 0, 0);
    b.group.updateMatrixWorld(true);
    return b.group.getWorldPosition(out);
  }

  // Compute safe docking offset beside a celestial body for a Space Base
  getBasePositionForBody(bodyId, slotIdx = 0) {
    const b = this.bodies.get(bodyId) || this.bodies.get('earth');
    const center = this.getBodyWorldPos(bodyId);
    const padDist = (b.radius || 3) + (b.def && b.def.rings ? 12.5 : 5.5);
    const a = slotIdx * 1.6 + 0.55;
    return new THREE.Vector3(
      center.x + Math.cos(a) * padDist,
      center.y + (bodyId === 'comet' ? 2.5 : 0.8),
      center.z + Math.sin(a) * padDist
    );
  }

  // Build mission-run dynamic collectibles: Star Crystals, Slingshot Pads, Math Warp Gates, Debris!
  clearRunObjects() {
    disposeChildren(this.dynamicGroup); // frees per-gate geometries, number textures, pad materials
    this.crystals = [];
    this.pads = [];
    this.gates = [];
    this.debris = [];
  }

  addCrystal(pos, highOrbit = false) {
    const idx = this.crystals.length;
    const col = highOrbit ? 0xffe066 : RAINBOW_COSMIC[idx % RAINBOW_COSMIC.length];
    const m = new THREE.Mesh(GEO.octa, toonMat(col));
    m.scale.set(0.55, 0.85, 0.55);
    addOutline(m, 0.035);
    m.position.copy(pos);
    this.dynamicGroup.add(m);
    this.crystals.push({ mesh: m, base: pos.clone(), taken: false, pull: false, k: idx, highOrbit });
  }

  addSlingshotPad(pos) {
    const g = new THREE.Group();
    g.position.copy(pos);
    addPart(g, GEO.torus, new THREE.MeshBasicMaterial({ color: 0x55f0ff }), [0, 0, 0], { scale: 2.3, rot: [Math.PI / 2, 0, 0], outline: false });
    addPart(g, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xffd24a }), [0, 0.35, 0], { scale: 1.5, rot: [Math.PI / 2, 0, 0], outline: false });
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_DOT, color: 0x62f5ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    core.scale.setScalar(3.4);
    g.add(core);
    this.dynamicGroup.add(g);
    this.pads.push({ g, pos: pos.clone(), cd: 0 });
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
      const r = addPart(g, GEO.dodeca, toonMat(i % 2 ? 0x8e837c : 0x6e6660), [
        Math.cos(a) * dist, ((i % 3) - 1) * 0.55, Math.sin(a) * dist
      ], { scale: [sz * 1.15, sz * 0.85, sz], outlineAmt: 0.018 });
      rocks.push(r);
    }
    this.dynamicGroup.add(g);
    this.debris.push({ g, pos: pos.clone(), rocks, smashed: false, vel: [] });
  }

  addMathWarpGate(centerPos, forwardDir, diff, rng) {
    const q = generateWarpGateQuestion(diff, rng);
    const right = new THREE.Vector3(-forwardDir.z, 0, forwardDir.x).normalize();
    const spacing = 7.4;
    const meshes = [];
    const yaw = Math.atan2(forwardDir.x, forwardDir.z);
    const ringColors = [0xff7ec8, 0x55d8ff, 0xffd24a];

    [-1, 0, 1].forEach((lane, idx) => {
      const g = new THREE.Group();
      const p = centerPos.clone().addScaledVector(right, lane * spacing);
      g.position.copy(p);
      g.rotation.y = yaw;
      addPart(g, new THREE.TorusGeometry(2.6, 0.24, 10, 32), toonMat(ringColors[idx]), [0, 0, 0], { outlineAmt: 0.04 });
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(2.35, 24),
        new THREE.MeshBasicMaterial({ color: ringColors[idx], transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      g.add(glow);
      const numSp = makeNumberSprite(String(q.options[idx]), '#' + ringColors[idx].toString(16).padStart(6, '0'));
      numSp.position.set(0, 0, 0);
      g.add(numSp);
      this.dynamicGroup.add(g);
      meshes.push(g);
    });

    this.gates.push({
      center: centerPos.clone(),
      fwd: forwardDir.clone().normalize(),
      right,
      q,
      meshes,
      near: false,
      done: false,
      prevDot: null,
      picked: -1,
      correct: false
    });
  }

  populateMissionSpace(bases, diff, rng = Math.random) {
    this.clearRunObjects();
    // Create scenic Star Crystal trails & Math Warp Gates connecting mission bases!
    const waypoints = [new THREE.Vector3(70, 0, -45), ...bases.map(b => b.root.position.clone())];

    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i], b = waypoints[i + 1];
      const dist = a.distanceTo(b);
      if (dist < 18) continue;
      const dir = b.clone().sub(a).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);

      // Curved arc of 6 Star Crystals along the flight corridor
      const curveAmt = (i % 2 ? 1 : -1) * Math.min(12, dist * 0.14);
      for (let k = 1; k <= 6; k++) {
        const u = k / 7;
        const p = a.clone().lerp(b, u);
        p.addScaledVector(side, Math.sin(u * Math.PI) * curveAmt);
        p.y += Math.sin(u * Math.PI) * (i % 3 === 1 ? 6.5 : 1.5);
        this.addCrystal(p, i % 3 === 1);
      }

      // Gravity Slingshot Boost Pad 30% of the way between bases
      if (dist > 34) {
        const padPos = a.clone().lerp(b, 0.28).addScaledVector(side, curveAmt * 0.5);
        padPos.y = 0;
        this.addSlingshotPad(padPos);
      }

      // 3-Ring Cosmic Math Warp Gate halfway along major legs!
      if (dist > 38 && this.gates.length < (DIFF_CONFIG[diff]?.warpGates ?? 5)) {
        const gatePos = a.clone().lerp(b, 0.54);
        gatePos.y = 0.5;
        this.addMathWarpGate(gatePos, dir, diff, rng);
      }

      // Smashable Asteroid Debris Cluster on outer legs (rewarding Afterburner Boost!)
      if (dist > 45 && i > 0 && i % 2 === 0) {
        const debPos = a.clone().lerp(b, 0.74).addScaledVector(side, -curveAmt * 0.4);
        debPos.y = 0;
        this.addDebrisCluster(debPos);
      }
    }

    // Scenic ring of high-orbit crystals around Saturn's rings & Asteroid Belt!
    const sat = this.getBodyWorldPos('saturn');
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2;
      this.addCrystal(new THREE.Vector3(sat.x + Math.cos(ang) * 18.5, 6.5, sat.z + Math.sin(ang) * 18.5), true);
    }
    // Ring of crystals around each Mission Base
    for (const base of bases) {
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        this.addCrystal(new THREE.Vector3(
          base.root.position.x + Math.cos(ang) * 7.2,
          base.root.position.y + 1.2,
          base.root.position.z + Math.sin(ang) * 7.2
        ), false);
      }
    }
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
      if (rec.cloudMesh) rec.cloudMesh.rotation.y += (rec.def.rotSpeed || 0.3) * 1.32 * dt;
      rec.worldPos.copy(rec.group.position);
    }

    // Pulse Sun corona
    if (this.sunCorona) {
      const s = 14 * (3.75 + Math.sin(t * 2.4) * 0.22);
      this.sunCorona.scale.setScalar(s);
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

    // Subtle rotation of Asteroid & Kuiper Belts
    this.mainBelt.inst.rotation.y += dt * 0.004 * orbitFreeze;
    this.kuiperBelt.inst.rotation.y += dt * 0.0018 * orbitFreeze;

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
        }
        continue;
      }
      m.rotation.y = t * 2.4 + c.k;
      const dist = m.position.distanceTo(shipPos);
      if (shipState.magnet && dist < 13 && !c.pull) c.pull = true;
      if (c.pull) {
        m.position.lerp(shipPos, clamp(dt * 11, 0, 1));
      } else {
        m.position.y = c.base.y + Math.sin(t * 3 + c.k) * 0.35;
      }
      if (dist < (c.pull ? 1.8 : 2.9)) {
        c.taken = true;
        callbacks.onCrystal(c);
      }
    }

    // Gravity Slingshot Pads
    for (const p of this.pads) {
      p.g.rotation.y = t * 2.2;
      if (p.cd > 0) { p.cd = Math.max(0, p.cd - dt); continue; }
      const d = Math.hypot(shipPos.x - p.pos.x, shipPos.z - p.pos.z);
      if (d < 3.4 && Math.abs(shipPos.y - p.pos.y) < 3.8) {
        p.cd = 2.0;
        callbacks.onPad(p);
      }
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

    // 3-Ring Cosmic Math Warp Gates!
    for (const g of this.gates) {
      if (g.done) {
        g.meshes.forEach((m, idx) => {
          if (idx === g.picked && g.correct) {
            m.rotation.z += dt * 8;
            m.scale.multiplyScalar(Math.exp(-dt * 2));
          } else {
            m.scale.setScalar(Math.max(0.001, m.scale.x - dt * 2.4));
          }
          if (m.scale.x < 0.02) m.visible = false;
        });
        continue;
      }
      g.meshes.forEach((m, idx) => {
        m.children[0].scale.setScalar(1 + Math.sin(t * 4 + idx) * 0.04);
      });
      const rel = shipPos.clone().sub(g.center);
      const dist = Math.hypot(rel.x, rel.z);
      const isNear = dist < 34;
      if (isNear !== g.near) {
        g.near = isNear;
        callbacks.onGateNear(g, isNear);
      }
      const fwdDot = rel.x * g.fwd.x + rel.z * g.fwd.z;
      const sideDot = rel.x * g.right.x + rel.z * g.right.z;
      if (g.prevDot !== null && Math.sign(fwdDot) !== Math.sign(g.prevDot) && Math.abs(sideDot) < 12.5 && Math.abs(rel.y) < 5.5) {
        g.done = true;
        const lane = clamp(Math.round(sideDot / 7.4), -1, 1);
        g.picked = lane + 1;
        g.correct = g.q.options[g.picked] === g.q.answer;
        callbacks.onGatePass(g, g.picked, g.correct);
      }
      g.prevDot = fwdDot;
    }
  }

  // Render crisp Solar Orrery Mini-Map Radar in HUD (DPR-aware, keeps completed worlds,
  // shows heading cone + autopilot line).
  drawRadar(canvas, shipPos, shipHeading, bases, activeTarget, isDone = () => false) {
    const cssSize = canvas.clientWidth || 132;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(cssSize * pr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; this._radarCtx = null; }
    const ctx = this._radarCtx || (this._radarCtx = canvas.getContext('2d'));
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const scale = (w * 0.46) / 398;
    const u = w / 160; // design units (v1 was authored at 160px)

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(11, 16, 42, 0.84)';
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(112, 224, 255, 0.45)'; ctx.lineWidth = 2.5 * u; ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 175, 255, 0.16)'; ctx.lineWidth = 1 * u;
    for (const def of SOLAR_BODIES) {
      if (def.orbitR <= 0) continue;
      ctx.beginPath(); ctx.arc(cx, cy, def.orbitR * scale, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(195, 185, 165, 0.18)'; ctx.setLineDash([2 * u, 3 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, 116 * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (const rec of this.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      ctx.fillStyle = '#' + rec.def.color.toString(16).padStart(6, '0');
      const r = (rec.id === 'sun' ? 5.5 : Math.max(2.2, rec.radius * 0.36)) * u;
      ctx.beginPath(); ctx.arc(cx + rec.worldPos.x * scale, cy + rec.worldPos.z * scale, r, 0, Math.PI * 2); ctx.fill();
    }

    const sx = cx + shipPos.x * scale;
    const sy = cy + shipPos.z * scale;

    // Autopilot course line
    if (activeTarget) {
      ctx.strokeStyle = 'rgba(88, 220, 255, 0.85)'; ctx.lineWidth = 1.4 * u; ctx.setLineDash([3 * u, 3 * u]);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(cx + activeTarget.root.position.x * scale, cy + activeTarget.root.position.z * scale); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mission bases: gold = unexplored, green = complete (they stay on the map)
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
    for (const b of bases) {
      const bx = cx + b.root.position.x * scale;
      const by = cy + b.root.position.z * scale;
      const done = isDone(b);
      const col = done ? '#4ce3a0' : '#ffd24a';
      if (!done || b === activeTarget) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.6 * u;
        ctx.beginPath(); ctx.arc(bx, by, (4 + pulse * 3.5) * u, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bx, by, (done ? 2.2 : 2.8) * u, 0, Math.PI * 2); ctx.fill();
    }

    // Ship arrow + forward view cone
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-shipHeading + Math.PI);
    const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 26 * u);
    cone.addColorStop(0, 'rgba(255,255,255,0.28)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26 * u, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * u); ctx.lineTo(4.2 * u, 4.5 * u); ctx.lineTo(0, 2 * u); ctx.lineTo(-4.2 * u, 4.5 * u);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
