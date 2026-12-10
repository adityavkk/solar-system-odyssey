// ============================================================================
// planets/jupiter.js — Dedicated Jupiter Cloud-Deck Surface Module
// Grounded in NASA Juno (MWR, SRU shallow ammonia-water "mushball" lightning,
// Great Red Spot 350–500 km deep anticyclone) & Galileo Entry Probe data.
//
// Walkable Cloud-Deck Layout (y = 0, cloud sea y = -14):
//   - Central Hub: (0, 0, 14), radius 17 (spawn (0, 13) clear)
//   - Feature 1 (redspot_obs):    (0, 0, -36), radius 12
//   - Feature 2 (metallic_probe): (32, 0, -14), radius 12
//   - Feature 3 (galilean_deck):  (-32, 0, -14), radius 12
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // Pre-allocated scratch math objects (ZERO per-frame allocations in update!)
  const _m4 = new THREE.Matrix4();
  const _vPos = new THREE.Vector3();
  const _vScale = new THREE.Vector3();
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _vMid = new THREE.Vector3();
  const _vDir = new THREE.Vector3();
  const _vUp = new THREE.Vector3(0, 1, 0);
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();
  const _fxPos = new THREE.Vector3();
  const _vForkA = new THREE.Vector3();
  const _vForkB = new THREE.Vector3();

  // Lazily built static geometries marked shared so re-entry never leaks or disposes them
  let _SHARED = null;
  function getSharedGeos(markSharedFn) {
    if (_SHARED) return _SHARED;
    const windRibbon = new THREE.PlaneGeometry(1, 1, 16, 1);
    const wp = windRibbon.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i); // -0.5..0.5
      const u = x + 0.5;
      wp.setY(i, wp.getY(i) + Math.sin(u * Math.PI) * 0.16);
      wp.setZ(i, Math.sin(u * Math.PI * 2.0) * 0.42);
    }
    windRibbon.computeVertexNormals();

    _SHARED = {
      grsDisc: new THREE.CircleGeometry(1, 72),
      grsCollar: new THREE.RingGeometry(0.45, 0.99, 64, 1),
      chuteCanopy: new THREE.SphereGeometry(1.58, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      windRibbon,
      hexBus: new THREE.CylinderGeometry(1, 1, 1, 6),
      dishCap: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
      openCone: new THREE.ConeGeometry(1, 1, 24, 1, true),
      shockRing: new THREE.RingGeometry(0.72, 1.0, 48, 1)
    };
    if (typeof markSharedFn === 'function') {
      markSharedFn(
        _SHARED.grsDisc,
        _SHARED.grsCollar,
        _SHARED.chuteCanopy,
        _SHARED.windRibbon,
        _SHARED.hexBus,
        _SHARED.dishCap,
        _SHARED.openCone,
        _SHARED.shockRing
      );
    }
    return _SHARED;
  }

  // Position, orient, and scale a unit CylinderGeometry mesh from point A to point B (zero alloc)
  function orientCylinder(mesh, ax, ay, az, bx, by, bz, radius) {
    _vA.set(ax, ay, az);
    _vB.set(bx, by, bz);
    _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
    _vDir.subVectors(_vB, _vA);
    const len = _vDir.length();
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    _vDir.multiplyScalar(1 / len);
    mesh.position.copy(_vMid);
    mesh.quaternion.setFromUnitVectors(_vUp, _vDir);
    mesh.scale.set(radius, len, radius);
    mesh.visible = true;
  }

  // Deterministic pseudo-random offset for jagged lightning vertices (zero alloc)
  function hash1(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function updateJaggedBolt(segs, ax, ay, az, bx, by, bz, jitter, seed, radius, outForkA, outForkB) {
    const n = segs.length;
    const forkIdxA = Math.floor(n * 0.45);
    const forkIdxB = Math.floor(n * 0.25);
    let px = ax, py = ay, pz = az;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      const env = Math.sin(u * Math.PI);
      const nx = ax + (bx - ax) * u + (hash1(seed + i * 13.7) - 0.5) * 2.0 * jitter * env;
      const ny = ay + (by - ay) * u + (hash1(seed + i * 29.3 + 5.1) - 0.5) * 0.7 * jitter * env;
      const nz = az + (bz - az) * u + (hash1(seed + i * 47.9 + 11.4) - 0.5) * 2.0 * jitter * env;
      const segR = radius * (1.18 - u * 0.42);
      orientCylinder(segs[i], px, py, pz, nx, ny, nz, segR);
      if (outForkA && i === forkIdxA) outForkA.set(nx, ny, nz);
      if (outForkB && i === forkIdxB) outForkB.set(nx, ny, nz);
      px = nx; py = ny; pz = nz;
    }
  }

  // --------------------------------------------------------------------------
  // Procedural Textures (attached to materials inside group => auto-disposed)
  // --------------------------------------------------------------------------
  function makeGalileoChuteTex(makeCanvasTex) {
    return makeCanvasTex(512, 256, (ctx, w, h) => {
      const gores = 12;
      const gw = w / gores;
      for (let i = 0; i < gores; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f0541e' : '#fbf4e8';
        ctx.fillRect(i * gw, 0, gw + 1, h);
        // Subtle seam stitch lines between canopy gores
        ctx.fillStyle = 'rgba(40, 22, 14, 0.28)';
        ctx.fillRect(i * gw, 0, 2.5, h);
      }
      // Horizontal reinforcement ripstop bands
      ctx.fillStyle = 'rgba(255, 245, 228, 0.22)';
      ctx.fillRect(0, h * 0.34, w, 6);
      ctx.fillRect(0, h * 0.68, w, 8);
      // Dark apex vent collar & lower skirt hem
      ctx.fillStyle = '#382a24';
      ctx.fillRect(0, 0, w, 26);
      ctx.fillStyle = '#c83b14';
      ctx.fillRect(0, h - 18, w, 18);
    });
  }

  function makeTelemetryScreenTex(makeCanvasTex) {
    return makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#071424';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4de8ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#62f5ff';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText('GALILEO PROBE', 18, 32);
      ctx.fillStyle = '#ffbe66';
      ctx.font = '600 14px monospace';
      ctx.fillText('150 KM · 22 BAR', 18, 58);
      ctx.fillText('153 C · 640 KM/H', 18, 80);
      // Bar graph telemetry indicator
      const bars = [0.35, 0.62, 0.85, 0.72, 0.94, 0.58, 0.8];
      for (let i = 0; i < bars.length; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#55f0ff' : '#ffa94d';
        ctx.fillRect(18 + i * 31, h - 16 - bars[i] * 24, 22, bars[i] * 24);
      }
    });
  }

  function makeMoonTex(makeCanvasTex, kind) {
    return makeCanvasTex(256, 128, (ctx, w, h) => {
      if (kind === 'io') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#c69334');
        g.addColorStop(0.25, '#f2d45c');
        g.addColorStop(0.55, '#e89d38');
        g.addColorStop(0.8, '#efd968');
        g.addColorStop(1, '#b97e2a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        // Sulfur plains & volcanic calderas (Pele, Loki Patera)
        const spots = [
          [54, 48, 18, 'rgba(210, 74, 24, 0.55)'],
          [140, 62, 24, 'rgba(224, 92, 28, 0.52)'],
          [206, 44, 15, 'rgba(246, 232, 160, 0.65)'],
          [92, 84, 16, 'rgba(255, 244, 188, 0.55)'],
          [178, 86, 12, 'rgba(196, 62, 18, 0.55)']
        ];
        for (const [sx, sy, sr, sc] of spots) {
          ctx.fillStyle = sc;
          ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
        }
        // Dark volcanic patera vents
        ctx.fillStyle = '#2d1c12';
        for (const [vx, vy, vr] of [[54, 48, 4.5], [140, 62, 5.5], [178, 86, 3.8], [108, 42, 3.2]]) {
          ctx.beginPath(); ctx.arc(vx, vy, vr, 0, Math.PI * 2); ctx.fill();
        }
      } else if (kind === 'europa') {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#d8e6f4');
        g.addColorStop(0.35, '#f4f8fc');
        g.addColorStop(0.65, '#e5dccb');
        g.addColorStop(1, '#d3e2f0');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        // Reddish-ochre tectonic lineae crisscrossing icy crust
        ctx.strokeStyle = 'rgba(164, 90, 56, 0.62)';
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 14; i++) {
          ctx.beginPath();
          const y0 = (i * 23) % h;
          ctx.moveTo(0, y0);
          ctx.quadraticCurveTo(w * 0.48, (y0 + 38 - (i % 3) * 26 + h) % h, w, (y0 + 18) % h);
          ctx.stroke();
        }
        // Mottled chaos terrain patches
        ctx.fillStyle = 'rgba(176, 114, 78, 0.32)';
        for (const [cx, cy, cr] of [[78, 58, 16], [172, 72, 20], [218, 42, 13]]) {
          ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        // Ganymede: dark ancient Galileo Regio + bright grooved icy sulci
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#c8c3b8');
        g.addColorStop(0.5, '#a89f92');
        g.addColorStop(1, '#c2beb4');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(72, 62, 54, 0.65)';
        for (const [rx, ry, rw, rh] of [[32, 28, 72, 42], [148, 52, 78, 44], [96, 82, 56, 30]]) {
          ctx.beginPath(); ctx.ellipse(rx, ry, rw * 0.5, rh * 0.5, 0.25, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(235, 236, 240, 0.52)';
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 14 + i * 12);
          ctx.lineTo(w, (26 + i * 11) % h);
          ctx.stroke();
        }
        // Bright ray craters
        ctx.fillStyle = 'rgba(248, 250, 255, 0.82)';
        for (const [cx, cy, cr] of [[86, 44, 4], [198, 38, 3.5], [134, 96, 4.2]]) {
          ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // Custom Shaders (ZERO forbidden THREE classes, auto-disposed with group)
  // --------------------------------------------------------------------------
  function makeJovianCloudMat(fogColor, fogNear, fogFar, uBoltPos, uBoltFlash, lightDirU, skyColU, groundColU) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: lightDirU,
        uSkyCol: skyColU,
        uGroundCol: groundColU,
        uFogColor: { value: new THREE.Color(fogColor) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar },
        uBoltPos: { value: uBoltPos },
        uBoltFlash: uBoltFlash
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(1.0);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor, uBoltPos;
        uniform float uFogNear, uFogFar, uBoltFlash;
        varying vec3 vN, vW, vC;
        float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = mix(mix(h3(i), h3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h3(i + vec3(0.0, 1.0, 0.0)), h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
          float b = mix(mix(h3(i + vec3(0.0, 0.0, 1.0)), h3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h3(i + vec3(0.0, 1.0, 1.0)), h3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
          return mix(a, b, f.z);
        }
        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(uLightDir);
          vec3 V = normalize(cameraPosition - vW);
          float wisp = n3(vW * 0.085) * 0.65 + n3(vW * 0.21) * 0.35;
          // Volumetric wrapped diffuse + warm terracotta bottom bounce from banded sea
          float sunWrap = clamp((dot(N, L) + 0.52) / 1.52, 0.0, 1.0);
          float topSun = smoothstep(-0.18, 0.72, N.y);
          vec3 warmBounce = vec3(0.76, 0.36, 0.18) * (1.0 - topSun) * 0.42;
          vec3 creamTop = vec3(1.04, 0.96, 0.86) * (0.48 + sunWrap * 0.78);
          // Warm sunlit anvil rim scatter
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.4);
          vec3 rim = vec3(1.0, 0.88, 0.72) * fres * (0.25 + 0.55 * max(dot(N, L), 0.15));
          vec3 col = vC * (creamTop * (0.86 + 0.22 * wisp) + warmBounce) + rim;
          // Internal electric-cyan Jovian super-bolt scattering inside the thunderhead wall
          float dBolt = length(vW - uBoltPos);
          float scatter = exp(-dBolt * 0.036) * uBoltFlash;
          col += vec3(0.45, 0.92, 1.0) * scatter * (1.55 + 0.65 * wisp);
          float dist = length(cameraPosition - vW);
          float fogF = smoothstep(uFogNear * 1.15, uFogFar * 1.18, dist);
          gl_FragColor = vec4(mix(col, uFogColor, fogF * 0.78), 1.0);
        }
      `
    });
  }

  function makeGreatRedSpotMat(uTime, uProbePulse, uProbeRing, lightDirU, fogColor) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uProbePulse,
        uProbeRing,
        uLightDir: lightDirU,
        uFogColor: { value: new THREE.Color(fogColor) }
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
        uniform float uTime, uProbePulse, uProbeRing;
        uniform vec3 uLightDir, uFogColor;
        varying vec2 vUv;
        varying vec3 vW;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += n2(p) * a; p = p * 2.05 + 4.7; a *= 0.5; }
          return v;
        }
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          // Counterclockwise Jovian anticyclone differential shear rotation
          float ang = atan(p.y, p.x);
          float swirlRate = 0.52 / (0.28 + r * 0.85);
          float aSwirl = ang + r * 5.8 - uTime * swirlRate;
          vec2 sp = vec2(cos(aSwirl), sin(aSwirl)) * (r * 3.2);
          float turb = fbm(sp + vec2(uTime * 0.08, -uTime * 0.06));
          float spiral = sin(aSwirl * 3.0 + turb * 5.2) * 0.5 + 0.5;
          float fineBands = sin(r * 24.0 + turb * 4.5 - uTime * 0.7) * 0.5 + 0.5;

          // Authentic NASA Juno GRS palette: ivory-cream SEB collar -> salmon-crimson wall -> deep brick-red eye
          vec3 deepEye = vec3(0.56, 0.13, 0.07);
          vec3 brickWall = vec3(0.84, 0.27, 0.13);
          vec3 salmonBand = vec3(0.94, 0.49, 0.28);
          vec3 creamCollar = vec3(0.97, 0.86, 0.71);

          float coreMask = smoothstep(0.08, 0.42, r);
          float collarMask = smoothstep(0.64, 0.88, r);
          vec3 col = mix(deepEye, brickWall, clamp(coreMask * 0.85 + spiral * 0.32, 0.0, 1.0));
          col = mix(col, salmonBand, clamp(fineBands * 0.55 + spiral * 0.35, 0.0, 1.0) * smoothstep(0.16, 0.68, r));
          col = mix(col, creamCollar, collarMask * (0.68 + 0.32 * turb));

          // Subtle 3D shadow relief inside the storm eye + warm sunlight lift on cloud ridges
          float relief = 0.82 + 0.32 * (turb * 0.6 + fineBands * 0.4) * (0.7 + 0.3 * uLightDir.y);
          col *= relief;

          // Juno Microwave Radiometer deep thermal sounding wave (350-500 km roots!)
          if (uProbePulse > 0.005) {
            float ringDist = abs(r - uProbeRing);
            float ringGlow = exp(-ringDist * 22.0) * uProbePulse;
            float ring2 = exp(-abs(r - fract(uProbeRing + 0.5)) * 26.0) * uProbePulse * 0.65;
            float deepHeat = (1.0 - smoothstep(0.0, 0.55, r)) * uProbePulse * 0.45;
            col += vec3(0.32, 0.94, 1.0) * ringGlow * 1.15;
            col += vec3(1.0, 0.68, 0.25) * (ring2 + deepHeat);
          }

          float edgeAlpha = smoothstep(1.0, 0.76, r);
          float dCam = length(cameraPosition - vW);
          col = mix(col, uFogColor, smoothstep(85.0, 230.0, dCam) * 0.55);
          gl_FragColor = vec4(col, edgeAlpha * 0.96);
        }
      `
    });
  }

  function makeGrsCollarMat(uTime, tintHex, speed, opacity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uColor: { value: new THREE.Color(tintHex) },
        uSpeed: { value: speed },
        uOpacity: { value: opacity }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uSpeed, uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float stream = sin(ang * 4.0 + r * 14.0 - uTime * uSpeed) * 0.5 + 0.5;
          float wisps = sin(ang * 9.0 - r * 18.0 - uTime * uSpeed * 1.4) * 0.5 + 0.5;
          float radial = smoothstep(0.45, 0.62, r) * (1.0 - smoothstep(0.84, 0.99, r));
          float a = radial * (0.28 + 0.72 * stream * (0.55 + 0.45 * wisps)) * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor * (0.9 + 0.25 * stream), a);
        }
      `
    });
  }

  function makeWindRibbonMat(uTime, colorHex, speed, phase, opacity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uColor: { value: new THREE.Color(colorHex) },
        uSpeed: { value: speed },
        uPhase: { value: phase },
        uOpacity: { value: opacity }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uSpeed, uPhase, uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          // Soft cross-ribbon core + fast horizontal aerodynamic gusts
          float cross = 1.0 - abs(vUv.y * 2.0 - 1.0);
          float core = pow(clamp(cross, 0.0, 1.0), 1.85);
          float ends = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          float flow = fract(vUv.x * 2.2 - uTime * uSpeed + uPhase);
          float streak = smoothstep(0.0, 0.22, flow) * smoothstep(1.0, 0.38, flow);
          float gust = 0.28 + 0.72 * streak;
          float a = core * ends * gust * uOpacity;
          if (a < 0.008) discard;
          gl_FragColor = vec4(uColor * (0.85 + 0.45 * streak), a);
        }
      `
    });
  }

  function makeScanConeMat(uTime, colorHex, opacity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float fade = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          float bands = 0.55 + 0.45 * sin(vUv.y * 34.0 + uTime * 5.2);
          float a = fade * bands * uOpacity;
          if (a < 0.005) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `
    });
  }

  function makeMoonMat(tex, rimHex, sunDirVec) {
    return new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uMap: { value: tex },
        uSunDir: { value: sunDirVec },
        uRimCol: { value: new THREE.Color(rimHex) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uSunDir, uRimCol;
        varying vec2 vUv;
        varying vec3 vN, vW;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uSunDir);
          vec3 tex = texture2D(uMap, vUv).rgb;
          float ndl = smoothstep(-0.22, 0.72, dot(N, L));
          // Warm Jovian sky-shine keeps the night crescent softly legible
          vec3 skyFill = vec3(0.32, 0.21, 0.14);
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
          vec3 col = tex * (skyFill + ndl * 1.18) + uRimCol * fres * (0.28 + 0.45 * ndl);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  // --------------------------------------------------------------------------
  // Audio Helpers (safe optional chaining, authentic Jovian storm soundscape)
  // --------------------------------------------------------------------------
  function playSuperBoltThunder(aud, reduced) {
    if (!aud) return;
    // Crisp high-voltage electric arc snap + deep rolling Jovian cloud thunder
    aud.tone?.(1240, { type: 'sawtooth', dur: 0.16, vol: reduced ? 0.06 : 0.11, slide: 210, lp: 3400 });
    aud.noise?.({ dur: 0.24, vol: reduced ? 0.09 : 0.17, freq: 2600, type: 'bandpass', q: 1.5 });
    aud.noise?.({ dur: 1.35, vol: reduced ? 0.12 : 0.22, freq: 185, type: 'lowpass', at: 0.06 });
    aud.tone?.(68, { type: 'sine', dur: 1.15, vol: reduced ? 0.09 : 0.16, slide: 38, at: 0.05, lp: 240 });
  }

  function playProbePing(aud, step) {
    if (!aud) return;
    const f = 960 - step * 48;
    aud.tone?.(f, { type: 'sine', dur: 0.16, vol: 0.075, slide: f * 0.92, lp: 2800, echo: true });
  }

  // --------------------------------------------------------------------------
  // Register Jupiter Cloud-Deck Planet Module
  // --------------------------------------------------------------------------
  registerPlanetModule('jupiter', {
    onEnterSky(surface) {
      // Deepen burnt-sienna zenith & warm sunlit ammonia-cream horizon so towering white
      // thunderhead anvils & cyan super-bolts pop with crisp dramatic contrast.
      const su = surface.skyMat?.uniforms;
      if (su) {
        if (su.uTop?.value) su.uTop.value.setHex(0x4a1f12);
        if (su.uMid?.value) su.uMid.value.setHex(0xc66a36);
        if (su.uHoriz?.value) su.uHoriz.value.setHex(0xfad6a6);
        if (su.uClouds) su.uClouds.value = Math.max(su.uClouds.value || 0, 0.68);
      }
    },

    build(surface, group, helpers) {
      const { GEO, addPart, sciFiMat, makeCanvasTex, makeRng, markShared } = helpers;
      const shared = getSharedGeos(markShared);
      const rng = makeRng(71295); // Galileo Probe entry date: 7 Dec 1995!
      const isTouch = typeof PLATFORM !== 'undefined' && !!PLATFORM.touchPrimary;

      const lightDirU = typeof GLOBAL_LIGHT_DIR !== 'undefined'
        ? GLOBAL_LIGHT_DIR
        : { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() };
      const skyColU = typeof GLOBAL_SKY_COL !== 'undefined'
        ? GLOBAL_SKY_COL
        : { value: new THREE.Color(0xf7cfa0) };
      const groundColU = typeof GLOBAL_GROUND_COL !== 'undefined'
        ? GLOBAL_GROUND_COL
        : { value: new THREE.Color(0xc46b39) };

      const uLocalTime = { value: 0 };
      const fogCol = surface.spec?.fogColor ?? 0xc97a49;
      const fogNear = surface.spec?.fogNear ?? 60;
      const fogFar = surface.spec?.fogFar ?? 240;

      // Reusable burst configs (zero alloc during gameplay!)
      const BURST_CHUTE = { count: 18, speed: 4.5, size: 0.42, life: 0.65, colors: [0xfff4e0, 0xff7738, 0x62f5ff] };
      const BURST_BOLT = { count: 32, speed: 7.4, size: 0.52, life: 0.85, colors: [0xffffff, 0x68f4ff, 0x9bd8ff, 0xdcf8ff] };
      const BURST_MWR = { count: 24, speed: 5.4, size: 0.44, life: 0.78, colors: [0x68f4ff, 0xffb84d, 0xfff0cc] };

      // ======================================================================
      // 1. TOWERING AMMONIA-ICE THUNDERHEAD ANVIL CLOUDS + INTERNAL SUPER-BOLTS
      // ======================================================================
      const uCloudBoltPos = new THREE.Vector3(-68, 8, -58);
      const uCloudBoltFlash = { value: 0 };
      const cloudMat = makeJovianCloudMat(fogCol, fogNear, fogFar, uCloudBoltPos, uCloudBoltFlash, lightDirU, skyColU, groundColU);

      // 12 monumental storm-wall supercells framing the horizon (open corridor north for Great Red Spot!)
      const stormAngles = [
        -0.46, -0.82, -1.24, -1.72, -2.24, -2.76,
         0.46,  0.84,  1.28,  1.76,  2.26,  2.78
      ];
      const basePalette = [0xc9693b, 0xb8562b, 0xd87f4d, 0xc36538];
      const midPalette = [0xe8a872, 0xf0c28e, 0xe29760, 0xf3d4a8];
      const anvilPalette = [0xfff8ec, 0xf9eedb, 0xf5e4c8, 0xfff3e0];

      const puffs = [];
      const stormFlashSites = [];

      for (let ci = 0; ci < stormAngles.length; ci++) {
        const a = stormAngles[ci];
        const dist = 66 + (ci % 3) * 18 + rng() * 14;
        const cx = Math.sin(a) * dist;
        const cz = -Math.cos(a) * dist - 8;
        const tall = ci < 4 || ci === 6 || ci === 7 ? 1.2 : 0.94;

        // Track 4 hero thunderhead towers for internal cyan super-bolt crackling
        if (ci === 0 || ci === 2 || ci === 6 || ci === 8) {
          stormFlashSites.push({
            x: cx * 0.92,
            y: 6.5 * tall,
            z: cz * 0.92,
            topY: 16.5 * tall,
            botY: -6.5
          });
        }

        // Broad terracotta base apron billows
        const nBase = isTouch ? 2 : 3;
        for (let b = 0; b < nBase; b++) {
          const oa = rng() * Math.PI * 2;
          const or = 4 + rng() * 12;
          puffs.push({
            x: cx + Math.cos(oa) * or,
            y: -11.5 + rng() * 4.5,
            z: cz + Math.sin(oa) * or,
            sx: 15 + rng() * 10,
            sy: 4.5 + rng() * 3.0,
            sz: 13 + rng() * 9,
            ry: rng() * Math.PI,
            hex: basePalette[(ci + b) % basePalette.length]
          });
        }

        // Terraced rising convective cumulus turrets
        const nMid = isTouch ? 3 : 4;
        for (let m = 0; m < nMid; m++) {
          const frac = (m + 0.4) / nMid;
          const oa = m * 1.85 + ci;
          const or = (1.0 - frac * 0.45) * (6 + rng() * 6);
          puffs.push({
            x: cx + Math.cos(oa) * or,
            y: -4.5 + frac * 14.5 * tall,
            z: cz + Math.sin(oa) * or,
            sx: 9.5 + rng() * 6.5,
            sy: 5.5 + rng() * 4.2,
            sz: 9.0 + rng() * 6.0,
            ry: rng() * Math.PI,
            hex: midPalette[(ci + m) % midPalette.length]
          });
        }

        // Towering crisp sunlit white ammonia-ice anvil shelves flaring wide at the top
        const nAnvil = isTouch ? 3 : 5;
        const anvilY = (11.5 + rng() * 5.2) * tall;
        for (let k = 0; k < nAnvil; k++) {
          const ka = (k / nAnvil) * Math.PI * 2 + ci * 0.5;
          const kr = k === 0 ? 0 : (7.5 + rng() * 8.5);
          puffs.push({
            x: cx + Math.cos(ka) * kr + (k > 0 ? 3.5 : 0), // sheared eastward by zonal jet!
            y: anvilY + (k === 0 ? 2.4 : (rng() - 0.35) * 2.2),
            z: cz + Math.sin(ka) * kr * 0.82,
            sx: (k === 0 ? 18 : 13 + rng() * 8),
            sy: (k === 0 ? 4.8 : 3.2 + rng() * 2.0),
            sz: (k === 0 ? 15 : 10 + rng() * 6),
            ry: rng() * Math.PI,
            hex: anvilPalette[(ci + k) % anvilPalette.length]
          });
        }
      }

      // Layered terraced lower cloud-deck shelves & GRS flank cloud walls (zero extra draw calls!)
      const nShelf = isTouch ? 28 : 44;
      for (let i = 0; i < nShelf; i++) {
        const a = (i / nShelf) * Math.PI * 2 + rng() * 0.14;
        const r = 46 + (i % 3) * 16 + rng() * 18;
        const sx = Math.sin(a) * r;
        const sz = -Math.cos(a) * r - 12;
        // Keep the open center of the Great Red Spot eye unobstructed
        if (Math.hypot(sx * 0.72, sz + 60) < 34) continue;
        puffs.push({
          x: sx,
          y: -12.4 + (i % 3) * 1.45 + rng() * 1.2,
          z: sz,
          sx: 14 + rng() * 12,
          sy: 2.4 + rng() * 2.1,
          sz: 10 + rng() * 8,
          ry: rng() * Math.PI,
          hex: i % 3 === 0 ? 0xf5e2c6 : (i % 3 === 1 ? 0xd9804a : 0xbf5c2e)
        });
      }

      const cloudInst = new THREE.InstancedMesh(GEO.sphere, cloudMat, puffs.length);
      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        _vPos.set(pf.x, pf.y, pf.z);
        _e.set(0, pf.ry, 0);
        _q.setFromEuler(_e);
        _vScale.set(pf.sx, pf.sy, pf.sz);
        _m4.compose(_vPos, _q, _vScale);
        cloudInst.setMatrixAt(i, _m4);
        cloudInst.setColorAt(i, _col.setHex(pf.hex));
      }
      cloudInst.instanceMatrix.needsUpdate = true;
      if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
      cloudInst.frustumCulled = false;
      group.add(cloudInst);

      // Horizon Thunderhead Internal Electric-Cyan Super-Bolt Assembly
      const horizonBoltMat = new THREE.MeshBasicMaterial({
        color: 0xaaf8ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const horizonCoreMat = new THREE.MeshBasicMaterial({
        color: 0x55e8ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const horizonBoltSegs = [];
      for (let i = 0; i < 8; i++) {
        const s = new THREE.Mesh(GEO.cyl, horizonBoltMat);
        s.visible = false;
        group.add(s);
        horizonBoltSegs.push(s);
      }
      const horizonCoreGlow = new THREE.Mesh(GEO.sphere, horizonCoreMat);
      horizonCoreGlow.scale.set(14, 9, 14);
      horizonCoreGlow.visible = false;
      group.add(horizonCoreGlow);

      // ======================================================================
      // 2. SWIRLING GREAT RED SPOT ANTICYCLONE SPIRAL (Below & Beyond (0,-36))
      // ======================================================================
      // Oval parent stretches circular discs/collars east-west (1.48:1 Jovian ratio) so
      // counter-rotating inner collars always keep their authentic east-west oval shape!
      const grsGroup = new THREE.Group();
      grsGroup.position.set(0, -11.4, -60);
      grsGroup.scale.set(1.48, 1.0, 1.0);
      group.add(grsGroup);

      const uGrsProbePulse = { value: 0 };
      const uGrsProbeRing = { value: 0 };
      const grsMat = makeGreatRedSpotMat(uLocalTime, uGrsProbePulse, uGrsProbeRing, lightDirU, fogCol);
      const grsDisc = new THREE.Mesh(shared.grsDisc, grsMat);
      grsDisc.rotation.x = -Math.PI * 0.5;
      grsDisc.scale.set(31.2, 31.2, 1);
      grsGroup.add(grsDisc);

      // 3 tiered 3D counter-rotating storm-wall collar layers for rich depth peering over the overlook
      const grsCollars = [];
      const collarSpecs = [
        { y: 0.35, r: 30.8, col: 0xf6dfc2, spd: 0.42, op: 0.48, rotSpd: 0.14 },
        { y: 0.85, r: 25.2, col: 0xe86c3d, spd: 0.68, op: 0.44, rotSpd: 0.22 },
        { y: 1.35, r: 18.4, col: 0xc93b1d, spd: 0.92, op: 0.38, rotSpd: 0.30 }
      ];
      for (const cs of collarSpecs) {
        const cm = makeGrsCollarMat(uLocalTime, cs.col, cs.spd, cs.op);
        const mesh = new THREE.Mesh(shared.grsCollar, cm);
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.position.y = cs.y;
        mesh.scale.set(cs.r, cs.r, 1);
        grsGroup.add(mesh);
        grsCollars.push({ mesh, rotSpd: cs.rotSpd });
      }

      // ======================================================================
      // 3. NASA JUNO 3-WING SOLAR-ARRAY ORBITER & MICROWAVE RADIOMETER SWEEP
      // ======================================================================
      const junoOrbitGroup = new THREE.Group();
      junoOrbitGroup.position.set(-22, 29, -68);
      group.add(junoOrbitGroup);

      const junoBody = new THREE.Group();
      junoBody.rotation.x = 0.24;
      junoOrbitGroup.add(junoBody);

      const junoGoldM = sciFiMat(0xe8b443, { roughness: 0.20, metalness: 0.90, env: 1, rimColor: 0xfff0b0, rimStrength: 0.45 });
      const junoSolarM = sciFiMat(0x18346e, { roughness: 0.16, metalness: 0.65, env: 1, rimColor: 0x66c8ff, rimStrength: 0.52 });
      const junoWhiteM = sciFiMat(0xf0f4fa, { roughness: 0.28, metalness: 0.32, env: 0.8 });
      const junoDarkM = sciFiMat(0x232d45, { roughness: 0.40, metalness: 0.72 });

      // Hexagonal titanium-gold radiation vault bus + parabolic HGA dish
      addPart(junoBody, shared.hexBus, junoGoldM, [0, 0, 0], { scale: [1.35, 1.05, 1.35] });
      addPart(junoBody, shared.dishCap, junoWhiteM, [0, 0.58, 0], { scale: [1.28, 0.55, 1.28], rot: [Math.PI, 0, 0] });
      addPart(junoBody, GEO.cyl, junoDarkM, [0, 0.88, 0], { scale: [0.07, 0.72, 0.07] });
      addPart(junoBody, GEO.sphereLo, junoGoldM, [0, 1.25, 0], { scale: 0.15 });

      // 3 iconic 120°-spaced giant photovoltaic wings (with magnetometer tip on wing 0)
      for (let w = 0; w < 3; w++) {
        const wa = (w / 3) * Math.PI * 2;
        const wing = new THREE.Group();
        wing.rotation.y = wa;
        // Inner yoke hinge
        addPart(wing, GEO.box, junoGoldM, [1.55, 0, 0], { scale: [0.75, 0.12, 0.42] });
        // 3 articulated solar panel segments per wing
        for (let seg = 0; seg < 3; seg++) {
          const sx = 2.95 + seg * 2.25;
          addPart(wing, GEO.box, junoSolarM, [sx, 0, 0], { scale: [2.05, 0.08, 1.48] });
          addPart(wing, GEO.box, junoGoldM, [sx - 1.08, 0, 0], { scale: [0.10, 0.12, 1.52] });
        }
        if (w === 0) {
          // Magnetometer boom extension at tip of Wing 1
          addPart(wing, GEO.cyl, junoWhiteM, [9.1, 0, 0], { scale: [0.06, 1.4, 0.06], rot: [0, 0, Math.PI * 0.5] });
          addPart(wing, GEO.octa, junoGoldM, [9.85, 0, 0], { scale: 0.18 });
        }
        junoBody.add(wing);
      }

      // Subtle downward Microwave Radiometer (MWR) scanning veil
      const junoConeMat = makeScanConeMat(uLocalTime, 0x6ef2ff, 0.24);
      const junoCone = new THREE.Mesh(shared.openCone, junoConeMat);
      junoCone.position.set(0, -13.0, 0);
      junoCone.scale.set(6.5, 25.0, 6.5);
      junoOrbitGroup.add(junoCone);

      // ======================================================================
      // 4. FLOATING AEROSTAT STABILIZER THRUSTERS & ZONAL WIND-SHEAR RIBBONS
      // ======================================================================
      const thrusterCoords = [];
      // 6 radial stabilizer thrusters under Hub (0, 14), r = 16.3
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.35;
        thrusterCoords.push([Math.cos(a) * 16.3, -1.65, 14 + Math.sin(a) * 16.3, 1.0]);
      }
      // 3 stabilizer thrusters under each of the 3 feature platforms, r = 11.3
      const feats = surface.spec?.features || [
        { x: 0, z: -36 }, { x: 32, z: -14 }, { x: -32, z: -14 }
      ];
      for (const f of feats) {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.7;
          thrusterCoords.push([f.x + Math.cos(a) * 11.3, -1.55, f.z + Math.sin(a) * 11.3, 0.84]);
        }
      }

      const podMat = helpers.rockInstancedMat(0x2b3652, { fog: { color: fogCol, near: fogNear, far: fogFar } });
      const podInst = new THREE.InstancedMesh(GEO.cyl, podMat, thrusterCoords.length);
      const plumeMat = makeScanConeMat(uLocalTime, 0xffaa44, 0.56);
      const plumeMeshes = [];

      for (let i = 0; i < thrusterCoords.length; i++) {
        const [tx, ty, tz, sc] = thrusterCoords[i];
        _vPos.set(tx, ty, tz);
        _e.set(0, 0, 0);
        _q.setFromEuler(_e);
        _vScale.set(0.68 * sc, 1.45 * sc, 0.68 * sc);
        _m4.compose(_vPos, _q, _vScale);
        podInst.setMatrixAt(i, _m4);

        const plume = new THREE.Mesh(shared.openCone, plumeMat);
        plume.position.set(tx, ty - 2.35 * sc, tz);
        plume.rotation.x = Math.PI;
        plume.scale.set(0.85 * sc, 3.6 * sc, 0.85 * sc);
        group.add(plume);
        plumeMeshes.push({ mesh: plume, baseY: ty - 2.35 * sc, sc, ph: i * 1.13 });
      }
      podInst.instanceMatrix.needsUpdate = true;
      group.add(podInst);

      // Zonal Jet-Stream Wind-Shear Ribbons whipping horizontally eastward (+x) past the decks!
      const nRibbons = isTouch ? 12 : 18;
      const windRibbons = [];
      const ribbonColors = [0xffc06a, 0xfff0d2, 0xff9a4e, 0x9ef4ff];
      for (let i = 0; i < nRibbons; i++) {
        const isHigh = i % 3 === 0;
        const y = isHigh ? (5.2 + (i % 5) * 1.8) : (-7.5 + (i % 4) * 2.1);
        const z = -54 + (i / nRibbons) * 86 + (rng() - 0.5) * 6;
        const x0 = -58 + rng() * 116;
        const len = 18 + rng() * 18;
        const wid = 0.42 + rng() * 0.45;
        const spd = 0.75 + rng() * 0.65;
        const rMat = makeWindRibbonMat(
          uLocalTime,
          ribbonColors[i % ribbonColors.length],
          spd,
          rng() * 6.28,
          isHigh ? 0.34 : 0.42
        );
        const rMesh = new THREE.Mesh(shared.windRibbon, rMat);
        rMesh.position.set(x0, y, z);
        rMesh.scale.set(len, wid, 1.0);
        rMesh.rotation.x = (rng() - 0.5) * 0.5;
        group.add(rMesh);
        windRibbons.push({
          mesh: rMesh,
          x: x0,
          baseY: y,
          z,
          drift: 13.5 + rng() * 11.0,
          ph: rng() * 6.28
        });
      }

      // ======================================================================
      // 5. GALILEAN MOONS SKY PARADE (Io, Europa, Ganymede Gliding Overhead!)
      // ======================================================================
      const moonSunDir = new THREE.Vector3(0.45, 0.52, 0.72).normalize();
      if (surface.sunDir) moonSunDir.copy(surface.sunDir);
      const moons = [];
      const moonDefs = [
        { kind: 'io',       r: 7.4, rim: 0xffd566, dist: 175, el: 0.44, az0: -0.68, spd: 0.011, spin: 0.09 },
        { kind: 'europa',   r: 6.2, rim: 0xbceeff, dist: 186, el: 0.52, az0:  0.14, spd: 0.0085, spin: 0.06 },
        { kind: 'ganymede', r: 8.6, rim: 0xd6e6ff, dist: 198, el: 0.60, az0:  0.76, spd: 0.0062, spin: 0.045 }
      ];
      for (const md of moonDefs) {
        const tex = makeMoonTex(makeCanvasTex, md.kind);
        const mat = makeMoonMat(tex, md.rim, moonSunDir);
        const mGroup = new THREE.Group();
        const globe = new THREE.Mesh(GEO.sphereHi, mat);
        globe.scale.setScalar(md.r);
        mGroup.add(globe);
        // Soft luminous atmospheric/sodium halo ring for crisp legibility in Jupiter's banded sky
        const haloMat = new THREE.MeshBasicMaterial({
          color: md.rim,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false
        });
        const halo = new THREE.Mesh(GEO.sphere, haloMat);
        halo.scale.setScalar(md.r * 1.18);
        mGroup.add(halo);
        group.add(mGroup);
        moons.push({ group: mGroup, globe, def: md, az: md.az0 });
      }

      // ======================================================================
      // 6. INTERACTABLE #1: GALILEO ATMOSPHERIC DROP-PROBE LAUNCHER (11, 7, 0)
      // ======================================================================
      const steelM = sciFiMat(0xd6e3f5, { roughness: 0.22, metalness: 0.78, env: 1 });
      const darkM = sciFiMat(0x232d47, { roughness: 0.38, metalness: 0.72 });
      const goldM = sciFiMat(0xf0b840, { roughness: 0.18, metalness: 0.90, env: 1, rimColor: 0xffeaa2, rimStrength: 0.42 });
      const brassM = sciFiMat(0xd4973c, { roughness: 0.22, metalness: 0.88, env: 1, rimColor: 0xffdf99, rimStrength: 0.38 });
      const hazardM = sciFiMat(0xf28b2c, { roughness: 0.32, metalness: 0.28, emissive: 0xff7718, emissiveIntensity: 0.18 });
      const cyanGlowM = new THREE.MeshBasicMaterial({ color: 0x62f5ff, transparent: true, opacity: 0.9 });

      const galileoState = {
        phase: 'idle', // 'idle' | 'deploy' | 'descend' | 'winch'
        timer: 0,
        nextPingT: 0,
        pingStep: 0,
        probeY: 2.55,
        dropX: 6.35, // local radial outward along gantry arm => world (17.35, y, 5.2) cleanly past hub rim!
        dropZ: 0,
        boomTipY: 4.55,
        armYaw: 0.28 // angles gantry slightly north-east past hub rim while 4.8m clear of NE bridge!
      };

      const galileoItem = helpers.addInteractable({
        id: 'galileo_probe',
        label: 'Launch Galileo Probe',
        badge: '🪂 Launch Galileo Probe',
        x: 11,
        z: 7,
        y: 0,
        color: 0xffb347,
        radius: 7.4,
        autoRadius: 3.0,
        cooldown: 13.0,
        badgeY: 4.3,
        onTrigger({ firstTime }) {
          galileoState.phase = 'deploy';
          galileoState.timer = 0;
          galileoState.nextPingT = 1.6;
          galileoState.pingStep = 0;
          const aud = helpers.audio;
          aud?.slingshot?.();
          aud?.pop?.();
          if (firstTime) {
            helpers.awardCrystals(6);
            aud?.crystal?.(true);
            helpers.showBanner(
              '<b>🪂 Galileo Entry Probe Deployed!</b> Depth 150 km · 22 bar · 153 °C · 640 km/h zonal jet! <b>+6 ◆</b>',
              4.4
            );
          } else {
            helpers.showBanner(
              '<b>🪂 Galileo Drop-Probe Telemetry!</b> Depth 150 km · 22 bar · 153 °C · 640 km/h zonal jet!',
              3.8
            );
          }
          if (surface.fx) {
            const ca = Math.cos(galileoState.armYaw), sa = Math.sin(galileoState.armYaw);
            _fxPos.set(11 + ca * galileoState.dropX, 3.2, 7 - sa * galileoState.dropX);
            surface.fx.burst(_fxPos, BURST_CHUTE);
          }
        }
      });

      const gRoot = galileoItem.root;
      // Deck pedestal & telemetry console
      addPart(gRoot, shared.hexBus, darkM, [0, 0.24, 0], { scale: [1.55, 0.48, 1.55] });
      addPart(gRoot, GEO.torusThin, hazardM, [0, 0.49, 0], { scale: 1.48, rot: [Math.PI * 0.5, 0, 0] });
      addPart(gRoot, GEO.box, steelM, [-0.55, 1.15, 0.65], { scale: [0.95, 1.15, 0.52], rot: [0, 0.55, 0] });
      const screenTex = makeTelemetryScreenTex(makeCanvasTex);
      const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
      addPart(gRoot, new THREE.PlaneGeometry(0.76, 0.38), screenMat, [-0.36, 1.38, 0.90], { rot: [-0.24, 0.55, 0] });

      // Cantilevered Gantry Crane Arm reaching past hub rim over the open cloud sea
      const gantryArm = new THREE.Group();
      gantryArm.rotation.y = galileoState.armYaw;
      gRoot.add(gantryArm);

      // Twin angled A-frame masts + horizontal boom + diagonal tension brace
      addPart(gantryArm, GEO.cyl, darkM, [0.35, 2.25, -0.52], { scale: [0.16, 4.5, 0.16], rot: [0.12, 0, -0.06] });
      addPart(gantryArm, GEO.cyl, darkM, [0.35, 2.25,  0.52], { scale: [0.16, 4.5, 0.16], rot: [-0.12, 0, -0.06] });
      addPart(gantryArm, GEO.box, steelM, [3.25, 4.55, 0], { scale: [6.8, 0.28, 0.42] });
      addPart(gantryArm, GEO.box, hazardM, [6.35, 4.55, 0], { scale: [0.68, 0.36, 0.54] });
      // Diagonal structural truss strut
      const braceMesh = new THREE.Mesh(GEO.cyl, goldM);
      orientCylinder(braceMesh, 0.45, 1.65, 0, 4.65, 4.45, 0, 0.085);
      gantryArm.add(braceMesh);
      // Telemetry receiver dish mounted on gantry mast
      addPart(gantryArm, shared.dishCap, steelM, [1.45, 4.92, 0], { scale: [0.58, 0.28, 0.58], rot: [0, 0, -0.55] });
      const gantryBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
      addPart(gantryArm, GEO.sphereLo, gantryBeaconMat, [6.35, 4.88, 0], { scale: 0.16 });

      // Steel winch cable connecting boom tip down to probe (dynamically scaled during drop/winch)
      const winchCable = new THREE.Mesh(GEO.cyl, steelM);
      gantryArm.add(winchCable);

      // Galileo Entry Probe Assembly (suspended at x = galileoState.dropX)
      const probeGroup = new THREE.Group();
      probeGroup.position.set(galileoState.dropX, galileoState.probeY, 0);
      gantryArm.add(probeGroup);

      // Conical silver-titanium & gold-foil descent module + carbon heatshield nose
      addPart(probeGroup, GEO.cone, darkM, [0, -0.42, 0], { scale: [0.68, 0.44, 0.68], rot: [Math.PI, 0, 0] });
      addPart(probeGroup, GEO.cyl, goldM, [0, -0.02, 0], { scale: [0.66, 0.42, 0.66] });
      addPart(probeGroup, GEO.cone, steelM, [0, 0.38, 0], { scale: [0.64, 0.38, 0.64] });
      addPart(probeGroup, GEO.torusThin, steelM, [0, -0.18, 0], { scale: 0.72, rot: [Math.PI * 0.5, 0, 0] });
      const probeBeaconMat = new THREE.MeshBasicMaterial({ color: 0x55f4ff });
      addPart(probeGroup, GEO.sphereLo, probeBeaconMat, [0, 0.64, 0], { scale: 0.13 });
      // Tiny folded drogue canister collar
      addPart(probeGroup, GEO.cyl, hazardM, [0, 0.54, 0], { scale: [0.22, 0.16, 0.22] });

      // Orange-and-white striped main parachute canopy + 8 suspension shroud lines
      const chuteGroup = new THREE.Group();
      chuteGroup.position.set(0, 0.62, 0);
      chuteGroup.scale.set(0.14, 0.12, 0.14);
      probeGroup.add(chuteGroup);

      const chuteTex = makeGalileoChuteTex(makeCanvasTex);
      const chuteMat = new THREE.MeshBasicMaterial({ map: chuteTex, side: THREE.DoubleSide });
      const chuteCanopy = new THREE.Mesh(shared.chuteCanopy, chuteMat);
      chuteCanopy.position.y = 1.95;
      chuteGroup.add(chuteCanopy);

      const shroudMat = new THREE.MeshBasicMaterial({ color: 0xf5e8d6 });
      for (let s = 0; s < 8; s++) {
        const sa = (s / 8) * Math.PI * 2;
        const cord = new THREE.Mesh(GEO.cyl, shroudMat);
        orientCylinder(cord, Math.cos(sa) * 0.18, 0, Math.sin(sa) * 0.18, Math.cos(sa) * 1.48, 2.02, Math.sin(sa) * 1.48, 0.016);
        chuteGroup.add(cord);
      }

      // 3 reusable rising cyan Doppler telemetry pulse rings emitted upward from the descending probe
      const teleRings = [];
      for (let i = 0; i < 3; i++) {
        const tm = new THREE.MeshBasicMaterial({
          color: 0x5ef6ff,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(GEO.torusThin, tm);
        ring.rotation.x = Math.PI * 0.5;
        ring.visible = false;
        gantryArm.add(ring);
        teleRings.push({ mesh: ring, mat: tm, active: false, t: 0, startY: 0 });
      }

      // ======================================================================
      // 7. INTERACTABLE #2: JOVIAN SUPER-BOLT LIGHTNING HARVESTER (-4.8, 1.4, 0)
      //    (Placed on forward-west Hub rim: 6.3m clear of _worldStation at -8.5, 6.5!)
      // ======================================================================
      const harvX = -4.8, harvZ = 1.4;
      const harvState = {
        phase: 'idle', // 'idle' | 'charge' | 'strike' | 'cool'
        timer: 0,
        strikeSeed: 1,
        shockT: 0
      };

      const harvItem = helpers.addInteractable({
        id: 'lightning_harvester',
        label: 'Harvest Jovian Super-Bolt',
        badge: '⚡ Harvest Super-Bolt',
        x: harvX,
        z: harvZ,
        y: 0,
        color: 0x55f4ff,
        radius: 7.4,
        autoRadius: 3.0,
        cooldown: 9.0,
        badgeY: 4.5,
        onTrigger({ firstTime }) {
          harvState.phase = 'charge';
          harvState.timer = 0;
          harvState.strikeSeed += 7.3;
          const aud = helpers.audio;
          aud?.tone?.(220, { type: 'sawtooth', dur: 0.46, vol: 0.09, slide: 880, lp: 2400 });
          if (firstTime) {
            helpers.awardCrystals(6);
            aud?.crystal?.(true);
            helpers.showBanner(
              '<b>⚡ Jovian Super-Bolt Captured!</b> Juno discovered shallow ammonia-water "mushball" lightning storms 60 km below cloud tops! <b>+6 ◆</b>',
              4.6
            );
          } else {
            helpers.showBanner(
              '<b>⚡ Ammonia-Mushball Super-Bolt!</b> 10× brighter than Earth lightning crackling 60 km below the cloud tops!',
              3.8
            );
          }
        }
      });

      const hRoot = harvItem.root;
      // Heavy octagonal bronze-titanium capacitor deck plinth
      addPart(hRoot, shared.hexBus, darkM, [0, 0.25, 0], { scale: [1.75, 0.50, 1.75] });
      addPart(hRoot, GEO.torusThin, brassM, [0, 0.52, 0], { scale: 1.56, rot: [Math.PI * 0.5, 0, 0] });

      const glassTubeM = new THREE.MeshBasicMaterial({
        color: 0x7ef6ff,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const coilMat = new THREE.MeshBasicMaterial({ color: 0x58eaff, transparent: true, opacity: 0.72 });
      const coronaMat = new THREE.MeshBasicMaterial({
        color: 0x9cf8ff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      // Twin brass-and-glass Tesla plasma collector spires
      const harvCoils = [];
      const harvCoronas = [];
      for (const sx of [-1.05, 1.05]) {
        addPart(hRoot, GEO.cyl, brassM, [sx, 0.72, 0], { scale: [0.36, 0.55, 0.36] });
        addPart(hRoot, GEO.cyl, darkM, [sx, 2.2, 0], { scale: [0.11, 2.75, 0.11] });
        addPart(hRoot, GEO.cyl, glassTubeM, [sx, 2.2, 0], { scale: [0.28, 2.45, 0.28] });
        for (let k = 0; k < 4; k++) {
          const cRing = addPart(hRoot, GEO.torusThin, coilMat, [sx, 1.35 + k * 0.56, 0], {
            scale: 0.42 - k * 0.035,
            rot: [Math.PI * 0.5, 0, 0]
          });
          harvCoils.push(cRing);
        }
        addPart(hRoot, GEO.sphere, brassM, [sx, 3.85, 0], { scale: 0.34 });
        const halo = addPart(hRoot, GEO.sphere, coronaMat, [sx, 3.85, 0], { scale: 0.56 });
        harvCoronas.push(halo);
      }

      // Central ammonia-mushball storm chamber glass sphere + orbiting hailstone beads
      addPart(hRoot, GEO.cyl, brassM, [0, 0.75, 0], { scale: [0.34, 0.5, 0.34] });
      addPart(hRoot, GEO.sphere, glassTubeM, [0, 1.55, 0], { scale: 0.62 });
      const mushOrbit = new THREE.Group();
      mushOrbit.position.set(0, 1.55, 0);
      hRoot.add(mushOrbit);
      const mushHailM = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(mushOrbit, GEO.octa, mushHailM, [Math.cos(a) * 0.36, Math.sin(i * 1.9) * 0.22, Math.sin(a) * 0.36], { scale: 0.085 });
      }

      // Hero Super-Bolt jagged electric-cyan lightning arcs (main bolt + 2 forks + twin-coil bridge)
      const heroBoltMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const heroForkMat = new THREE.MeshBasicMaterial({
        color: 0x5cf2ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const heroMainSegs = [];
      for (let i = 0; i < 10; i++) {
        const s = new THREE.Mesh(GEO.cyl, heroBoltMat);
        s.visible = false;
        hRoot.add(s);
        heroMainSegs.push(s);
      }
      const heroForkA = [];
      const heroForkB = [];
      const heroBridgeSegs = [];
      for (let i = 0; i < 4; i++) {
        const sa = new THREE.Mesh(GEO.cyl, heroForkMat);
        const sb = new THREE.Mesh(GEO.cyl, heroForkMat);
        const sc = new THREE.Mesh(GEO.cyl, heroForkMat);
        sa.visible = sb.visible = sc.visible = false;
        hRoot.add(sa, sb, sc);
        heroForkA.push(sa);
        heroForkB.push(sb);
        heroBridgeSegs.push(sc);
      }

      // Expanding deck-level electric shockwave ring
      const shockMat = new THREE.MeshBasicMaterial({
        color: 0x62f5ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const shockMesh = new THREE.Mesh(shared.shockRing, shockMat);
      shockMesh.rotation.x = -Math.PI * 0.5;
      shockMesh.position.y = 0.22;
      shockMesh.visible = false;
      hRoot.add(shockMesh);

      // ======================================================================
      // 8. INTERACTABLE #3: JUNO MICROWAVE RADIOMETER SOUNDER (5.8, -43.2, 0)
      //    (Walkable northern rim of Great Red Spot Overlook platform!)
      // ======================================================================
      const mwrState = { active: false, timer: 0 };
      const mwrItem = helpers.addInteractable({
        id: 'juno_mwr_sounder',
        label: 'Sound Great Red Spot',
        badge: '🛰 Juno Deep Sounder',
        x: 5.8,
        z: -43.2,
        y: 0,
        color: 0xff9a52,
        radius: 7.4,
        autoRadius: 3.0,
        cooldown: 10.0,
        badgeY: 4.1,
        onTrigger({ firstTime }) {
          mwrState.active = true;
          mwrState.timer = 0;
          const aud = helpers.audio;
          aud?.dscanPing?.();
          aud?.tone?.(330, { type: 'triangle', dur: 0.75, vol: 0.11, slide: 148, lp: 1800, echo: true });
          if (firstTime) {
            helpers.awardCrystals(6);
            aud?.crystal?.(true);
            helpers.showBanner(
              '<b>🛰 Juno Microwave Radiometer!</b> Great Red Spot roots plunge 350–500 km deep — hotter at its base, roaring at 430 km/h! <b>+6 ◆</b>',
              4.6
            );
          } else {
            helpers.showBanner(
              '<b>🛰 MWR Deep Sounding Active!</b> Thermal roots traced 500 km beneath the crimson anticyclone!',
              3.8
            );
          }
          if (surface.fx) {
            _fxPos.set(5.8, 1.8, -43.2);
            surface.fx.burst(_fxPos, BURST_MWR);
          }
        }
      });

      const mRoot = mwrItem.root;
      addPart(mRoot, shared.hexBus, darkM, [0, 0.38, 0], { scale: [1.15, 0.76, 1.15] });
      addPart(mRoot, shared.hexBus, goldM, [0, 0.92, 0], { scale: [0.88, 0.34, 0.88] });
      // Multi-frequency waveguide patch panel tilted down toward the Great Red Spot eye
      const mwrPanel = new THREE.Group();
      mwrPanel.position.set(0, 1.68, -0.25);
      mwrPanel.rotation.set(0.68, 0.32, 0);
      mRoot.add(mwrPanel);
      addPart(mwrPanel, GEO.box, darkM, [0, 0, 0], { scale: [1.75, 0.16, 1.12] });
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -1; iz <= 1; iz += 2) {
          addPart(mwrPanel, GEO.box, brassM, [ix * 0.52, 0.10, iz * 0.28], { scale: [0.38, 0.08, 0.36] });
        }
      }
      const mwrGimbal = addPart(mRoot, GEO.torusThin, cyanGlowM, [0, 1.72, -0.25], { scale: 1.24, rot: [0.68, 0.32, 0] });

      // 4 expanding downward microwave sounding rings plunging straight toward the Great Red Spot
      const mwrWaves = [];
      for (let i = 0; i < 4; i++) {
        const wm = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x62f5ff : 0xffb347,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const wMesh = new THREE.Mesh(GEO.torusThin, wm);
        wMesh.rotation.x = Math.PI * 0.5;
        wMesh.visible = false;
        mRoot.add(wMesh);
        mwrWaves.push({ mesh: wMesh, mat: wm });
      }

      // Ambient distant thunderhead storm flash scheduler
      const stormTimer = {
        cd: 2.2,
        flashT: 0,
        dur: 0.42,
        siteIdx: 0,
        seed: 1
      };

      // Initial winch cable placement
      orientCylinder(winchCable, galileoState.dropX, galileoState.boomTipY, 0, galileoState.dropX, galileoState.probeY + 0.55, 0, 0.025);

      return {
        uLocalTime,
        uCloudBoltPos,
        uCloudBoltFlash,
        stormFlashSites,
        stormTimer,
        horizonBoltSegs,
        horizonBoltMat,
        horizonCoreGlow,
        horizonCoreMat,
        grsCollars,
        uGrsProbePulse,
        uGrsProbeRing,
        junoOrbitGroup,
        junoBody,
        plumeMeshes,
        windRibbons,
        moons,
        moonSunDir,
        galileoState,
        probeGroup,
        chuteGroup,
        winchCable,
        gantryBeaconMat,
        probeBeaconMat,
        teleRings,
        harvState,
        harvCoils,
        harvCoronas,
        coilMat,
        coronaMat,
        mushOrbit,
        heroMainSegs,
        heroForkA,
        heroForkB,
        heroBridgeSegs,
        heroBoltMat,
        heroForkMat,
        shockMesh,
        shockMat,
        mwrState,
        mwrGimbal,
        mwrWaves,
        BURST_CHUTE,
        BURST_BOLT
      };
    },

    update(dt, t, { surface, state, helpers }) {
      if (!state) return;
      const d = Math.min(dt, 0.08);
      const reduced = helpers.isReducedMotion();
      const motionK = reduced ? 0.22 : 1.0;

      state.uLocalTime.value += d * (reduced ? 0.35 : 1.0);
      const lt = state.uLocalTime.value;

      // 1. Great Red Spot counter-rotating 3D storm-wall collars
      for (let i = 0; i < state.grsCollars.length; i++) {
        const c = state.grsCollars[i];
        c.mesh.rotation.z = lt * c.rotSpd;
      }

      // 2. NASA Juno 3-wing orbiter sweeping slowly above the northern storm horizon + authentic spin!
      const jAng = t * 0.032 * motionK;
      state.junoOrbitGroup.position.set(
        Math.sin(jAng) * 44,
        29.5 + Math.cos(jAng * 2.0) * 2.4,
        -68 + Math.cos(jAng) * 14
      );
      state.junoOrbitGroup.rotation.y = -Math.sin(jAng) * 0.35;
      state.junoBody.rotation.y += d * 0.72 * motionK;

      // 3. Aerostat stabilizer thruster hover-plume pulse
      for (let i = 0; i < state.plumeMeshes.length; i++) {
        const pm = state.plumeMeshes[i];
        const flick = 0.88 + 0.14 * Math.sin(t * 9.5 * motionK + pm.ph);
        pm.mesh.scale.set(0.84 * pm.sc, 3.55 * pm.sc * flick, 0.84 * pm.sc);
      }

      // 4. Zonal jet-stream wind-shear ribbons whipping eastward (+x) past the decks
      for (let i = 0; i < state.windRibbons.length; i++) {
        const wr = state.windRibbons[i];
        wr.x += wr.drift * d * motionK;
        if (wr.x > 68) wr.x = -68;
        wr.mesh.position.x = wr.x;
        wr.mesh.position.y = wr.baseY + Math.sin(t * 1.4 * motionK + wr.ph) * 0.35;
      }

      // 5. Galilean Moons Sky Parade slowly gliding across Jupiter's upper banded sky
      if (surface.sunDir) state.moonSunDir.copy(surface.sunDir);
      for (let i = 0; i < state.moons.length; i++) {
        const m = state.moons[i];
        m.az += d * m.def.spd * motionK;
        if (m.az > 1.38) m.az = -1.38;
        const cosE = Math.cos(m.def.el);
        m.group.position.set(
          Math.sin(m.az) * cosE * m.def.dist,
          Math.sin(m.def.el) * m.def.dist,
          -Math.cos(m.az) * cosE * m.def.dist
        );
        m.globe.rotation.y += d * m.def.spin * motionK;
      }

      // 6. Periodic Ambient Thunderhead Internal Jovian Super-Bolts (respects reduced motion)
      const st = state.stormTimer;
      let ambientFlash = 0;
      if (reduced) {
        // Gentle slow breathing storm-cloud glow with zero strobe
        const site = state.stormFlashSites[0];
        if (site) {
          state.uCloudBoltPos.set(site.x, site.y, site.z);
          ambientFlash = 0.12 + 0.14 * (0.5 + 0.5 * Math.sin(t * 0.9));
        }
        state.horizonCoreGlow.visible = false;
        for (let i = 0; i < state.horizonBoltSegs.length; i++) state.horizonBoltSegs[i].visible = false;
      } else {
        st.cd -= d;
        if (st.cd <= 0) {
          st.cd = 3.2 + hash1(t * 11.3 + st.seed) * 3.8;
          st.flashT = 0.44;
          st.dur = 0.44;
          st.siteIdx = (st.siteIdx + 1) % state.stormFlashSites.length;
          st.seed += 5.7;
          const site = state.stormFlashSites[st.siteIdx];
          if (site) {
            state.uCloudBoltPos.set(site.x, site.y, site.z);
            state.horizonCoreGlow.position.set(site.x, site.y + 2.0, site.z);
            updateJaggedBolt(
              state.horizonBoltSegs,
              site.x, site.topY, site.z,
              site.x + (hash1(st.seed) - 0.5) * 9, site.botY, site.z + (hash1(st.seed + 3) - 0.5) * 9,
              4.2, st.seed, 0.34
            );
          }
        }
        if (st.flashT > 0) {
          st.flashT = Math.max(0, st.flashT - d);
          const u = st.flashT / st.dur;
          // Double-pulse Jovian super-bolt envelope
          const flick = u > 0.72 ? 1.0 : (u > 0.42 && u < 0.62 ? 0.85 : u * 0.6);
          ambientFlash = flick * 0.95;
          state.horizonBoltMat.opacity = flick * 0.92;
          state.horizonCoreMat.opacity = flick * 0.42;
          state.horizonCoreGlow.visible = flick > 0.04;
          for (let i = 0; i < state.horizonBoltSegs.length; i++) {
            state.horizonBoltSegs[i].visible = flick > 0.06;
          }
        } else {
          state.horizonCoreGlow.visible = false;
          for (let i = 0; i < state.horizonBoltSegs.length; i++) state.horizonBoltSegs[i].visible = false;
        }
      }

      // 7. INTERACTABLE #1: Galileo Atmospheric Drop-Probe Launcher State Machine
      const gs = state.galileoState;
      const swayK = reduced ? 0.25 : 1.0;
      if (gs.phase === 'idle') {
        gs.probeY = 2.55 + Math.sin(t * 1.9) * 0.08 * swayK;
        state.probeGroup.position.set(gs.dropX, gs.probeY, 0);
        state.probeGroup.rotation.set(Math.sin(t * 1.3) * 0.05 * swayK, t * 0.35 * swayK, Math.cos(t * 1.1) * 0.05 * swayK);
        state.chuteGroup.scale.set(0.14, 0.12, 0.14);
        orientCylinder(state.winchCable, gs.dropX, gs.boomTipY, 0, gs.dropX, gs.probeY + 0.58, 0, 0.024);
        state.gantryBeaconMat.color.setHex(0xffb84d);
      } else {
        gs.timer += d;
        if (gs.phase === 'deploy') {
          const u = Math.min(1, gs.timer / 1.4);
          const ease = 1 - Math.pow(1 - u, 3);
          gs.probeY = 2.55 - ease * 1.35;
          const cSc = 0.14 + ease * 0.86;
          state.chuteGroup.scale.set(cSc, 0.12 + ease * 0.88, cSc);
          state.probeGroup.position.set(gs.dropX + Math.sin(gs.timer * 3.4) * 0.25 * swayK, gs.probeY, 0);
          state.probeGroup.rotation.set(0, gs.timer * 0.8 * swayK, Math.sin(gs.timer * 3.0) * 0.16 * swayK);
          state.winchCable.visible = false;
          state.gantryBeaconMat.color.setHex(0x62f5ff);
          if (gs.timer >= 1.4) {
            gs.phase = 'descend';
            gs.timer = 0;
            gs.nextPingT = 0.2;
          }
        } else if (gs.phase === 'descend') {
          const dur = 7.4;
          const u = Math.min(1, gs.timer / dur);
          gs.probeY = 1.2 - u * 14.8; // Descends smoothly into the y = -14 cloud sea!
          // Gently pushed eastward by Jupiter's 640 km/h zonal jet while swinging beneath canopy
          const jetDrift = Math.sin(u * Math.PI) * 1.4 * swayK;
          state.probeGroup.position.set(
            gs.dropX + jetDrift + Math.sin(gs.timer * 2.4) * 0.28 * swayK,
            gs.probeY,
            Math.cos(gs.timer * 1.9) * 0.22 * swayK
          );
          state.probeGroup.rotation.set(
            Math.cos(gs.timer * 1.8) * 0.11 * swayK,
            gs.timer * 0.7 * swayK,
            -0.14 * swayK + Math.sin(gs.timer * 2.4) * 0.14 * swayK
          );
          state.chuteGroup.scale.set(1.0, 1.0, 1.0);
          state.winchCable.visible = false;

          // Emit rising glowing cyan Doppler telemetry rings every ~1.0s
          if (gs.timer >= gs.nextPingT && gs.pingStep < 6) {
            gs.nextPingT += 1.05;
            const ring = state.teleRings[gs.pingStep % state.teleRings.length];
            ring.active = true;
            ring.t = 0;
            ring.startY = gs.probeY + 0.8;
            ring.mesh.position.set(state.probeGroup.position.x, ring.startY, state.probeGroup.position.z);
            ring.mesh.visible = true;
            playProbePing(helpers.audio, gs.pingStep);
            gs.pingStep++;
          }
          if (gs.timer >= dur) {
            gs.phase = 'winch';
            gs.timer = 0;
            // Final telemetry cutout burst in the cloud sea!
            if (surface.fx) {
              const ca = Math.cos(gs.armYaw), sa = Math.sin(gs.armYaw);
              const px = state.probeGroup.position.x, pz = state.probeGroup.position.z;
              _fxPos.set(11 + ca * px + sa * pz, -12.6, 7 - sa * px + ca * pz);
              surface.fx.burst(_fxPos, state.BURST_CHUTE);
            }
          }
        } else if (gs.phase === 'winch') {
          const dur = 3.2;
          const u = Math.min(1, gs.timer / dur);
          const smooth = u * u * (3 - 2 * u);
          gs.probeY = -13.6 + smooth * 16.15;
          const cSc = Math.max(0.14, 1.0 - smooth * 2.2);
          state.chuteGroup.scale.set(cSc, Math.max(0.12, cSc), cSc);
          state.probeGroup.position.set(gs.dropX, gs.probeY, 0);
          state.probeGroup.rotation.set(0, 0, 0);
          orientCylinder(state.winchCable, gs.dropX, gs.boomTipY, 0, gs.dropX, gs.probeY + 0.58, 0, 0.024);
          state.gantryBeaconMat.color.setHex(0xffb84d);
          if (gs.timer >= dur) {
            gs.phase = 'idle';
            gs.timer = 0;
          }
        }
      }

      // Animate rising Galileo Doppler telemetry rings
      for (let i = 0; i < state.teleRings.length; i++) {
        const tr = state.teleRings[i];
        if (!tr.active) continue;
        tr.t += d;
        const u = tr.t / 1.55;
        if (u >= 1) {
          tr.active = false;
          tr.mesh.visible = false;
        } else {
          tr.mesh.position.y = tr.startY + u * 13.5;
          tr.mesh.scale.setScalar(0.65 + u * 3.1);
          tr.mat.opacity = (1 - u) * 0.85;
        }
      }

      // 8. INTERACTABLE #2: Jovian Super-Bolt Lightning Harvester State Machine
      const hs = state.harvState;
      state.mushOrbit.rotation.y += d * (hs.phase === 'strike' ? 7.5 : hs.phase === 'charge' ? 4.2 : 1.1) * motionK;
      let heroFlash = 0;
      if (hs.phase === 'idle') {
        const idleP = 0.5 + 0.5 * Math.sin(t * 3.2);
        state.coronaMat.opacity = 0.28 + idleP * 0.22;
        state.coilMat.opacity = 0.52 + idleP * 0.24;
        for (let i = 0; i < state.harvCoronas.length; i++) {
          state.harvCoronas[i].scale.setScalar(0.50 + idleP * 0.12);
        }
      } else {
        hs.timer += d;
        if (hs.phase === 'charge') {
          const u = Math.min(1, hs.timer / 0.45);
          state.coronaMat.opacity = 0.45 + u * 0.55;
          state.coilMat.opacity = 0.72 + u * 0.28;
          for (let i = 0; i < state.harvCoronas.length; i++) {
            state.harvCoronas[i].scale.setScalar(0.58 + u * 0.42);
          }
          if (hs.timer >= 0.45) {
            hs.phase = 'strike';
            hs.timer = 0;
            hs.shockT = 0;
            playSuperBoltThunder(helpers.audio, reduced);
            if (!reduced && surface.flashT !== undefined) {
              surface.flashT = Math.max(surface.flashT || 0, 0.34);
            }
            if (surface.fx) {
              _fxPos.set(-4.8, 3.85, 1.4);
              surface.fx.burst(_fxPos, state.BURST_BOLT);
            }
            // Initial jagged super-bolt geometry snap with seamlessly joined forks
            updateJaggedBolt(state.heroMainSegs, -16, 26, -18, -1.05, 3.85, 0, 2.3, hs.strikeSeed, 0.19, _vForkA, _vForkB);
            updateJaggedBolt(state.heroForkA, _vForkA.x, _vForkA.y, _vForkA.z, 1.05, 3.85, 0, 1.25, hs.strikeSeed + 3.1, 0.13);
            updateJaggedBolt(state.heroForkB, _vForkB.x, _vForkB.y, _vForkB.z, -4.5, 10.5, -5.2, 1.6, hs.strikeSeed + 7.9, 0.10);
            updateJaggedBolt(state.heroBridgeSegs, -1.05, 3.85, 0, 1.05, 3.85, 0, 0.42, hs.strikeSeed + 12.4, 0.09);
            state.shockMesh.visible = true;
          }
        } else if (hs.phase === 'strike') {
          const dur = 1.5;
          const u = Math.min(1, hs.timer / dur);
          const env = 1.0 - u;
          const flicker = reduced ? env : env * (0.65 + 0.35 * Math.sin(hs.timer * 48.0));
          heroFlash = flicker * (reduced ? 0.45 : 1.0);
          state.heroBoltMat.opacity = Math.min(1, flicker * 1.15);
          state.heroForkMat.opacity = Math.min(1, flicker * 0.92);
          state.coronaMat.opacity = 0.5 + flicker * 0.5;
          for (let i = 0; i < state.harvCoronas.length; i++) {
            state.harvCoronas[i].scale.setScalar(0.65 + flicker * 0.55);
          }

          // Re-crackle bolt forks ~8x/sec (or static crisp bolt under reduced motion)
          if (!reduced) {
            const stepSeed = hs.strikeSeed + Math.floor(hs.timer * 8.5) * 4.1;
            updateJaggedBolt(state.heroMainSegs, -16, 26, -18, -1.05, 3.85, 0, 2.2, stepSeed, 0.18, _vForkA, _vForkB);
            updateJaggedBolt(state.heroForkA, _vForkA.x, _vForkA.y, _vForkA.z, 1.05, 3.85, 0, 1.2, stepSeed + 3.1, 0.12);
            updateJaggedBolt(state.heroForkB, _vForkB.x, _vForkB.y, _vForkB.z, -4.5, 10.5, -5.2, 1.55, stepSeed + 7.9, 0.09);
            updateJaggedBolt(state.heroBridgeSegs, -1.05, 3.85, 0, 1.05, 3.85, 0, 0.45, stepSeed + 12.4, 0.085);
          }

          // Expanding electric shockwave ring across the plinth
          hs.shockT += d;
          const su = Math.min(1, hs.shockT / 0.85);
          state.shockMesh.scale.setScalar(1.1 + su * 5.4);
          state.shockMat.opacity = (1 - su) * 0.85;
          if (su >= 1) state.shockMesh.visible = false;

          if (hs.timer >= dur) {
            hs.phase = 'cool';
            hs.timer = 0;
            state.shockMesh.visible = false;
            for (let i = 0; i < state.heroMainSegs.length; i++) state.heroMainSegs[i].visible = false;
            for (let i = 0; i < state.heroForkA.length; i++) {
              state.heroForkA[i].visible = false;
              state.heroForkB[i].visible = false;
              state.heroBridgeSegs[i].visible = false;
            }
          }
        } else if (hs.phase === 'cool') {
          const u = Math.min(1, hs.timer / 2.2);
          state.coronaMat.opacity = 0.72 - u * 0.36;
          state.coilMat.opacity = 0.96 - u * 0.36;
          for (let i = 0; i < state.harvCoronas.length; i++) {
            state.harvCoronas[i].scale.setScalar(0.82 - u * 0.28);
          }
          if (hs.timer >= 2.2) {
            hs.phase = 'idle';
            hs.timer = 0;
          }
        }
      }

      // Sync combined thunderhead internal flash uniform (hero strike overrides position near NW wall)
      if (heroFlash > ambientFlash) {
        state.uCloudBoltPos.set(-22, 14, -22);
        state.uCloudBoltFlash.value = heroFlash;
      } else {
        state.uCloudBoltFlash.value = ambientFlash;
      }

      // 9. INTERACTABLE #3: Juno Microwave Radiometer Deep Sounder (Great Red Spot Overlook)
      const ms = state.mwrState;
      state.mwrGimbal.rotation.z = t * (ms.active ? 3.8 : 0.9) * motionK;
      if (ms.active) {
        ms.timer += d;
        const dur = 5.4;
        const u = Math.min(1, ms.timer / dur);
        // Drive the Great Red Spot shader's deep thermal sounding wave!
        state.uGrsProbePulse.value = Math.sin(u * Math.PI);
        state.uGrsProbeRing.value = (u * 1.45) % 1.0;
        for (let i = 0; i < state.mwrWaves.length; i++) {
          const w = state.mwrWaves[i];
          const wu = (ms.timer * 0.55 - i * 0.24);
          if (wu > 0 && wu < 1.0) {
            w.mesh.visible = true;
            w.mesh.position.set(-wu * 5.8, 1.35 - wu * 12.6, -0.5 - wu * 16.0);
            w.mesh.scale.setScalar(0.85 + wu * 9.5);
            w.mat.opacity = (1 - wu) * 0.78;
          } else {
            w.mesh.visible = false;
          }
        }
        if (ms.timer >= dur) {
          ms.active = false;
          state.uGrsProbePulse.value = 0;
          for (let i = 0; i < state.mwrWaves.length; i++) state.mwrWaves[i].mesh.visible = false;
        }
      } else {
        state.uGrsProbePulse.value = 0;
      }
    }
  });
})();
