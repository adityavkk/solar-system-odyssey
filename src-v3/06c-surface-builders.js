// ============================================================================
// 06c-surface-builders.js — v3 High-Craft Surface Scene Builders:
//   - Atmospheric Rayleigh/Mie sky dome + directional Sun glow + stars
//   - Distant horizon ridge silhouette ring around every solid world
//   - Bespoke planetary sky spectacles (Mars Phobos + blue sunset, Saturn
//     cutting across Titan's amber sky, giant Jupiter over Europa, animated
//     GLSL Aurora curtains over Earth, blazing 3D solar prominences over Sun!)
//   - Upgraded 108x108 terrain shader with Europa cracks, Mars dunes, Pluto
//     nitrogen polygons, slope cliffs & crisp ridge rim light
//   - Turbulent animated gas/ice giant & solar plasma cloud-deck sea shaders
//   - Hero 3D landmarks (Perseverance + spinning Ingenuity helicopter, Apollo
//     lander + flag, animated GLSL water/methane lakes, plasma arches!)
// ============================================================================
Object.assign(PlanetSurfaceWorld.prototype, {
  _buildSkyDome() {
    const s = this.spec;
    const sunDir = new THREE.Vector3(...(s.sunDir || [0.6, 0.36, -0.7])).normalize();
    const hasBlueSunset = s.sunsetBlue ? 1.0 : 0.0;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(s.skyTop) },
        uMid: { value: new THREE.Color(s.skyMid) },
        uHoriz: { value: new THREE.Color(s.skyHoriz) },
        uSunsetBlue: { value: new THREE.Color(s.sunsetBlue || s.skyHoriz) },
        uHasBlue: { value: hasBlueSunset },
        uSunDir: { value: sunDir },
        uSunCol: { value: new THREE.Color(s.sunCol || 0xfff4d6) },
        uSunSize: { value: s.sunSize ?? 0.8 },
        uHaze: { value: ['venus', 'titan', 'mars', 'jupiter', 'sun'].includes(this.bodyId) ? 1.0 : 0.38 },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHoriz, uSunsetBlue, uSunDir, uSunCol;
        uniform float uHasBlue, uSunSize, uHaze, uTime;
        varying vec3 vD;
        void main() {
          vec3 d = normalize(vD);
          float y = clamp(d.y, 0.0, 1.0);
          vec3 col = y < 0.24 ? mix(uHoriz, uMid, smoothstep(0.0, 0.24, y))
                              : mix(uMid, uTop, smoothstep(0.24, 0.88, y));
          // Below horizon smoothly darkens to rich shadow ground haze
          if (d.y < 0.0) col = mix(uHoriz, uTop * 0.55, clamp(-d.y * 4.5, 0.0, 1.0));
          // Crisp directional Mie sunlight scatter + disc
          float sd = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sd, mix(18.0, 6.0, uHaze)) * 0.38 * clamp(uSunSize, 0.25, 1.8);
          float core = smoothstep(1.0 - 0.0014 * uSunSize, 1.0 - 0.00025 * uSunSize, sd) * 1.35;
          // Real Martian Mie blue-silver sunset halo near the Sun!
          if (uHasBlue > 0.5) {
            float blueBand = pow(sd, 3.2) * exp(-y * 5.2);
            col = mix(col, uSunsetBlue, blueBand * 0.68);
          }
          // Subtle thin high-altitude twilight band on Pluto / Earth
          float horizCrisp = exp(-pow((y - 0.02) * 16.0, 2.0)) * 0.14;
          col += uHoriz * horizCrisp + uSunCol * (halo + core);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.worldGroup.add(new THREE.Mesh(new THREE.SphereGeometry(295, 36, 22), mat));

    // Multi-spectral crisp starfield for airless / thin-atmosphere worlds
    if (!['venus', 'titan', 'jupiter', 'sun'].includes(this.bodyId)) {
      const rng = makeRng(this.bodyId.charCodeAt(0) * 91 + 13);
      const n = this.bodyId === 'mars' ? 320 : 1050;
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      const pal = [new THREE.Color(0xa6ceff), new THREE.Color(0xf4f8ff), new THREE.Color(0xfff2cc), new THREE.Color(0xffcfa0)];
      const minEl = this.bodyId === 'mars' ? 0.32 : 0.04;
      for (let i = 0; i < n; i++) {
        const th = rng() * Math.PI * 2;
        const ph = minEl + rng() * (Math.PI * 0.48 - minEl);
        const r = 262;
        pos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
        pos[i * 3 + 1] = Math.sin(ph) * r + 4;
        pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
        const c = pal[Math.floor(rng() * pal.length)];
        const br = (0.38 + Math.pow(rng(), 1.5) * 0.62) * (this.bodyId === 'mars' ? 0.55 : 1.0);
        col[i * 3] = c.r * br; col[i * 3 + 1] = c.g * br; col[i * 3 + 2] = c.b * br;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({
        size: 1.85, vertexColors: true, map: TEX_DOT, transparent: true, opacity: 0.92,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      }));
      this.worldGroup.add(pts);
      if (this.bodyId === 'haumea') this.skyAnims.push({ obj: pts, spinY: 0.14 });
    }
  },

  _buildSkyProps() {
    const p = this.spec.skyProp;
    // Use dramatic 3/4 sunlit crescent/gibbous phase lighting for sky moons & planets!
    const rawSd = this.spec.sunDir || [0.68, 0.42, -0.6];
    const sunDir = new THREE.Vector3(rawSd[0], Math.max(0.35, rawSd[1]), 0.56).normalize();

    if (p === 'earthRise') {
      // Iconic Apollo 8 Blue Marble Earthrise (side-lit with swirling clouds & Rayleigh halo!)
      const eg = new THREE.Group();
      eg.position.set(28, 60, -168);
      const earth = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('earth'), 0x4db8ff, {
        atmoStrength: 0.92, specStrength: 0.62, specTex: getEarthSpecTexture(), nightTex: getEarthNightTexture(),
        lightDirOverride: sunDir, nightAmbient: 0.04
      }));
      earth.scale.setScalar(28);
      earth.rotation.set(0.28, -1.8, 0.2);
      const clouds = new THREE.Mesh(GEO.sphereHi, earthCloudMat(getEarthCloudsTexture(), sunDir));
      clouds.scale.setScalar(28.55);
      eg.add(earth, clouds, createAtmosphereShell(28, 0x4db8ff, 1.15, sunDir, 1.13));
      this.worldGroup.add(eg);
      this.skyAnims.push({ obj: earth, spinY: 0.05 }, { obj: clouds, spinY: 0.065 });

    } else if (p === 'jupiterBig') {
      // Colossal rotating Jupiter filling half of Europa's cracked icy horizon + volcanic Io!
      const jg = new THREE.Group();
      jg.position.set(16, 48, -158);
      const jup = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('jupiter'), 0xe6a874, {
        atmoStrength: 0.56, shearSpeed: 0.012, lightDirOverride: sunDir, nightAmbient: 0.05
      }));
      jup.scale.setScalar(68);
      jup.rotation.set(0.08, 2.35, 0.06); // frame the Great Red Spot visibly!
      jg.add(jup, createAtmosphereShell(68, 0xe8b27c, 0.65, sunDir, 1.07));
      this.worldGroup.add(jg);
      this.skyAnims.push({ obj: jup, spinY: 0.055 });

      const io = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('io'), 0xf0d658, {
        atmoStrength: 0.25, lightDirOverride: sunDir
      }));
      io.position.set(-76, 66, -155); io.scale.setScalar(6.5);
      this.worldGroup.add(io);
      this.skyAnims.push({ obj: io, spinY: 0.12, orbitX: -76, orbitR: 12, orbitSpd: 0.14 });

    } else if (p === 'saturnHaze') {
      // Saturn's colossal ringed silhouette cutting dramatically through Titan's golden-amber sky!
      const sg = new THREE.Group();
      sg.position.set(18, 56, -172);
      sg.rotation.set(0.32, -0.25, -0.34);
      const satPos = sg.position.clone();
      const satMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false,
        uniforms: { uMap: { value: getPlanetTexture('saturn') }, uSun: { value: sunDir } },
        vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }`,
        fragmentShader: `
          uniform sampler2D uMap; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main() {
            vec3 N = normalize(vN), L = normalize(uSun), V = normalize(vV);
            float lit = smoothstep(-0.18, 0.72, dot(N, L));
            float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.5);
            vec3 band = texture2D(uMap, vUv).rgb;
            vec3 hazeCol = vec3(0.76, 0.44, 0.14);
            vec3 col = mix(vec3(0.28, 0.14, 0.05), band * vec3(1.12, 0.88, 0.56), lit);
            col = mix(col, hazeCol, 0.34) + vec3(1.0, 0.76, 0.36) * rim * (0.28 + 0.72 * lit);
            gl_FragColor = vec4(col, 0.84);
          }
        `
      });
      const sat = new THREE.Mesh(GEO.sphereHi, satMat);
      sat.scale.setScalar(34);
      sg.add(sat);

      const rGeo = new THREE.RingGeometry(43, 98, 128);
      const pa = rGeo.attributes.position, ua = rGeo.attributes.uv;
      for (let i = 0; i < pa.count; i++) {
        ua.setXY(i, clamp((Math.hypot(pa.getX(i), pa.getY(i)) - 43) / 55, 0, 1), 0.5);
      }
      const rMat = createPlanetaryRingMat(makeRingTexture(false), satPos, 34, { opacity: 0.76, lightDirOverride: sunDir });
      rMat.fog = false;
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = -Math.PI / 2;
      sg.add(ring);
      this.worldGroup.add(sg);

    } else if (p === 'martianMoons') {
      // Cratered elongated Phobos visibly crossing overhead above Olympus Mons + tiny Deimos!
      const ph = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('mercury'), 0xd4a488, {
        atmoStrength: 0.12, bumpStrength: 2.0, lightDirOverride: sunDir, nightAmbient: 0.16
      }));
      ph.position.set(-22, 62, -138); ph.scale.set(9.2, 6.2, 7.0); ph.rotation.set(0.3, 0.5, 0.2);
      this.worldGroup.add(ph);
      this.skyAnims.push({ obj: ph, spinY: 0.16, transitX: 1, baseY: 62, span: 110, speed: 0.045, phase: 0.35 });

      const dei = new THREE.Mesh(GEO.dodeca, sciFiMat(0xc4b09e, { roughness: 0.85 }));
      dei.position.set(52, 76, -155); dei.scale.set(2.4, 1.8, 2.0);
      this.worldGroup.add(dei);
      this.skyAnims.push({ obj: dei, spinY: 0.25 });

    } else if (p === 'aurora') {
      // Shimmering animated GLSL Aurora Borealis curtains with real vertical magnetic field striations!
      const makeAuroraMat = (colLow, colHigh, seed) => new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
        uniforms: {
          uLow: { value: new THREE.Color(colLow) },
          uHigh: { value: new THREE.Color(colHigh) },
          uSeed: { value: seed },
          uTime: GLOBAL_TIME
        },
        vertexShader: `
          uniform float uTime, uSeed;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float wave = sin(uv.x * 9.0 + uTime * 0.55 + uSeed) * 14.0
                       + cos(uv.x * 16.0 - uTime * 0.35 + uSeed * 2.0) * 6.0;
            p.z += wave;
            p.y += sin(uv.x * 5.0 + uTime * 0.3 + uSeed) * 5.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uLow, uHigh; uniform float uTime, uSeed;
          varying vec2 vUv;
          void main() {
            float rays = 0.45 + 0.55 * sin(vUv.x * 58.0 + sin(uTime * 0.7 + vUv.x * 14.0 + uSeed) * 3.0);
            float fine = 0.55 + 0.45 * cos(vUv.x * 124.0 - uTime * 1.4 + uSeed);
            float vert = smoothstep(0.0, 0.22, vUv.y) * pow(1.0 - vUv.y, 1.75);
            float horiz = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
            float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.0 - uTime * 2.1 + uSeed);
            float a = vert * horiz * rays * fine * shimmer * 0.96;
            vec3 col = mix(uLow, uHigh, smoothstep(0.18, 0.82, vUv.y)) * 1.55;
            gl_FragColor = vec4(col * a, a);
          }
        `
      });
      for (const [y, z, w, h, c1, c2, seed, ry] of [
        [36, -118, 240, 56, 0x38ff9c, 0x8a58ff, 0.0, 0.08],
        [48, -142, 270, 62, 0x36f5d4, 0xc25cff, 2.1, -0.14],
        [30, -104, 210, 48, 0x52ff88, 0x45c8ff, 4.4, 0.20]
      ]) {
        const rib = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 48, 4), makeAuroraMat(c1, c2, seed));
        rib.position.set(0, y, z); rib.rotation.y = ry;
        this.worldGroup.add(rib);
      }
      // Crisp glowing crescent Moon
      const moon = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('moon'), 0xdce6f5, {
        atmoStrength: 0.12, lightDirOverride: sunDir, nightAmbient: 0.04
      }));
      moon.position.set(68, 74, -168); moon.scale.setScalar(11);
      this.worldGroup.add(moon);

    } else if (p === 'solarProminences') {
      // Blazing 3D arching solar prominence plasma loops looming across the Sun's deck horizon!
      const promMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main() {
            float flow = 0.55 + 0.45 * sin(vUv.x * 28.0 - uTime * 3.2);
            float stria = 0.65 + 0.35 * sin(vUv.y * 18.0 + uTime * 2.1);
            float edge = sin(vUv.y * 3.14159);
            float arch = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
            float a = edge * arch * flow * stria * 0.86;
            vec3 col = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.92, 0.46), flow * edge) * 1.45;
            gl_FragColor = vec4(col * a, a);
          }
        `
      });
      for (const [x, y, z, R, tube, ry, rz] of [
        [0, -14, -118, 72, 4.8, 0.12, 0],
        [-58, -16, -138, 54, 3.6, 0.52, 0.1],
        [62, -16, -132, 48, 3.2, -0.46, -0.08],
        [18, -14, -154, 92, 5.4, -0.18, 0.06]
      ]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 14, 52, Math.PI), promMat);
        loop.position.set(x, y, z);
        loop.rotation.set(0, ry, rz);
        this.worldGroup.add(loop);
        this.skyAnims.push({ obj: loop, pulse: 0.05, phase: x * 0.1 });
      }

    } else if (p === 'charonBig') {
      // Huge binary partner Charon (with dark reddish Mordor Macula cap!) over Pluto
      const ch = new THREE.Mesh(GEO.sphereHi, planetLitMat(getPlanetTexture('charon'), 0x99b4d4, {
        atmoStrength: 0.16, bumpStrength: 1.5, lightDirOverride: sunDir, nightAmbient: 0.07
      }));
      ch.position.set(-28, 58, -145); ch.scale.setScalar(30);
      this.worldGroup.add(ch);
      this.skyAnims.push({ obj: ch, spinY: 0.02 });

    } else if (p === 'giantSun') {
      // 3x-wide blazing radial-streamer Sun hanging low above Mercury's Caloris Basin!
      const cor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), createSunCoronaMat());
      cor.position.set(36, 48, -150); cor.scale.setScalar(68);
      this.worldGroup.add(cor);

    } else if (p === 'saturnRingsOverhead' || p === 'haumeaRingSky' || p === 'uranusVerticalRings') {
      const faint = p !== 'saturnRingsOverhead';
      const rGeo = new THREE.RingGeometry(108, 188, 128);
      const posA = rGeo.attributes.position, uvA = rGeo.attributes.uv;
      for (let i = 0; i < posA.count; i++) {
        uvA.setXY(i, clamp((Math.hypot(posA.getX(i), posA.getY(i)) - 108) / 80, 0, 1), 0.5);
      }
      const ring = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({
        map: makeRingTexture(faint), transparent: true, opacity: faint ? 0.62 : 0.92,
        side: THREE.DoubleSide, depthWrite: false, fog: false
      }));
      ring.position.set(0, p === 'uranusVerticalRings' ? -24 : -22, -44);
      ring.rotation.set(
        p === 'uranusVerticalRings' ? 0.16 : 1.08,
        p === 'uranusVerticalRings' ? 0.28 : 0.08,
        p === 'uranusVerticalRings' ? 0.12 : 0.26
      );
      this.worldGroup.add(ring);

      if (p === 'saturnRingsOverhead') {
        const enc = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('enceladus'), 0xb8ecff, { atmoStrength: 0.35, lightDirOverride: sunDir }));
        enc.position.set(-64, 58, -162); enc.scale.setScalar(7.5);
        this.worldGroup.add(enc);
      }

    } else if (p === 'galileanMoonsSky') {
      // Io & Europa gleaming overhead above Jupiter's stormy Great Red Spot deck
      const io = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('io'), 0xf0d658, { atmoStrength: 0.25, lightDirOverride: sunDir }));
      io.position.set(-44, 60, -155); io.scale.setScalar(13);
      const eu = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('europa'), 0x9ce2ff, { atmoStrength: 0.3, lightDirOverride: sunDir }));
      eu.position.set(54, 48, -168); eu.scale.setScalar(9.5);
      this.worldGroup.add(io, eu);
      this.skyAnims.push({ obj: io, spinY: 0.08 }, { obj: eu, spinY: 0.06 });

    } else if (p === 'tritonSky') {
      // Backlit Triton + wispy high-altitude methane cirrus ribbons over Neptune
      const tr = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('triton'), 0xd9c7e4, { atmoStrength: 0.32, lightDirOverride: sunDir }));
      tr.position.set(36, 56, -156); tr.scale.setScalar(18);
      this.worldGroup.add(tr);
      this.skyAnims.push({ obj: tr, spinY: 0.04 });

    } else if (p === 'cometIonSky') {
      // Sweeping luminous electric-blue ion tail & golden dust veil arching across Halley's sky!
      const veilMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main() {
            float str = 0.55 + 0.45 * sin(vUv.x * 34.0 + sin(vUv.y * 8.0 - uTime * 2.2) * 2.5);
            float env = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
            vec3 col = mix(vec3(0.32, 0.88, 1.0), vec3(1.0, 0.9, 0.68), smoothstep(0.35, 0.85, vUv.x));
            gl_FragColor = vec4(col * str * env * 0.42, str * env * 0.42);
          }
        `
      });
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(240, 150, 16, 4), veilMat);
      veil.position.set(10, 62, -135); veil.rotation.set(0.38, -0.15, -0.22);
      this.worldGroup.add(veil);

    } else if (p === 'asteroidBeltSky') {
      // Tumbling sunlit distant main-belt asteroids drifting overhead
      const rng = makeRng(1801);
      for (let i = 0; i < 16; i++) {
        const a = -2.2 + (i / 15) * 4.4;
        const m = new THREE.Mesh(GEO.dodeca, sciFiMat(i % 2 ? 0x9b958c : 0x7a7672, { roughness: 0.85 }));
        m.position.set(Math.sin(a) * 165, 32 + rng() * 48, -Math.cos(a) * 155);
        const s = 1.4 + rng() * 3.8;
        m.scale.set(s * 1.3, s * 0.8, s);
        this.worldGroup.add(m);
        this.skyAnims.push({ obj: m, spinY: 0.15 + rng() * 0.25, spinZ: 0.1 });
      }

    } else if (p === 'venusClouds') {
      // Swirling layered glowing golden sulfuric cloud canopy overhead
      const cMat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
        uniforms: { uTime: GLOBAL_TIME },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5; float r = length(p);
            float w = sin(vUv.x * 16.0 + uTime * 0.18 + cos(vUv.y * 12.0) * 1.4) * 0.5 + 0.5;
            float flash = pow(max(0.0, sin(uTime * 1.7) * sin(uTime * 3.9)), 12.0) * exp(-dot(p - vec2(-0.12, 0.08), p - vec2(-0.12, 0.08)) * 45.0);
            float a = smoothstep(0.5, 0.15, r) * (0.28 + 0.34 * w);
            vec3 col = mix(vec3(0.75, 0.42, 0.12), vec3(0.98, 0.78, 0.36), w) + vec3(1.0, 0.92, 0.72) * flash * 1.8;
            gl_FragColor = vec4(col, a);
          }
        `
      });
      const canopy = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), cMat);
      canopy.rotation.x = Math.PI / 2; canopy.position.y = 82;
      this.worldGroup.add(canopy);

    } else if (p === 'dysnomiaSky' || p === 'mk2Sky') {
      const sunDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_SPARK, color: 0xffffff, blending: THREE.AdditiveBlending, fog: false }));
      sunDot.position.set(48, 72, -165); sunDot.scale.setScalar(11);
      this.worldGroup.add(sunDot);
      const m = new THREE.Mesh(GEO.sphere, planetLitMat(getPlanetTexture('mercury'), p === 'mk2Sky' ? 0x5c4c46 : 0xb8c8e0, {
        atmoStrength: 0.14, lightDirOverride: sunDir
      }));
      m.position.set(-38, 60, -145); m.scale.setScalar(p === 'mk2Sky' ? 10 : 14);
      this.worldGroup.add(m);
    }
  },

  _buildHorizonRing() {
    // Distant sculptural mountain/crater-rim silhouette enclosing solid worlds so
    // the horizon looks expansive and seamless instead of ending as a square card!
    const segs = 128;
    const rIn = 148, rOut = 152;
    const geo = new THREE.CylinderGeometry(rIn, rOut, 28, segs, 1, true);
    const pos = geo.attributes.position;
    const seed = this.bodyId.charCodeAt(0) * 1.73;
    const amp = this.bodyId === 'europa' ? 7 : this.bodyId === 'mars' ? 19 : 14;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) {
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        const h = (Math.sin(ang * 5 + seed) * 0.5 + Math.cos(ang * 11 - seed * 2) * 0.35 + Math.sin(ang * 23 + seed) * 0.25) * 0.5 + 0.5;
        // Keep central sightline slightly lower so hero landmark & sky planet pop cleanly!
        const notch = 1 - Math.exp(-Math.pow(ang + Math.PI / 2, 2) * 3.5) * 0.45;
        pos.setY(i, 2 + h * amp * notch);
      } else {
        pos.setY(i, -16);
      }
    }
    const colA = new THREE.Color(this.spec.rockCol || this.spec.groundB).lerp(new THREE.Color(this.spec.fogColor), 0.52);
    const colB = new THREE.Color(this.spec.skyHoriz).lerp(new THREE.Color(this.spec.fogColor), 0.55);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, fog: false, depthWrite: false, transparent: true,
      uniforms: { uCol: { value: colA }, uRim: { value: colB } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uCol, uRim; varying vec2 vUv;
        void main() {
          vec3 c = mix(uCol * 0.85, uRim, smoothstep(0.55, 1.0, vUv.y) * 0.45);
          gl_FragColor = vec4(c, smoothstep(0.0, 0.18, vUv.y) * 0.92);
        }
      `
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.y = -2;
    this.worldGroup.add(ring);
  },

  _buildSolidTerrainWorld() {
    this._buildHorizonRing();
    const size = 180, segs = 104;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(this.spec.groundA);
    const cB = new THREE.Color(this.spec.groundB);
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);

      const t = clamp((y + 4) / 16, 0, 1);
      tmpC.copy(cB).lerp(cA, t);

      for (const f of this.spec.features) {
        const d = Math.hypot(x - f.x, z - f.z);
        if (d < f.r * 1.05) {
          const blend = clamp(1 - d / (f.r * 1.05), 0, 1);
          if (f.kind === 'saltcrater' || f.kind === 'heartglacier') {
            tmpC.lerp(new THREE.Color(f.col), Math.pow(blend, 0.65) * 0.95);
          } else if (f.kind === 'volcano') {
            if (d < f.r * 0.26) tmpC.lerp(new THREE.Color(f.glow), (1 - d / (f.r * 0.26)) * 0.9);
            else tmpC.lerp(new THREE.Color(f.col), blend * 0.55);
          } else if (f.kind === 'canyon') {
            tmpC.lerp(new THREE.Color(f.col), blend * 0.65);
          }
        }
      }
      colors[i * 3] = tmpC.r; colors[i * 3 + 1] = tmpC.g; colors[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const icyWorld = ['europa', 'pluto', 'haumea', 'eris', 'ceres', 'comet'].includes(this.bodyId);
    const styleFlag = this.bodyId === 'europa' ? 1.0 : this.bodyId === 'mars' ? 2.0 : this.bodyId === 'pluto' ? 3.0 : 0.0;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uSunCol: { value: new THREE.Color(this.spec.sunCol || 0xfff4d6) },
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uCliffCol: { value: new THREE.Color(this.spec.rockCol) },
        uSpec: { value: icyWorld ? 0.52 : 0.14 },
        uStyle: { value: styleFlag }
      },
      vertexShader: `
        attribute vec3 color;
        varying vec3 vColor, vNormalW, vWorldPos;
        void main() {
          vColor = color;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uSunCol, uFogColor, uCliffCol;
        uniform float uFogNear, uFogFar, uSpec, uStyle;
        varying vec3 vColor, vNormalW, vWorldPos;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          float g1 = n2(vWorldPos.xz * 0.28);
          float g2 = n2(vWorldPos.xz * 1.45);
          float g3 = n2(vWorldPos.xz * 4.8);
          float strata = sin(vWorldPos.y * 4.4 + g1 * 3.0) * 0.5 + 0.5;
          float micro = (g1 * 0.5 + g2 * 0.35 + g3 * 0.15) - 0.5;

          vec3 Np = normalize(N + vec3(micro * 0.28, 0.0, (g2 - 0.5) * 0.28));
          float slope = 1.0 - smoothstep(0.58, 0.89, N.y);
          vec3 albedo = mix(vColor * (0.86 + micro * 0.30), uCliffCol * (0.68 + strata * 0.42), slope * 0.78);

          // World-signature procedural surface micro-patterns!
          if (uStyle > 0.5 && uStyle < 1.5) {
            // Europa crisscrossing reddish-rust tectonic ice lineae cracks!
            float c1 = abs(sin((vWorldPos.x * 0.14 + vWorldPos.z * 0.09) + g1 * 1.8));
            float c2 = abs(sin((vWorldPos.x * -0.08 + vWorldPos.z * 0.16) + g2 * 0.6));
            float crack = smoothstep(0.08, 0.015, min(c1, c2));
            albedo = mix(albedo, vec3(0.58, 0.30, 0.20), crack * 0.72);
          } else if (uStyle > 1.5 && uStyle < 2.5) {
            // Mars wind-rippled ochre sand dunes across the plains!
            float ripple = sin(vWorldPos.x * 1.3 + vWorldPos.z * 0.85 + g1 * 3.5);
            Np = normalize(Np + vec3(ripple * 0.09 * (1.0 - slope), 0.0, ripple * 0.06 * (1.0 - slope)));
            albedo *= 0.94 + ripple * 0.06 * (1.0 - slope);
          } else if (uStyle > 2.5) {
            // Pluto polygonal nitrogen-ice convection cells near Tombaugh Regio
            float distHeart = length(vWorldPos.xz - vec2(0.0, -34.0));
            if (distHeart < 22.0) {
              float px = abs(sin(vWorldPos.x * 0.48 + g1 * 1.2) * cos(vWorldPos.z * 0.48 - g1 * 1.2));
              float seam = smoothstep(0.14, 0.03, px) * (1.0 - distHeart / 22.0);
              albedo = mix(albedo, vec3(0.76, 0.66, 0.62), seam * 0.42);
            }
          }

          // Dramatic 3/4 cross-sun lighting + warm bounce + crater occlusion + ridge rim!
          float ndl = max(dot(Np, L), 0.0);
          float wrap = max((dot(Np, L) + 0.18) / 1.18, 0.0);
          float ao = clamp(0.72 + (vWorldPos.y + 4.0) * 0.04, 0.56, 1.0);
          vec3 hemi = mix(uGroundCol * 0.65, uSkyCol * 0.78, Np.y * 0.5 + 0.5) * 0.44 * ao;
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(Np, H), 0.0), uStyle > 0.5 && uStyle < 1.5 ? 46.0 : 28.0) * uSpec * ndl;
          float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2) * smoothstep(0.0, 0.8, slope + 0.25) * 0.24;
          vec3 col = albedo * (hemi + uSunCol * wrap * 1.12) + uSunCol * spec + uSkyCol * rim;

          // Clean aerial perspective fog that keeps hero landmarks sharp & fades far edges!
          float dist = length(cameraPosition - vWorldPos);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogF * 0.88);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.name = 'surface_ground';
    this.worldGroup.add(terrain);

    // Scatter grounded natural boulders & angular rock outcrops (keep landing pad clear)
    const rng = makeRng(this.bodyId.charCodeAt(0) * 131 + 7);
    const rockMat = sciFiMat(this.spec.rockCol, { roughness: 0.82, metalness: 0.06, rimStrength: 0.16 });
    const count = 110;
    const inst = new THREE.InstancedMesh(GEO.dodeca, rockMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 144, z = (rng() - 0.5) * 144;
      if (Math.hypot(x, z - 14) < 18 || Math.hypot(x, z + 38) < 12 || (Math.abs(x) < 7 && z > -24 && z < 16)) { dummy.scale.setScalar(0.001); }
      else {
        const y = this.getHeight(x, z);
        const s = 0.28 + Math.pow(rng(), 2.3) * 1.65;
        dummy.position.set(x, y + s * 0.26, z);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(s * 1.3, s * 0.68, s);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(inst);
  },

  _buildCloudDeckWorld() {
    // Rich animated turbulent domain-warped storm cloud / boiling solar plasma sea below the decks!
    const isSun = this.bodyId === 'sun';
    const isJup = this.bodyId === 'jupiter';
    const hasLightning = this.bodyId === 'jupiter' || this.bodyId === 'saturn' || this.bodyId === 'neptune';
    const cloudMat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uA: { value: new THREE.Color(this.spec.deckA) },
        uB: { value: new THREE.Color(this.spec.deckB) },
        uFog: { value: new THREE.Color(this.spec.fogColor) },
        uIsSun: { value: isSun ? 1.0 : 0.0 },
        uIsJup: { value: isJup ? 1.0 : 0.0 },
        uLightning: { value: hasLightning ? 1.0 : 0.0 },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec2 vUv; varying vec3 vWp; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vWp=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform vec3 uA, uB, uFog; uniform float uIsSun, uIsJup, uLightning, uTime;
        varying vec2 vUv; varying vec3 vWp;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*n2(p); p*=2.06; a*=0.5; } return v; }
        void main() {
          vec2 p = vWp.xz * (uIsSun > 0.5 ? 0.045 : 0.024);
          float t = uTime * (uIsSun > 0.5 ? 0.25 : 0.14);
          vec2 w = vec2(fbm(p + vec2(t, 0.0)), fbm(p + vec2(3.1, -t * 0.6)));
          float band = sin(p.y * 5.2 + w.x * 3.8) * 0.5 + 0.5;
          float detail = fbm(p * 2.4 + w * 2.2 + vec2(t * 1.4, 0.0));
          float k = mix(band, detail, uIsSun > 0.5 ? 0.78 : 0.46);
          vec3 col = mix(uA * 0.72, uB * 1.12, clamp(k, 0.0, 1.0));
          if (uIsJup > 0.5) {
            // Swirling Great Red Spot right beneath the main overlook deck!
            vec2 gp = (vWp.xz - vec2(0.0, -48.0)) / vec2(44.0, 30.0);
            float gr = length(gp);
            if (gr < 1.2) {
              float ang = atan(gp.y, gp.x) + (1.2 - gr) * 4.5 - uTime * 0.25;
              float sw = 0.5 + 0.5 * sin(ang * 3.0 + gr * 10.0);
              vec3 redSpot = mix(vec3(0.68, 0.18, 0.09), vec3(0.95, 0.44, 0.24), sw);
              col = mix(col, redSpot, smoothstep(1.18, 0.55, gr));
            }
          }
          if (uIsSun > 0.5) {
            col *= 1.32;
          }
          if (uLightning > 0.5) {
            float bolt = pow(max(0.0, sin(uTime * 2.9) * sin(uTime * 7.3 + 1.4)), 18.0);
            float cell = exp(-dot(vWp.xz - vec2(sin(floor(uTime))*45.0, -35.0), vWp.xz - vec2(sin(floor(uTime))*45.0, -35.0)) * 0.0018);
            col += vec3(0.75, 0.90, 1.0) * bolt * cell * 1.4;
          }
          float d = length(vWp.xz);
          col = mix(col, uFog, smoothstep(115.0, 265.0, d));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), cloudMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -18;
    this.worldGroup.add(sea);

    // Subtle secondary translucent mist/cloud layer drifting between deck & sea!
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshBasicMaterial({ color: this.spec.deckB, transparent: true, opacity: isSun ? 0.08 : 0.14, depthWrite: false })
    );
    mist.rotation.x = -Math.PI / 2; mist.position.y = -10;
    this.worldGroup.add(mist);

    // Sleek Interconnected Floating Sci-Fi Research Sky-Platforms & Illuminated Bridges
    const deckMat = sciFiMat(0x202a44, { roughness: 0.28, metalness: 0.72 });
    const padInnerM = sciFiMat(0x2d3b5c, { roughness: 0.36, metalness: 0.52 });
    const chromeM = sciFiMat(0xb0c4dc, { roughness: 0.18, metalness: 0.88 });
    const trimMat = new THREE.MeshBasicMaterial({ color: this.spec.accent });

    const buildPlatform = (x, z, r) => {
      const plat = addPart(this.worldGroup, GEO.cyl, deckMat, [x, -0.38, z], { scale: [r, 0.76, r] });
      plat.name = 'surface_ground';
      addPart(this.worldGroup, GEO.cyl, padInnerM, [x, -0.01, z], { scale: [r * 0.90, 0.06, r * 0.90] });
      addPart(this.worldGroup, GEO.torusUltraThin, trimMat, [x, 0.05, z], { scale: r * 0.97, rot: [Math.PI / 2, 0, 0] });
      // Under-deck repulsor thruster core glowing downward
      addPart(this.worldGroup, GEO.cone, deckMat, [x, -2.1, z], { scale: [r * 0.45, 2.8, r * 0.45], rot: [Math.PI, 0, 0] });
      addPart(this.worldGroup, GEO.torusThin, holoRingMat(this.spec.accent, 0.75, 6, 1.8), [x, -3.2, z], { scale: r * 0.28, rot: [Math.PI / 2, 0, 0] });
      // Perimeter low safety bollards
      const posts = Math.round(r * 0.6);
      for (let i = 0; i < posts; i++) {
        const a = (i / posts) * Math.PI * 2;
        addPart(this.worldGroup, GEO.cyl, chromeM, [x + Math.cos(a) * (r - 0.45), 0.32, z + Math.sin(a) * (r - 0.45)], { scale: [0.08, 0.64, 0.08] });
      }
    };

    buildPlatform(0, 14, 17);

    for (const f of this.spec.features) {
      buildPlatform(f.x, f.z, 12);
      const from = new THREE.Vector3(0, 0, 14), to = new THREE.Vector3(f.x, 0, f.z);
      const fullLen = from.distanceTo(to);
      const dir = to.clone().sub(from).normalize();
      // Trim bridge endpoints cleanly to the platform rims (no crossing X-lines inside the hub!)
      const startPt = from.clone().addScaledVector(dir, 16.0);
      const endPt = to.clone().addScaledVector(dir, -11.1);
      const span = Math.max(2, fullLen - 27.1);
      const mid = startPt.clone().lerp(endPt, 0.5);
      const ang = Math.atan2(dir.x, dir.z);
      const bridge = addPart(this.worldGroup, GEO.box, sciFiMat(0x2c4268, { roughness: 0.26, metalness: 0.68, opacity: 0.92, transparent: true }), [mid.x, -0.18, mid.z], { scale: [4.6, 0.34, span], rot: [0, ang, 0] });
      bridge.name = 'surface_ground';
      const sideX = Math.cos(ang) * 2.22, sideZ = -Math.sin(ang) * 2.22;
      for (const s of [-1, 1]) {
        addPart(this.worldGroup, GEO.box, trimMat, [mid.x + sideX * s, 0.02, mid.z + sideZ * s], { scale: [0.09, 0.06, span], rot: [0, ang, 0] });
      }
    }
  },

  _buildLandmarks() {
    const chromeM = sciFiMat(0xb8c8de, { roughness: 0.18, metalness: 0.88 });
    for (const f of this.spec.features) {
      const g = new THREE.Group();
      const y = this.getHeight(f.x, f.z);
      const pos = new THREE.Vector3(f.x, y, f.z);
      g.position.copy(pos);

      const glowM = new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.9 });

      if (f.kind === 'volcano') {
        // Grounded caldera rim & recessed glowing magma pool
        const cragM = sciFiMat(f.col, { roughness: 0.78, metalness: 0.08, rimColor: f.glow, rimStrength: 0.32 });
        addPart(g, GEO.torus, cragM, [0, -0.45, 0], { scale: [3.8, 3.8, 1.2], rot: [Math.PI / 2, 0, 0] });
        addPart(g, GEO.disc, glowM, [0, -0.35, 0], { scale: 3.4, rot: [-Math.PI / 2, 0, 0] });
        addPart(g, GEO.torusUltraThin, holoRingMat(f.glow, 0.58, 8, 1.4), [0, 0.35, 0], { scale: 4.5, rot: [Math.PI / 2, 0, 0] });
      } else if (f.kind === 'plasmaArch') {
        // Iconic towering glowing solar coronal loop arch right on the Sun's main observation deck!
        const archMat = holoRingMat(0xffe066, 0.95, 10, 4.0);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.65, 12, 40, Math.PI), archMat);
        arch.position.set(0, 0.2, 0);
        g.add(arch);
        const core = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.26, 8, 36, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
        g.add(core);
        for (const s of [-7.2, 7.2]) {
          addPart(g, GEO.sphere, glowM, [s, 0.3, 0], { scale: [1.6, 0.7, 1.6] });
        }
      } else if (f.kind === 'saltcrater') {
        // Dazzling bright layered crystalline salt dome formations
        for (let i = 0; i < 7; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = i === 0 ? 0 : 2.8 + (i % 2) * 1.5;
          addPart(g, GEO.dodeca, sciFiMat(f.col, { roughness: 0.14, metalness: 0.24, emissive: f.col, emissiveIntensity: 0.36 }), [Math.cos(a) * r, i === 0 ? 0.95 : 0.55, Math.sin(a) * r], { scale: i === 0 ? [3.2, 1.35, 3.0] : [1.2, 0.85, 1.1], rot: [0.1, a, 0] });
        }
      } else if (f.kind === 'rover') {
        // Detailed 3D NASA Perseverance Rover + hovering spinning Ingenuity helicopter!
        const rv = new THREE.Group();
        addPart(rv, GEO.box, sciFiMat(0xf4f7fc, { roughness: 0.28, metalness: 0.22 }), [0, 1.15, 0], { scale: [1.65, 0.68, 2.35] });
        addPart(rv, GEO.box, sciFiMat(0xd4a238, { roughness: 0.22, metalness: 0.85 }), [0, 1.18, -1.28], { scale: [0.55, 0.5, 0.6], rot: [0.35, 0, 0] }); // RTG power pack
        addPart(rv, GEO.cyl, chromeM, [0, 1.92, 0.75], { scale: [0.09, 1.12, 0.09] });
        addPart(rv, GEO.box, sciFiMat(0xeef4fc, { roughness: 0.3 }), [0, 2.48, 0.75], { scale: [0.72, 0.36, 0.46] });
        addPart(rv, GEO.sphere, glowM, [0, 2.48, 1.0], { scale: 0.11 });
        for (const sx of [-1.08, 1.08]) {
          addPart(rv, GEO.box, chromeM, [sx * 0.88, 0.78, 0], { scale: [0.08, 0.08, 1.95] });
          for (const sz of [-0.95, 0, 0.95]) {
            addPart(rv, GEO.cyl, sciFiMat(0x1f2536, { metalness: 0.78, roughness: 0.35 }), [sx, 0.42, sz], { scale: [0.38, 0.30, 0.38], rot: [0, 0, Math.PI / 2] });
          }
        }
        g.add(rv);
        // Hovering Ingenuity Mars Helicopter right beside Perseverance!
        const heli = new THREE.Group(); heli.position.set(2.9, 2.6, 0.8);
        addPart(heli, GEO.box, sciFiMat(0xf0b842, { metalness: 0.85, roughness: 0.2 }), [0, 0, 0], { scale: [0.38, 0.32, 0.38] });
        addPart(heli, GEO.cyl, chromeM, [0, 0.32, 0], { scale: [0.03, 0.42, 0.03] });
        const rotor = addPart(heli, GEO.box, sciFiMat(0x28324d, { metalness: 0.6 }), [0, 0.48, 0], { scale: [1.6, 0.025, 0.10] });
        addPart(heli, GEO.box, sciFiMat(0x1d4db8, { metalness: 0.8 }), [0, 0.56, 0], { scale: [0.55, 0.025, 0.24] });
        g.add(heli);
        this.skyAnims.push({ obj: rotor, spinY: 22 }, { obj: heli, wave: 2.3 });
      } else if (f.kind === 'lander') {
        // Gold-foil Apollo Eagle / Huygens / Philae Science Lander + dish + beacon flag!
        addPart(g, GEO.cyl, sciFiMat(0xf5b832, { roughness: 0.18, metalness: 0.92 }), [0, 1.15, 0], { scale: [1.95, 1.32, 1.95] });
        addPart(g, GEO.box, sciFiMat(0xe4ecf8, { roughness: 0.32, metalness: 0.3 }), [0, 2.28, 0], { scale: [1.45, 1.12, 1.45] });
        addPart(g, GEO.box, sciFiMat(0x1b2438, { roughness: 0.12, metalness: 0.88 }), [0, 2.4, 0.74], { scale: [0.85, 0.38, 0.06] });
        addPart(g, GEO.sphere, chromeM, [0.55, 3.05, 0], { scale: [0.45, 0.12, 0.45], rot: [0.5, 0, 0] });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          addPart(g, GEO.cyl, chromeM, [Math.cos(a) * 2.15, 0.72, Math.sin(a) * 2.15], { scale: [0.075, 1.75, 0.075], rot: [Math.sin(a) * 0.46, 0, -Math.cos(a) * 0.46] });
          addPart(g, GEO.cyl, sciFiMat(0xf5b832, { metalness: 0.85 }), [Math.cos(a) * 2.6, 0.06, Math.sin(a) * 2.6], { scale: [0.36, 0.07, 0.36] });
        }
        // Deployed expedition flag post
        addPart(g, GEO.cyl, chromeM, [-3.2, 1.15, 1.6], { scale: [0.03, 2.3, 0.03] });
        addPart(g, GEO.box, sciFiMat(0x4f9cff, { emissive: 0x3b82f6, emissiveIntensity: 0.2 }), [-2.65, 1.98, 1.6], { scale: [1.1, 0.62, 0.03] });
      } else if (f.kind === 'lake') {
        // Animated shimmering reflective liquid water / methane sea!
        const lakeMat = new THREE.ShaderMaterial({
          transparent: true,
          uniforms: {
            uCol: { value: new THREE.Color(f.col) },
            uSky: GLOBAL_SKY_COL,
            uLight: GLOBAL_LIGHT_DIR,
            uTime: GLOBAL_TIME
          },
          vertexShader: `varying vec3 vWp; varying vec2 vUv; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vWp=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
          fragmentShader: `
            uniform vec3 uCol, uSky, uLight; uniform float uTime; varying vec3 vWp; varying vec2 vUv;
            void main() {
              float r = length(vUv - 0.5) * 2.0;
              float w1 = sin(vWp.x * 1.4 + uTime * 1.8) * cos(vWp.z * 1.2 - uTime * 1.4);
              float w2 = sin((vWp.x - vWp.z) * 2.6 + uTime * 2.5);
              vec3 N = normalize(vec3((w1 + w2 * 0.5) * 0.08, 1.0, (w1 - w2 * 0.5) * 0.08));
              vec3 V = normalize(cameraPosition - vWp);
              vec3 L = normalize(uLight);
              float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
              float spec = pow(max(dot(N, normalize(L + V)), 0.0), 92.0) * 1.3;
              float shore = smoothstep(0.75, 1.0, r);
              vec3 col = mix(uCol * 0.72, uSky * 1.05, fres * 0.65) + vec3(spec) + vec3(0.45, 0.85, 1.0) * shore * 0.25;
              gl_FragColor = vec4(col, mix(0.92, 0.42, shore));
            }
          `
        });
        const pool = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.86, 44), lakeMat);
        pool.rotation.x = -Math.PI / 2; pool.position.y = 0.72;
        g.add(pool);
      } else if (f.kind === 'vortex') {
        const r1 = addPart(g, GEO.torusThin, holoRingMat(f.glow, 0.9, 6, 2.2), [0, 1.9, 0], { scale: 4.5, rot: [Math.PI / 2, 0, 0] });
        const r2 = addPart(g, GEO.torusUltraThin, holoRingMat(0xffffff, 0.75, 4, -3.1), [0, 2.9, 0], { scale: 3.0, rot: [Math.PI / 2, 0, 0] });
        const r3 = addPart(g, GEO.torusThin, holoRingMat(f.col, 0.8, 8, 1.6), [0, 1.0, 0], { scale: 5.6, rot: [Math.PI / 2, 0, 0] });
        this.skyAnims.push({ obj: r1, spinZ: 0.9 }, { obj: r2, spinZ: -1.6 }, { obj: r3, spinZ: 0.45 });
      } else if (f.kind === 'icedome') {
        // Clustered translucent faceted crystalline ice spires firmly rooted in slope!
        const iceM = sciFiMat(f.col, { roughness: 0.12, metalness: 0.36, emissive: f.glow, emissiveIntensity: 0.24, rimColor: 0xffffff, rimStrength: 0.6 });
        addPart(g, GEO.cone, iceM, [0, 1.4, 0], { scale: [2.5, 4.8, 2.5] });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.3;
          addPart(g, GEO.cone, iceM, [Math.cos(a) * 1.7, 0.5, Math.sin(a) * 1.7], { scale: [1.1, 3.0, 1.1], rot: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2] });
        }
      } else if (f.kind === 'heartglacier') {
        const iceM = sciFiMat(0xfff5f0, { roughness: 0.12, metalness: 0.28, emissive: 0xffb3d6, emissiveIntensity: 0.22, rimColor: 0xffffff, rimStrength: 0.65 });
        addPart(g, GEO.cone, iceM, [0, 1.9, 0], { scale: [2.2, 3.8, 2.2] });
        addPart(g, GEO.cone, iceM, [-1.6, 1.1, 0.7], { scale: [1.2, 2.3, 1.2], rot: [0.12, 0, 0.24] });
        addPart(g, GEO.cone, iceM, [1.5, 1.2, -0.5], { scale: [1.3, 2.5, 1.3], rot: [-0.1, 0, -0.22] });
      } else if (f.kind === 'spire') {
        const spM = sciFiMat(f.col, { roughness: 0.58, metalness: 0.22, rimColor: f.glow, rimStrength: 0.25 });
        addPart(g, GEO.cone, spM, [0, 2.4, 0], { scale: [2.2, 4.8, 2.0] });
        addPart(g, GEO.cone, spM, [1.8, 1.4, 0.9], { scale: [1.2, 3.0, 1.1], rot: [0.1, 0, -0.18] });
        addPart(g, GEO.cyl, chromeM, [-1.4, 2.2, 1.2], { scale: [0.08, 2.4, 0.08] });
        const bOrb = addPart(g, GEO.sphere, glowM, [-1.4, 3.5, 1.2], { scale: 0.28 });
        this.skyAnims.push({ obj: bOrb, wave: 1.5 });
      } else {
        // Sleek sci-fi research beacon observatory spire
        addPart(g, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.75 }), [0, 0.22, 0], { scale: [1.6, 0.44, 1.6] });
        addPart(g, GEO.cyl, sciFiMat(0xe4ecf8, { metalness: 0.45 }), [0, 2.5, 0], { scale: [0.30, 4.6, 0.30] });
        const halo = addPart(g, GEO.torusUltraThin, holoRingMat(f.glow, 0.9, 6, 2.4), [0, 4.9, 0], { scale: 1.15, rot: [Math.PI / 2, 0, 0] });
        const orb = addPart(g, GEO.sphere, glowM, [0, 4.9, 0], { scale: 0.45 });
        this.skyAnims.push({ obj: halo, spinZ: 1.8 }, { obj: orb, wave: 1.2 });
      }

      // Sleek Pulsing Holographic Ground Scan Ring & Label
      const scanned = !!(SAVE.scannedLandmarks?.[this.bodyId]?.[f.id]);
      const ringM = new THREE.MeshBasicMaterial({ color: scanned ? 0x4ce3a0 : f.glow, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = addPart(g, GEO.torusUltraThin, ringM, [0, 0.35, 0], { scale: 5.2, rot: [Math.PI / 2, 0, 0] });
      const tag = makeBadgeSprite(f.name, 'rgba(8,14,34,0.82)', '#' + f.glow.toString(16).padStart(6, '0'));
      tag.position.set(0, f.kind === 'plasmaArch' ? 9.2 : f.kind === 'volcano' ? 5.6 : 6.4, 0);
      tag.scale.set(7.4, 1.32, 1);
      g.add(tag);

      this.worldGroup.add(g);
      this.features.push({ def: f, pos, group: g, ring, tag, scanned });
    }
  },

  _buildLandingZone(look) {
    // Sleek holographic landing pad circle beneath astronaut spawn
    const padY = this.getHeight(0, 14);
    if (this.spec.mode === 'solid') {
      addPart(this.worldGroup, GEO.torusUltraThin, holoRingMat(0x58dcff, 0.42, 8, 0.6), [0, padY + 0.08, 14], { scale: 4.2, rot: [Math.PI / 2, 0, 0] });
    }

    // Landed 3D Hero Spaceship parked at right edge of landing zone (framing the vista!)
    this.shipPos.set(12, 0, 14);
    const shipY = this.getHeight(this.shipPos.x, this.shipPos.z);
    this.shipPos.y = shipY;
    this.ship = new SpaceshipModel(look);
    this.ship.root.position.copy(this.shipPos);
    this.ship.root.rotation.set(0, -2.55, 0);
    this.ship.setPilotVisible(false);
    this.ship.update(0, { landed: true });
    this.worldGroup.add(this.ship.root);

    const shipTag = makeBadgeSprite('Starship · Launch to Space', 'rgba(8,16,40,0.80)', '#58dcff');
    shipTag.position.set(this.shipPos.x, shipY + 3.4, this.shipPos.z);
    shipTag.scale.set(6.0, 1.08, 1);
    this.worldGroup.add(shipTag);

    // Local Geodesic Research Base & Companion Droid (left edge of landing zone)
    this.basePos.set(-12.5, 0, 12.5);
    const baseY = this.getHeight(this.basePos.x, this.basePos.z);
    this.basePos.y = baseY;
    const baseGroup = new THREE.Group();
    baseGroup.position.copy(this.basePos);
    const domeM = sciFiMat(0x70d8ff, { roughness: 0.08, metalness: 0.88, opacity: 0.34, transparent: true, rimColor: 0xffffff, rimStrength: 0.65 });
    const chromeM = sciFiMat(0xb0c4dc, { roughness: 0.18, metalness: 0.88 });
    addPart(baseGroup, GEO.cyl, sciFiMat(0x232d47, { metalness: 0.72 }), [0, 0.2, 0], { scale: [3.2, 0.4, 3.2] });
    addPart(baseGroup, GEO.sphere, domeM, [0, 0.4, 0], { scale: [2.8, 2.1, 2.8] });
    addPart(baseGroup, GEO.torusUltraThin, chromeM, [0, 0.4, 0], { scale: 2.82, rot: [0, 0.5, 0] });
    addPart(baseGroup, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [0, 1.0, 0], { scale: 0.82 });
    this.companion = buildCosmicFriend(this.mission);
    this.companion.position.set(3.2, 0.15, 2.2);
    this.companion.lookAt(0, 0.15, 14);
    baseGroup.add(this.companion);
    const bTag = makeBadgeSprite(`${this.mission.friendName} · Challenges`, 'rgba(16,14,44,0.84)', '#ffd24a');
    bTag.position.set(0, 4.2, 0); bTag.scale.set(6.4, 1.15, 1);
    baseGroup.add(bTag);
    this.worldGroup.add(baseGroup);

    // Playable 3D Hero Astronaut + contact shadows
    this.astronaut = new AstronautModel(look);
    this.worldGroup.add(this.astronaut.root);
    this.shadow = makeBlobShadow(1.0);
    this.worldGroup.add(this.shadow);
    const shipShadow = makeBlobShadow(2.9);
    shipShadow.position.set(this.shipPos.x, shipY + 0.06, this.shipPos.z);
    shipShadow.scale.set(2.9, 3.6, 1);
    shipShadow.rotation.z = -2.55;
    this.worldGroup.add(shipShadow);

    // Holographic Scan Laser Beam
    this.scanBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.42, 1, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.scanBeam.visible = false;
    this.worldGroup.add(this.scanBeam);

    // Build deployable Hover-Rover (hidden until deployed on solid worlds!)
    if (this.spec.mode === 'solid' && typeof HoverRoverModel === 'function') {
      this.rover = new HoverRoverModel(look);
      this.rover.root.visible = false;
      this.worldGroup.add(this.rover.root);
    }
  },

  _buildCollectibleSamples() {
    // Sleek glowing scientific mineral/ice cores nestled in subtle scan halos
    // (replaces chunky neon arcade octahedrons!)
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const col = this.spec.features[0]?.glow || 0x58dcff;
    const coreM = sciFiMat(0xe8f6ff, { roughness: 0.14, metalness: 0.45, emissive: col, emissiveIntensity: 0.48 });
    const ringM = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const glintM = new THREE.SpriteMaterial({ map: TEX_SPARK, color: col, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    const deck = this.spec.mode === 'clouddeck';
    for (let i = 0; i < 14; i++) {
      let x, z;
      if (deck) {
        const f = this.spec.features[i % this.spec.features.length];
        const u = 0.25 + (Math.floor(i / this.spec.features.length) / 5) * 0.75 + rng() * 0.05;
        x = lerp(0, f.x, u); z = lerp(14, f.z, u);
      } else {
        const a = (i / 14) * Math.PI * 2 + 0.15;
        const r = 17 + rng() * 34;
        x = Math.cos(a) * r; z = Math.sin(a) * r - 10;
      }
      const y = this.getHeight(x, z) + 0.75;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const stone = addPart(g, GEO.dodeca, coreM, [0, 0, 0], { scale: [0.24, 0.32, 0.22] });
      stone.rotation.set(i * 0.4, i * 0.9, 0.2);
      addPart(g, GEO.torusUltraThin, ringM, [0, 0, 0], { scale: 0.48, rot: [Math.PI / 2 + 0.2, 0, 0] });
      const sp = new THREE.Sprite(glintM); sp.scale.setScalar(1.05); g.add(sp);
      this.worldGroup.add(g);
      this.samples.push({ mesh: g, baseY: y, taken: false, k: i });
    }
  },

  _buildWeather() {
    if (!this.spec.weather || this.spec.weather === 'none') return;
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 36;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colMap = { dust: 0xe6956c, embers: 0xffaa44, snow: 0xebf6ff, rain: 0xf5ba62, diamonds: 0xc4f8ff, sparkle: 0x8ae8ff };
    this.weatherPts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: colMap[this.spec.weather] || 0xffffff,
      size: this.spec.weather === 'diamonds' ? 0.68 : this.spec.weather === 'dust' ? 0.34 : 0.42,
      map: this.spec.weather === 'diamonds' ? TEX_SPARK : TEX_DOT,
      transparent: true, opacity: this.spec.weather === 'dust' ? 0.42 : 0.68,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.worldGroup.add(this.weatherPts);
  }
});
