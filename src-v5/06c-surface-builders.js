// ============================================================================
// 06c-surface-builders.js — Scene builders for each planetary surface (terrain
// with baked sun shadows + AO, instanced boulders, cloud decks, landmarks,
// landing zone, samples, weather). Sky + vistas live in 06f. Mixed into
// PlanetSurfaceWorld; everything lives in worldGroup and is disposed by exit().
// ============================================================================
// Tapered keel under each floating deck (wide at the top).
const GEO_DECK_KEEL = markShared(new THREE.CylinderGeometry(1, 0.12, 1, 24, 1));

// Auto-sized world-space landmark/pad badge pill with generous horizontal padding (>= 36px/side)
// and smooth font shrinking so no label on any of the 18 worlds clips.
function makeSurfaceBadgeSprite(text, bg = 'rgba(10,16,38,0.84)', accent = '#55d8ff', worldH = 1.38) {
  const h = 80;
  const outerPad = 10;
  const padX = 36;
  const minW = 320, maxW = 640;
  let fontPx = 27;
  const probe = document.createElement('canvas').getContext('2d');
  const setFont = (c, px) => { c.font = `600 ${px}px Fredoka, system-ui, sans-serif`; };
  setFont(probe, fontPx);
  let tw = probe.measureText(text).width;
  const w = clamp(Math.ceil(tw + (padX + outerPad) * 2), minW, maxW);
  const maxTextW = w - (padX + outerPad) * 2;
  while (tw > maxTextW && fontPx > 16) {
    fontPx = Math.max(16, Math.min(fontPx - 1, Math.floor(fontPx * (maxTextW / tw))));
    setFont(probe, fontPx);
    tw = probe.measureText(text).width;
  }
  const tex = makeCanvasTex(w, h, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(outerPad, 11, cw - outerPad * 2, ch - 22, 29); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f2f7ff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 4;
    setFont(ctx, fontPx);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 1, maxTextW);
    ctx.shadowBlur = 0;
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(worldH * (w / h), worldH, 1);
  return sp;
}

function surfaceTerrainSegs() {
  const forced = PLATFORM.params.get('q') || (SAVE.quality && SAVE.quality !== 'auto' ? SAVE.quality : null);
  const id = forced || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
  return id === 'low' ? 90 : id === 'medium' ? 120 : 150;
}

Object.assign(PlanetSurfaceWorld.prototype, {
  _buildSolidTerrainWorld() {
    const size = 320, segs = surfaceTerrainSegs();
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(this.spec.groundA);
    const cB = new THREE.Color(this.spec.groundB);
    const tmpC = new THREE.Color();
    const featCol = this.spec.features.map(f => [new THREE.Color(f.col), new THREE.Color(f.glow)]);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);
      const t = clamp((y + 4) / 14, 0, 1);
      tmpC.copy(cB).lerp(cA, t);
      // Large-scale albedo patches (dark maria, bright ejecta) break up the plain.
      tmpC.multiplyScalar(0.86 + 0.28 * (fbm2(x * 0.012 + 40, z * 0.012 - 13, 3) * 0.5 + 0.5));
      this.spec.features.forEach((f, k) => {
        const d = Math.hypot(x - f.x, z - f.z);
        if (d >= f.r * 0.95) return;
        const blend = clamp(1 - d / (f.r * 0.95), 0, 1);
        if (f.kind === 'saltcrater' || f.kind === 'heartglacier') tmpC.lerp(featCol[k][0], Math.pow(blend, 0.7) * 0.92);
        else if (f.kind === 'volcano' && d < f.r * 0.25) tmpC.lerp(featCol[k][1], (1 - d / (f.r * 0.25)) * 0.85);
      });
      colors[i * 3] = tmpC.r; colors[i * 3 + 1] = tmpC.g; colors[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this._bakeTerrainLight(geo, size, segs);

    const icyWorld = ['europa', 'pluto', 'haumea', 'eris', 'ceres', 'comet'].includes(this.bodyId);
    const isEuropa = this.bodyId === 'europa';
    const isMars = this.bodyId === 'mars';
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uSunCol: { value: new THREE.Color(this.vista.sunCol) },
        uGlowCol: { value: new THREE.Color(this.vista.glowCol) },
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uCliffCol: { value: new THREE.Color(this.spec.rockCol) },
        uSpec: { value: icyWorld ? 0.55 : 0.14 },
        uEuropa: { value: isEuropa ? 1.0 : 0.0 },
        uMars: { value: isMars ? 1.0 : 0.0 }
      },
      vertexShader: `
        attribute vec3 color;
        attribute float aShade;
        varying vec3 vColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vShade;
        void main() {
          vColor = color;
          vShade = aShade;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor, uCliffCol, uSunCol, uGlowCol;
        uniform float uFogNear, uFogFar, uSpec, uEuropa, uMars;
        varying vec3 vColor, vNormalW, vWorldPos;
        varying float vShade;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float europaBand(vec2 p, vec2 dir, float freq, float phase, float warp) {
          float w = (n2(p * 0.055 + phase) - 0.5) * warp + (n2(p * 0.19 - phase) - 0.5) * (warp * 0.28);
          return abs(sin(dot(p, dir) * freq + phase + w));
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          float dist = length(cameraPosition - vWorldPos);
          // Multi-scale regolith grain, pebbles and strata; faded with distance to avoid shimmer.
          float detailK = 1.0 - smoothstep(30.0, 110.0, dist);
          float g1 = n2(vWorldPos.xz * 0.45);
          float g2 = n2(vWorldPos.xz * 2.1);
          float g3 = n2(vWorldPos.xz * 7.3);
          float strata = sin(vWorldPos.y * 3.8 + g1 * 2.5) * 0.5 + 0.5;
          float micro = ((g1 * 0.55 + g2 * 0.3 + g3 * 0.15) - 0.5) * (0.4 + 0.6 * detailK);
          vec3 Np = normalize(N + vec3(micro * 0.34, 0.0, (g2 - 0.5) * 0.3 * detailK));
          float slope = 1.0 - smoothstep(0.62, 0.90, N.y);
          vec3 albedo = mix(vColor * (0.88 + micro * 0.34), uCliffCol * (0.72 + strata * 0.38), slope * 0.75);
          float specK = uSpec;
          if (uEuropa > 0.5) {
            // Crisp crisscrossing reddish-ochre salt double-ridges & fresh icy-cyan tectonic lineae cracks
            vec2 ep = vWorldPos.xz;
            float farFade = 1.0 - smoothstep(65.0, 175.0, dist);
            float fineFade = 1.0 - smoothstep(38.0, 120.0, dist);
            float b1 = europaBand(ep, vec2(0.92, 0.39), 0.145, 0.7, 1.55);
            float b2 = europaBand(ep, vec2(0.36, -0.93), 0.132, 2.4, 1.45);
            float b3 = europaBand(ep, vec2(-0.74, 0.67), 0.195, 4.1, 1.25);
            float b4 = europaBand(ep, vec2(-0.88, -0.47), 0.245, 1.3, 1.10);
            float major = max(
              1.0 - smoothstep(0.015, 0.155, b1),
              max(1.0 - smoothstep(0.015, 0.145, b2), (1.0 - smoothstep(0.012, 0.115, b3)) * 0.85)
            );
            float coreOchre = max(1.0 - smoothstep(0.0, 0.048, b1), 1.0 - smoothstep(0.0, 0.045, b2));
            float f1 = europaBand(ep, vec2(0.62, 0.78), 0.38, 3.2, 1.35);
            float f2 = europaBand(ep, vec2(0.98, -0.19), 0.44, 5.5, 1.25);
            float cyanCrack = max(
              1.0 - smoothstep(0.004, 0.052, b4),
              max(1.0 - smoothstep(0.003, 0.042, f1), 1.0 - smoothstep(0.003, 0.038, f2)) * fineFade
            );
            vec3 ochreCol = mix(vec3(0.54, 0.24, 0.15), vec3(0.32, 0.12, 0.08), coreOchre);
            vec3 cyanCol = vec3(0.22, 0.74, 0.96);
            albedo = mix(albedo, ochreCol, clamp(major * (0.72 + 0.2 * farFade), 0.0, 0.88));
            albedo = mix(albedo, cyanCol, clamp(cyanCrack * 0.78, 0.0, 0.85));
            // Subtle sunlit edge relief along fracture lips & wet-ice glint inside cyan crevasses
            float ridgeN = (coreOchre - cyanCrack) * 0.28 * farFade;
            Np = normalize(Np + vec3(ridgeN, 0.0, -ridgeN * 0.7));
            specK = uSpec + cyanCrack * 0.55 - major * 0.22;
          }
          float diff = max(dot(Np, L), 0.0) * vShade;
          float aoFloor = mix(0.45, 0.65, uMars);
          float ao = clamp(vShade * 1.4, aoFloor, 1.0);
          float hemiGain = mix(0.5, 0.78, uMars);
          vec3 hemi = mix(uGroundCol, uSkyCol, Np.y * 0.5 + 0.5) * hemiGain * ao;
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(Np, H), 0.0), icyPow()) * max(specK, 0.05) * diff;
          // Backlit rim: grazing ridges facing away from the camera catch the sky glow.
          float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * pow(max(dot(-V, L), 0.0), 2.0);
          float fill = mix(0.1 + 0.06 * Np.y, 0.23 + 0.08 * Np.y, uMars); // soft bounce so airless & Mars shadows stay rich
          vec3 marsBounce = vec3(0.058, 0.024, 0.014) * uMars * (1.0 - clamp(diff, 0.0, 1.0)) * (0.65 + 0.35 * slope);
          vec3 col = albedo * (hemi + fill + diff * uSunCol * 1.05) + marsBounce + vec3(spec) + mix(uGlowCol, uSunCol, 0.5) * albedo * rim * 0.9;
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          float sunHaze = pow(max(dot(-V, L), 0.0), 6.0);
          col = mix(col, uFogColor + uGlowCol * sunHaze * 0.25, fogF);
          gl_FragColor = vec4(col, 1.0);
        }
      `.replace('icyPow()', icyWorld ? '48.0' : '22.0')
    });
    const terrain = new THREE.Mesh(geo, mat);
    terrain.name = 'surface_ground';
    this.worldGroup.add(terrain);

    // Wide tapered outer horizon skirt beyond the 320x320 terrain so high jetpack views near +-118
    // never reveal a floating dark cliff over an empty void (disposed automatically via worldGroup).
    const skirtGeo = new THREE.RingGeometry(152, 460, 48, 8);
    skirtGeo.rotateX(-Math.PI / 2);
    const sPos = skirtGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const ox = sPos.getX(i), oz = sPos.getZ(i);
      const r0 = Math.hypot(ox, oz) || 152;
      const u = clamp((r0 - 152) / (460 - 152), 0, 1);
      const tOut = Math.pow(u, 1.55);
      const nr = 152 + tOut * (460 - 152);
      const sx = (ox / r0) * nr, sz = (oz / r0) * nr;
      sPos.setX(i, sx); sPos.setZ(i, sz);
      const edgeH = this.getHeight(clamp(sx, -158, 158), clamp(sz, -158, 158));
      const inSquare = Math.max(Math.abs(sx), Math.abs(sz)) < 159.5;
      const basin = fbm2(sx * 0.011 + 5.2, sz * 0.011 - 3.7, 3) * 4.2 * Math.sin(tOut * Math.PI);
      const sy = inSquare
        ? Math.min(edgeH - 1.2, -2.4)
        : lerp(edgeH - 0.55, -4.4, Math.pow(tOut, 0.72)) + basin;
      sPos.setY(i, sy);
    }
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: GLOBAL_LIGHT_DIR,
        uSkyCol: GLOBAL_SKY_COL,
        uGroundCol: GLOBAL_GROUND_COL,
        uGroundA: { value: new THREE.Color(this.spec.groundA) },
        uGroundB: { value: new THREE.Color(this.spec.groundB) },
        uSunCol: { value: new THREE.Color(this.vista.sunCol) },
        uGlowCol: { value: new THREE.Color(this.vista.glowCol) },
        uFogColor: { value: new THREE.Color(this.spec.fogColor) },
        uSkyHoriz: { value: new THREE.Color(this.spec.skyHoriz) },
        uFogNear: { value: this.spec.fogNear },
        uFogFar: { value: this.spec.fogFar },
        uEuropa: { value: isEuropa ? 1.0 : 0.0 },
        uMars: { value: isMars ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uSkyCol, uGroundCol, uGroundA, uGroundB, uSunCol, uGlowCol, uFogColor, uSkyHoriz;
        uniform float uFogNear, uFogFar, uEuropa, uMars;
        varying vec3 vWorldPos, vNormalW;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uLightDir);
          float patchN = n2(vWorldPos.xz * 0.014 + 3.1) * 0.65 + n2(vWorldPos.xz * 0.042 - 1.7) * 0.35;
          vec3 albedo = mix(uGroundB, uGroundA, clamp(patchN, 0.0, 1.0)) * (0.86 + 0.24 * patchN);
          if (uEuropa > 0.5) {
            float l1 = 1.0 - smoothstep(0.02, 0.16, abs(sin(dot(vWorldPos.xz, vec2(0.92, 0.39)) * 0.145 + 0.7)));
            float l2 = 1.0 - smoothstep(0.02, 0.15, abs(sin(dot(vWorldPos.xz, vec2(0.36, -0.93)) * 0.132 + 2.4)));
            albedo = mix(albedo, vec3(0.48, 0.22, 0.14), max(l1, l2) * 0.42);
          }
          float diff = max(dot(N, L), 0.0);
          vec3 hemi = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * mix(0.5, 0.78, uMars);
          float fill = mix(0.16, 0.28, uMars);
          vec3 col = albedo * (hemi + fill + diff * uSunCol * 0.95);
          float rad = length(vWorldPos.xz);
          float dist = length(cameraPosition - vWorldPos);
          float radFade = smoothstep(168.0, 385.0, rad);
          float fogF = clamp(max(smoothstep(uFogNear, uFogFar, dist), radFade), 0.0, 1.0);
          float sunHaze = pow(max(dot(-V, L), 0.0), 6.0);
          vec3 horizCol = mix(uFogColor, uSkyHoriz * 0.92, smoothstep(240.0, 440.0, rad)) + uGlowCol * sunHaze * 0.22;
          gl_FragColor = vec4(mix(col, horizCol, fogF), 1.0);
        }
      `
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.name = 'surface_horizon_skirt';
    this.worldGroup.add(skirt);

    // Instanced boulders: lit by the sun, colour-jittered, sunk into the
    // regolith, denser near landmarks. Landing zone stays clear.
    const rng = makeRng(this.bodyId.charCodeAt(0) * 131 + 7);
    const count = PLATFORM.touchPrimary ? 160 : 240;
    const rockMat = rockInstancedMat(this.spec.rockCol, { fog: { color: this.spec.fogColor, near: this.spec.fogNear, far: this.spec.fogFar } });
    const inst = new THREE.InstancedMesh(GEO.dodeca, rockMat, count);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x, z;
      if (i < count * 0.35) {
        const f = this.spec.features[i % this.spec.features.length];
        const a = rng() * Math.PI * 2, r = f.r * (0.9 + rng() * 0.8);
        x = f.x + Math.cos(a) * r; z = f.z + Math.sin(a) * r;
      } else { x = (rng() - 0.5) * 220; z = (rng() - 0.5) * 220; }
      if (Math.hypot(x, z - 14) < 15 || Math.hypot(x - this.shipPos.x, z - this.shipPos.z) < 6 || Math.hypot(x - this.basePos.x, z - this.basePos.z) < 6) dummy.scale.setScalar(0.001);
      else {
        const y = this.getHeight(x, z);
        const s = 0.22 + Math.pow(rng(), 2.8) * 1.7;
        dummy.position.set(x, y + s * 0.12, z);
        dummy.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        dummy.scale.set(s * (1 + rng() * 0.5), s * (0.5 + rng() * 0.35), s);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, c.setScalar(0.75 + rng() * 0.45));
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this.worldGroup.add(inst);
  },

  _buildCloudDeckWorld() {
    // Banded, swirling cloud / plasma sea below floating research sky-platforms.
    const sun = this.bodyId === 'sun';
    const cloudMat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uA: { value: new THREE.Color(this.spec.deckA) },
        uB: { value: new THREE.Color(this.spec.deckB) },
        uFog: { value: new THREE.Color(this.spec.skyHoriz) },
        uLightDir: GLOBAL_LIGHT_DIR,
        uFlash: { value: 0 },
        uSunSea: { value: sun ? 1 : 0 },
        uTime: GLOBAL_TIME
      },
      vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 uA, uB, uFog, uLightDir; uniform float uTime, uFlash, uSunSea; varying vec3 vW;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += n2(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return v; }
        void main() {
          vec2 p = vW.xz * 0.018;
          vec2 q = vec2(fbm(p + uTime * 0.02), fbm(p + 4.3 - uTime * 0.015));
          float bands = sin(vW.z * 0.05 + q.x * 4.0) * 0.5 + 0.5;
          float c = fbm(p * 2.0 + q * 2.4 + vec2(uTime * 0.03, 0.0));
          vec3 col = mix(uA, uB, clamp(bands * 0.6 + c * 0.7 - 0.15, 0.0, 1.0));
          float bump = fbm(p * 6.0 + q * 3.0);
          col *= 0.7 + 0.5 * bump * (0.6 + 0.4 * uLightDir.y);
          if (uSunSea > 0.5) col = col * 1.6 + vec3(1.2, 0.5, 0.05) * pow(c, 3.0) * 2.0; // granulation glow
          col += vec3(1.0, 0.95, 0.85) * uFlash * smoothstep(0.55, 0.8, c) * 1.2;
          float d = length(vW.xz - cameraPosition.xz);
          col = mix(col, uFog, smoothstep(60.0, 230.0, d));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.seaMat = cloudMat;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), cloudMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -14;
    this.worldGroup.add(sea);
    // Second translucent cloud layer drifting between the decks and the sea.
    const veilMat = new THREE.MeshBasicMaterial({ color: this.spec.deckB, map: TEX_DOT, transparent: true, opacity: 0.18, depthWrite: false });
    for (let i = 0; i < 26; i++) {
      const v = new THREE.Mesh(GEO.disc, veilMat);
      v.rotation.x = -Math.PI / 2;
      v.position.set(Math.cos(i * 2.4) * (40 + i * 6), -7 - (i % 3) * 2, Math.sin(i * 2.4) * (40 + i * 6) - 20);
      v.scale.setScalar(26 + (i % 4) * 9);
      this.worldGroup.add(v);
      this.skyAnims.push({ obj: v, spinZ: 0.02 * (i % 2 ? 1 : -1) });
    }

    // Floating sky-walk decks with reflective metal and energy bridges.
    const deckMat = sciFiMat(0x2a3552, { roughness: 0.28, metalness: 0.7, env: 1, rimStrength: 0.35 });
    const trimMat = sciFiMat(this.spec.accent, { emissive: this.spec.accent, emissiveIntensity: 0.55 });
    const underMat = sciFiMat(0x141a2e, { roughness: 0.6, metalness: 0.5 });
    const ringMat = holoRingMat(this.spec.accent);

    const hub = addPart(this.worldGroup, GEO.cyl, deckMat, [0, -0.35, 14], { scale: [17, 0.7, 17] });
    hub.name = 'surface_ground';
    addPart(this.worldGroup, GEO_DECK_KEEL, underMat, [0, -3.2, 14], { scale: [15, 5, 15] });
    addPart(this.worldGroup, GEO.torusThin, trimMat, [0, 0.04, 14], { scale: 16.6, rot: [Math.PI / 2, 0, 0] });
    addPart(this.worldGroup, GEO.torus, ringMat, [0, -1.4, 14], { scale: [17.5, 17.5, 3], rot: [Math.PI / 2, 0, 0] });

    for (const f of this.spec.features) {
      const plat = addPart(this.worldGroup, GEO.cyl, deckMat, [f.x, -0.35, f.z], { scale: [12, 0.7, 12] });
      plat.name = 'surface_ground';
      addPart(this.worldGroup, GEO_DECK_KEEL, underMat, [f.x, -2.6, f.z], { scale: [10.5, 3.8, 10.5] });
      addPart(this.worldGroup, GEO.torusThin, trimMat, [f.x, 0.04, f.z], { scale: 11.6, rot: [Math.PI / 2, 0, 0] });

      // Bridges run rim to rim (trimmed to the hub and platform edges), so no
      // guide lines cross the deck floors.
      const from = new THREE.Vector3(0, 0, 14), to = new THREE.Vector3(f.x, 0, f.z);
      const dir = to.clone().sub(from).normalize();
      const a = from.clone().addScaledVector(dir, 16.2), b = to.clone().addScaledVector(dir, -11.2);
      const mid = a.clone().lerp(b, 0.5);
      const len = Math.max(1, a.distanceTo(b));
      const ang = Math.atan2(dir.x, dir.z);
      const bridge = addPart(this.worldGroup, GEO.box, sciFiMat(0x3a527a, { opacity: 0.82, transparent: true, env: 1 }), [mid.x, -0.2, mid.z], { scale: [4.4, 0.35, len], rot: [0, ang, 0] });
      bridge.name = 'surface_ground';
      for (const sd of [-1, 1]) {
        addPart(this.worldGroup, GEO.box, trimMat, [mid.x + Math.cos(ang) * 2.2 * sd, 0.0, mid.z - Math.sin(ang) * 2.2 * sd], { scale: [0.12, 0.12, len], rot: [0, ang, 0] });
      }
    }
  },

  // Ice / salt / dust crystal cluster (replaces v2 octahedron "pyramids").
  _crystalCluster(parent, col, glow, at, scale = 1, n = 7, seed = 1) {
    const rng = makeRng(seed * 977 + 13);
    const mat = sciFiMat(col, { roughness: 0.08, metalness: 0.25, emissive: glow, emissiveIntensity: 0.28, env: 1, rimColor: glow, rimStrength: 0.6 });
    const g = new THREE.Group();
    g.position.set(at[0], at[1], at[2]);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(GEO_SHARD, mat);
      const a = rng() * Math.PI * 2, r = i === 0 ? 0 : 0.25 + rng() * 0.7;
      const s = (i === 0 ? 1.6 : 0.6 + rng() * 0.8) * scale;
      m.position.set(Math.cos(a) * r * scale, s * 0.45, Math.sin(a) * r * scale);
      m.rotation.set(Math.cos(a) * r * 0.9, rng() * 3, -Math.sin(a) * r * 0.9);
      m.scale.set(s * 1.3, s * 1.6, s * 1.3);
      g.add(m);
    }
    parent.add(g);
    return g;
  },

  _buildLandmarks() {
    for (const f of this.spec.features) {
      const g = new THREE.Group();
      const y = this.getHeight(f.x, f.z);
      const pos = new THREE.Vector3(f.x, y, f.z);
      g.position.copy(pos);

      const glowM = new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.85 });
      const mat = sciFiMat(f.col, { roughness: 0.42, metalness: 0.22 });

      if (f.kind === 'volcano') {
        // Glowing lava/plasma summit caldera + rising glow ring
        addPart(g, GEO.sphere, glowM, [0, -0.6, 0], { scale: [2.8, 0.75, 2.8] });
        addPart(g, GEO.torusThin, glowM, [0, 0.38, 0], { scale: 3.0, rot: [Math.PI / 2, 0, 0] });
      } else if (f.kind === 'saltcrater') {
        // Glittering salt / ice crystal clusters on the crater floor.
        this._crystalCluster(g, f.col, f.glow, [0, 0.2, 0], 1.7, 9, f.x + 3);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.3, r = 3.2 + (i % 2) * 1.6;
          this._crystalCluster(g, f.col, f.glow, [Math.cos(a) * r, 0.1, Math.sin(a) * r], 0.7 + (i % 3) * 0.2, 5, i + f.z);
        }
      } else if (f.kind === 'rover') {
        // 3D Mars Perseverance-style Rover!
        const rv = new THREE.Group();
        addPart(rv, GEO.box, sciFiMat(0xf0f4fc, { roughness: 0.3 }), [0, 1.1, 0], { scale: [1.6, 0.7, 2.2] });
        addPart(rv, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.7 }), [0, 1.85, 0.7], { scale: [0.1, 1.0, 0.1] });
        addPart(rv, GEO.box, sciFiMat(0xdce6f5), [0, 2.35, 0.7], { scale: [0.65, 0.35, 0.45] });
        addPart(rv, GEO.sphere, glowM, [0, 2.35, 0.95], { scale: 0.12 });
        for (const sx of [-1.05, 1.05]) for (const sz of [-0.9, 0, 0.9]) {
          addPart(rv, GEO.cyl, sciFiMat(0x1f2536, { metalness: 0.7 }), [sx, 0.42, sz], { scale: [0.36, 0.3, 0.36], rot: [0, 0, Math.PI / 2] });
        }
        g.add(rv);
      } else if (f.kind === 'lander') {
        // Gold-foil Apollo / Huygens Science Lander!
        addPart(g, GEO.cyl, sciFiMat(0xffc23d, { roughness: 0.22, metalness: 0.85 }), [0, 1.2, 0], { scale: [1.8, 1.4, 1.8] });
        addPart(g, GEO.box, sciFiMat(0xdce6f5, { roughness: 0.35 }), [0, 2.3, 0], { scale: [1.4, 1.1, 1.4] });
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          addPart(g, GEO.cyl, sciFiMat(0x9aa4b5, { metalness: 0.7 }), [Math.cos(a) * 2.1, 0.7, Math.sin(a) * 2.1], { scale: [0.08, 1.6, 0.08], rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] });
        }
      } else if (f.kind === 'lake') {
        // Shimmering liquid water / methane lake surface!
        const pool = new THREE.Mesh(new THREE.CircleGeometry(f.r * 0.82, 36), sciFiMat(f.col, { roughness: 0.06, metalness: 0.85, opacity: 0.88, transparent: true }));
        pool.rotation.x = -Math.PI / 2; pool.position.y = 0.65;
        g.add(pool);
      } else if (f.kind === 'vortex') {
        // Swirling glowing atmospheric vortex display above observation deck!
        const r1 = addPart(g, GEO.torusThin, glowM, [0, 1.8, 0], { scale: 4.2, rot: [Math.PI / 2, 0, 0] });
        const r2 = addPart(g, GEO.torusThin, sciFiMat(f.col, { emissive: f.col, emissiveIntensity: 0.5 }), [0, 2.6, 0], { scale: 2.8, rot: [Math.PI / 2, 0, 0] });
        this.skyAnims.push({ obj: r1, spinZ: 0.8 }, { obj: r2, spinZ: -1.3 });
      } else if (f.kind === 'icedome') {
        // Cryovolcano mound with a frosted vent rim (geyser FX in 06e).
        const prof = [[0, 3.6], [1.0, 3.5], [2.2, 3.0], [2.9, 2.0], [3.2, 0.6], [3.4, 0]].map(([r, y]) => new THREE.Vector2(r, y));
        const mound = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 28), sciFiMat(f.col, { roughness: 0.22, metalness: 0.2, emissive: f.glow, emissiveIntensity: 0.15, env: 1 }));
        mound.scale.set(1, 1.15, 1);
        g.add(mound);
        addPart(g, GEO.torus, new THREE.MeshBasicMaterial({ color: f.glow, transparent: true, opacity: 0.8 }), [0, 4.1, 0], { scale: [1.1, 1.1, 1.4], rot: [Math.PI / 2, 0, 0] });
        this._crystalCluster(g, 0xe8f8ff, f.glow, [2.6, 0, 1.4], 0.8, 5, f.x);
        this._crystalCluster(g, 0xe8f8ff, f.glow, [-2.4, 0, -1.6], 0.7, 4, f.z);
      } else if (f.kind === 'heartglacier') {
        // Tombaugh heart: a ring of pink-white nitrogen-ice crystals.
        this._crystalCluster(g, 0xfff5f0, 0xffb3d6, [0, 0.2, 0], 2.0, 9, 7);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          this._crystalCluster(g, 0xfff0f6, 0xffb3d6, [Math.cos(a) * 5, 0, Math.sin(a) * 5], 0.8, 4, i);
        }
      } else {
        // Research Beacon Spire / Observatory
        addPart(g, GEO.cyl, sciFiMat(0xdce6f5, { metalness: 0.6, env: 1 }), [0, 2.2, 0], { scale: [0.35, 4.4, 0.35] });
        addPart(g, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.7 }), [0, 0.3, 0], { scale: [1.4, 0.6, 1.4] });
        addPart(g, GEO.sphere, glowM, [0, 4.9, 0], { scale: 0.55 });
        const hr = holoRingMat(f.glow);
        const r1 = addPart(g, GEO.torus, hr, [0, 4.9, 0], { scale: 1.3, rot: [Math.PI / 2, 0, 0] });
        const r2 = addPart(g, GEO.torus, hr, [0, 4.9, 0], { scale: 1.0, rot: [0, 0, 0] });
        this.skyAnims.push({ obj: r1, spinZ: 1.2 }, { obj: r2, spinY: -1.6 });
      }

      // Sleek Pulsing Ground Scan Ring & Auto-Sized Floating Label Pill
      const scanned = !!(SAVE.scannedLandmarks?.[this.bodyId]?.[f.id]);
      const steepPeak = f.kind === 'volcano' || f.kind === 'spire' || f.kind === 'icedome' || f.kind === 'craterpeak';
      const ringM = new THREE.MeshBasicMaterial({ color: scanned ? 0x4ce3a0 : f.glow, transparent: true, opacity: 0.85 });
      const ringScale = scanned ? (steepPeak ? 1.85 : 2.05) : (steepPeak ? 2.45 : 2.9);
      const ring = addPart(g, GEO.torusThin, ringM, [0, f.kind === 'volcano' ? 0.52 : 0.35, 0], { scale: ringScale, rot: [Math.PI / 2, 0, 0] });
      const tag = makeSurfaceBadgeSprite(f.name, 'rgba(10,16,38,0.84)', '#' + f.glow.toString(16).padStart(6, '0'), 1.38);
      tag.position.set(0, f.kind === 'volcano' ? 5.2 : 6.2, 0);
      g.add(tag);

      this.worldGroup.add(g);
      this.features.push({ def: f, pos, group: g, ring, tag, scanned });
    }
  },

  _buildLandingZone(look) {
    // Landed 3D Spaceship parked right at Landing Zone!
    const shipY = this.getHeight(this.shipPos.x, this.shipPos.z);
    this.shipPos.y = shipY;
    this.ship = new SpaceshipModel(look);
    this.ship.root.position.copy(this.shipPos);
    this.ship.root.rotation.set(0, -2.5, 0);
    this.ship.setPilotVisible(false);
    this.ship.update(0, { landed: true });
    this.worldGroup.add(this.ship.root);

    const shipTag = makeSurfaceBadgeSprite('Starship — Launch to Space', 'rgba(10,20,46,0.84)', '#55e2ff', 1.18);
    shipTag.position.set(this.shipPos.x, shipY + 3.4, this.shipPos.z);
    this.worldGroup.add(shipTag);

    // Local Space Base & Research Companion Droid!
    const baseY = this.getHeight(this.basePos.x, this.basePos.z);
    this.basePos.y = baseY;
    const baseGroup = new THREE.Group();
    baseGroup.position.copy(this.basePos);
    const domeM = sciFiMat(0x70d8ff, { roughness: 0.1, metalness: 0.8, opacity: 0.32, transparent: true });
    addPart(baseGroup, GEO.cyl, sciFiMat(0x28324d, { metalness: 0.65 }), [0, 0.2, 0], { scale: [3.2, 0.4, 3.2] });
    addPart(baseGroup, GEO.sphere, domeM, [0, 0.4, 0], { scale: [2.8, 2.1, 2.8] });
    addPart(baseGroup, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [0, 1.0, 0], { scale: 0.85 });
    this.companion = buildCosmicFriend(this.mission);
    this.companion.position.set(3.2, 0.15, 2.2);
    this.companion.lookAt(0, 0.15, 14);
    baseGroup.add(this.companion);
    const bTag = makeSurfaceBadgeSprite(`${this.mission.friendName} • Challenges`, 'rgba(18,16,48,0.86)', '#ffd24a', 1.24);
    bTag.position.set(0, 4.2, 0);
    baseGroup.add(bTag);
    this.worldGroup.add(baseGroup);

    // Playable 3D Astronaut + contact shadows (astronaut & parked ship)
    this.astronaut = new AstronautModel(look);
    this.worldGroup.add(this.astronaut.root);
    this.shadow = makeBlobShadow(0.95);
    this.worldGroup.add(this.shadow);
    const shipShadow = makeBlobShadow(2.6);
    shipShadow.position.set(this.shipPos.x, shipY + 0.05, this.shipPos.z);
    shipShadow.scale.set(2.6, 3.2, 1);
    shipShadow.rotation.z = -2.5;
    this.worldGroup.add(shipShadow);

    // Holographic Scan Laser Beam (shown briefly when scanning a landmark!)
    this.scanBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.45, 1, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x55f0ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.scanBeam.visible = false;
    this.worldGroup.add(this.scanBeam);
  },

  _buildCollectibleSamples() {
    const rng = makeRng(this.bodyId.charCodeAt(0) * 53 + 19);
    const col = this.spec.features[0]?.glow || 0x55e2ff;
    const mat = sciFiMat(col, { roughness: 0.08, metalness: 0.3, emissive: col, emissiveIntensity: 0.55, env: 1, rimColor: 0xffffff, rimStrength: 0.5 });
    const deck = this.spec.mode === 'clouddeck';
    for (let i = 0; i < 14; i++) {
      let x, z;
      if (deck) {
        // On gas giants keep samples on the walkable bridges and decks.
        const f = this.spec.features[i % this.spec.features.length];
        const u = 0.25 + (Math.floor(i / this.spec.features.length) / 5) * 0.75 + rng() * 0.05;
        x = lerp(0, f.x, u); z = lerp(14, f.z, u);
      } else {
        const a = (i / 14) * Math.PI * 2;
        const r = 16 + rng() * 30;
        x = Math.cos(a) * r; z = Math.sin(a) * r - 10;
      }
      const y = this.getHeight(x, z) + 1.0;
      const m = new THREE.Mesh(GEO_SHARD, mat);
      m.position.set(x, y, z); m.scale.set(1.5, 1.4, 1.5);
      this.worldGroup.add(m);
      this.samples.push({ mesh: m, baseY: y, taken: false, k: i });
    }
  },

  _buildWeather() {
    if (!this.spec.weather || this.spec.weather === 'none') return;
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colMap = { dust: 0xe6956c, embers: 0xffaa44, snow: 0xebf6ff, rain: 0xf5ba62, diamonds: 0xb8f8ff, sparkle: 0x70f0ff };
    this.weatherPts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: colMap[this.spec.weather] || 0xffffff, size: this.spec.weather === 'diamonds' ? 0.65 : 0.45,
      map: TEX_DOT, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.worldGroup.add(this.weatherPts);
  }
});
