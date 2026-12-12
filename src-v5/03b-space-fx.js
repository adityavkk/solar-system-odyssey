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
const COMET_TAIL_LEN = 72;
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

// --- 3D Parallax Space Velocity Dust & Speed-Streak Field (v8.3) -------------
// One GPU InstancedMesh draw call of 260 slender luminous micrometeoroid streaks
// wrapped seamlessly inside a 46x28x46 volume centered on the spacecraft.
// Gives immediate visceral 3D sense of velocity, turning, climbing & boost
// even at slow 1-3 u/s cislunar cruise where distant stars have zero parallax!
class SpaceSpeedField {
  constructor(parent, count = 260) {
    this.count = count;
    const baseGeo = new THREE.BoxGeometry(1, 1, 1);
    const geo = baseGeo.clone();
    baseGeo.dispose();
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seeds[i * 4] = Math.random();
      seeds[i * 4 + 1] = Math.random();
      seeds[i * 4 + 2] = Math.random();
      seeds[i * 4 + 3] = 0.45 + Math.random() * 0.55;
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uAnchor: { value: new THREE.Vector3() },
        uScroll: { value: new THREE.Vector3() },
        uVelDir: { value: new THREE.Vector3(0, 0, 1) },
        uBox: { value: new THREE.Vector3(44, 26, 44) },
        uStreakLen: { value: 0.14 },
        uThick: { value: 0.028 },
        uAlpha: { value: 0.0 },
        uColor: { value: new THREE.Color(0xc8eeff) },
        uAccent: { value: new THREE.Color(0x6ee7ff) },
        uBoost: { value: 0.0 },
        uOverdrive: { value: 0.0 }
      },
      vertexShader: `
        attribute vec4 aSeed;
        uniform vec3 uAnchor;
        uniform vec3 uScroll;
        uniform vec3 uVelDir;
        uniform vec3 uBox;
        uniform float uStreakLen;
        uniform float uThick;
        varying float vAlong;
        varying float vFade;
        varying float vTint;
        void main() {
          // Seamless periodic wrap in local ship-centered volume (zero boundary popping)
          vec3 raw = aSeed.xyz * uBox - uScroll;
          vec3 rel = mod(raw, uBox) - uBox * 0.5;
          vec3 centerW = uAnchor + rel;

          // Edge fade at box boundaries + keep immediate hull/camera clear
          vec3 edge = abs(rel) / (uBox * 0.5);
          float boxFade = smoothstep(1.0, 0.62, max(edge.x, max(edge.y, edge.z)));
          float dShip = length(rel);
          float dCam = length(cameraPosition - centerW);
          float nearFade = smoothstep(2.2, 5.2, dShip) * smoothstep(1.6, 4.2, dCam);
          vFade = boxFade * nearFade * aSeed.w;
          vAlong = position.z + 0.5;
          vTint = fract(aSeed.w * 7.31);

          // Align needle strictly along live 3D velocity vector
          vec3 fwd = normalize(uVelDir);
          vec3 upRef = abs(fwd.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 right = normalize(cross(upRef, fwd));
          vec3 up = cross(fwd, right);

          float len = uStreakLen * (0.65 + 0.70 * aSeed.w);
          float th = uThick * (0.75 + 0.55 * aSeed.w);
          vec3 localOff = right * (position.x * th) + up * (position.y * th) + fwd * (position.z * len);
          vec3 wp = centerW + localOff;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uAlpha;
        uniform float uBoost;
        uniform float uOverdrive;
        varying float vAlong;
        varying float vFade;
        varying float vTint;
        void main() {
          // Luminous pinpoint head tapering into a gossamer speed tail
          float head = smoothstep(0.0, 0.78, vAlong) * smoothstep(1.0, 0.86, vAlong);
          float tail = smoothstep(0.0, 0.92, vAlong);
          float a = (head * 0.72 + tail * 0.35) * vFade * uAlpha;
          if (a < 0.004) discard;
          vec3 baseCol = mix(uColor, uAccent, clamp(vTint * 0.45 + uBoost * 0.55, 0.0, 1.0));
          vec3 odGold = mix(vec3(0.72, 0.96, 1.0), vec3(1.0, 0.84, 0.44), 0.52 + 0.48 * vTint);
          baseCol = mix(baseCol, odGold, clamp(uOverdrive * 0.78, 0.0, 0.86));
          vec3 col = mix(baseCol, vec3(1.0), head * (0.42 + uOverdrive * 0.20)) * a * (1.25 + uBoost * 0.65 + uOverdrive * 0.48);
          gl_FragColor = vec4(col, a);
        }`
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    const idMat = new THREE.Matrix4();
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, idMat);
    this.mesh.instanceMatrix.needsUpdate = true;
    markShared(geo, this.mat);
    parent.add(this.mesh);
    this._velDir = new THREE.Vector3(0, 0, 1);
    this._scroll = new THREE.Vector3();
    this._smoothSpeed = 0;
    this._smoothAlpha = 0;
    this._smoothLen = 0.14;
    this._smoothBoost = 0;
    this._smoothOverdrive = 0;
  }

  update(dt, { pos, vel, speed, speedRatio = 0, thrust = 0, boost = false, overdrive = 0, visible = true, accentHex = 0x6ee7ff } = {}) {
    if (!this.mesh) return;
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const streakScale = ec?.speedStreaks ?? 1;
    if (!visible || !pos || streakScale <= 0.01) {
      this._smoothAlpha = 0;
      this.mesh.visible = false;
      return;
    }
    const rm = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
    const vx = vel ? vel.x : 0;
    const vy = vel ? vel.y : 0;
    const vz = vel ? vel.z : 0;
    const vMag = Math.hypot(vx, vy, vz);
    const effSpeed = Math.max(vMag, typeof speed === 'number' ? speed : 0);
    const odGoal = clamp(overdrive || 0, 0, 1);
    const inCalmOrbit = typeof orbitPilot !== 'undefined' && !!orbitPilot.active && !boost && odGoal <= 0.05;
    const quietOrbitOrParked = inCalmOrbit || (effSpeed < 18 && !boost && odGoal <= 0.05);

    if (vMag > 0.02) {
      const inv = 1 / vMag;
      this._velDir.x = lerp(this._velDir.x, vx * inv, clamp(dt * 10, 0, 1));
      this._velDir.y = lerp(this._velDir.y, vy * inv, clamp(dt * 10, 0, 1));
      this._velDir.z = lerp(this._velDir.z, vz * inv, clamp(dt * 10, 0, 1));
      if (this._velDir.lengthSq() > 1e-6) this._velDir.normalize();
    }

    // Quiet orbital contemplation (speed < 18 or calm orbit): fade streaks cleanly to 0 & hide mesh.
    // Ignite dynamically above cruise threshold (>= 18 u/s) or during boost / overdrive / warp.
    const normSpd = clamp(Math.max(speedRatio, thrust * 0.68), 0, 1.45);
    const speedRamp = (boost || odGoal > 0.05) ? 1.0 : clamp((effSpeed - 18) / 18, 0, 1);
    const activeMove = !quietOrbitOrParked && (speedRamp > 0.01 || boost || odGoal > 0.05);
    const boostScroll = boost ? (34.0 + odGoal * 18.0) : (odGoal * 24.0);
    const visRate = activeMove && vMag > 0.02
      ? (rm ? clamp(vMag * 2.0, 1.5, 14) : clamp(vMag * 6.4 + normSpd * 18.0 + boostScroll, 4.0, 84.0))
      : 0;
    if (visRate > 0.01 && dt > 0) {
      this._scroll.addScaledVector(this._velDir, visRate * dt);
      // Keep scroll bounded inside double precision modulo range
      this._scroll.x = ((this._scroll.x % 4400) + 4400) % 4400;
      this._scroll.y = ((this._scroll.y % 2600) + 2600) % 2600;
      this._scroll.z = ((this._scroll.z % 4400) + 4400) % 4400;
    }

    const boostLen = boost ? (3.2 + odGoal * 1.1) : (odGoal * 2.1);
    const rawGoalLen = !activeMove
      ? 0.07
      : (rm
        ? lerp(0.10, 0.46, clamp(normSpd, 0, 1))
        : Math.min(5.5, lerp(0.14, 2.20, clamp(normSpd * 0.85 + thrust * 0.25, 0, 1.15)) + boostLen));
    const goalLen = rawGoalLen * clamp(streakScale, 0.25, 2.0);
    const rawGoalAlpha = !activeMove
      ? 0.0
      : clamp(((rm ? 0.14 : 0.22) + normSpd * (rm ? 0.18 : 0.40) + (boost ? 0.20 : 0) + odGoal * 0.10) * speedRamp, 0, rm ? 0.34 : 0.78);
    const goalAlpha = clamp(rawGoalAlpha * clamp(streakScale, 0, 1.4), 0, rm ? 0.36 : 0.84);
    this._smoothLen = damp(this._smoothLen, goalLen, 6.8, dt);
    this._smoothAlpha = damp(this._smoothAlpha, goalAlpha, activeMove ? 5.8 : 9.0, dt);
    this._smoothBoost = damp(this._smoothBoost, boost ? 1 : 0, 7.2, dt);
    this._smoothOverdrive = damp(this._smoothOverdrive, odGoal, 7.2, dt);

    if (this._smoothAlpha < 0.004) {
      this._smoothAlpha = 0;
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;

    const u = this.mat.uniforms;
    u.uAnchor.value.copy(pos);
    u.uScroll.value.copy(this._scroll);
    u.uVelDir.value.copy(this._velDir);
    u.uStreakLen.value = this._smoothLen;
    u.uThick.value = lerp(0.011, 0.023, clamp(normSpd * 0.5 + this._smoothBoost * 0.35 + this._smoothOverdrive * 0.25, 0, 1));
    u.uAlpha.value = this._smoothAlpha;
    u.uBoost.value = this._smoothBoost;
    u.uOverdrive.value = this._smoothOverdrive;
    u.uAccent.value.setHex(accentHex || 0x6ee7ff);
  }
}

// --- Hertzsprung-Russell Spectral Starfield Color Science --------------------
// Authentic blackbody-inspired O/B/A/F/G/K/M spectral stops with restrained
// deep-field astrophotographic saturation (zero garish monochrome/neon dots).
const HR_STAR_STOPS = [
  { t: 0.00, r: 0.60, g: 0.76, b: 1.00 }, // O  (~32,000 K) blue-white
  { t: 0.14, r: 0.74, g: 0.85, b: 1.00 }, // B  (~16,000 K) crisp ice blue-white
  { t: 0.34, r: 0.92, g: 0.95, b: 1.00 }, // A  (~9,200 K)  pure crystalline white
  { t: 0.54, r: 0.99, g: 0.98, b: 0.95 }, // F  (~6,800 K)  pure white
  { t: 0.72, r: 1.00, g: 0.94, b: 0.82 }, // G  (~5,800 K)  warm cream (Sol-like)
  { t: 0.88, r: 1.00, g: 0.84, b: 0.63 }, // K  (~4,500 K)  pale gold
  { t: 1.00, r: 1.00, g: 0.69, b: 0.53 }  // M  (~3,300 K)  soft coral-amber
];

function sampleHRStarColor(u, out, satScale = 1.0) {
  const x = clamp(u, 0, 1);
  let i = 0;
  while (i < HR_STAR_STOPS.length - 2 && x > HR_STAR_STOPS[i + 1].t) i++;
  const a = HR_STAR_STOPS[i];
  const b = HR_STAR_STOPS[i + 1];
  const f = clamp((x - a.t) / Math.max(1e-5, b.t - a.t), 0, 1);
  let r = lerp(a.r, b.r, f);
  let g = lerp(a.g, b.g, f);
  let bl = lerp(a.b, b.b, f);
  if (satScale !== 1.0) {
    const lum = r * 0.2126 + g * 0.7152 + bl * 0.0722;
    r = clamp(lerp(lum, r, satScale), 0, 1);
    g = clamp(lerp(lum, g, satScale), 0, 1);
    bl = clamp(lerp(lum, bl, satScale), 0, 1);
  }
  if (out) {
    out.setRGB(r, g, bl);
    return out;
  }
  return new THREE.Color(r, g, bl);
}
