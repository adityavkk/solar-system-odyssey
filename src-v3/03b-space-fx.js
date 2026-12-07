// ============================================================================
// 03b-space-fx.js — v3 space set dressing that belongs in real space:
//   CrystalField    collectible ice-crystal clusters (one instanced draw call
//                   for every shard + one Points call for twinkling glints).
//                   Replaces v2's floating neon octahedron "pyramids".
//   buildCometTail  Halley's ion + dust tails as GPU-animated particle streams.
//   holoRingMat     luminous holographic shader for base docking rings
//                   (replaces v2's opaque cone beams).
// ============================================================================

// Hexagonal quartz-like ice shard (pointed both ends).
const GEO_SHARD = new THREE.LatheGeometry([
  new THREE.Vector2(0, -0.62), new THREE.Vector2(0.13, -0.4), new THREE.Vector2(0.14, 0.36), new THREE.Vector2(0, 0.62)
], 6);
GEO_SHARD.computeVertexNormals();
markShared(GEO_SHARD);

function iceShardMat(tint = 0xbfefff) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTint: { value: new THREE.Color(tint) }, uTime: GLOBAL_TIME, uSun: PLANET_SUN },
    vertexShader: `
      attribute float aSeed;
      varying vec3 vN; varying vec3 vW; varying float vSeed;
      void main() {
        #ifdef USE_INSTANCING
          mat4 im = instanceMatrix;
        #else
          mat4 im = mat4(1.0); // also used on plain meshes (comet tail shards)
        #endif
        vec4 wp = modelMatrix * im * vec4(position, 1.0);
        vW = wp.xyz; vSeed = aSeed;
        vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uTint; uniform float uTime; uniform vec4 uSun;
      varying vec3 vN; varying vec3 vW; varying float vSeed;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 L = uSun.w > 0.5 ? normalize(uSun.xyz - vW) : normalize(uSun.xyz);
        float fres = pow(1.0 - abs(dot(N, V)), 2.0);
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 60.0);
        float shimmer = 0.75 + 0.25 * sin(uTime * 3.0 + vSeed * 6.28 + dot(N, vec3(5.0)));
        vec3 col = uTint * (0.35 + 0.65 * fres) * shimmer + vec3(1.0) * spec * 1.6 + uTint * 0.25;
        gl_FragColor = vec4(col, 0.55 + 0.45 * fres);
      }`
  });
}

const SHARDS_PER_CLUSTER = 4;
const SHARD_LAYOUT = [
  [0, 0, 0, 1.0], [0.55, 0.65, 0.2, 0.7], [-0.6, 0.35, -0.5, 0.62], [0.2, -0.75, 0.45, 0.55]
]; // tiltX, tiltZ, yaw, scale

class CrystalField {
  constructor(parent, max = 260) {
    this.max = max;
    this.items = [];
    this.mats = [iceShardMat(0xbfefff), iceShardMat(0xffe39a)];
    markShared(...this.mats);
    this.inst = this.mats.map(m => {
      const im = new THREE.InstancedMesh(GEO_SHARD, m, max * SHARDS_PER_CLUSTER);
      im.count = 0;
      im.frustumCulled = false;
      const seeds = new Float32Array(max * SHARDS_PER_CLUSTER);
      for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
      im.geometry = GEO_SHARD.clone();
      im.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      parent.add(im);
      return im;
    });
    // Twinkling glints + faint dust haze (one Points call)
    const n = max;
    this.glintPos = new Float32Array(n * 3);
    this.glintA = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.glintPos, 3));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.glintA, 1));
    this.glints = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: GLOBAL_TIME, uScale: { value: window.innerHeight * 0.5 } },
      vertexShader: `
        attribute float aAlpha; varying float vA; varying float vTw; uniform float uTime; uniform float uScale;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float seed = fract(sin(dot(position, vec3(12.9, 78.2, 37.7))) * 4375.5);
          vTw = 0.55 + 0.45 * sin(uTime * (2.0 + seed * 3.0) + seed * 40.0);
          vA = aAlpha;
          gl_PointSize = clamp(2.6 * uScale / -mv.z, 2.0, 90.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA; varying float vTw;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float core = exp(-r * r * 90.0);
          float cross = exp(-abs(d.x) * 40.0) * exp(-abs(d.y) * 6.0) + exp(-abs(d.y) * 40.0) * exp(-abs(d.x) * 6.0);
          float halo = exp(-r * 7.0) * 0.18;
          float a = (core + cross * 0.55 * vTw + halo) * vA;
          gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * a, a);
        }`
    }));
    this.glints.frustumCulled = false;
    this.glints.geometry.setDrawRange(0, 0);
    parent.add(this.glints);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
  }

  clear() {
    this.items = [];
    for (const im of this.inst) im.count = 0;
    this.glints.geometry.setDrawRange(0, 0);
  }

  add(pos, highOrbit = false) {
    if (this.items.length >= this.max) return null;
    const holder = new THREE.Object3D();
    holder.position.copy(pos);
    holder.rotation.set(Math.random() * 0.6, Math.random() * 6.28, Math.random() * 0.6);
    const c = { mesh: holder, base: pos.clone(), taken: false, pull: false, k: this.items.length, highOrbit, slot: 0 };
    const im = this.inst[highOrbit ? 1 : 0];
    c.slot = im.count / SHARDS_PER_CLUSTER;
    im.count += SHARDS_PER_CLUSTER;
    c.gi = this.items.length;
    this.items.push(c);
    this.glints.geometry.setDrawRange(0, this.items.length);
    this.sync(c);
    return c;
  }

  sync(c) {
    const im = this.inst[c.highOrbit ? 1 : 0];
    const h = c.mesh;
    const vis = h.visible !== false;
    for (let i = 0; i < SHARDS_PER_CLUSTER; i++) {
      const L = SHARD_LAYOUT[i];
      const s = (vis ? h.scale.x : 0) * L[3] * (c.highOrbit ? 1.15 : 1);
      this._e.set(h.rotation.x + L[0], h.rotation.y + L[2], h.rotation.z + L[1]);
      this._q.setFromEuler(this._e);
      this._s.set(s, s * 1.25, s);
      this._m.compose(h.position, this._q, this._s);
      im.setMatrixAt(c.slot * SHARDS_PER_CLUSTER + i, this._m);
    }
    im.instanceMatrix.needsUpdate = true;
    const gp = this.glintPos;
    gp[c.gi * 3] = h.position.x; gp[c.gi * 3 + 1] = h.position.y + 0.3; gp[c.gi * 3 + 2] = h.position.z;
    this.glintA[c.gi] = vis ? clamp(h.scale.x, 0, 1) * (c.highOrbit ? 1.0 : 0.8) : 0;
    this.glints.geometry.attributes.position.needsUpdate = true;
    this.glints.geometry.attributes.aAlpha.needsUpdate = true;
  }
}

// --- Halley's Comet tails -----------------------------------------------------
const COMET_TAIL_LEN = 46;
function cometTailRadius(z) { return 0.9 + z * 0.13; } // tail half-width at distance z

function buildCometTail(kind = 'ion', count = 900) {
  const ion = kind === 'ion';
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seed[i * 4] = Math.random();               // phase along tail
    seed[i * 4 + 1] = Math.random() * 6.2832;  // angle
    seed[i * 4 + 2] = Math.pow(Math.random(), ion ? 1.8 : 0.9); // radial fraction
    seed[i * 4 + 3] = 0.6 + Math.random() * 0.8; // speed
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: GLOBAL_TIME, uLen: { value: COMET_TAIL_LEN }, uScale: { value: window.innerHeight * 0.5 },
      uColor: { value: new THREE.Color(ion ? 0x4fc8ff : 0xffe2b0) }, uCurve: { value: ion ? 0.0 : 0.012 },
      uWidth: { value: ion ? 0.55 : 1.0 }, uBright: { value: ion ? 1.0 : 0.7 }
    },
    vertexShader: `
      attribute vec4 aSeed; uniform float uTime, uLen, uScale, uCurve, uWidth;
      varying float vA;
      void main() {
        float u = fract(aSeed.x + uTime * 0.035 * aSeed.w);
        float z = u * uLen;
        float r = (0.9 + z * 0.13) * uWidth * aSeed.z;
        float wob = sin(uTime * 1.3 + aSeed.y * 3.0 + z * 0.25) * 0.15 * z * 0.05;
        vec3 p = vec3(cos(aSeed.y) * r + uCurve * z * z + wob, sin(aSeed.y) * r * 0.75, z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(0.0, 0.06, u) * (1.0 - u) * (1.0 - aSeed.z * 0.5);
        gl_PointSize = clamp((1.6 + u * 3.5) * uScale / -mv.z, 1.0, 120.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uBright; varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = exp(-r * r * 14.0) * vA * uBright * 0.55;
        gl_FragColor = vec4(uColor * a, a);
      }`
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

// --- Holographic docking-ring shader -------------------------------------------
function holoRingMat(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: GLOBAL_TIME, uAlpha: { value: 1 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; uniform float uAlpha;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - abs(dot(normalize(vN), V)), 1.6);
        float dash = smoothstep(0.35, 0.5, fract(vUv.x * 24.0 - uTime * 0.6));
        float sweep = pow(fract(vUv.x - uTime * 0.25), 6.0);
        float a = (0.25 + fres * 0.9) * (0.55 + 0.45 * dash) + sweep * 0.9;
        gl_FragColor = vec4(uColor * a * 1.4 * uAlpha, a * uAlpha);
      }`
  });
}
