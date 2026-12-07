// ============================================================================
// 03-solar-world.js — v3 Spacious 3D Solar System:
//   - NASA-inspired planets with Earth ocean glint, sun-lit swirling clouds,
//     city lights, bump relief, Saturn real-time ring & planet shadows!
//   - Dynamic animated Sun corona shader, 3D prominence plasma loops & subtle
//     anamorphic optical lens flare.
//   - Halley's Comet with luminous streaming anti-sunward ion & dust tails.
//   - Replaces floating neon arcade pyramid crystals with tasteful shimmering
//     cosmic dust & micro ice-crystal clusters!
// ============================================================================

class SolarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map();
    this.moons = [];
    this.orbitRings = [];
    this.crystals = [];      // shimmering cosmic dust / ice-crystal clusters
    this.debris = [];
    this.prominences = [];
    this.dynamicGroup = new THREE.Group();
    scene.add(this.dynamicGroup);

    this.buildStarfield();
    this.nebulaDome = createNebulaSkyDome(940);
    scene.add(this.nebulaDome);
    this.buildSolarSystem();
    this.buildAsteroidBelts();
    this.buildHalleyComet();
    this._buildSunLensFlare();
  }

  followSky(pos) {
    this.stars.position.copy(pos);
    this.nebulaDome.position.copy(pos);
  }

  // Multi-spectral realistic starfield (O/B blue, A white, F/G yellow, K/M orange + Milky Way!)
  buildStarfield() {
    const rng = makeRng(42077);
    const total = 3200;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const starPalette = [
      new THREE.Color(0x9ec8ff), // O/B blue-white
      new THREE.Color(0xf0f6ff), // A white
      new THREE.Color(0xfff5d4), // F/G yellow-white
      new THREE.Color(0xffd4a2), // K orange
      new THREE.Color(0xffa484)  // M red-orange
    ];

    for (let i = 0; i < total; i++) {
      let x, y, z;
      const inMilkyWay = i < 1250;
      const dist = 540 + rng() * 340;
      if (inMilkyWay) {
        const theta = rng() * Math.PI * 2;
        const spread = (rng() - 0.5) * 0.24 + (rng() - 0.5) * 0.14;
        const gx = Math.cos(theta) * Math.cos(spread) * dist;
        const gy = Math.sin(spread) * dist;
        const gz = Math.sin(theta) * Math.cos(spread) * dist;
        const c = Math.cos(0.58), s = Math.sin(0.58);
        x = gx; y = gy * c - gz * s; z = gy * s + gz * c;
      } else {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u) * dist;
        x = r * Math.cos(theta); y = u * dist; z = r * Math.sin(theta);
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const sc = starPalette[Math.floor(rng() * starPalette.length)];
      const bright = 0.35 + Math.pow(rng(), 1.6) * 0.65;
      col[i * 3] = sc.r * bright; col[i * 3 + 1] = sc.g * bright; col[i * 3 + 2] = sc.b * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.0, vertexColors: true, map: TEX_DOT, transparent: true, opacity: 0.94,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  buildSolarSystem() {
    const atmoMap = {
      mercury: 0x999590, venus: 0xf2c66d, earth: 0x4db8ff, mars: 0xe6845a,
      ceres: 0x99b8c8, jupiter: 0xe0a878, saturn: 0xebd298, uranus: 0x6ae6f2,
      neptune: 0x3b7aff, pluto: 0x7cb8ff, haumea: 0xb8e6ff, makemake: 0xd98a62, eris: 0xdceeff
    };
    const atmoStrMap = {
      mercury: 0.10, venus: 0.80, earth: 0.78, mars: 0.44,
      ceres: 0.12, jupiter: 0.40, saturn: 0.38, uranus: 0.62,
      neptune: 0.68, pluto: 0.48, haumea: 0.22, makemake: 0.20, eris: 0.26
    };
    const bumpMap = {
      mercury: 1.85, moon: 1.9, mars: 1.75, earth: 0.85, ceres: 1.65,
      pluto: 1.15, makemake: 1.25, eris: 1.0, europa: 1.2
    };

    for (const def of SOLAR_BODIES) {
      const group = new THREE.Group();
      this.scene.add(group);
      const angle = def.startAngle || 0;
      group.position.set(Math.cos(angle) * def.orbitR, 0, Math.sin(angle) * def.orbitR);

      // Hairline luminous orbital track ring in ecliptic plane
      if (def.orbitR > 0) {
        const trackGeo = new THREE.RingGeometry(def.orbitR - 0.16, def.orbitR + 0.16, 160);
        const trackMat = new THREE.MeshBasicMaterial({
          color: def.color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
        });
        const track = new THREE.Mesh(trackGeo, trackMat);
        track.rotation.x = -Math.PI / 2;
        this.scene.add(track);
        this.orbitRings.push(track);
      }

      // Accurate axial obliquity tilt pivot
      const tiltPivot = new THREE.Group();
      tiltPivot.rotation.z = THREE.MathUtils.degToRad(def.tilt || 0);
      group.add(tiltPivot);

      const worldPosRef = group.position.clone();
      const ringNormal = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltPivot.rotation.z).normalize();
      const ringTex = def.rings ? makeRingTexture(!!def.rings.faint) : null;

      const tex = getPlanetTexture(def.id);
      const mat = planetLitMat(tex, atmoMap[def.id] || def.color, {
        atmoStrength: atmoStrMap[def.id] ?? 0.32,
        specStrength: def.id === 'earth' ? 0.68 : (def.id === 'eris' || def.id === 'haumea') ? 0.38 : 0.10,
        isSun: def.id === 'sun',
        nightTex: def.id === 'earth' ? getEarthNightTexture() : null,
        specTex: def.id === 'earth' ? getEarthSpecTexture() : null,
        bumpStrength: bumpMap[def.id] || 0,
        shearSpeed: def.id === 'jupiter' ? 0.012 : def.id === 'neptune' ? 0.016 : 0,
        sunsetCol: def.id === 'mars' ? 0x6ca8e8 : 0xff7838, // Real Martian blue sunset scattering!
        ringShadow: (def.rings && !def.rings.faint) ? {
          tex: ringTex, inner: def.rings.inner, outer: def.rings.outer,
          planetPos: worldPosRef, ringNormal
        } : null
      });

      const mesh = new THREE.Mesh(GEO.sphereHi, mat);
      if (def.ellipsoid) {
        mesh.scale.set(def.radius * def.ellipsoid[0], def.radius * def.ellipsoid[1], def.radius * def.ellipsoid[2]);
      } else {
        mesh.scale.setScalar(def.radius);
      }
      mesh.userData.bodyId = def.id;
      tiltPivot.add(mesh);

      // Sun-lit independent swirling 3D Cloud Sphere on Earth!
      let cloudMesh = null;
      if (def.id === 'earth') {
        cloudMesh = new THREE.Mesh(GEO.sphereHi, earthCloudMat(getEarthCloudsTexture()));
        cloudMesh.scale.setScalar(def.radius * 1.018);
        tiltPivot.add(cloudMesh);
      }

      // Sun Volumetric Radial Streamer Corona + 3D Magnetic Prominence Plasma Loops!
      if (def.id === 'sun') {
        const coronaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), createSunCoronaMat());
        coronaPlane.scale.setScalar(def.radius * 3.15);
        coronaPlane.renderOrder = 3;
        group.add(coronaPlane);
        this.sunCorona = coronaPlane;

        // Arching magnetic solar prominence loops around the limb
        const promMat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: { uTime: GLOBAL_TIME },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vUv;
            void main() {
              float flow = 0.65 + 0.35 * sin(vUv.x * 24.0 - uTime * 3.6);
              float edge = sin(vUv.y * 3.14159);
              float arch = sin(vUv.x * 3.14159);
              float a = edge * (0.35 + 0.65 * arch) * flow * 0.72;
              vec3 col = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.85, 0.35), arch * flow) * 1.35;
              gl_FragColor = vec4(col * a, a);
            }
          `
        });
        for (const [lat, lon, r, tilt] of [
          [0.18, 0.5, 3.2, 0.4], [-0.25, 2.3, 2.8, -0.5], [0.32, 4.1, 3.5, 0.2], [-0.1, 5.4, 2.4, 0.7]
        ]) {
          const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 10, 28, Math.PI), promMat);
          const piv = new THREE.Group();
          piv.rotation.set(lat, lon, tilt);
          arc.position.set(def.radius * 0.96, 0, 0);
          arc.rotation.z = -Math.PI / 2;
          piv.add(arc);
          tiltPivot.add(piv);
          this.prominences.push({ arc, baseR: r, phase: lon });
        }
      }

      // Volumetric Rayleigh Outer Atmosphere Scattering Halo Shell
      if (['earth', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(def.id)) {
        const halo = createAtmosphereShell(
          def.radius,
          atmoMap[def.id] || def.color,
          atmoStrMap[def.id] * (def.id === 'earth' || def.id === 'pluto' ? 1.25 : 1.05),
          null,
          def.id === 'pluto' ? 1.16 : 1.11
        );
        group.add(halo);
      }

      // Real-Time Planet-Shadowed Planetary Ring Systems (Saturn, Uranus, Haumea!)
      let ringMat = null;
      if (def.rings) {
        const rGeo = new THREE.RingGeometry(def.rings.inner, def.rings.outer, 128);
        const posAttr = rGeo.attributes.position;
        const uvAttr = rGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const dist = Math.hypot(posAttr.getX(i), posAttr.getY(i));
          const u = clamp((dist - def.rings.inner) / (def.rings.outer - def.rings.inner), 0, 1);
          uvAttr.setXY(i, u, 0.5);
        }
        ringMat = createPlanetaryRingMat(ringTex, worldPosRef, def.radius, {
          opacity: def.rings.faint ? 0.72 : 0.96
        });
        const ringMesh = new THREE.Mesh(rGeo, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        tiltPivot.add(ringMesh);
      }

      // Crisp Minimal Floating Planet Name Label
      const nameTag = makeBadgeSprite(def.name, 'rgba(8,13,34,0.72)', '#' + def.color.toString(16).padStart(6, '0'));
      nameTag.position.set(0, def.radius + 2.5, 0);
      nameTag.scale.set(def.id === 'sun' ? 6.8 : 4.4, def.id === 'sun' ? 1.25 : 0.84, 1);
      group.add(nameTag);

      const rec = {
        id: def.id, def, group, mesh, cloudMesh, tiltPivot, angle,
        orbitR: def.orbitR, radius: def.radius,
        worldPos: worldPosRef,
        ringMat, mat
      };
      this.bodies.set(def.id, rec);

      // Build Moons orbiting this planet
      if (def.moons) {
        for (const mdef of def.moons) {
          const mGroup = new THREE.Group();
          group.add(mGroup);

          const moTrack = new THREE.Mesh(
            new THREE.RingGeometry(mdef.dist - 0.06, mdef.dist + 0.06, 56),
            new THREE.MeshBasicMaterial({ color: 0x99b8e6, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
          );
          moTrack.rotation.x = -Math.PI / 2;
          group.add(moTrack);

          const mGeo = mdef.potato ? GEO.dodeca : GEO.sphere;
          const mMat = mdef.potato
            ? sciFiMat(mdef.color, { roughness: 0.78, metalness: 0.08 })
            : planetLitMat(getPlanetTexture(mdef.id), mdef.id === 'titan' ? 0x8cc0ff : mdef.color, {
                atmoStrength: mdef.id === 'titan' ? 0.78 : 0.18,
                specStrength: mdef.id === 'europa' ? 0.48 : 0.08,
                bumpStrength: (mdef.id === 'moon' || mdef.id === 'europa') ? 1.5 : 0.5
              });
          const mMesh = new THREE.Mesh(mGeo, mMat);
          if (mdef.potato) mMesh.scale.set(mdef.radius * 1.25, mdef.radius * 0.85, mdef.radius);
          else mMesh.scale.setScalar(mdef.radius);
          mMesh.userData.bodyId = mdef.id;
          mGroup.add(mMesh);

          // Titan's iconic detached blue-amber upper haze shell (just like Cassini's photo!)
          if (mdef.id === 'titan') {
            mGroup.add(createAtmosphereShell(mdef.radius, 0xe8a84a, 0.72, null, 1.13));
            mGroup.add(createAtmosphereShell(mdef.radius, 0x62a8ff, 0.36, null, 1.18));
          }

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

  // Subtle anamorphic optical lens flare when viewing the Sun in space
  _buildSunLensFlare() {
    this.flareGroup = new THREE.Group();
    this.flareStreak = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_FLARE_STREAK, color: 0xffe4ad, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    }));
    this.flareStreak.renderOrder = 20;
    this.flareGroup.add(this.flareStreak);

    this.flareGhosts = [];
    for (const [t, sz, col, op] of [
      [0.35, 16, 0x8ce8ff, 0.14],
      [0.62, 10, 0xffd278, 0.18],
      [1.28, 22, 0x9c88ff, 0.10],
      [1.55, 8, 0x70f0ff, 0.16]
    ]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX_STAR, color: col, transparent: true, opacity: op,
        blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
      }));
      sp.renderOrder = 20;
      this.flareGroup.add(sp);
      this.flareGhosts.push({ sp, t, sz, baseOp: op });
    }
    this.scene.add(this.flareGroup);
    this._flareNdc = new THREE.Vector3();
    this._flareFwd = new THREE.Vector3();
  }

  updateSunFlare(camera) {
    if (!this.flareGroup) return;
    const sunPos = this._flareNdc.set(0, 0, 0);
    const camToSun = this._flareFwd.copy(sunPos).sub(camera.position);
    const dist = camToSun.length();
    camToSun.normalize();
    const viewDir = new THREE.Vector3();
    camera.getWorldDirection(viewDir);
    const facing = viewDir.dot(camToSun);
    if (facing < 0.35 || dist < 16) { this.flareGroup.visible = false; return; }
    const p = sunPos.clone().project(camera);
    const edge = Math.max(Math.abs(p.x), Math.abs(p.y));
    const vis = clamp(1 - (edge - 0.55) / 0.6, 0, 1) * clamp((facing - 0.35) / 0.45, 0, 1);
    const distAtten = clamp(180 / Math.max(dist, 40), 0.25, 1.0);
    const k = vis * distAtten;
    this.flareGroup.visible = k > 0.02;
    if (!this.flareGroup.visible) return;

    this.flareStreak.position.set(0, 0, 0);
    const sW = Math.max(48, dist * 0.65);
    this.flareStreak.scale.set(sW, Math.max(3.5, dist * 0.035), 1);
    this.flareStreak.material.opacity = 0.46 * k;

    const centerPt = camera.position.clone().addScaledVector(viewDir, dist * 0.85);
    for (const g of this.flareGhosts) {
      g.sp.position.set(0, 0, 0).lerp(centerPt, g.t);
      g.sp.scale.setScalar(g.sz * (dist / 140));
      g.sp.material.opacity = g.baseOp * k;
    }
  }

  // Main Asteroid Belt + Kuiper Belt
  buildAsteroidBelts() {
    const rng = makeRng(9091);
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
        const s = minS + Math.pow(rng(), 3.2) * (maxS - minS);
        const sx = s * (0.7 + rng() * 0.65), sy = s * (0.55 + rng() * 0.6), sz = s * (0.7 + rng() * 0.65);
        dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        c.setHex(colArr[Math.floor(rng() * colArr.length)]);
        inst.setColorAt(i, c);
        meta.push({ angle, r, y, sx, sy, sz, speed: (0.008 + rng() * 0.008) * (rMin > 300 ? 0.35 : 1) });
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
      return { inst, meta };
    };

    this.mainBelt = makeBelt(760, 105 * ORBIT_SCALE, 128 * ORBIT_SCALE, 12, [0x8c857d, 0xa39a90, 0x706a64, 0xb5aba0], 0.09, 0.44);
    this.kuiperBelt = makeBelt(680, 276 * ORBIT_SCALE, 405 * ORBIT_SCALE, 24, [0x99b8cc, 0xc7d9e6, 0x7b98b0, 0xd4c7c0], 0.11, 0.48);

    for (const [name, ang, rad, sz, col] of [
      ['Vesta', 0.45, 111, 0.62, 0xb5aea6],
      ['Pallas', 2.65, 119, 0.58, 0x8f8c8a]
    ]) {
      const vg = new THREE.Group();
      vg.position.set(Math.cos(ang) * rad * ORBIT_SCALE, (ang - 1.5) * 1.4, Math.sin(ang) * rad * ORBIT_SCALE);
      addPart(vg, GEO.dodeca, sciFiMat(col, { roughness: 0.78 }), [0, 0, 0], { scale: [sz * 1.12, sz * 0.9, sz] });
      const tag = makeBadgeSprite(name, 'rgba(14,18,40,0.72)', '#b5aea6');
      tag.position.set(0, sz + 1.4, 0); tag.scale.set(2.8, 0.65, 1);
      vg.add(tag);
      this.scene.add(vg);
    }
  }

  // Halley's Comet with luminous animated GLSL anti-sunward Ion & Dust Tails!
  buildHalleyComet() {
    const group = new THREE.Group();
    this.scene.add(group);
    const nucleus = addPart(group, GEO.dodeca, sciFiMat(0x526478, { roughness: 0.85, rimColor: 0x70f0ff, rimStrength: 0.65 }), [0, 0, 0], { scale: [0.56, 0.36, 0.72] });
    // Glowing layered icy coma
    const coma = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_STAR, color: 0x7cf5ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coma.scale.setScalar(5.8);
    group.add(coma);
    const comaCore = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX_SPARK, color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    comaCore.scale.setScalar(3.4);
    group.add(comaCore);

    const makeTailShader = (colA, colB, opacity, speed) => new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: {
        uColA: { value: new THREE.Color(colA) },
        uColB: { value: new THREE.Color(colB) },
        uOpacity: { value: opacity },
        uSpeed: { value: speed },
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
        uniform vec3 uColA, uColB; uniform float uOpacity, uSpeed, uTime;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          // Cone tip near coma (vUv.y = 1), flared tail end far away (vUv.y = 0)
          float along = 1.0 - vUv.y;
          float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.45) * smoothstep(0.0, 0.08, along);
          float soft = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 0.7);
          float stream = 0.62 + 0.38 * sin(vUv.x * 38.0 + sin(along * 8.0 - uTime * uSpeed) * 2.2);
          float pulse = 0.8 + 0.2 * sin(along * 22.0 - uTime * (uSpeed * 2.1));
          float a = fade * soft * stream * pulse * uOpacity;
          vec3 col = mix(uColA, uColB, clamp(along * 1.1, 0.0, 1.0)) * 1.25;
          gl_FragColor = vec4(col * a, a);
        }
      `
    });

    // Long surfable anti-sunward Ion Tail (electric blue) & wide Dust Tail (warm champagne)
    this.cometTailPivot = new THREE.Group();
    group.add(this.cometTailPivot);

    const ionTail = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 48, 22, 1, true),
      makeTailShader(0x9cf8ff, 0x2690ff, 0.52, 2.8)
    );
    ionTail.rotation.x = -Math.PI / 2;
    ionTail.position.z = 24.5;
    this.cometTailPivot.add(ionTail);

    const ionCore = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 42, 18, 1, true),
      makeTailShader(0xffffff, 0x52dcff, 0.42, 3.8)
    );
    ionCore.rotation.x = -Math.PI / 2;
    ionCore.position.z = 21.5;
    this.cometTailPivot.add(ionCore);

    const dustTail = new THREE.Mesh(
      new THREE.ConeGeometry(6.6, 36, 20, 1, true),
      makeTailShader(0xfff4d4, 0xe8b464, 0.28, 1.4)
    );
    dustTail.rotation.x = -Math.PI / 2;
    dustTail.position.set(3.2, 0, 18.0);
    dustTail.rotation.y = 0.16;
    this.cometTailPivot.add(dustTail);

    const tag = makeBadgeSprite("Halley's Comet", 'rgba(10,28,54,0.82)', '#70f0ff');
    tag.position.set(0, 3.6, 0);
    group.add(tag);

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
    // Gently tilted eccentric orbit so players can visibly fly right through Halley's tail!
    const x = (Math.cos(angle) * 145 - 65) * ORBIT_SCALE;
    const z = Math.sin(angle) * 95 * ORBIT_SCALE;
    const y = Math.sin(angle) * 4.5;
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

  getBasePositionForBody(bodyId, slotIdx = 0) {
    const b = this.bodies.get(bodyId) || this.bodies.get('earth');
    const center = this.getBodyWorldPos(bodyId);
    const padDist = (b.radius || 3) + (b.def && b.def.rings ? 12.5 : 5.5);
    const a = slotIdx * 1.6 + 0.55;
    return new THREE.Vector3(
      center.x + Math.cos(a) * padDist,
      center.y + (bodyId === 'comet' ? 1.2 : 0.8),
      center.z + Math.sin(a) * padDist
    );
  }

  clearRunObjects() {
    disposeChildren(this.dynamicGroup);
    this.crystals = [];
    this.debris = [];
  }

  // Tasteful shimmering cosmic dust & micro ice-crystal clusters (replaces
  // v2's loud floating neon arcade octahedron pyramids!)
  addCrystal(pos, highOrbit = false) {
    const idx = this.crystals.length;
    const col = highOrbit ? 0xffe9b0 : (idx % 2 === 0 ? 0xaeeeff : 0xdceeff);
    const g = new THREE.Group();
    g.name = 'cosmic_dust_cluster';
    g.position.copy(pos);

    if (!SolarWorld._dustMats) {
      SolarWorld._dustMats = {
        ice: markShared(sciFiMat(0xd4f4ff, { roughness: 0.14, metalness: 0.35, emissive: 0x70dcff, emissiveIntensity: 0.55, opacity: 0.88, transparent: true })),
        gold: markShared(sciFiMat(0xfff0c4, { roughness: 0.16, metalness: 0.55, emissive: 0xffcf64, emissiveIntensity: 0.58, opacity: 0.90, transparent: true })),
        glintIce: markShared(new THREE.SpriteMaterial({ map: TEX_SPARK, color: 0x9ef0ff, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false })),
        glintGold: markShared(new THREE.SpriteMaterial({ map: TEX_SPARK, color: 0xffe49c, transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending, depthWrite: false }))
      };
    }
    const sm = highOrbit ? SolarWorld._dustMats.gold : SolarWorld._dustMats.ice;
    // 3 tiny natural tumbling micro-ice-crystal/mineral grains (zero giant neon pyramids!)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + idx * 0.7;
      const rr = k === 0 ? 0.0 : 0.32;
      const grain = new THREE.Mesh(GEO.dodeca, sm);
      const gs = k === 0 ? 0.18 : 0.11;
      grain.scale.set(gs * 1.1, gs * 0.75, gs * 1.35);
      grain.position.set(Math.cos(a) * rr, (k - 1) * 0.14, Math.sin(a) * rr);
      grain.rotation.set(a, idx, k * 1.2);
      g.add(grain);
    }
    const glint = new THREE.Sprite(highOrbit ? SolarWorld._dustMats.glintGold : SolarWorld._dustMats.glintIce);
    glint.scale.setScalar(highOrbit ? 1.85 : 1.45);
    g.add(glint);

    this.dynamicGroup.add(g);
    this.crystals.push({ mesh: g, glint, base: pos.clone(), taken: false, pull: false, k: idx, highOrbit, col });
  }

  addDebrisCluster(pos) {
    const g = new THREE.Group();
    g.position.copy(pos);
    const rocks = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.3;
      const dist = 0.7 + (i % 3) * 0.75;
      const sz = 0.18 + ((i * 7) % 5) * 0.05;
      const r = addPart(g, GEO.dodeca, sciFiMat(i % 2 ? 0x8e837c : 0x6e6660, { roughness: 0.82 }), [
        Math.cos(a) * dist, ((i % 3) - 1) * 0.55, Math.sin(a) * dist
      ], { scale: [sz * 1.15, sz * 0.85, sz] });
      rocks.push(r);
    }
    this.dynamicGroup.add(g);
    this.debris.push({ g, pos: pos.clone(), rocks, smashed: false, vel: [] });
  }

  populateMissionSpace(bases) {
    this.clearRunObjects();
    // Graceful, sparse cosmic ice-dust ribbons near planetary orbits & ring systems
    // (deep space stays vast, majestic and uncluttered!)
    const sat = this.getBodyWorldPos('saturn');
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      this.addCrystal(new THREE.Vector3(sat.x + Math.cos(ang) * 19.2, 2.5 + Math.sin(ang * 2) * 2.2, sat.z + Math.sin(ang) * 19.2), true);
    }
    // Delicate shimmering ice clusters around Uranus's ring edge
    const ura = this.getBodyWorldPos('uranus');
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      this.addCrystal(new THREE.Vector3(ura.x + Math.cos(ang) * 11.2, Math.sin(ang) * 3.0, ura.z + Math.sin(ang) * 11.2), true);
    }
    // Tasteful asteroid-belt & Kuiper micro-crystal pockets (4 per belt arc)
    for (const [rBase, cnt, hi] of [[116 * ORBIT_SCALE, 14, false], [300 * ORBIT_SCALE, 12, true]]) {
      for (let k = 0; k < cnt; k++) {
        const ang = (k / cnt) * Math.PI * 2 + 0.25;
        const r = rBase + Math.sin(k * 2.3) * 8;
        this.addCrystal(new THREE.Vector3(Math.cos(ang) * r, Math.cos(k * 1.7) * 2.4, Math.sin(ang) * r), hi);
      }
    }
    // Small orbital sample pockets near planets (3 graceful dust glints flanking each orbital arc)
    for (let i = 0; i < bases.length; i++) {
      const base = bases[i];
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + 0.4;
        this.addCrystal(new THREE.Vector3(
          base.root.position.x + Math.cos(ang) * 9.5,
          base.root.position.y + 0.6 + (k - 1) * 0.4,
          base.root.position.z + Math.sin(ang) * 9.5
        ), false);
      }
    }
    // Smashable meteoroid debris pockets along outer legs (rewarding Afterburner Boost!)
    for (let i = 0; i < bases.length - 1; i++) {
      const a = bases[i].root.position, b = bases[i + 1].root.position;
      const dist = a.distanceTo(b);
      if (dist > 80 && i > 0 && i % 3 === 0) {
        const debPos = a.clone().lerp(b, 0.55);
        debPos.y = 0;
        this.addDebrisCluster(debPos);
      }
    }
  }

  update(dt, t, shipState, callbacks) {
    const orbitFreeze = shipState.freezeOrbits ? 0 : 1;
    for (const rec of this.bodies.values()) {
      if (rec.id === 'comet' || rec.parentId) continue;
      if (rec.orbitR > 0 && orbitFreeze) {
        rec.angle += rec.def.orbitSpeed * dt * 0.22;
        rec.group.position.set(Math.cos(rec.angle) * rec.orbitR, 0, Math.sin(rec.angle) * rec.orbitR);
      }
      rec.mesh.rotation.y += (rec.def.rotSpeed || 0.3) * dt;
      if (rec.cloudMesh) rec.cloudMesh.rotation.y += (rec.def.rotSpeed || 0.3) * 1.28 * dt;
      rec.worldPos.copy(rec.group.position);
      // Keep real-time ring shadow uniform synced with orbiting Saturn / Uranus
      if (rec.mat?.uniforms?.uPlanetPos) rec.mat.uniforms.uPlanetPos.value.copy(rec.worldPos);
      if (rec.ringMat?.uniforms?.uPlanetPos) rec.ringMat.uniforms.uPlanetPos.value.copy(rec.worldPos);
    }

    if (this.sunCorona) {
      const s = 14 * (3.15 + Math.sin(t * 1.9) * 0.14);
      this.sunCorona.scale.setScalar(s);
    }
    for (const pr of this.prominences) {
      const pulse = 0.92 + 0.16 * Math.sin(t * 1.6 + pr.phase);
      pr.arc.scale.set(pulse, pulse, 1);
    }

    for (const m of this.moons) {
      if (orbitFreeze) m.angle += m.orbitSpeed * dt * 0.45;
      m.group.position.set(Math.cos(m.angle) * m.dist, 0, Math.sin(m.angle) * m.dist);
      m.mesh.rotation.y += 0.45 * dt;
      m.group.getWorldPosition(m.worldPos);
    }

    if (orbitFreeze) this.updateCometPos(dt * 0.35);

    this.mainBelt.inst.rotation.y += dt * 0.004 * orbitFreeze;
    this.kuiperBelt.inst.rotation.y += dt * 0.0018 * orbitFreeze;

    if (!shipState.active) return;

    const shipPos = shipState.pos;
    const magMult = typeof getGearBonus === 'function' ? getGearBonus('magnetMult') : 1;
    const pullDist = 13 * magMult;

    for (const c of this.crystals) {
      const m = c.mesh;
      if (c.taken) {
        if (m.visible) {
          m.position.y += dt * 7;
          m.scale.multiplyScalar(Math.exp(-dt * 8));
          if (m.scale.x < 0.03) m.visible = false;
        }
        continue;
      }
      m.rotation.y = t * 1.15 + c.k;
      m.rotation.x = Math.sin(t * 0.9 + c.k) * 0.35;
      const tw = 0.85 + 0.25 * Math.sin(t * 3.8 + c.k * 1.7);
      if (c.glint) c.glint.scale.setScalar((c.highOrbit ? 1.85 : 1.45) * tw);

      const dist = m.position.distanceTo(shipPos);
      if (shipState.magnet && dist < pullDist && !c.pull) c.pull = true;
      if (c.pull) {
        m.position.lerp(shipPos, clamp(dt * (10 + 3 * magMult), 0, 1));
      } else {
        m.position.y = c.base.y + Math.sin(t * 2.0 + c.k) * 0.28;
      }
      if (dist < (c.pull ? 2.0 : 3.0)) {
        c.taken = true;
        callbacks.onCrystal(c);
      }
    }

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

  drawRadar(canvas, shipPos, shipHeading, bases, activeTarget, isDone = () => false) {
    const cssSize = canvas.clientWidth || 132;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(cssSize * pr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; this._radarCtx = null; }
    const ctx = this._radarCtx || (this._radarCtx = canvas.getContext('2d'));
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const R = 398 * ORBIT_SCALE, Rpx = w * 0.46;
    const rr = r => Math.sqrt(Math.max(0, r) / R) * Rpx;
    const P = (x, z) => { const r = Math.hypot(x, z); const k = r > 0.001 ? rr(r) / r : 0; return [cx + x * k, cy + z * k]; };
    const u = w / 160;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(7, 12, 32, 0.86)';
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(112, 224, 255, 0.48)'; ctx.lineWidth = 2.2 * u; ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 175, 255, 0.16)'; ctx.lineWidth = 1 * u;
    for (const def of SOLAR_BODIES) {
      if (def.orbitR <= 0) continue;
      ctx.beginPath(); ctx.arc(cx, cy, rr(def.orbitR), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(195, 185, 165, 0.18)'; ctx.setLineDash([2 * u, 3 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, rr(116 * ORBIT_SCALE), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (const rec of this.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      ctx.fillStyle = '#' + rec.def.color.toString(16).padStart(6, '0');
      const r = (rec.id === 'sun' ? 5.5 : Math.max(2.2, rec.radius * 0.36)) * u;
      const [px_, pz_] = P(rec.worldPos.x, rec.worldPos.z);
      ctx.beginPath(); ctx.arc(px_, pz_, r, 0, Math.PI * 2); ctx.fill();
    }
    // Highlight Halley's Comet with a tiny cyan tail glyph on the radar!
    if (this.cometRec) {
      const [hx, hy] = P(this.cometRec.worldPos.x, this.cometRec.worldPos.z);
      const ang = Math.atan2(hy - cy, hx - cx);
      ctx.strokeStyle = 'rgba(112, 240, 255, 0.75)'; ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(ang) * 7 * u, hy + Math.sin(ang) * 7 * u); ctx.stroke();
    }

    const [sx, sy] = P(shipPos.x, shipPos.z);
    if (activeTarget) {
      ctx.strokeStyle = 'rgba(88, 220, 255, 0.85)'; ctx.lineWidth = 1.4 * u; ctx.setLineDash([3 * u, 3 * u]);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(...P(activeTarget.root.position.x, activeTarget.root.position.z)); ctx.stroke();
      ctx.setLineDash([]);
    }

    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
    for (const b of bases) {
      const [bx, by] = P(b.root.position.x, b.root.position.z);
      const done = isDone(b);
      const col = done ? '#4ce3a0' : '#ffd24a';
      if (!done || b === activeTarget) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.6 * u;
        ctx.beginPath(); ctx.arc(bx, by, (4 + pulse * 3.5) * u, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bx, by, (done ? 2.2 : 2.8) * u, 0, Math.PI * 2); ctx.fill();
    }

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
