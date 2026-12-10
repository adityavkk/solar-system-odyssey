// ============================================================================
// planets/saturn.js — Saturn Cloud-Deck Surface Module (Cassini Grand Finale)
// Authentic Cassini-inspired pale golden-butterscotch ammonia cloudscape,
// cast diagonal A/B/C ring-shadow bands & luminous Cassini Division sun-gap
// across the cloud sea, colossal live 6-sided North Polar Hexagon jet stream
// with deep turquoise cyclone eye beneath the west deck, curved magnetic-field
// Ring Rain filaments, backlit E-Ring ice glimmers & Shepherd Moons, plus 3
// interactive planetary science stations on walkable cloud decks (y = 0).
// ============================================================================

(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const HALF_PI = Math.PI * 0.5;

  // Deterministic pseudo-random helper fallback
  function _rng(seed, helpers) {
    if (helpers && typeof helpers.makeRng === 'function') return helpers.makeRng(seed);
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // --------------------------------------------------------------------------
  // Procedural CanvasTexture: Cassini Holographic Ring-Density Optical Profile
  // Renders D · C · B · Cassini Division · A · Encke Gap · F rings
  // --------------------------------------------------------------------------
  function _makeRingDensityTex() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 224;
    const ctx = c.getContext('2d');

    ctx.clearRect(0, 0, c.width, c.height);

    // Translucent dark indigo telemetry frame
    ctx.fillStyle = 'rgba(10, 18, 36, 0.80)';
    ctx.strokeStyle = 'rgba(255, 224, 136, 0.88)';
    ctx.lineWidth = 3;
    ctx.fillRect(6, 6, c.width - 12, c.height - 12);
    ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

    // Subtle holographic grid lines
    ctx.strokeStyle = 'rgba(110, 232, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let y = 44; y <= 172; y += 32) {
      ctx.beginPath();
      ctx.moveTo(22, y);
      ctx.lineTo(c.width - 22, y);
      ctx.stroke();
    }

    // Header
    ctx.font = '700 17px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#ffe596';
    ctx.textAlign = 'left';
    ctx.fillText('CASSINI RSS · RING OPTICAL DEPTH PROFILE', 22, 30);

    ctx.font = '600 13px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#8ceeff';
    ctx.textAlign = 'right';
    ctx.fillText('THICKNESS: 10–30 m', c.width - 22, 30);

    // Optical depth curve across radial span u in [0, 1]
    const x0 = 26, x1 = c.width - 26, baseY = 166, maxH = 108;
    const span = x1 - x0;

    // Color-coded ring strip along bottom of chart
    for (let px = 0; px < span; px++) {
      const u = px / span;
      let tau = 0.04;
      let col = 'rgba(195, 178, 145, 0.45)';
      if (u < 0.07) {
        tau = 0.06; // D Ring
        col = 'rgba(155, 145, 130, 0.35)';
      } else if (u < 0.22) {
        tau = 0.16 + 0.06 * Math.sin(u * 190); // C Ring (crepe)
        col = 'rgba(182, 165, 138, 0.58)';
      } else if (u < 0.56) {
        // Dense B Ring with sharp multi-ringlet density waves
        tau = 0.78 + 0.16 * Math.sin(u * 230) * Math.cos(u * 67) + 0.06 * Math.sin(u * 510);
        col = 'rgba(255, 232, 168, 0.92)';
      } else if (u < 0.64) {
        // Cassini Division (4,800 km gap!)
        tau = 0.045 + 0.02 * Math.sin(u * 300);
        col = 'rgba(98, 245, 255, 0.32)';
      } else if (u < 0.86) {
        // A Ring
        tau = 0.52 + 0.09 * Math.sin(u * 260);
        col = 'rgba(236, 214, 164, 0.82)';
      } else if (u < 0.885) {
        // Encke Gap (325 km gap sculpted by Pan)
        tau = 0.03;
        col = 'rgba(98, 245, 255, 0.40)';
      } else if (u < 0.94) {
        // Outer A Ring + Keeler Gap edge
        tau = 0.46 + 0.06 * Math.sin(u * 210);
        col = 'rgba(232, 212, 170, 0.78)';
      } else if (u > 0.962 && u < 0.980) {
        // Narrow braided F Ring (shepherded by Prometheus & Pandora)
        tau = 0.34;
        col = 'rgba(170, 242, 255, 0.88)';
      }

      const h = Math.max(2, tau * maxH);
      ctx.fillStyle = col;
      ctx.fillRect(x0 + px, baseY - h, 1.5, h);
    }

    // Highlight Cassini Division callout bracket
    const cdStart = x0 + span * 0.56;
    const cdEnd = x0 + span * 0.64;
    ctx.strokeStyle = '#62f5ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(cdStart, 54, cdEnd - cdStart, baseY - 54);

    // Axis labels
    ctx.font = '700 13px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d4c4a2';
    ctx.fillText('C', x0 + span * 0.145, 188);
    ctx.fillStyle = '#ffe7a2';
    ctx.fillText('B RING (DENSE)', x0 + span * 0.39, 188);
    ctx.fillStyle = '#62f5ff';
    ctx.fillText('CASSINI', (cdStart + cdEnd) * 0.5, 188);
    ctx.fillText('DIV.', (cdStart + cdEnd) * 0.5, 204);
    ctx.fillStyle = '#ecd8ad';
    ctx.fillText('A RING', x0 + span * 0.75, 188);
    ctx.fillStyle = '#9ef4ff';
    ctx.fillText('ENCKE', x0 + span * 0.875, 204);
    ctx.fillText('F', x0 + span * 0.97, 188);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --------------------------------------------------------------------------
  // Procedural CanvasTexture: Huygens Tribute Commemorative Brass Plaque
  // --------------------------------------------------------------------------
  function _makeHuygensPlaqueTex() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
    g.addColorStop(0, '#ffe89c');
    g.addColorStop(0.55, '#c88c34');
    g.addColorStop(0.88, '#7a4f16');
    g.addColorStop(1, '#3d2608');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = '#fff0bd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, TAU);
    ctx.stroke();

    // Stylized ringed Saturn emblem
    ctx.strokeStyle = '#2d1a05';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(128, 124, 68, 19, -0.26, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#472a09';
    ctx.beginPath();
    ctx.arc(128, 124, 24, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#fff6d4';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CASSINI-HUYGENS', 128, 66);
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('2004 – 2017', 128, 188);
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('GRAND FINALE', 128, 210);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --------------------------------------------------------------------------
  // 1. Cast Ring-Shadow Bands & Cassini Division Sunbeam Corridor (y = -13.35)
  // --------------------------------------------------------------------------
  function _buildRingShadows(group, sunDir) {
    const shadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir.clone() }
      },
      vertexShader: `
        varying vec3 vWorld;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorld;
        varying vec2 vUv;

        void main() {
          // Project world XZ onto diagonal axis perpendicular to Cassini ring-shadow bands
          // (matches Saturn's overhead ring inclination & northwest sun at az = -30 deg)
          vec2 p = vWorld.xz;
          float angle = 0.44; // ~25 deg diagonal sweep across the butterscotch cloud sea
          float ca = cos(angle), sa = sin(angle);
          float across = p.x * sa + p.y * ca;
          float along  = p.x * ca - p.y * sa;

          // Soft ammonia cloud-top billow undulation along the shadow boundary
          float billow = sin(along * 0.042 + uTime * 0.14) * 2.2
                       + cos(along * 0.095 - uTime * 0.09) * 1.1;
          float u = (across + billow + 150.0) / 300.0;

          // Authentic Saturn A / B / C ring shadow optical profile + sunlit Cassini Division
          float shadow = 0.0;
          float sunCorridor = 0.0;

          // Inner translucent C-Ring crepe veil
          float cRing = smoothstep(0.06, 0.11, u) * (1.0 - smoothstep(0.21, 0.24, u));
          shadow += cRing * 0.20;

          // Dense multi-ringlet B-Ring umbra
          float bRing = smoothstep(0.23, 0.26, u) * (1.0 - smoothstep(0.47, 0.495, u));
          float bRinglets = 0.78 + 0.22 * sin(u * 195.0 + sin(along * 0.025) * 0.8);
          shadow += bRing * 0.62 * bRinglets;

          // Crisp 4,800-km Cassini Division sunlit golden light gap!
          float cassiniGap = smoothstep(0.485, 0.505, u) * (1.0 - smoothstep(0.565, 0.585, u));
          sunCorridor += cassiniGap;

          // A-Ring medium-dense shadow with razor-sharp Encke Gap sunlight hairline
          float aRing = smoothstep(0.58, 0.605, u) * (1.0 - smoothstep(0.81, 0.84, u));
          float enckeGap = exp(-pow((u - 0.745) / 0.0085, 2.0));
          float aRinglets = 0.84 + 0.16 * sin(u * 230.0);
          shadow += aRing * (1.0 - enckeGap * 0.88) * 0.46 * aRinglets;
          sunCorridor += enckeGap * 0.42;

          // Narrow outer F-Ring gossamer shadow thread
          float fRing = exp(-pow((u - 0.885) / 0.008, 2.0));
          shadow += fRing * 0.28;

          // Soft circular horizon fade so edges dissolve smoothly into golden haze
          float dist = length(vWorld.xz - vec2(0.0, -8.0));
          float radialFade = 1.0 - smoothstep(135.0, 228.0, dist);

          // Deep warm mahogany-umber ring shadow color vs luminous champagne-gold sunlit gap
          vec3 shadowCol = vec3(0.21, 0.145, 0.085);
          vec3 gapGlowCol = vec3(1.0, 0.91, 0.68);

          float shadowAlpha = clamp(shadow, 0.0, 0.68) * radialFade;
          float gapAlpha = clamp(sunCorridor * 0.24, 0.0, 0.26) * radialFade;

          vec3 outCol = mix(shadowCol, gapGlowCol, smoothstep(0.0, 0.12, gapAlpha));
          float outAlpha = max(shadowAlpha, gapAlpha);
          if (outAlpha < 0.008) discard;
          gl_FragColor = vec4(outCol, outAlpha);
        }
      `
    });

    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(470, 470), shadowMat);
    shadowPlane.rotation.x = -HALF_PI;
    shadowPlane.position.set(0, -13.35, -8);
    shadowPlane.renderOrder = 1;
    group.add(shadowPlane);

    // Subtle slanting golden sun-curtain ribbons streaming through the Cassini Division gap
    const shaftMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xffe6a6) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float horiz = sin(vUv.x * 3.14159265);
          float vert = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 14.0 + uTime * 0.45);
          float a = horiz * horiz * vert * shimmer * 0.085;
          if (a < 0.003) discard;
          gl_FragColor = vec4(uColor * a, a);
        }
      `
    });

    const shaftGroup = new THREE.Group();
    const shaftSpecs = [
      { pos: [-16, 8, -52], rot: [0.34, 0.44, -0.24], sx: 95, sy: 54 },
      { pos: [28, 10, -24], rot: [0.34, 0.44, -0.24], sx: 85, sy: 50 }
    ];
    for (let i = 0; i < shaftSpecs.length; i++) {
      const s = shaftSpecs[i];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.sx, s.sy), shaftMat);
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      m.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      m.renderOrder = 2;
      shaftGroup.add(m);
    }
    group.add(shaftGroup);

    return { shadowMat, shaftMat };
  }

  // --------------------------------------------------------------------------
  // 2. Spinning 6-Sided Polar Hexagon Vortex directly beneath (-32, -14) deck
  // --------------------------------------------------------------------------
  function _buildPolarHexagon(group) {
    const hexRoot = new THREE.Group();
    hexRoot.position.set(-32, -10.8, -14);
    group.add(hexRoot);

    const hexMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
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
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;

        float hexDist(vec2 p) {
          float a = atan(p.y, p.x) + 3.14159265;
          float seg = 1.04719755; // PI / 3
          return cos(floor(0.5 + a / seg) * seg - a) * length(p);
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          // Slow stately polar hexagon rotation (~10h 39m planetary standing wave)
          float rot = uTime * 0.24;
          float cr = cos(rot), sr = sin(rot);
          vec2 rp = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr);

          float a = atan(rp.y, rp.x);
          float h = hexDist(rp);

          // Travelling Rossby-wave ripple along the 6 straight jet-stream walls
          float rossby = 0.012 * sin(a * 6.0 - uTime * (1.8 + uSurge * 3.0))
                       + 0.006 * cos(a * 12.0 + uTime * 2.4);
          float hWave = h + rossby;

          // Concentric nested hexagonal jet-stream bands (authentic Cassini colors!)
          // Outer golden-amber photochemical haze collar (2017 solstice gold)
          float outerMask = smoothstep(0.92, 0.80, hWave);
          float outerGold = exp(-pow((hWave - 0.78) / 0.085, 2.0));

          // Razor-crisp primary 6-sided golden-turquoise jet stream boundary
          float jetMain = exp(-pow((hWave - 0.66) / 0.042, 2.0));
          float jetInner = exp(-pow((hWave - 0.46) / 0.055, 2.0));

          // Swirling clean-air deep turquoise polar interior (2012-2014 polar cyan)
          float spiralA = atan(p.y, p.x) - r * 7.5 + uTime * (0.75 + uSurge * 1.1);
          float cloudBands = 0.5 + 0.5 * sin(spiralA * 3.0 + sin(r * 15.0 - uTime * 0.9) * 1.6);
          float fineFil = 0.5 + 0.5 * sin(a * 6.0 + r * 22.0 - uTime * 1.4);

          // Miniature trapped reddish-ochre anticyclonic ovals racing inside the hexagon
          float ovalAngle = a - uTime * 0.55;
          float ovalRing = exp(-pow((hWave - 0.53) / 0.048, 2.0));
          float ovalSpots = pow(max(0.0, cos(ovalAngle * 3.0)), 14.0) * ovalRing;

          // Central 530 km/h hurricane eyewall & deep sapphire-cyan polar cyclone eye
          float eyeWall = exp(-pow((r - 0.175) / 0.045, 2.0));
          float eyeCore = smoothstep(0.17, 0.035, r);
          float eyeSwirl = 0.5 + 0.5 * sin(atan(p.y, p.x) * 4.0 - r * 28.0 + uTime * 3.2);

          // Compose Cassini palette: butterscotch-gold outer -> bright gold-cyan jet -> deep turquoise interior -> sapphire eye
          vec3 colGoldOuter = vec3(0.86, 0.69, 0.36);
          vec3 colTurquoiseDeep = vec3(0.07, 0.38, 0.52);
          vec3 colTurquoiseBright = vec3(0.24, 0.78, 0.88);
          vec3 colJetGold = vec3(0.98, 0.87, 0.52);
          vec3 colJetCyan = vec3(0.46, 0.96, 1.00);
          vec3 colOvalOchre = vec3(0.84, 0.44, 0.24);
          vec3 colEyeDeep = vec3(0.03, 0.13, 0.26);

          vec3 col = mix(colTurquoiseDeep, colTurquoiseBright, cloudBands * 0.65 + fineFil * 0.20);
          col = mix(col, colGoldOuter, smoothstep(0.62, 0.82, hWave) * 0.88 + outerGold * 0.55);
          col = mix(col, colOvalOchre, ovalSpots * 0.72);
          col = mix(col, colJetGold, jetInner * 0.68);
          col = mix(col, mix(colJetGold, colJetCyan, 0.52 + 0.38 * uSurge), jetMain * 0.95);
          col = mix(col, colJetCyan, eyeWall * (0.78 + 0.22 * eyeSwirl));
          col = mix(col, colEyeDeep, eyeCore * 0.94);

          // Subtle luminous surge on vertices when resonator triggered
          col += colJetCyan * (jetMain * 0.48 + eyeWall * 0.42 + jetInner * 0.25) * uSurge;

          float alpha = outerMask * (0.86 + jetMain * 0.14) * smoothstep(1.0, 0.88, r);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const hexDisc = new THREE.Mesh(new THREE.CircleGeometry(28.5, 72), hexMat);
    hexDisc.rotation.x = -HALF_PI;
    hexDisc.renderOrder = 2;
    hexRoot.add(hexDisc);

    // Nested 3D hexagonal standing-wave jet collars hovering just above the vortex disc
    const outerCollarMat = new THREE.MeshBasicMaterial({
      color: 0xffe496,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outerCollar = new THREE.Mesh(new THREE.RingGeometry(18.6, 20.6, 6), outerCollarMat);
    outerCollar.rotation.x = -HALF_PI;
    outerCollar.position.y = 0.28;
    outerCollar.renderOrder = 3;
    hexRoot.add(outerCollar);

    const innerCollarMat = new THREE.MeshBasicMaterial({
      color: 0x5ef4ff,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const innerCollar = new THREE.Mesh(new THREE.RingGeometry(12.2, 13.5, 6), innerCollarMat);
    innerCollar.rotation.x = -HALF_PI;
    innerCollar.position.y = 0.52;
    innerCollar.renderOrder = 3;
    hexRoot.add(innerCollar);

    // Deep 3D swirling turquoise polar cyclone eyewall funnel rising gently from the eye
    const eyeFunnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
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
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;
        void main() {
          float swirl = 0.5 + 0.5 * sin(vUv.x * 18.84955 + vUv.y * 9.0 - uTime * 2.8);
          float fade = sin(vUv.y * 3.14159265);
          float a = fade * (0.14 + 0.14 * swirl) * (1.0 + uSurge * 1.15);
          vec3 col = mix(vec3(0.18, 0.72, 0.92), vec3(0.65, 0.98, 1.0), swirl);
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const eyeFunnel = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 2.5, 4.2, 28, 1, true), eyeFunnelMat);
    eyeFunnel.position.y = 0.8;
    eyeFunnel.renderOrder = 3;
    hexRoot.add(eyeFunnel);

    // 6 luminous hexagonal vertex pillars (sleep quietly until Polar Hexagon Resonator fires!)
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const vertexGroup = new THREE.Group();
    const vertexPillars = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const vx = Math.cos(a) * 19.6;
      const vz = Math.sin(a) * 19.6;
      const pMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.95, 16.0, 12, 1, true), pillarMat);
      pMesh.position.set(vx, 8.0, vz);
      pMesh.renderOrder = 3;
      vertexGroup.add(pMesh);
      vertexPillars.push(pMesh);
    }
    vertexGroup.visible = false;
    hexRoot.add(vertexGroup);

    return {
      hexRoot,
      hexMat,
      outerCollar,
      outerCollarMat,
      innerCollar,
      innerCollarMat,
      eyeFunnel,
      eyeFunnelMat,
      vertexGroup,
      pillarMat,
      surgeT: 0,
      surgeDur: 6.5
    };
  }

  // --------------------------------------------------------------------------
  // 3. Drifting Golden Ammonia Cloud Billows (InstancedMesh, zero-alloc drift)
  // --------------------------------------------------------------------------
  function _buildCloudBillows(group, helpers, sunDir, spec) {
    const rng = _rng(60197, helpers);
    const count = 84;
    const fogCol = new THREE.Color(spec?.fogColor ?? 0xb59f75);
    const fogNear = spec?.fogNear ?? 85;
    const fogFar = spec?.fogFar ?? 330;

    const billowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uLightDir: { value: sunDir.clone() },
        uFogColor: { value: fogCol },
        uFogNear: { value: fogNear * 0.72 },
        uFogFar: { value: fogFar * 0.85 }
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
        uniform vec3 uLightDir;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec3 vN;
        varying vec3 vW;
        varying vec3 vC;
        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(uLightDir);
          vec3 V = normalize(cameraPosition - vW);
          float wrap = clamp((dot(N, L) + 0.65) / 1.65, 0.0, 1.0);
          float topGrad = smoothstep(-0.55, 0.75, N.y);
          vec3 deepOchre = vec3(0.67, 0.51, 0.31);
          vec3 warmButter = vec3(0.95, 0.84, 0.59);
          vec3 sunlitCream = vec3(1.00, 0.95, 0.80);
          vec3 col = mix(deepOchre, warmButter, topGrad * 0.78 + wrap * 0.22);
          col = mix(col, sunlitCream, pow(wrap, 2.0) * topGrad * 0.52);
          col *= vC;

          // Soft hazy atmospheric cloud edge
          float ndv = abs(dot(N, V));
          float edgeSoft = smoothstep(0.06, 0.58, ndv);
          float dist = length(cameraPosition - vW);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogF * 0.78);
          float alpha = edgeSoft * (0.68 - fogF * 0.36);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const inst = new THREE.InstancedMesh(helpers.GEO.sphere, billowMat, count);
    inst.frustumCulled = false;
    inst.renderOrder = 0;

    // Pre-allocated flat typed arrays for zero-allocation drift updates
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const zs = new Float32Array(count);
    const sxs = new Float32Array(count);
    const sys = new Float32Array(count);
    const szs = new Float32Array(count);
    const rxs = new Float32Array(count);
    const rys = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    const palette = [0xfff2d2, 0xf6dfaa, 0xe8c788, 0xfbe8be, 0xdcb474];
    const tmpCol = new THREE.Color();
    const tmpPos = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();
    const tmpQuat = new THREE.Quaternion();
    const tmpScl = new THREE.Vector3();
    const tmpMat = new THREE.Matrix4();

    for (let i = 0; i < count; i++) {
      // Distribute in wide concentric bands banking the horizon & lower cloud shelves
      const isHorizonBank = i < 56;
      const ang = (i / (isHorizonBank ? 56 : 28)) * TAU + (rng() - 0.5) * 0.28;
      const rad = isHorizonBank ? (86 + rng() * 96) : (50 + rng() * 44);
      let x = Math.cos(ang) * rad;
      let z = Math.sin(ang) * rad - 8;
      // Keep well clear of central Hexagon vortex window under (-32, -14)
      if (Math.hypot(x + 32, z + 14) < 34) {
        x += (x > -32 ? 22 : -22);
      }
      const y = isHorizonBank ? (-12.5 + rng() * 8.2) : (-14.2 + rng() * 3.4);
      const sx = isHorizonBank ? (15 + rng() * 20) : (9 + rng() * 11);
      const sy = isHorizonBank ? (3.6 + rng() * 4.2) : (2.2 + rng() * 2.4);
      const sz = sx * (0.52 + rng() * 0.34);

      xs[i] = x;
      ys[i] = y;
      zs[i] = z;
      sxs[i] = sx;
      sys[i] = sy;
      szs[i] = sz;
      rxs[i] = (rng() - 0.5) * 0.14;
      rys[i] = rng() * TAU;
      speeds[i] = (isHorizonBank ? 1.45 : 2.25) + rng() * 1.4;
      phases[i] = rng() * TAU;

      tmpPos.set(x, y, z);
      tmpEuler.set(rxs[i], rys[i], 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScl.set(sx, sy, sz);
      tmpMat.compose(tmpPos, tmpQuat, tmpScl);
      inst.setMatrixAt(i, tmpMat);

      tmpCol.setHex(palette[i % palette.length]);
      inst.setColorAt(i, tmpCol);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);

    return { inst, count, xs, ys, zs, sxs, sys, szs, rxs, rys, speeds, phases };
  }

  // --------------------------------------------------------------------------
  // 4. Curved Magnetic-Field "Ring Rain" Shimmer & Backlit E-Ring Ice Glimmers
  // --------------------------------------------------------------------------
  function _buildRingRainAndERing(group, helpers) {
    const rng = _rng(88241, helpers);

    // 4a. Curved Ring-Rain icy filaments streaming down along dipole field arcs
    const rainN = 360;
    const rainPos = new Float32Array(rainN * 3);
    const rainSeed = new Float32Array(rainN * 4);
    const rainCol = new Float32Array(rainN * 3);
    const cIce = new THREE.Color(0xcff6ff);
    const cGold = new THREE.Color(0xffe9a8);
    const cPure = new THREE.Color(0xffffff);
    const cTmp = new THREE.Color();

    for (let i = 0; i < rainN; i++) {
      // Base footprint distributed broadly around the cloud deck skies
      const a = rng() * TAU;
      const r = 12 + Math.pow(rng(), 0.72) * 115;
      rainPos[i * 3] = Math.cos(a) * r;
      rainPos[i * 3 + 1] = 0;
      rainPos[i * 3 + 2] = Math.sin(a) * r - 12;

      // aSeed: [phase0..1, speed, arcCurveSign/amp, sizeWeight]
      rainSeed[i * 4] = rng();
      rainSeed[i * 4 + 1] = 0.08 + rng() * 0.095;
      rainSeed[i * 4 + 2] = 0.65 + rng() * 0.95;
      rainSeed[i * 4 + 3] = 0.75 + rng() * 0.9;

      const mixK = rng();
      if (mixK < 0.55) cTmp.copy(cIce).lerp(cPure, rng() * 0.5);
      else cTmp.copy(cGold).lerp(cPure, rng() * 0.45);
      rainCol[i * 3] = cTmp.r;
      rainCol[i * 3 + 1] = cTmp.g;
      rainCol[i * 3 + 2] = cTmp.b;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPos, 3));
    rainGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(rainSeed, 4));
    rainGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(rainCol, 3));

    const rainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: (typeof window !== 'undefined' ? window.innerHeight : 720) * 0.46 }
      },
      vertexShader: `
        attribute vec4 aSeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uScale;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          float u = fract(aSeed.x + uTime * aSeed.y);
          // Graceful dipole magnetic field arc sweeping from high overhead down to cloud sea
          float y = mix(64.0, -13.0, u);
          float arc = sin(u * 3.14159265) * 14.5 * aSeed.z;
          float driftX = (u - 0.5) * 18.0;
          vec3 p = vec3(
            position.x + driftX + arc * 0.48,
            y,
            position.z - arc * 0.85
          );
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float twinkle = 0.58 + 0.42 * sin(uTime * 5.2 + aSeed.x * 43.0);
          vAlpha = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.84, 1.0, u)) * twinkle * 0.72;
          vCol = aColor;
          gl_PointSize = clamp((1.5 + aSeed.w * 2.2) * uScale / max(-mv.z, 2.0), 1.6, 14.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          // Crisp elongated falling ice-glint droplet + cross sparkle
          float core = exp(-(d.x * d.x * 34.0 + d.y * d.y * 11.0));
          float glint = exp(-(d.x * d.x * 58.0 + d.y * d.y * 58.0)) * 0.85;
          float a = (core * 0.75 + glint) * vAlpha;
          if (a < 0.015) discard;
          gl_FragColor = vec4(vCol * a, a);
        }
      `
    });
    const rainPts = new THREE.Points(rainGeo, rainMat);
    rainPts.frustumCulled = false;
    rainPts.renderOrder = 3;
    group.add(rainPts);

    // 4b. High-altitude backlit E-Ring ice glimmer motes fed by Enceladus
    const eRingN = 260;
    const ePos = new Float32Array(eRingN * 3);
    const eSeed = new Float32Array(eRingN * 3);
    for (let i = 0; i < eRingN; i++) {
      // Sweeping elevated ribbon arching across the upper sky near the ring plane
      const tArc = (rng() - 0.5) * 2.25;
      const rad = 148 + (rng() - 0.5) * 44;
      const bandSpread = (rng() - 0.5) * 18;
      const x = Math.sin(tArc) * rad;
      const z = -Math.cos(tArc) * rad - 18;
      const y = 38 + Math.cos(tArc * 0.85) * 42 + bandSpread;
      ePos[i * 3] = x;
      ePos[i * 3 + 1] = y;
      ePos[i * 3 + 2] = z;
      eSeed[i * 3] = rng() * TAU;
      eSeed[i * 3 + 1] = 1.4 + rng() * 2.8;
      eSeed[i * 3 + 2] = 0.8 + rng() * 1.4;
    }

    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.Float32BufferAttribute(ePos, 3));
    eGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(eSeed, 3));

    const eMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: (typeof window !== 'undefined' ? window.innerHeight : 720) * 0.45 }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uScale;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.08 + aSeed.x) * 2.4;
          p.y += cos(uTime * 0.06 + aSeed.x * 1.3) * 1.2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.5 + 0.5 * sin(uTime * aSeed.y + aSeed.x);
          vTwinkle = 0.25 + 0.75 * pow(tw, 3.0);
          gl_PointSize = clamp((1.8 + aSeed.z * 2.0) * uScale / max(-mv.z, 4.0), 1.5, 11.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vTwinkle;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float star = exp(-r2 * 24.0) + exp(-(d.x * d.x * 90.0 + d.y * d.y * 12.0)) * 0.45
                     + exp(-(d.y * d.y * 90.0 + d.x * d.x * 12.0)) * 0.45;
          vec3 col = mix(vec3(0.72, 0.93, 1.0), vec3(1.0, 0.96, 0.84), vTwinkle * 0.45);
          float a = clamp(star * vTwinkle * 0.72, 0.0, 0.9);
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const ePts = new THREE.Points(eGeo, eMat);
    ePts.frustumCulled = false;
    ePts.renderOrder = -2;
    group.add(ePts);

    return { rainMat, eMat };
  }

  // --------------------------------------------------------------------------
  // 5. High-Sky Shepherd Moons (Pan, Prometheus) & Snowy Plume-Fed Enceladus
  // --------------------------------------------------------------------------
  function _buildShepherdMoons(group, helpers) {
    const moonOrbitGroup = new THREE.Group();
    group.add(moonOrbitGroup);

    const iceMoonMat = helpers.sciFiMat(0xedf6ff, {
      roughness: 0.32,
      metalness: 0.08,
      emissive: 0x9ed8f5,
      emissiveIntensity: 0.26,
      rimColor: 0xffffff,
      rimStrength: 0.65
    });
    const warmIceMat = helpers.sciFiMat(0xf4ead6, {
      roughness: 0.45,
      metalness: 0.06,
      emissive: 0xc2ab82,
      emissiveIntensity: 0.18,
      rimColor: 0xffe8b0,
      rimStrength: 0.55
    });

    // Pan — iconic Encke-Gap shepherd moon with equatorial walnut accretion ridge
    const pan = new THREE.Group();
    helpers.addPart(pan, helpers.GEO.sphere, warmIceMat, [0, 0, 0], { scale: [1.55, 1.15, 1.55] });
    helpers.addPart(pan, helpers.GEO.torus, warmIceMat, [0, 0, 0], { scale: [1.62, 1.62, 0.52], rot: [HALF_PI, 0, 0] });
    const panGlow = new THREE.Mesh(
      helpers.GEO.disc,
      new THREE.MeshBasicMaterial({
        color: 0xfff0c8,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    panGlow.scale.setScalar(3.4);
    pan.add(panGlow);
    moonOrbitGroup.add(pan);

    // Prometheus — elongated potato-shaped F-Ring shepherd moon
    const prometheus = new THREE.Group();
    helpers.addPart(prometheus, helpers.GEO.sphere, warmIceMat, [0, 0, 0], { scale: [2.2, 1.1, 1.25], rot: [0.15, 0.5, 0.2] });
    const promGlow = new THREE.Mesh(
      helpers.GEO.disc,
      new THREE.MeshBasicMaterial({
        color: 0xdff5ff,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    promGlow.scale.setScalar(3.6);
    prometheus.add(promGlow);
    moonOrbitGroup.add(prometheus);

    // Snowy Enceladus gleaming above the eastern sky with delicate south-polar E-Ring plume fan
    const enceladus = new THREE.Group();
    enceladus.position.set(112, 68, -142);
    helpers.addPart(enceladus, helpers.GEO.sphere, iceMoonMat, [0, 0, 0], { scale: 4.1 });
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xaef6ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const plumeFan = new THREE.Mesh(new THREE.ConeGeometry(4.8, 12.5, 18, 1, true), plumeMat);
    plumeFan.position.set(0, -9.2, 0);
    enceladus.add(plumeFan);
    const encHalo = new THREE.Mesh(
      helpers.GEO.disc,
      new THREE.MeshBasicMaterial({
        color: 0xc2f6ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    encHalo.scale.setScalar(8.6);
    enceladus.add(encHalo);
    moonOrbitGroup.add(enceladus);

    return { pan, prometheus, enceladus, plumeMat, panGlow, promGlow, encHalo };
  }

  // --------------------------------------------------------------------------
  // 6. Interactable 1: Ring-Rain & Diamond-Hail Collector Basin (11, 0, 7)
  // --------------------------------------------------------------------------
  function _buildRingRainCollector(group, helpers) {
    const item = helpers.addInteractable({
      id: 'saturn_ring_rain_collector',
      label: 'Ring-Rain & Diamond Basin',
      badge: '💎 Ring-Rain Basin',
      x: 11,
      z: 7,
      y: 0,
      color: 0x70f4ff,
      ringRadius: 2.05,
      badgeY: 4.2,
      radius: 6.4,
      autoRadius: 2.8,
      cooldown: 7.5
    });

    const root = item.root;
    const goldMat = helpers.sciFiMat(0xf5c85c, { roughness: 0.16, metalness: 0.90, env: 1, rimColor: 0xfff0b2, rimStrength: 0.5 });
    const darkMat = helpers.sciFiMat(0x232d48, { roughness: 0.38, metalness: 0.72, env: 0.8 });
    const steelMat = helpers.sciFiMat(0xdce8f8, { roughness: 0.20, metalness: 0.82, env: 1 });
    const crystalBowlMat = helpers.sciFiMat(0x88ecff, {
      roughness: 0.08,
      metalness: 0.28,
      emissive: 0x3ec8e8,
      emissiveIntensity: 0.25,
      rimColor: 0xffffff,
      rimStrength: 0.75,
      opacity: 0.76,
      transparent: true,
      side: THREE.DoubleSide,
      env: 1
    });
    const diaMat = helpers.sciFiMat(0xf2fdff, {
      roughness: 0.04,
      metalness: 0.35,
      emissive: 0x8ef4ff,
      emissiveIntensity: 0.55,
      rimColor: 0xffffff,
      rimStrength: 0.92,
      env: 1
    });
    const tipGlowMat = new THREE.MeshBasicMaterial({
      color: 0x7ef8ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Stepped octagonal titanium & gold pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.46, 0.38, 8), darkMat);
    ped.position.y = 0.19;
    root.add(ped);
    const pedTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.14, 0.54, 8), goldMat);
    pedTrim.position.y = 0.62;
    root.add(pedTrim);

    // 4 gilded buttress struts supporting the crystalline dish
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      helpers.addPart(root, helpers.GEO.box, steelMat, [Math.cos(a) * 0.95, 0.85, Math.sin(a) * 0.95], {
        scale: [0.12, 0.92, 0.24],
        rot: [Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42]
      });
    }

    // Ornate crystalline parabolic collector dish bowl + gold rim
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 0.62, 0.72, 18, 1, true), crystalBowlMat);
    bowl.position.y = 1.24;
    root.add(bowl);
    const bowlFloor = new THREE.Mesh(new THREE.CircleGeometry(0.64, 18), crystalBowlMat);
    bowlFloor.rotation.x = -HALF_PI;
    bowlFloor.position.y = 0.90;
    root.add(bowlFloor);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.065, 10, 32), goldMat);
    rimRing.rotation.x = HALF_PI;
    rimRing.position.y = 1.60;
    root.add(rimRing);

    // Bed of sparkling caught diamond & ring-ice crystals inside the bowl
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const r = i === 0 ? 0 : 0.38 + (i % 2) * 0.24;
      const s = i === 0 ? 0.24 : 0.14 + (i % 3) * 0.04;
      helpers.addPart(root, helpers.GEO.octa, diaMat, [Math.cos(a) * r, 1.02 + s * 0.5, Math.sin(a) * r], {
        scale: [s * 0.85, s * 1.45, s * 0.85],
        rot: [0.18 * i, a, -0.14 * i]
      });
    }

    // 3 curved electromagnetic attractor tines arching around the collector rim
    const tineTips = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      const tx = Math.cos(a) * 1.56;
      const tz = Math.sin(a) * 1.56;
      helpers.addPart(root, helpers.GEO.cyl, goldMat, [tx, 2.02, tz], {
        scale: [0.065, 1.05, 0.065],
        rot: [-Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24]
      });
      const tip = helpers.addPart(root, helpers.GEO.octa, tipGlowMat, [Math.cos(a) * 1.38, 2.58, Math.sin(a) * 1.38], {
        scale: [0.14, 0.22, 0.14]
      });
      tineTips.push(tip);
    }

    // Upward golden-cyan helical magnetic funnel (energizes on trigger!)
    const funnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0.12 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPower;
        varying vec2 vUv;
        void main() {
          float helix1 = 0.5 + 0.5 * sin(vUv.x * 18.84955 - vUv.y * 16.0 + uTime * 5.2);
          float helix2 = 0.5 + 0.5 * sin(vUv.x * 12.56637 + vUv.y * 10.0 - uTime * 3.8);
          float vert = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          vec3 cyan = vec3(0.42, 0.96, 1.0);
          vec3 gold = vec3(1.0, 0.87, 0.48);
          vec3 col = mix(cyan, gold, helix2 * 0.58 + vUv.y * 0.25);
          float lines = pow(helix1, 3.0) * 0.72 + 0.22;
          float a = vert * lines * uPower;
          if (a < 0.008) discard;
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 1.36, 9.6, 28, 1, true), funnelMat);
    funnel.position.y = 6.35;
    funnel.renderOrder = 4;
    root.add(funnel);

    // Expanding rim shockwave ring
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xffe496,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const waveRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.82, 32), waveMat);
    waveRing.rotation.x = -HALF_PI;
    waveRing.position.y = 1.66;
    waveRing.visible = false;
    root.add(waveRing);

    // 24 pooled crystalline diamonds & icy ring-rain shards spiraling into the bowl (InstancedMesh)
    const shardCount = 24;
    const shardMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0.75 }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vC;
        void main() {
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(0.85, 0.97, 1.0);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vN;
        varying vec3 vC;
        void main() {
          float facet = 0.55 + 0.45 * abs(vN.y) + 0.35 * max(vN.x, 0.0);
          vec3 col = vC * facet + vec3(0.35, 0.42, 0.48) * pow(abs(vN.z), 3.0);
          gl_FragColor = vec4(col, uOpacity);
        }
      `
    });
    const shardInst = new THREE.InstancedMesh(helpers.GEO.octa, shardMat, shardCount);
    shardInst.frustumCulled = false;
    shardInst.renderOrder = 5;

    const shardRng = _rng(31921, helpers);
    const shardAngle = new Float32Array(shardCount);
    const shardPhase = new Float32Array(shardCount);
    const shardSpeed = new Float32Array(shardCount);
    const shardScale = new Float32Array(shardCount);
    const shardCol = new THREE.Color();
    for (let i = 0; i < shardCount; i++) {
      shardAngle[i] = shardRng() * TAU;
      shardPhase[i] = shardRng();
      shardSpeed[i] = 0.32 + shardRng() * 0.36;
      shardScale[i] = 0.11 + shardRng() * 0.13;
      shardCol.setHex(i % 3 === 0 ? 0xfff0b0 : (i % 2 === 0 ? 0x9cf7ff : 0xffffff));
      shardInst.setColorAt(i, shardCol);
    }
    if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
    root.add(shardInst);

    const collector = {
      item,
      tineTips,
      funnel,
      funnelMat,
      waveRing,
      waveMat,
      shardInst,
      shardMat,
      shardCount,
      shardAngle,
      shardPhase,
      shardSpeed,
      shardScale,
      activeT: 0,
      activeDur: 6.8
    };

    item.onTrigger = ({ helpers: h, firstTime }) => {
      collector.activeT = collector.activeDur;

      // Crystalline harp arpeggio (D Lydian shimmering upper-register harp notes!)
      if (h.audio && typeof h.audio.tone === 'function') {
        const harp = [587.33, 739.99, 880.00, 1108.73, 1318.51, 1479.98, 1760.00];
        for (let i = 0; i < harp.length; i++) {
          h.audio.tone(harp[i], {
            type: 'sine',
            dur: 1.05,
            vol: 0.085,
            at: i * 0.068,
            attack: 0.01,
            lp: 3800,
            echo: true
          });
          h.audio.tone(harp[i] * 2.0, {
            type: 'triangle',
            dur: 0.36,
            vol: 0.028,
            at: i * 0.068 + 0.015,
            lp: 4200
          });
        }
      }

      if (firstTime) h.awardCrystals(6);
      const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
      h.showBanner(
        `💎 <b>Ring-Rain &amp; Diamond-Hail Collector:</b> Cassini measured up to 10,000 kg/s of icy "Ring Rain" pouring into Saturn's equator!${reward}`,
        5.2
      );
    };

    return collector;
  }

  // --------------------------------------------------------------------------
  // 7. Interactable 2: Cassini Grand Finale Telemetry Dish (-11, 0, 7)
  // --------------------------------------------------------------------------
  function _buildCassiniDish(group, helpers) {
    const item = helpers.addInteractable({
      id: 'saturn_cassini_dish',
      label: 'Cassini Telemetry Dish',
      badge: '📡 Cassini Dish',
      x: -11,
      z: 7,
      y: 0,
      color: 0xffd86b,
      ringRadius: 1.75,
      badgeY: 4.3,
      radius: 5.4,
      autoRadius: 2.35,
      cooldown: 7.5
    });

    const root = item.root;
    const kaptonGold = helpers.sciFiMat(0xf2b93e, {
      roughness: 0.22,
      metalness: 0.88,
      env: 1,
      rimColor: 0xffeaa2,
      rimStrength: 0.55
    });
    const dishWhite = helpers.sciFiMat(0xf5f7fc, {
      roughness: 0.26,
      metalness: 0.16,
      env: 0.8,
      rimColor: 0xffe49e,
      rimStrength: 0.35
    });
    const darkCarbon = helpers.sciFiMat(0x20283d, { roughness: 0.45, metalness: 0.65 });
    const copperMat = helpers.sciFiMat(0xc87d32, { roughness: 0.28, metalness: 0.82, env: 0.9 });
    const glowGold = new THREE.MeshBasicMaterial({
      color: 0xffe07a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Iconic gold-Kapton Cassini octagonal spacecraft bus pedestal
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.28, 8), darkCarbon);
    plinth.position.y = 0.14;
    root.add(plinth);

    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.88, 8), kaptonGold);
    bus.position.y = 0.72;
    root.add(bus);

    // 3 miniature RTG fin pods around the spacecraft bus
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 1.1;
      helpers.addPart(root, helpers.GEO.cyl, darkCarbon, [Math.cos(a) * 0.78, 0.58, Math.sin(a) * 0.78], {
        scale: [0.10, 0.52, 0.10],
        rot: [Math.sin(a) * 0.48, 0, -Math.cos(a) * 0.48]
      });
    }

    // Miniature gold-foil Huygens probe tribute plaque mounted on the front face (+z toward player)
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(0.08, 0.74, 0.76);
    plaqueGroup.rotation.set(-0.32, 0.12, 0);
    const shieldBack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.08, 20), copperMat);
    shieldBack.rotation.x = HALF_PI;
    plaqueGroup.add(shieldBack);
    const plaqueTex = _makeHuygensPlaqueTex();
    const plaqueFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 24),
      new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
    );
    plaqueFace.position.z = 0.05;
    plaqueGroup.add(plaqueFace);
    root.add(plaqueGroup);

    // Slim extended magnetometer boom (classic Cassini silhouette)
    helpers.addPart(root, helpers.GEO.cyl, kaptonGold, [-0.88, 1.38, -0.35], {
      scale: [0.032, 1.65, 0.032],
      rot: [0.35, 0.2, 0.72]
    });
    helpers.addPart(root, helpers.GEO.octa, glowGold, [-1.42, 1.98, -0.58], { scale: 0.10 });

    // Articulated Azimuth + Elevation High-Gain Parabolic Dish Gimbal aimed at Saturn's Ring Arch
    const yawPivot = new THREE.Group();
    yawPivot.position.set(0, 1.24, 0);
    root.add(yawPivot);

    helpers.addPart(yawPivot, helpers.GEO.cyl, darkCarbon, [0, 0.22, 0], { scale: [0.22, 0.44, 0.22] });
    helpers.addPart(yawPivot, helpers.GEO.box, kaptonGold, [0, 0.46, 0], { scale: [0.68, 0.12, 0.24] });

    const pitchPivot = new THREE.Group();
    pitchPivot.position.set(0, 0.56, 0);
    // Default tilt up-and-northward toward Saturn's overhead rings
    pitchPivot.rotation.x = -0.52;
    yawPivot.add(pitchPivot);

    // Parabolic high-gain dish (shallow inverted dome + gold rim + feed-horn tripod)
    const dishBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 0.26, 0.42, 24, 1, true),
      dishWhite
    );
    dishBowl.position.y = 0.26;
    pitchPivot.add(dishBowl);
    const dishCap = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18), kaptonGold);
    dishCap.rotation.x = -HALF_PI;
    dishCap.position.y = 0.06;
    pitchPivot.add(dishCap);
    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.048, 10, 32), kaptonGold);
    dishRim.rotation.x = HALF_PI;
    dishRim.position.y = 0.47;
    pitchPivot.add(dishRim);

    // Tripod feed-horn struts + sub-reflector receiver
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      helpers.addPart(pitchPivot, helpers.GEO.cyl, darkCarbon, [Math.cos(a) * 0.48, 0.68, Math.sin(a) * 0.48], {
        scale: [0.026, 0.96, 0.026],
        rot: [-Math.sin(a) * 0.48, 0, Math.cos(a) * 0.48]
      });
    }
    const feedCore = helpers.addPart(pitchPivot, helpers.GEO.sphere, glowGold, [0, 1.08, 0], { scale: 0.13 });
    helpers.addPart(pitchPivot, helpers.GEO.cyl, kaptonGold, [0, 1.18, 0], { scale: [0.22, 0.08, 0.22] });

    // Sweeping warm golden radar scan cone beam shooting straight up toward Saturn's Ring Arch!
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPower;
        varying vec2 vUv;
        void main() {
          // Animated outgoing telemetry pulse rings racing up the radar cone
          float pulses = 0.55 + 0.45 * sin(vUv.y * 42.0 - uTime * 11.0);
          float fade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
          vec3 gold = vec3(1.0, 0.86, 0.45);
          vec3 ivory = vec3(1.0, 0.97, 0.84);
          vec3 col = mix(gold, ivory, pulses * 0.45);
          float a = fade * (0.28 + 0.42 * pulses) * uPower;
          if (a < 0.005) discard;
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const radarBeam = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 0.22, 78.0, 24, 1, true), beamMat);
    radarBeam.position.y = 40.0;
    radarBeam.visible = false;
    radarBeam.renderOrder = 4;
    pitchPivot.add(radarBeam);

    // Floating holographic Cassini Ring-Density Profile screen (unfolds above dish on trigger!)
    const holoGroup = new THREE.Group();
    holoGroup.position.set(0.35, 3.15, 0.35);
    holoGroup.rotation.y = 0.42;
    holoGroup.visible = false;

    const profileTex = _makeRingDensityTex();
    const holoMat = new THREE.MeshBasicMaterial({
      map: profileTex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.92), holoMat);
    holoScreen.renderOrder = 6;
    holoGroup.add(holoScreen);

    // Live animated golden-cyan scanner bar sweeping across the holographic profile
    const cursorMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const scanCursor = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1.56), cursorMat);
    scanCursor.position.set(-1.8, -0.02, 0.03);
    scanCursor.renderOrder = 7;
    holoGroup.add(scanCursor);
    root.add(holoGroup);

    const dish = {
      item,
      yawPivot,
      pitchPivot,
      feedCore,
      radarBeam,
      beamMat,
      holoGroup,
      holoMat,
      scanCursor,
      cursorMat,
      scanT: 0,
      scanDur: 7.5
    };

    item.onTrigger = ({ helpers: h, firstTime }) => {
      dish.scanT = dish.scanDur;

      // Warm Cassini Deep Space Network telemetry chime + ascending radar ping
      if (h.audio && typeof h.audio.tone === 'function') {
        h.audio.tone(440.0, { type: 'sine', dur: 0.55, vol: 0.11, slide: 880.0, lp: 2800, echo: true });
        h.audio.tone(659.25, { type: 'triangle', dur: 0.48, vol: 0.075, at: 0.14, lp: 3000, echo: true });
        h.audio.tone(987.77, { type: 'sine', dur: 0.72, vol: 0.09, at: 0.28, lp: 3400, echo: true });
        h.audio.tone(1318.51, { type: 'sine', dur: 0.85, vol: 0.065, at: 0.44, lp: 3600, echo: true });
      }

      if (firstTime) h.awardCrystals(6);
      const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
      h.showBanner(
        `📡 <b>Cassini Grand Finale Dish:</b> Ring particles range from sugar grains to house-sized water-ice boulders — yet the rings are only 10–30 meters thick!${reward}`,
        5.6
      );
    };

    return dish;
  }

  // --------------------------------------------------------------------------
  // 8. Interactable 3: Polar Hexagon Wave Resonator (-40.5, 0, -14 on West Deck)
  // --------------------------------------------------------------------------
  function _buildHexagonResonator(group, helpers, hexagonState) {
    const item = helpers.addInteractable({
      id: 'saturn_hexagon_resonator',
      label: 'Hexagon Wave Resonator',
      badge: '🔷 Hexagon Resonator',
      x: -40.5,
      z: -14,
      y: 0,
      color: 0x62f5ff,
      ringRadius: 1.85,
      badgeY: 3.9,
      radius: 6.2,
      autoRadius: 2.7,
      cooldown: 7.0
    });

    const root = item.root;
    const darkMat = helpers.sciFiMat(0x1f2a42, { roughness: 0.40, metalness: 0.72 });
    const tealMat = helpers.sciFiMat(0x45b8cc, {
      roughness: 0.22,
      metalness: 0.65,
      emissive: 0x2688a6,
      emissiveIntensity: 0.22,
      rimColor: 0x7ef8ff,
      rimStrength: 0.6,
      env: 1
    });
    const goldMat = helpers.sciFiMat(0xf5cb62, { roughness: 0.18, metalness: 0.88, env: 1 });
    const holoHexMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // 6-sided hexagonal plinth & telemetry column
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.06, 0.34, 6), darkMat);
    base.position.y = 0.17;
    root.add(base);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 1.15, 6), tealMat);
    col.position.y = 0.90;
    root.add(col);
    const crown = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 6), goldMat);
    crown.rotation.x = -HALF_PI;
    crown.position.y = 1.50;
    root.add(crown);

    // Floating rotating 6-sided resonant hologram core + 6 orbiting vertex nodes
    const hexCore = new THREE.Group();
    hexCore.position.y = 2.28;
    const outerHex = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 6), holoHexMat);
    outerHex.rotation.x = -HALF_PI;
    hexCore.add(outerHex);
    const innerHex = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.46, 6), holoHexMat);
    hexCore.add(innerHex);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      helpers.addPart(hexCore, helpers.GEO.sphereLo, holoHexMat, [Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68], { scale: 0.075 });
    }
    root.add(hexCore);

    // Downward turquoise pulse beam shooting into the giant Hexagon below on trigger
    const pulseBeamMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const pulseBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.6, 12.5, 6, 1, true), pulseBeamMat);
    pulseBeam.position.set(1.2, -4.6, 0);
    pulseBeam.rotation.z = 0.22;
    pulseBeam.visible = false;
    root.add(pulseBeam);

    const resonator = { item, hexCore, holoHexMat, pulseBeam, pulseBeamMat };

    item.onTrigger = ({ helpers: h, firstTime }) => {
      hexagonState.surgeT = hexagonState.surgeDur;

      // 6-note hexagonal Rossby-wave resonance pulse
      if (h.audio && typeof h.audio.tone === 'function') {
        const notes = [293.66, 369.99, 440.00, 587.33, 440.00, 739.99];
        for (let i = 0; i < notes.length; i++) {
          h.audio.tone(notes[i], {
            type: i % 2 === 0 ? 'sine' : 'triangle',
            dur: 0.72,
            vol: 0.095,
            at: i * 0.085,
            lp: 3000,
            echo: true
          });
        }
      }

      if (firstTime) h.awardCrystals(6);
      const reward = firstTime ? ' · <b>+6 ◆</b>' : '';
      h.showBanner(
        `🔷 <b>Polar Hexagon Resonator:</b> Saturn's 30,000-km six-sided jet stream plunges 300 km deep — encircling a 530 km/h turquoise polar hurricane eye!${reward}`,
        5.4
      );
    };

    return resonator;
  }

  // --------------------------------------------------------------------------
  // Register Saturn Planet Module
  // --------------------------------------------------------------------------
  registerPlanetModule('saturn', {
    onEnterSky(surface) {
      // Subtle Cassini golden-butterscotch atmospheric enrichment on top of Saturn's twilight-indigo sky
      if (surface?.skyDome?.material?.uniforms) {
        const u = surface.skyDome.material.uniforms;
        if (u.uGlow) u.uGlow.value = 0.62;
        if (u.uGlowCol?.value) u.uGlowCol.value.setHex(0xffebbf);
      }
      if (surface?.hemi) {
        surface.hemi.color.setHex(0xf6e2b4);
        surface.hemi.groundColor.setHex(0xd4b274);
      }
    },

    build(surface, group, helpers) {
      const sunDir = surface?.sunDir
        ? surface.sunDir.clone().normalize()
        : new THREE.Vector3(-0.453, 0.422, -0.785).normalize();

      const shadows = _buildRingShadows(group, sunDir);
      const hexagon = _buildPolarHexagon(group);
      const clouds = _buildCloudBillows(group, helpers, sunDir, surface?.spec);
      const particles = _buildRingRainAndERing(group, helpers);
      const moons = _buildShepherdMoons(group, helpers);
      const collector = _buildRingRainCollector(group, helpers);
      const dish = _buildCassiniDish(group, helpers);
      const resonator = _buildHexagonResonator(group, helpers, hexagon);

      // Scratch transform objects reused every frame (ZERO per-frame allocations!)
      const scratch = {
        pos: new THREE.Vector3(),
        euler: new THREE.Euler(),
        quat: new THREE.Quaternion(),
        scl: new THREE.Vector3(),
        mat: new THREE.Matrix4()
      };

      return {
        shadows,
        hexagon,
        clouds,
        particles,
        moons,
        collector,
        dish,
        resonator,
        scratch
      };
    },

    update(dt, t, ctx) {
      const st = ctx?.state;
      if (!st) return;
      const reduced = !!ctx.helpers?.isReducedMotion?.();
      const motion = reduced ? 0.25 : 1.0;
      const tm = t * motion;

      // 1. Update cast Ring-Shadow bands & Cassini Division light shafts
      st.shadows.shadowMat.uniforms.uTime.value = tm;
      st.shadows.shaftMat.uniforms.uTime.value = tm;

      // 2. Update live spinning 6-sided Polar Hexagon Vortex beneath (-32, -14)
      const hx = st.hexagon;
      if (hx.surgeT > 0) hx.surgeT = Math.max(0, hx.surgeT - dt);
      const surgeNorm = hx.surgeT > 0 ? Math.sin((hx.surgeT / hx.surgeDur) * Math.PI) : 0;
      hx.hexMat.uniforms.uTime.value = tm;
      hx.hexMat.uniforms.uSurge.value = surgeNorm;
      hx.eyeFunnelMat.uniforms.uTime.value = tm;
      hx.eyeFunnelMat.uniforms.uSurge.value = surgeNorm;
      // Rotate 3D hexagonal standing-wave collars in lockstep with shader hexagon
      const hexRot = tm * 0.24;
      hx.outerCollar.rotation.z = -hexRot;
      hx.innerCollar.rotation.z = -hexRot;
      hx.outerCollarMat.opacity = 0.28 + 0.10 * Math.sin(tm * 1.4) + surgeNorm * 0.34;
      hx.innerCollarMat.opacity = 0.26 + 0.10 * Math.cos(tm * 1.8) + surgeNorm * 0.36;
      hx.eyeFunnel.rotation.y = tm * 0.65;

      if (surgeNorm > 0.01) {
        hx.vertexGroup.visible = true;
        hx.vertexGroup.rotation.y = hexRot;
        hx.pillarMat.opacity = surgeNorm * 0.42;
        st.resonator.pulseBeam.visible = true;
        st.resonator.pulseBeamMat.opacity = surgeNorm * 0.62;
      } else {
        hx.vertexGroup.visible = false;
        st.resonator.pulseBeam.visible = false;
      }

      // Spin resonator's floating 6-sided core
      st.resonator.hexCore.rotation.y = tm * (0.9 + surgeNorm * 3.2);
      st.resonator.hexCore.position.y = 2.28 + Math.sin(tm * 2.1) * 0.12;

      // 3. Drift golden ammonia cloud billows eastward along Saturn's equatorial jet stream
      const cl = st.clouds;
      const sc = st.scratch;
      for (let i = 0; i < cl.count; i++) {
        let x = cl.xs[i] + cl.speeds[i] * dt * motion;
        if (x > 195) x -= 390;
        cl.xs[i] = x;
        const bob = Math.sin(tm * 0.35 + cl.phases[i]) * 0.55;
        sc.pos.set(x, cl.ys[i] + bob, cl.zs[i]);
        sc.euler.set(cl.rxs[i], cl.rys[i], 0);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(cl.sxs[i], cl.sys[i], cl.szs[i]);
        sc.mat.compose(sc.pos, sc.quat, sc.scl);
        cl.inst.setMatrixAt(i, sc.mat);
      }
      cl.inst.instanceMatrix.needsUpdate = true;

      // 4. Advance curved Ring Rain & backlit E-Ring ice glimmer shaders
      st.particles.rainMat.uniforms.uTime.value = tm;
      st.particles.eMat.uniforms.uTime.value = tm;

      // 5. Gently glide Shepherd Moons along the high ring arc & breathe Enceladus plume
      const mn = st.moons;
      const panAng = -0.35 + Math.sin(tm * 0.032) * 0.42;
      mn.pan.position.set(Math.sin(panAng) * 188, 62 + Math.cos(panAng) * 18, -Math.cos(panAng) * 188 - 18);
      mn.pan.rotation.y = tm * 0.22;

      const promAng = 0.22 + Math.sin(tm * 0.025 + 1.4) * 0.38;
      mn.prometheus.position.set(Math.sin(promAng) * 204, 72 + Math.cos(promAng) * 16, -Math.cos(promAng) * 204 - 16);
      mn.prometheus.rotation.y = -tm * 0.18;

      mn.enceladus.rotation.y = tm * 0.08;
      mn.plumeMat.opacity = 0.28 + 0.10 * Math.sin(tm * 1.5);
      if (ctx.surface?.camPos) {
        mn.panGlow.lookAt(ctx.surface.camPos);
        mn.promGlow.lookAt(ctx.surface.camPos);
        mn.encHalo.lookAt(ctx.surface.camPos);
      }

      // 6. Animate Ring-Rain & Diamond-Hail Collector Basin
      const col = st.collector;
      if (col.activeT > 0) col.activeT = Math.max(0, col.activeT - dt);
      const colEnv = col.activeT > 0 ? Math.sin((col.activeT / col.activeDur) * Math.PI) : 0;
      col.funnelMat.uniforms.uTime.value = tm;
      col.funnelMat.uniforms.uPower.value = 0.10 + colEnv * 0.68;

      for (let i = 0; i < col.tineTips.length; i++) {
        col.tineTips[i].rotation.y = tm * (1.5 + colEnv * 4.5) + i;
      }

      if (col.activeT > 0) {
        const waveU = 1.0 - (col.activeT / col.activeDur);
        const pulseU = (waveU * 2.5) % 1.0;
        col.waveRing.visible = true;
        col.waveRing.scale.setScalar(1.0 + pulseU * 2.4);
        col.waveMat.opacity = (1.0 - pulseU) * 0.65 * colEnv;
      } else {
        col.waveRing.visible = false;
      }

      // Update 24 spiraling diamond & ring-ice shards descending into the collector bowl
      col.shardMat.uniforms.uOpacity.value = 0.38 + colEnv * 0.57;
      for (let i = 0; i < col.shardCount; i++) {
        const activeShard = i < 5 || colEnv > 0.04;
        if (!activeShard) {
          sc.pos.set(0, -20, 0);
          sc.scl.set(0.001, 0.001, 0.001);
          sc.quat.set(0, 0, 0, 1);
          sc.mat.compose(sc.pos, sc.quat, sc.scl);
          col.shardInst.setMatrixAt(i, sc.mat);
          continue;
        }
        const spd = col.shardSpeed[i] * (0.45 + colEnv * 1.45);
        const u = (col.shardPhase[i] + tm * spd) % 1.0;
        // Spiral smoothly down the funnel from y=10.5 cleanly into the collector bowl at y=1.18
        const y = 10.6 - u * 9.45;
        const rad = (1.0 - u) * 2.45 + 0.18 + Math.sin(u * Math.PI) * 0.35;
        const ang = col.shardAngle[i] + u * (4.2 + colEnv * 3.5);
        const sizeFade = (u < 0.12 ? u / 0.12 : (u > 0.88 ? (1.0 - u) / 0.12 : 1.0));
        const s = col.shardScale[i] * sizeFade * (0.78 + colEnv * 0.55);

        sc.pos.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        sc.euler.set(tm * 2.6 + i, ang, tm * 1.9 + i * 0.7);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(s * 0.82, s * 1.45, s * 0.82);
        sc.mat.compose(sc.pos, sc.quat, sc.scl);
        col.shardInst.setMatrixAt(i, sc.mat);
      }
      col.shardInst.instanceMatrix.needsUpdate = true;

      // 7. Animate Cassini Grand Finale Telemetry Dish & Holographic Ring Profile
      const d = st.dish;
      if (d.scanT > 0) d.scanT = Math.max(0, d.scanT - dt);
      const scanEnv = d.scanT > 0 ? Math.min(1, Math.sin((d.scanT / d.scanDur) * Math.PI) * 1.45) : 0;

      if (d.scanT > 0) {
        const prog = 1.0 - (d.scanT / d.scanDur);
        // Sweep dish smoothly across Saturn's overhead Ring Arch!
        d.yawPivot.rotation.y = Math.sin(prog * TAU * 0.9 - 0.6) * 0.68;
        d.pitchPivot.rotation.x = -0.58 + Math.sin(prog * Math.PI * 2.0) * 0.18;

        d.radarBeam.visible = true;
        d.beamMat.uniforms.uTime.value = tm;
        d.beamMat.uniforms.uPower.value = scanEnv * 0.78;

        d.holoGroup.visible = true;
        const unfold = Math.min(1, prog * 6.5) * Math.min(1, (1.0 - prog) * 6.5);
        d.holoGroup.scale.set(0.85 + 0.15 * unfold, 0.12 + 0.88 * unfold, 1);
        d.holoMat.opacity = unfold * 0.92;
        d.scanCursor.position.x = -1.86 + ((prog * 2.0) % 1.0) * 3.72;
        d.cursorMat.opacity = unfold * 0.85;
      } else {
        // Gentle idle ring-tracking sway
        d.yawPivot.rotation.y = Math.sin(tm * 0.22) * 0.26;
        d.pitchPivot.rotation.x = -0.50 + Math.cos(tm * 0.18) * 0.05;
        d.radarBeam.visible = false;
        d.holoGroup.visible = false;
      }
      d.feedCore.scale.setScalar(0.12 + 0.025 * Math.sin(tm * 3.2) + scanEnv * 0.05);
    }
  });
})();
