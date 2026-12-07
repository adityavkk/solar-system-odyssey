// ============================================================================
// 07-postfx.js — Custom Multi-Pass Cinematic Post-Processing Pipeline!
// Bright-Pass Threshold + Dual-Axis 9-Tap Gaussian Bloom + ACES Filmic
// Tone Mapping + Subtle Optical Vignette + Supercruise Radial Aberration
// ============================================================================

class CinematicComposer {
  constructor(renderer) {
    this.renderer = renderer;
    this.bloomStrength = 0.72;
    this.bloomThreshold = 0.76;
    this.warpIntensity = 0;

    const w = Math.max(2, Math.floor(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2)));
    const h = Math.max(2, Math.floor(window.innerHeight * Math.min(window.devicePixelRatio || 1, 2)));

    const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { ...rtOpts, depthBuffer: true });
    this.rtBlurA = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { ...rtOpts, depthBuffer: false });
    this.rtBlurB = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { ...rtOpts, depthBuffer: false });

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadScene = new THREE.Scene();

    const baseVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    // Pass 1: Bright-pass extraction with soft knee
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

    // Pass 2 & 3: Separable 9-tap Gaussian Blur
    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(w >> 1, h >> 1) } },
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

    // Pass 4: Final Composite + ACES Filmic Tone Mapping + Vignette + Supercruise Radial Aberration
    this.finalMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBloom: { value: this.rtBlurA.texture },
        uBloom: { value: this.bloomStrength },
        uWarp: { value: 0 }
      },
      vertexShader: baseVert,
      fragmentShader: `
        uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom; uniform float uWarp;
        varying vec2 vUv;
        vec3 aces(vec3 x) {
          const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }
        void main() {
          vec2 center = vUv - 0.5;
          float r2 = dot(center, center);
          // Subtle radial chromatic aberration during high-speed Supercruise / Boost!
          float ca = uWarp * 0.009 * r2;
          vec3 col;
          if (ca > 0.0001) {
            col.r = texture2D(tScene, vUv + center * ca).r;
            col.g = texture2D(tScene, vUv).g;
            col.b = texture2D(tScene, vUv - center * ca).b;
          } else {
            col = texture2D(tScene, vUv).rgb;
          }
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          col += bloom * uBloom;
          // ACES Filmic Tone Mapping for rich cosmic contrast
          col = aces(col * 1.12);
          // Subtle cinematic optical vignette
          float vig = 1.0 - r2 * (0.36 + uWarp * 0.25);
          col *= clamp(vig, 0.55, 1.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.quadMesh = new THREE.Mesh(this.quadGeo, this.finalMat);
    this.quadScene.add(this.quadMesh);
  }

  resize(width, height) {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(width * pr));
    const h = Math.max(2, Math.floor(height * pr));
    this.rtScene.setSize(w, h);
    this.rtBlurA.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    this.rtBlurB.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    this.blurMat.uniforms.uRes.value.set(Math.max(2, w >> 1), Math.max(2, h >> 1));
  }

  render(scene, camera) {
    const r = this.renderer;
    // 1. Render 3D scene to main render target
    r.setRenderTarget(this.rtScene);
    r.render(scene, camera);

    // 2. Extract bright highlights for selective bloom
    this.quadMesh.material = this.brightMat;
    this.brightMat.uniforms.tDiffuse.value = this.rtScene.texture;
    r.setRenderTarget(this.rtBlurA);
    r.render(this.quadScene, this.orthoCam);

    // 3. Two iterations of separable 9-tap Gaussian blur for silky wide bloom!
    this.quadMesh.material = this.blurMat;
    for (let i = 0; i < 2; i++) {
      this.blurMat.uniforms.tDiffuse.value = this.rtBlurA.texture;
      this.blurMat.uniforms.uDir.value.set(1 + i * 0.8, 0);
      r.setRenderTarget(this.rtBlurB);
      r.render(this.quadScene, this.orthoCam);

      this.blurMat.uniforms.tDiffuse.value = this.rtBlurB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 + i * 0.8);
      r.setRenderTarget(this.rtBlurA);
      r.render(this.quadScene, this.orthoCam);
    }

    // 4. Composite Scene + Bloom + ACES Filmic Tone Mapping to screen!
    this.quadMesh.material = this.finalMat;
    this.finalMat.uniforms.tScene.value = this.rtScene.texture;
    this.finalMat.uniforms.tBloom.value = this.rtBlurA.texture;
    this.finalMat.uniforms.uBloom.value = this.bloomStrength;
    this.finalMat.uniforms.uWarp.value = this.warpIntensity;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.orthoCam);
  }
}
