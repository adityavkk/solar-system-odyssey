// ============================================================================
// 03c-comet-radar.js — Halley's Comet (dark nucleus, GPU ion + dust tails,
// surfable ice shards) and the orrery radar. Mixed into SolarWorld.
// ============================================================================
// High-resolution sculpted bilobed Giotto/Halley carbonaceous potato geometry
// (48x32 sphere with welded UV seam & pole normals, peanut waist, 3-octave FBM crags & 4 smooth impact craters).
function _buildHalleyNucleusGeo() {
  const segW = 48, segH = 32;
  const geo = new THREE.SphereGeometry(1, segW, segH);
  const pos = geo.attributes.position;
  const count = pos.count;
  const craterAttr = new Float32Array(count);

  const hash3 = (ix, iy, iz) => {
    const s = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const noise3 = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const n000 = hash3(ix, iy, iz),         n100 = hash3(ix + 1, iy, iz);
    const n010 = hash3(ix, iy + 1, iz),     n110 = hash3(ix + 1, iy + 1, iz);
    const n001 = hash3(ix, iy, iz + 1),     n101 = hash3(ix + 1, iy, iz + 1);
    const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
    const nx00 = n000 + (n100 - n000) * fx, nx10 = n010 + (n110 - n010) * fx;
    const nx01 = n001 + (n101 - n001) * fx, nx11 = n011 + (n111 - n011) * fx;
    const nxy0 = nx00 + (nx10 - nx00) * fy, nxy1 = nx01 + (nx11 - nx01) * fy;
    return nxy0 + (nxy1 - nxy0) * fz;
  };
  const fbm3 = (x, y, z) =>
    (noise3(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.56 +
    (noise3(x * 5.1 + 11.3, y * 5.1 + 4.7, z * 5.1 + 8.9) - 0.5) * 0.29 +
    (noise3(x * 10.4 + 27.7, y * 10.4 + 19.1, z * 10.4 + 3.5) - 0.5) * 0.15;

  // 4 smooth impact craters (Giotto-style depressions + raised ejecta rims)
  const rawCraters = [
    { dir: [ 0.58,  0.34,  0.74], r: 0.36, depth: 0.145, rim: 0.034 },
    { dir: [-0.62,  0.22, -0.75], r: 0.32, depth: 0.125, rim: 0.028 },
    { dir: [ 0.22, -0.72,  0.66], r: 0.28, depth: 0.115, rim: 0.026 },
    { dir: [-0.46,  0.76,  0.46], r: 0.25, depth: 0.105, rim: 0.022 }
  ];
  const craters = rawCraters.map(c => {
    const l = Math.hypot(c.dir[0], c.dir[1], c.dir[2]) || 1;
    return { x: c.dir[0] / l, y: c.dir[1] / l, z: c.dir[2] / l, r: c.r, depth: c.depth, rim: c.rim };
  });

  const evalVertex = (nx, ny, nz) => {
    // Asymmetric bilobed Giotto/Halley peanut silhouette (15 x 8 x 8 km aspect)
    const waist = Math.exp(-Math.pow((nz + 0.06) / 0.34, 2));
    const lobeLat = 1.0 - 0.34 * waist + 0.085 * nz;
    const fbm = fbm3(nx, ny, nz);
    const ridge = 1.0 - Math.abs(noise3(nx * 3.8 + 5.7, ny * 3.8 + 2.3, nz * 3.8 + 9.1) * 2.0 - 1.0);
    let disp = 1.0 + fbm * 0.24 + (ridge - 0.5) * 0.075;

    let craterExposure = waist * 0.55;
    for (let k = 0; k < craters.length; k++) {
      const c = craters[k];
      const dot = Math.max(-1, Math.min(1, nx * c.x + ny * c.y + nz * c.z));
      const q = Math.acos(dot) / c.r;
      if (q < 1.0) {
        const bowl = Math.pow(1.0 - q * q, 1.6);
        disp -= c.depth * bowl;
        // Steep crater inner wall exposes bright water-ice veins
        craterExposure = Math.max(craterExposure, Math.sin(q * Math.PI) * 0.92);
      }
      if (q > 0.70 && q < 1.48) {
        const rimBump = Math.exp(-Math.pow((q - 1.02) / 0.22, 2));
        disp += c.rim * rimBump;
        craterExposure = Math.max(craterExposure, rimBump * 0.72);
      }
    }

    // Gentle organic spine S-bend so silhouette feels authentically irregular from every angle
    const bendX = 0.072 * Math.sin(nz * 2.4) + 0.036 * (nz * nz - 0.3);
    const bendY = 0.052 * Math.cos(nz * 2.1 - 0.5);
    const vx = (nx * 0.68 * lobeLat + bendX) * disp;
    const vy = (ny * 0.58 * lobeLat + bendY) * disp;
    const vz = (nz * 1.12) * disp;
    return [vx, vy, vz, Math.max(0, Math.min(1, craterExposure))];
  };

  for (let i = 0; i < count; i++) {
    const ox = pos.getX(i), oy = pos.getY(i), oz = pos.getZ(i);
    const len = Math.hypot(ox, oy, oz) || 1;
    const [vx, vy, vz, cExp] = evalVertex(ox / len, oy / len, oz / len);
    pos.setXYZ(i, vx, vy, vz);
    craterAttr[i] = cExp;
  }

  // Explicitly weld UV seam (ix = segW -> ix = 0) & both poles to guarantee zero cracks
  const rowStride = segW + 1;
  for (let iy = 0; iy <= segH; iy++) {
    const i0 = iy * rowStride;
    const iLast = i0 + segW;
    pos.setXYZ(iLast, pos.getX(i0), pos.getY(i0), pos.getZ(i0));
    craterAttr[iLast] = craterAttr[i0];
  }
  const [npx, npy, npz, npc] = evalVertex(0, 1, 0);
  const [spx, spy, spz, spc] = evalVertex(0, -1, 0);
  const southStart = segH * rowStride;
  for (let ix = 0; ix <= segW; ix++) {
    pos.setXYZ(ix, npx, npy, npz);
    craterAttr[ix] = npc;
    pos.setXYZ(southStart + ix, spx, spy, spz);
    craterAttr[southStart + ix] = spc;
  }
  pos.needsUpdate = true;

  geo.computeVertexNormals();
  // Weld computed normals across the UV seam & poles for 100% seamless shading
  const norm = geo.attributes.normal;
  for (let iy = 1; iy < segH; iy++) {
    const i0 = iy * rowStride;
    const iLast = i0 + segW;
    const nx = norm.getX(i0) + norm.getX(iLast);
    const ny = norm.getY(i0) + norm.getY(iLast);
    const nz = norm.getZ(i0) + norm.getZ(iLast);
    const nl = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / nl, ny / nl, nz / nl);
    norm.setXYZ(iLast, nx / nl, ny / nl, nz / nl);
  }
  for (const rowOff of [0, southStart]) {
    let nx = 0, ny = 0, nz = 0;
    for (let ix = 0; ix < segW; ix++) {
      nx += norm.getX(rowOff + ix);
      ny += norm.getY(rowOff + ix);
      nz += norm.getZ(rowOff + ix);
    }
    const nl = Math.hypot(nx, ny, nz) || 1;
    for (let ix = 0; ix <= segW; ix++) {
      norm.setXYZ(rowOff + ix, nx / nl, ny / nl, nz / nl);
    }
  }
  norm.needsUpdate = true;
  geo.setAttribute('aCrater', new THREE.Float32BufferAttribute(craterAttr, 1));
  return geo;
}

// Matte dark charcoal-grey carbonaceous crust with exposed crystalline icy-blue cliff veins
// (dramatic & crisp BOTH dormant at 34.9 AU in 2026 AND active cryogeyser core at 0.59 AU in 2061!).
function _makeHalleyNucleusMat() {
  const sunUniform = typeof PLANET_SUN !== 'undefined' ? PLANET_SUN : { value: new THREE.Vector3(0, 0, 0) };
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x262930) },
      uIceColor: { value: new THREE.Color(0x8ae6ff) },
      uEmissive: { value: new THREE.Color(0x7ce6ff).multiplyScalar(0.02) },
      uRimColor: { value: new THREE.Color(0xdcf6ff) },
      uRimStrength: { value: 0.28 },
      uActivity: { value: 0.0 },
      uSunPos: sunUniform
    },
    vertexShader: `
      attribute float aCrater;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vLocalNorm;
      varying float vCrater;
      void main() {
        vLocalPos = position;
        vLocalNorm = normalize(normal);
        vCrater = aCrater;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uIceColor;
      uniform vec3 uEmissive;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uActivity;
      uniform vec3 uSunPos;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vLocalNorm;
      varying float vCrater;

      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 toSun = uSunPos - vWorldPos;
        vec3 L = length(toSun) > 0.001 ? normalize(toSun) : normalize(vec3(0.6, 0.5, 0.6));

        // High-frequency 3D carbonaceous regolith mottling & fractured cliff micro-detail
        vec3 p = vLocalPos;
        float reg1 = n3(p * 6.5);
        float reg2 = n3(p * 15.0 + vec3(4.3, 9.1, 2.7));
        float reg3 = n3(p * 32.0 + vec3(11.7, 3.4, 7.2));
        float grit = reg1 * 0.52 + reg2 * 0.32 + reg3 * 0.16;

        // Exposed icy-blue cliff veins: narrow fracture seams along crater scarps (strictly sun-lit!)
        float frac1 = 1.0 - abs(n3(p * 5.4 + vec3(2.1, 6.4, 1.3)) * 2.0 - 1.0);
        float frac2 = 1.0 - abs(n3(p * 11.2 + vec3(8.5, 1.9, 5.7)) * 2.0 - 1.0);
        float veinCore = pow(clamp(frac1, 0.0, 1.0), 9.0) * 0.85 + pow(clamp(frac2, 0.0, 1.0), 10.0) * 0.55;
        float scarpMask = clamp(vCrater * 1.05 + smoothstep(0.55, 0.94, abs(vLocalNorm.y)) * 0.18, 0.0, 1.0);
        float veinMask = clamp(smoothstep(0.42, 0.82, veinCore) * (0.20 + 0.80 * scarpMask), 0.0, 1.0);

        // Authentic dark carbonaceous crust (~0.04 Giotto albedo) with narrow frost veins only on sunlit vents
        float ndl = dot(N, L);
        float diffuse = max(ndl, 0.0);
        float sunFace = smoothstep(-0.08, 0.42, ndl);
        vec3 charcoal = uColor * (0.42 + grit * 0.48) * (1.0 - vCrater * 0.18);
        vec3 iceTint = mix(vec3(0.58, 0.68, 0.78), vec3(0.84, 0.94, 1.0), uActivity);
        vec3 albedo = mix(charcoal, iceTint, veinMask * mix(0.14, 0.52, uActivity) * (0.20 + 0.80 * sunFace));

        // Real solar illumination + restrained dark-space rim so shadow side stays authentically dark rock
        float wrap = max((ndl + 0.16) / 1.16, 0.0);
        vec3 hemi = mix(vec3(0.035, 0.042, 0.056), vec3(0.11, 0.13, 0.17), N.y * 0.5 + 0.5);
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float rockSpec = pow(ndh, 14.0) * 0.04 * (1.0 - veinMask);
        float iceSpec = pow(ndh, 64.0) * (0.08 + 0.48 * uActivity) * veinMask * sunFace;
        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.4);

        // Active sublimation vents glow ONLY on sunlit active faces near perihelion (zero glow on dormant 35 AU night side!)
        vec3 veinGlow = uIceColor * veinMask * (0.38 * uActivity) * sunFace;
        vec3 lit = albedo * (hemi + wrap * 0.96 + diffuse * 0.34)
                 + vec3(0.85, 0.95, 1.0) * (rockSpec + iceSpec) * (0.15 + 0.85 * diffuse)
                 + uRimColor * fresnel * (uRimStrength * 0.55 + 0.045) * (0.25 + 0.75 * sunFace)
                 + veinGlow
                 + uEmissive * (0.14 + 0.32 * veinMask) * sunFace;
        gl_FragColor = vec4(lit, 1.0);
      }`
  });
}

Object.assign(SolarWorld.prototype, {
  // Halley's Comet: sculpted high-res bilobed Giotto/Halley carbonaceous potato nucleus,
  // glowing coma and GPU particle ion + dust tails long and wide enough to fly through (tail surfing).
  buildHalleyComet() {
    const group = new THREE.Group();
    group.visible = !(typeof window !== 'undefined' && window.EngineConfig?.v?.showComet === false);
    this.scene.add(group);
    const nucleusGeo = _buildHalleyNucleusGeo();
    const nucleusMat = _makeHalleyNucleusMat();
    const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
    nucleus.userData.isSculptedNucleus = true;
    nucleus.userData.bodyId = 'comet';
    group.add(nucleus);
    const coma = makeCoronaSprite(12, 0x6fe6ff, 0.85);
    group.add(coma);
    this.cometTailPivot = new THREE.Group();
    group.add(this.cometTailPivot);
    this.cometIon = buildCometTail('ion', 1100);
    this.cometDust = buildCometTail('dust', 900);
    this.cometTailPivot.add(this.cometIon, this.cometDust);
    // Crisp volumetric anti-solar twin tail beams (razor-straight blue ion beam + broader golden dust veil)
    this._buildHalleyTailVolumetrics();
    // Sun-facing active sublimation cryo-jets anchored on sunlit hemisphere of Halley's nucleus
    this._buildHalleyCryoJets(group);
    // Reusable scratch vectors for exact anti-solar tail orientation (zero per-frame GC)
    this._cometAwayDir = new THREE.Vector3(0, 0, 1);
    this._cometSunDir = new THREE.Vector3(0, 0, -1);
    this._cometZAxis = new THREE.Vector3(0, 0, 1);
    // Collectible cometary ice shards ride inside the tail
    this.cometShards = [];
    const shardMat = markShared(iceShardMat(0xa8f4ff));
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(GEO_SHARD, shardMat);
      const z = 10 + i * 6.2;
      const a = i * 2.4, r = cometTailRadius(z) * 0.45;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.3, z);
      m.userData.home = m.position.clone();
      m.scale.setScalar(0.85);
      this.cometTailPivot.add(m);
      this.cometShards.push({ mesh: m, taken: false, respawn: 0, k: i });
    }

    // v4: Clean deep-space silhouette (no floating 3D pill label; shown via EVE bracket & Overview)

    const rec = {
      id: 'comet',
      def: {
        id: 'comet', name: "Halley's Comet", kind: 'Periodic Comet',
        au: '0.59 – 35 AU', diameter: '11 km nucleus', moonsCount: '0', dayLen: '53 hours', yearLen: '75.3 Earth years',
        gravity: '0.0001g', temp: '-70 to 77 °C',
        fact: 'Halley’s Comet is a cosmic snowball whose shimmering tails ALWAYS point directly away from the Sun, pushed by solar wind!'
      },
      group, mesh: nucleus, angle: 0.65, radius: 1.35,
      trueHelioAU: 34.93, cometaryActivity: 0, _ephemerisInit: false,
      worldPos: new THREE.Vector3(), _prevWorldPos: new THREE.Vector3()
    };
    this.cometRec = rec;
    this.bodies.set('comet', rec);

    // Delicate icy-cyan 3D elliptical orbit hairline for Halley's Comet (0.59 AU perihelion -> 35.1 AU aphelion)
    if (typeof makeEllipticalOrbitGeo === 'function' && typeof makeOrbitTrackMat === 'function') {
      const cOpMul = 0.45;
      const cTrack = new THREE.Mesh(
        makeEllipticalOrbitGeo('comet', 0, 26, 360),
        makeOrbitTrackMat(0x6ee7ff, ORBIT_TRACK_OPACITY.quiet * cOpMul, 1.15, rec.radius, 0, true)
      );
      cTrack.renderOrder = 0;
      cTrack.frustumCulled = false;
      cTrack.userData.opMul = cOpMul;
      cTrack.userData.bodyId = 'comet';
      cTrack.visible = this.orbitsEnabled;
      this.scene.add(cTrack);
      this.orbitRings.push(cTrack);
      this.cometTrack = cTrack;
    }

    this.updateCometFromEpoch(this.epochDate);
    rec._prevWorldPos.copy(rec.worldPos);
  },

  // Crisp volumetric anti-solar twin tails (electric-blue ion streamer + curved golden-white dust veil)
  _buildHalleyTailVolumetrics() {
    if (!this.cometTailPivot) return;
    const tUni = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 };

    // 1. Electric-blue razor-straight Ion Tail volumetric cone (+Z = strictly anti-solar, flares 0.32 -> 3.6)
    const ionGeo = markShared(new THREE.CylinderGeometry(3.6, 0.32, 1, 24, 16, true));
    ionGeo.rotateX(Math.PI * 0.5);
    ionGeo.translate(0, 0, 0.5);
    const ionMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: tUni,
        uActivity: { value: 0.0 },
        uColorCore: { value: new THREE.Color(0x9ff2ff) },
        uColorOuter: { value: new THREE.Color(0x2da8ff) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uActivity;
        uniform vec3 uColorCore;
        uniform vec3 uColorOuter;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uActivity <= 0.01) discard;
          // uv.y runs 0 (nucleus at z=0) -> 1 (far anti-solar tip at z=1) after rotateX(+PI/2) + translateZ(0.5)
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edgeSoft = pow(abs(dot(N, V)), 1.35);
          float headFade = smoothstep(0.0, 0.06, along);
          float tailFade = pow(max(1.0 - along, 0.0), 1.65);
          float rayA = 0.65 + 0.35 * sin(vUv.x * 25.1327 + uTime * 1.8 - along * 11.0);
          float rayB = 0.72 + 0.28 * sin(vUv.x * 50.2654 - uTime * 2.9 - along * 18.0);
          float streamer = rayA * rayB;
          float a = headFade * tailFade * edgeSoft * streamer * uActivity * 0.42;
          if (a < 0.003) discard;
          vec3 col = mix(uColorOuter, uColorCore, smoothstep(0.55, 0.02, along) * (0.65 + 0.35 * edgeSoft));
          gl_FragColor = vec4(col * a * 1.45, clamp(a, 0.0, 0.85));
        }`
    });
    const ionBeam = new THREE.Mesh(ionGeo, ionMat);
    ionBeam.frustumCulled = false;
    ionBeam.renderOrder = 1;
    ionBeam.visible = false;
    this.cometTailPivot.add(ionBeam);
    this.cometIonBeam = ionBeam;

    // 2. Broader gently curved warm golden-white Dust Tail volumetric veil (flares 0.45 -> 7.2)
    const dustGeo = markShared(new THREE.CylinderGeometry(7.2, 0.45, 1, 24, 18, true));
    dustGeo.rotateX(Math.PI * 0.5);
    dustGeo.translate(0, 0, 0.5);
    // Gently curve the dust veil laterally along +X (matching buildCometTail dust curvature uCurve = 0.012)
    const dPos = dustGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      const z = dPos.getZ(i);
      dPos.setX(i, dPos.getX(i) + z * z * 8.5);
      dPos.setY(i, dPos.getY(i) * 0.72);
    }
    dPos.needsUpdate = true;
    dustGeo.computeVertexNormals();
    const dustMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: tUni,
        uActivity: { value: 0.0 },
        uColorA: { value: new THREE.Color(0xfff1cf) },
        uColorB: { value: new THREE.Color(0xf4b96c) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uActivity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uActivity <= 0.01) discard;
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edgeSoft = pow(abs(dot(N, V)), 1.5);
          float headFade = smoothstep(0.0, 0.08, along);
          float tailFade = pow(max(1.0 - along, 0.0), 1.9);
          float wisp = 0.74 + 0.26 * sin(vUv.x * 18.8495 - along * 8.0 - uTime * 1.1);
          float a = headFade * tailFade * edgeSoft * wisp * uActivity * 0.28;
          if (a < 0.003) discard;
          vec3 col = mix(uColorB, uColorA, smoothstep(0.65, 0.05, along));
          gl_FragColor = vec4(col * a * 1.25, clamp(a, 0.0, 0.65));
        }`
    });
    const dustVeil = new THREE.Mesh(dustGeo, dustMat);
    dustVeil.frustumCulled = false;
    dustVeil.renderOrder = 1;
    dustVeil.visible = false;
    this.cometTailPivot.add(dustVeil);
    this.cometDustVeil = dustVeil;
  },

  // Sun-facing localized outgassing cryo-jets on Halley's Comet (auto-hidden when dormant)
  _buildHalleyCryoJets(parentGroup) {
    const tUni = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 };
    const pivot = new THREE.Group();
    pivot.visible = false;
    parentGroup.add(pivot);
    const jetGeo = markShared(new THREE.CylinderGeometry(0.68, 0.07, 1.0, 14, 6, true));
    jetGeo.rotateX(Math.PI * 0.5);
    jetGeo.translate(0, 0, 0.5);
    const jetMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      uniforms: {
        uTime: tUni,
        uActivity: { value: 0.0 },
        uColor: { value: new THREE.Color(0x9cf4ff) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uActivity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          if (uActivity <= 0.02) discard;
          float along = clamp(vUv.y, 0.0, 1.0);
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float soft = pow(abs(dot(N, V)), 1.15);
          float pulse = 0.72 + 0.28 * sin(uTime * 5.2 - along * 12.0 + vUv.x * 12.566);
          float fade = smoothstep(0.0, 0.10, along) * pow(max(1.0 - along, 0.0), 1.7);
          float a = fade * soft * pulse * uActivity * 0.58;
          if (a < 0.004) discard;
          vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), smoothstep(0.45, 0.0, along));
          gl_FragColor = vec4(col * a * 1.4, clamp(a, 0.0, 0.85));
        }`
    });
    const specs = [
      { pos: [ 0.08,  0.14, 0.82], rot: [ 0.14,  0.08, 0], len: 3.4, rad: 0.85 },
      { pos: [-0.34,  0.10, 0.64], rot: [ 0.10, -0.44, 0], len: 2.7, rad: 0.72 },
      { pos: [ 0.30, -0.18, 0.68], rot: [-0.26,  0.38, 0], len: 2.5, rad: 0.68 }
    ];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const jm = new THREE.Mesh(jetGeo, jetMat);
      jm.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      jm.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
      jm.scale.set(sp.rad, sp.rad, sp.len);
      jm.frustumCulled = false;
      jm.renderOrder = 1;
      pivot.add(jm);
    }
    this.cometJetPivot = pivot;
    this.cometJetMat = jetMat;
  },

  // Orient comet tails strictly AWAY from the Sun (0,0,0) and cryo-jets strictly TOWARD the Sun
  _orientCometTails(rec) {
    if (!rec || !rec.worldPos || rec.worldPos.lengthSq() <= 1e-4) return;
    const awayDir = (this._cometAwayDir || (this._cometAwayDir = new THREE.Vector3())).copy(rec.worldPos).normalize();
    const zAxis = this._cometZAxis || (this._cometZAxis = new THREE.Vector3(0, 0, 1));
    if (this.cometTailPivot) {
      this.cometTailPivot.quaternion.setFromUnitVectors(zAxis, awayDir);
    }
    if (this.cometJetPivot) {
      const sunDir = (this._cometSunDir || (this._cometSunDir = new THREE.Vector3())).copy(awayDir).negate();
      this.cometJetPivot.quaternion.setFromUnitVectors(zAxis, sunDir);
    }
  },

  // Expose active flyable comet target (integrates cleanly with window.CosmicEvents)
  getActiveCometTarget() {
    if (typeof window !== 'undefined' && window.CosmicEvents && typeof window.CosmicEvents.getCometTarget === 'function') {
      const t = window.CosmicEvents.getCometTarget();
      if (t) return t;
    }
    return this.cometRec || null;
  },

  // Tail surfing: ship position in tail space, shard pickups and respawns.
  updateCometTail(dt, t, shipPos, magnetR, cb) {
    if (typeof window !== 'undefined' && window.EngineConfig?.v?.showComet === false) {
      if (this.cometRec?.group) this.cometRec.group.visible = false;
      return false;
    }
    const activity = this.cometRec?.cometaryActivity ?? 0;
    // Keep twin anti-solar tails & sun-facing jets strictly oriented every frame
    if (this.cometRec) this._orientCometTails(this.cometRec);
    if (activity < 0.05) {
      for (const s of this.cometShards) {
        if (s.mesh) s.mesh.visible = false;
      }
      return false;
    }
    const piv = this.cometTailPivot;
    piv.updateMatrixWorld(true);
    const local = piv.worldToLocal(this._tmpV.copy(shipPos));
    const tailLen = COMET_TAIL_LEN * lerp(0.12, 1.0, activity);
    const inTail = local.z > 1 && local.z < tailLen && Math.hypot(local.x, local.y * 1.3) < cometTailRadius(local.z) * 1.05;
    for (const s of this.cometShards) {
      const m = s.mesh;
      if (activity < 0.15) {
        if (m) m.visible = false;
        continue;
      }
      if (s.taken) {
        s.respawn -= dt;
        if (s.respawn <= 0) { s.taken = false; m.visible = true; m.position.copy(m.userData.home); m.scale.setScalar(0.85); }
        continue;
      }
      m.visible = true;
      m.rotation.set(t * 1.3 + s.k, t * 0.9, t * 0.7 + s.k);
      const d = m.position.distanceTo(local);
      if (d < magnetR) m.position.lerp(local, clamp(dt * 6, 0, 1));
      else m.position.lerp(m.userData.home, clamp(dt * 1.5, 0, 1));
      if (d < 2.8) {
        s.taken = true; s.respawn = 22; m.visible = false;
        cb.onShard?.(piv.localToWorld(m.position.clone()));
      }
    }
    return inTail;
  },

  getCometPos(dateOrAngle) {
    if (dateOrAngle instanceof Date || typeof dateOrAngle === 'string') {
      const st = typeof _j2000State === 'function' ? _j2000State('comet', dateOrAngle) : null;
      if (st) {
        if (typeof _j2000OrbitPos3D === 'function') {
          return _j2000OrbitPos3D('comet', st.angle, st.rAU, 0, new THREE.Vector3(), st);
        }
        const rScene = typeof realAUToSceneRadius === 'function'
          ? realAUToSceneRadius(st.rAU)
          : (74 * ORBIT_SCALE * Math.pow(Math.max(0.1, st.rAU), 0.45));
        if (typeof st.xEcl === 'number') {
          if (typeof eclToScene === 'function') return eclToScene(st.xEcl * rScene, st.yEcl * rScene, st.zEcl * rScene, new THREE.Vector3());
          return new THREE.Vector3(st.xEcl * rScene, st.zEcl * rScene, -st.yEcl * rScene);
        }
        if (typeof eclToSceneLonLat === 'function') return eclToSceneLonLat(st.angle, 0, rScene, new THREE.Vector3());
        return new THREE.Vector3(Math.cos(st.angle) * rScene, 0, -Math.sin(st.angle) * rScene);
      }
    }
    return this.cometRec?.worldPos ? this.cometRec.worldPos.clone() : new THREE.Vector3(4000, 0, 0);
  },

  // Authoritative 1P/Halley Keplerian ephemeris + physically authentic solar-distance coma/tail activity:
  //   - At 34.9 AU (Dec 2026 near aphelion): activity = 0.0 -> crisp dormant dark-ice potato nucleus (zero coma/tail)
  //   - At 0.59 AU (Jul 2061 perihelion):    activity = 1.0 -> full luminous cyan coma & anti-sunward ion + dust tails
  updateCometFromEpoch(date = this.epochDate) {
    const rec = this.cometRec;
    if (!rec) return null;
    const showComet = !(typeof window !== 'undefined' && window.EngineConfig?.v?.showComet === false);
    rec.group.visible = showComet;
    if (this.cometTrack) {
      const trOp = this.cometTrack.material?.uniforms?.uOpacity?.value ?? 1;
      this.cometTrack.visible = showComet && (this.orbitsEnabled || this._tacticalOrbits) && trOp > 0.01;
    }
    const st = typeof _j2000State === 'function' ? _j2000State('comet', date || this.epochDate) : null;
    if (!st) return null;
    const rAU = st.rAU;
    if (typeof _j2000OrbitPos3D === 'function') {
      _j2000OrbitPos3D('comet', st.angle, rAU, 0, rec.group.position, st);
    } else {
      const rScene = typeof realAUToSceneRadius === 'function'
        ? realAUToSceneRadius(rAU)
        : (74 * ORBIT_SCALE * Math.pow(Math.max(0.1, rAU), 0.45));
      if (typeof st.xEcl === 'number') {
        if (typeof eclToScene === 'function') eclToScene(st.xEcl * rScene, st.yEcl * rScene, st.zEcl * rScene, rec.group.position);
        else rec.group.position.set(st.xEcl * rScene, st.zEcl * rScene, -st.yEcl * rScene);
      } else {
        if (typeof eclToSceneLonLat === 'function') eclToSceneLonLat(st.angle, 0, rScene, rec.group.position);
        else rec.group.position.set(Math.cos(st.angle) * rScene, 0, -Math.sin(st.angle) * rScene);
      }
    }

    rec.angle = st.angle;
    rec.lat = st.lat || 0;
    rec.trueHelioAU = rAU;
    rec.worldPos.copy(rec.group.position);
    rec._ephemerisInit = true;
    if (this.cometTrack?.material?.uniforms?.uBodyPos) {
      this.cometTrack.material.uniforms.uBodyPos.value.copy(rec.worldPos);
    }

    const activity = clamp((5.0 - rAU) / 3.8, 0.0, 1.0);
    rec.cometaryActivity = activity;

    // Scale coma billboard smoothly from dormant (0 at >= 5 AU) to full luminous cyan coma (1 at <= 1.2 AU)
    if (this.cometComa) {
      this.cometComa.visible = activity > 0.01;
      if (this.cometComa.material?.uniforms?.uStrength) {
        this.cometComa.material.uniforms.uStrength.value = 0.92 * activity;
      }
      this.cometComa.scale.setScalar(lerp(2.0, 10.8, Math.sqrt(activity)));
    }
    // Scale ion & dust tails smoothly with heliocentric solar heating
    const tailLen = COMET_TAIL_LEN * lerp(0.12, 1.0, activity);
    if (this.cometIon) {
      this.cometIon.visible = activity > 0.02;
      if (this.cometIon.material?.uniforms?.uBright) this.cometIon.material.uniforms.uBright.value = 1.0 * activity;
      if (this.cometIon.material?.uniforms?.uLen) this.cometIon.material.uniforms.uLen.value = tailLen;
    }
    if (this.cometDust) {
      this.cometDust.visible = activity > 0.02;
      if (this.cometDust.material?.uniforms?.uBright) this.cometDust.material.uniforms.uBright.value = 0.7 * activity;
      if (this.cometDust.material?.uniforms?.uLen) this.cometDust.material.uniforms.uLen.value = tailLen;
    }
    if (this.cometIonBeam) {
      this.cometIonBeam.visible = showComet && activity > 0.02;
      this.cometIonBeam.scale.set(lerp(0.45, 1.0, activity), lerp(0.45, 1.0, activity), tailLen * 0.96);
      if (this.cometIonBeam.material?.uniforms?.uActivity) this.cometIonBeam.material.uniforms.uActivity.value = activity;
    }
    if (this.cometDustVeil) {
      this.cometDustVeil.visible = showComet && activity > 0.02;
      this.cometDustVeil.scale.set(lerp(0.45, 1.0, activity), lerp(0.45, 1.0, activity), tailLen * 0.84);
      if (this.cometDustVeil.material?.uniforms?.uActivity) this.cometDustVeil.material.uniforms.uActivity.value = activity;
    }
    if (this.cometJetPivot) {
      this.cometJetPivot.visible = showComet && activity > 0.04;
      if (this.cometJetMat?.uniforms?.uActivity) this.cometJetMat.uniforms.uActivity.value = activity;
    }
    if (this.cometShards) {
      const showShards = activity >= 0.15;
      for (let i = 0; i < this.cometShards.length; i++) {
        const s = this.cometShards[i];
        if (s.mesh) s.mesh.visible = showShards && !s.taken;
      }
    }
    // Modulate nucleus material from dormant charcoal-ice potato (35 AU) to sunlit icy-sheen coma core (0.59 AU)
    const nu = rec.mesh?.material?.uniforms;
    if (nu) {
      if (nu.uColor?.value && this._cometDormantCol && this._cometActiveCol) {
        nu.uColor.value.copy(this._cometDormantCol).lerp(this._cometActiveCol, activity);
      }
      if (nu.uEmissive?.value && this._cometEmissiveCol) {
        nu.uEmissive.value.copy(this._cometEmissiveCol).multiplyScalar(0.02 + 0.40 * activity);
      }
      if (nu.uRimStrength) {
        nu.uRimStrength.value = lerp(0.28, 0.72, activity);
      }
      if (nu.uActivity) {
        nu.uActivity.value = activity;
      }
    }

    // Point comet tail strictly AWAY from the Sun (0,0,0) and cryo-jets strictly TOWARD the Sun!
    this._orientCometTails(rec);
    if (typeof window !== 'undefined' && window.CosmicEvents && typeof window.CosmicEvents.onHalleyEpochUpdate === 'function') {
      window.CosmicEvents.onHalleyEpochUpdate(this, rec, date || this.epochDate);
    }
    return st;
  },

  updateCometPos() {
    return this.updateCometFromEpoch(this.epochDate);
  },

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
    // Square-root radial projection: Sedna, Voyagers & Planet Nine? fit while the
    // inner planets stay crisp and readable.
    const R = 640 * ORBIT_SCALE, Rpx = w * 0.46;
    const rr = r => Math.min(Math.sqrt(Math.max(0, r) / R), 1.02) * Rpx;
    const P = (x, z) => { const r = Math.hypot(x, z); const k = r > 0.001 ? rr(r) / r : 0; return [cx + x * k, cy + z * k]; };
    const u = w / 160; // design units (v1 was authored at 160px)

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(11, 16, 42, 0.84)';
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(112, 224, 255, 0.45)'; ctx.lineWidth = 2.5 * u; ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 185, 255, 0.24)'; ctx.lineWidth = 1 * u;
    for (const def of SOLAR_BODIES) {
      if (def.orbitR <= 0) continue;
      ctx.beginPath(); ctx.arc(cx, cy, rr(def.orbitR), 0, Math.PI * 2); ctx.stroke();
    }
    // Shaded + stippled Main Asteroid Belt band between Mars & Jupiter
    const abIn = rr(106 * ORBIT_SCALE), abOut = rr(150 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(218, 196, 158, 0.18)';
    ctx.lineWidth = Math.max(2 * u, abOut - abIn);
    ctx.beginPath(); ctx.arc(cx, cy, (abIn + abOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 212, 174, 0.42)';
    ctx.lineWidth = 1.2 * u;
    ctx.setLineDash([1.6 * u, 2.4 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (abIn + abOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    // Shaded + stippled Kuiper Belt band beyond Neptune
    const kbIn = rr(364 * ORBIT_SCALE), kbOut = rr(545 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(135, 200, 245, 0.15)';
    ctx.lineWidth = Math.max(2.4 * u, kbOut - kbIn);
    ctx.beginPath(); ctx.arc(cx, cy, (kbIn + kbOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(162, 216, 255, 0.38)';
    ctx.lineWidth = 1.1 * u;
    ctx.setLineDash([2 * u, 2.8 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (kbIn + kbOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    // Frosted Inner Oort Cloud spherical halo perimeter
    const ocIn = rr(572 * ORBIT_SCALE), ocOut = rr(648 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(168, 182, 255, 0.17)';
    ctx.lineWidth = Math.max(2.2 * u, ocOut - ocIn);
    ctx.beginPath(); ctx.arc(cx, cy, (ocIn + ocOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(196, 212, 255, 0.32)';
    ctx.lineWidth = 1 * u;
    ctx.setLineDash([1.2 * u, 3.2 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (ocIn + ocOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (const rec of this.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      ctx.fillStyle = '#' + rec.def.color.toString(16).padStart(6, '0');
      const r = (rec.id === 'sun' ? 5.5 : Math.max(2.0, Math.sqrt(rec.radius) * 0.72)) * u;
      const [px_, pz_] = P(rec.worldPos.x, rec.worldPos.z);
      ctx.beginPath(); ctx.arc(px_, pz_, r, 0, Math.PI * 2); ctx.fill();
    }

    // Active comets on radar: icy-cyan nucleus blip + crisp anti-solar twin tail streak (Halley + 67P/C-G)
    if (!(typeof window !== 'undefined' && window.EngineConfig?.v?.showComet === false)) {
      const cometBlips = [];
      if (this.cometRec?.worldPos) cometBlips.push({ pos: this.cometRec.worldPos, act: this.cometRec.cometaryActivity || 0 });
      const ceComet = typeof window !== 'undefined' && window.CosmicEvents?.getCometTarget
        ? window.CosmicEvents.getCometTarget('comet_67p')
        : null;
      if (ceComet?.worldPos) cometBlips.push({ pos: ceComet.worldPos, act: ceComet.activity ?? 0.85 });
      for (let i = 0; i < cometBlips.length; i++) {
        const cb = cometBlips[i];
        const [bx, bz] = P(cb.pos.x, cb.pos.z);
        const rLen = Math.hypot(bx - cx, bz - cy);
        if (rLen > 2 * u && cb.act > 0.04) {
          const ux = (bx - cx) / rLen, uz = (bz - cy) / rLen;
          const tLen = (5.5 + 6.5 * Math.min(1, cb.act)) * u;
          ctx.strokeStyle = 'rgba(110, 231, 255, 0.72)';
          ctx.lineWidth = 1.4 * u;
          ctx.beginPath(); ctx.moveTo(bx, bz); ctx.lineTo(bx + ux * tLen, bz + uz * tLen); ctx.stroke();
          // Subtle curved warm dust tail tick
          ctx.strokeStyle = 'rgba(255, 224, 160, 0.45)';
          ctx.lineWidth = 1.1 * u;
          ctx.beginPath();
          ctx.moveTo(bx, bz);
          ctx.lineTo(bx + (ux * 0.92 - uz * 0.24) * tLen * 0.82, bz + (uz * 0.92 + ux * 0.24) * tLen * 0.82);
          ctx.stroke();
        }
        ctx.fillStyle = '#9ef4ff';
        ctx.beginPath(); ctx.arc(bx, bz, 2.2 * u, 0, Math.PI * 2); ctx.fill();
      }
    }

    const [sx, sy] = P(shipPos.x, shipPos.z);

    // Autopilot course line
    if (activeTarget) {
      ctx.strokeStyle = 'rgba(88, 220, 255, 0.85)'; ctx.lineWidth = 1.4 * u; ctx.setLineDash([3 * u, 3 * u]);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(...P(activeTarget.root.position.x, activeTarget.root.position.z)); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mission bases: gold = unexplored, green = complete (they stay on the map)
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
});
