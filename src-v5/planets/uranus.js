// ============================================================================
// planets/uranus.js — Uranus Cloud-Deck Rich Surface Module
// Voyager 2, Hubble & JWST 2023–inspired sideways ice-giant aerostat:
//   • Luminous pale aquamarine/cyan-teal methane atmosphere & polar hood glow
//   • Crisp JWST-inspired 13-ring vertical arch & shimmering Epsilon ice glints
//   • Layered sideways-drifting translucent methane-ice cirrus cloud shelves
//   • Tumbling 59° off-center corkscrew aurora ribbons overhead
//   • Instanced floating cryo-buoy stabilizer halo & drifting methane-snow frost
//   • 3 Interactive Planetary Experiences on walkable decks (y = 0):
//       1) 59° Tumbling Magnetosphere Orrery           (-11, 0,  7)  [Hub rim]
//       2) Superionic Ice Press & Diamond Condenser    ( 11, 0,  7)  [Hub rim]
//       3) JWST Vertical-Ring & Polar Spectroscope     (7.4, 0,-38.5)[tilt_arch]
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  let SHARED_GEOS = null;
  let SCRATCH = null;

  function getScratch() {
    if (!SCRATCH) {
      SCRATCH = {
        mat4: new THREE.Matrix4(),
        pos: new THREE.Vector3(),
        scale: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        euler: new THREE.Euler()
      };
    }
    return SCRATCH;
  }

  function getSharedGeos(helpers) {
    if (SHARED_GEOS) return SHARED_GEOS;
    const tag = (g) => (helpers && typeof helpers.markShared === 'function')
      ? helpers.markShared(g)
      : (typeof markShared === 'function' ? markShared(g) : g);

    // Sculpted crystalline aerostat cryo-buoy spindle (LatheGeometry using Vector3 {x, y})
    const buoyPts = [
      new THREE.Vector3(0.01, -1.65, 0),
      new THREE.Vector3(0.30, -0.95, 0),
      new THREE.Vector3(0.72, -0.18, 0),
      new THREE.Vector3(0.84,  0.14, 0),
      new THREE.Vector3(0.62,  0.48, 0),
      new THREE.Vector3(0.32,  1.10, 0),
      new THREE.Vector3(0.01,  1.52, 0)
    ];
    const cryoBuoy = new THREE.LatheGeometry(buoyPts, 8);
    cryoBuoy.computeVertexNormals();

    // Chamfered hydraulic press anvil head for Superionic Ice Press
    const anvilPts = [
      new THREE.Vector3(0.01, -0.22, 0),
      new THREE.Vector3(0.46, -0.22, 0),
      new THREE.Vector3(0.62, -0.04, 0),
      new THREE.Vector3(0.62,  0.14, 0),
      new THREE.Vector3(0.38,  0.22, 0),
      new THREE.Vector3(0.01,  0.22, 0)
    ];
    const pressAnvil = new THREE.LatheGeometry(anvilPts, 12);
    pressAnvil.computeVertexNormals();

    // Semicircular 97.8° equatorial cradle arc for the Magnetosphere Orrery
    const orreryCradle = new THREE.TorusGeometry(1.16, 0.045, 10, 36, Math.PI * 1.18);

    // Expanding skyward magnetic wave pulse torus
    const magWaveRing = new THREE.TorusGeometry(1.0, 0.048, 8, 48);
    magWaveRing.rotateX(Math.PI * 0.5);

    // Hexagonal gold-beryllium mirror segment for the mini-JWST spectroscope
    const hexMirror = new THREE.CylinderGeometry(0.30, 0.30, 0.06, 6);
    hexMirror.rotateX(Math.PI * 0.5);

    // Conical infrared telemetry beam anchored at y = 0 pointing upward to y = 1
    const scanBeam = new THREE.CylinderGeometry(2.8, 0.14, 1.0, 16, 1, true);
    scanBeam.translate(0, 0.5, 0);

    // Cuboctahedral superionic core primitives
    const superOcta = new THREE.OctahedronGeometry(0.44, 0);
    const superCube = new THREE.BoxGeometry(0.62, 0.62, 0.62);

    // Miniature vertical Epsilon ring for the Orrery hologram
    const miniRing = new THREE.RingGeometry(0.90, 1.18, 48, 1);

    SHARED_GEOS = {
      cryoBuoy: tag(cryoBuoy),
      pressAnvil: tag(pressAnvil),
      orreryCradle: tag(orreryCradle),
      magWaveRing: tag(magWaveRing),
      hexMirror: tag(hexMirror),
      scanBeam: tag(scanBeam),
      superOcta: tag(superOcta),
      superCube: tag(superCube),
      miniRing: tag(miniRing)
    };
    return SHARED_GEOS;
  }

  // Procedural JWST 13-Ring Texture (Zeta, 6/5/4, Alpha/Beta, Eta/Gamma/Delta, Lambda, bright Epsilon, Nu & Mu)
  function makeUranusRingTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 8;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    // Paint radial ring structure (u in [0..1])
    const rings = [
      // [centerU, halfWidth, alpha, r, g, b]
      [0.10, 0.055, 0.16, 125, 190, 212], // Zeta (1986U2R) dusty inner sheet
      [0.21, 0.005, 0.36, 150, 206, 224], // Ring 6
      [0.24, 0.005, 0.38, 155, 212, 228], // Ring 5
      [0.27, 0.006, 0.40, 160, 218, 232], // Ring 4
      [0.34, 0.009, 0.56, 178, 232, 245], // Alpha
      [0.39, 0.009, 0.58, 182, 236, 248], // Beta
      [0.46, 0.008, 0.50, 172, 228, 242], // Eta
      [0.50, 0.009, 0.68, 198, 244, 255], // Gamma
      [0.54, 0.009, 0.64, 192, 240, 252], // Delta
      [0.61, 0.006, 0.32, 162, 215, 230], // Lambda dusty ringlet
      [0.69, 0.028, 0.96, 224, 252, 255], // EPSILON (brightest, chunkier icy ring!)
      [0.84, 0.032, 0.20, 206, 218, 228], // Nu faint dusty reddish-silver outer ring
      [0.94, 0.038, 0.26, 148, 226, 255]  // Mu icy blue outer ring (Mab-fed)
    ];

    for (let x = 0; x < 1024; x++) {
      const u = x / 1023;
      let aSum = 0;
      let rSum = 0, gSum = 0, bSum = 0;
      for (let i = 0; i < rings.length; i++) {
        const [cu, hw, ra, rr, rg, rb] = rings[i];
        const d = (u - cu) / hw;
        if (Math.abs(d) > 3.2) continue;
        const w = Math.exp(-d * d * 1.45) * ra;
        aSum += w;
        rSum += rr * w;
        gSum += rg * w;
        bSum += rb * w;
      }
      if (aSum > 0.004) {
        const fin = 0.84 + 0.16 * Math.sin(u * 680.0);
        const alpha = Math.min(1.0, aSum * fin);
        const inv = 1.0 / aSum;
        ctx.fillStyle = `rgba(${Math.round(rSum * inv)},${Math.round(gSum * inv)},${Math.round(bSum * inv)},${alpha.toFixed(3)})`;
        ctx.fillRect(x, 0, 1, 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Procedural soft feathered methane-ice cirrus cloud shelf texture
  function makeCirrusTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const puffs = [
      [128, 128, 108, 62, 'rgba(218,252,255,0.34)'],
      [82,  118,  72, 34, 'rgba(242,254,255,0.28)'],
      [172, 134,  76, 36, 'rgba(186,245,252,0.28)'],
      [112, 100,  86, 28, 'rgba(255,255,255,0.24)'],
      [148, 154,  82, 26, 'rgba(155,234,246,0.26)'],
      [64,  136,  52, 22, 'rgba(212,250,255,0.22)'],
      [194, 114,  54, 22, 'rgba(235,254,255,0.22)']
    ];
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, rx, ry, col] = puffs[i];
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      const gr = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      gr.addColorStop(0.0, col);
      gr.addColorStop(0.55, col.replace(/0\.\d+\)/, '0.12)'));
      gr.addColorStop(1.0, 'rgba(180,245,255,0.0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Soft 6-ray hexagonal ice/starlight glint texture for frost flurries & ring glints
  function makeIceCrystalTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    const gr = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    gr.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    gr.addColorStop(0.28, 'rgba(198,250,255,0.78)');
    gr.addColorStop(0.65, 'rgba(120,232,255,0.22)');
    gr.addColorStop(1.0, 'rgba(100,220,255,0.0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);

    // Subtle 6-point hexagonal crystalline sparkle rays
    ctx.save();
    ctx.translate(32, 32);
    ctx.strokeStyle = 'rgba(240,253,255,0.75)';
    ctx.lineWidth = 2.0;
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Build helical twisted corkscrew aurora ribbon geometry
  function makeCorkscrewRibbonGeo(radius, height, arcSpan, turns, phase) {
    const segU = 72;
    const segV = 2;
    const g = new THREE.PlaneGeometry(1, 1, segU, segV);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5; // 0..1 along ribbon
      const v = pos.getY(i) + 0.5; // 0..1 vertical curtain height
      const theta = phase + (u - 0.5) * arcSpan;
      const helixR = radius + Math.sin(u * Math.PI * 2 * turns + phase) * 11.5;
      const twistY = Math.cos(u * Math.PI * 2 * turns + phase * 1.3) * 9.0 + (u - 0.5) * 14.0;
      const x = Math.cos(theta) * helixR;
      const z = Math.sin(theta) * helixR;
      const y = twistY + (v - 0.35) * height;
      pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  registerPlanetModule('uranus', {
    onEnterSky(surface) {
      // Refine Uranus's serene Voyager 2 / JWST pale aquamarine-cyan methane palette
      if (surface.skyMat && surface.skyMat.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop && u.uTop.value) u.uTop.value.setHex(0x0b354e);
        if (u.uMid && u.uMid.value) u.uMid.value.setHex(0x2b8ca6);
        if (u.uHoriz && u.uHoriz.value) u.uHoriz.value.setHex(0xa3f4fb);
        if (u.uSunCol && u.uSunCol.value) u.uSunCol.value.setHex(0xf5feff);
        if (u.uGlowCol && u.uGlowCol.value) u.uGlowCol.value.setHex(0xbef7ff);
        if (u.uClouds) u.uClouds.value = 0.24;
      }
      if (surface.seaMat && surface.seaMat.uniforms) {
        const su = surface.seaMat.uniforms;
        if (su.uA && su.uA.value) su.uA.value.setHex(0x84eaf5);
        if (su.uB && su.uB.value) su.uB.value.setHex(0x47b4ca);
        if (su.uFog && su.uFog.value) su.uFog.value.setHex(0x9bf2fa);
      }
      if (surface.scene && surface.scene.fog) {
        surface.scene.fog.color.setHex(0x5ecad9);
        surface.scene.fog.near = 76;
        surface.scene.fog.far = 310;
      }
    },

    build(surface, group, helpers) {
      const geos = getSharedGeos(helpers);
      const scratch = getScratch();
      const GEO = helpers.GEO;
      const addPart = helpers.addPart;
      const sciFiMat = helpers.sciFiMat;
      const rockInstancedMat = helpers.rockInstancedMat;
      const rng = helpers.rng;
      const fogCfg = {
        color: surface.spec ? surface.spec.fogColor : 0x5ecad9,
        near: 76,
        far: 310
      };
      const sunDir = surface.sunDir
        ? surface.sunDir.clone().normalize()
        : new THREE.Vector3(0.45, 0.47, 0.76).normalize();

      // Shared module state returned to update()
      const state = {
        timeUniforms: [],
        ringArchMat: null,
        polarHoodMat: null,
        auroraPivot: null,
        auroraMat: null,
        ringGlints: null,
        ringGlintMat: null,
        cirrusShelves: [],
        buoyInst: null,
        buoyRingInst: null,
        buoyTetherInst: null,
        buoyTipInst: null,
        buoyData: [],
        snowPts: null,
        snowData: null,
        // Orrery interactive state
        orrerySpinGroup: null,
        orreryDipoleGroup: null,
        orreryGimbalA: null,
        orreryGimbalB: null,
        orreryGlobeMat: null,
        orreryBoost: 0,
        auroraSurge: 0,
        magWaves: [],
        // Superionic Ice Press interactive state
        pressPistonTop: null,
        pressPistonBot: null,
        pressCrystalGroup: null,
        pressSuperMat: null,
        pressRingMat: null,
        pressHalo: null,
        pressHaloMat: null,
        pressDiamonds: [],
        pressMistPts: null,
        pressMistBase: null,
        pressTimer: 0,
        // JWST Infrared Spectroscope state
        jwstTiltGroup: null,
        jwstBeam: null,
        jwstBeamMat: null,
        irReveal: 0
      };

      // ======================================================================
      // 1. JWST 13-RING VERTICAL ARCH & SHIMMERING EPSILON ICE-GLINT CURTAIN
      // ======================================================================
      const ringTex = makeUranusRingTexture();
      const ringInner = 128;
      const ringOuter = 224;
      const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 192, 2);
      const rPos = ringGeo.attributes.position;
      const rUv = ringGeo.attributes.uv;
      for (let i = 0; i < rPos.count; i++) {
        const px = rPos.getX(i);
        const py = rPos.getY(i);
        const rad = Math.hypot(px, py);
        const u = helpers.clamp((rad - ringInner) / (ringOuter - ringInner), 0, 1);
        const ang = (Math.atan2(py, px) + Math.PI) / (Math.PI * 2);
        rUv.setXY(i, u, ang);
      }

      const ringArchMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTex: { value: ringTex },
          uTime: { value: 0 },
          uIR: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vW;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform float uTime, uIR;
          varying vec2 vUv;
          varying vec3 vW;
          void main() {
            vec4 s = texture2D(uTex, vec2(vUv.x, 0.5));
            if (s.a < 0.01) discard;
            // Dissolve lower ring feet smoothly into the cyan cloud deck below
            float altFade = smoothstep(-26.0, 28.0, vW.y) * smoothstep(235.0, 170.0, length(vW.xz));
            // Fine Epsilon-ring ice particle glint shimmer along arc azimuth
            float epBand = exp(-pow((vUv.x - 0.69) / 0.035, 2.0));
            float glint = 0.78 + 0.22 * sin(vUv.y * 260.0 + uTime * 1.15) * cos(vUv.y * 110.0 - uTime * 0.7);
            float sparkle = pow(max(sin(vUv.y * 420.0 - uTime * 1.8) * cos(vUv.x * 95.0 + uTime * 0.5), 0.0001), 6.0) * (0.45 + 0.55 * epBand);
            // Visible Voyager pale charcoal-ice vs JWST NIRCam luminous infrared reveal
            vec3 visCol = s.rgb * (0.82 + 0.26 * glint) + vec3(0.70, 0.96, 1.0) * sparkle * 0.55;
            vec3 irCol  = mix(vec3(0.42, 0.96, 1.0), vec3(1.0, 0.89, 0.56), epBand * 0.85 + sparkle * 0.4) * (1.28 + 0.35 * glint);
            vec3 col = mix(visCol, irCol, uIR);
            float alpha = s.a * altFade * mix(0.64, 0.98, uIR);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      state.ringArchMat = ringArchMat;
      state.timeUniforms.push(ringArchMat.uniforms.uTime);

      // Vertical ring plane matching Uranus's 97.8° sideways tilt (arching nearly straight overhead!)
      const ringArchPivot = new THREE.Group();
      ringArchPivot.position.set(0, -48, -28);
      ringArchPivot.rotation.set(0.08, 0.42, 0.14);
      const ringArchMesh = new THREE.Mesh(ringGeo, ringArchMat);
      ringArchMesh.renderOrder = -5;
      ringArchPivot.add(ringArchMesh);

      // Shimmering Vertical Ice-Glint Curtain (Points distributed strictly along the Epsilon & Gamma/Delta arcs)
      const iceTex = makeIceCrystalTexture();
      const glintCount = 200;
      const glintPos = new Float32Array(glintCount * 3);
      const glintCol = new Float32Array(glintCount * 3);
      const tmpC = new THREE.Color();
      for (let i = 0; i < glintCount; i++) {
        const isEpsilon = i < 130;
        const rFrac = isEpsilon ? (0.665 + rng() * 0.05) : (0.34 + rng() * 0.23);
        const rad = ringInner + rFrac * (ringOuter - ringInner);
        // Upper sky arch only (theta in 0.12..PI - 0.12)
        const ang = 0.14 + rng() * (Math.PI - 0.28);
        const zJitter = (rng() - 0.5) * 3.8;
        glintPos[i * 3] = Math.cos(ang) * rad;
        glintPos[i * 3 + 1] = Math.sin(ang) * rad;
        glintPos[i * 3 + 2] = zJitter;
        tmpC.setHex(isEpsilon ? (rng() < 0.35 ? 0xffffff : 0xbcf8ff) : 0x7ce6f7);
        glintCol[i * 3] = tmpC.r;
        glintCol[i * 3 + 1] = tmpC.g;
        glintCol[i * 3 + 2] = tmpC.b;
      }
      const glintGeo = new THREE.BufferGeometry();
      glintGeo.setAttribute('position', new THREE.Float32BufferAttribute(glintPos, 3));
      glintGeo.setAttribute('color', new THREE.Float32BufferAttribute(glintCol, 3));
      const ringGlintMat = new THREE.PointsMaterial({
        size: 3.1,
        map: iceTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const ringGlints = new THREE.Points(glintGeo, ringGlintMat);
      ringGlints.renderOrder = -4;
      ringArchPivot.add(ringGlints);
      group.add(ringArchPivot);
      state.ringGlints = ringGlints;
      state.ringGlintMat = ringGlintMat;

      // ======================================================================
      // 2. JWST 2023 NORTH POLAR HOOD HORIZON GLOW & CONVECTIVE STORM KNOTS
      // ======================================================================
      const polarGeo = new THREE.PlaneGeometry(250, 72, 28, 1);
      const pPos = polarGeo.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        const u = px / 125; // -1..1
        pPos.setZ(i, u * u * 34); // gentle concave horizon wrap
      }
      polarGeo.computeBoundingSphere();

      const polarHoodMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uIR: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime, uIR;
          varying vec2 vUv;
          void main() {
            vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
            float arch = 1.0 - p.x * p.x * 0.85;
            if (arch <= 0.0) discard;
            // Bright seasonal polar cap hood with subtle JWST dark collar lane along lower border
            float dome = smoothstep(0.0, 0.24, p.y) * smoothstep(arch, arch * 0.28, p.y);
            float edgeX = smoothstep(1.0, 0.55, abs(p.x));
            float darkLane = 1.0 - 0.42 * exp(-pow((p.y - 0.22) / 0.055, 2.0));
            // 3 drifting bright white methane convective storm knots near the polar cap border
            float s1 = exp(-dot(p - vec2(-0.28 + sin(uTime * 0.09) * 0.06, 0.36), p - vec2(-0.28 + sin(uTime * 0.09) * 0.06, 0.36)) * 42.0);
            float s2 = exp(-dot(p - vec2( 0.16 + cos(uTime * 0.07) * 0.05, 0.46), p - vec2( 0.16 + cos(uTime * 0.07) * 0.05, 0.46)) * 55.0);
            float s3 = exp(-dot(p - vec2( 0.42 - sin(uTime * 0.08) * 0.05, 0.29), p - vec2( 0.42 - sin(uTime * 0.08) * 0.05, 0.29)) * 64.0);
            float storms = (s1 + s2 * 0.85 + s3 * 0.72) * (0.45 + 0.85 * uIR);
            vec3 hoodCol = mix(vec3(0.58, 0.94, 1.0), vec3(0.95, 0.99, 1.0), clamp(p.y * 0.65 + uIR * 0.35, 0.0, 1.0));
            vec3 col = hoodCol * dome * darkLane * (0.28 + 0.36 * uIR) + vec3(0.96, 1.0, 1.0) * storms * 0.62;
            float a = clamp((dome * (0.28 + 0.26 * uIR) + storms * 0.55) * edgeX, 0.0, 0.92);
            if (a < 0.006) discard;
            gl_FragColor = vec4(col, a);
          }
        `
      });
      state.polarHoodMat = polarHoodMat;
      state.timeUniforms.push(polarHoodMat.uniforms.uTime);

      const polarMesh = new THREE.Mesh(polarGeo, polarHoodMat);
      polarMesh.position.set(0, 16, -172);
      polarMesh.renderOrder = -6;
      group.add(polarMesh);

      // ======================================================================
      // 3. LAYERED SIDEWAYS-DRIFTING METHANE-ICE CIRRUS CLOUD SHELVES
      // ======================================================================
      const cirrusTex = makeCirrusTexture();
      const makeCirrusMat = (tintHex, opacity, speed) => {
        const m = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTex: { value: cirrusTex },
            uTime: { value: 0 },
            uTint: { value: new THREE.Color(tintHex) },
            uOpacity: { value: opacity },
            uSpeed: { value: speed },
            uFogColor: { value: new THREE.Color(fogCfg.color) },
            uFog: { value: new THREE.Vector3(fogCfg.near, fogCfg.far, 0) }
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vW;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vW = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform sampler2D uTex;
            uniform float uTime, uOpacity, uSpeed;
            uniform vec3 uTint, uFogColor, uFog;
            varying vec2 vUv;
            varying vec3 vW;
            void main() {
              vec2 p = vUv * 2.0 - 1.0;
              float r = length(p);
              if (r > 1.0) discard;
              float edge = smoothstep(1.0, 0.34, r);
              vec2 uv1 = vUv + vec2(sin(uTime * uSpeed + vUv.y * 3.0) * 0.03, 0.0);
              vec2 uv2 = vec2(1.0 - vUv.x, vUv.y) + vec2(cos(uTime * uSpeed * 0.7) * 0.025, 0.0);
              vec4 c1 = texture2D(uTex, uv1);
              vec4 c2 = texture2D(uTex, uv2);
              float a = (c1.a * 0.68 + c2.a * 0.38) * edge * uOpacity;
              if (a < 0.008) discard;
              vec3 col = mix(c1.rgb, vec3(0.95, 0.99, 1.0), 0.35) * uTint;
              float fogF = smoothstep(uFog.x, uFog.y, length(cameraPosition - vW));
              col = mix(col, uFogColor, fogF * 0.65);
              gl_FragColor = vec4(col, a * (1.0 - fogF * 0.45));
            }
          `
        });
        state.timeUniforms.push(m.uniforms.uTime);
        return m;
      };

      const lowCirrusMat = makeCirrusMat(0xaef5fc, 0.56, 0.14);
      const highCirrusMat = makeCirrusMat(0xe8fdff, 0.42, 0.22);

      // 8 lower translucent aquamarine shelves drifting cleanly beneath/around the decks (y = -11..-4.8)
      const lowShelfSpecs = [
        [-48, -9.8,  24, 58, 22, 0.18, 0.55],
        [ 52, -8.4,  28, 62, 24, -0.12, 0.48],
        [-64, -7.2, -34, 68, 26, 0.24, 0.62],
        [ 66, -10.4,-28, 70, 26, -0.22, 0.52],
        [  0, -11.2,-78, 86, 30, 0.06, 0.46],
        [-18, -6.2,  52, 54, 22, -0.16, 0.58],
        [ 32, -8.9, -68, 64, 24, 0.14, 0.50],
        [-36, -10.8, 42, 58, 22, 0.28, 0.44]
      ];
      for (let i = 0; i < lowShelfSpecs.length; i++) {
        const [sx, sy, sz, sw, sd, yaw, spd] = lowShelfSpecs[i];
        const geo = new THREE.PlaneGeometry(sw, sd);
        geo.rotateX(-Math.PI * 0.5);
        const m = new THREE.Mesh(geo, lowCirrusMat);
        m.position.set(sx, sy, sz);
        m.rotation.y = yaw;
        m.renderOrder = -2;
        group.add(m);
        state.cirrusShelves.push({ mesh: m, baseX: sx, baseY: sy, baseZ: sz, span: 155, speed: spd, bobAmp: 0.45, phase: i * 1.1 });
      }

      // 6 high-altitude pearlescent white methane-ice cirrus streamers slicing sideways overhead (y = +15..+36)
      const highShelfSpecs = [
        [-42, 18.5, -52, 74, 18,  0.14, 1.35],
        [ 48, 23.0, -46, 82, 20, -0.10, 1.55],
        [ -8, 29.5, -88, 96, 22,  0.05, 1.75],
        [-68, 16.0,   6, 68, 17,  0.22, 1.20],
        [ 72, 21.5,  14, 72, 18, -0.18, 1.42],
        [ 16, 34.0, -24, 88, 20,  0.09, 1.85]
      ];
      for (let i = 0; i < highShelfSpecs.length; i++) {
        const [sx, sy, sz, sw, sd, yaw, spd] = highShelfSpecs[i];
        const geo = new THREE.PlaneGeometry(sw, sd);
        geo.rotateX(-Math.PI * 0.5);
        const m = new THREE.Mesh(geo, highCirrusMat);
        m.position.set(sx, sy, sz);
        m.rotation.y = yaw;
        m.renderOrder = -2;
        group.add(m);
        state.cirrusShelves.push({ mesh: m, baseX: sx, baseY: sy, baseZ: sz, span: 180, speed: spd, bobAmp: 0.65, phase: i * 1.7 + 2.0 });
      }

      // ======================================================================
      // 4. TUMBLING 59° CORKSCREW AURORA RIBBONS OVERHEAD
      // ======================================================================
      const auroraMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uSurge: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime, uSurge;
          varying vec2 vUv;
          float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
          float n1(float x) {
            float i = floor(x), f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(h1(i), h1(i + 1.0), f);
          }
          void main() {
            float x = vUv.x * 34.0;
            float speed = 1.0 + uSurge * 1.8;
            float rays = n1(x * 2.6 + uTime * 0.55 * speed) * 0.58 + n1(x * 7.8 - uTime * 1.1 * speed) * 0.42;
            float wave = 0.52 + 0.48 * sin(vUv.x * 16.0 - uTime * 0.9 * speed + n1(x * 0.45) * 3.2);
            float vert = smoothstep(0.0, 0.16, vUv.y) * pow(max(1.0 - vUv.y, 0.0001), 1.45);
            float ends = smoothstep(0.0, 0.11, vUv.x) * smoothstep(1.0, 0.89, vUv.x);
            vec3 cyan = vec3(0.20, 0.96, 1.0);
            vec3 mint = vec3(0.46, 1.0, 0.86);
            vec3 violet = vec3(0.68, 0.34, 1.0);
            vec3 col = mix(cyan, mint, smoothstep(0.15, 0.48, vUv.y));
            col = mix(col, violet, smoothstep(0.46, 0.94, vUv.y));
            // Cascading corkscrew surge pulse when Orrery is triggered
            float pulse = 1.0 + uSurge * (0.95 + 0.65 * sin(vUv.x * 22.0 - uTime * 5.2));
            float a = vert * rays * wave * ends * (0.48 + 0.44 * uSurge);
            if (a < 0.006) discard;
            gl_FragColor = vec4(col * a * pulse * 1.35, a);
          }
        `
      });
      state.auroraMat = auroraMat;
      state.timeUniforms.push(auroraMat.uniforms.uTime);

      const auroraPivot = new THREE.Group();
      auroraPivot.position.set(0, 62, -24);
      // 59° magnetic tilt (~1.03 rad) off the rotational frame!
      auroraPivot.rotation.set(0.32, 0.18, 1.03);
      const ribbonSpecs = [
        [52, 22, 2.35, 1.4, -1.9],
        [68, 26, 2.10, 1.2, -0.5],
        [84, 24, 2.45, 1.6,  0.8]
      ];
      for (let i = 0; i < ribbonSpecs.length; i++) {
        const [r, h, span, turns, ph] = ribbonSpecs[i];
        const rg = makeCorkscrewRibbonGeo(r, h, span, turns, ph);
        const rm = new THREE.Mesh(rg, auroraMat);
        rm.renderOrder = -3;
        auroraPivot.add(rm);
      }
      group.add(auroraPivot);
      state.auroraPivot = auroraPivot;

      // ======================================================================
      // 5. FLOATING CRYO-BUOY STABILIZER HALO (InstancedMesh) & METHANE FROST
      // ======================================================================
      // 12 off-deck cryo-buoys framing the Hub & outer decks (strictly clear of bridges!)
      const buoyCoords = [
        // 6 around Central Hub (0, 14), r = 21.8, cleanly between bridge corridors
        [Math.cos(-1.98) * 21.8, 14 + Math.sin(-1.98) * 21.8, 1.05],
        [Math.cos(-1.16) * 21.8, 14 + Math.sin(-1.16) * 21.8, 1.05],
        [Math.cos( 0.10) * 21.8, 14 + Math.sin( 0.10) * 21.8, 1.00],
        [Math.cos( 1.05) * 21.8, 14 + Math.sin( 1.05) * 21.8, 0.96],
        [Math.cos( 2.09) * 21.8, 14 + Math.sin( 2.09) * 21.8, 0.96],
        [Math.cos( 3.04) * 21.8, 14 + Math.sin( 3.04) * 21.8, 1.00],
        // 2 flanking tilt_arch (0, -36)
        [-13.8, -43.5, 0.92],
        [ 13.8, -43.5, 0.92],
        // 2 flanking ice_mantle (-32, -14)
        [-45.5, -22.0, 0.92],
        [-43.0,  -2.8, 0.90],
        // 2 flanking miranda_deck (32, -14)
        [ 45.5, -22.0, 0.92],
        [ 43.0,  -2.8, 0.90]
      ];
      const nBuoys = buoyCoords.length;
      const buoyHullMat = rockInstancedMat(0x9ce9f5, { fog: fogCfg });
      const buoyRingMat = new THREE.MeshBasicMaterial({
        color: 0x62f5ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const buoyTetherMat = rockInstancedMat(0x2a4e68, { fog: fogCfg });
      const buoyTipMat = new THREE.MeshBasicMaterial({
        color: 0xe6feff,
        transparent: true,
        opacity: 0.94
      });

      const buoyInst = new THREE.InstancedMesh(geos.cryoBuoy, buoyHullMat, nBuoys);
      const buoyRingInst = new THREE.InstancedMesh(GEO.torusThin, buoyRingMat, nBuoys);
      const buoyTetherInst = new THREE.InstancedMesh(GEO.cyl, buoyTetherMat, nBuoys);
      const buoyTipInst = new THREE.InstancedMesh(GEO.octa, buoyTipMat, nBuoys);
      buoyInst.frustumCulled = false;
      buoyRingInst.frustumCulled = false;
      buoyTetherInst.frustumCulled = false;
      buoyTipInst.frustumCulled = false;

      for (let i = 0; i < nBuoys; i++) {
        const [bx, bz, sc] = buoyCoords[i];
        const by = -0.35 + (i % 3) * 0.45;
        state.buoyData.push({
          x: bx, y: by, z: bz, s: sc,
          ph: i * 0.85,
          spd: 0.95 + (i % 4) * 0.14
        });
        tmpC.setHex(i % 2 === 0 ? 0xaaf4ff : 0x86dce8);
        buoyInst.setColorAt(i, tmpC);
        buoyTetherInst.setColorAt(i, tmpC.setHex(0x4b7794));

        // Initial matrices
        scratch.pos.set(bx, by, bz);
        scratch.euler.set(0, i * 0.6, 0);
        scratch.quat.setFromEuler(scratch.euler);
        scratch.scale.setScalar(sc);
        scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
        buoyInst.setMatrixAt(i, scratch.mat4);

        scratch.pos.set(bx, by + 0.14 * sc, bz);
        scratch.euler.set(Math.PI * 0.5, 0, 0);
        scratch.quat.setFromEuler(scratch.euler);
        scratch.scale.setScalar(1.18 * sc);
        scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
        buoyRingInst.setMatrixAt(i, scratch.mat4);

        scratch.pos.set(bx, by - 5.2, bz);
        scratch.euler.set(0, 0, 0);
        scratch.quat.setFromEuler(scratch.euler);
        scratch.scale.set(0.055, 8.8, 0.055);
        scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
        buoyTetherInst.setMatrixAt(i, scratch.mat4);

        scratch.pos.set(bx, by + 1.92 * sc, bz);
        scratch.scale.set(0.24 * sc, 0.36 * sc, 0.24 * sc);
        scratch.mat4.compose(scratch.pos, scratch.quat, scratch.scale);
        buoyTipInst.setMatrixAt(i, scratch.mat4);
      }
      buoyInst.instanceMatrix.needsUpdate = true;
      if (buoyInst.instanceColor) buoyInst.instanceColor.needsUpdate = true;
      buoyRingInst.instanceMatrix.needsUpdate = true;
      buoyTetherInst.instanceMatrix.needsUpdate = true;
      if (buoyTetherInst.instanceColor) buoyTetherInst.instanceColor.needsUpdate = true;
      buoyTipInst.instanceMatrix.needsUpdate = true;
      group.add(buoyInst, buoyRingInst, buoyTetherInst, buoyTipInst);
      state.buoyInst = buoyInst;
      state.buoyRingInst = buoyRingInst;
      state.buoyTetherInst = buoyTetherInst;
      state.buoyTipInst = buoyTipInst;

      // Drifting glittering methane-snow frost flurries catching the distant 19-AU pale Sun
      const snowCount = 240;
      const snowPos = new Float32Array(snowCount * 3);
      const snowCol = new Float32Array(snowCount * 3);
      const snowData = new Float32Array(snowCount * 3); // [vx, vy, phase]
      for (let i = 0; i < snowCount; i++) {
        snowPos[i * 3]     = (rng() - 0.5) * 116;
        snowPos[i * 3 + 1] = -6 + rng() * 32;
        snowPos[i * 3 + 2] = -52 + rng() * 94;
        snowData[i * 3]     = 1.6 + rng() * 2.2;        // sideways wind drift X
        snowData[i * 3 + 1] = -(0.45 + rng() * 0.75);   // gentle downward flutter Y
        snowData[i * 3 + 2] = rng() * Math.PI * 2;
        const pick = rng();
        tmpC.setHex(pick < 0.55 ? 0xd8fcff : pick < 0.85 ? 0xffffff : 0xc2d8ff);
        snowCol[i * 3] = tmpC.r;
        snowCol[i * 3 + 1] = tmpC.g;
        snowCol[i * 3 + 2] = tmpC.b;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowPos, 3));
      snowGeo.setAttribute('color', new THREE.Float32BufferAttribute(snowCol, 3));
      const snowMat = new THREE.PointsMaterial({
        size: 0.44,
        map: iceTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const snowPts = new THREE.Points(snowGeo, snowMat);
      snowPts.frustumCulled = false;
      group.add(snowPts);
      state.snowPts = snowPts;
      state.snowData = snowData;

      // ======================================================================
      // Shared architectural materials for the 3 planetary science stations
      // ======================================================================
      const darkCryoM = sciFiMat(0x1f2d47, { roughness: 0.36, metalness: 0.72, rimColor: 0x6cefff, rimStrength: 0.28 });
      const titaniumM = sciFiMat(0xd0e8f5, { roughness: 0.22, metalness: 0.80, env: 1, rimColor: 0x9ef6ff, rimStrength: 0.34 });
      const goldJWSTM = sciFiMat(0xffcf52, { roughness: 0.14, metalness: 0.92, env: 1, rimColor: 0xfff0b0, rimStrength: 0.55 });
      const cyanGlowM = new THREE.MeshBasicMaterial({ color: 0x62f5ff, transparent: true, opacity: 0.90 });
      const violetGlowM = new THREE.MeshBasicMaterial({ color: 0xb06cff, transparent: true, opacity: 0.92 });
      const aquaGlowM = new THREE.MeshBasicMaterial({ color: 0x9efaff, transparent: true, opacity: 0.85 });

      // ======================================================================
      // 6. INTERACTABLE 1 — 59° TUMBLING MAGNETOSPHERE ORRERY (-11, 0, 7)
      // ======================================================================
      const orreryItem = helpers.addInteractable({
        id: 'uranus_mag_orrery',
        badge: '59° Magnetosphere Orrery',
        label: 'Spin 59° Magnetosphere Orrery',
        x: -11,
        z: 7,
        y: 0,
        color: 0x62f5ff,
        ringRadius: 2.1,
        badgeY: 4.15,
        cooldown: 7.5,
        onTrigger({ helpers: h, firstTime }) {
          state.orreryBoost = 1.0;
          state.auroraSurge = 1.0;
          // Launch 5 staggered skyward cyan-violet magnetic wave pulses
          for (let i = 0; i < state.magWaves.length; i++) {
            const w = state.magWaves[i];
            w.active = true;
            w.age = -i * 0.28;
          }
          // Eerie glassy harmonic chord (frosty Lydian crystal cluster)
          if (h.audio && typeof h.audio.tone === 'function') {
            const chord = [392.0, 587.33, 739.99, 1046.5, 1318.51];
            for (let i = 0; i < chord.length; i++) {
              h.audio.tone(chord[i], {
                type: i % 2 === 0 ? 'sine' : 'triangle',
                dur: 1.45,
                vol: 0.085 - i * 0.008,
                at: i * 0.065,
                attack: 0.025,
                lp: 3600,
                echo: true
              });
            }
            h.audio.tone(196.0, { type: 'sine', dur: 1.6, vol: 0.10, slide: 246.94, attack: 0.04, lp: 900, echo: true });
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner("<b>🌀 59° Tumbling Magnetosphere!</b> Uranus's magnetic field tumbles like a corkscrew every 17.2 hours, offset by 8,000 km from its center! <b>+6 ◆</b>", 4.6);
          } else {
            h.showBanner("<b>🌀 59° Tumbling Magnetosphere!</b> Uranus's magnetic field tumbles like a corkscrew every 17.2 hours, offset by 8,000 km from its center!", 3.8);
          }
        }
      });

      const oRoot = orreryItem.root;
      // Pedestal plinth + radial fins + glowing telemetry ring
      addPart(oRoot, GEO.cyl, darkCryoM, [0, 0.24, 0], { scale: [1.18, 0.48, 1.18] });
      addPart(oRoot, GEO.cyl, titaniumM, [0, 0.62, 0], { scale: [0.84, 0.30, 0.84] });
      addPart(oRoot, GEO.cyl, darkCryoM, [0, 0.92, 0], { scale: [0.42, 0.34, 0.42] });
      addPart(oRoot, GEO.torusThin, cyanGlowM, [0, 0.50, 0], { scale: 1.05, rot: [Math.PI * 0.5, 0, 0] });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        addPart(oRoot, GEO.box, titaniumM, [Math.cos(a) * 0.86, 0.46, Math.sin(a) * 0.86], {
          scale: [0.14, 0.48, 0.44],
          rot: [0, -a + Math.PI * 0.5, 0]
        });
      }

      // Semicircular cradle & 97.8° sideways spin-axis housing at y = 2.22
      const orreryCenter = new THREE.Group();
      orreryCenter.position.set(0, 2.22, 0);
      oRoot.add(orreryCenter);

      const cradleMesh = new THREE.Mesh(geos.orreryCradle, titaniumM);
      cradleMesh.rotation.set(0, 0.4, -Math.PI * 0.59);
      orreryCenter.add(cradleMesh);

      // Uranus's 97.8° sideways axial tilt frame (spin axis lies nearly horizontal along +X!)
      const tiltFrame = new THREE.Group();
      tiltFrame.rotation.z = -(97.8 * Math.PI) / 180; // ~ -1.707 rad -> North Pole tipped sideways!
      orreryCenter.add(tiltFrame);

      // Visible 97.8° sideways spin-axis rod + polar caps
      addPart(tiltFrame, GEO.cyl, aquaGlowM, [0, 0, 0], { scale: [0.025, 2.08, 0.025] });
      addPart(tiltFrame, GEO.sphereLo, cyanGlowM, [0, 1.05, 0], { scale: 0.075 });
      addPart(tiltFrame, GEO.sphereLo, cyanGlowM, [0, -1.05, 0], { scale: 0.075 });

      // Rotating Uranus planet hologram + miniature vertical rings + 59° off-center tumbling magnetic dipole!
      const orrerySpinGroup = new THREE.Group();
      tiltFrame.add(orrerySpinGroup);
      state.orrerySpinGroup = orrerySpinGroup;

      const orreryGlobeMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uBoost: { value: 0 }
        },
        vertexShader: `
          varying vec3 vObjN;
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vObjN = normalize(normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime, uBoost;
          varying vec3 vObjN;
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.1);
            float lat = vObjN.y;
            float bands = 0.5 + 0.5 * sin(lat * 14.0 + sin(uTime * 0.9) * 0.4);
            float polarCap = smoothstep(0.55, 0.92, lat);
            float scan = 0.90 + 0.10 * sin(vObjN.y * 42.0 - uTime * 4.0);
            vec3 base = mix(vec3(0.24, 0.78, 0.92), vec3(0.62, 0.96, 1.0), bands * 0.55 + polarCap * 0.45);
            vec3 col = base * scan * (0.78 + 0.35 * uBoost) + vec3(0.55, 0.96, 1.0) * fres * (0.95 + 0.65 * uBoost);
            gl_FragColor = vec4(col, clamp(0.46 + fres * 0.48, 0.0, 0.95));
          }
        `
      });
      state.orreryGlobeMat = orreryGlobeMat;
      state.timeUniforms.push(orreryGlobeMat.uniforms.uTime);

      const globeMesh = new THREE.Mesh(GEO.sphere, orreryGlobeMat);
      globeMesh.scale.setScalar(0.66);
      orrerySpinGroup.add(globeMesh);

      // Miniature vertical Epsilon ring orbiting Uranus's sideways equator!
      const miniRingMat = new THREE.MeshBasicMaterial({
        color: 0xaaf7ff,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const miniRingMesh = new THREE.Mesh(geos.miniRing, miniRingMat);
      miniRingMesh.rotation.x = Math.PI * 0.5;
      orrerySpinGroup.add(miniRingMesh);

      // Off-center 59° magnetic dipole assembly!
      // Displaced 1/3 radius (~0.22 on r = 0.66) along spin axis and tilted 59° (~1.03 rad)!
      const orreryDipoleGroup = new THREE.Group();
      orreryDipoleGroup.position.set(0, -0.22, 0);
      orreryDipoleGroup.rotation.z = (59 * Math.PI) / 180;
      orrerySpinGroup.add(orreryDipoleGroup);
      state.orreryDipoleGroup = orreryDipoleGroup;

      // Magnetic dipole bar + distinct Cyan (North) & Violet (South) magnetic poles
      addPart(orreryDipoleGroup, GEO.cyl, violetGlowM, [0, 0, 0], { scale: [0.036, 1.78, 0.036] });
      addPart(orreryDipoleGroup, GEO.octa, cyanGlowM, [0, 0.94, 0], { scale: [0.11, 0.16, 0.11] });
      addPart(orreryDipoleGroup, GEO.octa, violetGlowM, [0, -0.94, 0], { scale: [0.11, 0.16, 0.11] });

      // 3 glowing toroidal magnetic dipole field loops around the 59° off-center dipole!
      const fieldLoopMatA = new THREE.MeshBasicMaterial({
        color: 0x52f2ff, transparent: true, opacity: 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const fieldLoopMatB = new THREE.MeshBasicMaterial({
        color: 0xa864ff, transparent: true, opacity: 0.56,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      for (let f = 0; f < 3; f++) {
        const ang = (f / 3) * Math.PI;
        const loop = new THREE.Mesh(GEO.torusThin, f === 1 ? fieldLoopMatB : fieldLoopMatA);
        loop.scale.set(0.76, 1.02, 0.76);
        loop.rotation.y = ang;
        orreryDipoleGroup.add(loop);
      }

      // 2 counter-precessing outer holographic gyroscope rings around the Orrery
      const gimMatA = new THREE.MeshBasicMaterial({
        color: 0x62f5ff, transparent: true, opacity: 0.45,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const gimMatB = new THREE.MeshBasicMaterial({
        color: 0x9b6eff, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const gimA = new THREE.Mesh(GEO.torusThin, gimMatA);
      gimA.scale.setScalar(1.34);
      orreryCenter.add(gimA);
      const gimB = new THREE.Mesh(GEO.torusThin, gimMatB);
      gimB.scale.setScalar(1.48);
      orreryCenter.add(gimB);
      state.orreryGimbalA = gimA;
      state.orreryGimbalB = gimB;

      // Pool of 5 pre-allocated expanding skyward magnetic wave rings (zero per-frame alloc!)
      for (let i = 0; i < 5; i++) {
        const wMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x5af4ff : 0xb068ff,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const wMesh = new THREE.Mesh(geos.magWaveRing, wMat);
        wMesh.position.set(-11, 2.2, 7);
        wMesh.visible = false;
        group.add(wMesh);
        state.magWaves.push({ mesh: wMesh, mat: wMat, active: false, age: 0, tiltX: (i - 2) * 0.11, tiltZ: 0.28 + (i % 2) * 0.16 });
      }

      // ======================================================================
      // 7. INTERACTABLE 2 — SUPERIONIC ICE PRESS & DIAMOND CONDENSER (11, 0, 7)
      // ======================================================================
      const pressItem = helpers.addInteractable({
        id: 'uranus_superionic_press',
        badge: 'Superionic Ice Press',
        label: 'Condense Superionic Ice & Diamond',
        x: 11,
        z: 7,
        y: 0,
        color: 0x8ef4ff,
        ringRadius: 2.1,
        badgeY: 4.4,
        cooldown: 7.5,
        onTrigger({ helpers: h, firstTime }) {
          state.pressTimer = 6.5;
          // Deep 2-million-bar hydraulic compression thrum -> glittering diamond crystal chime!
          if (h.audio && typeof h.audio.tone === 'function') {
            h.audio.tone(74, { type: 'sawtooth', dur: 1.05, vol: 0.10, slide: 148, attack: 0.08, lp: 380, echo: true });
            h.audio.tone(148, { type: 'sine', dur: 1.0, vol: 0.11, slide: 296, attack: 0.08, lp: 720 });
            const chimes = [880.0, 1174.66, 1396.91, 1760.0, 2349.32];
            for (let i = 0; i < chimes.length; i++) {
              h.audio.tone(chimes[i], {
                type: i % 2 === 0 ? 'sine' : 'triangle',
                dur: 1.1,
                vol: 0.075 - i * 0.008,
                at: 1.25 + i * 0.09,
                attack: 0.012,
                lp: 4200,
                echo: true
              });
            }
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner('<b>💎 Superionic Ice &amp; Diamond Rain!</b> Under 2 million bars deep inside Uranus, water turns into hot, electrically conducting "superionic ice"! <b>+6 ◆</b>', 4.6);
          } else {
            h.showBanner('<b>💎 Superionic Ice &amp; Diamond Rain!</b> Under 2 million bars deep inside Uranus, water turns into hot, electrically conducting "superionic ice"!', 3.8);
          }
        }
      });

      const pRoot = pressItem.root;
      // Heavy cryo-forged press base + 3 vertical hydraulic compression pillars + upper crown
      addPart(pRoot, GEO.cyl, darkCryoM, [0, 0.28, 0], { scale: [1.24, 0.56, 1.24] });
      addPart(pRoot, GEO.cyl, titaniumM, [0, 0.64, 0], { scale: [0.96, 0.18, 0.96] });
      addPart(pRoot, GEO.cyl, darkCryoM, [0, 3.16, 0], { scale: [1.04, 0.24, 1.04] });
      addPart(pRoot, GEO.torusThin, titaniumM, [0, 3.28, 0], { scale: 0.92, rot: [Math.PI * 0.5, 0, 0] });

      const pressRingMat = new THREE.MeshBasicMaterial({
        color: 0x62f5ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      state.pressRingMat = pressRingMat;
      addPart(pRoot, GEO.torusThin, pressRingMat, [0, 0.76, 0], { scale: 0.96, rot: [Math.PI * 0.5, 0, 0] });
      addPart(pRoot, GEO.torusThin, pressRingMat, [0, 3.04, 0], { scale: 0.96, rot: [Math.PI * 0.5, 0, 0] });

      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.35;
        const px = Math.cos(a) * 0.94;
        const pz = Math.sin(a) * 0.94;
        addPart(pRoot, GEO.cyl, titaniumM, [px, 1.90, pz], { scale: [0.11, 2.52, 0.11] });
        addPart(pRoot, GEO.cyl, darkCryoM, [px, 1.90, pz], { scale: [0.16, 0.42, 0.16] });
      }

      // Translucent Cryogenic Pressure Cylinder Chamber
      const chamberGlassM = sciFiMat(0x88f0ff, {
        roughness: 0.06,
        metalness: 0.28,
        opacity: 0.24,
        transparent: true,
        side: THREE.DoubleSide,
        rimColor: 0xc2fcff,
        rimStrength: 0.85,
        unique: true
      });
      const chamberGeo = new THREE.CylinderGeometry(0.76, 0.76, 2.20, 24, 1, true);
      const chamberMesh = new THREE.Mesh(chamberGeo, chamberGlassM);
      chamberMesh.position.set(0, 1.90, 0);
      pRoot.add(chamberMesh);

      // Animated Upper & Lower Hydraulic Pistons
      const pistonBot = new THREE.Group();
      pistonBot.position.set(0, 0.98, 0);
      pistonBot.add(new THREE.Mesh(geos.pressAnvil, titaniumM));
      addPart(pistonBot, GEO.cyl, darkCryoM, [0, -0.34, 0], { scale: [0.22, 0.52, 0.22] });
      pRoot.add(pistonBot);
      state.pressPistonBot = pistonBot;

      const pistonTop = new THREE.Group();
      pistonTop.position.set(0, 2.82, 0);
      const topAnvil = new THREE.Mesh(geos.pressAnvil, titaniumM);
      topAnvil.rotation.x = Math.PI;
      pistonTop.add(topAnvil);
      addPart(pistonTop, GEO.cyl, darkCryoM, [0, 0.34, 0], { scale: [0.22, 0.52, 0.22] });
      pRoot.add(pistonTop);
      state.pressPistonTop = pistonTop;

      // Swirling Methane-Water Mist inside the pressure chamber (48 particles)
      const mistCount = 48;
      const mistPos = new Float32Array(mistCount * 3);
      const mistCol = new Float32Array(mistCount * 3);
      const mistBase = new Float32Array(mistCount * 3); // [radius, angle, yOff]
      for (let i = 0; i < mistCount; i++) {
        const mr = 0.24 + rng() * 0.42;
        const ma = rng() * Math.PI * 2;
        const my = (rng() - 0.5) * 1.45;
        mistBase[i * 3] = mr;
        mistBase[i * 3 + 1] = ma;
        mistBase[i * 3 + 2] = my;
        mistPos[i * 3] = Math.cos(ma) * mr;
        mistPos[i * 3 + 1] = 1.90 + my;
        mistPos[i * 3 + 2] = Math.sin(ma) * mr;
        tmpC.setHex(i % 3 === 0 ? 0xa480ff : 0x7cf5ff);
        mistCol[i * 3] = tmpC.r;
        mistCol[i * 3 + 1] = tmpC.g;
        mistCol[i * 3 + 2] = tmpC.b;
      }
      const mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute('position', new THREE.Float32BufferAttribute(mistPos, 3));
      mistGeo.setAttribute('color', new THREE.Float32BufferAttribute(mistCol, 3));
      const mistMat = new THREE.PointsMaterial({
        size: 0.24,
        map: iceTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const pressMistPts = new THREE.Points(mistGeo, mistMat);
      pRoot.add(pressMistPts);
      state.pressMistPts = pressMistPts;
      state.pressMistBase = mistBase;

      // Faceted Superionic Black-Ice & Diamond Cuboctahedral Crystal Core
      const pressSuperMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCharge: { value: 0 },
          uSunDir: { value: sunDir.clone() }
        },
        vertexShader: `
          varying vec3 vN;
          varying vec3 vW;
          varying vec3 vP;
          void main() {
            vP = position;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime, uCharge;
          uniform vec3 uSunDir;
          varying vec3 vN;
          varying vec3 vW;
          varying vec3 vP;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            vec3 L = normalize(uSunDir);
            float ndl = max(dot(N, L), 0.0);
            float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.4);
            float spec = pow(max(dot(N, normalize(L + V)), 0.0001), 54.0);
            // Hot superionic black-ice lattice: dark obsidian-indigo crystal laced with flowing proton veins
            float lattice = abs(sin(vP.x * 18.0 + uTime * 3.2) * cos(vP.y * 18.0 - uTime * 2.6) + sin(vP.z * 18.0 + uTime * 2.1) * 0.5);
            float veins = smoothstep(0.74, 0.98, lattice);
            vec3 blackIce = vec3(0.05, 0.09, 0.20) * (0.65 + 0.6 * ndl);
            vec3 ionGlow = mix(vec3(0.24, 0.94, 1.0), vec3(0.68, 0.44, 1.0), 0.5 + 0.5 * sin(uTime * 2.8 + vP.y * 6.0));
            vec3 col = blackIce + ionGlow * veins * (0.75 + 1.85 * uCharge) + vec3(0.75, 0.97, 1.0) * fres * (0.65 + 1.05 * uCharge) + vec3(1.0, 0.99, 1.0) * spec * (1.2 + 1.4 * uCharge);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      state.pressSuperMat = pressSuperMat;
      state.timeUniforms.push(pressSuperMat.uniforms.uTime);

      const pressCrystalGroup = new THREE.Group();
      pressCrystalGroup.position.set(0, 1.90, 0);
      pressCrystalGroup.add(new THREE.Mesh(geos.superOcta, pressSuperMat));
      pressCrystalGroup.add(new THREE.Mesh(geos.superCube, pressSuperMat));

      // 6 orbiting miniature diamond shards around the superionic cuboctahedron
      const diaMat = sciFiMat(0xe8fdff, {
        roughness: 0.04,
        metalness: 0.35,
        emissive: 0x7ef5ff,
        emissiveIntensity: 0.55,
        env: 1,
        rimColor: 0xffffff,
        rimStrength: 0.9
      });
      for (let d = 0; d < 6; d++) {
        const a = (d / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(GEO.octa, diaMat);
        shard.scale.set(0.085, 0.145, 0.085);
        shard.position.set(Math.cos(a) * 0.52, (d % 2 === 0 ? 0.16 : -0.16), Math.sin(a) * 0.52);
        pressCrystalGroup.add(shard);
        state.pressDiamonds.push({ mesh: shard, ang: a, yOff: d % 2 === 0 ? 0.18 : -0.18 });
      }
      pRoot.add(pressCrystalGroup);
      state.pressCrystalGroup = pressCrystalGroup;

      // Levitation glow flare halo (pre-allocated)
      const pressHalo = helpers.makeGlowHalo(1.35, 0x8ef6ff, 0.0);
      pressHalo.mesh.position.set(0, 3.85, 0);
      pRoot.add(pressHalo.mesh);
      state.pressHalo = pressHalo.mesh;
      state.pressHaloMat = pressHalo.mat;

      // ======================================================================
      // 8. INTERACTABLE 3 — JWST VERTICAL-RING & POLAR SPECTROSCOPE
      //    Located on tilt_arch platform (0, 0, -36), r = 12 -> (7.4, 0, -38.5)
      // ======================================================================
      const jwstItem = helpers.addInteractable({
        id: 'uranus_jwst_spectroscope',
        badge: 'JWST Infrared Ring Scope',
        label: 'Scan Vertical Rings in Infrared',
        x: 7.4,
        z: -38.5,
        y: 0,
        color: 0xffe28a,
        ringRadius: 2.0,
        badgeY: 4.1,
        cooldown: 8.5,
        onTrigger({ helpers: h, firstTime }) {
          state.irReveal = 1.0;
          if (h.audio && typeof h.audio.tone === 'function') {
            h.audio.tone(329.63, { type: 'sine', dur: 0.9, vol: 0.10, slide: 659.25, attack: 0.03, lp: 2800, echo: true });
            const notes = [440.0, 659.25, 987.77, 1318.51];
            for (let i = 0; i < notes.length; i++) {
              h.audio.tone(notes[i], {
                type: 'sine',
                dur: 1.35,
                vol: 0.08 - i * 0.01,
                at: 0.14 + i * 0.085,
                attack: 0.02,
                lp: 3400,
                echo: true
              });
            }
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner("<b>🔭 JWST Infrared Ring Reveal!</b> At −224 °C — the coldest planetary atmosphere in the Solar System — JWST's infrared eyes revealed 11 crisp vertical rings &amp; bright polar storms! <b>+6 ◆</b>", 4.8);
          } else {
            h.showBanner("<b>🔭 JWST Infrared Ring Reveal!</b> At −224 °C — the coldest planetary atmosphere in the Solar System — JWST's infrared eyes revealed 11 crisp vertical rings &amp; bright polar storms!", 4.0);
          }
        }
      });

      const jRoot = jwstItem.root;
      // Cryo-tripod observatory base + azimuth collar
      addPart(jRoot, GEO.cyl, darkCryoM, [0, 0.18, 0], { scale: [1.08, 0.36, 1.08] });
      addPart(jRoot, GEO.torusThin, new THREE.MeshBasicMaterial({ color: 0xffe07d, transparent: true, opacity: 0.85 }), [0, 0.38, 0], { scale: 0.92, rot: [Math.PI * 0.5, 0, 0] });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4;
        addPart(jRoot, GEO.cyl, titaniumM, [Math.cos(a) * 0.48, 0.88, Math.sin(a) * 0.48], {
          scale: [0.08, 1.25, 0.08],
          rot: [-Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34]
        });
      }
      addPart(jRoot, GEO.cyl, darkCryoM, [0, 1.42, 0], { scale: [0.34, 0.32, 0.34] });

      // Tilting Gold-Beryllium Hexagonal Mini-JWST Mirror Array aimed skyward toward the vertical rings
      const jwstTiltGroup = new THREE.Group();
      jwstTiltGroup.position.set(0, 1.72, 0);
      jwstTiltGroup.rotation.set(-0.62, -0.35, 0);
      jRoot.add(jwstTiltGroup);
      state.jwstTiltGroup = jwstTiltGroup;

      // Dark carbon composite mirror backplate
      addPart(jwstTiltGroup, GEO.cyl, darkCryoM, [0, 0, -0.08], { scale: [0.92, 0.08, 0.92], rot: [Math.PI * 0.5, 0, 0] });

      // 7-segment honeycomb gold-beryllium hexagonal mirror cluster (1 center + 6 ring)
      const centerHex = new THREE.Mesh(geos.hexMirror, goldJWSTM);
      jwstTiltGroup.add(centerHex);
      for (let hIdx = 0; hIdx < 6; hIdx++) {
        const a = (hIdx / 6) * Math.PI * 2;
        const hx = Math.cos(a) * 0.54;
        const hy = Math.sin(a) * 0.54;
        const seg = new THREE.Mesh(geos.hexMirror, goldJWSTM);
        seg.position.set(hx, hy, 0.03);
        seg.rotation.set(-hy * 0.16, hx * 0.16, 0);
        jwstTiltGroup.add(seg);
      }

      // Secondary infrared mirror receiver + 3 tripod booms
      const secPos = [0, 0, 1.08];
      addPart(jwstTiltGroup, GEO.cyl, darkCryoM, secPos, { scale: [0.16, 0.14, 0.16], rot: [Math.PI * 0.5, 0, 0] });
      addPart(jwstTiltGroup, GEO.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffe99c }), [0, 0, 1.15], { scale: 0.09 });
      for (let b = 0; b < 3; b++) {
        const a = (b / 3) * Math.PI * 2 + Math.PI * 0.5;
        addPart(jwstTiltGroup, GEO.cyl, titaniumM, [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.54], {
          scale: [0.025, 1.24, 0.025],
          rot: [Math.PI * 0.5 - Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52]
        });
      }

      // Skyward infrared telemetry scan beam (anchored to telescope focus, hidden when idle)
      const jwstBeamMat = new THREE.MeshBasicMaterial({
        color: 0xffea9a,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const jwstBeam = new THREE.Mesh(geos.scanBeam, jwstBeamMat);
      jwstBeam.rotation.x = Math.PI * 0.5;
      jwstBeam.position.set(0, 0, 1.15);
      jwstBeam.scale.set(1.0, 118, 1.0);
      jwstBeam.visible = false;
      jwstTiltGroup.add(jwstBeam);
      state.jwstBeam = jwstBeam;
      state.jwstBeamMat = jwstBeamMat;

      return state;
    },

    update(dt, t, ctx) {
      const state = ctx.state;
      const helpers = ctx.helpers;
      if (!state) return;

      const reduced = !!(helpers && helpers.isReducedMotion && helpers.isReducedMotion());
      const mScale = reduced ? 0.24 : 1.0;

      // Update shader uTime uniforms cleanly
      for (let i = 0; i < state.timeUniforms.length; i++) {
        state.timeUniforms[i].value = t;
      }

      // 1. Decay & apply JWST Infrared Ring & Polar Hood reveal boost
      if (state.irReveal > 0) {
        state.irReveal = Math.max(0, state.irReveal - dt * 0.115);
      }
      if (state.ringArchMat) state.ringArchMat.uniforms.uIR.value = state.irReveal;
      if (state.polarHoodMat) state.polarHoodMat.uniforms.uIR.value = state.irReveal;
      if (state.ringGlintMat) {
        state.ringGlintMat.opacity = 0.56 + 0.12 * Math.sin(t * 1.4) + state.irReveal * 0.36;
      }
      if (state.jwstTiltGroup) {
        const targetPitch = state.irReveal > 0.05 ? (-1.18 + Math.sin(t * 0.9) * 0.10) : (-0.64 + Math.sin(t * 0.45 * mScale) * 0.06);
        state.jwstTiltGroup.rotation.x += (targetPitch - state.jwstTiltGroup.rotation.x) * Math.min(1, dt * 3.5);
        state.jwstTiltGroup.rotation.y = -0.35 + Math.sin(t * 0.35 * mScale) * 0.18;
      }
      if (state.jwstBeam && state.jwstBeamMat) {
        if (state.irReveal > 0.02) {
          state.jwstBeam.visible = true;
          state.jwstBeamMat.opacity = Math.min(0.42, state.irReveal * 0.48) * (0.85 + 0.15 * Math.sin(t * 7.5));
          const wPulse = 0.85 + 0.25 * Math.sin(t * 4.0);
          state.jwstBeam.scale.set(wPulse, 118, wPulse);
        } else {
          state.jwstBeam.visible = false;
        }
      }

      // 2. Sideways-drifting methane-ice cirrus cloud shelves
      for (let i = 0; i < state.cirrusShelves.length; i++) {
        const s = state.cirrusShelves[i];
        const half = s.span * 0.5;
        let x = s.mesh.position.x + s.speed * mScale * dt;
        if (x > half) x -= s.span;
        s.mesh.position.x = x;
        s.mesh.position.y = s.baseY + Math.sin(t * 0.45 + s.phase) * s.bobAmp * mScale;
      }

      // 3. Tumbling 59° corkscrew aurora ribbons overhead
      if (state.auroraSurge > 0) {
        state.auroraSurge = Math.max(0, state.auroraSurge - dt * 0.16);
      }
      if (state.auroraMat) {
        state.auroraMat.uniforms.uSurge.value = state.auroraSurge;
      }
      if (state.auroraPivot) {
        const wRate = (0.22 + state.auroraSurge * 0.42) * mScale;
        state.auroraPivot.rotation.y = 0.18 + t * wRate;
        state.auroraPivot.rotation.x = 0.32 + Math.sin(t * 0.34 * mScale) * 0.22;
        state.auroraPivot.rotation.z = 1.03 + Math.cos(t * 0.28 * mScale) * 0.14;
      }

      // 4. Instanced floating cryo-buoy stabilizer halo bobbing (zero allocations!)
      if (state.buoyInst && state.buoyData.length > 0) {
        const sc = getScratch();
        for (let i = 0; i < state.buoyData.length; i++) {
          const b = state.buoyData[i];
          const bob = Math.sin(t * b.spd * mScale + b.ph) * 0.34;
          const sway = Math.cos(t * b.spd * 0.7 * mScale + b.ph) * 0.06;
          const by = b.y + bob;

          // Cryo-buoy spindle body
          sc.pos.set(b.x, by, b.z);
          sc.euler.set(sway, t * 0.35 * mScale + b.ph, -sway * 0.8);
          sc.quat.setFromEuler(sc.euler);
          sc.scale.setScalar(b.s);
          sc.mat4.compose(sc.pos, sc.quat, sc.scale);
          state.buoyInst.setMatrixAt(i, sc.mat4);

          // Glowing aquamarine stabilizer ring
          sc.pos.set(b.x, by + 0.14 * b.s, b.z);
          sc.euler.set(Math.PI * 0.5 + sway, 0, t * 0.8 * mScale + b.ph);
          sc.quat.setFromEuler(sc.euler);
          sc.scale.setScalar(1.18 * b.s);
          sc.mat4.compose(sc.pos, sc.quat, sc.scale);
          state.buoyRingInst.setMatrixAt(i, sc.mat4);

          // Tether mast reaching down into the mist
          sc.pos.set(b.x, by - 5.2, b.z);
          sc.euler.set(0, 0, 0);
          sc.quat.setFromEuler(sc.euler);
          sc.scale.set(0.055, 8.8, 0.055);
          sc.mat4.compose(sc.pos, sc.quat, sc.scale);
          state.buoyTetherInst.setMatrixAt(i, sc.mat4);

          // Top diamond beacon crystal
          const pulseS = (0.9 + 0.18 * Math.sin(t * 2.8 + b.ph)) * b.s;
          sc.pos.set(b.x, by + 1.92 * b.s, b.z);
          sc.euler.set(0, -t * 1.4 * mScale + b.ph, 0);
          sc.quat.setFromEuler(sc.euler);
          sc.scale.set(0.24 * pulseS, 0.36 * pulseS, 0.24 * pulseS);
          sc.mat4.compose(sc.pos, sc.quat, sc.scale);
          state.buoyTipInst.setMatrixAt(i, sc.mat4);
        }
        state.buoyInst.instanceMatrix.needsUpdate = true;
        state.buoyRingInst.instanceMatrix.needsUpdate = true;
        state.buoyTetherInst.instanceMatrix.needsUpdate = true;
        state.buoyTipInst.instanceMatrix.needsUpdate = true;
      }

      // 5. Drifting methane-snow frost flurries (in-place buffer update, zero allocs)
      if (state.snowPts && state.snowData) {
        const attr = state.snowPts.geometry.attributes.position;
        const arr = attr.array;
        const sd = state.snowData;
        const count = arr.length / 3;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          let x = arr[i3] + sd[i3] * mScale * dt;
          let y = arr[i3 + 1] + (sd[i3 + 1] + Math.sin(t * 1.2 + sd[i3 + 2]) * 0.25) * mScale * dt;
          let z = arr[i3 + 2] + Math.cos(t * 0.8 + sd[i3 + 2]) * 0.42 * mScale * dt;
          if (x > 58) x -= 116;
          if (y < -6) y += 32;
          if (z > 42) z -= 94;
          else if (z < -52) z += 94;
          arr[i3] = x;
          arr[i3 + 1] = y;
          arr[i3 + 2] = z;
        }
        attr.needsUpdate = true;
      }

      // 6. 59° Tumbling Magnetosphere Orrery & Skyward Magnetic Wave Pulses
      if (state.orreryBoost > 0) {
        state.orreryBoost = Math.max(0, state.orreryBoost - dt * 0.16);
      }
      if (state.orreryGlobeMat) {
        state.orreryGlobeMat.uniforms.uBoost.value = state.orreryBoost;
      }
      if (state.orrerySpinGroup) {
        // Sideways globe spins around its 97.8°-tilted Y axis -> tumbling the 59° off-center dipole like a corkscrew!
        const spinSpd = (0.75 + state.orreryBoost * 5.8) * mScale;
        state.orrerySpinGroup.rotation.y += spinSpd * dt;
      }
      if (state.orreryGimbalA && state.orreryGimbalB) {
        const gSpd = (0.55 + state.orreryBoost * 3.2) * mScale;
        state.orreryGimbalA.rotation.x += gSpd * 0.72 * dt;
        state.orreryGimbalA.rotation.y += gSpd * 0.95 * dt;
        state.orreryGimbalB.rotation.z -= gSpd * 0.65 * dt;
        state.orreryGimbalB.rotation.x += gSpd * 0.48 * dt;
      }
      for (let i = 0; i < state.magWaves.length; i++) {
        const w = state.magWaves[i];
        if (!w.active) continue;
        w.age += dt;
        if (w.age < 0) {
          w.mesh.visible = false;
          continue;
        }
        const life = 3.2;
        if (w.age >= life) {
          w.active = false;
          w.mesh.visible = false;
          continue;
        }
        const u = w.age / life;
        w.mesh.visible = true;
        w.mesh.position.set(-11, 2.25 + u * 54, 7);
        const rad = 1.15 + u * u * 26.0;
        w.mesh.scale.set(rad, 1.0 + u * 1.4, rad);
        w.mesh.rotation.set(w.tiltX, t * 1.6 + i, w.tiltZ);
        w.mat.opacity = Math.sin(u * Math.PI) * 0.76;
      }

      // 7. Superionic Ice Press & Cryo-Diamond Condenser 3-Phase Animation
      if (state.pressTimer > 0) {
        state.pressTimer = Math.max(0, state.pressTimer - dt);
      }
      const elapsed = state.pressTimer > 0 ? (6.5 - state.pressTimer) : -1;
      let pressCompress = 0;
      let levitate = 0;
      let charge = 0;

      if (elapsed >= 0) {
        if (elapsed < 1.5) {
          // Phase 1: 2-million-bar hydraulic compression
          const u = elapsed / 1.5;
          pressCompress = Math.sin(u * Math.PI * 0.5);
          charge = u;
        } else if (elapsed < 4.8) {
          // Phase 2: pistons retract, faceted superionic crystal & diamonds levitate high above crown!
          const u = (elapsed - 1.5) / 3.3;
          pressCompress = Math.max(0, 1.0 - u * 4.0);
          levitate = Math.sin(Math.min(1.0, u * 3.2) * Math.PI * 0.5);
          charge = 1.0 - u * 0.25;
        } else {
          // Phase 3: smooth descent back into cryogenic chamber
          const u = (elapsed - 4.8) / 1.7;
          const ease = 1.0 - u * u * (3.0 - 2.0 * u);
          levitate = ease;
          charge = ease * 0.75;
        }
      }

      if (state.pressPistonBot && state.pressPistonTop) {
        state.pressPistonBot.position.y = 0.98 + pressCompress * 0.50;
        state.pressPistonTop.position.y = 2.82 - pressCompress * 0.50;
      }
      if (state.pressSuperMat) {
        state.pressSuperMat.uniforms.uCharge.value = charge;
      }
      if (state.pressRingMat) {
        state.pressRingMat.opacity = 0.65 + 0.35 * charge;
      }
      if (state.pressCrystalGroup) {
        const hoverY = 1.90 + Math.sin(t * 2.1 * mScale) * 0.08 + levitate * 1.95;
        state.pressCrystalGroup.position.y = hoverY;
        const cSpin = (0.75 + charge * 3.8) * mScale;
        state.pressCrystalGroup.rotation.y += cSpin * dt;
        state.pressCrystalGroup.rotation.x = Math.sin(t * 1.3 * mScale) * 0.28 + charge * 0.45;
        const cScale = 1.0 - pressCompress * 0.18 + levitate * 0.26;
        state.pressCrystalGroup.scale.setScalar(cScale);
        for (let d = 0; d < state.pressDiamonds.length; d++) {
          const dm = state.pressDiamonds[d];
          const a = dm.ang + t * (1.2 + charge * 3.2) * mScale;
          const r = 0.52 - pressCompress * 0.24 + levitate * 0.36;
          dm.mesh.position.set(Math.cos(a) * r, dm.yOff * (1.0 + levitate * 0.8) + Math.sin(t * 3.0 + d) * 0.06, Math.sin(a) * r);
          dm.mesh.rotation.y = a * 2.0;
        }
      }
      if (state.pressHalo && state.pressHaloMat) {
        state.pressHalo.visible = levitate > 0.04;
        if (state.pressHalo.visible) {
          state.pressHalo.position.y = 1.90 + levitate * 1.95;
          const hs = 0.9 + levitate * 1.35 + Math.sin(t * 6.0) * 0.12;
          state.pressHalo.scale.setScalar(hs);
          state.pressHaloMat.opacity = levitate * 0.52;
        }
      }
      if (state.pressMistPts && state.pressMistBase) {
        const attr = state.pressMistPts.geometry.attributes.position;
        const arr = attr.array;
        const mb = state.pressMistBase;
        const count = arr.length / 3;
        const swirlSpd = (1.1 + charge * 4.2) * mScale;
        const squeeze = 1.0 - pressCompress * 0.72;
        const ySqueeze = 1.0 - pressCompress * 0.65;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const r = mb[i3] * squeeze;
          const ang = mb[i3 + 1] + t * swirlSpd * (0.7 + (i % 4) * 0.15);
          arr[i3]     = Math.cos(ang) * r;
          arr[i3 + 1] = 1.90 + mb[i3 + 2] * ySqueeze + levitate * 1.45;
          arr[i3 + 2] = Math.sin(ang) * r;
        }
        attr.needsUpdate = true;
      }
    }
  });
})();
