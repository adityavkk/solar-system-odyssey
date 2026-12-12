// ============================================================================
// 07-postfx.js — Cinematic post-processing with quality tiers.
// Scene RT (MSAA on capable tiers) -> bright pass -> separable 9-tap blur at
// 1/2 or 1/4 resolution -> ACES composite + vignette + warp aberration.
// v1 ran 6 full passes at full DPR with no anti-aliasing on any device.
// ============================================================================

class CinematicComposer {
  constructor(renderer) {
    this.renderer = renderer;
    this.bloomStrength = 0.58;
    this.bloomThreshold = 0.86;
    this.warpIntensity = 0;
    this.flash = 0; // additive white flash (atmospheric entry)
    this.tier = QUALITY_TIERS[1];

    const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    // Tile-memory optimization (Apple Silicon / iPad TBDR GPUs): disable MSAA depth/stencil resolve
    // so Three.js invalidates the multisampled depth attachment instead of blitting it to RAM every frame.
    this.rtScene = new THREE.WebGLRenderTarget(2, 2, {
      ...rtOpts,
      depthBuffer: true,
      stencilBuffer: false,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false
    });
    this.rtBlurA = new THREE.WebGLRenderTarget(2, 2, { ...rtOpts, depthBuffer: false, stencilBuffer: false });
    this.rtBlurB = new THREE.WebGLRenderTarget(2, 2, { ...rtOpts, depthBuffer: false, stencilBuffer: false });
    this._sizeVec = new THREE.Vector2();

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadScene = new THREE.Scene();

    const baseVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: this.bloomThreshold } },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uThreshold; varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float soft = smoothstep(uThreshold - 0.16, uThreshold + 0.22, lum);
          gl_FragColor = vec4(c * soft, 1.0);
        }
      `
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(2, 2) } },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uRes; varying vec2 vUv;
        void main() {
          vec2 stepUv = (uDir * 1.65) / uRes;
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += texture2D(tDiffuse, vUv + stepUv * 1.0).rgb * 0.1945946;
          sum += texture2D(tDiffuse, vUv - stepUv * 1.0).rgb * 0.1945946;
          sum += texture2D(tDiffuse, vUv + stepUv * 2.0).rgb * 0.1216216;
          sum += texture2D(tDiffuse, vUv - stepUv * 2.0).rgb * 0.1216216;
          sum += texture2D(tDiffuse, vUv + stepUv * 3.0).rgb * 0.054054;
          sum += texture2D(tDiffuse, vUv - stepUv * 3.0).rgb * 0.054054;
          sum += texture2D(tDiffuse, vUv + stepUv * 4.0).rgb * 0.016216;
          sum += texture2D(tDiffuse, vUv - stepUv * 4.0).rgb * 0.016216;
          gl_FragColor = vec4(sum, 1.0);
        }
      `
    });

    this.finalMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBloom: { value: this.rtBlurA.texture },
        uBloom: { value: this.bloomStrength },
        uWarp: { value: 0 },
        uFlash: { value: 0 },
        uSun: { value: new THREE.Vector2(0.5, 0.5) },
        uFlare: { value: 0 },
        uSunVis: { value: 0 },
        uSunBlocked: { value: 0 },
        uFlareBoost: { value: 0 },
        uAspect: { value: 1 },
        uExposure: { value: 1.38 },
        uShadowToe: { value: 1.0 },
        uVignette: { value: 1.0 }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom; uniform float uWarp; uniform float uFlash;
        uniform vec2 uSun; uniform float uFlare; uniform float uSunVis; uniform float uSunBlocked; uniform float uFlareBoost; uniform float uAspect;
        uniform float uExposure; uniform float uShadowToe; uniform float uVignette;
        varying vec2 vUv;
        float ghost(vec2 uv, float k, float size) {
          vec2 g = 0.5 + (uSun - 0.5) * k;
          float d = length((uv - g) * vec2(uAspect, 1.0));
          float body = smoothstep(size, 0.0, d);
          float ring = smoothstep(size, size * 0.72, d) * smoothstep(size * 0.48, size * 0.86, d);
          return clamp(body * body * 0.55 + ring * 0.45, 0.0, 1.0);
        }
        // Clean coated-glass optics: subtle anamorphic streak, diffraction starburst,
        // and tightly capped warm/cyan ghost reflections gated by sun visibility & occlusion.
        vec3 lensFlare(vec2 uv) {
          float clearSun = clamp(1.0 - uSunBlocked, 0.0, 1.0);
          float vis = clamp(uSunVis, 0.0, 1.0);
          float vis2 = pow(max(vis, 0.0001), 2.0) * step(0.0005, vis);
          float boost = clamp(uFlareBoost, 0.0, 1.0);
          vec2 d = (uv - uSun) * vec2(uAspect, 1.0);
          float dist = length(d);
          float ang = atan(d.y, d.x);
          float flareGain = clamp(uFlare + boost * 0.35 * vis, 0.0, 1.25);
          vec3 primary = vec3(0.56, 0.78, 1.0) * exp(-abs(d.y) * 145.0) * exp(-abs(d.x) * 2.6) * mix(0.26, 0.58, boost);
          primary += vec3(1.0, 0.90, 0.74) * exp(-dist * 11.5) * (0.42 + 0.22 * pow(max(abs(cos(ang * 3.0)), 0.0001), 26.0)) * mix(0.74, 1.15, boost);
          primary += vec3(0.55, 0.80, 1.0) * smoothstep(0.014, 0.0, abs(dist - 0.28)) * mix(0.032, 0.088, boost);
          // Tightly capped coated-glass ghost halos (<= 0.055 default, <= 0.14 when uFlareBoost > 0.5)
          float ghostCap = mix(0.052, 0.138, smoothstep(0.45, 0.85, boost));
          vec3 ghosts = vec3(0.0);
          ghosts += vec3(0.58, 0.82, 1.00) * min(ghost(uv, -0.55, 0.048) * ghostCap * 0.88, ghostCap);
          ghosts += vec3(1.00, 0.84, 0.62) * min(ghost(uv, -0.22, 0.025) * ghostCap * 0.96, ghostCap);
          ghosts += vec3(0.68, 0.88, 1.00) * min(ghost(uv,  0.42, 0.030) * ghostCap * 0.68, ghostCap);
          ghosts += vec3(0.95, 0.78, 0.58) * min(ghost(uv, -0.92, 0.068) * ghostCap * 0.58, ghostCap);
          ghosts += vec3(1.00, 0.90, 0.74) * min(ghost(uv,  0.74, 0.018) * ghostCap * 0.82, ghostCap);
          float ghostGain = clamp(uFlare * 1.28 + boost * 0.75, 0.0, 1.0);
          return primary * flareGain * clearSun + ghosts * clearSun * vis2 * ghostGain;
        }
        vec3 aces(vec3 x) {
          const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }
        void main() {
          vec2 center = vUv - 0.5;
          float r2 = dot(center, center);
          float ca = uWarp * 0.015 * r2;
          vec3 col;
          if (ca > 0.0001) {
            col.r = texture2D(tScene, vUv + center * ca).r;
            col.g = texture2D(tScene, vUv).g;
            col.b = texture2D(tScene, vUv - center * ca).b;
            // Subtle relativistic radial smear along outer edges during EVE warp tunnel
            vec2 dir = center * (uWarp * 0.014 * smoothstep(0.06, 0.42, r2));
            vec3 rad = (texture2D(tScene, vUv - dir).rgb + texture2D(tScene, vUv - dir * 2.0).rgb) * 0.5;
            col = mix(col, rad, clamp(uWarp * 0.34, 0.0, 0.34));
          } else {
            col = texture2D(tScene, vUv).rgb;
          }
          col += texture2D(tBloom, vUv).rgb * (uBloom * 0.85);
          if (uWarp > 0.02) {
            // Subtle deep cyan-indigo relativistic blueshift edge glow
            float rim = smoothstep(0.14, 0.52, r2) * uWarp;
            col += vec3(0.06, 0.22, 0.38) * rim * 0.55;
          }
          if ((uFlare > 0.002 || (uFlareBoost > 0.01 && uSunVis > 0.01)) && uSunBlocked < 0.999) col += lensFlare(vUv);
          col = aces(col * uExposure);
          // Gentle shadow toe lift: reveals craters, shaded hulls & terrain while preserving deep-space black & crisp terminators
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float toe = smoothstep(0.014, 0.17, luma) * (1.0 - smoothstep(0.18, 0.62, luma)) * uShadowToe;
          col += col * toe * 0.16 + vec3(0.008, 0.010, 0.014) * toe;
          // Subtle filmic midtone color preservation (protects spectral star hues, polar auroras & twilight scatter)
          float midMask = smoothstep(0.04, 0.20, luma) * (1.0 - smoothstep(0.62, 0.92, luma));
          col = mix(vec3(luma), col, 1.0 + 0.055 * midMask);
          col = clamp(col, 0.0, 1.0);
          // Whisper-subtle optical photographic vignette (~8% corner softening with clean clear center for HUD readability)
          float edgeFall = smoothstep(0.08, 0.50, r2);
          float vig = 1.0 - edgeFall * (0.082 * uVignette) - r2 * (uWarp * 0.28);
          col *= clamp(vig, max(0.42, 1.0 - 0.24 * max(uVignette, 1.0)), 1.0);
          col = mix(col, vec3(0.86, 0.96, 1.0), clamp(uFlash, 0.0, 1.0) * (1.0 - r2 * 0.8));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.flare = 0;
    this.sunVis = 0;
    this.sunBlocked = 0;
    this.flareBoost = 0;
    this._fv = new THREE.Vector3();
    this._fd = new THREE.Vector3();
    this._ff = new THREE.Vector3();
    this.quadMesh = new THREE.Mesh(this.quadGeo, this.finalMat);
    this.quadScene.add(this.quadMesh);
  }

  setSunBlocked(v) {
    const n = Math.max(0, Math.min(1, Number(v) || 0));
    this.sunBlocked = n;
    this.finalMat.uniforms.uSunBlocked.value = n;
  }

  setFlareBoost(v) {
    const n = Math.max(0, Math.min(1, Number(v) || 0));
    this.flareBoost = n;
    this.finalMat.uniforms.uFlareBoost.value = n;
  }

  setQuality(tier) {
    this.tier = tier;
    const samples = this.renderer.capabilities.isWebGL2 ? tier.msaa : 0;
    this.rtScene.resolveDepthBuffer = false;
    this.rtScene.resolveStencilBuffer = false;
    if (this.rtScene.samples !== samples) {
      this.rtScene.samples = samples;
      this.rtScene.dispose(); // re-allocated with the new sample count on next render
    }
    this.resize();
  }

  resize() {
    const size = this.renderer.getDrawingBufferSize(this._sizeVec);
    const w = Math.max(2, Math.floor(size.x));
    const h = Math.max(2, Math.floor(size.y));
    const s = this.tier.bloomScale;
    const bw = Math.max(2, Math.floor(w * s)), bh = Math.max(2, Math.floor(h * s));
    this.rtScene.resolveDepthBuffer = false;
    this.rtScene.resolveStencilBuffer = false;
    this.rtScene.setSize(w, h);
    this.rtBlurA.setSize(bw, bh);
    this.rtBlurB.setSize(bw, bh);
    this.blurMat.uniforms.uRes.value.set(bw, bh);
  }

  // Lens flare: sun is a world position (isDir false) or a direction. occlude
  // (camPos, dirToSun, maxDist) returns 0..1 visibility.
  updateFlare(camera, sun, isDir, strength, occlude, dt) {
    const d = this._fd;
    if (isDir) d.copy(sun).normalize(); else d.copy(sun).sub(camera.position).normalize();
    camera.getWorldDirection(this._ff);
    let k = 0;
    let vis = 0;
    if (strength > 0 && this._ff.dot(d) > 0.1) {
      const v = this._fv.copy(camera.position).addScaledVector(d, 10).project(camera);
      const edge = Math.max(Math.abs(v.x), Math.abs(v.y));
      const onScreen = clamp((1.2 - edge) / 0.35, 0, 1);
      const occ = (onScreen > 0 && occlude) ? clamp(occlude(camera.position, d, isDir ? 400 : sun.distanceTo(camera.position)), 0, 1) : (onScreen > 0 ? 1 : 0);
      vis = onScreen * occ;
      k = vis * strength;
      this.finalMat.uniforms.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    }
    // Faster decay on occlusion prevents lingering flare ghosts over planets
    this.flare = damp(this.flare, k, k < this.flare ? 18 : 9, dt);
    this.sunVis = damp(this.sunVis, vis, vis < this.sunVis ? 18 : 9, dt);
    const size = this.renderer.getDrawingBufferSize(this._fv);
    this.finalMat.uniforms.uAspect.value = size.x / Math.max(1, size.y);
  }

  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.render(scene, camera);

    this.quadMesh.material = this.brightMat;
    this.brightMat.uniforms.tDiffuse.value = this.rtScene.texture;
    this.brightMat.uniforms.uThreshold.value = this.bloomThreshold;
    r.setRenderTarget(this.rtBlurA);
    r.render(this.quadScene, this.orthoCam);

    // Quarter-res bloom needs a slightly wider kernel to keep the same look.
    const spread = this.tier.bloomScale < 0.5 ? 0.6 : 1;
    this.quadMesh.material = this.blurMat;
    for (let i = 0; i < this.tier.blurIters; i++) {
      const k = (1 + i * 0.8) * spread;
      this.blurMat.uniforms.tDiffuse.value = this.rtBlurA.texture;
      this.blurMat.uniforms.uDir.value.set(k, 0);
      r.setRenderTarget(this.rtBlurB);
      r.render(this.quadScene, this.orthoCam);
      this.blurMat.uniforms.tDiffuse.value = this.rtBlurB.texture;
      this.blurMat.uniforms.uDir.value.set(0, k);
      r.setRenderTarget(this.rtBlurA);
      r.render(this.quadScene, this.orthoCam);
    }

    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    this.quadMesh.material = this.finalMat;
    this.finalMat.uniforms.tScene.value = this.rtScene.texture;
    this.finalMat.uniforms.tBloom.value = this.rtBlurA.texture;
    this.finalMat.uniforms.uBloom.value = this.bloomStrength * (ec && typeof ec.bloomStrength === 'number' ? ec.bloomStrength : 1);
    this.finalMat.uniforms.uWarp.value = PLATFORM.reducedMotion ? 0 : this.warpIntensity;
    this.finalMat.uniforms.uFlash.value = this.flash;
    this.finalMat.uniforms.uFlare.value = this.flare;
    this.finalMat.uniforms.uSunVis.value = this.sunVis;
    this.finalMat.uniforms.uSunBlocked.value = Math.max(0, Math.min(1, Number(this.sunBlocked) || 0));
    this.finalMat.uniforms.uFlareBoost.value = Math.max(0, Math.min(1, Number(this.flareBoost) || 0));
    r.setRenderTarget(null);
    r.render(this.quadScene, this.orthoCam);
  }
}
